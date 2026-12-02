import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateScript, validateScript, TOPICS} from '../lib/source.mjs';
test('three distinct sourced storyboards retain source evidence', async()=>{
 const scripts=await Promise.all(TOPICS.map(generateScript));
 assert.equal(new Set(scripts.map(s=>s.topicId)).size,3);
 assert.equal(new Set(scripts.map(s=>s.format)).size,3);
 for(const s of scripts){assert.deepEqual(await validateScript(s),[]);assert.ok(s.lines.length>=6);assert.ok(s.source.sha256.length===64);}
});
test('reject fabricated narrative and diagram, stale source, unknown topic',async()=>{
 const s=await generateScript(TOPICS[0]);s.lines[1].text='量子コンピュータは無料です';
 assert.ok((await validateScript(s)).includes('script_changed'));
 const d=await generateScript(TOPICS[1]);d.diagram.steps[0].label='捏造';assert.ok((await validateScript(d)).includes('script_changed'));
 const h=await generateScript(TOPICS[2]);h.source.sha256='0';assert.ok((await validateScript(h)).includes('source_changed'));
 await assert.rejects(()=>generateScript('../unknown'));
});
