import {execFileSync} from 'node:child_process';
import {mkdir,copyFile,readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {validateWifiProps} from './contracts.mjs';
const root=fileURLToPath(new URL('./',import.meta.url)),shorts=fileURLToPath(new URL('../shorts/',import.meta.url));
const run=(cmd,args,cwd=root)=>execFileSync(cmd,args,{cwd,stdio:'inherit'});
const preview=process.argv.includes('--preview'),composeOnly=process.argv.includes('--compose-only');
const blender=process.env.BLENDER_BIN??'/Applications/Blender.app/Contents/MacOS/Blender';
if(!preview)await rm(root+'out/quality.json',{force:true});
if(!composeOnly){
 run(process.execPath,['fetch-garden.mjs']);run(process.execPath,['prepare.mjs']);run(process.execPath,['fetch-character.mjs']);
 run(blender,['--factory-startup','--disable-autoexec','-b','-t','4','--python-exit-code','1','--python','scene.py','--',preview?'--preview':'--animate']);
}
const ep=JSON.parse(await readFile(root+'episode.json','utf8')),props=JSON.parse(await readFile(root+'out/props.json','utf8'));validateWifiProps(props,ep);
await mkdir(shorts+'public/wifi',{recursive:true});
for(const name of ['phone','waiting','reaction','courtyard','facade','home','network'])await copyFile(root+`out/${preview&&!composeOnly?'preview-':''}${name}.png`,shorts+`public/wifi/${name}.png`);
if(!preview){
 const clips=JSON.parse(await readFile(root+'closeups.json','utf8'));
 for(const [name,count] of Object.entries(clips)){
  const output=shorts+`public/wifi/${name}.mp4`;
  run('ffmpeg',['-v','error','-y','-framerate','24','-start_number','1','-start_number_range','1',
   '-i',`out/${name}-frames/frame-%04d.png`,'-frames:v',String(count),'-c:v','libx264','-crf','18','-pix_fmt','yuv420p',output]);
  const frames=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',output]);
  if(Number(frames)!==count)throw Error('incomplete_closeup: '+name);
 }
}
run(process.execPath,['../lp-story/scripts/synth-audio.mjs'],shorts);
await mkdir(shorts+'public/audio',{recursive:true});for(const name of ['bgm','sfx-chime','sfx-tap','sfx-whoosh','sfx-correct'])await copyFile(shorts+'../lp-story/public/audio/'+name+'.wav',shorts+'public/audio/'+name+'.wav');
const character=JSON.parse(await readFile(root+'character-asset.json','utf8'));
const projections=JSON.parse(await readFile(root+'out/projections.json','utf8'));
await writeFile(root+'out/render-props.json',JSON.stringify({...props,projections,preview,characterCredit:character.credit}));
const output=preview?'preview':'short';
run(shorts+'node_modules/.bin/remotion',['render','src/index.tsx','Wifi',root+`out/${output}.mp4`,'--props',root+'out/render-props.json','--codec','h264','--crf','18','--concurrency','2','--scale',preview?'.5':'1','--log','error'],shorts);
const time=f=>new Date(Math.round(f/30*1000)).toISOString().slice(11,23);
await writeFile(root+'out/captions.vtt','WEBVTT\n\n'+props.lines.map(l=>`${time(l.from)} --> ${time(l.from+l.frames)}\n${l.text}\n`).join('\n'));
for(const l of props.lines){const sec=(l.from+Math.min(60,l.frames-1))/30;run('ffmpeg',['-v','error','-y','-ss',String(sec),'-i',`out/${output}.mp4`,'-frames:v','1',`out/review-${output}-${l.stage}.png`]);}
if(!preview)run(process.execPath,['verify.mjs']);
