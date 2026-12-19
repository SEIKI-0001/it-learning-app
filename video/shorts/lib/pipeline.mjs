import {TOPICS} from './source.mjs';
import {buildTrackingUrl} from './analytics.mjs';
export function nextTopic(history=[]){return [...TOPICS].sort((a,b)=>history.filter(x=>x.topicId===a).length-history.filter(x=>x.topicId===b).length)[0];}
export function metadata(script,baseUrl){
 if(script.edition==='story')return {title:`${script.title} #Shorts`,description:`${script.title}\n架空の場面・比喩による解説です。\n${script.voice.credit}\n出典: ${script.source.path} (${script.topicId})\n教材SHA256: ${script.source.sha256}\n図解・BGM: 自作`,tags:['雑学','しくみ',script.format],privacyStatus:'private'};
 return {title:`${script.title} | ITパスポート #Shorts`,description:`${script.title}を学ぼう。\n復習: ${buildTrackingUrl(baseUrl,script.topicId+(script.hookVariant==='B'?'-b':''))}\n出典: ${script.source.path} (${script.topicId})\n教材SHA256: ${script.source.sha256}\n図解・BGM: モチット自作素材\n音声の利用条件と教材の公開権利は公開前に確認してください。`,tags:['ITパスポート','初心者','学習',script.format],privacyStatus:'private'};
}
export function nextJob(history=[],experiment){
 const preferred=experiment?.nextVariant==='B'?'B':'A';
 for(const hookVariant of [preferred,preferred==='A'?'B':'A'])for(const topicId of TOPICS){
  if(history.some(x=>x.topicId===topicId&&(x.hookVariant??'A')===hookVariant))continue;
  return {topicId,hookVariant,assetId:topicId+(hookVariant==='B'?'-b':''),experimentId:experiment?.id??null};
 }
 return null;
}
