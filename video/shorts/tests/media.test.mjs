import {test} from 'node:test';import assert from 'node:assert/strict';
import {checkAudioSamples,checkMediaMetadata} from '../lib/media.mjs';
test('reject silence even when an audio stream exists',()=>{assert.throws(()=>checkAudioSamples(Buffer.alloc(48000*2)),/silent/);const b=Buffer.alloc(48000*2);for(let i=0;i<48000;i++)b.writeInt16LE(Math.round(Math.sin(i/10)*4000),i*2);assert.ok(checkAudioSamples(b).rms>0.01);});
test('reject wrong resolution duration and absent audio',()=>{const m={streams:[{codec_type:'video',width:1080,height:1920},{codec_type:'audio'}],format:{duration:'50'}};assert.doesNotThrow(()=>checkMediaMetadata(m,1500));assert.throws(()=>checkMediaMetadata(m,1800));m.streams.pop();assert.throws(()=>checkMediaMetadata(m,1500));});
