# Tideland world art (v0.22, Outpost & Fauna 2.0): planters, crops in four stages, seeds, watering can, feathers, saddle. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_garden_v22.py -- <outDir> [garden_v22,items_v22] [<name>,...]
# Helpers, node names and surfaces are those of build_items_v16.py, which is only read. Front = Blender -Y = glTF +Z. The soil of a planter lies at z = .36 (GARDEN.SOIL).
import os, sys
HERE22 = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERE22
exec(compile(open(os.path.join(HERE22, 'build_items_v16.py')).read().replace('os.path.abspath(__file__)', "os.path.join(HERE22, 'x')").split('for g in (argv[1]')[0], 'build_items_v16', 'exec'))
TARP, SOIL = (.10, .26, .40), (.125, .080, .050)

# ------------------------------------------------------------------ planters: weathered boards, corner posts, a blue tarp folded over the edge
def planter(a, w, d, dividers):
    a.box('gravel', (w - .08, d - .08, .05), (0, 0, .305), k=2, bev=0, tint=SOIL)
    H = .40; t = .045
    for s in (-1, 1):
        boards(a, 'planks', 2, w - .02, H - .05, t, (0, s * (d / 2 - t / 2), H / 2 - .005), False, plane='XZ', seed=31 + s, tint=.92, warp=.004)
        [a.box('planks', (t, d - 2 * t, (H - .05) / 2 - .006), (s * (w / 2 - t / 2) + a.r.uniform(-.004, .004), 0, .020 + (H - .05) * (.25 + .5 * i)), tint=.80 + .14 * a.r.random(), warp=.004 if a.lod == 0 else 0) for i in range(2)]
        for q in (-1, 1):
            a.box('wood', (.085, .085, H + .02), (s * (w / 2 - .035), q * (d / 2 - .035), (H + .02) / 2), bev=.010, tint=.74); a.cyl('steel', .010, .008, (s * (w / 2 - .035), q * (d / 2 + .008), H * .72), 'Y', k=0, seg=8, tint=.6); a.cyl('steel', .010, .008, (s * (w / 2 - .035), q * (d / 2 + .008), H * .28), 'Y', k=0, seg=8, tint=.6)
    # the tarp hangs over the boards in uneven flaps
    n = max(3, int(w / .30)); r = a.r
    for s in (-1, 1):
        a.box('canvas', (w - .10, .075, .012), (0, s * (d / 2 - .030), H + .002), k=2, bev=.004, tint=TARP, warp=.004); a.box('canvas', (.075, d - .10, .012), (s * (w / 2 - .030), 0, H + .002), k=2, bev=.004, tint=TARP, warp=.004)
        for i in range(n):
            L = (w - .16) / n; drop = r.uniform(.045, .105); a.box('canvas', (L * .97, .007, drop), (-w / 2 + .08 + L * (i + .5), s * (d / 2 + .006), H - drop / 2 + .002), (0, 0, r.uniform(-.02, .02)), k=1, bev=.002, tint=tuple(c * r.uniform(.85, 1.15) for c in TARP))
        for i in range(max(1, int(d / .30))):
            m = max(1, int(d / .30)); L = (d - .16) / m; drop = r.uniform(.045, .10); a.box('canvas', (.007, L * .97, drop), (s * (w / 2 + .006), -d / 2 + .08 + L * (i + .5), H - drop / 2 + .002), k=1, bev=.002, tint=tuple(c * r.uniform(.85, 1.15) for c in TARP))
        [a.cyl('steel', .012, .006, (-w / 2 + .14 + i * (w - .28) / 3, s * (d / 2 - .030), H + .010), k=0, seg=8, tint=.9) for i in range(4)]
    for x in (-.27, .27): a.box('wood', (.032, d - .10, .055), (x, 0, H - .035), k=2, bev=.006, tint=.80)
    for y in dividers: a.box('wood', (w - .10, .032, .055), (0, y, H - .040), k=2, bev=.006, tint=.78)
def st_planterBox(a): planter(a, 1.78, 1.78, (-.27, .27))
def st_smallPlanter(a): planter(a, 1.78, .64, ())
def st_gardenSoil(a):
    """One plot of dark crumbly soil, .52 m wide, its top at z = 0. The game darkens it with moisture."""
    r = a.r; mound(a, 'gravel', .275, .030, (0, 0, -.022), k=2, noi=.35, tint=SOIL, seed=5); a.box('gravel', (.53, .53, .03), (0, 0, -.030), k=2, bev=0, tint=tuple(c * .8 for c in SOIL))
    for i in range(30): w = i * 2.4; q = math.sqrt((i + .5) / 30) * .235; s = r.uniform(.010, .026); a.blob('gravel', (s, s * .8, s * .6), (math.cos(w) * q, math.sin(w) * q, .006 + r.uniform(0, .008)), (0, 0, w), k=1 if i % 3 == 0 else 0, sub=1, sq=.2, noi=.3, tint=tuple(c * r.uniform(.7, 1.45) for c in SOIL))

# ------------------------------------------------------------------ crops: foot at z = 0, about .5 m of room each
G, YG = (.13, .30, .08), (.26, .44, .12)
def shade(r, c, lo=.78, hi=1.22): q = r.uniform(lo, hi); return tuple(x * q for x in c)
def sprout(a, tint, n=5):
    r = a.r
    for i in range(n): w = i * 2.4; q = .03 + .055 * math.sqrt(i / n); x, y = math.cos(w) * q, math.sin(w) * q; sweep(a, 'hide', [(x, y, -.01), (x, y, .035), (x + .004, y, .055)], .0032, 1, 5, 3, tint); [leaf(a, (x, y, .052), .040, .020, w + j * pi, shade(r, tint), 'hide', k=2 if i % 2 == 0 else 1, bend=.25, pitch=.55, rib=False) for j in range(2)]
def bush(a, R, H, n, fruit, tint):
    r = a.r
    for i in range(7):
        w = i / 7 * 2 * pi + r.uniform(-.2, .2); top = (math.cos(w) * R * .8, math.sin(w) * R * .8, H * r.uniform(.72, 1)); sweep(a, 'bark', [(math.cos(w) * .012, math.sin(w) * .012, -.01), (math.cos(w) * R * .30, math.sin(w) * R * .30, H * .45), top], lambda t: .0070 * (1 - .6 * t), 2 if i % 2 == 0 else 1, 6, 5, (.60, .42, .30))
    for i in range(n):
        z = (i + .5) / n; w = i * 2.39996; q = R * math.sqrt(max(.05, 1 - (2 * z - .9) ** 2 * .75)); p = (math.cos(w) * q * r.uniform(.45, 1), math.sin(w) * q * r.uniform(.45, 1), H * (.16 + .84 * z)); leaf(a, p, r.uniform(.060, .088), .042, w + r.uniform(-.5, .5), shade(r, tint if i % 4 else YG), 'hide', k=2 if i % 3 == 0 else 1 if i % 3 == 1 else 0, bend=.30, pitch=r.uniform(.1, .7), rib=False)
    for i in range(fruit):
        w = i * 2.4 + .7; z = r.uniform(.30, .92); q = R * r.uniform(.72, 1.02); p = V((math.cos(w) * q, math.sin(w) * q, H * z)); [a.blob('enamel', (.026, .026, .027), p + V((math.cos(j * 2.2) * .015, math.sin(j * 2.2) * .015, -.012 * j)), k=2 if j == 0 and i % 2 == 0 else 1 if j < 2 else 0, sub=2, sq=0, noi=.03, tint=(.56, .045, .045) if (i + j) % 4 else (.40, .030, .060)) for j in range(3)]
def st_cropBerries1(a): sprout(a, G)
def st_cropBerries2(a): bush(a, .115, .20, 34, 0, G)
def st_cropBerries3(a):
    bush(a, .175, .36, 74, 0, G); r = a.r
    for i in range(16): w = i * 2.4; q = .16 * r.uniform(.6, 1.05); p = V((math.cos(w) * q, math.sin(w) * q, .36 * r.uniform(.45, 1.02))); [a.blob('enamel', (.013, .013, .006), p + V((math.cos(j * 1.256) * .010, math.sin(j * 1.256) * .010, 0)), k=1 if j % 2 == 0 else 0, sub=1, sq=0, tint=(.92, .90, .84)) for j in range(5)]
def st_cropBerries4(a): bush(a, .205, .43, 92, 22, (.12, .27, .07))
def yarrow(a, n, H, flower):
    r = a.r; T = (.36, .50, .22)
    for i in range(n):
        w = i * 2.4; q = .105 * math.sqrt((i + .3) / n); x, y = math.cos(w) * q, math.sin(w) * q; h = H * r.uniform(.78, 1.05); lean = (math.cos(w) * h * .16, math.sin(w) * h * .16); sweep(a, 'hide', [(x, y, -.01), (x + lean[0] * .4, y + lean[1] * .4, h * .5), (x + lean[0], y + lean[1], h)], .0038, 2 if i % 2 == 0 else 1, 5, 4, T)
        for j in range(5): z = h * (.10 + .15 * j); leaf(a, (x + lean[0] * z / h, y + lean[1] * z / h, z), .085 * (1.1 - .13 * j), .020, w + j * 2.2, shade(r, T), 'hide', k=2 if j == 0 else 1 if j % 2 == 0 else 0, bend=.3, pitch=.6, rib=False, lobes=1)
        if flower:
            for j in range(12 if flower > 1 else 6): u = j * 2.4; e = .034 * math.sqrt(j / 12) * (1 if flower > 1 else .7); a.blob('hide', (.024, .023, .013), (x + lean[0] + math.cos(u) * e, y + lean[1] + math.sin(u) * e, h + .010 - e * e * 6), k=2 if j < 3 else 1 if j % 2 == 0 else 0, sub=1, sq=.1, noi=.2, tint=(2.0, 1.95, 1.72) if flower > 1 else (1.0, 1.15, .60))
def st_cropHerbs1(a): sprout(a, (.30, .44, .20))
def st_cropHerbs2(a): yarrow(a, 7, .17, 0)
def st_cropHerbs3(a): yarrow(a, 10, .33, 1)
def st_cropHerbs4(a): yarrow(a, 12, .46, 2)
def flax(a, n, H, tint, head):
    r = a.r
    for i in range(n):
        w = i * 2.4; q = .165 * math.sqrt((i + .3) / n); x, y = math.cos(w) * q, math.sin(w) * q; h = H * r.uniform(.80, 1.05); dx, dy = math.cos(w) * h * .10, math.sin(w) * h * .10; c = shade(r, tint); sweep(a, 'hide', [(x, y, -.01), (x + dx * .3, y + dy * .3, h * .55), (x + dx, y + dy, h)], .0030, 2 if i % 3 == 0 else 1 if i % 3 == 1 else 0, 4, 4, c)
        for j in range(4): z = h * (.18 + .19 * j); leaf(a, (x + dx * z / h, y + dy * z / h, z), .055, .009, w + j * 2.1, c, 'hide', k=1 if j == 1 and i % 2 == 0 else 0, bend=.15, pitch=.95, rib=False)
        if head == 'flower': [a.blob('enamel', (.017, .017, .006), (x + dx + math.cos(j * 1.256) * .011, y + dy + math.sin(j * 1.256) * .011, h + .004), k=1 if i % 2 == 0 and j < 3 else 0, sub=1, sq=0, tint=(.20, .30, .78)) for j in range(5)]; a.blob('enamel', (.012, .012, .010), (x + dx, y + dy, h + .004), k=2 if i % 3 == 0 else 1, sub=1, sq=0, tint=(.30, .38, .80))
        if head == 'boll': a.blob('hide', (.019, .019, .021), (x + dx, y + dy, h + .006), k=2 if i % 3 == 0 else 1 if i % 3 == 1 else 0, sub=1, sq=0, tint=(1.05, .74, .34))
def st_cropFlax1(a): sprout(a, (.24, .42, .16), 9)
def st_cropFlax2(a): flax(a, 26, .22, (.24, .42, .16), None)
def st_cropFlax3(a): flax(a, 34, .46, (.26, .42, .17), 'flower')
def st_cropFlax4(a): flax(a, 38, .54, (.80, .66, .30), 'boll')

# ------------------------------------------------------------------ things to carry
def seeds(a, label, grain, size, shape):
    """Small paper bag with a picture of the plant, its corner torn open; a pinch of seeds in front."""
    r = a.r; pouch(a, .095, .050, .115, (-.012, .016, 0), (1.25, 1.05, .74), 'canvas', seed=3, neck=.80, mouth=.90, slump=.05); a.box('canvas', (.052, .0025, .050), (-.012, -.0125, .050), (.10, 0, 0), k=1, bev=0, tint=(1.5, 1.42, 1.15)); shape((-.012, -.0155, .050))
    for i in range(30): w = i * 2.4; q = .034 * math.sqrt((i + .4) / 30); a.blob('enamel', tuple(s * r.uniform(.85, 1.15) for s in size), (.022 + math.cos(w) * q, -.048 + math.sin(w) * q * .7, size[2] * .55 + max(0, .008 - q * .28)), (0, 0, r.uniform(0, 3)), k=2 if i % 6 == 0 else 1 if i % 2 == 0 else 0, sub=1, sq=0, tint=shade(r, grain))
def it_berrySeeds(a): seeds(a, 'b', (.50, .27, .12), (.0072, .0056, .0050), lambda p: [a.blob('enamel', (.015, .004, .015), V(p) + V((x, 0, z)), k=1, sub=2, sq=0, tint=(.55, .05, .05)) for x, z in ((-.010, -.006), (.009, -.008), (0, .008))])
def it_herbSeeds(a): seeds(a, 'h', (.62, .55, .40), (.0062, .0032, .0028), lambda p: [a.box('enamel', (.0022, .001, .030), V(p) + V((0, 0, -.006)), k=1, bev=0, tint=(.16, .34, .12)), *[a.blob('enamel', (.010, .004, .008), V(p) + V((x, 0, .012 + z)), k=1, sub=1, sq=0, tint=(.92, .90, .80)) for x, z in ((-.010, 0), (0, .004), (.010, 0))]])
def it_flaxSeeds(a): seeds(a, 'f', (.36, .17, .06), (.0078, .0044, .0026), lambda p: [a.blob('enamel', (.012, .004, .012), V(p) + V((math.cos(j * 1.256) * .009, 0, math.sin(j * 1.256) * .009)), k=1, sub=1, sq=0, tint=(.20, .32, .74)) for j in range(5)])
def it_wateringCan(a):
    """Galvanised can with a brass rose, a long spout with a brace and a bowed handle."""
    Z = (.62, .66, .66); C = rust_at(7, -.18, (.95, 1.0, 1.0), (.62, .34, .18)); lathe(a, 'steel', [(.088, 0), (.096, .004, 3), (.094, .014, 2), (.092, .020), (.090, .150, 3), (.095, .156, 2), (.090, .162, 2), (.084, .160), (.082, .060)], (0, 0, 0), seg=30, cap=False, colour=C); a.cyl('steel', .088, .006, (0, 0, .010), k=2, seg=26, tint=.5)
    [ring(a, 'steel', .0925, (0, 0, z), .0028, 30, 5, 1, .85) for z in (.045, .115)]; pelt(a, 'steel', [(-.086, -.02), (-.02, .070), (.03, .078), (.03, -.078), (-.02, -.070), (-.086, .02)], .003, (-.018, 0, .160), k=2, soft=.002, wr=0, grid=.03, n=1, tint=.85)
    sweep(a, 'steel', [(.082, 0, .035), (.150, 0, .075), (.215, 0, .165), (.262, 0, .215)], lambda t: .017 - .008 * t, 2, 12, 9, (.95, 1.0, 1.0)); lathe(a, 'steel', [(.010, 0), (.026, .026, 2), (.034, .034, 2), (.034, .038, 2), (0, .044)], (.255, 0, .208), (0, .80, 0), 20, tint=(1.5, .95, .45)); [a.cyl('enamel', .0020, .002, V((.255, 0, .208)) + Euler((0, .80, 0)).to_matrix() @ V((math.cos(i * 2.4) * .024 * math.sqrt(i / 14), math.sin(i * 2.4) * .024 * math.sqrt(i / 14), .0425)), rot=(0, .80, 0), k=0, seg=6, tint=(.05, .05, .05)) for i in range(14)]
    a.tube('steel', [(.085, 0, .150), (.205, 0, .160)], .0040, k=1, seg=7, tint=.8); sweep(a, 'steel', [(-.088, 0, .040), (-.150, 0, .070), (-.168, 0, .150), (-.120, 0, .235), (-.020, 0, .262), (.048, 0, .225), (.062, 0, .160)], .0075, 2, 9, 14, (.85, .9, .9)); sweep(a, 'leather', [(-.150, 0, .205), (-.095, 0, .250), (-.035, 0, .263)], .0112, 1, 9, 6, (.62, .40, .25))
def plume(a, at, L, w, yaw, tint, k=2, lift=.0):
    M = Matrix.Translation(at) @ Euler((0, -lift, yaw)).to_matrix().to_4x4(); n = 11; R, E = [], (0, -lift, yaw)
    P = [(-L / 2, 0)] + [(-L / 2 + L * (.20 + .80 * t), w / 2 * math.sin(min(1, .16 + t) * pi) ** .6 * (1 - .10 * (i % 2))) for i, t in enumerate([j / n for j in range(n + 1)])]; O = P + [(x, -y * .72) for x, y in P[::-1][1:-1]]
    pelt(a, 'hide', O, .0016, at, E, k=k, soft=.001, wr=.003, wf=26, grid=.013, n=2, tint=tint, colour=None); a.tube('hide', [M @ V((-L / 2 - .018, 0, .001)), M @ V((L * .1, 0, .0024)), M @ V((L * .48, 0, .0020))], .0013, k=1, seg=5, tint=(1.6, 1.5, 1.2))
def it_feather(a):
    [plume(a, (x, y, z), L, w, yaw, c, 2 if i < 3 else 1, lift) for i, (x, y, z, L, w, yaw, c, lift) in enumerate(((0, -.022, .004, .180, .034, .10, (1.9, 1.85, 1.70), .04), (.010, .012, .008, .165, .030, -.16, (1.7, 1.5, 1.2), .06), (-.012, .034, .012, .150, .030, .34, (.95, .62, .36), .05), (.012, -.004, .016, .140, .026, -.42, (1.9, 1.85, 1.75), .03)))]; ring(a, 'canvas', .011, (-.076, .002, .011), .0028, 12, 5, 1, (.62, .50, .34), (0, pi / 2, 0))
def it_saddle(a):
    """Leather seat with pommel and cantle over a wool pad; girth, and stirrups on both sides. The horse goes along X, its head at +X."""
    L = (.40, .235, .135); D = (.26, .150, .09)
    def arch(half, z0): return lambda p: V((p.x, math.sin(p.y / .20) * half, z0 + math.cos(p.y / .20) * .13 + p.z + .06 * (p.x / .24) ** 2))
    pelt(a, 'canvas', [(-.27, -.30), (.24, -.30), (.27, -.12), (.26, .12), (.24, .30), (-.27, .30)], .018, k=2, soft=.012, wr=.006, wf=9, grid=.030, n=3, tint=(.50, .20, .13), shape=arch(.205, .11)); pelt(a, 'canvas', [(-.262, -.255), (.235, -.255), (.235, -.235), (-.262, -.235)], .021, k=1, soft=.003, wr=0, grid=.03, n=1, tint=(1.1, .92, .62), shape=arch(.207, .11)); pelt(a, 'canvas', [(-.262, .235), (.235, .235), (.235, .255), (-.262, .255)], .021, k=1, soft=.003, wr=0, grid=.03, n=1, tint=(1.1, .92, .62), shape=arch(.207, .11))
    pelt(a, 'leather', [(-.20, -.12), (-.10, -.25), (.10, -.26), (.17, -.12), (.18, 0), (.17, .12), (.10, .26), (-.10, .25), (-.20, .12)], .016, k=2, soft=.010, wr=.003, wf=10, grid=.026, n=3, tint=L, shape=arch(.190, .135))
    a.blob('leather', (.36, .20, .070), (-.01, 0, .285), k=2, sub=4, sq=.25, noi=.03, tint=(.46, .275, .16)); sweep(a, 'leather', [(-.170, -.125, .255), (-.200, -.080, .330), (-.212, 0, .368), (-.200, .080, .330), (-.170, .125, .255)], .024, 2, 9, 10, D, flat=.6, up=(1, 0, 0)); a.blob('leather', (.075, .085, .100), (.165, 0, .325), k=2, sub=3, sq=.2, tint=D); lathe(a, 'steel', [(.012, 0), (.018, .010, 2), (.030, .040, 2), (.020, .052, 2), (0, .054)], (.180, 0, .360), (0, .25, 0), 16, k=1, tint=(1.3, .90, .5))
    for s in (-1, 1): sweep(a, 'leather', [(.02, s * .160, .235), (.03, s * .215, .110), (.03, s * .222, -.06)], .015, 2, 6, 6, D, flat=.25, up=(0, 1, 0)); ring(a, 'steel', .052, (.03, s * .222, -.115), .0070, 20, 6, 1, 1.0, (pi / 2, 0, 0)); a.box('steel', (.095, .050, .010), (.03, s * .222, -.160), k=2, bev=.003, tint=.9); sweep(a, 'canvas', [(-.03, s * .19, .19), (-.03, s * .222, .06), (-.03, s * .200, -.02)], .022, 1, 6, 5, (.72, .56, .36), flat=.22, up=(0, 1, 0)); [a.cyl('steel', .010, .008, (x, s * .150, .262), rot=(.9 * s, 0, 0), k=0, seg=10, tint=(1.5, .95, .5)) for x in (-.12, .11)]

# ------------------------------------------------------------------ field work
OLIVE, DARK, BRASS = (.20, .24, .13), (.035, .036, .038), (1.35, .88, .40)
def it_prospectorKit(a):
    """Open wooden case: a rock hammer, a hand lens, three sample tubes, a dial that finds ore."""
    W, D, H = .30, .20, .055; a.box('planks', (W, D, .010), (0, 0, .006), k=2, bev=.002, tint=.8)
    for s in (-1, 1): a.box('planks', (W, .012, H), (0, s * (D / 2 - .006), H / 2), k=2, bev=.002, tint=.95); a.box('planks', (.012, D - .024, H), (s * (W / 2 - .006), 0, H / 2), k=2, bev=.002, tint=.9)
    a.box('canvas', (W - .026, D - .026, .012), (0, 0, .018), k=2, bev=0, tint=(.32, .10, .07)); a.box('planks', (W, .012, D * .96), (0, D / 2 + .012, H + D * .45), (-.16, 0, 0), k=2, bev=.003, tint=.95); a.box('canvas', (W - .03, .004, D * .84), (0, D / 2 + .004, H + D * .45), (-.16, 0, 0), k=1, bev=0, tint=(.75, .68, .48))
    [a.cyl('steel', .006, .030, (s * .10, D / 2 + .002, H), 'X', k=1, seg=10, tint=BRASS) for s in (-1, 1)]; [a.box('steel', (.020, .006, .022), (s * .085, -D / 2 - .002, H - .012), k=1, bev=.001, tint=BRASS) for s in (-1, 1)]
    sweep(a, 'wood', [(-.120, -.066, .036), (.030, -.062, .037), (.060, -.061, .037)], .0095, 2, 9, 8, .85, flat=.8); a.box('steel', (.024, .066, .022), (.070, -.058, .037), k=2, bev=.004, tint=.95); solid(a, 'steel', [(0, -.010), (.050, -.002), (.050, .002), (0, .010)], lambda x, y: .010, (.070, -.030, .037), (0, 0, 1.45), grid=.02, n=1, tint=1.1)
    lathe(a, 'steel', [(.042, 0), (.046, .003, 2), (.046, .020, 2), (.041, .024, 2), (.038, .020)], (-.080, .032, .024), seg=30, cap=False, tint=BRASS); a.cyl('enamel', .040, .004, (-.080, .032, .040), k=2, seg=28, tint=(.85, .82, .70)); a.box('enamel', (.003, .034, .002), (-.076, .040, .0432), (0, 0, -.5), k=1, bev=0, tint=(.55, .05, .03)); [a.box('enamel', (.0018, .007, .0012), (-.080 + math.sin(i * .5236) * .034, .032 + math.cos(i * .5236) * .034, .0428), (0, 0, -i * .5236), k=1 if i % 3 == 0 else 0, bev=0, tint=DARK) for i in range(12)]
    for i, c in enumerate(((.85, .74, .10), (.52, .25, .12), (.62, .62, .60))):
        y = .066 - i * .027; a.cyl('glass', .0105, .088, (.058, y, .036), 'X', k=2, seg=14, tint=1.); a.cyl('leather', .0100, .012, (.108, y, .036), 'X', k=1, seg=12, tint=.8); [a.blob('gravel', (.008, .007, .006), (.030 + j * .011, y, .033 + .002 * (j % 2)), (0, 0, j), k=1 if j % 2 else 0, sub=1, sq=.2, tint=c) for j in range(6)]
    ring(a, 'steel', .017, (-.012, .066, .030), .0030, 20, 6, 1, BRASS); a.cyl('glass', .0165, .003, (-.012, .066, .030), k=1, seg=18, tint=1.); sweep(a, 'steel', [(-.012, .049, .030), (-.012, .022, .030)], .0035, 1, 7, 3, DARK)
def it_fieldRadio(a):
    """Olive set in a canvas cover: whip aerial, handset, two dials, a small lamp."""
    a.box('enamel', (.190, .085, .135), (0, 0, .075), k=2, bev=.008, tint=OLIVE); a.box('canvas', (.198, .093, .060), (0, 0, .034), k=2, bev=.008, tint=(.42, .38, .22), warp=.003); a.box('canvas', (.026, .097, .142), (-.070, 0, .075), k=1, bev=.003, tint=(.36, .32, .18))
    a.box('steel', (.120, .004, .056), (.024, -.0440, .104), k=2, bev=.002, tint=.35); a.box('enamel', (.056, .003, .026), (-.002, -.0466, .112), k=2, bev=.001, tint=(.80, .72, .42)); a.box('enamel', (.0015, .002, .024), (.006, -.0484, .112), k=1, bev=0, tint=(.6, .05, .03)); [a.box('enamel', (.0010, .0015, .008), (-.026 + i * .006, -.0482, .105), k=0, bev=0, tint=DARK) for i in range(9)]
    for x, z, r in ((.052, .110, .014), (-.004, .088, .008), (.022, .088, .008), (.066, .084, .008)): a.cyl('enamel', r, .016, (x, -.052, z), 'Y', k=2 if r > .01 else 1, seg=16, tint=DARK); a.box('enamel', (.0015, .002, r), (x, -.0606, z + r * .4), k=0, bev=0, tint=(.9, .9, .85))
    a.blob('enamel', (.005, .005, .005), (.080, -.047, .124), k=1, sub=2, sq=0, tint=(1.0, .32, .04)); lathe(a, 'steel', [(.011, 0), (.011, .010, 2), (.007, .014, 2), (.007, .030)], (.074, .018, .142), seg=14, tint=BRASS); sweep(a, 'steel', [(.074, .018, .165), (.077, .018, .270), (.084, .018, .370)], lambda t: .0028 - .0014 * t, 2, 6, 7, .75); a.blob('enamel', (.005, .005, .005), (.084, .018, .372), k=1, sub=1, sq=0, tint=DARK)
    sweep(a, 'enamel', [(-.078, -.012, .158), (-.040, -.012, .168), (.004, -.012, .168), (.040, -.012, .158)], .0100, 2, 10, 8, DARK); a.blob('enamel', (.020, .018, .013), (-.076, -.012, .152), k=2, sub=3, sq=.1, tint=DARK); a.blob('enamel', (.020, .018, .013), (.040, -.012, .152), k=2, sub=3, sq=.1, tint=DARK)
    sweep(a, 'enamel', [(-.090, -.010, .150), (-.112, -.030, .110), (-.104, -.046, .060), (-.112, -.030, .035), (-.098, .0, .050)], .0038, 1, 7, 12, DARK); sweep(a, 'canvas', [(-.096, .030, .120), (-.120, .080, .040), (-.050, .110, .008), (.060, .105, .008), (.118, .070, .045), (.096, .030, .120)], .010, 1, 6, 14, (.40, .36, .20), flat=.25, up=(0, 0, 1))
def it_fieldNotebook(a):
    """Leather notebook, closed by a cord, a pencil in its loop and a pressed leaf between the pages."""
    C = (.44, .25, .13); a.box('leather', (.130, .180, .006), (0, 0, .004), k=2, bev=.002, tint=C, warp=.001); a.box('leather', (.130, .180, .006), (0, 0, .034), (0, -.02, 0), k=2, bev=.002, tint=C, warp=.001); sweep(a, 'leather', [(-.064, -.089, .019), (-.064, .089, .019)], .017, 2, 10, 3, C, flat=.55, up=(0, 0, 1))
    a.box('canvas', (.120, .170, .023), (.002, 0, .019), k=2, bev=0, tint=(1.55, 1.42, 1.08)); [a.box('canvas', (.1206, .1706, .0012), (.002, 0, .010 + i * .0040), k=1 if i % 2 else 0, bev=0, tint=(1.1, .98, .70)) for i in range(5)]
    rope(a, [(.066, .030, .006), (.069, .030, .020), (.060, .030, .0385), (.0, .031, .0395), (-.066, .030, .034), (-.078, .030, .018), (-.066, .030, .002)], .0024, 1, (.70, .58, .38)); a.cyl('steel', .010, .004, (.030, .030, .0400), k=1, seg=14, tint=BRASS)
    a.cyl('wood', .0042, .150, (.074, -.004, .016), 'Y', k=2, seg=6, tint=(1.35, .72, .16)); lathe(a, 'wood', [(.0042, 0), (.0012, .012, 2), (0, .015)], (.074, -.079, .016), (pi / 2, 0, 0), 6, tint=(1.5, 1.2, .8)); a.cyl('enamel', .0012, .004, (.074, -.093, .016), 'Y', k=1, seg=6, tint=DARK); ring(a, 'leather', .0062, (.074, .030, .016), .0022, 12, 5, 1, C, (pi / 2, 0, 0))
    leaf(a, (.010, .086, .026), .055, .024, 1.45, (.34, .40, .14), 'hide', k=1, bend=.1, pitch=.05); sweep(a, 'hide', [(-.034, -.090, .026), (-.034, -.112, .020), (-.030, -.128, .006)], .0055, 1, 5, 4, (.62, .08, .05), flat=.2)
def it_balloonKit(a):
    """Small wicker basket with the folded striped envelope, a coil of rope and the burner on top."""
    W = (.62, .42, .20); n = 26
    for q in range(9):
        z = .012 + q * .021; sweep(a, 'canvas', [(math.cos(i / n * 2 * pi) * (.150 + .004 * math.sin(i * pi + q * pi)), math.sin(i / n * 2 * pi) * (.110 + .004 * math.sin(i * pi + q * pi)), z) for i in range(n)], .0115, 2 if q % 2 == 0 else 1, 7, n, tuple(c * (.85 + .1 * (q % 3)) for c in W), closed=True)
    [a.cyl('wood', .0065, .205, (math.cos(i / 12 * 2 * pi) * .152, math.sin(i / 12 * 2 * pi) * .112, .102), k=1, seg=7, tint=.8) for i in range(12)]; sweep(a, 'leather', [(math.cos(i / n * 2 * pi) * .152, math.sin(i / n * 2 * pi) * .112, .206) for i in range(n)], .014, 2, 8, n, (.40, .22, .12), closed=True)
    for i, c in enumerate(((.95, .22, .08), (1.35, 1.22, .92), (.95, .22, .08), (1.35, 1.22, .92), (.10, .30, .44))): a.blob('canvas', (.120 - i * .008, .032, .040), (.006 * (-1) ** i, -.066 + i * .033, .222 + .006 * (i % 2)), (0, 0, .06 * (-1) ** i), k=2, sub=4, sq=.25, noi=.05, tint=c)
    rope(a, [(math.cos(i * .7) * (.044 + .001 * i), math.sin(i * .7) * (.034 + .001 * i) - .02, .262 + i * .0016) for i in range(18)], .0062, 1, (.70, .58, .38)); lathe(a, 'steel', [(.020, 0), (.024, .004, 2), (.024, .040, 2), (.034, .060, 2), (.032, .062), (.020, .042)], (.070, .040, .250), (.25, .30, 0), 20, tint=.9, cap=False); ring(a, 'steel', .030, (.082, .032, .290), .0030, 20, 5, 1, BRASS, (.25, .30, 0))

def new22(prefix): return [(k[3:], v) for k, v in list(globals().items()) if k.startswith(prefix) and v.__code__.co_filename.endswith('build_garden_v22.py')]
def write22(name, prefix, only=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, (n, fn) in enumerate(new22(prefix)):
        if only and n not in only: continue
        for lod in range(3):
            a = Asset(n, lod, 2200 + i); fn(a)
            if not n.startswith(('crop', 'gardenSoil')): ground(a)
            a.finish()
    save(name)
for g in (argv[1] if len(argv) > 1 else 'garden_v22,items_v22').split(','):
    ONLY = argv[2].split(',') if len(argv) > 2 and argv[2] else None; write22(g, 'st_' if g == 'garden_v22' else 'it_', ONLY)
