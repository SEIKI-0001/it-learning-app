import fs from 'node:fs'
import sharp from 'sharp'
import {execFileSync} from 'node:child_process'
const sample=process.argv.includes('--sample')
fs.mkdirSync('build/maps',{recursive:true})
const choices=sample?{}:JSON.parse(fs.readFileSync('build/maps/choices.json'))
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
for(const name of (process.env.ROOM ? [process.env.ROOM] : ['office','cafe'])){
 const input='build/'+name+'-props.glb', packed=input+'.packed.glb'
 execFileSync('build/pack/node_modules/.bin/gltfpack',['-i',input,'-o',packed,'-noq','-kv','-km'])
 const b=fs.readFileSync(packed),end=20+b.readUInt32LE(12)
 const d=JSON.parse(b.toString('utf8',20,end))
 const chunks=[]
 let offset=0
 for(const [i,v] of d.bufferViews.entries()){
   const start=end+8+(v.byteOffset||0)
   let data=b.subarray(start,start+v.byteLength)
   const im=d.images.find(a=>a.bufferView===i)
   if(im){
     const stem='build/maps/'+im.name
     if(!/^[a-zA-Z0-9_-]+$/.test(im.name))throw Error('Bad texture identifier')
     if(sample){
       fs.writeFileSync(stem+'.source',data)
       for(const px of [256,384,512,768]){
         const img=sharp(data).resize(px,null,{withoutEnlargement:true})
         const encoded=await ((await img.metadata()).hasAlpha?img.png({palette:true,quality:94}):img.jpeg({quality:89,chromaSubsampling:'4:4:4'})).toBuffer()
         fs.writeFileSync(stem+'.'+px,encoded)
       }
       fs.writeFileSync(stem+'.1024',data)
     }else data=fs.readFileSync(stem+'.'+choices[im.name].size)
     im.mimeType=data[0]===137?'image/png':'image/jpeg'
   }
   v.byteOffset=offset;v.byteLength=data.length
   const pad=Buffer.alloc((-data.length)&3)
   chunks.push(data,pad);offset+=data.length+pad.length
 }
 d.buffers[0].byteLength=offset
 d.asset.copyright='Poly Haven | CC0 1.0 | https://polyhaven.com/license'
 const raw=Buffer.from(JSON.stringify(d)),json=Buffer.concat([raw,Buffer.alloc((-raw.length)&3,32)])
 const out=Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+json.length+offset),u32(json.length),Buffer.from('JSON'),json,u32(offset),Buffer.from('BIN\0'),...chunks])
 console.log(name,out.length,d.meshes.length,d.images.length)
 if(!sample)fs.writeFileSync('public/models/'+name+'-props.glb',out)
}
