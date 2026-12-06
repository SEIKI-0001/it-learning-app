import {test} from 'node:test';import assert from 'node:assert/strict';
import {metadata,nextTopic} from '../lib/pipeline.mjs';
import {generateScript,TOPICS} from '../lib/source.mjs';
test('metadata ties attribution and sources to the video; selection rotates least-produced topics',async()=>{
 const s=await generateScript(TOPICS[0]);const m=metadata(s,'https://example.com');
 assert.ok(m.description.includes(s.source.sha256));assert.ok(m.description.includes('utm_source=youtube'));
 assert.ok(m.tags.includes('ITパスポート'));assert.equal(nextTopic([{topicId:TOPICS[0]}]),TOPICS[1]);
});
test('planned jobs preserve experiment arm and stop when every approved combination exists',async()=>{
 const {nextJob}=await import('../lib/pipeline.mjs');
 assert.deepEqual(nextJob([],{id:'hook-week',nextVariant:'B'}),{topicId:TOPICS[0],hookVariant:'B',assetId:TOPICS[0]+'-b',experimentId:'hook-week'});
 const history=TOPICS.flatMap(topicId=>['A','B'].map(hookVariant=>({topicId,hookVariant})));
 assert.equal(nextJob(history),null);
});
