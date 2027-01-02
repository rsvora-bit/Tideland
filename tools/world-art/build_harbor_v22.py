# Tideland world art (v0.22): the Harbor, a quay with a pier for the freighter, a warehouse, the customs house and a gantry crane. Original, procedural; no external sources, no brands.
# blender -b --factory-startup -P tools/world-art/build_harbor_v22.py -- <outDir>     writes site_24.glb (kind 24 in <outDir>/sites.json) and crane_v22.glb
# Same conventions and helpers as build_ship_v22.py. The sea is -y; z = 0 is the quay, 2.6 m above the water. Measures are those of HARBOR in src/world/harborPlan.ts:
# yard x -34..34, y -16..26, pier x -4.5..4.5 to y -62, head x -26..26 to y -72.6; the starboard stairs of the ship pass the head at x = -8.4.
# Anchors: loot, cache, recycler; tower0-3 = guards; crate0-2 = goods in the warehouse; panel = fuse box in the customs house; bench = lever of the crane; vend0 = where the crane sets its box; note.
import os
HERE7 = os.path.dirname(os.path.abspath(__file__)); ship = open(os.path.join(HERE7, 'build_ship_v22.py')).read(); exec(compile(ship.split('def site23(a)')[0].replace('os.path.dirname(os.path.abspath(__file__))', 'HERE7'), 'build_ship_v22', 'exec'))
CON, YEL, TEAL, DARKC = (.92, .90, .84), Paint((1.35, .92, .16)), Paint((.20, .44, .46)), (.55, .55, .53)
def bollard(a, x, y): a.cyl('steel', .17, .46, (x, y, .27), k=2, seg=14, tint=.45, r2=.14); a.cyl('steel', .26, .10, (x, y, .52), k=1, seg=14, tint=.45); a.box('steel', (.6, .6, .05), (x, y, .07), k=1, tint=.6); solid(a, (.36, .36, .6), (x, y, .3))
def mast(a, x, y, h, yaws):
    a.tube('steel', [(x, y, 0), (x, y, h)], .10, seg=10, tint=.8); a.box('concrete', (.7, .7, .7), (x, y, .2), k=1, tint=.9); solid(a, (.3, .3, h), (x, y, h / 2)); a.box('steel', (1.5, .12, .12), (x, y, h), k=1, tint=.8); [flood(a, x + (i - (len(yaws) - 1) / 2) * .8, y, h - .25, w) for i, w in enumerate(yaws)]
def hazard(a, x0, x1, y, w=.22):
    n = int((x1 - x0) / .9)
    if a.lod == 2: return
    [a.box('enamel', (.46, w, .012), (x0 + (i + .5) * (x1 - x0) / n, y, .066), k=1, tint=YEL, bev=0) for i in range(n)]
def hollow(a, x, y, z, yaw, tint, swing=1.66, fit=True):
    """A container to walk into: open at its +y end, where the game hangs the two leaves (asset doorL / doorR). Same outer size as `box`."""
    W, L, H = 2.14, 4.7, 2.3; c = Car(a, x, y, yaw, z); dark = tuple(v * .8 for v in tint)
    if a.lod == 0 and fit: FIT['doors'].append([round(v, 3) for v in (x, -y, z, yaw)] + [round(v, 3) for v in tint] + [swing])
    if a.lod == 2: c.box('enamel', (W, L, H), (0, 0, H / 2), tint=tint, bev=0)
    else:
        for s in (-1, 1):
            c.box('enamel', (.05, L - .06, H - .1), (s * (W / 2 - .06), 0, H / 2), tint=tint, bev=0); [c.box('enamel', (.05, .17, H - .26), (s * (W / 2 - .045), -L / 2 + .32 + i * .34, H / 2), k=1, tint=tint, bev=.01) for i in range(13)]; [c.box('enamel', (.03, .10, H - .3), (s * (W / 2 - .095), -L / 2 + .49 + i * .68, H / 2), k=0, tint=tint, bev=0) for i in range(6)]
            [c.box('enamel', (.09, L, .12), (s * (W / 2 - .045), 0, h), k=1, tint=dark, bev=.01) for h in (.06, H - .06)]; [c.box('enamel', (.11, .11, H), (s * (W / 2 - .055), t * (L / 2 - .055), H / 2), k=1, tint=dark, bev=.01) for t in (-1, 1)]; [c.box('steel', (.13, .14, .11), (s * (W / 2 - .06), t * (L / 2 - .065), h), k=0, tint=.7) for t in (-1, 1) for h in (.055, H - .055)]
        c.box('enamel', (W - .1, .05, H - .1), (0, -L / 2 + .06, H / 2), tint=tint, bev=0); [c.box('enamel', (.17, .05, H - .26), (-.84 + i * .336, -L / 2 + .045, H / 2), k=1, tint=tint, bev=.01) for i in range(6)]
        c.box('enamel', (W - .06, L - .06, .05), (0, 0, H - .045), tint=tint, bev=0); m = 7 if a.lod == 0 else 1; [c.box('planks', ((W - .14) / m - .006, L - .1, .05), (-(W - .14) / 2 + (i + .5) * (W - .14) / m, 0, .095), tint=a.r.uniform(.62, .85), bev=0) for i in range(m)]; [c.box('enamel', (W, .10, .13), (0, L / 2 - .05, h), k=1, tint=dark, bev=.01) for h in (.055, H - .065)]
    c.box('steel', (1.8, .44, .02), (0, L / 2 + .20, .065), (-.27, 0, 0), k=1, tint=.75, bev=0) # plate up to the sill; the game puts low steps under it
    for s in (-1, 1): c.solid((.09, L, H), (s * (W / 2 - .045), 0, H / 2))
    c.solid((W, .09, H), (0, -L / 2 + .045, H / 2)); c.solid((W, L, .12), (0, 0, .06)); c.solid((W, L, .09), (0, 0, H - .045))
def leaf(a, s):
    """One leaf in the closed place: hinge at x = 0, it reaches .97 m to +x * s, its outer face looks to +y, foot at z = 0."""
    H = 2.02; a.box('enamel', (.97, .045, H), (s * .490, 0, H / 2), bev=.004); [a.box('enamel', (.13, .03, H - .3), (s * (.17 + i * .21), .03, H / 2), k=1, bev=.008) for i in range(4)]; [a.box('enamel', (.97, .035, .07), (s * .490, .028, h), k=1, bev=.006) for h in (.04, H - .04)]
    for u in (.30, .74): a.tube('steel', [(s * u, .075, .02), (s * u, .075, H - .02)], .017, k=1, seg=8, tint=1.1); [a.box('steel', (.09, .05, .05), (s * u, .066, h), k=0, tint=.9, bev=.008) for h in (.12, .62, 1.42, H - .12)]; a.tube('steel', [(s * u, .085, 1.02), (s * (u - .06), .10, 1.02), (s * (u - .20), .10, .99)], .013, k=1, seg=6, tint=1.2)
    [a.cyl('steel', .022, .16, (0, .02, h), k=1, seg=8, tint=.8) for h in (.22, .78, 1.34, 1.84)]; a.box('plastic', (.02, .05, H), (s * .983, 0, H / 2), k=1, tint=.5, bev=0); a.box('canvas', (.20, .008, .14), (s * .55, .048, 1.55), k=0, tint=(1.2, 1.16, 1.0), bev=0)
def fenders(a, xs, y, z=-.75): [(tyre(a, x, y, z, (pi / 2, 0, 0)), a.tube('steel', [(x, y, z + .3), (x, y + .1, .05)], .02, k=1, seg=5, tint=.7)) for x in xs]
def gantry(a, X=22.4):
    for x in (-3.2, 3.2):
        for y in (-11.6, 6.4): beam(a, 'enamel', (X + x, y, .7), (X + x * .82, y, 11.2), .42, .50, tint=YEL); a.box('enamel', (1.5, .5, .55), (X + x, y, .45), tint=(.35, .36, .36), bev=.04); [a.cyl('steel', .26, .16, (X + x + s * .45, y, .28), rot=(pi / 2, 0, 0), k=1, seg=14, tint=.6) for s in (-1, 1)]
    for y in (-11.6, 6.4): beam(a, 'enamel', (X - 3.0, y, 3.4), (X + 3.0, y, 3.4), .22, .3, tint=YEL); beam(a, 'enamel', (X - 2.7, y, 11.1), (X + 2.7, y, 11.1), .4, .5, tint=YEL); [a.tube('enamel', [(X + s * 3.0, y, 3.5), (X - s * 2.7, y, 10.9)], .06, k=1, seg=6, tint=YEL) for s in (-1, 1)]
    for x in (X - 2.1, X + 2.1): lattice(a, (x, -14.6, 11.7), (x, 8.4, 11.7), 1.0, 1.0, [14, 8, 1][a.lod], leg=.12, slot='enamel', tint=YEL, hit=False); a.box('steel', (.14, 22.6, .08), (x, -3.1, 12.25), k=1, tint=.7, bev=0)
    [beam(a, 'enamel', (X - 2.1, y, 11.7), (X + 2.1, y, 11.7), .26, tint=YEL) for y in (-14.5, 8.3)]; a.box('enamel', (1.7, 1.9, 2.0), (X + 3.6, 5.2, 9.9), tint=(1.05, 1.03, .96), bev=.05); a.box('glass', (1.4, .05, 1.0), (X + 3.6, 4.23, 10.1), k=1, tint=.6, bev=0); [a.tube('steel', [(X + 3.0, 6.75 + i * .4, 1.), (X + 2.55, 6.75 + i * .4, 10.9)], .025, k=1, seg=5, tint=.8) for i in range(2)]; flood(a, X - 1.5, -6, 11.2, 0); flood(a, X + 1.5, 1, 11.2, 0); a.blob('glow', (.2, .2, .24), (X, 8.3, 12.6), k=2, sub=2)
# The way down to the deep metro; the game lays a slab over it in worlds that have none (HARBOR_METRO in src/world/deepRail.ts).
METRO = (7., 10.3, 14., 23.3)
def around(x0, y0, x1, y1):
    """What is left of a rectangle outside the opening of the metro."""
    a0, b0, a1, b1 = max(x0, METRO[0]), max(y0, METRO[1]), min(x1, METRO[2]), min(y1, METRO[3])
    if a1 - a0 < .01 or b1 - b0 < .01: return [(x0, y0, x1, y1)]
    return [q for q in ((x0, y0, a0, y1), (a1, y0, x1, y1), (a0, y0, a1, b0), (a0, b1, a1, y1)) if q[2] - q[0] > .06 and q[3] - q[1] > .06]
def site24(a):
    r = a.r
    # ---- yard and quay: poured fields with joints; the wall goes down into the bed
    nx, ny = [8, 8, 2][a.lod], [5, 5, 1][a.lod]
    for i in range(nx):
        for j in range(ny):
            w, d = 68 / nx, 42 / ny; z, tint = -.19 + r.uniform(-.006, .006), tuple(c * r.uniform(.88, 1.06) for c in CON)
            for x0, y0, x1, y1 in around(-34 + w * i, -16 + d * j, -34 + w * (i + 1), -16 + d * (j + 1)): a.box('slab', (x1 - x0 - .05, y1 - y0 - .05, .5), ((x0 + x1) / 2, (y0 + y1) / 2, z), tint=tint, bev=.015 if a.lod == 0 else 0)
    [solid(a, (x1 - x0, y1 - y0, 1.0), ((x0 + x1) / 2, (y0 + y1) / 2, -.44)) for x0, y0, x1, y1 in around(-34, -16, 34, 26)]; a.box('concrete', (68, 1.5, 9), (0, -15.3, -4.52), tint=DARKC, bev=.03); solid(a, (68, 1.5, 9), (0, -15.3, -4.52)); a.box('concrete', (68.1, .55, .30), (0, -15.85, .07), tint=CON, bev=.05); [a.box('concrete', (1.5, 16, 8), (s * 33.3, -8, -4.02), tint=DARKC, bev=.03) for s in (-1, 1)]; [solid(a, (1.5, 16, 8), (s * 33.3, -8, -4.02)) for s in (-1, 1)]
    fenders(a, [-30, -24, -18, -12, 9, 15, 21], -16.32); hazard(a, -33.5, -5, -15.3); hazard(a, 5, 29, -15.3); [bollard(a, x, -14.7) for x in (-28, -17, 12, 23)]
    if a.lod < 2: [a.box('enamel', (.12, 20, .012), (x, 4, .066), k=1, tint=(1.2, 1.18, 1.1), bev=0) for x in (-10.5, 16.5)]; [a.box('soil' if False else 'gravel', (r.uniform(.5, 1.4), .05, .02), (r.uniform(-30, 30), r.uniform(-12, 24), .062), (0, 0, r.uniform(0, 3)), k=0, tint=(.35, .38, .22), bev=0) for _ in range(26)]
    # stairs out of the water, east end of the quay
    flight(a, 31.4, -26.4, -4.1, -16.1, .05, 1.8, (-1, 1)); [a.cyl('concrete', .22, 7, (31.4 + s * .8, -24.8, -6.2), seg=10, tint=DARKC) for s in (-1, 1)]
    # ---- walls with the wave, the gate to the road at the back, a hole at the west side
    panels(a, -34, 26, -5.2, 26, (1, 4)); panels(a, 5.2, 26, 34, 26, (2, 5)); panels(a, 34, 26, 34, -9.8, (2, 6)); panels(a, -34, 2.2, -34, 26, (3,)); panels(a, -34, -13.8, -34, -1.6, ())
    a.box('concrete', (1.6, .16, 1.3), (-35.0, .2, .3), (1.2, .1, .3), k=1, tint=.85); rocks(a, -34.2, .3, 7, 1.3, .34, .85, 'concrete', .0)
    for s in (-1, 1): a.box('concrete', (.9, .9, 4.2), (s * 5.2, 26, 2.1), tint=CON, bev=.05); solid(a, (.9, .9, 4.4), (s * 5.2, 26, 2.0)); a.box('steel', (4.0, .08, 2.3), (s * 7.4, 25.45, 1.35), k=1, tint=TEAL, bev=.01); [a.box('steel', (.08, .12, 2.5), (s * (5.5 + i * .95), 25.42, 1.35), k=1, tint=.7, bev=0) for i in range(5)]
    a.box('steel', (11.3, .5, .9), (0, 26, 4.55), tint=TEAL, bev=.03); [wave(a, Matrix.Translation((0, 26 + o * .27, 4.55)) @ Matrix.Rotation(0 if o < 0 else pi, 4, 'Z'), 1.25) for o in (-1, 1)]; solid(a, (11.3, .5, .9), (0, 26, 4.55)); flood(a, -3, 26.4, 4.0, pi); flood(a, 3, 25.6, 4.0, 0)
    a.box('concrete', (10, 5, .5), (0, 28.3, -.21), k=2, tint=DARKC, bev=.02); solid(a, (10, 5, .5), (0, 28.3, -.21))
    # ---- warehouse: corrugated sheet on steel frames, two gates to the quay, saw-tooth of roof lights
    X0, X1, Y0, Y1, Hh = -31., -13., 8., 23., 5.6; g = [(2.2, 6.4, 0, 4.2), (11.6, 15.8, 0, 4.2)]
    wall(a, 'enamel', X0, Y0, X1, Y0, .05, Hh, g, n=9, t=.10, tint=TEAL, metal=True); wall(a, 'enamel', X1, Y0, X1, Y1, .05, Hh, [(6, 7.3, 0, 2.2), (9.4, 13.4, 3.2, 4.4)], n=7, t=.10, tint=TEAL, metal=True); wall(a, 'enamel', X1, Y1, X0, Y1, .05, Hh, [(3, 7, 3.4, 4.6), (11, 15, 3.4, 4.6)], n=9, t=.10, tint=TEAL, metal=True); wall(a, 'enamel', X0, Y1, X0, Y0, .05, Hh, [(4, 11, 3.4, 4.6)], n=7, t=.10, tint=TEAL, metal=True)
    for i in range(4): x = X0 + .15 + i * 5.9; [beam(a, 'steel', (x, y, 0), (x, y, Hh), .22, tint=.62, hit=True) for y in (Y0 + .22, Y1 - .22)]; beam(a, 'steel', (x, Y0 + .2, Hh), (x, 15.5, Hh + 2.1), .16, .30, tint=.62); beam(a, 'steel', (x, Y1 - .2, Hh), (x, 15.5, Hh + 2.1), .16, .30, tint=.62); a.tube('steel', [(x, Y0 + .3, Hh), (x, Y1 - .3, Hh)], .04, k=1, tint=.62)
    for s, y in ((-1, 11.6), (1, 19.4)):
        t = math.atan2(2.1, 7.5); L = 8.4
        for i in range(9 if a.lod < 2 else 1):
            m = 9 if a.lod < 2 else 1; w = 18.8 / m; lit = m > 1 and i in (2, 6); a.box('glass' if lit else 'enamel', (w - .02, L, .06), (X0 - .4 + (i + .5) * w, y, Hh + 1.08), (-s * t, 0, 0), tint=.8 if lit else tuple(c * r.uniform(.9, 1.05) for c in (.58, .60, .58)), bev=0)
        solid(a, (18.8, L, .12), (X0 + 9, y, Hh + 1.08), (-s * t, 0, 0))
    for gx in (4.3, 13.7): a.box('steel', (4.5, .16, .5), (X0 + gx, Y0 - .12, 4.5), k=1, tint=.7); a.box('enamel', (2.0, .06, 4.0), (X0 + gx - 3.0, Y0 - .20, 2.1), k=1, tint=ORANGE, bev=.01); [a.box('enamel', (.10, .04, 3.8), (X0 + gx - 3.86 + i * .245, Y0 - .24, 2.1), k=1, tint=ORANGE, bev=.008) for i in range(8)]; a.tube('steel', [(X0 + gx - 4.2, Y0 - .2, 4.25), (X0 + gx + 2.2, Y0 - .2, 4.25)], .04, k=1, tint=.6)
    for i, x in enumerate((-28.4, -24.8, -19.4, -15.6)): shelf(a, x, 21.9, 0, 2.6, 3.0, ((-.8, 0, .5, 'enamel', PAINT[i]), (.3, 0, .6, 'planks', .9), (-.4, 1, .5, 'canvas', (.7, .6, .42)), (.8, 1, .45, 'enamel', PAINT[(i + 3) % 7]), (.0, 2, .5, 'planks', 1.)))
    for x, y, w, t in ((-28.6, 11.4, .1, (.72, .62, .42)), (-28.4, 13.4, -.1, TARP if 'TARP' in globals() else BLUE), (-21.9, 13.6, .5, (.35, .48, .36)), (-22.0, 17.2, 0, (.72, .62, .42)), (-15.3, 18.8, .2, (.6, .3, .2))): pallet(a, x, y, w, t, r.uniform(.8, 1.4))
    crate(a, -20.2, 16.7, 1., .1); crate(a, -20.1, 16.8, .8, .4, 1.); crate(a, -25.3, 16.2, .9, .2); [drum(a, -29.6 + i * .68, 18.9 + .1 * (i % 2), tint=(.30, .46, .52) if i % 2 else (.7, .3, .14), slot='enamel') for i in range(4)]; [lamp(a, x, 15.5, 6.9) for x in (-27, -22, -17)]
    # ---- customs house: rendered brick, two rooms, a small tower room with a window to the sea
    A0, A1, B0, B1 = 19., 31., 13., 22.; slab(a, 12.6, 9.6, ((A0 + A1) / 2, (B0 + B1) / 2), .16, .6)
    wall(a, 'plaster', A0, B0, A1, B0, .16, 3.1, [(1.6, 2.7, 0, 2.15), (4.4, 6.0, .95, 2.15), (8.0, 10.6, .95, 2.15)], n=6, t=.24, tint=(1.12, 1.02, .82)); wall(a, 'plaster', A1, B0, A1, B1, .16, 3.1, [(3.4, 5.0, .95, 2.15)], n=5, t=.24, tint=(1.12, 1.02, .82)); wall(a, 'plaster', A1, B1, A0, B1, .16, 3.1, [(.6, 1.8, 1.2, 2.1), (7.4, 8.6, 1.2, 2.1)], n=6, t=.24, tint=(1.12, 1.02, .82)); wall(a, 'plaster', A0, B1, A0, B0, .16, 3.1, [(3.6, 5.2, .95, 2.15)], n=5, t=.24, tint=(1.12, 1.02, .82))
    wall(a, 'plaster', 25.6, B0, 25.6, B1, .16, 3.1, [(5.4, 6.5, 0, 2.1)], n=4, t=.16, tint=(1.0, 1.06, .98)); gable(a, 25, 17.5, 12, 9, 3.26, 2.2, .45, 'planks', 12, (), .55); solid(a, (12.8, 9.8, .3), (25, 17.5, 3.42)); [a.box('plaster', (.24, 9 - i * 1.7, .5), (x, 17.5, 3.45 + i * .46), k=2 if i == 0 else 1, tint=(1.12, 1.02, .82), bev=0) for x in (A0 + .05, A1 - .05) for i in range(5)]
    pane(a, 24.2, B0, 1.71, 1.52, 1.12); pane(a, 28.3, B0, 1.71, 2.52, 1.12, 0, False, 2); pane(a, A1, 17.2, 1.71, 1.52, 1.12, pi / 2); pane(a, 29.8, B1, 1.81, 1.12, .82, pi); pane(a, 23.0, B1, 1.81, 1.12, .82, pi); pane(a, A0, 17.6, 1.71, 1.52, 1.12, -pi / 2)
    a.box('planks', (12.3, .05, .16), (25, B0 - .14, .28), k=1, tint=(.24, .42, .44), bev=0); [a.box('plaster', (.34, .34, 3.1), (x, y, 1.70), k=1, tint=(1.22, 1.16, 1.02), bev=.02) for x in (A0, A1) for y in (B0, B1)]
    [a.box('planks', (w + .24, .06, .10), (A0 + u, B0 - .15, z), k=1, tint=(.24, .42, .44), bev=0) for u, w in ((5.2, 1.6), (9.3, 2.6)) for z in (1.06, 2.36)]; a.box('enamel', (3.4, .06, .62), (22.4 + 2, B0 - .17, 2.85), k=1, tint=BLUE, bev=.01); wave(a, Matrix.Translation((24.4, B0 - .20, 2.85)), .85); a.box('planks', (1.0, .07, 2.0), (20.2, B0 - .55, 1.18), (0, 0, 1.0), k=1, tint=(.24, .42, .44)); [lamp(a, x, 17.4, 3.1) for x in (22.3, 28.4)]
    a.box('planks', (2.6, .8, .08), (22.2, 16.4, 1.12), k=2, tint=.9); a.box('planks', (2.5, .06, .9), (22.2, 16.05, .62), k=1, tint=.7, bev=0); solid(a, (2.6, .8, 1.0), (22.2, 16.4, .62)); [a.box('canvas', (.3, .22, .02 + .02 * i), (21.4 + i * .5, 16.4, 1.18), (0, 0, r.uniform(-.4, .4)), k=1, tint=(1.3, 1.24, 1.0), bev=0) for i in range(4)]
    shelf(a, 20.6, 21.4, 0, 2.2, 2.1, ((-.6, 0, .4, 'canvas', .8), (.4, 0, .4, 'planks', .9), (.0, 1, .35, 'enamel', BLUE), (-.4, 2, .3, 'planks', 1.))); a.box('planks', (1.9, .85, .08), (29.6, 14.3, .92), k=1, tint=.8); [a.box('planks', (.07, .7, .74), (29.6 + s * .8, 14.3, .53), k=1, tint=.7) for s in (-1, 1)]; solid(a, (1.9, .85, .8), (29.6, 14.3, .56)); a.box('enamel', (.6, .4, .34), (29.4, 14.3, 1.13), k=1, tint=(.4, .46, .42)); a.box('glow', (.36, .012, .16), (29.4, 14.095 + .41, 1.16), k=1, bev=0)
    a.box('steel', (.9, .28, 1.3), (27.4, 21.72, 1.55), tint=(.42, .50, .46), bev=.02); a.box('steel', (.78, .03, 1.16), (27.4, 21.57, 1.55), k=1, tint=(.52, .60, .56), bev=.01); a.box('enamel', (.26, .012, .26), (27.4, 21.55, 1.86), k=1, tint=YEL, bev=0); [a.tube('plastic', [(27.15 + i * .25, 21.7, 2.2), (27.15 + i * .25, 21.7, 3.2)], .025, k=1, seg=6, tint=.5) for i in range(3)]; solid(a, (.9, .3, 1.3), (27.4, 21.72, 1.55)); anchor(a, 'panel', 27.4, 21.5, 0)
    # ---- container yard in the middle: two rows with a lane; the crane runs over them on rails
    for y in (-11.6, 6.4): a.box('steel', (40, .16, .10), (9, y, .10), tint=.75, bev=0); a.box('steel', (40, .5, .03), (9, y, .07), k=1, tint=.5, bev=0); [a.box('steel', (.4, .7, .8), (x, y, .45), k=1, tint=YEL, bev=.03) for x in (-10.8, 28.8)]; [solid(a, (.4, .7, .9), (x, y, .45)) for x in (-10.8, 28.8)]
    n = 0
    for x, y, tall in ((-6.6, 1.0, 2), (-4.2, 1.0, 1), (-6.6, -5.2, 1), (3.2, 1.2, 3), (5.6, 1.2, 2), (3.2, -5.0, 2), (12.4, 1.0, 1), (14.8, 1.0, 2), (17.2, 1.0, 1), (14.8, -5.2, 1)):
        for t in range(tall):
            q = tuple(c * r.uniform(.85, 1.1) for c in PAINT[(n * 3 + t) % 7]); n += 1
            # the lower ones are open to walk into; where the next row stands close, the leaves fold back against the sides
            if t: box(a, x, y, .06 + t * 2.32, q, False)
            else: hollow(a, x, y, .06, 0, q, 4.45 if y < 0 else 1.66)
        if tall > 1: solid(a, (2.2, 4.8, (tall - 1) * 2.32), (x, y, .06 + 2.32 + (tall - 1) * 1.16))
    a.box('enamel', (3.0, 5.4, .012), (22.4, -4.2, .068), k=1, tint=YEL, bev=0); a.box('concrete', (2.7, 5.1, .014), (22.4, -4.2, .070), k=1, tint=.9, bev=0); place(a, 'vend0', 22.4, -4.2, 0, .06)
    # lever of the crane at the lane
    a.box('steel', (.5, .4, 1.05), (27.0, -9.2, .58), tint=YEL, bev=.03); a.box('steel', (.56, .46, .06), (27.0, -9.2, 1.13), (.25, 0, 0), k=1, tint=.5); a.box('glow', (.10, .02, .06), (26.88, -9.41, .9), k=1, bev=0); solid(a, (.5, .4, 1.1), (27.0, -9.2, .55)); place(a, 'bench', 27.0, -9.2, 0, 1.1)
    # ---- pier: slab on driven piles, the head along the ship; lip plates reach over to the stairs of the hull
    def deckslab(x0, x1, y0, y1, n, along):
        for i in range(n if a.lod < 2 else 1):
            m = n if a.lod < 2 else 1; w = (x1 - x0) / (m if along else 1); d = (y1 - y0) / (1 if along else m); a.box('slab', (w - .04, d - .04, .55), (x0 + w * (i + .5) if along else (x0 + x1) / 2, (y0 + y1) / 2 if along else y0 + d * (i + .5), -.21), tint=tuple(c * r.uniform(.9, 1.06) for c in CON), bev=.02 if a.lod == 0 else 0)
        solid(a, (x1 - x0, y1 - y0, .6), ((x0 + x1) / 2, (y0 + y1) / 2, -.24))
    deckslab(-4.5, 4.5, -62, -16, 8, False); deckslab(-26, 26, -72.6, -62, 9, True); a.box('concrete', (52, .5, 1.3), (0, -72.35, -.8), tint=DARKC, bev=.04)
    piles = [(s * 3.6, -21 - i * 8.2) for i in range(5) for s in (-1, 1)] + [(-23 + i * 9.2, y) for i in range(6) for y in (-64, -71)]
    for x, y in piles: a.cyl('concrete', .42, 13, (x, y, -6.95), seg=12, tint=DARKC); a.cyl('concrete', .46, .9, (x, y, -3.0), k=1, seg=12, tint=(.22, .28, .18)); solid(a, (.7, .7, 13), (x, y, -6.95))
    [beam(a, 'concrete', (-4, -21 - i * 8.2, -.7), (4, -21 - i * 8.2, -.7), .6, .5, k=1, tint=DARKC) for i in range(5)]
    [rail(a, [(s * 4.4, -16.4, .06), (s * 4.4, -61.6, .06)]) for s in (-1, 1)]; rail(a, [(-25.9, -72.0, .06), (-25.9, -62.1, .06), (-4.4, -62.1, .06)]); rail(a, [(4.4, -62.1, .06), (25.9, -62.1, .06), (25.9, -72.0, .06)])
    fenders(a, [-23, -17, -13, -3, 3, 9, 15, 21], -72.72, -.85); [bollard(a, x, -71.6) for x in (-24, -14, 5, 14, 24)]; hazard(a, -25.5, -10.2, -72.1); hazard(a, -6.6, 25.5, -72.1)
    a.box('steel', (1.5, 1.5, .05), (-8.4, -72.55, .10), (-.02, 0, 0), tint=1.1, bev=.006); solid(a, (1.5, 1.6, .10), (-8.4, -72.55, .07)); [a.box('enamel', (.10, 1.5, .03), (-8.4 + s * .7, -72.55, .14), k=1, tint=YEL, bev=0) for s in (-1, 1)]; [a.tube('steel', [(-8.4 + s * .85, -71.7, .06), (-8.4 + s * .85, -71.7, 1.1), (-8.4 + s * .85, -72.4, 1.1), (-8.4 + s * .85, -72.4, .06)], .03, k=1, seg=6, tint=YEL) for s in (-1, 1)]
    a.box('sheet', (3.2, 2.2, 2.5), (18, -64.4, 1.3), tint=(.95, .52, .20), bev=0); a.box('steel', (3.5, 2.5, .10), (18, -64.4, 2.6), (.04, 0, 0), k=2, tint=.6, bev=0); a.box('glass', (1.6, .04, .8), (18, -65.52, 1.6), k=1, tint=.7, bev=0); a.box('steel', (.9, .05, 2.0), (16.9, -65.52, 1.08), k=1, tint=.6); solid(a, (3.2, 2.2, 2.6), (18, -64.4, 1.3))
    crate(a, -20.4, -64.2, 1., .1, .06); crate(a, -19.2, -64.1, .8, -.2, .06); pallet(a, 9.2, -64.4, .1, (.72, .62, .42), 1.1); [a.tube('canvas', [(x + math.cos(i * .6) * (.5 - i * .004), y + math.sin(i * .6) * (.5 - i * .004), .10 + i * .004) for i in range(40)], .035, k=1, seg=5, tint=(.7, .58, .36)) for x, y in ((-15.8, -70.6), (12.6, -70.4))]
    # ---- light and life
    for x, y, h, w in ((-11.5, 7.2, 9., (0, 0)), (17.6, 11.4, 9., (0, 0)), (32.0, -12., 8., (pi / 2, 0)), (-32., -13.5, 8., (-pi / 2, 0)), (-3.9, -40., 6., (-pi / 2,)), (-24.6, -63.2, 7., (0, 0)), (24.6, -63.2, 7., (0, 0))): mast(a, x, y, h, w)
    c = Car(a, -1.2, 20.0, .2); c.box('planks', (1.7, .07, 1.0), (0, 0, 1.55), k=2, tint=.9); [c.box('planks', (.09, .09, 2.2), (s * .8, .05, 1.0), k=1, tint=.7) for s in (-1, 1)]; [c.box('canvas', (.32, .012, .42), (-.5 + i * .48, -.045, 1.56 + .05 * (i % 2)), (0, .06 * (i - 1), 0), k=1, tint=(1.3, 1.24, 1.0), bev=0) for i in range(3)]; c.solid((1.7, .2, 2.2), (0, 0, 1.0)); anchor(a, 'note', -1.2, 20.0, .2)
    [tyre(a, -8.6 + .1 * i, 23.6, .12 + i * .22, (0, 0, 0)) for i in range(4)]; solid(a, (.8, .8, .9), (-8.5, 23.6, .45)); drum(a, -9.9, 23.4, tint=(.24, .42, .56), slot='enamel'); drum(a, -10.5, 22.7, tint=(.7, .3, .14)); crate(a, -7.0, 22.4, 1., .3); hollow(a, -23.4, -8.6, .06, pi / 2 + .06, PAINT[3], 4.45)
    a.box('planks', (.9, 5.2, .5), (27.4, 4.2, .75), k=1, tint=.7) if False else None
    gantry(a); [solid(a, (.5, .6, 4.4), (22.4 + s * 3.15, y, 2.2)) for s in (-1, 1) for y in (-11.6, 6.4)]; hollow(a, 22.4, 2.6, .06, 0, PAINT[5], 1.66)
    anchor(a, 'recycler', -8.6, 16.0, 0); place(a, 'loot', -23.4, -8.6, pi / 2, .24); anchor(a, 'cache', 29.6, 20.6, 0)
    for i, (x, y, w) in enumerate(((-26.4, 10.2, 0), (-17.4, 14.4, .3), (-24.6, 20.6, 0))): place(a, f'crate{i}', x, y, w, .06)
    for i, (x, y) in enumerate(((0, 14.), (-14., -10.), (9.4, -9.6), (0, -66.))): place(a, f'tower{i}', x, y, 0, .06)
exec(compile(('KINDS = [int(k)' + tail).replace('range(8)', '[24]'), 'build_sites_tail', 'exec')); fittings(24)

# ------------------------------------------------------------------ the moving parts of the crane: trolley (along y), spreader and its box (up and down); the gantry itself is part of the site
def gantry(a):
    for x in (-3.2, 3.2):
        for y in (-11.6, 6.4): beam(a, 'enamel', (x, y, .7), (x * .82, y, 11.2), .42, .50, tint=YEL); a.box('enamel', (1.5, .5, .55), (x, y, .45), tint=(.35, .36, .36), bev=.04); [a.cyl('steel', .26, .16, (x + s * .45, y, .28), rot=(pi / 2, 0, 0), k=1, seg=14, tint=.6) for s in (-1, 1)]
    for y in (-11.6, 6.4): beam(a, 'enamel', (-3.0, y, 3.0), (3.0, y, 3.0), .22, .3, tint=YEL); beam(a, 'enamel', (-2.7, y, 11.1), (2.7, y, 11.1), .4, .5, tint=YEL); [a.tube('enamel', [(s * 3.0, y, 3.1), (-s * 2.7, y, 10.9)], .06, k=1, seg=6, tint=YEL) for s in (-1, 1)]
    for x in (-2.1, 2.1): lattice(a, (x, -14.6, 11.7), (x, 8.4, 11.7), 1.0, 1.0, [14, 8, 1][a.lod], leg=.12, slot='enamel', tint=YEL, hit=False); a.box('steel', (.14, 22.6, .08), (x, -3.1, 12.25), k=1, tint=.7, bev=0)
    [beam(a, 'enamel', (-2.1, y, 11.7), (2.1, y, 11.7), .26, tint=YEL) for y in (-14.5, -3, 8.3)]; a.box('enamel', (1.7, 1.9, 2.0), (3.6, 5.2, 9.9), tint=(1.05, 1.03, .96), bev=.05); a.box('glass', (1.4, .05, 1.0), (3.6, 4.23, 10.1), k=1, tint=.6, bev=0); [a.tube('steel', [(3.0, 6.75 + i * .4, 1.), (2.55, 6.75 + i * .4, 10.9)], .025, k=1, seg=5, tint=.8) for i in range(2)]; flood(a, -1.5, -6, 11.2, 0); flood(a, 1.5, 1, 11.2, 0); a.blob('glow', (.2, .2, .24), (0, 8.3, 12.6), k=2, sub=2)
def trolley(a): a.box('enamel', (4.9, 2.2, .35), (0, 0, 12.45), tint=(.35, .36, .36), bev=.03); a.cyl('steel', .42, 2.4, (0, 0, 12.9), rot=(0, pi / 2, 0), seg=18, tint=.7); a.box('enamel', (1.0, .9, .8), (1.7, .2, 13.0), k=1, tint=TEAL, bev=.04)
def spreader(a): a.box('enamel', (2.3, 4.7, .22), (0, 0, 2.62), tint=YEL, bev=.02); a.box('enamel', (.9, 1.2, .5), (0, 0, 2.95), k=1, tint=YEL, bev=.03); [a.box('steel', (.2, .2, .3), (s * 1.0, t * 2.2, 2.42), k=1, tint=.6, bev=.02) for s in (-1, 1) for t in (-1, 1)]
def cable(a): [a.tube('steel', [(s * .35, t * .5, 0), (s * .35, t * .5, 1.)], .022, k=2, seg=5, tint=.5) for s in (-1, 1) for t in (-1, 1)]
def craneBox(a): hollow(a, 0, 0, 0, 0, tuple(c for c in PAINT[2]), fit=False); wave(a, Matrix.Translation((1.09, 0, 1.2)) @ Matrix.Rotation(pi / 2, 4, 'Z'), 1.1); wave(a, Matrix.Translation((-1.09, 0, 1.2)) @ Matrix.Rotation(-pi / 2, 4, 'Z'), 1.1)
# ------------------------------------------------------------------ leaves of the container doors
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for name, s in (('doorL', 1), ('doorR', -1)):
    for lod in range(2): a = Asset(name, lod, 2401); leaf(a, s); a.finish()
pack_colours(); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'fittings_v22.glb'), export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for fn in (trolley, spreader, cable, craneBox):
    for lod in range(3): a = Asset(fn.__name__, lod, 2400); fn(a); a.finish()
pack_colours(); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'crane_v22.glb'), export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
print('CRANE', {k: v['triangles'] for k, v in REPORT.items()})
