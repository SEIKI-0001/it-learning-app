"""Riverside apartment. Original furniture and finishes in millimetres."""
from math import sin, cos, pi, copysign
from random import Random

import bpy
from library.geometry import MM, box, cylinder
from library.materials import pbr
from window import build_window, lit


def finish(name, low, high, frequency, roughness, relief, cloth=False):
    # World coordinates keep grain continuous across adjacent boards.
    mat = pbr(name, low, 0, roughness)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes['Principled BSDF']
    if cloth:
        shader.inputs['Sheen Weight'].default_value = .25
    scale = nodes.new('ShaderNodeVectorMath')
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = frequency
    links.new(nodes.new('ShaderNodeNewGeometry').outputs['Position'], scale.inputs[0])
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1
    noise.inputs['Detail'].default_value = 5
    noise.inputs['Distortion'].default_value = .34
    links.new(scale.outputs[0], noise.inputs[0])
    ramp = nodes.new('ShaderNodeValToRGB')
    for stop, t, colour in zip(ramp.color_ramp.elements, (.28,.72), (low,high)):
        stop.position = t
        stop.color = (*colour,1)
    links.new(noise.outputs['Fac'], ramp.inputs[0])
    links.new(ramp.outputs[0], shader.inputs['Base Color'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .36
    bump.inputs['Distance'].default_value = relief * MM
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs[0], shader.inputs['Normal'])
    return mat


def surface(name, pos, mat, rows, cols, point, closed=False):
    verts = [tuple(MM*x for x in point(i/rows,j/cols))
             for i in range(rows+1) for j in range(cols+int(not closed))]
    faces = []
    stride = cols+int(not closed)
    for i in range(rows):
        for j in range(cols):
            a,b = i*stride+j, i*stride+(j+1)%stride
            faces.append((a,b,b+stride,a+stride))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = [x*MM for x in pos]
    mesh.materials.append(mat)
    return obj


def cushion(name, pos, size, mat, seam, tilt=0, softness=.37):
    # Superellipsoid with a pinched perimeter, soft crowns and welt cord.
    def power(x):
        return copysign(abs(x)**softness,x)
    def shape(h,t,cord=False):
        a,b = (h-.5)*pi, t*2*pi
        edge = power(cos(a))*(1.005 if cord else 1-.045*abs(sin(a))**.4)
        x,y = edge*power(cos(b)), edge*power(sin(b))
        z = power(sin(a))*(1+.023*cos(13*b)*edge**9)
        if cord:
            z = .037*sin(a*2)
            k = 1+.009*cos(a*2)
            x,y = x*k,y*k
        return tuple(v*d*.5 for v,d in zip((x,y,z),size))
    for cord in (False,True):
        obj = surface('Upholstery piping' if cord else name,pos,seam if cord else mat,
                      8 if cord else 40,96,lambda u,v:shape(u,v,cord),True)
        obj.rotation_euler.x = tilt


def light(name, xyz, energy, radius, colour):
    data = bpy.data.lights.new(name,'POINT')
    data.energy, data.shadow_soft_size, data.color = energy,radius,colour
    obj = bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.location = [x*MM for x in xyz]


def build_room():
    rng = Random(274)
    walnut = finish('Smoked walnut',(.038,.012,.006),(.25,.096,.038),(3,66,55),.4,.5)
    oak = finish('Quarter sawn oak',(.07,.021,.009),(.32,.156,.068),(55,71,4),.43,.55)
    lime = finish('Limewash',(.26,.20,.15),(.53,.46,.34),(5,5,5),.89,2)
    wool = finish('Moss chenille',(.011,.035,.027),(.046,.107,.077),(345,345,300),.89,.62,True)
    linen = finish('Undyed flax',(.31,.23,.17),(.66,.54,.37),(310,310,94),.83,1,True)
    clay = finish('Rust velvet',(.23,.033,.009),(.5,.105,.024),(180,180,220),.76,.7,True)
    mat = finish('Hand knotted wool',(.18,.112,.059),(.56,.39,.2),(170,220,70),.93,3,True)
    travertine = finish('Honed travertine',(.21,.16,.115),(.56,.48,.35),(6,28,36),.37,.8)
    bronze = pbr('Aged brass',(.52,.265,.087),.82,.34)
    iron = pbr('Blackened iron',(.019,.014,.011),.68,.28)
    trim = pbr('Shadow reveal',(.014,.009,.006),0,.74)
    thread = pbr('Bound edges',(.115,.08,.046),0,.88)
    glow = lit('Shelf diffuser',(1,.49,.13),3)
    box('Room foundation',(0,0,-75),(3700,3100,140),trim,6)
    for i in range(21):
        y = -1430+i*142
        start = -1848
        while start<1848:
            end = min(1848,start+rng.randrange(480,1550))
            box('Staggered floor',((start+end)/2,y,2),(end-start-1.8,140,14),walnut,1)
            start = end
    box('End grain fascia',(0,-1510,-49),(3700,80,116),walnut,4)
    box('Side fascia',(1820,0,-49),(60,3000,116),walnut,4)
    box('Acoustic lining',(-1800,0,1125),(100,3000,2250),trim,2)
    for i in range(60):
        box('Oak acoustic fin',(-1732,-1475+i*50,1125),(37,34,2250),oak,3)
    for x,z,w,h in [(-1475,1125,650,2250),(1125,1125,1350,2250),
                    (-350,470,1600,940),(-350,2150,1600,200)]:
        box('Plaster return',(x,1500,z),(w,100,h),lime,2)
    box('Coping',(-1782,0,2260),(144,3010,22),walnut,3)
    box('Lintel cap',(42,1500,2260),(3516,110,22),walnut,3)
    box('Baseboard',(0,1436,62),(3580,28,106),walnut,3)
    build_window()
    for x in (-1140,-350,440):
        box('Window sash',(x,1440,1495),(36,102,1110),iron,2)
        box('Window bead',(x,1386,1495),(15,9,1110),bronze,2)
    for z in (958,2032):
        box('Window rail',(-350,1430,z),(1600,110,36),iron,3)
    box('Window ledge',(-350,1370,922),(1760,234,41),travertine,5)
    box('Concealed track',(-350,1270,2160),(2210,55,45),walnut,4)
    for sign in (-1,1):
        def fold(u,v):
            wave = 12*pi*v+.42*sin(u*5+v*6)
            return ((v-.5)*(460-146*u)+sign*48*sin(pi*u),
                    (35+14*(1-u))*cos(wave)+11*sin(2*wave),
                    u*2100+6*cos(wave)*(1-u))
        curtain = surface('Linen curtain',(-350+sign*925,1250,35),linen,32,128,fold)
        curtain.modifiers.new('Double hem','SOLIDIFY').thickness = .004

    # Recessed plinth, open oak frame and three independently stuffed seats.
    box('Sofa plinth',(-650,665,95),(1920,722,172),trim,14)
    box('Sofa rail',(-650,643,200),(2090,885,115),walnut,26)
    box('Sofa back',(-650,1050,535),(2070,123,740),walnut,26)
    for x in (-1280,-650,-20):
        cushion('Sofa seat',(x,545,360),(652,766,240),wool,thread)
        cushion('Sofa bolster',(x,871,719),(668,595,256),wool,thread,1.39,.48)
    for x in (-1630,330):
        cushion('Sofa arm',(x,621,487),(156,870,543),wool,thread)
    cushion('Scatter pillow',(-1325,565,675),(407,430,196),clay,thread,1.24,.67)
    cushion('Lumbar pillow',(6,576,611),(490,310,188),linen,thread,1.26,.61)
    box('Living room rug',(-300,-450,19),(2430,1710,20),mat,9)
    for k in (0,24,70):
        for side in (-1,1):
            box('Rug border',(-300,-450+side*(828-k),29),(2374-2*k,9,2),thread,1)
            box('Rug border',(-300+side*(1183-k),-450,29),(9,1660-2*k,2),thread,1)
    for x in (-1000,-210):
        box('Table trestle',(x,-540,211),(78,490,364),walnut,15)
        box('Brass shoe',(x,-540,42),(81,493,24),bronze,4)
    box('Apron',(-600,-550,384),(1060,540,36),walnut,9)
    box('Stone coffee table',(-600,-550,418),(1250,670,38),travertine,16)
    for i in range(2):
        z = 440+i*33
        for offset in (0,30):
            box('Album jacket',(-202,-558,z+offset),(252,314,5),[iron,clay][i],2)
        box('Page block',(-205,-558,z+15),(239,303,26),linen,1)
    cylinder('Coaster',(-1030,-548,442),77,10,walnut)
    cylinder('Espresso cup',(-1030,-548,495),48,96,linen)
    cylinder('Coffee',(-1030,-548,544),42,2,trim)
    bpy.ops.mesh.primitive_torus_add(major_radius=.032,minor_radius=.008,
        location=(-1.08,-.548,.498),rotation=(pi/2,0,0))
    bpy.context.object.data.materials.append(linen)

    # Tambour-front media credenza. Top at 770 mm supports the router.
    for x in (881,1599):
        for y in (-64,264):
            cylinder('Credenza foot',(x,y,99),19,180,bronze)
    box('Credenza',(1240,100,456),(870,435,562),walnut,12)
    box('Tambour backing',(1240,-120,456),(846,16,516),trim,3)
    for i in range(34):
        box('Tambour stave',(827+i*25,-132,456),(21,22,505),oak,8)
    box('Credenza marble',(1240,100,753),(892,462,34),travertine,10)
    for x in (1195,1285):
        box('Recessed pull',(x,-155,455),(14,28,154),bronze,5)
    box('Bookshelf lining',(1250,1410,1100),(982,50,2180),trim,1)
    for x in (769,1731):
        box('Bookshelf stile',(x,1220,1100),(44,406,2180),oak,5)
    for i in range(6):
        z = 100+i*416
        box('Bookshelf ledge',(1250,1220,z),(970,412,39),walnut,5)
        if i:
            box('Library strip',(1250,1060,z-22),(916,15,8),glow,2)
            light('Shelf wash',(1250,1065,z-74),2,.22,(1,.5,.17))
        if i==5:
            break
        x = 810 if i%2 else 1130
        for j in range(11):
            w,h = rng.randint(29,53),rng.randint(188,314)
            cover = rng.choice([clay,linen,wool,thread,trim])
            box('Binding',(x+w/2,1205,z+20+h/2),(w,265,h),cover,4)
            for line in (45,h-33):
                box('Foil',(x+w/2,1071,z+20+line),(w-7,3,5),bronze,1)
            x += w+3
        x = 960 if not i%2 else 1540
        if i in (1,4):
            def profile(u,v):
                radius = 39+56*sin(pi*(u**.68))**2
                return (radius*cos(2*pi*v),radius*sin(2*pi*v),256*u)
            surface('Wheel thrown vase',(x,1190,z+19),travertine if i==4 else clay,32,48,profile,True)
        else:
            for j in range(3+i):
                book = box('Stacked volumes',(x,1200,z+35+32*j),(253,249,31),rng.choice([linen,thread,iron]),3)
                book.rotation_euler.z = rng.uniform(-.12,.12)
    cylinder('Floor lamp foot',(-1480,0,48),150,38,iron)
    cylinder('Floor lamp rod',(-1480,0,818),10,1520,bronze)
    shade = lit('Pleated parchment',(1,.55,.24),1.7)
    def pleat(u,v):
        r = 226-84*u+6*cos(96*pi*v)
        return (r*cos(2*pi*v),r*sin(2*pi*v),335*u)
    surface('Floor lamp shade',(-1480,0,1370),shade,2,192,pleat,True)
    for z,r in ((1370,226),(1705,142)):
        cylinder('Shade rim',(-1480,0,z),r,6,bronze)
    light('Reading lamp',(-1480,0,1310),42,.21,(1,.49,.18))
    light('Sunset bounce',(121,1120,1650),58,.42,(1,.42,.18))

    # Broad leaves with a central vein, tapering tips and arched petioles.
    green = [pbr('Foliage '+str(i),(.018,.058+.035*i,.024),0,.39) for i in range(4)]
    cylinder('Planter',(1450,-1045,188),186,358,travertine)
    cylinder('Soil',(1450,-1045,368),165,6,trim)
    for i in range(19):
        a = i*2.4
        h = rng.uniform(405,904)
        reach = 508-.34*h
        def leaf(u,v):
            width = (v-.5)*158*sin(pi*u)**.82
            return (reach*u*cos(a)-width*sin(a),reach*u*sin(a)+width*cos(a),
                    h*(1.26*u-.26*u**6)-abs(width)*.42)
        surface('Plant blade',(1450,-1045,361),green[i%4],24,8,leaf)
    return dict(widthMm=3600,depthMm=3000,wallHeightMm=2250,cutaway=True)
