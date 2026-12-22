"""Original seated performance using the MIT Rocketbox avatar via Avatar Studio."""
import bpy
from mathutils import Matrix, Vector

VISIBLE = {'Body','Hair','Skin_tee','Top_tee','Trousers','Shoes'}


def load_character(path):
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    cast=set(bpy.data.objects)-before
    rig=next(o for o in cast if o.type=='ARMATURE')
    rig.name='Courtyard performer'
    for o in cast:
        o.animation_data_clear()
        if o.type!='MESH':
            continue
        o.hide_render=o.name not in VISIBLE
        o.hide_viewport=o.hide_render
        if o.data.shape_keys:
            o.data.shape_keys.animation_data_clear()
            for key in o.data.shape_keys.key_blocks:
                key.value=0
    # Discard unused wardrobe meshes and imported motion clips.
    for o in list(cast):
        if o.type=='MESH' and o.hide_render:
            cast.remove(o)
            bpy.data.objects.remove(o,do_unlink=True)
    for name,colour in [('Top_tee',(.85,.275,.095)),('Trousers',(.032,.054,.096)),('Shoes',(.31,.22,.15))]:
        m=bpy.data.objects[name].data.materials[0]
        nodes,links=m.node_tree.nodes,m.node_tree.links
        base=nodes.get('Principled BSDF').inputs['Base Color']
        tint=nodes.new('ShaderNodeVectorMath')
        tint.operation='MULTIPLY'
        tint.inputs[1].default_value=colour
        links.new(base.links[0].from_socket,tint.inputs[0])
        links.new(tint.outputs[0],base)
    for b in rig.pose.bones:
        b.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()
    return cast,rig


def pose_character(rig):
    # Resolve joint axes in armature space. Bone tails in this GLB do not
    # represent anatomical endpoints, so align each joint to its child's head.
    bones=rig.pose.bones
    def bone(name):
        return bones['mixamorig:'+name]

    def rotate(name,rotation,frame):
        b=bone(name)
        m=rotation.to_4x4() @ b.bone.matrix_local
        m.translation=b.head
        b.matrix=m
        bpy.context.view_layer.update()
        b.keyframe_insert('rotation_quaternion',frame=frame)

    def aim(name,child,direction,frame):
        axis=bone(child).bone.head_local-bone(name).bone.head_local
        rotate(name,axis.rotation_difference(Vector(direction)).to_matrix(),frame)

    rig.location=(-.65,.448,-.394)
    for side,sign in [('Left',1),('Right',-1)]:
        aim(side+'UpLeg',side+'Leg',(.034*sign,-.421,-.011),1)
        aim(side+'Leg',side+'Foot',(.019*sign,-.035,-.398),1)
        rotate(side+'Foot',Matrix.Identity(3),1)

    for f,lean,pitch,roll,lift in [(1,.095,.455,0,0),(43,.13,.485,0,0),
                                  (58,.21,.48,.03,.1),(78,.075,.392,-.13,1),
                                  (92,.09,.335,-.09,.85),(114,.19,.465,.025,.03)]:
        rotate('Spine',Matrix.Rotation(lean,3,'X'),f)
        rotate('Neck',Matrix.Rotation(.66*pitch,3,'X'),f)
        rotate('Head',Matrix.Rotation(roll,3,'Y') @ Matrix.Rotation(pitch,3,'X'),f)
        for side,sign in [('Left',1),('Right',-1)]:
            rotate(side+'Eye',Matrix.Rotation(.14-.04*lift,3,'X') @ bone('Head').matrix.to_3x3() @ bone('Head').bone.matrix_local.to_3x3().inverted(),f)
            raise_by=lift if sign==1 else 0
            aim(side+'Arm',side+'ForeArm',(.042*sign,-.10,-.226),f)
            aim(side+'ForeArm',side+'Hand',(-.082*sign,-.19,-.139+.29*raise_by),f)
            axis=bone(side+'HandMiddle1').bone.head_local-bone(side+'Hand').bone.head_local
            reach=Vector((-.019*sign,-.09,-.017+.072*raise_by))
            twist=Matrix.Rotation(sign*.86*(1-raise_by),3,reach)
            rotate(side+'Hand',twist @ axis.rotation_difference(reach).to_matrix(),f)

    keys=bpy.data.objects['Body'].data.shape_keys.key_blocks
    def expression(key,values):
        for f,value in values:
            keys[key].value=value
            keys[key].keyframe_insert('value',frame=f)
    for side in ('Left','Right'):
        expression('eyeBlink'+side,[(1,0),(23,0),(26,1),(29,0),(93,0),(96,1),(100,0)])
        expression('mouthSmile'+side,[(1,.32),(42,.55),(56,0)])
        expression('eyeWide'+side,[(1,0),(45,0),(62,.55),(94,.16)])
        expression('browDown'+side,[(1,0),(68,0),(98,.6)])
    expression('browInnerUp',[(1,.16),(43,.1),(60,.69),(99,.12)])
    expression('jawOpen',[(1,.025),(47,.01),(66,.29),(92,.06)])
    bpy.context.scene.frame_set(1)
