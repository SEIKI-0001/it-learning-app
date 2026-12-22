"""A shallow, layered sunset miniature behind the pane. All dimensions in mm."""
import bpy
from library.geometry import box, MM
from library.materials import pbr
from math import cos, sin, pi
from random import Random


def lit(name, colour, strength=1):
    mat = pbr(name, colour, 0, .6)
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Emission Color'].default_value = (*colour, 1)
    shader.inputs['Emission Strength'].default_value = strength
    return mat


def build_window():
    # Separate planes give an actual depth order, without a distant skyline
    # intersecting the larger-scale network map outside the room.
    sky = lit('Apricot to indigo sky', (.01,.02,.04), 1.7)
    nodes, links = sky.node_tree.nodes, sky.node_tree.links
    tex = nodes.new('ShaderNodeTexCoord')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
    for i, (z, colour) in enumerate([(0,(.55,.09,.035)),(.26,(1,.32,.09)),
            (.48,(.78,.23,.19)),(.72,(.20,.12,.29)),(1,(.032,.055,.16))]):
        stop = ramp.color_ramp.elements.new(z) if i else ramp.color_ramp.elements[0]
        stop.color = (*colour, 1)
    links.new(tex.outputs['Generated'], sep.inputs[0])
    links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    links.new(ramp.outputs[0], nodes['Principled BSDF'].inputs['Emission Color'])
    box('Twilight sky',(-350,1615,1495),(1660,5,1130),sky,0)
    # Dim layers towards the viewer create aerial perspective.
    sun = lit('Last sunlight',(1,.59,.19),6)
    cloud = lit('Sunlit cirrus',(.79,.29,.16),1.4)
    far = lit('Distant blue hills',(.12,.075,.16),.55)
    near = lit('Near blue hills',(.042,.048,.099),.7)
    skyline = pbr('Dusk skyline',(.016,.027,.055),0,.8)
    amber = lit('Lit apartments',(1,.45,.10),3)
    rng = Random(15)

    def silhouette(name, y, coords, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x*MM,y*MM,z*MM) for x,z in coords],[],[list(range(len(coords)))])
        mesh.update()
        obj = bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mat)
    silhouette('Setting sun',1606,[(-838+87*cos(i*pi/32),1450+87*sin(i*pi/32)) for i in range(64)],sun)
    for i in range(14):
        x,z = rng.uniform(-1100,310),rng.uniform(1400,1810)
        w = rng.uniform(75,260)
        silhouette('Evening cloud',1602,[ (x,z),(min(455,x+w*.44),z+8),
                    (min(455,x+w),z+4),(min(455,x+w*.4),z-3)],cloud)
    for layer,material in enumerate([far,near]):
        ridge=[(-1175+25*i,1335-100*layer+sin(i*.19+layer*2)*63+
                sin(i*.37+layer)*24+rng.uniform(-9,9)) for i in range(67)]
        silhouette('Hill profile',1594-layer*10,[(-1175,940),(475,940),*reversed(ridge)],material)
    for i in range(18):
        x = -1115+89*i
        h = rng.choice([150,190,225,240,275,305])
        if i in (1,8,14): h += 120
        box('Distant apartment',(x,1570,940+h/2),(87,10,h),skyline,1)
        for row in range(1,h//35):
            for dx in (-24,0,24):
                if rng.random()<.42:
                    box('Distant light',(x+dx,1562,940+row*35),(11,3,13),amber,0)
    # A transparent pane with a small glossy component works in EEVEE without
    # requiring screen-space refraction or obscuring the miniature.
    glass = pbr('Window glass',(.18,.28,.36),.2,.16)
    nodes, links = glass.node_tree.nodes, glass.node_tree.links
    mix = nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value = .055
    links.new(nodes.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1])
    links.new(nodes['Principled BSDF'].outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],nodes['Material Output'].inputs['Surface'])
    glass.surface_render_method='BLENDED'
    box('Window glazing',(-350,1490,1490),(1530,5,1040),glass,0)
