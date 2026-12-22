export function validateSetting(setting) {
 const coordinates=['roomBottom','plinthTop','plinthBottom','ground','serverBottom',
  'servicePadTop','servicePadBottom','nearBank','farBank','water','houseBack','serviceFront','farGround'];
 if(!coordinates.every(k=>Number.isFinite(setting?.[k])))throw Error('missing_setting_bounds');
 const s=setting;
 for(const [top,bottom] of [[s.roomBottom,s.plinthTop],[s.serverBottom,s.servicePadTop],
  [s.plinthBottom,s.ground],[s.servicePadBottom,s.farGround]]) {
  if(Math.abs(top-bottom)>1)throw Error('unsupported_setting');
 }
 if(s.plinthTop<=s.ground||s.servicePadTop<=s.farGround||s.nearBank>=s.farBank||
    s.water>=Math.min(s.ground,s.farGround)||s.houseBack>s.nearBank||s.serviceFront<s.farBank)
  throw Error('invalid_setting_dimensions');
 for(const part of ['terrace','planting','bridge','canal','neighbourhood','windowView','quay','serverRoom'])
  if(!s.features?.includes(part))throw Error('missing_setting_feature');
}

export function validateHomeModel(model,asset){
 const c=model.character,r=model.room;
 if(!c||c.id!==asset.id||c.sha256!==asset.blendSha256||c.license!=='CC-BY-4.0'||c.credit!==asset.credit||!c.credit||c.rig!=='RIG-Snow'||c.autoScriptsEnabled!==false)throw Error('character_integrity_failed');
 for(const name of ['GEO-snow-body','GEO-snow-head','GEO-snow-shirt','GEO-snow-pants','GEO-snow-eyes'])if(!c.bodyMeshes?.includes(name))throw Error('missing_human_geometry');
 for(const name of ['phone','waiting','reaction','home','network'])if(!model.shots?.includes(name))throw Error('missing_character_shot');
 if(!r||![r.widthMm,r.depthMm,r.wallHeightMm].every(Number.isFinite)||r.widthMm<3000||r.depthMm<2500||r.wallHeightMm<2000||r.cutaway!==true)throw Error('room_scale_failed');
 for(const name of ['Sofa','Window','Linen curtain','Bookshelf','Floor lamp','Living room rug'])if(!model.roomFeatures?.includes(name))throw Error('missing_room_furniture');
}
