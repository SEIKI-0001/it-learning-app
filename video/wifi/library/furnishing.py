"""Original furniture, mm. Cushions are continuous rounded surfaces with sewn edges."""
from math import sin,cos,pi,copysign
import bpy
from mathutils import Vector
from library.geometry import box,MM
from library.materials import pbr


def pad(name,xyz,dimensions,fabric,thread,tilt=0,roll=0,softness=.31):
    def power(v):
        return copysign(abs(v)**softness,v)
    verts,faces=[],[]
    for cord in (False,True):
        start=len(verts)
        count=12 if cord else 44
        for i in range(count+1):
            a=pi*(i/count-.5)
            for j in range(112):
                b=2*pi*j/112
                k=1 if cord else power(cos(a))*(1-.022*abs(sin(a))**.32)
                x,y=power(cos(b)),power(sin(b))
                ripple=cos(17*b)*.012*abs(sin(2*b))**6
                z=power(sin(a))*(1+ripple)
                p=Vector((x*k*dimensions[0],y*k*dimensions[1],z*dimensions[2]))*.5
                if cord:
                    p.z=3.2*sin(2*a)
                    p+=Vector((x**5,y**5,0)).normalized()*3.2*cos(2*a)
                verts.append(p*MM)
        for i in range(count):
            for j in range(112):
                u=start+i*112+j
                v=start+i*112+(j+1)%112
                faces.append((u,v,v+112,u+112))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(fabric)
    mesh.materials.append(thread)
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    for face in list(mesh.polygons)[44*112:]:
        face.material_index=1
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location=Vector(xyz)*MM
    obj.rotation_euler=(tilt,roll,0)


def furnish(material,disc):
    wood=material('Walnut along grain',(.145,.057,.022),(2,50,62),.37,.35)
    brass=pbr('Brushed brass',(.57,.28,.068),.83,.31)
    cloth=material('Petrol basket weave',(.029,.112,.113),(404,367,355),.87,.8)
    edge=pbr('Sea green binding',(.068,.176,.173),0,.86)
    russet=material('Saffron linen',(.57,.166,.035),(384,380,308),.85,.64)
    ecru=material('Oat linen',(.56,.44,.295),(255,314,80),.82,.8)
    wool=material('Sand loop pile',(.38,.295,.21),(194,180,145),.94,2.4)
    ink=pbr('Midnight enamel',(.019,.039,.05),.2,.28)
    for m in (cloth,ecru,russet):
        m.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value=.17
    box('Wool kilim',(-425,-550,12),(3130,2740,24),wool,10)
    for i in (0,18,53,65):
        for sign in (-1,1):
            box('Border yarn',(-425,-550+sign*(1340-i),24),(3070-i*2,7,1),ink,0)
            box('Border yarn',(-425+sign*(1535-i),-550,24),(7,2680-i*2,1),ink,0)
    for x in (-1160,745):
        for y in (222,878):
            base=24 if y<800 else 0
            disc('Brass ferrule',(x,y,base+14),29,28,brass)
            disc('Turned walnut',(x,y,(base+215)/2),28,215-base,wood)
    box('Lounge frame',(-200,550,220),(2260,920,110),wood,32)
    box('Inset rail',(-200,88,215),(2170,6,7),brass,2)
    pad('Lounge rear',(-200,972,577),(2210,210,742),cloth,edge)
    for x in (-1202,802):
        pad('Lounge arm',(x,523,454),(270,929,466),cloth,edge)
    for x in (-650,250):
        pad('Lounge seat',(x,438,354),(923,790,196),cloth,edge)
        pad('Lounge back',(x,811,718),(920,631,260),cloth,edge,1.39,0,.39)
    pad('Linen scatter',(435,446,631),(414,460,187),russet,ecru,1.24,.19,.62)
    pad('Lumbar pillow',(194,324,551),(458,238,166),ecru,wood,1.31,-.15,.59)
    # Two intersecting heights, sculpted elliptical tops and splayed legs.
    for x,y,r,top,ratio in [(-634,-625,563,437,.59),(13,-810,300,353,.93)]:
        for i in range(3):
            a=i*2*pi/3+.5
            foot=Vector((x+r*.81*cos(a),y+r*.81*ratio*sin(a),24))
            upper=Vector((x+r*.46*cos(a),y+r*.46*ratio*sin(a),top-19))
            leg=disc('Table leg',(foot+upper)/2,26,(upper-foot).length,wood)
            leg.rotation_euler=(upper-foot).to_track_quat('Z','Y').to_euler()
        disc('Table undercut',(x,y,top-34),r-27,20,wood,ratio)
        disc('Table rim',(x,y,top-26),r-7,4,brass,ratio)
        disc('Walnut tabletop',(x,y,top-12),r,24,wood,ratio)
    for i,cover in enumerate((ink,russet)):
        z=353+i*32
        for offset in (2,30):
            box('Jacket',(55,-847,z+offset),(230,300,4),cover,2)
        box('Page edges',(55,-847,z+16),(217,290,24),ecru,2)
        box('Spine',(-58,-847,z+16),(5,300,28),cover,2)
    disc('Coaster',(-985,-602,441),78,8,brass)
    disc('Stoneware',(-985,-602,497),49,104,ink)
    disc('Coffee',(-985,-602,550),44,2,wood)
    bpy.ops.mesh.primitive_torus_add(major_radius=.034,minor_radius=.007,
        location=(-1.039,-.602,.496),rotation=(pi/2,0,0))
    bpy.context.object.data.materials.append(ink)
    # Floor lamp sits behind the sofa, clear of the walking path.
    disc('Reading base',(-1620,480,51),182,54,ink)
    disc('Reading stem',(-1620,480,837),11,1560,brass)
    shade=pbr('Rice paper',(.65,.49,.3),0,.75)
    shader=shade.node_tree.nodes['Principled BSDF']
    shader.inputs['Emission Color'].default_value=(1,.58,.23,1)
    shader.inputs['Emission Strength'].default_value=1.8
    for i in range(26):
        disc('Paper lantern',(-1620,480,1350+i*14),175+54*sin(pi*i/25),15,shade)
