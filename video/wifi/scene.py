"""Original generic equipment; topology illustration, not a radio/packet simulation."""
import bpy,sys,json,math,argparse,hashlib
from pathlib import Path
from mathutils import Vector,Matrix
from bpy_extras.object_utils import world_to_camera_view
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/'physical'))
from library.geometry import box,cylinder,label,MM
from library.materials import palette,pbr
sys.path.insert(0,str(ROOT/'library'))
from room import build_room
from setting import build_setting, measure_setting
from character import load_character,pose_character
p=argparse.ArgumentParser();p.add_argument('--preview',action='store_true');p.add_argument('--animate',action='store_true');a=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
out=ROOT/'out';out.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
m=palette()
white=pbr('Warm moulded polymer',(.62,.65,.62),0,.3)
wood=pbr('Original procedural oak',(.22,.11,.045),0,.48)
nodes=wood.node_tree.nodes;noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=8
mapping=nodes.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(1,18,3)
tex=nodes.new('ShaderNodeTexCoord');wood.node_tree.links.new(tex.outputs['Generated'],mapping.inputs[0]);wood.node_tree.links.new(mapping.outputs['Vector'],noise.inputs['Vector'])
ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(.08,.035,.014,1);ramp.color_ramp.elements[1].color=(.28,.14,.06,1)
wood.node_tree.links.new(noise.outputs['Fac'],ramp.inputs[0]);wood.node_tree.links.new(ramp.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
outside=pbr('Internet platform | cobalt',(.07,.12,.26),.15,.32)
screen=pbr('Screen glass backing',(.008,.018,.026),.2,.15)
def glow(name,color,strength=2):
 mat=pbr(name,color,.0,.3);bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=(*color,1);bs.inputs['Emission Strength'].default_value=strength;return mat
mint=glow('Local status light',(.04,.8,.48));blue=glow('Server status',(.08,.3,.9));ui=glow('Display pixels',(.6,.85,.9),.7)
room_spec=build_room()
def transform_group(objects,old,new,scale=1,rotation=0):
 bpy.context.view_layer.update()
 t=Matrix.Translation(Vector(new)*MM)@Matrix.Rotation(rotation,4,'Z')@Matrix.Scale(scale,4)@Matrix.Translation(-Vector(old)*MM)
 group=bpy.data.objects.new('Assembly transform',None);bpy.context.collection.objects.link(group)
 for obj in objects:
  if obj.parent not in objects:
   world=obj.matrix_world.copy();obj.parent=group;obj.matrix_world=world
 group.matrix_world=t

# Front faces point toward -Y. Dimensions are illustrative, never sold as product CAD.
before_phone=set(bpy.context.scene.objects)
box('Phone aluminium enclosure',(-130,-190,168),(82,13,168),m['steel'],7)
box('Phone black bezel',(-130,-197.2,168),(78,1.4,164),m['resin'],6)
box('Phone glass face',(-130,-198.1,168),(70,.7,150),screen,5)
box('Phone speaker slot',(-130,-199,240),(20,.4,2),m['plastic'],.6)
for radius in [6,10,14]:
 c=bpy.data.curves.new('WiFi icon arc','CURVE');c.dimensions='3D';c.bevel_depth=.00065;c.bevel_resolution=3;sp=c.splines.new('POLY');sp.points.add(20)
 for i,pt in enumerate(sp.points):
  ang=math.pi/4+i/20*math.pi/2;pt.co=((-111+radius*math.cos(ang))*MM,-199*MM,(214+radius*math.sin(ang))*MM,1)
 o=bpy.data.objects.new('WiFi signal icon',c);bpy.context.collection.objects.link(o);o.data.materials.append(mint)
bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.0011,location=(-.111,-.199,.214));bpy.context.object.data.materials.append(mint)
box('Video card on display',(-130,-199,166),(56,.3,54),pbr('Video placeholder',(.026,.09,.14),0,.55),3)
spinner=bpy.data.objects.new('Loading spinner',None);bpy.context.collection.objects.link(spinner);spinner.location=Vector((-130,-200,168))*MM
curve=bpy.data.curves.new('Spinner arc','CURVE');curve.dimensions='3D';curve.bevel_depth=.0012;curve.bevel_resolution=3
sp=curve.splines.new('POLY');sp.points.add(39)
for i,pt in enumerate(sp.points):
 angle=i/39*math.pi*1.5;pt.co=(math.cos(angle)*.012,0,math.sin(angle)*.012,1)
o=bpy.data.objects.new('Visible loading arc',curve);bpy.context.collection.objects.link(o);o.parent=spinner;o.data.materials.append(ui)
for f,ang in [(1,0),(120,math.pi*8)]:spinner.rotation_euler.y=ang;spinner.keyframe_insert('rotation_euler',frame=f)
for fc in spinner.animation_data.action.fcurves if hasattr(spinner.animation_data.action,'fcurves') else []:
 for k in fc.keyframe_points:k.interpolation='LINEAR'
for o in set(bpy.context.scene.objects)-before_phone:
 if o.parent is None:o.location.z-=.008
phone_objects=set(bpy.context.scene.objects)-before_phone
transform_group(phone_objects,(-130,-190,160),(-650,-520,550),rotation=math.pi)
box('Phone stand',(-650,-520,451),(100,65,30),m['plastic'],8)
# Combined access-point/router exterior. No invented internal circuitry.
before_router=set(bpy.context.scene.objects)
box('WiFi router body',(105,40,56),(180,112,40),white,10)
box('Router lower seam',(105,40,37),(177,109,3),m['plastic'],2)
for x in [45,165]:
 cylinder('Antenna hinge',(x,78,87),8,16,m['plastic'])
 cylinder('WiFi antenna',(x,78,143),4,110,m['plastic'])
for x in [60,90,120,150]:
 box('Port bezel',(x,-16.4,55),(19,2,15),m['steel'],1)
 box('Port opening',(x,-18,55),(14,1,10),m['plastic'],.7)
for x in [72,95,118]:box('Router LED',(x,-17.4,66),(5,.9,1.8),mint,.5)
for x in range(40,175,10):box('Vent groove',(x,45,76.2),(2,45,.4),m['plastic'],.3)
for o in set(bpy.context.scene.objects)-before_router:o.location.z+=.04;o.location.y-=.1
transform_group(set(bpy.context.scene.objects)-before_router,(105,-60,96),(1240,100,790))
# External networks represented by two server racks on a separate platform.
before_external=set(bpy.context.scene.objects)
box('External networks platform',(230,700,0),(480,330,35),outside,18)
for x in [105,345]:
 box('Server cabinet',(x,720,182),(160,150,330),m['steel'],7)
 box('Rack front',(x,643,182),(143,3,312),m['resin'],4)
 for z in range(50,325,38):
  box('Rack server tray',(x,639,z),(126,4,30),pbr('Server brushed fascia '+str(x)+str(z),(.12,.16,.20),.75,.32),2)
  for dx in [-45,-35,-25]:box('Server activity LED',(x+dx,635,z),(4,2,3),blue,.4)
  for dx in [0,8,16,24,32,40]:box('Server ventilation',(x+dx,635,z),(2,1,15),m['plastic'],.3)
external_objects=set(bpy.context.scene.objects)-before_external
transform_group(external_objects,(230,700,0),(660,6250,0),scale=4)
room_objects=list(bpy.context.scene.objects)
character_collection,rig=load_character(ROOT/'assets/Snow/snow_v4.2.blend')
pose_character(rig)
for text in bpy.data.texts:text.use_module=False
asset_objects=[o for o in room_objects if o.type=='MESH']

s=bpy.context.scene;s.render.engine='BLENDER_EEVEE';s.eevee.taa_render_samples=16 if a.preview else 48
s.render.resolution_x=540 if a.preview else 1080;s.render.resolution_y=960 if a.preview else 1920;s.render.resolution_percentage=100;s.render.fps=24;s.frame_start=1;s.frame_end=120
s.render.image_settings.file_format='PNG';s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.8;s.render.film_transparent=False
w=bpy.data.worlds.new('Licensed studio environment');w.use_nodes=True;s.world=w
env=w.node_tree.nodes.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load(str(ROOT.parent/'physical/assets/studio_small_09_4k.exr'));w.node_tree.links.new(env.outputs['Color'],w.node_tree.nodes.get('Background').inputs['Color']);w.node_tree.nodes.get('Background').inputs['Strength'].default_value=.4
for name,pos,energy,size,color in [('Key',(2000,-3500,5500),1700,4000,(1,.81,.65)),('Rim',(-3000,3000,4800),1850,3200,(.49,.65,1)),('Fill',(2500,2000,4000),1050,3000,(1,.66,.45))]:
 data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.size=size*MM;data.color=color;o=bpy.data.objects.new(name,data);s.collection.objects.link(o);o.location=Vector(pos)*MM;o.rotation_euler=(Vector((0,200,0))*MM-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;s.camera=cam;cam.data.type='ORTHO';cam.data.clip_start=.001;cam.data.clip_end=100;cam.data.dof.use_dof=False
def camera(pos,target,scale):
 cam.location=Vector(pos)*MM;cam.rotation_euler=(Vector(target)*MM-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
shots={'phone':((-230,300,900),(-650,-520,550),.47),'waiting':((900,-2600,1750),(-650,400,1050),2.25),'reaction':((900,-2600,1750),(-650,400,1050),2.25),'home':((6000,-8000,7000),(0,0,550),9.8),'network':((8600,-12800,15400),(180,2260,540),15.3)}
points={'phone':(-650,-520,600),'router':(1240,100,850),'boundary':(1500,2200,800),'server':(660,6250,1300)}
def animate_closeups():
 # Include the 15-frame tail after the spoken hook, plus decoder margin.
 s.eevee.taa_render_samples=16
 for obj in external_objects:obj.hide_render=True
 for shot,last in json.loads((ROOT/'closeups.json').read_text()).items():
  s.frame_end=last
  camera(*shots[shot]);s.render.filepath=str(out/(shot+'-frames/frame-'))
  bpy.ops.render.render(animation=True)
 s.frame_end=120
 s.eevee.taa_render_samples=48

if a.animate and not a.preview:
 animate_closeups()

projections={}
# Build scenery after close-ups so it cannot occlude the actor or phone.
# The window vignette is part of the room in every shot.
setting_objects=set()
for name,(pos,target,scale) in shots.items():
 if name=='home':
  existing=set(s.objects)
  build_setting(wood)
  setting_objects=set(s.objects)-existing
  asset_objects.extend(sorted((o for o in setting_objects if o.type=='MESH'),key=lambda o:o.name))
 for obj in external_objects:obj.hide_render=name!='network'
 camera(pos,target,scale);s.frame_set(70 if name=='reaction' else 1);bpy.context.view_layer.update()
 projections[name]={}
 for k,v in points.items():
  q=world_to_camera_view(s,cam,Vector(v)*MM);projections[name][k]=[round(q.x*1080,3),round((1-q.y)*1920,3)]
 s.render.filepath=str(out/(('preview-' if a.preview else '')+name+'.png'));bpy.ops.render.render(write_still=True)
(out/'projections.json').write_text(json.dumps(projections,indent=2)+'\n')
if not a.preview:
 bpy.ops.object.select_all(action='DESELECT')
 for obj in asset_objects:obj.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/'network-diorama.glb'),use_selection=True,export_animations=False)
 camera(*shots['network']);s.frame_set(1);bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'network-diorama.blend'))
(out/'model-check.json').write_text(json.dumps({'kind':'original_room_with_licensed_character','physicalSignalSimulation':False,'interiorReconstruction':False,'combinedAccessPointRouter':True,'licensedEnvironment':'studio-small-09','shots':list(shots),'source':'episode.json','objects':len(asset_objects),'room':room_spec,'setting':measure_setting(),'character':{'id':'snow-v4.2','sha256':hashlib.sha256((ROOT/'assets/Snow/snow_v4.2.blend').read_bytes()).hexdigest(),'license':'CC-BY-4.0','credit':'Snow Rig (CC) Blender Foundation | studio.blender.org','rig':rig.name,'bodyMeshes':[o.name for o in character_collection.all_objects if o.type=='MESH' and o.name.startswith('GEO-snow') and not o.hide_render],'autoScriptsEnabled':bpy.context.preferences.filepaths.use_scripts_auto_execute},'roomFeatures':[key for key in ['Sofa','Window','Linen curtain','Bookshelf','Floor lamp','Living room rug'] if any(o.name.startswith(key) for o in room_objects)]},indent=2)+'\n')
