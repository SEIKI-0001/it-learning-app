import {test} from 'node:test';import assert from 'node:assert/strict';
import {collectBatch} from '../lib/collection.mjs';
test('scheduled collection keeps video metadata and unavailable analytics for report',async()=>{
 const result=await collectBatch({weekStart:'2026-11-23',weekEnd:'2026-11-29',videos:[{videoId:'abcdefghijk',topic:'dns',hook:'question-first',format:'explanation',durationSeconds:50}]},{read:async q=>({...q,metrics:{views:null}})});
 assert.equal(result.videos[0].topic,'dns');assert.equal(result.videos[0].metrics.views,null);assert.equal(result.videos[0].startDate,result.weekStart);
});
