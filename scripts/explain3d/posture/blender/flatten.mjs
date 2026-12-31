import fs from 'node:fs';
for(const file of process.argv.slice(2)){
 const b=fs.readFileSync(file),end=20+b.readUInt32LE(12)
 const d=JSON.parse(b.toString('utf8',20,end))
 for(const o of d.nodes)if(o.name&&o.children?.length===1){
 const child=d.nodes[o.children[0]]
 if(child.mesh!=null&&!child.name){Object.assign(o,child);delete o.children;for(const k of Object.keys(child))delete child[k]}
 }
 console.log(d.nodes.find(o=>o.name==="Part_AP"),d.meshes[d.nodes.find(o=>o.name==='Static').mesh].primitives[0])
 const json=Buffer.from(JSON.stringify(d))
 const chunk=Buffer.alloc((json.length+3)&~3,32);json.copy(chunk)
 const out=Buffer.concat([b.subarray(0,20),chunk,b.subarray(end)])
 out.writeUInt32LE(out.length,8);out.writeUInt32LE(chunk.length,12);fs.writeFileSync(file,out)
}
