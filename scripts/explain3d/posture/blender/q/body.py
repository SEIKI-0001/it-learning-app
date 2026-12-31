def legs(s,staff):
    foot= -7+s*6 if staff else 25+s*(4+style%3)
    spread=11+s if staff else 12
    k=(-4+s*3 if staff else 32+s*1.4)
    kh=42 if staff else 54
    y=s*spread
    # Curved trouser silhouette with clearance around the bent knee.
    if not staff:
        thigh=skinshape([(0,0,0,8,8),(0,0,6,9.4,8.6),(0,0,16,9,8.5),(0,0,29,8.1,7.6),(0,0,38,7.8,7.4),(0,0,41,6,6)],pants)
        thigh.location=(-8,8*s,56)
        delta=Vector((k,y,kh))-thigh.location
        thigh.scale.z=delta.length/39;thigh.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
    rings=[(foot,y,7.8,5.8,5.2),(foot,y,10,6,5.1),(foot-1,y,13,5.6,5.4),(foot,y,16,5.9,5.4),
           (.75*foot+.25*k-1,y,21,6.4,5.8),((foot+k)/2-1,y,28,6.8,6.1),(k-2,y,kh-8,6.7,6.4),(k,y,kh-3,7.4,7.2),(k,y,kh+1,7.6,7.1)]
    rings+= [(-5,y,56,8.4,8),(-6,y,68,9,8),(-6,y,77,8,7.9)] if staff else [(k-1,y,kh+4,6.7,6.6),(k-2,y,kh+7,3.8,4.9)]
    skinshape(rings,pants)
    for a,b in zip(rings,rings[1:]):
        tube((a[0],y+s*a[4],a[2]),(b[0],y+s*b[4],b[2]),.29,'37455a',n=6)
    # Last, welt, quarter, laces and heel counter
    skinshape([(foot+4.8,y,.15,10.8,4.8),(foot+4.8,y,.6,11.4,5.3),(foot+4.8,y,1.75,11.4,5.4),(foot+4.8,y,2.3,11,5.1)],'b5afa1',24)
    skinshape([(foot+4.8,y,1.95,11.1,5.05),(foot+4.6,y,3.9,11,5.1),(foot+3.8,y,5.1,10.2,4.8),(foot+1.1,y,6.8,7,4.6),(foot,y,9,5.8,4.6)],'292729',24)
    for i in range(4):
        tube((foot+5+i*1.34,y-2,7.7-i*.46),(foot+5+i*1.34,y+2,7.7-i*.46),.34,'69666a',n=6)
def tailored(coat,staff,h):
    if not staff and not hood:
        # Front placket on the shirt. Buttons stand slightly proud.
        pts=[(10.3,0,105),(12,0,99),(11.7,0,94),(10.4,0,89),(9.3,0,84),(7.8,0,79),(6.3,0,74)]
        for j,(a,b) in enumerate(zip(pts,pts[1:])):
            d=Vector(b)-Vector(a)
            o=block((Vector(a)+Vector(b))*.5,(1.6,2.45,d.length+.42),coat,.32)
            o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
            if j%2:ball((a[0]+.9,0,a[2]),(.32,.72,.72),'d7cbb5',16)
    if hood:
        for side in (-1,1):
            tube((9,side*5,108),(12,side*6,93+side),.45,'9ea8b6')
            tube((12,side*6,93+side),(12,side*6,91+side),.61,'b7b3a0')
    if staff:
        block((-10,0,94),(15,32,3),'26443e',.8)
        for s in (-1,1):
            o=ball((-18,s*4,94),(1.8,5.2,2.7),'284c44',16);o.rotation_euler.x=-s*.41
            tube((-18,0,94),(-19,s*6,77+s*3),.82,'284c44')
