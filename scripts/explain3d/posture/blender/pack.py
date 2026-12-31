from pathlib import Path
import sys,bpy,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
kind=sys.argv[-1]
workdir=Path(__file__).resolve().parent
exec((Path.home()/'Blender'/kind/'prep.py').read_text().split('bpy.ops.wm.save_as_mainfile')[0].replace('        me.transform(o.matrix_world)',"        me.transform(o.matrix_world)\n        if not me.uv_layers: me.uv_layers.new(name='UVMap')"))
for item in list(bpy.data.objects):
    if item.name!='Static':bpy.data.objects.remove(item,do_unlink=True)
with bpy.data.libraries.load(str(Path.home()/'Blender'/kind/(kind+'_baked.blend'))) as (src,dst):
    dst.objects=[name for name in src.objects if name.startswith(('Part_','LED_','Scr_','Net_')) or name in ('Lamp','Glass')]
for item in dst.objects:bpy.context.scene.collection.objects.link(item)
o=bpy.data.objects['Static']
me=o.data
me.update()
exec((workdir/'q/soft.py').read_text())
# Ambient occlusion in linear color, static props only.
verts=[v.co.copy() for v in me.vertices]
hair={m for m,mat0 in enumerate(me.materials) if mat0.name.startswith(('Groom','Fiber'))}
hairverts={v for p in me.polygons if p.material_index in hair for v in p.vertices}
tree=BVHTree.FromPolygons(verts,[p.vertices[:] for p in me.polygons if p.material_index not in hair])
rays=[Vector((math.cos(j*2.39996)*math.sqrt(1-(j/18)**2),math.sin(j*2.39996)*math.sqrt(1-(j/18)**2),j/18)) for j in range(-17,19)]
def ao(v):
    normal=v.normal
    start=v.co+normal*.00013
    occlusion=0
    for ray in rays:
        w=normal.dot(ray)
        if w<.12:continue
        dist=tree.ray_cast(start,ray,.108)[3]
        if dist is not None:occlusion+=w*(1-dist/.108)**2
    return max(.22,1-occlusion*.103)
factors=[1 if v.index in hairverts else ao(v) for v in me.vertices]
neighbors=[[] for _ in factors]
for e in me.edges:
    a,b=e.vertices
    if (verts[a]-verts[b]).length<.017 and me.vertices[a].normal.dot(me.vertices[b].normal)>.85:
        neighbors[a].append(b);neighbors[b].append(a)
factors=[(.56*v+.44*sum(factors[k] for k in n)/len(n)) if n else v for n,v in zip(neighbors,factors)]
def bsdf(m):return next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
colors=[bsdf(m).inputs['Base Color'].default_value[:3] for m in me.materials]
metal=[bsdf(m).inputs['Metallic'].default_value>.5 for m in me.materials]
col=me.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='CORNER')
indices=[]
woods={'Studio'+k for k in ['ac7755','ad7956','bb8661','b9825c','c39069','bc8963','ac7247','956341','5b3a2d']}|{'WoodFloor','DeskTop','TvStand','Bench','TableWood','CounterWood','DeskWhite','ShelfWood'}
uv=me.uv_layers.active or me.uv_layers.new()

for p in me.polygons:
    c=colors[p.material_index];surface=me.materials[p.material_index].name
    idx=2 if surface in woods else 3 if surface.startswith("Studio") and surface[6:] in ['a0aeb9','a8b4be','a5b1be','a3afba'] else int(metal[p.material_index])
    if surface in ('Studio618195','Studio69899d','Studio456079','Carpet','Sofa','ChairFabric','Rug'):idx=3
    elif surface=='Portrait':idx=4
    elif surface=="Hands":idx=11
    elif surface=='Cornea':idx=9
    elif surface.startswith('Fiber') and surface!='Fiber':idx=10
    elif surface[6:] in ['ba8166','e3ad88','efc2a1','854b37','eeb693','d59c78']:idx=8
    elif surface.startswith('Groom'):idx=5
    elif surface[6:] in ['242b39','395f91','24776d','ad5432','74619a','366586','f3e4d1','253345','31564d','343947']:idx=6
    elif any(k in surface.lower() for k in ('wall','floor','concrete','plaster','ceramic','pavement','stone')):idx=7
    elif surface=='CafeWainscot':idx=2
    indices.append(idx)
    for i in p.loop_indices:
        v=me.loops[i].vertex_index
        a=factors[v]
        x,y,z=verts[v]
        if idx==5:a=.84+.16*a
        elif idx in (4,9,11):a=.50+.5*a
        elif idx in (6,7):uv.data[i].uv=((x+y*.78)*(25 if idx==6 else 6),(z+x*.31-y*.7)*(25 if idx==6 else 6))
        else:uv.data[i].uv=(x*1.92+y*.13,y*4.91+z*4.91) if 2<=idx<=3 else (0,0)
        col.data[i].color=(*[x*a for x in c],1)
me.materials.clear()
for n in range(12):
    m=bpy.data.materials.new('StudioSurface'+str(n));m.use_nodes=True
    sh=bsdf(m);sh.inputs['Roughness'].default_value=.68 if not n else .36
    sh.inputs['Metallic'].default_value=.68 if n==1 else 0
    sh.inputs['Base Color'].default_value=(1,1,1,1)
    me.materials.append(m)
for p,i in zip(me.polygons,indices):p.material_index=i

for o in bpy.data.objects:
    if o.type=='MESH':o.data.name=o.name
bpy.ops.export_scene.gltf(filepath=str(workdir/(kind+'-full.glb')),export_format='GLB',export_apply=True,export_cameras=False,export_lights=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_materials='EXPORT',export_image_format='NONE')
