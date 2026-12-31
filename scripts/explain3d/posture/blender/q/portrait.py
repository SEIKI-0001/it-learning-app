from mathutils.bvhtree import BVHTree
def features(vs,lookup,faces,R):
    def local(p):
        x,y,z=p
        return R@Vector(((z-.16)*10,x*[10,10.2,9.6,10.6,9.9,10][style],(y-5.87)*10))+Vector((3,0,109+h))
    tree=BVHTree.FromPolygons([vs[i] for i in lookup],[[lookup[v] for v,t in f] for f in faces])
    rand=random.Random(704+style).uniform
    def mesh(name,points,polys):
        obj=bpy.data.meshes.new(name)
        obj.from_pydata([local(p) for p in points],[],polys)
        for p in obj.polygons:p.use_smooth=True
        link(bpy.data.objects.new(name,obj))
        return obj
    # Curved cornea. The eye and eyelids share a local coordinate system.
    for sign in [-1,1]:
        pts=[];polys=[];tex=[]
        n=40
        for i in range(13):
            angle=(i+.003)*1.545/12
            for j in range(n):
                t=2*pi*j/n
                dx=.144*sin(angle)*cos(t);dy=.144*sin(angle)*sin(t)
                u=dx+sign*.001
                v=dy+(.008 if staff else .014)
                r=(u*u+v*v)**.5
                pts.append((sign*.308+dx,7.284+dy,1.25+.144*cos(angle)+.005*max(0,1-(r/.068)**2)**2))
                tex.append((.5+(.705+u*2.03)*.25,1-(.5+(.298-v*2.03)*.25)))
                if i:
                    k=(i-1)*n+j;l=(i-1)*n+(j+1)%n
                    polys.append((k,k+n,l+n,l))
        me=mesh('Cornea',pts,polys)
        me.materials.append(mat('Cornea',(1,1,1)))
        layer=me.uv_layers.new(name='UVMap')
        for loop in me.loops:layer.data[loop.index].uv=tex[loop.vertex_index]
    pts=[];polys=[];shades=[]
    def hairline(path,width,shade,side,taper=True):
        start=len(pts)
        for j,pos in enumerate(path):
            t=j/(len(path)-1)
            w=width*(.18+.82*sin(t*2.8)**.5) if taper else width
            pts.extend((pos-side*w,pos+side*w))
            if j:
                k=start+2*j
                polys.append((k-2,k-1,k+1,k));shades.append(shade)
    def front(x,y,d):
        a=tree.ray_cast(Vector((x,y,2)),Vector((0,0,-1)))[0]
        return a+Vector((0,0,d)) if a else None
    for sign in [-1,1]:
        # A tapered eyebrow made from separate overlapping fibres.
        for i in range(155):
            t=rand(0,.96);span=rand(.065,.15)
            jitter=rand(-1,1)
            strand=[]
            for j in range(4):
                f=j/3
                a=t+span*f
                x=sign*(.166+.37*a)
                y=7.46+sign*.009+.049*sin(a*2.86)-.041*a+.026*jitter*(1-.67*a)+(.024-.017*t)*(f-.5)
                p=front(x,y,.003+rand(0,.003))
                if p:strand.append(p)
            if len(strand)>1:hairline(strand,rand(.0012,.00245),int(rand(0,3)),Vector((0,1,0)))
        # The lash roots follow the actual rim of the upper lid.
        contour=[(.206,7.295,1.394),(.243,7.315,1.407),(.305,7.332,1.413),(.365,7.326,1.403),(.413,7.317,1.389),(.435,7.297,1.363)]
        line=[Vector(relaxed((sign*x,y,z+.002))) for x,y,z in contour]
        hairline(line,.005,0,Vector((0,1,0)))
        for j in range(29):
            t=j*4.95/29
            a=line[int(t)].lerp(line[int(t)+1],t%1)
            d=rand(.016,.033)*(.66+.42*t/5)
            hairline([a,a+Vector((sign*.005,-.004,d*.55)),a+Vector((sign*.019,d*.34,d))],.00155,0,Vector((1,0,0)))
    from math import atan2
    # Each guide is followed by a root layer, a second lifted layer and loose tips.
    origin=Vector((0,7.39,.45))
    def scalp(az,el):
        normal=Vector((sin(az)*cos(el),sin(el),cos(az)*cos(el)))
        hit=tree.ray_cast(origin+normal*2,-normal)[0]
        return hit if hit is not None else origin+normal,normal
    def edge(a):
        t=abs(atan2(sin(a),cos(a)))
        profile=[(0,.577),(.27,.61),(.51,.556),(.66,.482),(.78,.404),(.86,.22),(1.045,.045),(1.12,-.091),(1.19,.012),(1.39,.055),(1.56,.015),(1.7,-.045),(1.96,-.47),(2.31,-.65),(3.15,-.76)]
        for (u,y),(v,z) in zip(profile,profile[1:]):
            if t<=v:
                return y+(z-y)*(t-u)/(v-u)+.012*sin(a*17)+.008*sin(a*35)+(.025 if style in (1,5) else -.012)
    tied=style in (2,4)
    def guide(a,t,rise=0):
        start=edge(a)
        elev=start+(pi*.5+.018-start)*t
        curl=sin(t*pi)*(.24 if tied else .33)
        direction=a+curl*(sin(a)*.72+(.08 if tied else .63))+.28*t*t
        p,n=scalp(direction,elev)
        r=.009+.051*sin(t*pi*.53)+(.023 if tied else .085)*sin(t*pi)**2
        return p+n*(r+rise),n
    vs2=[];fs2=[];coords=[]
    for layer,count in enumerate([64,84,58]):
        for k in range(count):
            angle=2*pi*(k+(.37 if layer else 0))/count
            step=pi/count
            width=step*[1.24,rand(.84,1.45),rand(.6,1.19)][layer]
            length=[1,rand(.53,.98),rand(.29,.88)][layer]
            outset=[0,rand(-.037,.045),rand(-.05,.015)][layer]
            fly=[0,rand(.018,.039),rand(.031,.071)][layer]
            tile=[k%4,4+k%3,7][layer]
            steps=[16,11,8][layer]
            for j in range(steps+1):
                v=j/steps
                t=outset+(length-outset)*v
                for q in (-1,1):
                    a=angle+q*width*(1-(.03 if not layer else .32)*v)
                    p,norm=guide(a,t,fly*sin(pi*v)+layer*.002)
                    vs2.append(p)
                    coords.append(((tile+(.007 if q<0 else .993))/8,.005+.99*v))
                if j:
                    m=len(vs2)-4
                    fs2.append((m,m+1,m+3,m+2))
    # Lay overlapping curved locks across the part instead of a straight fringe.
    for k in range(92):
        u=(k+.5)/92
        sign=-1 if u<.32 else 1
        side=u/.32 if sign<0 else (u-.32)/.68
        if sign<0:side=1-side
        start=-.31+sign*side*.58+rand(-.064,.064)
        end=start+sign*(rand(.38,.7) if tied else rand(.24,.53))
        if style in (1,5): start,end=-start,-end
        height=rand(.36,.59)
        length=rand(.042,.164) if tied else rand(.005,.084)
        lift=rand(.066,.126) if tied else rand(.04,.09)
        width=rand(.029,.072)
        tile=4+k%4
        for j in range(10):
            v=j/9
            a=start+(end-start)*v*v+.017*sin(v*6.28)*sin(k*4)
            el0=edge(start)+height
            el1=edge(end)-length+.022*sin(13*end)
            el=el0+(el1-el0)*(v*.65+sin(v*pi/2)*.35)
            for q in (-1,1):
                w=q*width*(1-.965*v**1.65)
                pos,norm=scalp(a+w,el+w*sign*v)
                vs2.append(pos+norm*(.061+lift*sin(pi*v)+(.009 if tied else .002)*v))
                coords.append(((tile+(.014 if q<0 else .986))/8,.10+.89*v))
            if j:
                m=len(vs2)-4
                fs2.append((m,m+1,m+3,m+2))
    if tied:
        for k in range(40):
            for j in range(13):
                v=j/12
                for q in (-1,1):
                    a=(k+q*.76)*2*pi/40+v*1.8
                    radial=.37*sin(v*pi)**.68+.035
                    vs2.append((radial*cos(a),7.52+radial*sin(a),-.305-v*.63))
                    coords.append((((k%4)+(.01 if q<0 else .99))/8,.13+.76*v))
                if j:
                    m=len(vs2)-4
                    fs2.append((m,m+1,m+3,m+2))
    me=mesh('Strand',vs2,fs2)
    palette=['493f41','544b45','906c56','443a39','845f48','746861']
    me.materials.append(mat('Groom'+str(style),srgb(palette[style])))
    layer=me.uv_layers.new(name='UVMap')
    for l in me.loops:layer.data[l.index].uv=coords[l.vertex_index]
    # Short wisps break the silhouette along the temples.
    for i in range(172):
        a=rand(-1.52,1.52);offset=rand(-.055,.004)
        path=[]
        for j in range(5):
            t=j/4
            p,norm=guide(a+.045*sin(t*pi),offset+.19*t,.01*sin(t*pi))
            path.append(p)
        hairline(path,rand(.00052,.00145),int(rand(0,3)),Vector((cos(a),0,-sin(a))))
    me=mesh('FineHair',pts,polys)
    for color in (['201514','412921','66402e'] if style in (2,4) else ['151318','271e1d','362a26']):
        me.materials.append(mat('Fiber'+color,srgb(color)))
    for p,idx in zip(me.polygons,shades):p.material_index=idx
