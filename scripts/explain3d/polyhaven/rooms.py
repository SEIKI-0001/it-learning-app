import sys,bpy
from pathlib import Path
root=Path('build').resolve()
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio_props import Library
for kind in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['office','cafe']):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    put=Library(root/'haven').put
    if kind=='office':
        for i,(x,y) in enumerate([(-.54,-.3),(-.02,-.3),(-.54,.06),(-.02,.06),(.66,-.3)]):
            put('metal_office_desk',(x,y+.024,.0123),(.116,.168,.142))
            z=.13045
            if i in (0,3,4):put('desk_lamp_arm_01',(x-.116,y+.066,z),.113,-90,origin=(0,0,0),budget=9000)
            put('binder_notebook',(x+.081,y+.037,z),.152,[-13,9,-3,12,19][i],part='binder_notebook_closed')
            put('office_notepads',(x+.087,y-.012,z),.175,8+i*3,part='office_notepads_sticky_stack')
            if i in (1,2):put('office_notepads',(x-.071,y+.055,z),.14,9,part='office_notepads_yellow_pad')
        for x,y in [(-.79,.05),(.144,-.34),(.10,.073)]:
            put('potted_plant_01',(x,y,.0123),.099,x*100,origin=(0,0,0),budget=3500)
    else:
        for x,y,z,r in [(-.571,.011,.11595,14),(-.44,.178,.11455,-28),(-.328,-.105,.11455,24)]:
            put('croissant',(x,y,z),.164,r+29)
        for x,y,z in [(-.57,.371,.11595),(-.024,.137,.11455)]:
            put('strawberry_chocolate_cake',(x,y,z),.124,21,budget=5900)
        for x,y in [(-.652,-.401),(.07,.39)]:
            put('potted_plant_01',(x,y,.0123),.127,-33,origin=(0,0,0),budget=5000)
        for y in [-.014,.083]:put('bar_chair_round_01',(-.476,y,.0123),.107,16,budget=7000)
        put('wooden_bowl_01',(-.55,.071,.11332),.111,28,budget=4000)
        put('dining_chair_02',(-.14,.185,.0123),.138,91,budget=8000)
        put('binder_notebook',(-.269,-.081,.11193),.12,-5,part='binder_notebook_closed')
    exec((Path(__file__).with_name('finery.py')).read_text())
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o.name.startswith('desk_lamp'):
            vs=[o.matrix_world@v.co for v in o.data.vertices if v.co.z<-.012]
            print('clamp',min(v.y for v in vs),max(v.y for v in vs))
    bpy.ops.export_scene.gltf(filepath=str(root/(kind+'-props.glb')),export_format='GLB',export_apply=True,export_cameras=False,export_lights=False)
