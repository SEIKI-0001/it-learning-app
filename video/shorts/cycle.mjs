// Local scheduler entry: production and mock upload only. NEVER performs live uploads.
import {readFile,writeFile,mkdir,open,unlink,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {nextTopic,metadata} from './lib/pipeline.mjs';import {uploadPrivateVideo} from './lib/youtube.mjs';import {writeWeeklyReport} from './lib/analytics.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));const state=path.join(root,'state');await mkdir(state,{recursive:true});
const lock=await open(path.join(state,'cycle.lock'),'wx');
try{
 let history=[];try{history=JSON.parse(await readFile(path.join(state,'production.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 const topicId=nextTopic(history);
 execFileSync(process.execPath,[path.join(root,'run.mjs'),topicId],{stdio:'inherit'});
 const out=path.join(root,'out',topicId);const script=JSON.parse(await readFile(path.join(out,'script.json'),'utf8'));
 const quality=JSON.parse(await readFile(path.join(out,'quality.json'),'utf8'));if(quality.automatedChecks!=='passed')throw Error('quality_failed');
 const meta=metadata(script,process.env.SHORTS_SITE_URL??'https://shikaku-mochit.com');
 await writeFile(path.join(out,'metadata.json'),JSON.stringify(meta,null,2));
 const upload=await uploadPrivateVideo({file:path.join(out,'short.mp4'),...meta,mode:'mock',stateDir:path.join(state,'youtube')});
 history.push({topicId,createdAt:new Date().toISOString(),...upload});
 await writeFile(path.join(state,'production.json.tmp'),JSON.stringify(history,null,2));await rename(path.join(state,'production.json.tmp'),path.join(state,'production.json'));
 if(process.env.SHORTS_WEEKLY_INPUT){const input=JSON.parse(await readFile(process.env.SHORTS_WEEKLY_INPUT,'utf8'));await writeWeeklyReport({input,outputDir:path.join(state,'reports')});}
 console.log(JSON.stringify({topicId,mode:'mock',reviewRequired:quality.reviewRequired}));
}finally{await lock.close();await unlink(path.join(state,'cycle.lock'));}
