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
test('reject forged source path and topic attribution', async()=>{
 for(const key of ['path','topicId']){const s=await generateScript(TOPICS[0]);s.source[key]='fabricated';assert.ok((await validateScript(s)).includes('source_changed'));}
});
test('binary storyboard depicts verified place values and highlights only narrated answer',async()=>{
 const s=await generateScript(TOPICS[0]);
 const hook=s.storyboard.find(scene=>scene.lineId===s.lines[0].id);
 assert.deepEqual(hook.diagram.rows.map(row=>row.label),['8の位','4の位','2の位','1の位']);
 assert.deepEqual(hook.diagram.rows.map(row=>row.cells[0]),['0（消灯）','1（点灯）','0（消灯）','1（点灯）']);
 assert.deepEqual(hook.activeIndices,[]);
 const answer=s.storyboard.find(scene=>scene.lineId===s.lines.find(line=>line.text.includes('4＋1')).id);
 assert.equal(answer.diagram.title,'0101 → 4 + 1 = 5');
 assert.deepEqual(answer.activeIndices,[1,3]);
 assert.equal(s.storyboard.length,s.lines.length);
 answer.activeIndices=[0];assert.ok((await validateScript(s)).includes('script_changed'));
});
test('storyboard highlights require a matching narrated label, never elapsed-frame rotation',async()=>{
 const s=await generateScript(TOPICS[1]);
 for(const scene of s.storyboard){const line=s.lines.find(line=>line.id===scene.lineId);const nodes=scene.diagram.steps??scene.diagram.rows??scene.diagram.items;for(const index of scene.activeIndices){const label=nodes[index].label??nodes[index].title;assert.ok(line.text.includes(label));}}
});
test('hook variants use alternate source openings and reject unsupported variants',async()=>{
 for(const topicId of TOPICS){const a=await generateScript(topicId);const b=await generateScript(topicId,{hookVariant:'B'});assert.equal(a.hookVariant,'A');assert.equal(b.hookVariant,'B');assert.notEqual(a.lines[0].text,b.lines[0].text);assert.notEqual(a.lines[0].sourceField,b.lines[0].sourceField);assert.deepEqual(await validateScript(b),[]);}
 await assert.rejects(()=>generateScript(TOPICS[0],{hookVariant:'C'}),/variant/);
 const script=await generateScript(TOPICS[0]);script.hookVariant='C';await assert.rejects(()=>validateScript(script),/variant/);
});
test('CIA hook is a standalone sourced scenario with an unchanged explanatory body',async()=>{
 const a=await generateScript('tech-security-cia');const b=await generateScript('tech-security-cia',{hookVariant:'B'});
 assert.equal(b.lines[0].sourceField,'checkQuestions[2].prompt');
 assert.ok(b.lines.filter(line=>line.kind==='hook').some(line=>line.text.includes('どの要素が損なわれた')));
 assert.ok(b.lines.some(line=>line.text.includes('必要なときに使えること（可用性）')));
 assert.deepEqual(a.lines.filter(line=>line.kind!=='hook').map(line=>line.text),b.lines.filter(line=>line.kind!=='hook').map(line=>line.text));
});
