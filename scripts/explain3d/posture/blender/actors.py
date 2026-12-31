import sys,os,random
from pathlib import Path
ROOT=Path.home()/'Blender'
OUT=Path(__file__).resolve().parent
kind=sys.argv[-1]
cafe=kind=='wifi'
import bpy
exec((ROOT/'cyber/build.py').read_text())
H=math.pi/2
people={'Person_Attacker':0,'Person_User':2,'Person_Staff':1,'Per_A':2,'Per_B':1,'St_Walker':3,'Pk_You':1,'Out_Walker':2,'Ho_Person':1}
for o in list(bpy.data.objects):
    if o.parent and o.parent.name in people and o.type=='MESH' and not any(k in o.name for k in ('Phone','Led','Dev_')):bpy.data.objects.remove(o,do_unlink=True)
random.seed(803)
from math import pi,sin,cos
from mathutils import Matrix,Vector
def paint(h): return mat('Studio'+h,srgb(h))
def block(at,size,c,r=0,angle=0):
    a=box('Detail',size,at,paint(c),r,(0,0,angle))
    if r:a.modifiers[0].segments=2
    return a
def ball(at,sz,c,n=12):return sphere('Detail',1,at,paint(c),scale=sz,seg=n)
def tube(a,b,r,c,r2=None,n=10):
    v=Vector(b)-Vector(a)
    o=cyl('Detail',r,v.length,(Vector(a)+Vector(b))*.5,paint(c),seg=n,r2=r2)
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return o
def skinshape(rings,c,n=16):
    vs=[];fs=[]
    if len(rings)>=5:
        n=24
        rings=[tuple(a+(b-a)*j/5 for a,b in zip(left,right)) for left,right in zip(rings,rings[1:]) for j in range(5)]+[rings[-1]]
    for i,(x,y,z,rx,ry) in enumerate(rings):
        for j in range(n):
            a=j*2*pi/n
            dr=.26*sin(7*a+.14*z)+.42*sin(z*.93+2*cos(a)+sin(3*a)) if n==24 and c not in ("292729","b5afa1") else 0
            vs.append((x+(rx+dr)*cos(a),y+(ry+dr)*sin(a),z))
            if i:
                k=(i-1)*n+j; m=(i-1)*n+(j+1)%n
                fs.append((k,m,m+n,k+n))
    fs.extend([list(reversed(range(n))),list(range(len(vs)-n,len(vs)))])
    me=bpy.data.meshes.new('contour');me.from_pydata(vs,[],fs);me.materials.append(paint(c))
    for f in me.polygons:f.use_smooth=True
    return link(bpy.data.objects.new('Detail',me))
def discard(o):bpy.data.objects.remove(o,do_unlink=True)
exec((OUT/'q/head.py').read_text())
exec((OUT/'q/portrait.py').read_text())
exec((OUT/'q/layer.py').read_text())
exec((OUT/'q/hand.py').read_text())
exec((OUT/'q/body.py').read_text())
sys.path.insert(0,str(Path("scripts/explain3d/posture").resolve()))
from rig import elbow_at, arm_sections
# Portraits use local millimetres. X points toward the screen.
for i,e in enumerate([o for o in bpy.data.objects if o.type=='EMPTY' and o.name in people]):
    print('Person',e.name,flush=True)
    start=set(bpy.data.objects)
    staff=e.name.startswith(('Per_','Out_','St_','Pk_'))
    hood=e.name=='Person_Attacker'
    style=people[e.name]
    if not staff:
        e.location.y+=.008
        if kind=='iot':e.location.z-=.021
    coat=['242b39','395f91','24776d','ad5432','74619a','366586'][style]
    skin=['ba8166','e3ad88','efc2a1','854b37','eeb693','d59c78'][style]
    hair=['221f24','28222a','603b2e','221e20','42271f','46464d'][style]
    pants='253345'; h=22 if staff else 0
    torso=[(-8,0,51+h,10,14),(-8,0,59+h,12,17),(-6,0,68+h,12,16),(-5,0,74+h,11,15),(-3,0,83+h,12,16),(-1,0,93+h,12,18),(0,0,102+h,10,20),(1,0,107+h,8,16),(2,0,111+h,6,7)]
    if staff:
        torso[:5]=[(-5,0,73,9,13),(-6,0,81,10,15),(-6,0,90,10,14),(-5,0,96,11,15),(-3,0,105,12,16)]
    skinshape(torso,coat)
    tube((2,0,106+h),(3,0,113+h),3.2,skin)
    skinshape([(3,0,107+h,8,9),(3,0,111+h,7,8),(3,0,113+h,5.6,6.5)],'e6e6db' if style in (1,5) else coat)
    head('base.obj','Portrait',[1,1,0,2,0,1][style])
    if hood:ball((-7,0,109),(10,17,8),'343947')
    if not staff and not hood and kind!='iot':
        for side in (-1,1):tube((8,side*6,110),(11,side*3,101),.85,coat)

    if staff:
        skinshape([(-5,0,64,7,10),(-5,0,68,10,17),(-5,0,76,10,18),(-5,0,80,10,16)],pants)
        skinshape([(-5,0,76,11,18),(-5,0,78,11.5,18),(-5,0,82,11,17),(-5,0,88,10,15)],coat)
        front=[(5.5,89),(6.65,94),(7.7,99),(9,105),(10.7,111),(11,116),(10.6,121),(10,125)]
        for (x,z),(x2,z2) in zip(front,front[1:]):
            block(((x+x2)*.5-.45,0,(z+z2)*.5),(2.15,2.1,z2-z+.4),coat,.26).rotation_euler.y=math.atan2(x2-x,z2-z)
            ball((x+.61,0,z),(.52,.58,.58),'e6dfcc')
    reading=staff and kind!='ebiz'
    def target(side):
        if reading and side==-1:return (24.3,-14.3,99.4)
        return (4.1+side*1.4,side*23.5,62.5+side*.65)
    def rest_joint(side):
        if not staff:return (14.4,side*23,78) if kind=="iot" else (19,side*23,80)
        return (.7,-22.8,88.2) if reading and side==-1 else (-5.8+side*.9,side*22,91)
    def joint(side):return elbow_at(e.name,side,rest_joint(side))
    def upper(side):
        # Interpolate between the shoulder cap and elbow, keeping the dropped arm close to the ribs.
        x,y,z=joint(side)
        rings=[]
        for t,r in [(-.07,4.9),(.04,5.95),(.18,6.0),(.38,6.4),(.6,6.98),(.82,7.35),(.98,7.5),(1.12,6.05),(1.2,3.6)]:
            rings.append((x*(1-t)+.85*t,y*(1-t)+side*18*t+side*.7*sin(pi*t),z+(122-z)*t,r,r*.94))
        skinshape(rings,coat)
    for s in [-1,1]:
        legs(s,staff)
        elbow=joint(s)
        reach=(40+s*2) if staff else ((41 if e.name.startswith("Gst") else 60) if cafe else (28 if kind=="iot" else 47))
        wrist=(reach,s*(21 if kind=="iot" else (12 if s==1 else 14)),81 if kind=="iot" else 79)
        if staff:wrist=target(s)
        if staff:upper(s)
        else:skinshape(arm_sections(s,elbow,100),coat,12)
        # old arm: skinshape([(19,s*23,77+h*.35,4,4),(18,s*23,82+h*.35,6,6),(11,s*21,90+h*.65,7,6),(3,s*18,100+h,7.8,6),(1,s*16,104+h,6,5),(0,s*14,106+h,4,4)],coat,12)
        ball(elbow,(5.8,5.8,5.8),coat)
        sleeve=skinshape([(0,0,t,5.97-2.2*t/30,5.97-2.2*t/30) for t in range(0,31,5)],coat)
        sleeve.location=elbow
        d=Vector(wrist)-Vector(elbow)
        sleeve.scale.z=d.length/30
        sleeve.rotation_euler=d.to_track_quat('Z','Y').to_euler()
        if not staff and not hood and kind!='iot':
            tube((-33,0,58),(-33,0,88),2.3,'2c3440')
        tube(Vector(wrist).lerp(Vector(elbow),.14),wrist,4.4,'dfdfd8' if style in (1,5) else coat,4)
        if staff and s==-1 and kind!='ebiz':
            ball((28.4,-13.8,101.5),(4.6,3.3,5.55),skin,16)
            tube(wrist,(29,-14,102),3.46,skin,3.65,14)
            for j in range(4):
                z=99+j*2.4
                a=(29.4-(z-108)*.35,-13,z)
                b=(33.35-(z-108)*.35,-12,z)
                c=(33.35-(z-108)*.35,-4-abs(j-2),z+.5)
                tube(a,b,1.13,skin);ball(b,(1.09,1.09,1.09),skin);tube(b,c,1.12,skin,.94)
                ball(c,(.93,.98,.9),skin)
            tube((27,-14,102),(26,-10,109),1.4,skin,1.1)
        elif staff:
            old=set(bpy.data.objects)
            sculpt_hand(s,wrist,skin,wrist[2]-3)
            for a in bpy.data.objects:
                if a in old or a.type!='MESH' or not a.data.name.startswith('fingers'):continue
                for v in a.data.vertices:
                    offset=max(0,v.co.x-wrist[0]-5)
                    v.co.z-=min(3.8,offset*offset*.031)
                    v.co.y=wrist[1]+(v.co.y-wrist[1])*(1-min(.33,.033*offset))
                    v.co=Vector(wrist)+Matrix.Rotation(.5*pi-.04,3,'Y')@Matrix.Rotation(-s*1.34,3,'X')@(v.co-Vector(wrist))
        else:
            sculpt_hand(s,wrist,skin,78 if kind=="iot" else 76.52)
        if not staff and not hood and kind!='iot':
            block((-9,s*24,68),(32,4,4),'25343c',1.5)
            tube((-16,s*24,48),(-16,s*24,68),1.8,'424c54')
        ball((2,s*16,99+h),(7.6,6.9,7.15),coat,20)
        for n in range(2):
            t=.13+n*.05
            pt=Vector(wrist).lerp(Vector(elbow),t)
            tube(pt,pt+d.normalized()*.45,4.48,coat)
        if not staff and not hood and kind!='iot':
            tube((-12,s*24,67),(-27,s*24,60),1.6,'454f58')
    exec((OUT/'q/sew.py').read_text());sew(start,coat)
    trim=['2a3041','25456a','195448','873c22','493d77','285572'][style] if not staff else 'c5b49e'
    for s in (-1,1):
        elbow=Vector(joint(s))
        wrist=Vector((reach,s*(21 if kind=="iot" else (12 if s==1 else 14)),81 if kind=="iot" else 79))
        if staff:wrist=Vector(target(s))
        rib(wrist,elbow,trim,coat)

    if not hood:collar(h,coat,trim)
    if not staff:tailored(coat,staff,h)
    if kind=='ebiz':
        for obj in set(bpy.data.objects)-start:
            if obj.type!='MESH':continue
            bpy.context.view_layer.update() if False else None
            matrix=Matrix.LocRotScale(obj.location,obj.rotation_euler.to_quaternion(),obj.scale)
            inv=matrix.inverted()
            for v in obj.data.vertices:
                pt=matrix@v.co
                pt.x-=min(6,max(0,(pt.z-76)*.12))
                v.co=inv@pt
    for obj in set(bpy.data.objects)-start:
        obj.parent=e;obj.location*=.001;obj.scale*=.001

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(kind+'-people.blend')),compress=True)
