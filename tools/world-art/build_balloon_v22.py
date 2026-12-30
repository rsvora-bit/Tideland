# Tideland world art (v0.22): hot air balloon. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_balloon_v22.py -- <outDir>
# Helpers, node names and surfaces are those of build_garden_v22.py, which is only read. Floor of the basket at z = 0. Part `env` turns about z = 2.10 while it is filled (PIVOT in balloonView.ts).
import os, sys
HEREB = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HEREB
exec(compile(open(os.path.join(HEREB, 'build_garden_v22.py')).read().replace('HERE22 = os.path.dirname(os.path.abspath(__file__))', 'HERE22 = HEREB').split('\nfor g in (argv[1]')[0], 'build_garden_v22', 'exec'))
STRAW, RED, CREAM, BLUE = (.86, .60, .30), (.86, .17, .07), (1.35, 1.22, .94), (.10, .30, .46)
W, H, GORES = .78, 1.06, 12
PROFILE = [(1.02, 3.05), (1.62, 4.0), (2.72, 5.4), (3.72, 7.0), (4.36, 8.6), (4.52, 10.0), (4.20, 11.5), (3.36, 12.8), (2.10, 13.7), (.80, 14.1), (.02, 14.16)]

def square(t, r, c=.22):
    """Point of a square with round corners, t 0..1 around."""
    a = t * 2 * pi; x, y = math.cos(a), math.sin(a); k = (abs(x) ** 7 + abs(y) ** 7) ** (-1 / 7); return x * k * r, y * k * r
def basket(a):
    a.box('planks', (W * 1.94, W * 1.94, .05), (0, 0, .03), k=2, bev=.01, tint=.62); [a.box('wood', (.09, W * 2.02, .07), (x, 0, -.02), k=1, bev=.012, tint=.5) for x in (-.5, 0, .5)]
    n = 72
    if a.lod == 0:
        for q in range(23):
            z = .075 + q * .043; sweep(a, 'canvas', [(*square(i / n, W + (.013 if (i + q) % 2 else -.013)), z + .004 * math.sin(i * 2.1 + q)) for i in range(n)], .0235, 0, 6, 1, tuple(c * a.r.uniform(.82, 1.1) for c in STRAW), closed=True)
        for i in range(0, n, 3): x, y = square(i / n, W); a.cyl('wood', .012, H - .04, (x, y, H / 2 + .02), k=0, seg=6, tint=.85)
    else:
        m = [0, 32, 16][a.lod]; vs = [(*square(i / m, W), z) for z in (.04, H - .03) for i in range(m)]; skin(a, 'canvas', vs, [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], lambda p, k: (math.atan2(p.y, p.x) * W, p.z), tint=tuple(c * .74 for c in STRAW), fix=False)
    m = [0, 32, 16][a.lod] or 48; vs = [(*square(i / m, W - .035), z) for z in (.04, H - .03) for i in range(m)]; skin(a, 'canvas', vs, [(m + i, m + (i + 1) % m, (i + 1) % m, i) for i in range(m)], lambda p, k: (math.atan2(p.y, p.x) * W, p.z), tint=tuple(c * .46 for c in STRAW), fix=False)
    for z, r, t in ((H, .050, (.40, .22, .11)), (.10, .034, (.36, .20, .10))): sweep(a, 'leather', [(*square(i / 40, W), z) for i in range(40)], r, 2, 10, 1, t, closed=True)
    for s in (-1, 1):  # straps under the floor, a step to climb in, sand bags
        for x in (-.36, .36): sweep(a, 'leather', [(x, s * (W + .035), H + .02), (x, s * (W + .042), .6), (x, s * (W + .036), .03)], .024, 1, 6, 3, (.30, .17, .09), flat=.35)
    a.box('canvas', (.26, .03, .13), (0, -W - .02, .42), k=1, bev=.02, tint=(.10, .07, .05))
    for x, y in ((W + .10, -.34), (W + .10, .30), (-W - .10, -.20), (-W - .10, .38), (.40, W + .10)):
        a.blob('canvas', (.10, .10, .17), (x, y, .62), k=2, sub=3, sq=.35, noi=.10, tint=(.62, .50, .30)); rope(a, [(x, y, .78), (x * .95, y * .95, .95), (x * .86, y * .86, H + .03)], .010, 1, (.70, .58, .38))
    for x, y, t in ((-.50, .50, (.62, .14, .08)), (.50, .50, (.14, .30, .36))):  # gas cylinders
        a.cyl('enamel', .145, .62, (x, y, .37), k=2, seg=20, tint=t); a.blob('enamel', (.143, .143, .07), (x, y, .68), k=1, sub=3, sq=1, tint=t); a.cyl('steel', .035, .08, (x, y, .77), k=1, seg=10, tint=1.1); a.cyl('steel', .075, .014, (x, y, .83), k=1, seg=14, tint=(.9, .3, .1))
        sweep(a, 'enamel', [(x, y, .80), (x * 1.15, y * 1.15, 1.10), (x * 1.18, y * 1.18, 1.7), (x * .7, y * .7, 2.06), (.10 * (1 if x > 0 else -1), .05, 2.08)], .013, 1, 7, 6, (.05, .05, .05))
    rope(a, [(-.50 + math.cos(i * .62) * .17, -.50 + math.sin(i * .62) * .17, .075 + i * .0022) for i in range(56)], .015, 1, (.72, .60, .38), n=1)
def frame(a):
    T = .60
    for x in (-1, 1):
        for y in (-1, 1): a.cyl('steel', .024, 1.12, (x * (W - .06 + T) / 2, y * (W - .06 + T) / 2, 1.56), k=2, seg=10, tint=.62, rot=(-math.atan2(y * (T - W + .06), 1.10), math.atan2(x * (T - W + .06), 1.10), 0)); sweep(a, 'leather', [(x * (W - .05), y * (W - .05), 1.04), (x * (W - .06), y * (W - .06), 1.26)], .036, 1, 8, 2, (.32, .18, .10))
        a.cyl('steel', .022, T * 2, (0, x * T, 2.10), 'X', k=2, seg=10, tint=.62); a.cyl('steel', .022, T * 2, (x * T, 0, 2.10), 'Y', k=2, seg=10, tint=.62)
    a.cyl('steel', .018, T * 2, (0, 0, 2.10), 'X', k=1, seg=8, tint=.55)
    for x in (-.17, .17):  # two burners: can, coil, jets
        lathe(a, 'steel', [(.10, 0), (.150, .02, 2), (.155, .30, 2), (.135, .32), (.135, .04), (.05, .02)], (x, 0, 2.10), k=2, seg=22, tint=(1.05, .92, .74)); 
        sweep(a, 'steel', [(x + math.cos(i * .7) * .118, math.sin(i * .7) * .118, 2.16 + i * .0052) for i in range(44)], .011, 0, 6, 1, (1.1, .62, .34)); a.cyl('steel', .05, .05, (x, 0, 2.12), k=1, seg=10, tint=(1.1, .7, .4))
    a.box('steel', (.20, .05, .035), (0, -.14, 2.02), k=1, bev=.008, tint=(.9, .22, .08)); a.cyl('steel', .010, .12, (0, -.10, 2.05), 'Y', k=1, seg=6, tint=.5)
    rope(a, [(.24, -.24, 2.95), (.25, -.25, 2.2), (.27, -.27, 1.75), (.27, -.27, 1.58)], .008, 1, (.80, .16, .08)); a.blob('wood', (.022, .022, .035), (.27, -.27, 1.56), k=1, sub=2, sq=1, tint=.9)
def envelope(a):
    C = curve([(r, 0, z) for r, z in PROFILE], [4, 2, 1][a.lod]); per = [6, 3, 1][a.lod]; n = GORES * per; rows = len(C); vs = []; L = [0]
    for p, q in zip(C, C[1:]): L.append(L[-1] + (q - p).length)
    for p in C:
        for i in range(n): u = (i % per) / per; w = i / n * 2 * pi; r = max(.02, p.x) * (1 + .038 * math.sin(pi * u)); vs.append((math.cos(w) * r, math.sin(w) * r, p.z + .05 * math.sin(pi * u) * (p.x / 4.5)))
    sets = {}
    for j in range(rows - 1):
        for i in range(n):
            g = i // per; u = (i + .5) / n * 2 * pi; z = (C[j].z + C[j + 1].z) / 2 + math.sin(u * 6) * .62; t = BLUE if 8.7 < z < 10.3 or C[j].z < 3.9 else RED if g % 2 else CREAM; sets.setdefault(t, []).append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    for t, F in sets.items():
        used = sorted({v for f in F for v in f}); idx = {v: k for k, v in enumerate(used)}
        skin(a, 'canvas', [vs[v] for v in used], [tuple(idx[v] for v in f) for f in F], lambda p, k: (math.atan2(p.y, p.x) * 3.0, p.z * .9), tint=t, part='env', fix=False)
    for g in range(GORES):  # load tapes along the seams, then wires down to the frame
        w = g / GORES * 2 * pi; c, s = math.cos(w), math.sin(w)
        sweep(a, 'canvas', [(c * (p.x + .012), s * (p.x + .012), p.z) for p in C[:-1]], .020, 1, 5, 1, (.50, .42, .26), part='env')
        q = max(abs(c), abs(s)); sweep(a, 'steel', [(math.copysign(.60, c) * (1 if abs(c) > .3 else abs(c)), math.copysign(.60, s) * (1 if abs(s) > .3 else abs(s)), 2.10), (c * 1.02, s * 1.02, 3.05)], .007 if a.lod == 0 else .012, 2, 5, 1, .35, part='env')
    sweep(a, 'leather', [(math.cos(i / 36 * 2 * pi) * 1.02, math.sin(i / 36 * 2 * pi) * 1.02, 3.05) for i in range(36)], .030, 1, 7, 1, (.34, .20, .11), closed=True, part='env')
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for lod in range(3):
    a = Asset('balloon', lod, 2290); basket(a); frame(a); envelope(a); a.finish()
save('balloon_v22')
