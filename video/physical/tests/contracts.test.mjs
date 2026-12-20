import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
test('licensed external assets have pinned provenance and explicit commercial permission',async()=>{const m=JSON.parse(await readFile(new URL('assets/manifest.json',root)));for(const a of m.assets.filter(a=>a.download)){assert.equal(a.commercialUse,true);assert.equal(a.license,'CC0-1.0');assert.match(a.sha256,/^[a-f0-9]{64}$/);assert.ok(a.author&&a.source&&a.licenseUrl);}});
test('mechanical spec fits all forty pins and preserves documented holes',async()=>{const s=JSON.parse(await readFile(new URL('library/spec.json',root)));assert.equal((s.pins.perSide-1)*s.pins.pitch,48.26);assert.ok(s.pins.rowSpacing<s.board.width);assert.equal(s.board.thickness,1);assert.equal(s.mount.diameter,2.1);assert.ok(s.approximations.length);});
test('every narration beat has evidence and disclosures; no implicit live publishing',async()=>{const e=JSON.parse(await readFile(new URL('episode.json',root)));assert.equal(e.voice.speaker,2);for(const l of e.lines){assert.ok(l.sourceField&&l.shot);assert.ok(l.text.length<135);}assert.ok(e.limitations.includes('簡略'));});
import {validateEpisodeProps} from '../contracts.mjs';
import {timeline} from '../../shorts/lib/quality.mjs';
import {createHash} from 'node:crypto';
import {synthesizeVoicevox} from '../../shorts/lib/voicevox.mjs';
test('modified words, voice, caption starts, and source cannot pass with an unchanged episode hash',async()=>{
 const ep=JSON.parse(await readFile(new URL('episode.json',root)));
 const valid={...ep,...timeline(ep.lines.map(l=>({...l,seconds:8}))),scriptSha256:createHash('sha256').update(JSON.stringify(ep)).digest('hex')};
 assert.doesNotThrow(()=>validateEpisodeProps(valid,ep));
 for(const mutate of [p=>p.lines[0].text='捏造',p=>p.lines[1].from++,p=>p.voice.speaker=3,p=>p.source='invented',p=>p.frames++]){const p=structuredClone(valid);mutate(p);assert.throws(()=>validateEpisodeProps(p,ep));}
});
test('shared voice helper refuses remote or credential-bearing endpoints before network access',async()=>{
 for(const base of ['https://example.com','http://user:secret@localhost:50021'])await assert.rejects(()=>synthesizeVoicevox('test','/tmp/never-written',{base}),/local_voicevox_only/);
 await assert.rejects(()=>synthesizeVoicevox('test','/tmp/never-written',{speedScale:NaN}),/invalid_voice_options/);
});
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
test('shared synthesis sets chosen voice, speed and sample rate and writes returned audio',async()=>{
 const original=globalThis.fetch,dir=await mkdtemp(join(tmpdir(),'physical-voice-'));const requests=[];
 globalThis.fetch=async(url,opts)=>{requests.push({url,opts});return requests.length===1?new Response(JSON.stringify({speedScale:1,outputSamplingRate:24000}),{status:200}):new Response(new Uint8Array([82,73,70,70]),{status:200});};
 try{await synthesizeVoicevox('自然な音声',join(dir,'test.wav'),{speaker:2,speedScale:1.05});assert.ok(requests[0].url.includes('speaker=2'));const body=JSON.parse(requests[1].opts.body);assert.equal(body.speedScale,1.05);assert.equal(body.outputSamplingRate,48000);assert.deepEqual([...await readFile(join(dir,'test.wav'))],[82,73,70,70]);}finally{globalThis.fetch=original;await rm(dir,{recursive:true,force:true});}
});
import {checkFramePixels} from '../contracts.mjs';
test('studio frames reject catastrophic whiteout and blank output, without treating the check as aesthetic approval',()=>{
 assert.throws(()=>checkFramePixels(Buffer.alloc(900,255)),/overexposed/);
 assert.throws(()=>checkFramePixels(Buffer.alloc(900,0)),/blank/);
 const gradient=Buffer.from(Array.from({length:900},(_,i)=>i%230));assert.ok(checkFramePixels(gradient).luminanceVariance>4);
});
