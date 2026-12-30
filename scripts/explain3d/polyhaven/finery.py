import math,random
from mathutils import Vector
from math import sin,cos
def finish(name,c,m,r):
    a=bpy.data.materials.new(name);a.use_nodes=True
    bs=a.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*c,1)
    bs.inputs['Metallic'].default_value=m
    bs.inputs['Roughness'].default_value=r
    return a
nickel=finish('Brushed nickel',(.63,.65,.64),.86,.23)
black=finish('Ink',(.017,.026,.035),.24,.28)
gold=finish('Champagne brass',(.69,.39,.127),.72,.31)
def oval(at,radius,mat,rot=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=at)
    ob=bpy.context.object;ob.scale=radius;ob.rotation_euler.z=rot;ob.data.materials.append(mat)
    for f in ob.data.polygons:f.use_smooth=True
def rod(a,b,r,mat,r2=None):
    v=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cone_add(vertices=20,radius1=r,radius2=r if r2==None else r2,depth=v.length,location=(Vector(a)+Vector(b))*.5)
    ob=bpy.context.object;ob.rotation_euler=v.to_track_quat('Z','Y').to_euler();ob.data.materials.append(mat)
if kind=='office':
    for x,y in [(-.54,-.3),(-.02,-.3),(-.54,.06),(-.02,.06),(.66,-.3)]:
        def p(t,z=0):return(x+.072+t,y+.008+.13*t,.1317+z)
        rod(p(0),p(.022),.00124,black)
        rod(p(.022),p(.024),.00124,gold,.00021)
        rod(p(-.002),p(0),.00127,gold)
        rod(p(0,.00135),p(.009,.0015),.0003,nickel)
        for t in [.006,.007,.018]:rod(p(t),p(t+.00035),.0013,gold)
        rod((x-.116,y+.066,.131),(x-.116,y+.066,.133),.0056,black)
else:
    for x,y,z in [(-.571,.011,.116),(-.44,.178,.1147),(-.024,.137,.1147),(-.57,.371,.116)]:
        off=.018 if x<-.5 else .014
        oval((x+off,y+.004,z+.00055),(.00235,.0035,.00054),nickel)
        rod((x+off,y+.002,z+.0006),(x+off,y-.012,z+.0006),.00048,nickel,.00075)
        oval((x+off,y-.012,z+.0006),(.00078,.001,.00056),nickel)
    rng=random.Random(21)
    roast=[finish('Roast'+str(i),(.061+i*.016,.021+i*.004,.009+i*.002),0,.36) for i in range(3)]
    oval((-.55,.071,.1212),(.0145,.014,.0026),roast[0])
    for i in range(122):
        a=i*2.4;r=.014*(i/122)**.5
        oval((-.55+cos(a)*r,.071+sin(a)*r,.1244-.0026*(r/.014)**2+rng.uniform(0,.0004)),(.00159,.00092,.00068),rng.choice(roast),rng.uniform(0,3.14))
