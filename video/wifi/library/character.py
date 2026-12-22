"""Snow v4.2, CC-BY 4.0 Blender Foundation; data-only import, no rig scripts."""
import bpy,math
from mathutils import Vector,Matrix

def load_character(path):
    with bpy.data.libraries.load(str(path),link=False) as (src,dst):
        dst.collections=['CH-snow']
    collection=dst.collections[0];bpy.context.scene.collection.children.link(collection)
    for image in bpy.data.images:
        if image.filepath.startswith('//'):image.filepath=str(path.parent/image.filepath[2:])
    rig=bpy.data.objects['RIG-Snow']
    if rig.animation_data:rig.animation_data.action=None
    # Driver definitions on the armature are part of the deformation rig; keep
    # them, but do not run the UI texts shipped with the external .blend.
    return collection,rig

def position_control(rig,name,xyz):
    b=rig.pose.bones[name];m=b.matrix.copy();m.translation=Vector(xyz);b.matrix=m;bpy.context.view_layer.update()

def pose_character(rig):
    rig.location=(-.65,.45,-.40)
    # IK feet stay on the floor while the pelvis settles onto the 450 mm sofa.
    position_control(rig,'IK-Foot.L',(.16,-.42,.525))
    position_control(rig,'IK-Foot.R',(-.17,-.38,.525))
    position_control(rig,'POLE-Thigh.L',(.20,-1.0,.80))
    position_control(rig,'POLE-Thigh.R',(-.20,-1.0,.80))
    position_control(rig,'IK-Wrist.L',(.24,-.26,1.02))
    position_control(rig,'IK-Wrist.R',(-.25,-.28,1.02))
    position_control(rig,'POLE-UpperArm.L',(.62,.02,1.0))
    position_control(rig,'POLE-UpperArm.R',(-.62,.02,1.0))
    # Curl relaxed fingers instead of leaving the imported T-pose hands spread.
    for side in ['L','R']:
        for finger in ['Index','Middle','Ring','Pinky']:
            for segment in [1,2,3]:
                b=rig.pose.bones.get(f'FK-Finger_{finger}{segment}.{side}')
                if b:b.rotation_mode='XYZ';b.rotation_euler.x=.28
    head=rig.pose.bones['FK-Head'];head.rotation_mode='XYZ'
    for frame,tilt,turn in [(1,.25,0),(40,.22,-.02),(65,-.03,.10),(96,.04,-.08),(120,.08,0)]:
        head.rotation_euler=(tilt,0,turn);head.keyframe_insert('rotation_euler',frame=frame)
    for side in ['L','R']:
        brow=rig.pose.bones['MSTR-Eyebrow.'+side]
        for frame,height in [(1,.003),(42,.003),(65,.014 if side=='L' else .005),(100,.008),(120,.008)]:
            brow.location.z=height;brow.keyframe_insert('location',frame=frame)
        lid=rig.pose.bones['MSTR-Eyelid_Upper.'+side]
        for frame,value in [(1,0),(26,0),(29,-.019),(32,0),(88,0),(91,-.019),(94,0),(120,0)]:
            lid.location.z=value;lid.keyframe_insert('location',frame=frame)
    jaw=rig.pose.bones['Jaw'];jaw.rotation_mode='XYZ'
    for frame,angle in [(1,0),(42,0),(64,.06),(100,.025),(120,.02)]:
        jaw.rotation_euler.x=angle;jaw.keyframe_insert('rotation_euler',frame=frame)
    # A visible questioning gesture with the free hand during the interruption.
    hand=rig.pose.bones['IK-Wrist.L'];hand.rotation_mode='XYZ'
    for frame,raise_by,roll in [(1,0,0),(42,0,0),(68,.15,1.8),(100,.10,1.5),(120,.08,1.3)]:
        position_control(rig,'IK-Wrist.L',(.24,-.26,1.02+raise_by))
        hand.rotation_euler.y=roll;hand.keyframe_insert('location',frame=frame);hand.keyframe_insert('rotation_euler',frame=frame)
    for frame,target in [(1,(0,-.97,.95)),(42,(0,-.97,.95)),(65,(0,-1.2,1.35)),(96,(0,-.97,.95)),(120,(0,-.97,.95))]:
        bpy.context.scene.frame_set(frame);bpy.context.view_layer.update()
        for name in ['Eye.L','Eye.R']:
            b=rig.pose.bones[name];b.rotation_mode='QUATERNION';head=b.head.copy()
            b.matrix=Matrix.Translation(head)@(Vector(target)-head).to_track_quat('Y','Z').to_matrix().to_4x4()
            b.keyframe_insert('rotation_quaternion',frame=frame)
    bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
    return rig
