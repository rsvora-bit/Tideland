# Transparent layers of worn diving gear for the inventory figure, with the camera and the body of render_survivor.py (the body cuts out what lies behind it).
# blender -b --factory-startup -P tools/world-art/ui/render_survivor_gear.py -- <outDir>      then: node tools/world-art/ui/pack-survivor-gear.mjs <outDir>
import sys, os, math
OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1]); os.makedirs(OUT, exist_ok=True); ROOT = os.getcwd()
sys.argv = ['x', '--', os.path.join(OUT, 'body.png')]; exec(open('tools/world-art/ui/render_survivor.py').read())
from mathutils import Vector as Ve, Matrix as Ma
from mathutils.bvhtree import BVHTree
import bmesh
body = [o for o in sc.objects if o.type == 'MESH' and not o.hide_render]; dg = bpy.context.evaluated_depsgraph_get(); vs, fs = [], []
for o in body:
    e = o.evaluated_get(dg); m = e.to_mesh(); n = len(vs); vs += [o.matrix_world @ v.co for v in m.vertices]; fs += [[n + i for i in p.vertices] for p in m.polygons]
R = Ma.Rotation(math.pi, 4, 'Z'); vs = [R @ v for v in vs]  # the body looks along +Y; the gear is laid on a copy that looks along -Y and turned back
tree = BVHTree.FromPolygons(vs, fs); front = lambda x, z: (lambda h: h[0].y if h[0] else None)(tree.ray_cast(Ve((x, -3, z)), Ve((0, 1, 0)))); box = lambda P: tuple((round(min(p[i] for p in P), 3), round(max(p[i] for p in P), 3)) for i in range(3)); print('BODY', box(vs), 'HEAD', box([v for v in vs if v.z > 1.55]), 'FEET', box([v for v in vs if v.z < .12 and v.x > 0]), box([v for v in vs if v.z < .12 and v.x < 0]))
hold = bpy.data.materials.new('hold'); hold.use_nodes = True; hold.node_tree.nodes.clear(); a_, b_ = hold.node_tree.nodes.new('ShaderNodeOutputMaterial'), hold.node_tree.nodes.new('ShaderNodeHoldout'); hold.node_tree.links.new(b_.outputs[0], a_.inputs[0])
for o in body:
    for s in o.material_slots: s.link = 'OBJECT'; s.material = hold
def paint(name, c, rough=.5, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if c is None: v = m.node_tree.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; k = m.node_tree.nodes.new('ShaderNodeVectorMath'); k.operation = 'SCALE'; k.inputs['Scale'].default_value = .5; m.node_tree.links.new(v.outputs[0], k.inputs[0]); m.node_tree.links.new(k.outputs[0], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*c, 1)
    return m
M = {'enamel': paint('enamel', None, .42), 'canvas': paint('canvas', None, .85), 'steel': paint('steel', (.45, .47, .48), .35, .8), 'glass': paint('glass', (.35, .55, .58), .08, .2)}; RUB, STR = paint('rub', (.02, .022, .023), .5), paint('str', (.085, .10, .08), .85)
before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath='test-results/art14/items_v14.glb' if os.path.exists('test-results/art14/items_v14.glb') else 'assets-qa/env-art/models-v14/items_v14.glb'); new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']; G = {}
for o in new:
    p = o.name.split('.')[0].split('__')
    if p[1] != 'lod0' or not p[0].startswith('diving'): o.hide_render = True; continue
    o.data.materials.clear(); o.data.materials.append(M[p[2]]); G.setdefault(p[0], []).append(o); o.hide_render = True
def put(o, m): o.parent = None; o.matrix_world = R @ m
def tube(pts, r, mat, flat=False):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 3
    for q, p in zip(s.points, pts): q.co = (*p, 1)
    c.bevel_depth = r; o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); c.materials.append(mat); o.matrix_world = R; o.hide_render = True; return o
def shoot(name, objs):
    for o in objs: o.hide_render = False
    sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
    for o in objs: o.hide_render = True
head = [v for v in vs if v.z > 1.55]; HX = sum(v.x for v in head) / len(head)
# mask over the eyes, without its snorkel
for o in G['divingMask']:
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.x > .135 or v.co.y > .185], context='VERTS'); b.to_mesh(o.data); b.free()
EZ = 1.655; S = 1.0; fy = front(HX, EZ); print('EYES', HX, EZ, fy)
for o in G['divingMask']: put(o, Ma.Translation((HX, (fy or -.1) - .004, EZ)) @ Ma.Rotation(-.22, 4, 'X') @ Ma.Scale(S, 4) @ Ma.Translation((0, .045, -.055)))
shoot('divingMask', G['divingMask'])
# tank on the back: the neck rises over the shoulder; straps and hose follow the chest
back = max(v.y for v in vs if 1.1 < v.z < 1.4)
for o in G['divingTank']: put(o, Ma.Translation((HX + .125, back + .13, .985)) @ Ma.Rotation(math.pi, 4, 'Z') @ Ma.Scale(1.12, 4))
lay = lambda P, d: [Ve((x, (front(x, z) or -.1) - d, z)) for x, z in P]; T = []
for s in (-1, 1): T.append(tube(lay([(HX + s * x, z) for x, z in ((.125, 1.47), (.13, 1.42), (.128, 1.36), (.122, 1.30), (.118, 1.24), (.125, 1.18), (.15, 1.13))], .006), .013, STR))
T.append(tube(lay([(HX + x, 1.27) for x in (-.12, -.08, -.04, 0, .04, .08, .12)], .008), .010, STR)); T.append(tube(lay([(HX + x, z) for x, z in ((.17, 1.44), (.165, 1.38), (.10, 1.31), (.03, 1.33), (-.02, 1.37))], .022), .011, RUB))
bpy.ops.mesh.primitive_uv_sphere_add(radius=.034, location=R @ lay([(HX - .03, 1.375)], .03)[0]); k = bpy.context.object; k.scale = (1, .6, 1); k.data.materials.append(RUB); k.hide_render = True; T.append(k)
shoot('divingTank', G['divingTank'] + T)
# a fin on each foot
def half(o, side):
    c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c); b = bmesh.new(); b.from_mesh(c.data); seen = set(); dead = []
    for v in b.verts:
        if v in seen: continue
        st, isl = [v], []; seen.add(v)
        while st:
            q = st.pop(); isl.append(q)
            for e in q.link_edges:
                w_ = e.other_vert(q)
                if w_ not in seen: seen.add(w_); st.append(w_)
        if (sum(q.co.x for q in isl) / len(isl) > 0) != (side > 0): dead += isl
    bmesh.ops.delete(b, geom=dead, context='VERTS'); b.to_mesh(c.data); b.free(); c.hide_render = True; return c
F = []
for side in (-1, 1):
    foot = [v for v in vs if v.z < .10 and (v.x - HX) * side > 0]; cx, cy, lo = sum(v.x for v in foot) / len(foot), min(v.y for v in foot), min(v.z for v in foot)
    for o in G['divingFins']: c = half(o, side); put(c, Ma.Translation((cx, cy + .06, lo + .05)) @ Ma.Rotation(math.pi + side * .14, 4, 'Z') @ Ma.Rotation(-.02, 4, 'X') @ Ma.Scale(.80, 4) @ Ma.Translation((-side * .09, .14, 0))); F.append(c)
shoot('divingFins', F)
