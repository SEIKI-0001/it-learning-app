import fs from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
const folder=fileURLToPath(new URL(".",import.meta.url));
const base=process.argv[2], output=process.argv[3];
const roster=JSON.parse(fs.readFileSync(folder+"people.json"));
const names={wifi:"wifi-cafe",netdev:"netdev-office",cyber:"cyber-office",iot:"iot-home",ebiz:"ebiz-town",mobile:"mobile-street"};
fs.mkdirSync(output,{recursive:true});
const server=await createServer({configFile:false,server:{host:'127.0.0.1'},optimizeDeps:{include:['three','@react-three/drei','three/examples/jsm/loaders/GLTFLoader.js','three/examples/jsm/libs/meshopt_decoder.module.js']}});
await server.listen();
const browser=await chromium.launch({channel:"chromium",args:["--enable-gpu","--use-angle=metal"]});
try{
 for(const [scene,file] of Object.entries(names)){
  if(process.argv.length>4&&!process.argv.slice(4).includes(scene))continue;
  const p=await browser.newPage();
  p.on("pageerror",e=>console.log(e.message.slice(0,160)));
  p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,180))});
  await p.route("**/subject.glb",r=>r.fulfill({path:base+"/"+file+".glb",contentType:"model/gltf-binary"}));
  await p.goto(server.resolvedUrls.local[0]+"scripts/explain3d/posture/view.html");
  await p.waitForFunction(()=>window.frameFor,null,{timeout:60000});
  for(const [id,pose] of Object.entries(roster)){
   if(pose[0]!==scene)continue;
   for(const [view,deg] of Object.entries({right:-85,front:12,left:85,oblique:-42})){
     const url=await p.evaluate(args=>window.frameFor(...args),[pose,deg]);
     fs.writeFileSync(output+"/"+id+"-"+view+".png",Buffer.from(url.split(",")[1],"base64"));
   }
   console.log(id);
  }
  await p.close();
 }
}finally{await browser.close();await server.close()}
