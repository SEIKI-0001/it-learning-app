def rib(wrist,elbow,trim,coat):
    delta=Vector(elbow)-Vector(wrist)
    axis=delta.normalized()
    v=axis.cross(Vector((0,0,1))).normalized()
    w=axis.cross(v)
    def around(t,r,a):
        return Vector(wrist)+axis*t+(v*cos(a)+w*sin(a))*r
    # Rolled edge, lining, ribbing and the return inside the cuff
    sections=[(5.65,4.36),(5.38,4.77),(4.65,4.84),(4.3,4.69),(1.1,4.55),(.81,4.43),(.55,4.5),(-.12,4.53),(-.49,4.2),(-.48,3.28),(.15,3.12),(1.44,3.11)]
    vs=[];faces=[];n=64
    for i,(t,r) in enumerate(sections):
        for j in range(n):
            a=2*pi*j/n
            vs.append(around(t,r+(.11*(j%2) if i in [3,4] else 0),a))
            if i:
                k=(i-1)*n+j;l=(i-1)*n+(j+1)%n
                faces.append((k+n,l+n,l,k))
    me=bpy.data.meshes.new('ribbing');me.from_pydata(vs,[],faces)
    me.materials.append(paint(trim));me.materials.append(paint(coat));me.materials.append(paint('383032'))
    for p in me.polygons:
        p.use_smooth=True
        p.material_index=2 if p.index//n>=9 else int(p.index//n in [1,5])
    link(bpy.data.objects.new('Detail',me))
def collar(h,coat,trim):
    for sign in (-1,1):
        vs=[(3,sign*7,113+h),(9,sign*.8,110+h),(11.5,sign*6,102+h),(6,sign*11,106+h), (9,sign*6,108+h)]
        me=bpy.data.meshes.new('fold');me.from_pydata(vs,[],[(j,(j+1)%4,4) for j in range(4)])
        me.materials.append(paint(coat))
        a=link(bpy.data.objects.new('Detail',me))
        mod=a.modifiers.new('Lining','SOLIDIFY');mod.thickness=.82;mod.offset=0
        mod=a.modifiers.new('Piping','BEVEL');mod.width=.27;mod.segments=3
        for j in [1,2]:
            tube(vs[j],vs[j+1],.22,trim)
def strap(s):
    path=[(12.85,9*s,119),(12.75,9*s,122),(11.45,9.8*s,126),(8.4,10.4*s,129.1),(5,10*s,130),(1,9.9*s,130.3),(-3,9.7*s,129),(-5.8,9.5*s,126),(-7,9.3*s,121)]
    for a,b in zip(path,path[1:]):
        d=Vector(b)-Vector(a)
        o=block((Vector(a)+Vector(b))/2,(.83,3.25,d.length+.26),'603b29',.2)
        o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
        for side in (-1,1):
            for t in [.12,.59]:
                offset=Vector((d.z,0,-d.x)).normalized()*.45+Vector((0,side*1.24,0))
                tube(Vector(a)+d*t+offset,Vector(a)+d*(t+.24)+offset,.085,'dfb982',n=5)
    tube((13,9*s,121),(13.6,9*s,121),1.02,'ba9354',n=18)
    tube((13.6,9*s,121),(13.69,9*s,121),.5,'e7b963',n=12)
def coffee(x,y,z):
    def ring(profile,c):
        n=48;vs=[];fs=[]
        for i,(r,h) in enumerate(profile):
            for j in range(n):
                a=j*2*pi/n
                vs.append((x+r*cos(a)*.001,y+r*sin(a)*.001,z+h*.001))
                if i:
                    k=(i-1)*n+j;l=(i-1)*n+(j+1)%n
                    fs.append((k,l,l+n,k+n))
        me=bpy.data.meshes.new('cup');me.from_pydata(vs,[],fs);me.materials.append(paint(c))
        for p in me.polygons:p.use_smooth=True
        link(bpy.data.objects.new('Detail',me))
    ring([(3.9,0),(4.3,.5),(5.1,1.1),(6.4,3),(7.3,7),(7.7,12),(7.65,12.55),(7.4,12.75),(7.05,12.65),(6.9,12.25),(6.75,10)],'eee8da')
    ring([(5.95,11.88),(6.97,12.04)],'ae682c')
    ring([(.0,11.88),(6,11.88)],'57311e')
    ring([(3.8,.2),(9.3,.66),(10.2,1.28),(10.62,1.4),(10.62,1.66),(10.45,1.78),(9.1,1.1),(4,.65)],'ede7db')
    for j in range(14):
        def p(t):return (x,y+.0062+.0043*sin(t*pi/14),z+.0067+.0036*cos(t*pi/14))
        tube(p(j),p(j+1),.00077,'ede6da',n=10)
