import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateHomeModel} from '../home-contract.mjs';
const asset=JSON.parse(await readFile(new URL('../character-asset.json',import.meta.url)));
const model={shots:['phone','waiting','reaction','courtyard','facade','home','network'],perspective:'PERSP',licensedEnvironment:'garden-nook',room:{widthMm:9200,depthMm:10800,wallHeightMm:3168,cutaway:false},roomFeatures:['Lounge seat','Lounge back','Walnut tabletop','Paper lantern','Window','Reflecting pool','Roof slab','Opal pendant','Concrete hearth','Raft foundation'],character:{performance:[{handHeightMm:600,jaw:0},{blink:1},{handHeightMm:830,jaw:.29}],id:asset.id,sha256:asset.sha256,license:asset.license,credit:asset.credit,rig:'Courtyard performer',autoScriptsEnabled:false,bodyMeshes:['Body','Hair','Shoes','Skin_tee','Top_tee','Trousers']}};
test('a licensed person with face, clothing and a furnished room passes',()=>assert.doesNotThrow(()=>validateHomeModel(model,asset)));
test('missing person, expression shots or furniture cannot silently pass',()=>{
 for(const change of [m=>delete m.character,m=>m.character.bodyMeshes=['Body'],m=>m.shots=['phone','home','network'],m=>m.roomFeatures=['Sofa'],m=>m.room.widthMm=NaN]){const m=structuredClone(model);change(m);assert.throws(()=>validateHomeModel(m,asset));}
});
test('license, attribution, asset integrity and disabled auto scripts are required',()=>{
 for(const change of [m=>m.character.sha256='changed',m=>m.character.credit='',m=>m.character.license='unknown',m=>m.character.autoScriptsEnabled=true]){const m=structuredClone(model);change(m);assert.throws(()=>validateHomeModel(m,asset));}
});
test('an orthographic cutaway or missing courtyard cannot replace the house',()=>{
 for(const change of [m=>m.perspective='ORTHO',m=>m.room.cutaway=true,m=>m.roomFeatures.splice(2,1),m=>m.licensedEnvironment='studio-small-09']){
  const candidate=structuredClone(model);
  change(candidate);
  assert.throws(()=>validateHomeModel(candidate,asset));
 }
});

test('the reaction changes face and hand and the furniture remains present',()=>{
 for(const change of [m=>delete m.character.performance,m=>m.character.performance[1].blink=0,
  m=>m.character.performance[2].jaw=0,m=>m.character.performance[2].handHeightMm=600,
  m=>m.roomFeatures=m.roomFeatures.filter(name=>name!=='Walnut tabletop')]){
  const copy=structuredClone(model);
  change(copy);
  assert.throws(()=>validateHomeModel(copy,asset));
 }
});
