// Safe scheduler entry. Never calls live upload; a finite catalog idles when exhausted.
import {readFile,writeFile,mkdir,open,unlink,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {nextJob} from './lib/pipeline.mjs';import {uploadPrivateVideo} from './lib/youtube.mjs';import {writeWeeklyReport} from './lib/analytics.mjs';import {verifyMedia} from './lib/media.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));const state=path.join(root,'state');await mkdir(state,{recursive:true});
const lock=await open(path.join(state,'cycle.lock'),'wx');
try{
 let history=[];try{history=JSON.parse(await readFile(path.join(state,'production.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(!Array.isArray(history))throw Error('invalid_production_history');
 let experiment;
 if(process.env.SHORTS_WEEKLY_INPUT){const input=JSON.parse(await readFile(process.env.SHORTS_WEEKLY_INPUT,'utf8'));experiment=(await writeWeeklyReport({input,outputDir:path.join(state,'reports')})).experiment;}
 const job=nextJob(history,experiment);
 if(!job){console.log(JSON.stringify({state:'catalog_exhausted',action:'review results and extend sourced catalog; no duplicate rendering'}));}
 else{
  const {topicId,hookVariant,assetId}=job;
  execFileSync(process.execPath,[path.join(root,'run.mjs'),topicId,hookVariant],{stdio:'inherit'});
  const out=path.join(root,'out',assetId);const quality=await verifyMedia(assetId);
  const meta=JSON.parse(await readFile(path.join(out,'metadata.json'),'utf8'));
  const upload=await uploadPrivateVideo({file:path.join(out,'short.mp4'),...meta,mode:'mock',stateDir:path.join(state,'youtube')});
  history.push({...job,hook:hookVariant==='A'?'definition-first':'question-first',createdAt:new Date().toISOString(),...upload});
  await writeFile(path.join(state,'production.json.tmp'),JSON.stringify(history,null,2));await rename(path.join(state,'production.json.tmp'),path.join(state,'production.json'));
  console.log(JSON.stringify({assetId,mode:'mock',reviewRequired:quality.reviewRequired}));
 }
}finally{await lock.close();await unlink(path.join(state,'cycle.lock'));}
