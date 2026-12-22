export function validateHomeModel(model,asset){
 const c=model.character,r=model.room;
 if(!c||asset.id!=='mei-casual'||asset.license!=='MIT'||c.id!==asset.id||c.sha256!==asset.sha256||c.license!=='MIT'||c.credit!==asset.credit||!c.credit||c.rig!=='Courtyard performer'||c.autoScriptsEnabled!==false)throw Error('character_integrity_failed');
 const [waiting,blink,stop]=c.performance??[];
 if(![waiting?.handHeightMm,stop?.handHeightMm,waiting?.jaw,stop?.jaw,blink?.blink].every(Number.isFinite)||
    stop.handHeightMm-waiting.handHeightMm<90||stop.jaw-waiting.jaw<.1||blink.blink<.85)throw Error('missing_character_reaction');
 for(const name of ['Body','Hair','Shoes','Skin_tee','Top_tee','Trousers'])if(!c.bodyMeshes?.includes(name))throw Error('missing_human_geometry');
 for(const name of ['phone','waiting','reaction','courtyard','facade','home','network'])if(!model.shots?.includes(name))throw Error('missing_character_shot');
 if(!r||![r.widthMm,r.depthMm,r.wallHeightMm].every(Number.isFinite)||r.widthMm<8000||r.depthMm<9000||r.wallHeightMm<3000||r.cutaway!==false||model.perspective!=='PERSP'||model.licensedEnvironment!=='garden-nook')throw Error('room_scale_failed');
 for(const name of ['Lounge seat','Lounge back','Walnut tabletop','Paper lantern','Window','Reflecting pool','Roof slab','Opal pendant','Concrete hearth','Raft foundation'])if(!model.roomFeatures?.includes(name))throw Error('missing_room_furniture');
}
