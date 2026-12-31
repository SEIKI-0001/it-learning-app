def sew(start,coat):
    parts=[o for o in set(bpy.data.objects)-start if o.type=='MESH' and o.active_material==paint(coat)]
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=max(parts,key=lambda o:len(o.data.vertices))
    bpy.ops.object.join()
    o=bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    o.data.remesh_voxel_size=.84
    bpy.ops.object.voxel_remesh()
    if not o.active_material:o.data.materials.append(paint(coat))
    for f in o.data.polygons:f.use_smooth=True
    a=o.modifiers.new('seams','SMOOTH');a.factor=.78;a.iterations=5
    a=o.modifiers.new('compact','DECIMATE');a.ratio=.29
    bpy.ops.object.select_all(action='DESELECT')
