import {createHash} from 'node:crypto';
import {timeline,checkTimeline} from '../shorts/lib/quality.mjs';
export function validateEpisodeProps(props,episode){
 if(createHash('sha256').update(JSON.stringify(episode)).digest('hex')!==props.scriptSha256)throw Error('script_changed');
 for(const key of ['id','title','voice','source','limitations'])if(JSON.stringify(props[key])!==JSON.stringify(episode[key]))throw Error('script_changed');
 if(props.lines?.length!==episode.lines.length)throw Error('script_changed');
 const expected=timeline(episode.lines.map((l,i)=>({...l,seconds:props.lines[i].seconds})));
 if(JSON.stringify(expected.lines)!==JSON.stringify(props.lines)||expected.frames!==props.frames||checkTimeline(props).length)throw Error('timeline_or_script_changed');
}
// Catastrophic exposure/blank-frame guard for this dark studio design, not an aesthetic score.
export function checkFramePixels(rgb){
 if(rgb.length<300||rgb.length%3)throw Error('invalid_frame_pixels');
 let white=0,sum=0,squared=0;
 for(let i=0;i<rgb.length;i+=3){if(rgb[i]>245&&rgb[i+1]>245&&rgb[i+2]>245)white++;const l=(rgb[i]+rgb[i+1]+rgb[i+2])/3;sum+=l;squared+=l*l;}
 const count=rgb.length/3,whiteRatio=white/count,variance=squared/count-(sum/count)**2;
 if(whiteRatio>.9||variance<4)throw Error('blank_or_overexposed_frame');
 return {whiteRatio,luminanceVariance:variance};
}
