# Tideland world art (v0.19): stations, building pieces and dropped items. Original, procedural; ids, footprints and pivots of the game are kept.
# blender -b --factory-startup -P tools/world-art/build_props.py -- <outDir> <group>[,<group>]      groups: stations building_wood building_stone building_metal items
# Nodes "<asset>__lod<k>__<slot>[__<part>]". <part> marks what the game animates or switches (fan, toggle, bulb, beacon, fire, meter, latch, drum); its pivot is in <group>.json.
# Front of a station is glTF +Z. UV in metres, v along the grain of every board. COLOR_0 = tint x baked occlusion at half range (multiply by 2).
import bpy, bmesh, sys, math, random, os, json
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; os.makedirs(OUT, exist_ok=True); V = Vector; REPORT = {}; pi = math.pi
class Asset:
    def __init__(s, name, lod, seed=1): s.name, s.lod, s.r, s.g, s.piv = name, lod, random.Random(seed), {}, {}
    def _put(s, slot, tmp, M, tint, part, uvfn=None):
        tmp.normal_update(); bm = s.g.get((slot, part))
        if bm is None: bm = s.g[(slot, part)] = bmesh.new(); bm.loops.layers.uv.new('UVMap'); bm.loops.layers.float_color.new('Col')
        uv, col = bm.loops.layers.uv['UVMap'], bm.loops.layers.float_color['Col']; ext = [max(v.co[i] for v in tmp.verts) - min(v.co[i] for v in tmp.verts) for i in range(3)]; lng = max(range(3), key=lambda i: ext[i]); o = (s.r.random() * 3, s.r.random() * 3); j = 1 + s.r.uniform(-.10, .10); vm = {v: bm.verts.new(M @ v.co) for v in tmp.verts}; tc = tint if isinstance(tint, tuple) else (tint,) * 3
        if slot in ('brick', 'plaster') and not uvfn: # one pattern over all pieces of a building: along the wall and up
            q = M.to_3x3(); inv = M.inverted()
            def uvfn(p, f): w = M @ p; m = q @ f.normal; h = math.hypot(m.x, m.y); return (w.x, w.y) if h < .5 else ((w.y * m.x - w.x * m.y) / h, w.z)
        for f in tmp.faces:
            nf = bm.faces.new([vm[v] for v in f.verts]); nf.smooth = True; n = f.normal; ax = max(range(3), key=lambda i: abs(n[i])); a = lng if lng != ax else (ax + 1) % 3; b = 3 - a - ax
            for l, nl in zip(f.loops, nf.loops): p = l.vert.co; nl[uv].uv = uvfn(p, f) if uvfn else (p[b] + o[0], p[a] + o[1]); nl[col] = (tc[0] * j, tc[1] * j, tc[2] * j, 1)
        tmp.free()
    def skip(s, k): return s.lod > k
    def box(s, slot, size, at, rot=(0, 0, 0), k=2, bev=.008, tint=1., part='', warp=0.):
        if s.skip(k): return
        t = bmesh.new(); bmesh.ops.create_cube(t, size=1); [setattr(v, 'co', V((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + V([s.r.uniform(-warp, warp) for _ in range(3)])) for v in t.verts]
        if bev and s.lod == 0: bmesh.ops.bevel(t, geom=t.edges[:], offset=min(bev, min(size) * .3), segments=1, affect='EDGES')
        s._put(slot, t, Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(), tint, part)
    def cyl(s, slot, r, h, at, axis='Z', k=2, seg=14, r2=None, tint=1., part='', caps=True, rot=None):
        if s.skip(k): return
        n = max(5, [seg, int(seg * .6), int(seg * .4)][s.lod]); r2 = r if r2 is None else r2; t = bmesh.new(); bmesh.ops.create_cone(t, cap_ends=caps, segments=n, radius1=r, radius2=r2, depth=h); M = Euler(rot).to_matrix().to_4x4() if rot else {'Z': Matrix(), 'X': Matrix.Rotation(pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(-pi / 2, 4, 'X')}[axis]; ou = s.r.random()
        def uv(p, f):
            if abs(f.normal.z) > .9: return (p.x, p.y)
            c = f.calc_center_median(); ac = math.atan2(c.y, c.x); a = math.atan2(p.y, p.x); a = ac + (a - ac + pi) % (2 * pi) - pi; return (a * max(r, r2) + ou, p.z + ou)
        s._put(slot, t, Matrix.Translation(V(at)) @ M, tint, part, uv)
    def tube(s, slot, pts, r, k=2, seg=8, tint=1., part=''):
        if s.skip(k): return
        for a, b in zip(pts, pts[1:]):
            a, b = V(a), V(b); d = b - a; q = d.to_track_quat('Z', 'Y').to_euler(); s.cyl(slot, r, d.length + r * .6, (a + b) / 2, k=k, seg=seg, tint=tint, part=part, rot=q)
    def blob(s, slot, size, at, rot=(0, 0, 0), k=2, sub=3, sq=.5, noi=.0, f=3., tint=1., part='', flat=None):
        """Superellipsoid: stones, cushions, sacks."""
        if s.skip(k): return
        t = bmesh.new(); bmesh.ops.create_icosphere(t, subdivisions=max(1, sub - s.lod), radius=1); off = V((s.r.random() * 9, s.r.random() * 9, s.r.random() * 9))
        for v in t.verts:
            p = v.co; m = max(abs(p.x), abs(p.y), abs(p.z)); q = p.lerp(p / m, sq); q = q * (1 + noise.fractal(p * f * .5 + off, .7, 2, 3) * noi); v.co = V((q.x * size[0] / 2, q.y * size[1] / 2, q.z * size[2] / 2))
            if flat is not None: v.co.z = max(v.co.z, flat)
        s._put(slot, t, Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(), tint, part)
    def bolts(s, pts, r=.011, axis='Y', slot='steel', tint=.8): [s.cyl(slot, r, .012, p, axis, k=0, seg=6, tint=tint) for p in pts]
    def finish(s, ao=True):
        allbm = bmesh.new()
        for bm in s.g.values(): me = bpy.data.meshes.new('t'); bm.to_mesh(me); allbm.from_mesh(me); bpy.data.meshes.remove(me)
        bmesh.ops.triangulate(allbm, faces=allbm.faces[:]); bvh = BVHTree.FromBMesh(allbm); dirs = [V((math.cos(i * 2.399) * math.sqrt(1 - z * z), math.sin(i * 2.399) * math.sqrt(1 - z * z), z)) for i in range(18) for z in [(i + .5) / 18]]; lo = V([min(v.co[i] for v in allbm.verts) for i in range(3)]); hi = V([max(v.co[i] for v in allbm.verts) for i in range(3)]); tris = 0
        for (slot, part), bm in s.g.items():
            bm.normal_update(); [setattr(e, 'smooth', e.is_manifold and e.calc_face_angle(3) < .62) for e in bm.edges]; col = bm.loops.layers.float_color['Col']
            for f in bm.faces:
                n = f.normal; q = n.to_track_quat('Z', 'Y'); c = f.calc_center_median()
                for l in f.loops:
                    p = l.vert.co.lerp(c, .08) + n * .004; occ = sum(1 for d in dirs if bvh.ray_cast(p, q @ d, .30)[0] is not None) / 18 if ao and s.lod < 2 else .15; g = max(.30, 1 - occ * .85) * (1 if slot not in ('glow', 'fire') else 1); c4 = l[col]; l[col] = (*(min(1, max(0, x * g * .5)) for x in c4[:3]), 1)
            nm = f'{s.name}__lod{s.lod}__{slot}' + (f'__{part}' if part else ''); me = bpy.data.meshes.new(nm); tris += sum(len(f.verts) - 2 for f in bm.faces); bm.to_mesh(me); bm.free(); me.materials.append(bpy.data.materials.get(slot) or bpy.data.materials.new(slot)); ca = me.color_attributes; ca.active_color_name = 'Col'; ca.render_color_index = list(ca.keys()).index('Col'); o = bpy.data.objects.new(nm, me); bpy.context.scene.collection.objects.link(o)
        allbm.free(); R = REPORT.setdefault(s.name, {'triangles': [0, 0, 0]}); R['triangles'][s.lod] = tris
        if s.lod == 0: R['min'] = [round(lo.x, 3), round(lo.z, 3), round(-hi.y, 3)]; R['max'] = [round(hi.x, 3), round(hi.z, 3), round(-lo.y, 3)]; R['slots'] = sorted({k[0] for k in s.g}); R.update({'pivots': {k: [round(p[0], 3), round(p[2], 3), round(-p[1], 3)] for k, p in s.piv.items()}} if s.piv else {})
def boards(a, slot, n, w, h, t, at, vertical=True, gap=.006, tint=1., k=2, warp=.0025, seed=0, vary=.16, plane='XZ'):
    """n boards filling w x h; board length runs along h when vertical. plane XZ = wall, XY = floor/top."""
    r = random.Random(seed); W = [1 + r.uniform(-.28, .28) for _ in range(n)]; T = sum(W); span = w if vertical else h; e = -span / 2
    for i in range(n):
        b = W[i] / T * span; c = e + b / 2; e += b; dt = r.uniform(-.004, .004); L = (h if vertical else w) - r.uniform(0, .008); tt = tint * (1 + r.uniform(-vary, vary)); sz = (b - gap, t, L) if vertical else (L, t, b - gap); of = (c, dt, 0) if vertical else (0, dt, c)
        if plane == 'XY': sz = (sz[0], sz[2], sz[1]); of = (of[0], of[2], of[1])
        a.box(slot, sz, V(at) + V(of), k=k, tint=tt, warp=warp if a.lod == 0 else 0)

# ===================================================== stations (front = Blender -Y) =====================================================
def st_storage(a):
    w, d, h = 1.3, .85, .75
    for sy in (-1, 1): boards(a, 'wood', 4, w - .10, .56, .028, (0, sy * (d / 2 - .035), .35), False, seed=3 + sy)
    for sx in (-1, 1):
        a_ = [a.box('wood', (.028, d - .10, .56 / 4 - .006), (sx * (w / 2 - .035), 0, .14 + i * .14), tint=.9 + .05 * (i % 3), warp=.002) for i in range(4)]
        for sy in (-1, 1): a.box('wood', (.075, .075, .64), (sx * (w / 2 - .045), sy * (d / 2 - .045), .33), tint=.72)
        a.box('wood', (.09, d - .06, .05), (sx * .42, 0, .025), tint=.6)
    a.box('wood', (w - .1, d - .1, .02), (0, 0, .07), k=1, tint=.6); boards(a, 'wood', 5, w, d, .038, (0, 0, .665), False, plane='XY', seed=9, tint=1.05)
    for sx in (-1, 1):
        x = sx * .43; a.box('wood', (.085, d - .02, .03), (x, 0, .70), tint=.8); a.box('steel', (.045, d + .004, .006), (x, 0, .718), k=1, bev=.002); [a.box('steel', (.045, .006, .60), (x, sy * (d / 2 - .017), .36), k=1, bev=.002) for sy in (-1, 1)]; a.bolts([(x, -d / 2 + .012, z) for z in (.12, .30, .48, .60)]); a.cyl('steel', .016, .10, (x, d / 2 - .012, .665), 'X', k=1, seg=8)
    a.box('steel', (.10, .010, .15), (0, -d / 2 + .012, .60), k=1, bev=.003); a.cyl('steel', .022, .028, (0, -d / 2 + .004, .575), 'Y', k=0, seg=10, tint=.6)
    for sx in (-1, 1): a.tube('canvas', [(sx * (w / 2 - .018), -.13, .42), (sx * (w / 2 - .008), -.08, .35), (sx * (w / 2 - .008), .08, .35), (sx * (w / 2 - .018), .13, .42)], .012, k=0, seg=6, tint=(.75, .62, .42))
def st_loot(a):
    w, d, h = 1.0, .8, .8
    for sy in (-1, 1): boards(a, 'planks', 5, w - .02, .70, .022, (0, sy * (d / 2 - .03), .40), False, gap=.016, seed=20 + sy, tint=.95, warp=.004)
    for sx in (-1, 1):
        for i in range(5): a.box('planks', (.022, d - .07, .125), (sx * (w / 2 - .02), 0, .12 + i * .14), tint=.85 + .07 * (i % 3), warp=.004)
        for sy in (-1, 1): a.box('planks', (.07, .02, .74), (sx * (w / 2 - .045), sy * (d / 2 - .012), .40), tint=.75)
        a.box('planks', (.95, .02, .07), (0, -d / 2 + .012, .40), (0, sx * .62, 0), k=1, tint=.78) if sx > 0 else None
    boards(a, 'planks', 5, w, d, .024, (0, 0, .765), True, gap=.012, plane='XY', seed=31, warp=.004); [a.box('planks', (w - .02, .07, .02), (0, y, .788), k=1, tint=.75) for y in (-.28, .28)]; [a.box('planks', (.09, d, .05), (x, 0, .025), tint=.6) for x in (-.36, .36)]
    a.bolts([(sx * .455, -d / 2, z) for sx in (-1, 1) for z in (.12, .40, .68)], .007, tint=.5); a.tube('canvas', [(-.18, -d / 2, .60), (-.12, -d / 2 - .012, .53), (.12, -d / 2 - .012, .53), (.18, -d / 2, .60)], .011, k=0, seg=6, tint=(.8, .66, .45)); a.box('hide', (.20, .003, .13), (.24, -d / 2 + .0005, .27), k=1, bev=0, tint=(.95, .60, .10))
def st_secureCache(a):
    w, d, h = 1.15, .9, .86; a.box('steel', (w - .08, d - .08, .56), (0, 0, .33), bev=.03, tint=(.80, .92, .82)); a.box('steel', (w - .02, d - .02, .20), (0, 0, .735), bev=.035, tint=(.72, .85, .76)); a.box('steel', (w - .10, d - .10, .02), (0, 0, .62), k=1, tint=.35)
    for x in (-.40, -.13, .13, .40): a.box('steel', (.045, d - .03, .52), (x, 0, .33), k=1, bev=.012, tint=(.70, .80, .72)); a.box('steel', (.045, d - .10, .022), (x, 0, .842), k=1, bev=.008, tint=(.62, .72, .65))
    for sx in (-1, 1):
        for sy in (-1, 1): a.box('steel', (.10, .10, .10), (sx * (w / 2 - .05), sy * (d / 2 - .05), .07), k=1, bev=.02, tint=.55); a.box('steel', (.085, .085, .06), (sx * (w / 2 - .045), sy * (d / 2 - .045), .815), k=1, bev=.02, tint=.55)
        a.box('steel', (.10, .035, .17), (sx * .40, -d / 2 + .02, .62), k=1, bev=.01, tint=.9); a.tube('steel', [(sx * (w / 2 - .03), -.12, .44), (sx * (w / 2 - .004), -.10, .44), (sx * (w / 2 - .004), .10, .44), (sx * (w / 2 - .03), .12, .44)], .011, k=0, seg=8, tint=.5)
    a.piv['latch'] = (0, -d / 2 + .02, .50); a.box('steel', (.26, .03, .26), (0, -d / 2 + .03, .50), k=1, bev=.012, tint=.6); a.cyl('steel', .075, .018, (0, -d / 2 + .010, .50), 'Y', k=1, seg=18, part='latch', tint=1.1); [a.box('steel', (.17, .012, .020), (0, -d / 2 + .004, .50), (0, r, 0), k=0, part='latch', bev=.004, tint=1.2) for r in (.5, 2.07)]; a.box('glow', (.05, .006, .014), (.30, -d / 2 + .036, .72), k=1, bev=0, part='meter', tint=(.9, .35, .15)); a.box('hide', (.34, .003, .05), (-.24, -d / 2 + .006, .735), k=0, bev=0, tint=(.95, .60, .10))
def st_deathbag(a):
    a.blob('canvas', (1.10, .66, .52), (0, 0, .25), sq=.42, noi=.10, sub=4, f=4, tint=(.50, .54, .40), flat=-.25); a.blob('canvas', (.42, .22, .30), (.10, -.31, .23), sq=.6, noi=.08, tint=(.44, .47, .35), k=1); a.box('leather', (.44, .015, .05), (.10, -.415, .335), k=0, tint=.9); a.box('leather', (.80, .02, .016), (0, -.01, .513), k=1, tint=.6)
    for x in (-.30, .30): pts = [(x, -.335 * math.cos(t) - .0, .255 + .268 * math.sin(t)) for t in [i / 8 * pi for i in range(9)]]; [a.box('leather', (.05, .012, (V(q) - V(p)).length + .015), (V(p) + V(q)) / 2, (V(q) - V(p)).to_track_quat('Z', 'X').to_euler() if False else (math.atan2(-(q[1] - p[1]), q[2] - p[2]), 0, 0), k=1, bev=.002, tint=1.1) for p, q in zip(pts, pts[1:])]; a.box('steel', (.066, .012, .05), (x, -.352, .27), k=0, tint=1.1)
    a.tube('leather', [(-.16, -.16, .47), (-.11, -.10, .545), (.11, -.10, .545), (.16, -.16, .47)], .015, k=1, seg=8, tint=.9); a.cyl('canvas', .075, .60, (0, .20, .49), 'X', k=1, seg=14, tint=(.62, .34, .24)); [a.cyl('leather', .079, .03, (x, .20, .49), 'X', k=0, seg=14) for x in (-.18, .18)]
def st_furnace(a):
    r = a.r; a.cyl('concrete', .55, .10, (0, 0, .05), seg=20, r2=.53, tint=.9)
    for c in range(7):
        R = .515 - c * .018; n = 14 if a.lod == 0 else 10
        if a.lod == 2: a.cyl('stone', R + .01, .165, (0, 0, .18 + c * .16), seg=20, r2=R - .01, tint=.9); continue
        for i in range(n):
            t = (i + .5 * (c % 2)) / n * 2 * pi; x, y = math.sin(t), -math.cos(t)
            if y < -.86 and 1 <= c <= 3: continue
            soot = .55 if y < -.6 and c in (4, 5) else 1; a.box('stone', (2 * pi * R / n - .012, .13 + r.uniform(-.01, .02), .148), (x * (R - .045), y * (R - .045), .18 + c * .16), (0, 0, t), bev=.018, warp=.006 if a.lod == 0 else 0, tint=r.uniform(.78, 1.12) * soot)
    a.cyl('concrete', .40, 1.12, (0, 0, .66), seg=16, r2=.33, k=1, tint=.35); a.box('steel', (.50, .07, .56), (0, -.475, .49), bev=.012, tint=.75); a.box('steel', (.34, .03, .30), (0, -.52, .55), k=1, bev=.01, tint=.5, part='door'); a.piv['door'] = (-.17, -.52, .55); a.box('fire', (.27, .012, .035), (0, -.538, .60), k=1, bev=0, part='fire'); a.box('fire', (.27, .012, .035), (0, -.538, .53), k=1, bev=0, part='fire'); a.box('fire', (.36, .02, .07), (0, -.512, .29), bev=0, part='fire'); [a.box('steel', (.018, .02, .075), (x, -.522, .29), k=0, tint=.6) for x in (-.13, -.045, .045, .13)]; [a.cyl('steel', .014, .07, (-.185, -.535, z), k=0, seg=8) for z in (.44, .66)]; a.tube('steel', [(.12, -.54, .50), (.13, -.57, .52), (.13, -.57, .60), (.12, -.54, .62)], .009, k=0, seg=6)
    a.cyl('steel', .345, .05, (0, 0, 1.285), seg=18, tint=.7); a.cyl('steel', .20, .10, (0, 0, 1.33), seg=16, r2=.13, k=1, tint=.8); a.cyl('rust', .105, .36, (.0, .0, 1.36), seg=14, tint=.9); a.cyl('rust', .122, .03, (0, 0, 1.485), seg=14, k=1, tint=.7); a.tube('rust', [(.40, .20, .22), (.51, .10, .22), (.51, -.02, .40), (.42, .02, .52)], .032, k=1, seg=10); [a.cyl('steel', R, .022, (0, 0, z), seg=22, k=1, tint=.55, caps=False) for R, z in ((.507, .34), (.452, .98))]
def bench(a, frame, tint=1.):
    for sx in (-1, 1):
        for sy in (-1, 1): a.box(frame, (.095, .095, .87), (sx * .80, sy * .30, .435), tint=.78 * tint, bev=.012)
        a.box(frame, (.06, .52, .09), (sx * .80, 0, .20), tint=.7 * tint); a.box(frame, (.06, .52, .09), (sx * .80, 0, .80), tint=.7 * tint, k=1)
    [a.box(frame, (1.5, .045, .10), (0, sy * .31, .815), tint=.8 * tint) for sy in (-1, 1)]; boards(a, 'wood', 3, 1.62, .54, .028, (0, 0, .26), False, plane='XY', seed=5, tint=.8)
def vice(a, x, y, ZT=.95): a.box('steel', (.12, .14, .06), (x, y, ZT + .03), k=1, tint=.6); a.box('steel', (.14, .06, .10), (x, y - .02, ZT + .10), k=1, tint=.8); a.box('steel', (.14, .04, .10), (x, y - .11, ZT + .10), k=1, tint=.8); a.cyl('steel', .014, .20, (x, y - .16, ZT + .075), 'Y', k=1, seg=8); a.cyl('steel', .008, .15, (x, y - .25, ZT + .075), 'X', k=0, seg=6)
def st_workbench1(a):
    bench(a, 'wood'); boards(a, 'wood', 5, 1.8, .8, .07, (0, 0, .915), False, plane='XY', seed=8, tint=1.1, warp=.004); vice(a, -.62, -.22); a.box('wood', (.30, .22, .13), (.55, .18, 1.015), k=1, tint=.7); a.box('wood', (.26, .18, .02), (.55, .18, 1.075), k=0, tint=.3)
    a.cyl('wood', .016, .30, (.12, -.12, .967), 'X', k=0, seg=8, tint=1.2); a.box('steel', (.05, .12, .045), (.28, -.12, .975), k=0, tint=.8); a.box('steel', (.34, .002, .09), (-.08, .16, .953), (pi / 2, 0, .3), k=0, tint=1.2, bev=0); a.box('wood', (.11, .025, .10), (-.29, .10, .965), (pi / 2, 0, .3), k=0, tint=1.2); a.box('wood', (.42, .30, .22), (-.35, 0, .39), k=1, tint=.85); a.blob('canvas', (.36, .30, .20), (.32, 0, .37), k=1, sq=.3, noi=.1, tint=(.8, .7, .5)); a.bolts([(sx * .80, -.35, z) for sx in (-1, 1) for z in (.20, .80)], .012)
def st_workbench2(a):
    bench(a, 'wood', .9); boards(a, 'wood', 4, 1.78, .78, .06, (0, 0, .905), False, plane='XY', seed=18, tint=1.); a.box('steel', (.82, .80, .012), (.45, 0, .944), bev=.003, tint=.95); a.box('steel', (.82, .012, .07), (.45, -.396, .912), k=1, bev=.003, tint=.85); vice(a, -.66, -.22)
    a.box('paint', (.42, .56, .50), (.50, 0, .52), bev=.012, tint=1.1)
    for i in range(3): a.box('paint', (.38, .02, .14), (.50, -.288, .36 + i * .155), k=1, tint=1.3); a.box('steel', (.12, .02, .014), (.50, -.306, .39 + i * .155), k=0)
    a.box('steel', (.22, .16, .10), (.12, .20, .99), k=1, tint=.55); a.cyl('steel', .06, .22, (.12, .20, 1.10), 'X', k=1, seg=14, tint=.7); [a.cyl('stone', .075, .03, (.12 + s * .15, .20, 1.10), 'X', k=1, seg=18, tint=1.3) for s in (-1, 1)]; [a.box('steel', (.045, .15, .008), (.12 + s * .15, .17, 1.185), k=0, tint=.8) for s in (-1, 1)]; a.box('steel', (.30, .22, .13), (.62, .22, 1.01), k=1, tint=(.9, .5, .35)); a.tube('steel', [(.52, .22, 1.075), (.54, .22, 1.12), (.70, .22, 1.12), (.72, .22, 1.075)], .008, k=0, seg=6); a.cyl('steel', .035, .11, (-.25, .22, 1.0), k=0, seg=12, tint=.8); [a.cyl('steel', .006, .20, (-.25 + dx, .22, 1.06), k=0, seg=5, rot=(dx * 5, dx * 8, 0)) for dx in (-.015, .012, .02)]
def st_workbench3(a):
    bench(a, 'steel', .8); a.box('steel', (1.8, .8, .05), (0, 0, .925), bev=.008, tint=1.); a.box('steel', (1.8, .02, .10), (0, .39, .99), k=1, tint=.8)
    a.box('steel', (.92, .20, .07), (-.36, .12, .985), bev=.01, tint=.62); a.box('paint', (.20, .20, .18), (-.72, .12, 1.10), bev=.015, tint=1.3); a.cyl('steel', .062, .07, (-.585, .12, 1.10), 'X', k=1, seg=16, tint=1.1); a.cyl('steel', .012, .42, (-.35, .12, 1.10), 'X', k=0, seg=8, tint=1.3); a.box('steel', (.09, .12, .14), (-.02, .12, 1.08), k=1, tint=.8); a.cyl('steel', .022, .10, (-.10, .12, 1.10), 'X', k=0, seg=10); a.box('steel', (.13, .16, .05), (-.36, .05, 1.045), k=1, tint=.8); a.cyl('steel', .045, .012, (-.36, -.05, 1.045), 'Y', k=0, seg=14)
    a.box('paint', (.34, .14, .24), (.60, .27, 1.075), (0, 0, 0), bev=.012, tint=1.); a.box('glow', (.14, .006, .07), (.54, .198, 1.12), k=1, bev=0, part='meter', tint=(.35, .9, .7)); [a.cyl('steel', .014, .02, (.66 + dx, .195, 1.04), 'Y', k=0, seg=10, tint=.5) for dx in (-.04, .02, .07)]; a.tube('plastic', [(.72, .30, .97), (.80, .34, .80), (.80, .34, .30)], .010, k=0, seg=6); a.box('paint', (.62, .54, .46), (-.42, 0, .52), bev=.012, tint=.9); [a.box('paint', (.28, .02, .40), (-.42 + s * .15, -.278, .52), k=1, tint=1.15) for s in (-1, 1)]; [a.box('steel', (.014, .02, .12), (-.42 + s * .035, -.296, .55), k=0) for s in (-1, 1)]; a.box('steel', (.44, .40, .26), (.38, 0, .41), k=1, tint=.7); a.cyl('rust', .10, .34, (.70, .05, .45), k=1, seg=14); vice(a, .30, -.22)
def st_campfire(a):
    r = a.r; a.cyl('concrete', .36, .035, (0, 0, .017), seg=16, r2=.30, tint=.30)
    for i in range(11): t = i / 11 * 2 * pi; z = r.uniform(.15, .21); a.blob('stone', (r.uniform(.19, .25), r.uniform(.15, .20), z), (math.cos(t) * .40, math.sin(t) * .40, z * .38), (0, 0, t + pi / 2), sub=2 if a.lod else 3, sq=.45, noi=.22, tint=r.uniform(.7, 1.1) * .95)
    for i in range(6): t = i / 6 * 2 * pi + .2; a.tube('bark', [(math.cos(t) * .27, math.sin(t) * .27, .035), (-math.cos(t) * .035, -math.sin(t) * .035, .27 + .01 * i)], .030 - .002 * (i % 3), seg=8, tint=.62)
    for i in range(3): t = i * 1.1; a.tube('bark', [(math.cos(t) * .24, math.sin(t) * .24, .05), (-math.cos(t) * .24, -math.sin(t) * .24, .055)], .034, k=1, seg=8, tint=.38)
    [a.blob('fire', (.08, .07, .04), (math.cos(i * 2.4) * .04 * i ** .7, math.sin(i * 2.4) * .04 * i ** .7, .055), k=1, sub=2, noi=.2, part='fire') for i in range(7)]
def st_bedroll(a):
    L, w = 1.9, .85; a.blob('canvas', (w, L, .10), (0, 0, .05), sq=.86, noi=.03, sub=4, tint=(.42, .46, .34), flat=-.05)
    for i in range(7): a.blob('canvas', (w - .05, .215, .10), (0, -.82 + i * .205, .088), sq=.66, noi=.05, sub=3, tint=(.54 + .03 * (i % 2), .33, .24), k=1)
    a.blob('canvas', (w - .02, .16, .12), (0, .575, .095), sq=.6, noi=.06, sub=3, tint=(.72, .66, .52), k=1); a.blob('canvas', (.62, .26, .15), (0, .78, .125), sq=.55, noi=.10, sub=4, tint=(.70, .64, .50)); [a.box('leather', (.035, .02, .11), (x, -.945, .055), k=0) for x in (-.26, .26)]
def st_recycler(a):
    w, d = 2.05, 1.35
    for sy in (-1, 1): a.box('steel', (w - .02, .10, .12), (0, sy * .52, .06), tint=.6); [a.box('steel', (.09, .09, .62), (x, sy * .50, .42), tint=.65) for x in (-.88, -.02, .88)]; a.box('steel', (1.86, .07, .07), (0, sy * .50, .72), tint=.65)
    a.box('paint', (.98, .92, .50), (-.44, 0, .52), bev=.02, tint=1.15); zt = 1.42
    for sx, sy, W in ((-1, 0, .86), (1, 0, .86), (0, -1, .92), (0, 1, .92)): a.box('sheet', (W, .02, .56) if sy else (.02, W, .56), (-.44 + sx * .445, sy * .42, 1.12), (sy * .30 * -1 * -1 if sy else 0, sx * .30 if sx else 0, 0) if False else ((-sy * .28, sx * .28, 0)), tint=1.3, bev=.004)
    a.box('steel', (1.04, .98, .04), (-.44, 0, .80), k=1, tint=.55); a.piv['drum'] = (-.44, 0, .90)
    for s in (-1, 1):
        a.cyl('steel', .085, .82, (-.44, s * .13, .90), 'X', k=1, seg=14, part='drum' if s < 0 else 'drum2', tint=.6)
        if a.lod == 0: [a.box('steel', (.035, .24, .05), (-.80 + i * .09, s * .13, .90), (i * .7, 0, 0), k=0, part='drum' if s < 0 else 'drum2', bev=.004, tint=.9) for i in range(9)]
    a.piv['drum2'] = (-.44, .13, .90); a.piv['drum'] = (-.44, -.13, .90); a.box('steel', (.52, .46, .06), (.50, 0, .76), tint=.6); a.cyl('paint', .19, .50, (.50, .10, .97), 'X', seg=18, tint=(1.2, .75, .35)); [a.cyl('steel', .20, .022, (.30 + i * .08, .10, .97), 'X', k=0, seg=18, tint=.7) for i in range(6)]; a.box('steel', (.18, .14, .10), (.50, -.09, 1.02), k=1, tint=.8); a.cyl('steel', .15, .06, (.12, .10, .97), 'X', k=1, seg=18, tint=.55); a.box('plastic', (.05, .018, .62), (.12, -.02, .93), (.9, 0, 0), k=1)
    a.box('steel', (.66, .58, .04), (.52, -.12, .34), (0, .30, 0), tint=1.); [a.box('steel', (.66, .02, .14), (.52, -.12 + s * .29, .39), (0, .30, 0), k=1, tint=.85) for s in (-1, 1)]; a.box('rust', (.46, .70, .26), (.74, -.10, .14), k=1, tint=.9, bev=.01); a.box('steel', (.30, .10, .40), (-.02 + .06, -.56, 1.0), bev=.01, tint=.7); a.box('steel', (.08, .06, .40), (.04, -.52, .66), k=1, tint=.6); a.box('glow', (.05, .008, .05), (.10, -.614, 1.12), k=1, bev=0, part='meter', tint=(.4, .95, .5)); a.cyl('paint', .026, .03, (-.03, -.62, 1.12), 'Y', k=0, seg=12, tint=(2, .35, .3)); a.box('steel', (.16, .012, .10), (.04, -.612, .96), k=0, tint=1.2); a.box('hide', (.60, .004, .10), (-.44, -.463, .60), k=1, bev=0, tint=(.95, .60, .10)); a.tube('plastic', [(.04, -.52, .62), (.20, -.45, .60), (.42, -.12, .80)], .014, k=0, seg=6); a.bolts([(x, -.466, z) for x in (-.88, -.60, -.28, 0) for z in (.32, .73)])
def st_generator(a):
    w, d, h = .9, .62, .82
    for sy in (-1, 1): a.tube('steel', [(-.42, sy * .27, .03), (-.42, sy * .27, .74), (-.36, sy * .27, .795), (.36, sy * .27, .795), (.42, sy * .27, .74), (.42, sy * .27, .03), (-.42, sy * .27, .03)], .019, seg=10, tint=.55)
    for x, z in ((-.42, .03), (.42, .03), (-.30, .795), (.30, .795), (-.42, .40), (.42, .40)): a.tube('steel', [(x, -.27, z), (x, .27, z)], .017, k=1, seg=8, tint=.55)
    a.box('steel', (.74, .46, .03), (0, 0, .09), k=1, tint=.7); a.box('steel', (.28, .30, .30), (-.18, .01, .27), bev=.03, tint=.75); [a.box('steel', (.24, .34, .012), (-.18, .01, .44 + i * .024), k=0, bev=.003, tint=.9) for i in range(6)]; a.box('steel', (.18, .24, .15), (-.18, .01, .50), k=1, tint=.6); a.cyl('paint', .155, .34, (.18, .01, .29), 'X', seg=18, tint=(1.4, .6, .3)); a.cyl('steel', .16, .03, (.36, .01, .29), 'X', k=1, seg=18, tint=.7); a.box('paint', (.62, .42, .13), (0, 0, .70), bev=.04, tint=(1.5, .62, .3)); a.cyl('steel', .035, .035, (-.12, 0, .775), k=0, seg=12, tint=.5)
    a.piv['fan'] = (-.355, .01, .29); a.cyl('steel', .15, .05, (-.345, .01, .29), 'X', k=1, seg=18, tint=.5); [a.box('steel', (.012, .025, .24), (-.374, .01, .29), (i * pi / 3, 0, 0), k=0, part='fan', bev=.002, tint=1.1) for i in range(3)]; a.box('steel', (.28, .035, .20), (.20, -.255, .50), bev=.008, tint=.6); a.box('glow', (.075, .006, .04), (.12, -.275, .55), k=1, bev=0, part='meter', tint=(.4, .95, .6)); [a.cyl('plastic', .025, .015, (.20 + i * .065, -.276, .47), 'Y', k=0, seg=12) for i in range(2)]; a.tube('rust', [(-.18, .16, .52), (-.18, .24, .50), (.02, .25, .50)], .020, k=1, seg=8); a.cyl('rust', .050, .22, (.10, .245, .50), 'X', k=1, seg=12); a.bolts([(-.02 + x, -.276, z) for x in (.10, .34) for z in (.42, .58)], .008)
def st_powerSwitch(a):
    a.box('concrete', (.34, .24, .07), (0, 0, .035), bev=.012); a.box('wood', (.10, .07, .66), (0, .055, .37), tint=.8); a.box('wood', (.27, .03, .46), (0, .01, .48), tint=1.); a.box('steel', (.19, .075, .28), (0, -.04, .50), bev=.012, tint=.85); a.box('steel', (.21, .012, .30), (0, -.082, .50), k=1, bev=.006, tint=.7); a.piv['toggle'] = (0, -.09, .47); a.box('steel', (.028, .022, .13), (0, -.100, .53), part='toggle', bev=.004, tint=1.2); a.cyl('paint', .022, .022, (0, -.108, .60), 'Y', k=1, seg=12, part='toggle', tint=(2, .4, .3)); a.box('glow', (.022, .006, .022), (.065, -.091, .60), k=1, bev=0, part='meter', tint=(.4, .95, .6)); a.box('hide', (.10, .003, .03), (0, -.090, .40), k=0, bev=0, tint=(.95, .60, .10)); a.tube('steel', [(.05, -.03, .36), (.05, -.03, .12), (.05, -.01, .05)], .011, k=1, seg=8, tint=.6); [a.cyl('hide', .022, .05, (x, -.005, .705), k=0, seg=10, tint=1.1) for x in (-.09, .09)]; a.tube('plastic', [(-.09, -.005, .715), (0, -.02, .67), (.09, -.005, .715)], .005, k=0, seg=5)
def st_lamp(a):
    a.cyl('concrete', .138, .09, (0, 0, .045), seg=16, r2=.125); a.cyl('steel', .075, .03, (0, 0, .105), k=1, seg=12, tint=.6); a.cyl('steel', .032, 1.28, (0, 0, .74), seg=12, r2=.026, tint=.75); a.cyl('steel', .062, .06, (0, 0, 1.40), seg=14, tint=.6); a.cyl('steel', .10, .02, (0, 0, 1.43), seg=16, tint=.8); a.cyl('glass', .068, .20, (0, 0, 1.54), k=1, seg=14, r2=.060, part='bulb'); a.cyl('glow', .034, .13, (0, 0, 1.525), seg=10, part='bulb', tint=(1, .82, .5)); [a.tube('steel', [(math.cos(t) * .088, math.sin(t) * .088, 1.44), (math.cos(t) * .088, math.sin(t) * .088, 1.66)], .005, k=1, seg=5, tint=.7) for t in [i / 6 * 2 * pi for i in range(6)]]; [a.cyl('steel', .092, .010, (0, 0, z), k=0, seg=16, caps=False, tint=.7) for z in (1.50, 1.58)]; a.cyl('paint', .135, .10, (0, 0, 1.71), seg=18, r2=.055, tint=1.2); a.cyl('steel', .03, .04, (0, 0, 1.775), k=1, seg=10, tint=.7); a.box('steel', (.09, .06, .13), (0, -.045, .42), k=1, tint=.8); a.tube('plastic', [(0, -.045, .36), (.035, -.05, .15), (.10, -.07, .095)], .008, k=0, seg=6)
def st_homesteadCore(a):
    a.box('concrete', (.80, .80, .14), (0, 0, .07), bev=.02); a.box('steel', (.52, .52, .05), (0, 0, .165), k=1, tint=.6); [a.cyl('steel', .016, .035, (x, y, .20), k=0, seg=6) for x in (-.21, .21) for y in (-.21, .21)]; a.cyl('steel', .062, 1.24, (0, 0, .80), seg=14, r2=.042, tint=.8); [a.box('steel', (.012, .16, .22), (math.cos(t) * .10, math.sin(t) * .10, .28), (0, 0, t + pi / 2), k=1, tint=.6) for t in (pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4)]
    a.box('steel', (.34, .16, .40), (0, -.12, .62), bev=.015, tint=(.75, .9, .8)); a.box('steel', (.29, .012, .34), (0, -.205, .62), k=1, bev=.006, tint=(.85, 1., .9)); a.box('glow', (.12, .006, .05), (-.05, -.213, .72), k=1, bev=0, part='meter', tint=(.35, .9, .7)); a.box('hide', (.16, .004, .10), (0, -.213, .57), k=0, bev=0, tint=(.95, .60, .10)); a.box('steel', (.40, .30, .018), (0, -.14, 1.10), (.55, 0, 0), tint=.45); a.box('glass', (.37, .27, .006), (0, -.147, 1.112), (.55, 0, 0), k=1, bev=0, tint=(.25, .35, .6)); a.tube('steel', [(0, 0, 1.0), (0, -.10, 1.08)], .014, k=1, seg=6)
    a.piv['beacon'] = (0, 0, 1.60); a.cyl('steel', .10, .03, (0, 0, 1.44), seg=16, tint=.7); a.cyl('glow', .070, .20, (0, 0, 1.56), seg=14, r2=.062, part='beacon', tint=(.35, .95, .72)); [a.tube('steel', [(math.cos(t) * .088, math.sin(t) * .088, 1.45), (math.cos(t) * .088, math.sin(t) * .088, 1.68)], .006, k=1, seg=5) for t in [i / 5 * 2 * pi for i in range(5)]]; a.cyl('steel', .105, .06, (0, 0, 1.70), seg=16, r2=.05, tint=.8); a.cyl('steel', .006, .09, (0, 0, 1.755), k=0, seg=6); a.box('canvas', (.26, .008, .17), (.17, 0, 1.28), k=1, bev=0, tint=(.85, .35, .22)); a.cyl('steel', .010, .30, (.16, 0, 1.37), 'X', k=1, seg=6)

# ===================================================== building pieces (origins and envelopes of StructureRenderer) =====================================================
S, H, T, F, DW, DH = 3., 2.8, .16, .48, 1.05, 2.15
def wall_boards(a, slot, cx, w, z0, h, n, seed, t=.045, tint=1.): boards(a, slot, n, w, h, t, (cx, 0, z0 + h / 2), True, seed=seed, tint=tint, warp=.003, vary=.2)
def bw(a, piece):
    side = (S - DW) / 2; n3 = lambda n: [n, n, max(2, n // 3)][a.lod]
    if piece == 'foundation':
        a.box('stone', (S - .12, S - .12, .24), (0, 0, .12), bev=.03, tint=.8); [a.box('stone', (.42, .42, .33), (x, y, .165), bev=.04, tint=.95, warp=.01) for x in (-1.27, 1.27) for y in (-1.27, 1.27)]
        for s in (-1, 1): a.box('planks', (S, .13, .17), (0, s * (S / 2 - .065), F - .165), tint=.75); a.box('planks', (.13, S - .26, .17), (s * (S / 2 - .065), 0, F - .165), tint=.7)
        boards(a, 'planks', n3(12), S, S, .08, (0, 0, F - .04), True, plane='XY', seed=41); a.bolts([(x, s * S / 2, F - .165) for x in (-1.2, 0, 1.2) for s in (-1, 1)], .018)
    elif piece == 'wall':
        wall_boards(a, 'planks', 0, S - .2, .06, H - .12, n3(14), 42); [a.box('planks', (.15, T, H), (s * (S / 2 - .075), 0, H / 2), tint=.68) for s in (-1, 1)]; [a.box('planks', (S - .30, T - .01, .14), (0, 0, z), tint=.72) for z in (.07, H - .07)]; a.box('planks', (S - .3, .045, .12), (0, .048, H * .5), k=1, tint=.7); [a.box('planks', (.10, .042, 1.72), (s * .70, .048, H * .5 + s2 * .62), (0, s * s2 * 1.02, 0), k=1, tint=.66) for s, s2 in ((-1, 1), (1, -1))]; a.bolts([(x, -.026, z) for z in (.32, H - .32) for x in (-1.1, -.55, 0, .55, 1.1)], .009)
    elif piece == 'doorway':
        for s in (-1, 1): wall_boards(a, 'planks', s * (DW / 2 + side / 2), side - .2, .06, H - .12, n3(5), 44 + s); a.box('planks', (.15, T, H), (s * (S / 2 - .075), 0, H / 2), tint=.68); a.box('planks', (.13, T + .02, H - .14), (s * (DW / 2 + .065), 0, H / 2 - .07), tint=.62); [a.box('planks', (side - .27, T - .01, .14), (s * (DW / 2 + side / 2), 0, z), tint=.72) for z in (.07,)]
        a.box('planks', (S - .30, T - .01, .14), (0, 0, H - .07), tint=.72); a.box('planks', (DW + .30, T + .025, .15), (0, 0, DH + .075), tint=.62); boards(a, 'planks', n3(5), DW, H - DH - .29, .045, (0, 0, (DH + .15 + H - .14) / 2), True, seed=47); a.bolts([(s * (DW / 2 + .065), -.092, z) for s in (-1, 1) for z in (.3, 1.1, 1.9)], .013)
    elif piece == 'door':
        boards(a, 'planks', n3(6), DW - .03, DH - .05, .05, (DW / 2, 0, DH / 2), True, seed=48, tint=.95); [a.box('planks', (DW - .08, .035, .13), (DW / 2, s * .042, z), k=1, tint=.7) for s in (1,) for z in (.30, DH / 2, DH - .30)]; [a.box('planks', (.10, .033, 1.05), (DW / 2, .042, z), (0, .85 * q, 0), k=1, tint=.66) for z, q in ((.68, 1), (DH - .70, 1))]
        for z in (.32, DH - .32): a.box('steel', (.74, .008, .055), (.41, -.031, z), k=1, bev=.002, tint=.7); a.cyl('steel', .018, .10, (.025, -.03, z), k=0, seg=8, tint=.7); a.bolts([(x, -.036, z) for x in (.15, .40, .70)], .010)
        a.box('steel', (.07, .010, .22), (DW - .12, -.030, DH * .49), k=1, tint=.8); a.tube('steel', [(DW - .12, -.035, DH * .49 - .07), (DW - .12, -.075, DH * .49 - .05), (DW - .12, -.075, DH * .49 + .05), (DW - .12, -.035, DH * .49 + .07)], .010, k=1, seg=8)
    else:
        boards(a, 'planks', n3(12), S, S, .06, (0, 0, T - .03), True, plane='XY', seed=49 if piece == 'floor' else 50, tint=1. if piece == 'floor' else .85); [a.box('planks', (.12, S, .13), (x, 0, .035), tint=.66) for x in (-1.40, -.47, .47, 1.40)]; [a.box('planks', (S, .10, .13), (0, s * (S / 2 - .05), .035), k=1, tint=.62) for s in (-1, 1)]
        if piece == 'roof': [a.box('canvas', (S - .01, 1.04, .010), (0, (i - 1) * .98, T + .008 + .004 * i), bev=0, tint=(.33, .32, .29), warp=.004) for i in range(3)]; [a.box('planks', (.07, S, .035), (x, 0, T + .028), k=1, tint=.7) for x in (-1.46, -.5, .5, 1.46)]; [a.box('planks', (S + .04, .08, .16), (0, s * S / 2, .10), tint=.66) for s in (-1, 1)]
def masonry(a, cx, w, z0, h, t, rows, per, seed, y=0):
    r = random.Random(seed); rh = h / rows
    if a.lod == 2: a.box('stone', (w, t, h), (cx, y, z0 + h / 2), bev=0); return
    a.box('concrete', (w - .03, t - .045, h - .02), (cx, y, z0 + h / 2), bev=0, tint=.62)
    for j in range(rows):
        W = [1 + r.uniform(-.3, .3) for _ in range(per + (j % 2))]; e = cx - w / 2; sm = sum(W)
        for q in W: b = q / sm * w; a.box('stone', (b - .016, t + r.uniform(-.008, .012), rh - .016), (e + b / 2, y, z0 + (j + .5) * rh), bev=.016, warp=.005 if a.lod == 0 else 0, tint=r.uniform(.82, 1.18)); e += b
def bs(a, piece):
    side = (S - DW) / 2
    if piece == 'foundation':
        a.box('concrete', (S - .06, S - .06, F - .10), (0, 0, F / 2 - .05), bev=0, tint=.7)
        for s in (-1, 1): masonry(a, 0, S - .02, 0, F - .09, .16, 2, 5, 60 + s, s * (S / 2 - .08))
        r = random.Random(63)
        if a.lod < 2: [a.box('stone', (.14, (S - .34) / 5 - .015, (F - .09) / 2 - .015), (s * (S / 2 - .08), -S / 2 + .17 + (i + .5) * (S - .34) / 5, (j + .5) * (F - .09) / 2), bev=.016, warp=.005 if a.lod == 0 else 0, tint=r.uniform(.82, 1.18)) for s in (-1, 1) for i in range(5) for j in range(2)]
        n = [5, 5, 1][a.lod]; [a.box('stone', (S / n - .012, S / n - .012, .09), (-S / 2 + (i + .5) * S / n, -S / 2 + (j + .5) * S / n, F - .045), bev=.012, tint=r.uniform(.85, 1.12)) for i in range(n) for j in range(n)]
    elif piece == 'wall': masonry(a, 0, S - .02, .10, H - .22, T, 8, 5, 64); a.box('concrete', (S, T + .02, .12), (0, 0, .06), bev=.012); a.box('concrete', (S, T + .02, .13), (0, 0, H - .065), bev=.012, tint=1.05)
    elif piece == 'doorway':
        for s in (-1, 1): masonry(a, s * (DW / 2 + side / 2 + .05), side - .12, .10, H - .22, T, 8, 2, 66 + s); a.box('concrete', (.13, T + .03, DH), (s * (DW / 2 + .065), 0, DH / 2), bev=.012, tint=1.08); a.box('concrete', (side, T + .02, .12), (s * (DW / 2 + side / 2), 0, .06), bev=.012)
        a.box('concrete', (DW + .36, T + .03, .20), (0, 0, DH + .10), bev=.012, tint=1.1); masonry(a, 0, DW + .24, DH + .20, H - DH - .32, T, 1, 3, 69); a.box('concrete', (S, T + .02, .13), (0, 0, H - .065), bev=.012, tint=1.05)
    elif piece == 'door':
        boards(a, 'planks', [5, 5, 2][a.lod], DW - .03, DH - .05, .07, (DW / 2, 0, DH / 2), True, seed=70, tint=.62)
        for z in (.18, .75, 1.35, DH - .18): [a.box('steel', (DW - .04, .010, .085), (DW / 2, s * .040, z), k=1, bev=.003, tint=.7) for s in (-1, 1)]; a.bolts([(x, -.048, z) for x in (.12, .38, .66, .92)], .014)
        a.box('steel', (.13, .016, .28), (DW - .13, -.046, DH * .49), k=1, tint=.9); a.tube('steel', [(DW - .13, -.05, DH * .49 - .08), (DW - .13, -.085, DH * .49 - .07), (DW - .13, -.085, DH * .49 + .05), (DW - .13, -.05, DH * .49 + .06)], .011, k=1, seg=8)
    else:
        r = random.Random(72); n = [4, 4, 1][a.lod]; a.box('concrete', (S - .02, S - .02, T - .05), (0, 0, (T - .05) / 2), bev=.01, tint=.85); [a.box('stone', (S / n - .012, S / n - .012, .055), (-S / 2 + (i + .5) * S / n, -S / 2 + (j + .5) * S / n, T - .0275), bev=.010, tint=r.uniform(.85, 1.12)) for i in range(n) for j in range(n)]; [a.box('concrete', (.18, S, .13), (x, 0, -.03), k=1, tint=.8) for x in (-1.0, 0, 1.0)]
        if piece == 'roof': [a.box('concrete', (S, .14, .12), (0, s * (S / 2 - .07), T + .045), bev=.012, tint=1.05) for s in (-1, 1)]; [a.box('concrete', (.14, S - .28, .12), (s * (S / 2 - .07), 0, T + .045), bev=.012, tint=1.05) for s in (-1, 1)]
def bm_(a, piece):
    side = (S - DW) / 2; fr = lambda sz, at, **k: a.box('steel', sz, at, bev=.008, tint=k.pop('tint', .62), **k)
    def plates(cx, w, z0, h, nx, nz, seed):
        r = random.Random(seed); a.box('steel', (w, T * .5, h), (cx, 0, z0 + h / 2), bev=0, tint=.42)
        for i in range(nx):
            for j in range(nz):
                pw, ph = w / nx, h / nz; x, z = cx - w / 2 + (i + .5) * pw, z0 + (j + .5) * ph; sl = 'sheet' if r.random() < .16 else 'steel'; [a.box(sl, (pw - .012, .016, ph - .012), (x, s * (T / 2 - .014), z), bev=.004, tint=r.uniform(.88, 1.12) * (1.5 if sl == 'sheet' else 1)) for s in (-1, 1)]; a.bolts([(x + sx * (pw / 2 - .05), -T / 2 + .004, z + sz * (ph / 2 - .05)) for sx in (-1, 1) for sz in (-1, 1)], .013)
    if piece == 'foundation':
        a.box('concrete', (S - .10, S - .10, F - .06), (0, 0, F / 2 - .03), bev=0, tint=.8)
        for s in (-1, 1): fr((S, .07, .12), (0, s * (S / 2 - .035), F - .06)); fr((.07, S - .14, .12), (s * (S / 2 - .035), 0, F - .06)); fr((S, .06, .08), (0, s * (S / 2 - .035), .04)); fr((.06, S - .14, .08), (s * (S / 2 - .035), 0, .04)); [a.box('steel', (.98, .012, F - .20), ((i - 1) * .99, s * (S / 2 - .030), F / 2 - .01), k=1, tint=.9 + .08 * i) for i in range(3)]; [a.box('steel', (.012, .98, F - .20), (s * (S / 2 - .030), (i - 1) * .99, F / 2 - .01), k=1, tint=.9 + .08 * i) for i in range(3)]
        r = random.Random(80); [a.box('steel', (S / 3 - .01, S / 3 - .01, .016), ((i - 1) * S / 3, (j - 1) * S / 3, F - .008), bev=.004, tint=r.uniform(.85, 1.1)) for i in range(3) for j in range(3)]
    elif piece == 'wall': plates(0, S - .14, .10, H - .20, 3, 3, 81); [fr((.10, T + .02, H), (s * (S / 2 - .05), 0, H / 2)) for s in (-1, 1)]; [fr((S - .2, T + .01, .10), (0, 0, z)) for z in (.05, H - .05)]
    elif piece == 'doorway':
        for s in (-1, 1): plates(s * (DW / 2 + side / 2 + .02), side - .20, .10, H - .20, 1, 3, 83 + s); fr((.10, T + .02, H), (s * (S / 2 - .05), 0, H / 2)); fr((.12, T + .03, H - .10), (s * (DW / 2 + .06), 0, H / 2 - .05), tint=.55); fr((side - .2, T + .01, .10), (s * (DW / 2 + side / 2), 0, .05))
        fr((S - .2, T + .01, .10), (0, 0, H - .05)); fr((DW + .24, T + .03, .13), (0, 0, DH + .065), tint=.55); plates(0, DW, DH + .13, H - DH - .23, 1, 1, 86)
    elif piece == 'door':
        a.box('steel', (DW - .03, .055, DH - .04), (DW / 2, 0, DH / 2), bev=.008, tint=.95); [a.box('steel', (.09, .085, DH - .06), (x, 0, DH / 2), bev=.006, tint=.65) for x in (.065, DW - .065)]; [a.box('steel', (DW - .10, .085, .10), (DW / 2, 0, z), bev=.006, tint=.65) for z in (.08, DH / 2 - .02, DH - .08)]; a.box('steel', (.36, .09, .13), (DW / 2, 0, DH * .77), k=1, tint=.5); a.box('steel', (.26, .096, .035), (DW / 2, 0, DH * .77), k=0, tint=.12); a.cyl('steel', .085, .02, (DW - .22, -.062, DH * .49 + .05), 'Y', k=1, seg=20, caps=False, tint=.9); [a.box('steel', (.15, .012, .016), (DW - .22, -.060, DH * .49 + .05), (0, q, 0), k=0, tint=.9) for q in (0, 2.09, 4.19)]; a.box('hide', (.50, .003, .055), (DW / 2, -.0295, .52), k=1, bev=0, tint=(.95, .60, .10)); [a.cyl('steel', .022, .14, (.012, -.035, z), k=0, seg=8, tint=.6) for z in (.3, 1.1, 1.85)]
    else:
        r = random.Random(88); [a.box('steel', (S / 3 - .008, S / 2 - .008, .03), ((i - 1) * S / 3, (j - .5) * S / 2, T - .015), bev=.005, tint=r.uniform(.85, 1.1)) for i in range(3) for j in range(2)]; [fr((S, .09, T - .01), (0, s * (S / 2 - .045), (T - .03) / 2 - .01)) for s in (-1, 1)]; [fr((.09, S - .18, T - .01), (s * (S / 2 - .045), 0, (T - .03) / 2 - .01)) for s in (-1, 1)]; [fr((.07, S - .18, .11), (x, 0, .06), k=1) for x in (-.75, 0, .75)]
        if piece == 'roof' and a.lod < 2:
            n = 15 if a.lod == 0 else 8; t = bmesh.new(); g = [[t.verts.new((-S / 2 + S * i / (n * 2), y, .028 + (.020 if i % 2 else -.004))) for y in (-S / 2 - .02, S / 2 + .02)] for i in range(n * 2 + 1)]; [t.faces.new((g[i][0], g[i + 1][0], g[i + 1][1], g[i][1])) for i in range(n * 2)]; a._put('sheet', t, Matrix.Translation(V((0, 0, T))), 1.5, '', lambda p, f: (p.x, p.y))
        elif piece == 'roof': a.box('sheet', (S, S + .04, .03), (0, 0, T + .015), bev=0, tint=1.5)

# ===================================================== items: the authored models behind the inventory icons, at world scale =====================================================
LEN = dict(ore=.26, sulfurOre=.26, hqMetalOre=.24, scrap=.34, gears=.26, wiring=.26, machineParts=.30, techParts=.22, storage=.42, furnace=.42, workbench1=.45, workbench2=.45, workbench3=.45, bedroll=.62, generator=.42, powerSwitch=.30, lamp=.45, rock=.17, torch=.58, wood=.62, stone=.26, metal=.26, fiber=.42, berries=.18, rawMeat=.24, cookedMeat=.24, hide=.60, shirt=.55, pants=.60, boots=.32, warmJacket=.60, protectiveHood=.32, salvageVest=.50, yardPlate=.50, bow=1.20, spear=1.75, docksideCleaver=.52, quarryMaul=.95, arrow=.74, salvageRevolver=.30, fieldShotgun=.78, pistolAmmo=.12, shotgunShells=.15, relayAccessCard=.10, homesteadCore=.45, hatchet=.52, pickaxe=.66, hammer=.38, plan=.42, bandage=.14, traumaKit=.30, canteen=.24, campfire=.42)
FAM = {'steel': (102, 103, 104), 'wood': (100, 89, 73), 'canvas': (176, 172, 164), 'leather': (81, 53, 31), 'stone': (122, 120, 115), 'hide': (203, 197, 191), 'poly': (160, 158, 154)}  # poly = neutral smooth surface (textures-v4/suede)
def items():
    src = open('tools/icon-render/render_icons.py').read().split('os.makedirs(OUTPUT')[0]; av = sys.argv; sys.argv = av[:1]; ns = {'__file__': os.path.abspath('tools/icon-render/render_icons.py'), '__name__': 'icons'}; exec(compile(src, 'render_icons', 'exec'), ns); sys.argv = av; lin = lambda c: (c / 255) ** 2.2; done = []
    for it in ns['IDS']:
        if it not in LEN: print('ITEM without size', it); continue
        if it in KITS: REPORT[it] = {'station': it, 'metres': LEN[it]}; continue
        if 'it_' + it in globals():
            for lod in range(3): a = Asset(it, lod, 300 + len(REPORT)); globals()['it_' + it](a); a.finish()
            continue
        [bpy.data.objects.remove(o) for o in bpy.context.scene.objects if '__lod' not in o.name]; ns['build'](it); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bms = {}; objs = [o for o in bpy.context.scene.objects if '__lod' not in o.name]; pts = []
        for o in objs:
            if o.type not in ('MESH', 'CURVE'): continue
            e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, depsgraph=dg); me.transform(o.matrix_world); mats = [m.material for m in o.material_slots] or [None]; pts += [v.co.copy() for v in me.vertices]
            for idx, m in enumerate(mats):
                n = (m.name if m else '').lower(); c = tuple(m.diffuse_color[:3]) if m else (.4, .4, .4); b = m.node_tree.nodes.get('Principled BSDF') if m and m.node_tree else None; met = b.inputs['Metallic'].default_value if b else 0
                sl = 'steel' if met > .45 else 'wood' if any(k in n for k in ('ash', 'wood', 'haft', 'timber', 'bark', 'plank', 'grain')) else 'canvas' if any(k in n for k in ('canvas', 'cloth', 'fabric', 'liner', 'fiber', 'weave', 'gauze', 'wrap')) else 'leather' if any(k in n for k in ('leather', 'strap')) else 'stone' if any(k in n for k in ('stone', 'ore', 'core', 'rock', 'fracture', 'clast', 'seam')) else 'poly'
                g = bms.setdefault(sl, bmesh.new()); cl = g.loops.layers.float_color.get('Col') or g.loops.layers.float_color.new('Col'); t = tuple(min(1, max(.02, c[i] * .5 / lin(FAM[sl][i]) * .5)) for i in range(3)); vm = {}
                for f in me.polygons:
                    if f.material_index != idx and len(mats) > 1: continue
                    vs = [vm.setdefault(i, None) or vm.__setitem__(i, g.verts.new(me.vertices[i].co)) or vm[i] for i in f.vertices]
                    try: nf = g.faces.new(vs)
                    except ValueError: continue
                    nf.smooth = True
                    for l in nf.loops: l[cl] = (*t, 1)
        if not pts: print('ITEM empty', it); continue
        lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]; ex = [hi[i] - lo[i] for i in range(3)]; k = LEN[it] / max(ex); C = V([(lo[i] + hi[i]) / 2 for i in range(3)]); lay = ex[1] < .62 * ex[2] and it not in ('storage', 'furnace', 'workbench1', 'workbench2', 'workbench3', 'generator', 'powerSwitch', 'lamp', 'homesteadCore', 'canteen', 'campfire'); M = (Matrix.Rotation(-pi / 2, 4, 'X') if lay else Matrix()) @ Matrix.Scale(k, 4) @ Matrix.Translation(-C); zmin = min((M @ p).z for p in pts); M = Matrix.Translation(V((0, 0, -zmin))) @ M; tot = [0, 0, 0]; n0 = sum(sum(len(f.verts) - 2 for f in g.faces) for g in bms.values())
        for lod, cap in enumerate((1500, 360, 90)):
            for sl, g in bms.items():
                if not g.faces: continue
                me = bpy.data.meshes.new(f'{it}__lod{lod}__{sl}'); g.to_mesh(me); me.transform(M); o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o)
                if n0 > cap: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = cap / n0; o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); me = o.data; me.name = o.name
                uv = me.uv_layers.new(name='UVMap'); bmx = bmesh.new(); bmx.from_mesh(me); [setattr(e, 'smooth', len(e.link_faces) == 2 and e.calc_face_angle(3) < .7) for e in bmx.edges]; bmx.to_mesh(me); bmx.free(); uv = me.uv_layers['UVMap']
                for p in me.polygons:
                    p.use_smooth = True; ax = max(range(3), key=lambda i: abs(p.normal[i]))
                    for li in p.loop_indices: q = me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv = (q.y, q.z) if ax == 0 else (q.x, q.z) if ax == 1 else (q.y, q.x)
                me.materials.clear(); me.materials.append(bpy.data.materials.get(sl) or bpy.data.materials.new(sl)); ca = me.color_attributes; ca.active_color_name = 'Col'; ca.render_color_index = list(ca.keys()).index('Col'); tot[lod] += sum(len(p.vertices) - 2 for p in me.polygons)
        [g.free() for g in bms.values()]; REPORT[it] = {'triangles': tot, 'metres': LEN[it], 'slots': sorted(bms)}
    [bpy.data.objects.remove(o) for o in bpy.context.scene.objects if '__lod' not in o.name]

# hand-modelled items (lying on the ground, long axis X); everything else is converted from the icon models
def haft(a, x0, x1, r=.014, z=.02, tint=1., wrap=True):
    n = 6 if a.lod == 0 else 3; P = [(x0 + (x1 - x0) * i / n, .006 * math.sin(i * 1.3), z + .002 * math.sin(i * 2)) for i in range(n + 1)]; a.tube('wood', P, r, seg=9, tint=tint)
    if wrap: [a.cyl('leather', r * 1.16, .012, (x0 + .02 + i * .013, 0, z), 'X', k=0, seg=9, tint=1. + .2 * (i % 2)) for i in range(7)]; a.cyl('leather', r * 1.14, .09, (x0 + .06, 0, z), 'X', k=1, seg=8)
def lash(a, x, r, z, n=5): [a.cyl('canvas', r, .010, (x + (i - n / 2) * .011, 0, z), k=0, seg=9, rot=(0, pi / 2 + (.25 if i % 2 else -.25), 0), tint=(.72, .60, .42)) for i in range(n)]
def prism(a, slot, pts, t, z, tint=1., k=2, edge=None):
    """Blade: outline in XY, thickness t; `edge` narrows listed corner indices to a cutting edge."""
    if a.lod > k: return
    m = bmesh.new(); up = [m.verts.new((x, y, (t / 2) * (.12 if edge and i in edge else 1))) for i, (x, y) in enumerate(pts)]; dn = [m.verts.new((x, y, -(t / 2) * (.12 if edge and i in edge else 1))) for i, (x, y) in enumerate(pts)]; m.faces.new(up); m.faces.new(dn[::-1]); n = len(pts); [m.faces.new((up[i], dn[i], dn[(i + 1) % n], up[(i + 1) % n])) for i in range(n)]; bmesh.ops.recalc_face_normals(m, faces=m.faces); a._put(slot, m, Matrix.Translation(V((0, 0, z))), tint, '')
def it_hatchet(a): haft(a, -.26, .22); prism(a, 'stone', [(.13, .035), (.20, .035), (.225, -.03), (.235, -.115), (.17, -.135), (.105, -.115), (.125, -.03)], .036, .022, .75, edge=(3, 4, 5)); lash(a, .165, .024, .022)
def it_pickaxe(a): haft(a, -.33, .27, .016); [a.blob('stone', (.052, .22, .042), (.23 + .012, sg * .10, .024), (0, 0, sg * .16), sub=3, sq=.25, noi=.12, tint=.72) for sg in (-1, 1)]; [a.blob('stone', (.03, .10, .024), (.215, sg * .215, .022), (0, 0, sg * .32), sub=2, sq=.0, noi=.08, tint=.8) for sg in (-1, 1)]; lash(a, .235, .032, .024, 6)
def it_hammer(a): haft(a, -.19, .15, .014); a.box('steel', (.05, .13, .05), (.15, 0, .027), bev=.007, tint=.75); a.cyl('steel', .030, .025, (.15, -.074, .027), 'Y', seg=12, tint=1.); a.cyl('steel', .026, .02, (.15, .072, .027), 'Y', k=1, seg=12, r2=.018, tint=.9)
def it_quarryMaul(a): haft(a, -.47, .36, .021, .06); a.box('steel', (.12, .24, .115), (.38, 0, .06), bev=.014, tint=.6); [a.box('steel', (.105, .03, .10), (.38, s * .125, .06), k=1, bev=.012, tint=1.) for s in (-1, 1)]; [a.box('rust', (.13, .018, .124), (.38, s * .06, .06), k=1, bev=.003) for s in (-1, 1)]; [a.cyl('steel', .026, .02, (x, 0, .06), 'X', k=1, seg=10, tint=.6) for x in (.22, .31)]
def it_docksideCleaver(a): prism(a, 'steel', [(-.03, .035), (.24, .055), (.265, .035), (.25, -.075), (.20, -.095), (0, -.085), (-.03, -.03)], .010, .016, .95, edge=(3, 4, 5)); a.box('wood', (.17, .034, .026), (-.115, .004, .016), bev=.007, tint=.75); a.bolts([(x, .004, .030) for x in (-.17, -.12, -.07)], .006, 'Z'); a.box('steel', (.02, .055, .03), (-.032, .002, .016), k=1, tint=.6); a.cyl('steel', .010, .013, (.225, .025, .016), k=0, seg=10, tint=.1)
def it_spear(a): haft(a, -.88, .62, .0145, .02); prism(a, 'steel', [(.62, .012), (.67, .034), (.87, 0), (.67, -.034), (.62, -.012)], .012, .021, .95, edge=(1, 2, 3)); lash(a, .62, .021, .021, 7); a.box('canvas', (.09, .05, .004), (.55, -.045, .006), (0, 0, .4), k=1, bev=0, tint=(.85, .3, .2))
def it_arrow(a):
    a.tube('wood', [(-.35, 0, .012), (.30, 0, .012)], .0042, seg=6, tint=1.3); prism(a, 'steel', [(.30, .004), (.315, .014), (.37, 0), (.315, -.014), (.30, -.004)], .004, .012, edge=(1, 2, 3))
    for q in range(3): a.box('canvas', (.08, .022, .0015), (-.29, math.cos(q * 2.09) * .013, .013 + math.sin(q * 2.09) * .013), (q * 2.09, 0, 0), k=1, bev=0, tint=(.9, .85, .7) if q else (.9, .35, .22))
def it_bow(a):
    P = [(-.60, .10), (-.57, .135), (-.48, .10), (-.32, .025), (-.14, -.008), (0, 0), (.14, -.008), (.32, .025), (.48, .10), (.57, .135), (.60, .10)]
    for (x, y), (x2, y2) in zip(P, P[1:]): m = 1 - abs(x + x2) / 1.4; a.tube('wood', [(x, y, .016), (x2, y2, .016)], .007 + .008 * m, seg=8, tint=.9)
    a.cyl('leather', .0185, .12, (0, 0, .018), 'X', k=1, seg=10); a.tube('canvas', [(-.60, .115, .016), (.60, .115, .016)], .0022, k=1, seg=5, tint=(.8, .72, .55)); [a.cyl('canvas', .012, .02, (sx * .575, .128, .016), 'X', k=0, seg=8, tint=(.7, .5, .3)) for sx in (-1, 1)]
def it_torch(a): haft(a, -.29, .17, .016, .035); a.blob('canvas', (.15, .085, .085), (.21, 0, .042), sq=.3, noi=.16, tint=(.20, .15, .11)); [a.cyl('canvas', .043 - .004 * (i % 2), .014, (.155 + i * .024, 0, .042), k=0, seg=10, rot=(0, pi / 2 + .2 * (-1) ** i, 0), tint=(.34, .25, .17)) for i in range(5)]; a.cyl('rust', .030, .02, (.13, 0, .038), 'X', k=1, seg=10)
def chunks(a, slot, tint, n, spread, size, extra=None):
    for i in range(n): t = i * 2.4; R = spread * math.sqrt(i / max(1, n)); z = size * (.42 if i < n - 1 or n < 4 else .95); a.blob(slot, (size * a.r.uniform(.8, 1.25), size * a.r.uniform(.7, 1.), size * .8), (R * math.cos(t), R * math.sin(t), z), (a.r.uniform(-.3, .3), a.r.uniform(-.3, .3), t), sub=3 if i < 3 else 2, sq=.5, noi=.30, f=3.5, tint=tint); extra and extra(i, R * math.cos(t), R * math.sin(t), z)
def it_rock(a): a.blob('stone', (.17, .125, .10), (0, 0, .047), sub=4, sq=.4, noi=.28, f=3, tint=.85)
def it_stone(a): chunks(a, 'stone', .95, 5, .10, .105)
def it_ore(a): chunks(a, 'oreiron', 1., 5, .10, .105)
def it_sulfurOre(a): chunks(a, 'oresulfur', 1., 5, .10, .10)
def it_hqMetalOre(a): chunks(a, 'orehq', .8, 5, .095, .10)
def it_metal(a):
    for i in range(7): t = i * 2.1; prism(a, 'steel', [(math.cos(q) * a.r.uniform(.04, .075) + math.cos(t) * .07 * (i > 0), math.sin(q) * a.r.uniform(.035, .06) + math.sin(t) * .07 * (i > 0)) for q in [j / 5 * 2 * pi for j in range(5)]], .010, .008 + i * .009, a.r.uniform(.8, 1.2))
def it_wood(a):
    for j, i, z in ((0, -1, .05), (0, 0, .05), (0, 1, .05), (1, -.5, .127), (1, .5, .127)): a.cyl('bark', .046, .58, (0, i * .096, z), 'X', seg=12, tint=.9, caps=False); [a.cyl('planks', .044, .004, (s * .289, i * .096, z), 'X', k=1, seg=12, tint=1.15) for s in (-1, 1)]
    [a.box('canvas', (.022, .30, .007), (x, 0, .177), k=1, bev=0, tint=(.7, .58, .4)) for x in (-.17, .17)]
def it_fiber(a):
    for i in range(16): y = a.r.uniform(-.045, .045); z = a.r.uniform(.015, .06); s = a.r.uniform(.8, 1.); a.tube('canvas', [(-.20 * s, y * 2.0, z * .6), (0, y * .6, z), (.20 * s, y * 2.2, z * .6)], .006, k=0 if i > 7 else 2, seg=5, tint=(.62 + .1 * (i % 3), .62, .34))
    a.cyl('canvas', .046, .035, (0, 0, .04), 'X', k=1, seg=12, tint=(.55, .42, .25))
def it_hide(a): a.blob('fur', (.52, .38, .055), (0, 0, .027), sq=.62, noi=.12, sub=4, tint=(.52, .36, .23), flat=-.027); a.blob('fur', (.48, .20, .05), (0, .03, .07), sq=.6, noi=.12, sub=3, tint=(.42, .29, .18)); a.box('leather', (.03, .39, .004), (.05, .01, .098), k=1, tint=1.2, bev=0)
def meat(a, tint, fat): a.blob('hide', (.21, .15, .055), (0, 0, .028), sq=.3, noi=.16, sub=4, tint=tint, flat=-.028); a.blob('hide', (.19, .035, .045), (0, .065, .028), sq=.3, noi=.15, k=1, tint=fat); a.cyl('hide', .016, .062, (-.05, -.01, .030), k=1, seg=10, tint=(1., .92, .78))
def it_rawMeat(a): meat(a, (.62, .13, .11), (.95, .74, .64))
def it_cookedMeat(a): meat(a, (.30, .145, .07), (.55, .33, .17)); [a.box('hide', (.012, .12, .004), (x, -.005, .056), (0, 0, .4), k=0, bev=0, tint=.07) for x in (-.05, 0, .05)]
def it_berries(a):
    for i in range(16): t = i * 2.4; R = .055 * math.sqrt(i / 16); a.blob('poly', (.028, .028, .026), (R * math.cos(t), R * math.sin(t), .014 + .02 * (1 - i / 16)), sub=2, sq=0, k=2 if i < 6 else 1, tint=(.32 + .1 * (i % 3), .03, .07))
    [prism(a, 'canvas', [(.03 * i, .05), (.03 * i + .03, .075), (.03 * i + .01, .10), (.03 * i - .015, .075)], .002, .012 + .004 * i, (.25, .42, .14), k=1) for i in (-1, 0, 1)]
def folded(a, tint, trim, layers=3, w=.36, d=.30, slot='canvas'):
    for i in range(layers): a.blob(slot, (w - i * .012, d - i * .010, .046), (0, i * .004, .023 + i * .036), sq=.80, noi=.05, sub=4 if i == layers - 1 else 3, tint=tuple(c * (1 - .06 * (i % 2)) for c in tint))
    z = .036 * layers + .006; a.box(slot, (.020, d - .05, .006), (0, -.01, z), k=1, bev=.002, tint=trim); a.blob(slot, (.17, .07, .030), (0, d / 2 - .055, z + .004), k=1, sq=.6, noi=.06, tint=trim); [a.cyl('steel', .007, .004, (0, y, z + .005), k=0, seg=8) for y in (-.09, -.03, .03)]; return z
def it_shirt(a): folded(a, (.60, .56, .42), (.45, .41, .30))
def it_pants(a): folded(a, (.27, .28, .22), (.20, .21, .17), 3, .30, .36); a.box('leather', (.28, .03, .008), (0, .13, .112), k=1)
def it_warmJacket(a): z = folded(a, (.22, .27, .30), (.62, .54, .40), 4, .42, .34); a.blob('fur', (.24, .10, .055), (0, .12, z + .012), sq=.5, noi=.2, k=1, tint=(.72, .62, .46)); a.box('canvas', (.10, .08, .010), (-.11, -.08, z - .002), k=1, tint=(.17, .21, .24))
def vest(a, plate, n): z = folded(a, (.30, .31, .23), (.22, .22, .17), 2, .40, .44); [a.box(plate, (.155, .185, .014), (sx * .088, sy * .105 - .01, z + .004), bev=.004, tint=a.r.uniform(.75, 1.05)) for sx in (-1, 1) for sy in ((-1, 1) if n == 4 else (0,))]; [a.box('leather', (.034, .46, .008), (sx * .165, 0, z), k=1) for sx in (-1, 1)]; a.bolts([(sx * .088 + dx, sy * .105 - .01 + dy, z + .013) for sx in (-1, 1) for sy in ((-1, 1) if n == 4 else (0,)) for dx in (-.06, .06) for dy in (-.075, .075)], .007, 'Z')
def it_salvageVest(a): vest(a, 'steel', 2)
def it_yardPlate(a): vest(a, 'rust', 4)
def it_boots(a):
    for s in (-1, 1):
        x = s * .075; a.blob('leather', (.10, .27, .085), (x, -.03, .055), sq=.45, noi=.04, sub=3, tint=.85, flat=-.036); a.cyl('leather', .046, .19, (x, .055, .155), seg=14, r2=.056, tint=.8); a.box('plastic', (.098, .275, .022), (x, -.03, .011), bev=.006, tint=1.4); a.cyl('fur', .062, .035, (x, .055, .25), k=1, seg=14, tint=(.65, .54, .38)); [a.box('canvas', (.07, .007, .007), (x, -.005 + i * .006, .105 + i * .028), (0, .25 * (-1) ** i, 0), k=0, bev=0, tint=.35) for i in range(5)]
def it_protectiveHood(a): a.blob('canvas', (.24, .25, .27), (0, .01, .135), sq=.25, noi=.05, sub=4, tint=(.42, .43, .25), flat=-.5); a.box('steel', (.17, .03, .085), (0, -.112, .165), bev=.012, tint=.5); a.box('glass', (.145, .034, .06), (0, -.114, .165), k=1, bev=.01, tint=(.25, .35, .35)); [a.cyl('paint', .036, .045, (sx * .058, -.135, .072), 'Y', k=1, seg=14, tint=1.2) for sx in (-1, 1)]; [a.cyl('steel', .038, .008, (sx * .058, -.156, .072), 'Y', k=0, seg=14) for sx in (-1, 1)]
def it_bandage(a): a.cyl('canvas', .034, .075, (0, 0, .034), 'X', seg=18, tint=1.12); a.box('canvas', (.074, .10, .003), (0, -.05, .003), k=1, bev=0, tint=1.12); [a.box('poly', s_, (0, 0, .069), k=1, bev=0, tint=(.10, .42, .24)) for s_ in ((.030, .010, .003), (.010, .026, .003))]
def it_traumaKit(a): a.box('canvas', (.30, .20, .13), (0, 0, .065), bev=.025, tint=(.14, .40, .25)); a.box('plastic', (.304, .204, .010), (0, 0, .085), k=1); [a.box('poly', s_, (0, -.101, .05), k=1, bev=0, tint=1.) for s_ in ((.065, .003, .022), (.022, .003, .065))]; a.tube('leather', [(-.06, 0, .128), (-.045, 0, .16), (.045, 0, .16), (.06, 0, .128)], .008, k=1, seg=7); [a.box('steel', (.022, .01, .04), (x, -.103, .085), k=0) for x in (-.10, .10)]
def it_canteen(a): a.blob('leather', (.18, .085, .20), (0, 0, .098), sq=.35, noi=.04, sub=4, tint=1.1); a.cyl('steel', .020, .035, (0, 0, .208), k=1, seg=12); a.cyl('wood', .024, .02, (0, 0, .232), seg=12); a.box('canvas', (.024, .09, .19), (.0, 0, .10), k=1, bev=.004, tint=(.45, .42, .30)); a.tube('canvas', [(-.08, 0, .14), (-.13, .02, .04), (-.10, .06, .008), (.10, .07, .008), (.13, .02, .04), (.08, 0, .14)], .006, k=0, seg=6, tint=(.45, .42, .30))
def it_plan(a): a.cyl('canvas', .026, .40, (0, 0, .026), 'X', seg=16, tint=(.28, .42, .62)); a.box('canvas', (.38, .13, .003), (0, -.075, .003), k=1, bev=0, tint=(.30, .46, .68)); [a.box('hide', (L, .003, .001), (0, -.045 - i * .02, .005), k=0, bev=0, tint=1.) for i, L in enumerate((.30, .22, .30, .16))]; a.cyl('leather', .029, .02, (-.10, 0, .026), 'X', k=1, seg=14)
CASE = {'pistolAmmo': (.0055, .030, 6), 'shotgunShells': (.0105, .062, 4)}
def ammo(a, n):
    r, h, m = CASE[n]; gold = (1.9, 1.35, .55)
    a.box('wood', (m * r * 2.4 + .012, 2 * r * 2.4 + .012, h * .55), (0, 0, h * .275), bev=.002, tint=.7)
    for i in range(m):
        for j in range(2): x, y = (i - (m - 1) / 2) * r * 2.4, (j - .5) * r * 2.4; (a.cyl('steel', r, h, (x, y, h / 2 + .004), seg=10, tint=gold), a.cyl('steel', r * .95, h * .35, (x, y, h * 1.12), k=1, seg=10, r2=r * .3, tint=(1.2, .75, .5))) if n == 'pistolAmmo' else (a.cyl('paint', r, h, (x, y, h / 2 + .004), seg=12, tint=(4, .35, .3)), a.cyl('steel', r * 1.06, h * .25, (x, y, h * .97), k=1, seg=12, tint=gold))
def it_pistolAmmo(a): ammo(a, 'pistolAmmo')
def it_shotgunShells(a): ammo(a, 'shotgunShells')
KITS = ('storage', 'furnace', 'workbench1', 'workbench2', 'workbench3', 'bedroll', 'generator', 'powerSwitch', 'lamp', 'homesteadCore', 'campfire')  # dropped kits reuse the station model, scaled by the runtime

def pack_colours():
    """8-bit vertex colours are enough for tint x occlusion and cut the files considerably."""
    for me in bpy.data.meshes:
        c = me.color_attributes.get('Col')
        if not c: continue
        d = [0.0] * (len(c.data) * 4); c.data.foreach_get('color', d); me.color_attributes.remove(c); n = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); n.data.foreach_set('color', d); me.color_attributes.active_color_name = 'Col'; me.color_attributes.render_color_index = 0

def group(g):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    if g == 'items': items()
    elif g == 'stations':
        for i, (n, fn) in enumerate([(k[3:], v) for k, v in globals().items() if k.startswith('st_')]):
            for lod in range(3): a = Asset(n, lod, 100 + i); fn(a); a.finish()
    else:
        gr = g.split('_')[1]; fn = {'wood': bw, 'stone': bs, 'metal': bm_}[gr]
        for i, p in enumerate(('foundation', 'wall', 'doorway', 'door', 'floor', 'roof')):
            for lod in range(3): a = Asset(f'{p}_{gr}', lod, 200 + i); fn(a, p); a.finish()
    pack_colours(); path = os.path.join(OUT, g + '.glb'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False); json.dump(REPORT, open(os.path.join(OUT, g + '.json'), 'w'), indent=1); print('PROPS', g, os.path.getsize(path), {k: v.get('triangles') for k, v in REPORT.items()}, flush=True)
for g in argv[1].split(','): group(g)
