import bpy,math
MM=.001

def box(name, xyz, size, mat, bevel=.08):
    bpy.ops.mesh.primitive_cube_add(size=1,location=[v*MM for v in xyz]);o=bpy.context.object;o.name=name
    o.dimensions=[v*MM for v in size];bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if mat:o.data.materials.append(mat)
    if bevel:
      b=o.modifiers.new('Manufactured edge radius','BEVEL');b.width=bevel*MM;b.segments=3
      o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    return o

def cylinder(name,xyz,radius,depth,mat=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=radius*MM,depth=depth*MM,location=[v*MM for v in xyz]);o=bpy.context.object;o.name=name
    if mat:o.data.materials.append(mat)
    return o

def ring(name,x,y,z,outer,inner,mat):
    vertices=[];faces=[]
    for r in [outer,inner]:
      for i in range(48):
        a=2*math.pi*i/48;vertices.append(((x+r*math.cos(a))*MM,(y+r*math.sin(a))*MM,z*MM))
    for i in range(48):j=(i+1)%48;faces.append((i,j,48+j,48+i))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vertices,[],faces);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);o.data.materials.append(mat);return o

def label(text,xyz,size,mat):
    curve=bpy.data.curves.new(text,'FONT');curve.body=text;curve.size=size*MM;curve.align_x='CENTER';curve.extrude=.001*MM
    o=bpy.data.objects.new(text,curve);bpy.context.collection.objects.link(o);o.location=[v*MM for v in xyz];o.data.materials.append(mat);return o
