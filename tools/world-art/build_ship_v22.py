# Tideland world art (v0.22): the coastal freighter "Tidal Star" that calls off the island. Original, procedural; no external sources, no brands.
# blender -b --factory-startup -P tools/world-art/build_ship_v22.py -- <outDir>     writes site_23.glb and adds kind 23 to <outDir>/sites.json
# Same conventions and helpers as build_outpost_v22.py. The bow is -y, z = 0 is the water line, the main deck lies at 4.4, forecastle 6.8, house decks 7.2 and 10.0.
# Anchors: crate0-6 = loot, safe = the chest with a clock, tower0-7 = guards, stall0-1 = foot of the gangways, note = middle of the bridge.
import os
HERE6 = os.path.dirname(os.path.abspath(__file__)); post = open(os.path.join(HERE6, 'build_outpost_v22.py')).read(); exec(compile(post.split('def site22(a)')[0].replace('os.path.dirname(os.path.abspath(__file__))', 'HERE6'), 'build_outpost_v22', 'exec'))
HULL, BAND, RED, WHITE, DECK = (.20, .27, .32), (1.05, .42, .12), (.50, .13, .09), (1.05, 1.03, .96), (.42, .30, .24)
B, STERN, BOW, MAIN, FORE = 7.2, 45., -45., 4.4, 6.8
def half(u, z):
    """Half width at `u` 0 bow .. 1 stern: a full middle, a sharp foot that flares towards the deck, a tucked stern."""
    fine = .52 + .48 * min(1, max(0, (z + 4) / 9)); t = min(1, u / (.30 - .08 * fine)); bow = (1 - (1 - t) ** 2.1) * (fine if t < 1 else 1) + (1 - (fine if t < 1 else 1)) * (t ** 3); aft = 1 - max(0, (u - .86) / .14) ** 2 * (.16 + .34 * max(0, (1 - z) / 5)); return B * max(.012, min(1, bow)) * aft
def line(u, z): return V((half(u, z), BOW + (4.4 - z) * .42 + (STERN - BOW - (4.4 - z) * .42) * u, z))
def shell(a, z0, z1, tint, slot='enamel', u0=0., u1=1., push=0., k=2, inside=False):
    n = max(3, int([46, 20, 9][a.lod] * (u1 - u0))); b = bmesh.new()
    for s in (-1, 1):
        for i in range(n):
            U = [u0 + (u1 - u0) * ((i + j) / n) ** 1.25 for j in (0, 1)]; q = [line(U[0], z0), line(U[1], z0), line(U[1], z1), line(U[0], z1)]; vs = [b.verts.new(((p.x + push) * s, p.y, p.z)) for p in q]; vs = vs if (s > 0) != inside else vs[::-1]; b.faces.new(vs)
    if u1 == 1.: q = [line(1, z0), line(1, z1)]; vs = [b.verts.new(p) for p in ((q[0].x, STERN, z0), (-q[0].x, STERN, z0), (-q[1].x, STERN, z1), (q[1].x, STERN, z1))]; b.faces.new(vs if not inside else vs[::-1])
    a._put(slot, b, Matrix(), tint, '')
def deck(a, z, u0, u1, tint, inset=.0):
    n = [40, 18, 8][a.lod]; b = bmesh.new(); r = [line(u0 + (u1 - u0) * (i / n) ** 1.25, z) for i in range(n + 1)]
    for p, q in zip(r, r[1:]): b.faces.new([b.verts.new(c) for c in ((-p.x + inset, p.y, z), (p.x - inset, p.y, z), (q.x - inset, q.y, z), (-q.x + inset, q.y, z))])
    a._put('steel', b, Matrix(), tint, '')
def u_at(y, z): return (y - (BOW + (4.4 - z) * .42)) / (STERN - (BOW + (4.4 - z) * .42))
def rail(a, pts, h=1.05, hit=True):
    """Railing over a line of points at deck height."""
    for p, q in zip(pts, pts[1:]):
        p, q = V(p), V(q); d = q - p; L = d.length; n = max(1, round(L / 1.6))
        [a.tube('enamel', [p + V((0, 0, h * f)), q + V((0, 0, h * f))], .022 if f == 1 else .014, k=2 if f == 1 else 1, seg=5, tint=WHITE) for f in (1, .66, .33)]
        [a.tube('enamel', [p + d * i / n, p + d * i / n + V((0, 0, h))], .020, k=1, seg=5, tint=WHITE) for i in range(n + 1)]
        if hit: solid(a, (L, .08, h), (*((p + q) / 2).xy, (p.z + q.z) / 2 + h / 2), (0, 0, math.atan2(d.y, d.x)))
def flight(a, x, y0, z0, y1, z1, w=1.2, rails=(-1, 1)):
    """Steel stairs along y; one slanting solid carries the feet."""
    d = V((0, y1 - y0, z1 - z0)); n = max(2, round((z1 - z0) / .21)); ang = math.atan2(d.z, abs(d.y)) * (1 if y1 > y0 else -1)
    if a.lod == 2: a.box('steel', (w, d.length, .12), (x, (y0 + y1) / 2, (z0 + z1) / 2), (ang, 0, 0), tint=.8, bev=0)
    else: [a.box('steel', (w - .06, .27, .035), (x, y0 + d.y * (i + .5) / n, z0 + d.z * (i + 1) / n - .02), tint=1.0, k=1, bev=0) for i in range(n)]
    [beam(a, 'enamel', (x + s * w / 2, y0, z0 - .06), (x + s * w / 2, y1, z1 - .06), .05, .24, tint=WHITE) for s in (-1, 1)]; solid(a, (w, d.length + .15, .16), (x, (y0 + y1) / 2, (z0 + z1) / 2 - .08), (ang, 0, 0))
    for s in rails: [a.tube('enamel', [(x + s * w / 2, y0, z0 + h), (x + s * w / 2, y1, z1 + h)], .022, k=1, seg=5, tint=WHITE) for h in (1.0, .55)]; [a.tube('enamel', [(x + s * w / 2, y0 + d.y * i / 4, z0 + d.z * i / 4), (x + s * w / 2, y0 + d.y * i / 4, z0 + d.z * i / 4 + 1.0)], .02, k=1, seg=5, tint=WHITE) for i in range(5)]; solid(a, (.06, d.length, 1.0), (x + s * w / 2, (y0 + y1) / 2, (z0 + z1) / 2 + .5), (ang, 0, 0))
PAINT = [tuple(min(1.9, c * 1.75) for c in p) for p in [(.62, .16, .10), (.16, .36, .52), (.92, .52, .14), (.22, .42, .30), (.55, .56, .54), (.74, .66, .44), (.30, .34, .42)]]
def box(a, x, y, z, tint, hit=True):
    """A shipping container lying along y: ribbed sides, corner castings, two doors with bars towards the stern."""
    W, L, H = 2.14, 4.7, 2.3; a.box('sheet' if a.lod < 2 else 'enamel', (W - .08, L - .08, H - .08), (x, y, z + H / 2), tint=tint, bev=0)
    if hit: solid(a, (W, L, H), (x, y, z + H / 2))
    for s in (-1, 1):
        [a.box('enamel', (.06, L, .12), (x + s * (W / 2 - .03), y, z + h), k=1, tint=tuple(c * .8 for c in tint), bev=0) for h in (.06, H - .06)]; [a.box('enamel', (.09, .09, H), (x + s * (W / 2 - .045), y + t * (L / 2 - .045), z + H / 2), k=1, tint=tuple(c * .8 for c in tint), bev=0) for t in (-1, 1)]
        [a.box('sheet', (.05, .17, H - .26), (x + s * (W / 2 - .045), y - L / 2 + .32 + i * .34, z + H / 2), k=1 if i % 2 else 0, tint=tint, bev=0) for i in range(13)]
        a.box('sheet', (W / 2 - .06, .05, H - .2), (x + s * W / 4, y + L / 2 - .03, z + H / 2), k=1, tint=tint, bev=0); [a.tube('steel', [(x + s * u, y + L / 2 + .02, z + .15), (x + s * u, y + L / 2 + .02, z + H - .15)], .018, k=0, seg=5, tint=1.) for u in (.22, .8)]
def crane(a, y, turn):
    """Deck crane: pedestal, slewing cab and a lattice jib resting over the hatch."""
    a.cyl('enamel', .85, 7.4, (0, y, MAIN + 3.7), seg=20, r2=.72, tint=BAND); solid(a, (1.5, 1.5, 7.4), (0, y, MAIN + 3.7)); a.box('enamel', (2.0, 2.3, 1.9), (0, y, MAIN + 8.3), tint=WHITE, bev=.08); a.box('glass', (1.5, .05, .8), (0, y + turn * 1.16, MAIN + 8.5), k=1, bev=0, tint=.7); a.box('steel', (2.3, 2.6, .14), (0, y, MAIN + 7.35), k=1, tint=.8)
    P, Q = V((0, y + turn * 1.0, MAIN + 8.0)), V((0, y + turn * 13.4, MAIN + 10.6)); lattice(a, P, Q, .9, .5, [9, 5, 1][a.lod], leg=.08, slot='steel', tint=1.1, hit=False); a.tube('steel', [V((0, y, MAIN + 11.2)), Q], .022, k=1, seg=4); beam(a, 'enamel', (0, y, MAIN + 9.2), (0, y, MAIN + 11.3), .22, tint=BAND); a.tube('steel', [Q, Q - V((0, 0, 3.2))], .02, k=1, seg=4); a.blob('rust', (.26, .26, .4), Q - V((0, 0, 3.4)), k=1, sub=2)
def vent(a, x, y, z, h=1.5): a.cyl('enamel', .22, h, (x, y, z + h / 2), k=1, seg=12, tint=WHITE); a.blob('enamel', (.62, .62, .5), (x, y, z + h), k=1, sub=2, tint=WHITE); solid(a, (.5, .5, h), (x, y, z + h / 2))
def bollards(a, x, y, z): [a.cyl('steel', .15, .5, (x, y + s * .35, z + .25), k=1, seg=12, tint=.5) for s in (-1, 1)]; a.box('steel', (.5, 1.2, .06), (x, y, z + .03), k=1, tint=.5)
def flood(a, x, y, z, yaw):
    a.box('enamel', (.5, .22, .34), (x, y, z), (.5, 0, yaw), k=1, tint=.7, bev=.02); a.box('glow', (.42, .02, .26), V((x, y, z)) + Euler((.5, 0, yaw)).to_matrix() @ V((0, -.125, 0)), (.5, 0, yaw), k=2, bev=0)
def site23(a):
    # hull: red below the water line, dark grey above, an orange belt under the deck; bulwark round the bow and the stern
    shell(a, -4., -1.8, RED); shell(a, -1.8, .25, RED); shell(a, .25, .42, WHITE, push=.004); shell(a, .42, 2.2, HULL); shell(a, 2.2, 3.5, HULL); shell(a, 3.5, 4.02, BAND, push=.012); shell(a, 4.02, MAIN + .02, HULL); f = u_at(-31.5, 5.6); shell(a, MAIN, FORE + .02, HULL, u1=f); shell(a, FORE, FORE + .95, HULL, u1=f); shell(a, FORE, FORE + .95, WHITE, u1=f, push=-.07, k=1, inside=True)
    deck(a, MAIN, u_at(-32, MAIN), 1., DECK); deck(a, FORE, 0., f, DECK); a.box('enamel', (2 * half(f, 5.6), .10, FORE - MAIN), (0, -31.5, (FORE + MAIN) / 2), tint=WHITE, bev=0); shell(a, FORE + .93, FORE + 1.0, WHITE, u1=f, push=.03, k=1)
    solid(a, (2 * B - .1, 74., 8.4), (0, 8., .2)); y = -29.
    for i in range(5): y1 = y - 2.9; w = half(max(.02, u_at((y + y1) / 2, 2.)), 4.); solid(a, (2 * w, 2.9, FORE + 4 if i else 8.4), (0, (y + y1) / 2, (FORE - 4) / 2 if i else .2)); y = y1 if i else -31.5
    # rails: gaps at the gangways; the bow has its bulwark
    side = lambda s, ya, yb: [(s * (half(u_at(q, MAIN), MAIN) - .10), q, MAIN) for q in [ya + (yb - ya) * i / max(1, round(abs(yb - ya) / 9)) for i in range(max(1, round(abs(yb - ya) / 9)) + 1)]]
    for s in (-1, 1): rail(a, side(s, -31.4, 3.9)); rail(a, side(s, 5.7, 44.8))
    rail(a, [(-half(1, MAIN) + .1, 44.85, MAIN), (half(1, MAIN) - .1, 44.85, MAIN)]); pts = [(half(u, FORE), line(u, FORE).y) for u in (.02, .06, .12, .19, f)]
    for s in (-1, 1): [solid(a, ((V(q) - V(p)).length, .12, 1.0), (s * (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, FORE + .5), (0, 0, s * math.atan2(q[1] - p[1], q[0] - p[0]) if s > 0 else -math.atan2(q[1] - p[1], q[0] - p[0]))) for p, q in zip(pts, pts[1:])]
    rail(a, [(-half(f, 6) + .2, -31.6, FORE), (-3.7, -31.6, FORE)]); rail(a, [(-2.3, -31.6, FORE), (2.3, -31.6, FORE)]); rail(a, [(3.7, -31.6, FORE), (half(f, 6) - .2, -31.6, FORE)]); [flight(a, s * 3.0, -27.9, MAIN, -31.5, FORE) for s in (-1, 1)]
    # gangways out of the water on both sides
    for s in (-1, 1):
        x = s * (B + .86); flight(a, x, 14.6, -1.5, 5.7, MAIN, 1.2, ()); at = lambda y: -1.5 + (14.6 - y) / 8.9 * (MAIN + 1.5)
        for q0, q1 in ((14.6, 9.3), (7.4, 5.7)):   # the gap is where the plate of the Harbor pier (build_harbor_v22.py) meets the stairs
            [a.tube('enamel', [(x + s * .6, q0, at(q0) + h), (x + s * .6, q1, at(q1) + h)], .022, k=1, seg=5, tint=WHITE) for h in (1.0, .55)]; [a.tube('enamel', [(x + s * .6, q, at(q)), (x + s * .6, q, at(q) + 1.0)], .02, k=1, seg=5, tint=WHITE) for q in (q0, (q0 + q1) / 2, q1)]; solid(a, (.06, math.hypot(q1 - q0, at(q1) - at(q0)), 1.0), (x + s * .6, (q0 + q1) / 2, (at(q0) + at(q1)) / 2 + .5), (-math.atan2(at(q1) - at(q0), q0 - q1), 0, 0))
        a.box('steel', (1.5, 1.9, .10), (s * (B + .72), 4.8, MAIN - .05), tint=.8, bev=0); solid(a, (1.7, 1.9, .16), (s * (B + .68), 4.8, MAIN - .08)); rail(a, [(s * (B + 1.44), 5.7, MAIN), (s * (B + 1.44), 3.9, MAIN), (s * (B - .05), 3.9, MAIN)]); place(a, f'stall{(s + 1) // 2}', x, 13.2, pi, -.5); [beam(a, 'steel', (s * (B - .2), q, z), (x, q, z), .08, k=1, tint=.6) for q, z in ((11.4, .5), (8.2, 2.6))]
    # two hatches with stacked containers; the aisles beside them and the cross aisle stay free
    r = random.Random(23); n = 0
    for h, (y0, rows) in enumerate(((-26.3, 4), (6.9, 3))):
        L = rows * 4.86; a.box('steel', (9.2, L + .3, .9), (0, y0 + L / 2, MAIN + .45), tint=(.62, .60, .55), bev=.03); solid(a, (9.2, L + .3, .9), (0, y0 + L / 2, MAIN + .45)); [a.box('enamel', (.05, L, .14), (s * 4.62, y0 + L / 2, MAIN + .78), k=1, tint=BAND, bev=0) for s in (-1, 1)]
        for j in range(rows):
            for i in range(4):
                tall = [(2, 3, 3, 2), (3, 3, 2, 1), (2, 1, 2, 3), (1, 2, 2, 2)][j][i] if h == 0 else [(1, 2, 2, 1), (2, 3, 2, 2), (3, 3, 3, 3)][j][i]
                for t in range(tall): box(a, (i - 1.5) * 2.24, y0 + (j + .5) * 4.86, MAIN + .9 + t * 2.32, tuple(c * r.uniform(.85, 1.12) for c in PAINT[(n * 5 + t * 3 + j) % 7]), False); n += 1
                solid(a, (2.2, 4.8, tall * 2.32), ((i - 1.5) * 2.24, y0 + (j + .5) * 4.86, MAIN + .9 + tall * 1.16))
    crane(a, -5.4, -1); crane(a, 23.4, -1)
    # cross aisle: an open container, goods on pallets, drums
    container(a, 2.6, .9, MAIN, (0, 0, 0), (.74, .30, .12), True); crate(a, -4.4, -2.4, 1., .2, MAIN); crate(a, -3.3, -2.5, .8, -.1, MAIN); drum_at = [(-5.2, 3.0), (-4.5, 3.3), (-2.35, -2.7)]
    for x, y in drum_at: a.cyl('enamel', .29, .88, (x, y, MAIN + .44), seg=16, tint=(.24, .42, .56)); solid(a, (.52, .52, .88), (x, y, MAIN + .44))
    # house at the stern: two storeys, the bridge with its wings on top
    X = 4.7; a.box('enamel', (2 * X, 12., 2.74), (0, 35.5, MAIN + 1.37), tint=WHITE, bev=.04); solid(a, (2 * X, 12., 2.8), (0, 35.5, MAIN + 1.4)); a.box('enamel', (2 * X, 10., 2.74), (0, 35.5, 8.57), tint=WHITE, bev=.04); solid(a, (2 * X, 10., 2.8), (0, 35.5, 8.6))
    for z, y0, y1 in ((MAIN, 29.5, 41.5), (7.2, 30.5, 40.5)):
        for i in range(5): q = y0 + 1.4 + i * (y1 - y0 - 2.8) / 4; [(a.cyl('steel', .30, .05, (s * (X + .01), q, z + 1.65), rot=(0, pi / 2, 0), k=1, seg=16, tint=1.1), a.cyl('glass', .23, .06, (s * (X + .02), q, z + 1.65), rot=(0, pi / 2, 0), k=1, seg=16, tint=.7)) for s in (-1, 1)]
        for i in range(4): q = -3.3 + i * 2.2; a.box('glass', (1.1, .04, .7), (q, y0 - .01, z + 1.7), k=1, bev=0, tint=.7); a.box('steel', (1.24, .03, .84), (q, y0, z + 1.7), k=1, bev=0, tint=.9)
        a.box('steel', (.95, .06, 2.0), (-1.4 if z > 7 else 0, y1 + .01, z + 1.05), k=1, tint=(.35, .42, .40), bev=.02)
    def plate(z, x0, y0, x1, y1): a.box('steel', (x1 - x0, y1 - y0, .12), ((x0 + x1) / 2, (y0 + y1) / 2, z - .06), tint=DECK, bev=0); solid(a, (x1 - x0, y1 - y0, .14), ((x0 + x1) / 2, (y0 + y1) / 2, z - .07))
    plate(7.2, -6.9, 28.6, 5.1, 42.4); plate(7.2, 5.1, 34.6, 6.9, 42.4); flight(a, 6.0, 30.6, MAIN, 34.6, 7.2, 1.3, (1,)); rail(a, [(5.1, 34.5, 7.2), (5.1, 28.65, 7.2), (-6.85, 28.65, 7.2), (-6.85, 42.35, 7.2), (6.85, 42.35, 7.2), (6.85, 34.6, 7.2)])
    plate(10., -5.1, 29.6, 6.9, 41.4); plate(10., -6.9, 29.6, -5.1, 36.0); flight(a, -6.0, 40.0, 7.2, 36.0, 10., 1.3, (-1,)); rail(a, [(-5.1, 36.1, 10.), (-5.1, 41.35, 10.), (6.85, 41.35, 10.), (6.85, 29.65, 10.), (-6.85, 29.65, 10.), (-6.85, 36.0, 10.)]); [beam(a, 'enamel', (s * 6.8, y, za), (s * 6.8, y, zb), .10, k=1, tint=WHITE) for s in (-1, 1) for y, za, zb in ((29.8, MAIN, 7.1), (36.2, 7.2, 9.9), (42.2 if s > 0 else 41.9, MAIN, 7.1), (29.8, 7.2, 9.9))]
    # bridge: windows all round, doors to both wings
    Z = 10.; band = lambda L, m: [(.35 + i * (L - .5) / m, .35 + i * (L - .5) / m + (L - .5) / m - .16, 1.05, 2.05) for i in range(m)]
    wall(a, 'enamel', -4.3, 30.8, 4.3, 30.8, Z, 2.7, band(8.6, 6), t=.08, tint=1.05); wall(a, 'enamel', 4.3, 30.8, 4.3, 37.2, Z, 2.7, [(.35, 1.9, 1.05, 2.05), (2.4, 3.6, 0, 2.15), (4.1, 5.9, 1.05, 2.05)], t=.08, tint=1.05); wall(a, 'enamel', 4.3, 37.2, -4.3, 37.2, Z, 2.7, [(3.4, 5.2, 1.1, 2.0)], t=.08, tint=1.05); wall(a, 'enamel', -4.3, 37.2, -4.3, 30.8, Z, 2.7, [(.5, 2.3, 1.05, 2.05), (2.8, 4.0, 0, 2.15), (4.5, 6.05, 1.05, 2.05)], t=.08, tint=1.05)
    a.box('enamel', (9.4, 7.3, .16), (0, 34., Z + 2.78), tint=WHITE, bev=.04); solid(a, (9.4, 7.3, .16), (0, 34., Z + 2.78)); a.box('enamel', (9.44, 7.34, .10), (0, 34., Z + 2.66), k=1, tint=BAND, bev=0)
    a.box('enamel', (6.2, .8, .95), (0, 31.55, Z + .48), tint=(.40, .46, .44), bev=.03); solid(a, (6.2, .8, .95), (0, 31.55, Z + .48)); [a.box('glow', (.34, .012, .20), (-2.4 + i * .95, 31.97, Z + .70), k=1, bev=0) for i in range(6)]; [a.cyl('plastic', .02, .16, (-2.6 + i * .33, 31.6, Z + 1.02), k=0, seg=6) for i in range(16)]; a.cyl('steel', .08, 1.0, (0, 32.7, Z + .5), k=1, seg=10, tint=.6); a.tube('wood', [(.34 * math.cos(q * .5236), 32.72, Z + 1.05 + .34 * math.sin(q * .5236)) for q in range(13)], .025, k=1, seg=6); solid(a, (.6, .2, 1.3), (0, 32.7, Z + .65))
    a.box('planks', (1.9, .9, .08), (-2.9, 36.5, Z + .92), tint=.9); a.box('canvas', (1.4, .7, .01), (-2.9, 36.5, Z + .97), k=1, tint=(1.3, 1.25, 1.0), bev=0); [a.box('planks', (.07, .07, .9), (-2.9 + s * .85, 36.5 + t * .36, Z + .45), k=1) for s in (-1, 1) for t in (-1, 1)]; solid(a, (1.9, .9, .96), (-2.9, 36.5, Z + .48))
    a.box('steel', (1.0, .8, 1.1), (3.2, 36.5, Z + .57), tint=(.32, .36, .38), bev=.04); a.box('steel', (.84, .05, .94), (3.2, 36.08, Z + .57), tint=(.46, .50, .52), bev=.02); a.cyl('steel', .13, .07, (3.2, 36.03, Z + .66), rot=(pi / 2, 0, 0), k=1, seg=14, tint=1.2); a.box('glow', (.14, .02, .07), (3.2 + .27, 36.04, Z + .84), k=1, bev=0); solid(a, (1.0, .8, 1.1), (3.2, 36.5, Z + .57)); place(a, 'safe', 3.2, 35.5, pi, Z + .55); place(a, 'note', 0, 34.4, 0, Z)
    # funnel with the wave of the island, mast, radar, boat, rafts, horns
    a.box('enamel', (2.5, 2.6, 4.4), (0, 39.4, Z + 2.2), tint=BAND, bev=.18); a.box('enamel', (2.54, 2.64, .5), (0, 39.4, Z + 4.2), tint=(.12, .13, .14), bev=.1); solid(a, (2.5, 2.6, 4.4), (0, 39.4, Z + 2.2)); [wave(a, Matrix.Translation((s * 1.27, 39.4, Z + 2.5)) @ Matrix.Rotation(s * pi / 2, 4, 'Z'), .95) for s in (-1, 1)]; [a.cyl('rust', .24, .7, (s * .5, 39.4, Z + 4.7), k=1, seg=12, tint=.5) for s in (-1, 1)]
    a.tube('enamel', [(0, 35.8, Z + 2.8), (0, 35.8, Z + 9.2)], .13, seg=10, tint=WHITE); a.tube('enamel', [(-2., 35.8, Z + 6.4), (2., 35.8, Z + 6.4)], .06, k=1, seg=6, tint=WHITE); a.box('enamel', (2.6, .22, .26), (0, 35.4, Z + 5.1), (0, 0, .5), k=1, tint=WHITE, bev=.03); a.blob('glow', (.2, .2, .24), (0, 35.8, Z + 9.3), k=2, sub=2); [a.cyl('enamel', .10, .7, (s * .5, 33.2, Z + 3.1), rot=(pi / 2 - .1, 0, 0), k=1, seg=12, r2=.2, tint=BAND) for s in (-1, 1)]; dish(a, .6, .16, (2.9, 35.6, Z + 3.5), (.7, 0, .6), k=1)
    for s in (-1, 1): [a.cyl('enamel', .34, 1.1, (s * 7.3, 39.2 + i * 1.3 if s > 0 else 32.2 + i * 1.3, 7.62 if s > 0 else 7.62), rot=(pi / 2, 0, 0), k=1, seg=14, tint=WHITE) for i in range(2)]
    a.blob('enamel', (2.1, 5.6, 1.5), (-3.6, 43.2, MAIN + 2.0), (0, 0, pi / 2), k=2, sub=3, sq=.35, noi=.02, tint=BAND); [beam(a, 'enamel', (x, 43.2, MAIN), (x, 43.2, MAIN + 1.4), .14, k=1, tint=WHITE) for x in (-5.4, -1.8)]; solid(a, (5.4, 1.9, 2.6), (-3.6, 43.2, MAIN + 1.3))
    # forecastle: windlasses, anchors, mast, hawsers; vents, bollards and lamps
    for s in (-1, 1): a.cyl('steel', .42, .9, (s * 1.7, -36.2, FORE + .6), rot=(0, pi / 2, 0), seg=16, tint=.55); a.box('steel', (1.4, 1.0, .5), (s * 1.7, -36.2, FORE + .25), k=1, tint=.5); solid(a, (1.4, 1.1, 1.1), (s * 1.7, -36.2, FORE + .5)); p = line(u_at(-38.5, 3.), 3.); a.box('rust', (.16, .34, 1.7), (s * (p.x + .06), -38.5, 2.6), (0, s * -.25, 0), k=1, tint=.6); a.box('rust', (.18, 1.3, .3), (s * (p.x - .10), -38.5, 1.85), (0, s * -.25, 0), k=1, tint=.6); bollards(a, s * 4.2, -34.2, FORE); bollards(a, s * 6.2, 26.6, MAIN); vent(a, s * 6.55, -28.6 if s > 0 else 25.0, MAIN)
    a.tube('enamel', [(0, -33.4, FORE), (0, -33.4, FORE + 7.)], .14, seg=10, tint=BAND); solid(a, (.3, .3, 7.), (0, -33.4, FORE + 3.5)); a.blob('glow', (.2, .2, .24), (0, -33.4, FORE + 7.1), k=2, sub=2); a.tube('canvas', [(1.6 * math.cos(q * .7) * (.4 + q * .012) - 2.4, -33.6 + 1.0 * math.sin(q * .7) * (.4 + q * .012), FORE + .06 + (q % 9) * .012) for q in range(26)], .05, k=1, seg=5, tint=(1.1, .95, .65))
    for x, y, z, w in ((-.9, -33.4, FORE + 5.4, pi), (.9, -33.4, FORE + 5.4, pi), (-3.8, 30.3, Z + 3.1, 0), (3.8, 30.3, Z + 3.1, 0), (-4.0, 37.8, Z + 3.0, pi), (4.0, 37.8, Z + 3.0, pi), (-.8, -4.2, MAIN + 9.4, pi), (.8, 22.2, MAIN + 9.4, 0)): flood(a, x, y, z, w)
    # name on the bow and the stern is painted as a wave, not as letters
    [wave(a, Matrix.Translation((s * (half(u_at(-30.5, 5.4), 5.4) + .03), -30.0, 2.9)) @ Matrix.Rotation(s * (pi / 2 - .22), 4, 'Z'), 1.4) for s in (-1, 1)]; wave(a, Matrix.Translation((0, STERN + .03, 2.4)) @ Matrix.Rotation(pi, 4, 'Z'), 1.6)
    for i, (x, y, w, z) in enumerate(((-6.0, -30.2, .2, MAIN), (3.4, .9, -pi / 2, MAIN + .18), (-5.4, 1.2, .5, MAIN), (3.6, -34.6, 0, FORE), (3.9, 43.4, .4, MAIN), (-3.2, 41.6, pi, 7.2), (-3.2, 34.9, -pi / 2, Z))): place(a, f'crate{i}', x, y, w, z)
    for i, (x, y, z) in enumerate(((5.8, -14, MAIN), (-5.8, -10, MAIN), (0, -.6, MAIN), (0, -40., FORE), (5.8, 14, MAIN), (-5.8, 16, MAIN), (0, 29.55, 7.2), (5.6, 33, Z))): place(a, f'tower{i}', x, y, 0, z)

exec(compile(('KINDS = [int(k)' + tail).replace('range(8)', '[23]'), 'build_sites_tail', 'exec'))
