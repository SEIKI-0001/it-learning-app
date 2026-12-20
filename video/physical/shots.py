"""Render legible close-ups from the reusable .blend, no geometry duplication."""
import bpy,sys,json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent;out=ROOT/'out'
bpy.ops.wm.open_mainfile(filepath=str(out/'pico-library.blend'))
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=True
s.camera.animation_data_clear();s.camera.data.animation_data_clear()
shots=[('assembled',1,(24,-90,110),(0,0,0),.095),('dimensions',1,(0,0,100),(0,0,0),.085),('processor',150,(25,-45,65),(0,-.5,12),.045),('flash',150,(22,-40,48),(-1.6,-9.1,7),.035),('usb',1,(18,55,25),(0,23.5,2),.032)]
for name,frame,pos,target,scale in shots:
 s.frame_set(frame);s.camera.location=Vector(pos)*.001;s.camera.rotation_euler=(Vector(target)*.001-s.camera.location).to_track_quat('-Z','Y').to_euler();s.camera.data.ortho_scale=scale
 # Deep focus is intentional: identifying the geometry matters more than decorative blur.
 s.camera.data.dof.use_dof=False;s.render.filepath=str(out/(name+'.png'));bpy.ops.render.render(write_still=True)
 if name=='usb':
  # Editorial cutaway of the shield only; this is not a transparent physical material.
  bpy.ops.mesh.primitive_cube_add(size=1,location=(.010,.024,.003));cutter=bpy.context.object;cutter.name='Editorial shield section';cutter.dimensions=(.020,.020,.020);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);cutter.hide_render=True
  mods=[]
  for obj in bpy.data.objects:
   if obj.name.startswith(('USB roof','USB sloped side')):
    mod=obj.modifiers.new('Educational half section','BOOLEAN');mod.object=cutter;mod.operation='DIFFERENCE';mods.append((obj,mod))
  s.render.filepath=str(out/'usb-cutaway.png');bpy.ops.render.render(write_still=True)
  for obj,mod in mods:obj.modifiers.remove(mod)
  bpy.data.objects.remove(cutter,do_unlink=True)

# Geometry checks inspect the saved board mesh. A pin hole must admit a vertical ray.
board=bpy.data.objects['PCB | 51 x 21 x 1 mm']
holes=[]
for side in [-1,1]:
 for i in range(20):
  x=side*8.89;y=24.13-i*2.54
  hit=board.ray_cast(Vector((x*.001,y*.001,.003)),Vector((0,0,-1)))[0]
  if hit:raise RuntimeError('Blocked pin hole')
  holes.append([x,y])
report=json.loads((out/'model-check.json').read_text());report['pinHoleRaysClear']=len(holes);report['pinPitchMm']=round(abs(holes[0][1]-holes[1][1]),5);report['renderedShots']=[q[0] for q in shots]+['usb-cutaway'];(out/'model-check.json').write_text(json.dumps(report,indent=2)+'\n')
# The editable deliverable carries the licensed environment map with it.
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'pico-library-packed.blend'))
