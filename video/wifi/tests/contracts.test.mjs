import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {timeline} from '../../shorts/lib/quality.mjs';
import {validateLearning,validateWifiProps,visualState} from '../contracts.mjs';
const episode=JSON.parse(await readFile(new URL('../episode.json',import.meta.url)));
test('learning objective has curriculum, source claims and assessment with answer time',()=>{
 assert.doesNotThrow(()=>validateLearning(episode));
 for(const change of [e=>e.learning.topicIds=[],e=>e.lines[0].sourceIds=['invented'],e=>e.lines.find(l=>l.stage==='question').holdSeconds=0,e=>e.lines.find(l=>l.stage==='answer').title='正しい']){
  const e=structuredClone(episode);change(e);assert.throws(()=>validateLearning(e));
 }
});
test('metadata or captions cannot change independently of the canonical episode',()=>{
 const p={...episode,...timeline(episode.lines.map(l=>({...l,seconds:5+(l.holdSeconds??0)}))),scriptSha256:createHash('sha256').update(JSON.stringify(episode)).digest('hex')};
 assert.doesNotThrow(()=>validateWifiProps(p,episode));
 for(const change of [p=>p.learning.objective='different',p=>p.lines[1].from++,p=>p.lines[1].text='different',p=>p.sources[0].url='different']){
  const v=structuredClone(p);change(v);assert.throws(()=>validateWifiProps(v,episode));
 }
});
test('outside failure leaves the local link up and cannot reveal quiz answer early',()=>{
 assert.deepEqual(visualState('blocked'),{local:true,external:false,answer:false});
 assert.equal(visualState('question').answer,false);assert.equal(visualState('answer').answer,true);
 assert.throws(()=>visualState('unknown'));
});
