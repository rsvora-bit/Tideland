# Tideland world art (v0.20, item review of 2026-12-26): 25 items whose older model did not match the target silhouette. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_items_v16.py -- <outDir> [items_v16,held_v16] [<ItemId>,...]
# Helpers, node names and surfaces are those of build_items_v7.py (and the fish of build_items_v11.py), which are only read. Front of an item = Blender -Y = glTF +Z.
import os, sys
HERE16 = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERE16
exec(compile(open(os.path.join(HERE16, 'build_items_v7.py')).read().split("if __name__ == '__main__':")[0], 'build_items_v7', 'exec'))
_f = open(os.path.join(HERE16, 'build_items_v11.py')).read(); exec(compile(_f[_f.index('def fish('):_f.index('def it_rawFish')], 'fish', 'exec'))
V7 = {k for k in globals() if k[:3] in ('st_', 'it_', 'ic_')}
RUSTY, DARK, TWINE = (.95, .52, .28), .42, (.74, .60, .38)

# The shared surfaces are made for things of a metre; on small things their grain is laid finer, or single texels show as a pattern.
DENSITY = {'steel': 4., 'stone': 3., 'rust': 3., 'wood': 2.4, 'bark': 1.5}
_ground = ground
def ground(a):
    _ground(a)
    for (slot, _), bm in a.g.items():
        uv, d = bm.loops.layers.uv['UVMap'], DENSITY.get(slot, 1.)
        if d != 1:
            for f in bm.faces:
                for l in f.loops: l[uv].uv *= d
# ------------------------------------------------------------------ shapes
def disc(a, slot, R, ri, h, at=(0, 0, 0), rot=(0, 0, 0), n=48, k=2, tint=1., colour=None):
    """Flat ring with the outer radius R(angle) and the hole ri: nuts, gears, washers. Lies in x, y; middle at `at`."""
    if a.skip(k): return
    n = max(6, n // [1, 2, 4][a.lod]) if n > 12 else n; vs = []
    for z in (-h / 2, h / 2):
        for i in range(n): t = i / n * 2 * pi; r = R(t) if callable(R) else R; vs.append((math.cos(t) * r, math.sin(t) * r, z))
        for i in range(n): t = i / n * 2 * pi; vs.append((math.cos(t) * ri, math.sin(t) * ri, z))
    F = []
    for i in range(n):
        j = (i + 1) % n; F += [[2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i], [i, n + i, n + j, j], [i, j, 2 * n + j, 2 * n + i], [n + i, 3 * n + i, 3 * n + j, n + j]]
    skin(a, slot, vs, F, lambda p, k_: (p.x + p.z, p.y + p.z), at, rot, tint, colour)
def hexa(r): return lambda t: r * math.cos(pi / 6) / math.cos((t % (pi / 3)) - pi / 6)
def teeth(r, n, d): return lambda t: r + d * max(0, min(1, .5 + 1.9 * math.cos(t * n)))
def on(at, rot): M = Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(); return lambda *p: M @ V(p)
def nut(a, at, rot=(0, 0, 0), r=.017, tint=.9, k=1): disc(a, 'steel', hexa(r), r * .52, r * .85, at, rot, 24, k, tint)
def bolt(a, at, rot=(0, 0, 0), L=.07, r=.0075, tint=.9, k=1):
    """Hexagon bolt along its own z, head down, with a real thread close by."""
    P = on(at, rot); disc(a, 'steel', hexa(r * 2.), r * .1, r * 1.35, P(0, 0, -L / 2), rot, 24, k, tint); a.cyl('steel', r, L, P(0, 0, 0), k=k, seg=12, tint=tint, rot=rot)
    if a.lod == 0: sweep(a, 'steel', [P(math.cos(i / 8 * 2 * pi) * r, math.sin(i / 8 * 2 * pi) * r, -L * .05 + i / 8 * .0036) for i in range(int(L * .53 / .0036 * 8))], .0011, 0, 4, 1, tint * .75)
def chain(a, pts, r=.012, t=.0036, tint=.8, k=1):
    C = curve(pts, 12); L = [0]
    for p, q in zip(C, C[1:]): L.append(L[-1] + (q - p).length)
    step = r * 2.05; n = int(L[-1] / step)
    for i in range(n):
        d = i * step + r; j = next((j for j in range(len(L) - 1) if L[j + 1] >= d), len(L) - 2); c = C[j].lerp(C[j + 1], (d - L[j]) / max(1e-9, L[j + 1] - L[j])); x = (C[j + 1] - C[j]).normalized(); s = x.cross(V((0, 0, 1))).normalized(); u = s.cross(x); w = s if i % 2 else (u * .5 + s * .87)
        sweep(a, 'steel', [c + x * math.cos(q) * r * 1.35 + w * math.sin(q) * r * .72 for q in [e / 8 * 2 * pi for e in range(8)]], t, k, 6, 2, tint * (1 + .12 * math.sin(i * 2)), closed=True)
def shard(a, slot, O, t, at, rot, tint, bend=0., k=2, seed=1, rust=.0):
    """Torn sheet: corners stay sharp, the middle is bent."""
    solid(a, slot, O, lambda x, y: t, at, rot, k, n=1, grid=.022, tint=tint, colour=rust_at(seed, rust, f=16.), mid=lambda x, y: bend * math.sin(x * 26 + seed) * .4 + bend * (x / .07) ** 2)
def loops(a, x, cy, z, ry, rz, n, slant, r=.0042, k=1, tint=TWINE, w=.0085, seed=0):
    """Cord wound n times over a haft and a head: a flattened spiral around the x axis that leans by `slant`."""
    m = 14 if a.lod == 0 else 6; P = []
    for i in range(int(n * m) + 1): t = i / m * 2 * pi + seed; P.append((x + (i / m - n / 2) * w + math.cos(t) * slant, cy + math.cos(t) * ry, z + math.sin(t) * rz))
    sweep(a, 'canvas', P, r * (1 if a.lod == 0 else 1.2), k, 6, 1, tint)

# ------------------------------------------------------------------ raw materials and parts
def it_wood(a):
    """Billets under two cords: dark bark round them, pale cut faces with rings to the front."""
    R = .046; rows = [(-.099, .046), (0, .046), (.099, .046), (-.050, .130), (.050, .130), (.002, .212)]
    for i, (x, z) in enumerate(rows):
        r = R * (1 + .06 * math.sin(i * 2.3)); L = .44 + .03 * math.sin(i * 1.9); y0 = .012 * math.cos(i * 2.7); e = .006 * math.sin(i * 3.1)
        sweep(a, 'bark', [(x, y0 - L / 2, z), (x + e, y0 - L * .15, z + e * .5), (x - e, y0 + L * .2, z), (x, y0 + L / 2, z)], r, 2, 14, 3, (1.05, .84, .66), noi=.22)
        for s in (-1, 1):
            a.cyl('wood', r * .86, .006, (x, y0 + s * (L / 2 + .001), z), 'Y', seg=16, tint=(2.0, 1.72, 1.28)); [ring(a, 'wood', r * q, (x, y0 + s * (L / 2 + .004), z), .0008, 18, 4, 0, (1.55, 1.16, .76), (pi / 2, 0, 0)) for q in (.28, .50, .70)]
            if i % 2 == 0: a.box('wood', (r * .9, .002, .0022), (x + r * .3, y0 + s * (L / 2 + .0046), z), (0, .5 + i, 0), k=0, bev=0, tint=.5)
    hull = [(-.150, .040), (-.140, .085), (-.095, .170), (-.040, .250), (.042, .250), (.097, .170), (.142, .085), (.150, .040), (.105, -.001), (0, -.003), (-.105, -.001)]
    for y in (-.125, .125): rope(a, [(x, y + .004 * math.sin(i * 2), z + .004) for i, (x, z) in enumerate(hull)], .0072, 1, TWINE, n=3, twist=.034, closed=True); a.blob('canvas', (.030, .024, .022), (.036, y, .260), k=1, sub=2, sq=.1, tint=TWINE); [sweep(a, 'canvas', [(.036, y, .260), (.036 + s * .03, y - .012, .268), (.036 + s * .058, y - .020, .236)], .0055, 1, 6, 3, TWINE) for s in (-1, 1)]
def it_metal(a):
    """Bent offcuts of sheet thrown on a heap, bright at the torn edges and rusty in the middle."""
    S = [([(-.10, -.055), (.02, -.075), (.105, -.030), (.085, .050), (-.01, .038), (-.075, .070)], (0, 0, .012), (.05, -.04, .3), .010), ([(-.085, -.05), (.05, -.062), (.095, .02), (.03, .065), (-.07, .045)], (-.055, .050, .026), (.22, .10, 1.9), -.012), ([(-.09, -.035), (.08, -.050), (.075, .030), (.0, .058), (-.095, .032)], (.060, -.030, .040), (-.20, .28, -.7), .014), ([(-.075, -.045), (.045, -.060), (.080, .035), (-.03, .055)], (-.030, -.030, .058), (.30, -.24, .9), -.016)]
    for i, (O, at, rot, b) in enumerate(S): shard(a, 'steel', O, .0045, at, rot, (.92, .97, 1.04), b, seed=i + 2, rust=.10 if i % 2 else -.15)
    # a twisted strip, a curled one and a folded corner stand out of the heap
    if not a.skip(2):
        n = [22, 10, 5][a.lod]
        for (p0, d, L, w, tw, cu, tint, s_) in ((V((-.10, -.045, .050)), V((.86, .30, .28)).normalized(), .22, .030, 2.6, .030, 1.1, 5), (V((.015, .080, .040)), V((.25, -.60, .72)).normalized(), .13, .036, .8, -.055, .85, 8)):
            side = d.cross(V((0, 0, 1))).normalized(); up = side.cross(d); vs, uv, F = [], [], []
            for i in range(n + 1): u = i / n; c = p0 + d * L * u + up * cu * math.sin(u * 3.0) * 1.2; q = u * tw; x = side * math.cos(q) + up * math.sin(q); nn = up * math.cos(q) - side * math.sin(q); [(vs.append(c + x * w / 2 * sx + nn * .0020 * sz), uv.append((u * L, sx * w / 2))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for i in range(n): F += [[i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j] for j in range(4)]
            F += [[3, 2, 1, 0], [n * 4 + j for j in range(4)]]; skin(a, 'steel', vs, F, uv, tint=tint, colour=rust_at(s_, .05, f=16.))
    a.box('steel', (.085, .040, .005), (.075, .055, .020), (.10, .30, -.5), bev=.001, tint=(.95, .56, .34)); a.box('steel', (.085, .005, .034), (.066, .040, .036), (.10, .30, -.5), bev=.001, tint=(.85, .48, .28)); [a.cyl('steel', .006, .006, p, k=1, seg=8, tint=.55) for p in ((.0, -.052, .017), (.05, .012, .018))]
def it_scrap(a):
    """Bolts, nuts, a chain and a broken gear: small hard parts, each told by its outline."""
    disc(a, 'rust', lambda t: teeth(.066, 12, .013)(t) if t < 4.6 else .058 + .006 * math.sin(t * 9), .024, .016, (-.045, .035, .030), (.42, .16, 0), 72, 2, 1.1); disc(a, 'steel', .031, .017, .024, (-.045, .035, .031), (.42, .16, 0), 20, 1, .7)
    shard(a, 'steel', [(-.085, -.045), (.055, -.055), (.090, .015), (.02, .055), (-.075, .035)], .004, (.045, .040, .012), (.05, -.05, .5), (.80, .86, .92), .008, seed=4, rust=.25)
    bolt(a, (.045, -.030, .046), (1.20, .0, .95), .115, .0100, 1.05, 2); bolt(a, (-.060, -.062, .014), (pi / 2, 0, -1.05), .078, .0078, (.8), 1); bolt(a, (.105, .030, .016), (pi / 2, 0, .35), .060, .0070, .95)
    for p, r_, r, t in (((.004, -.082, .010), (0, 0, .3), .021, 1.15), ((.072, .062, .030), (.5, .3, .1), .018, .8), ((-.108, .000, .009), (0, 0, .7), .016, .95), ((-.010, -.018, .052), (.7, -.2, .2), .015, 1.1)): nut(a, p, r_, r, t)
    chain(a, [(-.125, -.030, .010), (-.080, .000, .060), (-.020, .020, .066), (.030, .060, .052), (.085, .010, .034), (.120, -.040, .010), (.080, -.085, .008), (.035, -.090, .008)], .0112, .0036, .78)
    disc(a, 'steel', .016, .008, .003, (.055, -.070, .012), (.5, .3, 0), 18, 0, 1.2); sweep(a, 'steel', [(.0 + .012 * math.cos(i * .9), .085 + .012 * math.sin(i * .9), .008 + i * .0022) for i in range(26)], .0022, 0, 5, 1, .9)
def cog(a, r, n, at, rot, h=.018, spokes=5, tint=1., slot='steel', k=2):
    P = on(at, rot); disc(a, slot, teeth(r * .87, n, r * .13), r * .64, h, at, rot, n * 8, k, tint, rust_at(int(r * 900), -.05, f=14.)); disc(a, slot, r * .30, r * .15, h * 1.7, at, rot, 22, k, tint * .8 if not isinstance(tint, tuple) else tint)
    for i in range(spokes): t = (i + .5) / spokes * 2 * pi; a.box(slot, (r * .42, r * .17, h * .62), P(math.cos(t) * r * .47, math.sin(t) * r * .47, 0), (Euler(rot).to_matrix() @ Euler((0, 0, t)).to_matrix()).to_euler(), k=k, bev=.002, tint=tint)
    if a.lod == 0: a.box(slot, (r * .09, r * .07, h * 1.72), P(r * .17, 0, 0), rot, k=0, bev=0, tint=.35)
def it_gears(a):
    """Three wheels over each other: a large spoked one, a brass one leaning on it, a small pinion on its shaft."""
    cog(a, .098, 18, (-.025, .015, .012), (0, 0, .1), .022, 5, (.82, .86, .92)); cog(a, .066, 13, (.060, -.030, .050), (.42, .50, .3), .018, 4, (1.05, .74, .32))
    disc(a, 'rust', teeth(.030, 9, .009), .010, .030, (-.075, -.055, .040), (.12, -.10, 0), 72, 2, 1.0); a.cyl('steel', .0098, .080, (-.075, -.055, .046), rot=(.12, -.10, 0), k=1, seg=12, tint=1.2)
def it_machineParts(a):
    """Piston on its rod, a ball bearing and a finned cylinder: an engine taken apart."""
    # cylinder with cooling fins, bore open to the top
    c = (.070, .045, 0); lathe(a, 'steel', [(.034, .004), (.040, .004), (.040, .118, 2), (.030, .118, 2), (.030, .040)], c, seg=26, tint=.62, cap=False); a.cyl('steel', .030, .004, (c[0], c[1], .042), k=1, seg=20, tint=.12)
    [disc(a, 'steel', lambda t: .060 / max(abs(math.cos(t)), abs(math.sin(t)), .80), .039, .0052, (c[0], c[1], .024 + i * .0165), (0, 0, .25), 40, 2 if i % 2 == 0 else 1, .80) for i in range(6)]; a.box('steel', (.128, .128, .012), (c[0], c[1], .006), (0, 0, .25), bev=.003, tint=.7); [nut(a, on((c[0], c[1], .014), (0, 0, .25))(sx * .050, sy * .050, 0), (0, 0, .4), .010, 1.2, 1) for sx in (-1, 1) for sy in (-1, 1)]
    # piston lying in front, crown to the left, rod to the right
    rot = (0, pi / 2, .40); P = on((-.055, -.030, .040), (0, 0, .40)); lathe(a, 'steel', [(0, -.040), (.036, -.040, 2), (.039, -.037, 2), (.039, -.026), (.0365, -.0255), (.0365, -.021), (.039, -.0205), (.039, -.013), (.0365, -.0125), (.0365, -.008), (.039, -.0075, 2), (.039, .032, 2), (.032, .032), (.031, .010), (0, .010)], P(0, 0, 0), rot, 28, tint=1.25, cap=False)
    a.cyl('steel', .0105, .082, P(.012, 0, 0), rot=(pi / 2, 0, .40), k=1, seg=14, tint=.5); solid(a, 'steel', [(.015, -.011), (.105, -.008), (.105, .008), (.015, .011)], lambda x, y: .012, P(0, 0, 0), (.35, 0, .40), grid=.03, n=1, tint=.8); disc(a, 'steel', .027, .0165, .017, P(.128, 0, 0), (.35, 0, .40), 30, 2, .85); disc(a, 'steel', .0168, .0130, .0185, P(.128, 0, 0), (.35, 0, .40), 24, 1, (1.05, .74, .32))
    # ball bearing leaning on the cylinder
    q, r_ = (-.045, .070, .044), (1.05, .15, .35); B = on(q, r_); disc(a, 'steel', .046, .0365, .020, q, r_, 40, 2, 1.25); disc(a, 'steel', .0245, .0150, .020, q, r_, 30, 2, 1.25); disc(a, 'steel', .036, .025, .006, q, r_, 30, 1, .28); [a.blob('steel', (.0125,) * 3, B(math.cos(i / 9 * 2 * pi) * .0305, math.sin(i / 9 * 2 * pi) * .0305, .004), k=1, sub=2, sq=0, tint=1.5) for i in range(9)]
    [nut(a, p, (0, 0, i), .012, 1., 1) for i, p in enumerate(((.020, -.090, .006), (-.120, .030, .006)))]
def it_techParts(a):
    """Green board with a large chip, small chips, capacitors, a coil and loose wires."""
    G, GOLD = (.045, .20, .10), (.86, .56, .14); solid(a, 'enamel', [(-.098, -.070), (.060, -.070), (.066, -.060), (.098, -.060), (.098, .070), (-.040, .070), (-.052, .060), (-.098, .060)], lambda x, y: .005, (0, 0, .012), grid=.06, n=1, tint=G)
    z = .0146
    for i in range(9): y = -.050 + i * .0115; sweep(a, 'enamel', [(-.090, y, z), (-.050 + .004 * (i % 3), y, z), (-.030 + .004 * (i % 3), y * .55, z), (.0, y * .55, z)], .0010, 0, 4, 1, (.30, .62, .26), flat=.4)
    [a.box('steel', (.0058, .015, .0062), (.0 + i * .0105 - .028, -.0645, .012), k=1 if i % 2 else 0, bev=0, tint=GOLD) for i in range(9)]
    def chip(x, y, w, d, h, n, r=0., k=1):
        P = on((x, y, z), (0, 0, r)); a.box('enamel', (w, d, h), P(0, 0, h / 2 + .002), (0, 0, r), k=k, bev=.0012, tint=(.018, .020, .022)); a.cyl('enamel', .0020, .0006, P(-w * .38, -d * .30, h + .0022), k=0, seg=8, tint=(.4, .4, .4))
        [a.box('steel', (w / n * .45, .0050, .0035), P((i + .5) / n * w - w / 2, s * (d / 2 + .002), .002), (0, 0, r), k=0, bev=0, tint=1.5) for i in range(n) for s in (-1, 1)]
    chip(.004, .008, .046, .046, .0085, 8, k=2); [a.box('steel', (.005, .0035, .0035), (.004 + s * .025, .008 - .018 + i * .0052, z + .002), k=0, bev=0, tint=1.5) for s in (-1, 1) for i in range(8)]; a.box('steel', (.024, .024, .0012), (.004, .008, z + .0110), k=1, bev=0, tint=.8); chip(-.066, -.022, .040, .018, .0075, 7, pi / 2); chip(.062, -.036, .038, .016, .0070, 7)
    for x, y, r, h, t in ((.074, .042, .0115, .034, (.05, .16, .34)), (.050, .050, .0090, .027, (.05, .16, .34)), (-.074, .038, .0105, .030, (.36, .10, .05)), (-.050, .044, .0070, .020, (.36, .10, .05)), (.080, .010, .0075, .022, (.05, .16, .34))):
        a.cyl('enamel', r, h, (x, y, z + h / 2), k=2 if h > .029 else 1, seg=16, tint=t); a.cyl('steel', r * .88, .001, (x, y, z + h + .0004), k=1, seg=14, tint=1.4); a.box('enamel', (.003, .001, h * .8), (x + math.sin(.6) * r, y - math.cos(.6) * r, z + h / 2), (0, 0, .6), k=0, bev=0, tint=(.75, .75, .7))
    ring(a, 'enamel', .0125, (-.018, .048, z + .006), .0052, 18, 8, 1, (.10, .10, .11)); [ring(a, 'steel', .0052, (-.018 + math.cos(t) * .0125, .048 + math.sin(t) * .0125, z + .006), .0012, 10, 4, 0, (1.3, .62, .28), (pi / 2, 0, t)) for t in [i / 14 * 2 * pi for i in range(14)]]
    for i, t in enumerate(((.62, .07, .05), (.72, .50, .08), (.06, .16, .42))): sweep(a, 'enamel', [(-.088, -.045 + i * .011, z), (-.108, -.050 + i * .012, .030 + i * .004), (-.132, -.062 + i * .020, .016), (-.150 + .006 * i, -.090 + i * .030, .003)], .0028, 1, 6, 4, t); a.cyl('steel', .0013, .010, (-.153 + .006 * i, -.095 + i * .032, .003), 'Y', k=0, seg=5, tint=(1.4, .8, .4))
def it_metalPipe(a):
    """Two lengths of pipe, threaded at the ends, one with a coupling and an elbow."""
    def pipe(p, q, r, tint, k=2, seed=1):
        p, q = V(p), V(q); d = q - p; e = d.to_track_quat('Z', 'Y').to_euler(); L = d.length; lathe(a, 'steel', [(r * .80, L * .06), (r * .80, 0), (r * .95, 0, 3), (r * .95, L * .085), (r, L * .092, 2), (r, L * .908, 2), (r * .95, L * .915), (r * .95, L, 3), (r * .80, L), (r * .80, L * .94)], p, e, 20, k, tint, colour=rust_at(seed, .02, f=12.), cap=False)
        if a.lod == 0:
            M = Matrix.Translation(p) @ e.to_matrix().to_4x4()
            for z0 in (.004, L * .915): sweep(a, 'steel', [M @ V((math.cos(i / 10 * 2 * pi) * r * .97, math.sin(i / 10 * 2 * pi) * r * .97, z0 + i / 10 * .0052)) for i in range(int(L * .075 / .0052 * 10))], .0016, 0, 4, 1, 1.3)
        for s in (.05, .95): a.cyl('steel', r * .79, .002, p + d * s, k=1, seg=14, tint=.06, rot=e)
    pipe((-.200, .060, .024), (.205, .030, .024), .0235, (.86, .90, .95), seed=3); pipe((-.185, -.055, .022), (.150, -.020, .022), .0215, (.80, .70, .62), seed=6)
    lathe(a, 'rust', [(.022, 0), (.030, 0, 3), (.031, .006, 2), (.031, .046, 2), (.030, .052, 3), (.022, .052)], (-.030, -.0385, .022), (0, pi / 2, .104), 20, tint=1.0, cap=False); [ring(a, 'rust', .0305, on((-.030, -.0385, .022), (0, pi / 2, .104))(0, 0, z), .0030, 20, 6, 1, 1.2, (0, pi / 2, .104)) for z in (.006, .046)]
    sweep(a, 'rust', [(.150, -.020, .022), (.180, -.017, .022), (.204, -.014, .034), (.209, -.013, .066)], .0275, 2, 14, 4, 1.05); ring(a, 'rust', .0275, (.209, -.013, .066), .0042, 20, 6, 1, 1.25); a.cyl('steel', .0225, .002, (.209, -.013, .0668), k=1, seg=14, tint=.06); ring(a, 'rust', .0275, (.152, -.020, .022), .0042, 20, 6, 1, 1.25, (0, pi / 2, .1))
def it_leather(a):
    """A wide strip of tanned leather in a tight coil, its end lying out to the front: brown, smooth, no torn rim like the raw hide."""
    roll(a, 'leather', .135, .082, (0, 0, 0), 4.2, .0085, (1.02, .66, .40), wob=.012, tail=-.205, seed=3, colour=lambda p: 1 + .10 * noise.noise(p * 9))
    for x in (-.052, .052): stitches(a, [(x, -.075, .010), (x, -.140, .011), (x, -.196, .010)], .011, .0065, .0011, (.86, .74, .50), z=.0015)
    sweep(a, 'leather', [(0, math.sin(t) * .0905, .083 + math.cos(t) * .0905) for t in [i / 10 * 2 * pi for i in range(10)]], .0125, 1, 8, 3, (.34, .19, .10), closed=True, flat=.22, up=(0, 0, 1)); a.box('steel', (.036, .007, .030), (0, -.088, .100), (-.20, 0, 0), k=1, bev=.003, tint=(1.1, .80, .36))
    for bm in a.g.values():
        for v in bm.verts: c, s, (x, y) = math.cos(-.95), math.sin(-.95), v.co.xy; v.co.x, v.co.y = x * c - y * s, x * s + y * c
def it_glassPane(a):
    """Clear pane with its green edge showing past a slim wooden frame."""
    W, D = .215, .155; a.box('glass', (W * 2 + .024, D * 2 + .024, .006), (0, 0, .016), bev=.0008, tint=(.82, 1.0, .94)); E = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for i in range(4): p, q = E[i], E[(i + 1) % 4]; P, Q = [V((e[0] * (W + .013), e[1] * (D + .013), .016)) for e in (p, q)]; a.box('enamel', ((Q - P).length, .0035, .0068), (P + Q) / 2, (0, 0, math.atan2((Q - P).y, (Q - P).x)), k=2, bev=0, tint=(.05, .40, .27))
    for s in (-1, 1):
        for z in (.0055, .0265): a.box('wood', (W * 2 + .010, .026, .013), (0, s * (D - .012), z), bev=.003, tint=(1.25, .98, .70)); a.box('wood', (.026, D * 2 - .040, .013), (s * (W - .010), 0, z), bev=.003, tint=(1.15, .90, .64))
        [a.cyl('steel', .0048, .003, (s * (W - .010), t * (D - .012), .0340), k=1, seg=8, tint=1.0) for t in (-1, 1)]
    for x, w in ((-.055, .020), (-.018, .008)): solid(a, 'glass', [(x - .050 - w, -.085), (x - .050 + w, -.085), (x + .050 + w, .085), (x + .050 - w, .085)], lambda x_, y_: .0006, (0, 0, .0198), k=1, n=1, grid=.2, tint=(1.6, 1.9, 1.9))
def it_tarp(a):
    """Blue sheet folded to a packet; brass eyelets along the hem, one corner turned over."""
    B = (.105, .235, .43); O = lambda w, d: [(-w, -d * .9), (-w * .9, -d), (w * .9, -d), (w, -d * .9), (w, d * .9), (w * .9, d), (-w * .9, d), (-w, d * .9)]
    for i in range(4): pelt(a, 'canvas', O(.170 - .003 * (i % 2), .122 - .002 * i), .017, (.003 * math.sin(i * 2.4), .003 * math.cos(i * 1.7), .001 + i * .0160), (0, 0, .025 * math.sin(i * 3)), soft=.012, wr=.004, wf=9, grid=.034, n=2, tint=tuple(c * (1 + .08 * (i % 2)) for c in B), seed=i, k=2 if i in (0, 3) else 1)
    pelt(a, 'canvas', [(-.168, -.120), (-.030, -.120), (-.168, .020)], .007, (0, 0, .066), soft=.006, wr=.004, wf=12, grid=.03, n=2, round_=False, tint=(.36, .42, .46), seed=8)
    for x, y in [(-.150 + i * .075, .104) for i in range(5)] + [(.152, -.105 + i * .070) for i in range(3)] + [(.080, -.104), (.010, -.104)]: ring(a, 'steel', .0095, (x, y, .0665), .0032, 16, 6, 1, (1.35, .92, .36)); a.cyl('steel', .0075, .001, (x, y, .0665), k=1, seg=10, tint=.05)
    ring(a, 'steel', .0095, (-.120, -.082, .0745), .0032, 16, 6, 1, (1.35, .92, .36))
    rope(a, [(.045, -.128, .010), (.046, -.127, .050), (.045, -.110, .0715), (.044, 0, .0735), (.045, .110, .0715), (.046, .127, .050), (.045, .128, .010)], .0048, 1, TWINE, n=4, twist=.022); [rope(a, [(.045, -.020, .076), (.045 + s * .020, -.026 + s * .010, .084), (.045 + s * .042, -.020, .076), (.045 + s * .018, -.012, .075)], .0040, 1, TWINE, n=3, twist=.02) for s in (-1, 1)]

# ------------------------------------------------------------------ tools (the haft keeps the length and the axis of the older ones, so the approved clips fit)
def knapped(seed, f=30.):
    o = V((seed * 3.1, seed * 1.3, 0))
    def h(x, y): q = V((x * f, y * f, 0)) + o; c = noise.voronoi(q)[0]; return 1 - .34 * min(1, c[0] * 1.5)
    return h
def it_hatchet(a):
    """Knapped stone wedged into a split branch and bound crosswise with cord."""
    sweep(a, 'wood', [(-.265, .004, .022), (-.15, -.006, .023), (-.03, .004, .022), (.08, -.003, .022), (.17, .002, .022), (.235, .004, .022)], lambda t: .0142 - .0014 * math.sin(t * 7) + .0055 * max(0, (t - .72) / .28), 2, 12, 5, (.95, .74, .54), noi=.26); a.cyl('wood', .0165, .004, (-.266, .004, .022), 'X', k=1, seg=12, tint=(1.9, 1.5, 1.0)); [a.blob('wood', (.020, .012, .012), p, k=0, sub=1, sq=.1, tint=.55) for p in ((-.06, .016, .026), (.06, -.014, .030))]
    k_ = knapped(3); O = [(.142, .046), (.176, .060), (.206, .048), (.214, .0), (.232, -.058), (.238, -.104), (.212, -.130), (.170, -.138), (.128, -.122), (.118, -.090), (.136, -.040), (.142, .0)]
    solid(a, 'stone', O, lambda x, y: .004 + .038 * max(0, min(1, (y + .138) / .10)) ** .7 * k_(x, y) * min(1, (.068 - y) / .03), (0, 0, .022), grid=.0095, n=2, tint=(.60, .62, .64), colour=lambda p: 1.7 if p.y < -.108 + .010 * math.sin(p.x * 130) else 1 + .5 * noise.noise(p * 34))
    loops(a, .150, .0, .022, .030, .0260, 3, .0); loops(a, .206, .002, .022, .030, .0260, 2.5, .0, seed=.6); loops(a, .178, -.002, .022, .034, .0295, 2.2, .034, .0046); loops(a, .178, -.002, .022, .034, .0300, 2.2, -.034, .0046, seed=pi)
    a.blob('canvas', (.020, .016, .014), (.168, -.006, .054), k=1, sub=2, sq=.1, tint=TWINE); sweep(a, 'canvas', [(.168, -.006, .054), (.140, -.020, .056), (.118, -.040, .040)], .0038, 1, 5, 3, TWINE)
    P = [(-.245 + i / 9 * .0082, .004 + math.cos(i / 9 * 2 * pi) * .0146 - .008 * max(0, min(1, i / 120)), .022 + math.sin(i / 9 * 2 * pi) * .0146) for i in range(9 * 13)]; sweep(a, 'leather', P, .0040, 0, 5, 1, (.62, .38, .24), flat=.6); a.cyl('leather', .0180, .105, (-.192, .0, .022), 'X', k=1, seg=10, tint=(.55, .34, .22)) if a.lod == 1 else None
def it_pickaxe(a):
    """One long pointed stone driven through a forked haft, wedged and lashed."""
    sweep(a, 'wood', [(-.336, .003, .024), (-.20, -.006, .025), (-.05, .005, .024), (.10, -.003, .024), (.20, .001, .024), (.276, .002, .024)], lambda t: .0148 - .0014 * math.sin(t * 8) + .0050 * max(0, (t - .76) / .24), 2, 12, 5, (.90, .70, .50), noi=.26); a.cyl('wood', .0165, .004, (-.337, .003, .024), 'X', k=1, seg=12, tint=(1.9, 1.5, 1.0))
    C = [(.236, .150), (.262, .164), (.284, .130), (.292, .050), (.284, -.060), (.254, -.160), (.196, -.262), (.206, -.170), (.224, -.070), (.232, .030), (.226, .110)]; k_ = knapped(5, 26.)
    solid(a, 'stone', C, lambda x, y: (.003 + .046 * max(0, min(1, (y + .264) / .20)) ** .8 * min(1, (.168 - y) / .05)) * k_(x, y), (0, 0, .024), grid=.0105, n=2, tint=(.58, .60, .63), colour=lambda p: 1.55 if p.y < -.205 else 1 + .5 * noise.noise(p * 32))
    loops(a, .216, .0, .024, .031, .0270, 3, .0); loops(a, .258, .0, .024, .040, .0290, 2.4, .030, .0050); loops(a, .258, .0, .024, .040, .0295, 2.4, -.030, .0050, seed=pi); loops(a, .283, .0, .024, .031, .0265, 1.6, .0); a.box('wood', (.050, .012, .012), (.290, .010, .046), (0, .25, .1), k=1, bev=.002, tint=(1.7, 1.3, .9))
    P = [(-.312 + i / 9 * .0082, math.cos(i / 9 * 2 * pi) * .0156, .0245 + math.sin(i / 9 * 2 * pi) * .0156) for i in range(9 * 14)]; sweep(a, 'leather', P, .0040, 0, 5, 1, (.62, .38, .24), flat=.6); a.cyl('leather', .0182, .115, (-.254, .0, .0245), 'X', k=1, seg=10, tint=(.55, .34, .22)) if a.lod == 1 else None
def it_hammer(a):
    """Carpenter's claw hammer: round face to the front, split claw curving back, haft with a swell."""
    sweep(a, 'wood', [(-.196, 0, .026), (-.13, .002, .026), (-.05, 0, .026), (.05, 0, .026), (.160, 0, .026)], lambda t: .0126 + .0022 * math.sin(min(1, t * 2.2) * pi) - .0022 * t, 2, 14, 5, (1.35, 1.0, .68), flat=1.22, up=(0, 0, 1)); sweep(a, 'enamel', [(-.198, 0, .026), (-.16, .001, .026), (-.12, .001, .026), (-.080, .0005, .026)], lambda t: .0160 - .0006 * t, 2, 14, 4, (.30, .055, .035), flat=1.2, up=(0, 0, 1)); [ring(a, 'enamel', .0160, (-.183 + i * .016, .0008, .026), 0.0014, 18, 5, 0, (.18, .035, .025), (0, pi / 2, 0)) for i in range(6)]
    H = (.80, .84, .90); a.box('steel', (.040, .044, .036), (.150, .002, .026), bev=.007, tint=H); a.cyl('steel', .0135, .032, (.150, -.032, .026), 'Y', seg=16, tint=H); lathe(a, 'steel', [(.0135, 0), (.0205, .008, 2), (.0215, .012, 2), (.0215, .026, 2), (.0195, .030, 3), (0, .031)], (.150, -.046, .026), (pi / 2, 0, 0), 20, tint=H, colour=lambda p: 1.5 if p.z > .027 else 1, cap=False)
    for s in (-1, 1): sweep(a, 'steel', [(.152, .018, .026 + s * .0095), (.154, .042, .026 + s * .0105), (.146, .066, .026 + s * .0125), (.122, .087, .026 + s * .0150)], lambda t: .0125 * (1 - .70 * t), 2, 9, 5, H, flat=.85, colour=lambda p: 1.5 if p.y > .074 else 1)
    a.cyl('wood', .0125, .010, (.173, .002, .026), 'X', k=1, seg=12, tint=(1.7, 1.3, .9)); a.box('steel', (.003, .016, .004), (.1785, .002, .026), k=0, bev=0, tint=.7); a.cyl('steel', .016, .034, (.122, .002, .026), 'X', k=1, seg=14, tint=.7)
def it_torch(a):
    """Rough haft; rag soaked in pitch bound round the end, dark drips below it."""
    sweep(a, 'wood', [(-.296, 0, .030), (-.18, .006, .031), (-.04, -.004, .030), (.10, .003, .030), (.20, 0, .030)], lambda t: .0132 + .0040 * t, 2, 11, 4, (.95, .72, .50), noi=.28); a.cyl('wood', .0145, .004, (-.297, 0, .030), 'X', k=1, seg=10, tint=(1.9, 1.5, 1.0))
    lathe(a, 'canvas', [(.018, 0), (.030, .010, 2), (.039, .040, 2), (.043, .085, 2), (.040, .120, 2), (.028, .142, 2), (0, .148)], (.137, 0, .030), (0, pi / 2, 0), 22, tint=(.115, .080, .055), shape=lambda p: p * (1 + .16 * noise.noise(p * 34)) if p.z > .01 else p)
    for i, (x0, s, c) in enumerate(((.160, .016, (.34, .25, .16)), (.188, -.018, (.24, .17, .11)), (.216, .017, (.30, .22, .14)), (.243, -.014, (.20, .14, .09)), (.262, .010, (.28, .20, .13)))): r = .0385 + .006 * math.sin((x0 - .137) / .14 * pi) - (.007 if i == 4 else 0); sweep(a, 'canvas', [(x0 + math.cos(t) * s, math.cos(t + .4) * r, .030 + math.sin(t + .4) * r) for t in [j / 9 * 2 * pi for j in range(9)]], .0125, 2 if i in (1, 3) else 1, 7, 3, c, closed=True, flat=.38, up=(0, math.cos(.4), math.sin(.4)), noi=.3)
    pelt(a, 'canvas', [(-.012, 0), (.012, .002), (.016, -.050), (.004, -.072), (-.010, -.048)], .004, (.166, -.030, .020), (.5, 0, .3), k=1, soft=.004, wr=.006, wf=30, grid=.012, n=2, tint=(.34, .25, .16)); rope(a, [(.146 + i * .0016, math.cos(i * .8) * .0265, .030 + math.sin(i * .8) * .0265) for i in range(24)], .0040, 1, TWINE, n=1, twist=.02)
    [a.blob('enamel', (.034, .010, .009), (.118 - i * .012, math.cos(i * 2.2) * .0155, .031 + math.sin(i * 2.2) * .0155), k=1, sub=2, sq=0, tint=(.020, .014, .010)) for i in range(4)]
    P = [(-.272 + i / 9 * .0090, math.cos(i / 9 * 2 * pi) * .0146 + .002, .0305 + math.sin(i / 9 * 2 * pi) * .0146) for i in range(9 * 12)]; sweep(a, 'canvas', P, .0034, 0, 5, 1, TWINE, flat=.7)
def it_plan(a):
    """Blue drawing of a house, one end still rolled, held down by a pencil."""
    B, W = (.10, .24, .46), (.86, .90, .92); f = lambda x: .003 + .010 * max(0, (x + .02) / .19) ** 2
    pelt(a, 'canvas', [(-.150, -.130), (.190, -.130), (.190, .130), (-.150, .130)], .0022, (0, 0, 0), soft=.002, grid=.030, n=4, round_=False, tint=B, lift=lambda x, y: f(x)); lathe(a, 'canvas', [(.010, -.1315), (.024, -.1315, 3), (.024, .1315, 3), (.010, .1315)], (-.165, 0, .024), (pi / 2, 0, 0), 20, tint=B, cap=False); [a.cyl('canvas', .0175, .002, (-.165, s * .1305, .024), 'Y', k=1, seg=14, tint=(.05, .11, .22)) for s in (-1, 1)]; [ring(a, 'canvas', .013, (-.165, s * .132, .024), .0012, 14, 4, 0, (.3, .5, .8), (pi / 2, 0, 0)) for s in (-1, 1)]
    def line(P, r=.0017, k=1, closed=False):
        P = P + [P[0]] if closed else P; Q = [V(p).lerp(V(q), i / 4) for p, q in zip(P, P[1:]) for i in range(4)] + [V(P[-1])]; sweep(a, 'enamel', [(q.x, q.y, f(q.x) + .0030) for q in Q], r, k, 4, 1, W, flat=.5)
    X = lambda u, v: (.030 + u * .115, -.012 + v * .115, 0)
    line([X(-.80, -.75), X(.80, -.75), X(.80, .20), X(-.80, .20)], .0024, 2, True); line([X(-1.0, .14), X(0, .95), X(1.0, .14)], .0026, 2); line([X(-.15, -.75), X(-.15, -.20), X(.18, -.20), X(.18, -.75)]); line([X(-.62, -.38), X(-.36, -.38), X(-.36, -.08), X(-.62, -.08)], closed=True); line([X(.38, -.38), X(.64, -.38), X(.64, -.08), X(.38, -.08)], closed=True); line([X(.45, .62), X(.45, .88), X(.64, .88), X(.64, .45)]); line([X(-.80, -.95), X(.80, -.95)], .0012, 0); [line([X(s * .80, -1.0), X(s * .80, -.90)], .0012, 0) for s in (-1, 1)]
    L = on((.105, .060, .0225), (0, 0, -.62)); r_ = (0, pi / 2, -.62); a.cyl('enamel', .0062, .115, L(0, 0, 0), k=2, seg=6, tint=(.78, .46, .05), rot=r_); a.cyl('wood', .0060, .020, L(.0675, 0, 0), k=1, seg=8, r2=.0018, tint=(1.9, 1.5, 1.0), rot=r_); a.cyl('enamel', .0019, .006, L(.079, 0, 0), k=0, seg=6, r2=.0004, tint=.03, rot=r_); a.cyl('steel', .0066, .012, L(-.062, 0, 0), k=1, seg=10, tint=1.2, rot=r_); a.cyl('enamel', .0060, .012, L(-.073, 0, 0), k=1, seg=10, tint=(.55, .14, .12), rot=r_)
def it_docksideCleaver(a):
    """Slab of ship plate ground to an edge: square nose, hanging hole, weld and three bolts at the grip."""
    O = [(.012, .024), (.050, .036), (.262, .040), (.270, .030), (.268, -.092), (.256, -.104), (.060, -.098), (.040, -.086), (.034, -.030), (.010, -.020)]
    solid(a, 'steel', O, lambda x, y: .0010 + .0066 * max(0, min(1, (y + .103) / .040)), (0, 0, .013), grid=.013, n=1, tint=(.80, .84, .88), colour=lambda p: 1.75 if p.y < -.072 + .006 * math.sin(p.x * 70) else rust_at(4, .05, f=13.)(p)); [disc(a, 'steel', .0125, .0085, .0088, (.243, .017, .013), (0, 0, 0), 20, 1, .45), a.cyl('enamel', .0085, .0086, (.243, .017, .013), k=1, seg=14, tint=.01)]
    a.box('rust', (.150, .013, .0125), (.128, .034, .013), (0, 0, .018), k=2, bev=.003, tint=.95); [a.cyl('steel', .0055, .0165, (.070 + i * .045, .034, .013), k=1, seg=8, tint=1.1) for i in range(3)]; a.box('steel', (.030, .050, .015), (.010, 0, .013), k=1, bev=.004, tint=.55)
    sweep(a, 'wood', [(.004, 0, .013), (-.045, -.001, .013), (-.095, .001, .013), (-.132, -.005, .013)], lambda t: .0125 * (1 + .12 * math.sin(t * 6)) + .0025 * max(0, t - .8) * 5, 2, 12, 4, (.72, .48, .32), flat=1.3, up=(0, 1, 0)); P = [(-.016 - i / 8 * .0062, math.cos(i / 8 * 2 * pi) * .0178, .013 + math.sin(i / 8 * 2 * pi) * .0142) for i in range(8 * 14)]; sweep(a, 'leather', P, .0036, 0, 5, 1, (.42, .25, .16), flat=.6); a.cyl('leather', .0165, .090, (-.060, 0, .013), 'X', k=1, seg=10, tint=(.42, .25, .16)) if a.lod == 1 else None; ring(a, 'steel', .009, (-.142, -.005, .013), .0024, 12, 5, 1, .8)

# ------------------------------------------------------------------ ammunition
def one_arrow(a, y, z, yaw, tint, k=2, roll_=0.):
    M = Matrix.Translation(V((0, y, z))) @ Euler((roll_, 0, yaw)).to_matrix().to_4x4(); P = lambda *p: M @ V(p); sweep(a, 'wood', [P(-.35, 0, 0), P(-.1, .001, 0), P(.15, -.001, 0), P(.325, 0, 0)], .0050, k, 7, 2, (1.4, 1.08, .74))
    e = M.to_euler(); solid(a, 'steel', [(.318, -.004), (.330, -.016), (.392, 0), (.330, .016), (.318, .004)], lambda x, y_: .0012 + .0060 * max(0, 1 - abs(y_) / .016), M.translation, e, k, n=1, grid=.012, tint=(.95, 1.0, 1.06)); sweep(a, 'canvas', [P(.300 + i * .0011, math.cos(i * .9) * .0062, math.sin(i * .9) * .0062) for i in range(24)], .0016, 1, 4, 1, TWINE)
    for j in range(3): w = j * 2 * pi / 3 + .5; solid(a, 'enamel', [(-.335, .004), (-.350, .026), (-.268, .024), (-.232, .004)], lambda x, y_: .0016, M.translation, (M.to_3x3() @ Euler((w, 0, 0)).to_matrix()).to_euler(), k, n=1, grid=.05, tint=tint if j else (.72, .69, .60));
    a.cyl('enamel', .0056, .014, P(-.352, 0, 0), k=1, seg=8, tint=(.05, .05, .05), rot=(M.to_3x3() @ Euler((0, pi / 2, 0)).to_matrix()).to_euler())
def it_arrow(a):
    """Bundle of three, tied once: the heads fan out so that each is counted."""
    for y, z, w, t, r in ((0, .026, 0, (.46, .10, .06), .2), (-.012, .017, -.085, (.60, .55, .44), 1.1), (.012, .017, .085, (.60, .55, .44), 2.2)): one_arrow(a, y, z, w, t, 2, r)
    [rope(a, [(x + i * .0008, math.cos(i * .7) * .021, .021 + math.sin(i * .7) * .013) for i in range(28)], .0030, 1, TWINE, n=1, twist=.016) for x in (-.040,)]; sweep(a, 'canvas', [(-.02, -.020, .026), (.0, -.045, .012), (.035, -.052, .003)], .0028, 1, 5, 3, TWINE)
def it_pistolAmmo(a):
    """Loose brass rounds: four standing side by side, three lying before them."""
    B, C = (.56, .34, .085), (.42, .17, .075)
    def rnd(at, rot, k=2): lathe(a, 'enamel', [(0, 0), (.0056, 0), (.0060, .0005, 3), (.0060, .0016), (.0050, .0022), (.0050, .0032), (.0059, .0042, 2), (.0058, .0215, 2), (.0054, .0222)], at, rot, 16, k, B, cap=False); lathe(a, 'enamel', [(.0054, .0218), (.0053, .0255, 2), (.0043, .0300, 2), (.0024, .0330, 2), (0, .0340)], at, rot, 16, k, C, cap=False); P = on(at, rot); a.cyl('enamel', .0021, .0003, P(0, 0, -.0001), k=0, seg=10, tint=(.30, .24, .14), rot=rot)
    for i in range(4): rnd((-.0240 + i * .0155, .010 + .0012 * (i % 2), 0), (0, 0, i))
    for x, y, w in ((-.030, -.012, 1.35), (.006, -.016, 1.75), (.030, -.004, .95)): rnd((x, y, .006), (pi / 2, 0, w), 2 if x < .01 else 1)
def it_shotgunShells(a):
    """Red ribbed hulls on tall brass bases, folded crimp on top; two lie in front."""
    B = (.56, .34, .085)
    def shell(at, rot, t, k=2):
        P = on(at, rot); lathe(a, 'enamel', [(0, 0), (.0118, 0), (.0122, .0008, 3), (.0122, .0022), (.0106, .0030), (.0109, .0220, 2), (.0105, .0225)], at, rot, 22, k, B, cap=False); rib = (lambda p: V((p.x * (1 + .022 * math.cos(math.atan2(p.y, p.x) * 11)), p.y * (1 + .022 * math.cos(math.atan2(p.y, p.x) * 11)), p.z)) if .024 < p.z < .058 else p)
        lathe(a, 'enamel', [(.0104, .0220), (.0104, .0575, 2), (.0096, .0608, 2), (.0070, .0600, 2), (0, .0575)], at, rot, 44 if a.lod == 0 else 20, k, t, shape=rib, cap=False); a.cyl('enamel', .0032, .0003, P(0, 0, -.0001), k=0, seg=12, tint=(.60, .48, .28), rot=rot)
        [a.box('enamel', (.0088, .0010, .0010), P(math.cos(q) * .0046, math.sin(q) * .0046, .0596), (V((0, 0, 0)) and rot) or (Euler(rot).to_matrix() @ Euler((0, 0, q)).to_matrix()).to_euler(), k=0, bev=0, tint=tuple(c * .4 for c in t)) for q in [i / 6 * 2 * pi for i in range(6)]]
    R = (.50, .035, .025)
    for i in range(3): shell((-.030 + i * .0285, .014, 0), (0, 0, i * .4), R)
    shell((-.044, -.016, .0122), (pi / 2, 0, 1.30), R); shell((.052, -.012, .0122), (pi / 2, 0, -.55), R, 1)

# ------------------------------------------------------------------ food and water
def it_rawMeat(a):
    """Thick raw steak: deep red with veins, a rim of white fat and the cut bone inside."""
    O = [(-.110, .010), (-.085, .066), (-.020, .084), (.050, .076), (.105, .036), (.112, -.022), (.070, -.066), (.005, -.058), (-.045, -.078), (-.098, -.050)]; red = lambda p: 1 + .22 * noise.noise(p * 26) + (1.1 if abs(noise.noise(p * 17 + V((3, 1, 0)))) < .035 else 0)
    sweep(a, 'enamel', [(x * .965, y * .955, .021 + .002 * math.sin(i * 2.1)) for i, (x, y) in enumerate(O)], lambda t: .0165 + .0045 * math.sin(t * 2 * pi * 3), 2, 10, 5, (.80, .68, .52), closed=True, flat=1.15, up=(0, 0, 1)); pelt(a, 'enamel', [(x * .97, y * .96) for x, y in O], .046, (0, 0, -.001), soft=.012, wr=.002, wf=13, grid=.0085, n=4, tint=(.34, .036, .030), colour=red, seed=3)
    lathe(a, 'enamel', [(.010, 0), (.017, 0, 3), (.0185, .003, 2), (.0185, .007), (.012, .008, 3), (.010, .004)], (-.052, .018, .0405), (0, 0, 0), 18, k=2, tint=(.86, .80, .66), cap=False); a.cyl('enamel', .0115, .003, (-.052, .018, .0465), k=1, seg=12, tint=(.36, .09, .06)); pelt(a, 'enamel', [(-.034, .012), (.020, .004), (.062, .018), (.060, .026), (.018, .014), (-.036, .024)], .006, (0, 0, .0415), k=1, soft=.004, wr=.003, wf=20, grid=.012, n=3, tint=(.84, .76, .62))
def it_cookedFish(a):
    """Golden trout on a dark round-cornered board, tail over the rim, lemon and a sprig beside it."""
    pelt(a, 'wood', [(-.165, -.100), (.165, -.100), (.180, -.080), (.180, .080), (.165, .100), (-.165, .100), (-.180, .080), (-.180, -.080)], .018, soft=.005, grid=.05, n=1, round_=False, tint=(.36, .24, .16)); fish(a, .335, 1., (.62, .27, .055), (.98, .60, .20), z=.018, x=.012, y=.016, cooked=True); [sweep(a, 'enamel', [(x + .012, .052, .034), (x + .004, .034, .0498), (x - .004, .012, .0530), (x - .014, -.012, .036)], .0024, 1, 5, 3, (.13, .050, .014)) for x in (-.045, -.012, .021, .054)]
    for i, (x, y, r) in enumerate(((-.110, -.064, .3), (-.066, -.074, -.4))): a.cyl('enamel', .024, .006, (x, y, .022 + i * .004), k=1, seg=20, tint=(.86, .60, .06), rot=(.10 * i, .12, 0)); a.cyl('enamel', .0205, .0066, (x, y, .022 + i * .004), k=1, seg=18, tint=(.90, .80, .38), rot=(.10 * i, .12, 0)); [a.box('enamel', (.019, .0014, .0010), (x + math.cos(t) * .010, y + math.sin(t) * .010, .0258 + i * .004), (.10 * i, .12, t), k=0, bev=0, tint=(.98, .92, .66)) for t in [j / 7 * 2 * pi for j in range(7)]]
    sweep(a, 'enamel', [(.030, -.076, .021), (.080, -.066, .025), (.130, -.074, .022)], .0020, 1, 5, 3, (.10, .20, .05)); [leaf(a, (.035 + i * .012, -.074 + .006 * math.sin(i), .023), .024, .010, (.9 if i % 2 else -.9), (.36, .66, .20), k=1, bend=0) for i in range(8)]
def it_cannedFood(a):
    """Dented tin of beans, lid bent up: beans in sauce are seen from above."""
    r, h = .041, .100; dent = lambda p: V((p.x * (1 - .22 * math.exp(-((p.z - .045) / .016) ** 2) * max(0, math.cos(math.atan2(p.y, p.x) + .75)) ** 6), p.y * (1 - .22 * math.exp(-((p.z - .045) / .016) ** 2) * max(0, math.cos(math.atan2(p.y, p.x) + .75)) ** 6), p.z))
    lathe(a, 'steel', [(r * .96, 0), (r * 1.04, .001, 3), (r * 1.04, .005, 2), (r, .008)] + [(r, .014 + i * .008) for i in range(1, 9)] + [(r, h - .010), (r * 1.04, h - .006, 2), (r * 1.04, h, 2), (r * .95, h, 3), (r * .94, h * .70)], seg=32, tint=1.1, cap=False, shape=dent); a.cyl('steel', r * .96, .002, (0, 0, .001), k=1, seg=20, tint=.6)
    lathe(a, 'enamel', [(r * 1.012, .014)] + [(r * 1.012, .014 + i * .008) for i in range(1, 9)] + [(r * 1.012, h - .016)], seg=32, tint=(.48, .085, .045), cap=False, shape=dent, colour=lambda p: (1.75, 8.6, 13.) if .034 < p.z < .063 else 1)
    a.cyl('enamel', r * .94, .003, (0, 0, h - .010), seg=22, tint=(.34, .075, .020)); [a.blob('enamel', (.0185, .0115, .0105), (math.cos(i * 2.4) * .0083 * math.sqrt(i), math.sin(i * 2.4) * .0083 * math.sqrt(i), h - .006 + .0025 * math.sin(i * 5)), (.3 * math.sin(i * 3), .3 * math.cos(i * 2), i * 1.7), k=1 if i < 14 else 0, sub=2, sq=0, tint=(.62 + .1 * math.sin(i * 3), .24, .075)) for i in range(17)]
    M = Euler((1.05, 0, .35)); c = V((0, r * 1.02, h + .002)); c = Matrix.Rotation(.35, 3, 'Z') @ c; e = M.to_matrix(); d = c + e @ V((0, -r * .96, 0)) * -1; disc(a, 'steel', lambda t: r * .95 * (1 + .012 * math.sin(t * 30)), .001, .0014, d, M, 60, 2, 1.35); [ring(a, 'steel', r * q, d + e @ V((0, 0, -.001)), .0011, 26, 5, 0, 1.0, M) for q in (.80, .55)]
    a.blob('steel', (.012, .012, .004), d + e @ V((0, .020, .002)), M, k=0, sub=2, sq=.2, tint=.9); a.box('steel', (.014, .010, .0016), c, (-.55, 0, .35), k=1, bev=0, tint=1.2)
HIDE = (.92, .56, .32)
def waterskin(a, full):
    """Water bag of tanned leather with a seam, wooden plug and shoulder strap. Full it stands round; empty it lies flat, creased, the plug out."""
    if full:
        prof = [(0, .0), (.046, .002, 2), (.078, .022, 2), (.092, .062, 2), (.086, .108, 2), (.062, .150, 2), (.034, .178, 2), (.022, .196, 2), (.021, .214, 2), (.027, .222, 3), (.021, .224)]
        lathe(a, 'leather', prof, (0, 0, 0), seg=32, tint=HIDE, cap=False, shape=lambda p: V((p.x * (1 + .05 * noise.noise(p * 13)), p.y * (.74 if p.z < .15 else .74 + .26 * min(1, (p.z - .15) / .04)) * (1 + .05 * noise.noise(p * 13 + V((4, 0, 0)))), p.z)), colour=lambda p: (1 + .16 * noise.noise(p * 12)) * (.60 if p.z > .182 else 1))
        side = [(.0, .001), (.050, .004), (.083, .024), (.097, .062), (.090, .108), (.066, .150), (.037, .178)]; [sweep(a, 'leather', [(s * x, 0, z) for x, z in side], .0046, 1, 6, 4, (.42, .24, .13), flat=.7) for s in (-1, 1)]; [a.box('canvas', (.0030, .013, .0022), (s * x * 1.022, 0, z), (0, s * .5, 0), k=0, bev=0, tint=(.86, .74, .50)) for s in (-1, 1) for x, z in [(V((*p, 0)).lerp(V((*q, 0)), u)).xy for p, q in zip(side[1:], side[2:]) for u in (.2, .5, .8)]]
        rope(a, [(math.cos(i * .7) * .0245, math.sin(i * .7) * .0245, .188 + i * .00055) for i in range(28)], .0032, 1, TWINE, n=1, twist=.018); lathe(a, 'wood', [(.018, .210), (.019, .230, 2), (.025, .233, 2), (.026, .250, 2), (.019, .256)], seg=16, tint=(1.5, 1.14, .76))
        sweep(a, 'leather', [(-.088, 0, .100), (-.112, .020, .138), (-.100, .044, .190), (-.045, .054, .236), (.045, .054, .236), (.100, .044, .190), (.112, .020, .138), (.088, 0, .100)], .0100, 1, 7, 4, (.46, .27, .15), flat=.28); [ring(a, 'steel', .0105, (s * .092, 0, .098), .0027, 14, 6, 1, (1.3, .86, .32), (0, pi / 2, .0)) for s in (-1, 1)]
        pelt(a, 'enamel', [(0, .020), (.013, .001), (.012, -.011), (0, -.017), (-.012, -.011), (-.013, .001)], .003, (0, -.0665, .078), (pi / 2 + .02, 0, 0), k=1, soft=.003, grid=.01, n=3, tint=(.11, .28, .40)); return
    P = [(-.010, .118), (-.022, .092), (-.060, .062), (-.090, .012), (-.086, -.050), (-.050, -.084), (.012, -.090), (.066, -.078), (.094, -.030), (.080, .030), (.044, .068), (.020, .096), (.024, .120)]
    pelt(a, 'leather', P, .020, soft=.030, wr=.022, wf=15, grid=.010, n=3, tint=tuple(c * .82 for c in HIDE), seed=6, relief=lambda x, y: -.007 * max(0, math.sin(x * 58 + y * 34 + 2 * math.sin(y * 30))) ** 2, colour=lambda p: 1 + .22 * noise.noise(p * 16)); sweep(a, 'leather', [(x * 1.01, y * 1.01, .007) for x, y in P[1:-1]], .0046, 1, 6, 3, (.42, .24, .13), flat=.7)
    sweep(a, 'leather', [(.006, .104, .010), (.010, .126, .011), (.024, .150, .010)], .0185, 1, 10, 3, (.52, .30, .17), flat=.55); ring(a, 'leather', .0165, (.026, .153, .010), .0042, 16, 6, 1, (.46, .27, .15), (pi / 2, 0, -.5)); a.cyl('leather', .0130, .002, (.0262, .1535, .010), k=1, seg=12, tint=.05, rot=(pi / 2, 0, -.5)); rope(a, [(.008 + math.cos(i * .7) * .0205, .116 + i * .0005, .011 + math.sin(i * .7) * .0125) for i in range(24)], .0030, 1, TWINE, n=1, twist=.018)
    rope(a, [(.020, .118, .020), (.060, .128, .006), (.085, .105, .004), (.105, .092, .008)], .0026, 1, TWINE, n=3, twist=.016); lathe(a, 'wood', [(0, 0), (.016, 0), (.0185, .020, 2), (.0245, .023, 2), (.0255, .040, 2), (.018, .046), (0, .046)], (.108, .076, .0245), (pi / 2 - .15, 0, .5), 16, k=2, tint=(1.5, 1.14, .76), cap=False)
    sweep(a, 'leather', [(-.088, .010, .006), (-.128, .040, .004), (-.138, -.030, .004), (-.105, -.098, .004), (-.020, -.124, .004), (.062, -.110, .004), (.098, -.040, .006)], .0100, 1, 7, 4, (.46, .27, .15), flat=.25); [ring(a, 'steel', .0105, p, .0027, 14, 6, 1, (1.3, .86, .32), (.3, 0, 0)) for p in ((-.092, .008, .010), (.097, -.034, .010))]
def it_canteen(a): waterskin(a, True)
def it_emptyCanteen(a): waterskin(a, False)

# ------------------------------------------------------------------ clothing
def it_clothHeadwrap(a):
    """Long scarf wound round a head: bands over the crown, an open slit for the eyes, folds at the neck and a loose end."""
    C = (.92, .82, .60); RX, RY = .098, .122; prof = lambda z: math.sqrt(max(.02, 1 - (max(0, z - .150) / .118) ** 2)) * (1 - .16 * max(0, (.10 - z) / .10))
    lathe(a, 'canvas', [(.80, .012), (.86, .05, 2), (.94, .10, 2), (.93, .16, 2), (.80, .205, 2), (.54, .240, 2), (.22, .256, 2), (0, .258)], seg=26, k=2, tint=(.030, .027, .024), shape=lambda p: V((p.x * RX, p.y * RY, p.z)), cap=False)
    def band(z, w, tilt, lean=0., s=1., gap=False, k=1, tint=1., seed=0):
        N = 22; P = []
        for i in range(N):
            t = i / N * 2 * pi; zz = z + math.sin(t) * tilt + math.cos(t) * lean; q = prof(zz) * s * (1 + .022 * math.sin(t * 5 + seed)); P.append((math.cos(t) * RX * q, math.sin(t) * RY * q, zz + .003 * math.sin(t * 7 + seed)))
        sweep(a, 'canvas', P, w, k, 9, 2, tuple(c * tint for c in C), closed=True, flat=.42, up=(1, 0, 0), noi=.30)
    # sin(t) = -1 is the face: bands above it tilt up, bands below it dip
    for i, (z, w, tl, ln, s, t) in enumerate(((.206, .024, -.014, .010, 1.02, 1.0), (.190, .025, -.004, -.016, 1.045, 1.07), (.222, .022, -.004, .016, .98, .94), (.236, .020, .006, -.012, .96, 1.05), (.084, .026, .022, .010, 1.05, 1.0), (.066, .027, .012, -.014, 1.08, .93), (.044, .028, .004, .010, 1.07, 1.06), (.024, .024, -.002, -.006, 1.10, .96))): band(z, w, tl, ln, s, k=2 if i in (0, 1, 4, 6) else 1, tint=t, seed=i * 1.7)
    for i in range(7): t = pi * (i / 6 * 1.16 - .08); sweep(a, 'canvas', [(math.cos(t) * RX * prof(z) * 1.03, math.sin(t) * RY * prof(z) * 1.03, z) for z in (.030, .080, .130, .180, .215)], .030, 2 if i % 2 == 0 else 1, 7, 2, tuple(c * (.95 + .08 * (i % 2)) for c in C), flat=.40, up=(math.cos(t), math.sin(t), 0), noi=.2)
    lathe(a, 'canvas', [(.90, .225), (.62, .252, 2), (.25, .268, 2), (0, .270)], seg=22, tint=tuple(c * .98 for c in C), shape=lambda p: V((p.x * RX * (1 + .05 * noise.noise(p * 9)), p.y * RY, p.z + .004 * math.sin(p.x * 14 + p.y * 9))), cap=False)
    pelt(a, 'canvas', [(-.024, .010), (.026, .012), (.034, -.050), (.040, -.112), (.004, -.118), (-.030, -.108), (-.028, -.050)], .008, (.080, -.082, .100), (pi / 2 - .32, -.10, .62), k=2, soft=.006, wr=.010, wf=22, grid=.012, n=3, tint=C, seed=4); [sweep(a, 'canvas', [(.086 + i * .010, -.094 + i * .008, .012), (.088 + i * .010, -.097 + i * .008, -.004)], .0016, 0, 4, 1, C) for i in range(4)]
    [stitches(a, [(math.cos(t) * RX * 1.08, math.sin(t) * RY * 1.08, .194 - .004 * math.sin(t)) for t in [-pi / 2 - .9 + j * .3 for j in range(7)]], .012, .008, .0012, (.42, .16, .09), z=.002) for _ in (0,)]

# ------------------------------------------------------------------ in the hand and output
HELD16 = {'docksideCleaver': ('knife',), 'rawMeat': ('palm', .66, 1.2, -.040), 'cannedFood': ('palm', .86, 2.7, -.036), 'canteen': ('canteen', .74), 'emptyCanteen': ('palm', .62, .5, -.040), 'clothHeadwrap': ('carry', .10)}
def it_arrowShaft(a): one_arrow(a, 0, .026, 0, (.46, .10, .06), 2, .2)  # the single arrow in flight; not an item
NEW16 = [(k[3:], v) for k, v in list(globals().items()) if k.startswith('it_') and v.__code__.co_filename.endswith('build_items_v16.py')]
def write16(name, only=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, (n, fn) in enumerate(NEW16):
        if only and n not in only: continue
        for lod in range(3): a = Asset(n, lod, 1600 + i); fn(a); ground(a); a.finish()
    save(name)
for g in (argv[1] if len(argv) > 1 else 'items_v16,held_v16').split(','):
    ONLY = argv[2].split(',') if len(argv) > 2 and argv[2] else None
    if g == 'items_v16': write16(g, ONLY)
    elif g == 'held_v16': HELD = HELD16; write_held(g, ONLY)
