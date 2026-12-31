from pathlib import Path
import struct,json,subprocess,sys
def unpack(b):
 end=20+int.from_bytes(b[12:16],'little')
 return json.loads(b[20:end]),b[end+8:]
for k in sys.argv[1:]:
 name=dict(iot='iot-home',cyber='cyber-office',mobile='mobile-street',ebiz='ebiz-town')[k]
 import os;file=Path(os.environ['MODEL_OUT'])/(name+'.glb')
 base,b=unpack(subprocess.check_output(['git','show','689fddd4:public/models/'+file.name]))
 subprocess.run([os.environ['GLTFPACK'],'-i',str(Path(__file__).parent/k)+'-full.glb','-kn','-kv','-km','-vtf','-vp','16','-cc','-o',str(Path(__file__).parent/k)+'-cc.glb'],check=True)
 add,c=unpack(Path(str(Path(__file__).parent/k)+'-cc.glb').read_bytes())
 node=next(x for x in base['nodes'] if x['name']=='Static')
 new=next(x for x in add['nodes'] if x.get('name')=='Static')
 if 'children' in new:new=add['nodes'][new['children'][0]]
 mesh=add['meshes'][new['mesh']]
 new['mesh']=node['mesh'];node.update(new)
 base['meshes'][node['mesh']]=mesh
 for p in mesh['primitives']:
    p['material']+=len(base['materials'])
    p['indices']+=len(base['accessors'])
    for key in p['attributes']:p['attributes'][key]+=len(base['accessors'])
 for a in add['accessors']:a['bufferView']+=len(base['bufferViews'])
 for v in add['bufferViews']:
    v['byteOffset']=v.get('byteOffset',0)+base['buffers'][v['buffer']]['byteLength']
    if 'extensions' in v:
        x=v['extensions']['EXT_meshopt_compression'];x['byteOffset']=x.get('byteOffset',0)+len(b)
 for i,buf in enumerate(add['buffers']):base['buffers'][i]['byteLength']+=buf['byteLength']
 base['buffers'][0]['byteLength']=len(b+c)
 for label in ['accessors','materials','bufferViews']:base[label].extend(add[label])
 j=json.dumps(base,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
 file.write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(j+b+c)+28,len(j),b'JSON')+j+struct.pack('<I4s',len(b+c),b'BIN\0')+b+c)
 print(k,file.stat().st_size)
