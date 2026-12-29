# Tideland world art (v0.21, Combat 2.0): eight weapons, rifle rounds, three frames, three weapon parts and four pieces of armour. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_weapons_v21.py -- <outDir> [weapons_v21,icons,held_weapons_v21] [<ItemId>,...]
# Every gun is built once, in the frame of the hand: x = bore, z = up, origin at the rear of the frame. The trigger hand closes round the handle of rear_handle() in build_items_v21.py,
# the front hand round (.205, 0, -.015). On the ground the same gun lies on its side; the icon shows it upright.
# Moving parts are named nodes: mag, slide, bolt, fore, drawn / loose (string of the crossbow), bolt1 (its loaded bolt).
import os, sys
HEREW = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HEREW
exec(compile(open(os.path.join(HEREW, 'build_items_v21.py')).read().replace("HERE21 = os.path.dirname(os.path.abspath(__file__))", "HERE21 = HEREW").split("for g in (argv[1] if len(argv) > 1 else 'items_v21")[0], 'build_items_v21', 'exec'))
import json
XR = (0, pi / 2, 0); SIDE = (pi / 2, 0, 0)  # lathe along x; a solid drawn in x, z
GREY, BLUED, OLIVE, OAK, RED = (.62, .63, .65), (.36, .37, .41), (.30, .33, .20), (1.05, .66, .42), (.52, .09, .05)
def barrel(a, r, x0, x1, z, tint=BLUED, seg=16, collar=.003, part=''):
    a.cyl('steel', r, x1 - x0, ((x0 + x1) / 2, 0, z), 'X', seg=seg, tint=tint, part=part); a.cyl('steel', r + collar, .014, (x1 - .007, 0, z), 'X', k=1, seg=seg, tint=1.0, part=part) if collar else None; a.cyl('plastic', r * .68, .002, (x1 + .0004, 0, z), 'X', k=1, seg=12, tint=.05, part=part)
def stock(a, P, th, tint=OAK, slot='wood', grid=.022, butt=None, k=2):
    solid(a, slot, P, th if callable(th) else (lambda x, y: th), (0, 0, 0), SIDE, k, grid=grid, tint=tint)
    if butt: x, z, h = butt; a.box('plastic', (.012, .040, h), (x, 0, z), k=1, bev=.004, tint=.6)
def screws(a, P, r=.0038, w=.024): [a.cyl('steel', r, w * 2 + .002, (x, 0, z), 'Y', k=0, seg=8, tint=1.15) for x, z in P]
def clamp(a, x, z, r, tint=.95): ring(a, 'steel', r, (x, 0, z), .0026, 20, 5, 1, tint, XR); a.box('steel', (.010, .010, .010), (x, 0, z + r + .003), k=1, bev=.002, tint=1.1); a.cyl('steel', .0022, .018, (x, 0, z + r + .004), 'Y', k=0, seg=6, tint=1.3)
def bead(a, x, z, h=.012): a.box('steel', (.004, .004, h), (x, 0, z + h / 2), k=1, bev=.001, tint=.7); a.blob('steel', (.007, .007, .007), (x, 0, z + h), k=0, sub=1, sq=0, tint=BRASS)
def rail(a, x0, x1, z, w=.018):
    a.box('steel', (x1 - x0, w, .005), ((x0 + x1) / 2, 0, z), k=1, bev=.001, tint=.7); n = int((x1 - x0) / .012); [a.box('steel', (.006, w + .003, .004), (x0 + .006 + i * .012, 0, z + .0040), k=0, bev=.001, tint=.85) for i in range(n)]
def cartridge(a, at, rot, L=.050, r=.0056, k=2):
    B, C = (.58, .36, .09), (.42, .17, .075); lathe(a, 'enamel', [(0, 0), (r, 0), (r * 1.06, .0006, 3), (r * 1.06, .0018), (r * .88, .0026), (r * .88, .0036), (r * 1.04, .0046, 2), (r * .98, L * .60, 2), (r * .66, L * .69, 2), (r * .66, L * .75)], at, rot, 16, k, B, cap=False)
    lathe(a, 'enamel', [(r * .64, L * .745), (r * .62, L * .83, 2), (r * .42, L * .93, 2), (r * .10, L, 2), (0, L)], at, rot, 14, k, C, cap=False)

# ------------------------------------------------------------------ weapons, in the frame of the hand
def gun_crossbow(a):
    """A leaf spring of a car across a plank of oak, a stirrup in front, a cord of twisted wire."""
    grip_wood(a); O = [(-.285, .004), (-.285, -.078), (-.245, -.082), (-.150, -.040), (-.105, -.018), (-.060, -.013), (.055, -.013), (.105, -.028), (.195, -.028), (.226, -.012), (.286, -.012), (.302, -.028), (.345, -.018), (.345, .010), (.060, .012), (-.050, .012), (-.150, .012)]; stock(a, O, lambda x, y: .040 if x < .30 else .034, OAK, butt=(-.288, -.038, .086))
    a.box('steel', (.330, .012, .004), (.160, 0, .0135), k=1, bev=.001, tint=.95); [a.box('steel', (.004, .0412, .034), (x, 0, -.010), k=1, bev=.001, tint=.55) for x in (-.020, .100, .262)]; a.box('steel', (.050, .030, .026), (-.012, 0, .020), bev=.004, tint=.50); a.cyl('steel', .0075, .036, (.000, 0, .024), 'Y', k=1, seg=12, tint=1.1)
    # two leaves of the spring, bolted under a plate
    for j, (w, t, off) in enumerate(((.275, .0075, 0), (.150, .0065, -.008))): P = [(.318 + off - .105 * (abs(y) / .275) ** 1.7, y, -.004) for y in [w * (i / 7 - 1) for i in range(15)]]; sweep(a, 'steel', P, .0155 - .003 * j, 2 if j == 0 else 1, 8, 2, (.50, .46, .42) if j == 0 else (.62, .60, .58), colour=rust_at(5 + j, .0, f=18.), flat=t / .0155 * .55, up=(1, 0, 0))
    a.box('steel', (.046, .052, .050), (.316, 0, -.004), bev=.005, tint=.55); [bolt(a, (.316 + x, y, -.004), (0, 0, 0), .062, .0045, 1.1) for x in (-.012, .012) for y in (-.018, .018)]
    sweep(a, 'steel', [(.340, -.026, -.006), (.385, -.036, -.008), (.408, 0, -.009), (.385, .036, -.008), (.340, .026, -.006)], .0052, 1, 8, 6, .8); T = [(.213, s * .272, -.002) for s in (-1, 1)]; [ring(a, 'canvas', .0105, t, .0034, 12, 5, 1, (.24, .22, .18), (0, 0, .4)) for t in T]
    sweep(a, 'canvas', [T[0], (.012, -.006, .024), (.012, .006, .024), T[1]], .0030, 1, 5, 1, (.24, .22, .18), part='drawn'); sweep(a, 'canvas', [T[0], (.206, 0, .020), T[1]], .0030, 1, 5, 1, (.24, .22, .18), part='loose')
    a.cyl('wood', .0050, .290, (.160, 0, .0215), 'X', k=1, seg=8, tint=(1.3, 1.0, .7), part='bolt1'); a.cyl('steel', .0078, .042, (.325, 0, .0215), 'X', k=1, seg=8, r2=.0008, tint=1.2, part='bolt1'); [a.box('enamel', (.040, .0010, .015), (.040, 0, .0215 + s * .0085), k=1, bev=0, tint=RED, part='bolt1') for s in (1,)]; [a.box('enamel', (.040, .014, .0010), (.040, s * .0085, .0215), k=1, bev=0, tint=(.75, .70, .58), part='bolt1') for s in (-1, 1)]
    bead(a, .300, .014, .014); loops(a, -.205, 0, -.040, .024, .036, 6, .003, .0036, 1, TWINE)
def grip_wood(a, tint=(.80, .48, .28)):
    """The handle of rear_handle() cut from wood, with its trigger."""
    sweep(a, 'wood', [(-.0195, 0, -.132), (-.010, 0, -.100), (-.002, 0, -.077), (.0118, 0, -.026)], .0168, 2, 12, 5, tint, flat=1.2, up=(1, 0, 0)); a.box('steel', (.013, .008, .028), (.030, 0, -.046), (0, .25, 0), k=1, bev=.002, tint=1.1); sweep(a, 'steel', [(.034, 0, -.026), (.056, 0, -.058), (.046, 0, -.096), (.010, 0, -.118)], .0034, 1, 7, 5, .7); screws(a, [(-.008, -.100), (.004, -.060)], .0036, .0168)
def gun_pipeShotgun(a):
    """Two water pipes, one inside the other, clamped to a board; a nail for a firing pin."""
    grip_wood(a, (.62, .44, .30)); z = .010; lathe(a, 'steel', [(.0175, .020), (.0185, .022, 2), (.0185, .455, 2), (.0165, .457)], (0, 0, z), XR, 20, tint=(.60, .57, .54), colour=rust_at(12, .06, f=14.)); a.cyl('plastic', .0135, .003, (.456, 0, z), 'X', k=1, seg=14, tint=.05)
    lathe(a, 'steel', [(.0225, -.045), (.0240, -.043, 2), (.0240, .062, 2), (.0225, .064)], (0, 0, z), XR, 20, tint=(.50, .47, .44), colour=rust_at(31, .12, f=14.)); disc(a, 'steel', hexa(.030), .006, .024, (-.052, 0, z), XR, 24, 2, .62); a.cyl('steel', .0036, .034, (-.076, 0, z), 'X', k=1, seg=8, tint=1.3); a.cyl('steel', .0070, .003, (-.093, 0, z), 'X', k=1, seg=10, tint=1.3)
    stock(a, [(-.300, -.014), (-.300, -.098), (-.280, -.100), (-.130, -.044), (-.095, -.026), (-.030, -.020), (.055, -.020), (.110, -.034), (.195, -.034), (.226, -.019), (.290, -.019), (.300, -.016), (.300, -.008), (-.050, -.008), (-.090, -.014)], .036, (.86, .66, .46)); [a.box('wood', (.020, .0372, .003), (.150 + i * .024, 0, -.0335), k=0, bev=.001, tint=.4) for i in range(6)]
    [clamp(a, x, z - .004, .0250) for x in (.105, .285)]; loops(a, .395, 0, z, .0205, .0205, 7, .002, .0030, 1, (.42, .30, .20), .0062); P = [(-.180 + i / 8 * .009, math.cos(i / 8 * 2 * pi) * .021, -.042 + math.sin(i / 8 * 2 * pi) * .030) for i in range(8 * 6)]; sweep(a, 'steel', P, .0016, 0, 4, 1, 1.0); bead(a, .435, .028, .010); a.box('rust', (.040, .0380, .030), (-.262, 0, -.055), k=1, bev=.002, tint=.9)
def gun_pumpShotgun(a):
    """Long single barrel over its tube; the grooved wooden slide is the front handle."""
    grip_wood(a, (.52, .28, .15)); W = (.72, .38, .20); a.box('steel', (.180, .040, .062), (.045, 0, .006), bev=.010, tint=BLUED); a.box('steel', (.066, .0415, .022), (.062, 0, .012), k=1, bev=.003, tint=.25); a.box('steel', (.058, .010, .018), (.062, -.0170, .012), k=1, bev=.003, tint=.95, part='bolt'); a.box('steel', (.080, .026, .010), (.070, 0, -.027), k=1, bev=.002, tint=.75)
    barrel(a, .0128, .130, .560, .024, BLUED); a.cyl('steel', .0120, .370, (.315, 0, -.006), 'X', seg=16, tint=(.46, .47, .50)); a.cyl('steel', .0142, .018, (.505, 0, -.006), 'X', k=1, seg=16, tint=.9); a.box('steel', (.014, .020, .048), (.470, 0, .010), k=1, bev=.004, tint=.6)
    a.blob('wood', (.150, .046, .044), (.215, 0, -.010), sub=3, sq=.72, tint=W, part='fore'); [a.box('wood', (.0055, .0466, .034), (.158 + i * .0145, 0, -.011), k=1 if i % 2 == 0 else 0, bev=.002, tint=.30, part='fore') for i in range(9)]
    stock(a, [(-.044, .030), (-.080, .016), (-.150, .004), (-.310, -.002), (-.312, -.110), (-.300, -.112), (-.180, -.062), (-.090, -.030), (-.044, -.026)], lambda x, y: .036 if x > -.10 else .030 + .010 * min(1, (-.10 - x) / .15), W, butt=(-.316, -.056, .114)); screws(a, [(-.030, .010), (.120, -.012), (-.036, -.014)], .0040, .0205); bead(a, .546, .036, .010)
    a.box('leather', (.090, .044, .030), (-.225, 0, -.034), k=1, bev=.003, tint=.7); [(a.cyl('enamel', .0070, .030, (-.258 + i * .018, -.0245, -.030), k=1, seg=10, tint=RED), a.cyl('steel', .0076, .008, (-.258 + i * .018, -.0245, -.049), k=0, seg=10, tint=BRASS)) for i in range(4)]
def gun_semiAutoPistol(a):
    """Square slide with coarse grooves over a stamped frame; scales of the grip are cut from a tyre."""
    sweep(a, 'steel', [(-.0195, 0, -.128), (-.010, 0, -.100), (-.002, 0, -.077), (.0118, 0, -.022)], .0150, 2, 12, 5, .55, flat=1.35, up=(1, 0, 0)); sweep(a, 'plastic', [(-.017, 0, -.118), (-.009, 0, -.096), (-.002, 0, -.076), (.006, 0, -.040)], .0176, 2, 12, 4, .8, flat=1.02, up=(1, 0, 0)); [a.box('plastic', (.026, .0366, .0022), (-.016 + i * .0042, 0, -.112 + i * .012), (0, .24, 0), k=0, bev=0, tint=.35) for i in range(6)]
    a.box('steel', (.170, .026, .022), (.048, 0, -.004), bev=.004, tint=(.44, .46, .42)); a.box('steel', (.011, .008, .024), (.034, 0, -.032), (0, .25, 0), k=1, bev=.002, tint=1.1); sweep(a, 'steel', [(.030, 0, -.014), (.066, 0, -.018), (.066, 0, -.048), (.030, 0, -.056)], .0036, 1, 7, 5, .6); a.box('steel', (.044, .028, .010), (-.024, 0, -.136), (0, .20, 0), k=1, bev=.002, tint=.5, part='mag')
    a.box('steel', (.205, .031, .034), (.046, 0, .024), bev=.005, tint=(.60, .62, .66), part='slide'); [a.box('steel', (.0035, .0322, .024), (-.044 + i * .0075, 0, .024), (0, .15, 0), k=1 if i % 2 == 0 else 0, bev=0, tint=.30, part='slide') for i in range(6)]; a.box('steel', (.046, .0100, .016), (.062, -.0125, .030), k=1, bev=.001, tint=.25, part='slide'); a.box('steel', (.010, .006, .007), (.138, 0, .044), k=1, bev=.001, tint=.6, part='slide'); a.box('steel', (.008, .020, .008), (-.048, 0, .044), k=1, bev=.001, tint=.6, part='slide'); a.blob('enamel', (.003, .003, .004), (.1325, 0, .0465), k=0, sub=1, sq=0, tint=(.8, .75, .6), part='slide')
    a.cyl('steel', .0092, .016, (.152, 0, .024), 'X', k=1, seg=14, tint=.9); a.cyl('plastic', .0060, .002, (.1602, 0, .024), 'X', k=1, seg=12, tint=.05); a.box('steel', (.010, .010, .016), (-.060, 0, .020), (0, -.5, 0), k=1, bev=.002, tint=.8); screws(a, [(.012, -.006), (.082, -.006)], .0030, .0135); a.box('enamel', (.030, .0010, .010), (.100, -.0160, .016), k=0, bev=0, tint=RED, part='slide')
def magazine(a, x, z0, h, tint=.6, w=.024, d=.052, bend=0., n=6):
    """Sheet box with pressed ribs; `bend` curves it forwards."""
    for i in range(n): t = (i + .5) / n; a.box('steel', (d, w, h / n * 1.12), (x + bend * t * t, 0, z0 - h * t), (0, -bend * 2 * t / h, 0), k=2, bev=.003, tint=tint, part='mag'); a.box('steel', (.006, w + .003, h / n * .9), (x + bend * t * t - .006, 0, z0 - h * t), (0, -bend * 2 * t / h, 0), k=0, bev=.001, tint=tint * 1.3, part='mag')
    a.box('steel', (d + .006, w + .006, .008), (x + bend, 0, z0 - h - .002), (0, -bend * 2 / h, 0), k=1, bev=.002, tint=tint * .8, part='mag')
def gun_semiAutoRifle(a):
    """Milled box, a flat magazine, ventilated wooden forearm and a stock of bent tube with a strap."""
    rear_handle(a, 0, .6); a.box('steel', (.215, .038, .054), (.040, 0, .012), bev=.006, tint=OLIVE); a.box('steel', (.215, .030, .010), (.040, 0, .043), k=1, bev=.003, tint=.55); a.box('steel', (.066, .0395, .018), (.066, 0, .020), k=1, bev=.002, tint=.22); a.box('steel', (.052, .010, .012), (.058, -.0165, .020), k=1, bev=.002, tint=1.0, part='bolt'); a.cyl('steel', .0052, .020, (.080, -.0290, .020), 'Y', k=1, seg=8, tint=.95, part='bolt')
    magazine(a, .092, -.012, .105, .52); a.box('wood', (.170, .043, .030), (.235, 0, -.001), bev=.010, tint=(.80, .46, .26)); [a.box('plastic', (.018, .0438, .007), (.180 + i * .032, 0, .004), k=1, bev=.002, tint=.15) for i in range(4)]; barrel(a, .0100, .140, .570, .018, BLUED); a.cyl('steel', .0065, .150, (.385, 0, .038), 'X', k=1, seg=10, tint=.6); a.box('steel', (.022, .024, .036), (.462, 0, .026), k=1, bev=.004, tint=.55); lathe(a, 'steel', [(.0130, .530), (.0145, .533, 2), (.0145, .580, 2), (.0110, .584)], (0, 0, .018), XR, 14, k=1, tint=.8); [a.box('plastic', (.026, .0296, .0032), (.556, 0, .018 + s * .006), k=0, bev=0, tint=.1) for s in (-1, 1)]
    bead(a, .462, .044, .014); rail(a, -.050, .120, .0500)
    for y in (-.010, .010): a.tube('steel', [(-.062, y, .026), (-.180, y, .012), (-.300, y, .002)], .0052, seg=8, tint=.6); a.tube('steel', [(-.062, y, -.004), (-.200, y, -.070), (-.300, y, -.094)], .0052, seg=8, tint=.6)
    a.box('plastic', (.016, .040, .112), (-.304, 0, -.044), bev=.005, tint=.6); a.box('leather', (.105, .034, .022), (-.200, 0, .012), (0, .10, 0), k=1, bev=.006, tint=(.72, .46, .28)); screws(a, [(-.030, -.002), (.020, -.004), (.130, .000)], .0040, .0195); a.box('enamel', (.040, .0008, .012), (-.020, -.0194, .020), k=0, bev=0, tint=(.75, .70, .56))
def gun_fieldSmg(a):
    """A length of tube with holes for a jacket, a long straight magazine, a stock of bent wire."""
    rear_handle(a, 0, .7); lathe(a, 'steel', [(.0190, -.070), (.0205, -.068, 2), (.0205, .170, 2), (.0190, .172)], (0, 0, .018), XR, 20, tint=(.50, .52, .55), colour=rust_at(17, -.02, f=12.)); disc(a, 'steel', hexa(.024), .004, .014, (-.076, 0, .018), XR, 24, 1, .7); a.box('steel', (.120, .030, .030), (.044, 0, -.010), bev=.004, tint=.52); a.box('steel', (.070, .012, .012), (.070, -.0145, .026), k=1, bev=.002, tint=.20); a.cyl('steel', .0055, .026, (.095, -.0280, .026), 'Y', k=1, seg=8, tint=1.1, part='bolt'); a.box('steel', (.046, .008, .010), (.080, -.0165, .026), k=1, bev=.002, tint=.95, part='bolt')
    magazine(a, .088, -.020, .150, .50, .022, .034, 0., 7); lathe(a, 'steel', [(.0175, .172), (.0175, .345, 2), (.0150, .348)], (0, 0, .018), XR, 18, tint=(.42, .43, .46), cap=False)
    for i in range(5):
        for q in (-.9, 0, .9, pi): a.cyl('plastic', .0062, .0018, (.198 + i * .030, math.sin(q) * .0174, .018 + math.cos(q) * .0174), rot=(-q, 0, 0), k=1 if q == 0 else 0, seg=10, tint=.08)
    barrel(a, .0080, .340, .385, .018, BLUED, 12); a.box('wood', (.130, .040, .030), (.214, 0, -.017), bev=.009, tint=(.66, .42, .26)); [a.box('wood', (.005, .0408, .022), (.168 + i * .018, 0, -.019), k=0, bev=.001, tint=.35) for i in range(6)]
    for s in (-1, 1): sweep(a, 'steel', [(-.060, s * .016, .010), (-.150, s * .017, .004), (-.270, s * .018, -.004), (-.282, s * .018, -.050), (-.270, s * .014, -.082)], .0046, 1, 7, 4, .75)
    sweep(a, 'steel', [(-.270, -.016, -.080), (-.268, 0, -.088), (-.270, .016, -.080)], .0046, 1, 7, 3, .75); sweep(a, 'leather', [(-.272, 0, .002), (-.284, 0, -.040), (-.272, 0, -.080)], .0190, 1, 8, 4, .8, flat=.35, up=(1, 0, 0)); bead(a, .334, .036, .012); a.box('steel', (.010, .018, .014), (-.050, 0, .044), k=1, bev=.002, tint=.6); clamp(a, .168, .018, .0212)
def gun_huntingRifle(a):
    """One long stock of walnut, a slim barrel, a turned bolt and an old spyglass in two rings."""
    grip_wood(a, (.50, .27, .14)); W = (.66, .36, .19); stock(a, [(.400, .000), (.400, -.022), (.385, -.030), (.305, -.030), (.284, -.013), (.226, -.013), (.190, -.032), (.140, -.034), (.056, -.036), (.044, -.014), (-.060, -.013), (-.105, -.024), (-.200, -.074), (-.318, -.120), (-.322, -.010), (-.200, .002), (-.110, .006), (-.050, .014), (.140, .010)], lambda x, y: .040 if x < .16 else .036, W, butt=(-.326, -.064, .118))
    a.cyl('steel', .0165, .190, (.040, 0, .020), 'X', seg=16, tint=(.52, .53, .56)); a.box('steel', (.060, .0170, .016), (.060, -.0100, .026), k=1, bev=.002, tint=.22); barrel(a, .0105, .130, .640, .020, BLUED, 14, 0); lathe(a, 'steel', [(.0135, .130), (.0105, .200)], (0, 0, .020), XR, 14, k=1, tint=.6, cap=False); bead(a, .625, .030, .010)
    a.cyl('steel', .0098, .075, (-.066, 0, .022), 'X', k=1, seg=12, tint=1.15, part='bolt'); sweep(a, 'steel', [(-.052, -.006, .020), (-.054, -.030, .008), (-.058, -.046, -.012)], .0046, 1, 8, 4, 1.15, part='bolt'); a.blob('steel', (.017, .017, .017), (-.059, -.049, -.017), k=1, sub=2, sq=0, tint=1.1, part='bolt')
    z = .060; lathe(a, 'steel', [(.0165, -.090), (.0180, -.088, 2), (.0180, -.060, 2), (.0125, -.045, 2), (.0125, .105, 2), (.0200, .135, 2), (.0200, .175, 2), (.0185, .177)], (0, 0, z), XR, 20, tint=(.62, .50, .30)); [a.cyl('glass', .0165, .002, (x, 0, z), 'X', k=1, seg=16, tint=1.) for x in (-.0905, .1775)]; [a.cyl('plastic', .0150, .001, (x, 0, z), 'X', k=1, seg=16, tint=.12) for x in (-.088, .1755)]; [(ring(a, 'steel', .0138, (x, 0, z), .0030, 18, 6, 1, .5, XR), a.box('steel', (.014, .016, .026), (x, 0, z - .022), k=1, bev=.002, tint=.5)) for x in (-.010, .078)]; a.cyl('steel', .0070, .012, (.034, 0, z + .016), k=1, seg=12, tint=.8)
    a.box('steel', (.066, .024, .004), (.092, 0, -.0355), k=1, bev=.001, tint=.6); screws(a, [(.110, -.012), (-.020, -.008)], .0040, .0205); loops(a, .330, 0, -.008, .021, .024, 8, .002, .0030, 1, (.46, .34, .22), .0062); [ring(a, 'steel', .0090, (x, 0, zz), .0018, 14, 5, 0, 1., SIDE) for x, zz in ((.360, -.040), (-.270, -.112))]
def gun_assaultRifle(a):
    """Folded sheet welded round a pipe: a curved magazine, a gas tube above the barrel, a scorched wooden forearm, hazard yellow left on the steel."""
    grip_wood(a, (.48, .27, .16)); a.box('steel', (.250, .038, .048), (.040, 0, .006), bev=.004, tint=(.46, .42, .38)); a.box('rust', (.110, .0388, .030), (-.020, 0, .002), k=1, bev=.002, tint=.85); lathe(a, 'steel', [(.0190, -.080), (.0190, .150)], (0, 0, .026), XR, 14, tint=(.44, .42, .40), colour=rust_at(23, .02, f=14.), shape=lambda p: V((p.x, p.y, p.z))); a.box('steel', (.070, .012, .014), (.070, -.0165, .024), k=1, bev=.002, tint=.20); a.box('steel', (.046, .009, .009), (.070, -.0185, .024), k=1, bev=.002, tint=1.05, part='bolt'); a.cyl('steel', .0050, .024, (.092, -.0290, .024), 'Y', k=1, seg=8, tint=1.1, part='bolt')
    magazine(a, .098, -.014, .150, .46, .025, .050, .050, 7); a.box('enamel', (.060, .0008, .016), (-.040, -.0198, .012), k=1, bev=0, tint=YELLOW); [a.box('enamel', (.008, .0006, .016), (-.060 + i * .018, -.0203, .012), (0, .5, 0), k=0, bev=0, tint=INK) for i in range(3)]
    a.box('wood', (.150, .043, .022), (.232, 0, -.005), bev=.009, tint=(.70, .36, .18)); a.box('wood', (.120, .034, .020), (.232, 0, .040), k=1, bev=.007, tint=(.66, .34, .17)); [a.cyl('plastic', .0050, .0438, (.185 + i * .032, 0, -.008), 'Y', k=1, seg=10, tint=.10) for i in range(4)]; barrel(a, .0108, .150, .540, .014, BLUED, 14); a.cyl('steel', .0078, .200, (.300, 0, .038), 'X', k=1, seg=10, tint=.62); a.box('steel', (.024, .024, .040), (.405, 0, .026), k=1, bev=.004, tint=.5); a.box('steel', (.014, .010, .030), (.492, 0, .038), k=1, bev=.002, tint=.55); ring(a, 'steel', .0090, (.492, 0, .056), .0022, 14, 5, 0, .7, XR)
    lathe(a, 'steel', [(.0140, .525), (.0140, .568, 2), (.0110, .572)], (0, 0, .014), XR, 12, k=1, tint=.75); stock(a, [(-.080, .028), (-.080, -.016), (-.150, -.028), (-.300, -.094), (-.312, -.092), (-.312, .012), (-.180, .022)], lambda x, y: .034 if x > -.2 else .038, (.72, .38, .19), butt=(-.316, -.040, .106)); clamp(a, -.110, .004, .0275); rail(a, -.060, .110, .0470); screws(a, [(.120, -.004), (-.070, -.008), (.030, -.010)], .0042, .0195)
    [a.box('steel', (.004, .0396, .036), (x, 0, .004), k=0, bev=.001, tint=.9) for x in (.140, -.082)]

# ------------------------------------------------------------------ parts of weapons; the origin is where they sit on the gun
def part_holosight(a):
    a.box('steel', (.062, .026, .012), (0, 0, .007), bev=.003, tint=.45); a.box('steel', (.030, .024, .012), (-.014, 0, .018), k=1, bev=.003, tint=(.44, .46, .42)); [a.box('steel', (.024, .004, .036), (.016, s * .0150, .030), k=2, bev=.002, tint=.5) for s in (-1, 1)]; a.box('steel', (.024, .034, .004), (.016, 0, .049), bev=.002, tint=.5); a.box('glass', (.0014, .026, .032), (.018, 0, .031), k=1, bev=0, tint=1.); a.cyl('steel', .0050, .006, (-.006, -.0145, .010), 'Y', k=1, seg=10, tint=1.); a.box('enamel', (.012, .012, .0012), (-.018, 0, .0246), k=0, bev=0, tint=RED); [a.cyl('steel', .0028, .034, (x, 0, .004), 'Y', k=0, seg=8, tint=1.1) for x in (-.020, .020)]
def part_silencer(a):
    lathe(a, 'steel', [(.0140, -.012), (.0160, -.010, 2), (.0160, .006, 2), (.0190, .010, 2), (.0190, .142, 2), (.0165, .148, 2), (.0070, .148)], (0, 0, 0), XR, 20, tint=(.36, .36, .38), colour=rust_at(9, -.03, f=16.)); a.cyl('plastic', .0062, .002, (.1486, 0, 0), 'X', k=1, seg=12, tint=.04); [ring(a, 'steel', .0191, (x, 0, 0), .0014, 20, 5, 1, .8, XR) for x in (.024, .128)]; P = [(.050 + i / 9 * .0075, math.cos(i / 9 * 2 * pi) * .0196, math.sin(i / 9 * 2 * pi) * .0196) for i in range(9 * 7)]; sweep(a, 'canvas', P, .0036, 0, 5, 1, (.30, .28, .22), flat=.6); a.cyl('canvas', .0205, .056, (.076, 0, 0), 'X', k=1, seg=14, tint=(.30, .28, .22)) if a.lod == 1 else None
def part_weaponFlashlight(a):
    lathe(a, 'enamel', [(.0105, -.048), (.0125, -.046, 2), (.0125, .012, 2), (.0175, .026, 2), (.0175, .046, 2), (.0160, .047)], (0, 0, -.018), XR, 18, tint=(.14, .15, .13)); a.cyl('glass', .0150, .002, (.0465, 0, -.018), 'X', k=1, seg=16, tint=1.); a.cyl('enamel', .0145, .001, (.0445, 0, -.018), 'X', k=1, seg=16, tint=(.95, .92, .78)); a.box('steel', (.024, .012, .010), (-.012, 0, -.003), k=2, bev=.002, tint=.7); ring(a, 'steel', .0132, (-.012, 0, -.018), .0026, 18, 5, 1, .8, XR); a.cyl('enamel', .0045, .003, (-.049, 0, -.018), 'X', k=0, seg=10, tint=RED); [ring(a, 'enamel', .0126, (-.040 + i * .006, 0, -.018), .0009, 16, 4, 0, (.3, .3, .27), XR) for i in range(4)]

# ------------------------------------------------------------------ rounds and frames
def it_rifleAmmo(a):
    """Seven long brass rounds with copper points: a clip of five and two loose."""
    [cartridge(a, (-.026 + i * .0130, .012, .0022), (0, 0, i)) for i in range(5)]; a.box('steel', (.066, .0145, .0030), (0, .012, .0020), k=1, bev=.001, tint=.8); a.box('steel', (.066, .0020, .0100), (0, .0190, .0050), k=1, bev=.0005, tint=.8); a.box('steel', (.066, .0020, .0100), (0, .0050, .0050), k=1, bev=.0005, tint=.8); cartridge(a, (-.034, -.010, .0062), (pi / 2, 0, 1.30)); cartridge(a, (.040, -.004, .0062), (pi / 2, 0, -.70), k=1)
def frame(a, box, tint, extra):
    a.box('wood', (.250, .120, .012), (.0, 0, .006), bev=.003, tint=(1.0, .78, .55)); [a.box('wood', (.014, .122, .010), (x, 0, -.004), k=1, bev=.002, tint=.7) for x in (-.095, .095)]; z = .0135; L, h = box
    solid(a, 'steel', [(-L / 2, -h / 2), (L / 2, -h / 2), (L / 2, h / 2), (L / 6, h / 2), (L / 6, h * .22), (-L / 6, h * .22), (-L / 6, h / 2), (-L / 2, h / 2)], lambda x, y: .026, (0, .012, z + .013), (0, 0, .04), n=1, grid=.03, tint=tint); [a.cyl('plastic', .0045, .0266, (x, .012 - h * .2, z + .013), k=0, seg=10, tint=.1) for x in (-L * .36, 0, L * .36)]; extra(a, z)
    spring = [(-.060 + i / 9 * .0072, -.043 + math.cos(i / 9 * 2 * pi) * .0062, z + .0072 + math.sin(i / 9 * 2 * pi) * .0062) for i in range(9 * 12)]; sweep(a, 'steel', spring, .0013, 0, 5, 1, 1.1); a.cyl('steel', .0062, .086, (-.017, -.043, z + .0070), 'X', k=1, seg=10, tint=.9) if a.lod == 1 else None; [nut(a, (.060 + i * .021, -.044, z + .004), (0, 0, i), .0075, 1.1, 0) for i in range(2)]
def it_semiAutoBody(a): frame(a, (.200, .052), OLIVE, lambda a, z: (a.box('steel', (.060, .012, .014), (.010, .046, z + .007), (0, 0, .1), k=1, bev=.002, tint=1.1), a.cyl('steel', .0050, .022, (.036, .044, z + .010), 'Y', k=0, seg=8, tint=1.1), a.box('steel', (.044, .016, .010), (-.070, .046, z + .005), (0, 0, -.2), k=1, bev=.002, tint=.7)))
def it_smgBody(a): frame(a, (.150, .040), (.48, .50, .54), lambda a, z: (lathe(a, 'steel', [(.0150, -.090), (.0165, -.088, 2), (.0165, .088, 2), (.0150, .090)], (.010, .044, z + .0165), XR, 18, k=2, tint=(.55, .57, .60)), a.box('plastic', (.052, .010, .004), (.016, .040, z + .032), k=1, bev=.001, tint=.15)))
def it_rifleBody(a): frame(a, (.220, .056), (.50, .44, .38), lambda a, z: (a.box('rust', (.074, .046, .003), (-.060, .010, z + .0275), (0, 0, .04), k=1, bev=.001, tint=.9), a.cyl('steel', .0072, .110, (.036, .048, z + .0074), 'X', k=1, seg=12, tint=.95), a.box('steel', (.050, .014, .013), (-.062, .048, z + .0065), k=1, bev=.002, tint=1.15), a.box('enamel', (.050, .012, .001), (.066, .000, z + .0268), (0, 0, .04), k=1, bev=0, tint=YELLOW)))

# ------------------------------------------------------------------ armour (front = -Y)
def it_coffeeCanHelmet(a):
    """Two tins cut open and riveted into a helmet: a slot to look through, a rag for a lining, half of an old label."""
    LABEL = (.50, .13, .07); body = lambda p: V((p.x * .96, p.y * 1.10, p.z)); slit = lambda p: p.y < -.05 and abs(p.z - .150) < .012 and abs(p.x) < .075
    lathe(a, 'steel', [(.112, 0), (.116, .003, 3), (.112, .008, 2), (.112, .060, 2), (.1145, .064, 2), (.112, .068, 2), (.112, .196, 2), (.1145, .200, 2), (.112, .204, 2), (.110, .222, 2), (.104, .228, 3), (.100, .222, 2), (.020, .221, 2), (0, .221)], (0, 0, 0), (0, 0, 0), 40, tint=(.78, .78, .76), cap=False, shape=body, colour=rust_at(14, .02, f=13.))
    for w0, w1, z0, z1, c in ((-2.75, -.95, .072, .190, LABEL), (-2.75, -.95, .118, .132, (.80, .72, .50)),):
        n = 14; R = .1132 if c is LABEL else .1137; vs = [(math.sin(w0 + (w1 - w0) * i / n) * R * .96, -math.cos(w0 + (w1 - w0) * i / n) * R * 1.10, z) for i in range(n + 1) for z in (z0 + .004 * math.sin(i * 1.7), z1 - .006 * abs(math.sin(i * 2.3)))]; skin(a, 'enamel', vs, [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(n)], lambda p, k: (p.x + p.y, p.z), tint=c, fix=False) if a.lod < 2 else None
    arc = lambda x, r=.1125: (x * .96, -math.sqrt(max(0, 1 - (x / r) ** 2)) * r * 1.10)
    for s in (-1, 1):
        P = [(*arc(s * (.014 + .062 * i / 6), .1140), .150) for i in range(7)]; sweep(a, 'plastic', P, .0110, 1, 8, 2, .05, flat=.35, up=(0, -1, 0)); [sweep(a, 'steel', [(p[0], p[1] - .0015, p[2] + q * .0125) for p in P], .0024, 1, 6, 2, 1.15) for q in (-1, 1)]
    P = [(*arc(0, .1140), z) for z in (.030, .080, .128)]; a.box('steel', (.026, .006, .112), (0, -.1265, .074), k=1, bev=.002, tint=.62); [a.blob('steel', (.009, .006, .009), (x, -.1300, z), k=0, sub=1, sq=0, tint=1.2) for x in (-.007, .007) for z in (.028, .072, .118)]; [a.cyl('plastic', .0040, .003, (x * .96, arc(x, .113)[1], .062 + j * .014), 'Y', k=0, seg=8, tint=.05) for x in (-.062, -.046, .046, .062) for j in range(3)]
    for s in (-1, 1): a.box('steel', (.006, .030, .150), (s * .1090, .004, .100), k=1, bev=.002, tint=.55); [a.blob('steel', (.006, .010, .010), (s * .1130, .004, z), k=0, sub=1, sq=0, tint=1.2) for z in (.036, .070, .130, .164)]; sweep(a, 'leather', [(s * .104, .020, .012), (s * .100, -.010, -.030), (s * .070, -.050, -.046), (s * .020, -.066, -.050)], .0070, 1, 5, 5, (.62, .40, .24), flat=.3, up=(s, 0, 0))
    sweep(a, 'canvas', [(math.cos(t) * .103, math.sin(t) * .118, .006 + .003 * math.sin(t * 5)) for t in [i / 14 * 2 * pi for i in range(14)]], .0100, 1, 7, 3, (.52, .44, .30), closed=True, noi=.3); a.cyl('plastic', .100, .002, (0, 0, .010), k=1, seg=24, tint=.10)
def it_roadsignKilt(a):
    """Cut traffic signs hung from a wide belt, each on two rings; no letters, only rests of arrows and stripes."""
    A, B, H = .150, .112, .330; sweep(a, 'leather', [(math.cos(t) * A, math.sin(t) * B, H) for t in [i / 16 * 2 * pi for i in range(16)]], .0260, 2, 8, 3, (.66, .42, .25), closed=True, flat=.26, up=(1, 0, 0)); a.box('steel', (.048, .010, .056), (0, -B - .010, H), bev=.003, tint=BRASS); a.box('leather', (.026, .0125, .034), (0, -B - .011, H), k=1, bev=.002, tint=.5)
    S = [((.70, .47, .05), INK, 0), ((.60, .07, .045), WHITE, 1), ((.72, .71, .66), RED, 2), ((.06, .17, .34), WHITE, 3), ((.70, .47, .05), INK, 1), ((.06, .26, .15), WHITE, 0), ((.72, .71, .66), INK, 3), ((.60, .07, .045), WHITE, 2)]
    for i, (c, m, kind) in enumerate(S):
        t = -pi / 2 + (i + .5) / 8 * 2 * pi; n = V((math.cos(t) * B, math.sin(t) * A, 0)).normalized(); at = V((math.cos(t) * (A + .012), math.sin(t) * (B + .012), 0)); yaw = math.atan2(n.y, n.x) + pi / 2; w = (.128, .118)[i % 2]; h = (.225, .200, .235, .210)[i % 4]; tilt = -.10; E = (Euler((0, 0, yaw)).to_matrix() @ Euler((pi / 2 + tilt, 0, 0)).to_matrix()); e = E.to_euler(); o = at + V((0, 0, H - .040)) + n * .004; P = lambda x, y, z: o + E @ V((x, y, z))
        bend_ = lambda x, y, w=w: -.010 * (x / w * 2) ** 2
        shape = [(-w / 2, 0), (w / 2, -.004), (w / 2 - .006, -h * .72), (w / 2 - .030, -h), (-w / 2 + .012, -h + .010), (-w / 2, -h * .60)]; solid(a, 'enamel', shape, lambda x, y: .0036, o, e, 2, n=1, grid=.030, tint=c, colour=rust_at(i + 40, -.04, (1, 1, 1), (.45, .28, .16), 15.), mid=bend_)
        if kind == 0: [solid(a, 'enamel', [(x - .010, -h * .25), (x + .010, -h * .25), (x + .034, -h * .62), (x + .014, -h * .62)], lambda x_, y_: .0006, P(0, 0, .0022), e, 1, n=1, grid=.014, tint=m, mid=bend_) for x in (-.030, .010)]
        elif kind == 1: solid(a, 'enamel', [(-w * .40, -h * .36), (w * .40, -h * .36), (w * .40, -h * .54), (-w * .40, -h * .54)], lambda x_, y_: .0006, P(0, 0, .0022), e, 1, n=1, grid=.014, tint=m, mid=bend_)
        elif kind == 2: solid(a, 'enamel', [(0, -h * .18), (.036, -h * .44), (.013, -h * .44), (.013, -h * .78), (-.013, -h * .78), (-.013, -h * .44), (-.036, -h * .44)], lambda x_, y_: .0006, P(0, 0, .0022), e, 1, n=1, grid=.014, tint=m, mid=bend_)
        else: [ring(a, 'enamel', r, P(0, -h * .45, .0022), .0024, 22, 4, 1, m, e) for r in (.034,)]
        [ring(a, 'steel', .0095, P(s * w * .32, .006, .001), .0022, 14, 5, 1, 1.0, (E @ Euler((0, pi / 2, 0)).to_matrix()).to_euler()) for s in (-1, 1)]; [a.blob('steel', (.009, .009, .005), P(s * w * .32, -.020, .003), e, k=0, sub=1, sq=0, tint=1.2) for s in (-1, 1)]
    lathe(a, 'canvas', [(1.0, .150), (.97, .310)], (0, 0, 0), (0, 0, 0), 26, k=1, tint=(.20, .19, .16), cap=False, shape=lambda p: V((p.x * (A - .004), p.y * (B - .004), p.z)))
def it_metalFacemask(a):
    """One plate beaten over a log into a face: two slots, a ridge for the nose, riveted cheeks, straps behind."""
    A, B = .098, .108; D = (.56, .57, .60); O = both([(0, .238), (.060, .232), (.096, .200), (.108, .140), (.100, .078), (.066, .022), (.030, .002), (0, 0)])
    slab(a, 'steel', O, .009, A, B, 1, .006, D, rust_at(27, -.02, (1, 1, 1), (.9, .52, .32), 11), grid=.013)
    for s in (-1, 1):
        E = [(s * x, y) for x, y in ((.018, .150), (.064, .156), (.070, .142), (.060, .133), (.022, .134))]; slab(a, 'plastic', E, .002, A, B, 1, .0152, .04, k=1, grid=.02); P = [torso(A, B, 1)(V((x, y, .0175))) for x, y in E]; sweep(a, 'steel', P, .0030, 1, 6, 3, 1.05, closed=True); slab(a, 'steel', [(s * x, y) for x, y in ((.030, .030), (.074, .056), (.092, .090), (.094, .118), (.052, .108), (.030, .076))], .006, A, B, 1, .0150, (.46, .45, .44), rust_at(60 + s, .02), grid=.022, bolts=[(s * .040, .046), (s * .080, .086), (s * .058, .100)])
        sweep(a, 'steel', [torso(A, B, 1)(V((s * x, y, .0165))) for x, y in ((.008, .172), (.036, .182), (.074, .176))], .0060, 1, 7, 4, .85); [a.cyl('plastic', .0034, .004, torso(A, B, 1)(V((s * (.008 + .013 * i), .052 - .004 * i, .0160))), 'Y', k=0, seg=8, tint=.04) for i in range(2)]
        for z in (.165, .070): sweep(a, 'leather', [(s * .096, -.028, z), (s * .110, .030, z + .004), (s * .082, .092, z + .006), (0, .118, z + .008)], .0110, 1, 6, 6, (.58, .37, .22), flat=.28, up=(0, 0, 1)); a.box('steel', (.008, .022, .026), (s * .1080, -.012, z), (0, 0, s * .15), k=1, bev=.002, tint=BRASS)
    solid(a, 'steel', [(-.012, .066), (.012, .066), (.016, .080), (.007, .150), (-.007, .150), (-.016, .080)], lambda x, y: .012 + .018 * max(0, 1 - abs(x) / .014) * (1 - (y - .066) / .10), (0, -B - .012, 0), SIDE, 1, n=1, grid=.007, tint=(.60, .61, .64)); slab(a, 'enamel', [(-.090, .196), (-.066, .222), (-.030, .232), (-.050, .205), (-.084, .172)], .0012, A, B, 1, .0152, RED, k=1, grid=.02)
    slab(a, 'canvas', [(x * .93, y * .96 + .004) for x, y in O], .008, A, B, 1, -.006, (.40, .34, .24), k=1, grid=.03)
def it_hazmatSuit(a):
    """Folded out on the ground: a yellow rubber suit in one piece with its hood, a wide visor, two filters, taped cuffs, boots and gloves."""
    C = (.70, .52, .06); D = (.52, .37, .04); O = both([(0, .335), (.052, .328), (.072, .290), (.070, .245), (.110, .228), (.190, .175), (.262, .092), (.236, .060), (.160, .118), (.128, .128), (.124, .020), (.132, -.120), (.128, -.300), (.044, -.304), (.034, -.150), (.010, -.040), (0, -.030)])
    pelt(a, 'enamel', O, .030, soft=.030, wr=.014, wf=9, grid=.021, n=3, tint=C, seed=11); a.blob('enamel', (.150, .125, .062), (0, .282, .034), sub=3, sq=.45, tint=C)
    pelt(a, 'enamel', both([(0, .322), (.040, .316), (.052, .288), (.044, .262), (0, .256)]), .008, (0, 0, .062), k=2, soft=.004, n=3, grid=.02, tint=(.05, .09, .10)); sweep(a, 'plastic', [(x, y, .066) for x, y in both([(0, .326), (.044, .319), (.057, .288), (.047, .257), (0, .250)])], .0062, 1, 7, 3, .35, closed=True); a.blob('enamel', (.040, .010, .002), (-.012, .304, .0712), (0, 0, .15), k=0, sub=2, sq=0, tint=(.50, .60, .60))
    for s in (-1, 1): lathe(a, 'steel', [(.0165, 0), (.0190, .004, 2), (.0190, .020, 3), (.0160, .024, 3), (.0060, .024)], (s * .032, .232, .052), (.25, s * .35, 0), 18, k=1, tint=(.60, .62, .58)); [a.cyl('plastic', .0022, .001, (s * (.032 + .008) + math.cos(j) * .009, .226 + math.sin(j) * .009, .0765), rot=(.25, s * .35, 0), k=0, seg=6, tint=.1) for j in range(6)]
    a.box('steel', (.010, .240, .004), (0, .100, .047), k=1, bev=.001, tint=.9); a.box('plastic', (.026, .250, .003), (0, .100, .044), k=1, bev=.001, tint=.30); a.box('steel', (.010, .014, .005), (.002, .205, .050), k=0, bev=.001, tint=BRASS); a.box('leather', (.252, .024, .008), (0, .006, .046), k=1, bev=.002, tint=.45); a.box('steel', (.030, .030, .010), (0, .006, .050), k=1, bev=.002, tint=.9)
    for s in (-1, 1):
        a.blob('plastic', (.052, .078, .034), (s * .262, .058, .024), (0, 0, s * .72), k=2, sub=3, sq=.4, tint=.42); sweep(a, 'canvas', [(s * .222, .066, .040), (s * .248, .098, .040)], .0120, 1, 6, 2, (.42, .42, .40), flat=.3, up=(0, 0, 1)); a.blob('plastic', (.086, .100, .046), (s * .086, -.330, .026), k=2, sub=3, sq=.45, tint=.42); a.box('canvas', (.092, .020, .006), (s * .086, -.276, .040), k=1, bev=.002, tint=(.42, .42, .40)); a.box('plastic', (.088, .012, .048), (s * .086, -.382, .026), k=1, bev=.004, tint=.25)
        pelt(a, 'enamel', [(s * .040, .070), (s * .104, .070), (s * .100, .122), (s * .044, .122)], .008, (0, 0, .042), k=1, soft=.006, n=2, grid=.02, tint=D)
    [solid(a, 'enamel', [(math.cos(q + w) * r, math.sin(q + w) * r) for w, r in ((-.42, .008), (-.42, .021), (0, .023), (.42, .021), (.42, .008))], lambda x, y: .0012, (.072, .098, .0515), (0, 0, 0), 1, n=1, grid=.05, tint=INK) for q in (pi / 2, pi / 2 + 2.094, pi / 2 + 4.189)]; a.cyl('enamel', .0045, .0012, (.072, .098, .0515), k=1, seg=12, tint=INK)

# ------------------------------------------------------------------ output
GUNS = [k[4:] for k in list(globals()) if k.startswith('gun_')]; PARTS = [k[5:] for k in list(globals()) if k.startswith('part_')]; THINGS = ['rifleAmmo', 'semiAutoBody', 'smgBody', 'rifleBody', 'coffeeCanHelmet', 'roadsignKilt', 'metalFacemask', 'hazmatSuit']
def on_side(a):
    M = Matrix.Rotation(-pi / 2, 4, 'X')
    for bm in a.g.values(): [setattr(v, 'co', M @ v.co) for v in bm.verts]
def grow(a, s):
    for bm in a.g.values(): [setattr(v, 'co', v.co * s) for v in bm.verts]
def build(n, lod, seed, lying):
    a = Asset(n, lod, seed)
    if n in GUNS:
        globals()['gun_' + n](a)
        if n == 'crossbow': [a.g.pop(k).free() for k in list(a.g) if k[1] in ('drawn', 'bolt1')]
        if lying: on_side(a)
        # one mesh a surface: nothing moves on the ground
        for (slot, part) in [k for k in a.g if k[1]]:
            src = a.g.pop((slot, part)); me = bpy.data.meshes.new('t'); src.to_mesh(me); src.free(); base = a.g.get((slot, ''))
            if base is None: base = a.g[(slot, '')] = bmesh.new(); base.loops.layers.uv.new('UVMap'); base.loops.layers.float_color.new('Col')
            base.from_mesh(me); bpy.data.meshes.remove(me)
    elif n in PARTS: globals()['part_' + n](a); grow(a, 1.35)
    else: globals()['it_' + n](a)
    ground(a); a.finish()
def write(name, only, lying):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, n in enumerate(GUNS + PARTS + THINGS):
        if only and n not in only: continue
        for lod in range(3 if lying else 1): build(n, lod, 2300 + i, lying)
    save(name)
def write_hands(name, only):
    """Guns and their parts in the space of the socket of the right hand, on the grips of the shotgun (the pistol: of the revolver, which has the same frame)."""
    sys.argv = sys.argv[:sys.argv.index('--') + 1] + [OUT]; path = os.path.join(HEREW, 'build_grips.py'); N = {'__file__': path, '__name__': 'grips'}; exec(compile(open(path).read().split("make('quarryMaul'")[0], 'build_grips', 'exec'), N); B_, U_ = N['B'], N['U']; M = Matrix.Translation(N['O']) @ N['AX'](B_, U_.cross(B_), U_); T = N['AX'](B_, U_.cross(B_), U_); before = set(bpy.data.objects); REPORT.clear()
    for i, n in enumerate(GUNS + PARTS):
        if only and n not in only: continue
        was = set(bpy.data.objects); a = Asset(n, 0, 2300 + i); globals()[('gun_' if n in GUNS else 'part_') + n](a)
        for (slot, _), bm in a.g.items():
            uv, d = bm.loops.layers.uv['UVMap'], DENSITY.get(slot, 1.)
            if d != 1:
                for f in bm.faces:
                    for l in f.loops: l[uv].uv *= d
        a.finish()
        for o in [o for o in bpy.data.objects if o not in was]: slot, *part = o.name.split('.')[0].split('__')[2:]; o.data.transform(M if n in GUNS else T); o.name = o.data.name = '__'.join([n if n in GUNS else 'mount_' + n, slot, *part])
    [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o in before]; save(name, False); json.dump({'origin': [round(v, 5) for v in N['O']], 'bore': [round(v, 5) for v in B_], 'up': [round(v, 5) for v in U_]}, open(os.path.join(OUT, name + '-frame.json'), 'w'))
for g in (argv[1] if len(argv) > 1 else 'weapons_v21,icons,held_weapons_v21').split(','):
    ONLY = argv[2].split(',') if len(argv) > 2 and argv[2] else None
    if g == 'weapons_v21': write(g, ONLY, True)
    elif g == 'icons': write(g, ONLY, False)
    elif g == 'held_weapons_v21': write_hands(g, ONLY)
