# Original Tideland asset (v0.19 coast showcase): coastal industrial set.
# Blender 5.x: blender -b -P tools/coast-showcase/build_coast_industrial.py -- <out.glb> <out.blend>
# Objects are named "<kind>__<slot>" where slot selects a runtime world-projected PBR family:
# paint, rust, metal, concrete, wood. No textures are embedded; no UVs are required.
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
out_glb, out_blend = argv[0], argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, color):
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*color, 1); return m
MATS = {k: mat(k, c) for k, c in {'paint': (.30, .38, .33), 'rust': (.45, .30, .20), 'metal': (.40, .42, .41), 'concrete': (.55, .54, .50), 'wood': (.40, .33, .25)}.items()}

def obj_from_bm(name, bm, slot):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); me.materials.append(MATS[slot])
    for p in me.polygons: p.use_smooth = False
    return o

def box(bm, size, at=(0, 0, 0)):
    r = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=r['verts']); bmesh.ops.translate(bm, vec=Vector(at), verts=r['verts'])
    return r['verts']

def cyl(bm, r, depth, seg, at=(0, 0, 0), rot=None, r2=None):
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    if rot: bmesh.ops.rotate(bm, verts=res['verts'], cent=(0, 0, 0), matrix=rot)
    bmesh.ops.translate(bm, vec=Vector(at), verts=res['verts']); return res['verts']

# 1) 20 ft shipping container 6.06 x 2.44 x 2.59 m with corrugated side walls (Z up in Blender).
L, W, H = 6.06, 2.44, 2.59
bm = bmesh.new()
box(bm, (L, W - .16, H - .12), (0, 0, H / 2))                 # core
for side in (-1, 1):                                          # corrugation ribs on the long walls
    n = 22
    for i in range(n):
        x = -L / 2 + .2 + i * (L - .4) / (n - 1)
        box(bm, (.13, .08, H - .30), (x, side * (W / 2 - .04), H / 2))
for x in (-L / 2 + .06, L / 2 - .06):                          # corner posts + end frames
    for y in (-W / 2 + .06, W / 2 - .06):
        box(bm, (.14, .14, H), (x, y, H / 2))
for z in (.06, H - .06):
    for y in (-W / 2 + .06, W / 2 - .06):
        box(bm, (L, .14, .12), (0, y, z))
box(bm, (.05, W - .3, H - .4), (L / 2 + .02, 0, H / 2))        # door leaves
for y in (-.55, -.2, .2, .55):                                 # locking bars
    cyl(bm, .025, H - .3, 6, (L / 2 + .07, y, H / 2))
container = obj_from_bm('container__paint', bm, 'paint')

# 2) Horizontal fuel tank on concrete saddles, with ladder hoops and a top hatch.
bm = bmesh.new()
cyl(bm, 1.05, 5.2, 20, (0, 0, 1.55), Matrix.Rotation(math.pi / 2, 4, 'Y'))
for x in (-2.6, 2.6): cyl(bm, .98, .12, 20, (x, 0, 1.55), Matrix.Rotation(math.pi / 2, 4, 'Y'), r2=.6)
cyl(bm, .28, .35, 10, (.8, 0, 2.72)); cyl(bm, .08, .9, 6, (-1.4, .35, 2.95))
for x in (-1.9, -.6, .7, 2.0): cyl(bm, 1.09, .06, 20, (x, 0, 1.55), Matrix.Rotation(math.pi / 2, 4, 'Y'))
tank = obj_from_bm('fueltank__rust', bm, 'rust')
bm = bmesh.new()
for x in (-1.6, 1.6): box(bm, (.45, 1.7, .62), (x, 0, .31))
saddles = obj_from_bm('fueltank_saddles__concrete', bm, 'concrete')

# 3) Two concrete jersey barriers (trapezoid profile extruded 3 m).
bm = bmesh.new()
prof = [(-.30, 0), (.30, 0), (.30, .08), (.12, .30), (.08, .81), (-.08, .81), (-.12, .30), (-.30, .08)]
for ox in (-1.6, 1.6):
    vs0 = [bm.verts.new((ox - 1.5, y, z)) for y, z in prof]; vs1 = [bm.verts.new((ox + 1.5, y, z)) for y, z in prof]
    bm.faces.new(vs0[::-1]); bm.faces.new(vs1)
    for i in range(len(prof)): j = (i + 1) % len(prof); bm.faces.new((vs0[i], vs0[j], vs1[j], vs1[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
barriers = obj_from_bm('barriers__concrete', bm, 'concrete')

# 4) Drum cluster (three 200 l drums, one tipped) on a wooden pallet.
bm = bmesh.new()
for (x, y) in ((-.32, -.3), (.32, -.3), (0, .28)):
    cyl(bm, .29, .88, 14, (x, y, .14 + .44))
    for z in (.36, .82): cyl(bm, .30, .035, 14, (x, y, .14 + z))
cyl(bm, .29, .88, 14, (1.25, .1, .29), Matrix.Rotation(math.pi / 2, 4, 'X'))
drums = obj_from_bm('drums__metal', bm, 'metal')
bm = bmesh.new()
for y in (-.5, -.17, .17, .5): box(bm, (1.2, .14, .025), (0, y, .13))
for x in (-.52, 0, .52): box(bm, (.1, 1.2, .1), (x, 0, .06))
pallet = obj_from_bm('pallet__wood', bm, 'wood')

# Layout: each kind is its own root at the origin; runtime places them.
for o in scene.objects: o.location = (0, 0, 0)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in scene.objects)
print('COAST_INDUSTRIAL_TRIS', tris, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in scene.objects})
bpy.ops.wm.save_as_mainfile(filepath=out_blend)
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', export_yup=True, export_apply=True, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=False)
