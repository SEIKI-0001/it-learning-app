import React,{useLayoutEffect,useRef} from 'react';
import {AbsoluteFill,Audio,Sequence,Img,OffthreadVideo,Freeze,staticFile,useCurrentFrame,cancelRender,interpolate,Easing} from 'remotion';
import {visualState} from '../../wifi/state.mjs';
type Point=[number,number];
type Line={id:string;stage:string;title:string;text:string;from:number;frames:number;seconds:number;holdSeconds?:number};
type Projection={phone:Point;router:Point;server:Point};
export type WifiProps={frames:number;lines:Line[];projections:Record<string,Projection>;assessment:{question:string;choices:string[];answer:string};preview?:boolean;characterCredit?:string};
const green='#a3ffd1',blue='#a4cfff',red='#ff9e91';
const panel:React.CSSProperties={background:'#0a1729f2',border:'2px solid #ffffff25',borderRadius:24,padding:'16px 25px'};
const ease=(f:number,a:number,b:number,d=35)=>interpolate(f,[0,d],[a,b],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.out(Easing.cubic)});
function curve(a:Point,b:Point,c:Point){return `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`;}
function at(a:Point,b:Point,c:Point,t:number):Point{return [(1-t)**2*a[0]+2*(1-t)*t*c[0]+t*t*b[0],(1-t)**2*a[1]+2*(1-t)*t*c[1]+t*t*b[1]];}
function Connections({stage,p}:{stage:string;p:Projection}){
 const f=useCurrentFrame(),state=visualState(stage),localOnly=['home','lan'].includes(stage),returning=stage==='internet';
 const c:Point=[(p.phone[0]+p.router[0])/2,Math.max(p.phone[1],p.router[1])+(localOnly?170:130)],e:Point=[p.server[0]-55,p.router[1]-55];
 const t=(f%110)/110,l=at(p.phone,p.router,c,returning?1-t:t),r=at(p.router,p.server,e,returning?1-t:t),gap=at(p.router,p.server,e,.5);
 return <svg viewBox="0 0 1080 1920" style={{position:'absolute',inset:0,width:'100%',height:'100%'}}>
  <path d={curve(p.phone,p.router,c)} fill="none" stroke="#071b23" strokeWidth={19}/>
  <path d={curve(p.phone,p.router,c)} fill="none" stroke={green} strokeWidth={8} strokeDasharray="15 12"/>
  {state.external&&<circle cx={l[0]} cy={l[1]} r={12} fill="white"/>}
  {[p.phone,p.router].map((v,i)=><circle key={i} cx={v[0]} cy={v[1]} r={14} fill={green} stroke="#0c2733" strokeWidth={5}/>)}
  {!localOnly&&<>
   <path d={curve(p.router,p.server,e)} fill="none" stroke="#081722" strokeWidth={21}/>
   <path d={curve(p.router,p.server,e)} fill="none" stroke={state.external?blue:'#7793aa'} strokeWidth={9} strokeDasharray="17 14" opacity={state.external?1:.48}/>
   {state.external?<g><circle cx={r[0]} cy={r[1]} r={23} fill={blue} opacity={.2}/><circle cx={r[0]} cy={r[1]} r={12} fill="white"/></g>:<g transform={`translate(${gap[0]},${gap[1]}) scale(${stage==='blocked'?ease(f,1.65,1,22):1})`}><circle r={45} fill="#361d27" stroke={red} strokeWidth={5}/><path d="M-17,-17L17,17 M17,-17L-17,17" stroke={red} strokeWidth={8} strokeLinecap="round"/></g>}
   <circle cx={p.server[0]} cy={p.server[1]} r={13} fill={blue} stroke="#142344" strokeWidth={4}/>
  </>}
 </svg>;
}
function LiveIntro({line,p}:{line:Line;p:WifiProps}){
 const f=useCurrentFrame(),n=Math.max(1,3-Math.floor(f/(line.frames/3)));
 return <AbsoluteFill>
 {p.preview?<Img src={staticFile('wifi/waiting.png')} style={{width:'100%',height:'100%'}}/>:f<60?<OffthreadVideo src={staticFile('wifi/reaction.mp4')} muted style={{width:'100%',height:'100%'}}/>:<Freeze frame={59}><OffthreadVideo src={staticFile('wifi/reaction.mp4')} muted style={{width:'100%',height:'100%'}}/></Freeze>}
 <AbsoluteFill style={{background:'linear-gradient(#071426ef,transparent 35%,transparent 68%,#071426 86%)'}}/>
 <div data-wifi-text style={{position:'absolute',top:100,left:70,right:100,fontSize:30,color:'#d4e2ff'}}>ずっと楽しみにしていた、配信。</div>
 <div data-wifi-text style={{position:'absolute',top:215,left:70,right:100,fontSize:72,lineHeight:1.4,color:'white',fontWeight:900}}>まもなくライブ開演</div>
 <div data-wifi-text style={{position:'absolute',top:445,left:80,width:210,fontSize:200,lineHeight:1.2,textAlign:'center',fontWeight:900,color:'white',textShadow:'0 3px 30px #102437'}}>{n}</div>
 <div data-wifi-text style={{position:'absolute',left:75,right:110,top:1380,...panel,color:green,fontSize:34,textAlign:'center'}}>Wi-Fi 接続中　準備は万全？</div>
 <div data-wifi-text style={{position:'absolute',left:75,right:110,top:1515,color:'white',fontSize:40,lineHeight:1.6,fontWeight:600,textWrap:'balance'}}>{line.text}</div>
 </AbsoluteFill>;
}
function HookVideo({preview}:{preview?:boolean}){
 const f=useCurrentFrame();
 if(f<80)return preview?<Img src={staticFile('wifi/reaction.png')} style={{width:'100%',height:'100%'}}/>:<OffthreadVideo src={staticFile('wifi/reaction.mp4')} trimBefore={60} muted style={{width:'100%',height:'100%'}}/>;
 return <Sequence from={80}>{preview?<Img src={staticFile('wifi/phone.png')} style={{width:'100%',height:'100%'}}/>:<OffthreadVideo src={staticFile('wifi/phone.mp4')} muted style={{width:'100%',height:'100%'}}/>}</Sequence>;
}
function Scene({line,p}:{line:Line;p:WifiProps}){
 const f=useCurrentFrame(),s=line.stage,isQ=s==='question',answer=visualState(s).answer,localOnly=['home','lan'].includes(s);
 const outside=s==='expand'&&f<95;
 const shot=outside?(f<45?'courtyard':'facade'):s==='hook'?'phone':localOnly?'home':'network';
 const diagram=!outside&&!['live','hook','question','recap','contrast'].includes(s);
 const zoom=outside?(f<45?ease(f,1,1.13,45):ease(f-45,1.17,1,50)):s==='expand'?ease(f-95,1.1,1,40):s==='home'?ease(f,1.18,1,45):s==='hook'?ease(f,1.1,1.02,25):1;
 const decision=Math.ceil((line.seconds-(line.holdSeconds??0))*30),thinking=isQ&&f>=decision;
 const remaining=Math.max(1,Math.ceil((line.frames-f)/30));
 return <AbsoluteFill>
 {s==='live'?<LiveIntro line={line} p={p}/>:<>
  <AbsoluteFill style={{transform:`scale(${zoom})`,transformOrigin:s==='expand'?'26% 56%':'50% 50%'}}>
   {s==='hook'?<HookVideo preview={p.preview}/>:<Img src={staticFile(`wifi/${shot}.png`)} style={{width:'100%',height:'100%',filter:isQ||s==='contrast'?'brightness(.25) blur(7px)':undefined}}/>}
   {diagram&&<Connections stage={s} p={p.projections[shot]}/>}
  </AbsoluteFill>
  <AbsoluteFill style={{background:'linear-gradient(#071426f5 0%,#071426ae 16%,transparent 34%,transparent 67%,#071426fa 79%,#071426 93%)'}}/>
  {s==='blocked'&&<AbsoluteFill style={{boxShadow:`inset 0 0 ${180*ease(f,1,.3,35)}px #f16a6550`}}/>}
  <div data-wifi-text style={{position:'absolute',left:70,right:100,top:88,fontSize:27,color:'#b2c8dc',letterSpacing:2}}>ITパスポート / つながる仕組み</div>
  <div data-wifi-text style={{position:'absolute',left:70,right:100,top:195,color:s==='hook'?red:'white',textShadow:'0 3px 16px #071426b0',fontSize:s==='hook'?98:58,fontWeight:900,lineHeight:1.35,transform:`translateY(${ease(f,14,0,18)}px)`}}>{line.title}</div>
  {s==='hook'&&<><div data-wifi-text style={{position:'absolute',...panel,left:75,top:1380,fontSize:32,fontWeight:800,color:green}}>Wi-Fi：満タン</div><div data-wifi-text style={{position:'absolute',...panel,right:105,top:1380,fontSize:32,fontWeight:800,color:red,transform:`rotate(${ease(f,-4,0)}deg)`}}>映像：読み込み中</div></>}
  {diagram&&<>
   <div data-wifi-text style={{...panel,position:'absolute',left:70,top:localOnly?435:1360,color:green,fontSize:33,fontWeight:800}}>{answer?'建物の中':'家の中'}：無線LAN{!visualState(s).external?'　接続中':''}</div>
   {!localOnly&&<div data-wifi-text style={{...panel,position:'absolute',left:290,width:500,boxSizing:'border-box',textAlign:'center',top:475,color:blue,fontSize:34,fontWeight:800}}>インターネット<br/><span style={{fontSize:27}}>ライブ配信サーバーへ</span></div>}
   {!visualState(s).external&&<div data-wifi-text style={{...panel,position:'absolute',right:90,top:1250,color:red,fontSize:33,fontWeight:800}}>外への通信が停止</div>}
   {localOnly&&<div data-wifi-text style={{...panel,position:'absolute',right:95,top:1330,color:'white',fontSize:30}}>スマホ → Wi-Fiルーター</div>}
  </>}
  {s==='contrast'&&<div style={{position:'absolute',left:80,right:110,top:510,textAlign:'center'}}>
   <div data-wifi-text style={{color:green,fontSize:62,fontWeight:900,lineHeight:1.5}}>Wi-Fi 満タン</div>
   <div data-wifi-text style={{color:red,fontSize:160,lineHeight:1.7,transform:`scale(${ease(f,.65,1,22)})`}}>≠</div>
   <div data-wifi-text style={{color:blue,fontSize:57,fontWeight:900,lineHeight:1.6}}>インターネットにも<br/>つながっている</div>
  </div>}
  {isQ&&<div style={{position:'absolute',left:75,right:105,top:500}}>
   <div data-wifi-text style={{fontSize:29,color:green,marginBottom:32}}>家の話を、会社に置き換えてみよう。</div>
   <div data-wifi-text style={{fontSize:52,fontWeight:800,color:'white',lineHeight:1.65}}>{p.assessment.question}</div>
   <div style={{display:'flex',gap:22,marginTop:65}}>{p.assessment.choices.map((v,i)=><div key={v} data-wifi-text style={{...panel,flex:1,fontSize:44,color:'white',textAlign:'center',padding:'32px 12px'}}>{i===0?'A':'B'}　{v}</div>)}</div>
   {thinking&&<div data-wifi-text style={{color:green,fontSize:54,textAlign:'center',marginTop:55}}>あと {remaining} 秒</div>}
  </div>}
  {answer&&<div data-wifi-text style={{...panel,position:'absolute',left:80,top:310,color:green,fontSize:38,fontWeight:800}}>B　{p.assessment.answer}　建物が変わっても同じ</div>}
  {s==='recap'&&<div style={{position:'absolute',left:80,right:110,top:490,display:'grid',gap:40}}>
   <div style={{...panel,padding:38,borderLeft:`9px solid ${green}`}}><div data-wifi-text style={{fontSize:56,fontWeight:900,color:green}}>無線LAN</div><div data-wifi-text style={{fontSize:41,color:'white',marginTop:20,lineHeight:1.6}}>家や会社など<br/>限られた範囲を無線でつなぐ</div></div>
   <div style={{...panel,padding:38,borderLeft:`9px solid ${blue}`}}><div data-wifi-text style={{fontSize:56,fontWeight:900,color:blue}}>インターネット</div><div data-wifi-text style={{fontSize:41,color:'white',marginTop:20,lineHeight:1.6}}>世界中のネットワークが<br/>つながった仕組み</div></div>
  </div>}
  {!isQ&&<div data-wifi-text style={{position:'absolute',left:75,right:110,top:1515,color:'white',fontSize:40,lineHeight:1.6,fontWeight:600,textWrap:'balance'}}>{line.text}</div>}
 </>}
 <div data-wifi-text style={{position:'absolute',left:75,right:110,bottom:85,fontSize:20,lineHeight:1.55,color:'#bfd0e3'}}>架空の住宅とライブ／機器・通信経路は模式図／障害の一例<br/>IPA 6.5・Google公式　VOICEVOX:四国めたん　HDRI: CC0<br/>{p.characterCredit} / CC BY 4.0</div>
 <div style={{position:'absolute',left:0,bottom:0,height:7,width:`${100*(line.from+f)/p.frames}%`,background:green}}/>
 </AbsoluteFill>;
}
const sfx:Record<string,[string,number]>={live:['chime',.10],hook:['tap',.22],home:['whoosh',.09],expand:['whoosh',.12],blocked:['tap',.19],answer:['correct',.09]};
export function Wifi(p:WifiProps){
 const f=useCurrentFrame(),ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{const b=ref.current?.getBoundingClientRect();if(!b?.width)return;for(const el of ref.current!.querySelectorAll<HTMLElement>('[data-wifi-text]')){const r=el.getBoundingClientRect();if(r.top<b.top||r.left<b.left||r.bottom>b.bottom||r.right>b.right||el.scrollWidth>el.clientWidth+1)cancelRender(new Error(`wifi_caption_overflow: ${el.textContent}`));}},[f]);
 const active=p.lines.find(l=>f>=l.from&&f<l.from+l.frames+15);
 return <AbsoluteFill ref={ref} style={{fontFamily:'"Hiragino Sans", "Noto Sans CJK JP", sans-serif',background:'#071426'}}>{p.lines.map(l=><Sequence key={l.id} from={l.from} durationInFrames={l.frames+15}><Scene line={l} p={p}/><Audio src={staticFile(`wifi/${l.id}.wav`)}/>{sfx[l.stage]&&<Audio src={staticFile(`audio/sfx-${sfx[l.stage][0]}.wav`)} volume={sfx[l.stage][1]}/>}</Sequence>)}<Audio src={staticFile('audio/bgm.wav')} volume={active?.stage==='hook'||active?.stage==='blocked'?0:active?.stage==='live'?.03:.018} loop/></AbsoluteFill>;
}
