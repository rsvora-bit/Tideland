# Tideland world art (v0.20): five more containers of the world. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_containers_v9.py -- <outDir>      writes containers_v9.glb
# Helpers, node names and surfaces are those of build_stations_v6.py, which is only read. Front = Blender -Y = glTF +Z.
import os, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); __file__ = os.path.join(ROOT, 'build_stations_v6.py'); src = open(__file__).read().split("for g in (argv[1] if len(argv)")[0]; exec(compile(src, 'build_stations_v6', 'exec'))
OLD9 = {k for k in globals() if k.startswith('ct_')}
def feet(a, w, d, h=.05, slot='wood', tint=.6): [a.box(slot, (.10, d, h), (s * (w / 2 - .12), 0, h / 2), bev=.006, tint=tint) for s in (-1, 1)]
def latch(a, x, y, z, k=1): a.box('steel', (.050, .014, .085), (x, y, z), k=k, bev=.003, tint=.85); a.box('steel', (.030, .020, .030), (x, y - .008, z + .020), k=0, bev=.003, tint=1.2)
def ct_redBarrel(a):  # fuel: red with two dark bands and a hand pump on the bung
    barrel(a, (.42, .055, .035), 21, [(-1.9, .40, .040), (1.0, .70, .030)])
    if a.lod < 2: [lathe(a, 'enamel', [(.2895, z), (.2895, z + .045)], seg=30, k=1, tint=(.62, .55, .40), cap=False) for z in (.41, .49)]
    a.cyl('steel', .024, .26, (.165, .06, 1.01), k=2, seg=12, tint=.55); a.tube('steel', [(.165, .06, 1.12), (.165, -.10, 1.15), (.165, -.24, 1.10), (.165, -.27, 1.03)], .015, k=1, seg=8, tint=.7); a.tube('steel', [(.165, .06, 1.14), (.05, .10, 1.20), (-.06, .13, 1.20)], .010, k=1, seg=6, tint=.9); a.cyl('wood', .016, .09, (-.09, .14, 1.20), 'X', k=0, seg=8, tint=.8)
def ct_supplyCrate(a):  # the crate one opens with two hands: planks in a steel frame, canvas tied over one half
    w, d, h = 1.24, .78, .70; feet(a, w, d, .06); crate(a, w, d, h, (0, 0, .06), 4, 1.05, k=2)
    [a.box('steel', (.055, .012, h + .02), (sx * (w / 2 - .02), sy * (d / 2 + .012), .06 + h / 2), k=1, bev=.002, tint=.55) for sx in (-1, 1) for sy in (-1, 1)]; [a.box('steel', (.012, .055, h + .02), (sx * (w / 2 + .006), sy * (d / 2 - .02), .06 + h / 2), k=1, bev=.002, tint=.55) for sx in (-1, 1) for sy in (-1, 1)]
    [a.box('steel', (w + .03, .014, .050), (0, s * (d / 2 + .014), z), k=1, bev=.002, tint=.6) for s in (-1, 1) for z in (.13, .70)]; [a.box('planks', (w + .04, d / 4 - .006, .030), (0, (i - 1.5) * d / 4, .785), k=2, tint=a.r.uniform(.9, 1.15), warp=.003) for i in range(4)]; [a.box('wood', (.09, d + .02, .026), (s * .40, 0, .812), k=1, tint=.75) for s in (-1, 1)]
    a.bolts([(sx * (w / 2 - .02), -d / 2 - .024, z) for sx in (-1, 1) for z in (.13, .30, .52, .70)], .010, tint=.9); [latch(a, x, -d / 2 - .026, .74) for x in (-.30, .30)]; [a.tube('canvas', [(s * (w / 2 + .010), -.12, .44), (s * (w / 2 + .055), -.07, .36), (s * (w / 2 + .055), .07, .36), (s * (w / 2 + .010), .12, .44)], .014, k=1, seg=7, tint=ROPE) for s in (-1, 1)]
    a.blob('canvas', (.66, d + .12, .15), (.32, 0, .835), k=2, sub=3, sq=.62, noi=.10, f=4, tint=(.34, .40, .30)); a.box('canvas', (.60, .016, .34), (.32, -d / 2 - .045, .67), (-.05, 0, .02), k=2, bev=.006, tint=(.32, .38, .28), warp=.012); [a.tube('canvas', [(x, -d / 2 - .06, .50), (x, -d / 2 - .055, .80), (x, -.20, .925), (x, .20, .925), (x, d / 2 + .05, .80), (x, d / 2 + .03, .50)], .009, k=1, seg=6, tint=ROPE) for x in (.12, .50)]
    a.box('enamel', (.34, .004, .15), (-.32, -d / 2 - .012, .42), k=1, bev=0, tint=(.60, .56, .44)); [a.box('enamel', (.20 - i * .05, .004, .020), (-.34, -d / 2 - .015, .455 - i * .036), k=0, bev=0, tint=(.10, .12, .10)) for i in range(3)]
def ct_toolChest(a):  # mechanic's roller chest: painted sheet, five drawers, a wrench left on the lid
    w, d, h = .86, .48, .62; c = (.36, .085, .05); a.box('enamel', (w, d, h), (0, 0, .10 + h / 2), bev=.014, tint=c); a.box('steel', (w + .02, d + .02, .026), (0, 0, .725), bev=.006, tint=.6); a.box('plastic', (w - .06, d - .06, .008), (0, 0, .742), k=1, bev=0, tint=1.2)
    y = -d / 2 - .008; z = .135
    for i, dh in enumerate((.155, .125, .10, .085, .065)):
        a.box('enamel', (w - .07, .018, dh - .012), (0, y, z + dh / 2), k=2 if i < 2 else 1, bev=.004, tint=tuple(q * a.r.uniform(.92, 1.2) for q in c)); a.box('steel', (w - .20, .022, .016), (0, y - .015, z + dh - .026), k=1, bev=.003, tint=1.05); z += dh
    [a.cyl('plastic', .042, .034, (sx * (w / 2 - .09), sy * (d / 2 - .07), .042), 'X', k=1, seg=14) for sx in (-1, 1) for sy in (-1, 1)]; [a.box('steel', (.05, .05, .024), (sx * (w / 2 - .09), sy * (d / 2 - .07), .092), k=0, tint=.6) for sx in (-1, 1) for sy in (-1, 1)]; a.tube('steel', [(w / 2, -.13, .60), (w / 2 + .055, -.13, .60), (w / 2 + .055, .13, .60), (w / 2, .13, .60)], .012, k=1, seg=8, tint=.95)
    a.box('steel', (.022, .27, .010), (.10, -.03, .752), (0, 0, .5), k=1, bev=.002, tint=1.1); [a.cyl('steel', .026, .012, (.10 - s * math.sin(.5) * .135, -.03 + s * math.cos(.5) * .135, .752), k=1, seg=12, tint=1.1) for s in (-1, 1)]; a.cyl('steel', .034, .05, (-.24, .08, .772), k=1, seg=14, tint=.9); a.blob('canvas', (.20, .15, .035), (-.20, -.10, .758), k=1, sub=3, sq=.2, noi=.3, tint=(.42, .20, .14)); a.box('enamel', (.12, .004, .05), (-.27, y - .012, .17), k=0, bev=0, tint=(.65, .58, .36))
def ct_medicalCase(a):  # field dispensary: pale steel case, green cross, carrying handles
    w, d, h = .66, .40, .30; c = (.62, .64, .58); a.box('enamel', (w, d, h * .64), (0, 0, .02 + h * .32), bev=.020, tint=c); a.box('enamel', (w + .006, d + .006, h * .36), (0, 0, .02 + h * .83), bev=.020, tint=tuple(q * .94 for q in c)); a.box('steel', (w + .012, d + .012, .012), (0, 0, .02 + h * .645), k=1, bev=.002, tint=.55)
    G = (.045, .24, .13); y = -d / 2 - .004; [a.box('enamel', s, (0, y, .125), k=1, bev=0, tint=G) for s in ((.036, .006, .110), (.110, .006, .036))]; [a.box('enamel', s, (0, 0, .322), k=2, bev=0, tint=G) for s in ((.062, .200, .004), (.200, .062, .004))]
    [latch(a, x, y - .008, .205) for x in (-.21, .21)]; [a.tube('steel', [(s * (w / 2), -.075, .15), (s * (w / 2 + .030), -.075, .125), (s * (w / 2 + .030), .075, .125), (s * (w / 2), .075, .15)], .008, k=1, seg=7, tint=.8) for s in (-1, 1)]; [a.box('steel', (.045, .045, .012), (sx * (w / 2 - .05), sy * (d / 2 - .05), .006), k=0, tint=.5) for sx in (-1, 1) for sy in (-1, 1)]
    a.blob('canvas', (.17, .11, .055), (.40, -.22, .022), (0, 0, .5), k=1, sub=3, sq=.3, noi=.15, tint=(.74, .72, .64)); a.cyl('glass', .024, .09, (.30, -.29, .045), k=1, seg=12); a.cyl('steel', .020, .016, (.30, -.29, .098), k=0, seg=12, tint=.9)
def ct_sunkenChest(a):  # half in the sand: dark swollen planks, eaten iron, barnacles and weed
    w, d, h = .92, .54, .42; tilt = (.10, -.13, 0); R = Euler(tilt).to_matrix(); P = lambda x, y, z: R @ V((x, y, z - .10)) + V((0, 0, .06)); D = (.42, .46, .34)
    [a.box('wood', (w, .036, h / 3 - .008), P(0, s * d / 2, h * (i + .5) / 3), tilt, k=2, tint=tuple(q * a.r.uniform(.8, 1.15) for q in D), warp=.004) for i in range(3) for s in (-1, 1)]; [a.box('wood', (.036, d - .03, h / 3 - .008), P(s * (w / 2 - .018), 0, h * (i + .5) / 3), tilt, k=2, tint=tuple(q * a.r.uniform(.8, 1.1) for q in D)) for i in range(3) for s in (-1, 1)]; a.box('wood', (w - .06, d - .05, .05), P(0, 0, h - .06), tilt, k=2, tint=.35)
    n = [7, 5, 3][a.lod]
    for i in range(n): t = (i + .5) / n * pi; a.box('wood', (w + .03, d * .62 * pi / 2 / n * 1.12, .034), P(0, -math.cos(t) * d * .52, h + math.sin(t) * .17), (Euler(tilt).to_matrix() @ Euler((pi / 2 - t if False else (t - pi / 2) * -1, 0, 0)).to_matrix()).to_euler(), k=2, tint=tuple(q * a.r.uniform(.8, 1.2) for q in D), warp=.003)
    for x in (-.32, .32):
        m = 9; a.tube('rust', [P(x, -d / 2 - .024, .02), P(x, -d / 2 - .024, h)] + [P(x, -math.cos(i / m * pi) * d * .57, h + math.sin(i / m * pi) * .205) for i in range(1, m)] + [P(x, d / 2 + .024, h), P(x, d / 2 + .024, .02)], .020, k=1, seg=6, tint=.8)
    a.box('rust', (.12, .030, .14), P(0, -d / 2 - .030, h - .02), tilt, k=1, bev=.006, tint=.9); a.cyl('rust', .020, .02, P(0, -d / 2 - .050, h - .04), 'Y', k=0, seg=10, tint=.4)
    for i in range(22): x = a.r.uniform(-.46, .46); s = a.r.choice((-1, 1)); q = P(x, s * (d / 2 + .02), a.r.uniform(.10, h)); a.blob('concrete', (.045 * a.r.uniform(.5, 1.2), .032, .045 * a.r.uniform(.6, 1.2)), q, k=1 if i % 3 == 0 else 0, sub=1, sq=0, noi=.2, tint=(1.15, 1.10, .95))
    for i in range(9): x = a.r.uniform(-.44, .44); y = a.r.uniform(-.2, .2); z = h + .17 - abs(y) * .4; p = P(x, y, z); L = a.r.uniform(.14, .30); a.tube('canvas', [p, p + V((.02, .01, L * .5)), p + V((a.r.uniform(-.08, .08), a.r.uniform(-.08, .08), L))], .012, k=1 if i % 2 == 0 else 0, seg=5, tint=(.16, .30, .10))
    a.blob('concrete', (1.30, .90, .20), (0, 0, -.02), k=2, sub=3, sq=.05, noi=.25, f=2.4, tint=(.86, .76, .56), flat=.0)
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for i, (n, fn) in enumerate([(k[3:], v) for k, v in list(globals().items()) if k.startswith('ct_') and k not in OLD9]):
    for lod in range(3): a = Asset(n, lod, 900 + i); fn(a); a.finish()
save('containers_v9')
