import bpy

def pbr(name, color, metallic=0, roughness=.4, transmission=0, ior=1.45):
    m=bpy.data.materials.new(name);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=metallic
    bs.inputs['Roughness'].default_value=roughness
    bs.inputs['Transmission Weight'].default_value=transmission
    bs.inputs['IOR'].default_value=ior
    return m

def palette():
    return dict(
      soldermask=pbr('Soldermask | green epoxy',(.012,.19,.09),0,.28),
      substrate=pbr('FR4 | glass epoxy laminate',(.23,.28,.12),0,.65),
      steel=pbr('Nickel plated connector shield',(.62,.68,.73),1,.23),
      gold=pbr('Contact plating | gold',(.83,.52,.17),1,.28),
      solder=pbr('Tin solder',(.55,.58,.61),1,.32),
      resin=pbr('Black IC mould compound',(.012,.016,.02),0,.38),
      plastic=pbr('Connector thermoplastic',(.025,.027,.03),0,.52),
      ceramic=pbr('MLCC ceramic',(.34,.24,.12),0,.56),
      silk=pbr('Silkscreen',(.8,.85,.78),0,.7),
      glass=pbr('Optical glass | reusable, not fitted to Pico',(.95,.98,1),0,.08,1,1.5),
      stage=pbr('Studio graphite',(.013,.019,.027),0,.52))
