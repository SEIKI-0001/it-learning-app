# Separate the top faces so vertical edge normals do not leak into the light bake.
bm=bmesh.new();bm.from_mesh(me)
for f in list(bm.faces):
    if len(f.verts)!=4 or f.calc_area()<.001 or f.normal.z<-.1:continue
    if abs(f.normal.z)<.9 and f.calc_area()<.004:continue
    if me.materials[f.material_index].name in ['Portrait','Strand']:continue
    a,b,c,d=[v.co.copy() for v in f.verts]
    size=.005 if .06<a.z<.17 and f.normal.z>.9 else .011
    n,m=[max(1,round(v.length/size)) for v in (a-b,a-d)]
    idx=f.material_index
    bm.faces.remove(f)
    last=[]
    for j in range(m+1):
        left=a.lerp(d,j/m);right=b.lerp(c,j/m)
        row=[bm.verts.new(left.lerp(right,k/n)) for k in range(n+1)]
        if j:
            for k in range(n):
                face=bm.faces.new([last[k],last[k+1],row[k+1],row[k]])
                face.material_index=idx
        last=row
bm.normal_update();bm.to_mesh(me);bm.free();me.update()
