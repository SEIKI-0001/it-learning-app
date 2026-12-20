import {validateEpisodeProps,checkFramePixels} from './contracts.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {checkMediaMetadata,checkAudioSamples} from '../shorts/lib/media.mjs';
function audio(file){return checkAudioSamples(execFileSync('ffmpeg',['-v','error','-i',file,'-f','s16le','-ar','16000','-ac','1','pipe:1'],{maxBuffer:8*1024*1024}));}
const root=new URL('./',import.meta.url),out=new URL('out/',root);
const props=JSON.parse(await readFile(new URL('props.json',out),'utf8')),ep=JSON.parse(await readFile(new URL('episode.json',root),'utf8'));
validateEpisodeProps(props,ep);
for(const l of props.lines){const file=new URL(`../shorts/public/physical/${l.id}.wav`,root).pathname;const measured=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',file],{encoding:'utf8'}));if(Math.abs(measured-l.seconds)>.001)throw Error('audio_timing_mismatch');audio(file);}
const model=JSON.parse(await readFile(new URL('model-check.json',out),'utf8'));
if(JSON.stringify(model.dimensions_mm)!=='[21,51,1]'||model.pinHoleRaysClear!==40||model.pinPitchMm!==2.54)throw Error('model_dimensions_failed');
const file=new URL('short.mp4',out).pathname;
const m=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',file],{encoding:'utf8'}));const media=checkMediaMetadata(m,props.frames);
execFileSync('ffmpeg',['-v','error','-xerror','-i',file,'-f','null','-']);
const audioLevels=audio(file);
const frameChecks=[2,23,40].map(second=>({second,...checkFramePixels(execFileSync('ffmpeg',['-v','error','-ss',String(second),'-i',file,'-frames:v','1','-vf','scale=48:85','-pix_fmt','rgb24','-f','rawvideo','pipe:1']))}));
const rawFrameChecks=['assembled.png','dimensions.png','processor.png','flash.png','usb.png','usb-cutaway.png','frames/frame-0001.png','frames/frame-0150.png','frames/frame-0288.png'].map(name=>({name,...checkFramePixels(execFileSync('ffmpeg',['-v','error','-i',new URL(name,out).pathname,'-frames:v','1','-vf','scale=48:85','-pix_fmt','rgb24','-f','rawvideo','pipe:1']))}));
const report={rawFrameChecks,frameChecks,automatedChecks:'passed',status:'review_required',...media,audio:audioLevels,mediaSha256:createHash('sha256').update(await readFile(file)).digest('hex'),model,limitations:ep.limitations,reviewRequired:['model_fidelity','material_readability','composition','motion_temporal_artifacts','educational_comprehension','pronunciation','rights_owner_confirmation']};
await writeFile(new URL('quality.json',out),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
