# Tideland world art (v0.19): rocks v4 - biome boulders, mountain/coastal/arid formations and mineable outcrops. Original, procedural.
# blender -b --factory-startup -P tools/world-art/build_rocks.py -- <outDir> <group>[,<group>]     groups: boulders mountain coastal arid ore_stone ore_metal ore_sulfur ore_hqmetal
# Nodes "<asset>__lod<k>__<slot>"; slots: rock (family chosen per biome at runtime), ore (family per resource kind). World-space triplanar.
# COLOR_0: r = ray-cast occlusion x crevices, g = moss/snow mask, b = tone, a = seating (0 at the buried base .. 1 at 0.5 m).
# <group>.json: triangles, size, contact ring (base outline at ground level) and yaw-only collision boxes in glTF space {c,h,yaw}.
import bpy, bmesh, sys, math, random, os, json
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; GROUPS = argv[1].split(','); Z = Vector((0, 0, 1)); REPORT = {}
def ru(r):
    while True:
        v = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)))
        if .05 < v.length <= 1: return v.normalized()

def chunk(size, seed, sub=5, cuts=11, keep=(.62, .94), tilt=0., rough=.05, strata=0., box=.35, crack=.10):
    """Fractured block: inflated cube-sphere, chiselled by planes from three joint sets, then bedding, cracks and weathering."""
    r = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); off = Vector((seed * 3.17, seed * 1.71, seed * 2.33)); S = Vector(size)
    for v in bm.verts:
        p = v.co; m = max(abs(p.x), abs(p.y), abs(p.z)); q = p.lerp(p / m, box) * (1 + noise.fractal(p * 1.1 + off, .6, 2.1, 4) * .16); v.co = Vector((q.x * S.x, q.y * S.y, q.z * S.z))
    joints = [ru(r) for _ in range(3)]; ext = Vector((max(abs(v.co.x) for v in bm.verts), max(abs(v.co.y) for v in bm.verts), max(abs(v.co.z) for v in bm.verts)))
    for i in range(cuts):
        n = (joints[i % 3] * r.choice((-1, 1)) + ru(r) * (.35 if i < cuts * .6 else 1.1)).normalized(); d = (abs(n.x) * ext.x + abs(n.y) * ext.y + abs(n.z) * ext.z) * r.uniform(*keep) * .82
        for v in bm.verts:
            s = v.co.dot(n) - d
            if s > 0: v.co -= n * s * .96
    bm.normal_update(); mean = (S.x + S.y + S.z) / 3; ns = {v: v.normal.copy() for v in bm.verts}
    for v in bm.verts:
        p = v.co; n = ns[v]; k = 0
        if strata: h = p.z / strata + noise.noise(p * .5 / mean + off) * 1.3; f = h - math.floor(h); k -= (1 - min(1, min(f, 1 - f) * 7)) * .075 * mean * (1 - abs(n.z)) * (.5 + noise.cell(Vector((math.floor(h) * 7.7, seed, 0))) * .5); k += (noise.cell(Vector((math.floor(h) * 3.3, seed, 4))) - .3) * .10 * mean * (1 - abs(n.z))
        if crack: d, _ = noise.voronoi(p / mean * 1.5 + off); k -= max(0, 1 - (d[1] - d[0]) * 9) * crack * mean * .5
        k += noise.fractal(p / mean * 3.4 + off, .7, 2.0, 5) * rough * mean; v.co = p + n * k
    if tilt: bm.transform(Matrix.Rotation(tilt, 4, joints[0]))
    bm.normal_update(); return bm
def crystal(kind, L, w, seed):
    """Ore bodies: orthorhombic bipyramids (sulfur), striated cubes (high quality metal), botryoidal nodules (iron)."""
    r = random.Random(seed); bm = bmesh.new()
    if kind == 'sulfur':
        a = [bm.verts.new((math.cos(k * math.pi / 2 + .785) * w * (1.15 if k % 2 else .8), math.sin(k * math.pi / 2 + .785) * w * (1.15 if k % 2 else .8), L * .42)) for k in range(4)]; t = [bm.verts.new((x * w * .30, y * w * .22, L)) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; b = bm.verts.new((0, 0, -L * .3))
        bm.faces.new(t)
        for k in range(4): bm.faces.new((a[k], a[(k + 1) % 4], t[(k + 1) % 4], t[k])); bm.faces.new((a[(k + 1) % 4], a[k], b))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=w * .07, segments=1, affect='EDGES')
    elif kind == 'hq': bmesh.ops.create_cube(bm, size=w * 2); bmesh.ops.scale(bm, vec=(1, r.uniform(.8, 1.1), r.uniform(.8, 1.4)), verts=bm.verts); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=w * .10, segments=1, affect='EDGES')
    else:
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=w)
        for v in bm.verts: d, _ = noise.voronoi(v.co / w * 1.6 + Vector((seed, 0, 0))); v.co *= .82 + .42 * math.sqrt(max(0, 1 - d[0])); v.co.z *= L / w * .5
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def join(dst, src, m):
    src.transform(m); me = bpy.data.meshes.new('t'); src.to_mesh(me); src.free(); dst.from_mesh(me); bpy.data.meshes.remove(me)
def place(x, y, z, yaw=0., rx=0., s=1.): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(s, 4)
def decimated(bm, target):
    me = bpy.data.meshes.new('d'); bm.to_mesh(me); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o); n = sum(len(p.vertices) - 2 for p in me.polygons)
    if n > target: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / n
    dg = bpy.context.evaluated_depsgraph_get(); out = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return out
def emit(name, parts, tris, boxes=1, moss=1.):
    """parts: {slot: bmesh}. Bakes occlusion and masks per LOD, drops geometry well below ground, writes contact + collision."""
    for b in parts.values():  # remove what is permanently buried
        bmesh.ops.delete(b, geom=[f for f in b.faces if all(v.co.z < -.55 for v in f.verts)], context='FACES')
    dirs = [d.normalized() for d in (Vector((math.cos(k * 2.4) * math.sqrt(1 - ((k + .5) / 20) ** 2), math.sin(k * 2.4) * math.sqrt(1 - ((k + .5) / 20) ** 2), (k + .5) / 20)) for k in range(20))]; total = sum(len(b.faces) for b in parts.values()); info = REPORT[name] = {'tris': []}
    for lod in range(3):
        meshes = {s: decimated(b, max(12, int(tris[lod] * len(b.faces) / total))) for s, b in parts.items()}; vs, fs = [], []
        for me in meshes.values(): k = len(vs); vs += [v.co.copy() for v in me.vertices]; fs += [[i + k for i in p.vertices] for p in me.polygons]
        g = max(6, max(abs(v.x) for v in vs) * 3); k = len(vs); vs += [Vector((-g, -g, 0)), Vector((g, -g, 0)), Vector((g, g, 0)), Vector((-g, g, 0))]; fs.append([k, k + 1, k + 2, k + 3]); tree = BVHTree.FromPolygons(vs, fs); size = max(v.z for v in vs); n = 0
        for slot, me in meshes.items():
            ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
            for v in me.vertices:
                N = v.normal; q = Z.rotation_difference(N); hit = 0
                for d in dirs: h = tree.ray_cast(v.co + N * .012, q @ d, max(.6, size * .7)); hit += 0 if h[0] is None else 1 - h[3] / max(.6, size * .7) * .6
                ao = max(0, 1 - hit / len(dirs) * 1.05); up = max(0, N.z); ms = up ** 2.2 * max(0, min(1, noise.noise(v.co * .7 + Vector((7, 3, 1))) * 1.7 + .42)) * moss * (.55 + .45 * ao); tone = noise.noise(v.co * .45 + Vector((2, 9, 4))) * .5 + .5
                ca.data[v.index].color = (min(1, .22 + .82 * ao), min(1, ms), tone, max(0, min(1, (v.co.z + .02) / .5)))
            for p in me.polygons: p.use_smooth = slot == 'rock'
            if slot == 'rock': me.set_sharp_from_angle(angle=math.radians(38))
            me.color_attributes.active_color_name = 'Col'; me.color_attributes.render_color_index = 0; me.materials.clear(); me.materials.append(bpy.data.materials.get(slot) or bpy.data.materials.new(slot)); me.name = f'{name}__lod{lod}__{slot}'
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(me.name, me)); n += sum(len(p.vertices) - 2 for p in me.polygons)
        info['tris'].append(n)
        if lod == 1:
            above = [v for v in vs[:-4] if v.z > .02]; info['size'] = [round(max(v[i] for v in above) - min(v[i] for v in above), 2) for i in (0, 2, 1)]; ring = []
            for k in range(8):
                a = k * math.tau / 8; low = [v for v in vs[:-4] if abs(v.z) < .35 and abs((math.atan2(v.y, v.x) - a + math.pi) % math.tau - math.pi) < .45]; rr = max((math.hypot(v.x, v.y) for v in low), default=0); ring.append([round(math.cos(a) * rr, 2), 0, round(-math.sin(a) * rr, 2)])
            info['contact'] = ring; x0, x1 = min(v.x for v in above), max(v.x for v in above); info['collision'] = []
            for b in range(boxes):
                lo, hi = x0 + (x1 - x0) * b / boxes, x0 + (x1 - x0) * (b + 1) / boxes; pts = [v for v in above if lo - .05 <= v.x <= hi + .05]
                if len(pts) < 4: continue
                f = .90; ys = sorted(v.y for v in pts); zs = sorted(v.z for v in pts); ya, yb = ys[int(len(ys) * .04)], ys[int(len(ys) * .96) - 1]; zt = zs[int(len(zs) * .97) - 1]
                info['collision'].append({'c': [round((lo + hi) / 2, 3), round(zt / 2, 3), round(-(ya + yb) / 2, 3)], 'h': [round((hi - lo) / 2 * (f if boxes == 1 else 1), 3), round(zt / 2, 3), round((yb - ya) / 2 * f, 3)], 'yaw': 0})
    for b in parts.values(): b.free()

def pile(specs):
    bm = bmesh.new()
    for (size, seed, m, kw) in specs: join(bm, chunk(size, seed, **kw), m)
    return bm
def g_boulders():
    for i, (s, sd, kw) in enumerate([((1.0, .8, .75), 3, {}), ((1.5, 1.1, .95), 8, dict(cuts=15)), ((.75, .7, .9), 14, dict(cuts=9)), ((1.9, 1.3, .7), 21, dict(strata=.28, cuts=10)), ((2.6, 1.9, 1.7), 27, dict(cuts=18))]):
        emit('boulder_' + 'abcde'[i], {'rock': pile([(s, sd, place(0, 0, s[2] * .52, i), kw)])}, [1500, 420, 90] if i < 4 else [2400, 640, 130])
    for i in range(2):
        r = random.Random(60 + i); emit('scree_' + 'ab'[i], {'rock': pile([((lambda s: ((s * 1.3, s, s * .7), 70 + k + i * 20, place(r.gauss(0, 1.1), r.gauss(0, .8), s * .3, r.random() * 6, r.uniform(-.3, .3)), dict(sub=3, cuts=6)))(r.uniform(.12, .42))) for k in range(16)])}, [1700, 480, 110], moss=.5)
def g_mountain():
    emit('crag_a', {'rock': pile([((2.6, 1.7, 3.4), 101, place(0, 0, 1.6, .2, .10), dict(cuts=20, strata=.7)), ((1.7, 1.5, 2.2), 102, place(2.4, .5, .8, .7, -.12), dict(cuts=14, strata=.6)), ((1.4, 1.2, 1.4), 103, place(-2.4, -.6, .5, 1.1), dict(cuts=12)), ((.9, .8, .7), 104, place(1.2, -1.9, .25, .4), {})])}, [4600, 1300, 260], 3)
    emit('crag_b', {'rock': pile([((1.5, 1.3, 4.6), 111, place(0, 0, 2.4, .3, .06), dict(cuts=20, keep=(.55, .9))), ((1.2, 1.0, 3.2), 112, place(1.5, .6, 1.4, 1.0, -.08), dict(cuts=16)), ((1.1, 1.2, 2.2), 113, place(-1.4, .3, .8, .2, .12), dict(cuts=14)), ((1.1, .9, .8), 114, place(.4, -1.7, .3, .9), {})])}, [4400, 1250, 250], 3)
    emit('ridge_a', {'rock': pile([((1.9, 1.5, 1.6 + .9 * math.sin(k * 1.7) ** 2), 120 + k, place((k - 2.5) * 2.1, math.sin(k * 2.1) * .7, .8, k * .5, .1), dict(cuts=15, strata=.5)) for k in range(6)])}, [6200, 1700, 330], 5)
    emit('ledge_a', {'rock': pile([((3.2 - k * .5, 2.2 - k * .35, .42), 130 + k, place(k * .35, k * .3, .25 + k * .62, k * .2, .05), dict(cuts=9, strata=.22, sub=5)) for k in range(4)])}, [4200, 1200, 240], 2)
def g_coastal():
    emit('sea_stack_a', {'rock': pile([((2.0, 1.8, 4.2), 201, place(0, 0, 2.3, .2, .05), dict(cuts=16, strata=.55)), ((1.7, 1.5, .8), 202, place(.8, .6, .2, .6), dict(strata=.3)), ((1.0, .9, .6), 203, place(-2.2, -.5, .1, .2), {})])}, [4200, 1200, 240], 1)
    emit('cliff_face_a', {'rock': pile([((2.4, 1.6, 3.0 + .8 * math.sin(k * 2.3)), 210 + k, place((k - 2) * 2.7, .3 * math.sin(k * 1.9), 1.7, .15 * k, -.04), dict(cuts=17, strata=.8, keep=(.6, .9))) for k in range(5)] + [((.9, .8, .6), 220 + k, place((k - 2) * 2.2, -2.2 - .4 * (k % 2), .15, k), {}) for k in range(5)])}, [6800, 1900, 360], 5)
    emit('wave_shelf_a', {'rock': pile([((3.4, 2.4, .5), 230, place(0, 0, .12, .1, .03), dict(strata=.2, cuts=8, crack=.16)), ((2.2, 1.6, .42), 231, place(1.5, 1.0, .45, .5, .04), dict(strata=.2, cuts=8, crack=.16)), ((.7, .6, .5), 232, place(-2.2, .8, .3, .4), {})])}, [3400, 950, 190], 2)
    emit('tide_boulders_a', {'rock': pile([((.9 - .08 * k, .7, .55 - .03 * k), 240 + k, place(math.cos(k * 1.3) * (.4 + k * .32), math.sin(k * 1.3) * (.4 + k * .3), .22, k), dict(cuts=5, keep=(.8, .98), rough=.03, sub=4)) for k in range(7)])}, [2400, 680, 150], 2)
def g_arid():
    emit('mesa_a', {'rock': pile([((2.9 - k * .42, 2.2 - k * .3, .75), 300 + k, place(k * .15, -k * .1, .45 + k * 1.05, k * .3), dict(cuts=10, strata=.30, box=.5, crack=.05)) for k in range(4)])}, [4600, 1300, 260], 1, .2)
    a = [((.95, .9, 1.0), 310 + k, place(math.cos(t) * 2.5, 0, math.sin(t) * 2.9 + .1, 0), dict(cuts=8, strata=.3, box=.3, crack=.05)) for k, t in enumerate([0, .38, .76, 1.14, 1.57, 2.0, 2.38, 2.76, 3.14])]; emit('arch_a', {'rock': pile(a)}, [5200, 1450, 290], 1, .2)
    REPORT['arch_a']['collision'] = [{'c': [sx * 2.4, 1.3, 0], 'h': [.75, 1.3, .8], 'yaw': 0} for sx in (-1, 1)] + [{'c': [0, 3.05, 0], 'h': [2.3, .75, .75], 'yaw': 0}]
    emit('hoodoo_a', {'rock': pile([((.8, .75, 1.7), 330, place(0, 0, 1.2), dict(cuts=10, strata=.3)), ((1.15, 1.05, .55), 331, place(.08, 0, 3.0, .4), dict(cuts=8, strata=.25)), ((1.2, 1.0, .5), 332, place(0, .1, .15, .8), dict(strata=.25))])}, [2600, 740, 150], 1, .2)
# --- mineable outcrops: footprint and height stay within the current resource nodes (radius about 1.0, height about 1.2 at scale 1)
def outcrop(kind, i):
    r = random.Random(400 + hash_kind(kind) * 40 + i); sd = 400 + hash_kind(kind) * 40 + i * 7; st = .24 if kind == 'stone' else 0
    lay = [[((.72, .62, .72), (0, 0, .40)), ((.46, .42, .46), (.56, .22, .20)), ((.40, .36, .36), (-.52, -.26, .16)), ((.24, .2, .2), (.1, -.72, .07))], [((.86, .55, .50), (0, 0, .28)), ((.55, .48, .62), (-.25, .18, .52)), ((.36, .34, .34), (.66, -.30, .14))], [((.52, .48, .88), (-.12, .05, .46)), ((.48, .44, .58), (.45, .05, .26)), ((.42, .38, .32), (-.55, .35, .14)), ((.32, .28, .28), (.2, -.6, .1))]][i]
    rock = pile([(s, sd + k, place(*p, r.random() * 6, r.uniform(-.15, .15)), dict(cuts=12, strata=st, sub=5 if k < 2 else 4, rough=.045)) for k, (s, p) in enumerate(lay)]); parts = {'rock': rock}
    if kind != 'stone':
        ore = bmesh.new(); rock.normal_update(); bvh = BVHTree.FromBMesh(rock); seams = {'metal': 4, 'sulfur': 5, 'hqmetal': 5}[kind]
        for s in range(seams):  # each seam is a cluster growing out of the visible surface along one direction
            a = s * math.tau / seams + r.uniform(-.4, .4); el = r.uniform(.25, .95); d0 = Vector((math.cos(a), math.sin(a), el)).normalized(); tang = d0.cross(Z).normalized(); n = {'metal': 11, 'sulfur': 13, 'hqmetal': 12}[kind]
            for k in range(n):
                u = (k / (n - 1) - .5) if kind == 'metal' else r.gauss(0, .30); d = (d0 + tang * u * .95 + Z * (u * .5 if kind == 'metal' else r.gauss(0, .24))).normalized(); o = Vector((0, 0, .32)); hit = bvh.ray_cast(o + d * 3, -d)
                if hit[0] is None or hit[0].z < .06: continue
                p, nn = hit[0], (hit[1] + d * .5 + ru(r) * .25).normalized(); mid = 1 - abs(u) * (1.1 if kind == 'metal' else .8); w = max(.3, mid) * r.uniform(.8, 1.2); q = Z.rotation_difference(nn).to_matrix().to_4x4()
                if kind == 'metal': c = crystal('iron', .18 * w, .135 * w, sd + k + s * 31)
                elif kind == 'sulfur': c = crystal('sulfur', .27 * w, .068 * w, sd + k)
                else: c = crystal('hq', .1, .092 * w, sd + k + s)
                join(ore, c, Matrix.Translation(p - nn * (.02 if kind != 'hqmetal' else .015)) @ q @ Matrix.Rotation(r.random() * 6, 4, 'Z') @ Matrix.Rotation(r.uniform(-.4, .4) if kind == 'hqmetal' else 0, 4, 'X'))
        parts['ore'] = ore
    emit(f'node_{kind}_' + 'abc'[i], parts, [2300, 700, 170] if kind != 'stone' else [1700, 480, 100], 1, .6 if kind == 'stone' else .25)
def hash_kind(k): return ['stone', 'metal', 'sulfur', 'hqmetal'].index(k)
def depleted(kind):
    r = random.Random(900 + hash_kind(kind)); rock = pile([((s * 1.3, s, s * .6), 900 + k, place(r.gauss(0, .45), r.gauss(0, .4), s * .25, r.random() * 6), dict(sub=3, cuts=7)) for k, s in enumerate([.34, .28, .22, .2, .17, .15, .13, .12, .10, .09])]); parts = {'rock': rock}
    if kind != 'stone':
        o = bmesh.new()
        for k in range(6): join(o, crystal({'metal': 'iron', 'sulfur': 'sulfur', 'hqmetal': 'hq'}[kind], .09, .035, k), place(r.gauss(0, .5), r.gauss(0, .5), .03, r.random() * 6, 1.3))
        parts['ore'] = o
    emit(f'node_{kind}_depleted', parts, [700, 240, 60], 1, .3); REPORT[f'node_{kind}_depleted']['collision'] = []
def ore_group(kind):
    for i in range(3): outcrop(kind, i)
    depleted(kind)
os.makedirs(OUT, exist_ok=True)
for g in GROUPS:
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear(); ore_group(g[4:]) if g.startswith('ore_') else globals()['g_' + g]()
    p = os.path.join(OUT, f'{g}.glb'); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    json.dump(REPORT, open(os.path.join(OUT, f'{g}.json'), 'w'), indent=1); print('ROCK', g, {k: (v['tris'], v['size']) for k, v in REPORT.items()}, os.path.getsize(p), flush=True)
