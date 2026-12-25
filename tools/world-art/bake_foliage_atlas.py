# Tideland world art (v0.19): foliage atlas baked from modelled sprays. Original, procedural, no external sources.
# blender -b --factory-startup -P tools/world-art/bake_foliage_atlas.py -- <outDir> [cell,cell...]
# Every atlas cell is a real 3D spray (needles, lobed leaves with midribs, twigs, blades, petals) rendered
# orthographically with Cycles into two passes: colour (leaf colour x soft occlusion, transparent film) and
# camera-space normal. pack-foliage-atlas.mjs dilates and packs them. The stem root is at the bottom centre.
import bpy, sys, math, random, os
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]; ONLY = argv[1].split(',') if len(argv) > 1 else None
os.makedirs(OUT, exist_ok=True)
RES = 1024
UP = Vector((0, 1, 0))

class Mesh:
    """Triangle/quad soup with per-face colour. Coordinates: x right, y up in the cell (0..1), z to the camera."""
    def __init__(s): s.v, s.f, s.c = [], [], []
    def face(s, pts, col):
        i = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(tuple(range(i, i + len(pts)))); s.c.append(col)

def vary(col, r, dv=.18, dh=.06):
    k = 1 + r.uniform(-dv, dv); return (col[0] * k * (1 + r.uniform(-dh, dh)), col[1] * k, col[2] * k * (1 + r.uniform(-dh, dh)))
def mix(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))

def frame(d):
    d = d.normalized(); s = d.cross(Vector((0, 0, 1)));
    if s.length < 1e-3: s = Vector((1, 0, 0))
    s.normalize(); return d, s, s.cross(d)

def stem(M, pts, r0, r1, col, sides=5):
    n = len(pts) - 1; rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]); d, a, b = frame(d); r = r0 + (r1 - r0) * i / n
        rings.append([p + (a * math.cos(k / sides * 6.283) + b * math.sin(k / sides * 6.283)) * r for k in range(sides)])
    for A, B in zip(rings, rings[1:]):
        for k in range(sides): M.face([A[k], A[(k + 1) % sides], B[(k + 1) % sides], B[k]], col)

def needle(M, p, d, L, w, col, r):
    """Slightly bent four-sided needle with a pale stomata line on one side."""
    d, a, b = frame(d); mid = p + d * L * .55 + b * L * r.uniform(-.05, .05); tip = p + d * L
    M.face([p - a * w * .5, p + b * w * .4, mid + b * w * .5, mid - a * w], vary(col, r, .16)); M.face([p + b * w * .4, p + a * w * .5, mid + a * w, mid + b * w * .5], vary(mix(col, (.5, .62, .5), .12), r, .16))
    M.face([mid - a * w, mid + b * w * .5, tip], vary(col, r, .12)); M.face([mid + b * w * .5, mid + a * w, tip], vary(col, r, .12))

def leaf(M, p, d, n, L, outline, col, r, fold=.25, curl=.15, midrib=None):
    """Leaf blade from a half outline [(t along, half width)], folded along the midrib and curled to the tip."""
    d = d.normalized(); s = d.cross(n).normalized(); n = s.cross(d); c0 = vary(col, r, .2, .1); cr = midrib or mix(c0, (.55, .6, .3), .35)
    def at(t, w): return p + d * t * L + s * w * L + n * (abs(w) * fold - curl * t * t) * L
    for (t0, w0), (t1, w1) in zip(outline, outline[1:]):
        for sg in (-1, 1):
            k = .90 if sg < 0 else 1.06; rib = .018
            M.face([at(t0, rib * sg), at(t0, max(w0, rib) * sg), at(t1, max(w1, rib) * sg), at(t1, rib * sg)], tuple(x * k * r.uniform(.94, 1.06) for x in c0))
        M.face([at(t0, -rib), at(t0, rib), at(t1, rib), at(t1, -rib)], cr)

OAK = [(0, .01), (.10, .06), (.18, .16), (.25, .10), (.34, .25), (.42, .15), (.52, .32), (.61, .19), (.71, .30), (.80, .17), (.89, .19), (1, .02)]
BIRCH = [(0, .02), (.10, .22), (.18, .30), (.24, .27), (.33, .31), (.40, .25), (.52, .22), (.60, .17), (.72, .13), (.86, .06), (1, .005)]
BEECH = [(0, .02), (.12, .15), (.28, .27), (.45, .32), (.62, .28), (.78, .19), (.90, .09), (1, .005)]
HAZEL = [(0, .02), (.08, .26), (.2, .36), (.36, .42), (.5, .43), (.64, .36), (.76, .30), (.84, .16), (1, .005)]
OVAL = [(0, .02), (.15, .20), (.4, .31), (.7, .24), (.9, .10), (1, .01)]
BARK = (.17, .115, .075)

def curve(p, d, L, n, r, bend=Vector((0, 0, 0)), wob=.12):
    pts = [p.copy()]; d = d.normalized()
    for i in range(n): d = (d + bend / n + Vector((r.uniform(-wob, wob), r.uniform(-wob, wob), r.uniform(-wob, wob))) / n).normalized(); p = p + d * L / n; pts.append(p.copy())
    return pts
def along(pts, t):
    x = t * (len(pts) - 1); i = min(int(x), len(pts) - 2); return pts[i].lerp(pts[i + 1], x - i), (pts[i + 1] - pts[i]).normalized()

def conifer_spray(M, r, col, tipcol, needle_len, w, flat, droop, density, side_n, rank=False):
    main = curve(Vector((.5, .0, 0)), Vector((0, 1, .05)), .95, 14, r, Vector((0, 0, -.2)), .10); stem(M, main, .0085, .002, BARK)
    twigs = [(main, 1.0)]
    for i in range(side_n):
        t = .06 + .86 * i / side_n; p, d = along(main, t); sg = -1 if i % 2 else 1
        L = (.46 * (1 - t) ** .75 + .07) * r.uniform(.85, 1.12); a = Vector((sg * r.uniform(.78, .98), r.uniform(.52, .75), r.uniform(-.25, .25) * (1 - flat)))
        tw = curve(p, a, L, 8, r, Vector((0, -droop, -.12)), .16); stem(M, tw, .0045, .0014, mix(BARK, (.35, .25, .12), .4), 4); twigs.append((tw, .85))
        if L > .17:
            for j in range(int(L * 15)):
                tt = .2 + .7 * j / max(1, int(L * 15)); q, dd = along(tw, tt); s2 = -1 if j % 2 else 1; side = Vector((-dd.y, dd.x, 0)) * s2
                t2 = curve(q, dd * .75 + side * .7 + Vector((0, 0, r.uniform(-.2, .2))), L * .36 * (1.15 - tt), 4, r, Vector((0, -droop * .7, 0)), .15); stem(M, t2, .0025, .001, mix(BARK, (.35, .25, .12), .5), 3); twigs.append((t2, .75))
    for pts, scale in twigs:
        LL = sum((b - a).length for a, b in zip(pts, pts[1:])); n = int(LL * density)
        for k in range(n):
            t = (k + r.random()) / n; p, d = along(pts, t); _, a, b = frame(d)
            ang = (r.choice((0, math.pi)) + r.gauss(0, .42)) if rank else r.uniform(0, 6.283)
            o = a * math.cos(ang) + b * math.sin(ang) * (1 - flat * .5); c = mix(col, tipcol, max(0, t - .62) * 2.0 * r.uniform(.5, 1))
            needle(M, p, d * r.uniform(.55, .95) + o * r.uniform(.7, 1), needle_len * scale * r.uniform(.8, 1.15) * (1 - .35 * max(0, t - .85) / .15), w, c, r)

def spruce(M, r): conifer_spray(M, r, (.070, .135, .060), (.16, .26, .08), .034, .0021, .35, .55, 640, 15)
def fir(M, r): conifer_spray(M, r, (.055, .130, .075), (.15, .27, .11), .046, .0032, .85, .12, 460, 14, rank=True)

def pine(M, r):
    """Scots pine: separate bottle-brush shoots with open gaps, so the silhouette stays spiky."""
    main = curve(Vector((.5, 0, 0)), Vector((0, 1, 0)), .80, 9, r, wob=.18); stem(M, main, .011, .004, (.24, .14, .08)); shoots = [(main, .66)]
    for i in range(11):
        t = .16 + .74 * i / 11; p, d = along(main, t); sg = -1 if i % 2 else 1
        tw = curve(p, Vector((sg * r.uniform(.8, 1.1), r.uniform(.5, .85), r.uniform(-.4, .4))), .46 * (1.12 - t * .75) * r.uniform(.8, 1.1), 7, r, Vector((0, .5, 0)), .2); stem(M, tw, .006, .003, (.24, .14, .08), 5); shoots.append((tw, .42))
    for pts, t0 in shoots:
        for k in range(105):
            t = t0 + (1 - t0) * r.random() ** .8; p, d = along(pts, t); _, a, b = frame(d); an = r.uniform(0, 6.283); o = a * math.cos(an) + b * math.sin(an); f = (t - t0) / (1 - t0)
            needle(M, p, d * (.55 + .7 * f) + o * r.uniform(.55, .95), .088 * r.uniform(.7, 1.15), .0021, mix((.085, .155, .070), (.21, .28, .10), r.random() ** 2 * .8), r)

def dead_twig(M, r):
    main = curve(Vector((.5, 0, 0)), Vector((0, 1, 0)), .92, 12, r, wob=.35); stem(M, main, .012, .002, (.21, .18, .15))
    for i in range(16):
        t = .08 + .85 * i / 16; p, d = along(main, t); sg = -1 if i % 2 else 1; L = .42 * (1.05 - t)
        tw = curve(p, Vector((sg, r.uniform(.2, .8), r.uniform(-.4, .4))), L, 8, r, wob=.5); stem(M, tw, .005, .001, (.22, .19, .16), 4)
        for j in range(5):
            q, dd = along(tw, .2 + .75 * j / 5); t2 = curve(q, dd + Vector((r.uniform(-1, 1), r.uniform(-.4, 1), 0)), L * .35, 4, r, wob=.6); stem(M, t2, .0025, .0008, (.24, .21, .17), 3)
            if r.random() < .5:
                for _ in range(8): needle(M, q, Vector((r.uniform(-1, 1), -1.2, r.uniform(-1, 1))), r.uniform(.02, .06), .0014, (.34, .38, .27), r)  # beard lichen

def broad(M, r, shape, size, cols, n_side, leaves_per, droop=0., face=.55, wobble=.2, stalk=.02, spread=.5, twigcol=BARK):
    main = curve(Vector((.5, 0, 0)), Vector((r.uniform(-.1, .1), 1, 0)), .80, 9, r, wob=wobble); stem(M, main, .0085, .0025, twigcol); sprays = [(main, .35)]
    for i in range(n_side):
        t = .08 + .84 * i / n_side; p, d = along(main, t); sg = -1 if i % 2 else 1; L = spread * (1.08 - t * .75) * r.uniform(.75, 1.1)
        tw = curve(p, Vector((sg * r.uniform(.7, 1.1), r.uniform(.35, .95), r.uniform(-.5, .5))), L, 7, r, Vector((0, -droop, 0)), wobble * 1.4); stem(M, tw, .0045, .0014, twigcol, 4); sprays.append((tw, .12))
    for pts, t0 in sprays:
        LL = sum((b - a).length for a, b in zip(pts, pts[1:])); n = max(3, int(leaves_per * LL))
        for k in range(n + 1):
            t = t0 + (1 - t0) * k / n; p, d = along(pts, min(t, 1)); sg = -1 if k % 2 else 1; side = Vector((-d.y, d.x, 0)) * sg
            dd = (d * r.uniform(.4, .9) + side * r.uniform(.5, 1.05) * (0 if k == n else 1) + Vector((0, -droop * .8, r.uniform(-.3, .45)))).normalized()
            nn = (Vector((r.uniform(-face, face), r.uniform(-face, face) + .15, 1))).normalized(); L = size * r.uniform(.7, 1.15); q = p + dd * stalk
            stem(M, [p, q], .0014, .0011, (.30, .36, .14), 3); leaf(M, q, dd, nn, L, shape, r.choice(cols), r, r.uniform(.1, .4), r.uniform(-.05, .3))

def oak(M, r): broad(M, r, OAK, .165, [(.115, .205, .050), (.145, .235, .060), (.095, .180, .050), (.19, .25, .07)], 10, 26, 0, .5, .3, .008, .46)
def birch(M, r): broad(M, r, BIRCH, .082, [(.20, .31, .075), (.165, .275, .065), (.26, .35, .09), (.33, .36, .09)], 13, 44, 1.1, .7, .2, .022, .44, (.13, .08, .06))
def beech(M, r): broad(M, r, BEECH, .125, [(.13, .25, .055), (.16, .29, .065), (.11, .21, .055)], 11, 34, .15, .45, .18, .012, .47)
def hazel(M, r): broad(M, r, HAZEL, .135, [(.15, .26, .070), (.12, .22, .06), (.19, .30, .08)], 9, 27, .1, .55, .3, .018, .42)

def fern(M, r):
    main = curve(Vector((.5, 0, 0)), Vector((0, 1, 0)), .97, 20, r, Vector((0, 0, -.35)), .06); stem(M, main, .007, .0015, (.24, .27, .09))
    n = 15  # separated pinnae with clear gaps and a pointed tip, so the frond still reads as a fern in small mips
    for i in range(n):
        t = .10 + .87 * (i / n) ** .92; p, d = along(main, t); L = .36 * math.sin(min(1, (t + .10) * 2.1) * math.pi / 2) * (1 - t) ** .85 + .010
        for sg in (-1, 1):
            pin = curve(p, Vector((sg, .30 + .5 * t, r.uniform(-.1, .1))), L, 8, r, Vector((0, .15, -.2)), .04); stem(M, pin, .0028, .0008, (.24, .30, .09), 3); m = max(4, int(L * 58)); base = vary((.135, .255, .055), r, .15)
            for k in range(m):
                tt = (k + .4) / m; q, dd = along(pin, tt); l2 = (.035 * (1 - tt) ** .7 + .009) * (1 - .45 * t)
                for s2 in (-1, 1): leaf(M, q, dd * .35 + Vector((-dd.y, dd.x, 0)) * s2, Vector((r.uniform(-.2, .2), r.uniform(-.2, .2), 1)), l2, [(0, .24), (.35, .30), (.75, .20), (1, .04)], base, r, .1, .1)

def bilberry(M, r):
    for s in range(9):
        a = (s - 4) * .17 + r.uniform(-.08, .08); pts = curve(Vector((.5 + (s - 4) * .02, 0, r.uniform(-.1, .1))), Vector((a, 1, 0)), r.uniform(.6, .92), 8, r, wob=.35); stem(M, pts, .005, .0015, (.17, .20, .08), 4); sprs = [pts]
        for j in range(6):
            p, d = along(pts, .25 + .6 * j / 6); t2 = curve(p, d + Vector((r.uniform(-1.1, 1.1), .3, 0)), .20, 4, r, wob=.3); stem(M, t2, .0022, .001, (.17, .22, .08), 3); sprs.append(t2)
        for P in sprs:
            for k in range(13 if P is pts else 6):
                p, d = along(P, .2 + .8 * (k + r.random()) / (13 if P is pts else 6) * .99); sg = r.choice((-1, 1)); leaf(M, p, d * .5 + Vector((-d.y, d.x, 0)) * sg, Vector((r.uniform(-.6, .6), r.uniform(-.4, .7), 1)), .062 * r.uniform(.75, 1.15), OVAL, r.choice([(.13, .23, .06), (.17, .28, .075), (.23, .25, .07), (.34, .17, .07)] if r.random() < .3 else [(.13, .23, .06), (.17, .28, .075)]), r, .2, .1)
            if r.random() < .45:
                p, _ = along(P, .6); ball(M, p + Vector((0, -.02, .03)), .012, (.055, .06, .13), r)

def ball(M, c, R, col, r, n=7):
    def at(i, j): th = math.pi * i / 5; ph = 6.283 * j / n; return c + Vector((math.sin(th) * math.cos(ph), math.cos(th), math.sin(th) * math.sin(ph))) * R
    for i in range(5):
        for j in range(n): M.face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] if 0 < i < 4 else ([at(0, 0), at(1, j), at(1, j + 1)] if i == 0 else [at(4, j), at(5, 0), at(4, j + 1)]), vary(col, r, .1))

def blade(M, r, x, L, lean, w, col, tip, z=0.):
    p = Vector((x, 0, z)); d = Vector((lean * .4, 1, r.uniform(-.1, .1))); n = 9; pts = curve(p, d, L, n, r, Vector((lean * 1.5, -abs(lean) * .9, 0)), .05); tw = r.uniform(-.8, .8)
    for i in range(n):
        f0, f1 = i / n, (i + 1) / n; s0, s1 = Vector((math.cos(tw * f0), 0, math.sin(tw * f0))), Vector((math.cos(tw * f1), 0, math.sin(tw * f1))); w0, w1 = w * (1 - f0 ** 2.2) * (.55 + min(.45, f0 * 2)), w * (1 - f1 ** 2.2) * (.55 + min(.45, f1 * 2))
        d0 = Vector((0, 0, w * .5)); c = mix(col, tip, f0 ** 1.5)
        M.face([pts[i] - s0 * w0, pts[i] - d0, pts[i + 1] - d0, pts[i + 1] - s1 * w1], tuple(x * .86 for x in c)); M.face([pts[i] - d0, pts[i] + s0 * w0, pts[i + 1] + s1 * w1, pts[i + 1] - d0], c)
    return pts

def grass(M, r):
    for k in range(85): blade(M, r, .5 + r.gauss(0, .10), r.uniform(.40, .95), max(-.42, min(.42, r.gauss(0, .24))), r.uniform(.0065, .011), vary(mix((.075, .16, .035), (.15, .24, .05), r.random()), r, .12), vary((.30, .36, .11), r, .15), r.uniform(-.1, .1))
    for k in range(7):
        P = blade(M, r, .5 + r.gauss(0, .08), r.uniform(.8, .97), r.gauss(0, .2), .0028, (.27, .31, .11), (.45, .39, .20), .1)
        for j in range(26): p, d = along(P, .74 + .25 * j / 26); leaf(M, p, d + Vector((r.uniform(-.7, .7), 0, 0)), Vector((0, 0, 1)), .026, OVAL, (.48, .41, .22), r)
def dry_grass(M, r):
    for k in range(95): blade(M, r, .5 + r.gauss(0, .085), r.uniform(.45, .98), max(-.4, min(.4, r.gauss(0, .22))), r.uniform(.0035, .0065), vary(mix((.30, .31, .13), (.45, .38, .19), r.random()), r, .14), vary((.60, .50, .28), r, .12), r.uniform(-.1, .1))
    for k in range(9):
        P = blade(M, r, .5 + r.gauss(0, .06), r.uniform(.86, .99), r.gauss(0, .16), .0026, (.46, .40, .22), (.58, .48, .28), .1)
        for j in range(44): p, d = along(P, .72 + .27 * j / 44); leaf(M, p, d + Vector((r.uniform(-.4, .4), 0, 0)), Vector((0, 0, 1)), .030, OVAL, (.62, .52, .31), r)

def petals(M, c, n, R, col, r, centre, shape=OVAL, tilt=.35):
    ax = Vector((r.uniform(-.4, .4), r.uniform(.1, .6), 1)).normalized(); a = ax.cross(Vector((0, 1, 0))).normalized(); b = ax.cross(a)
    for k in range(n): an = 6.283 * k / n + r.uniform(-.08, .08); d = a * math.cos(an) + b * math.sin(an); leaf(M, c, d + ax * tilt * .4, ax, R, shape, col, r, .1, .1, midrib=mix(col, (.6, .6, .5), .15))
    ball(M, c + ax * R * .1, R * .27, centre, r)
def meadow(M, r):
    for k in range(30): blade(M, r, .5 + r.gauss(0, .13), r.uniform(.25, .6), r.gauss(0, .26), r.uniform(.005, .009), (.11, .20, .045), (.24, .32, .09))
    for k in range(13):
        P = blade(M, r, .5 + r.gauss(0, .13), r.uniform(.5, .88), r.gauss(0, .3), .0032, (.15, .23, .06), (.22, .30, .09), r.uniform(0, .1)); white = r.random() < .62
        petals(M, P[-1], 15 if white else 6, .045 if white else .034, (.80, .80, .74) if white else (.80, .62, .08), r, (.72, .50, .05), [(0, .1), (.5, .16), (.9, .12), (1, .03)] if white else OVAL)
        for j in range(5): p, d = along(P, .15 + .6 * j / 5); leaf(M, p, d + Vector((r.choice((-1, 1)), .1, 0)), Vector((0, 0, 1)), .07, [(0, .02), (.3, .10), (.6, .13), (1, .01)], (.13, .22, .06), r)
def flax(M, r):
    for k in range(24):
        P = blade(M, r, .5 + r.gauss(0, .07), r.uniform(.6, .92), r.gauss(0, .26), .0035, (.17, .27, .10), (.24, .34, .13), r.uniform(-.05, .1))
        for j in range(20): p, d = along(P, .08 + .8 * j / 20); leaf(M, p, d + Vector((r.uniform(-.8, .8), .2, r.uniform(-.5, .5))), Vector((0, 0, 1)), .058, [(0, .03), (.4, .09), (1, .005)], (.19, .30, .12), r)
        if r.random() < .62: petals(M, P[-1], 5, .042, (.22, .33, .74), r, (.75, .72, .45), [(0, .08), (.45, .34), (.85, .36), (1, .16)])
        else: ball(M, P[-1], .014, (.44, .36, .16), r)
def heather(M, r):
    for s in range(24):
        pts = curve(Vector((.5 + r.gauss(0, .05), 0, r.uniform(-.1, .1))), Vector((r.gauss(0, .42), 1, 0)), r.uniform(.5, .92), 9, r, wob=.25); stem(M, pts, .0042, .0015, (.22, .14, .09), 3)
        for j in range(95):
            t = .18 + .82 * r.random(); p, d = along(pts, min(.999, t)); o = Vector((r.uniform(-1, 1), r.uniform(0, .8), r.uniform(-1, 1)))
            if t > .5 and r.random() < .72: ball(M, p + o * .016, .0085, r.choice([(.52, .22, .46), (.60, .30, .54), (.43, .17, .37)]), r, 5)
            else: needle(M, p, d + o, .026, .0026, (.15, .20, .08), r)
def reed(M, r):
    for k in range(30): blade(M, r, .5 + r.gauss(0, .08), r.uniform(.55, .96), r.gauss(0, .24), r.uniform(.007, .012), vary((.17, .25, .07), r, .14), vary((.46, .42, .19), r, .1), r.uniform(-.1, .1))
    for k in range(6):
        P = blade(M, r, .5 + r.gauss(0, .08), r.uniform(.8, .95), r.gauss(0, .1), .0042, (.27, .30, .12), (.40, .36, .18), .1); p, d = along(P, .80); q, _ = along(P, .93); ball(M, p.lerp(q, .02), .0155, (.23, .125, .065), r); stem(M, [p, p.lerp(q, .5), q], .0155, .0155, (.23, .125, .065), 9); ball(M, q, .0155, (.25, .14, .07), r)
def palm(M, r):
    main = curve(Vector((.5, 0, 0)), Vector((0, 1, 0)), .96, 16, r, Vector((0, 0, -.3)), .03); stem(M, main, .011, .002, (.35, .36, .15)); n = 46
    for i in range(n):
        t = .10 + .88 * i / n; p, d = along(main, t); L = .47 * math.sin(math.pi * min(.97, t * .72 + .2)) ** .8 * (1.05 - t * .35)
        for sg in (-1, 1): leaf(M, p, Vector((sg, .62 + t * .7, r.uniform(-.25, .1))), Vector((0, -.2 * sg, 1)), L * r.uniform(.88, 1.05), [(0, .012), (.2, .035), (.6, .030), (1, .002)], (.19, .30, .09), r, .5, .25)

CELLS = [('spruce', spruce), ('fir', fir), ('pine', pine), ('dead', dead_twig), ('oak', oak), ('birch', birch), ('beech', beech), ('hazel', hazel),
         ('fern', fern), ('bilberry', bilberry), ('grass', grass), ('drygrass', dry_grass), ('meadow', meadow), ('flax', flax), ('heather', heather), ('palm', palm), ('reed', reed)]

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
        for d in pr.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = RES; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'
    sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 1.0; o = bpy.data.objects.new('c', cam); o.location = (.5, .5, 5); sc.collection.objects.link(o); sc.camera = o
    return sc
def mat(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(em.outputs[0], out.inputs[0])
    if kind == 'col':
        at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .09; ao.samples = 8; ao.only_local = True
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .42; mr.inputs['To Max'].default_value = 1.08; nt.links.new(ao.outputs['AO'], mr.inputs['Value'])
        mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; nt.links.new(at.outputs[0], mx.inputs[0]); nt.links.new(mr.outputs[0], mx.inputs['Scale']); nt.links.new(mx.outputs[0], em.inputs['Color'])
    else:
        g = nt.nodes.new('ShaderNodeNewGeometry'); a = nt.nodes.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (.5, .5, .5); a.inputs[2].default_value = (.5, .5, .5); nt.links.new(g.outputs['Normal'], a.inputs[0]); nt.links.new(a.outputs[0], em.inputs['Color'])
    return m
for idx, (name, fn) in enumerate(CELLS):
    if ONLY and name not in ONLY: continue
    sc = setup(); M = Mesh(); fn(M, random.Random(1000 + idx * 37))
    me = bpy.data.meshes.new(name); me.from_pydata(M.v, [], M.f); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); i = 0
    for f, c in zip(M.f, M.c):
        for _ in f: ca.data[i].color = (*c, 1); i += 1
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    # fit the spray into the cell, keep the root on the bottom edge centre
    xs = [abs(v[0] - .5) for v in M.v]; ys = [v[1] for v in M.v]; k = min(.485 / max(xs), .975 / max(ys)); ob.scale = (k, k, k); ob.location = (.5 - .5 * k, .004, 0)
    mc, mn = mat('col'), mat('nrm'); me.materials.append(mc); sc.render.filepath = os.path.join(OUT, name + '-col.png'); bpy.ops.render.render(write_still=True)
    me.materials[0] = mn; sc.view_settings.view_transform = 'Raw'; sc.render.filepath = os.path.join(OUT, name + '-nrm.png'); bpy.ops.render.render(write_still=True)
    print('CELL', name, len(M.f), 'faces scale', round(k, 3), flush=True)
