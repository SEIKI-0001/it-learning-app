import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateScript,TOPICS} from './source.mjs';
import {checkTimeline} from './quality.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
export function checkAudioSamples(pcm){
 if(pcm.length<2000||pcm.length%2)throw Error('invalid_audio');let sum=0,peak=0;
 for(let i=0;i<pcm.length;i+=2){const s=pcm.readInt16LE(i)/32768;sum+=s*s;peak=Math.max(peak,Math.abs(s));}
 const rms=Math.sqrt(sum/(pcm.length/2));if(rms<0.001||peak<0.003)throw Error('silent_audio');return {rms,peak};
}
export function checkMediaMetadata(m,frames){
 const v=m.streams.find(s=>s.codec_type==='video'),a=m.streams.find(s=>s.codec_type==='audio');const seconds=Number(m.format.duration);
 if(v?.width!==1080||v?.height!==1920||!a||!Number.isFinite(seconds)||seconds<45||seconds>90||Math.abs(seconds-frames/30)>0.2)throw Error('media_validation');
 return {width:v.width,height:v.height,seconds,audioCodec:a.codec_name};
}
function audio(file){return checkAudioSamples(execFileSync('ffmpeg',['-v','error','-i',file,'-map','0:a:0','-f','s16le','-ar','16000','-ac','1','pipe:1'],{maxBuffer:8*1024*1024}));}
export async function verifyMedia(assetId){
 const bare=assetId.replace(/^story-/, '');
 const topicId=bare.endsWith('-b')?bare.slice(0,-2):bare;
 if(!TOPICS.includes(topicId))throw Error('unsupported_topic');const dir=path.join(root,'out',assetId),file=path.join(dir,'short.mp4');
 const script=JSON.parse(await readFile(path.join(dir,'script.json'),'utf8'));const props=JSON.parse(await readFile(path.join(dir,'props.json'),'utf8'));
 if((await validateScript(script)).length||script.topicId!==topicId||assetId!==((script.edition==='story'?'story-':'')+script.topicId+(script.hookVariant==='B'?'-b':'')))throw Error('source_validation');
 const stripped={...props,lines:props.lines.map(({seconds,from,frames,...l})=>l)};
 if((await validateScript(stripped)).length||checkTimeline(props).length)throw Error('timeline_validation');
 for(const line of props.lines){
  const wav=path.join(root,'public',assetId,`${line.id}.wav`);audio(wav);
  const measured=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',wav],{encoding:'utf8'}));
  if(Math.abs(measured-line.seconds)>0.001||Math.ceil(measured*30)!==line.frames)throw Error('audio_timing_mismatch');
 }
 const m=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',file],{encoding:'utf8'}));const media=checkMediaMetadata(m,props.frames);
 execFileSync('ffmpeg',['-v','error','-xerror','-i',file,'-f','null','-']);
 const result={status:'review_required',automatedChecks:'passed',...media,mediaSha256:createHash('sha256').update(await readFile(file)).digest('hex'),source:script.source,voice:script.voice??null,audio:audio(file),captionTiming:'sentence-level, WAV measured frames shared by Remotion and VTT',reviewRequired:script.reviewRequired,verifiedAt:new Date().toISOString()};
 await writeFile(path.join(dir,'quality.json'),JSON.stringify(result,null,2)+'\n');return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){for(const id of process.argv[2]?[process.argv[2]]:TOPICS)console.log(id,JSON.stringify(await verifyMedia(id)));}
