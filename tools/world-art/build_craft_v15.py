# Tideland world art (v0.20, ocean): kayak, motor boat, fast boat and one-seat submarine. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_craft_v15.py -- <outDir> [<name>,...]
# Helpers, node names and surfaces are those of build_items_v7.py, which is only read. Everything is written in the frame of the
# craft: x to the right of the pilot, y up from the waterline, z astern (glTF axes, bow at -z); put into Blender by P().
# Parts with a name of their own (wheel, motor, prop, ...) are written where they belong; the game turns them about pivots of craftView.ts.
import os, sys
HERE15 = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERE15
exec(compile(open(os.path.join(HERE15, 'build_items_v7.py')).read().split("if __name__ == '__main__':")[0], 'build_items_v7', 'exec'))
P = lambda x, y, z: (x, -z, y)
AX = {'X': 'X', 'Y': 'Z', 'Z': 'Y'}
def B(a, slot, x, y, z, w, h, d, tint=1., k=2, bev=.010, part='', pitch=0., yaw=0., roll=0.): a.box(slot, (w, d, h), P(x, y, z), (pitch, -roll, yaw), k=k, bev=bev, tint=tint, part=part)
def C(a, slot, r, h, x, y, z, axis='Y', k=2, seg=14, r2=None, tint=1., part=''): a.cyl(slot, r, h, P(x, y, z), AX[axis], k=k, seg=seg, r2=r2, tint=tint, part=part)
def T(a, slot, pts, r, k=2, seg=8, tint=1., part=''): a.tube(slot, [P(*p) for p in pts], r, k=k, seg=seg, tint=tint, part=part)
def S(a, slot, pts, r, k=1, seg=8, tint=1., closed=False, part='', n=4, flat=1.): sweep(a, slot, [P(*p) for p in pts], r, k, seg, n, tint, closed=closed, part=part, flat=flat)
def N(a, slot, prof, x, y, z, axis='Y', end=1, seg=22, k=2, tint=1., part='', colour=None):
    rot = {'Y': (0, 0, 0), 'X': (0, end * pi / 2, 0), 'Z': (end * pi / 2, 0, 0)}[axis]; lathe(a, slot, prof, P(x, y, z), rot, seg, k=k, tint=tint, part=part, colour=colour, cap=prof[0][:2] != prof[-1][:2] and max(prof[0][0], prof[-1][0]) < .34)  # rings and open hulls get no lids
DARK, IRON, GREY = .16, .42, .75
RUBBER = (.055, .062, .064); ROPEC = (.62, .52, .36)
wear = lambda seed, amount=.10: rust_at(seed, -.16 + amount, (1, 1, 1), (.72, .62, .50), 5.)

def rows(secs, n):
    """Sections along the hull, smoothed: secs = [(z, [(x, y), ...]), ...]; gives lists of points of the same order."""
    cols = [curve([(p[1][i][0], p[1][i][1], p[0]) for p in secs], n) for i in range(len(secs[0][1]))]
    return [[c[j] for c in cols] for j in range(len(cols[0]))]
def panel(profile, m):
    """Splits every straight side of a section, so that the shell keeps enough points for its paint."""
    out = []
    for (x0, y0), (x1, y1) in zip(profile, profile[1:]): out += [(x0 + (x1 - x0) * i / m, y0 + (y1 - y0) * i / m) for i in range(m)]
    return out + [profile[-1]]
def shell(a, slot, secs, tint=1., colour=None, k=2, part='', m=3, n=5, ends=(True, True), flip=False, both_=True):
    """Skin over sections that run from the keel to the gunwale; mirrored."""
    if a.skip(k): return
    m = [m, max(1, m - 1), 1][a.lod]; n = [n, max(1, n // 2), 1][a.lod]; R = rows([(z, panel(p, m)) for z, p in secs], n); W = len(R[0]); vs, F, uv = [], [], []
    for r in R:
        line = [(-p.x, p.y, p.z) for p in r[::-1]][:-1] + [(max(p.x, 0), p.y, p.z) for p in r] if both_ else [(p.x, p.y, p.z) for p in r]; L = 0
        for i, q in enumerate(line): L += math.dist(q, line[i - 1]) if i else 0; vs.append(V(P(*q))); uv.append((L, q[2]))
    w = 2 * W - 1 if both_ else W; h = len(R)
    for j in range(h - 1):
        for i in range(w - 1): f = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]; F.append(f[::-1] if flip else f)
    for on, j in ((ends[0], 0), (ends[1], h - 1)):
        if on: F.append([j * w + i for i in range(w)][::1 if (j == 0) != flip else -1])
    skin(a, slot, vs, F, uv, tint=tint, colour=colour, part=part, fix=False)
def strips(a, secs, paint, n=5, ends=(False, True), worn=None):
    """Hull in bands of paint with sharp edges. paint = [(from, to, colour)]: shares of the way keel - chine (0 to 1) - gunwale (1 to 2); a share may change along the hull: f(u), u from bow to stern."""
    val = lambda f, u: f(u) if callable(f) else f; at = lambda q, f: tuple(q[min(1, int(f))][i] + (q[min(1, int(f)) + 1][i] - q[min(1, int(f))][i]) * (f - min(1, int(f))) for i in (0, 1))
    z0, z1 = secs[0][0], secs[-1][0]; fine = [(p[0].z, [(q.x, q.y) for q in p]) for p in rows(secs, [n, max(1, n // 2), 1][a.lod])]
    for f0, f1, tint in paint:
        for s in (-1, 1):
            cut = [(z, [at(q, val(f0, (z - z0) / (z1 - z0))), at(q, val(f1, (z - z0) / (z1 - z0)))]) for z, q in fine]; cut = [(z, [(s * x, y) for x, y in q]) for z, q in cut]; m = [2, 1, 1][a.lod]; vs, F, uv = [], [], []
            for z, q in cut:
                for i, (x, y) in enumerate(panel(q, m)): vs.append(V(P(x, y, z))); uv.append((y * .8 + x * .6, z))
            w = m + 1
            for j in range(len(cut) - 1):
                for i in range(m): f = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]; F.append(f if s > 0 else f[::-1])
            skin(a, 'enamel', vs, F, uv, tint=tint, colour=worn, fix=False)
    if ends[1]: q = fine[-1][1]; L = [(-x, y) for x, y in q[::-1]][:-1] + list(q); skin(a, 'enamel', [V(P(x, y, z1)) for x, y in L], [list(range(len(L)))[::-1]], [(x, y) for x, y in L], tint=paint[-1][2], colour=worn, fix=False)
def inset(secs, t, bottom=None):
    """The inside of a hull: a section moved in by t, not lower than `bottom`."""
    out = []
    for z, p in secs: out.append((z, [(max(0, x - t), max(y + (t if i == 0 else 0), bottom if bottom is not None else -9)) for i, (x, y) in enumerate(p)]))
    return out
def seat(a, x, y, z, w, d, back, cloth, k=2, lean=.12):
    B(a, 'enamel', x, y - .05, z, w, .07, d, (.30, .31, .30), k=k); a.blob('leather', (w * .98, d * .98, .11), P(x, y + .02, z), k=k, sub=3, sq=.72, tint=cloth)
    if back: B(a, 'enamel', x, y + back / 2, z + d / 2 + .045, w, back, .05, (.30, .31, .30), k=k, pitch=lean); a.blob('leather', (w * .94, .10, back * .94), P(x, y + back / 2 + .01, z + d / 2 - .005), (lean, 0, 0), k=k, sub=3, sq=.72, tint=cloth)
def wheel(a, x, y, z, r, tilt, part='wheel', col=RUBBER):
    """Steering wheel, its face towards the pilot (+z), tilted; written about its hub."""
    c, s = math.cos(tilt), math.sin(tilt); W = lambda u, v, w=0.: (x + u, y + v * c - w * s, z + v * s + w * c)
    S(a, 'enamel', [W(math.cos(t * pi / 6) * r, math.sin(t * pi / 6) * r) for t in range(12)], .0135, 2, 8, col, True, part, 2)
    for t in (pi / 2, pi * 7 / 6, pi * 11 / 6): T(a, 'steel', [W(0, 0, -.012), W(math.cos(t) * r, math.sin(t) * r)], .0085, 1, 6, .9, part)
    a.cyl('steel', .032, .03, P(*W(0, 0, -.005)), 'Y', k=1, seg=14, tint=.8, part=part, rot=(pi / 2 + tilt, 0, 0)); a.blob('enamel', (.03, .03, .03), P(*W(0, r)), k=1, sub=2, sq=0, tint=(.80, .24, .06), part=part)
def lamp(a, x, y, z, r, d=.09, tint=(.12, .13, .13)):
    N(a, 'enamel', [(0, d), (r * .7, d, 2), (r * 1.08, d * .55, 2), (r * 1.10, .012, 2), (r * .98, 0), (r * .92, .01)], x, y, z, 'Z', 1, 16, 2, tint)
def cleat(a, x, y, z, along=True): B(a, 'steel', x, y + .018, z, .022, .03, .05, .9, k=1, bev=.004); (T(a, 'steel', [(x, y + .038, z - .075), (x, y + .038, z + .075)], .009, 1, 6, 1.) if along else T(a, 'steel', [(x - .075, y + .038, z), (x + .075, y + .038, z)], .009, 1, 6, 1.))
def propeller(a, x, y, z, r, part, blades=3, tint=(.80, .62, .34)):
    if a.lod > 1: return
    C(a, 'steel', r * .24, r * .5, x, y, z, 'Z', 1, 10, tint=tint, part=part)
    for i in range(blades):
        t = i / blades * 2 * pi; vs = []
        for u, w, tw in ((.2, .30, .9), (.6, .52, .6), (.98, .30, .42)):
            for e in (-1, 1): q = t + e * w * .5 / max(u, .35) * .75; vs.append(V(P(x + math.cos(q) * r * u, y + math.sin(q) * r * u, z + e * r * .22 * tw)))
        skin(a, 'steel', vs + [v + V(P(0, 0, .008)) for v in vs], [[0, 1, 3, 2], [2, 3, 5, 4], [6, 8, 9, 7], [8, 10, 11, 9], [0, 2, 8, 6], [2, 4, 10, 8], [1, 7, 9, 3], [3, 9, 11, 5], [4, 5, 11, 10], [0, 6, 7, 1]], [(v.x, v.z) for v in vs + vs], tint=tint, part=part)
def outboard(a, x, y, z, s, hood, band, part, prop):
    """Outboard motor hanging on a transom at z; y is the top of the transom, s its size."""
    o = lambda dx, dy, dz: P(x + dx * s, y + dy * s, z + dz * s)
    a.blob('enamel', (.34 * s, .50 * s, .40 * s), o(0, .30, .26), k=2, sub=4, sq=.62, tint=hood, part=part); a.blob('enamel', (.346 * s, .506 * s, .07 * s), o(0, .20, .26), k=1, sub=3, sq=.80, tint=band, part=part); B(a, 'steel', x, y + .085 * s, z + .26 * s, .27 * s, .06 * s, .40 * s, .30, k=2, part=part)
    B(a, 'steel', x, y - .02 * s, z + .035 * s, .20 * s, .24 * s, .07 * s, .45, k=1, part=part); [C(a, 'steel', .018 * s, .10 * s, x + q * .07 * s, y - .03 * s, z - .07 * s, 'Z', 0, 8, tint=.9, part=part) for q in (-1, 1)]
    B(a, 'enamel', x, y - .26 * s, z + .20 * s, .10 * s, .66 * s, .17 * s, (.30, .32, .33), k=2, bev=.03, part=part); B(a, 'steel', x, y - .52 * s, z + .24 * s, .24 * s, .014 * s, .34 * s, .5, k=1, bev=.003, part=part)
    a.blob('enamel', (.11 * s, .42 * s, .13 * s), o(0, -.66, .22), k=2, sub=3, sq=.2, tint=(.30, .32, .33), part=part); B(a, 'steel', x, y - .79 * s, z + .20 * s, .016 * s, .18 * s, .16 * s, .4, k=1, bev=.003, part=part)
    propeller(a, x, y - .66 * s, z + .46 * s, .145 * s, prop)

def fist(a, g, u, e, part):
    """Gloved hand closed round a bar at g that runs along u, with the sleeve towards the elbow e. For the pilot's own view."""
    if a.lod: return
    g, u, e = V(g), V(u).normalized(), V(e); f = (e - g) - u * (e - g).dot(u); f.normalize(); w = u.cross(f); G = (.115, .085, .06); L = lambda p: tuple(p)
    for i in range(4):
        o = g + u * ((i - 1.5) * .0215); R = .0255 - .0012 * abs(i - 1.2); S(a, 'leather', [L(o + f * .050 + w * .016), L(o + (f * math.cos(1.1) + w * math.sin(1.1)) * R * 1.25), L(o + w * R), L(o + (f * math.cos(2.4) + w * math.sin(2.4)) * R), L(o - f * R * .75 - w * R * .65), L(o - w * R)], .0112, 1, 7, G, n=3, part=part)
    S(a, 'leather', [L(g + f * .060 - w * .010 - u * .028), L(g + f * .022 - w * .030 - u * .024), L(g - f * .008 - w * .031 - u * .008), L(g - f * .026 - w * .016 + u * .010)], .0125, 1, 7, G, n=3, part=part)
    d = (e - g).normalized(); S(a, 'leather', [L(g + f * .030 + w * .006), L(g + f * .058 + w * .004), L(g + d * .10), L(g + d * .125)], lambda t: .036 - .006 * math.sin(t * pi) + .006 * t, 1, 12, G, n=3, flat=.8, part=part); S(a, 'canvas', [L(g + d * .105), L(g + d * .20), L(g + d * .34), L(e)], lambda t: .042 + .014 * t, 1, 12, (.26, .27, .20), n=3, part=part, flat=.95); S(a, 'leather', [L(g + d * .100), L(g + d * .122)], .0445, 1, 12, (.07, .055, .045), n=1, part=part)

# ------------------------------------------------------------------ kayak
KAYAK = [(-1.85, [(0, .13), (.004, .16), (.010, .215)]), (-1.55, [(0, -.03), (.055, .05), (.085, .185)]), (-1.05, [(0, -.105), (.150, -.03), (.215, .150)]), (-.40, [(0, -.130), (.245, -.070), (.325, .125)]), (.25, [(0, -.130), (.275, -.075), (.355, .120)]), (.80, [(0, -.128), (.235, -.065), (.315, .125)]), (1.35, [(0, -.08), (.115, -.005), (.165, .155)]), (1.85, [(0, .12), (.004, .15), (.010, .205)])]
def tr_kayak(a):
    HULL = (.13, .36, .37); DECK = (.92, .86, .68)
    strips(a, KAYAK, [(0, 1, HULL), (1, 1.66, HULL), (1.66, 1.84, (.86, .30, .08)), (1.84, 2, HULL)], 5, (False, False), wear(2, .02))
    # deck: from the gunwale to the coaming, to the middle elsewhere
    hole = lambda z: .245 * math.sqrt(max(0, 1 - ((z - .16) / .52) ** 2)); n = [30, 16, 8][a.lod]; zs = sorted({round(-1.85 + 3.7 * i / n, 4) for i in range(n + 1)} | {-.36, .68, -.33, -.24, .56, .65}); G = [(z, x, y) for z, x, y in ((s[0], s[1][2][0], s[1][2][1]) for s in KAYAK)]; gun = curve([(x, y, z) for z, x, y in G], 8)
    def edge(z): i = next(i for i in range(1, len(gun)) if gun[i].z >= z - 1e-6); f = (z - gun[i - 1].z) / max(1e-6, gun[i].z - gun[i - 1].z); q = gun[i - 1].lerp(gun[i], f); return q.x, q.y
    m = [6, 3, 2][a.lod]
    for s in (-1, 1):
        vs, F, uv = [], [], []
        for z in zs:
            gx, gy = edge(min(1.85, max(-1.85, z))); c = hole(z); up = .070 * min(1, (1.85 - abs(z)) / .7) * (1.15 if z < 0 else 1)
            for i in range(m + 1): t = i / m; x = gx + (c - gx) * t; h = gy + up * (1 - (x / max(gx, .01)) ** 2); vs.append(V(P(s * x, h, z))); uv.append((x, z))
        for j in range(len(zs) - 1):
            for i in range(m): f = [j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i]; F.append(f if s > 0 else f[::-1])
        skin(a, 'enamel', vs, F, uv, tint=DECK, colour=lambda p: 1 + .10 * noise.noise(p * 11), fix=False)
    # coaming, seat, foot well
    ring_ = [(math.cos(t * pi / 9) * .25, .200 + (.018 if math.sin(t * pi / 9) < 0 else 0), .16 + math.sin(t * pi / 9) * .53) for t in range(18)]; S(a, 'enamel', ring_, .016, 2, 8, (.10, .11, .11), True, n=2); S(a, 'enamel', [(x * .97, y - .035, .16 + (z - .16) * .97) for x, y, z in ring_], .022, 1, 6, (.12, .13, .13), True, n=1)
    shell(a, 'enamel', [(z, [(0, max(p[0][1] + .02, -.105)), (p[1][0] - .02, p[1][1] + .012), (p[2][0] - .02, p[2][1] - .004)]) for z, p in KAYAK[1:-1]], (.20, .21, .20), flip=True, k=1, n=2, m=1, ends=(False, False))
    a.blob('leather', (.40, .36, .09), P(0, -.035, .40), k=1, sub=3, sq=.6, tint=(.16, .13, .10)); B(a, 'leather', 0, .115, .60, .34, .20, .045, (.18, .14, .10), k=1, bev=.018, pitch=.18)
    S(a, 'canvas', [(-.17, .245, -1.18), (0, .262, -1.02), (.19, .228, -.80), (0, .280, -.70), (-.20, .226, -.80), (0, .262, -1.02), (.17, .245, -1.18)], .0055, 0, 5, ROPEC, n=3); S(a, 'canvas', [(-.18, .215, .86), (.14, .235, 1.12), (-.14, .235, 1.12), (.18, .215, .86)], .0055, 0, 5, ROPEC, n=2)
    [S(a, 'canvas', [(0, .225, s * 1.78), (0, .30, s * 1.80), (0, .305, s * 1.70), (0, .235, s * 1.68)], .011, 1, 6, (.85, .30, .08), n=2) for s in (-1, 1)]; [C(a, 'steel', .009, .012, x * edge(z)[0] * .82, edge(z)[1] + .024, z, 'Y', 0, 8, tint=1.) for z in (-1.18, -.80, .86, 1.12) for x in (-1, 1)]
    # dry bag under the ropes
    a.blob('canvas', (.24, .34, .15), P(0, .285, .98), k=1, sub=3, sq=.45, tint=(.34, .38, .26)); S(a, 'leather', [(-.12, .25, .98), (-.06, .36, .98), (.06, .36, .98), (.12, .25, .98)], .012, 1, 6, .6, n=2, flat=.4)
    # cloth that closes the cockpit round the paddler
    n = [26, 14, 9][a.lod]; vs, uv, F = [], [], []
    for i, (f, h) in enumerate(((1.02, .205), (.86, .232), (.62, .285), (.40, .355), (.34, .43))):
        for j in range(n): t = j / n * 2 * pi; q = 1 + .03 * math.sin(t * 7 + i); vs.append(V(P(math.cos(t) * .252 * f * q, h + .006 * math.sin(t * 9), .16 + (.16 if i > 2 else .10 if i == 2 else 0) + math.sin(t) * (.535 * f if i < 2 else .30 * f + .02) * q))); uv.append((t * .2, h * 2))
    for i in range(4):
        for j in range(n): F.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
    skin(a, 'canvas', vs, F, uv, tint=(.12, .14, .15), part='skirt')
    # paddle with the hands of the paddler, about its middle at (0, .56, -.20)
    X, Y, Z = 0, .56, -.20; S(a, 'wood', [(-.98, Y, Z), (0, Y + .004, Z), (.98, Y, Z)], .0155, 2, 10, (1.15, .88, .58), n=5, part='paddle')
    for s in (-1, 1):
        solid(a, 'enamel', [(s * x, y) for x, y in ((.80, -.012), (.88, -.055), (1.0, -.088), (1.13, -.084), (1.185, -.040), (1.180, .030), (1.11, .074), (.98, .078), (.87, .048), (.80, .012))][::s], lambda x, y: .006 + .012 * max(0, 1 - abs(y) / .05), P(0, Y, Z), (pi / 2, 0, 0), k=2, grid=.04, n=3, tint=(.78, .24, .05), round_=False, part='paddle')
        C(a, 'canvas', .0185, .17, s * .33, Y + .002, Z, 'X', 1, 12, tint=(.55, .46, .32), part='paddle'); C(a, 'enamel', .030, .010, s * .62, Y, Z, 'X', 1, 14, tint=RUBBER, part='paddle'); fist(a, (s * .33, Y, Z), (-s, 0, 0), (s * .27, .30, .22), 'paddle')

# ------------------------------------------------------------------ motor boat
MOTOR = [(-2.50, [(0, .22), (.02, .36), (.05, .70)]), (-2.18, [(0, -.13), (.24, .08), (.42, .68)]), (-1.45, [(0, -.31), (.54, -.09), (.77, .63)]), (-.4, [(0, -.34), (.75, -.17), (.92, .585)]), (1.0, [(0, -.34), (.79, -.19), (.95, .555)]), (2.5, [(0, -.32), (.77, -.19), (.90, .555)])]
def tr_motorBoat(a):
    CREAM, RED, TEAL = (.94, .91, .80), (.50, .13, .07), (.10, .33, .32); strips(a, MOTOR, [(0, 1, RED), (1, 1.17, RED), (1.17, 1.62, CREAM), (1.62, 1.80, TEAL), (1.80, 2, CREAM)], 7, worn=wear(3))
    inn = [(z + (.07 if z < -2.4 else 0) - (.06 if z > 2.4 else 0), p) for z, p in inset(MOTOR, .055, .05)]
    shell(a, 'enamel', inn, (.55, .60, .55), wear(5, .16), flip=True, n=4, m=2, ends=(False, True))
    # gunwale and rubbing strake
    for s in (-1, 1): S(a, 'wood', [(s * max(.0, p[2][0] - .028), p[2][1] + .012, z) for z, p in MOTOR], .036, 2, 8, (.92, .66, .42), n=5, flat=.62); S(a, 'enamel', [(s * (p[2][0] + .010), p[2][1] - .055, z) for z, p in MOTOR], .020, 1, 6, RUBBER, n=4)
    B(a, 'wood', 0, .555, 2.47, 1.80, .05, .09, (.92, .66, .42)); [S(a, 'enamel', [(s * .30 * t, -.33 + .05 * t, -1.9 + 0 * t), (s * .30, -.262, -.2), (s * .30, -.262, 2.4)], .016, 1, 5, (.50, .13, .07), n=2) for s in (-1, 1) for t in (1,)]
    # floor boards and ribs
    for i in range(7): x = (i - 3) * .205; B(a, 'planks', x, .068, .35 + abs(x) * .28, .19, .022, 3.9 - abs(x) * 1.3, (.80 + .06 * (i % 3), .74, .62), k=1, bev=.004)
    [B(a, 'enamel', s * .862, .33, z, .030, .40, .05, (.62, .67, .62), k=1, roll=-s * .16) for s in (-1, 1) for z in (.25, 1.05, 1.85)]
    # bow locker, middle bench, pilot's bench
    B(a, 'planks', 0, .50, -1.72, .94, .035, .72, (.95, .72, .48)); B(a, 'planks', 0, .30, -1.38, 1.16, .40, .030, (.80, .62, .44)); C(a, 'steel', .018, .10, 0, .34, -1.352, 'X', 1, 8, tint=.9)
    for z, d in ((-.62, .30), (1.42, .40)): B(a, 'planks', 0, .375, z, 1.68, .035, d, (.95, .70, .46)); [B(a, 'planks', s * .55, .22, z, .035, .28, d - .05, (.72, .55, .38), k=1) for s in (-1, 1)]
    a.blob('leather', (.74, .38, .07), P(0, .415, 1.42), k=2, sub=3, sq=.8, tint=(.30, .13, .07))
    # console with the wheel; the game draws its instruments on the sloping face
    B(a, 'enamel', 0, .36, .34, .56, .62, .24, (.90, .88, .78)); B(a, 'enamel', 0, .735, .38, .60, .04, .33, (.10, .33, .32), pitch=.42); B(a, 'enamel', 0, .80, .23, .54, .16, .03, (.12, .13, .13), k=1); C(a, 'steel', .02, .16, 0, .70, .52, 'Z', 1, 8, tint=.6); wheel(a, 0, .74, .60, .165, -.42)
    B(a, 'steel', .235, .80, .47, .035, .11, .035, .6, k=1, part='lever'); a.blob('enamel', (.05, .05, .05), P(.235, .87, .47), k=1, sub=2, sq=.1, tint=(.80, .16, .06), part='lever')
    [fist(a, (s * .165 * math.cos(.35), .74 + .165 * math.sin(.35) * .913, .60 - .165 * math.sin(.35) * .408), (0, .913, -.408), (s * .27, .62, 1.0), 'hands') for s in (-1, 1)]
    # bow lamp, cleats, line, fenders, fuel can
    lamp(a, 0, .60, -2.28, .062); B(a, 'steel', 0, .55, -2.20, .05, .08, .05, .6, k=1); [cleat(a, s * .80, .58, 2.15) for s in (-1, 1)]; cleat(a, 0, .52, -1.98, False)
    S(a, 'canvas', [(.05 + math.cos(t * .7) * (.10 + t * .0022), .53 + t * .0012, -1.72 + math.sin(t * .7) * (.10 + t * .0022)) for t in range(30)], .012, 1, 6, ROPEC, n=1)
    [(N(a, 'enamel', [(0, -.17), (.05, -.15, 2), (.062, -.10, 2), (.062, .10, 2), (.05, .15, 2), (.016, .18), (0, .18)], s * 1.03, .24, z, 'Y', 1, 14, 1, (.86, .84, .78)), T(a, 'canvas', [(s * 1.03, .41, z), (s * .97, .58, z)], .007, 1, 5, ROPEC)) for s in (-1, 1) for z in (-.3, 1.5)]
    B(a, 'enamel', -.56, .20, 1.98, .26, .26, .36, (.62, .12, .05), bev=.03); B(a, 'steel', -.56, .345, 1.98, .05, .03, .20, .5, k=1); S(a, 'enamel', [(-.50, .33, 2.10), (-.40, .42, 2.25), (-.14, .50, 2.38), (-.05, .62, 2.55)], .010, 1, 6, RUBBER, n=3)
    outboard(a, 0, .56, 2.52, .92, (.16, .20, .21), (.86, .62, .12), 'motor', 'prop')

# ------------------------------------------------------------------ fast boat
FAST = [(-3.10, [(0, .42), (.02, .50), (.04, .74)]), (-2.70, [(0, .02), (.20, .22), (.40, .755)]), (-1.75, [(0, -.30), (.58, -.01), (.80, .735)]), (-.5, [(0, -.38), (.80, -.14), (.98, .68)]), (1.2, [(0, -.38), (.86, -.18), (1.04, .60)]), (3.1, [(0, -.36), (.84, -.18), (.98, .56)])]
def tr_speedBoat(a):
    WHITE, NAVY, ORANGE = (.93, .92, .88), (.055, .10, .17), (.86, .30, .06); top_ = lambda u: 1.80 - .55 * u ** 1.6; strips(a, FAST, [(0, 1, (.70, .76, .84)), (1, lambda u: top_(u) - .13, NAVY), (lambda u: top_(u) - .13, top_, ORANGE), (top_, 2, WHITE)], 7, worn=wear(8, .04))
    inn = [(z, p) for z, p in inset(FAST, .06, .07) if z > -1.8]; inn[-1] = (3.04, inn[-1][1])
    shell(a, 'enamel', inn, (.62, .63, .60), wear(6, .10), flip=True, n=3, m=2, ends=(True, True))
    for s in (-1, 1): S(a, 'steel', [(s * max(0, p[2][0] - .02), p[2][1] + .008, z) for z, p in FAST], .026, 2, 8, 1.05, n=5, flat=.7)
    # fore deck with a camber, hatch, bow rail
    dz = [(-3.06, .05, .745), (-2.70, .40, .76), (-2.2, .65, .765), (-1.75, .79, .745), (-1.2, .89, .72), (-.62, .955, .695)]; n = [8, 5, 3][a.lod]; vs, uv, F = [], [], []; rows_ = curve([(x, y, z) for z, x, y in dz], [4, 2, 1][a.lod])
    for q in rows_:
        for i in range(n + 1): u = i / n * 2 - 1; vs.append(V(P(u * q.x, q.y + .10 * (1 - u * u) * min(1, q.x / .7), q.z))); uv.append((u * q.x, q.z))
    for j in range(len(rows_) - 1):
        for i in range(n): F.append([j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1])
    skin(a, 'enamel', vs, F, uv, tint=(.93, .92, .88), colour=lambda p: 1 + .06 * noise.noise(p * 8)); [S(a, 'enamel', [(s * .30 * w_, y_ + .10 * (1 - (.30 * w_ / x_) ** 2) * min(1, x_ / .7) + .002, z_) for z_, x_, y_, w_ in ((-2.2, .65, .765, .55), (-1.75, .79, .745, .8), (-1.2, .89, .72, 1), (-.64, .955, .695, 1.15))], .034, 1, 6, (.86, .30, .06), n=4, flat=.12) for s in (-1, 1)]; B(a, 'enamel', 0, .858, -1.55, .46, .025, .46, (.80, .79, .75), k=1); [C(a, 'steel', .012, .03, x, .876, -1.36, 'X', 0, 6, tint=1.) for x in (-.15, .15)]
    for s in (-1, 1): S(a, 'steel', [(s * .84, .74, -1.35), (s * .78, .94, -1.55), (s * .58, 1.00, -2.25), (s * .28, 1.01, -2.78), (0, 1.01, -2.98)], .013, 1, 7, 1.15, n=4); [T(a, 'steel', [(s * x, .76, z), (s * (x - .02), y, z)], .010, 1, 6, 1.1) for x, y, z in ((.73, .965, -1.86), (.50, 1.0, -2.40))]
    # wind screen: three raked panes in a slim frame, low enough to look over
    top = [(-.80, 1.02, -.16), (-.52, 1.10, -.48), (.52, 1.10, -.48), (.80, 1.02, -.16)]; low = [(-.93, .70, -.34), (-.62, .765, -.74), (.62, .765, -.74), (.93, .70, -.34)]
    for i in range(3):
        q = [V(P(*low[i])), V(P(*low[i + 1])), V(P(*top[i + 1])), V(P(*top[i]))]; a.lod < 2 and skin(a, 'glass', q, [[0, 1, 2, 3]], [(0, 0), (1, 0), (1, 1), (0, 1)], fix=False)
    S(a, 'steel', top, .013, 2, 7, 1.1, n=1); S(a, 'enamel', low, .017, 1, 7, RUBBER, n=1); [T(a, 'steel', [low[i], top[i]], .010, 1, 6, 1.1) for i in range(4)]
    # dash board on both sides of the walk-through; instruments on the right
    B(a, 'enamel', 0, .62, -.50, 1.78, .20, .30, (.10, .11, .12)); B(a, 'enamel', .36, .705, -.36, .52, .05, .30, (.10, .11, .12), pitch=.62, k=1); B(a, 'planks', -.42, .60, -.345, .62, .13, .012, (.62, .36, .18), k=1); B(a, 'enamel', 0, .37, -.60, 1.66, .42, .04, (.30, .31, .31), k=1); C(a, 'steel', .018, .14, .36, .70, -.24, 'Z', 1, 8, tint=.6); wheel(a, .36, .735, -.17, .165, -.50)
    B(a, 'steel', .70, .70, -.14, .05, .09, .16, .35, k=1); B(a, 'steel', .70, .79, -.14, .025, .13, .025, 1., k=1, part='lever'); a.blob('enamel', (.045, .075, .045), P(.70, .86, -.14), k=1, sub=2, sq=.3, tint=(.86, .30, .06), part='lever')
    [fist(a, (.36 + s * .165 * math.cos(.35), .735 + .165 * math.sin(.35) * .878, -.17 - .165 * math.sin(.35) * .479), (0, .878, -.479), (.36 + s * .27, .66, .30), 'hands') for s in (-1, 1)]
    # seats, rear bench, engine step, floor mat
    for s in (-1, 1): C(a, 'steel', .045, .30, s * .40, .22, .55, 'Y', 1, 10, tint=.7); seat(a, s * .40, .42, .55, .48, .46, .56, (.80, .78, .72)); a.blob('leather', (.40, .03, .10), P(s * .40, .70, .765), k=1, sub=2, sq=.7, tint=(.86, .30, .06))
    seat(a, 0, .38, 1.95, 1.60, .46, .42, (.80, .78, .72)); B(a, 'enamel', 0, .30, 2.62, 1.80, .46, .72, (.86, .85, .81)); B(a, 'canvas', 0, .085, .75, 1.40, .014, 2.5, (.16, .18, .20), k=1, bev=0)
    [cleat(a, s * .93, .59, 2.7) for s in (-1, 1)]; cleat(a, 0, .87, -2.35, False); [lamp(a, s * .34, .845, -2.30, .050, .10, (.86, .85, .81)) for s in (-1, 1)]
    for s in (-1, 1): outboard(a, s * .40, .60, 3.12, 1.0, (.93, .92, .88), (.86, .30, .06), 'motorL' if s < 0 else 'motorR', 'propL' if s < 0 else 'propR')

# ------------------------------------------------------------------ submarine
def tr_submarine(a):
    """Bubble in front, pressure hull behind it, two ballast tanks, a screw on each side. Middle of the hull .10 above the waterline."""
    Y, BODY = .10, (.88, .40, .09); r = wear(11, .06)
    if a.lod == 2: C(a, 'enamel', .75, 1.5, 0, Y, .05, 'Z', 2, 20, tint=BODY); C(a, 'enamel', .75, .55, 0, Y, 1.07, 'Z', 2, 20, r2=.25, tint=BODY)
    N(a, 'enamel', [(.745, -.70), (.755, -.62, 2), (.755, .55), (.72, .80), (.60, 1.06), (.40, 1.26), (.20, 1.36, 2), (0, 1.38)], 0, Y, 0, 'Z', 1, 40, 1, BODY, colour=r); [N(a, 'enamel', [(.752, z0), (.760, z0 + .004), (.760, z1 - .004), (.752, z1)], 0, Y, 0, 'Z', 1, 40, 1, t_) for z0, z1, t_ in ((-.50, -.42, (.93, .90, .80)), (.46, .54, (.93, .90, .80)))]
    N(a, 'enamel', [(.66, .62), (.70, .55, 2), (.70, -.68), (.745, -.70)], 0, Y, 0, 'Z', 1, 32, 1, (.42, .46, .43)); N(a, 'enamel', [(0, .60), (.67, .60), (.67, .62)], 0, Y, 0, 'Z', 1, 26, 1, (.36, .40, .38))
    # clear bubble with one steel ring and its bolts
    vs, F, uv = [], [], []; nu, nv = [36, 22, 12][a.lod], [12, 7, 4][a.lod]
    for i in range(nv + 1): t = i / nv * pi / 2; [(vs.append(V(P(math.cos(q) * .70 * math.cos(t), Y + math.sin(q) * .70 * math.cos(t), -.72 - math.sin(t) * .70))), uv.append((q, t))) for q in (j / nu * 2 * pi for j in range(nu))]
    for i in range(nv):
        for j in range(nu): F.append([i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j])
    a.lod < 2 and skin(a, 'glass', vs, F, uv); a.lod == 2 and skin(a, 'enamel', vs, F, uv, tint=(.10, .16, .18)); N(a, 'steel', [(.69, -.70), (.785, -.70, 2), (.795, -.745, 2), (.775, -.79, 2), (.695, -.79), (.69, -.70)], 0, Y, 0, 'Z', 1, 40, 2, .95)
    [C(a, 'steel', .014, .02, math.cos(t * pi / 10) * .748, Y + math.sin(t * pi / 10) * .748, -.795, 'Z', 0, 6, tint=.7) for t in range(20)]
    # ballast tanks, skids, frame
    for s in (-1, 1):
        N(a, 'enamel', [(0, -.92), (.08, -.90, 2), (.155, -.80, 2), (.175, -.66, 2), (.175, .66, 2), (.155, .80, 2), (.08, .90, 2), (0, .92)], s * .80, -.42, .06, 'Z', 1, 20, 2, (.20, .22, .23), colour=wear(12 + s, .10)); [N(a, 'steel', [(.176, -.02), (.186, -.016), (.186, .016), (.176, .02)], s * .80, -.42, z, 'Z', 1, 20, 1, .8) for z in (-.45, .57)]
        S(a, 'steel', [(s * .62, -.72, -1.05), (s * .62, -.90, -.86), (s * .62, -.90, .84), (s * .62, -.74, 1.05)], .026, 2, 8, .55, n=3); [T(a, 'steel', [(s * .62, -.90, z), (s * .60, -.50, z)], .018, 1, 7, .5) for z in (-.55, .55)]; [B(a, 'steel', s * .74, -.18, z, .12, .10, .08, .5, k=1) for z in (-.40, .50)]
        # screw in its ring
        N(a, 'enamel', [(.170, -.10), (.195, -.09, 2), (.200, .02, 2), (.180, .11, 2), (.168, .11), (.165, -.08), (.170, -.10)], s * .90, Y + .02, .82, 'Z', 1, 26, 2, (.12, .13, .14)); T(a, 'steel', [(s * .60, Y + .02, .84), (s * .90, Y + .02, .84)], .026, 1, 8, .6); a.blob('enamel', (.09, .26, .09), P(s * .90, Y + .02, .88), k=1, sub=2, sq=.1, tint=(.12, .13, .14)); propeller(a, s * .90, Y + .02, .76, .155, 'propL' if s < 0 else 'propR', 4)
        # lamps on a bar above the bubble
        lamp(a, s * .40, .92, -.86, .075, .13); T(a, 'steel', [(s * .40, .90, -.78), (s * .30, .78, -.62)], .018, 1, 7, .6); T(a, 'steel', [(s * .30, Y - .74 * .8, -.80), (s * .34, -.78, -.98)], .016, 1, 6, .5)
    T(a, 'steel', [(-.40, .92, -.80), (.40, .92, -.80)], .017, 1, 7, .6)
    # tail fins; the lower and upper one carry the rudder
    for q in (-1, 1): B(a, 'enamel', 0, Y + q * .50, 1.10, .035, .44, .36, (.10, .11, .12), bev=.014); B(a, 'enamel', q * .50, Y, 1.12, .44, .035, .30, (.10, .11, .12), bev=.014); B(a, 'enamel', 0, Y + q * .50, 1.35, .028, .42, .13, (.90, .88, .80), bev=.010, part='rudder')
    # hatch with a wheel, grab rail, air bottles inside
    N(a, 'enamel', [(.37, .66), (.37, .80, 2), (.355, .82, 2), (.345, .83)], 0, Y, .22, 'Y', 1, 28, 2, (.10, .11, .12)); N(a, 'enamel', [(.36, .82), (.365, .85, 2), (.28, .895, 2), (.10, .915, 2), (0, .918)], 0, Y, .22, 'Y', 1, 28, 2, BODY, 'hatch', r); S(a, 'steel', [(math.cos(t * pi / 5) * .13, Y + .965, .22 + math.sin(t * pi / 5) * .13) for t in range(10)], .011, 1, 7, .95, True, 'hatch', 2); [T(a, 'steel', [(0, Y + .955, .22), (math.cos(t) * .13, Y + .965, .22 + math.sin(t) * .13)], .008, 1, 5, .9, 'hatch') for t in (0, 2.09, 4.19)]; C(a, 'steel', .02, .06, 0, Y + .93, .22, 'Y', 1, 8, tint=.8, part='hatch')
    [S(a, 'steel', [(s * .30, .80, .62), (s * .30, .90, .66), (s * .28, .89, 1.0), (s * .28, .74, 1.02)], .012, 1, 6, .9, n=2) for s in (-1, 1)]
    # inside: floor, seat, desk with the instruments, two grips
    B(a, 'steel', 0, -.47, -.05, 1.04, .03, 1.28, (.30, .31, .31), k=1); seat(a, 0, -.27, .14, .50, .46, .62, (.14, .13, .12), k=1, lean=.16); C(a, 'steel', .05, .18, 0, -.39, .14, 'Y', 1, 10, tint=.5)
    B(a, 'enamel', 0, .02, -.84, .80, .05, .27, (.17, .19, .19), k=1, pitch=.70); B(a, 'enamel', 0, -.22, -.90, .46, .42, .10, (.17, .19, .19), k=1); [B(a, 'enamel', s * .56, -.06, -.36, .16, .05, .60, (.17, .19, .19), k=1) for s in (-1, 1)]
    T(a, 'steel', [(0, -.16, -.72), (0, .0, -.60)], .016, 1, 8, .7); S(a, 'enamel', [(-.13, .10, -.58), (-.13, .01, -.59), (0, .0, -.595), (.13, .01, -.59), (.13, .10, -.58)], .014, 1, 8, RUBBER, n=2, part='wheel')
    [fist(a, (s * .13, .065, -.584), (0, 1, .1), (s * .25, -.12, -.20), 'hands') for s in (-1, 1)]
    [(C(a, 'steel', .006, .014, -.57 + i * .035, -.027, -.42 + j * .05, 'Y', 0, 6, tint=1.), None) for i in range(3) for j in range(5)]; [a.blob('enamel', (.022, .022, .022), P(.52 + i * .035, -.027, -.45 + j * .06), k=0, sub=1, sq=0, tint=((.75, .12, .06), (.16, .55, .20), (.80, .60, .10))[(i + j) % 3]) for i in range(3) for j in range(4)]
    [N(a, 'enamel', [(0, -.24), (.05, -.23, 2), (.066, -.18, 2), (.066, .14, 2), (.045, .20, 2), (.016, .22), (0, .23)], s * .47, -.05, .42, 'Y', 1, 14, 1, (.74, .50, .07)) for s in (-1, 1)]; S(a, 'steel', [(-.56, .42, .50), (-.50, .52, .0), (-.46, .54, -.55)], .014, 1, 6, .6, n=3); S(a, 'steel', [(.56, .42, .50), (.50, .52, .0), (.46, .54, -.55)], .014, 1, 6, (.65, .16, .08), n=3)

ONLY = argv[1].split(',') if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for i, (n, fn) in enumerate([(k[3:], v) for k, v in list(globals().items()) if k.startswith('tr_')]):
    if ONLY and n not in ONLY: continue
    for lod in range(3): a = Asset(n, lod, 1500 + i); fn(a); a.finish()
save('craft_v15' if not ONLY else 'part_' + ONLY[0])
