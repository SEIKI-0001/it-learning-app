"""Blender helper for verified local glTF models from Poly Haven."""
from pathlib import Path
from mathutils import Vector,Matrix
import bpy, os, json, math

class Library:
    def __init__(self, folder=None):
        self.root=Path(folder or os.environ['STUDIO_POLYHAVEN'])
        self.manifest=json.loads((self.root/'manifest.json').read_text())
        self.templates={}

    def put(self,key,xyz,scale=1,angle=0,part=None,origin=None,budget=18000):
        if key not in self.templates:
            record=self.manifest[key]
            if record['license']!='CC0-1.0':raise ValueError(key)
            before=set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=str(self.root/record['path']))
            bpy.context.view_layer.update()
            added=set(bpy.data.objects)-before
            models=[]
            for ob in sorted(added,key=lambda o:o.name):
                if ob.type!='MESH':continue
                me=ob.data.copy()
                me.transform(ob.matrix_world)
                me.update()
                models.append((ob.name,me))
            for ob in added:bpy.data.objects.remove(ob,do_unlink=True)
            self.templates[key]=models
        models=[(name,me) for name,me in self.templates[key] if not part or name==part]
        if not models:raise KeyError((key,part))
        if origin is None:
            vs=[v.co for _,me in models for v in me.vertices]
            origin=[(min(v[i] for v in vs)+max(v[i] for v in vs))*.5 for i in range(2)]+[min(v.z for v in vs)]
        if isinstance(scale,(int,float)):scale=[scale]*3
        transform=Matrix.Translation(Vector(xyz)) @ Matrix.Rotation(math.radians(angle),4,'Z') @ Matrix.Diagonal(Vector((*scale,1))) @ Matrix.Translation(-Vector(origin))
        result=[]
        for name,me in models:
            o=bpy.data.objects.new(name,me)
            bpy.context.collection.objects.link(o)
            o.matrix_world=transform
            if budget and len(me.polygons)>budget:
                mod=o.modifiers.new('Web','DECIMATE')
                mod.ratio=budget/len(me.polygons)
            result.append(o)
        return result
