# Original Tideland environment art set, iteration 3 / visual overhaul (v0.19). Procedural, no external sources.
# blender -b -P tools/env-art/build_env_art_v3.py -- <outDir>    (v1 models/ and v2 models-v2/ are kept unchanged)
# v3: own bark slots (cbark = conifer bark, birchbark), richer branch-driven crowns with visible inner branches,
# lighter interior leaf tint, rock seating mask in COLOR_0.a (0 at the buried base -> 1 at 0.5 m), industrial.glb.
# v2: volumetric crowns (outward-facing leaf clusters on lobe shells, shell impostor LOD2), clumped pine,
# crossed conifer sprays, plane-cut rocks with curvature cavity, block strata, bilberry ground cover.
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
    for n in ('bark', 'cbark', 'birchbark', 'foliage', 'rock', 'wood', 'plastic', 'concrete', 'paint', 'rust', 'metal'):
        m = bpy.data.materials.new(n); m.use_nodes = True
        if n == 'foliage': m.blend_method = 'CLIP'

class Builder:
    def __init__(self):
        self.bm = {k: bmesh.new() for k in ('bark', 'cbark', 'birchbark', 'foliage', 'rock')}
        for b in self.bm.values():
            b.loops.layers.uv.new('UVMap'); b.loops.layers.color.new('Col')
        self.fnormals = []  # per foliage vertex custom normal (in creation order)
    def tube(self, pts, radii, sides, tint=(1, 1, 1), vscale=1 / 1.2, slot='bark'):
        b = self.bm[slot]; uv = b.loops.layers.uv['UVMap']; col = b.loops.layers.color['Col']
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


def rnd_unit(rnd):
    while True:
        v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
        if .05 < v.length <= 1: return v.normalized()

def facing_card(B, p, outward, size, cell, centre, rnd, tint, aspect=1.0, jitter=.55):
    """Card whose face looks roughly along `outward` (so it is seen face-on from outside the crown)."""
    n = (outward.normalized() + rnd_unit(rnd) * jitter).normalized()
    ax = n.cross(Vector((0, 0, 1)) if abs(n.z) < .95 else Vector((1, 0, 0))).normalized()
    ax = (ax * math.cos(rnd.uniform(0, math.tau)) + n.cross(ax) * math.sin(rnd.uniform(0, math.tau))).normalized()
    ay = n.cross(ax).normalized()
    B.card(p, ax, ay, size, size * aspect, cell, centre, tint=tint)

def shell_impostor(B, lobes, cell, count, size, rnd, tint=1.0):
    """Far LOD: outward-facing cards spread over the crown lobes (reads as a volume, not crossed planes)."""
    for i in range(count):
        c, r = lobes[i % len(lobes)]
        d = rnd_unit(rnd); d.z = abs(d.z) * .8 + d.z * .2
        p = c + Vector((d.x * r.x, d.y * r.y, d.z * r.z)) * .78
        facing_card(B, p, Vector((d.x / r.x, d.y / r.y, d.z / r.z)), size, cell, c, rnd, tint, jitter=.25)

# ---------------- CONIFERS (v2) ----------------
def conifer(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder()
    H = {'spruce': 15.5, 'pine': 17.0, 'fir': 7.5}[kind]
    sides = [9, 6, 5][lod]
    trunk_pts = [Vector((rnd.uniform(-.06, .06) * (z / H) ** 2 * H * .1, rnd.uniform(-.06, .06) * (z / H) ** 2 * H * .1, z)) for z in [H * t / 10 for t in range(11)]]
    rbase = {'spruce': .30, 'pine': .28, 'fir': .16}[kind]
    tint = (1.0, 1.0, 1.0) if kind != 'pine' else (1.12, .98, .88)  # pine: warmer bark
    B.tube(trunk_pts, [rbase * (1 - t / 10 * .92) * (1.25 if t == 0 else 1) for t in range(11)], sides, tint, vscale=1 / 1.2, slot='cbark')
    zstart = {'spruce': .10, 'pine': .58, 'fir': .03}[kind]
    if lod == 2:
        if kind == 'pine':
            lobes = [(Vector((rnd.uniform(-2, 2), rnd.uniform(-2, 2), H * rnd.uniform(.66, .9))), Vector((2.2, 2.2, 1.3))) for _ in range(5)]
            shell_impostor(B, lobes, 'conifer', 22, 2.6, rnd)
        else:
            base = {'spruce': 3.9, 'fir': 2.0}[kind]
            for tier in range(5):
                t = tier / 5; z = H * (zstart + (1 - zstart) * t); rr = base * (1 - t) + .3
                for k in range(5 if tier < 3 else 3):
                    a = k / 5 * math.tau + tier * .7; o = Vector((math.cos(a), math.sin(a), .0))
                    B.card(Vector((o.x * rr * .55, o.y * rr * .55, z)), Vector((-o.y, o.x, 0)), (o * .5 + Vector((0, 0, 1))).normalized(), rr * 1.25, H * (1 - zstart) / 4.2, 'conifer', Vector((0, 0, z - 2)), anchor_bottom=True)
        return B.emit(f'{name}__lod{lod}')
    keep = [.78 if kind == 'spruce' else 1.0, .5 if kind == 'pine' else .55][lod]
    whorl = {'spruce': .40, 'pine': .55, 'fir': .26}[kind]
    z = H * zstart
    while z < H * .96:
        t = (z - H * zstart) / (H * (1 - zstart))
        if kind == 'pine': env = .45 + .55 * math.sin(math.pi * min(1, t * 1.05)) ** .6
        else: env = (1 - t) ** .85 * (.88 + .12 * rnd.random())
        maxlen = {'spruce': 3.7, 'pine': 3.6, 'fir': 1.9}[kind] * env + .3
        n = rnd.randint(5, 7) if kind != 'pine' else rnd.randint(3, 4)
        if rnd.random() < (.10 if kind != 'pine' else .3): z += whorl * rnd.uniform(.6, 1.2); continue
        a0 = rnd.random() * math.tau
        for k in range(n):
            a = a0 + k * math.tau / n + rnd.uniform(-.35, .35); L = maxlen * rnd.uniform(.72, 1.08)
            up = {'spruce': -.10, 'pine': .30, 'fir': .06}[kind] + rnd.uniform(-.08, .08)
            droop = {'spruce': .6, 'pine': .15, 'fir': .22}[kind] * (1 - t * .6)
            start = Vector((0, 0, z)); out = Vector((math.cos(a), math.sin(a), 0))
            pts = curve_branch(start, Vector((out.x, out.y, up)), L, droop, 4, rnd)
            # branch wood is mostly hidden by sprays: 3-sided tubes, only for branches long enough to read
            if (lod == 0 and L > .8) or L > 2.2: B.tube(pts if lod == 0 else pts[::2], [rbase * .2 * (1 - t * .5) * (1 - i / 4 * .85) for i in range(5)][::(1 if lod == 0 else 2)], 3, tint, vscale=2, slot='cbark')
            if kind == 'pine':
                # Scots-pine style: needle clumps at branch ends and along the outer third
                for s in ((1.0, 1.0), (.7, .75), (.45, .55)):
                    if s[0] < .6 and L < 2: continue
                    i = min(3, int(s[0] * 4 - 1e-6)); p = pts[i].lerp(pts[i + 1], s[0] * 4 - i)
                    m = int(11 * s[1] * keep) + 3
                    for _ in range(m):
                        q = p + rnd_unit(rnd) * .55 * s[1]
                        facing_card(B, q, q - Vector((0, 0, z - .5)), 1.15 * s[1] + .35, 'conifer', p - out * 1.5, rnd, rnd.uniform(.85, 1.1), .8)
                continue
            # spruce / fir: crossed sprays along the branch; the upper card faces outward/up, the lower hangs
            ncards = max(1, int(L / (.48 if kind == 'spruce' else .36)))
            for c in range(ncards):
                if rnd.random() > keep: continue
                s = .2 + .8 * (c + .5) / ncards; i = min(3, int(s * 4)); p = pts[i].lerp(pts[i + 1], s * 4 - i)
                d = (pts[i + 1] - pts[i]).normalized(); side = d.cross(Vector((0, 0, 1))).normalized()
                w = (1.3 if kind == 'spruce' else .85) * (1.15 - s * .35)
                shade = .86 + .22 * s  # inner needles slightly darker, never black
                B.card(p, d, (side * .55 + Vector((0, 0, .8))).normalized(), w, w * .6, 'conifer', Vector((0, 0, z)) - out * 1.0, tint=shade * rnd.uniform(.92, 1.08))
                if lod == 0: B.card(p, d, (-side * .55 + Vector((0, 0, .8))).normalized(), w, w * .6, 'conifer', Vector((0, 0, z)) - out * 1.0, tint=shade * rnd.uniform(.92, 1.08))  # LOD1: single spray, wider keep
                if kind == 'spruce' and lod == 0 and rnd.random() < .4:  # hanging curtain spray
                    B.card(p, d, Vector((0, 0, -1)), w * .9, w * .55, 'conifer', Vector((0, 0, z)) - out, anchor_bottom=True, tint=shade * .95)
        z += whorl * rnd.uniform(.85, 1.2)
    if kind != 'pine':
        for k in range(3): B.card(Vector((0, 0, H * .92)), Vector((math.cos(k * 1.05), math.sin(k * 1.05), 0)), Vector((0, 0, 1)), .6, H * .1, 'conifer', Vector((0, 0, H * .8)), anchor_bottom=True)
    return B.emit(f'{name}__lod{lod}')

# ---------------- BROADLEAF (v2) ----------------
def broadleaf(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder()
    sides = [8, 6, 5][lod]
    tint = (1, 1, 1); bslot = 'bark' if kind == 'oak' else 'birchbark'
    H = 11.0 if kind == 'oak' else 13.0
    tips = []
    def grow(p0, d, L, r, depth):
        pts = curve_branch(p0, d, L, (.15 if kind == 'oak' else .05) * depth, 4, rnd, .12)
        if depth <= [4, 3, 2][lod] and r > .015: B.tube(pts, [r * (1 - i / 4 * .45) for i in range(5)], max(3, sides - depth * 2), tint, vscale=1 / 1.2, slot=bslot)
        if depth >= 2: tips.append(pts[-1])
        if depth >= 4 or L < .5: return
        kids = rnd.randint(2, 3) if depth > 0 else (4 if kind == 'oak' else 1)
        for k in range(kids):
            a = rnd.random() * math.tau; spread = (.85 if kind == 'oak' else .45) * (1 if depth else .8)
            nd = (d + Vector((math.cos(a), math.sin(a), 0)) * spread + Vector((0, 0, .25 if kind == 'oak' else .5))).normalized()
            grow(pts[rnd.randint(2, 4)] if depth else pts[4], nd, L * rnd.uniform(.55, .75), r * .6, depth + 1)
        if kind == 'birch' and depth == 0:
            grow(pts[4], Vector((rnd.uniform(-.1, .1), rnd.uniform(-.1, .1), 1)), L * .65, r * .7, 1)
    grow(Vector((0, 0, 0)), Vector((0, 0, 1)), H * (.38 if kind == 'oak' else .45), .38 if kind == 'oak' else .2, 0)
    # crown lobes: clusters of tips -> ellipsoids (irregular, branch-driven silhouette)
    lobes = []
    pool = tips[:]; rnd.shuffle(pool)
    nl = 10 if kind == 'oak' else 7
    for c in pool[:nl]:
        near = [t for t in tips if (t - c).length < (3.2 if kind == 'oak' else 2.4)]
        ctr = sum(near, Vector()) / len(near)
        lobes.append((ctr, Vector((2.3, 2.3, 1.7)) if kind == 'oak' else Vector((1.5, 1.5, 2.1))))
    if lod == 2:
        shell_impostor(B, lobes, 'broad', 30 if kind == 'oak' else 22, 3.0 if kind == 'oak' else 2.2, rnd)
        return B.emit(f'{name}__lod{lod}')
    keep = [1.0, .42][lod]
    size = (1.45 if kind == 'oak' else .95)
    for ctr, r in lobes:  # shell clusters: outward-facing, dense at the rim
        if lod == 0:  # inner twigs reaching into each lobe: branching stays readable through gaps
            for _ in range(3):
                t0 = rnd.choice(tips); d0 = (ctr + rnd_unit(rnd) * .6 - t0)
                if d0.length > .2: B.tube(curve_branch(t0, d0, d0.length * .9, .05, 2, rnd), [.03, .02, .012], 3, tint, vscale=2, slot=bslot)
        for i in range(int((52 if kind == 'oak' else 44) * keep)):
            d = rnd_unit(rnd); depth = rnd.uniform(.55, 1.0)
            p = ctr + Vector((d.x * r.x, d.y * r.y, d.z * r.z)) * depth
            if kind == 'birch': p.z -= (1 - d.z) * .5  # slightly weeping
            facing_card(B, p, Vector((d.x / r.x, d.y / r.y, d.z / r.z)), size * rnd.uniform(.85, 1.2), 'broad', ctr, rnd, (.84 + .22 * depth) * rnd.uniform(.94, 1.08), .9 if kind == 'oak' else 1.25)
    for t in tips[::2 if lod == 0 else 4]:  # leaves on the twig tips tie the clusters to the branches
        facing_card(B, t, t - Vector((0, 0, H * .55)), size * .9, 'broad', Vector((0, 0, H * .55)), rnd, 1.0)
    return B.emit(f'{name}__lod{lod}')

# ---------------- SHRUBS / GRASS (v2) ----------------
def shrub(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder(); keep = [1.0, .5, .25][lod]
    if kind in ('bush', 'bilberry'):
        R = Vector((.95, .95, .75)) if kind == 'bush' else Vector((.45, .45, .22)); c = Vector((0, 0, R.z * .9))
        if lod < 2:
            for s in range(6 if kind == 'bush' else 4):
                a = rnd.random() * math.tau; pts = curve_branch(Vector(), Vector((math.cos(a) * .5, math.sin(a) * .5, 1)), R.z * 1.6, .25, 3, rnd)
                B.tube(pts, [.03, .024, .016, .01] if kind == 'bush' else [.012, .01, .008, .006], 4, vscale=2)
        for k in range(int((38 if kind == 'bush' else 22) * keep) + 3):
            d = rnd_unit(rnd); d.z = abs(d.z) * .9 + .1; depth = rnd.uniform(.6, 1.0)
            p = c + Vector((d.x * R.x, d.y * R.y, d.z * R.z)) * depth
            facing_card(B, p, d, (.75 if kind == 'bush' else .34) * rnd.uniform(.8, 1.2), 'shrub', c - Vector((0, 0, .3)), rnd, (.72 + .35 * depth) * rnd.uniform(.9, 1.1))
    elif kind == 'fern':
        c = Vector((0, 0, .3)); n = [14, 8, 5][lod]
        for k in range(n):
            a = k / n * math.tau + rnd.uniform(-.25, .25); L = rnd.uniform(.8, 1.35); d = Vector((math.cos(a), math.sin(a), 0))
            rise = rnd.uniform(.45, .7); segs = 4 if lod == 0 else (2 if lod == 1 else 1)
            pts = [Vector((0, 0, .04)) + d * L * t + Vector((0, 0, math.sin(t * math.pi * .85) * rise)) for t in [i / segs for i in range(segs + 1)]]
            twist = rnd.uniform(-.25, .25)
            for i in range(segs):
                q0, q1 = pts[i], pts[i + 1]; side = d.cross(Vector((0, 0, 1))) * -1
                B.card((q0 + q1) / 2, (q1 - q0), (side + Vector((0, 0, .3 + twist * i))).normalized(), (q1 - q0).length * 1.08, .44 * (1 - i / (segs + 1) * .6), 'conifer', c, tint=rnd.uniform(1.05, 1.35))
    elif kind == 'juniper':
        c = Vector((0, 0, .4))
        for k in range([10, 6, 4][lod]):
            a = rnd.random() * math.tau; L = rnd.uniform(.9, 1.6)
            pts = curve_branch(Vector((0, 0, .1)), Vector((math.cos(a), math.sin(a), .4)), L, .45, 3, rnd)
            if lod < 2: B.tube(pts, [.05, .04, .028, .015], 4, vscale=2)
            for i in range(1, 4):
                if rnd.random() > keep and i != 3: continue
                facing_card(B, pts[i], pts[i] - c + Vector((0, 0, .6)), .7, 'conifer', c, rnd, rnd.uniform(.85, 1.0), .75)
    elif kind in ('marram', 'seagrass'):
        n = {'marram': [9, 5, 3], 'seagrass': [12, 6, 4]}[kind][lod]; h = .95 if kind == 'marram' else .45; w = .7 if kind == 'marram' else .55
        for k in range(n):
            a = k / n * math.pi + rnd.uniform(-.25, .25); o = Vector((rnd.uniform(-.12, .12), rnd.uniform(-.12, .12), 0)) * (2 if kind == 'seagrass' else 1)
            B.card(o, Vector((math.cos(a), math.sin(a), 0)), Vector((rnd.uniform(-.15, .15), rnd.uniform(-.15, .15), 1)), w * rnd.uniform(.8, 1.15), h * rnd.uniform(.8, 1.2), 'grass', Vector((0, 0, -.6)), anchor_bottom=True, tint=rnd.uniform(.8, 1.15) if kind == 'marram' else rnd.uniform(.6, .85))
    return B.emit(f'{name}__lod{lod}')
# ---------------- DEADWOOD ----------------
def deadwood(name, lod, seed, kind):
    rnd = random.Random(seed); B = Builder(); sides = [10, 7, 5][lod]
    if kind == 'stump':
        pts = [Vector((0, 0, z)) for z in (0, .15, .35, .55)]; B.tube(pts, [.62, .46, .40, .38], sides, (.95, .92, .88), slot='cbark')
        for k in range(5 if lod < 2 else 0):  # flared roots
            a = k / 5 * math.tau + rnd.uniform(-.3, .3); rp = [Vector((math.cos(a) * r, math.sin(a) * r, z)) for r, z in ((.25, .25), (.6, .08), (.95, -.05))]
            B.tube(rp, [.16, .1, .05], max(4, sides - 3), slot='cbark')
    elif kind == 'log':
        L = 6.5; pts = [Vector((x, math.sin(x * .6) * .12, .32 + math.sin(x * 1.3) * .03)) for x in [L * t / 6 - L / 2 for t in range(7)]]
        B.tube(pts, [.36, .37, .35, .34, .33, .31, .29], sides, (.9, .86, .82), slot='cbark')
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


# ---------------- ROCKS (v2) ----------------
def curvature_cavity(bm):
    cav = {}
    for v in bm.verts:
        nb = [e.other_vert(v).co for e in v.link_edges]
        if not nb: cav[v] = 1; continue
        avg = sum(nb, Vector()) / len(nb); k = (avg - v.co).dot(v.normal) / max(1e-4, sum((x - v.co).length for x in nb) / len(nb))
        cav[v] = max(0, min(1, .5 - k * 1.6))  # concave -> low
    return cav

def rock_obj(name, bm):
    bm.normal_update(); cav = curvature_cavity(bm); col = bm.loops.layers.color.new('Col'); zmin = min(v.co.z for v in bm.verts)
    for f in bm.faces:
        for lp in f.loops:
            v = lp.vert; n = v.normal
            c = .62 + .38 * (cav[v] * .7 + (noise.noise(v.co * 1.7) * .5 + .5) * .3)
            moss = max(0, n.z) ** 2.5 * max(0, min(1, noise.noise(v.co * .45 + Vector((7, 3, 1))) * 1.8 + .25)) * (.6 + .4 * (1 - cav[v]))
            tone = noise.noise(v.co * .25 + Vector((2, 9, 4))) * .5 + .5
            lp[col] = (c, moss, tone, min(1, max(0, (v.co.z - zmin) / .5)))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); activate_color(me)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials['rock'])
    for p in me.polygons: p.use_smooth = True
    return o

def plane_cut(bm, seed, count, keep=(.72, .95), soften=.85, bias_up=0.0):
    """Chisel the blob with random planes: fractured facets instead of a noisy potato."""
    rnd = random.Random(seed); ext = Vector((max(abs(v.co.x) for v in bm.verts), max(abs(v.co.y) for v in bm.verts), max(abs(v.co.z) for v in bm.verts)))
    for _ in range(count):
        n = rnd_unit(rnd); n.z += bias_up; n.normalize()
        reach = abs(n.x) * ext.x + abs(n.y) * ext.y + abs(n.z) * ext.z; d = reach * rnd.uniform(*keep)
        for v in bm.verts:
            s = v.co.dot(n) - d
            if s > 0: v.co -= n * s * soften
    bm.normal_update()

def blob(size, subdiv, seed, flat=.3, sharp=.6, cuts=9):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1)
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    for v in bm.verts:
        p = v.co.copy(); d = noise.fractal(p * 1.2 + off, .5, 2.0, 4) * .22 + noise.noise(p * 5 + off) * .035
        v.co = p * (1 + d); v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    plane_cut(bm, seed, cuts)
    for v in bm.verts:  # weathered micro relief after cutting + flat buried base
        v.co += v.normal * noise.noise(v.co * 3.3 + off) * .03 * max(size)
        if v.co.z < -size[2] * flat: v.co.z = -size[2] * flat + (v.co.z + size[2] * flat) * .12
    bm.normal_update(); return bm

def merge(bm, part, m):
    part.transform(m); tmp = bpy.data.meshes.new('t'); part.to_mesh(tmp); part.free(); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)

def slab(size, subdiv, seed):
    """Bedded slab: flattened, plane-cut, with an eroded rounded rim."""
    bm = blob((size[0], size[1], size[2]), subdiv, seed, flat=.9, cuts=7)
    for v in bm.verts: v.co.z = max(-size[2] * .8, min(size[2] * .8, v.co.z * 1.25))
    bm.normal_update(); return bm

def rock(name, lod, kind):
    sub = [4, 3, 2][lod]
    if kind == 'pebbles':
        bm = bmesh.new()
        for k in range(7):
            r = random.Random(k); s = .14 + r.random() * .14
            merge(bm, blob((s * 1.3, s, s * .65), [2, 1, 1][lod], k + 1, .2, cuts=4 if lod == 0 else 2), Matrix.Translation((r.uniform(-.9, .9), r.uniform(-.9, .9), s * .35)) @ Matrix.Rotation(r.random() * 6, 4, 'Z'))
        bm.normal_update(); return rock_obj(name, bm)
    sub = [5, 4, 3][lod]
    if kind == 'boulder_a': bm = blob((1.5, 1.2, 1.0), sub, 3, .35, cuts=10)
    elif kind == 'boulder_b': bm = blob((2.2, 1.4, 1.3), sub, 8, .3, cuts=14)
    elif kind == 'sea_cliff':
        bm = blob((6.0, 3.2, 5.0), sub, 13, .15, cuts=18)
        for v in bm.verts:  # steep seaward face, wave-cut notch, vertical joints
            if v.co.y < 0: v.co.y *= .55; v.co.y -= max(0, .9 - abs(v.co.z + 2.8)) * .9
            j = abs(math.sin(v.co.x * 1.3 + noise.noise(v.co * .4) * 1.5)); v.co.y += (j ** 8) * .25 * (1 if v.co.y < 0 else 0)
        bm.normal_update()
    elif kind == 'strata':  # bedded slabs of varying thickness, offset and slightly dipping
        bm = bmesh.new(); z = .0
        for k in range(6):
            r = random.Random(40 + k); t = r.uniform(.28, .6)
            merge(bm, slab((3.5 - k * .42 + r.uniform(-.3, .3), 2.5 - k * .28, t), [4, 3, 2][lod], 20 + k), Matrix.Translation((k * .3 - .6 + r.uniform(-.2, .2), k * .18 - .3, z + t)) @ Matrix.Rotation(k * .17 + r.uniform(-.1, .1), 4, 'Z') @ Matrix.Rotation(.06, 4, 'X'))
            z += t * 1.55
        bm.normal_update()
    return rock_obj(name, bm)

# ---------------- INDUSTRIAL (v3) ----------------
def box_mesh(bm, size, at, rot=0.0, bevel=0.0):
    tmp = bmesh.new(); bmesh.ops.create_cube(tmp, size=1)
    for v in tmp.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel: bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bevel, segments=1, affect='EDGES')
    tmp.transform(Matrix.Translation(at) @ Matrix.Rotation(rot, 4, 'Z'))
    me = bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)

def cyl_mesh(bm, r, h, at, segs, axis='Z'):
    tmp = bmesh.new(); bmesh.ops.create_cone(tmp, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=h)
    if axis == 'X': tmp.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    tmp.transform(Matrix.Translation(at)); me = bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)

def solid(name, parts):
    """parts: {slot: bmesh}; world-space triplanar at runtime, COLOR_0 = (cavity, 0, tone, 1)."""
    for slot, bm in parts.items():
        if not bm.faces: bm.free(); continue
        col = bm.loops.layers.color.new('Col')
        for f in bm.faces:
            for lp in f.loops: lp[col] = (1, 0, noise.noise(lp.vert.co * .4) * .5 + .5, 1)
        me = bpy.data.meshes.new(f'{name}__{slot}'); bm.to_mesh(me); bm.free(); activate_color(me)
        o = bpy.data.objects.new(f'{name}__{slot}', me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials[slot])

def industrial(name, lod):
    rnd = random.Random(hash(name) % 1000); P = lambda: bmesh.new(); seg = [16, 10, 6][lod]
    if name == 'pier_deck':  # 4 x 14 m timber deck on pilings with cross beams
        wood, metal = P(), P()
        n = [18, 9, 1][lod]
        for k in range(n):
            w = 4.0 / n; box_mesh(wood, (w - (.02 if n > 1 else 0), 14, .08), Vector((-2 + (k + .5) * w, 0, 1.6 + rnd.uniform(-.01, .01))))
        for y in (-6.5, -2.2, 2.2, 6.5):
            box_mesh(wood, (4.2, .22, .2), Vector((0, y, 1.45)))
            for x in (-1.9, 1.9): cyl_mesh(wood, .16, 3.6, Vector((x, y, -.2)), [10, 6, 4][lod])
        if lod < 2:
            for y in (-6.5, 2.2): box_mesh(metal, (.06, 4.4, .06), Vector((0, y + 2.1, 1.35)), math.pi / 2)
        solid(f'{name}__lod{lod}', {'wood': wood, 'rust': metal})
    elif name == 'plastic_crate':
        pl = P(); box_mesh(pl, (.6, .4, .32), Vector((0, 0, .16)), bevel=.02 if lod == 0 else 0)
        if lod == 0:
            for x in (-.25, .25): box_mesh(pl, (.04, .42, .2), Vector((x, 0, .18)))
        solid(f'{name}__lod{lod}', {'plastic': pl})
    elif name == 'plastic_barrel':
        pl = P(); cyl_mesh(pl, .29, .88, Vector((0, 0, .44)), seg)
        for z in (.28, .6): cyl_mesh(pl, .3, .04, Vector((0, 0, z)), seg)
        solid(f'{name}__lod{lod}', {'plastic': pl})
    elif name == 'jersey_barrier':
        c = P(); box_mesh(c, (.6, 3.0, .3), Vector((0, 0, .15)), bevel=.03 if lod == 0 else 0); box_mesh(c, (.24, 3.0, .55), Vector((0, 0, .57)), bevel=.03 if lod == 0 else 0)
        solid(f'{name}__lod{lod}', {'concrete': c})
    elif name == 'railing':
        m = P()
        for x in [i * .9 - 2.7 for i in range(7)]: cyl_mesh(m, .03, 1.1, Vector((x, 0, .55)), [8, 5, 4][lod])
        for z in (.55, 1.08): cyl_mesh(m, .025, 5.5, Vector((0, 0, z)), [8, 5, 4][lod], 'X')
        solid(f'{name}__lod{lod}', {'paint': m})
    elif name == 'container_short':  # 6 m container: painted shell with corrugation, rusted lower band
        p, r = P(), P()
        box_mesh(p, (6.0, 2.4, 2.4), Vector((0, 0, 1.3)))
        if lod == 0:
            for k in range(24): box_mesh(p, (.08, 2.46, 2.2), Vector((-2.9 + k * .25, 0, 1.3)))
        box_mesh(r, (6.06, 2.46, .25), Vector((0, 0, .125)))
        solid(f'{name}__lod{lod}', {'paint': p, 'rust': r})

def export(path, report):
    for o in bpy.context.scene.objects: report[o.name] = tris(o)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)

report = {}
reset()
for lod in range(3):
    conifer('spruce', lod, 101, 'spruce'); conifer('pine', lod, 202, 'pine'); conifer('fir', lod, 303, 'fir')
    broadleaf('oak', lod, 404, 'oak'); broadleaf('birch', lod, 505, 'birch')
    shrub('bush', lod, 606, 'bush'); shrub('fern', lod, 707, 'fern'); shrub('juniper', lod, 808, 'juniper'); shrub('bilberry', lod, 616, 'bilberry')
    shrub('marram', lod, 909, 'marram'); shrub('seagrass', lod, 1010, 'seagrass')
    deadwood('stump', lod, 1111, 'stump'); deadwood('log', lod, 1212, 'log'); deadwood('twigs', lod, 1313, 'twigs')
export(os.path.join(out_dir, 'vegetation.glb'), report)
reset()
for lod in range(3):
    for k in ('pebbles', 'boulder_a', 'boulder_b', 'sea_cliff', 'strata'): rock(f'{k}__lod{lod}__rock', lod, k)
export(os.path.join(out_dir, 'rocks.glb'), report)
reset()
for lod in range(3):
    for k in ('pier_deck', 'plastic_crate', 'plastic_barrel', 'jersey_barrier', 'railing', 'container_short'): industrial(k, lod)
export(os.path.join(out_dir, 'industrial.glb'), report)
print('ENV_ART_TRIS ' + json.dumps(report))
