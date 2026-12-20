import {writeFile} from 'node:fs/promises';
export async function synthesizeVoicevox(text,wav,{speaker=2,speedScale=1.05,base=process.env.VOICEVOX_URL??'http://127.0.0.1:50021'}={}){
 const u=new URL(base);if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password)throw Error('local_voicevox_only');
 if(!Number.isInteger(speaker)||!Number.isFinite(speedScale)||speedScale<.5||speedScale>2)throw Error('invalid_voice_options');
 const q=await fetch(`${base}/audio_query?speaker=${speaker}&text=${encodeURIComponent(text)}`,{method:'POST',signal:AbortSignal.timeout(30000)});if(!q.ok)throw Error('voice_query_failed');
 const query=await q.json();query.speedScale=speedScale;query.outputSamplingRate=48000;
 const res=await fetch(`${base}/synthesis?speaker=${speaker}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(query),signal:AbortSignal.timeout(60000)});if(!res.ok)throw Error('voice_synthesis_failed');
 await writeFile(wav,Buffer.from(await res.arrayBuffer()));
}
