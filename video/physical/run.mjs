import {execFileSync} from 'node:child_process';
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('./',import.meta.url)),shorts=fileURLToPath(new URL('../shorts/',import.meta.url));
const run=(cmd,args,cwd=root)=>execFileSync(cmd,args,{cwd,stdio:'inherit'});
const blender=process.env.BLENDER_BIN??'/Applications/Blender.app/Contents/MacOS/Blender';
if(!process.argv.includes('--compose-only')){
 run(process.execPath,['fetch-assets.mjs']);run(process.execPath,['prepare.mjs']);
 run(blender,['-b','-t','6','--python','scene.py','--','--engine','BLENDER_EEVEE','--samples','16','--animate']);
 run(blender,['-b','-t','6','--python','shots.py']);
}
await mkdir(shorts+'public/physical',{recursive:true});
run('ffmpeg',['-v','error','-y','-framerate','24','-i','out/frames/frame-%04d.png','-c:v','libx264','-crf','18','-pix_fmt','yuv420p',shorts+'public/physical/motion.mp4']);
for(const name of ['assembled','dimensions','processor','flash','usb','usb-cutaway'])await copyFile(root+`out/${name}.png`,shorts+`public/physical/${name}.png`);
run(process.execPath,['--experimental-strip-types','../lp-story/scripts/synth-audio.mjs'],shorts);
await mkdir(shorts+'public/audio',{recursive:true});await copyFile(shorts+'../lp-story/public/audio/bgm.wav',shorts+'public/audio/bgm.wav');
run(shorts+'node_modules/.bin/remotion',['render','src/index.tsx','Physical',root+'out/short.mp4','--props',root+'out/props.json','--codec','h264','--crf','18','--concurrency','2','--log','error'],shorts);
const props=JSON.parse(await readFile(root+'out/props.json','utf8'));
const time=f=>new Date(Math.round(f/30*1000)).toISOString().slice(11,23);
await writeFile(root+'out/captions.vtt','WEBVTT\n\n'+props.lines.map(l=>`${time(l.from)} --> ${time(l.from+l.frames)}\n${l.text}\n`).join('\n'));
for(const [name,sec] of [['intro',2],['processor',23],['connection',40]])run('ffmpeg',['-v','error','-y','-ss',String(sec),'-i','out/short.mp4','-frames:v','1',`out/review-${name}.png`]);
run(process.execPath,['verify.mjs']);
