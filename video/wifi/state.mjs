export function visualState(stage){
 if(!['live','hook','home','lan','expand','internet','blocked','contrast','question','answer','recap'].includes(stage))throw Error('unknown_stage');
 return {local:true,external:!['hook','blocked','contrast','question','answer'].includes(stage),answer:stage==='answer'};
}
