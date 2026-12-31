for o in bpy.data.objects:
    if o.type=='MESH' and o.active_material:
        c={'Grass':'789260','Road':'53565a','Lot':'bcb6a6','Sidewalk':'b6b4b0','Yard':'9eae72','ParkPath':'b6a386'}.get(o.active_material.name)
        if c:o.data.materials[0]=paint(c)
def crossing(x,y,w):
    for j in range(8):B(x,y+(j-3.5)*w/8,.0066,.067,.009,.0006,'efe8d7')
def hvac(x,y,z):
    post(x,y,z,.001,.017,ink)
    for i in range(4):B(x,y,z+.0015,.03,.002,.0018,metal).rotation_euler.z=i*pi/4
    post(x,y,z+.0015,.0015,.004,metal)
def fence(x,y,w,z):
    for j in range(9):post(x+w*j/8,y,z,.037,.0013,metal)
    for h in [.016,.037]:B(x+w/2,y,z+h,w,.002,.002,metal)
def yard(x,y,n):
    for i in range(n):
        a=x+i*.012
        for j in range(3):
            ball((a,y+j*.006,.017+random.random()*.005),(.008,.009,.013),random.choice(['657b36','577036','708749']),8)
def streetlight(x,y):
    post(x,y,.008,.145,.0025,ink)
    post(x,y,.008,.026,.005,ink)
    B(x,y+.015,.153,.004,.032,.003,ink)
    B(x,y+.034,.152,.014,.024,.005,ink,.002)
    B(x,y+.034,.149,.011,.021,.002,'fff0b6')
def tile(x,y,w):
    n=round(w/.037)
    for j in range(n):B(x+j*w/n,y,.0092,.001,.027,.0003,'8d908d')
def window(x,y,z,w,h):
    for a in [-1,1]:
        B(x,y,z+a*h/2,w,.004,.003,cream)
        B(x+a*w/2,y,z,.003,.004,h,cream)
    B(x,y,z,.002,.004,h,cream)
def road(x,w,ys):
    for y in ys:
        tile(x,y,w)
        B(x+w/2,y,.0094,w,.002,.0006,'dfd9c9')
        for a in [.18,.51,.86]:slats(x+w*a,y,.0096,.027,.012,7)
if kind=='mobile':
    road(-.699,1.398,[-.114,.055])
    crossing(-.14,-.03,.14)
    for x,y in [(-.58,-.12),(.53,-.12),(-.45,.065)]:streetlight(x,y)
    for i in range(4):
        for j in range(9):B(-.355+j*.02875,.167,.044+i*.05,.002,.003,.028,metal)
        B(-.24,.165,.06+i*.05,.245,.011,.003,ink)
        for j in range(7):B(-.107,.185+j*.028,.044+i*.05,.002,.002,.028,metal)
    fence(-.364,.176,.25,.254);fence(-.364,.363,.25,.254)
    fence(.215,.201,.29,.16);fence(.215,.38,.29,.16)
    for j in range(3):
        hvac(.28+j*.08,.32,.185)
        a=j*2*pi/3-pi/2
        for z in [.366,.398]:
            tube((-.22,.27,z),(-.22+cos(a)*.018,.27+sin(a)*.018,z),.002,metal)
        p=(-.22+.018*cos(a),.27+.018*sin(a),.361)
        q=(-.22+.014*cos(a),.27+.014*sin(a),.342)
        tube(p,q,.0012,ink);tube(q,(-.22,.27,.34),.0012,ink)
    for i in range(7):
        for j in range(7):B(.24+i*.04,.187,.034+j*.009,.025,.003,.002,ink)
    for i in range(6):B(.30+i*.04,-.378,.039,.003,.004,.057,ink)
    B(.40,-.379,.055,.201,.002,.003,ink)
    B(.40,-.389,.008,.206,.023,.008,metal)
    for x in [.29,.51]:plant(x,-.393,.004,.56)
    for i in range(4):B(-.42,-.233-i*.01,.055,.156,.008,.002,wood)
    yard(-.64,-.435,23);yard(-.62,-.16,15);yard(.225,.125,18)
    for i in range(4):B(.4,-.233-i*.018,.114,.21,.015,.006,navy)
    for i in range(4):B(.32+.053*i,-.26,.117,.002,.072,.002,metal)
if kind=='ebiz':
    road(-.828,1.656,[-.087,.087])
    crossing(.168,0,.15)
    for x,y in [(-.73,-.092),(.72,-.092)]:streetlight(x,y)
    for x,c in [(-.47,'733120'),(.47,'243346')]:
        for j in range(1,11):
            for sign in [-1,1]:B(x,-.3+sign*.009*j,.1705-.009*j*.06/.092,.242,.002,.002,c)
        for j in range(16):
            for sign in [-1,1]:tube((x-.119+j*.016,-.3,.1708),(x-.119+j*.016,-.3+sign*.091,.1115),.00065,c,n=5)
        B(x,-.30,.172,.245,.005,.005,c)
        for wx in [-.055,.04]:window(x+wx,-.383,.064,.045,.032)
        yard(x-.09,-.404,16)
        for a in [-1,1]:post(x+a*.105,-.386,.006,.099,.002,cream)
    fence(-.61,.24,.28,.176)
    for i in range(2):hvac(-.4125+.055*i,.37,.196)
    for j in range(10):B(-.605+j*.03,.227,.127,.003,.004,.037,metal)
    for j in range(12):B(-.695,.231,.008+j*.005,.076,.003,.001,'596675')
    for j in range(8):B(.42,.226,.01+j*.006,.088,.003,.001,'5e6063')
    for i in range(5):post(.64,.40,.166+i*.015,.007,.015,'a55441')
    yard(.29,.127,18);yard(-.53,.124,17)
    for x in [-.62,.55]:
        for j in range(3):
            B(x+j*.03,.176,.021,.028,.032,.031,'bc8963',.001)
            B(x+j*.03,.176,.037,.006,.032,.0008,'eddbbc')
if kind=='ebiz':
    for j in range(3):
        y=.23+j*.2/3
        for i in range(17):
            a=.334+.0205*i
            tube((a,y,.0945),(a,y+.066,.1395),.0012,'626d79',n=6)
        B(.50,y+.066,.139,.34,.004,.002,metal)
    for x in [.54,.585,.63]:window(x,.226,.064,.03,.02)
    for x in [.37,.47]:
        for j in range(6):B(x,.224,.012+j*.008,.006,.007,.004,'d09d49' if j%2 else ink)
    B(.42,.218,.071,.127,.036,.004,ink)
    for y in [.262,.389]:
        B(.329,y,.048,.003,.037,.078,metal)
        for i in range(7):B(.327,y,.024+i*.008,.002,.029,.003,ink)
    for i in range(6):B(.326,.322,.015+i*.013,.004,.072,.0015,'b2aca1')
if kind=='mobile':
    for j in range(10):B(-.329+j*.004,.294,.265,.0016,.002,.021,ink)
    for i in range(3):
        a=i*2*pi/3
        tube((-.22,.27,.306),(-.22+.047*cos(a),.27+.047*sin(a),.254),.0019,metal)
    for j in range(11):B(-.217,.257,.261+j*.009,.013,.0018,.0012,metal)
    for x in [-.224,-.21]:post(x,.257,.255,.103,.001,metal)
    for j in range(3):
        B(.336+.063*j,-.38,.032,.043,.002,.027,'344451')
        B(.336+.063*j,-.382,.032,.038,.001,.021,['8eacc3','ddbdd5','71949e'][j])
    B(.4,-.378,.01,.195,.009,.005,cream)
