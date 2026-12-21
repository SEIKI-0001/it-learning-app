import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {synthesizeVoicevox} from '../shorts/lib/voicevox.mjs';
import {timeline,checkTimeline,spokenText} from '../shorts/lib/quality.mjs';
import {validateLearning} from './contracts.mjs';
const root=new URL('./',import.meta.url),ep=JSON.parse(await readFile(new URL('episode.json',root),'utf8'));validateLearning(ep);
const dir=new URL('../shorts/public/wifi/',root);await mkdir(dir,{recursive:true});
const lines=[];
for(const l of ep.lines){const file=new URL(`${l.id}.wav`,dir);const pronunciation=l.text.replaceAll('Wi-Fi','ワイファイ').replaceAll('LAN','ラン');await synthesizeVoicevox(spokenText(pronunciation),file,ep.voice);const duration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',file.pathname],{encoding:'utf8'}));lines.push({...l,seconds:Math.max(duration+(l.holdSeconds??0),l.minSeconds??0)});}
const t=timeline(lines);if(checkTimeline(t).length)throw Error('invalid_timeline');
await mkdir(new URL('out/',root),{recursive:true});await writeFile(new URL('out/props.json',root),JSON.stringify({...ep,...t,scriptSha256:createHash('sha256').update(JSON.stringify(ep)).digest('hex')},null,2));console.log(`Prepared ${t.frames/30}s`);
