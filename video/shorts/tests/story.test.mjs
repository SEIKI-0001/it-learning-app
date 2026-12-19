import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TOPICS,generateScript,validateScript} from '../lib/source.mjs';
import {metadata} from '../lib/pipeline.mjs';
import {spokenText} from '../lib/quality.mjs';
test('story editions have distinct animated beats, credited voice, no service CTA',async()=>{
 for(const id of TOPICS){const s=await generateScript(id,{edition:'story'});assert.deepEqual(await validateScript(s),[]);assert.equal(s.voice.speaker,2);assert.ok(new Set(s.lines.map(l=>l.visual)).size>=5);for(const l of s.lines){assert.ok(l.sourceField);assert.doesNotThrow(()=>spokenText(l.text));}const m=metadata(s,'https://example.com');assert.ok(m.description.includes('VOICEVOX:四国めたん'));assert.ok(!m.description.includes('https://'));assert.equal(m.privacyStatus,'private');s.lines[0].headline='偽の見出し';assert.ok((await validateScript(s)).includes('script_changed'));}
});
test('story voice or editorial tampering rejected; classic stays canonical',async()=>{
 const s=await generateScript(TOPICS[0],{edition:'story'});s.voice.speaker=3;assert.ok((await validateScript(s)).includes('script_changed'));
 assert.deepEqual(await validateScript(await generateScript(TOPICS[0])),[]);
 await assert.rejects(()=>generateScript(TOPICS[0],{edition:'unknown'}));
});
import {buildWeeklyReport} from '../lib/analytics.mjs';
test('story experiments describe actual openings, keep low data inconclusive',()=>{
 const r=buildWeeklyReport({edition:'story',weekStart:'2026-12-14',weekEnd:'2026-12-20',videos:[]});
 assert.deepEqual(r.experiment.variants,{A:'scenario-first',B:'imagine-first'});assert.equal(r.conclusion,'insufficient_data');assert.ok(r.experiment.id.startsWith('story-'));
});
