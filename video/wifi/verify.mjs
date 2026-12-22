import {validateWifiProps,visualState} from './contracts.mjs';
import {checkFramePixels} from '../physical/contracts.mjs';
import {checkMediaMetadata,checkAudioSamples} from '../shorts/lib/media.mjs';
import {readFile,writeFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {checkNarrationInMix} from './audio-check.mjs';
import {validateHomeModel} from './home-contract.mjs';
const root=new URL('./',import.meta.url),out=new URL('out/',root);
await rm(new URL('quality.json',out),{force:true});
const p=JSON.parse(await readFile(new URL('props.json',out))),ep=JSON.parse(await readFile(new URL('episode.json',root)));validateWifiProps(p,ep);
const rp=JSON.parse(await readFile(new URL('render-props.json',out)));validateWifiProps(rp,ep);if(rp.preview)throw Error('preview_cannot_pass');
for(const shot of ['home','network']){
 const projection=rp.projections[shot];
 for(const key of ['phone','router',...(shot==='network'?['server']:[])]){
  const [x,y]=projection[key];
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<60||x>990||y<400||y>1290)throw Error('connection_out_of_view');
 }
}
const characterAsset=JSON.parse(await readFile(new URL('character-asset.json',root)));
if(rp.characterCredit!==characterAsset.credit)throw Error('character_credit_missing');
if(JSON.stringify(rp.projections)!==JSON.stringify(JSON.parse(await readFile(new URL('projections.json',out)))))throw Error('projection_mismatch');
function audio(file){return checkAudioSamples(execFileSync('ffmpeg',['-v','error','-i',file,'-f','s16le','-ar','16000','-ac','1','pipe:1'],{maxBuffer:8*1024*1024}));}
for(const l of p.lines){const wav=new URL(`../shorts/public/wifi/${l.id}.wav`,root).pathname;audio(wav);const duration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',wav],{encoding:'utf8'}));if(Math.abs(Math.max(duration+(l.holdSeconds??0),l.minSeconds??0)-l.seconds)>.001)throw Error('audio_timing_mismatch');}
const file=new URL('short.mp4',out).pathname;
const decoded=execFileSync('ffmpeg',['-v','error','-i',file,'-af','lowpass=f=1500','-f','s16le','-ar','16000','-ac','1','pipe:1'],{maxBuffer:8*1024*1024});
const narrationChecks=p.lines.map(l=>{const wav=new URL(`../shorts/public/wifi/${l.id}.wav`,root).pathname;const reference=execFileSync('ffmpeg',['-v','error','-i',wav,'-af','lowpass=f=1500','-f','s16le','-ar','16000','-ac','1','pipe:1'],{maxBuffer:8*1024*1024});return {id:l.id,...checkNarrationInMix(reference,decoded,l.from)};});
const m=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',file],{encoding:'utf8'}));const media=checkMediaMetadata(m,p.frames);
execFileSync('ffmpeg',['-v','error','-xerror','-i',file,'-f','null','-']);
const frames=[];
// Extract from the actual MP4 on every verification; stale PNGs cannot certify
// a replaced or damaged video. Keep full-resolution frames for visual review.
for(const l of p.lines)execFileSync('ffmpeg',['-v','error','-y','-ss',String((l.from+Math.min(60,l.frames-1))/30),'-i',file,'-frames:v','1',new URL(`review-short-${l.stage}.png`,out).pathname]);
for(const name of ['phone.png','waiting.png','reaction.png','home.png','network.png',...p.lines.map(l=>`review-short-${l.stage}.png`)])frames.push({name,...checkFramePixels(execFileSync('ffmpeg',['-v','error','-i',new URL(name,out).pathname,'-vf','scale=48:85','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']))});
const q=p.lines.find(l=>l.stage==='question'),a=p.lines.find(l=>l.stage==='answer');
const assessment={answerAtSeconds:a.from/30,speechEndsAtSeconds:q.from/30+q.seconds-q.holdSeconds,thinkingSeconds:a.from/30-(q.from/30+q.seconds-q.holdSeconds),kind:ep.assessment.kind};
if(assessment.thinkingSeconds<3||visualState('blocked').local!==true||visualState('blocked').external!==false)throw Error('learning_state_failed');
const model=JSON.parse(await readFile(new URL('model-check.json',out)));
validateHomeModel(model,characterAsset);
if(model.physicalSignalSimulation!==false||model.combinedAccessPointRouter!==true)throw Error('model_disclosure_missing');
const result={automatedChecks:'passed',status:'review_required',...media,mediaSha256:createHash('sha256').update(await readFile(file)).digest('hex'),learning:ep.learning,assessment,audio:audio(file),narrationChecks,frameChecks:frames,model,captionTiming:'line-level measured WAV, explicit quiz pause',reviewRequired:['actual_pronunciation','beginner_comprehension','temporal_visual_review','rights_owner_confirmation'],notes:'3D rendered equipment with animated schematic connections; not a physical radio simulation. No learner testing performed.'};
await writeFile(new URL('quality.json',out),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
