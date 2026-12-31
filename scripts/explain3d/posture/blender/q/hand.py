def sculpt_hand(s,wrist,skin,contact):
    points=[];faces=[];facesUV=[];uv=[];valid=False
    axis=Vector((.89,-1.34,1.02)).normalized()
    thumb=Vector((-.24,-.61,1.25))
    up=axis.cross(-thumb).normalized()
    lateral=up.cross(axis)
    for line in (OUT/'q/base.obj').read_text().splitlines():
        if line.startswith('g '):valid=line.split()[1]=='body'
        if line.startswith('vt '):uv.append(tuple(map(float,line.split()[1:3])))
        if line.startswith('v '):
            v=Vector(tuple(map(float,line.split()[1:4])))-Vector((4.07,2.72,1.62))
            points.append((v.dot(axis),v.dot(lateral),v.dot(up)) if v.x>-.57 and v.y> -1.75 else (-100,0,0))
        if valid and line.startswith('f '):
            ix=[int(p.split('/')[0])-1 for p in line.split()[1:]]
            if all(points[k][0]>-.36 for k in ix):faces.append(ix[::s]);facesUV.append([int(a.split("/")[1])-1 for a in line.split()[1:]][::s])
    lookup={k:0 for f in faces for k in f}
    vs=[]
    for i,k in enumerate(lookup):
        lookup[k]=i
        u,v,w=points[k]
        vs.append((u*8.45,v*9.1,w*8.25))
    low=min(z for x,y,z in vs if x>7)
    verts=[]
    for x,y,z in vs:
        t=min(1,max(0,x/10))
        verts.append((wrist[0]+x-1.4,wrist[1]+s*(y-x*.075),max(contact,z+(1-t)*wrist[2]+t*(contact-low))))
    me=bpy.data.meshes.new('fingers');me.from_pydata(verts,[],[[lookup[k] for k in f] for f in faces]);me.materials.append(mat('Hands',(1,1,1)))
    tile=[1,1,0,2,0,1][style]
    layer=me.uv_layers.new(name='UVMap')
    for poly,indices in zip(me.polygons,facesUV):
        for loop,idx in zip(poly.loop_indices,indices):
            a,b=uv[idx];layer.data[loop].uv=((tile%2+a)/2,1-(tile//2+1-b)/2)
    for p in me.polygons:p.use_smooth=True
    link(bpy.data.objects.new('Detail',me))
