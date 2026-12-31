import sys,os,random
from pathlib import Path
ROOT=Path.home()/'Blender'
OUT=Path(__file__).resolve().parent
kind=sys.argv[-1]
cafe=kind=='wifi'
source=(ROOT/kind/'scene.py').read_text().split('# ---------------- 照明')[0].replace('/Users/seikikobayashi/Blender',str(ROOT))
if cafe:
    source=source.replace('1.44, 1.00','1.586, 1.00').replace('1.40, 0.96','1.546, 0.96').replace('(0.01, 0, -0.025)','(-.063, 0, -0.025)').replace('(0.01, 0, 0.002)','(-.063, 0, 0.002)')
    a,b=source.index("box('Cafe_Floor'"),source.index("box('Cafe_Menu'")
    source=source[:a]+source[a:b].replace('CX0','(-.826)')+source[b:]
exec(source)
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
for o in list(bpy.data.objects):
    if o.name.startswith('Me_Cup'):o.location.x=-.263
    if o.name.startswith('Gst_A_Cup'):o.location.x=-.461 if '2' not in o.name else -.419
    if o.name.startswith('Gst_B_Cup'):o.location.x=-.042 if '2' not in o.name else .002
    if o.name.startswith(('Cafe_MenuLine','Cafe_FloorLine','Cafe_StaffApron','Out_Tree1_Leaf','Out_Tree2_Leaf')):discard(o)
    elif o.type=='MESH' and o.parent and (o.parent.name.endswith('_Person') or o.parent.name=='Cafe_Staff'):discard(o)
exec((OUT/'q/head.py').read_text())
exec((OUT/'q/portrait.py').read_text())
exec((OUT/'q/layer.py').read_text())
exec((OUT/'q/hand.py').read_text())
exec((OUT/'q/body.py').read_text())
sys.path.insert(0,str(Path("scripts/explain3d/posture").resolve()))
from rig import elbow_at, arm_sections
# Portraits use local millimetres. X points toward the screen.
for i,e in enumerate([o for o in bpy.data.objects if o.type=='EMPTY' and (o.name.endswith('_Person') or o.name=='Cafe_Staff')]):
    start=set(bpy.data.objects)
    staff=e.name=='Cafe_Staff'; hood=e.name.startswith('Eve')
    if not staff:
        shift=(-1 if e.name.startswith('Gst') else 1)*.014
        e.location.y+=shift
        seat=bpy.data.objects.get(e.name.replace('Person','Chair'))
        if seat:seat.location.y+=shift
        if hood:
            for a in bpy.data.objects:
                if a.name.startswith("Eve_Bench"):a.location.y+=shift
    style={'PCA':1,'PCB':2,'PCC':3,'PCD':4,'Far':5,'Gst_A':3,'Gst_B':2,'Me':1,'Cafe':4,'Eve':0}[e.name.split('_Person')[0].split('_Staff')[0]]
    coat=['242b39','395f91','24776d','ad5432','74619a','366586'][style] if not staff else 'f3e4d1'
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
    if not staff and not hood:
        for side in (-1,1):tube((8,side*6,110),(11,side*3,101),.85,coat)

    if staff:
        skinshape([(-4,0,71,16,20),(-4,0,81,15.8,19.6),(-4,0,90,14.5,17.7),(-4,0,94,14,17.2),(-3,0,101,14.7,18.2),(-1,0,109,15,19.4),(-.5,0,116,13.4,19.6),(0,0,122,12,20)],'31564d')
        block((14,0,102),(2,19,10),'427164',1)
        block((13,5,117),(1,11,4),'ebdeb0',.4)

    for s in [-1,1]:
        legs(s,staff)
        shoulder=(1,s*17,100+h);elbow=elbow_at(e.name,s,(19,s*23,80+h*.35))
        reach=(40+s*2) if staff else ((41 if e.name.startswith("Gst") else 60) if cafe else 50)
        wrist=(reach,s*(12 if s==1 else 14),79)
        skinshape(arm_sections(s,elbow,100+h),coat,12)
        # old arm: skinshape([(19,s*23,77+h*.35,4,4),(18,s*23,82+h*.35,6,6),(11,s*21,90+h*.65,7,6),(3,s*18,100+h,7.8,6),(1,s*16,104+h,6,5),(0,s*14,106+h,4,4)],coat,12)
        ball(elbow,(5.8,5.8,5.8),coat)
        sleeve=skinshape([(0,0,t,5.97-2.2*t/30,5.97-2.2*t/30) for t in range(0,31,5)],coat)
        sleeve.location=elbow
        d=Vector(wrist)-Vector(elbow)
        sleeve.scale.z=d.length/30
        sleeve.rotation_euler=d.to_track_quat('Z','Y').to_euler()
        if not staff and not hood:
            tube((-33,0,58),(-33,0,88),2.3,'2c3440')
        tube(Vector(wrist).lerp(Vector(elbow),.14),wrist,4.4,'dfdfd8' if style in (1,5) else coat,4)
        sculpt_hand(s,wrist,skin,75.03 if staff else (74.3 if e.name.startswith('Gst') else 76.52))
        if not staff and not hood:
            block((-9,s*24,68),(32,4,4),'25343c',1.5)
            tube((-16,s*24,48),(-16,s*24,68),1.8,'424c54')
        ball((2,s*16,99+h),(7.6,6.9,7.15),coat,20)
        for n in range(2):
            t=.13+n*.05
            pt=Vector(wrist).lerp(Vector(elbow),t)
            tube(pt,pt+d.normalized()*.45,4.48,coat)
        if not staff and not hood:
            tube((-12,s*24,67),(-27,s*24,60),1.6,'454f58')
    exec((OUT/'q/sew.py').read_text());sew(start,coat)
    trim=['2a3041','25456a','195448','873c22','493d77','285572'][style] if not staff else 'c5b49e'
    for s in (-1,1):
        elbow=Vector(elbow_at(e.name,s,(19,s*23,80+h*.35)))
        wrist=Vector((reach,s*(12 if s==1 else 14),79))
        if staff:wrist.x=40+s*2
        rib(wrist,elbow,trim,coat)
        if staff:strap(s)
    if not hood:collar(h,coat,trim)
    tailored(coat,staff,h)
    if staff:
        for x in (-1,1):
            tube((14,9*x,105),(14,9*x,98),.51,'163f39')

        tube((12,-9,121),(12,9,121),.64,'193f39')
        label=text('Badge','CAFE',2.45,(13.65,5,117),paint('21443e'))
        label.rotation_euler.z=H
        for j in range(15):block((15.1,-8+j*1.12,105),(.14,.7,.15),'d7c4a1')
    for obj in set(bpy.data.objects)-start:
        obj.parent=e;obj.location*=.001;obj.scale*=.001
# Fine details on existing furniture
for o in list(bpy.data.objects):
    if '_Chair_Back' in o.name:
        for j in range(7):
            a=block((-.0253,0,.06+.005*j),(.001,.034,.0012),'65707b');a.parent=o.parent
        a=block((-.026,0,.074),(.003,.005,.054),'242c39',.001);a.parent=o.parent
    if o.name.endswith('_Kbd') or o.name in ['Me_Laptop_Base','Eve_Laptop_Base']:
        pc=o.name.endswith('_Kbd')
        for j in range(4):
            for k in range(11):
                a=block(((-.025 if pc else -.003)+.003*j,(k-5)*(.0038 if pc else .0029),.0022),(.0023,.0031 if pc else .0024,.0007),'353c45')
                a.parent=o.parent
        if pc:
            a=ball((-.026,-.03,.002),(.006,.0035,.0025),'333841');a.parent=o.parent
        else:
            a=block((-.008,0,.0021),(.006,.011,.0003),'68707b');a.parent=o.parent
    if o.name.startswith(('Wh_PalletBox','Wh_Shelf','Fa_Box')) and ('Box' in o.name):
        x,y,z=o.location; w,d,h=o.dimensions
        for at,size,tint in [((x,y,z+h/2),(.006,d,.0006),'d8b378'),((x,y-d/2,z),(.006,.0006,h),'d8b378'),((x+w*.24,y-d/2-.0004,z),(.011,.0005,.008),'f7f0d8')]:
            a=block(at,size,tint);a.parent=o.parent
def plant2(x,y,z,r):
    tube((x,y,z),(x,y,z+r*1.65),r*.7,'eee4d0',r,16)
    tube((x,y,z+r*1.65),(x,y,z+r*1.7),r*.95,'43372d')
    for j in range(18):
        a=j*2.4
        v=Vector((cos(a),sin(a),1.1+j%5*.6))*r
        pt=Vector((x,y,z+r*1.6))
        tube(pt,pt+v,r*.045,'497749',n=6)
        leaf=ball(pt+v,(r*.31,r*.12,r*.94),['276352','4f8150','779851','3e775d'][j%4],8)
        leaf.rotation_euler=(0,.4+j%5*.23,a)
def window(x,y,z,w,h):
    block((x,y,z),(w,.005,h),'435869')
    block((x,y-.003,z),(w-.008,.003,h-.008),'a9ceda')
    for j in range(9):
        a=block((x,y-.006,z+h*(.41-j*.102)),(w-.008,.005,.0018),'e5eee9');a.rotation_euler.x=.24
    for m in [-.3,0,.3]:block((x+w*m,y-.008,z),(.002,.003,h),'718391')
if cafe:
    for a in list(bpy.data.objects):
        if a.name in ['Me_Desk_Top','Gst_A_Desk_Top','Gst_B_Desk_Top']:discard(a)
        elif a.name.startswith('Cafe_CounterCup'):
            x,y,z=a.matrix_world.translation
            coffee(x,y,z-.0074)
            discard(a)
        elif '_Desk_Leg' in a.name:discard(a)
        elif a.name.endswith('_Desk') and a.type=='EMPTY':
            for b in [tube((0,0,0),(0,0,.071),.004,'354249'),tube((0,0,0),(0,0,.003),.026,'3f4547',.024,18)]:
                b.parent=a
        elif '_Cup' in a.name and not a.name.endswith('_C'):
            x,y,z=a.matrix_world.translation
            tube((x,y,z+.0073),(x,y,z+.00785),.0064,'613221',n=18)
            tube((x,y,z-.0073),(x,y,z-.0065),.012,'f1e9df',n=20)
            for k in range(9):
                def handle(j):return (x+.007+.004*sin(pi*j/9),y,z+.004*cos(pi*j/9))
                tube(handle(k),handle(k+1),.00084,'fdf9f1',n=7)
    # Staggered oak flooring and panels
    for r in range(26):
        y=-.46+(r+.5)*.92/26
        for j in range(6):
            a=-.826-.18*(r%3)/3+j*.224
            lo=max(-.826,a);hi=min(.14,a+.224)
            if hi-lo>.002:
                block(((lo+hi)/2,y,.01212),(hi-lo-.00055,.0349,.00024),random.choice(['ac7755','ad7956','bb8661','b9825c','c39069','bc8963']))
    for j in range(26):block((-.536,.17+(j-12.5)*.018,.057),(.006,.009,.089),'ac7247')
    for j in range(14):block((-.803,-.36+j*.033,.11),(.012,.016,.18),'956341')
    for j in range(2):
        block((-.787,.009,.12+j*.054),(.049,.15,.005),'5b3a2d')
        for k in range(6):
            x,y,z=-.776,-.052+k*.024,.135+j*.054
            tube((x,y,z-.012),(x,y,z+.012),.008,random.choice(['c59c64','46726d','f5e1bf','6b4932']))
            tube((x,y,z+.012),(x,y,z+.016),.009,'41312b')
    for y in [.28,.302,.325]:
        tube((-.543,y,.15),(-.534,y,.15),.004,'c69a5d')
        tube((-.534,y,.15),(-.534,y,.14),.002,'33434b')
    for j in range(4):
        block((-.539,.305,.12+.004*j),(.018,.074,.001),'787266')
    for j in range(3):
        y=.284+.021*j
        block((-.544,y,.169),(.002,.017,.007),'273c3e',.0006)
        for a in range(3):tube((-.544,y+.005*(a-1),.169),(-.542,y+.005*(a-1),.169),.0013,'a4ead5')
        tube((-.545,y,.145),(-.526,y,.145),.0028,'23272a')
    for i in range(12):
        block((-.535,.17+(i-5.5)*.036,.057),(.011,.006,.088),'bb8058')
    # Espresso machine, cup rims, menu
    for y in [.285,.322]:
        tube((-.57,y,.176),(-.57,y,.205),.014,'452e23',.018)
        tube((-.57,y,.205),(-.57,y,.21),.019,'2b3136')

    for j,txt in enumerate(['COFFEE   BAR','ESPRESSO     3.0','LATTE          4.5','MOCHA        5.0']):
        text('MenuPrint',txt,.012 if j==0 else .009,(-.47,.442,.162-j*.016),M['chalk'])
    for j in range(3):
        x=-.584+j*.206
        tube((x,.429,.205),(x,.39,.205),.002,'413d34')
        tube((x,.39,.205),(x,.39,.18),.0017,'413d34')
        tube((x,.39,.17),(x,.39,.19),.021,'a66b38',.005,18)
        ball((x,.39,.168),(.014,.014,.005),'ffde9a')
    for x,y in [(-.48,-.31),(.062,-.37),(.051,.01),(-.266,.37)]:plant2(x,y,.013,.022)
    for x,y in [(.62,.36),(.62,-.38)]:
        for j in range(19):
            a=j*2.4;end=(x+.044*cos(a),y+.045*sin(a),.092+random.random()*.071)
            tube((x,y,.05),end,.0035,'785133',.001)
            ball(end,(.026,.025,.03),random.choice(['436737','547c46','698c45','789647']),8)
    for x,y in [(.28,.21),(.49,-.33),(.235,-.24)]:plant2(x,y,.004,.018)
    for j in range(3):
        block((-.302+j*.012,.447,.11),(.006,.005,.154),'a77952')
else:
    for x in [-.676,.08]:window(x,.225,.069,.215,.074)
    for j in range(10):
        for k in range(7):
            block((-.806+j*.108,-.485+k*.11,.01216),(.10735,.1094,.0003),random.choice(['a0aeb9','a8b4be','a5b1be','a3afba']))
    for x,y in [(-.77,-.445),(-.793,.155),(.149,-.457),(.444,.456),(.385,-.452)]:plant2(x,y,.013,.025)
    for x,y in PCS.values():
        tube((x-.073,y-.019,.131),(x-.073,y-.019,.15),.009,'fff9ef')
        tube((x-.073,y-.019,.15),(x-.073,y-.019,.151),.007,'60432c')
    for x in [-.687,.127]:
        block((x,.19,.035),(.192,.06,.046),'c0b09c',.002)
        for j in range(4):
            block((x-.072+j*.048,.159,.035),(.046,.003,.042),'f0e9dc')
            block((x-.072+j*.048,.156,.046),(.013,.002,.003),'3c4856')
        plant2(x-.054,.185,.058,.011)
    for j in range(9):block((.29,-.50+j*.061,.008),(.059,.045,.003),'bdb8a8',.001)
    for j in range(2):
        window(.485+j*.229,.519,.124,.204,.056)
        for k in range(8):
            block((.49+j*.21,.148+k*.046,.0128),(.005,.025,.001),'f7d069')
    for j in range(21):
        block((.528+j*.014,.24,.0565),(.0018,.05,.001),'778087')
    for y,z in [(.34,.132),(.274,.112)]:
        tube((.688,y,z),(.712,y,z),.009,'354350')
        tube((.687,y,z),(.713,y,z),.005,'f3bd62')
    for j in range(4):
        block((.47+j*.1,-.107,.102),(.041,.004,.013),'2b535d')
    for j in range(8):block((.457+j*.036,-.157,.0127),(.018,.003,.001),'efc75c')
    for k in range(3):block((-.28,-.158,.024+k*.012),(.078,.002,.002),'667483')
exec((OUT/'fixtures.py').read_text())
exec((OUT/'q/architecture.py').read_text())
bpy.context.view_layer.update()
if cafe:
    root=bpy.data.objects['Cafe_Staff']
    parts=[o for o in bpy.data.objects if o.type=='MESH' and o.parent==root]
    rear=min((o.matrix_world@v.co).x for o in parts for v in o.data.vertices)
    front=max((o.matrix_world@v.co).x for o in parts for v in o.data.vertices if (o.matrix_world@v.co).z<.1)
    bar=bpy.data.objects['Cafe_Counter']
    barBack=bar.matrix_world.translation.x-bar.dimensions.x*.5
    print('clearance',rear,front,barBack, 'shelf',rear+.762,'passage',barBack+.762)
print('detailed',len(bpy.data.objects),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(kind+'-studio.blend')),compress=True)
