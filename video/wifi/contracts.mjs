import {validateEpisodeProps} from '../physical/contracts.mjs';
import {visualState} from './state.mjs';
export {visualState} from './state.mjs';
export function validateLearning(e){
 if(!e.learning?.objective||!e.learning.topicIds?.length||e.learning.terms?.length!==2)throw Error('missing_learning');
 const sources=new Set(e.sources.map(s=>s.id));
 if(new Set(e.lines.map(l=>l.stage)).size!==e.lines.length)throw Error('duplicate_stage');
 for(const l of e.lines){visualState(l.stage);if(!l.sourceIds?.length||l.sourceIds.some(s=>!sources.has(s)))throw Error('missing_source');}
 const q=e.lines.findIndex(l=>l.stage==='question'),a=e.lines.findIndex(l=>l.stage==='answer');
 if(q<0||a!==q+1||!Number.isFinite(e.lines[q].holdSeconds)||e.lines[q].holdSeconds<3||!e.lines[a].title.includes(e.assessment.answer)||e.assessment.answer!=='間違い'||e.assessment.kind!=='original')throw Error('invalid_assessment');
}
export function validateWifiProps(p,e){
 validateLearning(e);validateEpisodeProps(p,e);
 for(const key of ['learning','sources','assessment','story'])if(JSON.stringify(p[key])!==JSON.stringify(e[key]))throw Error('learning_metadata_changed');
}
