import {storyEdition} from './stories.mjs';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export const TOPICS=['tech-binary-data','tech-network-address','tech-security-cia'];
const FILE='data/topics/technology.ts';
const repo=new URL('../../../',import.meta.url);
function literal(n){
 if(ts.isStringLiteral(n)||ts.isNumericLiteral(n)) return ts.isNumericLiteral(n)?Number(n.text):n.text;
 if(ts.isArrayLiteralExpression(n)) return n.elements.map(literal);
 if(ts.isObjectLiteralExpression(n)) return Object.fromEntries(n.properties.map(p=>{if(!ts.isPropertyAssignment(p))throw Error('unsupported_source');return [p.name.text,literal(p.initializer)];}));
 if(n.kind===ts.SyntaxKind.TrueKeyword)return true;if(n.kind===ts.SyntaxKind.FalseKeyword)return false;
 throw Error('unsupported_source');
}
export async function generateScript(topicId,{hookVariant='A',edition='classic'}={}){
 if(!['classic','story'].includes(edition))throw Error('unsupported_edition');
 if(!['A','B'].includes(hookVariant))throw Error('unsupported_hook_variant');
 if(!TOPICS.includes(topicId))throw Error('unsupported_topic');
 const raw=await readFile(new URL(FILE,repo),'utf8');
 const ast=ts.createSourceFile(FILE,raw,ts.ScriptTarget.Latest,true);
 let topic;
 function visit(n){if(ts.isObjectLiteralExpression(n)&&n.properties.some(p=>ts.isPropertyAssignment(p)&&p.name.text==='id'&&p.initializer.text===topicId)){topic=literal(n);return;}ts.forEachChild(n,visit);}
 visit(ast);if(!topic)throw Error('source_missing');
 const format=['quiz','explanation','comparison'][TOPICS.indexOf(topicId)];
 const q=topic.checkQuestions[0];
 const lines=[];
 function add(text,kind,sourceField){for(const part of text.match(/[^。！？]+[。！？]?/gu)??[]){lines.push({id:`line-${lines.length}`,text:part,kind,sourceField});}}
 const hookQuestionIndex=topicId==='tech-security-cia'?2:0;
 add(hookVariant==='B'?topic.checkQuestions[hookQuestionIndex].prompt:topic.conceptCard.heading,'hook',hookVariant==='B'?`checkQuestions[${hookQuestionIndex}].prompt`:'conceptCard.heading');
 add(topic.conceptCard.body,'explain','conceptCard.body');
 add(topic.conceptCard.analogy,'example','conceptCard.analogy');
 if(format==='quiz'){add(q.prompt,'question','checkQuestions[0].prompt');add(q.explanation,'answer','checkQuestions[0].explanation');}
 add(topic.summary,'summary','summary');
 // Scene selection is tied to the quoted narration; elapsed time never selects a card.
 let binaryDiagram;
 if(topicId==='tech-binary-data'){
  const bits=q.prompt.match(/「([01]+)」/)?.[1];
  const answer=q.choices.find(choice=>choice.key===q.correctChoice)?.text;
  if(bits!=='0101'||answer!=='5'||parseInt(bits,2)!==Number(answer)||!q.explanation.includes('4＋1なので5'))throw Error('unsupported_binary_storyboard');
  binaryDiagram={type:'comparison',title:'2進数の「0101」',rows:[...bits].map((bit,index)=>({label:`${2**(bits.length-index-1)}の位`,cells:[`${bit}（${bit==='1'?'点灯':'消灯'}）`]}))};
 }
 const storyboard=lines.map(line=>{
  const diagram=binaryDiagram&&line.kind!=='summary'?{...binaryDiagram,title:line.kind==='answer'?'0101 → 4 + 1 = 5':binaryDiagram.title}:topic.conceptCard.diagram;
  const nodes=diagram.rows??diagram.steps??diagram.items??[];
  const activeIndices=diagram===topic.conceptCard.diagram?nodes.flatMap((node,index)=>line.text.includes(node.label??node.title)?[index]:[]):line.kind==='answer'?[1,3]:[];
  return {lineId:line.id,diagram,activeIndices};
 });
 const base={version:1,topicId,hookVariant,title:topic.title,format,storyboard,source:{path:FILE,sha256:createHash('sha256').update(raw).digest('hex'),topicId},diagram:topic.conceptCard.diagram,lines,rights:{text:'repository-authored teaching content; owner confirmation required',visual:'code-generated diagram',music:'repository synthesized audio'},reviewRequired:['semantic_accuracy','pronunciation_listen','rights_owner_confirmation','visual_frames']};
 return edition==='story'?storyEdition(base):base;
}
export async function validateScript(script){
 const canonical=await generateScript(script.topicId,{hookVariant:script.hookVariant,edition:script.edition??'classic'});const errors=[];
 if(JSON.stringify(script.source)!==JSON.stringify(canonical.source))errors.push('source_changed');
 for(const key of ['edition','voice','editorial','seriesLabel','version','hookVariant','title','format','lines','diagram','storyboard','rights','reviewRequired'])if(JSON.stringify(script[key])!==JSON.stringify(canonical[key])){errors.push('script_changed');break;}
 return errors;
}
