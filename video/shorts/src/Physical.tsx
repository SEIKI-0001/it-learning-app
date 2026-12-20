import React,{useRef,useLayoutEffect} from 'react';
import {AbsoluteFill,Audio,Sequence,Img,OffthreadVideo,staticFile,useCurrentFrame,cancelRender,Freeze} from 'remotion';
type Line={id:string;title:string;text:string;shot:string;from:number;frames:number};
export type PhysicalProps={title:string;frames:number;lines:Line[];voice:{credit:string}};
function Scene({line}:{line:Line}){
 const f=useCurrentFrame();
 // Actual 24fps Blender frames; no pretend signal simulation or generated interior.
 const mode=line.shot==='processor'?'explode':line.id==='p0'?'intro':line.id==='p5'?'assemble':null;
 const trim=mode==='assemble'?240:mode==='explode'?75:0;
 const limit=mode==='assemble'?120:mode==='intro'?60:105;
 const cutaway=line.shot==='usb'&&f>line.frames/2;
 return <AbsoluteFill>
 {mode?(f<limit?<OffthreadVideo src={staticFile('physical/motion.mp4')} trimBefore={trim} muted style={{width:'100%',height:'100%'}}/>:mode==='explode'?<Img src={staticFile('physical/processor.png')} style={{width:'100%',height:'100%'}}/>:<Freeze frame={limit-1}><OffthreadVideo src={staticFile('physical/motion.mp4')} trimBefore={trim} muted style={{width:'100%',height:'100%'}}/></Freeze>):<Img src={staticFile(`physical/${cutaway?'usb-cutaway':line.shot}.png`)} style={{width:'100%',height:'100%'}}/>}
 <div style={{position:'absolute',inset:0,background:'linear-gradient(#081522e8 0%,transparent 25%,transparent 65%,#081522f5 85%)'}}/>
 <div data-physical-text style={{position:'absolute',left:70,right:100,top:90,color:'#a6ffce',fontSize:27}}>基板の中を、役割で見る</div>
 <div data-physical-text style={{position:'absolute',left:70,right:100,top:155,color:'white',fontSize:60,fontWeight:800,lineHeight:1.35}}>{line.title}</div>
 {cutaway&&<div data-physical-text style={{position:'absolute',left:70,top:1380,fontSize:29,color:'#a6ffce'}}>説明用断面：金属外装の一部を除去<br/>接点形状・寸法は概略</div>}
 <div data-physical-text style={{position:'absolute',left:70,right:110,top:1530,color:'white',fontSize:38,lineHeight:1.5}}>{line.text}</div>
 <div data-physical-text style={{position:'absolute',left:70,right:100,bottom:80,fontSize:22,color:'#ccd5df'}}>公開寸法図に基づく簡略モデル / 分解距離は説明用<br/>VOICEVOX:四国めたん · HDRI: Sergej Majboroda / CC0</div>
 </AbsoluteFill>;
}
export function Physical(p:PhysicalProps){
 const f=useCurrentFrame(),ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{const b=ref.current?.getBoundingClientRect();if(!b?.width)return;for(const el of ref.current!.querySelectorAll<HTMLElement>('[data-physical-text]')){const r=el.getBoundingClientRect();if(r.bottom>b.bottom||r.right>b.right||el.scrollWidth>el.clientWidth+1)cancelRender(new Error('physical_caption_overflow'));}},[f]);
 return <AbsoluteFill ref={ref} style={{background:'#0b1826',fontFamily:'"Hiragino Sans", sans-serif'}}>{p.lines.map(l=><Sequence key={l.id} from={l.from} durationInFrames={l.frames+15}><Scene line={l}/><Audio src={staticFile(`physical/${l.id}.wav`)}/></Sequence>)}<Audio src={staticFile('audio/bgm.wav')} volume={.025} loop/></AbsoluteFill>;
}
