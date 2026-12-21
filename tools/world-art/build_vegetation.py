# Tideland world art (v0.19): vegetation v4. Original, procedural, no external sources.
# blender -b --factory-startup -P tools/world-art/build_vegetation.py -- <outDir> <group>[,<group>...]
# Groups write one GLB each: spruce fir pine oak birch beech palm deadwood understory. Existing v1-v3 sets are untouched.
# Nodes "<asset>__lod<k>__<slot>", k=0..2. Slots: foliage (shared 4x4 atlas textures-v4/foliage-atlas, stem root of every card
# sits on its twig), cbark / bark / birchbark (UV u around, v along 1.2 m). COLOR_0 = tint x crown occlusion; alpha = sway weight.
import bpy, sys, math, random, os, json
from mathutils import Vector, noise
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; GROUPS = argv[1].split(',')
CELLS = ['spruce', 'fir', 'pine', 'dead', 'oak', 'birch', 'beech', 'palm', 'fern', 'bilberry', 'grass', 'drygrass', 'meadow', 'flax', 'heather', 'reed']
Z = Vector((0, 0, 1)); TAU = math.tau; REPORT = {}
def hdir(a, z=0.): return Vector((math.cos(a), math.sin(a), z))
def runit(r):
    while True:
        v = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)))
        if .05 < v.length <= 1: return v.normalized()

class Tree:
    def __init__(s): s.g = {}
    def slot(s, n): return s.g.setdefault(n, dict(v=[], f=[], uv=[], c=[], n=[]))
    def tube(s, pts, radii, sides, slot, tint=(1, 1, 1), flare=0., seed=0, cap=False, top=None, sway=None):
        """Bark tube. flare: root buttresses near the base; top: tint blended in towards the end; cap: closed cut face."""
        G = s.slot(slot); base = len(G['v']); L = 0; fr = None; n = len(pts); wrap = max(1, round(max(radii) * TAU / .55))
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); fr = d.orthogonal().normalized() if fr is None else fr; fr = (fr - d * fr.dot(d)).normalized(); sd = d.cross(fr)
            if i: L += (p - pts[i - 1]).length
            f = i / (n - 1); tc = tint if top is None else tuple(a + (b - a) * max(0, min(1, (f - .25) * 2.2)) for a, b in zip(tint, top))
            for k in range(sides + 1):
                a = k / sides * TAU; r = radii[i]
                if flare: r *= 1 + flare * math.exp(-L * 3.2) * (.45 + .55 * math.cos(a * 5 + seed) ** 2) + .05 * noise.noise(Vector((math.cos(a), math.sin(a), L * .8 + seed)))
                o = fr * math.cos(a) + sd * math.sin(a); G['v'].append(p + o * r); G['n'].append(o); sw = 0 if sway is None else sway * f
                G['uv'].append((k / sides * wrap, L / 1.2)); ao = .62 + .38 * min(1, L * 1.6) if flare else 1; G['c'].append((tc[0] * ao, tc[1] * ao, tc[2] * ao, 1 - sw))
        for i in range(n - 1):
            for k in range(sides): a = base + i * (sides + 1) + k; G['f'].append((a, a + 1, a + sides + 2, a + sides + 1))
        if cap:
            for end in ((0, -1), (n - 1, 1)) if cap == 'both' else ((n - 1, 1),):
                e, sg = end; c = len(G['v']); d = (pts[e] - pts[e - 1 if e else 1]).normalized() * (1 if e else 1)
                G['v'].append(pts[e] + d * radii[e] * .06); G['n'].append(d); G['uv'].append((.5, .5)); G['c'].append((1.9, 1.55, 1.1, 1)); ring = []
                for k in range(sides): q = G['v'][base + e * (sides + 1) + k]; ring.append(len(G['v'])); G['v'].append(q.copy()); G['n'].append(d); G['uv'].append((.5 + .1 * math.cos(k), .5 + .1 * math.sin(k))); G['c'].append((1.7, 1.35, .95, 1))
                for k in range(sides): t = (c, ring[k], ring[(k + 1) % sides]); G['f'].append(t if e else t[::-1])
    def card(s, root, d, face, L, W, cell, centre, tint=1., fold=.35, bend=0., segs=1, up=.35, color=None, nmix=.7):
        """Spray card: its stem root sits at `root`, grows along d, faces `face`; folded along the stem (4 triangles per segment)."""
        G = s.slot('foliage'); i = CELLS.index(cell); cu, cv = i % 4, i // 4; d = d.normalized(); sd = d.cross(face)
        if sd.length < 1e-3: sd = d.orthogonal()
        sd.normalize(); nn = sd.cross(d); col = color or (1, 1, 1); e = .006; b0 = len(G['v']); cols = (-1, 0, 1) if fold else (-1, 1)
        for j in range(segs + 1):
            t = j / segs; p = root + d * L * t - Z * bend * L * t * t
            for x in cols:
                q = p + sd * x * W / 2 - nn * abs(x) * fold * W / 2; G['v'].append(q); out = q - centre; out.z = out.z * .7 + up * out.length; out = out.normalized() if out.length > 1e-4 else Z
                m = out * nmix + nn * (1 - nmix) * (1 if nn.dot(out) > 0 else -1); G['n'].append(m.normalized()); u = .5 + x * (.5 - e)
                G['uv'].append(((cu + u) / 4, 1 - (cv + 1 - (e * .3 + t * (1 - 2 * e))) / 4)); k = tint * (.90 + .14 * t); G['c'].append((col[0] * k, col[1] * k, col[2] * k, 0))
        w = len(cols)
        for j in range(segs):
            for k in range(w - 1): a = b0 + j * w + k; G['f'].append((a, a + 1, a + w + 1, a + w))
    def shade(s, centre, rad, lo=.55, hi=1.08):
        """Crown occlusion: cards near the crown core or on its underside get darker, the lit rim stays bright."""
        G = s.g.get('foliage')
        if not G: return
        for i, v in enumerate(G['v']):
            q = Vector(((v.x - centre.x) / rad.x, (v.y - centre.y) / rad.y, (v.z - centre.z) / rad.z)); k = lo + (hi - lo) * min(1, max(0, q.length * .85 + q.z * .22 - .05)) ** 1.3; c = G['c'][i]; G['c'][i] = (c[0] * k, c[1] * k, c[2] * k, c[3])
    def emit(s, name):
        t = 0
        for slot, G in s.g.items():
            me = bpy.data.meshes.new(f'{name}__{slot}'); me.from_pydata([tuple(v) for v in G['v']], [], G['f']); me.update()
            uv = me.uv_layers.new(name='UVMap'); ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
            for l in me.loops: uv.data[l.index].uv = G['uv'][l.vertex_index]
            for i, c in enumerate(G['c']): ca.data[i].color = (min(1, c[0] * .5), min(1, c[1] * .5), min(1, c[2] * .5), c[3])  # stored at half range: runtime multiplies by 2
            for p in me.polygons: p.use_smooth = True
            me.normals_split_custom_set_from_vertices([tuple(n) for n in G['n']]); me.color_attributes.active_color_name = 'Col'; me.color_attributes.render_color_index = 0
            m = bpy.data.materials.get(slot) or bpy.data.materials.new(slot); me.materials.append(m); o = bpy.data.objects.new(f'{name}__{slot}', me); bpy.context.scene.collection.objects.link(o); t += sum(len(p.vertices) - 2 for p in me.polygons)
        a, l = name.rsplit('__lod', 1); zs = [v.z for G in s.g.values() for v in G['v']]; xy = [math.hypot(v.x, v.y) for G in s.g.values() for v in G['v']]
        R = REPORT.setdefault(a, {'tris': [0, 0, 0]}); R['tris'][int(l)] = t
        if l == '0': R['height'] = round(max(zs), 2); R['radius'] = round(max(xy), 2)

def path(p, d, L, n, r, droop=0., wob=.08, lift=0.):
    pts = [p.copy()]; d = d.normalized()
    for i in range(n): d = (d + Vector((r.uniform(-wob, wob), r.uniform(-wob, wob), r.uniform(-wob, wob) * .5 - droop / n + lift * i / n / n))).normalized(); pts.append(pts[-1] + d * (L / n))
    return pts
def at(pts, t): x = min(max(t, 0), .9999) * (len(pts) - 1); i = int(x); return pts[i].lerp(pts[i + 1], x - i), (pts[i + 1] - pts[i]).normalized()
def trunk(H, r, lean=0., la=0., crook=.02, n=10): 
    ox, oy = r.uniform(0, 50), r.uniform(0, 50); return [Vector((math.cos(la) * lean * H * (i / n) ** 1.7 + noise.noise(Vector((ox, i * .45, 0))) * crook * H * (i / n), math.sin(la) * lean * H * (i / n) ** 1.7 + noise.noise(Vector((oy, i * .45, 5))) * crook * H * (i / n), H * i / n)) for i in range(n + 1)]

# ------------------------------------------------------------------ conifers with whorled branches (spruce, fir)
def whorled(name, seed, kind, H, R, start=.08, rb=None, lean=0., la=0., flag=0., dead=0., power=.9, dens=1., droop=None):
    """flag: wind-flagged crown, branches on the windward side stay short (exposed alpine and coastal variants)."""
    cell = kind; droop = droop if droop is not None else (.55 if kind == 'spruce' else .12); rb = rb or .011 * H + .06
    for lod in range(3):
        r = random.Random(seed); T = Tree(); tp = trunk(H, r, lean, la, .012 + flag * .02)
        T.tube(tp, [rb * (1 - .94 * i / 10) for i in range(11)], [10, 6, 4][lod], 'cbark', (.92, .88, .85), .55 if H > 4 else .2, seed, top=(.80, .74, .70), sway=.15)
        z = H * start; step = max(.15, H * .0285) / dens * [1, 1.3, 2.8][lod]; size0 = min(1.45, .32 + H * .085) * [1, 1.32, 2.0][lod]; k0 = r.random() * TAU
        while z < H * .965:
            t = (z / H - start) / (1 - start); env = (1 - t) ** power * (1 if t > .12 else .72 + t * 2.3); base, _ = at(tp, z / H); n = [6, 5, 4][lod] if t < .75 else 4; k0 += .9
            for k in range(n):
                a = k0 + k * TAU / n + r.uniform(-.28, .28); f = 1 - flag * (.5 + .5 * math.cos(a - la - math.pi)) if flag else 1; L = (R * env + .20 * min(1, H * .15)) * f * r.uniform(.74, 1.12)
                if r.random() < .05: continue
                rise = (-.12 if kind == 'spruce' else .10) + t * .75 + r.uniform(-.06, .06); pts = path(base + Vector((0, 0, r.uniform(-.3, .3) * step)), hdir(a, rise), L, 4, r, droop * (1 - t), .05, .5 if kind == 'spruce' else .2)
                if lod < 2 and L > [.7, 1.7][lod]: T.tube(pts[::(1 if lod == 0 else 2)], [rb * .17 * (1 - .8 * i / 4) for i in range(5)][::(1 if lod == 0 else 2)], 3, 'cbark', (.78, .72, .68), sway=.4)
                if dead and t < dead: 
                    if lod < 2: T.card(pts[1], pts[2] - pts[1], Z, L * .8, L * .7, 'dead', base, .9, 0 if lod else .2)
                    continue
                sz = min(size0, L * 1.02 + .08) * (1 - t * .25); face = Z; tip = max(0, L - sz * .92) / max(L, .01); shade = r.uniform(.90, 1.10); T_ = base - Z * H * .08
                p, d = at(pts, tip); T.card(p, d, face + hdir(a + 1.57) * r.uniform(-.55, .55), sz, sz * .92, cell, T_, shade, .42, .10 if kind == 'spruce' else 0, 1)
                m = int((L * tip) / (sz * [.40, .62, .9][lod]))
                for j in range(m):  # side sprays, alternating, growing forward from the branch
                    s2 = -1 if (j + k) % 2 else 1; q, dd = at(pts, tip * (.10 + .92 * (j + .6) / max(1, m))); side = dd.cross(Z).normalized() * s2; w = sz * r.uniform(.72, .95)
                    T.card(q, dd * .75 + side * r.uniform(.6, .95) - Z * (.18 if kind == 'spruce' else -.02), Z + side * r.uniform(.2, .9), w, w * .92, cell, T_, shade * r.uniform(.9, 1.06), .40)
                    if lod < 2 and r.random() < (.62 if kind == 'spruce' else .34): T.card(q, dd * .7 - Z * .5, side + hdir(a) * r.uniform(-.4, .4), w * .85, w * .8, cell, T_, shade * .88, 0)
            z += step * r.uniform(.86, 1.14)
        top, d = at(tp, .955); ts = max(.25, H * .075)
        for k in range(2 if lod < 2 else 1): T.card(top, d + Vector((0, 0, .5)), hdir(k * 1.6 + .4), ts, ts * .55, cell, top - Z * 2, 1.05, .2)
        if lod == 2:  # far silhouette: the spray cell is itself conifer-shaped, three upright cards carry the outline
            b0, _ = at(tp, start * .9); d0 = tp[-1] - b0
            for k in range(3): T.card(b0, d0, hdir(k * TAU / 6 + .3), d0.length, R * 1.95 * (1 - .4 * flag), cell, b0 + d0 * .25, .92, 0)
        T.shade(Vector((lean * H * .4 * math.cos(la), lean * H * .4 * math.sin(la), H * .42)), Vector((R * .95, R * .95, H * .6)), .50); T.emit(f'{name}__lod{lod}')

# ------------------------------------------------------------------ scots pine: bare warm trunk, tufted plates
def pine(name, seed, H, R, start, lean=0., la=0., flat=.55, nb=15, crook=.05, rb=None, flag=0.):
    rb = rb or .012 * H + .07
    for lod in range(3):
        r = random.Random(seed); T = Tree(); tp = trunk(H * .97, r, lean, la, crook); T.tube(tp, [rb * (1 - .82 * i / 10) for i in range(11)], [10, 6, 4][lod], 'cbark', (.95, .86, .80), .4 if H > 4 else .1, seed, top=(1.55, .96, .62), sway=.15)
        if lod == 0 and H > 8:
            for k in range(7): a = r.random() * TAU; b, _ = at(tp, r.uniform(.25, start)); T.tube(path(b, hdir(a, .1), r.uniform(.4, 1.3), 2, r, .2), [.035, .022, .008], 3, 'cbark', (.72, .66, .62))
        for k in range(nb):
            t = (k + .5) / nb; h = start + (1 - start) * t ** .85 * .97; a = k * 2.399 + r.uniform(-.4, .4); b, _ = at(tp, h); f = 1 - flag * (.5 + .5 * math.cos(a - la - math.pi)); L = R * math.sin(math.pi * (.22 + .70 * t)) ** .7 * r.uniform(.72, 1.1) * f + .12
            pts = path(b, hdir(a, .28 + t * .6), L, 4, r, .12, .16, .9); 
            if lod < 2: T.tube(pts[::(1 if lod == 0 else 2)], [rb * .30 * (1 - .75 * i / 4) for i in range(5)][::(1 if lod == 0 else 2)], [4, 3][min(lod, 1)], 'cbark', (1.35, .88, .60), sway=.4)
            ends = [pts]
            if L > .8:
                for j in range([5, 4, 0][lod] if L > 1.6 else [3, 2, 0][lod]):
                    q, d = at(pts, .32 + .62 * j / 5); s2 = -1 if j % 2 else 1; side = d.cross(Z).normalized() * s2; sub = path(q, d * .6 + side * .8 + Z * r.uniform(.15, .5), L * r.uniform(.30, .46), 2, r, 0, .15, .5); ends.append(sub)
                    if lod == 0: T.tube(sub, [.034, .024, .012], 3, 'cbark', (1.2, .82, .6), sway=.5)
            sz = min(.98, .28 + H * .05) * [1, 1.4, 2.0][lod]
            for E in ends:
                c = at(E, .55)[0] - Z * .9
                for j in range([6, 4, 6][lod]):
                    q, d = at(E, .5 + .5 * (j % 3) / 2 if lod < 2 else .3 + .14 * j); o = hdir(j * 2.4 + k, r.uniform(.35, 1.0)); w = sz * r.uniform(.82, 1.15); T.card(q - Z * w * .12, d * .55 + o * .8, Z * flat + runit(r) * 1.0, w, w * .92, 'pine', c, r.uniform(.88, 1.12), [.22, .22, 0][lod])
        T.shade(Vector((lean * H * .6 * math.cos(la), lean * H * .6 * math.sin(la), H * (.5 + start * .5))), Vector((R, R, H * (1 - start) * .62)), .60); T.emit(f'{name}__lod{lod}')

# ------------------------------------------------------------------ broadleaves: recursive scaffold, sprays on real twigs
BL = {'oak': dict(slot='bark', tint=(.95, .92, .88), spread=.95, up=.25, kink=.26, card=1.25), 'birch': dict(slot='birchbark', tint=(1.30, 1.28, 1.24), spread=.62, up=.42, kink=.12, card=1.0), 'beech': dict(slot='bark', tint=(1.45, 1.45, 1.42), spread=.62, up=.5, kink=.12, card=1.15)}
def broad(name, seed, kind, H, R, fork=.3, stems=1, lean=0., la=0., rb=None, dens=1., gnarl=1., flag=0.):
    P = BL[kind]; rb = rb or .018 * H + .07; card = min(P['card'], .30 + H * .10)
    for lod in range(3):
        r = random.Random(seed); T = Tree(); twigs = []; C = Vector((lean * H * .5 * math.cos(la), lean * H * .5 * math.sin(la), H * (.5 + fork * .42))); RAD = Vector((R, R, H * (1 - fork) * .60))
        def inside(p): q = p - C; return (q.x / RAD.x) ** 2 + (q.y / RAD.y) ** 2 + (q.z / RAD.z) ** 2
        def grow(p, d, L, rad, depth):
            pts = path(p, d, L, 3 if depth else 4, r, 0, P['kink'] * gnarl, .25)
            for i, q in enumerate(pts):  # keep the scaffold inside an uneven crown envelope
                if depth and inside(q) > 1.0: pts = pts[:max(2, i + 1)]; break
            n = len(pts)
            if depth <= [4, 2, 1][lod] and (rad > .012 or (lod and H > 4)):  # saplings drop the same thin twigs in every LOD
                T.tube(pts, [rad * (1 - .42 * i / max(1, n - 1)) for i in range(n)], [6, 4, 3][lod] if depth < 2 else 3, P['slot'], P['tint'] if kind != 'birch' or depth < 2 else (.62, .46, .40), sway=.1 * depth)
            if depth >= 2 or (depth == 1 and kind != 'oak'): twigs.append(pts)
            if depth >= 4 or inside(pts[-1]) > 1.05: return
            kids = 3 if depth < 3 else 2
            for k in range(kids):
                q, dd = at(pts, 1 if k == 0 else r.uniform(.45, .95)); a = r.random() * TAU; nd = dd * (.9 if k == 0 else .45) + hdir(a) * P['spread'] * r.uniform(.6, 1.2) + Z * P['up'] * r.uniform(.3, 1); grow(q, nd, L * r.uniform(.60, .80), rad * (.68 if k == 0 else .52), depth + 1)
        for s in range(stems):
            a = la + s * TAU / max(1, stems); fh = H * fork; tp = trunk(fh if kind == 'oak' else H * .82, r, lean + (.10 if stems > 1 else 0), a, .05 * gnarl, 8); o = hdir(a) * (.16 if stems > 1 else 0); tp = [p + o for p in tp]; end = .62 if kind == 'oak' else .16
            T.tube(tp, [rb * (.75 if stems > 1 else 1) * (1 - (1 - end) * i / 8) for i in range(9)], [11, 7, 4][lod], P['slot'], P['tint'], .55 if H > 4 else .15, seed + s, top=(1.45, 1.43, 1.38) if kind == 'birch' else None, sway=.1)
            if kind == 'oak':
                for k in range(5): grow(tp[-1] - Z * r.uniform(0, fh * .14), hdir(k * TAU / 5 + r.uniform(-.4, .4)) * r.uniform(.6, 1.1) + Z * r.uniform(.35, 1.1), H * .25, rb * .5, 1)
                grow(tp[-1], Z + hdir(r.random() * 6) * .2, H * .27, rb * .55, 1)
            else:
                m = int(11 / stems ** .5)
                for k in range(m):
                    t = (k + .4) / m; q, _ = at(tp, fork + .10 + (.9 - fork) * t * .98)
                    if inside(q) > 1.0 and t < .5: continue
                    grow(q, hdir(k * 2.399 + r.uniform(-.3, .3)) * (1 if kind == 'beech' else .8) + Z * (.45 + t * .8), H * .20 * (1.15 - t * .5), rb * .32 * (1 - t * .5), 2 if t > .7 else 1)
        want = [int(640 * dens), int(250 * dens), int(74 * max(.7, dens))][lod] if H > 4 else [120, 52, 18][lod]; r2 = random.Random(seed + 9); size = card * [1.06, 1.55, 2.5][lod]
        for i in range(want):
            tw = twigs[i % len(twigs)]; q, d = at(tw, 1 - .55 * r2.random() if i >= len(twigs) else 1); out = (q - C); out = Vector((out.x / RAD.x, out.y / RAD.y, out.z / RAD.z)); a = r2.random() * TAU
            if flag and math.cos(math.atan2(out.y, out.x) - la - math.pi) > 0 and r2.random() < flag * out.length: continue
            dd = d * .5 + out * .55 + hdir(a) * .75 + Z * (.15 if kind != 'birch' else -.35); w = size * r2.uniform(.75, 1.15)
            T.card(q - dd.normalized() * w * .18, dd, (out + Z * .6 + runit(r2) * .8), w, w * .95, kind, C - Z * RAD.z * .3, r2.uniform(.88, 1.12), [.28, .24, 0][lod], .12 if kind == 'birch' else .04)
        T.shade(C, RAD, .46); T.emit(f'{name}__lod{lod}')

def palm(name, seed, H, lean, la, n, L):
    for lod in range(3):
        r = random.Random(seed); T = Tree(); tp = trunk(H, r, lean, la, .02, 12 if lod == 0 else 6); m = len(tp) - 1
        T.tube(tp, [(.21 if i == 0 else .145 - .035 * i / m) * (.55 + H * .06) * (1 + (.09 if i % 2 else 0)) for i in range(m + 1)], [9, 6, 4][lod], 'bark', (1.15, 1.02, .86), .35, seed, sway=.2); top = tp[-1]; k_ = [n, int(n * .75), int(n * .55)][lod]
        for k in range(k_):
            t = k / k_; a = k * 2.399; el = 1.25 - t * 1.75; ll = L * r.uniform(.88, 1.1); d = hdir(a, el); T.card(top + hdir(a) * .05, d, Z + hdir(a) * -.2, ll, ll * [.62, .7, .8][lod], 'palm', top - Z * 1.2, r.uniform(.88, 1.1) * (1 - .2 * t), .38, .55 + .25 * t, [4, 3, 2][lod], color=(1, 1, 1) if t < .86 else (1.5, 1.15, .62))
        if lod == 0:
            for k in range(5): a = k * 1.3; q = top + hdir(a) * .17 - Z * .22; T.tube([q + Z * .13, q + Z * .06, q - Z * .06, q - Z * .13], [.03, .11, .11, .03], 6, 'bark', (.75, .82, .42))
        T.emit(f'{name}__lod{lod}')

# ------------------------------------------------------------------ deadwood
def snag(name, seed, H, slot, tint):
    for lod in range(3):
        r = random.Random(seed); T = Tree(); tp = trunk(H, r, .04, r.random() * 6, .03); rb = .02 * H + .06; T.tube(tp, [rb * (1 - .72 * i / 10) for i in range(11)], [10, 6, 4][lod], slot, tint, .5, seed, cap=True)
        for k in range([20, 10, 0][lod]):
            t = .25 + .72 * k / 20 * (1 if lod == 0 else 2); a = k * 2.4 + r.uniform(-.3, .3); b, _ = at(tp, t); L = H * .17 * (1.2 - t) * r.uniform(.4, 1.3) + .2; pts = path(b, hdir(a, r.uniform(-.1, .35)), L, 3, r, .1, .14); T.tube(pts, [rb * .2, rb * .15, rb * .09, .008], 3, slot, tint)
            if lod == 0 and k % 2: T.card(pts[1], pts[2] - pts[1], Z, L * .9, L * .8, 'dead', b, 1, 0)
        T.emit(f'{name}__lod{lod}')
def stump(name, seed, R, h, slot, tint, moss=(1, 1, 1)):
    for lod in range(3):
        r = random.Random(seed); T = Tree(); T.tube([Vector((0, 0, -.15)), Vector((0, 0, .02)), Vector((.01, 0, h * .4)), Vector((.02, .01, h))], [R * 1.12, R * 1.08, R * .98, R * .94], [16, 9, 6][lod], slot, tint, .75, seed, cap=True)
        for k in range([6, 4, 0][lod]): a = k * TAU / 6 + r.uniform(-.3, .3); T.tube([hdir(a) * R * .7 + Z * h * .32, hdir(a) * R * 1.35 + Z * .06, hdir(a + .15) * R * 2.3 - Z * .10], [R * .32, R * .22, R * .06], 5, slot, tint)
        if lod == 0: 
            for k in range(5): a = r.random() * TAU; T.card(hdir(a) * R * 1.15, hdir(a) * .7 + Z, hdir(a), .34, .3, 'fern' if k % 2 else 'bilberry', Vector((0, 0, -.3)), 1, .2)
        T.emit(f'{name}__lod{lod}')
def fallen(name, seed, L, R, slot, tint, plate=False, broken=True, cell=None):
    for lod in range(3):
        r = random.Random(seed); T = Tree(); n = 9; pts = [Vector((L * (i / n - .5), noise.noise(Vector((i * .5, seed, 0))) * L * .03, R * .82 + (.55 * R if plate and i < 2 else 0) * (1 - i / 2) + noise.noise(Vector((i * .6, 0, seed))) * .05)) for i in range(n + 1)]
        T.tube(pts, [R * (1 - .5 * i / n) for i in range(n + 1)], [12, 7, 5][lod], slot, tint, 0, seed, cap='both')
        for k in range([9, 5, 0][lod]):
            t = .3 + .66 * k / 9 * (1 if lod == 0 else 1.7); q, d = at(pts, t); a = r.uniform(-.2, math.pi + .2); o = Vector((.35, math.cos(a), max(.05, math.sin(a)))); ln = r.uniform(.35, 1.5); p2 = path(q, o, ln, 3, r, .1, .15); T.tube(p2, [R * .22, R * .17, R * .11, .01], 4, slot, tint)
            if cell and lod < 2: T.card(p2[1], p2[2] - p2[1], Z, ln * 1.1, ln, cell, q - Z, 1, .2, color=(1.6, .95, .5))
        if plate:
            c = pts[0]
            for k in range([13, 8, 5][lod]): a = k * TAU / 13 * (1 if lod == 0 else 1.6); o = Vector((-.12, math.cos(a), math.sin(a))); T.tube([c + o * R * .5, c + o * R * 1.9 + Vector((-.1, 0, 0)), c + o * R * r.uniform(2.6, 3.8) + Vector((r.uniform(-.4, .1), 0, 0))], [R * .34, R * .2, R * .04], 4, slot, (tint[0] * .7, tint[1] * .62, tint[2] * .55))
        elif lod == 0:
            for k in range(7): q, _ = at(pts, r.uniform(.1, .9)); T.card(q + Vector((0, r.choice((-1, 1)) * R * .8, -R * .6)), Vector((r.uniform(-.5, .5), r.choice((-1, 1)) * .5, 1)), Vector((0, 1, 0)), .42, .38, r.choice(('fern', 'grass', 'bilberry')), q - Z * .6, .95, .2)
        T.emit(f'{name}__lod{lod}')
def branches(name, seed):
    for lod in range(3):
        r = random.Random(seed); T = Tree()
        for k in range([14, 8, 4][lod]): a = r.random() * TAU; p = Vector((r.uniform(-.8, .8), r.uniform(-.8, .8), .04 + .02 * k * .6)); pts = path(p, hdir(a, .05), r.uniform(.6, 1.9), 3, r, .05, .2); T.tube(pts, [.045, .036, .026, .01], [5, 4, 3][lod], 'cbark', (.85, .82, .78))
        for k in range([5, 3, 0][lod]): a = r.random() * TAU; T.card(hdir(a) * .5 + Z * .1, hdir(a + 1, .15), Z, 1., .9, 'dead', Vector((0, 0, -1)), 1, 0)
        T.emit(f'{name}__lod{lod}')

# ------------------------------------------------------------------ understory
def tuft(name, seed, cell, n, h, w, spread, tilt, color=None, segs=2, bend=.12, tint=(.88, 1.12)):
    """Crossed, leaning cards around a common root."""
    for lod in range(3):
        r = random.Random(seed); T = Tree(); m = [n, max(3, int(n * .55)), max(2, int(n * .3))][lod]
        for k in range(m): a = k * 2.399 + r.uniform(-.2, .2); o = hdir(a) * spread * math.sqrt((k + .3) / m); hh = h * r.uniform(.78, 1.14); T.card(o - Z * .03, Z + hdir(a) * tilt * r.uniform(.6, 1.3) * (k + .5) / m * 1.4, hdir(a, .15) + runit(r) * .3, hh, w * r.uniform(.85, 1.12) * [1, 1.2, 1.5][lod], cell, Vector((0, 0, -h * .9)), r.uniform(*tint), .22 if lod == 0 else 0, bend, [segs, 1, 1][lod], color=color, nmix=.85)
        T.emit(f'{name}__lod{lod}')
def fern(name, seed, n, L):
    n = int(n * 1.35)
    for lod in range(3):
        r = random.Random(seed); T = Tree(); m = [n, int(n * .7), max(4, int(n * .5))][lod]
        for k in range(m): t = k / m; a = k * 2.399; l = L * r.uniform(.8, 1.1) * (1 - .25 * t); T.card(hdir(a) * .03, hdir(a, 1.9 + 1.1 * t), Z - hdir(a) * .9, l, l * .50, 'fern', Vector((0, 0, -.25)), r.uniform(.85, 1.15), .16, .52, [4, 2, 1][lod], nmix=.75)
        T.emit(f'{name}__lod{lod}')
def bush(name, seed, cell, R, h, n, slot='bark', tint=(.9, .85, .8), color=None, size=.62, up=.5):
    for lod in range(3):
        r = random.Random(seed); T = Tree(); C = Vector((0, 0, h * .42)); ends = []
        for k in range(8):
            a = k * 2.399; pts = path(hdir(a) * R * .1, hdir(a) * r.uniform(.4, 1.1) + Z * r.uniform(.7, 1.3), h * r.uniform(.5, .74), 3, r, .15, .2); ends.append(pts)
            if lod < 2: T.tube(pts, [.017 * h + .004, .013 * h + .003, .009 * h, .004], 4 if lod == 0 else 3, slot, tint, sway=.3)
        for i in range([int(n * 1.35), int(n * .6), max(6, int(n * .2))][lod]):
            d = runit(r); d.z = d.z * .75 + .22; p = C + Vector((d.x * R, d.y * R, d.z * h * .55)) * r.uniform(.4, .88); p.z = max(p.z, h * .12); b, _ = at(ends[i % 8], r.uniform(.4, 1)); q = b.lerp(p, .7); w = size * r.uniform(.8, 1.15) * [1, 1.45, 2.2][lod]; T.card(q - d * w * .25, d + Z * up, d + Z * .4 + runit(r) * .6, w, w * .95, cell, C - Z * h * .4, r.uniform(.88, 1.1), .25 if lod == 0 else 0, .08, color=color)
        T.shade(C, Vector((R, R, h * .6)), .52); T.emit(f'{name}__lod{lod}')

def g_spruce():
    whorled('spruce_a', 11, 'spruce', 17.5, 3.0, .07); whorled('spruce_b', 12, 'spruce', 14.0, 3.5, .04, power=.72); whorled('spruce_c', 13, 'spruce', 20.0, 2.7, .26, dead=.16, power=.8)
    whorled('spruce_alpine', 14, 'spruce', 6.2, 1.7, .03, lean=.10, la=.6, flag=.72, power=.7); whorled('spruce_young', 15, 'spruce', 5.2, 1.5, .02); whorled('spruce_sapling', 16, 'spruce', 1.5, .52, .03, rb=.022)
def g_fir():
    whorled('fir_a', 21, 'fir', 16.0, 2.6, .10, power=.62); whorled('fir_b', 22, 'fir', 11.5, 2.4, .03, power=.80); whorled('fir_young', 23, 'fir', 4.4, 1.35, .02); whorled('fir_sapling', 24, 'fir', 1.3, .5, .03, rb=.02)
def g_pine():
    pine('pine_a', 31, 17.5, 3.6, .58); pine('pine_b', 32, 13.0, 4.4, .46, crook=.09, nb=17); pine('pine_coast', 33, 7.8, 3.9, .38, lean=.34, la=.4, crook=.10, nb=14, flag=.55); pine('pine_young', 34, 5.0, 1.5, .16, nb=13, crook=.02); pine('pine_sapling', 35, 1.5, .5, .10, nb=7, crook=.02, rb=.024)
def g_oak():
    broad('oak_a', 41, 'oak', 12.5, 6.2, .27, dens=1.25); broad('oak_b', 42, 'oak', 15.0, 5.2, .36, dens=1.2); broad('oak_coast', 43, 'oak', 7.0, 4.4, .24, lean=.22, la=.5, gnarl=1.8, flag=.45); broad('oak_young', 44, 'oak', 5.4, 2.1, .30, rb=.085, dens=.6); broad('oak_sapling', 45, 'oak', 1.7, .7, .28, rb=.02)
def g_birch():
    broad('birch_a', 51, 'birch', 14.5, 3.1, .28); broad('birch_b', 52, 'birch', 12.0, 3.6, .24, stems=3, dens=1.15); broad('birch_young', 53, 'birch', 6.0, 1.5, .2, rb=.055, dens=.5); broad('birch_sapling', 54, 'birch', 2.0, .6, .2, rb=.016)
def g_beech():
    broad('beech_a', 61, 'beech', 16.5, 5.0, .26, dens=1.3); broad('beech_b', 62, 'beech', 13.0, 4.6, .16, dens=1.2); broad('beech_young', 63, 'beech', 5.5, 1.9, .15, rb=.07, dens=.6); broad('beech_sapling', 64, 'beech', 1.8, .7, .15, rb=.017)
def g_palm():
    palm('palm_a', 71, 8.5, .16, .3, 22, 3.1); palm('palm_b', 72, 6.2, .42, 2.0, 20, 2.9); palm('palm_young', 73, 1.3, .06, 1., 12, 1.9)
def g_deadwood():
    snag('snag_conifer', 81, 11.0, 'cbark', (1.25, 1.2, 1.14)); snag('snag_broad', 82, 6.5, 'bark', (1.2, 1.15, 1.1)); stump('stump_conifer', 83, .34, .42, 'cbark', (.95, .9, .86)); stump('stump_oak', 84, .52, .5, 'bark', (.95, .92, .88)); stump('stump_birch', 85, .24, .36, 'birchbark', (1.2, 1.18, 1.14))
    fallen('log_conifer', 86, 8.0, .34, 'cbark', (.9, .86, .82)); fallen('log_birch', 87, 6.0, .20, 'birchbark', (1.15, 1.12, 1.08)); fallen('log_mossy', 88, 5.0, .42, 'bark', (.72, .86, .55)); fallen('windthrow_spruce', 89, 12.0, .36, 'cbark', (.95, .9, .86), plate=True, cell='spruce'); branches('branch_litter', 90)
def g_understory():
    fern('fern_a', 101, 13, 1.05); fern('fern_b', 102, 9, .72); bush('bilberry_a', 103, 'bilberry', .55, .42, 34, size=.42, up=.9); bush('bilberry_b', 104, 'bilberry', .85, .5, 52, size=.45, up=.9); bush('berry_bush', 105, 'bilberry', .8, 1.0, 74, size=.52, up=.6)
    bush('shrub_hazel', 106, 'beech', 1.25, 2.1, 95, size=.80); bush('shrub_oak', 107, 'oak', .95, 1.2, 60, size=.72); bush('shrub_willow', 108, 'birch', 1.3, 1.7, 90, size=.75, color=(.85, 1.02, .95)); bush('juniper', 109, 'fir', .8, 1.35, 72, size=.58, color=(1.05, 1.05, 1.15), up=1.2, slot='cbark')
    tuft('grass_a', 110, 'grass', 8, .62, .60, .20, .5); tuft('grass_b', 111, 'grass', 14, .42, .5, .42, .6); tuft('drygrass_a', 112, 'drygrass', 9, .85, .72, .22, .45); tuft('drygrass_b', 113, 'drygrass', 13, .55, .55, .42, .6); tuft('meadow_white', 114, 'meadow', 8, .60, .60, .28, .4); tuft('meadow_mix', 115, 'meadow', 12, .48, .55, .45, .5)
    tuft('flax_a', 116, 'flax', 9, .88, .72, .22, .35); tuft('flax_b', 117, 'flax', 6, .66, .6, .16, .35); tuft('heather_a', 118, 'heather', 11, .42, .5, .30, .7); tuft('heather_b', 119, 'heather', 17, .38, .48, .52, .7); tuft('reed_a', 120, 'reed', 9, 1.75, 1.25, .35, .25); tuft('reed_b', 121, 'reed', 14, 1.45, 1.1, .65, .3)
os.makedirs(OUT, exist_ok=True)
for g in GROUPS:
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear(); globals()['g_' + g]()
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{g}.glb'), export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    json.dump(REPORT, open(os.path.join(OUT, f'{g}.json'), 'w'), indent=1); print('VEG', g, {k: (v['tris'], v['height'], v['radius']) for k, v in REPORT.items()}, os.path.getsize(os.path.join(OUT, f'{g}.glb')), flush=True)
