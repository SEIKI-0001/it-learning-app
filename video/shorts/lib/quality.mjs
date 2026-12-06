export const FPS=30;
export function spokenText(text){
 const dict={'example.com':'イグザンプルドットコム','DNS':'ディーエヌエス','CIA':'シーアイエー','IP':'アイピー','KB':'キロバイト','MB':'メガバイト','0101':'ゼロイチゼロイチ','2進数':'にしんすう'};
 let out=text;for(const [k,v] of Object.entries(dict))out=out.replaceAll(k,v);
 if(/[A-Za-z]/.test(out))throw Error('unknown_pronunciation');return out;
}
export function timeline(lines){
 let cursor=0;const result=lines.map(l=>{if(!Number.isFinite(l.seconds)||l.seconds<=0)throw Error('missing_audio');const frames=Math.ceil(l.seconds*FPS);const out={...l,from:cursor,frames};cursor+=frames+15;return out;});
 return {lines:result,frames:cursor};
}
export function checkTimeline(t){
 const errors=[];if(!Number.isInteger(t.frames)||t.frames<45*FPS||t.frames>90*FPS)errors.push('duration');
 let end=0;for(const l of t.lines){if(l.from<end)errors.push('overlap');if(l.text.length>135)errors.push('caption_overflow');if(!Number.isInteger(l.frames)||l.frames<=0)errors.push('missing_audio');end=l.from+l.frames;if(end>t.frames)errors.push('out_of_bounds');}
 if(!t.lines.length)errors.push('missing_audio');return [...new Set(errors)];
}
