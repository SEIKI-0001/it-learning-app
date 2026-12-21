import {Physical} from './Physical';
import {Wifi} from './Wifi';
import {Story,type StoryProps} from './Story';
import React, {useLayoutEffect,useRef} from 'react';
import {registerRoot,Composition,AbsoluteFill,Audio,Sequence,staticFile,useCurrentFrame,interpolate,cancelRender,useRemotionEnvironment} from 'remotion';
import {C,FONT} from '../../tutorial/src/theme';
type Line={id:string;text:string;kind:string;from:number;frames:number};
type Diagram={title:string;rows?:{label:string;cells:string[]}[];steps?:{label:string;description:string}[];items?:{title:string;body:string}[]};
type Storyboard={lineId:string;diagram:Diagram;activeIndices:number[]};
type Props={assetId?:string;topicId:string;title:string;format:string;frames:number;lines:Line[];diagram:Diagram;storyboard?:Storyboard[]};
const defaults:Props={topicId:'preview',title:'ITパスポート',format:'explanation',frames:1800,lines:[],diagram:{title:'教材から学ぶ'}};
function Scene({line,diagram,activeIndices=[]}: {line:Line;diagram:Diagram;activeIndices?:number[]}){
 const frame=useCurrentFrame();
 const nodes=diagram.rows?.map(x=>({title:x.label,body:x.cells.join(' / ')}))??diagram.steps?.map(x=>({title:x.label,body:x.description}))??diagram.items??[];
 return <div data-quality-scene style={{position:'absolute',left:0,right:0,padding:'0 80px',top:360,bottom:210}}>
  <div data-quality-text style={{fontSize:32,color:C.brand600,fontWeight:700,letterSpacing:3}}>{({hook:'まず考えよう',explain:'しくみを図解',example:'身近な例で理解',question:'もう一度考えよう',answer:'答え合わせ',summary:'今日のまとめ'} as Record<string,string>)[line.kind]}</div>
  <div data-quality-text style={{fontSize:43,fontWeight:800,margin:'22px 0 35px'}}>{diagram.title}</div>
  <div data-quality-diagram style={{display:'flex',flexDirection:'column',gap:18}}>{nodes.map((n,i)=><div key={i} style={{display:'flex',alignItems:'center',gap:24,padding:'22px 24px',borderRadius:24,background:activeIndices.includes(i)?C.brand100:C.white,border:`3px solid ${C.brand200}`,transform:`translateY(${interpolate(frame,[0,12],[15,0],{extrapolateRight:'clamp'})}px)`}}><div data-quality-text style={{fontSize:36,fontWeight:800,minWidth:160,color:C.brand700}}>{n.title}</div><div data-quality-text style={{fontSize:32,lineHeight:1.5}}>{n.body}</div></div>)}</div>
  <div data-quality-text data-quality-caption style={{position:'absolute',bottom:0,left:80,right:80,borderRadius:30,background:C.navy,color:C.white,padding:'32px 36px',minHeight:230,display:'flex',alignItems:'center',fontSize:44,lineHeight:1.65,overflowWrap:'anywhere'}}>{line.text}</div>
 </div>;
}
export function Short(p:Props){
 const f=useCurrentFrame();const canvas=useRef<HTMLDivElement>(null);const {isRendering}=useRemotionEnvironment();
 useLayoutEffect(()=>{
  const root=canvas.current;if(!root)return;const bounds=root.getBoundingClientRect();
  // Remotion mounts a zero-width metadata probe before the actual render canvas.
  if(bounds.width<=0||bounds.height<=0)return;
  // Bounds may be scaled in Studio; compare all rectangles in the same coordinate system.
  for(const el of root.querySelectorAll<HTMLElement>('[data-quality-text]')){
   const r=el.getBoundingClientRect();
   if(r.left<bounds.left||r.top<bounds.top||r.right>bounds.right+1||r.bottom>bounds.bottom+1||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)cancelRender(new Error(`Text overflow: ${el.textContent}`));
  }
  for(const scene of root.querySelectorAll<HTMLElement>('[data-quality-scene]')){
   const diagram=scene.querySelector('[data-quality-diagram]')?.getBoundingClientRect();
   const caption=scene.querySelector('[data-quality-caption]')?.getBoundingClientRect();
   if(diagram&&caption&&diagram.bottom>caption.top&&diagram.top<caption.bottom&&diagram.left<caption.right&&diagram.right>caption.left)cancelRender(new Error('Diagram overlaps narration caption'));
  }
 },[f,isRendering]);
 return <AbsoluteFill ref={canvas} style={{background:C.brand50,color:C.ink,fontFamily:FONT}}>
 <div style={{position:'absolute',left:80,top:105,color:C.brand600,fontWeight:800,fontSize:30,letterSpacing:4}}>モチット • ITパスポート</div>
 <div data-quality-text style={{position:'absolute',left:80,right:90,top:180,fontWeight:900,fontSize:64,lineHeight:1.3}}>{p.title}</div>
 {p.lines.map(l=><Sequence key={l.id} from={l.from} durationInFrames={l.frames+15}><Scene line={l} diagram={p.storyboard?.find(scene=>scene.lineId===l.id)?.diagram??p.diagram} activeIndices={p.storyboard?.find(scene=>scene.lineId===l.id)?.activeIndices??[]}/><Audio src={staticFile(`${p.assetId??p.topicId}/${l.id}.wav`)}/>{l.kind==='answer'&&<Audio src={staticFile('audio/sfx-correct.wav')} volume={0.12}/>}</Sequence>)}
 <Audio src={staticFile('audio/bgm.wav')} volume={0.065} loop/>
 <div style={{position:'absolute',bottom:90,left:80,fontSize:26,color:C.gray500}}>出典：モチット学習教材 / 概要欄で復習</div>
 <div style={{position:'absolute',bottom:0,height:12,width:`${100*f/p.frames}%`,background:C.brand500}}/>
 </AbsoluteFill>;
}
function Edition(p:Props & {edition?:string}){return p.edition==='story'?<Story {...p as unknown as StoryProps}/>:<Short {...p}/>;}
registerRoot(()=> <><Composition id="Short" component={Edition} width={1080} height={1920} fps={30} durationInFrames={1800} defaultProps={defaults} calculateMetadata={({props})=>({durationInFrames:props.frames})}/><Composition id="Physical" component={Physical} width={1080} height={1920} fps={30} durationInFrames={1800} defaultProps={{title:"基板の役割",frames:1800,lines:[],voice:{credit:"VOICEVOX:四国めたん"}}} calculateMetadata={({props})=>({durationInFrames:props.frames})}/><Composition id="Wifi" component={Wifi} width={1080} height={1920} fps={30} durationInFrames={2100} defaultProps={{frames:2100,lines:[],projections:{},assessment:{question:'',choices:[],answer:''}}} calculateMetadata={({props})=>({durationInFrames:props.frames})}/></>);
