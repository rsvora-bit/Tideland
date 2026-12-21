# Original Tideland environment art set (v0.19 environment-art showcase). Procedural, no external sources.
# blender -b -P tools/env-art/build_env_art.py -- <outDir>
# Writes vegetation.glb and rocks.glb. Object naming: "<asset>__lod<k>__<slot>".
# Slots: bark (UV: u around circumference, v metres along length / 1.2 m tile), foliage (UV into the 2x2 atlas
# conifer|broadleaf / shrub|grass, custom normals pointing out of the crown), rock (no UV; world-space
# triplanar at runtime; COLOR_0: r=cavity, g=moss mask, b=tone).
import bpy, bmesh, sys, math, random, os, json
from mathutils import Vector, Matrix, noise
out_dir = sys.argv[sys.argv.index('--') + 1]
os.makedirs(out_dir, exist_ok=True)
CELL = {'conifer': (0, 0), 'broad': (1, 0), 'shrub': (0, 1), 'grass': (1, 1)}  # atlas cell (u,v) from top-left

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n in ('bark', 'foliage', 'rock'):
        m = bpy.data.materials.new(n); m.use_nodes = True
        if n == 'foliage': m.blend_method = 'CLIP'

class Builder:
    def __init__(self):
        self.bm = {'bark': bmesh.new(), 'foliage': bmesh.new(), 'rock': bmesh.new()}
        for b in self.bm.values():
            b.loops.layers.uv.new('UVMap'); b.loops.layers.color.new('Col')
        self.fnormals = []  # per foliage vertex custom normal (in creation order)
    def tube(self, pts, radii, sides, tint=(1, 1, 1), vscale=1 / 1.2):
        b = self.bm['bark']; uv = b.loops.layers.uv['UVMap']; col = b.loops.layers.color['Col']
        rings = []; length = 0; prev = None; frame = None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if frame is None: frame = d.orthogonal().normalized()
            frame = (frame - d * frame.dot(d)).normalized(); side = d.cross(frame)
            if prev is not None: length += (p - prev).length
            prev = p
            ring = [b.verts.new(p + (frame * math.cos(a) + side * math.sin(a)) * radii[i]) for a in (k / sides * 2 * math.pi for k in range(sides))]
            rings.append((ring, length))
        for (r0, l0), (r1, l1) in zip(rings, rings[1:]):
            for k in range(sides):
                f = b.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
                for lp, (u, v) in zip(f.loops, ((k / sides, l0 * vscale), ((k + 1) / sides, l0 * vscale), ((k + 1) / sides, l1 * vscale), (k / sides, l1 * vscale))):
                    lp[uv].uv = (u * max(1, round(radii[0] * 2 * math.pi / .5)), v); lp[col] = (*tint, 1)
        if radii[-1] > .02:  # cap open ends (cut log / stump top)
            f = b.faces.new(rings[-1][0])
            for lp in f.loops: lp[uv].uv = (.5, .5); lp[col] = (tint[0] * 1.5, tint[1] * 1.35, tint[2] * 1.1, 1)
    def card(self, center, xaxis, yaxis, w, h, cell, crown, anchor_bottom=False, tint=1.0):
        b = self.bm['foliage']; uv = b.loops.layers.uv['UVMap']; col = b.loops.layers.color['Col']
        cu, cv = CELL[cell]; x = xaxis.normalized() * w / 2; y = yaxis.normalized() * h
        base = center - (Vector() if anchor_bottom else y / 2)
        corners = [base - x, base + x, base + x + y, base - x + y]
        uvs = [(cu * .5 + .01, 1 - (cv * .5 + .49)), (cu * .5 + .49, 1 - (cv * .5 + .49)), (cu * .5 + .49, 1 - (cv * .5 + .01)), (cu * .5 + .01, 1 - (cv * .5 + .01))]
        vs = [b.verts.new(c) for c in corners]; f = b.faces.new(vs)
        for lp, t in zip(f.loops, uvs): lp[uv].uv = t; lp[col] = (tint, tint, tint, 1)
        for c in corners:
            n = (c - crown); n.z = n.z * .6 + .35 * n.length; self.fnormals.append(n.normalized() if n.length > 1e-4 else Vector((0, 0, 1)))
    def emit(self, name):
        objs = []
        for slot, b in self.bm.items():
            if not b.faces: b.free(); continue
            me = bpy.data.meshes.new(f'{name}__{slot}'); b.to_mesh(me); b.free()
            activate_color(me)
            o = bpy.data.objects.new(f'{name}__{slot}', me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials[slot])
            if slot == 'foliage':
                # custom normals per loop: loop vertex order equals creation order
                me.normals_split_custom_set_from_vertices([tuple(n) for n in self.fnormals])
            else:
                for p in me.polygons: p.use_smooth = True
            objs.append(o)
        return objs

def activate_color(me):
    # glTF exports only the active/render colour attribute as COLOR_0
    ca = me.color_attributes
    if 'Col' in ca:
        ca.active_color_name = 'Col'
        ca.render_color_index = list(ca.keys()).index('Col')

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def curve_branch(start, direction, length, droop, segs, rnd, wobble=.08):
    pts = [start.copy()]; d = direction.normalized(); step = length / segs
    for i in range(segs):
        d = (d + Vector((rnd.uniform(-wobble, wobble), rnd.uniform(-wobble, wobble), -droop / segs))).normalized()
        pts.append(pts[-1] + d * step)
    return pts

# ---------------- CONIFERS ----------------
def conifer(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder()
    H = {'spruce': 15.5, 'pine': 17.0, 'fir': 7.5}[kind]
    sides = [9, 6, 5][lod]; card_keep = [1.0, .42, 0][lod]
    trunk_pts = [Vector((rnd.uniform(-.06, .06) * (z / H) ** 2 * H * .1, rnd.uniform(-.06, .06) * (z / H) ** 2 * H * .1, z)) for z in [H * t / 10 for t in range(11)]]
    rbase = {'spruce': .30, 'pine': .28, 'fir': .16}[kind]
    B.tube(trunk_pts, [rbase * (1 - t / 10 * .92) * (1.25 if t == 0 else 1) for t in range(11)], sides)
    crown_c = Vector((0, 0, H * (.55 if kind != 'pine' else .78)))
    if lod == 2:
        # far representation: 4 crossed crown cards (pine: 2 tiers)
        tiers = [(.12, 1.0, 4.4)] if kind != 'pine' else [(.55, .82, 6.0), (.78, 1.02, 5.0)]
        if kind == 'fir': tiers = [(.0, 1.0, 3.6)]
        for z0, z1, w in tiers:
            for k in range(4):
                a = k * math.pi / 4 + rnd.uniform(-.1, .1)
                B.card(Vector((0, 0, H * z0)), Vector((math.cos(a), math.sin(a), 0)), Vector((0, 0, 1)), w, H * (z1 - z0), 'conifer', crown_c, anchor_bottom=True)
        return B.emit(f'{name}__lod{lod}')
    zstart = {'spruce': .12, 'pine': .55, 'fir': .04}[kind]
    whorl = {'spruce': .42, 'pine': .5, 'fir': .30}[kind]
    z = H * zstart
    while z < H * .97:
        t = (z - H * zstart) / (H * (1 - zstart))  # 0 bottom of crown .. 1 top
        if kind == 'pine': env = .35 + .65 * math.sin(math.pi * min(1, t * 1.1)) ** .7
        else: env = (1 - t) ** .9 * (.9 + .1 * rnd.random())
        maxlen = {'spruce': 3.6, 'pine': 4.2, 'fir': 2.0}[kind] * env + .25
        n = rnd.randint(4, 6) if kind != 'pine' else rnd.randint(3, 5)
        if rnd.random() < (.12 if kind != 'pine' else .25): z += whorl * rnd.uniform(.6, 1.2); continue  # missing whorl
        a0 = rnd.random() * math.tau
        for k in range(n):
            a = a0 + k * math.tau / n + rnd.uniform(-.35, .35); L = maxlen * rnd.uniform(.7, 1.1)
            up = {'spruce': -.12, 'pine': .18, 'fir': .05}[kind] + rnd.uniform(-.08, .08)
            droop = {'spruce': .55, 'pine': .25, 'fir': .25}[kind] * (1 - t * .6)
            start = Vector((trunk_pts[0].x, trunk_pts[0].y, z))
            pts = curve_branch(start, Vector((math.cos(a), math.sin(a), up)), L, droop, 4, rnd)
            if lod == 0 or L > 1.2: B.tube(pts, [rbase * .22 * (1 - t * .5) * (1 - i / 4 * .85) for i in range(5)], 4 if lod == 0 else 3, vscale=2)
            # needle sprays: along the outer 75% of the branch, alternating, slightly tilted
            ncards = max(1, int(L / (.55 if kind != 'pine' else .42)))
            for c in range(ncards):
                if rnd.random() > card_keep: continue
                s = .25 + .75 * (c + .5) / ncards; i = min(3, int(s * 4)); p = pts[i].lerp(pts[i + 1], s * 4 - i)
                d = (pts[i + 1] - pts[i]).normalized(); side = d.cross(Vector((0, 0, 1))).normalized()
                w = (1.25 if kind != 'fir' else .9) * (1.15 - s * .35) * (1.25 if kind == 'pine' else 1)
                tilt = side * math.cos(rnd.uniform(-.6, .6)) + Vector((0, 0, 1)) * rnd.uniform(-.3, .4)
                B.card(p, d, tilt, w, w * .62, 'conifer', crown_c, tint=rnd.uniform(.85, 1.1))
                if kind == 'pine' and c == ncards - 1:  # pine: tufted tips
                    for _ in range(5): B.card(p + d * .25, Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), .3)), Vector((0, 0, 1)), 1.1, .9, 'conifer', crown_c)
        z += whorl * rnd.uniform(.85, 1.25)
    # leader tip
    for k in range(3): B.card(Vector((0, 0, H * .93)), Vector((math.cos(k * 1.05), math.sin(k * 1.05), 0)), Vector((0, 0, 1)), .7, H * .09, 'conifer', crown_c, anchor_bottom=True)
    return B.emit(f'{name}__lod{lod}')

# ---------------- BROADLEAF ----------------
def broadleaf(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder()
    sides = [8, 6, 5][lod]; keep = [1.0, .45, 0][lod]
    tint = (1, 1, 1) if kind == 'oak' else (1.9, 1.85, 1.7)  # birch: pale bark via vertex colour
    H = 11.0 if kind == 'oak' else 13.0
    crown_c = Vector((0, 0, H * (.62 if kind == 'oak' else .7)))
    tips = []
    def grow(p0, d, L, r, depth):
        pts = curve_branch(p0, d, L, (.15 if kind == 'oak' else .05) * depth, 4, rnd, .12)
        if depth <= ([4, 3, 2][lod] if kind == 'oak' else [4, 3, 2][lod]) and r > .015: B.tube(pts, [r * (1 - i / 4 * .45) for i in range(5)], max(3, sides - depth * 2), tint, vscale=1 / 1.2)
        if depth >= 4 or L < .5: tips.append((pts[-1], d)); return
        kids = rnd.randint(2, 3) if depth > 0 else (4 if kind == 'oak' else 1)
        for k in range(kids):
            a = rnd.random() * math.tau; spread = (.85 if kind == 'oak' else .45) * (1 if depth else .8)
            nd = (d + Vector((math.cos(a), math.sin(a), 0)) * spread + Vector((0, 0, .25 if kind == 'oak' else .5))).normalized()
            at = pts[rnd.randint(2, 4)] if depth else pts[4]
            grow(at, nd, L * rnd.uniform(.55, .75), r * .6, depth + 1)
        if kind == 'birch' and depth == 0:  # birch: main leader continues
            grow(pts[4], Vector((rnd.uniform(-.1, .1), rnd.uniform(-.1, .1), 1)), L * .65, r * .7, 1)
    trunkL = H * (.38 if kind == 'oak' else .45)
    grow(Vector((0, 0, 0)), Vector((0, 0, 1)), trunkL, .38 if kind == 'oak' else .2, 0)
    if lod == 2:
        for k in range(5):
            a = k * math.pi / 5; B.card(crown_c - Vector((0, 0, H * .32)), Vector((math.cos(a), math.sin(a), 0)), Vector((0, 0, 1)), H * (.85 if kind == 'oak' else .6), H * .62, 'broad', crown_c, anchor_bottom=True)
        B.card(crown_c + Vector((0, 0, H * .15)), Vector((1, 0, 0)), Vector((0, 1, 0)), H * .8, H * .8, 'broad', crown_c - Vector((0, 0, 5)))
        return B.emit(f'{name}__lod{lod}')
    for p, d in tips:
        for c in range(6 if kind == 'oak' else 5):
            if rnd.random() > keep: continue
            off = Vector((rnd.uniform(-.6, .6), rnd.uniform(-.6, .6), rnd.uniform(-.3, .5)))
            ax = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.2, .2))); ay = ax.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 1))).normalized()
            s = (1.8 if kind == 'oak' else 1.35) * rnd.uniform(.85, 1.2)
            B.card(p + off, ax, ay, s, s, 'broad', crown_c, tint=rnd.uniform(.85, 1.1))
    return B.emit(f'{name}__lod{lod}')

# ---------------- SHRUBS / GRASS ----------------
def shrub(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder(); keep = [1.0, .5, .25][lod]
    if kind == 'bush':
        c = Vector((0, 0, .7))
        for s in range(5 if lod == 0 else 3):
            a = rnd.random() * math.tau; pts = curve_branch(Vector(), Vector((math.cos(a) * .4, math.sin(a) * .4, 1)), 1.2, .2, 3, rnd)
            if lod < 2: B.tube(pts, [.035, .028, .02, .012], 4, vscale=2)
        for k in range(int(26 * keep) + 2):
            p = c + Vector((rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), rnd.uniform(-.5, .6)))
            ax = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.3, .3))); ay = ax.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 1))).normalized()
            B.card(p, ax, ay, .95, .95, 'shrub', c, tint=rnd.uniform(.85, 1.1))
    elif kind == 'fern':
        c = Vector((0, 0, .3)); n = [11, 7, 5][lod]
        for k in range(n):
            a = k / n * math.tau + rnd.uniform(-.2, .2); L = rnd.uniform(.9, 1.3); d = Vector((math.cos(a), math.sin(a), 0))
            # arching frond = 3 cards along a bent spine
            pts = [Vector((0, 0, .05)) + d * L * t + Vector((0, 0, math.sin(t * math.pi * .9) * .55)) for t in (0, .35, .7, 1.0)]
            for i in range(3 if lod < 2 else 1):
                q0, q1 = (pts[i], pts[i + 1]) if lod < 2 else (pts[0], pts[3])
                B.card((q0 + q1) / 2, (q1 - q0), d.cross(Vector((0, 0, 1))) * -1 + Vector((0, 0, .25)), (q1 - q0).length * 1.05, .42 * (1 - i * .2), 'conifer', c, tint=rnd.uniform(.95, 1.25))
    elif kind == 'juniper':
        c = Vector((0, 0, .35))
        for k in range([9, 6, 4][lod]):
            a = rnd.random() * math.tau; L = rnd.uniform(.9, 1.6)
            pts = curve_branch(Vector((0, 0, .1)), Vector((math.cos(a), math.sin(a), .35)), L, .45, 3, rnd)
            if lod < 2: B.tube(pts, [.05, .04, .028, .015], 4, vscale=2)
            for i in range(1, 4):
                if rnd.random() > keep and i != 3: continue
                d = (pts[min(i, 3)] - pts[i - 1]).normalized()
                B.card(pts[i], d, d.cross(Vector((0, 0, 1))) + Vector((0, 0, .5)), .85, .55, 'conifer', c, tint=rnd.uniform(.7, .9))
    elif kind in ('marram', 'seagrass'):
        n = {'marram': [7, 4, 3], 'seagrass': [12, 6, 4]}[kind][lod]; h = .95 if kind == 'marram' else .45; w = .7 if kind == 'marram' else .55
        for k in range(n):
            a = k / n * math.pi + rnd.uniform(-.25, .25); o = Vector((rnd.uniform(-.12, .12), rnd.uniform(-.12, .12), 0)) * (2 if kind == 'seagrass' else 1)
            B.card(o, Vector((math.cos(a), math.sin(a), 0)), Vector((rnd.uniform(-.15, .15), rnd.uniform(-.15, .15), 1)), w * rnd.uniform(.8, 1.15), h * rnd.uniform(.8, 1.2), 'grass', Vector((0, 0, -.6)), anchor_bottom=True, tint=rnd.uniform(.8, 1.15) if kind == 'marram' else rnd.uniform(.6, .85))
    return B.emit(f'{name}__lod{lod}')

# ---------------- DEADWOOD ----------------
def deadwood(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder(); sides = [10, 7, 5][lod]
    if kind == 'stump':
        pts = [Vector((0, 0, z)) for z in (0, .15, .35, .55)]; B.tube(pts, [.62, .46, .40, .38], sides, (.85, .82, .78))
        for k in range(5 if lod < 2 else 0):  # flared roots
            a = k / 5 * math.tau + rnd.uniform(-.3, .3); rp = [Vector((math.cos(a) * r, math.sin(a) * r, z)) for r, z in ((.25, .25), (.6, .08), (.95, -.05))]
            B.tube(rp, [.16, .1, .05], max(4, sides - 3))
    elif kind == 'log':
        L = 6.5; pts = [Vector((x, math.sin(x * .6) * .12, .32 + math.sin(x * 1.3) * .03)) for x in [L * t / 6 - L / 2 for t in range(7)]]
        B.tube(pts, [.36, .37, .35, .34, .33, .31, .29], sides, (.8, .76, .72))
        for k in range(3 if lod < 2 else 0):
            x = rnd.uniform(-2.5, 2.5); a = rnd.uniform(-1, 1); st = [Vector((x, 0, .45)), Vector((x + .3, math.cos(a) * .6, .5 + math.sin(a) * .5))]
            B.tube(st, [.08, .03], 4)
    elif kind == 'twigs':
        for k in range([9, 5, 3][lod]):
            a = rnd.random() * math.tau; o = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), .03)); L = rnd.uniform(.6, 1.4)
            pts = curve_branch(o, Vector((math.cos(a), math.sin(a), 0)), L, 0, 3, rnd, .2)
            for p in pts: p.z = .03
            B.tube(pts, [.035, .028, .02, .012], 4 if lod < 2 else 3, (.75, .72, .68), vscale=3)
    return B.emit(f'{name}__lod{lod}')

# ---------------- ROCKS ----------------
def rock_obj(name, bm):
    col = bm.loops.layers.color.new('Col')
    for f in bm.faces:
        for lp in f.loops:
            v = lp.vert; n = v.normal; cav = .55 + .45 * max(0, min(1, (noise.noise(v.co * 1.7) * .5 + .5)))
            moss = max(0, n.z) ** 2 * max(0, min(1, noise.noise(v.co * .45 + Vector((7, 3, 1))) * 1.8 + .3))
            tone = noise.noise(v.co * .25 + Vector((2, 9, 4))) * .5 + .5
            lp[col] = (cav, moss, tone, 1)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); activate_color(me)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials['rock'])
    for p in me.polygons: p.use_smooth = True
    return o

def displaced_blob(size, subdiv, seed, flat=.3, strata=0.0, sharp=.6):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1)
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    for v in bm.verts:
        p = v.co.copy(); d = noise.fractal(p * 1.3 + off, .5, 2.0, 4) * .28 + noise.noise(p * 4 + off) * .06
        cell = noise.voronoi(p * 1.6 + off)[0][0]; d += (cell * sharp - .3) * .25  # faceted planes
        if strata: d += math.floor((p.z + 1) * strata) / strata * .0 + math.sin(p.z * strata * math.pi) * .05
        v.co = p * (1 + d)
        v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
        if v.co.z < -size[2] * flat: v.co.z = -size[2] * flat + (v.co.z + size[2] * flat) * .15
    bm.normal_update(); return bm

def rock(name, lod, kind):
    sub = [4, 3, 2][lod]
    if kind == 'pebbles':
        bm = bmesh.new()
        for k in range(6):
            b = displaced_blob((.18 + k * .03, .14 + k * .02, .10 + k * .015), [2, 1, 1][lod], k + 1, .2)
            r = random.Random(k); m = Matrix.Translation((r.uniform(-.9, .9), r.uniform(-.9, .9), .06)) @ Matrix.Rotation(r.random() * 6, 4, 'Z')
            b.transform(m); tmp = bpy.data.meshes.new('t'); b.to_mesh(tmp); b.free(); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
        bm.normal_update(); return rock_obj(name, bm)
    sub = [5, 4, 3][lod]
    if kind == 'boulder_a': bm = displaced_blob((1.5, 1.2, 1.0), sub, 3, .35)
    elif kind == 'boulder_b': bm = displaced_blob((2.2, 1.4, 1.3), sub, 8, .3, sharp=.9)
    elif kind == 'sea_cliff':
        bm = displaced_blob((6.0, 3.2, 5.0), sub, 13, .15, strata=6, sharp=1.1)
        for v in bm.verts:  # steep seaward face, wave-cut notch
            if v.co.y < 0: v.co.y *= .55; v.co.y -= max(0, .9 - abs(v.co.z + 2.8)) * .9
        bm.normal_update()
    elif kind == 'strata':  # stacked offset slabs
        bm = bmesh.new()
        for k in range(5):
            s = displaced_blob((3.4 - k * .45, 2.4 - k * .3, .45), [4, 3, 2][lod], 20 + k, .9, sharp=1.2)
            m = Matrix.Translation((k * .35 - .6, k * .2 - .3, .45 + k * .78)) @ Matrix.Rotation(k * .21, 4, 'Z')
            s.transform(m); tmp = bpy.data.meshes.new('t'); s.to_mesh(tmp); s.free(); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
        bm.normal_update()
    o = rock_obj(name, bm)
    return o

def export(path, report):
    for o in bpy.context.scene.objects: report[o.name] = tris(o)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)

report = {}
reset()
for lod in range(3):
    conifer('spruce', lod, 101, 'spruce'); conifer('pine', lod, 202, 'pine'); conifer('fir', lod, 303, 'fir')
    broadleaf('oak', lod, 404, 'oak'); broadleaf('birch', lod, 505, 'birch')
    shrub('bush', lod, 606, 'bush'); shrub('fern', lod, 707, 'fern'); shrub('juniper', lod, 808, 'juniper')
    shrub('marram', lod, 909, 'marram'); shrub('seagrass', lod, 1010, 'seagrass')
    deadwood('stump', lod, 1111, 'stump'); deadwood('log', lod, 1212, 'log'); deadwood('twigs', lod, 1313, 'twigs')
export(os.path.join(out_dir, 'vegetation.glb'), report)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'vegetation.blend'))
reset()
for lod in range(3):
    for k in ('pebbles', 'boulder_a', 'boulder_b', 'sea_cliff', 'strata'): rock(f'{k}__lod{lod}__rock', lod, k)
export(os.path.join(out_dir, 'rocks.glb'), report)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, 'rocks.blend'))
print('ENV_ART_TRIS ' + json.dumps(report))
