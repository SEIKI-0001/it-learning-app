if cafe:
    for o in list(bpy.data.objects):
        if o.type=='MESH' and o.name.startswith(('Cafe_Plant1','Cafe_Plant2')):discard(o)
    # Rounded walnut fascia, inset brass band and weighted pedestal.
    for x,y in [(-.3,-.14),(-.44,.22),(-.02,.18)]:
        for z,t,w,d,col in [(.104,.004,.113,.151,'5b3a2d'),(.106,.001,.114,.152,'c49c62'),(.109,.0058,.116,.154,'bb8661')]:
            block((x,y,z),(w,d,t),col,.0017)
        for z,r,top in [(.0124,.037,.015),(.015,.032,.017),(.017,.016,.021),(.021,.009,.024),(.096,.012,.102)]:
            tube((x,y,z),(x,y,top),r,'ab8755' if z in [.015,.096] else '293137',n=40)
    for x,y,z,r in [(-.571,.011,.1133,.024),(-.57,.371,.1133,.021),(-.44,.178,.1119,.018),(-.328,-.105,.1119,.017),(-.024,.137,.1119,.018)]:
        for h0,h1,r0,r1,c in [(0,.001,.75,.87,'c9bfb1'),(.001,.0019,.87,.99,'f3eee5'),(.0019,.0024,1,1,'ab894e'),(.0024,.00265,.99,.985,'fff7eb')]:
            tube((x,y,z+h0),(x,y,z+h1),r*r0,c,r*r1,48)
    for y in [-.058,.244,.398]:
        block((-.525,y,.063),(.003,.003,.085),'b89556',.0005)
    for j in range(4):
        z=.117+j*.0018
        tube((-.595,.223,z),(-.595,.223,z+.0017),.014,'f3eade',.016,36)
else:
    for o in list(bpy.data.objects):
        if o.type=='MESH' and o.name.startswith(('PCA_Desk','PCB_Desk','PCC_Desk','PCD_Desk','Far_Desk','Of_Plant')):discard(o)
    for x,y in list(PCS.values())+[(.66,-.30)]:
        block((x,y+.024,.128),(.234,.161,.0048),'956341',.0016)
        block((x+.049,y+.011,.13075),(.023,.036,.0007),'405865',.0003)
        for j in range(2):
            block((x-.069,y-.018,.1309+j*.00045),(.029,.029,.0005),'ab7950',.0002)
        for a in range(4):
            block((x+.07,y-.043,.117-a*.0009),(.031,.001,.00032),'c4bfb1')
