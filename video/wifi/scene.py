"""Original generic equipment; topology illustration, not a radio/packet simulation."""
import bpy,sys,json,math,argparse
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/'physical'))
from library.geometry import box,cylinder,label,MM
from library.materials import palette,pbr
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
wall=pbr('Plaster | warm grey',(.31,.36,.38),0,.72)
floor=pbr('Home platform | blue grey',(.12,.23,.25),.1,.4)
outside=pbr('Internet platform | cobalt',(.07,.12,.26),.15,.32)
screen=pbr('Screen glass backing',(.008,.018,.026),.2,.15)
def glow(name,color,strength=2):
 mat=pbr(name,color,.0,.3);bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=(*color,1);bs.inputs['Emission Strength'].default_value=strength;return mat
mint=glow('Local status light',(.04,.8,.48));blue=glow('Server status',(.08,.3,.9));ui=glow('Display pixels',(.6,.85,.9),.7)
box('Home cutaway platform',(0,-10,0),(680,630,35),floor,15)
box('Back wall | cutaway',(0,296,110),(680,18,230),wall,5)
box('Side wall | cutaway',(-330,20,110),(18,560,230),wall,5)
box('Skirting board back',(0,283,33),(650,9,15),white,2)
box('Desk top',(-20,-150,65),(470,300,22),wood,8)
for x in [-205,165]:
 for y in [-260,-40]:box('Desk leg',(x,y,28),(14,14,60),m['steel'],2)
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
# Small plants give a recognisable room without competing with the mechanism.
cylinder('Planter',(225,-235,48),27,58,white)
for dx,dy,z in [(-10,0,105),(10,5,125),(0,-8,145)]:
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.035,location=((225+dx)*MM,(-235+dy)*MM,z*MM));o=bpy.context.object;o.name='Plant leaf';o.scale=(.5,.5,1.2);o.data.materials.append(m['soldermask'])
asset_objects=list(bpy.context.scene.objects)
collection=bpy.data.collections.new('Reusable generic network diorama');bpy.context.scene.collection.children.link(collection)
for o in asset_objects:
 for c in list(o.users_collection):c.objects.unlink(o)
 collection.objects.link(o)
box('Studio floor',(0,0,-44),(9000,9000,40),m['stage'],0)
s=bpy.context.scene;s.render.engine='BLENDER_EEVEE';s.eevee.taa_render_samples=16 if a.preview else 48
s.render.resolution_x=540 if a.preview else 1080;s.render.resolution_y=960 if a.preview else 1920;s.render.resolution_percentage=100;s.render.fps=24;s.frame_start=1;s.frame_end=120
s.render.image_settings.file_format='PNG';s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.8;s.render.film_transparent=False
w=bpy.data.worlds.new('Licensed studio environment');w.use_nodes=True;s.world=w
env=w.node_tree.nodes.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load(str(ROOT.parent/'physical/assets/studio_small_09_4k.exr'));w.node_tree.links.new(env.outputs['Color'],w.node_tree.nodes.get('Background').inputs['Color']);w.node_tree.nodes.get('Background').inputs['Strength'].default_value=.24
for name,pos,energy,size,color in [('Key',(1000,-1400,2300),650,2000,(1,.91,.80)),('Rim',(-1300,1100,1900),800,1600,(.63,.78,1)),('Fill',(1000,1300,1500),450,1500,(.8,1,.96))]:
 data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.size=size*MM;data.color=color;o=bpy.data.objects.new(name,data);s.collection.objects.link(o);o.location=Vector(pos)*MM;o.rotation_euler=(Vector((0,200,0))*MM-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add();cam=bpy.context.object;s.camera=cam;cam.data.type='ORTHO';cam.data.clip_start=.001;cam.data.clip_end=100;cam.data.dof.use_dof=False
def camera(pos,target,scale):
 cam.location=Vector(pos)*MM;cam.rotation_euler=(Vector(target)*MM-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
shots={'phone':((180,-850,450),(-130,-190,158),.43),'home':((1150,-1600,1600),(-30,-30,80),1.6),'network':((1450,-2100,2150),(50,250,80),2.25)}
points={'phone':(-130,-190,217),'router':(105,-60,145),'boundary':(220,380,80),'server':(230,700,325)}
projections={}
for name,(pos,target,scale) in shots.items():
 for obj in external_objects:obj.hide_render=name!='network'
 camera(pos,target,scale);s.frame_set(1);bpy.context.view_layer.update()
 projections[name]={}
 for k,v in points.items():
  q=world_to_camera_view(s,cam,Vector(v)*MM);projections[name][k]=[round(q.x*1080,3),round((1-q.y)*1920,3)]
 s.render.filepath=str(out/(('preview-' if a.preview else '')+name+'.png'));bpy.ops.render.render(write_still=True)
(out/'projections.json').write_text(json.dumps(projections,indent=2)+'\n')
if not a.preview:
 bpy.ops.object.select_all(action='DESELECT')
 for obj in asset_objects:obj.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/'network-diorama.glb'),use_selection=True,export_animations=False)
 camera(*shots['network']);bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'network-diorama.blend'))
 if a.animate:
  for obj in external_objects:obj.hide_render=True
  camera(*shots['phone']);s.render.filepath=str(out/'phone-frames/frame-');bpy.ops.render.render(animation=True)
(out/'model-check.json').write_text(json.dumps({'kind':'original_generic_diorama','physicalSignalSimulation':False,'interiorReconstruction':False,'combinedAccessPointRouter':True,'licensedEnvironment':'studio-small-09','shots':list(shots),'source':'episode.json','objects':len(asset_objects)},indent=2)+'\n')
