import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {TOPICS,generateScript,validateScript} from './lib/source.mjs';
import {timeline,checkTimeline,spokenText} from './lib/quality.mjs';
import {verifyMedia} from './lib/media.mjs';
import {metadata} from './lib/pipeline.mjs';
const ROOT=fileURLToPath(new URL('.',import.meta.url));
const run=(cmd,args,opts={})=>execFileSync(cmd,args,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe'],...opts});
const json=async(p,v)=>writeFile(p,JSON.stringify(v,null,2)+'\n');
const probe=p=>JSON.parse(run('ffprobe',['-v','error','-show_format','-show_streams','-of','json',p]));
const selected=process.argv[2]?[process.argv[2]]:TOPICS;
const hookVariant=process.argv[3]??'A';
if(!['A','B'].includes(hookVariant))throw Error('invalid_hook_variant');
const edition=process.env.SHORTS_EDITION??'story';
const tts=process.env.SHORTS_TTS??'voicevox';
if(edition==='story'&&tts!=='voicevox')throw Error('story_requires_voicevox');
if(!['macos','voicevox'].includes(tts))throw Error('unsupported_tts');
await mkdir(path.join(ROOT,'public/audio'),{recursive:true});
run(process.execPath,['--experimental-strip-types','../lp-story/scripts/synth-audio.mjs']);
for(const name of ['bgm.wav','sfx-correct.wav'])await copyFile(path.join(ROOT,'../lp-story/public/audio',name),path.join(ROOT,'public/audio',name));
for(const id of selected){
 const script=await generateScript(id,{hookVariant,edition});if((await validateScript(script)).length)throw Error('source_validation');
 const assetId=(edition==='story'?'story-':'')+id+(hookVariant==='B'?'-b':'');
 const dir=path.join(ROOT,'out',assetId),audioDir=path.join(ROOT,'public',assetId);await mkdir(dir,{recursive:true});await mkdir(audioDir,{recursive:true});
 await json(path.join(dir,'script.json'),script);
 const measured=[];
 for(const line of script.lines){
  const wav=path.join(audioDir,`${line.id}.wav`);const text=spokenText(line.text);
  if(tts==='macos'){
   const aiff=path.join(audioDir,`${line.id}.aiff`);run('say',['-v','Kyoko','-r','195','-o',aiff,text]);
   run('ffmpeg',['-v','error','-y','-i',aiff,'-ar','48000','-ac','1',wav]);
  }else{
   const base=process.env.VOICEVOX_URL??'http://127.0.0.1:50021';const u=new URL(base);if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname))throw Error('local_voicevox_only');
   const speaker=String(script.voice?.speaker??2);
   const q=await fetch(`${base}/audio_query?speaker=${encodeURIComponent(speaker)}&text=${encodeURIComponent(text)}`,{method:'POST',signal:AbortSignal.timeout(30000)});if(!q.ok)throw Error('voice_query_failed');
   const query=await q.json();query.speedScale=script.voice?.speedScale??1.05;query.outputSamplingRate=48000;
   const res=await fetch(`${base}/synthesis?speaker=${encodeURIComponent(speaker)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(query),signal:AbortSignal.timeout(60000)});if(!res.ok)throw Error('voice_synthesis_failed');await writeFile(wav,Buffer.from(await res.arrayBuffer()));
  }
  measured.push({...line,seconds:Number(probe(wav).format.duration)});
 }
 const t=timeline(measured);const issues=checkTimeline(t);if(issues.length)throw Error(`quality: ${issues.join(',')}`);
 const props={...script,...t,assetId};const propsFile=path.join(dir,'props.json');await json(propsFile,props);
 const timestamp=frames=>{const ms=Math.round(frames/30*1000);return new Date(ms).toISOString().slice(11,23);};
 await writeFile(path.join(dir,'captions.vtt'),'WEBVTT\n\n'+t.lines.map(l=>`${timestamp(l.from)} --> ${timestamp(l.from+l.frames)}\n${l.text}\n`).join('\n'));
 const mp4=path.join(dir,'short.mp4');
 console.log(`Rendering ${id}: ${(t.frames/30).toFixed(1)}s`);
 run(path.join(ROOT,'node_modules/.bin/remotion'),['render','src/index.tsx','Short',mp4,'--props',propsFile,'--codec','h264','--crf','22','--concurrency','2','--log','error'],{stdio:'inherit'});
 const meta=probe(mp4),v=meta.streams.find(s=>s.codec_type==='video'),a=meta.streams.find(s=>s.codec_type==='audio');
 if(v?.width!==1080||v?.height!==1920||!a||Math.abs(Number(meta.format.duration)-t.frames/30)>0.2)throw Error('media_validation');
 run('ffmpeg',['-v','error','-i',mp4,'-f','null','-']);
 const frames=[];
 for(const [label,fraction] of [['hook',0.03],['diagram',0.42],['summary',0.92]]){const out=path.join(dir,`${label}.png`);run('ffmpeg',['-v','error','-y','-ss',String(t.frames/30*fraction),'-i',mp4,'-frames:v','1',out]);frames.push(`${label}.png`);}
 await json(path.join(dir,'quality.json'),{status:'review_required',automatedChecks:'passed',width:v.width,height:v.height,seconds:Number(meta.format.duration),audioCodec:a.codec_name,source:script.source,tts,captionTiming:'same measured WAV start/end as narration; sentence-level',representativeFrames:frames,reviewRequired:script.reviewRequired,generatedAt:new Date().toISOString()});
 await verifyMedia(assetId);
 await json(path.join(dir,'metadata.json'),metadata(script,process.env.SHORTS_SITE_URL??'https://shikaku-mochit.com'));
 console.log(`Verified ${id}: ${mp4}`);
}
