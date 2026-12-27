# Tideland world art (v0.21, stage O): what guards a base. Timber barricade, shotgun trap, automatic turret. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_defence_v21.py -- <outDir> stations_defence_v21 [<ItemId>,...]
# Helpers, node names and surfaces are those of build_items_v21.py, which is only read. Front = Blender -Y = glTF +Z. The head of the turret is its own part and turns about its pivot.
import os, sys
HERED = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERED
exec(compile(open(os.path.join(HERED, 'build_items_v21.py')).read().replace('HERE21 = os.path.dirname(os.path.abspath(__file__))', 'HERE21 = HERED').split('\nfor g in (argv[1]')[0], 'build_items_v21', 'exec'))
OLIVE, SAND, HAZARD = (.145, .165, .095), (.42, .36, .24), (.72, .42, .04)

def beam(a, slot, p, q, w, h, **k): d = q - p; a.box(slot, (d.length, w, h), tuple((p + q) / 2), tuple(d.to_track_quat('X', 'Z').to_euler()), **k)

def dv_woodBarricade(a):
    """Knife-rest barricade: crossed sharpened stakes through a long log, lashed with rope and wound with barbed wire."""
    import random; R = random.Random(41); W = 2.24
    sweep(a, 'wood', [(-W / 2, .01, .56), (-W / 4, -.01, .575), (0, .01, .56), (W / 4, 0, .575), (W / 2, .015, .56)], lambda t: .082 - .008 * math.sin(t * 7), 2, 12, 12, .92)
    [a.cyl('planks', .074, .012, (s * (W / 2 + .003), .012, .56), 'X', k=1, seg=12, tint=1.25) for s in (-1, 1)]
    for i in range(7):
        x = -.96 + i * .32 + R.uniform(-.03, .03)
        for s in (-1, 1):
            l = R.uniform(.96, 1.10); lean = R.uniform(-.05, .05); lo = V((x + s * .045 - lean, s * .43, .02)); hi = V((x + s * .045 + lean, -s * .43 * l, 1.10 * l)); tip = hi + (hi - lo).normalized() * .16; k = 2 if i % 2 == 0 else 1 if i in (1, 5) else 2
            sweep(a, 'wood', [lo, lo.lerp(hi, .5), hi], lambda t, q=R.uniform(.042, .050): q - .006 * t, k, 8, 3, R.uniform(.78, 1.05)); sweep(a, 'planks', [hi - (hi - lo).normalized() * .01, hi.lerp(tip, .5), tip], lambda t: .041 * (1 - t) + .003, k, 9, 3, 1.35)
        [ring(a, 'canvas', .092 + .004 * (j % 2), (x + (j - 1) * .024, 0, .565), .011, 11, 5, 1 if j == 1 else 0, (.62, .50, .32), (.25 * (j - 1), pi / 2, 0)) for j in range(3)]
    # wire: a loose coil along the log with barbs
    P = [(-W / 2 + .04 + i / 72 * (W - .08), math.cos(i / 72 * 2 * pi * 9) * (.25 + .03 * math.sin(i * .7)), .60 + math.sin(i / 72 * 2 * pi * 9) * (.24 + .02 * math.cos(i * 1.1))) for i in range(73)]
    sweep(a, 'steel', P, .0056, 1, 4, 1, (.95, .62, .42))
    for i in range(3, 70, 4): p = V(P[i]); [sweep(a, 'steel', [p - q, p + q], .0036, 0, 4, 1, (1.05, .8, .62)) for q in (V((.022, .012, .020)), V((-.016, .024, .012)))]
    [bolt(a, (x, -.082, .60), (pi / 2, 0, 0), .05, .009, .8, 1) for x in (-1.0, -.35, .34, .98)]

def dv_shotgunTrap(a):
    """Four short barrels in a steel box on a braced stand: a hopper with shells above, a wire feeler in front, a red shield."""
    for sx in (-1, 1):
        for sy in (-1, 1): sweep(a, 'steel', [(sx * .10, sy * .06, .50), (sx * .27, sy * .24, .03)], .017, 2, 8, 2, .62); a.box('steel', (.11, .11, .016), (sx * .275, sy * .245, .010), (0, 0, .3 * sx * sy), k=1, bev=.003, tint=.5); a.cyl('steel', .010, .020, (sx * .30, sy * .27, .024), k=0, seg=6, tint=.9)
    [a.box('steel', (.36, .018, .030), (0, sy * .155, .26), k=1, bev=.004, tint=.55) for sy in (-1, 1)]; [a.box('steel', (.018, .31, .030), (sx * .185, 0, .22), k=1, bev=.004, tint=.55) for sx in (-1, 1)]
    Z = .64; a.box('steel', (.30, .20, .035), (0, 0, .505), bev=.006, tint=.6); a.box('sheet', (.40, .42, .24), (0, .03, Z), bev=.014, tint=(.72, .72, .70)); [a.box('steel', (.418, .030, .256), (0, y, Z), k=1, bev=.005, tint=.5) for y in (-.13, .19)]
    a.box('enamel', (.52, .022, .34), (0, -.196, Z), bev=.010, tint=(.42, .055, .035)); [a.box('enamel', (.046, .003, .150), (-.205 + i * .137, -.2085, Z), (0, .30, 0), k=1, bev=0, tint=HAZARD if i % 2 == 0 else INK) for i in (0, 3)]
    for i, (x, z) in enumerate(((-.075, .055), (.075, .055), (-.075, -.055), (.075, -.055))):
        lathe(a, 'steel', [(.030, 0), (.030, .235, 3), (.036, .240, 2), (.036, .275, 2), (.0255, .276, 2), (.0235, .10)], (x, -.195, Z + z), (pi / 2, 0, 0), 18, tint=(.62, .60, .58), cap=False); a.cyl('plastic', .0235, .006, (x, -.30, Z + z), 'Y', k=1, seg=14, tint=.15); ring(a, 'steel', .041, (x, -.212, Z + z), .007, 18, 6, 1, .8, (pi / 2, 0, 0))
    # hopper with shells
    for x0, y0, w, d in ((0, -.055, .25, .010), (0, .155, .25, .010), (-.12, .05, .010, .20), (.12, .05, .010, .20)): a.box('sheet', (w, d, .15), (x0, y0, Z + .19), k=2, bev=.002, tint=.85)
    [[a.cyl('enamel', .0165, .10, (-.080 + i * .040, .05, Z + .20 + j * .034), 'Y', k=1 if j else 0, seg=10, tint=(.56, .07, .04)), a.cyl('steel', .0172, .018, (-.080 + i * .040, -.008, Z + .20 + j * .034), 'Y', k=1 if j else 0, seg=10, tint=(1.7, 1.2, .5))] for i in range(5) for j in range(2)]
    # trigger: feeler wires, spring and a lever on the side
    for s in (-1, 1): sweep(a, 'steel', [(s * .20, -.20, Z - .12), (s * .25, -.40, Z - .20), (s * .16, -.56, Z - .22), (0, -.60, Z - .22)], .0062, 1, 6, 6, 1.0)
    a.box('steel', (.085, .016, .060), (0, -.602, Z - .22), k=1, bev=.003, tint=(.9, .62, .4)); P = [(.225 + math.cos(i * pi / 4) * .016, .02 + i * .0024, Z - .01 + math.sin(i * pi / 4) * .016) for i in range(57)]; sweep(a, 'steel', P, .0036, 1, 5, 1, 1.15); a.box('steel', (.020, .020, .17), (.222, -.03, Z + .02), (.35, 0, 0), k=1, bev=.004, tint=.8); a.blob('plastic', (.034,) * 3, (.222, -.060, Z + .105), k=1, sub=2, sq=0, tint=(1.6, .3, .2))
    a.bolts([(sx * .235, -.210, Z + sz * .145) for sx in (-1, 1) for sz in (-1, 1)], .011)

def dv_autoTurret(a):
    """Turret on a splayed tripod: column with a fuse box and cable; the armoured head carries the gun, an ammunition box and an eye."""
    PZ = .98; a.piv['head'] = (0, 0, PZ)
    for i in range(3):
        t = -pi / 2 + i * 2 * pi / 3 + pi; c, s = math.cos(t), math.sin(t); beam(a, 'steel', V((c * .09, s * .09, .46)), V((c * .47, s * .47, .06)), .070, .050, tint=.55); beam(a, 'steel', V((c * .08, s * .08, .20)), V((c * .33, s * .33, .19)), .030, .024, k=1, tint=.7); a.box('steel', (.17, .15, .022), (c * .49, s * .49, .013), (0, 0, t), k=2, bev=.005, tint=.5); [a.cyl('steel', .013, .024, (c * .50 - s * q, s * .50 + c * q, .034), k=0, seg=6, tint=.95) for q in (-.045, .045)]
    lathe(a, 'steel', [(.105, .12), (.115, .14, 2), (.115, .20, 2), (.080, .22, 2), (.072, .50, 2), (.095, .52, 2), (.095, .58, 2), (.062, .60, 2), (.062, .84, 2), (.130, .86, 2), (.130, .895, 2), (0, .90)], seg=26, tint=.62)
    a.box('enamel', (.20, .11, .26), (0, .135, .40), bev=.010, tint=SAND); a.box('steel', (.16, .008, .20), (0, .193, .40), k=1, bev=.002, tint=.7); solid(a, 'enamel', [(-.034, 0), (.034, 0), (0, .058)], lambda q, r: .003, (0, .199, .385), (pi / 2, 0, pi), k=1, grid=.05, n=1, tint=HAZARD)
    sweep(a, 'plastic', [(.06, .16, .28), (.10, .22, .12), (.16, .34, .035), (.20, .50, .020)], .013, 1, 8, 10, .45); sweep(a, 'plastic', [(-.05, .15, .53), (-.09, .16, .66), (-.05, .10, .80), (0, .07, .86)], .011, 1, 8, 10, .5)
    # ---- head, everything below belongs to the part that turns
    H = dict(part='head'); a.cyl('steel', .118, .030, (0, 0, .915), seg=26, tint=.8, **H)
    for s in (-1, 1): a.box('steel', (.026, .16, .20), (s * .155, .02, 1.02), bev=.006, tint=.6, **H); a.cyl('steel', .040, .022, (s * .176, .02, 1.07), 'X', k=1, seg=14, tint=.9, **H)
    a.box('steel', (.33, .17, .022), (0, .02, .936), k=1, bev=.004, tint=.55, **H)
    a.box('enamel', (.27, .46, .19), (0, .03, 1.09), bev=.024, tint=OLIVE, **H); a.box('enamel', (.21, .30, .05), (0, .06, 1.20), k=2, bev=.016, tint=tuple(c * 1.15 for c in OLIVE), **H)
    for s in (-1, 1): a.box('enamel', (.018, .34, .235), (s * .150, -.09, 1.105), (0, -s * .06, s * .05), k=2, bev=.006, tint=tuple(c * .85 for c in OLIVE), **H); [a.cyl('steel', .009, .010, (s * .163, -.09 + y, 1.105 + z), 'X', k=0, seg=6, tint=1., **H) for y in (-.13, .13) for z in (-.08, .08)]
    a.cyl('steel', .036, .26, (0, -.31, 1.085), 'Y', seg=18, tint=.55, **H); a.cyl('steel', .0165, .60, (0, -.50, 1.085), 'Y', seg=14, tint=.42, **H); a.cyl('steel', .026, .085, (0, -.78, 1.085), 'Y', seg=14, tint=.5, **H); a.cyl('plastic', .012, .004, (0, -.8235, 1.085), 'Y', k=1, seg=12, tint=.1, **H)
    for i in range(5): [a.box('plastic', (.074, .022, .012), (0, -.225 - i * .042, 1.085 + z), k=1 if i % 2 == 0 else 0, bev=0, tint=.2, **H) for z in (.030, -.030)]
    # ammunition box with a belt on the left, eye with a lamp on the right
    a.box('enamel', (.125, .24, .17), (-.245, .06, 1.04), k=2, bev=.010, tint=SAND, **H); a.box('steel', (.135, .25, .020), (-.245, .06, 1.133), k=1, bev=.005, tint=.6, **H); [a.cyl('steel', .0085, .060, (-.205 + i * .016, -.03 + .003 * i, 1.150 + .012 * math.sin(i * .9)), 'Y', k=1 if i % 2 == 0 else 0, seg=8, tint=(1.75, 1.25, .5), **H) for i in range(6)]
    a.box('enamel', (.10, .17, .095), (.215, -.05, 1.155), k=2, bev=.012, tint=tuple(c * .8 for c in OLIVE), **H); a.cyl('steel', .037, .030, (.215, -.146, 1.155), 'Y', k=2, seg=20, tint=.4, **H); a.cyl('glass', .029, .008, (.215, -.160, 1.155), 'Y', k=1, seg=18, tint=1., **H); a.cyl('glow', .0125, .010, (.215, -.157, 1.155), 'Y', k=2, seg=12, tint=(1., .10, .04), **H)
    a.cyl('plastic', .0045, .24, (.10, .22, 1.30), k=1, seg=6, tint=.3, **H); a.cyl('steel', .010, .020, (.10, .22, 1.225), k=1, seg=8, tint=.8, **H); a.box('enamel', (.10, .004, .055), (0, .262, 1.09), k=1, bev=0, tint=HAZARD, **H)

def writed(name, only=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, n in enumerate(('woodBarricade', 'shotgunTrap', 'autoTurret')):
        if only and n not in only: continue
        for lod in range(3): a = Asset(n, lod, 2300 + i); globals()['dv_' + n](a); ground(a); a.finish()
    save(name)
writed('stations_defence_v21', argv[2].split(',') if len(argv) > 2 and argv[2] else None)
