# Tideland world art (v0.22): three wrecks a diver can swim through: a broken coaster (25), a flying boat (26) and a tipped barge with its containers (27). Original, procedural; no external sources, no brands.
# blender -b --factory-startup -P tools/world-art/build_wrecks_v22.py -- <outDir>     writes site_25..27.glb and <outDir>/sites.json
# Same conventions and helpers as build_harbor_v22.py. z = 0 is the sand; the hulls reach below it. Anchor: safe = the sunken chest in the innermost room.
# Every room has two ways out of at least 1.2 x 1.5 m, one of them upwards or to the side of the hull.
import os
HERE8 = os.path.dirname(os.path.abspath(__file__)); exec(compile(open(os.path.join(HERE8, 'build_harbor_v22.py')).read().split('def gantry(a')[0].replace('os.path.dirname(os.path.abspath(__file__))', 'HERE8'), 'build_harbor_v22', 'exec'))
WEED = ((.20, .34, .16), (.26, .36, .12), (.16, .30, .20), (.34, .34, .14))
CORAL = ((1.25, .42, .34), (1.3, .74, .30), (.86, .42, .82), (1.2, 1.02, .62), (.52, .82, .58))
def hexa(a, slot, q, t, tint, inner=None, hit=True, k=2, half=None):
    """A plate over four corners (counter-clockwise from outside), `t` thick to the inside; its solid is one box."""
    q = [V(p) for p in q]; n = (q[2] - q[0]).cross(q[3] - q[1]).normalized(); c = sum(q, V((0, 0, 0))) / 4
    if not a.skip(k):
        for f, col in ((q, tint), ([p - n * t for p in reversed(q)], inner or tint)): b = bmesh.new(); b.faces.new([b.verts.new(p) for p in f]); a._put(slot, b, Matrix(), col, '')
        b = bmesh.new(); o = [b.verts.new(p) for p in q]; i = [b.verts.new(p - n * t) for p in q]; [b.faces.new((o[(j + 1) % 4], o[j], i[j], i[(j + 1) % 4])) for j in range(4)]; a._put('rust', b, Matrix(), .8, '')
    if hit and a.lod == 0:
        x = ((q[1] + q[2]) - (q[0] + q[3])) / 2; X = x.normalized(); Y = n.cross(X); y = ((q[3] + q[2]) - (q[0] + q[1])) / 2; R = Matrix((X, Y, n)).transposed(); solid(a, (x.length + .04, abs(y.dot(Y)) + .04, max(t, .14)), tuple(c - n * max(t, .14) / 2), tuple(R.to_euler()))
def skin(a, slot, P, ys, prof, open_=(), t=.07, tint=.8, inner=None, every=1):
    """Shell of a hull or a fuselage: `prof(y)` gives points (x, z) from one rim round the keel to the other; `open_` are (y0, y1, first, last) panels that are gone."""
    rows = [[V((x, y, z)) for x, z in prof(y)] for y in ys]
    for i in range(len(ys) - 1):
        for j in range(len(rows[0]) - 1):
            m = (ys[i] + ys[i + 1]) / 2
            if any(y0 <= m <= y1 and p <= j <= q for y0, y1, p, q in open_): continue
            s = a.r.uniform(.78, 1.12); q = [P(*rows[i][j]), P(*rows[i][j + 1]), P(*rows[i + 1][j + 1]), P(*rows[i + 1][j])]; col = tuple(c * s for c in tint); hexa(a, slot, q[::-1], t, col, inner)
def ribs(a, P, ys, prof, w=.12, tint=.6):
    for y in ys: p = [P(x * .965, y, z + .05) for x, z in prof(y)]; [beam(a, 'rust', p[i], p[i + 1], w, k=1, tint=tint) for i in range(len(p) - 1)]
def frame(a, x, y, z, rot): M = Matrix.Translation((x, y, z)) @ Euler(rot).to_matrix().to_4x4(); return M, M.to_3x3().to_euler(), lambda *v: M @ V(v)
def corals(a, spots, size=1.):
    """Branching, table and brain corals, sponges; `spots` are places on the wreck or on stones."""
    r = a.r
    for i, p in enumerate(spots):
        p = V(p); c = CORAL[r.randrange(5)]; s = size * r.uniform(.7, 1.3); kind = i % 4
        if kind == 0:
            for b in range([9, 5, 3][a.lod]): d = V((r.uniform(-.7, .7), r.uniform(-.7, .7), 1)) * .34 * s; q = p + d * .55; a.tube('stone', [p, q, q + d * .5 + V((r.uniform(-.1, .1), r.uniform(-.1, .1), .02)) * s], .032 * s, seg=[6, 4, 3][a.lod], tint=c)
        elif kind == 1: a.blob('stone', (.24 * s, .22 * s, .17 * s), p + V((0, 0, .06 * s)), sub=[3, 2, 1][a.lod], tint=c)
        elif kind == 2: a.cyl('stone', .05 * s, .2 * s, p + V((0, 0, .08 * s)), seg=8, k=1, tint=c); a.cyl('stone', .34 * s, .04 * s, p + V((0, 0, .2 * s)), seg=[14, 9, 6][a.lod], tint=c, r2=.38 * s)
        else: [a.cyl('stone', .055 * s, h, p + V((x * s, y * s, h / 2)), seg=[9, 6, 4][a.lod], r2=.075 * s, tint=c) for x, y, h in ((0, 0, .42 * s), (.12, .05, .3 * s), (-.07, .11, .24 * s))]
def kelp(a, n, rx, ry, cx=0., cy=0., high=(.7, 2.2)):
    for i in range([n, n // 2, n // 5][a.lod]):
        b = a.r.random() * 6.283; f = a.r.uniform(1., 1.35); x, y = cx + math.cos(b) * rx * f, cy + math.sin(b) * ry * f; h = a.r.uniform(*high); w = a.r.uniform(.05, .10) * [1, 1.5, 2.6][a.lod]; ph = a.r.random() * 6; t = bmesh.new(); L, R = [], []
        for j in range(7): v = j / 6; q = V((x + math.sin(v * 3.4 + ph) * .20 * v, y + v * .32, h * v - .08)); L.append(t.verts.new(q + V((-w * (1.05 - v), 0, 0)))); R.append(t.verts.new(q + V((w * (1.05 - v), .03, 0))))
        [t.faces.new((L[j], R[j], R[j + 1], L[j + 1])) for j in range(6)]; u = t.copy(); [f.normal_flip() for f in u.faces]; a._put('canvas', t, Matrix(), WEED[i % 4], ''); a._put('canvas', u, Matrix(), WEED[i % 4], '')
def drift(a, pts, h=.5, w=1.6):
    """Sand and shell grit washed up against a hull, along a line on the bed."""
    for p, q in zip(pts, pts[1:]):
        p, q = V((*p, 0)), V((*q, 0)); d = q - p; n = max(2, round(d.length / 1.1))
        for i in range(n): c = p + d * (i + .5) / n; s = a.r.uniform(.75, 1.25); a.blob('gravel', (w * s, d.length / n * 2.3, h * s * .8), c + V((0, 0, -.12)), (0, 0, math.atan2(d.y, d.x) - pi / 2), sub=[3, 2, 1][a.lod], tint=(1.35, 1.18, .86))
def weed(a, P, boxes, n, size=.10): leaves(a, [(P(a.r.uniform(x0, x1), a.r.uniform(y0, y1), z), (0, 0, 1)) for x0, x1, y0, y1, z in boxes for _ in range(int(n * 1.7))], size, WEED)

# ---------- 25 A small coaster, broken before the bridge: hold, engine room, bridge ----------
def site25(a):
    r = a.r; G = (.34, .40, .42); IN = (1.9, 1.75, 1.4)
    def prof(y):
        u = y / 12; w = 3.1 * (1 - max(0, -u - .25) ** 2 * 1.65) * (1 - max(0, u - .7) * .5); w = max(.12, w); return [(-w, 3.5 + max(0, -u) ** 2 * .9), (-w * .98, 1.9), (-w * .86, .55), (-w * .45, .02), (w * .45, .02), (w * .86, .55), (w * .98, 1.9), (w, 3.5 + max(0, -u) ** 2 * .9)]
    # stern part with engine room and bridge, sitting almost upright; the bow has fallen to the side
    M, e, P = frame(a, 0, 0, -.35, (.03, .13, 0)); ys = [-1.2, .8, 2.8, 4.8, 6.6, 8.6, 10.6]
    skin(a, 'enamel', P, ys, prof, [(2.9, 4.7, 5, 6)], tint=G, inner=IN); ribs(a, P, [-1.1, .8, 2.8, 4.9, 6.6, 8.6], prof); hexa(a, 'enamel', [P(3.0, 10.6, 3.5), P(-3.0, 10.6, 3.5), P(-2.6, 10.6, .3), P(2.6, 10.6, .3)], .08, G, IN)
    a.box('rust', (5.2, 11.6, .10), P(0, 4.7, .52), e, tint=1.7, bev=0); solid(a, (5.3, 11.8, .16), P(0, 4.7, .50), e)
    # main deck with an open hatch over the hold; bulkhead with a door to the engine room, which has a skylight
    for x, y, w, d in ((-2.35, 1.6, 1.4, 5.6), (2.35, 1.6, 1.4, 5.6), (0, 4.0, 3.4, .8), (-1.95, 7.5, 2.2, 6.2), (1.95, 7.5, 2.2, 6.2), (0, 5.4, 1.8, 2.0), (0, 9.6, 1.8, 2.0)): a.box('rust', (w, d, .10), P(x, y, 3.45), e, tint=(.62, .40, .28), bev=0); solid(a, (w, d, .14), P(x, y, 3.45), e)
    for s in (-1, 1): a.box('rust', (.10, 4.4, .55), P(s * 1.65, 1.4, 3.75), e, tint=.7); solid(a, (.12, 4.4, .55), P(s * 1.65, 1.4, 3.75), e)
    for x, w, z, h in ((-1.95, 2.2, 1.95, 2.9), (1.95, 2.2, 1.95, 2.9), (0, 1.75, 3.0, .85)): a.box('steel', (w, .09, h), P(x, 4.4, z), e, tint=(1.5, 1.4, 1.15), bev=0); solid(a, (w, .14, h), P(x, 4.4, z), e)
    a.box('steel', (.95, .07, 2.0), P(1.2, 3.95, 1.55), (e.x, e.y, e.z + 1.05), k=1, tint=(.55, .30, .18))
    # engine: block, heads, shaft; pipes, a fallen locker, the chest behind it
    a.box('steel', (1.1, 2.6, 1.0), P(-1.2, 7.0, 1.08), e, tint=(.24, .36, .34), bev=.05); solid(a, (1.1, 2.6, 1.3), P(-1.2, 7.0, 1.2), e); [a.cyl('steel', .17, .4, P(-1.2, 6.1 + i * .6, 1.75), k=1, seg=12, rot=tuple(e), tint=.6) for i in range(4)]; a.tube('rust', [P(-1.2, 8.3, .9), P(-1.2, 10.5, .9)], .10, seg=10, tint=.7)
    [a.tube('rust', [P(x, 4.6, z), P(x, 10.4, z)], .05, k=1, seg=7, tint=t) for x, z, t in ((-2.5, 2.6, .9), (-2.4, 2.8, .6), (2.5, 2.7, 1.))]; a.box('enamel', (.6, .5, 1.7), P(1.9, 9.8, 1.0), (e.x + 1.3, e.y, e.z + .3), k=1, tint=(.30, .42, .36)); place(a, 'safe', *P(1.3, 7.9, 0).xy, pi / 2, .47)
    # cargo in the hold
    for x, y, s, w in ((-1.7, .4, .9, .2), (-1.5, 2.6, .8, -.4), (1.6, -.3, .85, .5)): crate(a, *P(x, y, 0).xy, s, w, .25 + x * -.12, .6)
    [drum(a, *P(1.7 + .1 * i, 1.7 + i * .7, 0).xy, tint=(.45, .24, .14)) for i in range(2)]
    # bridge on the stern: two open doors and empty windows
    B0, B1, F, H2 = -2.0, 2.0, 5.0, 2.2; Wt = (.82, .82, .74)
    for x0, y0, x1, y1, hs in ((B0, F, B1, F, [(.3, 1.3, .9, 1.7), (1.5, 2.5, .9, 1.7), (2.7, 3.7, .9, 1.7)]), (B1, F, B1, 9.4, [(1.2, 2.4, 0, 1.9), (3.0, 3.9, .9, 1.6)]), (B1, 9.4, B0, 9.4, []), (B0, 9.4, B0, F, [(.6, 1.5, .9, 1.6), (2.0, 3.2, 0, 1.9)])):
        L = math.hypot(x1 - x0, y1 - y0); us = sorted({0, L, *[u for h in hs for u in h[:2]]}); w0 = math.atan2(y1 - y0, x1 - x0); R = (M.to_3x3() @ Euler((0, 0, w0)).to_matrix()).to_euler()
        for u0, u1 in zip(us, us[1:]):
            cuts = [(0, H2)]
            for h in hs:
                if h[0] < (u0 + u1) / 2 < h[1]: cuts = [c for v0, v1 in cuts for c in ((v0, h[2]), (h[3], v1)) if c[1] - c[0] > .02]
            for v0, v1 in cuts: m = (u0 + u1) / 2 / L; at_ = P(x0 + (x1 - x0) * m, y0 + (y1 - y0) * m, 3.5 + (v0 + v1) / 2); a.box('enamel', (u1 - u0, .07, v1 - v0), at_, R, tint=tuple(c * r.uniform(.8, 1.05) for c in Wt), bev=0); solid(a, (u1 - u0, .12, v1 - v0), at_, R)
    a.box('enamel', (4.5, 4.9, .10), P(0, 7.2, 5.75), e, tint=(.62, .62, .56), bev=.02); solid(a, (4.5, 4.9, .14), P(0, 7.2, 5.75), e); a.cyl('rust', .55, 1.8, P(0, 9.0, 6.6), seg=20, rot=tuple(e), tint=(1.0, .42, .18)); a.box('planks', (2.6, .6, .9), P(0, 5.5, 3.95), e, k=1, tint=.6); a.tube('steel', [P(0, 6.4, 5.8), P(.3, 6.2, 8.2)], .06, seg=8, tint=.8)
    [a.tube('steel', [P(s * 2.95, y0, 4.4), P(s * 2.95, y1, 4.4)], .025, k=1, seg=5, tint=1.) for s in (-1, 1) for y0, y1 in ((-.8, 2.2), (5.6, 10.4))]; [a.tube('steel', [P(s * 2.95, y, 3.5), P(s * 2.95, y, 4.4)], .022, k=1, seg=5, tint=1.) for s in (-1, 1) for y in (-.8, .7, 2.2, 5.6, 7.2, 8.8, 10.4)]
    # propeller and rudder
    [a.box('rust', (.34, .07, 1.0), P(math.sin(b) * .55, 11.2, .9 + math.cos(b) * .55), (0, b, .5), k=1, tint=(.9, .66, .34)) for b in (0, 2.09, 4.19)]; a.box('rust', (.10, .9, 1.9), P(0, 11.9, 1.0), e, tint=.7)
    # ---- bow, 3 m further and heeled over; one swims between the halves and into it
    N, f, Q = frame(a, 1.9, -4.6, -.3, (-.05, -.42, .30)); skin(a, 'enamel', Q, [-8.6, -7.4, -5.6, -3.6, -1.4, .4], prof, [(-3.4, -1.5, 1, 2)], tint=G, inner=IN); ribs(a, Q, [-5.6, -3.6, -1.4, .3], prof)
    for x, y, w, d in ((0, -5.4, 4.0, 2.4), (-2.1, -2.0, 1.6, 4.4), (2.1, -2.0, 1.6, 4.4)): a.box('rust', (w, d, .10), Q(x, y, 3.5), f, tint=(.58, .36, .26), bev=0); solid(a, (w, d, .14), Q(x, y, 3.5), f)
    a.cyl('rust', .24, 1.6, Q(0, -5.6, 3.95), rot=(f.x, f.y + pi / 2, f.z), seg=16, tint=.7); a.tube('rust', [Q(1.4, -7.0, 3.6), Q(2.6, -7.6, 1.6), V((5.2, -11.6, .1)), V((7.4, -12.4, .05))], .06, seg=7, tint=.7); a.tube('rust', [V((7.4, -13.2, .5)), V((7.5, -12.2, .12)), V((7.6, -11.6, .5))], .09, seg=8, tint=.7); beam(a, 'steel', Q(0, -4.4, 3.5), Q(.3, -4.0, 8.4), .16, tint=(.9, .56, .2), hit=True); a.tube('steel', [Q(.3, -4.0, 8.2), V((1.6, 1.0, 3.6))], .02, k=1, seg=5, tint=.5)
    # debris between them, growth and drifted sand
    [a.box('rust', (r.uniform(.6, 1.8), r.uniform(.4, 1.1), .05), (r.uniform(-4.8, 4.8), r.uniform(-4.4, -1.8), .10), (r.uniform(-.2, .2), r.uniform(-.25, .25), r.uniform(0, 3)), k=1, tint=r.uniform(.6, .9), bev=0) for _ in range(9)]
    drift(a, [(-3.4, -1.0), (-3.5, 10.8)], .75); drift(a, [(3.5, 5.2), (3.3, 10.8)], .55); drift(a, [(-1.6, -12.2), (-1.2, -5.2)], .6)
    weed(a, P, ((-2.9, -1.7, -1, 4, 3.52), (1.7, 2.9, -1, 4, 3.52), (-2, 2, 5, 9.4, 5.82)), 90); weed(a, Q, ((-2.6, 2.6, -6.4, 0, 3.58),), 90); corals(a, [P(r.choice((-1, 1)) * r.uniform(1.9, 2.8), r.uniform(-.8, 4.2), 3.5) for _ in range(12)] + [P(r.uniform(-2, 2), r.uniform(5, 9.4), 5.8) for _ in range(8)] + [Q(r.uniform(-1.8, 1.8), r.uniform(-6.2, -4.6), 3.55) for _ in range(8)] + [(r.uniform(-6, 6), r.choice((-3, 12.6)) + r.uniform(-.8, .8), .05) for _ in range(9)])
    kelp(a, 70, 5.0, 13.2); rocks(a, -5.4, 4.4, 8, 1.6, .55, tint=.6, high=.05); rocks(a, 6.0, -4.6, 6, 1.3, .5, tint=.6, high=.0)

# ---------- 26 A flying boat that came down in shallow water: cabin and cockpit ----------
def site26(a):
    r = a.r; SK = (1.05, .98, .80); IN = (1.7, 1.9, 1.6)
    def prof(y):
        u = max(0, (-y - 4.6) / 3.2); v = max(0, (y - 1.8) / 7); w = 1.55 * math.sqrt(max(.02, 1 - u * u * .92)) * (1 - v * .55); hi = 3.0 - u * u * .85 - v * .15; lo = .02 + u * u * .7 + v * 1.0; m = (hi + lo) / 2; return [(math.cos(b) * w, m + math.sin(b) * (hi - m)) for b in (pi / 2, pi * .75, pi, pi * 1.27, pi * 1.5, pi * 1.73, 2 * pi, pi * 2.25, pi * 2.5)]
    M, e, P = frame(a, 0, 0, -.30, (.05, -.10, 0)); ys = [-7.6, -6.6, -5.0, -3.2, -1.4, .4, 2.2, 4.0, 5.6]
    # doors on both sides amidships; the tail has broken off, so the cabin is open aft; the cockpit has lost its glass
    skin(a, 'enamel', P, ys, prof, [(-1.3, .3, 2, 2), (-1.3, .3, 1, 1), (.5, 2.1, 5, 6), (-6.5, -5.1, 0, 1), (-6.5, -5.1, 6, 7)], t=.05, tint=SK, inner=IN); ribs(a, P, [-5.0, -3.2, -1.4, .4, 2.2, 4.0, 5.5], prof, .07, .9)
    a.box('sheet', (2.0, 10.4, .05), P(0, .2, .62), e, tint=(1.5, 1.5, 1.4), bev=0); solid(a, (2.1, 10.6, .14), P(0, .2, .57), e)
    for x, w in ((-1.0, .85), (1.0, .85)): a.box('enamel', (w, .05, 2.1), P(x, -3.2, 1.7), e, tint=IN, bev=0); solid(a, (w, .10, 2.1), P(x, -3.2, 1.7), e)
    for s in (-1, 1):
        for i in range(4):
            if (s, i) == (1, 1) or (s, i) == (-1, 0): continue
            y = -1.9 + i * 1.7; a.box('canvas', (.55, .5, .12), P(s * .95, y, 1.05), e, k=1, tint=(.40, .30, .22)); a.box('canvas', (.55, .10, .75), P(s * .95, y + .28, 1.42), (e.x - .2, e.y, e.z), k=1, tint=(.40, .30, .22)); [a.tube('steel', [P(s * .95 + q * .22, y, .64), P(s * .95 + q * .22, y, 1.0)], .02, k=1, seg=5) for q in (-1, 1)]
    a.box('steel', (1.7, .5, .7), P(0, -5.7, 1.3), e, tint=(.24, .26, .25), bev=.04); [a.cyl('glass', .09, .02, P(-.6 + i * .3, -5.44, 1.45), rot=(pi / 2, 0, 0), k=1, seg=12, tint=.8) for i in range(5)]; [(a.box('canvas', (.5, .5, .12), P(s * .5, -4.5, 1.05), e, k=1, tint=(.24, .26, .24)), a.box('canvas', (.5, .10, .8), P(s * .5, -4.24, 1.45), e, k=1, tint=(.24, .26, .24))) for s in (-1, 1)]; place(a, 'safe', *P(-.62, 3.4, 0).xy, pi / 2, .47)
    crate(a, *P(.7, 4.4, 0).xy, .6, .2, .36, .8)
    # wing over the cabin: whole on one side with its engine and float, on the other torn off behind the engine
    def wing(R, x0, x1, tint=SK):
        for i in range(round(abs(x1 - x0) / 1.6)): s = 1 if x1 > x0 else -1; p, q = x0 + s * i * 1.6, x0 + s * (i + 1) * 1.6; c = 1.35 - .06 * abs(p); d = 1.35 - .06 * abs(q); Z = .16; top = [R(p, -c, 0), R(q, -d, 0), R(q, d, 0), R(p, c, 0)]; top = top if s > 0 else top[::-1]; hexa(a, 'enamel', [V(t) + V((0, 0, Z)) for t in top], .30, tuple(k * r.uniform(.85, 1.05) for k in tint))
    def engine(R, x): a.cyl('enamel', .52, 2.0, R(x, -1.5, .1), rot=(pi / 2, 0, 0), seg=[20, 12, 7][a.lod], r2=.40, tint=(.42, .46, .44)); a.cyl('steel', .16, .5, R(x, -2.6, .1), rot=(pi / 2, 0, 0), k=1, seg=12, tint=.7); [a.box('steel', (.18, .05, 1.35), R(x + math.sin(b) * .72, -2.7, .1 + math.cos(b) * .72), (.0, b, .3), k=2, tint=.8) for b in (.4, 2.5, 4.6)]; solid(a, (.9, 2.4, .9), R(x, -1.6, .1))
    W = lambda x, y, z: P(x, y - 1.6, z + 3.25); wing(W, -1.6, 1.6); wing(W, -1.6, -9.6); wing(W, 1.6, 4.8); engine(W, -3.6); engine(W, 3.4); [beam(a, 'steel', W(s * 1.2, .4 * q, -.2), P(s * 1.0, -1.6 + .5 * q, 2.8), .10, k=1, tint=.8) for s in (-1, 1) for q in (-1, 1)]; a.tube('enamel', [W(-8.6, -.9, -1.0), W(-8.6, .9, -1.0)], .28, seg=12, tint=SK); [a.tube('steel', [W(-8.6, q, -.1), W(-8.6, q, -.9)], .03, k=1, seg=5) for q in (-.4, .4)]
    _, _, T = frame(a, 8.6, 2.2, .20, (.06, .10, .9)); wing(T, -2.4, 2.4)
    # the tail lies behind, turned
    K, g, U = frame(a, -1.9, 9.4, -.2, (.10, .55, -.35)); prof2 = lambda y: [(x * (1.05 - y * .13), .9 + (z - .9) * (1.0 - y * .13)) for x, z in [(math.cos(b) * .85, 1.0 + math.sin(b) * .85) for b in (pi / 2, pi * .75, pi, pi * 1.25, pi * 1.5, pi * 1.75, 2 * pi, pi * 2.25, pi * 2.5)]]
    skin(a, 'enamel', U, [-1.6, 0, 1.6, 3.4], prof2, [(-1.5, -.1, 6, 6)], t=.05, tint=SK, inner=IN); hexa(a, 'enamel', [U(.05, 1.6, 1.5), U(.05, 3.6, 1.3), U(.05, 3.9, 3.9), U(.05, 2.7, 3.9)], .12, (1.0, .42, .2)); [hexa(a, 'enamel', ([U(s * .2, 2.0, 1.5), U(s * 2.8, 2.5, 1.6), U(s * 2.8, 3.4, 1.6), U(s * .2, 3.6, 1.5)])[::s], .10, SK) for s in (-1, 1)]
    [a.box('enamel', (r.uniform(.4, 1.3), r.uniform(.3, .8), .03), (r.uniform(-4, 5), r.uniform(5.6, 8.4), .10), (r.uniform(-.3, .3), r.uniform(-.3, .3), r.uniform(0, 3)), k=1, tint=SK, bev=0) for _ in range(9)]
    drift(a, [(-1.7, -6.0), (-1.9, -1.6)], .45, 1.0); drift(a, [(1.8, -6.4), (1.9, 0)], .55, 1.0); weed(a, P, ((-.8, .8, -4.6, 5.2, 2.97),), 110, .08); weed(a, W, ((-9, 4, -.9, .9, .17),), 120, .08)
    corals(a, [W(r.uniform(-9, 4.4), r.uniform(-.9, .9), .17) for _ in range(12)] + [P(r.uniform(-.5, .5), r.uniform(-4.4, 5), 2.98) for _ in range(7)] + [(r.uniform(-6, 7), r.uniform(5.5, 9), .04) for _ in range(9)], .8); kelp(a, 50, 5.4, 9.2, 0, 1.0, (.5, 1.6)); rocks(a, 4.6, 6.6, 7, 1.5, .5, tint=.6, high=.0); rocks(a, -5.6, -5.4, 6, 1.4, .45, tint=.6, high=.0)

# ---------- 27 A tipped barge: containers slid down its deck, a buoyancy tank torn open ----------
def site27(a):
    r = a.r; H = (.46, .24, .16); M, e, P = frame(a, 0, 0, 1.05, (.04, .20, 0)); X, Y, Z = 4.2, 9.0, 2.3
    # shell with tears at the low side and in the deck; one tight bulkhead with a passage
    sides = lambda y: [(X, Z), (X, 0), (-X, 0), (-X, Z)]
    for i in range(6):
        y0, y1 = -Y + i * 3, -Y + (i + 1) * 3; c = lambda: tuple(k * r.uniform(.8, 1.12) for k in H)
        if i != 1: hexa(a, 'rust', [P(X, y0, 0), P(X, y1, 0), P(X, y1, Z), P(X, y0, Z)], .10, c(), (2.2, 1.9, 1.6))
        if i != 4: hexa(a, 'rust', [P(-X, y1, 0), P(-X, y0, 0), P(-X, y0, Z), P(-X, y1, Z)], .10, c(), (2.2, 1.9, 1.6))
        hexa(a, 'rust', [P(-X, y1, 0), P(X, y1, 0), P(X, y0, 0), P(-X, y0, 0)], .12, c(), (2.2, 1.9, 1.6))
        for j in range(3):
            if (i, j) in ((3, 1), (1, 0)): continue
            x0, x1 = -X + j * 2.8, -X + (j + 1) * 2.8; hexa(a, 'rust', [P(x0, y0, Z), P(x1, y0, Z), P(x1, y1, Z), P(x0, y1, Z)], .10, c(), (2.2, 1.9, 1.6))
    for s in (-1, 1): hexa(a, 'rust', [P(s * X, s * -Y, 0), P(s * -X, s * -Y, 0), P(s * -X, s * -Y, Z), P(s * X, s * -Y, Z)][::-1], .10, H, .7)
    for x, w in ((-2.55, 3.3), (2.55, 3.3)): a.box('rust', (w, .10, Z), P(x, 0, Z / 2), e, tint=1.7, bev=0); solid(a, (w, .14, Z), P(x, 0, Z / 2), e)
    [beam(a, 'rust', P(-X + .1, y, Z - .16), P(X - .1, y, Z - .16), .10, .20, k=1, tint=.6) for y in (-7.5, -4.6, -1.5, 5.9, 7.5)]; [beam(a, 'rust', P(x, y, .1), P(x, y, Z - .1), .12, k=1, tint=.6) for x in (-1.4, 1.4) for y in (-7.5, -4.6, 5.9, 7.5)]
    [hexa(a, 'rust', [P(*p) for p in q], .06, H, .7, hit=False, k=1) for q in ([(1.4, 0, Z), (1.4, .9, Z + .55), (-1.4, .7, Z + .75), (-1.4, 0, Z)][::-1], [(X, -6, 0), (X + .7, -5.4, .5), (X + .6, -5.2, 1.7), (X, -6, Z)])]
    place(a, 'safe', *P(-2.4, 7.4, 0).xy, pi / 2, 1.05 + 2.4 * math.sin(.20) + .02)
    # bitts and rail stumps on the deck
    [a.cyl('steel', .16, .6, P(x, y, Z + .3), rot=tuple(e), seg=12, tint=.5) for x in (-3.6, 3.6) for y in (-8.2, 8.2)]; [a.tube('steel', [P(-4.1, y, Z), P(-4.1 + r.uniform(-.2, .2), y, Z + 1)], .03, k=1, seg=5) for y in (-6, -4, -2, 0, 2, 4, 6)]
    # containers: one still on deck, three at the low side, of which one stands open on both ends
    container(a, *P(-1.4, -4.7, Z + .02), (e.x, e.y, 1.57), (.24, .42, .54)); container(a, 7.0, 3.2, -.25, (.05, -.12, 1.3), (.66, .34, .16)); container(a, 7.4, -5.6, -.20, (.02, .10, 1.9), (.30, .46, .36))
    C, h, D = frame(a, 6.6, 8.6, -.20, (.0, .06, .5)); CT = (.70, .62, .40)
    for size, at_ in (((.08, 5.6, 2.4), (-1.15, 0, 1.2)), ((.08, 5.6, 2.4), (1.15, 0, 1.2)), ((2.38, 5.6, .08), (0, 0, 2.42)), ((2.38, 5.6, .12), (0, 0, .24))): a.box('sheet', size, D(*at_), h, tint=CT, bev=0); solid(a, tuple(max(v, .12) for v in size), D(*at_), h)
    [a.box('sheet', (.07, 1.1, 2.3), D(s * 1.62, t * 3.15, 1.25), (h.x, h.y, h.z - s * t * .95), k=2, tint=CT, bev=0) for s in (-1, 1) for t in (-1, 1)]; crate(a, *D(-.6, 1.5, 0).xy, .7, .3, .16, .7); crate(a, 3.9 + 5.4, 6.2, .8, .9, -.2, .7); [drum(a, 9.6 + i * .7, 1.0 + (i % 2) * .5, lying=i % 2 == 0, tint=(.4, .26, .16)) for i in range(4)]
    drift(a, [(-4.3, -8.6), (-4.4, 8.6)], .9, 1.8); drift(a, [(-3.4, 9.6), (3.4, 9.7)], .7, 1.2); drift(a, [(-3.0, -9.6), (3.2, -9.7)], .7, 1.2); drift(a, [(5.0, -2.4), (5.2, 1.0)], .5, 1.0)
    weed(a, P, ((-4, 4, -8.8, -3.1, Z + .03), (-4, 4, 3.1, 8.8, Z + .03)), 130); weed(a, D, ((-1.1, 1.1, -2.7, 2.7, 2.47),), 50); corals(a, [P(r.uniform(-3.9, 3.9), r.choice((-1, 1)) * r.uniform(3.4, 8.6), Z + .02) for _ in range(18)] + [(r.uniform(9.4, 12), r.uniform(-6, 8), .04) for _ in range(9)] + [(r.uniform(-7.5, -6), r.uniform(-8, 8), .04) for _ in range(7)])
    kelp(a, 70, 7.0, 11.5, 1.5, 0, (.8, 2.6)); rocks(a, -7.0, 2.0, 7, 1.6, .6, tint=.6, high=.05); rocks(a, 3.0, -12.0, 7, 1.7, .55, tint=.6, high=.0)
exec(compile(('KINDS = [int(k)' + tail).replace('range(8)', 'range(25, 28)'), 'build_sites_tail', 'exec'))
