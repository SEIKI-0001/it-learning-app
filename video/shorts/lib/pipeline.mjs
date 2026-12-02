import {TOPICS} from './source.mjs';
import {buildTrackingUrl} from './analytics.mjs';
export function nextTopic(history=[]){return [...TOPICS].sort((a,b)=>history.filter(x=>x.topicId===a).length-history.filter(x=>x.topicId===b).length)[0];}
export function metadata(script,baseUrl){
 return {title:`${script.title} | ITパスポート #Shorts`,description:`${script.title}を学ぼう。\n復習: ${buildTrackingUrl(baseUrl,script.topicId)}\n出典: ${script.source.path} (${script.topicId})\n教材SHA256: ${script.source.sha256}\n図解・BGM: モチット自作素材\n音声の利用条件と教材の公開権利は公開前に確認してください。`,tags:['ITパスポート','初心者','学習',script.format],privacyStatus:'private'};
}
