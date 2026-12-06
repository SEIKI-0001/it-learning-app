import {readFile,writeFile,mkdir} from 'node:fs/promises';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';
import {collectYouTubeMetrics,buildWeeklyReport,writeWeeklyReport} from './analytics.mjs';
export async function collectBatch(manifest,{read}={}){
 // Validate the complete manifest before the first external read.
 buildWeeklyReport({...manifest,videos:manifest.videos.map(v=>({...v,startDate:manifest.weekStart,endDate:manifest.weekEnd}))});
 if(typeof read!=='function')throw Error('reader_required');
 const videos=[];for(const v of manifest.videos){const snapshot=await read({videoId:v.videoId,startDate:manifest.weekStart,endDate:manifest.weekEnd});videos.push({...v,...snapshot});}
 return {...manifest,videos};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [, ,input,output,approval]=process.argv;
  if(!input||!output||approval!=='--approve-live-read'||process.env.YOUTUBE_LIVE_READ_APPROVED!=='yes')throw Error('approval_required');
  const manifest=JSON.parse(await readFile(input,'utf8'));
  const result=await collectBatch(manifest,{read:q=>collectYouTubeMetrics({...q,accessToken:process.env.YOUTUBE_ACCESS_TOKEN,liveReadApproved:true})});
  await mkdir(output,{recursive:true});await writeFile(join(output,`${result.weekStart}-snapshots.json`),JSON.stringify(result,null,2),{mode:0o600});
  const report=await writeWeeklyReport({input:result,outputDir:output});console.log(JSON.stringify({weekStart:report.weekStart,conclusion:report.conclusion}));
 }catch{console.error('collection_failed: check approval, manifest and local state');process.exitCode=1;}
}
