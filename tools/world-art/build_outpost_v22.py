# Tideland world art (v0.22): the Outpost, a walled trading post on level ground beside the road. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_outpost_v22.py -- <outDir>     writes site_22.glb and adds kind 22 to <outDir>/sites.json
# Same conventions and helpers as build_places_v13.py. Front (gate, road) is -y; inside of the walls x -26..26, y -21..21. The sign of the post is a cream wave on harbour blue.
# Anchors: recycler, bench, repair, fire = public stations; vend0-5 and trader0-2 = where trade is done; tower0-1 = where the guards stand; note = board with the rules.
import os
HERE5 = os.path.dirname(os.path.abspath(__file__)); places = open(os.path.join(HERE5, 'build_places_v13.py')).read(); exec(compile(places.split('# ---------- 19')[0].replace('os.path.dirname(os.path.abspath(__file__))', 'HERE5'), 'build_places_v13', 'exec'))
BLUE, CREAM, ORANGE, BRICK = (.13, .36, .50), (1.25, 1.14, .88), (1.15, .50, .12), (.98, .52, .38); HX, HY = 26., 21.
def tilted(a, slot, size, at, rot=(0, 0, 0), **k): a.box(slot, size, at, rot, **k)
def wave(a, M, s=1., tint=CREAM):
    """Three crests in relief on the local XZ plane, looking along local -Y."""
    if a.lod == 2: return
    for r in range(2):
        for i in range(3):
            x, z = (i - 1 + (r % 2) * .5) * .62 * s, (r - .5) * .42 * s; prism(a, 'enamel', [(x - .30 * s, z - .10 * s), (x - .08 * s, z + .15 * s), (x + .12 * s, z + .17 * s), (x + .20 * s, z + .05 * s), (x + .08 * s, z + .07 * s), (x + .04 * s, z - .02 * s), (x + .30 * s, z - .10 * s)], .012, M, tint, k=1)
class Paint(tuple):
    """A colour that `wall` may shade by multiplying it."""
    def __mul__(s, k): return Paint(c * k for c in s)
FIT = {'doors': [], 'panes': []}
def pane(a, x, y, z, w, h, yaw=0., hard=False, bars=1, frame=True):
    """A window: its frame is part of the model, the glass itself is hung by the game (src/app/SiteFittings.ts), so that it can break. Hard panes only crack."""
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z'); P = lambda *p: M @ V(p)
    if a.lod == 0: FIT['panes'].append([round(v, 3) for v in (x, -y, z, w, h, yaw)] + [1 if hard else 0])
    if a.lod == 2: a.box('glass', (w, .03, h), P(0, 0, 0), (0, 0, yaw), bev=0, tint=.8); return
    if frame:
        [a.box('enamel', (.055, .07, h), P(u, 0, 0), (0, 0, yaw), k=1, tint=(.30, .34, .34), bev=0) for u in [-w / 2 + .027, w / 2 - .027] + [(i + 1) * w / (bars + 1) - w / 2 for i in range(bars)]]
        [a.box('enamel', (w, .07, .055), P(0, 0, v), (0, 0, yaw), k=1, tint=(.30, .34, .34), bev=0) for v in (-h / 2 + .027, h / 2 - .027)]
def fittings(k):
    json.dump(FIT, open(os.path.join(OUT, f'fittings_{k}.json'), 'w')); print('FITTINGS', k, len(FIT['doors']), 'doors', len(FIT['panes']), 'panes')
def panels(a, x0, y0, x1, y1, painted=()):
    """Precast wall with posts, a painted band here and there and three strands of wire on bent arms."""
    P, Q = V((x0, y0, 0)), V((x1, y1, 0)); d = Q - P; L = d.length; u = d / L; out = V((u.y, -u.x, 0)); yaw = math.atan2(u.y, u.x); n = round(L / 4); s = L / n
    solid(a, (L, .22, 3.3), (*((P + Q) / 2).xy, 1.15), (0, 0, yaw))
    for i in range(n):
        c = P + u * s * (i + .5); t = a.r.uniform(.82, 1.12); h = 2.62
        for j in range(3): a.box('concrete', (s - .26, .13, h / 3 - .02), (c.x, c.y, h / 3 * (j + .5) + .03), (0, 0, yaw), tint=t * a.r.uniform(.94, 1.05), bev=.02, k=2 if a.lod < 2 or j == 0 else 1)
        if a.lod == 2: a.box('concrete', (s, .13, h), (c.x, c.y, h / 2), (0, 0, yaw), tint=t, bev=0)
        a.box('concrete', (s, .20, .10), (c.x, c.y, h + .06), (0, 0, yaw), tint=t * .85, bev=.02)
        if i in painted: [a.box('enamel', (s - .28, .012, .8), (*(c + out * o).xy, 1.76), (0, 0, yaw), tint=BLUE, k=1, bev=0) for o in (.071, -.071)]; wave(a, Matrix.Translation((*(c + out * .085).xy, 1.76)) @ Euler((0, 0, yaw)).to_matrix().to_4x4(), .8)
    for i in range(n + 1):
        c = P + u * s * i; a.box('concrete', (.28, .30, 2.9), (c.x, c.y, 1.35), (0, 0, yaw), tint=.92, bev=.03); a.tube('rust', [c + V((0, 0, 2.75)), c + V((0, 0, 3.0)) , c + V((0, 0, 3.36)) + out * .30], .022, k=1, seg=6, tint=.8)
    for h, o in ((3.02, .02), (3.19, .15), (3.35, .29)): a.tube('steel', [P + V((0, 0, h)) + out * o, Q + V((0, 0, h)) + out * o], .010, k=1, seg=4, tint=.7)
    m = int(L / .55); pts = [P + u * L * i / m + V((0, 0, 3.20 + (.17 if i % 2 else -.17))) + out * (.15 + (.12 if i % 4 < 2 else -.12)) for i in range(m + 1)]; a.tube('steel', pts, .008, k=0, seg=3, tint=.8)
def stripes(a, slot, p, q, w, h, n, tints):
    p, q = V(p), V(q)
    if a.lod == 2: beam(a, slot, p, q, w, h, tint=tints[0]); return
    for i in range(n): beam(a, slot, p + (q - p) * i / n, p + (q - p) * (i + 1) / n, w, h, tint=tints[i % len(tints)])
def awning(a, x, y, z, w, d, tint):
    """Striped cloth on two rods, falling towards -y, with a scalloped edge."""
    n = 9 if a.lod < 2 else 1; tilt = .36; L = d / math.cos(tilt)
    for i in range(n): c = tint if i % 2 == 0 else CREAM; u = x - w / 2 + (i + .5) * w / n; a.box('canvas', (w / n, L, .015), (u, y - d / 2, z - math.tan(tilt) * d / 2), (tilt, 0, 0), tint=c, bev=0); a.box('canvas', (w / n, .012, .20), (u, y - d, z - math.tan(tilt) * d - .10), (0, 0, a.r.uniform(-.03, .03)), k=1, tint=c, bev=0)
    [a.tube('steel', [(x + s * (w / 2 - .06), y, z - .62), (x + s * (w / 2 - .06), y - d, z - math.tan(tilt) * d - .02)], .018, k=1, seg=6, tint=.7) for s in (-1, 1)]
GOODS = [((.55, .16, .12), (1.0, .8, .3)), ((.30, .52, .30), (.9, .9, .8)), ((.25, .40, .62), (.95, .6, .2)), ((.9, .75, .4), (.5, .3, .2)), ((.75, .75, .72), (.7, .2, .15)), ((.2, .24, .28), (.85, .55, .2))]
def vending(a, x, y, yaw, tint, i):
    """A repaired drinks machine: lit window with goods, price strip, keypad, chute."""
    c = Car(a, x, y, yaw, .06); c.box('enamel', (.82, 1.12, 1.98), (0, 0, 1.03), tint=tint, bev=.05); c.box('rust', (.76, 1.06, .10), (0, 0, .05), tint=.6); c.solid((.86, 1.14, 2.08), (0, 0, 1.04)); c.box('enamel', (.05, 1.10, .26), (.41, 0, 1.86), tint=CREAM, bev=.02); c.box('glow', (.02, .94, .13), (.436, 0, 1.86), k=1, bev=0)
    c.box('plastic', (.03, .74, 1.02), (.405, -.14, 1.16), k=1, tint=.8, bev=0); c.box('steel', (.05, .22, .62), (.42, .40, 1.26), k=1, tint=.8, bev=.01); c.box('glow', (.012, .13, .06), (.449, .40, 1.48), k=1, bev=0); c.box('plastic', (.012, .14, .20), (.449, .40, 1.28), k=1, tint=1.6, bev=0); c.box('plastic', (.03, .62, .22), (.42, -.10, .38), k=1, tint=.6, bev=.01)
    if a.lod < 2:
        for r in range(4):
            c.box('steel', (.05, .72, .015), (.43, -.14, .70 + r * .245), k=1, tint=.9, bev=0)
            for k in range(5): h = a.r.uniform(.10, .17); c.box('enamel', (.05, .10, h), (.435, -.42 + k * .14, .71 + r * .245 + h / 2), k=1, tint=GOODS[i][(r + k // 2) % 2], bev=.008)
    [c.box('rust', (.012, a.r.uniform(.1, .3), a.r.uniform(.05, .2)), (.413, a.r.uniform(-.4, .4), a.r.uniform(.1, .3)), k=0, tint=.8, bev=0) for _ in range(2)]; place(a, f'vend{i}', *c.p(.95, 0, 0).xy, yaw + pi / 2, 1.2)
def stall(a, x, y, w, tint, i):
    """Counter with goods, shelves behind, a striped awning before it. The trader stands behind the counter and looks to -y."""
    boards = [2, 1, 1][a.lod]
    for j in range(max(1, int(w / .24)) if a.lod == 0 else 1): n = max(1, int(w / .24)) if a.lod == 0 else 1; a.box('planks', (w / n - .01, .06, .92), (x - w / 2 + (j + .5) * w / n, y - .32, .52), tint=.8 * a.r.uniform(.85, 1.1), bev=.006)
    a.box('planks', (w + .2, .86, .07), (x, y, 1.02), tint=1.0, bev=.012); a.box('enamel', (w + .22, .05, .16), (x, y - .43, .97), k=1, tint=tint, bev=.01); solid(a, (w + .2, .86, 1.0), (x, y, .55)); [a.box('planks', (.07, .7, .92), (x + s * (w / 2 - .04), y, .52), k=1, tint=.7) for s in (-1, 1)]
    shelf(a, x - w / 4 - .2, y + 2.55, 0, w / 2 - .5, 2.1, ((-.4, 0, .34, 'enamel', GOODS[i][0]), (.35, 0, .3, 'planks', .9), (-.2, 1, .3, 'canvas', .8), (.4, 1, .28, 'enamel', GOODS[i][1]), (-.4, 2, .24, 'enamel', tint), (.3, 2, .26, 'planks', 1.)))
    shelf(a, x + w / 4 + .2, y + 2.55, 0, w / 2 - .5, 2.1, ((-.4, 0, .3, 'planks', .8), (.3, 0, .36, 'canvas', .7), (-.3, 1, .26, 'enamel', GOODS[(i + 1) % 6][0]), (.3, 1, .3, 'planks', 1.), (.1, 2, .3, 'enamel', GOODS[(i + 2) % 6][1])))
    awning(a, x, y - .55, 2.72, w + .3, 1.5, tint); a.box('steel', (.34, .30, .05), (x + w / 2 - .5, y, 1.09), k=1, tint=.9); a.cyl('steel', .13, .03, (x + w / 2 - .5, y, 1.24), k=1, seg=14, tint=1.1); a.cyl('steel', .02, .14, (x + w / 2 - .5, y, 1.17), k=1, seg=6)
    for j in range(4):
        u = x - w / 2 + .35 + j * .52; kind = (i + j) % 4
        if kind == 0: crate(a, u, y - .05, .30, a.r.uniform(-.2, .2), 1.055)
        elif kind == 1: [a.cyl('enamel', .045, .13, (u + k * .10 - .1, y + a.r.uniform(-.15, .1), 1.12), k=1, seg=10, tint=GOODS[(i + k) % 6][k % 2]) for k in range(3)]
        elif kind == 2: a.blob('canvas', (.34, .28, .26), (u, y, 1.15), k=1, sub=2, sq=.4, noi=.1, tint=(.7, .6, .42))
        else: [a.box('canvas', (.30, .24, .05), (u, y, 1.08 + k * .052), (0, 0, k * .08), k=1, tint=(BLUE, CREAM, (.6, .25, .18))[k], bev=.012) for k in range(3)]
    place(a, f'trader{i}', x, y + 1.0, 0, .08); place(a, f'stall{i}', x, y - .75, 0, 1.15)
def tower(a, x, y, i, side):
    """Guard tower on braced timber legs: plated breastwork, sheet roof, ladder and a searchlight."""
    H = 4.7; W = 1.45
    for sx in (-1, 1):
        for sy in (-1, 1): beam(a, 'wood', (x + sx * (W + .35), y + sy * (W + .35), -.5), (x + sx * W, y + sy * W, H + 2.35), .19, tint=.75, hit=True)
        for z0, z1 in ((.3, 2.4), (2.4, 4.5)): f = lambda z: W + .35 * (1 - z / (H + 2.35)); [beam(a, 'wood', (x + sx * f(z0), y - s * f(z0), z0), (x + sx * f(z1), y + s * f(z1), z1), .07, .12, k=1, tint=.7) for s in (-1, 1)]; [beam(a, 'wood', (x - s * f(z0), y + sx * f(z0), z0), (x + s * f(z1), y + sx * f(z1), z1), .07, .12, k=1, tint=.7) for s in (-1, 1)]
    n = [12, 1, 1][a.lod]; [a.box('planks', (3.5, 3.5 / n - .015, .08), (x, y - 1.75 + (j + .5) * 3.5 / n, H - .05), tint=a.r.uniform(.8, 1.05), bev=.006) for j in range(n)]; solid(a, (3.5, 3.5, .12), (x, y, H - .06))
    for (w, d, dx, dy) in ((3.5, .06, 0, -1.72), (3.5, .06, 0, 1.72), (.06, 3.5, side * 1.72, 0), (.06, 2.2, -side * 1.72, -.6)):
        L = max(w, d); m = 3 if a.lod == 0 else 1; [a.box('sheet' if (j + i) % 2 else 'enamel', (w / m - .01 if w > d else w, d / m - .01 if d > w else d, 1.02), (x + dx + ((j + .5) / m - .5) * (w if w > d else 0), y + dy + ((j + .5) / m - .5) * (d if d > w else 0), H + .54), tint=(.8 if (j + i) % 2 else BLUE), bev=.01) for j in range(m)]; solid(a, (w, d, 1.05), (x + dx, y + dy, H + .52)); a.box('wood', (w + .05, d + .05, .07), (x + dx, y + dy, H + 1.08), k=1, tint=.8)
    corr(a, 4.3, 2.35, (x, y - 1.05, H + 2.62), (.24, 0, 0), tint=.95); corr(a, 4.3, 2.35, (x, y + 1.05, H + 2.62), (-.24, 0, 0), tint=.85); beam(a, 'wood', (x - 2.1, y, H + 2.86), (x + 2.1, y, H + 2.86), .10, k=1, tint=.7); solid(a, (4.2, 4.2, .1), (x, y, H + 2.6))
    lx = x - side * 1.98
    for s in (-1, 1): beam(a, 'wood', (lx, y + 1.15 + s * .27, -.2), (lx, y + 1.15 + s * .27, H + .9), .07, tint=.8)
    [a.tube('wood', [(lx, y + .88, .3 + j * .33), (lx, y + 1.42, .3 + j * .33)], .024, k=1, seg=6, tint=.9) for j in range(14)]
    sandbags(a, x - 1.3, y - 1.35, x + 1.3, y - 1.35, 1); q = (x - side * 1.2, y - 1.74, H + 1.42); a.cyl('steel', .05, .32, (q[0], q[1], q[2] - .18), k=1, seg=8, tint=.6); a.cyl('enamel', .24, .30, q, k=2, seg=16, r2=.17, rot=(pi / 2 + .35, 0, side * .35), tint=(.3, .32, .32)); a.blob('glow', (.38, .12, .38), (q[0], q[1] - .13, q[2] - .05), k=2, sub=2); a.box('planks', (1.5, 1.0, .34), (x + side * .2, y - .75, H + .17), tint=.8, bev=.02); place(a, f'tower{i}', x + side * .2, y - .7, 0, H + .34) # stands on a step to see over the breastwork
def strung(a, p, q, n):
    """A sagging cable with small bulbs."""
    p, q = V(p), V(q); m = [12, 5, 2][a.lod]; at = lambda t: p + (q - p) * t - V((0, 0, .9 * 4 * t * (1 - t))); a.tube('plastic', [at(i / m) for i in range(m + 1)], .012, k=1, seg=4, tint=.6); [a.blob('glow', (.09, .09, .12), at((i + .5) / n) - V((0, 0, .08)), k=1, sub=1) for i in range(n)]
def lamppost(a, x, y, yaw):
    c = Car(a, x, y, yaw); a.cyl('steel', .16, .5, (x, y, .25), k=1, seg=10, tint=.6); pole(a, 'steel', (x, y, 0), (x, y, 5.0), .06, tint=.7, hit=True); a.tube('steel', [c.p(0, 0, 4.9), c.p(.5, 0, 5.15), c.p(1.1, 0, 5.15)], .035, k=1, seg=6, tint=.7); c.box('enamel', (.55, .26, .12), (1.2, 0, 5.13), tint=BLUE, bev=.03); c.box('glow', (.44, .18, .03), (1.2, 0, 5.06), bev=0)
def bench(a, x, y, yaw):
    c = Car(a, x, y, yaw); [c.box('planks', (.16, 1.7, .05), (-.17 + j * .17, 0, .46), k=2 if j == 1 else 1, tint=a.r.uniform(.85, 1.05)) for j in range(3)]; [c.box('concrete', (.44, .16, .44), (0, s * .62, .22), k=1, tint=.9, bev=.02) for s in (-1, 1)]; c.solid((.52, 1.7, .5), (0, 0, .25))
def table(a, x, y, yaw, tint):
    """Table with two benches under a parasol; somebody has left a cup and a plate."""
    c = Car(a, x, y, yaw); [c.box('planks', (1.8, .15, .05), (0, -.32 + j * .16, .76), k=1 if j else 2, tint=a.r.uniform(.8, 1.05)) for j in range(5)]
    for s in (-1, 1): [c.box('planks', (1.8, .15, .05), (0, s * (.68 + j * .16), .45), k=1, tint=a.r.uniform(.8, 1.)) for j in range(2)]; c.box('wood', (.09, 1.7, .09), (s * .62, 0, .40), k=1, tint=.7); [c.box('wood', (.09, .09, .76), (s * .62, q * .3, .38), k=1, tint=.7) for q in (-1, 1)]
    c.solid((1.8, 1.72, .5), (0, 0, .25)); c.solid((1.8, .8, .8), (0, 0, .4)); q = c.p(0, 0, 0); pole(a, 'steel', q, c.p(0, 0, 2.62), .028, tint=1., hit=True); a.cyl('concrete', .26, .12, c.p(0, 0, .12), k=1, seg=12, tint=.8)
    n = [8, 6, 4][a.lod]
    for i in range(n): # one cloth wedge between two ribs
        w = yaw + 2 * pi * (i + .5) / n; r = V((math.cos(w) * .95, math.sin(w) * .95, -.31)).normalized(); t = V((-math.sin(w), math.cos(w), 0)); q = t.cross(r) * -1; M = Matrix(((t.x, q.x, r.x, x), (t.y, q.y, r.y, y), (t.z, q.z, r.z, 2.70), (0, 0, 0, 1))); b = 1.5 * math.tan(pi / n) * 1.0; prism(a, 'canvas', [(0, 0), (b, 1.5), (-b, 1.5)], .02, M, tint if i % 2 else CREAM, k=2)
    [c.box('enamel', (.18, .18, .02), (dx, dy, .80), k=1, tint=CREAM, bev=0) for dx, dy in ((-.5, .2), (.4, -.2))]; a.cyl('enamel', .04, .10, c.p(.15, .18, .84), k=1, seg=9, tint=tint); a.cyl('glass', .035, .24, c.p(-.2, -.12, .90), k=1, seg=9, tint=.7)
def cart(a, x, y, yaw, tint, goods):
    """Hand cart of a market woman, full of vegetables."""
    c = Car(a, x, y, yaw); c.box('planks', (1.9, 1.0, .08), (0, 0, .72), tint=.9); [c.box('planks', (1.9, .05, .24), (0, s * .5, .86), k=1, tint=.8) for s in (-1, 1)]; [c.box('planks', (.05, 1.0, .24), (s * .95, 0, .86), k=1, tint=.8) for s in (-1, 1)]; [a.tube('wood', [c.p(.95, s * .36, .72), c.p(1.7, s * .36, .82)], .03, k=1, seg=6, tint=.7) for s in (-1, 1)]; c.box('wood', (.07, .8, .70), (.75, 0, .35), k=1, tint=.7)
    for s in (-1, 1): a.tube('wood', [c.p(-.25, s * .545, .42), c.p(-.25, s * .615, .42)], .42, seg=20, tint=.6); a.tube('steel', [c.p(-.25, s * .53, .42), c.p(-.25, s * .64, .42)], .10, k=1, seg=12, tint=.8)
    if a.lod < 2: [a.blob('enamel', (.17, .17, .15), c.p(-.75 + (k % 7) * .25, -.33 + (k // 7) * .22, .86 + a.r.uniform(0, .05)), k=1, sub=1, noi=.1, tint=goods[(k // 7) % len(goods)]) for k in range(28)]
    [pole(a, 'wood', c.p(s * .9, q * .45, .8), c.p(s * .9, q * .45, 2.0 + (.2 if q > 0 else 0)), .025, k=1, tint=.7) for s in (-1, 1) for q in (-1, 1)]; m = [8, 4, 1][a.lod]; [a.box('canvas', (2.1 / m + .01, 1.35, .02), c.p(-1.05 + (i + .5) * 2.1 / m, 0, 2.12), (.21, 0, yaw), tint=CREAM if i % 2 else tint, bev=0) for i in range(m)]; c.solid((1.9, 1.15, 1.), (0, 0, .5))
def pallet(a, x, y, yaw, tint, h=1.):
    c = Car(a, x, y, yaw); [c.box('planks', (1.2, .11, .025), (0, -.42 + j * .21, .13), k=1, tint=.8) for j in range(5)]; [c.box('wood', (.09, 1., .10), (s * .5, 0, .06), k=1, tint=.7) for s in (-1, 0, 1)]; c.box('canvas', (1.08, .9, h), (0, 0, .14 + h / 2), tint=tint, bev=.05, warp=.02); [c.box('plastic', (.05, .93, h + .02), (s * .3, 0, .15 + h / 2), k=1, tint=.8, bev=0) for s in (-1, 1)]; c.solid((1.15, 1., h + .15), (0, 0, h / 2 + .08))

# ---------- 22 Outpost ----------
def site22(a):
    # paving of large plates, gravel left open in a few places
    solid(a, (2 * HX, 2 * HY, .9), (0, 0, -.39)); nx, ny = (13, 10) if a.lod == 0 else (7, 5) if a.lod == 1 else (1, 1)
    for i in range(nx):
        for j in range(ny): w, d = 2 * HX / nx, 2 * HY / ny; g = a.lod == 0 and a.r.random() < .10; a.box('gravel' if g else 'slab', (w - (0 if a.lod else .035), d - (0 if a.lod else .035), .5), (-HX + (i + .5) * w, -HY + (j + .5) * d, -.19 + (0 if a.lod or g else a.r.uniform(-.006, .008))), tint=(.8 if g else a.r.uniform(.70, .92) if a.lod < 2 else .8), bev=.012)
    for s in (-1, 1): [a.box('enamel', (.12, 1.3, .006), (s * 3.2, -19 + k * 2.6, .068), k=1, tint=(1.0, .82, .3), bev=0) for k in range(6)]
    # walls; the gate stands open to the road
    panels(a, -HX, -HY, -4.6, -HY, (1, 4)); panels(a, 4.6, -HY, HX, -HY, (1, 4)); panels(a, HX, -HY, HX, HY, (3, 7)); panels(a, HX, HY, -HX, HY, (2, 6, 10)); panels(a, -HX, HY, -HX, -HY, (3, 7))
    for s in (-1, 1):
        x = s * 4.6; a.box('concrete', (.8, .8, 4.6), (x, -HY, 2.3), tint=1.05, bev=.06); solid(a, (.8, .8, 4.6), (x, -HY, 2.3)); a.box('concrete', (1., 1., .16), (x, -HY, 4.66), tint=.85, bev=.03); a.box('enamel', (.82, .82, .5), (x, -HY, 3.7), k=1, tint=BLUE, bev=0)
        beam(a, 'steel', (x, -HY - .28, 4.3), (-x, -HY - .28, 4.3), .09, k=2 if s > 0 else 0, tint=.6); beam(a, 'steel', (x, -HY - .28, 5.2), (-x, -HY - .28, 5.2), .09, k=2 if s > 0 else 0, tint=.6); beam(a, 'steel', (x, -HY - .28, 4.3), (x, -HY - .28, 5.2), .09, k=1, tint=.6)
    m = [10, 6, 0][a.lod]; [beam(a, 'steel', (-4.6 + 9.2 * i / m, -HY - .28, 4.3 if i % 2 else 5.2), (-4.6 + 9.2 * (i + 1) / m, -HY - .28, 5.2 if i % 2 else 4.3), .045, k=1, tint=.6) for i in range(m)]
    a.box('enamel', (4.6, .10, 1.35), (0, -HY - .42, 4.85), tint=BLUE, bev=.03); a.box('enamel', (4.8, .06, 1.55), (0, -HY - .39, 4.85), tint=CREAM, bev=.03); wave(a, Matrix.Translation((0, -HY - .49, 4.85)), 1.35); [lamp(a, s * 1.6, -HY - .85, 5.78) for s in (-1, 1)]; [a.tube('steel', [(s * 1.6, -HY - .35, 5.5), (s * 1.6, -HY - .85, 5.84)], .02, k=1, seg=5) for s in (-1, 1)]
    a.box('enamel', (.34, .34, 1.1), (-3.75, -HY + 1.2, .58), tint=ORANGE, bev=.04); solid(a, (.36, .36, 1.1), (-3.75, -HY + 1.2, .58)); stripes(a, 'enamel', (-3.75, -HY + 1.2, 1.0), (-2.6, -HY + 1.2, 6.2), .10, .14, 9, ((1.1, .16, .10), CREAM)); a.box('concrete', (.5, .3, .35), (-4.0, -HY + 1.2, .62), k=1, tint=.8)
    # booth and the board with the rules
    x, y = 6.6, -18.3; slab(a, 2.6, 2.6, (x, y), .14); a.box('enamel', (2.2, 2.2, 1.05), (x, y, .66), tint=CREAM, bev=.03); a.box('enamel', (2.24, 2.24, .22), (x, y, 1.08), k=1, tint=BLUE, bev=0); [a.box('steel', (.09, .09, 1.3), (x + sx * 1.05, y + sy * 1.05, 1.8), k=1, tint=.6) for sx in (-1, 1) for sy in (-1, 1)]; [pane(a, x + math.sin(w) * 1.04, y - math.cos(w) * 1.04, 1.78, 2.0, 1.14, w, True, 0, False) for w in (0, pi / 2, pi, -pi / 2)]; a.box('enamel', (2.7, 2.7, .14), (x, y, 2.48), tint=BLUE, bev=.04); solid(a, (2.2, 2.2, 1.2), (x, y, .6)); solid(a, (2.7, 2.7, .2), (x, y, 2.48)); a.box('glow', (1.2, .10, .05), (x, y, 2.38), k=1, bev=0)
    x, y = -7.4, -HY - 1.0; [beam(a, 'wood', (x + s * .85, y, -.5), (x + s * .85, y, 2.5), .11, tint=.8, hit=True) for s in (-1, 1)]; a.box('enamel', (1.9, .07, 1.5), (x, y - .06, 1.7), tint=CREAM, bev=.02); solid(a, (1.9, .12, 1.5), (x, y - .06, 1.7)); a.box('enamel', (1.9, .075, .26), (x, y - .062, 2.32), k=1, tint=BLUE, bev=0)
    for i, u in enumerate((-.55, 0, .55)): # no guns, no fire on the houses, no building
        a.cyl('enamel', .23, .02, (x + u, y - .10, 1.82), 'Y', k=1, seg=24, tint=(1.1, .12, .08)); a.cyl('enamel', .18, .022, (x + u, y - .102, 1.82), 'Y', k=1, seg=24, tint=(1.3, 1.25, 1.1)); g = Matrix.Translation((x + u, y - .115, 1.82))
        prism(a, 'plastic', [[(-.13, .05), (.13, .05), (.13, .01), (0, .01), (-.02, -.10), (-.09, -.10), (-.07, .0), (-.13, .0)], [(-.08, -.11), (-.09, .0), (0, .13), (.02, .04), (.08, .05), (.07, -.11)], [(-.12, -.10), (-.12, .02), (0, .12), (.12, .02), (.12, -.10)]][i], .006, g, .9, k=1); beam(a, 'enamel', (x + u - .13, y - .125, 1.95), (x + u + .13, y - .125, 1.69), .035, .012, k=1, tint=(1.1, .12, .08)); [a.box('plastic', (.42 - .1 * (k % 2), .01, .035), (x + u, y - .10, 1.42 - k * .09), k=1, tint=.9, bev=0) for k in range(3)]
    place(a, 'note', x, y - .25, 0, 1.6)
    for x, y, w in ((-4.9, -25.2, .15), (5.0, -26.4, -.1), (5.2, -23.4, .05)): prism(a, 'concrete', [(-1.2, -.3), (-1.2, .8), (1.2, .8), (1.2, -.3)], lambda px, pz: .30 if pz < 0 else .10, Matrix.Translation((x, y, 0)) @ Euler((0, 0, w)).to_matrix().to_4x4(), 1.05); solid(a, (2.4, .4, .8), (x, y, .4), (0, 0, w)); [a.box('enamel', (.30, .012, .16), (x + (k - 1) * .75, y - .20, .55), (-.24, 0, w), k=1, tint=ORANGE, bev=0) for k in range(3)]
    tower(a, -22.6, -17.6, 0, -1); tower(a, 22.6, -17.6, 1, 1)
    # market hall: blue sheet walls, open towards the square
    x0, x1, y0, y1, H = -24.4, -5.6, 11.0, 19.6, 3.9; slab(a, x1 - x0 + .6, y1 - y0 + .4, ((x0 + x1) / 2, (y0 + y1) / 2), .12); n = 5
    for i in range(n): x = x0 + .15 + i * (x1 - x0 - .3) / (n - 1); beam(a, 'steel', (x, y0, 0), (x, y0, H + .1), .16, tint=(.45, .5, .52), hit=True); beam(a, 'steel', (x, y1 - .2, 0), (x, y1 - .2, H + .9), .14, k=1, tint=.6); beam(a, 'steel', (x, y0 - .5, H + .02), (x, y1 + .1, H + .92), .10, .18, k=1, tint=.6)
    T = dict(metal=True, tint=Paint((.62, .66, .62))); wall(a, 'enamel', x0, y1, x1, y1, .1, H + .75, [], **T); wall(a, 'enamel', x0, y0 + .4, x0, y1, .1, H, [], **T); wall(a, 'enamel', x1, y1, x1, y0 + .4, .1, H, [(5.4, 7.6, 1.1, 2.4)], **T)
    if a.lod < 2:
        for (cx, cy, w, d) in (((x0 + x1) / 2, y1 + .05, x1 - x0, .03), (x0 - .05, (y0 + y1) / 2 + .2, .03, y1 - y0 - .4)): a.box('enamel', (w, d, 1.3), (cx, cy, .85), k=1, tint=BLUE, bev=0)
    L = math.hypot(y1 - y0 + 1.6, .95); m = [10, 5, 1][a.lod]; b = (x1 - x0 + .9) / m; [corr(a, b + .06, L, (x0 - .45 + (i + .5) * b, (y0 + y1) / 2 - .2, H + .62 + .012 * (i % 2)), (math.atan2(.95, y1 - y0 + 1.6), 0, 0), tint=((.40, .85, 1.25) if i % 4 != 2 else .95)) for i in range(m)]; solid(a, (x1 - x0 + .9, L, .1), ((x0 + x1) / 2, (y0 + y1) / 2 - .2, H + .62), (math.atan2(.95, y1 - y0 + 1.6), 0, 0))
    a.box('enamel', (x1 - x0 + .7, .09, .72), ((x0 + x1) / 2, y0 - .72, H + .02), tint=BLUE, bev=.03); a.box('enamel', (x1 - x0 + .72, .10, .10), ((x0 + x1) / 2, y0 - .725, H - .30), k=1, tint=CREAM, bev=0); [wave(a, Matrix.Translation((x, y0 - .78, H + .06)), .62) for x in (-20.8, -15, -9.2)]
    for i, x in enumerate((-20.8, -15.0, -9.2)): stall(a, x, 13.4, 4.4, ((1.05, .22, .14), (.16, .50, .30), ORANGE)[i], i); a.box('steel', (1.3, .16, .06), (x, 14.2, 3.55), k=1, tint=.7); a.box('glow', (1.2, .09, .03), (x, 14.2, 3.51), k=1, bev=0)
    for x in (-17.9, -12.1): wall(a, 'planks', x, 13.0, x, y1 - .3, .12, 2.3, [], tint=.9)
    # brick workshop with a flat roof: workbench and repair bench inside, the recycler under a lean-to beside it
    x0, x1, y0, y1, H = 7.4, 19.6, 11.4, 19.6, 3.5; slab(a, x1 - x0 + .4, y1 - y0 + .4, ((x0 + x1) / 2, (y0 + y1) / 2), .12); T = dict(t=.26, tint=BRICK); wall(a, 'brick', x0, y0, x1, y0, .12, H, [(1.0, 2.8, 1.0, 2.4), (4.0, 8.2, 0, 2.9), (9.4, 11.2, 1.0, 2.4)], **T); wall(a, 'brick', x1, y0, x1, y1, .12, H, [(1.6, 2.7, 0, 2.15), (4.8, 6.6, 1.2, 2.3)], **T); wall(a, 'brick', x1, y1, x0, y1, .12, H, [], **T); wall(a, 'brick', x0, y1, x0, y0, .12, H, [(2.2, 4.0, 1.2, 2.3)], **T)
    if False: # the courses are in the surface now
        for z in [.34 + .21 * k for k in range(16)]: # courses of brick, only where the player stands before them
            for u0, u1 in ((x0, x0 + 1.0), (x0 + 2.8, x0 + 4.0), (x0 + 8.2, x0 + 9.4), (x0 + 11.2, x1)) if .9 < z < 2.45 else ((x0, x0 + 4.0), (x0 + 8.2, x1)) if z < 2.95 else ((x0, x1),): a.box('concrete', (u1 - u0, .012, .018), ((u0 + u1) / 2, y0 - .134, z), k=0, tint=(.55, .46, .40), bev=0)
    for (x, y) in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)): a.box('concrete', (.42, .42, H + .1), (x, y, H / 2 + .1), k=1, tint=1.15, bev=.02)
    a.box('concrete', (x1 - x0 + .7, y1 - y0 + .7, .24), ((x0 + x1) / 2, (y0 + y1) / 2, H + .24), tint=.95, bev=.03); solid(a, (x1 - x0 + .7, y1 - y0 + .7, .24), ((x0 + x1) / 2, (y0 + y1) / 2, H + .24)); [a.box('brick', (w, d, .42), (x, y, H + .55), k=1, tint=BRICK, bev=.02) for (w, d, x, y) in ((x1 - x0 + .5, .2, 13.5, y0 - .15), (x1 - x0 + .5, .2, 13.5, y1 + .15), (.2, y1 - y0 + .5, x0 - .15, 15.5), (.2, y1 - y0 + .5, x1 + .15, 15.5))]
    a.box('enamel', (5.4, .08, .62), (13.5, y0 - .30, 3.42), tint=ORANGE, bev=.02); prism(a, 'enamel', [(-.34, -.05), (-.34, .05), (.12, .05), (.16, .14), (.34, .14), (.24, .05), (.24, -.05), (.34, -.14), (.16, -.14), (.12, -.05)], .014, Matrix.Translation((13.5, y0 - .355, 3.42)), CREAM, k=1)
    for u0, u1 in ((x0 + 1.0, x0 + 2.8), (x0 + 9.4, x0 + 11.2)): c = (u0 + u1) / 2; pane(a, c, y0, 1.82, 1.72, 1.34, 0, True)
    pane(a, x1, y0 + 5.7, 1.87, 1.72, 1.04, pi / 2, True); pane(a, x0, y1 - 3.1, 1.87, 1.72, 1.04, -pi / 2, True)
    m = [7, 2, 1][a.lod]; [a.box('sheet', (4.2, .05, .16), (13.5, y0 + .06, 3.12 - k * .02), tint=.8, bev=.01) for k in range(1)]; a.cyl('steel', .17, 4.3, (13.5, y0 + .22, 3.12), 'X', seg=14, tint=.8)
    shelf(a, 8.1, 16.4, pi / 2, 2.6, 2.1, ((-.8, 0, .36, 'enamel', BLUE), (.3, 0, .4, 'planks', .9), (-.4, 1, .3, 'enamel', ORANGE), (.7, 1, .3, 'steel', .8), (.1, 2, .3, 'canvas', .8))); a.box('planks', (2.6, .06, 1.1), (13.6, y1 - .18, 1.9), tint=.85); [a.box('steel', (.05, .03, a.r.uniform(.22, .5)), (12.6 + k * .28, y1 - .23, 1.95), (0, a.r.uniform(-.2, .2), 0), k=1, tint=1.1) for k in range(8)]; [drum(a, 18.9, 18.7 - k * .75, tint=((.3, .5, .7), (1.1, .5, .2))[k]) for k in range(2)]; [a.box('glow', (1.3, .10, .04), (x, 15.5, H + .08), k=1, bev=0) for x in (10.6, 16.4)]
    a.box('enamel', (1.5, 1.1, .8), (10, 17.6, H + .78), k=2, tint=(.7, .74, .72), bev=.04); a.cyl('steel', .36, .05, (10, 17.6, H + 1.21), k=1, seg=20, tint=.5); pole(a, 'steel', (18.2, 18.4, H + .3), (18.2, 18.4, H + 6.2), .05, tint=.7); [a.tube('steel', [(18.2 - w, 18.4, H + z), (18.2 + w, 18.4, H + z)], .02, k=1, seg=5) for w, z in ((.9, 5.0), (.7, 5.5), (.5, 6.0))]; dish(a, .75, .22, (16.4, 18.4, H + 1.4), (1.0, 0, .6)); pole(a, 'steel', (16.4, 18.4, H + .3), (16.4, 18.4, H + 1.3), .05, k=1)
    place(a, 'bench', 10.6, 18.5, 0, .12); place(a, 'repair', 16.4, 18.6, 0, .12)
    x0, x1, y0, y1 = 20.2, 25.2, 7.6, 13.0; [beam(a, 'steel', (x, y, 0), (x, y, 2.9 + (.5 if x > 23 else 0)), .10, tint=.6, hit=True) for x in (x0 + .1, x1 - .1) for y in (y0, y1)]; corr(a, 5.8, 6.2, (22.7, 10.3, 3.25), (0, -.10, 0), tint=(.45, .9, .55)); solid(a, (5.8, 6.2, .08), (22.7, 10.3, 3.25), (0, -.10, 0)); a.box('enamel', (.08, 5.6, .5), (19.9, 10.3, 2.92), tint=(.16, .42, .22), bev=.02)
    for k in range(3): w = k * 2.0944; c = V((19.84, 10.3, 2.92)); beam(a, 'enamel', c + V((0, math.cos(w) * .17, math.sin(w) * .17)), c + V((0, math.cos(w + 1.7) * .17, math.sin(w + 1.7) * .17)), .03, .06, k=1, tint=CREAM)
    a.box('glow', (.10, 1.2, .04), (22.7, 10.3, 3.12), k=1, bev=0); place(a, 'recycler', 23.3, 10.3, -pi / 2, .06); [drum(a, 24.8, 7.0 - k * .72, tint=((.3, .45, .3), .8, (.8, .5, .2))[k]) for k in range(3)]; crate(a, 21.2, 13.9, .8, .2); crate(a, 22.2, 14.1, .7, -.1)
    # vending machines under a long roof on the west wall
    for i in range(6): vending(a, -24.9, -9.6 + i * 2.05, 0, ((.62, .13, .10), (.16, .40, .24), BLUE, (1.0, .66, .16), (.45, .47, .48), (.42, .20, .42))[i], i)
    [beam(a, 'steel', (-22.9, y, 0), (-22.9, y, 2.75), .09, tint=.6, hit=True) for y in (-10.9, -4.4, 2.0)]; m = [6, 3, 1][a.lod]; [corr(a, 3.1, 13.6 / m + .05, (-24.2, -11.3 + (i + .5) * 13.6 / m, 2.92), (0, .13, 0), tint=((.40, .85, 1.25) if i % 2 else 1.)) for i in range(m)]; solid(a, (3.1, 13.6, .08), (-24.2, -4.5, 2.92), (0, .13, 0)); a.box('enamel', (.08, 13.6, .34), (-22.68, -4.5, 2.72), tint=ORANGE, bev=.02); [a.box('glow', (.10, 1.2, .04), (-23.6, y, 2.80), k=1, bev=0) for y in (-8.5, -4.5, -.5)]
    # square: fire with benches, water tower, flag, lamps, strings of bulbs
    a.cyl('stone', 1.35, .10, (0, 2.0, .09), seg=28, tint=.8); [a.blob('stone', (.42, .32, .30), (math.cos(w * .5236) * 1.15, 2.0 + math.sin(w * .5236) * 1.15, .20), (0, 0, w), k=1, sub=2, sq=.35, noi=.2, tint=.9) for w in range(12)]; place(a, 'fire', 0, 2.0, 0, .14)
    for i in range(5): w = .35 + i * 1.257; bench(a, math.cos(w) * 3.1, 2.0 + math.sin(w) * 3.1, w)
    x, y = .8, 16.6; [beam(a, 'steel', (x + sx * 1.35, y + sy * 1.35, 0), (x + sx * 1.1, y + sy * 1.1, 4.4), .14, tint=.65, hit=True) for sx in (-1, 1) for sy in (-1, 1)]; [beam(a, 'steel', (x - s * 1.3, y + q * 1.3, .6), (x + s * 1.15, y + q * 1.15, 3.9), .05, k=1, tint=.6) for s in (-1, 1) for q in (-1, 1)]; a.box('steel', (3., 3., .14), (x, y, 4.45), k=1, tint=.6); a.cyl('enamel', 1.5, 2.3, (x, y, 5.67), seg=32, tint=CREAM); a.cyl('enamel', 1.515, .55, (x, y, 5.75), k=1, seg=32, tint=BLUE); a.cyl('enamel', 1.56, .7, (x, y, 7.17), seg=32, r2=.12, tint=(.62, .30, .18)); [a.cyl('steel', 1.52, .05, (x, y, z), k=1, seg=32, tint=.7) for z in (4.7, 6.6)]; a.tube('steel', [(x, y, 4.4), (x, y, .3), (x, y - 1.6, .3), (x, y - 1.6, .9)], .055, k=1, seg=8, tint=.7); a.box('concrete', (1.1, .7, .5), (x, y - 1.9, .28), k=1, tint=.9, bev=.03); a.box('plastic', (.9, .5, .02), (x, y - 1.9, .52), k=1, tint=(.6, 1.2, 1.4), bev=0); solid(a, (1.1, .7, .5), (x, y - 1.9, .28))
    a.box('enamel', (2.3, 1.1, 1.25), (4.4, 18.6, .74), tint=(.80, .62, .16), bev=.04); [a.box('plastic', (.05, .02, .7), (3.7 + k * .12, 18.04, .8), k=1, bev=0) for k in range(6)]; a.tube('rust', [(5.2, 18.8, 1.3), (5.2, 18.8, 2.2), (5.35, 18.7, 2.35)], .05, k=1, seg=8); solid(a, (2.3, 1.1, 1.3), (4.4, 18.6, .7)); a.tube('plastic', [(5.4, 18.4, .5), (6.2, 18.2, .1), (7.2, 18.3, .1)], .03, k=1, seg=5)
    pole(a, 'steel', (7.6, -9.4, 0), (7.6, -9.4, 9.2), .06, tint=1., hit=True); a.cyl('concrete', .55, .3, (7.6, -9.4, .16), seg=18, tint=1.); a.blob('steel', (.18, .18, .18), (7.6, -9.4, 9.25), k=1, sub=2)
    m = [7, 3, 1][a.lod]; [a.box('canvas', (2.7 / m + .02, .015, 1.6), (7.7 + (i + .5) * 2.7 / m, -9.4 + math.sin(i * 1.1) * .12, 8.2 - i * .035), (0, .02, math.cos(i * 1.1) * .25), tint=BLUE, bev=0) for i in range(m)]; [wave(a, Matrix.Translation((8.95, -9.4 + q, 8.12)), .62) for q in (-.17, .17)]
    for x, y, w in ((-10.5, -10.5, .8), (12.0, 2.5, 2.4), (-12.0, 7.2, -.8), (17.0, -13.2, 2.3)): lamppost(a, x, y, w)
    strung(a, (-12, 7.2, 4.6), (0.8, 15.1, 4.5), 9); strung(a, (.8, 15.1, 4.5), (12.0, 2.5, 4.7), 11); strung(a, (-12, 7.2, 4.6), (-10.5, -10.5, 4.6), 11)
    # yard: container office, a parked pickup, goods in transit, a bed of herbs
    container(a, 21.6, -5.6, .06, (0, 0, pi / 2), (.95, .42, .18)); container(a, 24.2, -5.4, .06, (0, 0, pi / 2), (.35, .55, .66)); container(a, 22.8, -5.7, 2.38, (0, 0, pi / 2 + .06), (.40, .62, .36)); pickup(a, 14.6, -9.0, 1.9, (.20, .46, .56)); [pallet(a, x, y, w, t, h) for x, y, w, t, h in ((17.6, -1.4, .1, (.72, .62, .42), .9), (17.5, .3, -.05, (.35, .48, .36), 1.2), (-19.0, 8.0, .2, (.72, .62, .42), .8), (-3.2, 18.9, 0, BLUE, 1.1))]
    crate(a, 19.2, -1.0, .9, .3); crate(a, 19.1, -1.0, .6, .1, .9); crate(a, -8.0, -17.8, .8, .2); drum(a, -9.2, -18.6, tint=(.3, .45, .6)); drum(a, -9.9, -18.2, tint=(1., .45, .2)); [tyre(a, 11.4, -12.6, .24 + i * .21) for i in range(3)]; solid(a, (.75, .75, .7), (11.4, -12.6, .38))
    for x, y in ((-4.9, 7.8), (4.9, 7.8)):
        [a.box('planks', (2.4 if d < .1 else .06, d, .46), (x + dx, y + dy, .28), tint=.85) for d, dx, dy in ((.06, 0, -.45), (.06, 0, .45), (.9, -1.17, 0), (.9, 1.17, 0))]; a.box('gravel', (2.3, .84, .06), (x, y, .44), k=1, tint=(.16, .11, .07), bev=0); [bush(a, x - .8 + k * .8, y, .34, .7, 90) for k in range(3)]; solid(a, (2.4, .96, .55), (x, y, .28))
    x, y = -3.4, 9.9; [beam(a, 'wood', (x + s * .9, y, 0), (x + s * .9, y, 2.2), .09, tint=.8, hit=True) for s in (-1, 1)]; a.box('planks', (1.9, .06, 1.2), (x, y - .03, 1.5), tint=.95); solid(a, (1.9, .1, 1.2), (x, y, 1.5)); [a.box('canvas', (a.r.uniform(.2, .34), .006, a.r.uniform(.24, .38)), (x - .7 + (k % 4) * .46, y - .07, 1.78 - (k // 4) * .5), (0, a.r.uniform(-.1, .1), 0), k=1, bev=0, tint=((1.5, 1.45, 1.25), (1.2, 1.1, .7), (.9, 1.2, 1.3))[k % 3]) for k in range(8)]; gable(a, x, y, 2.1, .5, 2.2, .26, over=.1, boards_=3)
    # life of the square: tables under parasols, carts with vegetables, small trees in barrels, goods waiting for the road, the wave painted on the plates
    for i, (x, y, w) in enumerate(((-9.0, -3.6, .3), (-13.8, .2, -.2), (-14.6, -5.4, .9), (7.6, -.6, -.5), (9.6, 6.2, .15))): table(a, x, y, w, (BLUE, ORANGE, (.62, .13, .10), (.16, .42, .24), BLUE)[i])
    cart(a, -17.6, 6.9, .15, (.16, .42, .24), ((.75, .16, .08), (.9, .55, .10), (.25, .45, .12), (.55, .10, .28))); cart(a, 9.4, -5.4, 2.2, ORANGE, ((.9, .55, .10), (.45, .55, .15), (.8, .72, .3), (.75, .16, .08)))
    for x, y in ((-5.6, -14.6), (5.6, -14.6), (-20.2, -13.6), (6.4, 10.0)): drum(a, x, y, tint=(.32, .5, .62)); [bush(a, x + a.r.uniform(-.12, .12), y + a.r.uniform(-.12, .12), .5 - k * .1, 1.15 + k * .35, 110) for k in range(3)]
    for x, y, w in ((14.6, -16.2, .2), (16.4, -16.6, -.1), (15.4, -14.9, .5)): c = Car(a, x, y, w); [a.cyl('planks', .62, .07, c.p(0, 0, z), k=0 if z > .5 else 1, seg=22, tint=.85) for z in (.08, .78)]; a.cyl('plastic', .36, .62, c.p(0, 0, .43), seg=18, tint=(.7, .25, .12) if w > .3 else .6); c.solid((1.1, 1.1, .85), (0, 0, .42))
    for x, y, w, t in ((-14.8, -17.6, .1, (.72, .62, .42)), (-13.2, -17.4, -.12, (.35, .48, .36)), (22.6, -14.0, .3, BLUE), (22.4, -15.8, .1, (.72, .62, .42))): pallet(a, x, y, w, t, a.r.uniform(.7, 1.3))
    crate(a, -11.9, -17.8, .9, .15); crate(a, -11.9, -17.8, .7, .5, .9); crate(a, -10.9, -17.4, .7, -.3)
    if a.lod < 2: [wave(a, Matrix.Translation((0, -7.2 + q, .068)) @ Matrix.Rotation(-pi / 2, 4, 'X'), 3.4, (.30, .55, .70)) for q in (0,)]

exec(compile(('KINDS = [int(k)' + tail).replace('range(8)', '[22]'), 'build_sites_tail', 'exec'))
fittings(22)
