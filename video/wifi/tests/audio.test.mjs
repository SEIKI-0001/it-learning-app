import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkNarrationInMix} from '../audio-check.mjs';
const sr=16000;
function pcm(seconds,fn){const b=Buffer.alloc(sr*seconds*2);for(let i=0;i<b.length/2;i++)b.writeInt16LE(Math.round(fn(i/sr)*32767),i*2);return b;}
const voice=t=>.18*Math.sin(2*Math.PI*(220*t+31*t*t))+.05*Math.sin(2*Math.PI*373*t);
test('mixed narration survives gain, quiet BGM and small codec alignment offset',()=>{
 const original=pcm(3,voice),mixed=pcm(5,t=>t>=1&&t<4?voice(Math.max(0,t-1-.002))*.9+.006*Math.sin(t*2*Math.PI*100):0);
 const result=checkNarrationInMix(original,mixed,30);assert.ok(result.minCorrelation>.8);assert.equal(result.windows,3);
});
test('one missing spoken second is rejected even when other narration and BGM remain',()=>{
 const original=pcm(3,voice),mixed=pcm(5,t=>(t>=1&&t<4&&!(t>=2&&t<3)?voice(t-1):0)+.01*Math.sin(t*2*Math.PI*100));
 assert.throws(()=>checkNarrationInMix(original,mixed,30),/narration_mismatch/);
});
test('wrong, silent or truncated finished audio cannot pass',()=>{
 const original=pcm(3,voice);
 assert.throws(()=>checkNarrationInMix(original,pcm(5,t=>.1*Math.sin(2*Math.PI*100*t)),30),/narration_mismatch/);
 assert.throws(()=>checkNarrationInMix(original,pcm(1,()=>0),30));
 assert.throws(()=>checkNarrationInMix(pcm(3,()=>0),pcm(5,()=>0),30));
});
test('AAC encoder priming within 60 ms is tolerated, larger timing errors are rejected',()=>{
 const original=pcm(3,voice),delayed=seconds=>pcm(5,t=>t>=1+seconds&&t<4+seconds?voice(t-1-seconds):0);
 assert.ok(checkNarrationInMix(original,delayed(.043),30).minCorrelation>.8);
 assert.throws(()=>checkNarrationInMix(original,delayed(.2),30),/narration_mismatch/);
});
