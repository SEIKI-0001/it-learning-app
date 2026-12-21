import {validateEpisodeProps} from '../physical/contracts.mjs';
import {visualState} from './state.mjs';
export {visualState} from './state.mjs';
// Independent editorial contract: changing the episode does not implicitly
// approve a new curriculum goal or a replacement source.
const approved={
 objective:'無線LANへの接続とインターネットへの接続を区別し、別の場面でも説明できる',
 topicIds:['tech-lan-wan','tech-web-internet-basics'],terms:['無線LAN','インターネット'],
 sources:{ipa:'https://www.ipa.go.jp/shiken/syllabus/omgdg50000005kn1-att/syllabus_ip_ver6_5.pdf',google:'https://support.google.com/chromecast/answer/7029485?hl=en'},
};
export function validateLearning(e){
 if(!e.learning?.objective||!e.learning.topicIds?.length||e.learning.terms?.length!==2)throw Error('missing_learning');
 for(const key of ['objective','topicIds','terms'])if(JSON.stringify(e.learning[key])!==JSON.stringify(approved[key]))throw Error('unapproved_learning');
 for(const [id,url] of Object.entries(approved.sources))if(e.sources.filter(s=>s.id===id&&s.url===url).length!==1)throw Error('unapproved_source');
 if(e.sources.some(s=>!Object.hasOwn(approved.sources,s.id)&&(s.id!=='scenario'||s.kind!=='original-fiction')))throw Error('unapproved_source');
 const sources=new Set(e.sources.map(s=>s.id));
 if(sources.size!==e.sources.length)throw Error('duplicate_source');
 if(new Set(e.lines.map(l=>l.stage)).size!==e.lines.length)throw Error('duplicate_stage');
 for(const l of e.lines){visualState(l.stage);if(!l.sourceIds?.length||l.sourceIds.some(s=>!sources.has(s)))throw Error('missing_source');}
 const q=e.lines.findIndex(l=>l.stage==='question'),a=e.lines.findIndex(l=>l.stage==='answer');
 if(q<0||a!==q+1||!Number.isFinite(e.lines[q].holdSeconds)||e.lines[q].holdSeconds<3||!e.lines[a].title.includes(e.assessment.answer)||e.assessment.answer!=='間違い'||e.assessment.kind!=='original')throw Error('invalid_assessment');
}
export function validateWifiProps(p,e){
 validateLearning(e);validateEpisodeProps(p,e);
 for(const key of ['learning','sources','assessment','story'])if(JSON.stringify(p[key])!==JSON.stringify(e[key]))throw Error('learning_metadata_changed');
}
