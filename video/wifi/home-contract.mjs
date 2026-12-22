export function validateHomeModel(model,asset){
 const c=model.character,r=model.room;
 if(!c||c.id!==asset.id||c.sha256!==asset.blendSha256||c.license!=='CC-BY-4.0'||c.credit!==asset.credit||!c.credit||c.rig!=='RIG-Snow'||c.autoScriptsEnabled!==false)throw Error('character_integrity_failed');
 for(const name of ['GEO-snow-body','GEO-snow-head','GEO-snow-shirt','GEO-snow-pants','GEO-snow-eyes'])if(!c.bodyMeshes?.includes(name))throw Error('missing_human_geometry');
 for(const name of ['phone','waiting','reaction','courtyard','facade','home','network'])if(!model.shots?.includes(name))throw Error('missing_character_shot');
 if(!r||![r.widthMm,r.depthMm,r.wallHeightMm].every(Number.isFinite)||r.widthMm<8000||r.depthMm<9000||r.wallHeightMm<3000||r.cutaway!==false||model.perspective!=='PERSP'||model.licensedEnvironment!=='garden-nook')throw Error('room_scale_failed');
 for(const name of ['Lounge','Window','Reflecting pool','Roof slab','Opal pendant','Concrete hearth','Raft foundation'])if(!model.roomFeatures?.includes(name))throw Error('missing_room_furniture');
}
