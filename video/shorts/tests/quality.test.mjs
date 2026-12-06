import {test} from 'node:test';import assert from 'node:assert/strict';
import {timeline,checkTimeline,spokenText} from '../lib/quality.mjs';
test('voice durations drive exact nonoverlapping captions and reject missing audio',()=>{
 const t=timeline([{id:'a',text:'IPアドレス',seconds:20},{id:'b',text:'DNS',seconds:25}]);
 assert.equal(t.lines[1].from,615);assert.deepEqual(checkTimeline(t),[]);
 assert.throws(()=>timeline([{id:'a',seconds:0}]));
 t.lines[1].from=1;assert.ok(checkTimeline(t).includes('overlap'));
});
test('pronunciation dictionary and limits prevent unchecked Latin readings',()=>{
 assert.equal(spokenText('IPアドレスとDNS'),'アイピーアドレスとディーエヌエス');
 assert.throws(()=>spokenText('UNKNOWN'));
 assert.ok(checkTimeline({frames:60,lines:[]}).includes('duration'));
});
