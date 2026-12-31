from math import exp
def relaxed(v):
    x,y,z=v
    if z<1.02 or y<6.1 or y>7.8:return v
    a=abs(x)
    def zone(cx,cy,w,h):
        return exp(-((a-cx)/w)**2-((y-cy)/h)**2)*min(1,(z-1.02)*4)
    smile=(1.0 if staff else [.51,.42,.55,.4,.37,.47][style])*(1+.04*(1 if x>0 else -1))
    corner=zone(.242,6.61,.146,.123)*smile
    cheek=zone(.39,7.025,.221,.187)*smile
    upper=zone(.317,7.345,.123,.041)
    lower=zone(.337,7.238,.139,.049)
    dx=.022*corner+.009*cheek
    dy=.043*corner+.021*cheek-.008*upper+.006*lower*smile+.009*zone(.153,7.47,.16,.09)
    dz=-.019*corner+.023*cheek+.005*lower
    return (x+(dx if x>0 else -dx),y+dy,z+dz)
def head(path,name,tile,n=2,m=2):
    vs=[];uv=[];faces=[];valid=True
    for line in (OUT/'q'/path).read_text().splitlines():
        if not line.strip():continue
        tag,*data=line.split()
        if tag=='v':vs.append(tuple(map(float,data[:3])))
        if tag=='vt':uv.append(tuple(map(float,data[:2])))
        if tag=='g' and path=='base.obj':valid=data[0]=='body'
        if tag=='f' and valid:
            f=[tuple(int(t)-1 for t in k.split('/')[:2]) for k in data]
            if path!='base.obj' or all(vs[v][1]>5.87 and abs(vs[v][0])<1 for v,t in f):faces.append(f)
    if path=='base.obj':vs=[relaxed(v) for v in vs]
    lookup={v:0 for f in faces for v,t in f}
    verts=[]
    R=Matrix.Rotation([.04,-.11,.08,.13,-.1,.07][style],3,'Z')@Matrix.Rotation(.012 if staff else .104,3,'Y')@Matrix.Rotation(.036 if staff else .026,3,'X')
    if staff and kind!='ebiz':
        R=Matrix.Rotation(-.205,3,'Z')@Matrix.Rotation(.535,3,'Y')
    if e.name=='Ho_Person':R=Matrix.Rotation(.57,3,'Y')
    elif e.name=='Cafe_Staff':R=Matrix.Rotation(.39,3,'Y')@R
    elif e.name.startswith('Gst'):R=Matrix.Rotation(.22,3,'Y')@R
    elif e.name in ('Me_Person','Eve_Person','Person_Attacker','Person_User'):R=Matrix.Rotation(.19,3,'Y')@R
    elif kind=='netdev' or e.name=='Person_Staff':R=Matrix.Rotation(.046,3,'Y')@R
    for i,v in enumerate(lookup):
        lookup[v]=i
        x,y,z=vs[v]
        if path.startswith("eyebrows/"): y-=.091;z+=.012
        if path.startswith("hair/"):
            y+=[-.83,.65,.075,.66,.65][tile]
            x*=1.035
            z=(z-.45)*1.035+.45
        verts.append(R@Vector(((z-.16)*10,x*[10,10.2,9.6,10.6,9.9,10][style],(y-5.87)*10))+Vector((3,0,109+h)))
    if path=='base.obj':features(vs,lookup,faces,R)
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],[[lookup[v] for v,t in f] for f in faces])
    me.materials.append(bpy.data.materials.get(name) or mat(name,(1,1,1)))
    layer=me.uv_layers.new(name='UVMap')
    for p,f in zip(me.polygons,faces):
        p.use_smooth=True
        for l,(v,t) in zip(p.loop_indices,f):
            a,b=uv[t];layer.data[l].uv=((tile%n+a)/n,1-(tile//n+1-b)/m)
    link(bpy.data.objects.new(name,me))
