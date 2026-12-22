"""Original riverside miniature, in mm. Neighbourhood elements are scenic, not to map scale."""
from math import cos, sin, pi
from random import Random
import bpy
from mathutils import Vector
from library.geometry import MM, box
from library.materials import pbr
from window import lit


class Group:
    """Batch disconnected details by feature to keep the scene and GLB manageable."""
    def __init__(self, name):
        self.name = name
        self.vertices, self.faces, self.indices, self.materials = [], [], [], []

    def add(self, verts, faces, material):
        if material not in self.materials:
            self.materials.append(material)
        offset = len(self.vertices)
        self.vertices.extend(tuple(c * MM for c in v) for v in verts)
        self.faces.extend(tuple(offset+i for i in f) for f in faces)
        self.indices.extend([self.materials.index(material)] * len(faces))

    def block(self, centre, dims, material, angle=0):
        x,y,z = centre
        w,d,h = [n/2 for n in dims]
        verts = [(x+u, y+v*cos(angle)-t*sin(angle), z+v*sin(angle)+t*cos(angle))
                 for t in (-h,h) for u,v in [(-w,-d),(w,-d),(w,d),(-w,d)]]
        self.add(verts, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], material)

    def tuft(self, location, radii, material, rng):
        x,y,z = location
        a,b,c = radii
        verts = [(x,y,z-c)]
        for layer in range(1,5):
            phi = pi*(layer/5-.5)
            for i in range(9):
                t = 2*pi*(i+layer*.37)/9
                r = cos(phi)*rng.uniform(.87,1.12)
                verts.append((x+a*r*cos(t),y+b*r*sin(t),z+c*sin(phi)*rng.uniform(.9,1.1)))
        verts.append((x,y,z+c))
        faces=[]
        for i in range(9):
            j = (i+1)%9
            faces.extend([(0,1+j,1+i),(37,28+i,28+j)])
            for row in range(3):
                u,v=1+i+9*row,1+j+9*row
                faces.extend([(u,v,v+9),(u,v+9,u+9)])
        self.add(verts,faces,material)

    def finish(self, radius=0):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for mat in self.materials:
            mesh.materials.append(mat)
        mesh.polygons.foreach_set('material_index',self.indices)
        mesh.update()
        obj = bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        if radius:
            bevel=obj.modifiers.new('Rounded edges','BEVEL')
            bevel.width=radius*MM
            bevel.segments=2
            obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
        return obj


def build_setting(wood):
    rng = Random(804)
    stone = [pbr('River stone '+str(i),col,0,.85) for i,col in enumerate([
        (.10,.13,.16),(.14,.17,.19),(.18,.2,.21),(.19,.17,.14)])]
    leaves = [pbr('Garden leaf '+str(i),col,0,.76) for i,col in enumerate([
        (.012,.065,.047),(.026,.13,.068),(.065,.19,.073),(.15,.26,.075),(.24,.31,.09)])]
    petals = [pbr('Hydrangea '+str(i),col,0,.6) for i,col in enumerate([
        (.34,.19,.42),(.27,.37,.62),(.73,.38,.38),(.73,.53,.26)])]
    cypress=pbr('Oil finished cedar',(.124,.052,.021),0,.58)
    grass=pbr('Moss bank',(.04,.103,.063),0,.94)
    rail=pbr('Graphite railing',(.019,.034,.057),.58,.38)
    bronze=pbr('Brass edging',(.54,.24,.055),.72,.32)
    amber=lit('Porch lanterns',(1,.39,.065),5)
    glow=lit('Ribbon of evening light',(1,.37,.07),2.5)
    slate=pbr('Dark slate coping',(.033,.046,.076),.1,.65)
    water=pbr('Canal indigo',(.009,.065,.119),.31,.25)
    nodes=water.node_tree.nodes
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=76
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.24
    bump.inputs['Distance'].default_value=.008
    water.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    water.node_tree.links.new(bump.outputs[0],nodes['Principled BSDF'].inputs['Normal'])

    # Ground level -365; stone foundation terminates exactly beneath the floor slab.
    box('House masonry core',(0,0,-255),(3780,3170,220),slate,26)
    box('Near bank',(0,-5910,-710),(32000,16180,690),grass,0)
    box('Far bank',(0,10450,-710),(32000,12300,690),grass,0)
    box('Canal surface',(0,3240,-650),(32000,2120,80),water,0)
    box('Service pad',(660,6250,-217.5),(2230,1570,295),slate,30)
    base=Group('Terrace stonework')
    for layer in range(2):
        for i in range(14):
            base.block((-1755+270*i,-1590,-310+layer*107),(264,72,101),rng.choice(stone))
        for i in range(12):
            base.block((1890,-1441+262*i,-310+layer*107),(72,255,101),rng.choice(stone))
    for z,mat,h in [(-150,bronze,20),(-122,glow,10),(-91,cypress,48)]:
        base.block((0,-1553,z),(3700,22,h),mat)
        base.block((1852,0,z),(22,3100,h),mat)
    base.finish(4)
    deck=Group('Cedar steps')
    for i in range(3):
        for j in range(4):
            deck.block((-460,-1600-i*195-j*48,-79-113*i),(1350,45,35),wood)
        deck.block((-460,-1750-i*195,-136-113*i),(1340,34,91),cypress)
        deck.block((-460,-1770-i*195,-111-113*i),(1160,6,9),glow)
    for i in range(9):
        for j in range(3):
            deck.block((-880+j*425,-2360-i*315,-355),(410,300,30),rng.choice(stone))
    # Extend the paving into a public lane instead of ending at a patch of grass.
    deck.block((0,-5290,-359),(23000,940,20),slate)
    for y in (-5740,-4840):
        deck.block((0,y,-339),(23000,51,20),stone[2])
    for x in range(-7800,8200,480):
        deck.block((x,-5290,-347),(200,21,6),stone[3])
    deck.finish(5)
    beds=Group('Garden beds')
    shrubs=Group('Flowers and shrubs')
    for axis,fixed,start,count in [('x',-1800,420,7),('x',-1800,-1740,3),('y',2110,-1600,16)]:
        for i in range(count):
            x,y=(start+i*200,fixed) if axis=='x' else (fixed,start+i*200)
            size=(196,330,135) if axis=='x' else (330,196,135)
            beds.block((x,y,-300),size,stone[i%3])
            for j in range(4):
                u,v=x+rng.uniform(-86,86),y+rng.uniform(-103,103)
                h=rng.uniform(65,160)
                shrubs.tuft((u,v,-198+h*.34),(94,99,h),rng.choice(leaves[1:]),rng)
                if rng.random()<.48:
                    shrubs.tuft((u,v,-197+h*1.21),(42,43,38),rng.choice(petals),rng)
    beds.finish(9)

    quay=Group('River promenade')
    for i in range(-24,25):
        x=i*380
        for y in (2160,4320):
            quay.block((x,y,-506),(373,96,280),rng.choice(stone))
            quay.block((x,y,-345),(377,135,36),stone[2])
        for y in (1930,4530,4880):
            quay.block((x,y,-354),(375,342,24),stone[i%3])
        for y in (2100,4380):
            if 1660<x<2740: continue
            quay.block((x,y,-207),(19,19,244),rail)
            quay.block((x,y,-117),(380,14,14),rail)
            quay.block((x,y,-205),(380,9,9),rail)
    quay.finish(3)
    bridge=Group('Arched footbridge')
    for i in range(28):
        y=3240+(i-13.5)*88
        z=-305+168*cos((y-3240)*pi/2464)
        slope=-.21*sin((y-3240)*pi/2464)
        bridge.block((2190,y,z),(872,86,57),cypress,slope)
        for x in (1790,2590):
            bridge.block((x,y,z-50),(65,94,108),rail,slope)
            bridge.block((x,y,z+277),(42,94,32),bronze,slope)
            bridge.block((x,y,z+185),(18,94,16),rail,slope)
            if i%3==0: bridge.block((x,y,z+134),(34,34,270),rail)
    bridge.finish(4)

    # The far side uses forced perspective: the town is deliberately smaller
    # than the cutaway. Warm window clusters contrast with the blue data centre.
    houses=Group('Canalside houses')
    roofs=Group('Tiled pitched roofs')
    plaster=[pbr('Facade '+str(i),c,0,.86) for i,c in enumerate([
        (.25,.19,.145),(.14,.18,.22),(.33,.27,.18),(.10,.14,.15)])]
    tiles=[pbr('Ceramic tiles '+str(i),c,0,.55) for i,c in enumerate([
        (.035,.051,.08),(.055,.08,.106),(.18,.055,.033)])]
    warm=lit('Neighbourhood windows',(.94,.36,.086),1.9)
    dim=lit('Indigo windows',(.025,.081,.123),.35)
    for row in range(4):
        for n in range(-6,5):
            x=n*1650+row%2*680
            y=5950+row*1740+rng.randrange(-130,140)
            if row==0 and -850<x<2940: continue
            width=rng.randint(1080,1330)
            h=rng.choice([1020,1260,1440])
            top=h-365
            facade=rng.choice(plaster)
            houses.block((x,y,h/2-365),(width,1110,h),facade)
            houses.block((x,y,-264),(width+55,1150,201),slate)
            houses.block((x,y-560,top-544),(width+65,62,46),cypress)
            for side in (-1,1):
                houses.block((x+side*(width/2-28),y-560,top-h/2),(43,46,h),cypress)
            for floor in range(2):
                for i in range(3):
                    u=x+(i-1)*width*.297
                    z=top-285-floor*458
                    houses.block((u,y-565,z),(width*.236,34,295),slate)
                    houses.block((u,y-588,z),(width*.19,16,247),warm if rng.random()<.58 else dim)
                    houses.block((u,y-598,z),(13,12,247),cypress)
                    houses.block((x+width/2+5,y+(i-1)*312,z),(24,190,228),dim if rng.random()<.62 else warm)
            mat=rng.choice(tiles)
            for side in (-1,1):
                houses.add([(x+side*width/2,y-555,top),(x+side*width/2,y+555,top),
                            (x+side*width/2,y,top+302)],[(0,1,2) if side==1 else (2,1,0)],facade)
                for j in range(6):
                    v=55+j*110
                    roofs.block((x,y+v*side,top+340-v*.54),(width+155,137,51),mat,-side*.495)
            roofs.block((x,y,top+362),(width+198,85,75),slate)
            roofs.block((x-width*.27,y+196,top+305),(139,145,280),slate)
            roofs.block((x-width*.27,y+196,top+451),(175,179,34),mat)
    houses.finish(5)
    roofs.finish(8)

    # Trees flank, rather than cover, the phone, router and external link.
    trunks=Group('Tree trunks')
    for x,y,h in [(-2540,1250,2350),(-2480,-1140,1580),(3070,1310,1930),
                  (3640,-590,1530),(-2870,1820,1400),(-3950,1900,1820),
                  (-1100,5140,1430),(-2600,5120,1150),(-4130,5140,2050),
                  (3080,5240,1900),(3860,4930,1450),(-2950,-2950,1910),
                  (3820,-3020,1890),(-3290,362,1570),(-3200,7260,1650)]:
        trunks.block((x,y,-365+h*.31),(h*.071,h*.071,h*.62),cypress)
        base=rng.choice([0,0,1,1,2])
        for i in range(28):
            t=i*2.4
            radial=(1-i/29)**.5
            size=h*rng.uniform(.094,.166)
            shrubs.tuft((x+cos(t)*h*.211*radial,y+sin(t)*h*.204*radial,
                         -365+h*(.53+.39*i/28)),(size,size,size*1.08),
                        leaves[min(4,base+rng.choice([0,1])+i//17)],rng)
    for i in range(78):
        x=rng.uniform(-7800,6900)
        y=rng.choice([1640,5130,-3580,7560])
        if -2070<x<2910: continue
        shrubs.tuft((x,y,-234),(238,210,rng.randint(187,288)),rng.choice(leaves[:4]),rng)
    trunks.finish(10)
    shrubs.finish()

    # A small garden gate and a low horizontal timber fence border the approach.
    fence=Group('Slatted garden fence')
    for side,start,count in [(-1,-1210,3),(1,295,5)]:
        for i in range(count):
            x=start+side*i*530
            fence.block((x,-3060,-159),(55,55,412),cypress)
            fence.block((x,-3060,50),(76,76,32),bronze)
            if i<count-1:
                for z in (-248,-152,-56):
                    fence.block((x+side*265,-3072,z),(525,35,70),wood)
    fence.finish(5)

    lights=Group('Promenade lamps')
    reflections=Group('Dusk ripples')
    glint=lit('Water glints',(.054,.19,.29),.38)
    reflection=lit('Amber reflections',(.83,.27,.025),1.3)
    for i in range(200):
        reflections.block((rng.randrange(-7800,7300),rng.randrange(2250,4220),-607),
                          (rng.uniform(38,240),rng.uniform(4,13),2),glint)
    for x,y,h in [(-1380,-1900,400),(433,-1890,402),(2120,-1510,423),
                   (-2700,4420,870),(-450,4420,870),(1460,4420,870),
                   (2910,4420,870),(2870,2010,860),(-2430,2010,860)]:
        z=h-365
        lights.block((x,y,z-h/2),(46,46,h),rail)
        lights.block((x,y,-323),(111,111,84),slate)
        lights.block((x,y,z-52),(119,119,48),rail)
        lights.block((x,y,z+48),(95,95,154),amber)
        lights.block((x,y,z+142),(147,147,39),rail)
        lights.block((x,y,z+168),(84,84,18),bronze)
        for dx in (-48,48):
            for dy in (-48,48): lights.block((x+dx,y+dy,z+48),(10,10,160),rail)
        data=bpy.data.lights.new('Amber pool','POINT')
        data.energy=9 if h<480 else 25
        data.color=(1,.34,.072)
        data.shadow_soft_size=.18
        data.use_shadow=False
        obj=bpy.data.objects.new('Amber pool',data)
        bpy.context.collection.objects.link(obj)
        obj.location=Vector((x,y,z+50))*MM
        if y==4420:
            for j in range(22):
                reflections.block((x+48+j*13+rng.uniform(-58,58),4170-j*24,-604),
                                  (rng.uniform(24,121),rng.uniform(5,17),2),reflection)
    lights.finish(4)
    reflections.finish()

    # A paved equipment court and recessed seams below the two cabinets.
    service=Group('Equipment court')
    for i in range(10):
        for j in range(10):
            service.block((-450+i*254,5040+j*254,-357),(249,249,22),stone[(i+j)%2])
    for z in (-252,-133):
        service.block((660,5460,z),(2180,20,15),rail)
        service.block((1775,6250,z),(18,1500,15),rail)
    for i in range(17):
        service.block((-310+i*122,5455,-189),(71,18,37),slate)
    # Section of a server room, with capped walls, inset louvers and cable tray.
    cool=lit('Server room accents',(.045,.38,1),2.5)
    panel=pbr('Blue wall panels',(.026,.082,.16),.25,.48)
    for i in range(8):
        service.block((-250+i*260,6975,542),(253,82,1750),panel)
        for z in (68,710,1296):
            service.block((-250+i*260,6926,z),(253,12,12),rail)
    for i in range(6):
        service.block((-357,5665+i*234,545),(88,230,1760),panel)
    for i in range(11):
        service.block((-305,5920,457+i*56),(29,421,22),stone[2])
    service.block((665,6975,1440),(2150,105,76),rail)
    service.block((-357,6255,1440),(105,1460,76),rail)
    service.block((664,6920,1390),(2020,23,21),cool)
    service.block((660,5455,-115),(2030,18,20),cool)
    service.finish(4)


def measure_setting():
    # World bounds include the fourfold transformation on the server assembly.
    bpy.context.view_layer.update()
    objects=bpy.context.scene.objects
    def bound(name,axis,upper=False):
        o=objects[name]
        return round((max if upper else min)((o.matrix_world @ Vector(p))[axis] for p in o.bound_box)/MM,3)
    features={'terrace':'Terrace stonework','planting':'Flowers and shrubs',
              'bridge':'Arched footbridge','canal':'Canal surface','neighbourhood':'Canalside houses',
              'windowView':'Twilight sky','quay':'River promenade','serverRoom':'Equipment court'}
    return dict(roomBottom=bound('Room foundation',2),plinthTop=bound('House masonry core',2,True),
                plinthBottom=bound('House masonry core',2),ground=bound('Near bank',2,True),
                serverBottom=bound('External networks platform',2),servicePadTop=bound('Service pad',2,True),
                servicePadBottom=bound('Service pad',2),nearBank=bound('Near bank',1,True),
                farBank=bound('Far bank',1),farGround=bound('Far bank',2,True),
                houseBack=bound('House masonry core',1,True),serviceFront=bound('Service pad',1),
                water=bound('Canal surface',2,True),
                features=[key for key,name in features.items() if objects.get(name) and not objects[name].hide_render])
