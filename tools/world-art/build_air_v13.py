# Tideland world art (v0.20): supply plane, its crate, the parachute in the air and on the ground. Original, procedural; no external sources, no real type or marking.
# blender -b --factory-startup -P tools/world-art/build_air_v13.py -- <outDir> [<name>,...]     writes air_v13.glb
# Frame and helpers of build_trains_v12.py, which is only read: x to the left, y up, z ahead.
import os, sys
HERE13 = os.path.dirname(os.path.abspath(__file__)); exec(compile(open(os.path.join(HERE13, 'build_trains_v12.py')).read().split('# ------------------------------------------------------------------ running gear')[0].replace('os.path.dirname(os.path.abspath(__file__))', 'HERE13'), 'build_trains_v12', 'exec'))
OLIVE, PALE, ORANGE = (.62, .70, .56), (1.10, 1.12, 1.06), (1.25, .46, .12)
def loft(a, slot, rings, n, tint=1., part='', k=2, colour=None, square=2.6, x0=0.):
    """Body through rings (z, y of the middle, half width, half height), closed at both ends."""
    if a.skip(k): return
    vs, fs = [], []; pw = 2 / square
    for z, y, w, h in rings:
        for i in range(n): t = i / n * 2 * pi; c, s = math.cos(t), math.sin(t); vs.append(P(x0 + math.copysign(abs(c) ** pw, c) * w, y + math.copysign(abs(s) ** pw, s) * h, z))
    for j in range(len(rings) - 1):
        for i in range(n): p, q = j * n + i, j * n + (i + 1) % n; fs.append((p, q, q + n, p + n))
    fs += [tuple(range(n)), tuple(range(len(vs) - n, len(vs)))]; skin(a, slot, vs, fs, lambda p, f: (p.y + p.x * .3, p.z + p.x * .3), tint=tint, part=part, colour=colour)
def wing(a, slot, stations, n, tint=1., k=2):
    """Lifting surface through stations (x, y, z of the leading edge, chord, thickness), upright when the x stay the same."""
    if a.skip(k): return
    prof = [(0, 0), (.06, .55), (.28, 1.), (.62, .72), (1, .04), (.62, -.40), (.28, -.55), (.06, -.38)]; vs, fs, m = [], [], len(prof); up = stations[0][0] == stations[-1][0]
    for x, y, z, c, t in stations:
        for u, v in prof: vs.append(P(x + (v * t if up else 0), y + (0 if up else v * t), z - u * c))
    for j in range(len(stations) - 1):
        for i in range(m): p, q = j * m + i, j * m + (i + 1) % m; fs.append((p, q, q + m, p + m))
    fs += [tuple(range(m)), tuple(range(len(vs) - m, len(vs)))]; skin(a, slot, vs, fs, lambda p, f: (p.x + p.z, p.y), tint=tint)
def ad_plane(a):
    n = [26, 16, 8][a.lod]; belly = lambda p: PALE if p.z < -.35 else (1, 1, 1)
    loft(a, 'enamel', [(6.9, -.12, .10, .10), (6.6, -.10, .52, .46), (5.9, .0, .92, .84), (4.9, .22, 1.16, 1.16), (3.6, .28, 1.24, 1.26), (0, .28, 1.24, 1.26), (-2.6, .30, 1.22, 1.22), (-4.6, .72, .84, .86), (-6.6, 1.12, .42, .48), (-7.6, 1.30, .14, .22)], n, OLIVE, colour=belly)
    for s in (-1, 1): # windscreen, side windows, door, bands
        B(a, 'glass', s * .46, .98, 5.12, .84, .56, .05, .7, k=2, bev=0, pitch=.72, yaw=-s * .30); B(a, 'glass', s * 1.10, .88, 4.25, .05, .46, .74, .7, k=1, bev=0, roll=0); [B(a, 'glass', s * 1.235, .62, z, .03, .34, .40, .7, k=1, bev=.06) for z in (2.6, 1.5, .4, -.7)]
        B(a, 'steel', s * 1.245, .1, -2.0, .015, 1.5, 1.2, .5, k=1, bev=0)
        # high wing with engine, propeller hub, strut, wheel
        wing(a, 'enamel', [(0, 1.62, 2.3, 2.5, .34), (s * 3.6, 1.70, 2.25, 2.4, .32), (s * 8.7, 1.92, 1.75, 1.45, .17), (s * 9.0, 1.94, 1.5, .9, .07)], 8, OLIVE); B(a, 'enamel', s * 8.0, 1.90, .95, 1.1, .20, 1.62, ORANGE, k=1, bev=.05)
        loft(a, 'enamel', [(3.55, 1.42, .30, .30), (3.35, 1.42, .47, .47), (2.4, 1.40, .52, .54), (.9, 1.46, .44, .44), (-.5, 1.62, .10, .12)], max(8, n - 8), OLIVE, square=2.1, x0=s * 3.3)
        C(a, 'rust', .10, .7, s * 3.6, 1.0, 1.6, 'Z', k=1, seg=10, tint=.6)
        T(a, 'steel', [(s * 1.15, -.35, 1.2), (s * 3.9, 1.58, 1.3)], .06, 2, 8, OLIVE); T(a, 'steel', [(s * 1.0, -.55, .8), (s * 1.75, -1.35, .8)], .07, 2, 8, IRON); C(a, 'plastic', .42, .26, s * 1.82, -1.42, .8, 'X', seg=18, tint=1.3); C(a, 'steel', .20, .28, s * 1.82, -1.42, .8, 'X', k=1, seg=12, tint=.7)
        wing(a, 'enamel', [(0, 1.75, -5.7, 1.55, .13), (s * 3.0, 1.82, -6.1, .95, .07)], 8, OLIVE)
    wing(a, 'enamel', [(0, 1.4, -4.6, 3.0, .14), (0, 2.3, -5.7, 1.95, .12), (0, 4.05, -6.7, 1.05, .07)], 8, OLIVE); B(a, 'enamel', 0, 3.5, -6.95, .20, .62, .95, ORANGE, k=1, bev=.04)
    # open ramp under the tail
    B(a, 'steel', 0, -.68, -3.95, 1.5, .06, 1.7, .55, k=2, pitch=.22); B(a, 'plastic', 0, .10, -3.35, 1.7, 1.3, .06, .25, k=1, bev=0, pitch=-.2)
    [T(a, 'steel', [(0, 1.5, 3.2), (0, 2.1, 2.6), (0, 3.9, -6.4)], .012, 0, 5, .5)]
def ad_prop(a):
    """Propeller of one engine: hub and three blades; the game turns it about z."""
    N(a, 'steel', [(.0, .30), (.09, .24, 1), (.16, .10), (.17, 0), (.0, -.02)], 0, 0, 0, 'Z', 1, 14, 2, .6)
    for i in range(3):
        t = i * 2 * pi / 3; c, s = math.cos(t), math.sin(t); B(a, 'steel', c * .80, s * .80, .05, 1.42, .17, .035, .35, k=2, bev=.012, roll=t); B(a, 'enamel', c * 1.44, s * 1.44, .05, .16, .172, .037, (1.3, 1.0, .2), k=1, bev=.012, roll=t)
def ad_crate(a):
    """Supply crate on a pallet: painted sheet box with corner frame, straps, a stripe and an orange marking."""
    w, d, h = 1.5, 1.1, .98
    for z in (-.42, 0, .42): B(a, 'planks', 0, .05, z, w + .1, .10, .12, .6, k=2)
    for i in range(6): B(a, 'planks', -w / 2 + .125 + i * .25, .12, 0, .235, .035, d + .06, .72 + .1 * (i % 3), k=1)
    B(a, 'enamel', 0, .14 + h / 2, 0, w, h, d, OLIVE, bev=.02); [B(a, 'enamel', 0, .30 + i * .22, 0, w + .02, .05, d + .02, tuple(q * .85 for q in OLIVE), k=1, bev=.01) for i in range(4)]
    B(a, 'enamel', 0, .14 + h * .62, 0, w + .03, .20, d + .03, ORANGE, k=2, bev=.005)
    for sx in (-1, 1):
        for sz in (-1, 1): B(a, 'steel', sx * w / 2, .14 + h / 2, sz * d / 2, .07, h + .03, .07, .7, k=1); T(a, 'steel', [(sx * w / 2 * .92, .14 + h, sz * d / 2 * .9), (sx * w / 2 * .92, .14 + h + .06, sz * d / 2 * .9)], .03, 1, 8, .6)
        B(a, 'canvas', sx * .42, .16 + h / 2, 0, .075, h + .07, d + .06, (.55, .50, .36), k=1, bev=.004); B(a, 'steel', sx * .42, .14 + h * .30, d / 2 + .045, .11, .09, .03, .8, k=0)
    for s in (-1, 1): B(a, 'steel', 0, .14 + h * .84, s * (d / 2 + .03), .30, .11, .03, .6, k=1); B(a, 'planks', 0, .14 + h * .30, s * (d / 2 + .02), .42, .22, .015, .9, k=1, bev=0)
GORES = 16
def dome(a, R, H, wave, tint2):
    """Canopy: gores that bulge between their lines, every second one orange, with a vent on the top."""
    m, rows = [6, 3, 1][a.lod], [9, 6, 4][a.lod]
    for g in range(GORES):
        vs, fs = [], []
        for j in range(rows + 1):
            t = .06 + (j / rows) * .94; r = R * math.sin(t * pi * .52) * (1 - .06 * t ** 6); y = H * math.cos(t * pi * .52)
            for i in range(m + 1): u = i / m; b = (g + u) / GORES * 2 * pi; q = 1 + wave * math.sin(u * pi) * t; vs.append(P(math.cos(b) * r * q, y + .05 * math.sin(u * pi) * t, math.sin(b) * r * q))
        for j in range(rows):
            for i in range(m): p = j * (m + 1) + i; fs.append((p, p + 1, p + m + 2, p + m + 1))
        skin(a, 'canvas', vs, fs, lambda p, f: (math.atan2(p.y, p.x) * 2.4, p.z + math.hypot(p.x, p.y)), tint=tint2 if g % 2 else (1.35, 1.32, 1.22), fix=False)
def ad_canopy(a):
    """Open parachute; the crate hangs with its lid at y = 0, the rim is at y = 6."""
    R, Y = 3.9, 6.0; v = a.lod; b0 = len(a.g); dome(a, R, 2.7, .05, ORANGE)
    for bm in a.g.values(): bmesh.ops.translate(bm, vec=(0, 0, Y), verts=bm.verts)
    for i in range(GORES if v < 2 else 8): t = i / (GORES if v < 2 else 8) * 2 * pi; T(a, 'canvas', [(math.cos(t) * R * .94, Y - .15, math.sin(t) * R * .94), (math.cos(t) * .06, 1.35, math.sin(t) * .06)], [.012, .018, .03][v], 2, 4, (.7, .68, .58))
    [T(a, 'canvas', [(0, 1.38, 0), (sx * .69, 0, sz * .5)], .022, 2, 5, (.55, .50, .36)) for sx in (-1, 1) for sz in (-1, 1)]; C(a, 'steel', .07, .10, 0, 1.38, 0, k=1, seg=10, tint=.6)
def ad_cloth(a):
    """The parachute after the landing: a flat, creased heap beside the crate with loose lines."""
    n, rows = [48, 28, 14][a.lod], [12, 8, 4][a.lod]; vs, fs = [P(0, .34, 0)], []
    H = lambda x, z: .035 + max(0, .30 * noise.noise(V((x * .9, z * .9, 3.1))) + .22 * noise.noise(V((x * 2.3 + 4, z * 2.3, 1.7))) + .12) * max(0, 1 - math.hypot(x / 3.1, z / 2.4) ** 3)
    for j in range(1, rows + 1):
        for i in range(n): t = i / n * 2 * pi; r = j / rows * (1 + .16 * math.sin(t * 5 + 1) + .10 * math.sin(t * 9)); x, z = math.cos(t) * 2.9 * r, math.sin(t) * 2.15 * r; vs.append(P(x, H(x, z) if j < rows else .012, z))
    for i in range(n): fs.append((0, 1 + (i + 1) % n, 1 + i))
    for j in range(rows - 1):
        for i in range(n): p, q = 1 + j * n + i, 1 + j * n + (i + 1) % n; fs.append((p, q, q + n, p + n))
    def col(p): t = math.atan2(p.y, p.x + .3) + .35 * noise.noise(p * .8); return (ORANGE[0], ORANGE[1], ORANGE[2]) if int((t + pi) / (2 * pi) * GORES) % 2 else (1.3, 1.27, 1.17)
    skin(a, 'canvas', vs, fs, lambda p, f: (p.x, p.y), colour=col); r = random.Random(5)
    for i in range([12, 6, 0][a.lod]): x = -2.6 - r.random() * .5; z = r.uniform(-1.3, 1.3); T(a, 'canvas', [(x + .4, .05, z), (x - .9, .03, z * .6 + r.uniform(-.3, .3)), (x - 1.8, .03, z * .25), (-5.3, .12, r.uniform(-.2, .2))], .010, 1, 4, (.7, .68, .58))
ONLY = argv[1].split(',') if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for i, (n, fn) in enumerate([(k[3:], v) for k, v in list(globals().items()) if k.startswith('ad_')]):
    if ONLY and n not in ONLY: continue
    for lod in range(3): a = Asset(n, lod, 1400 + i); fn(a); a.finish()
save('air_v13')
