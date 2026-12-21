"""Original living-room cutaway, millimetres; no downloaded interior assets."""
import bpy,math
from mathutils import Vector
from library.geometry import box,cylinder,MM
from library.materials import pbr

def soft(name,color,rough=.75):
    m=pbr(name,color,0,rough);n=m.node_tree.nodes;noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=220
    bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.0007
    m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height']);m.node_tree.links.new(bump.outputs['Normal'],n.get('Principled BSDF').inputs['Normal']);return m

def build_room(wood,white,metal):
    plaster=soft('Warm plaster',(.48,.42,.32));blue=soft('Petrol accent wall',(.075,.18,.21));fabric=soft('Sofa woven teal',(.065,.18,.19));rug=soft('Ivory wool rug',(.51,.43,.30))
    ochre=soft('Ochre pillow',(.52,.22,.045));curtain=soft('Linen curtains',(.58,.52,.41));dark=pbr('Window frame bronze',(.045,.06,.07),.65,.28)
    box('Room foundation',(0,0,-75),(3700,3100,140),blue,45)
    for i in range(18):
        x=-1750+i*200
        for j in range(3):box('Oak floor plank',(x,-1000+j*1000,3),(198,998,12),wood,1)
    box('Left accent wall',(-1800,0,1125),(100,3000,2250),blue,8)
    # True rectangular window opening, with side piers, sill and lintel.
    box('Back wall left pier',(-1475,1500,1125),(650,100,2250),plaster,8)
    box('Back wall right pier',(1125,1500,1125),(1350,100,2250),plaster,8)
    box('Window sill wall',(-350,1500,470),(1600,100,940),plaster,5)
    box('Window lintel',(-350,1500,2150),(1600,100,200),plaster,5)
    sky=pbr('Soft daylight outside',(.37,.55,.67),0,.8);bs=sky.node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=(.37,.55,.67,1);bs.inputs['Emission Strength'].default_value=.6
    box('Window view',(-350,1550,1480),(1580,10,1060),sky,0)
    glass=pbr('Window glass',(.63,.78,.83),0,.12);glass.node_tree.nodes.get('Principled BSDF').inputs['Transmission Weight'].default_value=.8
    box('Window glazing',(-350,1490,1490),(1530,5,1040),glass,0)
    for x in [-1150,-350,450]:box('Window vertical frame',(x,1438,1495),(35,90,1110),dark,3)
    for z in [950,2040]:box('Window horizontal frame',(-350,1438,z),(1640,90,35),dark,3)
    box('Window oak sill',(-350,1385,920),(1740,230,45),wood,6)
    for side,x0 in [('left',-1210),('right',480)]:
        vertices=[];faces=[]
        for z in range(2):
            for i in range(41):vertices.append(((x0+(i/40-.5)*320)*MM,(1360+25*math.cos(i/40*math.pi*12))*MM,(500+z*1630)*MM))
        for i in range(40):faces.append((i,i+1,42+i,41+i))
        mesh=bpy.data.meshes.new('Curtain folds');mesh.from_pydata(vertices,[],faces);mesh.update();o=bpy.data.objects.new('Linen curtain '+side,mesh);bpy.context.collection.objects.link(o);o.data.materials.append(curtain);o.modifiers.new('Cloth thickness','SOLIDIFY').thickness=.003
    box('Back skirting',(0,1435,65),(3550,25,120),white,3)
    box('Left skirting',(-1735,0,65),(25,2950,120),white,3)
    # Sofa with separate seat cushions, back cushions, piping and feet.
    box('Sofa base',(-650,640,270),(2100,900,300),fabric,100)
    for x in [-1550,250]:box('Sofa arm',(x,600,530),(200,900,560),fabric,80)
    box('Sofa back',(-650,1040,670),(2000,170,650),fabric,70)
    for x in [-1110,-190]:
        box('Sofa seat cushion',(x,550,425),(880,690,140),fabric,65)
        o=box('Sofa back cushion',(x,910,730),(880,200,510),fabric,65);o.rotation_euler.x=-.10
    for x in [-1470,170]:
        for y in [300,940]:cylinder('Sofa oak foot',(x,y,90),35,180,wood)
    o=box('Ochre throw pillow',(-1390,700,700),(340,150,340),ochre,80);o.rotation_euler.y=-.22
    box('Living room rug',(-300,-450,20),(2400,1700,20),rug,35)
    # Coffee table, functional legs, cup and books.
    box('Coffee table',(-600,-550,415),(1200,650,45),wood,90)
    for x in [-1040,-160]:
        for y in [-750,-350]:box('Table metal leg',(x,y,210),(28,28,390),metal,6)
    bookcols=[pbr('Book terracotta',(.44,.12,.06),0,.7),pbr('Book cream',(.65,.56,.34),0,.7),pbr('Book blue',(.045,.12,.21),0,.65)]
    for z,col in [(450,bookcols[2]),(477,bookcols[1])]:box('Coffee table book',(-200,-520,z),(220,300,26),col,4)
    cylinder('Ceramic mug',(-1040,-560,490),44,100,white)
    bpy.ops.mesh.primitive_torus_add(major_radius=.04,minor_radius=.009,location=(-1.09,-.56,.49),rotation=(math.pi/2,0,0));bpy.context.object.name='Mug handle';bpy.context.object.data.materials.append(white)
    # Right-side router console and a tall shelf at the back.
    box('Router console',(1240,100,390),(750,440,760),wood,22)
    for x in [1040,1440]:box('Console cabinet door',(x,-127,400),(350,22,680),white,8)
    for x in [1135,1345]:cylinder('Cabinet handle',(x,-151,420),12,22,metal)
    for x in [900,1660]:box('Bookshelf upright',(x,1250,950),(45,340,1840),wood,8)
    for z in [80,520,980,1440,1850]:box('Bookshelf shelf',(1280,1250,z),(800,350,45),wood,5)
    for row,z in enumerate([545,1005,1465]):
        for i in range(8):box('Shelved book',(980+i*80,1190,z+110+(i%3)*15),(50,220,220+(i%3)*30),bookcols[(i+row)%3],3)
    # Warm floor lamp, shade and practical light.
    cylinder('Floor lamp base',(-1500,0,30),170,45,metal);cylinder('Floor lamp stem',(-1500,0,820),13,1600,metal)
    bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=.22,radius2=.16,depth=.30,location=(-1.5,0,1.65));shade=bpy.context.object;shade.name='Floor lamp shade';shade.data.materials.append(curtain)
    data=bpy.data.lights.new('Warm practical lamp','POINT');data.energy=24;data.color=(1,.66,.31);data.shadow_soft_size=.12;o=bpy.data.objects.new('Warm practical lamp',data);bpy.context.collection.objects.link(o);o.location=(-1.5,0,1.5)
    # Wall art, original geometric shapes; no borrowed imagery.
    box('Art frame',(-1732,650,1650),(40,650,800),wood,8);box('Art canvas',(-1705,650,1650),(8,600,750),white,0)
    for y,z,r,col in [(550,1750,140,ochre),(720,1540,180,blue)]:
        o=cylinder('Original abstract art',(-1698,y,z),r,10,col);o.rotation_euler.y=math.pi/2
    # Houseplant with individual leaves.
    cylinder('Plant pot',(1420,-1100,230),170,440,white)
    leaf=pbr('Plant leaves',(.045,.16,.055),0,.42)
    for i in range(12):
        a=i*2.399;h=540+(i%4)*140;x=1420+140*math.cos(a);y=-1100+140*math.sin(a)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=(x*MM,y*MM,h*MM));o=bpy.context.object;o.name='Houseplant leaf';o.scale=(.10,.045,.22);o.rotation_euler=(.45*math.cos(a),.45*math.sin(a),a);o.data.materials.append(leaf)
    return {'widthMm':3600,'depthMm':3000,'wallHeightMm':2250,'cutaway':True}
