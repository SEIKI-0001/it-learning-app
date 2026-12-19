import React,{useLayoutEffect,useRef} from 'react';
import {AbsoluteFill,Audio,Sequence,staticFile,useCurrentFrame,interpolate,cancelRender} from 'remotion';
type Beat={id:string;text:string;kind:string;visual:string;headline:string;from:number;frames:number};
export type StoryProps={topicId:string;assetId?:string;seriesLabel?:string;voice?:{credit:string};frames:number;lines:Beat[]};
const ink='#f5f2e9',mint='#a6ffce',orange='#ffad66';
function Picture({topic,visual,f}:{topic:string;visual:string;f:number}){
 const pulse=(Math.sin(f/8)+1)/2,move=interpolate(f,[0,75],[0,1],{extrapolateRight:'clamp'});
 const text=(x:number,y:number,t:string,size=38,color=ink)=><text x={x} y={y} textAnchor="middle" fontSize={size} fill={color} fontWeight="800">{t}</text>;
 if(topic==='tech-binary-data'){
 const all=['all','double'].includes(visual),lit=['lights','sum','all','double','shop'].includes(visual);
 return <svg viewBox="0 0 920 760" width="100%" height="760">
 <path d="M50 180L460 40L870 180V650L460 740L50 650Z" fill="#203649"/>
 {text(460,135,['intro','shop'].includes(visual)?'0と1の店':'4つのスイッチ',42)}
 {[8,4,2,1].map((n,i)=>{const on=lit&&(all||i===1||i===3),x=115+i*230;return <g key={n} transform={`translate(${x},270)`}><path d="M-85 0L0 -35L85 0L0 35Z" fill="#40546a"/><path d="M-85 0V190L0 225V35Z" fill="#172535"/><path d="M0 35L85 0V190L0 225Z" fill="#2b4358"/><circle cy={90} r={52} fill={on?mint:'#455366'} opacity={on?0.85+pulse*.15:1}/>{text(0,106,(on||visual==='bits'&&(i===1||i===3))?'1':'0',48,on?'#122b24':ink)}{text(0,-60,String(n),48)}{text(0,290,on?`${n}円`:'0円',32,on?mint:'#97a3ad')}</g>})}
 {text(460,685,visual==='all'?'8 + 4 + 2 + 1 = 15':visual==='double'?'4桁：16通り → 5桁：32通り':lit?'4 + 1 = 5':'0101 = ?',44,mint)}
 </svg>;
 }
 if(topic==='tech-network-address'){
 const lookup=['lookup','route','delivery'].includes(visual),delivery=visual==='delivery';
 return <svg viewBox="0 0 920 760" width="100%" height="760">
 <path d="M90 500L450 250L830 500L460 740Z" fill="#203649"/>
 <path d="M170 520L460 350M170 520H750" fill="none" stroke="#6e8498" strokeWidth={12} strokeDasharray="18 14"/>
 {[{x:170,y:400,t:'あなた',c:mint},{x:460,y:210,t:'住所案内',c:orange},{x:750,y:400,t:'サイト',c:'#b8b0ff'}].map(n=><g key={n.t} transform={`translate(${n.x},${n.y})`}><path d="M-80 0L0 -45L80 0V115L0 160L-80 115Z" fill={n.c}/><path d="M0 45L80 0V115L0 160Z" fill="#000" opacity={.17}/><rect x={-50} y={20} width={40} height={40} rx={6} fill="#203649"/>{text(0,220,n.t,34)}</g>)}
 {lookup&&<g transform={`translate(${delivery?170+580*move:170+290*move},${delivery?520:520-170*move})`}><rect x={-70} y={-30} width={140} height={60} rx={12} fill={ink}/>{text(0,12,delivery?'通信':'名前',28,'#152a3a')}</g>}
 {text(460,85,lookup?'名前を住所に変換':'どこへ届ける？',48)}
 {text(460,725,visual==='route'?'ドメイン名 → IPアドレス':delivery?'案内のあと、行き先と通信':'※ 街と配達にたとえた模式図',32,mint)}
 </svg>;
 }
 const opened=['open','balance'].includes(visual),integrity=visual==='integrity';
 return <svg viewBox="0 0 920 760" width="100%" height="760">
 <ellipse cx={460} cy={675} rx={300} ry={45} fill="#000" opacity={.25}/>
 <path d="M240 160L600 100L760 200V590L600 680L240 590Z" fill="#40566e"/>
 <rect x={260} y={185} width={340} height={390} rx={30} fill="#0c1a27"/>
 <rect x={335} y={270} width={180} height={235} rx={12} fill={ink}/>
 {text(425,345,'大切な',32,'#1c3143')}{text(425,390,'ノート',32,'#1c3143')}
 {integrity&&text(425,455,'書換え ×',30,'#b43737')}
 <g transform={`translate(${opened?160*move:0},0)`} opacity={opened?1-move*.85:1}>
 <rect x={260} y={185} width={340} height={390} rx={30} fill="#7890a5" stroke="#a5b9c9" strokeWidth={8}/><circle cx={430} cy={380} r={78} fill="#40566e" stroke={mint} strokeWidth={9}/><path d="M430 320V440M370 380H490" stroke={mint} strokeWidth={12}/></g>
 {text(460,80,visual==='locked'?'あなたも入れない！':opened?'必要なとき、使える':'秘密なら、それで安全？',45,opened?mint:orange)}
 {text(460,735,visual==='privacy'?'見ていい人だけ':integrity?'中身を正しく保つ':opened?'機密性 + 完全性 + 可用性':'開かない ≠ 安全',38,mint)}
 </svg>;
}
function BeatScene({line,topic}:{line:Beat;topic:string}){
 const f=useCurrentFrame();
 // Sentence-sized narration stays fully visible; animation follows each beat.
 return <AbsoluteFill>
 <div data-story-text style={{position:'absolute',top:240,left:85,right:110,fontSize:64,fontWeight:900,lineHeight:1.25,color:line.kind==='answer'?mint:ink}}>{line.headline}</div>
 <div style={{position:'absolute',top:430,left:70,right:90,transform:`translateY(${interpolate(f,[0,10],[24,0],{extrapolateRight:'clamp'})}px)`}}><Picture topic={topic} visual={line.kind==='hook'&&topic==='tech-binary-data'?'intro':line.visual} f={f}/></div>
 <div data-story-text style={{position:'absolute',top:1280,left:85,right:125,fontSize:43,lineHeight:1.65,fontWeight:650,color:ink}}>{line.text}</div>
 </AbsoluteFill>;
}
export function Story(p:StoryProps){
 const f=useCurrentFrame(),ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{const root=ref.current;if(!root)return;const b=root.getBoundingClientRect();if(!b.width)return;for(const el of root.querySelectorAll<HTMLElement>('[data-story-text], svg text')){const r=el.getBoundingClientRect();if(r.bottom>b.bottom||r.right>b.right||r.left<b.left||(el instanceof HTMLElement&&el.scrollWidth>el.clientWidth+1))cancelRender(new Error(`story_text_overflow: ${el.textContent}`));}},[f]);
 return <AbsoluteFill ref={ref} style={{background:'radial-gradient(ellipse at 50% 40%, #243f52, #0c1825 75%)',fontFamily:'"Hiragino Sans", "Noto Sans JP", sans-serif',color:ink}}>
 <div data-story-text style={{position:'absolute',top:110,left:85,fontSize:28,letterSpacing:5,color:mint}}>もしものIT実験室 / {p.seriesLabel}</div>
 {p.lines.map((l,i)=><Sequence key={l.id} from={l.from} durationInFrames={l.frames+15}><BeatScene line={l} topic={p.topicId}/><Audio src={staticFile(`${p.assetId}/${l.id}.wav`)}/>{l.kind==='answer'&&<Audio src={staticFile('audio/sfx-correct.wav')} volume={.09}/>}<div style={{position:'absolute',top:180,left:85,color:orange,fontSize:25}}>{String(i+1).padStart(2,'0')} / {p.lines.length}</div></Sequence>)}
 <Audio src={staticFile('audio/bgm.wav')} volume={.035} loop/>
 <div style={{position:'absolute',bottom:165,left:85,fontSize:24,color:'#b3c1cd'}}>{p.voice?.credit} / 架空の場面・比喩による解説</div>
 <div style={{position:'absolute',bottom:110,left:85,height:5,width:850,background:'#344654'}}><div style={{height:5,width:`${f/p.frames*100}%`,background:mint}}/></div>
 </AbsoluteFill>;
}
