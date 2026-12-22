"""Original glass courtyard residence. All construction dimensions in mm."""
from math import pi, sin, cos
import bpy
from library.geometry import box, cylinder, MM
from library.materials import pbr


def material(name, color, scale, rough, bump, metal=0):
    m = pbr(name,color,metal,rough)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = nodes['Principled BSDF']
    mapping = nodes.new('ShaderNodeVectorMath')
    mapping.operation = 'MULTIPLY'
    mapping.inputs[1].default_value = scale
    links.new(nodes.new('ShaderNodeNewGeometry').outputs['Position'],mapping.inputs[0])
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1
    noise.inputs['Detail'].default_value = 6
    noise.inputs['Roughness'].default_value = .7
    links.new(mapping.outputs[0],noise.inputs[0])
    ramp = nodes.new('ShaderNodeValToRGB')
    for stop,t,k in zip(ramp.color_ramp.elements,(.25,.75),(.51,1.34)):
        stop.position = t
        stop.color = (*(k*v for v in color),1)
    links.new(noise.outputs['Fac'],ramp.inputs[0])
    links.new(ramp.outputs[0],shader.inputs['Base Color'])
    normal = nodes.new('ShaderNodeBump')
    normal.inputs['Distance'].default_value = bump*MM
    normal.inputs['Strength'].default_value = .35
    links.new(noise.outputs['Fac'],normal.inputs['Height'])
    links.new(normal.outputs[0],shader.inputs['Normal'])
    return m


def disc(name,pos,r,h,mat,ratio=1):
    obj = cylinder(name,pos,r,h,mat)
    obj.scale.y = ratio
    b = obj.modifiers.new('Polished edge','BEVEL')
    b.width = min(6,h*.25)*MM
    b.segments = 4
    obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    return obj


def build_room():
    concrete = material('Cast concrete',(.32,.30,.27),(4,4,4),.71,1.6)
    slab = material('Ground limestone',(.29,.26,.21),(7,7,9),.29,.48)
    timber = material('Western red cedar',(.22,.084,.029),(51,2,48),.48,.42)
    basalt = material('Basalt',(.04,.034,.029),(33,13,28),.32,.44)
    hide = material('Saddle leather',(.27,.075,.022),(164,190,160),.42,.81)
    boucle = material('Boucle ivory',(.56,.46,.326),(350,350,280),.88,1.4)
    wool = material('Loop pile',(.135,.12,.096),(250,195,225),.96,3)
    steel = pbr('Powder coat',(.012,.014,.016),.55,.28)
    chrome = pbr('Nickel',(.51,.48,.43),.91,.21)
    water = material('Reflecting pool',(.014,.069,.062),(9,116,9),.106,.55,.65)
    light = pbr('Pendant opal',(.86,.77,.62),0,.35)
    bs = light.node_tree.nodes['Principled BSDF']
    bs.inputs['Emission Color'].default_value = (1,.58,.24,1)
    bs.inputs['Emission Strength'].default_value = 3
    # Fully enclosed pavilion, including the wall behind the camera.
    box('Raft foundation',(0,-1500,-198),(9600,11200,336),concrete,3)
    for i in range(8):
        for j in range(9):
            box('Stone floor',(-4200+1200*i,-6300+1200*j,-15),(1198,1198,30),slab,1)
    box('Roof slab',(0,-800,3410),(9900,13200,420),concrete,5)
    box('West wall',(-4700,-1500,1600),(200,11000,3200),concrete,3)
    box('Entrance wall',(0,-7000,1600),(9600,200,3200),timber,2)
    box('East wall',(4700,-1500,1600),(200,11000,3200),concrete,3)
    for i in range(66):
        box('Soffit',(-4875+150*i,-800,3184),(147,13198,32),timber,1)
    for x in (-3100,2700):
        box('Recessed track',(x,-1250,3165),(54,8700,14),steel,2)
        for y in range(-4500,3800,1500):
            disc('Spot housing',(x,y,3110),53,111,steel)
            disc('Spot lamp',(x,y,3054),39,4,light)
    # Four low-iron sliding panels, two stacked to leave a central opening.
    for z in (15,3146):
        box('Window track',(0,3890,z),(8160,188,30),steel,2)
    glass = pbr('Low iron glazing',(.14,.24,.21),.64,.075)
    nodes, links = glass.node_tree.nodes,glass.node_tree.links
    mix = nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value = .105
    links.new(nodes.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1])
    links.new(nodes['Principled BSDF'].outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],nodes['Material Output'].inputs['Surface'])
    glass.surface_render_method = 'BLENDED'
    for side in (-1,1):
        box('Concrete pier',(side*4330,3880,1584),(660,300,3168),concrete,3)
        for offset in (0,1):
            x,y = side*(3000-429*offset),3848+offset*83
            box('Window glass',(x,y,1580),(1980,12,3110),glass,1)
            for end in (-1,1):
                box('Window mullion',(x+end*983,y,1580),(41,72,3120),steel,3)
            if offset:
                box('Door pull',(x-side*983,y-85,1210),(24,35,735),steel,4)
                for z in (900,1520):
                    box('Pull return',(x-side*983,y-54,z),(22,92,24),steel,2)
    box('Terrace',(0,4820,-131),(11500,1600,230),slab,4)
    box('Reflecting pool',(0,7380,-155),(11500,3530,128),water,4)
    box('Pool coping',(0,9200,-93),(11500,170,186),basalt,2)
    for x in (-3900,3900):
        box('Portico',(x,5480,1592),(161,161,3232),steel,4)
    for x in (-2850,-1840,-830):
        box('Floating step',(x,6630,-125),(963,1370,197),slab,5)
    # Cantilevered right wing turns the garden into a courtyard.
    box('Gallery wall',(4120,7950,1300),(240,5610,3100),concrete,4)
    box('Gallery eave',(3640,7950,2850),(1620,5660,230),concrete,3)
    for i in range(48):
        box('Screen batten',(3970,5300+111*i,1320),(90,58,2810),timber,3)
    # An L-shaped low modular lounge. The central seat supports the actor.
    box('Woven carpet',(-380,-535,13),(3910,2770,26),wool,12)
    for i,x in enumerate((-1510,-650,210)):
        length = 2010 if i==0 else 970
        y = 1080-length/2
        box('Lounge shadow base',(x,y,96),(782,length-92,148),steel,41)
        box('Lounge leather shell',(x,y,219),(856,length,169),hide,67)
        for j in range(6):
            box('Lounge channel',(x-355+142*j,y,373),(148,length-8,189),boucle,72)
        back = box('Lounge back',(x,932,636),(854,321,655),boucle,148)
        back.rotation_euler.x = -.16
    box('Chaise arm',(-1980,470,479),(231,1210,590),hide,108)
    # Offset marble drum and steel stand. Phone contact plane z=437.
    disc('Pedestal',(-549,-595,213),273,374,basalt,.87)
    disc('Reveal',(-549,-595,398),307,23,chrome,.84)
    disc('Marble oval',(-549,-595,418),619,38,slab,.65)
    disc('Tea saucer',(-221,-596,445),90,16,steel)
    disc('Tea bowl',(-221,-596,493),64,81,basalt)
    disc('Tea',(-221,-596,534),53,2,hide)
    # The router rests on a monolithic return to a sunken fireplace.
    box('Hearth base',(2390,180,350),(2370,530,700),basalt,4)
    box('Concrete hearth',(2280,180,721),(2810,760,98),concrete,5)
    box('Fireplace chimney',(3120,360,1950),(1280,340,2340),basalt,8)
    box('Firebox',(3120,170,1090),(1180,65,558),steel,4)
    for i in range(3):
        disc('Cable',(922+i*427,1290,2450+i*145),4,1470-i*290,steel)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,
            radius=(.155,.223,.132)[i],location=(.922+i*.427,1.29,1.715+i*.29))
        obj = bpy.context.object
        obj.name = 'Opal pendant'
        obj.data.materials.append(light)
    return dict(widthMm=9200,depthMm=10800,wallHeightMm=3168,cutaway=False)
