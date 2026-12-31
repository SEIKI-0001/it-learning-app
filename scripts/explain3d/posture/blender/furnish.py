import bpy,random,sys
from pathlib import Path
kind=sys.argv[-1]
root=Path.home()/'Blender'
out=Path(__file__).parent
exec((root/'cyber/build.py').read_text())
src=(out/'actors.py').read_text()
exec(src[src.index('random.seed'):src.index('def skinshape')])
def B(x,y,z,w,d,h,c,r=0):return block((x,y,z),(w,d,h),c,r)
def post(x,y,z,h,r,c):return tube((x,y,z),(x,y,z+h),r,c)
ink='28343e';metal='97a7ae';cream='eee8da';brass='c49858';wood='ad7956';navy='344861'
def books(x,y,z,n):
    for j in range(n):
        h=random.uniform(.021,.032)
        B(x+.007*j,y,z+h/2,.0067,.017,h,random.choice([cream,navy,'ba6442','457669','bda67a']),.0005)
        B(x+.007*j,y-.00855,z+h*.7,.004,.0005,.001,cream)
def plant(x,y,z,s=1):
    tube((x,y,z),(x,y,z+.038*s),.016*s,'b46b4f',.022*s,20)
    post(x,y,z+.037*s,.002*s,.021*s,'38271c')
    for j in range(21):
        a=j*2.4; r=(.04-.0014*j)*s
        p=Vector((x,y,z+.036*s));q=Vector((x+r*cos(a),y+r*sin(a),z+(.055+.0036*j)*s))
        tube(p,q,.0007*s,'596636',n=5)
        v=q-p
        leaf=ball(q,(.009*s,.002*s,.026*s),random.choice(['496927','537943','256445','819447']),8)
        leaf.rotation_euler=v.to_track_quat('Z','Y').to_euler()
def tree(x,y,s):
    tube((x,y,.004),(x,y,.004+.088*s),.006*s,'594632',.002*s)
    for j in range(12):
        a=j*2.4;r=(.034-.0023*j)*s
        p=Vector((x,y,.004+(.043+j*.003)*s));q=Vector((x+r*cos(a),y+r*sin(a),.004+(.073+.0048*j)*s))
        tube(p,q,.002*s,'5b4937',.0008*s,6)
        for i in range(10):
            v=q+Vector([random.uniform(-.014,.014)*s for _ in range(3)])
            leaf=ball(v,(.011*s,.015*s,.009*s),random.choice(['365737','517241','89a04e','708a43','527838','6c913b']),6)
            leaf.rotation_euler=(random.random(),random.random(),a+i)
def rack(x,y,z,w,d,h):
    for a in [-1,1]:
        B(x+a*(w/2-.003),y-d/2-.001,z+h/2,.003,.003,h*.95,metal)
    for j in range(11):B(x,y-.026+.005*j,z+h+.0003,w*.62,.002,.001,ink)
    for j in [-1,1]:
        for i in [-1,1]:post(x+i*w*.41,y+j*d*.39,z+h,.0007,.0015,metal)
def slats(x,y,z,w,d,n):
    for i in range(n):B(x-w/2+w*(i+.5)/n,y,z,.0014,d,.001,ink)
for o in list(bpy.data.objects):
    if o.type!='MESH' or not o.active_material:continue
    if o.active_material.name=='Trunk':
        tree(o.location.x,o.location.y,o.location.z/.034)
    if o.active_material.name in ['Trunk','Leaf','PlantPot']:bpy.data.objects.remove(o,do_unlink=True)
if kind=='iot':
    bpy.data.objects['Ho_Person'].location.z+=.021
    before_book=set(bpy.data.objects)
    # book resting across the knees
    B(-.48,-.298,.121,.098,.065,.004,navy,.002)
    for x in [-.503,-.457]:
        B(x,-.298,.128,.045,.062,.010,cream,.001)
        for i in range(4):B(x,-.329,.124+i*.002,.044,.0003,.0004,'ceb793')
        B(x,-.276,.1332,.028,.003,.00025,navy)
        for j in range(13):
            for i in range(4):
                B(x-.014+.009*i,-.281-.003*j,.1332,.004+random.random()*.004,.00055,.00025,'847966')
    for obj in set(bpy.data.objects)-before_book:
        obj.location=Vector((-.48,-.298,.001))+Matrix.Rotation(.32,3,'X')@(obj.location-Vector((-.48,-.298,0)))
        obj.location.y+=.040
        obj.location.z+=.005
        obj.rotation_euler.x+=.32
    for j in range(14):
        B(-.57+j*.0107,.138,.113,.001,.004,.006,'405269')
    for j in range(2):
        post(-.306,.098,.014,.056,.0016,ink)
    for j in range(7):B(-.268,.094,.034+j*.003,.055,.002,.0007,wood)

    for i in [-1,1]:
        B(-.52+i*.055,-.36,.062,.108,.076,.05,'618195',.009)
        B(-.52+i*.055,-.405,.087,.109,.024,.093,'69899d',.01)
        B(-.52+i*.118,-.36,.068,.02,.08,.05,'456079',.007)
    for i in range(2):B(-.52,-.325,.06+i*.019,.215,.009,.002,'b7cad0')

    for i in range(14):
        x=-.777+i*.042
        for j in range(4):
            y=-.458+j*.207-.072*(i%3)
            a=max(y,-.458);b=min(y+.206,.187)
            if b>a:B(x,(a+b)/2,.01217,.0415,b-a,.0003,random.choice(['ac7755','bb8661','b9825c','c39069']))
    for x in [-.62,-.365]:
        B(x,.18,.094,.005,.01,.163,wood)
    B(-.50,.184,.024,.572,.008,.02,wood)
    B(-.50,.184,.177,.572,.008,.009,wood)
    for i in range(7):B(-.7+i*.03,.183,.09,.001,.01,.155,'c1aa98')
    for i in range(4):B(-.782,-.20+i*.053,.107,.004,.004,.075,cream)
    for i in range(2):B(-.782,-.12,.071+i*.072,.006,.164,.004,cream)
    for i in range(18):B(-.779,-.246+.014*i,.15,.012,.011,.001,cream)
    for i in range(2):B(-.783,-.12,.015+i*.158,.013,.635,.006,wood)
    B(-.7,.131,.084,.109,.002,.059,'2b4557',.001)
    B(-.7,.13,.049,.04,.012,.01,ink)
    for i in range(3):
        B(-.751+.051*i,.109,.028,.049,.002,.027,wood)
        B(-.751+.051*i,.107,.032,.013,.002,.0015,brass)
    for j in range(4):
        B(-.345,.147,.028+j*.036,.064,.045,.003,wood)
    for x in [-.378,-.312]:B(x,.147,.08,.003,.045,.114,wood)
    books(-.37,.135,.03,7);books(-.37,.135,.066,5)
    plant(-.343,.147,.138,.52);plant(-.752,-.391,.012,1.2);plant(-.731,.063,.012,.86);plant(-.262,-.37,.012,1.32)
    for i in range(3):B(-.545,-.198,.05+i*.004,.039,.03,.004,[cream,navy,'c4794c'][i],.0005)
    post(-.49,-.2,.048,.017,.008,cream);post(-.49,-.2,.065,.0004,.007,'49322a')
    slats(-.5,.16,.1666,.146,.025,31)
    B(-.5,.138,.144,.021,.001,.002,metal)
    B(-.5,.1373,.129,.156,.0007,.001,'a9b6bb')
    for i in range(11):B(-.291+i*.004,.12,.0765,.001,.019,.0008,metal)
    for j in range(7):
        x=.38+.09*(j%4)+(.11 if j>=4 else 0);y=.02+(.22 if j>=4 else 0)
        rack(x,y,.016,.07,.09,.19)
        for k in range(7):
            for a in range(5):B(x+.002+a*.004,y-.0485,.041+k*.15/7,.0025,.001,.01,'233040')
if kind=='cyber':
    for x,y in [(-.78,-.48),(.15,-.06),(.78,-.48)]:plant(x,y,.012,1.27)
    for x,y in [(-.60,.32),(-.60,-.26),(.46,-.235)]:
        B(x,y,.144,.084,.035,.003,ink,.0015)
        for col in range(13):
            for row in range(5):B(x-.036+col*.006,y-.012+row*.006,.146,.0052,.005,.0016,'56616c',.00045)
        B(x,y-.012,.147,.032,.004,.001,'7c868d')
    for y in [.377,-.201]:
        for j in range(4):
            for n in range(11):B(-.624+n*.0048,y+.0035*j,.1455,.004,.0029,.001,ink)
    for x in [.30,.60]:
        rack(x,.34,.017,.088,.112,.25)
        for side in [-1,1]:
            for i in range(18):post(x+.039*side,.29+.005*i,.267,.0005,.001,metal)
            for i in range(13):tube((x+side*.039,.284,.04+i*.016),(x+side*.039,.280,.04+i*.016),.0013,metal)
        if x==.30:
            for j in range(8):
                for i in range(11):B(.298+i*.003,.279,.047+j*.024,.0015,.002,.009,'192028')
            for j in range(3):
                a=.035+j*.017
                for i in range(11):B(.345,.304+.005*i,a,.001,.002,.012,'464b50')

        for i in range(8):B(x,.279,.037+i*.026,.069,.002,.002,metal)
    for i in range(8):B(.153+i*.086,.30,.0163,.001,.411,.0006,'778891')
    for i in range(5):B(.46,.104+i*.087,.0163,.69,.001,.0006,'778891')
    for i in range(6):B(.251+i*.111,.085,.07,.005,.005,.113,ink)
    for x,y in [(-.6,.37),(-.6,-.21),(.46,-.17)]:
        for a in [-1,1]:B(x+a*.053,y,.141,.009,.221,.003,wood)
        post(x-.037,y+.032,.143,.022,.011,cream)
        for j in range(9):
            a=j*pi/9;b=a+pi/9
            tube((x-.047-.007*sin(a),y+.032,.154+.007*cos(a)),(x-.047-.007*sin(b),y+.032,.154+.007*cos(b)),.0016,cream)
        post(x-.037,y+.032,.165,.001,.009,'523629')
        for i in range(3):B(x+.036,y+.062,.145+.004*i,.038,.05,.004,[navy,cream,'ab7541'][i],.001)
        B(x+.036,y+.062,.158,.003,.043,.003,ink)
    for x,y in [(-.754,-.26),(.748,-.26)]:
        for i in range(4):B(x,y,.016+.047*i,.086,.282,.006,wood,.001)
        for j in [-1,1]:B(x,y+j*.14,.087,.086,.006,.15,wood)
        for j in range(3):
            for k in range(4):B(x,y-.095+k*.064,.035+j*.047,.079,.061,.031,random.choice([ink,'9d7655','997761','7b8b8c']),.003)
        plant(x,y+.08,.16,.7)
    for i in range(6):B(.181+i*.11,-.307,.0122,.001,.413,.0004,'72767a')
    for i in range(4):B(.456,-.116-i*.12,.0122,.704,.001,.0004,'72767a')
    for i in range(10):B(-.798+i*.041,-.29,.0124,.04,.455,.0007,random.choice(['ac7755','bb8661','b9825c']))
    for j in range(6):B(-.76+j*.054,.506,.079,.044,.012,.111,'233245',.002)
if kind in ("ebiz","mobile"):exec((out/"street.py").read_text())
bpy.context.view_layer.update()
exec((out/'pack.py').read_text())
