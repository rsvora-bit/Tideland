# Tideland world art (v0.20): new and reworked items on the ground and in the hand. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_items_v7.py -- <outDir> [items_v7,held_v7] [<ItemId>,...]
# Same helpers, node names (<asset>__lod<k>__<slot>[__<part>]), units and surfaces as build_stations_v6.py, which is only read. Front of an item = Blender -Y = glTF +Z.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = os.environ.get('TIDELAND_ART_TOOLS', HERE)
exec(compile(open(os.path.join(BASE, 'build_stations_v6.py')).read().replace("HERE = os.path.dirname(os.path.abspath(__file__));", "HERE = BASE;").split("for g in (argv[1]")[0], 'build_stations_v6', 'exec'))
from mathutils.geometry import delaunay_2d_cdt
OLDER = {k for k in globals() if k[:3] in ('st_', 'it_', 'ct_')}

# ------------------------------------------------------------------ shapes
_lathe = lathe
def lathe(a, slot, prof, *q, colour=None, **k): _lathe(a, slot, prof, *q, colour=(lambda p: (lambda m: m if isinstance(m, tuple) else (m,) * 3)(colour(p))) if colour else None, **k)
def skin(a, slot, verts, faces, uv, at=(0, 0, 0), rot=(0, 0, 0), tint=1., colour=None, part='', fix=True):
    """Mesh from vertices and faces; `uv[i]` belongs to vertex i, or uv(p); `colour(p)` multiplies the tint at a vertex."""
    g = bmesh.new(); vs = [g.verts.new(v) for v in verts]; idx = {v: i for i, v in enumerate(vs)}; look = {}
    for k, f in enumerate(faces):
        try: nf = g.faces.new([vs[i] for i in f])
        except ValueError: continue
        look[nf] = {tuple(round(c, 7) for c in vs[i].co): (uv(vs[i].co, k) if callable(uv) else uv[k][j] if isinstance(uv[0], list) else uv[i]) for j, i in enumerate(f)}
    if fix: bmesh.ops.recalc_face_normals(g, faces=g.faces[:])
    pos = [[v.co.copy() for v in f.verts] for f in g.faces]
    a._put(slot, g, Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(), tint, part, lambda p, f: look[f][tuple(round(c, 7) for c in p)])
    if colour:
        real = 'wood' if slot == 'planks' else slot; bm = a.g[(real, part)]; bm.faces.ensure_lookup_table(); col = bm.loops.layers.float_color['Col']; first = len(bm.faces) - len(pos)
        for i, ps in enumerate(pos):
            for l, p in zip(bm.faces[first + i].loops, ps): c, m = l[col], colour(p); m = m if isinstance(m, tuple) else (m,) * 3; l[col] = (c[0] * m[0], c[1] * m[1], c[2] * m[2], 1)
def curve(pts, n, closed=False):
    """Catmull-Rom through the points, n samples per span."""
    P = [V(p) for p in pts]; L = len(P); out = []
    for i in range(L if closed else L - 1):
        p0, p1, p2, p3 = (P[(i - 1) % L], P[i], P[(i + 1) % L], P[(i + 2) % L]) if closed else (P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, L - 1)])
        for k in range(n): t = k / n; out.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    if not closed: out.append(P[-1].copy())
    return out
def sweep(a, slot, pts, r, k=2, seg=10, n=6, tint=1., colour=None, closed=False, part='', at=(0, 0, 0), rot=(0, 0, 0), noi=0., flat=1., up=None):
    """One smooth tube through the points. r: number or r(t) for t 0..1; noi: uneven radius; flat: height / width of the section."""
    if a.skip(k): return
    n = max(1, [n, (n + 1) // 2, max(1, n // 4)][a.lod]); m = [seg, max(4, int(seg * .6)), 4 if seg > 5 else 3][a.lod]; C = curve(pts, n, closed) if n > 1 or closed else [V(p) for p in pts]; N = len(C); T = []
    for i in range(N): d = (C[(i + 1) % N] - C[i - 1]) if closed else (C[min(i + 1, N - 1)] - C[max(i - 1, 0)]); T.append(d.normalized() if d.length > 1e-9 else V((0, 0, 1)))
    x = (V(up) if up else (V((0, 0, 1)) if abs(T[0].z) < .9 else V((1, 0, 0)))); x = (x - T[0] * x.dot(T[0])).normalized(); vs, uv, L = [], [], 0; of = a.r.random() * 5
    for i in range(N):
        x = (x - T[i] * x.dot(T[i])).normalized(); y = T[i].cross(x); L += (C[i] - C[i - 1]).length if i else 0; R = r(i / max(1, N - 1)) if callable(r) else r
        for j in range(m + 1): w = j / m * 2 * pi; q = R * (1 + (noise.noise(V((math.cos(w) * 1.3, math.sin(w) * 1.3, L * 14 + of))) * noi if noi else 0)); vs.append(C[i] + y * math.cos(w) * q + x * math.sin(w) * q * flat); uv.append((w * max(R, .004) + of, L + of))
    F = []; U = []
    for i in range(N if closed else N - 1):
        for j in range(m): q = [i * (m + 1) + j, i * (m + 1) + j + 1, ((i + 1) % N) * (m + 1) + j + 1, ((i + 1) % N) * (m + 1) + j]; F.append(q); U.append([uv[z] for z in q])
    # weld the seam so that normals are smooth across it
    keep = lambda z: z - m if z % (m + 1) == m else z
    F = [[keep(z) for z in f] for f in F]
    if not closed:
        for i, flip in ((0, True), (N - 1, False)): c = [i * (m + 1) + j for j in range(m)]; F.append(c[::-1] if flip else c); U.append([(vs[z].x * 1. + of, vs[z].y + vs[z].z) for z in F[-1]])
    used = sorted({z for f in F for z in f}); mp = {z: i for i, z in enumerate(used)}; skin(a, slot, [vs[z] for z in used], [[mp[z] for z in f] for f in F], U, at, rot, tint, colour, part)
def pelt(a, slot, outline, t, at=(0, 0, 0), rot=(0, 0, 0), k=2, soft=.05, wr=0., wf=7., grid=.035, n=6, tint=1., colour=None, part='', lift=None, round_=True, jag=0., seed=0, shape=None, uvs=1., relief=None):
    """Soft flat thing: hide, cloth, garment. Outline in x, y; thickness t with a rounded rim of width `soft`; wr: folds; lift(x, y): height of the middle surface; shape(p) bends it at the end."""
    if a.skip(k): return
    n = max(1, [n, (n + 1) // 2, max(1, n // 3)][a.lod]); C = curve([(p[0], p[1], 0) for p in outline], n, True) if round_ else [V((p[0], p[1], 0)) for p in outline]; o = V((seed * 3.1 + 7, seed * 1.7, 0)); grid *= [1, 1.8, 3.4][a.lod]
    if jag: C = [p + (p - sum(C, V((0, 0, 0))) / len(C)).normalized() * noise.noise(p * 34 + o) * jag for p in C]
    lo, hi = V((min(p.x for p in C), min(p.y for p in C), 0)), V((max(p.x for p in C), max(p.y for p in C), 0)); M = len(C); seg = [(C[i].xy, C[(i + 1) % M].xy) for i in range(M)]; R = random.Random(seed)
    def dist(q):
        best = 9
        for s, e in seg: d = e - s; u = max(0, min(1, (q - s).dot(d) / max(d.length_squared, 1e-12))); best = min(best, (q - s - d * u).length)
        return best
    def inside(q):
        c = False
        for s, e in seg:
            if (s.y > q.y) != (e.y > q.y) and q.x < (e.x - s.x) * (q.y - s.y) / (e.y - s.y) + s.x: c = not c
        return c
    P = [c.xy for c in C]; ny = max(1, int((hi.y - lo.y) / grid)); nx = max(1, int((hi.x - lo.x) / grid))
    for j in range(ny + 1):
        for i in range(nx + 1):
            q = V((lo.x + (i + .5 * (j % 2)) * grid + R.uniform(-.18, .18) * grid, lo.y + j * grid + R.uniform(-.18, .18) * grid)).xy
            if inside(q) and dist(q) > grid * .45: P.append(q)
    vv, _, ff, *_ = delaunay_2d_cdt(P, [(i, (i + 1) % M) for i in range(M)], [], 1, 1e-6); K = len(vv); top, bot = [], []
    for i, q in enumerate(vv):
        d = min(1, dist(q) / soft) if i >= 0 else 0; h = math.sqrt(max(0, 1 - (1 - d) ** 2)); p3 = V((q.x, q.y, 0)); w = (noise.fractal(p3 * wf + o, .6, 2, 3) * .5 + .5) * wr * (.35 + .65 * d); z = (lift(q.x, q.y) if lift else 0); top.append(V((q.x, q.y, z + t * (.30 + .70 * h) + w + (relief(q.x, q.y) * h if relief else 0)))); bot.append(V((q.x, q.y, z + t * .12 * (1 - h))))
    F = [list(f) for f in ff]; F = [f if (vv[f[1]] - vv[f[0]]).cross(vv[f[2]] - vv[f[0]]) > 0 else f[::-1] for f in F]; E = {}
    for f in F:
        for i in range(len(f)): E[(f[i], f[(i + 1) % len(f)])] = 1
    rim = [(s, e) for s, e in E if (e, s) not in E]; G = F + [[i + K for i in f[::-1]] for f in F] + [[e, s, s + K, e + K] for s, e in rim]; W = top + bot; flat = [(p.x * uvs, p.y * uvs) for p in W]
    if shape: W = [shape(p) for p in W]
    skin(a, slot, W, G, flat, at, rot, tint, colour, part)
def rope(a, pts, r=.012, k=2, tint=ROPE, slot='canvas', n=5, twist=.055, strands=3, closed=False, at=(0, 0, 0), rot=(0, 0, 0)):
    """Laid rope: real strands close by, one tube further away."""
    if a.lod or r < .004: return sweep(a, slot, pts, r * 1.02, k, 6, n, tint, closed=closed, at=at, rot=rot)
    C = curve(pts, max(2, n * 2), closed); C = C + [C[0].copy()] if closed else C; L = [0]
    for p, q in zip(C, C[1:]): L.append(L[-1] + (q - p).length)
    S = max(6, int(L[-1] / (twist / 3.6))); D = []; i = 0
    for s in range(S + 1):
        d = L[-1] * s / S
        while i < len(L) - 2 and L[i + 1] < d: i += 1
        u = (d - L[i]) / max(1e-9, L[i + 1] - L[i]); D.append((C[i].lerp(C[i + 1], u), (C[i + 1] - C[i]).normalized(), d))
    for q in range(strands):
        P = []; x = V((0, 0, 1)) if abs(D[0][1].z) < .9 else V((1, 0, 0))
        for p, t, d in D: x = (x - t * x.dot(t)).normalized(); y = t.cross(x); w = d / twist * 2 * pi + q / strands * 2 * pi; P.append(p + (x * math.cos(w) + y * math.sin(w)) * r * .52)
        sweep(a, slot, P, r * .56, k, 5, 1, tint, at=at, rot=rot)
def stitches(a, pts, gap=.018, L=.010, r=.0014, tint=(.75, .68, .50), slot='canvas', z=.0, k=0):
    """Row of single threads along a line that lies on a surface."""
    if a.skip(k): return
    pts = [(*q, 0)[:3] for q in pts]; C = curve(pts, 12) if len(pts) > 2 else [V(pts[0]).lerp(V(pts[1]), i / 40) for i in range(41)]; run = 0
    for p, q in zip(C, C[1:]):
        run += (q - p).length
        if run >= gap: run = 0; d = (q - p).normalized(); a.box(slot, (L, r * 2, r * 1.6), p + V((0, 0, z)), (0, 0, math.atan2(d.y, d.x)), k=k, bev=0, tint=tint)
def rust_at(seed, amount=0., base=(1, 1, 1), brown=(.95, .50, .26), f=9.):
    o = V((seed * 3.7, seed * 1.9, seed * 5.3))
    def c(p): n = noise.fractal(p * f + o, .8, 2, 3) * .9 + amount; t = min(1, max(0, (n - .1) * 2.4)); s = 1 + noise.noise(p * 7 + o) * .16; return tuple(s * (b * (1 - t) + r * t) for b, r in zip(base, brown))
    return c
def mound(a, slot, R, h, at=(0, 0, 0), k=2, noi=.25, tint=1., colour=None, seed=1, sx=1., sy=1.):
    pelt(a, slot, [(math.cos(i / 9 * 2 * pi) * R * sx * (1 + .10 * math.sin(i * 2.3 + seed)), math.sin(i / 9 * 2 * pi) * R * sy * (1 + .10 * math.cos(i * 1.7 + seed))) for i in range(9)], h, at, soft=R * .95, wr=h * noi, wf=16 / max(R, .02) * .03 * 3, grid=R * .22, n=3, k=k, tint=tint, colour=colour, seed=seed)

# ------------------------------------------------------------------ raw materials
def it_charcoal(a):
    for i, (x, y, z, w, L, r, t) in enumerate(((-.02, .045, .024, .12, .26, .024, 0), (.015, -.035, .022, -.22, .25, .022, 0), (0, .005, .062, .55, .23, .021, .10), (-.075, -.075, .017, 1.0, .12, .017, 0), (.095, .070, .016, -.7, .11, .016, 0))):
        c, s = math.cos(w), math.sin(w); P = [(x + c * L * (u - .5) - s * a.r.uniform(-.006, .006), y + s * L * (u - .5) + c * a.r.uniform(-.006, .006), z + t * (u - .5) * L * 1.6) for u in (0, .3, .65, 1)]
        sweep(a, 'bark', P, lambda u, r=r: r * (1 - .18 * abs(u - .45)), 2 if i < 4 else 1, 9, 5, (.17, .165, .17), colour=lambda p, o=i: 1 + .9 * max(0, noise.noise(p * 60 + V((o, 0, 0)))), noi=.55)
        for e, q in ((0, 1), (3, 2)): d = (V(P[e]) - V(P[q])).normalized(); a.blob('concrete', (r * 1.5, r * 1.5, .009), V(P[e]) + d * .001, d.to_track_quat('Z', 'Y').to_euler(), k=1, sub=2, sq=.3, noi=.35, tint=(.62, .60, .57) if e == 0 else (.30, .29, .29))
    [a.blob('bark', (s, s * .7, s * .6), (math.cos(i * 2.1) * (.10 + .012 * i), math.sin(i * 2.1) * (.075 + .006 * i), s * .25), (0, 0, i), k=1 if i < 3 else 0, sub=1, sq=.6, noi=.4, tint=.16) for i, s in enumerate((.024, .018, .02, .014, .012, .016, .011, .013))]
def it_sulfur(a):
    w, d = .235, .170; pelt(a, 'steel', [(x * w / 2, y * d / 2) for x, y in ((-1, -.8), (-.92, -1), (.92, -1), (1, -.8), (1, .8), (.92, 1), (-.92, 1), (-1, .8))], .006, soft=.006, grid=.06, n=1, round_=False, tint=.8)
    ring_ = [(x * w / 2, y * d / 2, .024) for x, y in ((-1, -.72), (-.86, -1), (.86, -1), (1, -.72), (1, .72), (.86, 1), (-.86, 1), (-1, .72))]
    for i in range(8): p, q = V(ring_[i]), V(ring_[(i + 1) % 8]); m = (p + q) / 2; e = q - p; a.box('steel', (e.length + .003, .003, .030), (m.x * .985, m.y * .985, .016), (0, 0, math.atan2(e.y, e.x)), tint=(1.05, 1.0, .92), bev=.001)
    sweep(a, 'steel', ring_, .0032, 1, 6, 1, 1.15, closed=True)
    mound(a, 'concrete', .092, .046, (0, 0, .005), noi=.35, tint=(1.62, 1.30, .22), sx=1.12, sy=.80, seed=4, colour=lambda p: 1 + .22 * noise.noise(p * 70))
    for i, (x, y, h, r, tl) in enumerate(((.035, -.018, .042, .012, .35), (.052, .004, .030, .010, .7), (.022, .008, .034, .009, -.25), (-.045, .020, .024, .008, .4), (-.055, .010, .018, .007, -.6))): a.cyl('enamel', r, h, (x, y, .040 + h * .15), k=1 if i < 3 else 0, seg=6, r2=r * .35, tint=(.78, .60, .07), rot=(tl * .7, tl, i))
    [a.blob('concrete', (.012, .010, .008), p, k=0, sub=1, sq=.4, noi=.3, tint=(1.6, 1.28, .22)) for p in ((.13, -.05, .003), (.128, .02, .003), (-.03, -.098, .003))]
def pouch(a, w, d, h, at=(0, 0, 0), tint=1., slot='canvas', seed=0, neck=.42, mouth=.62, k=2, tie=ROPE, slump=.10):
    """Tied bag: full belly, gathered neck, flared mouth with folds."""
    o = V((seed, seed * 2., 0)); prof = [(.30, 0), (.44, .015), (.50, .10), (.50, .28), (.44, .48), (.32, .64), (.5 * neck, .74), (.5 * neck, .78), (.5 * mouth * .8, .88), (.5 * mouth, 1.)]
    def sh(p): f = p.z / h; w_ = math.atan2(p.y, p.x); g = max(0, (f - .45) / .55); fold = 1 + math.sin(w_ * 9 + seed) * .11 * g + noise.noise(p * 16 + o) * slump * (1 - g * .5); return V((p.x * fold, p.y * d / w * fold, p.z * (1 + math.sin(w_ * 5 + seed) * .035 * g)))
    lathe(a, slot, [(r * w, z * h, 1 if i % 2 == 0 else 3) for i, (r, z) in enumerate(prof)], at, seg=30, k=k, tint=tint, shape=sh, cap=True)
    R = w * neck * .5; rope(a, [(at[0] + math.cos(t) * R * 1.05, at[1] + math.sin(t) * R * d / w * 1.05, at[2] + h * (.76 + .010 * i / 4)) for i, t in enumerate([j / 8 * 2 * pi for j in range(9)])], .0045, 1, tie, n=2, twist=.02); rope(a, [(at[0] + R * .7, at[1] - R * .85, at[2] + h * .76), (at[0] + R * 1.3, at[1] - R * 1.7, at[2] + h * .66), (at[0] + R * 1.2, at[1] - R * 2.15, at[2] + h * .48)], .0035, 1, tie, n=3, twist=.018)
def it_gunpowder(a):
    pouch(a, .135, .115, .185, (-.02, .012, 0), (.50, .46, .34), seed=3); pelt(a, 'canvas', [(-.055, -.030), (.030, -.030), (.030, .024), (-.055, .024)], .003, (-.018, -.054, .070), (pi / 2 - .1, 0, 0), k=1, soft=.004, n=1, grid=.03, round_=False, tint=(.92, .86, .68)); a.box('enamel', (.040, .0015, .005), (-.030, -.0575, .075), (.1, 0, 0), k=0, bev=0, tint=(.10, .09, .08)); a.box('enamel', (.026, .0015, .005), (-.037, -.0567, .063), (.1, 0, 0), k=0, bev=0, tint=(.10, .09, .08))
    lathe(a, 'wood', [(.020, 0), (.026, .004, 2), (.029, .040, 2), (.030, .044, 3), (.024, .044), (.022, .012), (0, .010)], (.062, -.050, .003), (0, 0, 0), 18, tint=(1.15, .95, .75), cap=False); a.cyl('stone', .024, .006, (.062, -.050, .034), k=1, seg=14, tint=.17); a.tube('wood', [(.085, -.040, .032), (.128, -.022, .036)], .0055, k=1, seg=7, tint=1.05)
    mound(a, 'stone', .032, .012, (.022, -.083, 0), k=1, noi=.5, tint=.16, sx=1.5, sy=.8, seed=2); [a.blob('stone', (.006, .005, .004), (.02 + math.cos(i * 2.4) * .012 * math.sqrt(i + 6), -.080 + math.sin(i * 2.4) * .008 * math.sqrt(i + 6), .0015), k=0, sub=1, sq=.5, noi=.3, tint=.17) for i in range(16)]
def ingot(a, at, rot, L=.29, w=.064, h=.045, tint=1., mark=True, k=2):
    M = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4(); q = .74; n = 3 if a.lod == 0 else 1; vs, F = [], []
    secs = [(-L / 2, .90), (-L / 2 + .012, 1.), (L / 2 - .012, 1.), (L / 2, .90)] if a.lod < 2 else [(-L / 2, 1.), (L / 2, 1.)]
    for x, s in secs:
        ex = (x / (L / 2)) * h * .22; [vs.append(V((x - (ex if z else 0) * (1 if abs(x) > L / 2 - .02 else 0), y * w / 2 * (q if z else 1) * s, z * h * (s if z else 1)))) for y, z in ((-1, 0), (1, 0), (1, .86), (.90, 1), (-.90, 1), (-1, .86))]
    for i in range(len(secs) - 1): F += [[i * 6 + j, i * 6 + (j + 1) % 6, (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j][::-1] for j in range(6)]
    F += [list(range(6)), [len(vs) - 6 + j for j in range(6)][::-1]]; skin(a, 'steel', [M @ v for v in vs], F, lambda p, k_: (p.x, p.y + p.z), tint=tint, colour=lambda p: 1 + .20 * noise.noise(V((p.x * 6, p.y * 160, p.z * 20))))
    if mark:
        for j in range(2): sweep(a, 'steel', [M @ V((-.030 + u * .015, (.007 if j else -.007) + math.sin(u * 1.57) * .004, h + .0002)) for u in range(5)], .0020, 0, 5, 3, .42)
        ring_ = [M @ V((math.cos(t) * .042, math.sin(t) * .0165, h)) for t in [i / 12 * 2 * pi for i in range(12)]]; sweep(a, 'steel', ring_, .0014, 0, 4, 2, .45, closed=True)
def it_hqMetal(a): ingot(a, (0, .036, 0), (0, 0, .04), tint=(1.02, 1.08, 1.16)); ingot(a, (.004, -.036, 0), (0, 0, -.05), tint=(.92, .98, 1.06), mark=False); ingot(a, (-.004, .002, .0455), (0, 0, .26), tint=(1.18, 1.24, 1.32))
def roll(a, slot, L, r, at, turns=3.2, t=.006, tint=1., k=2, wob=.05, tail=.10, seed=0, colour=None):
    """Cloth on a roll along X: spiral section and a loose tail that lies on the ground."""
    N = [54, 26, 12][a.lod]; X = [9, 4, 2][a.lod]
    if a.skip(k): return
    sec = []
    for i in range(N + 1): u = i / N; w = u * turns * 2 * pi; R = r * (.16 + .84 * u); sec.append((math.sin(w - turns * 2 * pi) * R, r - math.cos(w - turns * 2 * pi) * R))
    sec += [(tail * u, .001 + .006 * math.sin(u * 5) * u) for u in ([.25, .5, .75, 1] if a.lod < 2 else [1])]; S = len(sec); vs, uv, F = [], [], []; run = 0
    for side in (0, 1):
        run = 0
        for i, (y, z) in enumerate(sec):
            p, q = sec[max(i - 1, 0)], sec[min(i + 1, S - 1)]; nrm = V((q[1] - p[1], -(q[0] - p[0]))).normalized(); run += math.hypot(y - p[0], z - p[1])
            for j in range(X + 1): x = (j / X - .5) * L; e = noise.noise(V((x * 9 + seed, i * .13, side))) * r * wob * (i / S); edge = (noise.noise(V((i * .35, seed, j))) * .006 + (i / S - .5) * .012) if j in (0, X) else 0; vs.append(V((x + edge * (1 if j else -1), y + nrm.x * (t * side + e), max(.0004, z + nrm.y * (t * side + e))))); uv.append((x, run))
    W = X + 1; o = S * W
    for i in range(S - 1):
        for j in range(X): F.append([i * W + j, i * W + j + 1, (i + 1) * W + j + 1, (i + 1) * W + j]); F.append([o + (i + 1) * W + j, o + (i + 1) * W + j + 1, o + i * W + j + 1, o + i * W + j])
        F.append([i * W, (i + 1) * W, o + (i + 1) * W, o + i * W]); F.append([o + i * W + X, o + (i + 1) * W + X, (i + 1) * W + X, i * W + X])
    F.append([(S - 1) * W + 0, (S - 1) * W + X, o + (S - 1) * W + X, o + (S - 1) * W]); skin(a, slot, vs, F, uv, at, tint=tint, colour=colour)
def it_cloth(a):
    roll(a, 'canvas', .34, .062, (0, .02, 0), 3.4, .0065, (.98, .90, .68), tail=-.115, seed=2)
    for x in (-.085, .085): rope(a, [(x + .004 * math.sin(i), .02 + math.sin(t) * .073, .064 + math.cos(t) * .073) for i, t in enumerate([j / 10 * 2 * pi for j in range(10)])], .0045, 1, (.62, .46, .26), n=2, twist=.02, closed=True)
    [a.box('canvas', (.0012, .020, .0012), (-.15 + i * .025, -.100, .003), (0, 0, a.r.uniform(-.5, .5)), k=0, bev=0, tint=(.95, .86, .62)) for i in range(13)]
def it_rope(a):
    n = 60; P = []
    for i in range(int(4.2 * 14)): t = i / 14 * 2 * pi; l = i / 14; R = .112 + .012 * math.sin(l * 2.2) - .010 * (int(l) % 2); P.append((math.cos(t) * R, math.sin(t) * R, .016 + .0205 * l * (1 - .05 * math.sin(t * 1.3)) + .003 * math.sin(t * 2 + l)))
    rope(a, P, .0135, 2, (.84, .70, .45), n=2 if a.lod else 1, twist=.075)
    for j in range(5): R = .113; rope(a, [(R + math.cos(t) * .034, (j - 2) * .0165, .052 + math.sin(t) * .055) for t in [q / 8 * 2 * pi for q in range(8)]], .0080, 1 if j % 2 == 0 else 0, (.70, .54, .32), n=2, twist=.05, closed=True)
    rope(a, [(-.02, -.108, .092), (.05, -.125, .070), (.10, -.150, .015), (.145, -.140, .012)], .0130, 1, (.84, .70, .45), n=4, twist=.075); a.cyl('canvas', .0155, .016, (.137, -.142, .013), 'X', k=1, seg=10, tint=(.55, .40, .22))
HIDE = [(-.20, -.13), (-.10, -.145), (.02, -.135), (.12, -.150), (.20, -.125), (.195, -.02), (.205, .09), (.17, .145), (.05, .135), (-.07, .15), (-.17, .14), (-.205, .05), (-.19, -.04)]
def it_leather(a):
    c = lambda p: 1 + .16 * noise.fractal(p * 11, .7, 2, 3); pelt(a, 'leather', HIDE, .0085, soft=.010, wr=.010, wf=6, tint=(1.22, .92, .66), jag=.006, seed=2, colour=c, lift=lambda x, y: max(0, y - .03) ** 2 * .7 * (x < 9))
    pelt(a, 'leather', [(-.10, -.055), (.05, -.075), (.095, .02), (.055, .085), (-.03, .07), (-.095, .035)], .008, (.085, .075, .020), (.10, -.06, .35), soft=.008, wr=.006, tint=(1.42, 1.18, .92), jag=.004, seed=5, k=1, colour=c)
    [a.cyl('plastic', .0032, .002, (-.178 + .003 * math.sin(i), -.105 + i * .021, .0165), k=0, seg=7, tint=.35) for i in range(10)]; sweep(a, 'leather', [(-.13, -.09, .022), (-.05, -.045, .024), (.02, -.085, .022), (.09, -.055, .024), (.15, -.10, .018)], .0036, 0, 5, 6, .55)
def it_animalFat(a):
    pelt(a, 'bark', [(-.085, 0), (-.05, .042), (.01, .055), (.065, .036), (.095, 0), (.062, -.040), (.0, -.055), (-.055, -.040)], .008, soft=.006, grid=.022, tint=(.72, .60, .48), lift=lambda x, y: (x * x + y * y * 3) * 1.1, wr=.003)
    c = lambda p: tuple(m * (1 + .10 * noise.noise(p * 60)) for m in ((1, .97, .88) if noise.noise(p * 26) < .28 else (.98, .62, .50))); a.blob('enamel', (.108, .066, .046), (-.006, 0, .030), (0, .05, .12), sub=4, sq=.52, noi=.13, tint=(.78, .69, .48)); a.blob('enamel', (.052, .044, .028), (.044, -.014, .023), (.2, .1, .7), k=1, sub=3, sq=.45, noi=.18, tint=(.82, .74, .54)); sweep(a, 'enamel', [(-.045, -.026, .044), (-.01, -.033, .046), (.025, -.022, .046)], .0035, 1, 6, 4, (.56, .17, .13), noi=.4); sweep(a, 'enamel', [(-.052, .010, .048), (-.015, .016, .055), (.03, .012, .050)], .0028, 0, 6, 4, (.58, .22, .17), noi=.4)
def pipe(a, y, z, r, L, x=0., yaw=0., tint=1., seed=0, slot='steel'):
    c, s = math.cos(yaw), math.sin(yaw); at = (x, y, z); rot = (0, pi / 2, yaw); lathe(a, slot, [(r * .72, -L / 2 + .02), (r * .74, -L / 2), (r, -L / 2 + .001, 3), (r, -L / 2 + .05), (r * .985, -L * .15), (r, L / 2 - .05), (r, L / 2 - .001, 3), (r * .74, L / 2), (r * .72, L / 2 - .02)], at, rot, 18, tint=tint, colour=rust_at(seed, -.05), cap=True)
    for e in (-1, 1):
        [a.cyl(slot, r * 1.045, .0024, (x + c * e * (L / 2 - .006 - i * .006), y + s * e * (L / 2 - .006 - i * .006), z), k=0, seg=16, rot=rot, tint=.62) for i in range(7)]
def it_metalPipe(a):
    pipe(a, .034, .034, .034, .58, tint=(1.0, .96, .92), seed=1); pipe(a, -.040, .0235, .0235, .50, -.02, -.10, (.95, .90, .86), 4); pipe(a, .000, .074, .0175, .42, .03, .22, (1.05, .85, .70), 9); lathe(a, 'rust', [(.036, -.022), (.044, -.021, 3), (.045, .021, 3), (.036, .022)], (.13, .034, .036), (0, pi / 2, 0), 8, tint=1.1, cap=False, k=1)
def it_spring(a):
    P = [(-.075 + .150 * (i / 66) + 0, math.cos(i / 66 * 7 * 2 * pi) * .030, .034 + math.sin(i / 66 * 7 * 2 * pi) * .030) for i in range(67)]; sweep(a, 'steel', P if a.lod < 2 else P[::2], .0062, 2, 8, 1 if a.lod else 2, (.92, .90, .88), colour=rust_at(3, -.10), up=(1, 0, 0)); [ring(a, 'steel', .030, (x, 0, .034), .0062, 20, 7, 1, .8, (0, pi / 2, 0)) for x in (-.078, .078)]
    for i, (L, z) in enumerate(((.19, .006), (.145, .013), (.10, .020))): sweep(a, 'steel', [(-L / 2, -.062, z + .010), (-L / 4, -.060, z + .002), (0, -.060, z), (L / 4, -.060, z + .002), (L / 2, -.062, z + .010)], .015, 2 if i == 0 else 1, 4, 4, (.72, .66, .62), flat=.22, up=(0, 0, 1))
    a.box('steel', (.024, .040, .034), (0, -.060, .016), k=1, bev=.003, tint=.6); a.cyl('steel', .008, .008, (0, -.060, .037), k=0, seg=6, tint=1.); [rope(a, [(x, -.082, .010), (x, -.050, .034), (x + .004, .0, .070), (x, .036, .030), (x, .0, .001), (x, -.06, .0025)], .0035, 1, n=3, closed=True, twist=.016) for x in (-.050, .055)]
def it_sheetMetal(a):
    def corr(w, d, at, rot, seed, bend, tint, k=2):
        if a.skip(k): return
        nx, ny = [44, 22, 11][a.lod], [6, 3, 2][a.lod]; vs, F, uv = [], [], []
        for s in (0, 1):
            for j in range(ny + 1):
                for i in range(nx + 1):
                    x, y = (i / nx - .5) * w, (j / ny - .5) * d; z = .0115 * math.sin(i / nx * 11 * pi) + (max(0, x - w * .26) * max(0, y - d * .02)) * bend; vs.append(V((x + (noise.noise(V((y * 20, seed, 0))) * .010 if i in (0, nx) else 0), y + (noise.noise(V((x * 16, seed, 4))) * .008 if j in (0, ny) else 0), z + .0125 + s * .0016))); uv.append((x, y))
        W = nx + 1; o = W * (ny + 1)
        for j in range(ny):
            for i in range(nx): q = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]; F.append(q[::-1]); F.append([o + z for z in q])
        for i in range(nx): F.append([i, i + 1, o + i + 1, o + i]); q = ny * W + i; F.append([q + 1, q, o + q, o + q + 1])
        for j in range(ny): F.append([(j + 1) * W, j * W, o + j * W, o + (j + 1) * W]); q = j * W + nx; F.append([q, q + W, o + q + W, o + q])
        skin(a, 'sheet', vs, F, uv, at, rot, tint, rust_at(seed, .02, (1.25, 1.28, 1.30), (1.15, .60, .30), 6))
    corr(.55, .38, (0, .005, 0), (0, 0, .03), 2, 5.2, 1.0); corr(.44, .29, (-.035, -.02, .0245), (.0, .012, -.10), 7, 2.0, .92, 2)
    [a.cyl('plastic', .005, .003, (x, y, .061), k=0, seg=8, tint=.25) for x, y in ((-.215, .098), (-.105, .106), (.055, .119), (.125, .126), (-.23, -.115), (.105, -.145))]
def it_glassPane(a):
    a.box('glass', (.46, .37, .006), (0, 0, .034), bev=0, tint=(.75, .95, .88)); [a.box('enamel', s, p, k=1, bev=0, tint=(.18, .42, .34)) for s, p in (((.462, .003, .0065), (0, -.186, .034)), ((.462, .003, .0065), (0, .186, .034)), ((.003, .372, .0065), (-.231, 0, .034)), ((.003, .372, .0065), (.231, 0, .034)))]
    for x in (-.15, .15): [a.box('planks', (.060, .405, .014), (x + (.006 if z > .03 else 0), 0, z), (0, 0, .015 * (1 if x > 0 else -1)), tint=1.0 if z > .03 else .8, warp=.002) for z in (.012, .0455)]; [rope(a, [(x - .034, y, .012), (x - .036, y, .050), (x + .0, y, .057), (x + .036, y, .050), (x + .034, y, .008), (x, y, .003)], .0045, 1, n=2, closed=True, twist=.02) for y in (-.165, .165)]
    [a.box('hide', (.060, .0035, .0006), (.02 + i * .012, .02 - i * .03, .0374), (0, 0, .9), k=0, bev=0, tint=1.8) for i in range(2)]; a.box('canvas', (.035, .37, .018), (0, 0, .012), k=1, bev=.005, tint=(.55, .50, .38))
def it_tarp(a):
    C = (.30, .40, .47); z = .0
    for i, (w, d, h, yaw, dx) in enumerate(((.385, .285, .026, .0, 0), (.375, .278, .024, .03, .004), (.380, .270, .024, -.025, -.004), (.368, .265, .022, .015, .003))):
        P = []; [P.extend([(sx * w / 2 * .97, sy * d / 2 * .2), (sx * w / 2, sy * d / 2 * .8), (sx * w / 2 * .93, sy * d / 2)][::(-1 if sx * sy > 0 else 1)][::-1]) for sx, sy in ((1, -1), (1, 1), (-1, 1), (-1, -1))]
        pelt(a, 'canvas', P, h, (dx, 0, z), (0, 0, yaw), soft=.016, wr=.006, wf=9, n=2, grid=.04, tint=tuple(c * (1 + .07 * (-1) ** i) for c in C), seed=i, k=2 if i in (0, 3) else 1); z += h * .92
    pelt(a, 'canvas', [(-.19, -.10), (.02, -.14), (.05, .13), (-.18, .12)], .008, (0, 0, z + .002), (0, 0, .02), soft=.010, wr=.006, n=3, grid=.04, tint=(.36, .47, .54), seed=9, k=1)
    [(ring(a, 'steel', .0095, (x, y, z + .0125), .0032, 14, 6, 1, BRASS), a.cyl('plastic', .008, .002, (x, y, z + .0112), k=0, seg=10, tint=.2)) for x, y in ((-.155, -.082), (-.155, .090), (.020, -.105), (.030, .100))]; [rope(a, [(x, -.150, .045), (x, -.128, .098), (x, 0, .114), (x, .130, .098), (x, .148, .045), (x, .10, .003), (x, -.10, .003)], .0052, 1, (.86, .74, .50), n=3, closed=True, twist=.024) for x in (.115,)]; rope(a, [(.115, -.05, .117), (.145, -.08, .118), (.165, -.04, .112), (.118, -.03, .119)], .0045, 1, (.86, .74, .50), n=4, twist=.022)
def it_fuel(a):
    C = (.62, .19, .11); a.box('enamel', (.325, .140, .27), (0, 0, .145), bev=.028, tint=C); a.box('steel', (.29, .115, .014), (0, 0, .007), k=1, bev=.004, tint=.5)
    [a.box('enamel', (.329, .144, .016), (0, 0, z), k=1, bev=.007, tint=tuple(c * .86 for c in C)) for z in (.065, .225)]
    for s in (-1, 1): [a.box('enamel', (.300, .0025, h), (0, s * .0712, z), k=1, bev=0, tint=(.74, .69, .52)) for z, h in ((.168, .030), (.136, .008))]
    a.box('enamel', (.23, .09, .022), (0, 0, .287), k=1, bev=.010, tint=tuple(c * .9 for c in C)); sweep(a, 'steel', [(-.062, 0, .285), (-.064, 0, .335), (-.045, 0, .356), (.055, 0, .356), (.072, 0, .335), (.070, 0, .285)], .0085, 2, 9, 5, .55); a.cyl('leather', .0125, .070, (.004, 0, .356), 'X', k=1, seg=10, tint=.7)
    lathe(a, 'steel', [(.024, 0), (.026, .008, 2), (.018, .014), (.016, .060, 2), (.013, .068)], (.128, 0, .272), (0, .62, 0), 16, tint=.8); lathe(a, 'steel', [(.018, 0), (.021, .002, 3), (.021, .020, 3), (.016, .024)], (.163, 0, .320), (0, .62, 0), 12, tint=BRASS); [a.box('rust', (.05, .003, .035), (x, -.0702, z), (0, r, 0), k=0, bev=0, tint=.9) for x, z, r in ((-.135, .036, .3), (.14, .250, .2))]
def leaf(a, at, L, w, yaw, tint, slot='hide', k=1, bend=.3, pitch=0., rib=True, lobes=0):
    n = 4 if a.lod == 0 else 2; vs, F = [], []
    if a.skip(k): return
    for i in range(n + 1): t = i / n; ww = w * math.sin(pi * (t * .92 + .04)) ** .75 * (1 - (.35 if lobes and i % 2 else 0)); z = -bend * L * t * t + pitch * L * t; vs += [(t * L, -ww / 2, z - w * .10), (t * L, 0, z), (t * L, ww / 2, z - w * .10)]
    for i in range(n): b = i * 3; F += [[b, b + 3, b + 4, b + 1], [b + 1, b + 4, b + 5, b + 2]]
    o = len(vs); vs2 = [(p[0], p[1], p[2] - .0009) for p in vs]; F += [[z + o for z in f[::-1]] for f in F]; skin(a, slot, [V(p) for p in vs + vs2], F, lambda p, k_: (p.x, p.y), at, (0, 0, yaw), tint, fix=False)
def it_herbs(a):
    G = (.42, .60, .24); r = a.r
    for i in range(13):
        y = (i % 5 - 2) * .008 + r.uniform(-.003, .003); z = .010 + (i // 5) * .010; sp = (i - 6) * .0085; end = V((.105 + r.uniform(-.018, .018), y + sp, z + .010 + r.uniform(0, .012))); sweep(a, 'hide', [(-.125 - r.uniform(0, .012), y * 1.5, z), (-.02, y * .6, z), (.05, y + sp * .4, z + .004), end], .0022, 1 if i % 2 == 0 else 0, 5, 3, tuple(c * r.uniform(.8, 1.1) for c in G))
        [a.blob('hide', (.013, .012, .009), end + V((math.cos(j * 2.4) * .0055 * math.sqrt(j), math.sin(j * 2.4) * .0060 * math.sqrt(j), .003 + .002 * math.cos(j))), k=(2 if j == 0 and i % 2 == 0 else 1 if j < 3 else 0), sub=1, sq=.1, noi=.2, tint=(1.95, 1.90, 1.66)) for j in range(7)]
        for j in range(3): x = -.045 + j * .045; leaf(a, (x, y + sp * max(0, x) * 4, z + .006), .042, .015, (1 if (i + j) % 2 else -1) * r.uniform(.5, .95), tuple(c * r.uniform(.75, 1.25) for c in G), k=1 if i % 3 == 0 else 0, lobes=1, pitch=.25)
    [ring(a, 'canvas', .023, (-.055 + i * .006, 0, .021), .0032, 14, 5, 1 if i % 2 == 0 else 0, ROPE, (0, pi / 2, 0)) for i in range(4)]
def shroom(a, at, R, h, tilt=(0, 0, 0), k=2, tint=(.34, .17, .075), gills=False):
    M = Matrix.Translation(at) @ Euler(tilt).to_matrix().to_4x4(); e = Euler(tilt); p0 = M @ V((0, 0, 0)); lathe(a, 'enamel', [(R * .26, 0), (R * .30, h * .1), (R * .22, h * .45, 2), (R * .20, h * .82)], p0, e, 14, k, (.80, .72, .56), colour=lambda p: 1 - .25 * max(0, 1 - p.z / (h * .2)))
    cap = lathe(a, 'enamel', [(0, h * .84), (R * .30, h * .82), (R * .93, h * .74, 2), (R, h * .77, 3), (R * .97, h * .86), (R * .78, h * .99, 2), (R * .42, h * 1.10), (0, h * 1.13)], p0, e, 22, k, tint, shape=lambda p: V((p.x * (1 + noise.noise(p * 22 + V(at)) * .16), p.y * (1 + noise.noise(p * 22 + V(at)) * .16), p.z)), colour=lambda p: (1.7, 2.2, 3.0) if p.z < h * .83 and math.hypot(p.x, p.y) < R * .96 else 1 + .28 * noise.noise(p * 90), cap=False)
    if gills: [a.box('enamel', (R * .60, .0012, .006), M @ V((math.cos(t) * R * .60, math.sin(t) * R * .60, h * .775)), (Euler(tilt).to_matrix() @ Euler((0, 0, t)).to_matrix()).to_euler(), k=0, bev=0, tint=(.52, .36, .22)) for t in [i / 22 * 2 * pi for i in range(22)]]
def it_mushroom(a): shroom(a, (-.028, .018, 0), .046, .082); shroom(a, (.030, .034, 0), .030, .056, (.05, .18, 0), tint=(.42, .22, .10)); shroom(a, (.012, -.028, .030), .036, .062, (1.62, .12, .62), tint=(.30, .15, .065), gills=True); [a.blob('stone', (.016, .012, .007), p, k=0, sub=1, sq=.4, noi=.4, tint=(.42, .30, .20)) for p in ((-.045, .0, .002), (-.02, .035, .002), (.035, .05, .002))]
def it_metalBlade(a):
    n = [18, 9, 4][a.lod]; L = .42; vs, F = [], []
    for i in range(n + 1):
        t = i / n; x = (t - .5) * L; w = .082 * (1 - .10 * t) * (1 if t < .82 else max(.05, math.sqrt(max(0, 1 - ((t - .82) / .18) ** 2)))); z = .010 * math.sin(t * pi) + .001; c = -.006 * t; vs += [V((x, -w / 2 + c, z + .0010)), V((x, -w * .24 + c, z + .0085)), V((x, w / 2 + c, z + .0085)), V((x, w / 2 + c, z)), V((x, -w * .24 + c, z))]
    for i in range(n): b = i * 5; F += [[b + j, b + 5 + j, b + 5 + (j + 1) % 5, b + (j + 1) % 5] for j in range(5)]
    F += [[4, 3, 2, 1, 0], [n * 5 + j for j in range(5)]]; ru = rust_at(5, -.02, (.72, .72, .74)); skin(a, 'steel', vs, F, lambda p, k_: (p.x, p.y), tint=1., colour=lambda p: 1.75 if p.y < -.026 * (1 - .1) and p.z < .0055 + .010 * math.sin((p.x / L + .5) * pi) else ru(p))
    for x in (-.170, -.105, -.040): z = .010 * math.sin((x / L + .5) * pi) + .0098; a.cyl('plastic', .0085, .0008, (x, .008, z), k=1, seg=12, tint=.18); ring(a, 'steel', .0088, (x, .008, z), .0012, 14, 5, 0, 1.3)
    [a.box('steel', (.0012, .016, .0008), (-.02 + i * .013, -.030, .0205 - abs(i - 5) * .0004), (0, 0, .35), k=0, bev=0, tint=1.9) for i in range(0)]

# ------------------------------------------------------------------ tools
def ground(a):
    lo = min((v.co.z for bm in a.g.values() for v in bm.verts), default=0)
    for bm in a.g.values():
        for v in bm.verts: v.co.z -= lo
def solid(a, slot, outline, th, at=(0, 0, 0), rot=(0, 0, 0), k=2, n=4, grid=.018, tint=1., colour=None, round_=False, part='', mid=None):
    """Flat body with the thickness th(x, y): axe heads, blades, stocks. Its middle plane is z = mid(x, y)."""
    if a.skip(k): return
    C = [p.xy for p in curve([(p[0], p[1], 0) for p in outline], max(1, [n, (n + 1) // 2, 1][a.lod]), True)] if round_ else [V(p) for p in outline]; M = len(C); g = grid * [1, 2, 9][a.lod]; P = list(C); lo = [min(c[i] for c in C) for i in (0, 1)]; hi = [max(c[i] for c in C) for i in (0, 1)]
    def inside(q):
        c = False
        for i in range(M):
            s, e = C[i], C[(i + 1) % M]
            if (s.y > q.y) != (e.y > q.y) and q.x < (e.x - s.x) * (q.y - s.y) / (e.y - s.y) + s.x: c = not c
        return c and min((q - (s + (e - s) * max(0, min(1, (q - s).dot(e - s) / max(1e-12, (e - s).length_squared))))).length for s, e in ((C[i], C[(i + 1) % M]) for i in range(M))) > g * .4
    for j in range(int((hi[1] - lo[1]) / g) + 1):
        for i in range(int((hi[0] - lo[0]) / g) + 1):
            q = V((lo[0] + (i + .5 * (j % 2)) * g, lo[1] + (j + .3) * g))
            if inside(q): P.append(q)
    vv, _, ff, *_ = delaunay_2d_cdt(P, [(i, (i + 1) % M) for i in range(M)], [], 1, 1e-6); K = len(vv); F = [list(f) for f in ff]; F = [f if (vv[f[1]] - vv[f[0]]).cross(vv[f[2]] - vv[f[0]]) > 0 else f[::-1] for f in F]; E = {(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))}; m = mid or (lambda x, y: 0)
    W = [V((q.x, q.y, m(q.x, q.y) + th(q.x, q.y) / 2)) for q in vv] + [V((q.x, q.y, m(q.x, q.y) - th(q.x, q.y) / 2)) for q in vv]; skin(a, slot, W, F + [[i + K for i in f[::-1]] for f in F] + [[e, s, s + K, e + K] for s, e in E if (e, s) not in E], [(p.y, p.x) if slot in ('wood', 'planks') else (p.x, p.y) for p in W], at, rot, tint, colour, part)
def handle(a, x0, x1, r=.015, z=.02, bow=.012, tint=1., wrap=.13, slot='wood', wt=(.95, .62, .42)):
    """Shaped haft along X with a swell at the end and a spiral grip."""
    L = x1 - x0; Y = lambda t: bow * math.sin(t * 2 * pi * .85 + .4); pt = lambda t: (x0 + L * t, Y(t), z); R = lambda t: r * (1.28 - .9 * t * 1.6 if t < .10 else .92 + .14 * math.cos(t * 5)) if t < .10 else r * (.94 + .12 * math.cos(t * 5)); sweep(a, slot, [pt(i / 7) for i in range(8)], R, 2, 10, 3, tint, flat=1.28, up=(0, 1, 0))
    if wrap:
        n = int(wrap / .011); s0 = .10; sweep(a, 'leather', [pt(s0 + (wrap / L) * u) for u in (0, .5, 1)], r * 1.10, 1, 9, 3, wt, flat=1.24, up=(0, 1, 0))
        if a.lod == 0: P = [(x0 + L * s0 + i / 8 * .011, pt(s0 + i / 8 * .011 / L)[1] + math.cos(i / 8 * 2 * pi) * r * 1.42, z + math.sin(i / 8 * 2 * pi) * r * 1.14) for i in range(n * 8)]; sweep(a, 'leather', P, .0024, 0, 4, 1, tuple(c * .72 for c in wt))
    return pt
def it_steelHatchet(a):
    handle(a, -.27, .235, .0145, .022, .012, (1.15, .92, .70)); H = [(.155, .062), (.214, .062), (.218, .022), (.236, -.028), (.262, -.082), (.262, -.112), (.225, -.132), (.180, -.138), (.142, -.128), (.128, -.110), (.142, -.070), (.156, -.024), (.158, .020)]
    ed = lambda x, y: max(0, min(1, (y + .134 - .30 * (x - .195) ** 2 / .1) / .13)); solid(a, 'steel', H, lambda x, y: .0025 + .033 * ed(x, y) ** .62 if y > -.128 else .002, (0, 0, .022), grid=.014, tint=(.70, .72, .75), colour=lambda p: 2.0 if p.y < -.106 + .012 * math.sin(p.x * 60) else (1 + .25 * noise.noise(p * 40)))
    a.box('steel', (.050, .020, .042), (.185, .069, .022), bev=.006, tint=.95); a.box('wood', (.006, .020, .024), (.238, .004, .022), k=1, bev=.002, tint=1.3); ring(a, 'leather', .021, (.140, .005, .022), .0045, 14, 6, 1, .8, (0, pi / 2, 0)); a.cyl('steel', .006, .042, (.186, .018, .022), 'Z', k=1, seg=8, tint=1.2); sweep(a, 'steel', [(.176, -.050, .0365), (.186, -.044, .037), (.196, -.052, .0355), (.206, -.046, .036)], .0014, 0, 4, 3, .38)
def it_steelPickaxe(a):
    handle(a, -.36, .33, .0165, .026, .010, (1.05, .86, .68), .16); sl = lambda t: .024 * (1 - .55 * t) if t < .92 else .009
    sweep(a, 'steel', [(.268, .030, .026), (.266, .10, .026), (.250, .175, .026), (.222, .245, .026)], lambda t: .0215 * (1 - .82 * t) + .0015, 2, 8, 5, (.66, .68, .72), colour=lambda p: 1 + .3 * noise.noise(p * 45) + (.9 if p.y > .205 else 0), up=(0, 0, 1))
    solid(a, 'steel', [(.244, -.028), (.292, -.028), (.290, -.10), (.276, -.165), (.250, -.232), (.196, -.216), (.226, -.150), (.240, -.09)], lambda x, y: .003 + .038 * max(0, min(1, (y + .236) / .19)) ** .8, (0, 0, .026), grid=.018, tint=(.70, .72, .76), colour=lambda p: 1.9 if p.y < -.196 + (.25 - p.x) * .25 else 1 + .25 * noise.noise(p * 40))
    a.box('steel', (.062, .066, .056), (.268, 0, .026), bev=.008, tint=.62); a.cyl('steel', .026, .070, (.228, 0, .026), 'X', k=1, seg=12, tint=.52); [(a.cyl('steel', .0085, .062, (x, y, .026), 'Z', k=1, seg=6, tint=1.15)) for x, y in ((.252, .018), (.284, -.018))]; a.box('wood', (.008, .022, .030), (.327, 0, .026), k=1, bev=.002, tint=1.3)
def it_huntingKnife(a):
    B = [(.0, .014), (.095, .0165), (.128, .012), (.156, -.004), (.142, -.013), (.115, -.0195), (.08, -.021), (.0, -.018)]; solid(a, 'steel', B, lambda x, y: .0006 + .0042 * max(0, min(1, (y + .021 + max(0, x - .11) * .35) / .024)), (0, 0, .013), grid=.007, tint=(.88, .90, .94), colour=lambda p: 1.75 if p.y < -.0125 + max(0, p.x - .11) * .5 else .86 + .3 * noise.noise(p * 60))
    [a.blob('steel', (.010, .0055, .0040), (.018 + i * .0125, .0165, .013), k=0, sub=1, sq=.2, tint=.55) for i in range(6)]; a.box('steel', (.012, .046, .016), (-.004, -.002, .013), k=1, bev=.003, tint=BRASS); sweep(a, 'wood', [(-.008, 0, .013), (-.045, -.002, .013), (-.085, .001, .013), (-.112, -.004, .013)], lambda t: .0105 * (1.02 + .16 * math.sin(t * 7)), 2, 10, 4, .8, flat=1.4, up=(0, 1, 0))
    P = [(-.014 - i / 8 * .0052, -.0005 + math.cos(i / 8 * 2 * pi) * .0168, .013 + math.sin(i / 8 * 2 * pi) * .0126) for i in range(8 * 17)]; sweep(a, 'canvas', P, .0027, 0, 4, 1, (.58, .47, .30)); a.cyl('canvas', .0145, .088, (-.058, 0, .013), 'X', k=1, seg=9, tint=(.50, .40, .26)) if a.lod == 1 else None; ring(a, 'steel', .008, (-.121, -.004, .013), .002, 12, 5, 1, .9); rope(a, [(-.126, -.004, .013), (-.146, -.020, .004), (-.138, -.045, .003), (-.112, -.042, .003)], .0028, 1, n=3, twist=.013)
def tube_(a, slot, prof, at, tint=1., k=2, seg=20, rot=(-pi / 2, 0, 0), **q): lathe(a, slot, prof, at, rot, seg, k=k, tint=tint, **q)
def it_binoculars(a):
    for s, slot, c in ((-1, 'steel', (.42, .43, .45)), (1, 'enamel', (.52, .34, .10))):
        x = s * .043; tube_(a, slot, [(.036, -.074), (.0385, -.070, 3), (.0385, -.045, 3), (.031, -.036), (.0275, .018, 2), (.024, .030), (.0215, .052), (.0215, .058, 3)], (x, 0, .040), c, seg=22); tube_(a, 'plastic', [(.0215, .054), (.025, .057, 2), (.026, .078, 3), (.020, .079), (.018, .072)], (x, 0, .040), .55, seg=18); tube_(a, 'leather', [(.0320, -.030), (.0325, -.028, 2), (.0292, .012, 2), (.0285, .014)], (x, 0, .040), .55, k=1, seg=20, cap=False)
        a.blob('enamel', (.065, .010, .065), (x, -.0700, .040), sub=3, sq=0, tint=(.07, .17, .25)); a.blob('enamel', (.020, .003, .012), (x - .010, -.0755, .052), (0, .6, 0), k=0, sub=1, sq=0, tint=(.62, .72, .76)); a.cyl('plastic', .033, .003, (x, -.069, .040), 'Y', k=1, seg=18, tint=.12); ring(a, 'steel', .0365, (x, -.0745, .040), .0024, 20, 6, 0, 1.1 if s < 0 else BRASS, (pi / 2, 0, 0))
    [a.box('steel', (.060, .014, .010), (0, y, z), k=1, bev=.002, tint=.7) for y, z in ((-.020, .054), (.022, .054), (-.020, .030))]; a.cyl('steel', .0075, .070, (0, .004, .048), 'Y', k=1, seg=10, tint=.85); a.cyl('steel', .014, .016, (0, .030, .048), 'Y', k=1, seg=14, tint=BRASS); [a.cyl('steel', .0145, .0016, (0, .024 + i * .004, .048), 'Y', k=0, seg=14, tint=.6) for i in range(3)]; a.cyl('steel', .006, .008, (0, -.020, .063), k=0, seg=6, tint=1.2)
    sweep(a, 'leather', [(-.078, .020, .040), (-.112, .030, .012), (-.100, -.050, .004), (-.040, -.105, .003), (.040, -.110, .003), (.102, -.045, .004), (.110, .030, .014), (.077, .020, .040)], .0062, 1, 6, 5, .85, flat=.35)
def it_oilLantern(a):
    lathe(a, 'steel', [(.066, 0), (.072, .004, 3), (.073, .040, 2), (.066, .052, 3), (.040, .062), (.036, .070)], seg=26, tint=(.78, .74, .66), colour=rust_at(2, -.02)); [ring(a, 'steel', .0735, (0, 0, z), .0022, 26, 5, 0, .7) for z in (.010, .034)]; a.box('enamel', (.060, .003, .020), (0, -.0735, .022), k=1, bev=0, tint=(.24, .36, .34)); a.cyl('steel', .011, .014, (.046, -.022, .062), k=1, seg=10, tint=BRASS)
    lathe(a, 'steel', [(.030, .066), (.034, .070, 2), (.032, .084, 2), (.018, .092)], seg=18, k=1, tint=BRASS); a.cyl('steel', .004, .030, (.045, -.0, .078), 'X', k=0, seg=6, tint=BRASS); a.cyl('steel', .010, .005, (.064, 0, .078), 'X', k=0, seg=12, tint=BRASS); lathe(a, 'glass', [(.034, .084), (.047, .108, 2), (.051, .134, 3), (.045, .162, 2), (.034, .184)], seg=22, tint=(.95, .92, .80), cap=False)
    a.blob('fire', (.017, .013, .040), (0, 0, .118), sub=2, sq=0, part='fire'); a.cyl('canvas', .006, .012, (0, 0, .095), k=0, seg=8, tint=.35)
    for i in range(4): t = i * pi / 2 + pi / 4; c, s = math.cos(t), math.sin(t); sweep(a, 'steel', [(c * .060, s * .060, .052), (c * .064, s * .064, .100), (c * .063, s * .063, .150), (c * .046, s * .046, .190)], .0027, 2, 6, 4, .62)
    [ring(a, 'steel', R, (0, 0, z), .0022, 24, 5, 1, .62) for R, z in ((.0645, .104), (.0625, .155))]; lathe(a, 'steel', [(.036, .182), (.056, .186, 2), (.058, .192, 3), (.040, .206, 2), (.032, .222), (.030, .234, 2), (.040, .238), (.036, .248, 3), (.012, .256)], seg=22, tint=(.72, .69, .62), colour=rust_at(6, .02)); [a.cyl('plastic', .004, .003, (math.cos(t) * .0312, math.sin(t) * .0312, .228), k=0, seg=6, rot=(0, pi / 2, t), tint=.1) for t in [i / 10 * 2 * pi for i in range(10)]]
    a.piv['handle'] = (0, 0, .190); sweep(a, 'steel', [(-.060, 0, .190), (-.076, -.010, .215), (-.060, -.022, .272), (0, -.028, .296), (.060, -.022, .272), (.076, -.010, .215), (.060, 0, .190)], .0032, 1, 6, 5, .7, part='handle'); sweep(a, 'wood', [(-.024, -.0268, .292), (0, -.028, .297), (.024, -.0268, .292)], .0085, 1, 9, 3, 1.1, part='handle')

# ------------------------------------------------------------------ food and medicine
def mug(a, r, h, tint, slot='enamel', fill=None, level=.80, rim=(.10, .11, .11), side=1, dent=0.):
    lathe(a, slot, [(r * .82, 0), (r * .92, .004, 2), (r, h * .30), (r, h - .004, 2), (r * 1.05, h, 3), (r * .95, h - .001, 2), (r * .93, h * .4), (0, h * .36)], seg=26, tint=tint, cap=False, shape=(lambda p: V((p.x * (1 - dent * max(0, 1 - ((p.z - h * .5) / (h * .28)) ** 2) * max(0, -p.y / r) ** 3), p.y * (1 - dent * max(0, 1 - ((p.z - h * .5) / (h * .28)) ** 2) * max(0, -p.y / r) ** 3), p.z))) if dent else None); a.cyl('steel', r * .84, .002, (0, 0, .001), k=1, seg=18, tint=.5); ring(a, slot, r * 1.02, (0, 0, h), .0022, 26, 5, 1, rim)
    sweep(a, slot, [(side * r * .96, 0, h * .84), (side * r * 1.42, 0, h * .86), (side * r * 1.62, 0, h * .55), (side * r * 1.36, 0, h * .24), (side * r * .96, 0, h * .22)], .0062, 1, 8, 5, tint, flat=.55, up=(0, 1, 0))
    if fill: a.cyl('enamel', r * .945, .002, (0, 0, h * level), seg=22, tint=fill)
def it_mushroomSoup(a):
    mug(a, .056, .082, (.15, .20, .21), fill=(.60, .47, .29)); [(a.blob('enamel', (R * 2, R * 1.5, .007), (x, y, .0675), (0, 0, t), k=1, sub=2, sq=.2, tint=(.72, .60, .42)), a.blob('enamel', (R * 2.1, R * .8, .0085), (x - math.sin(t) * R * .5, y + math.cos(t) * R * .5, .0675), (0, 0, t), k=1, sub=2, sq=.1, tint=(.34, .17, .07)), a.blob('enamel', (R * .6, R * 1.5, .0078), (x + math.sin(t) * R * .4, y - math.cos(t) * R * .4, .0676), (0, 0, t), k=0, sub=1, sq=.2, tint=(.78, .68, .50))) for x, y, R, t in ((-.016, -.010, .017, .5), (.018, .012, .014, 2.4), (.012, -.026, .011, 4.2))]
    [a.blob('enamel', (.007, .0035, .002), (math.cos(i * 2.3) * .034, math.sin(i * 2.3) * .034, .0670), (0, 0, i), k=0, sub=1, sq=0, tint=(.14, .32, .07)) for i in range(9)]; [a.box('enamel', (.008, .0015, .010), (math.sin(t) * .0562, -math.cos(t) * .0562, z), (0, 0, t), k=0, bev=0, tint=(.05, .05, .05)) for t, z in ((.4, .02), (-.5, .058))]
def it_herbTea(a):
    mug(a, .043, .076, (.95, .97, 1.0), 'steel', (.50, .20, .035), .84, .8, dent=.16); ring(a, 'steel', .0436, (0, 0, .018), .0014, 24, 5, 0, .6); [(leaf(a, (.008, -.004, .0662), .013, .008, i * 2 * pi / 6, (1.9, 1.85, 1.6), k=1 if i % 2 == 0 else 0, bend=0) if a.lod < 2 else None) for i in range(6)]; a.blob('enamel', (.008, .008, .004), (.008, -.004, .0665), k=1, sub=2, sq=0, tint=(.72, .52, .06)); [leaf(a, (-.018, .010, .0655), .018, .007, t, (.40, .60, .22), k=0, bend=0) for t in (.4, 2.2)]; sweep(a, 'canvas', [(.0, .0435, .070), (.004, .052, .050), (.0, .054, .024)], .0012, 0, 4, 3, (.9, .85, .7)); a.box('canvas', (.020, .0015, .020), (0, .0555, .016), k=0, bev=0, tint=(.95, .80, .50))
def it_driedMeat(a):
    for i in range(5):
        x = -.088 + i * .044; w = .0165 + .003 * math.sin(i * 2.1); L = .115 + .012 * math.sin(i * 1.7); y0 = .050; pelt(a, 'enamel', [(-w * .5, 0), (w * .4, .002), (w, -L * .3), (w * .75, -L * .7), (w * .25, -L), (-w * .5, -L * .96), (-w, -L * .55), (-w * .8, -L * .2)], .009, (x, y0, .002), (0, 0, .08 * math.sin(i * 3)), soft=.007, wr=.007, wf=26, grid=.010, n=3, tint=(.27, .070, .035), seed=i + 3, lift=lambda x_, y_, i=i: .012 * math.sin(y_ * 42 + i) + .010, colour=lambda p, i=i: (1.9, 2.3, 2.2) if abs(noise.noise(V((p.x * 90 + i * 7, p.y * 16, 2)))) < .06 else 1 + .5 * noise.noise(p * 55))
        a.cyl('canvas', .0055, .010, (x, y0 - .004, .021), 'X', k=1, seg=8, tint=ROPE)
    rope(a, [(-.125, .040, .006), (-.105, .050, .020), (-.044, .046, .0225), (0, .048, .022), (.044, .046, .0225), (.105, .050, .020), (.128, .036, .006)], .0040, 2, n=3, twist=.018)
def it_cannedFruit(a):
    r, h = .050, .094; lathe(a, 'glass', [(r * .985, h * .76), (r, h * .80, 3), (r * .84, h * .92), (r * .82, h)], seg=26, tint=(.92, .98, .94), cap=False); lathe(a, 'enamel', [(r * .90, 0), (r * .985, .006, 3), (r * .985, h * .775, 3), (0, h * .78)], seg=26, tint=(.60, .25, .035))
    for i, (z, n_) in enumerate(((.020, 6), (.044, 6), (.066, 5))): [a.blob('enamel', (.034, .016, .030), (math.sin(t) * r * .86, -math.cos(t) * r * .86, z), (.1, .5 * math.sin(j * 3 + i), t), k=1 if i == 1 or j % 2 == 0 else 0, sub=2, sq=.05, tint=(.86, .40 + .05 * math.sin(j), .055)) for j in range(n_) for t in [j / n_ * 2 * pi + i * .5]]
    lathe(a, 'canvas', [(r * .98, h * .90), (r * .92, h * .955), (r * .90, h * 1.02, 2), (r * .55, h * 1.075), (0, h * 1.085)], seg=24, tint=(.98, .90, .66), shape=lambda p: V((p.x * (1 + (.06 * math.sin(math.atan2(p.y, p.x) * 11) if p.z < h * .93 else 0)), p.y * (1 + (.06 * math.sin(math.atan2(p.y, p.x) * 11) if p.z < h * .93 else 0)), p.z)), cap=False); rope(a, [(math.cos(t) * r * .94, math.sin(t) * r * .94, h * .955) for t in [i / 10 * 2 * pi for i in range(10)]], .0032, 1, (.62, .30, .16), n=2, twist=.014, closed=True); a.box('canvas', (.040, .002, .026), (0, -r * 1.01, h * .40), k=1, bev=0, tint=(.96, .88, .66)); [a.box('enamel', (w, .001, .003), (0, -r * 1.035, z), k=0, bev=0, tint=(.12, .10, .08)) for w, z in ((.028, .043), (.020, .035))]
def it_herbalSalve(a):
    r = .046; lathe(a, 'steel', [(r * .96, 0), (r, .003, 3), (r, .024, 3), (r * 1.03, .026, 2), (r * .95, .026), (r * .94, .008), (0, .008)], (-.010, .008, 0), seg=26, tint=1.05, cap=False); pelt(a, 'enamel', [(math.cos(i / 8 * 2 * pi) * r * .935, math.sin(i / 8 * 2 * pi) * r * .935) for i in range(8)], .007, (-.010, .008, .013), soft=.004, grid=.007, n=4, tint=(.42, .56, .27), relief=lambda x, y: -.0065 * math.exp(-((y - .10 * x * x / .01 * .1 + .004) / .0065) ** 2) * (1 if -.028 < x < .022 else 0) + .0025 * math.exp(-((y + .010) / .005) ** 2) * (1 if -.03 < x < .024 else 0))
    lathe(a, 'enamel', [(r * 1.04, 0), (r * 1.05, .002, 3), (r * 1.05, .011, 3), (r * 1.00, .0135, 2), (r * .5, .0142), (0, .0142)], (.056, -.026, .034), (.62, .98, 0), 26, tint=(.20, .33, .23), cap=False); M = Euler((.62, .98, 0)); c = V((.056, -.026, .034)); up = M.to_matrix() @ V((0, 0, 1)); [leaf(a, c + up * .0152 + M.to_matrix() @ V((-.020, 0, 0)), .038, .016, 0, (1.5, 1.4, 1.1), k=9) for _ in ()]
    for t in (0, 2.1, 4.2): p = [c + up * .0150 + M.to_matrix() @ V((math.cos(t) * q + math.sin(t) * w, math.sin(t) * q - math.cos(t) * w, 0)) for q, w in ((.003, 0), (.013, .006), (.026, 0), (.013, -.006))]; sweep(a, 'enamel', p, .0014, 1, 4, 3, (.74, .70, .52), closed=True)
def it_cannedFish(a):
    el = lambda p: V((p.x, p.y * .66, p.z)); lathe(a, 'steel', [(.066, 0), (.070, .003, 3), (.068, .006), (.068, .028), (.070, .031, 3), (.067, .0325, 2), (.064, .030), (0, .030)], seg=30, tint=1.12, cap=False, shape=el); lathe(a, 'enamel', [(.0688, .008), (.0688, .026)], seg=30, tint=(.10, .24, .36), cap=False, shape=el, colour=lambda p: (6.5, 2.7, 1.7) if abs(p.z - .017 - .0045 * math.sin(math.atan2(p.y, p.x) * 9)) < .0028 else 1) if a.lod else [lathe(a, 'enamel', [(.0688, .008 + j * .0018) for j in range(11)], seg=60, tint=(.10, .24, .36), cap=False, shape=el, colour=lambda p: (6.5, 2.7, 1.7) if abs(p.z - .017 - .0045 * math.sin(math.atan2(p.y, p.x) * 9)) < .0024 else 1)]
    pelt(a, 'enamel', [(.028 + math.cos(t) * .0 if abs(t) > 1.6 else 0, 0) for t in ()] or [(-.056, 0), (-.045, .026), (-.014, .034), (-.010, 0), (-.014, -.034), (-.045, -.026)], .002, (0, 0, .0285), soft=.002, n=3, grid=.02, k=1, tint=(.44, .20, .09)); [a.blob('enamel', (.026, .013, .008), (-.030 + (i % 2) * .008, -.018 + i * .012, .032), (0, 0, .15 * (-1) ** i), k=1 if i % 2 else 0, sub=2, sq=.1, tint=(.70, .56, .42)) for i in range(4)]
    a.cyl('steel', .0085, .078, (.004, 0, .0405), 'Y', k=1, seg=14, tint=1.3); [ring(a, 'steel', .0085 - i * .0022, (.004, s * .0395, .0405), .0008, 12, 4, 0, .5, (pi / 2, 0, 0)) for i in range(3) for s in (-1, 1)]; a.cyl('steel', .0022, .110, (.004, -.012, .0405), 'Y', k=1, seg=6, tint=.8); ring(a, 'steel', .012, (.004, -.078, .0405), .0022, 14, 5, 1, .8, (0, pi / 2, 0))
def it_waterJug(a):
    C = (.60, .64, .58); lathe(a, 'enamel', [(.098, 0), (.106, .008, 2), (.110, .040), (.112, .052, 2), (.108, .060), (.112, .068), (.114, .130, 2), (.110, .138), (.114, .146), (.110, .185, 2), (.086, .222), (.048, .242, 2), (.044, .250), (.043, .278, 2), (.049, .284, 3), (.049, .292)], seg=32, tint=C, shape=lambda p: p * (1 - .13 * math.exp(-((p.x + .070) ** 2 + (p.y + .085) ** 2 + (p.z - .115) ** 2) / .0022)) if p.z > .02 else p, colour=lambda p: (.26, .40, .52) if p.z > .272 or p.z < .012 else (.95, .97, 1) if noise.noise(p * 24) < .42 else (.35, .28, .22))
    lathe(a, 'wood', [(.036, .286), (.039, .290), (.042, .314, 2), (.036, .320)], seg=16, tint=(1.35, 1.10, .80)); [a.cyl('steel', .011, .010, (s * .058, 0, .240), 'X', k=1, seg=8, tint=.7) for s in (-1, 1)]; a.piv['handle'] = (0, 0, .24); sweep(a, 'steel', [(-.060, 0, .240), (-.100, .004, .270), (-.086, .010, .345), (0, .014, .372), (.086, .010, .345), (.100, .004, .270), (.060, 0, .240)], .0036, 1, 6, 5, .8, part='handle'); a.cyl('wood', .0115, .070, (0, .014, .372), 'X', k=1, seg=9, tint=1.1, part='handle'); rope(a, [(.048, -.01, .262), (.075, -.02, .275), (.060, -.012, .312), (.032, -.004, .322)], .0026, 1, n=3, twist=.013)
    for i in range(3): P = [(math.sin(t) * .1155, -math.cos(t) * .1155, .100 - i * .013 + .0045 * math.sin(t * 9 + i)) for t in [(-.62 + 1.24 * j / 14) for j in range(15)]]; sweep(a, 'enamel', P, .0028, 1 if i == 0 else 0, 5, 1, (.10, .26, .40), flat=.6)

# ------------------------------------------------------------------ clothing
def both(P): return [(x, y) for x, y in P] + [(-x, y) for x, y in P[::-1] if abs(x) > 1e-6]
def it_shirt(a):
    C = (.98, .88, .62); O = both([(0, .168), (.045, .186), (.088, .196), (.150, .170), (.205, .105), (.258, .030), (.212, -.004), (.160, .050), (.138, .078), (.134, -.02), (.140, -.150), (.130, -.185), (.0, -.192)]); pelt(a, 'canvas', O, .020, soft=.030, wr=.016, wf=9, grid=.018, n=3, tint=C, seed=4)
    pelt(a, 'canvas', both([(0, .110), (.020, .150), (.052, .194), (.030, .200), (0, .194)]), .004, (0, 0, .027), k=1, soft=.01, grid=.03, n=3, tint=(.42, .36, .25)); [sweep(a, 'canvas', [(s * .000, .100, .040), (s * .026, .146, .040), (s * .062, .198, .036), (s * .030, .216, .030), (0, .212, .026)], .0095, 1, 6, 4, tuple(c * .92 for c in C), flat=.6) for s in (-1, 1)]; a.box('canvas', (.018, .19, .004), (0, .005, .0365), k=1, bev=.001, tint=tuple(c * .86 for c in C)); [a.cyl('wood', .0052, .003, (0, y, .0395), k=0, seg=10, tint=1.0) for y in (.075, .025, -.025, -.075)]
    pelt(a, 'canvas', [(.045, .010), (.100, .012), (.098, .066), (.047, .064)], .005, (0, 0, .031), k=1, soft=.006, n=2, grid=.02, tint=(.72, .60, .40)); stitches(a, [(.048, .014), (.097, .016)], z=.0385); stitches(a, [(.047, .060), (.096, .062)], z=.0385); [stitches(a, [(s * .218, .006, 0), (s * .252, .034, 0)], z=.024) for s in (-1, 1)]; stitches(a, [(-.125, -.172), (.125, -.172)], z=.034); [sweep(a, 'canvas', [(s * .148, .150, .026), (s * .146, .11, .0345), (s * .138, .080, .026)], .0022, 0, 4, 4, (.60, .50, .34)) for s in (-1, 1)]
def it_pants(a):
    C = (.36, .38, .30); O = both([(0, .200), (.100, .204), (.118, .120), (.128, .010), (.126, -.110), (.130, -.215), (.046, -.222), (.034, -.10), (.014, .030), (0, .048)]); pelt(a, 'canvas', O, .024, soft=.030, wr=.016, wf=8, grid=.019, n=3, tint=C, seed=7)
    a.box('canvas', (.206, .026, .010), (0, .190, .032), k=2, bev=.003, tint=tuple(c * .82 for c in C)); [a.box('leather', (.012, .036, .006), (x, .190, .040), k=1, bev=.002, tint=.8) for x in (-.082, -.042, .042, .082)]; a.cyl('steel', .0085, .004, (0, .190, .0395), k=1, seg=12, tint=BRASS); sweep(a, 'canvas', [(0, .176, .037), (.002, .12, .040), (0, .066, .035)], .0022, 1, 4, 3, tuple(c * .55 for c in C))
    for s in (-1, 1):
        pelt(a, 'leather', [(s * .054, -.092), (s * .114, -.096), (s * .112, -.016), (s * .058, -.012)], .007, (0, 0, .034), k=1, soft=.008, n=2, grid=.022, tint=(1.10, .82, .58), seed=s + 3); [stitches(a, [(s * x0, y0), (s * x1, y1)], .012, .007, z=.0465) for x0, y0, x1, y1 in ((.060, -.088, .108, -.091), (.063, -.019, .107, -.022))]; sweep(a, 'canvas', [(s * .056, .176, .038), (s * .078, .148, .040), (s * .112, .132, .033)], .0024, 1, 4, 4, tuple(c * .55 for c in C)); a.box('canvas', (.082, .022, .008), (s * .088, -.208, .030), (0, 0, s * .06), k=1, bev=.003, tint=tuple(c * 1.25 for c in C))
def it_warmJacket(a):
    C = (.60, .27, .12); q = lambda x, y: .010 * abs(math.cos((y - .02) * pi / .052)) ** .6 - .006
    for s in (-1, 1):
        O = [(s * x, y) for x, y in ((.0, .160), (.060, .200), (.128, .182), (.158, .130), (.150, .02), (.156, -.120), (.150, -.190), (.012, -.194), (.006, -.02))]; pelt(a, 'canvas', O, .042, (0, 0, 0), soft=.030, wr=.007, grid=.0125, n=4, tint=C, relief=q, seed=s + 5)
        for i in range(5): t = i / 4; a.blob('canvas', (.082 - .012 * t, .056, .062 - .010 * t), (s * (.166 + .064 * t), .136 - .190 * t, .030), (0, 0, s * .32), sub=3, sq=.40, noi=.06, tint=tuple(c * (.90 + .08 * (i % 2)) for c in C))
        a.blob('canvas', (.060, .030, .046), (s * .238, -.086, .026), (0, 0, s * .32), k=1, sub=3, sq=.5, noi=.05, tint=(.24, .22, .18)); pelt(a, 'canvas', [(s * .040, -.150), (s * .122, -.152), (s * .118, -.092), (s * .044, -.088)], .008, (0, 0, .046), k=1, soft=.008, n=2, grid=.02, tint=(.46, .20, .09)); a.box('canvas', (.078, .020, .006), (s * .081, -.092, .056), k=1, bev=.002, tint=(.34, .16, .08)); a.cyl('steel', .005, .003, (s * .081, -.096, .060), k=0, seg=8, tint=BRASS)
    a.box('leather', (.026, .335, .008), (0, -.022, .046), k=1, bev=.002, tint=.75); [a.cyl('steel', .0075, .005, (0, .120 - i * .066, .052), k=1, seg=10, tint=BRASS) for i in range(5)]; pelt(a, 'canvas', both([(0, .13), (.05, .196), (0, .205)]), .006, (0, 0, .030), k=1, soft=.01, n=3, grid=.03, tint=(.20, .17, .13))
    sweep(a, 'fur', [(-.018, .118, .058), (-.062, .168, .062), (-.075, .206, .050), (0, .228, .046), (.075, .206, .050), (.062, .168, .062), (.018, .118, .058)], .027, 2, 10, 6, (.92, .78, .56), noi=.5)
def it_hide(a):
    P = both([(0, .205), (.040, .200), (.070, .160), (.130, .172), (.215, .205), (.235, .172), (.180, .115), (.160, .030), (.172, -.055), (.235, -.120), (.222, -.162), (.150, -.150), (.090, -.168), (.040, -.182), (.018, -.250), (0, -.252)]); pelt(a, 'leather', P, .006, soft=.006, grid=.03, n=3, tint=(1.62, 1.25, .92), jag=.012, seed=3)
    pelt(a, 'fur', [(x * .965, y * .965) for x, y in P], .020, (0, 0, .005), soft=.020, wr=.014, wf=6, grid=.022, n=3, tint=(.62, .42, .26), jag=.016, seed=3, colour=lambda p: (.52, .48, .44) if abs(p.x) < .026 + .012 * noise.noise(p * 12) else (1.35, 1.35, 1.35) if abs(p.x) > .165 or p.y < -.19 else 1 + .25 * noise.noise(p * 9))
    pelt(a, 'leather', [(.10, -.150), (.158, -.040), (.105, -.052), (.060, -.105), (.055, -.158)], .010, (0, 0, .024), k=1, soft=.012, wr=.008, n=3, grid=.025, tint=(1.75, 1.38, 1.02), jag=.006, seed=8)
def torso(A, B, front, z0=0., tilt=0.): return lambda p: (lambda w, r: V((math.sin(w) * (A + r), front * -math.cos(w) * (B + r), p.y + z0 + tilt * 0)))(p.x / A, p.z)
VEST = both([(0, .345), (.050, .352), (.066, .395), (.092, .420), (.128, .412), (.140, .360), (.118, .300), (.128, .250), (.176, .222), (.182, .120), (.176, .012), (0, .004)])
def rig(a, cloth, lining, z=0.):
    for f in (-1, 1): pelt(a, 'canvas', [(x, y - (.03 if f > 0 and y > .33 and abs(x) < .06 else 0) + (.045 if f < 0 and y > .33 and abs(x) < .06 else 0)) for x, y in VEST], .014, soft=.014, wr=.008, wf=8, grid=.030, n=3, tint=cloth if f > 0 else lining, seed=f + 3, shape=torso(.132, .098, f))
    for s in (-1, 1):
        sweep(a, 'canvas', [(s * .102, -.083, .405), (s * .100, -.045, .436), (s * .100, .02, .440), (s * .102, .083, .408)], .026, 1, 8, 4, cloth, flat=.35, up=(0, 0, 1))
        [sweep(a, 'leather', [(s * .128, -.045, z_), (s * .152, -.018, z_), (s * .152, .018, z_), (s * .128, .045, z_)], .012, 1, 6, 4, .85, flat=.35, up=(1, 0, 0)) for z_ in (.070, .165)]; [a.box('steel', (.006, .024, .030), (s * .158, 0, z_), k=1, bev=.002, tint=BRASS) for z_ in (.070, .165)]
def slab(a, slot, O, t, A, B, front, at_r, tint, colour=None, k=2, grid=.03, bolts=()):
    pelt(a, slot, O, t, soft=.003, wr=0, grid=grid, n=1, round_=False, tint=tint, colour=colour, k=k, shape=lambda p: torso(A, B, front)(V((p.x, p.y, p.z + at_r))))
    for x, y in bolts: w = x / A; r = at_r + t; n = V((math.sin(w), -math.cos(w) * front, 0)); a.blob('steel', (.012, .012, .008), V((math.sin(w) * (A + r), front * -math.cos(w) * (B + r), y)), n.to_track_quat('Z', 'Y').to_euler(), k=0, sub=1, sq=.0, tint=1.15)
def rect(x0, y0, x1, y1, c=.006): return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
def it_salvageVest(a):
    rig(a, (.42, .38, .26), (.30, .27, .19)); Y, G = (.70, .50, .10), (.42, .45, .44)
    for i, (x0, y0, x1, y1, c, sl) in enumerate(((-.150, .150, -.010, .262, Y, 'enamel'), (.004, .172, .150, .272, G, 'steel'), (-.146, .030, .020, .140, G, 'steel'), (.030, .036, .150, .160, (.50, .15, .09), 'enamel'))):
        slab(a, sl, rect(x0, y0, x1, y1), .005, .132, .098, 1, .024, c if sl == 'enamel' else (.9, .9, .88), rust_at(i + 2, .08, f=11), bolts=[(x0 + .012, y0 + .012), (x1 - .012, y0 + .012), (x0 + .012, y1 - .012), (x1 - .012, y1 - .012)])
    slab(a, 'enamel', [(-.120, .165), (-.100, .165), (-.040, .250), (-.060, .250)], .002, .132, .098, 1, .029, (.09, .09, .09), k=1); slab(a, 'enamel', [(-.080, .165), (-.060, .165), (-.014, .230), (-.014, .250), (-.020, .250)], .002, .132, .098, 1, .029, (.09, .09, .09), k=1); slab(a, 'sheet', rect(-.130, .05, .130, .25), .005, .132, .098, -1, .020, 1.2)
    pelt(a, 'canvas', [(.052, .285), (.112, .285), (.108, .345), (.056, .345)], .018, soft=.012, n=2, grid=.02, k=1, tint=(.36, .33, .22), shape=lambda p: torso(.132, .098, 1)(V((p.x, p.y, p.z + .012))))
def it_yardPlate(a):
    rig(a, (.20, .21, .20), (.17, .17, .15)); O = both([(0, .330), (.055, .336), (.098, .356), (.112, .310), (.108, .262), (.150, .226), (.160, .120), (.140, .040), (.070, .012), (0, .004)]); D = (.40, .42, .45)
    slab(a, 'steel', O, .013, .140, .108, 1, .022, D, rust_at(4, -.02, (1, 1, 1), (.9, .52, .32), 7), grid=.022); slab(a, 'steel', O, .012, .140, .108, -1, .020, D, rust_at(8, -.02), grid=.03)
    for i in range(6): x = -.125 + i * .043; slab(a, 'enamel', [(x, .070), (x + .022, .070), (x + .043, .112), (x + .021, .112)], .0022, .140, .108, 1, .0365, (.74, .53, .08), rust_at(i, -.05, f=20), k=1)
    slab(a, 'steel', rect(-.150, .060, .150, .069, .001), .004, .140, .108, 1, .0355, .75, k=1); slab(a, 'steel', rect(-.152, .113, .152, .122, .001), .004, .140, .108, 1, .0355, .75, k=1); slab(a, 'steel', [(-.008, .128), (.008, .128), (.008, .322), (-.008, .322)], .006, .140, .108, 1, .034, .62, k=1, bolts=[(0, .15), (0, .225), (0, .305)])
    slab(a, 'steel', [(-.001, 0)] and rect(-.100, .010, .100, .012, .0002), .001, .140, .108, 1, .036, .5, k=0, bolts=[(-.092, .335), (.092, .335), (-.140, .215), (.140, .215), (-.145, .135), (.145, .135), (-.120, .045), (.120, .045)])
    for s in (-1, 1): [a.blob('steel', (.090 - j * .012, .120, .022), (s * (.128 + j * .022), 0, .420 - j * .026), (0, s * (.50 + j * .22), 0), k=1 if j else 2, sub=3, sq=.45, tint=tuple(c * (1.05 + .1 * j) for c in D)) for j in range(3)]
def it_protectiveHood(a):
    C = (.56, .55, .24); lathe(a, 'canvas', [(.150, 0), (.152, .004, 3), (.128, .040, 2), (.098, .066), (.104, .090, 2), (.118, .130), (.121, .175, 2), (.108, .225), (.076, .262, 2), (.036, .280), (0, .284)], seg=34, tint=C, cap=False, shape=lambda p: V((p.x * (1.02 + (.05 * math.sin(math.atan2(p.y, p.x) * 7) if p.z < .05 else 0)), p.y * (1.10 + (.05 * math.sin(math.atan2(p.y, p.x) * 7) if p.z < .05 else 0)), p.z + .008 * noise.noise(p * 20))))
    F = [(math.cos(t) * .074, -.118 - .010 * math.cos(2 * t) - .004, .172 + math.sin(t) * .078) for t in [i / 14 * 2 * pi for i in range(14)]]; a.blob('plastic', (.150, .060, .156), (0, -.100, .172), sub=3, sq=.12, tint=.30); sweep(a, 'canvas', F, .0135, 2, 8, 3, (.42, .41, .18), closed=True)
    for s in (-1, 1): d = V((s * .28, -1, .05)).normalized(); e = d.to_track_quat('Z', 'Y').to_euler(); c = V((s * .035, -.124, .200)); lathe(a, 'plastic', [(.034, -.010), (.035, .010, 3), (.031, .014, 2), (.028, .012)], c, e, 20, tint=.9); a.blob('enamel', (.058, .058, .012), c + d * .010, e, sub=3, sq=0, tint=(.07, .14, .14)); a.blob('enamel', (.018, .010, .003), c + d * .0158 + V((-.008, 0, .010)), e, k=0, sub=1, sq=0, tint=(.60, .70, .68)); q = V((s * .80, -.72, -.28)).normalized(); e = q.to_track_quat('Z', 'Y').to_euler(); m = V((s * .048, -.128, .126)); lathe(a, 'steel', [(.020, -.012), (.022, .008, 2), (.033, .012), (.034, .040, 3), (.030, .044, 3), (.012, .044)], m, e, 20, tint=(.62, .64, .60)); [ring(a, 'steel', .034, m + q * z, .0018, 20, 5, 0, .5, e) for z in (.020, .030)]; [a.cyl('plastic', .004, .002, m + q * .0445 + Euler(e).to_matrix() @ V((math.cos(j) * .019, math.sin(j) * .019, 0)), k=0, seg=6, rot=e, tint=.12) for j in range(7)]
    a.blob('plastic', (.082, .060, .066), (0, -.128, .130), k=1, sub=3, sq=.25, tint=.95); lathe(a, 'steel', [(.017, 0), (.018, .012, 3), (.012, .014)], (0, -.156, .124), (pi / 2, 0, 0), 14, k=1, tint=.7); a.box('leather', (.012, .006, .022), (0, -.128, .208), k=1, bev=.002, tint=.7)
    for s in (-1, 1): sweep(a, 'leather', [(s * .068, -.112, .205), (s * .112, -.050, .212), (s * .124, .030, .214)], .009, 1, 5, 4, .7, flat=.3, up=(0, 0, 1))
    rope(a, [(math.cos(t) * .104, math.sin(t) * .112, .068) for t in [i / 12 * 2 * pi for i in range(12)]], .0048, 1, n=2, twist=.024, closed=True); sweep(a, 'canvas', [(0, .118, .10), (0, .130, .17), (0, .112, .235), (0, .06, .276), (0, -.03, .286), (0, -.095, .262)], .0028, 0, 5, 4, (.36, .35, .15))
def it_leatherCap(a):
    C = (1.05, .74, .50); lathe(a, 'leather', [(.104, 0), (.106, .012, 3), (.107, .045), (.096, .085, 2), (.066, .115), (.028, .128, 2), (0, .130)], (0, .01, .045), seg=30, tint=C, cap=False, shape=lambda p: V((p.x * .96, p.y * 1.10, p.z + .004 * noise.noise(p * 26))), colour=lambda p: 1 + .22 * noise.noise(p * 16))
    for k_ in range(6): t = k_ / 6 * pi * 2 + .52; sweep(a, 'leather', [(math.cos(t) * R * .965, .01 + math.sin(t) * R * 1.105, z + .045) for R, z in ((.1075, .012), (.1085, .045), (.0975, .086), (.067, .117), (.008, .132))], .0024, 0, 5, 5, .55)
    a.blob('leather', (.018, .018, .008), (0, .01, .177), k=1, sub=2, sq=0, tint=.6); sweep(a, 'fur', [(math.cos(t) * .108, .01 + math.sin(t) * .121, .056) for t in [i / 14 * 2 * pi for i in range(14)]], .015, 2, 8, 3, (.86, .72, .52), closed=True, noi=.5, flat=1.2)
    pelt(a, 'leather', [(-.060, 0), (.060, 0), (.052, .046), (0, .056), (-.052, .046)], .007, (0, -.128, .058), (1.18, 0, 0), k=1, soft=.006, n=3, grid=.02, tint=C)
    for s in (-1, 1): pelt(a, 'leather', [(-.045, .070), (.050, .070), (.048, .010), (.022, -.036), (-.010, -.036), (-.040, .006)], .010, (s * .108, .012, .000), (pi / 2 + .10, 0, s * pi / 2), soft=.008, n=3, grid=.02, tint=C, seed=s + 4, wr=.004); pelt(a, 'fur', [(-.038, .060), (.043, .060), (.040, .012), (.018, -.028), (-.008, -.028), (-.034, .008)], .010, (s * .100, .012, .002), (pi / 2 + .10, 0, s * pi / 2), k=1, soft=.01, n=3, grid=.03, tint=(.86, .72, .52)); sweep(a, 'leather', [(s * .110, .006, -.030), (s * .118, -.020, -.044), (s * .105, -.070, -.046), (s * .080, -.100, -.046)], .0035, 1, 5, 4, .6, flat=.5)
def it_clothHeadwrap(a):
    C = (.92, .80, .54)
    for i, (R, z, t, r) in enumerate(((.100, .024, .02, .021), (.104, .048, -.10, .022), (.102, .072, .09, .021), (.092, .096, -.06, .020), (.072, .114, .05, .018))): P = [(math.cos(w) * R * .93, math.sin(w) * R * 1.10, z + math.sin(w + i * 1.3) * R * abs(t) * 1.6) for w in [j / 12 * 2 * pi for j in range(12)]]; sweep(a, 'canvas', P, r, 2, 9, 4, tuple(c * (1 - .07 * (i % 2)) for c in C), closed=True, noi=.42, flat=1.0, colour=lambda p: 1 + .16 * math.sin(p.z * 520 + math.sin(math.atan2(p.y, p.x) * 3) * 3))
    a.blob('canvas', (.150, .175, .060), (0, 0, .112), sub=3, sq=.05, noi=.10, tint=tuple(c * .9 for c in C)); sweep(a, 'canvas', [(-.085, -.060, .100), (-.010, -.118, .078), (.070, -.085, .046), (.100, -.010, .030)], .024, 1, 8, 5, tuple(c * 1.06 for c in C), flat=.45, noi=.3); a.blob('canvas', (.046, .036, .040), (.090, .062, .060), k=1, sub=3, sq=.3, noi=.25, tint=C)
    for e, w in ((0, .030), (1, .022)): pelt(a, 'canvas', [(-w, 0), (w, .004), (w * 1.15, -.060), (w * .9, -.120), (-w * .7, -.130), (-w * 1.1, -.060)], .005, (.104, .070 + e * .012, .055), (1.35, .25, 1.15 + e * .5), k=1, soft=.006, wr=.006, grid=.018, n=3, tint=C, seed=e + 2, jag=.006)
def it_rainCape(a):
    C = (.29, .41, .43); O = both([(0, .110), (.060, .125), (.115, .105), (.175, .030), (.235, -.085), (.262, -.190), (.170, -.222), (.075, -.205), (0, -.226)]); pelt(a, 'canvas', O, .018, soft=.028, wr=.022, wf=7, grid=.022, n=4, tint=C, seed=6, relief=lambda x, y: .010 * math.sin(math.atan2(x, .22 - y) * 17) * min(1, (.2 - y) * 3), colour=lambda p: 1 + .15 * noise.noise(p * 12))
    pelt(a, 'canvas', both([(0, .100), (.055, .104), (.098, .150), (.088, .222), (.040, .258), (0, .264)]), .034, (0, 0, .002), soft=.05, wr=.012, grid=.022, n=3, tint=tuple(c * .92 for c in C), seed=9); pelt(a, 'canvas', both([(0, .112), (.040, .120), (.064, .160), (.056, .208), (0, .226)]), .004, (0, 0, .036), k=1, soft=.02, n=3, grid=.025, tint=(.13, .17, .18)); sweep(a, 'canvas', [(math.cos(t) * .064, .166 + math.sin(t) * .062, .042) for t in [i / 12 * 2 * pi for i in range(12)]], .0095, 1, 7, 3, tuple(c * 1.1 for c in C), closed=True, flat=.7)
    [(ring(a, 'steel', .0085, (x, y, .034 + .004 * math.sin(i)), .0030, 14, 6, 1, BRASS)) for i, (x, y) in enumerate(((-.225, -.165), (-.12, -.192), (.02, -.195), (.13, -.192), (.226, -.165)))]; rope(a, [(-.055, .112, .052), (-.030, .070, .050), (-.050, -.02, .046), (-.034, -.06, .046)], .0048, 1, n=4, twist=.022); rope(a, [(.055, .112, .052), (.022, .070, .052), (.040, .0, .046), (.018, -.04, .046)], .0048, 1, n=4, twist=.022); sweep(a, 'canvas', [(0, .095, .038), (.003, -.05, .040), (0, -.215, .030)], .0045, 1, 5, 5, tuple(c * .55 for c in C))

# ------------------------------------------------------------------ parts and materials that change
def it_airFilter(a):
    e = (1.12, 0, .30); at = V((0, 0, .050)); M = Euler(e).to_matrix(); lathe(a, 'enamel', [(.050, -.030), (.054, -.027, 3), (.054, .026, 3), (.050, .030, 2), (.046, .030), (.044, .022), (0, .022)], at, e, 28, tint=(.33, .37, .30), cap=False); lathe(a, 'steel', [(.018, -.052), (.020, -.050, 3), (.020, -.030, 2)], at, e, 16, tint=.8); [ring(a, 'steel', .020, at + M @ V((0, 0, -.036 - i * .004)), .0012, 16, 4, 0, .55, e) for i in range(4)]
    [ring(a, 'enamel', .0545, at + M @ V((0, 0, z)), .0022, 28, 5, 1, (.24, .27, .22), e) for z in (-.014, .012)]; [a.blob('bark', (.013, .012, .008), at + M @ V((math.cos(i * 2.4) * .0405 * math.sqrt(i / 34), math.sin(i * 2.4) * .0405 * math.sqrt(i / 34), .021)), e, k=0 if i % 3 else 1, sub=1, sq=.4, noi=.4, tint=.14) for i in range(34)]
    for i in range(5): x = (i - 2) * .0165; L = math.sqrt(max(0, .0445 ** 2 - x * x)); [sweep(a, 'steel', [at + M @ V(p), at + M @ V(q)], .0022, 1, 5, 1, 1.05) for p, q in (((x, -L, .0275), (x, L, .0275)), ((-L, x, .0285), (L, x, .0285)))]
    a.box('enamel', (.050, .0014, .016), at + M @ V((0, -.0552, 0)), e, k=1, bev=0, tint=(.74, .69, .52)) if False else None
def it_chestLock(a):
    lathe(a, 'steel', [(.036, -.016), (.044, -.013, 3), (.047, 0), (.044, .013, 3), (.036, .016), (0, .017)], (0, 0, .048), (pi / 2, 0, 0), 28, tint=(1.45, 1.08, .52), cap=True, colour=rust_at(3, -.18, (1, 1, 1), (.42, .55, .52))); ring(a, 'steel', .036, (0, -.0155, .048), .0024, 26, 5, 1, (1.1, .8, .36), (pi / 2, 0, 0)); [a.blob('steel', (.007, .007, .005), (math.cos(t) * .0405, -.0135, .048 + math.sin(t) * .0405), k=0, sub=1, sq=0, tint=(1.7, 1.3, .6)) for t in [i / 8 * 2 * pi for i in range(8)]]
    sweep(a, 'steel', [(-.027, 0, .078), (-.029, 0, .108), (-.022, 0, .131), (0, 0, .141), (.022, 0, .131), (.029, 0, .108), (.027, 0, .078)], .0068, 2, 9, 5, (.72, .73, .75)); [a.cyl('steel', .010, .008, (s * .027, 0, .092), k=1, seg=12, tint=(1.2, .88, .42)) for s in (-1, 1)]; a.box('plastic', (.005, .003, .016), (0, -.0175, .042), k=1, bev=0, tint=.1); a.cyl('plastic', .0048, .003, (0, -.0175, .050), 'Y', k=1, seg=10, tint=.1); a.box('steel', (.020, .003, .040), (.013, -.0195, .046), (0, .55, 0), k=1, bev=.001, tint=.85); a.cyl('steel', .004, .004, (.001, -.0205, .062), 'Y', k=0, seg=8, tint=1.2)
def crag(a, slot, size, at, rot=(0, 0, 0), k=2, sub=4, cuts=11, depth=.80, tint=1., colour=None, vein=None, seed=0, noi=.10, rough=9.):
    """Broken stone: a ball cut by random planes into flat fracture faces. vein = (colour, width, scale) paints smooth bands of ore into it."""
    if a.skip(k): return
    R = random.Random(seed * 91 + 5); g = bmesh.new(); bmesh.ops.create_icosphere(g, subdivisions=max(1, sub - a.lod - (a.lod == 2)), radius=1); PL = [(V((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(), depth * R.uniform(.80, 1.08)) for _ in range(cuts)]; o = V((seed * 3.3, seed * 1.1, 4.)); of = V((seed * .37, seed * .21, 0)); W, C = [], []
    g.verts.index_update()
    for v in g.verts:
        p = v.co.copy(); q = v.co.copy()
        for n, d in PL: e = p.dot(n) - d; p = p - n * e if e > 0 else p
        m = 1.
        if vein: w = abs(noise.noise(q * vein[2] + o * 1.7) + .42 * noise.noise(q * vein[2] * 2.9 + o)); t = max(0, min(1, (vein[1] - w) / (vein[1] * .45))); m = 1 + .022 * t; C.append(tuple((1 - t) + c * t for c in vein[0]))
        p = p * (1 + noise.fractal(q * rough * .35 + o, .7, 2, 3) * noi) * m; W.append(V((p.x * size[0] / 2, p.y * size[1] / 2, p.z * size[2] / 2)))
    F = [[v.index for v in f.verts] for f in g.faces]; g.free(); look = {tuple(round(c, 5) for c in w): c for w, c in zip(W, C)} if vein else None
    skin(a, slot, W, F, lambda p, k_: (p.x * .9 + p.z * .5 + of.x, p.y * .9 - p.z * .4 + of.y), at, rot, tint, (lambda p: look.get(tuple(round(c, 5) for c in p), (1, 1, 1))) if vein else colour, fix=False)
def heap(a, slot, tint, seed, size=.105, vein=None, spread=.088, n=5, colour=None):
    r = random.Random(seed)
    for i in range(n): t = i * 2.4 + seed; R = spread * math.sqrt(i / n) * (1 if i else 0) if i < n - 1 else .012; s = size * (1.12 if i == n - 1 else r.uniform(.74, 1.04)); z = s * .36 if i < n - 1 else size * .92; crag(a, slot, (s * 1.18, s * r.uniform(.84, 1.0), s * .84), (R * math.cos(t) * 1.15, R * math.sin(t), z), (r.uniform(-.4, .4), r.uniform(-.4, .4), t), sub=5 if vein and i == n - 1 else 4 if i > 1 or vein else 3, k=2 if i in (0, 1, n - 1) or i == 2 else 1, tint=tuple(c * r.uniform(.88, 1.10) for c in (tint if isinstance(tint, tuple) else (tint,) * 3)), vein=vein, seed=seed * 10 + i, colour=colour)
def crystals(a, slot, tint, at, R, n, h, seed, k=1):
    r = random.Random(seed)
    for i in range(n): t = r.uniform(0, 2 * pi); q = R * math.sqrt(r.random()); H = h * r.uniform(.5, 1.1); a.cyl(slot, H * .30, H, (at[0] + math.cos(t) * q, at[1] + math.sin(t) * q, at[2] + H * .28), k=k if i % 2 == 0 else 0, seg=6, r2=H * .10, tint=tuple(c * r.uniform(.8, 1.15) for c in tint), rot=(r.uniform(-.6, .6), r.uniform(-.6, .6), t))
def it_ore(a): heap(a, 'stone', (.56, .54, .53), 1, vein=((2.3, 1.02, .52), .20, 1.5)); [a.blob('oreiron', (.018, .014, .012), (math.cos(i * 2.1) * .118, math.sin(i * 2.1) * .10, .005), (0, 0, i), k=0, sub=1, sq=.5, noi=.4) for i in range(6)]
def it_sulfurOre(a):
    heap(a, 'stone', (.50, .46, .40), 2, vein=((3.6, 2.95, .55), .20, 1.3)); [crystals(a, 'enamel', (.78, .60, .06), p, .022, 7, .030, i + 3) for i, p in enumerate(((.010, -.020, .128), (.070, -.045, .062), (-.062, -.055, .058)))]; [a.blob('oresulfur', (.016, .013, .011), (math.cos(i * 2.1) * .118, math.sin(i * 2.1) * .10, .005), (0, 0, i), k=0, sub=1, sq=.5, noi=.4, tint=1.2) for i in range(5)]
def it_hqMetalOre(a): heap(a, 'stone', (.27, .27, .30), 3, vein=((5.2, 5.6, 6.2), .13, 1.7)); [a.blob('steel', (.015, .012, .010), (math.cos(i * 2.1) * .114, math.sin(i * 2.1) * .10, .005), (0, 0, i), k=0, sub=1, sq=.5, noi=.4, tint=(1.3, 1.4, 1.55)) for i in range(4)]
def it_stone(a): heap(a, 'stone', (.98, .96, .92), 4, .115, n=4, spread=.10); [crag(a, 'stone', (.034, .028, .022), (math.cos(i * 2.3 + 1) * .125, math.sin(i * 2.3 + 1) * .105, .009), (0, 0, i), k=0, sub=2, tint=.8 + .1 * (i % 3), seed=i + 50) for i in range(5)]
def it_rock(a): crag(a, 'stone', (.185, .132, .108), (0, 0, .050), (0, .06, 0), sub=5, cuts=7, depth=.93, tint=(.86, .84, .80), seed=12, noi=.05, colour=lambda p: (1.32, 1.30, 1.26) if p.x > .048 + .010 * noise.noise(p * 50) else (.70, .66, .60) if p.x < -.012 else 1); [crag(a, 'stone', (.020, .016, .010), (.118 + .01 * i, -.05 + .04 * i, .004), k=0, sub=1, tint=1.1, seed=i + 70) for i in range(3)]
def it_fiber(a):
    r = a.r; G = (.74, .68, .34)
    for i in range(46):
        w = r.uniform(0, 2 * pi); q = math.sqrt(r.random()); y, z = math.cos(w) * q * .024, .026 + math.sin(w) * q * .022; s = r.uniform(1.6, 2.9); c = tuple(m * r.uniform(.72, 1.18) for m in G); sweep(a, 'canvas', [(-.165 + r.uniform(-.015, .015), y * s + r.uniform(-.006, .006), max(.003, z * .7 + r.uniform(-.004, .006))), (-.06, y * 1.15, z), (.04, y, z), (.170 + r.uniform(-.03, .02), y * s * 1.3, max(.003, z * .9 + r.uniform(-.006, .012)))], .0021, 2 if i % 5 == 0 else 1 if i % 2 == 0 else 0, 4, 3, c)
        if i % 3 == 0: a.blob('hide', (.010, .008, .008), (.176 + r.uniform(-.03, .02), y * s * 1.3, max(.004, z * .9 + .004)), k=0, sub=1, sq=0, tint=(.92, .66, .32))
    a.blob('canvas', (.24, .040, .038), (-.01, 0, .026), k=2, sub=2, sq=.1, tint=tuple(m * .62 for m in G)); rope(a, [(-.012 + .009 * (i // 8) + .009 * (i % 8) / 8, math.cos(i / 8 * 2 * pi) * .0275, .027 + math.sin(i / 8 * 2 * pi) * .0265) for i in range(25)], .0048, 1, (.62, .52, .24), n=1, twist=.022); rope(a, [(.014, -.026, .034), (.030, -.045, .020), (.022, -.066, .005), (.045, -.080, .004)], .0042, 1, (.62, .52, .24), n=4, twist=.022)
def it_berries(a):
    sweep(a, 'bark', [(-.095, .020, .012), (-.03, .010, .020), (.04, .000, .018), (.098, -.016, .010)], lambda t: .0052 * (1 - .5 * t), 2, 7, 4, (.70, .55, .42)); G = (.11, .25, .07)
    for i, (x, y, L, w) in enumerate(((-.060, .016, .075, 2.5), (-.045, .010, .070, -2.0), (.0, .008, .072, 1.35), (.045, .0, .066, -.55), (.086, -.012, .060, .5))): leaf(a, (x, y, .022), L, .036, w, tuple(c * (1 + .18 * math.sin(i * 2)) for c in G), 'enamel', k=2 if i % 2 == 0 else 1, bend=.22, pitch=.30); sweep(a, 'enamel', [(x + math.cos(w) * L * t, y + math.sin(w) * L * t, .0232 - .22 * L * t * t + .30 * L * t) for t in (0, .5, .95)], .0008, 0, 4, 3, (.34, .52, .20))
    B = [(-.030, -.030, .020), (-.004, -.042, .019), (.022, -.034, .020), (-.018, -.012, .034), (.008, -.018, .040), (.032, -.012, .033), (-.044, -.008, .020), (.050, -.030, .018), (.000, .012, .040), (.024, .014, .034), (-.026, .014, .034)]
    for i, p in enumerate(B): c = (.52, .050, .045) if i % 4 else (.40, .030, .055); a.blob('enamel', (.031, .031, .029), p, (.3 * math.sin(i), .3 * math.cos(i * 2), 0), sub=3, sq=0, noi=.03, k=2 if i % 2 == 0 or i < 4 else 1, tint=c); a.blob('enamel', (.0075, .0075, .004), V(p) + V((.004 * math.sin(i * 2), -.006, .0135)), k=0, sub=1, sq=0, tint=(.10, .055, .03))
def it_cookedMeat(a):
    O = [(-.100, -.010), (-.075, .050), (-.02, .072), (.050, .062), (.092, .030), (.100, -.012), (.066, -.046), (.010, -.052), (-.05, -.062), (-.090, -.045)]
    def c(p):
        u = p.x * .82 + p.y * .57; s = abs((u / .030) % 1 - .5) * 2; v = abs((p.y * .82 - p.x * .57) / .040 % 1 - .5) * 2; e = .24 if s > .74 and p.z > .018 else .62 if v > .86 and p.z > .018 else 1; n = 1 + .42 * noise.noise(p * 34); return tuple(e * n * m for m in ((1, 1, 1) if p.z > .010 else (.85, .70, .60)))
    pelt(a, 'enamel', O, .036, soft=.016, wr=.004, wf=20, grid=.0062 if a.lod == 0 else .012, n=4, tint=(.40, .165, .060), colour=c); pelt(a, 'enamel', [(x * 1.035, y * 1.05) for x, y in O], .022, soft=.008, grid=.03, n=4, tint=(.62, .42, .20), k=1, colour=lambda p: 1 + .3 * noise.noise(p * 40))
    sweep(a, 'enamel', [(.085, .010, .020), (.115, .022, .020), (.138, .034, .020)], lambda t: .0105 * (.86 + .5 * abs(t - .5)), 2, 9, 4, (.78, .70, .54)); [a.blob('enamel', (.026, .022, .020), p, k=1, sub=2, sq=0, noi=.1, tint=(.80, .73, .58)) for p in ((.142, .028, .021), (.140, .044, .020))]; [a.blob('enamel', (.006, .003, .002), (math.cos(i * 2.4) * .058, math.sin(i * 2.4) * .034, .0385), (0, 0, i), k=0, sub=1, sq=0, tint=(.16, .30, .07)) for i in range(8)]
def it_wiring(a):
    for i, c in enumerate(((.50, .15, .06), (.12, .26, .36), (.70, .50, .10))):
        P = [(math.cos(t) * (.078 + .0065 * ((j // 16 + i) % 3)), math.sin(t) * (.078 + .0065 * ((j // 16 + i) % 3)), .012 + i * .0095 + .0085 * (j // 16) * .55 + .002 * math.sin(t * 3 + i)) for j in range(16 * 4 + 1) for t in [j / 16 * 2 * pi - .95 + i * .12]]; sweep(a, 'enamel', P if a.lod < 2 else P[::3], .0042, 2 if i < 2 else 1, 6, 1, c)
        e = P[-1]; sweep(a, 'enamel', [e, (e[0] * 1.15 + .012, e[1] * 1.1 - .01, .020), (.095 + i * .004, -.082 - i * .010, .0065), (.128, -.098 - i * .009 + .009, .0065)], .0042, 1, 6, 5, c); a.cyl('steel', .0022, .016, (.140, -.098 - i * .009 + .009, .0065), 'X', k=0, seg=6, tint=(2.0, .95, .50))
    a.box('plastic', (.026, .034, .015), (.128, -.098, .0080), k=1, bev=.003, tint=1.1); [ring(a, 'plastic', .020, (math.cos(t) * .084, math.sin(t) * .084, .026), .0045, 14, 5, 1, .55, (pi / 2, 0, t)) for t in (.5, 2.6, 4.6)]
def it_relayAccessCard(a):
    e = (0, 0, -.18); P = [(x * .0435, y * .0275) for x, y in ((-1, -.86), (-.92, -1), (.92, -1), (1, -.86), (1, .86), (.92, 1), (-.92, 1), (-1, .86))]; solid(a, 'enamel', P, lambda x, y: .0026, (0, 0, .0022), e, grid=.03, tint=(.09, .36, .20)); M = Euler(e).to_matrix(); b = lambda s, x, y, sl, t, z=.0037, k=1: a.box(sl, (s[0], s[1], .0005), M @ V((x, y, z)), e, k=k, bev=0, tint=t)
    b((.086, .0095), 0, .0165, 'plastic', .30); b((.0125, .0100), -.0265, -.001, 'steel', (2.1, 1.55, .62)); [b((.0125, .0007), -.0265, -.001 + q, 'plastic', .4, .0041, 0) for q in (-.0025, .0025)]; b((.0007, .0100), -.0265, -.001, 'plastic', .4, .0041, 0); [b((w, .0022), .012 - (.036 - w) / 2, y, 'enamel', (.78, .76, .64), k=1) for w, y in ((.036, .0025), (.026, -.0035))]; [b((.004, .0085), -.012 + i * .0062, -.0185, 'enamel', (.72, .52, .10)) for i in range(7)]; b((.0125, .0105), .0315, -.0145, 'enamel', (.78, .76, .64)); b((.009, .0015), .0315, -.0145, 'enamel', (.05, .20, .12), .0041, 0); b((.0015, .008), .0315, -.0145, 'enamel', (.05, .20, .12), .0041, 0)
    c = M @ V((-.0380, .0040, .003)); ring(a, 'steel', .0042, c + V((-.008, .002, 0)), .0009, 14, 5, 1, 1.2); sweep(a, 'canvas', [c + V(q) for q in ((-.011, .003, 0), (-.026, .016, 0), (-.020, .046, .001), (.012, .052, .001), (.040, .042, .001), (.058, .034, .001))], .0030, 1, 5, 6, (.62, .18, .10), flat=.35)
def it_fieldShotgun(a):
    z = .040
    for s in (-1, 1): y = s * .0125; a.cyl('steel', .0125, .46, (.130, y, z), 'X', seg=14, tint=(.42, .43, .46)); a.cyl('plastic', .0092, .004, (.3595, y, z), 'X', k=1, seg=12, tint=.06); ring(a, 'steel', .0112, (.3605, y, z), .0016, 14, 5, 0, .8, (0, pi / 2, 0))
    a.box('steel', (.44, .010, .005), (.138, 0, z + .0115), k=1, bev=.001, tint=.6); a.blob('steel', (.007, .007, .007), (.350, 0, z + .0165), k=0, sub=1, sq=0, tint=BRASS); a.box('steel', (.020, .056, .032), (-.090, 0, z), k=1, bev=.004, tint=.6)
    a.box('steel', (.098, .046, .046), (-.140, 0, z - .003), bev=.008, tint=(.70, .68, .64)); a.cyl('steel', .0085, .054, (-.098, 0, z - .020), 'Y', k=1, seg=12, tint=1.2); [a.cyl('steel', .006, .050, (-.165, 0, z + .002), 'Y', k=0, seg=8, tint=1.2) for _ in (0,)]; [sweep(a, 'steel', [(-.176, s * .011, z + .018), (-.184, s * .012, z + .034), (-.196, s * .012, z + .038)], .0042, 1, 6, 3, .8) for s in (-1, 1)]; a.box('steel', (.030, .008, .006), (-.168, 0, z + .023), k=1, bev=.002, tint=1.)
    sweep(a, 'steel', [(-.115, 0, z - .024), (-.125, 0, z - .052), (-.160, 0, z - .056), (-.185, 0, z - .030)], .0030, 1, 6, 5, .6); [sweep(a, 'steel', [(x, 0, z - .024), (x - .002, 0, z - .038), (x + .005, 0, z - .046)], .0024, 0, 5, 3, 1.) for x in (-.140, -.160)]
    W = (1.05, .66, .42); solid(a, 'wood', [(-.182, .022), (-.205, .020), (-.250, .010), (-.300, .006), (-.420, .012), (-.424, -.030), (-.420, -.094), (-.330, -.060), (-.262, -.038), (-.225, -.044), (-.205, -.052), (-.196, -.036), (-.184, -.024)], lambda x, y: .040 if x > -.20 else .030 + .010 * min(1, max(0, (-.24 - x) / .10)), (0, 0, z), (pi / 2, 0, 0), grid=.020, tint=W); a.box('plastic', (.012, .042, .108), (-.427, 0, z - .040), k=1, bev=.004, tint=.7)
    sweep(a, 'wood', [(-.070, 0, z - .014), (.02, 0, z - .017), (.110, 0, z - .012)], lambda t: .0225 * (1 - .28 * t), 2, 10, 4, W, flat=.80, up=(0, 0, 1)); [ring(a, 'steel', .0205, (x, 0, z - .004), .0030, 18, 5, 1, .55, (0, pi / 2, 0)) for x in (.115, .235)]; [(a.cyl('enamel', .0072, .030, (-.330 + i * .018, -.0235, z - .020), k=1, seg=10, tint=(.55, .10, .06)), a.cyl('steel', .0078, .009, (-.330 + i * .018, -.0235, z - .038), k=0, seg=10, tint=BRASS)) for i in range(4)]; a.box('leather', (.084, .0045, .024), (-.303, -.0225, z - .025), k=1, bev=.001, tint=.6) if False else a.box('leather', (.086, .046, .012), (-.303, 0, z - .024), k=1, bev=.002, tint=.7)

# ------------------------------------------------------------------ placed things (front = Blender -Y)
def pole(a, p, q, r=.035, slot='bark', tint=(1.25, 1.05, .82), k=2, seg=9, bow=.012, taper=.14, part=''):
    p, q = V(p), V(q); d = q - p; s = V((a.r.uniform(-1, 1), a.r.uniform(-1, 1), a.r.uniform(-1, 1))) * bow; sweep(a, slot, [p, p + d * .35 + s, p + d * .7 - s * .5, q], lambda t: r * (1 + taper * (.5 - t)), k, seg, 3, tint, noi=.18, part=part)
def lashing(a, at, r, rot=(0, 0, 0), n=4, k=1, t=.0065, tint=ROPE):
    M = Euler(rot).to_matrix(); m = 10; P = [V(at) + M @ V((math.cos(i / m * 2 * pi) * r, math.sin(i / m * 2 * pi) * r, (i / m - n / 2) * t * 1.9)) for i in range(n * m + 1)]
    sweep(a, 'canvas', P if a.lod == 0 else P[::3], t * (1 if a.lod == 0 else 1.7), k, 5, 1, tint)
def bricks(a, cx, cy, w, d, z0, z1, h=.13, tint=(1., .62, .46), skip=None, slot='concrete', lean=0., seed=1):
    r = random.Random(seed); rows = max(1, int(round((z1 - z0) / h))); h = (z1 - z0) / rows
    if a.lod == 2: a.box(slot, (w, d, z1 - z0), (cx, cy, (z0 + z1) / 2), tint=tint); return
    a.box(slot, (w - .07, d - .07, z1 - z0 - .01), (cx, cy, (z0 + z1) / 2), tint=tuple(c * .38 for c in tint))
    for j in range(rows):
        s = 1 - lean * j; W, D = w * s, d * s
        for ax, L, off in ((0, W, D), (1, D, W)):
            n = max(2, int(round(L / .25))); b = L / n; e = .5 * (j % 2)
            for sg in (-1, 1):
                for i in range(n + (1 if e else 0)):
                    u0, u1 = max(-L / 2, -L / 2 + (i - e) * b), min(L / 2, -L / 2 + (i + 1 - e) * b)
                    if u1 - u0 < .03: continue
                    c = (u0 + u1) / 2; z = z0 + (j + .5) * h; at = (cx + c, cy + sg * (off / 2 - .045), z) if ax == 0 else (cx + sg * (off / 2 - .045), cy + c, z)
                    if skip and skip(at): continue
                    v = r.uniform(.76, 1.16); a.box(slot, (u1 - u0 - .010, .09, h - .012) if ax == 0 else (.09, u1 - u0 - .010, h - .012), at, bev=.010, warp=.003 if a.lod == 0 else 0, tint=(tint[0] * v, tint[1] * v * r.uniform(.94, 1.06), tint[2] * v))
def st_repairBench(a):
    w, d, H = 1.30, .62, .86
    for sx in (-1, 1):
        for sy in (-1, 1): a.box('wood', (.085, .085, H), (sx * (w / 2 - .07), sy * (d / 2 - .06), H / 2), tint=.82, bev=.010)
        a.box('wood', (.055, d - .16, .10), (sx * (w / 2 - .07), 0, .16), tint=.72); a.box('wood', (.05, d - .16, .09), (sx * (w / 2 - .07), 0, H - .08), k=1, tint=.72)
    [a.box('wood', (w - .16, .042, .11), (0, sy * (d / 2 - .06), H - .06), tint=.82) for sy in (-1, 1)]; boards(a, 'planks', 4, w, d, .062, (0, 0, H + .02), False, plane='XY', seed=71, tint=1.02, warp=.004); boards(a, 'planks', 3, w - .10, d - .14, .024, (0, 0, .215), False, plane='XY', seed=72, tint=.78); Z = H + .051
    a.box('steel', (.56, .40, .006), (-.02, -.05, Z + .002), k=1, bev=.002, tint=.8); bigvice(a, -.44, -.17, Z, RED)
    # grindstone in a water trough, turned by hand
    a.piv['wheel'] = (.42, .02, Z + .175); [a.box('wood', (.034, .055, .20), (.42 + s * .075, .02, Z + .09), k=1, tint=.8) for s in (-1, 1)]; a.box('sheet', (.115, .27, .07), (.42, .02, Z + .036), k=1, bev=.006, tint=1.1); lathe(a, 'stone', [(.030, -.034), (.138, -.034), (.146, -.027, 2), (.146, .027, 2), (.138, .034), (.030, .034)], (.42, .02, Z + .175), (0, pi / 2, 0), 26, tint=(.98, .92, .82), part='wheel'); a.cyl('steel', .013, .24, (.45, .02, Z + .175), 'X', k=1, seg=8, tint=.8, part='wheel'); sweep(a, 'steel', [(.568, .02, Z + .175), (.572, .02, Z + .255)], .0085, 1, 6, 1, .8, part='wheel'); a.cyl('wood', .014, .075, (.605, .02, Z + .252), 'X', k=1, seg=8, tint=1.2, part='wheel')
    # back rail with hanging tools and an apron
    [a.box('wood', (.045, .045, .46), (x, d / 2 - .035, Z + .22), tint=.8) for x in (-w / 2 + .05, w / 2 - .05)]; [a.box('planks', (w, .022, .085), (0, d / 2 - .010, z), tint=.95 * q, warp=.003, k=2 if i else 1) for i, (z, q) in enumerate(((Z + .20, .9), (Z + .30, 1.05), (Z + .39, .95)))]
    wrench(a, -.30, d / 2 - .030, Z + .27, .19, .10); wrench(a, -.21, d / 2 - .030, Z + .28, .15, -.08, tint=.8); hammer(a, -.07, d / 2 - .034, Z + .27, .24); saw(a, .20, d / 2 - .030, Z + .30, (0, .05, 0)); [a.cyl('steel', .005, .03, (x, d / 2 - .03, Z + .385), 'Y', k=0, seg=6) for x in (-.30, -.21, -.07, .10, .28)]
    pelt(a, 'leather', [(-.13, .17), (-.05, .20), (.05, .20), (.13, .17), (.17, .04), (.17, -.20), (-.17, -.20), (-.17, .04)], .008, (-w / 2 + .010, .02, .66), (pi / 2, 0, -pi / 2), k=1, soft=.01, wr=.022, wf=6, grid=.045, n=2, tint=(1.05, .74, .50), seed=8); a.box('leather', (.010, .11, .10), (-w / 2 - .010, .02, .60), k=0, bev=.003, tint=.7)
    crate(a, .36, .26, .17, (-.28, .02, .23), 2, .95); tin(a, .10, .10, .228, .05, .13, GREEN); tin(a, .22, .06, .228, .042, .10, OCHRE); coil(a, .085, (.40, -.02, .245), 4, .012); a.box('canvas', (.20, .15, .010), (.14, -.20, Z + .010), (0, 0, .3), k=1, bev=.003, tint=(.62, .26, .18)); lathe(a, 'steel', [(.030, 0), (.034, .004), (.034, .05), (.012, .066), (.007, .12)], (-.18, .16, Z), seg=14, k=1, tint=(.6, .7, .55)); hammer(a, .05, -.02, Z + .018, .26, True, .5)
def st_dryingRack(a):
    H = 1.52; X = .72
    for sx in (-1, 1):
        for sy in (-1, 1): pole(a, (sx * X, sy * .33, 0), (sx * (X - .05), -sy * .055, H + .06), .034)
        lashing(a, (sx * (X - .045), 0, H - .06), .058, (pi / 2, 0, 0), 4, tint=ROPE); pole(a, (sx * (X - .01), -.25, .36), (sx * (X - .01), .25, .36), .021, k=1); [lashing(a, (sx * (X - .005), s * .235, .36), .040, (0, 0, 0), 3, 0, .005) for s in (-1, 1)]
    pole(a, (-X - .10, 0, H - .01), (X + .10, 0, H + .01), .033); [pole(a, (-X - .06, s * .135, .98), (X + .06, s * .135, .98 + .01 * s), .023) for s in (-1, 1)]; [lashing(a, (sx * (X - .022), s * .135, .985), .040, (0, pi / 2, .2 * s), 3, 1, .0055) for sx in (-1, 1) for s in (-1, 1)]; pole(a, (-X, -.02, .37), (X, .02, .37), .020, k=1)
    # what hangs while it works: a hide on one side, meat strips on the other
    pelt(a, 'leather', [(-.20, .02), (.21, .02), (.24, -.20), (.29, -.34), (.20, -.38), (.16, -.52), (.02, -.60), (-.14, -.53), (-.18, -.40), (-.28, -.36), (-.23, -.18)], .010, (-.32, -.145, .965), (pi / 2 - .05, 0, 0), k=2, soft=.012, wr=.020, wf=5, grid=.05, n=2, tint=(1.45, 1.05, .74), jag=.012, seed=5, part='hides'); [a.cyl('wood', .007, .05, (x, -.145, .975), 'Y', k=0, seg=6, tint=1.3, part='hides') for x in (-.50, -.38, -.26, -.14)]
    for i in range(8): x = .08 + i * .073; L = .26 + .05 * math.sin(i * 2.2); pelt(a, 'enamel', [(-.022, .03), (.022, .03), (.027, -L * .4), (.020, -L * .85), (0, -L), (-.022, -L * .8), (-.028, -L * .35)], .012, (x, -.135, .985), (pi / 2, 0, .3 * math.sin(i)), k=2 if i % 2 == 0 else 1, soft=.010, wr=.008, wf=14, grid=.03, n=2, tint=(.30, .075, .038), seed=i, part='meat')
    [rope(a, [(sx * .69, sy * .32, .06), (sx * .69 + sx * .10, sy * .40, .0)], .006, 0, n=2) for sx, sy in ()]
def st_largeFurnace(a):
    B = (1.06, .60, .44); op = lambda p: p[1] < -.55 and abs(p[0] - .12) < .34 and .28 < p[2] < .82
    a.box('concrete', (1.86, 1.52, .12), (.10, 0, .06), bev=.02, tint=(.78, .74, .68)); bricks(a, .10, 0, 1.66, 1.36, .12, 1.22, tint=B, skip=op, seed=2); bricks(a, .10, .02, 1.36, 1.10, 1.22, 1.62, tint=(.98, .54, .40), seed=3, lean=.03); bricks(a, .10, .04, .86, .74, 1.62, 1.88, tint=(.92, .50, .37), seed=4)
    for z in (.95, 1.17): [a.box('steel', (1.70, .014, .06), (.10, sy * .688, z), k=1 if z < 1 else 2, bev=.003, tint=.62) for sy in (-1, 1)]; [a.box('steel', (.014, 1.39, .06), (.10 + sx * .838, 0, z), k=1, bev=.003, tint=.62) for sx in (-1, 1)]; a.bolts([(x, -.697, z) for x in (-.66, -.30, .06, .42, .78)], .015)
    # iron mouth with a lifting door and fire behind it
    a.box('steel', (.76, .06, .09), (.12, -.68, .85), k=1, bev=.008, tint=.6); [a.box('steel', (.08, .06, .60), (.12 + s * .36, -.68, .54), k=1, bev=.008, tint=.6) for s in (-1, 1)]; a.box('concrete', (.62, .30, .50), (.12, -.40, .53), tint=(.16, .13, .12)); [a.blob('fire', (.20, .15, .10), (.12 + math.sin(i * 2.4) * .18, -.55 + .03 * math.cos(i * 3), .33 + .03 * (i % 2)), k=2 if i < 3 else 1, sub=2, sq=.2, noi=.3, part='fire') for i in range(7)]; [a.cyl('steel', .013, .56, (.12, -.60, .40 + i * .0), 'X', k=0, seg=7, tint=.3) for i in range(1)]; [a.box('steel', (.022, .24, .020), (-.10 + i * .11, -.58, .285), k=1, bev=.003, tint=.4) for i in range(5)]
    a.piv['door'] = (.12, -.72, .78); a.box('steel', (.60, .030, .22), (.12, -.722, .70), bev=.006, tint=.72, part='door'); [a.box('steel', (.045, .012, .20), (.12 + s * .20, -.742, .70), k=1, bev=.002, tint=.55, part='door') for s in (-1, 1)]; sweep(a, 'steel', [(.02, -.735, .64), (.03, -.785, .635), (.21, -.785, .635), (.22, -.735, .64)], .010, 1, 6, 3, .8, part='door')
    # pouring spout and mould
    a.box('stone', (.20, .26, .07), (.72, -.76, .31), (.22, 0, 0), k=1, tint=.8); a.box('steel', (.34, .20, .09), (.72, -.90, .05), k=1, bev=.012, tint=.5); a.box('steel', (.25, .11, .01), (.72, -.90, .098), k=0, bev=0, tint=.25)
    # sheet flue with a cap
    lathe(a, 'sheet', [(.30, 1.84), (.29, 1.90, 2), (.175, 2.06, 3), (.170, 2.44, 3)], (.10, .04, 0), seg=22, tint=1.25, cap=False); [a.cyl('steel', R, .035, (.10, .04, z), seg=20, k=1, tint=.6, caps=False) for R, z in ((.300, 1.88), (.182, 2.08), (.180, 2.28))]; [a.box('steel', (.014, .014, .12), (.10 + math.cos(t) * .15, .04 + math.sin(t) * .15, 2.49), k=1, tint=.6) for t in (.5, 2.6, 4.7)]; lathe(a, 'sheet', [(.25, 2.52), (.24, 2.545), (.03, 2.60)], (.10, .04, 0), seg=20, tint=1.1)
    # bellows on the left side: two boards and a leather body
    a.piv['bellows'] = (-1.10, .30, .52); q = (-.96, 0, .40); a.box('wood', (.09, .80, .09), (-.98, .02, .20), k=1, tint=.7); [a.box('wood', (.08, .08, .40), (-.98, y, .20), k=1, tint=.75) for y in (-.32, .36)]; pelt(a, 'wood', [(-.17, .30), (.17, .30), (.18, -.10), (.05, -.36), (-.05, -.36), (-.18, -.10)], .034, (-.98, .02, .40), (0, 0, 0), soft=.004, n=1, grid=.2, round_=False, tint=.95); pelt(a, 'wood', [(-.17, .30), (.17, .30), (.18, -.10), (.05, -.36), (-.05, -.36), (-.18, -.10)], .034, (-.98, .02, .665), (.20, 0, 0), soft=.004, n=1, grid=.2, round_=False, tint=1.05, part='bellows')
    for i in range(4): f = i / 3; pelt(a, 'leather', [(x * (.96 if i % 2 else .82), y * (.96 if i % 2 else .84)) for x, y in ((-.17, .30), (.17, .30), (.18, -.10), (.05, -.36), (-.05, -.36), (-.18, -.10))], .062, (-.98, .02, .43 + f * .19), (.20 * f, 0, 0), k=2 if i in (1, 3) else 1, soft=.03, n=2, grid=.12, tint=(.80, .52, .36))
    sweep(a, 'steel', [(-.98, -.32, .50), (-.97, -.50, .46), (-.80, -.56, .40), (-.62, -.50, .38)], .034, 1, 9, 4, .6); pole(a, (-.98, .30, .735), (-.98, .62, .86), .020, k=1, part='bellows'); [a.box('concrete', (.24, .11, .085), (x, y, z), (0, 0, t), k=1, bev=.01, tint=B) for x, y, z, t in ((1.05, .30, .045, .1), (1.06, .42, .045, -.05), (1.05, .36, .13, .5))]
def st_campStove(a):
    r = .255; lathe(a, 'rust', [(r * .94, .20), (r, .215, 2), (r, .34), (r * 1.015, .35, 2), (r, .36), (r, .54), (r * 1.015, .55, 2), (r, .56), (r, .70, 2), (r * .96, .715)], seg=28, tint=(.92, .88, .84), colour=rust_at(4, .0, (.62, .66, .66), (1.25, .86, .62), 5)); a.cyl('steel', r * 1.05, .022, (0, 0, .724), seg=28, tint=.42); a.cyl('steel', .085, .010, (-.08, -.07, .738), k=1, seg=18, tint=.6); sweep(a, 'steel', [(-.105, -.07, .744), (-.10, -.07, .758), (-.06, -.07, .758), (-.055, -.07, .744)], .0042, 0, 5, 3, .8)
    for i in range(3): t = i * 2.094 - pi / 2 + .55; c, s = math.cos(t), math.sin(t); sweep(a, 'steel', [(c * r * .86, s * r * .86, .26), (c * r * 1.05, s * r * 1.05, .12), (c * r * 1.22, s * r * 1.22, .012)], .017, 2, 7, 3, .55); a.box('steel', (.055, .055, .010), (c * r * 1.22, s * r * 1.22, .005), (0, 0, t), k=1, bev=.002, tint=.5)
    # curved door with slots, fire behind
    a.piv['door'] = (-.115, -r * .92, .47); D = lambda x, z, R: V((math.sin(x / r) * R, -math.cos(x / r) * R, z)); sh = lambda R: (lambda p: D(p.x, p.y, R + p.z)); pelt(a, 'steel', rect(-.125, .355, .125, .585, .02), .010, soft=.004, n=1, round_=False, grid=.035, tint=.50, shape=sh(r + .004), part='door'); [pelt(a, 'fire', rect(-.080, .505 - i * .036, .080, .519 - i * .036, .002), .002, soft=.004, n=1, round_=False, grid=.035, k=1, shape=sh(r + .0145), part='fire') for i in range(3)]; [a.box('steel', (.030, .024, .034), D(-.128, z, r + .012), k=1, bev=.003, tint=.75) for z in (.39, .55)]; sweep(a, 'steel', [D(.088, .47, r + .010), D(.092, .47, r + .045), D(.092, .42, r + .050)], .0065, 1, 6, 3, .9, part='door'); lathe(a, 'wood', [(.008, 0), (.013, .008), (.012, .05), (.007, .056)], D(.092, .37, r + .050), seg=9, k=1, tint=1.1, part='door')
    pelt(a, 'steel', rect(-.085, .255, .085, .310, .008), .010, soft=.004, n=1, round_=False, grid=.04, k=1, tint=.6, shape=sh(r + .004)); pelt(a, 'steel', [(-.16, -.02), (.16, -.02), (.13, -.13), (-.13, -.13)], .008, (0, -.155, .235), k=1, soft=.004, n=1, round_=False, grid=.1, tint=.55)
    # flue: up, elbow, through the wall behind
    lathe(a, 'sheet', [(.064, .73), (.060, .75, 2), (.058, 1.24)], (.06, .10, 0), seg=16, tint=1.25, cap=False); sweep(a, 'sheet', [(.06, .10, 1.22), (.06, .105, 1.29), (.06, .15, 1.335), (.06, .30, 1.34)], .060, 2, 14, 4, 1.15); [ring(a, 'steel', .061, (.06, .10, z), .006, 16, 5, 1, .55) for z in (.80, 1.02, 1.22)]; a.cyl('steel', .105, .012, (.06, .292, 1.34), 'Y', k=1, seg=20, tint=.6); a.cyl('steel', .006, .05, (.06, .035, .92), 'Y', k=0, seg=6, tint=.9); sweep(a, 'steel', [(.035, .012, .92), (.085, .012, .92)], .005, 0, 6, 1, 1.)
    # kettle on the plate
    lathe(a, 'enamel', [(.060, 0), (.070, .008, 2), (.072, .045), (.052, .085, 2), (.030, .094), (.028, .100), (0, .108)], (.105, -.045, .735), seg=20, k=1, tint=(.18, .30, .36)); sweep(a, 'enamel', [(.165, -.065, .765), (.195, -.075, .790), (.212, -.080, .820)], lambda t: .013 - .006 * t, 1, 7, 3, (.18, .30, .36)); sweep(a, 'steel', [(.055, -.045, .815), (.062, -.045, .875), (.148, -.045, .875), (.155, -.045, .815)], .0045, 1, 5, 4, .7)
def st_fieldBed(a):
    L, w, z = 1.92, .74, .40
    for sx in (-1, 1): sweep(a, 'wood', [(sx * w / 2, -L / 2, z), (sx * w / 2, -.3, z + .002), (sx * w / 2, .3, z), (sx * w / 2, L / 2, z)], .023, 2, 9, 2, (1.1, .9, .70))
    pelt(a, 'canvas', [(-w / 2 - .012, -L / 2 + .07), (w / 2 + .012, -L / 2 + .07), (w / 2 + .012, L / 2 - .07), (-w / 2 - .012, L / 2 - .07)], .018, (0, 0, z + .012), soft=.02, n=1, round_=False, wr=.008, wf=5, grid=.075, tint=(.44, .47, .33), lift=lambda x, y: -.045 * (1 - (x / (w / 2)) ** 2) * (1 - (y / (L / 2)) ** 4), seed=3)
    for y in (-.70, 0, .70):
        fixed = y > .5
        for s in (-1, 1):
            p, q = V((s * w / 2, y + s * .012, z)), V((-s * (w / 2 - .03), y + s * .012, .012))
            if fixed and s > 0: m = p.lerp(q, .55); sweep(a, 'wood', [p, m], .017, 2, 8, 2, .9); sweep(a, 'steel', [p.lerp(q, .42), q], .014, 2, 8, 2, .7); [lashing(a, p.lerp(q, u), .024, (q - p).to_track_quat('Z', 'Y').to_euler(), 3, 1, .006) for u in (.46, .53)]
            else: sweep(a, 'wood', [p, q], .0175, 2, 8, 2, .92)
        a.cyl('steel', .010, .06, (0, y, (z + .012) / 2), 'Y', k=1, seg=8, tint=.8)
    [sweep(a, 'wood', [(-w / 2, y, z + .004), (w / 2, y, z + .004)], .017, 1, 8, 2, .95) for y in (-L / 2 + .02, L / 2 - .02)]
    a.blob('canvas', (.54, .30, .13), (0, .72, z + .075), sub=4, sq=.55, noi=.10, tint=(.86, .80, .62)); roll(a, 'canvas', .60, .085, (0, -.66, z + .004), 3.2, .016, (.50, .20, .13), tail=.0, seed=4, wob=.05); [a.box('leather', (.030, .185, .010), (x, -.66, z + .176), k=1, bev=.003, tint=.8) for x in (-.18, .18)]; [sweep(a, 'leather', [(x, -.66 + math.cos(t) * .093, z + .088 + math.sin(t) * .093) for t in [i / 8 * 2 * pi for i in range(8)]], .012, 1, 5, 2, .8, closed=True, flat=.35, up=(1, 0, 0)) for x in (-.18, .18)]
    pelt(a, 'canvas', [(-.39, -.34), (.40, -.32), (.41, .22), (.36, .27), (-.38, .25)], .018, (0, .02, z + .016), k=2, soft=.03, n=2, wr=.022, wf=5, grid=.06, tint=(.34, .40, .42), seed=11, lift=lambda x, y: -.035 * (1 - (x / .42) ** 2) - max(0, abs(x) - .37) * 2.2); [a.box('canvas', (.80, .030, .003), (0, y, z + .034), k=0, bev=0, tint=(.72, .62, .40)) for y in ()]
    rope(a, [(-w / 2 - .02, .20, z + .01), (-w / 2 - .035, .22, z - .10), (-w / 2 - .02, .24, z - .17)], .005, 0, n=3); lathe(a, 'steel', [(.034, 0), (.038, .004), (.038, .07), (.036, .07), (.034, .01), (0, .01)], (-w / 2 - .02, .24, z - .25), seg=16, k=0, tint=1., cap=False)
def st_rainCollector(a):
    H = 1.50; X = .72; hole = (0, 0, .86)
    for sx in (-1, 1):
        for sy in (-1, 1): pole(a, (sx * .80, sy * .80, 0), (sx * X, sy * X, H + .08 * (sy > 0)), .032); lashing(a, (sx * X * 1.012, sy * X * 1.012, H - .07), .046, (0, 0, 0), 4, 1, .0065); pole(a, (sx * .79, sy * .79, .30), (sx * .28, sy * .28, .34), .0) if False else None
    for s in (-1, 1): pole(a, (-.80, s * .785, .42), (.80, s * .785, .46), .022, k=1); pole(a, (s * .785, -.80, .46), (s * .785, .80, .42), .022, k=1)
    f = lambda x, y: .86 + (H - .06 - .86) * min(1, math.hypot(x, y) / (X * 1.12)) ** 1.25 + (.05 * (abs(x * y) / (X * X)) if True else 0) + (.06 * (y / X) if y > 0 else 0)
    if not a.skip(2):
        n = [22, 11, 6][a.lod]; vs, F, uv = [], [], []
        for sd in (0, 1):
            for j in range(n + 1):
                for i in range(n + 1): u, v = (i / n - .5) * 2, (j / n - .5) * 2; e = 1 - .10 * (1 - max(abs(u), abs(v)) ** 6 * 0) * (max(abs(u), abs(v)) > .98) * (1 - min(abs(u), abs(v)) ** 2); x, y = u * X * e, v * X * e; z = f(x, y) + .012 * noise.noise(V((x * 6, y * 6, 1))) + .008 * math.sin(math.atan2(y, x) * 14) * min(1, math.hypot(x, y) * 1.4) - sd * .006; vs.append(V((x, y, z))); uv.append((x, y))
        W = n + 1; o = W * W
        for j in range(n):
            for i in range(n): q = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]; F += [q, [o + z for z in q[::-1]]]
        for i in range(n): F += [[i + 1, i, o + i, o + i + 1], [n * W + i, n * W + i + 1, o + n * W + i + 1, o + n * W + i], [i * W, (i + 1) * W, o + (i + 1) * W, o + i * W], [(i + 1) * W + n, i * W + n, o + i * W + n, o + (i + 1) * W + n]]
        skin(a, 'canvas', vs, F, uv, tint=(.27, .39, .47), colour=lambda p: 1 + .18 * noise.noise(p * 5), fix=False)
    for sx in (-1, 1):
        for sy in (-1, 1): e = V((sx * X * .97, sy * X * .97, f(sx * X * .97, sy * X * .97))); ring(a, 'steel', .020, e + V((0, 0, .008)), .005, 14, 6, 1, BRASS); rope(a, [e + V((0, 0, .01)), V((sx * X * 1.04, sy * X * 1.0, H - .02)), V((sx * X * 1.0, sy * X * 1.05, H - .10)), e], .007, 1, n=3, twist=.03)
    lathe(a, 'steel', [(.075, .885), (.060, .86, 3), (.032, .80, 2), (.030, .66)], seg=16, tint=.75, cap=False); rope(a, [(math.cos(t) * .070, math.sin(t) * .070, .868) for t in [i / 8 * 2 * pi for i in range(8)]], .007, 1, n=2, twist=.03, closed=True)
    # tub of staves, iron hoops, tap, water inside
    n = [18, 12, 0][a.lod]; R0, R1, h = .30, .36, .56
    if n:
        for i in range(n): t = (i + .5) / n * 2 * pi; Rm = (R0 + R1) / 2; a.box('planks', (2 * pi * Rm / n - .006, .034, h), (math.cos(t) * Rm, math.sin(t) * Rm, .06 + h / 2 + .006 * math.sin(i * 5)), Euler((-(R1 - R0) / h, 0, 0)).to_matrix().to_4x4() and (Matrix.Rotation(t + pi / 2, 3, 'Z') @ Matrix.Rotation(-(R1 - R0) / h * -1, 3, 'X')).to_euler(), k=1, tint=a.r.uniform(.78, 1.12), warp=.002)
    else: a.cyl('wood', R0, h, (0, 0, .06 + h / 2), seg=20, r2=R1, caps=False)
    a.cyl('wood', R0 - .01, .03, (0, 0, .085), seg=18, tint=.6); [a.cyl('steel', R, .034, (0, 0, z), k=1, seg=24, tint=.55, caps=False, r2=R + .004) for R, z in ((.332, .15), (.372, .50))]; a.piv['water'] = (0, 0, .50); a.cyl('glass', .335, .004, (0, 0, .50), seg=20, tint=(.35, .55, .60), part='water'); [a.box('wood', (.09, .55, .06), (x, 0, .03), k=1, tint=.65) for x in (-.18, .18)]
    a.cyl('steel', .016, .10, (0, -.372, .17), 'Y', k=1, seg=9, tint=BRASS); a.cyl('steel', .013, .05, (0, -.410, .150), k=1, seg=8, tint=BRASS); a.box('steel', (.050, .010, .010), (0, -.395, .200), k=0, bev=.002, tint=BRASS); a.cyl('steel', .006, .03, (0, -.395, .185), k=0, seg=6, tint=BRASS)
def st_windGenerator(a):
    H = 4.70; B, T = .62, .13; c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; w = lambda z: B + (T - B) * (z / H) ** .85
    for x, y in c: a.box('concrete', (.30, .30, .12), (x * B, y * B, .06), k=2, bev=.02, tint=.9); sweep(a, 'steel', [(x * w(H * u), y * w(H * u), max(.05, H * u)) for u in (0, .33, .66, 1)], .030, 2, 7, 1, (.74, .70, .66)); a.bolts([(x * B + dx, y * B + dy, .125) for dx, dy in ((-.09, -.09), (.09, .09))], .016, 'Z')
    Z = [.12, 1.0, 1.85, 2.65, 3.40, 4.10, 4.66]
    for j, (z0, z1) in enumerate(zip(Z, Z[1:])):
        for i in range(4): (x0, y0), (x1, y1) = c[i], c[(i + 1) % 4]; sweep(a, 'steel', [(x0 * w(z1), y0 * w(z1), z1), (x1 * w(z1), y1 * w(z1), z1)], .016, 1, 5, 1, .62); p, q = ((x0, y0), (x1, y1)) if (i + j) % 2 else ((x1, y1), (x0, y0)); sweep(a, 'steel', [(p[0] * w(z0), p[1] * w(z0), z0), (q[0] * w(z1), q[1] * w(z1), z1)], .012, 1 if j % 2 == 0 else 0, 5, 1, .55)
    [a.box('steel', (.30, .018, .018), (.0, -w(.35 + i * .30) - .012, .35 + i * .30), k=0, bev=.002, tint=.8) for i in range(13)]; a.box('planks', (.46, .46, .035), (0, 0, H - .02), k=1, tint=.8)
    # head turns into the wind; rotor in front (-Y)
    h = H + .28; a.piv['head'] = (0, 0, H); a.cyl('steel', .050, .26, (0, 0, H + .10), seg=12, tint=.6, part='head'); lathe(a, 'enamel', [(.10, -.30), (.155, -.27, 2), (.165, .16, 2), (.13, .30), (.05, .34)], (0, .02, h), (-pi / 2, 0, 0), 20, tint=(.33, .42, .40), part='head'); [ring(a, 'steel', .166, (0, y, h), .008, 20, 5, 1, .6, (pi / 2, 0, 0), part='head') for y in (-.20, .10)]; a.box('steel', (.10, .30, .04), (0, .02, h - .16), k=1, bev=.005, tint=.6, part='head')
    sweep(a, 'steel', [(0, .32, h), (0, .80, h + .02), (0, 1.12, h + .03)], .020, 2, 7, 1, .7, part='head'); pelt(a, 'sheet', [(-.24, -.16), (.18, -.26), (.24, -.22), (.24, .24), (.16, .27), (-.24, .14)], .010, (0, 1.20, h + .03), (pi / 2, 0, pi / 2), soft=.004, n=1, round_=False, grid=.2, tint=(1.25, .80, .50), part='head')
    a.piv['rotor'] = (0, -.36, h); lathe(a, 'steel', [(.085, -.06), (.095, .0, 2), (.075, .06, 2), (.02, .11)], (0, -.36, h), (pi / 2, 0, 0), 16, tint=.72, part='rotor'); a.cyl('steel', .022, .14, (0, -.30, h), 'Y', k=1, seg=8, tint=.8, part='rotor')
    for i in range(4):
        t = i / 4 * 2 * pi + pi / 4; R = Matrix.Rotation(t, 3, 'Y'); e = (R @ Matrix.Rotation(.30, 3, 'Z')).to_euler(); sweep(a, 'wood', [V((0, -.36, h)) + R @ V((0, 0, u)) for u in (.06, .6, 1.16)], .019, 2, 7, 1, .9, part='rotor'); pelt(a, 'canvas', [(-.04, -.44), (.15, -.46), (.13, .46), (-.03, .46)], .012, V((0, -.36, h)) + R @ V((0, 0, .68)), (Matrix.Rotation(t, 3, 'Y') @ Matrix.Rotation(.34, 3, 'Z') @ Matrix.Rotation(pi / 2, 3, 'X')).to_euler(), soft=.012, n=1, round_=False, wr=.010, wf=5, grid=.11, tint=(.92, .82, .58) if i != 2 else (.55, .24, .15), seed=i, part='rotor')
        [a.box('wood', (.20, .014, .022), V((0, -.36, h)) + R @ V((.05, 0, u)), (Matrix.Rotation(t, 3, 'Y') @ Matrix.Rotation(.34, 3, 'Z')).to_euler(), k=1 if u < .5 else 0, bev=.002, tint=.85, part='rotor') for u in (.26, .68, 1.10)]
    a.box('paint', (.26, .14, .34), (0, -w(1.35) - .08, 1.35), k=1, bev=.012, tint=1.1); a.box('glow', (.05, .006, .03), (.05, -w(1.35) - .153, 1.43), k=1, bev=0, part='meter', tint=(.4, .95, .5)); sweep(a, 'plastic', [(0, -w(1.52) - .06, 1.52), (.03, -w(2.6) + .02, 2.6), (.02, -.12, 4.6)], .012, 0, 6, 4, .5)
def st_solarPanel(a):
    e = (.62, 0, 0); c = V((0, .02, .82)); M = Euler(e).to_matrix(); w, d = 1.48, .98; at = lambda x, y, z=0.: c + M @ V((x, y, z))
    for i in range(3):
        for j in range(2):
            x, y = (i - 1) * .478, (j - .5) * .475; o = .010 * math.sin(i * 3 + j * 5); a.box('plastic', (.462, .458, .020), at(x, y, o), e, tint=.55, bev=.002); a.box('enamel', (.436, .432, .003), at(x, y, .0115 + o), e, tint=(.030, .062, .125) if (i, j) != (2, 0) else (.055, .075, .10), bev=0)
            [a.box('steel', (.0025, .432, .001), at(x + q, y, .0136 + o), e, k=0, bev=0, tint=1.7) for q in (-.145, 0, .145)]; [a.box('steel', (.436, .0012, .001), at(x, y + q, .0136 + o), e, k=0, bev=0, tint=1.3) for q in (-.14, -.07, 0, .07, .14)]
    a.box('hide', (.30, .0016, .0008), at(.478, -.20, .0146), (e[0], 0, .6), k=0, bev=0, tint=1.9); a.box('hide', (.20, .0016, .0008), at(.53, -.28, .0146), (e[0], 0, -.5), k=0, bev=0, tint=1.9)
    [a.box('steel', (w + .02, .035, .045), at(0, s * (d / 2 - .005), -.004), e, bev=.003, tint=.85) for s in (-1, 1)]; [a.box('wood' if s > 0 else 'steel', (.042, d + .03, .048), at(s * (w / 2 - .003), 0, -.004), e, bev=.004, tint=.95) for s in (-1, 1)]; [a.box('wood', (w - .06, .055, .040), at(0, y, -.045), e, k=1, tint=.8) for y in (-.24, .24)]
    for sx in (-1, 1): x = sx * .52; a.box('wood', (.070, 1.02, .070), (x, .02, .035), tint=.78, bev=.008); f, b = at(x, -.40, -.06), at(x, .36, -.06); [sweep(a, 'wood', [p, q], .036, 2, 4, 1, .88) for p, q in ((V((x, f.y, .05)), f), (V((x, .42, .05)), b), (V((x, -.30, .05)), at(x, .12, -.06)))]; a.cyl('steel', .012, .10, f + V((0, 0, -.02)), 'X', k=1, seg=8, tint=1.); a.bolts([(x + .045 * s, .42, .11) for s in (-1, 1)], .014, 'X'); a.blob('stone', (.26, .22, .16), (x + .05 * sx, .42, .12), k=1, sub=3, sq=.5, noi=.25, tint=.9)
    a.box('wood', (1.04, .05, .05), (0, .42, .30), k=1, tint=.75); a.box('paint', (.20, .10, .22), (.18, .39, .40), k=1, bev=.010, tint=1.1); a.box('glow', (.04, .006, .02), (.18, .337, .45), k=1, bev=0, part='meter', tint=(.4, .95, .5)); sweep(a, 'plastic', [at(.1, .1, -.05), (.14, .20, .60), (.18, .39, .50)], .010, 1, 6, 5, .5)
def st_batteryBank(a):
    w, d = .88, .50; a.box('wood', (w, .06, .06), (0, -d / 2 + .06, .03), tint=.65); a.box('wood', (w, .06, .06), (0, d / 2 - .06, .03), tint=.65); boards(a, 'planks', 4, w, d, .026, (0, 0, .073), False, plane='XY', seed=6, tint=.85)
    for s in (-1, 1): [a.box('planks', (w, .020, .075), (0, s * (d / 2 - .010), z), k=2 if z < .2 else 1, tint=.95 * a.r.uniform(.85, 1.1), warp=.002) for z in (.13, .225)]; [a.box('planks', (.020, d - .04, .075), (s * (w / 2 - .010), 0, z), k=2 if z < .2 else 1, tint=.9, warp=.002) for z in (.13, .225)]; [a.box('wood', (.045, .045, .24), (s * (w / 2 - .035), t * (d / 2 - .035), .19), k=1, tint=.7) for t in (-1, 1)]; sweep(a, 'steel', [(s * (w / 2 - .006), -.10, .20), (s * (w / 2 + .034), -.08, .215), (s * (w / 2 + .034), .08, .215), (s * (w / 2 - .006), .10, .20)], .0085, 1, 6, 4, .7)
    C = [(-.305, .175, .33, (.11, .12, .12), 'plastic', 1.5), (-.102, .185, .29, (.45, .12, .07), 'enamel', 1), (.100, .170, .34, (.20, .29, .25), 'enamel', 1), (.300, .185, .30, (.50, .46, .36), 'enamel', 1)]; T = []
    for i, (x, wd, h, c, sl, q) in enumerate(C):
        z = .088; a.box(sl, (wd, .36, h), (x, 0, z + h / 2), bev=.010, tint=tuple(v * (q if sl == 'enamel' else 3.) for v in c)); a.box('plastic', (wd + .006, .366, .030), (x, 0, z + h - .008), k=1, bev=.006, tint=.8); [a.box(sl, (.010, .366, h * .72), (x + u * wd * .30, 0, z + h * .45), k=0, bev=.002, tint=tuple(v * .8 * (1 if sl == 'enamel' else 3.) for v in c)) for u in (-1, 0, 1)]; [a.cyl('plastic', .017, .012, (x, y, z + h + .010), k=1, seg=12, tint=1.3 if y else (1.8, 1.2, .3)) for y in (-.03, .03, .09)]; zt = z + h + .007
        for s in (-1, 1): p = V((x + s * wd * .28, -.115, zt)); a.cyl('steel', .013, .030, p + V((0, 0, .015)), k=1, seg=10, tint=(1.5, 1.0, .75)); T.append(p + V((0, 0, .028)))
    for i in range(3): p, q = T[i * 2 + 1], T[i * 2 + 2]; sweep(a, 'steel', [p, p + V((.01, -.004, .012)), q + V((-.01, -.004, .012)), q], .010, 1, 5, 3, (2.1, 1.05, .55), flat=.45, up=(0, 0, 1)); [a.cyl('steel', .010, .009, r_ + V((0, 0, .008)), k=0, seg=6, tint=1.1) for r_ in (p, q)]
    a.box('paint', (.26, .075, .20), (.0, d / 2 - .075, .545), bev=.012, tint=1.1); [a.box('steel', (.022, .012, .26), (s * .09, d / 2 - .042, .42), k=1, tint=.7) for s in (-1, 1)]; y = d / 2 - .1135; lathe(a, 'steel', [(.062, 0), (.066, .004, 3), (.066, .014, 3), (.056, .016), (.054, .008), (0, .008)], (-.045, y, .565), (pi / 2, 0, 0), 22, k=1, tint=.9, cap=False); a.cyl('enamel', .055, .002, (-.045, y - .009, .565), 'Y', k=1, seg=20, tint=(.74, .70, .56)); a.piv['needle'] = (-.045, y - .012, .545); a.box('enamel', (.004, .002, .046), (-.045, y - .012, .566), k=1, bev=0, tint=(.50, .06, .04), part='needle'); [a.box('enamel', (.003, .0015, .010), (-.045 + math.sin(t) * .044, y - .0105, .553 + math.cos(t) * .044), (0, t, 0), k=0, bev=0, tint=(.05, .05, .05)) for t in (-1., -.5, 0, .5, 1.)]; a.box('glow', (.022, .006, .022), (.072, y - .002, .600), k=1, bev=0, part='meter', tint=(.4, .95, .5)); a.cyl('steel', .013, .018, (.072, y - .006, .545), 'Y', k=0, seg=10, tint=.6)
    [sweep(a, 'enamel', [T[j] , T[j] + V((dx, -.02, .06)), (dx2, d / 2 - .10, .50), (dx2, d / 2 - .09, .47)], .0075, 1, 6, 5, c) for j, dx, dx2, c in ((0, .03, -.06, (.05, .05, .055)), (7, -.03, .06, (.52, .10, .06)))]
def st_wallLamp(a):  # mounted on a wall behind (+Y); origin at the wall, centre of the plate
    a.cyl('steel', .078, .014, (0, -.007, .20), 'Y', seg=20, tint=.72); a.bolts([(math.cos(t) * .058, -.016, .20 + math.sin(t) * .058) for t in (.785, 2.356, 3.927, 5.498)], .009); sweep(a, 'steel', [(0, -.010, .20), (0, -.09, .205), (0, -.135, .20), (0, -.145, .165)], .016, 2, 9, 4, .66)
    c = V((0, -.145, 0)); lathe(a, 'steel', [(.030, .185), (.052, .170, 2), (.066, .148, 2), (.068, .128, 3), (.060, .126)], c, seg=22, tint=(1.35, 1.0, .52)); [ring(a, 'steel', .067, c + V((0, 0, z)), .0025, 22, 5, 0, (1.0, .7, .34)) for z in (.134, .143)]; lathe(a, 'glass', [(.050, .128), (.056, .10, 2), (.054, .055), (.040, .026, 2), (.012, .014)], c, seg=20, tint=(1., .95, .80)); a.blob('glow', (.040, .040, .056), c + V((0, 0, .085)), k=2, sub=2, sq=0, part='bulb', tint=(1., .85, .55))
    for i in range(4): t = i * pi / 2 + pi / 4; k_, s = math.cos(t), math.sin(t); sweep(a, 'steel', [c + V((k_ * .062, s * .062, .130)), c + V((k_ * .070, s * .070, .085)), c + V((k_ * .060, s * .060, .030)), c + V((k_ * .008, s * .008, .000))], .0038, 1, 6, 4, (1.2, .88, .44))
    [ring(a, 'steel', R, c + V((0, 0, z)), .0034, 22, 5, 1, (1.2, .88, .44)) for R, z in ((.0695, .090), (.063, .042))]; sweep(a, 'plastic', [(.03, -.006, .27), (.028, -.010, .30), (.0, -.006, .33)], .006, 0, 6, 4, .6)
def st_woodenLadder(a):
    H = 2.80
    for s in (-1, 1): pole(a, (s * .255, 0, 0), (s * .235, 0, H), .037, bow=.010, taper=.22)
    for i in range(7): z = .28 + i * .375; e = .012 * math.sin(i * 2.7); pole(a, (-.315, -.030, z + e), (.315, -.030, z - e), .0215, k=2, tint=(1.45, 1.20, .92), bow=.004); [lashing(a, (s * .247, -.012, z + e * -s), .049, (pi / 2 * .0 + .75 * s, 0, 0), 3, 1, .0062) for s in (-1, 1)]; [a.cyl('steel', .006, .012, (s * .247, -.055, z - e * s), 'Y', k=0, seg=6, tint=.8) for s in (-1, 1)]
def st_woodenSign(a):
    pole(a, (0, .035, 0), (.012, .035, 1.30), .045, bow=.008); a.blob('stone', (.16, .13, .10), (.075, -.02, .035), k=1, sub=3, sq=.4, noi=.25, tint=.9); a.blob('stone', (.13, .11, .08), (-.08, .05, .028), k=1, sub=3, sq=.4, noi=.25, tint=.8)
    for O, z, t, r in (([(-.44, -.115), (.40, -.112), (.455, -.02), (.415, .05), (.445, .112), (-.43, .115), (-.45, .03)], 1.09, 1.10, .012), ([(-.43, -.112), (.42, -.115), (.41, .115), (-.40, .110), (-.445, .04), (-.41, -.03)], .855, .98, -.016)): solid(a, 'planks', O, lambda x, y: .032, (0, -.028, z), (pi / 2, r, 0), n=1, grid=.12, tint=t, colour=lambda p: 1 + .14 * noise.noise(V((p.x * 3, p.y * 34, 0)))); [a.blob('steel', (.020, .010, .020), (x, -.046, z + q), k=1, sub=1, sq=0, tint=.6) for x, q in ((-.014, .05), (.022, -.05))]
    a.box('wood', (.30, .030, .055), (0, -.002, .97), k=1, tint=.7)
def st_furRug(a):
    P = both([(0, .52), (.12, .50), (.24, .40), (.40, .46), (.62, .55), (.74, .50), (.70, .38), (.52, .27), (.50, .05), (.54, -.20), (.72, -.36), (.76, -.49), (.62, -.53), (.42, -.42), (.24, -.45), (.10, -.52), (0, -.50)]); c = lambda p: (.50, .46, .42) if abs(p.x) < .09 + .05 * noise.noise(p * 5) else (1.55, 1.50, 1.42) if abs(p.x) > .60 + .05 * noise.noise(p * 7) else 1 + .30 * noise.noise(p * 5)
    pelt(a, 'leather', [(x * 1.02, y * 1.03) for x, y in P], .008, soft=.01, grid=.12, n=3, tint=(1.25, .92, .64), jag=.03, seed=5); pelt(a, 'fur', P, .036, (0, 0, .004), soft=.09, wr=.018, wf=5, grid=.050, n=4, tint=(.66, .46, .30), jag=.05, seed=5, colour=c); [stitches(a, [(s * .30, -.36), (s * .27, 0), (s * .31, .36)], .055, .030, .0035, z=.044) for s in (-1, 1)]
# icon-only variants of older models: the same shapes, framed so that they read at 48 px
def old(a, name): ([k for k in (globals().get(name),)][0])(a)
def ic_spear(a): old(a, 'it_spear'); [setattr(v.co, 'x', .34 + (v.co.x - .34) * .22) for bm in a.g.values() for v in bm.verts if v.co.x < .34]; [setattr(v, 'co', V(((v.co.x - .5) * 1., v.co.y * 1.9, v.co.z * 1.9))) for bm in a.g.values() for v in bm.verts]
def ic_arrow(a):
    old(a, 'it_arrow'); xs = [v.co.x for bm in a.g.values() for v in bm.verts]; m = (min(xs) + max(xs)) / 2; L = max(xs) - min(xs); base = {k: [(v.co.copy()) for v in bm.verts] for k, bm in a.g.items()}
    for bm in a.g.values():
        for v in bm.verts: x = v.co.x - m; u = abs(x) / (L / 2); v.co = V((math.copysign((u if u < .3 else .3 + (u - .3)) * L / 2 * (.34 if u < .45 else 1) + (0 if u < .45 else -.45 * .66 * L / 2), x), v.co.y * 1.7, v.co.z * 1.7))
def ic_bow(a): old(a, 'it_bow'); [setattr(v, 'co', V((v.co.x, v.co.y * 1.25, v.co.z * 1.8))) for bm in a.g.values() for v in bm.verts]
def ic_lamp(a):
    old(a, 'st_lamp'); zs = [v.co.z for bm in a.g.values() for v in bm.verts]; top = max(zs); cut = top * .66
    for bm in a.g.values():
        for v in bm.verts:
            if v.co.z < cut: v.co.z = cut - (cut - v.co.z) * .28
def squeeze(a, cut, f):
    for bm in a.g.values():
        for v in bm.verts:
            if v.co.z < cut: v.co.z = cut - (cut - v.co.z) * f
def ic_windGenerator(a): st_windGenerator(a); squeeze(a, 4.0, .30); [setattr(v, 'co', V((v.co.x * (1 if v.co.z > 4.05 else .8), v.co.y, v.co.z))) for bm in a.g.values() for v in bm.verts]
def ic_woodenLadder(a):
    st_woodenLadder(a)
    for bm in a.g.values():
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 1.62], context='VERTS')
def ic_campStove(a): st_campStove(a); [setattr(v.co, 'z', .82 + (v.co.z - .82) * .45) for bm in a.g.values() for v in bm.verts if v.co.z > .82 and v.co.x < .3]

# ------------------------------------------------------------------ in the hand
# In the space of the GripR socket, posed for the approved clips of build_grips.py. tool: haft along the socket's y; knife: like the cleaver; canteen: upright in the fist; palm: lies in the open palm (size, turn, lift); carry: between both palms (tilt).
HELD = {'steelHatchet': ('tool', -.27, .262, -.105, .355, .93), 'steelPickaxe': ('tool', -.36, .331, -.125, .425, .84), 'huntingKnife': ('knife',), 'waterJug': ('canteen', .52),
        'mushroom': ('palm', .80, .4, -.034), 'oilLantern': ('palm', .72, .4, -.040), 'mushroomSoup': ('palm', .74, 2.6, -.046), 'herbTea': ('palm', .80, 2.6, -.044), 'driedMeat': ('palm', .55, 1.2, -.034), 'cannedFruit': ('palm', .78, .4, -.036), 'herbalSalve': ('palm', .80, .6, -.034), 'cannedFish': ('palm', .78, .9, -.034),
        'berries': ('palm', .62, .8, -.034), 'cookedMeat': ('palm', .66, 1.2, -.044), 'relayAccessCard': ('palm', 1.05, .9, -.034), 'sulfurOre': ('palm', .42, .3, -.040), 'hqMetalOre': ('palm', .42, .8, -.040),
        'binoculars': ('carry', .25), 'fuel': ('carry', .15), 'leatherCap': ('carry', .25), 'clothHeadwrap': ('carry', .25), 'rainCape': ('carry', .12), 'protectiveHood': ('carry', .10), 'hide': ('carry', .50), 'shirt': ('carry', .55), 'pants': ('carry', .55), 'warmJacket': ('carry', .50), 'salvageVest': ('carry', -.62), 'yardPlate': ('carry', -.62)}
def write_held(name, only=None):
    root = os.environ.get('TIDELAND_ART_TOOLS', os.path.dirname(os.path.abspath(__file__))); path = os.path.join(root, 'build_grips.py'); sys.argv = sys.argv[:sys.argv.index('--') + 1] + [OUT]
    N = {'__file__': path, '__name__': 'grips'}; exec(compile(open(path).read().split("make('quarryMaul'")[0], 'build_grips', 'exec'), N); AX, sock, IN, FING, world = (N[k] for k in ('AX', 'sock', 'IN', 'FING', 'world')); X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
    n_ = IN['R']; f_ = (FING['R'] - n_ * FING['R'].dot(n_)).normalized(); s_ = f_.cross(n_); CI, CL_ = world(N['ci']), world(N['ci'], 'L'); mid = (CI @ N['PALM']['R'] + CL_ @ N['PALM']['L']) / 2; CI = CI.copy(); before = set(bpy.data.objects); REPORT.clear()
    for i, (it, h) in enumerate(HELD.items()):
        if only and it not in only: continue
        was = set(bpy.data.objects); a = Asset(it, 0, 640 + i); globals()['it_' + it](a); ground(a); a.finish(); new = [o for o in bpy.data.objects if o not in was]; p = [v.co for o in new for v in o.data.vertices]; lo, hi = (V([f(q[c] for q in p) for c in range(3)]) for f in (min, max)); c = (lo + hi) / 2
        if h[0] == 'tool': k = (h[4] - h[3]) / (h[2] - h[1]); M = Matrix.Translation((.0205, h[3] - h[1] * k, 0)) @ AX(Y * k, -Z * h[5], -X)
        elif h[0] == 'knife': M = AX(Y, -Z, -X) @ Matrix.Translation((.060, 0, -.013))
        elif h[0] == 'canteen': M = Matrix.Translation(sock('R', (-.075, .078, 0))) @ AX(FING['R'], Y.cross(FING['R']), Y) @ Matrix.Scale(h[1], 4) @ Matrix.Translation((0, 0, -.13))
        elif h[0] == 'palm': M = Matrix.Translation(sock('R', (h[3], .062, 0))) @ AX(s_, f_, n_) @ Matrix.Rotation(h[2], 4, 'Z') @ Matrix.Scale(h[1], 4) @ Matrix.Translation((-c.x, -c.y, -lo.z))
        else: k = min((N['W'] - .044) / (hi.x - lo.x), .33 / max(.01, hi.z - lo.z), 1.35); M = CI.inverted() @ Matrix.Translation(mid) @ Matrix.Rotation(h[1], 4, 'X') @ Matrix.Scale(k, 4) @ Matrix.Translation(-c)
        if M.determinant() < 0: print('MIRROR', it)
        for o in new:  # item__slot[__part]: two parts of one slot keep their own names
            slot, *part = o.name.split('.')[0].split('__')[2:]; o.data.transform(M); o.name = o.data.name = '__'.join([it, slot, *part])
    [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o in before]; save(name, False)

# ------------------------------------------------------------------ output
def order(prefix): return [(k[3:], v) for k, v in globals().items() if k.startswith(prefix) and (k not in OLDER or v.__code__.co_filename == __file__)]
def write7(name, only=None, prefix='it_'):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, (n, fn) in enumerate(order(prefix)):
        if only and n not in only: continue
        for lod in range(3): a = Asset(n, lod, 700 + i); fn(a); ground(a); a.finish()
    save(name)

if __name__ == '__main__':
    ONLY = argv[2].split(",") if len(argv) > 2 and argv[2] else None
    for g in (argv[1] if len(argv) > 1 else 'items_v7').split(','):
        if g == 'items_v7': write7(g, ONLY)
        elif g == 'stations_v7': write7(g, ONLY, 'st_')
        elif g == 'held_v7': write_held(g, ONLY)
        elif g == 'icons_v7': write7(g, ONLY, 'ic_')
