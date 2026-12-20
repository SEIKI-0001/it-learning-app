"""Blender 5.x. Source dimensions in mm; all scene geometry in meters."""
import bpy,sys,json,math,argparse
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from library.materials import palette
from library.geometry import box,cylinder,ring,label,MM
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
p=argparse.ArgumentParser();p.add_argument('--output',default=str(ROOT/'out'));p.add_argument('--animate',action='store_true');p.add_argument('--samples',type=int,default=32);p.add_argument('--engine',default='CYCLES');p.add_argument('--frame',type=int,default=1);p.add_argument('--resolution',type=int,default=1080);a=p.parse_args(args)
out=Path(a.output);out.mkdir(parents=True,exist_ok=True)
spec=json.loads((ROOT/'library/spec.json').read_text())
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
m=palette();groups={}
def group(name,objects):
    e=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(e)
    for o in objects:o.parent=e
    groups[name]=e;return e
board=box('PCB | 51 x 21 x 1 mm',(0,0,0),(21,51,1),m['substrate'],.12)
# True drilled holes and edge castellations, not black circles painted on top.
cut=[];pad=[]
for side in [-1,1]:
 for i in range(20):
    y=24.13-i*2.54;x=side*8.89
    cut += [cylinder('pin drill',(x,y,0),.5,3),cylinder('edge castellation',(side*10.5,y,0),.5,3)]
    for z in [-.505,.505]:
      pad.append(ring('annular pad',x,y,z,.89,.5,m['gold']))
      # Gold pad connection is omitted rather than covering the drilled castellation.
for x in [-5.7,5.7]:
 for y in [-23.5,23.5]:
    cut.append(cylinder('mount drill',(x,y,0),1.05,3));pad.append(ring('mount annulus',x,y,.51,1.5,1.05,m['gold']))
for x in [-2.54,0,2.54]:
 cut.append(cylinder('debug drill',(x,-24.1,0),.5,3));pad.append(ring('SWD pad',x,-24.1,.51,.8,.5,m['gold']))
bpy.ops.object.select_all(action='DESELECT')
for c in cut:c.select_set(True)
bpy.context.view_layer.objects.active=cut[0];bpy.ops.object.join();cutter=bpy.context.object
bpy.context.view_layer.objects.active=board
bo=board.modifiers.new('Documented through holes','BOOLEAN');bo.operation='DIFFERENCE';bo.object=cutter
bpy.ops.object.modifier_apply(modifier=bo.name);bpy.data.objects.remove(cutter,do_unlink=True)
# Assign soldermask to horizontal faces; leave exposed FR4 on routed edges.
board.data.materials.clear();board.data.materials.append(m['substrate']);board.data.materials.append(m['soldermask'])
for face in board.data.polygons:
 if abs(face.normal.z)>.8:face.material_index=1
for side in [-1,1]:
 for i in range(20):
    o=label(str(i+1 if side==-1 else 40-i),(side*7.2,24.13-i*2.54-.22,.52),.65,m['silk'])
# RP2040 7 mm square nominal footprint. Pin-side detail is illustrative.
ic=[box('RP2040 package',(0,-.5,1.05),(7,7,1.1),m['resin'],.15)]
for side in [-1,1]:
 for i in range(14):
    q=-2.6+i*.4
    ic.extend([box('QFN contact',(side*3.45,q-.5,.59),(.35,.23,.16),m['solder'],.025),box('QFN contact',(q,-.5+side*3.45,.59),(.23,.35,.16),m['solder'],.025)])
ic.append(label('RP2040',(0,-.2,1.61),1,m['silk']));ic.append(cylinder('Pin 1 mark',(-2.6,2.05,1.62),.2,.015,m['silk']));group('processor',ic)
flash=[box('External flash package',(-1.6,-9.1,1.05),(3,2.3,1),m['resin'])];group('flash',flash)
# Micro USB housing is hollow and constructed as separate shield, insulator, contacts.
usb=[box('USB roof',(0,24.15,3.45),(7.8,5.7,.25),m['steel']),box('USB floor',(0,24.15,.8),(6.8,5.7,.25),m['steel'])]
for side in [-1,1]:
 wall=box('USB sloped side',(side*3.65,24.15,2.1),(.25,5.7,2.5),m['steel']);wall.rotation_euler.y=side*math.atan(.5/2.4);usb.append(wall)
usb.append(box('USB rear insulator',(0,21.4,2.1),(6.8,.35,2.4),m['plastic']))
usb.append(box('USB insulating tongue',(0,24.6,1.5),(5.7,4,.55),m['plastic']))
for i in range(5):usb.append(box('USB contact',(-1.3+i*.65,25.2,1.79),(.3,2.8,.08),m['gold'],.025))
for x in [-3,3]:usb.append(box('Shield solder lug',(x,21.2,.65),(1.4,1.2,.3),m['solder']))
group('usb',usb)
button=[box('BOOTSEL case',(-3.2,13,1),(3.9,4.3,1),m['steel']),cylinder('BOOTSEL actuator',(-3.2,13,1.8),1.35,.7,m['plastic'])];group('button',button)
label('BOOTSEL',(-3.2,9.7,.53),.8,m['silk'])
# Supporting passives: illustrative envelopes, no invented traces or circuit connections.
for i,(x,y) in enumerate([(5,18),(5,15),(5,12),(3,10),(5,8),(-4,6),(-5,4),(4,4),(5,-3),(5,-5),(0,-6),(-2,-6),(-5,-8),(2,-12),(3,-14),(-3,18),(-2,19)]):
    box('Passive body', (x,y,.85),(1.2,.65,.65),m['ceramic'] if i%2 else m['resin'],.06)
    for dx in [-.55,.55]:box('Passive termination',(x+dx,y,.85),(.25,.7,.7),m['solder'],.03)
# Reusable asset collection, independent of camera and studio rig.
asset_objects=list(bpy.context.scene.objects)
collection=bpy.data.collections.new('Pico | sourced educational asset');bpy.context.scene.collection.children.link(collection)
for obj in asset_objects:
 for c in list(obj.users_collection):c.objects.unlink(obj)
 collection.objects.link(obj)
# A soft studio stage with real shadows and an optically distinct environment.
box('Studio floor',(0,0,-3),(500,500,1),m['stage'],0)
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.unit_settings.length_unit='MILLIMETERS'
scene.render.engine=a.engine;
if a.engine=='BLENDER_EEVEE':scene.eevee.taa_render_samples=a.samples
scene.render.resolution_x=a.resolution;scene.render.resolution_y=round(a.resolution*16/9);scene.render.resolution_percentage=100;scene.render.fps=24;scene.frame_start=1;scene.frame_end=288
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
if a.engine=='CYCLES':scene.cycles.samples=a.samples;scene.cycles.use_denoising=True
scene.view_settings.view_transform='AgX'
world=bpy.data.worlds.new('CC0 studio environment');world.use_nodes=True;scene.world=world
nodes=world.node_tree.nodes;env=nodes.new('ShaderNodeTexEnvironment');hdr=ROOT/'assets/studio_small_09_4k.exr'
if not hdr.exists():raise RuntimeError('Fetch licensed HDRI first')
env.image=bpy.data.images.load(str(hdr));world.node_tree.links.new(env.outputs['Color'],nodes.get('Background').inputs['Color']);nodes.get('Background').inputs['Strength'].default_value=.08
for name,xyz,energy,size in [('Key softbox',(45,-30,75),.08,60),('Cool rim',(-40,35,50),.1,40),('Connector strip',(0,60,25),.04,30)]:
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size*MM
    o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=Vector(xyz)*MM;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.empty_add(location=(0,0,3*MM));focus=bpy.context.object;focus.name='Focus | package plane'
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=.085;cam.data.clip_start=.001;cam.data.clip_end=10
cam.data.dof.use_dof=False;cam.data.dof.focus_object=focus;cam.data.dof.aperture_fstop=7
# 12 s camera study: assembled → separated real components → return.
for frame,xyz,target,scale in [(1,(24,-90,110),(0,0,0),.095),(96,(20,-90,110),(0,0,4),.09),(192,(16,-90,115),(0,0,7),.09),(288,(24,-90,110),(0,0,0),.095)]:
 cam.location=Vector(xyz)*MM;cam.rotation_euler=(Vector(target)*MM-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
 cam.keyframe_insert('location',frame=frame);cam.keyframe_insert('rotation_euler',frame=frame);cam.data.keyframe_insert('ortho_scale',frame=frame)
for name,height in [('processor',12),('flash',7),('usb',17),('button',9)]:
 e=groups[name]
 for frame,z in [(1,0),(60,0),(130,height),(192,height),(270,0),(288,0)]:e.location.z=z*MM;e.keyframe_insert('location',frame=frame)
scene.frame_set(a.frame)
# Numeric verification uses the generated mesh, not just input constants.
bpy.context.view_layer.update();dims=[round(v/MM,5) for v in board.dimensions]
assert all(abs(x-y)<.001 for x,y in zip(dims,[21,51,1])),dims
report={'dimensions_mm':dims,'objects':len(bpy.data.objects),'source':spec['source'],'approximations':spec['approximations'],'semanticReview':'required','physicalVsSchematic':'real component envelopes; exaggerated exploded separation; no physical signal simulation'}
(out/'model-check.json').write_text(json.dumps(report,indent=2)+'\n')
scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for obj in asset_objects:obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'pico.glb'),use_selection=True,export_animations=False)
scene.frame_set(a.frame)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'pico-library.blend'))
if a.animate:
 scene.render.filepath=str(out/'frames/frame-');bpy.ops.render.render(animation=True)
else:
 scene.render.filepath=str(out/f'frame-{a.frame:04d}.png');bpy.ops.render.render(write_still=True)
