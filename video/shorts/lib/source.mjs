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
export async function generateScript(topicId){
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
 add(format==='quiz'?q.prompt:topic.conceptCard.heading,'hook',format==='quiz'?'checkQuestions[0].prompt':'conceptCard.heading');
 add(topic.conceptCard.body,'explain','conceptCard.body');
 add(topic.conceptCard.analogy,'example','conceptCard.analogy');
 if(format==='quiz')add(q.explanation,'answer','checkQuestions[0].explanation');
 add(topic.summary,'summary','summary');
 return {version:1,topicId,title:topic.title,format,source:{path:FILE,sha256:createHash('sha256').update(raw).digest('hex'),topicId},diagram:topic.conceptCard.diagram,lines,rights:{text:'repository-authored teaching content; owner confirmation required',visual:'code-generated diagram',music:'repository synthesized audio'},reviewRequired:['semantic_accuracy','pronunciation_listen','rights_owner_confirmation','visual_frames']};
}
export async function validateScript(script){
 const canonical=await generateScript(script.topicId);const errors=[];
 if(script.source?.sha256!==canonical.source.sha256)errors.push('source_changed');
 for(const key of ['version','title','format','lines','diagram','rights','reviewRequired'])if(JSON.stringify(script[key])!==JSON.stringify(canonical[key])){errors.push('script_changed');break;}
 return errors;
}
