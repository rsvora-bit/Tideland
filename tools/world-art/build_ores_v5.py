# Tideland world art (v0.19): mineable outcrops v5 - one fractured body growing out of the ground instead of loose stacked stones. Original, procedural.
# blender -b --factory-startup -P tools/world-art/build_ores_v5.py -- <outDir>            writes ore_<kind>.glb and ore_v5.json
# Nodes "node_<kind>_<a|b|c>__lod<k>__<rock|ore>". Ground is z = 0; the body widens downwards and reaches 0.7 m below ground, so no slope can show its underside.
# COLOR_0: r = ray-cast occlusion, g = 0, b = tone, a = 1. Vein pattern comes from the runtime shader (src/rendering/oreVisuals.ts), which continues it inside when a piece breaks off.
import bpy, bmesh, sys, math, random, os, json
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[sys.argv.index('--') + 1]
src = open(os.path.join(HERE, 'build_rocks.py')).read().replace("GROUPS = argv[1].split(',')", 'GROUPS = []'); exec(compile(src.split('def g_boulders')[0], 'build_rocks', 'exec'))
KINDS = ['stone', 'metal', 'sulfur', 'hqmetal']; BURIED = -.7; REPORT = {}

def link(bm, name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def baked(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return me
def fuse(bm, voxel):
    o = link(bm, 'fuse'); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.adaptivity = 0; me = baked(o); out = bmesh.new(); out.from_mesh(me); bpy.data.meshes.remove(me); return out
def body(kind, i):
    """Two or three tall masses with a shared foot. Joint sets run through all of them, so breaks line up like in a real outcrop."""
    k = KINDS.index(kind); r = random.Random(5000 + k * 97 + i * 13); sd = 5000 + k * 97 + i * 13; bm = bmesh.new(); strata = .2 if kind == 'stone' else 0
    lay = [[((.66, .58, .82), (-.06, 0, .22), .1), ((.50, .52, .60), (.42, .16, .08), -.18), ((.44, .40, .46), (-.46, -.26, .02), .2)],
           [((.60, .50, .66), (.20, .02, .18), -.12), ((.62, .50, .52), (-.30, .08, .10), .16), ((.40, .38, .40), (.10, -.48, -.02), .1)],
           [((.50, .54, .94), (-.16, .06, .24), .13), ((.46, .44, .62), (.34, -.10, .10), -.2), ((.40, .36, .38), (-.02, .52, 0), .1)]][i]
    for n, (s, p, lean) in enumerate(lay):
        join(bm, chunk(s, sd + n, sub=5, cuts=15, keep=(.58, .9), strata=strata, box=.45, crack=.09, rough=.035), place(*p, r.random() * 6, lean))
    join(bm, chunk((.98, .86, .56), sd + 9, sub=5, cuts=9, keep=(.7, .95), box=.5, crack=.05, rough=.05), place(0, 0, -.44, r.random() * 6))  # the buried foot
    for n in range(7):  # broken pieces lying half in the soil around it
        a = r.random() * math.tau; d = r.uniform(.72, .98); s = r.uniform(.09, .19); join(bm, chunk((s * 1.3, s, s * .8), sd + 20 + n, sub=3, cuts=7), place(math.cos(a) * d, math.sin(a) * d, s * .12, r.random() * 6, r.uniform(-.4, .4)))
    bm = fuse(bm, .026); off = Vector((sd * .37, sd * .11, 3)); bm.normal_update(); ns = [(v, v.normal.copy()) for v in bm.verts]
    for v, n in ns:
        p = v.co; d, _ = noise.voronoi(p * 3.1 + off); crack = max(0, 1 - (d[1] - d[0]) * 11); flake = noise.cell(p * 4.3 + off) - .5
        v.co = p + n * (noise.fractal(p * 5 + off, .7, 2.0, 5) * .020 - crack * .020 + flake * .012)
        if v.co.z < BURIED: v.co.z = BURIED
    bm.normal_update(); return bm, r, sd
def ores(kind, rock, r, sd):
    """Ore grows in the cracks: along two or three slanting seams that cross the visible sides, thick in the middle and thinning out."""
    out = bmesh.new(); bvh = BVHTree.FromBMesh(rock)
    for s in range({'metal': 3, 'sulfur': 4, 'hqmetal': 4}[kind]):
        a0 = s * 2.2 + r.random(); tilt = r.uniform(.5, 1.0) * r.choice((-1, 1)); n = {'metal': 26, 'sulfur': 20, 'hqmetal': 16}[kind]; z0 = r.uniform(.18, .5)
        for k in range(n):
            u = k / (n - 1) - .5; a = a0 + u * 1.9; z = z0 + u * tilt + noise.noise(Vector((a * 3, s * 7, sd))) * .1; d = Vector((math.cos(a), math.sin(a), 0)); hit = bvh.ray_cast(Vector((0, 0, max(.05, z))) + d * 3, -d)
            if hit[0] is None or z < .03: continue
            p, nn = hit[0], (hit[1] + ru(r) * .3).normalized(); w = (1 - abs(u) * 1.5) * r.uniform(.65, 1.15); q = Z.rotation_difference(nn).to_matrix().to_4x4()
            if w < .22: continue
            if kind == 'metal': c = crystal('iron', .10 * w, .088 * w, sd + k + s * 31); sink = .028 * w
            elif kind == 'sulfur': c = crystal('sulfur', .17 * w, .040 * w, sd + k); sink = .02
            else: c = crystal('hq', .1, .052 * w, sd + k + s); sink = .012
            join(out, c, Matrix.Translation(p - nn * sink) @ q @ Matrix.Rotation(r.random() * 6, 4, 'Z') @ Matrix.Rotation(r.uniform(-.5, .5) if kind != 'metal' else 0, 4, 'X'))
            if kind == 'sulfur':
                for e in range(2): t = (nn + ru(r) * .8).normalized(); join(out, crystal('sulfur', .10 * w, .026 * w, sd + k + e), Matrix.Translation(p - nn * .015 + ru(r) * .035) @ Z.rotation_difference(t).to_matrix().to_4x4())
    return out
def emit5(name, parts, tris):
    dirs = [Vector((math.cos(k * 2.4) * math.sqrt(1 - ((k + .5) / 28) ** 2), math.sin(k * 2.4) * math.sqrt(1 - ((k + .5) / 28) ** 2), (k + .5) / 28)).normalized() for k in range(28)]; info = REPORT[name] = {'tris': []}
    for lod in range(3):
        meshes = {s: decimated(b, tris[lod][s]) for s, b in parts.items()}; vs, fs = [], []
        for me in meshes.values(): k = len(vs); vs += [v.co.copy() for v in me.vertices]; fs += [[i + k for i in p.vertices] for p in me.polygons]
        k = len(vs); vs += [Vector((-9, -9, 0)), Vector((9, -9, 0)), Vector((9, 9, 0)), Vector((-9, 9, 0))]; fs.append([k, k + 1, k + 2, k + 3]); tree = BVHTree.FromPolygons(vs, fs); n = 0
        for slot, me in meshes.items():
            ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
            for v in me.vertices:
                N = v.normal; q = Z.rotation_difference(N); hit = 0
                for d in dirs: h = tree.ray_cast(v.co + N * .012, q @ d, .8); hit += 0 if h[0] is None else 1 - h[3] / .8 * .6
                ca.data[v.index].color = (min(1, .18 + .86 * max(0, 1 - hit / len(dirs) * 1.05)) if v.co.z > -.05 else .35, 0, noise.noise(v.co * .9 + Vector((2, 9, 4))) * .5 + .5, 1)
            for p in me.polygons: p.use_smooth = slot == 'rock'
            if slot == 'rock': me.set_sharp_from_angle(angle=math.radians(34))
            me.color_attributes.active_color_name = 'Col'; me.color_attributes.render_color_index = 0; me.materials.clear(); me.materials.append(bpy.data.materials.get(slot) or bpy.data.materials.new(slot)); me.name = f'{name}__lod{lod}__{slot}'
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(me.name, me)); n += sum(len(p.vertices) - 2 for p in me.polygons)
        info['tris'].append(n)
        if lod == 0: above = [v for v in vs[:-4] if v.z > .02]; info['size'] = [round(max(v[i] for v in above) - min(v[i] for v in above), 2) for i in (0, 2, 1)]
    for b in parts.values(): b.free()
os.makedirs(OUT, exist_ok=True)
for kind in KINDS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i in range(3):
        rock, r, sd = body(kind, i); parts = {'rock': rock}
        if kind != 'stone': rock.normal_update(); parts['ore'] = ores(kind, rock, r, sd)
        emit5(f'node_{kind}_' + 'abc'[i], parts, [{'rock': 3600, 'ore': 1500}, {'rock': 1100, 'ore': 380}, {'rock': 260, 'ore': 70}])
    p = os.path.join(OUT, f'ore_{kind}.glb'); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('ORE', kind, {k: (v['tris'], v['size']) for k, v in REPORT.items() if kind in k}, os.path.getsize(p), flush=True)
json.dump(REPORT, open(os.path.join(OUT, 'ore_v5.json'), 'w'), indent=1)
