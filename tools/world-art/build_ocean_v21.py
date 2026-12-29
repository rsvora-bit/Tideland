# Tideland world art (v0.21, stage Q): fittings of the oil rigs and of the underwater laboratories. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_ocean_v21.py -- <outDir> rig_props_v21,lab_props_v21 [<name>,...]
# Helpers, node names and surfaces are those of build_items_v21.py, which is only read. Front = Blender -Y = glTF +Z. Wall pieces have their back at y 0, hanging ones their top at z 0.
import os, sys
HERQ = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERQ
exec(compile(open(os.path.join(HERQ, 'build_items_v21.py')).read().replace('HERE21 = os.path.dirname(os.path.abspath(__file__))', 'HERE21 = HERQ').split('\nfor g in (argv[1]')[0], 'build_items_v21', 'exec'))
NAVY, SAFE, RUSTRED, GREY, DARK, PALE = (.13, .20, .25), (.70, .46, .05), (.42, .10, .05), (.34, .37, .37), (.11, .12, .12), (.62, .64, .60)

def flange(a, at, rot, r, k=2, tint=.62):
    """Two plates with a gasket and their bolts, on a pipe of radius r along local Z."""
    M = Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(); lathe(a, 'steel', [(r * 1.0, -.034), (r * 1.62, -.032, 2), (r * 1.62, -.006, 2), (r * 1.50, -.004), (r * 1.50, .004), (r * 1.62, .006, 2), (r * 1.62, .032, 2), (r * 1.0, .034)], at, rot, 22, k=k, tint=tint, cap=False)
    n = 8
    for i in range(n):
        t = i * 2 * pi / n; a.cyl('steel', r * .13, .092, tuple(M @ V((math.cos(t) * r * 1.32, math.sin(t) * r * 1.32, 0))), k=1 if i % 2 == 0 else 0, seg=6, tint=tint * 1.25, rot=rot)
def wheel_(a, at, rot, R, tint=RUSTRED, k=2):
    M = Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(); ring(a, 'enamel', R, at, R * .10, 24, 8, k, tint, rot)
    for i in range(5): t = i * 2 * pi / 5; sweep(a, 'enamel', [M @ V((0, 0, -.012)), M @ V((math.cos(t) * R * .5, math.sin(t) * R * .5, -.016)), M @ V((math.cos(t) * R, math.sin(t) * R, 0))], R * .062, 1, 6, 4, tint)
    a.cyl('steel', R * .17, .034, tuple(M @ V((0, 0, -.008))), k=1, seg=10, tint=.8, rot=rot)
def plate(a, x, z, w, h, tint=SAFE, y=-.001, k=1): a.box('enamel', (w, .003, h), (x, y, z), k=k, bev=0, tint=tint)
def warn(a, x, y, z, s=.10): solid(a, 'enamel', [(-s * .58, 0), (s * .58, 0), (0, s)], lambda q, r: .004, (x, y, z), (pi / 2, 0, 0), k=1, grid=.05, n=1, tint=SAFE); a.box('plastic', (s * .10, .003, s * .42), (x, y - .004, z + s * .42), k=0, bev=0, tint=.2)

# ------------------------------------------------------------------ oil rigs
def rg_pipeElbow(a):
    """A riser that turns away from its leg: 0.17 m pipe, two flanges, a saddle with a clamp."""
    r = .17; P = [(0, 0, -.95), (0, 0, .05)] + [(.42 - .42 * math.cos(t), 0, .05 + .42 * math.sin(t)) for t in [i * pi / 12 for i in range(1, 7)]] + [(.95, 0, .47)]
    sweep(a, 'enamel', P, r, 2, 18, 14, NAVY); flange(a, (0, 0, -.62), (0, 0, 0), r); flange(a, (.72, 0, .47), (0, pi / 2, 0), r)
    ring(a, 'steel', r + .012, (0, 0, -.25), .018, 22, 6, 1, .6); a.box('steel', (.10, .30, .10), (0, .24, -.25), k=1, bev=.008, tint=.5); sweep(a, 'rust', [(.02, -.171, -.62), (.03, -.174, -.80), (.02, -.172, -.94)], .010, 0, 5, 3, (1.1, .8, .6))
def rg_valve(a):
    """Gate valve in a run of pipe along X, wheel to the front."""
    r = .12; a.cyl('enamel', r, 1.0, (0, 0, 0), 'X', seg=18, tint=NAVY); [flange(a, (s * .24, 0, 0), (0, pi / 2, 0), r) for s in (-1, 1)]
    lathe(a, 'enamel', [(.10, -.20), (.18, -.17, 3), (.21, -.05, 3), (.21, .05, 3), (.18, .16, 3), (.12, .20)], (0, 0, 0), (0, 0, 0), 20, tint=RUSTRED); lathe(a, 'enamel', [(.13, 0), (.13, .035, 2), (.085, .06, 2), (.060, .20, 2), (.075, .22, 2), (.045, .25, 2)], (0, -.14, 0), (pi / 2, 0, 0), 18, tint=RUSTRED)
    a.cyl('steel', .020, .20, (0, -.45, 0), 'Y', k=1, seg=10, tint=1.1); wheel_(a, (0, -.48, 0), (pi / 2, 0, 0), .20); [a.cyl('steel', .014, .03, (math.cos(t) * .105, -.165, math.sin(t) * .105), 'Y', k=0, seg=6, tint=.9) for t in [i * pi / 3 for i in range(6)]]
def rg_flange(a): flange(a, (0, 0, 0), (0, 0, 0), .10)
def rg_fender(a):
    """A tyre of a lorry on two chains, green from the sea below."""
    tyre(a, (0, -.17, -.78), (pi / 2, 0, 0), .46, .155); [chain(a, [(s * .10, -.05, 0), (s * .13, -.14, -.20), (s * .15, -.17, -.42)], .030, .0085, .55, 1) for s in (-1, 1)]; [a.box('steel', (.09, .05, .10), (s * .10, -.02, .0), k=1, bev=.008, tint=.5) for s in (-1, 1)]
def rg_bollard(a):
    """Twin mooring posts on one plate with a turn of rope."""
    a.box('steel', (.98, .42, .035), (0, 0, .018), bev=.008, tint=.45); [a.cyl('steel', .022, .03, (sx * .43, sy * .155, .048), k=0, seg=6, tint=.85) for sx in (-1, 1) for sy in (-1, 1)]
    for s in (-1, 1): lathe(a, 'enamel', [(.150, .035), (.118, .060, 2), (.112, .34, 3), (.165, .37, 3), (.168, .41, 3), (.12, .44, 2), (0, .445)], (s * .27, 0, 0), (0, 0, 0), 22, tint=SAFE if s < 0 else (.62, .41, .05))
    for j in range(3): z = .16 + j * .042; rope(a, [(-.27 + math.cos(t) * .135, math.sin(t) * .135, z + .01 * math.sin(t * 2)) for t in [i / 16 * 2 * pi for i in range(16)]], .019, 1 if j < 2 else 0, (.50, .44, .32), n=2, twist=.09, closed=True)
    rope(a, [(-.16, -.09, .20), (0, -.13, .14), (.16, .10, .20), (.36, .10, .18), (.40, -.03, .16), (.30, -.13, .14), (.10, -.20, .06), (-.10, -.30, .02), (-.36, -.34, .02)], .019, 1, (.50, .44, .32), n=5, twist=.09)
def rg_junctionBox(a):
    """Distribution box with two doors, conduits above, a lamp and a warning."""
    a.box('enamel', (.82, .24, 1.04), (0, -.125, .0), bev=.012, tint=GREY); [a.box('enamel', (.385, .018, .96), (s * .198, -.253, 0), k=2, bev=.006, tint=tuple(c * 1.15 for c in GREY)) for s in (-1, 1)]; a.box('steel', (.90, .30, .025), (0, -.14, .535), k=1, bev=.004, tint=.5)
    [a.box('steel', (.022, .022, .13), (s * .045, -.272, 0), k=1, bev=.004, tint=.9) for s in (-1, 1)]; [a.cyl('steel', .012, .06, (s * .392, -.258, z), k=0, seg=8, tint=.7) for s in (-1, 1) for z in (-.34, .34)]
    warn(a, -.20, -.264, .12, .17); [a.box('plastic', (.20, .004, .012), (.20, -.263, -.30 + i * .030), k=0, bev=0, tint=.2) for i in range(5)]; plate(a, .20, .30, .22, .07, WHITE, -.263)
    for x, r in ((-.28, .024), (-.18, .024), (-.06, .034), (.10, .024), (.26, .034)): a.cyl('steel', r, .62, (x, -.11, .84), k=1, seg=9, tint=.62); a.cyl('steel', r * 1.45, .05, (x, -.11, .56), k=0, seg=8, tint=.8)
    a.cyl('glow', .017, .012, (.05, -.262, .38), 'Y', k=1, seg=10, tint=(.12, .9, .3)); a.cyl('glow', .017, .012, (-.05, -.262, .38), 'Y', k=1, seg=10, tint=(1., .55, .1))
def rg_pressureTank(a):
    """Air receiver on three feet: domed ends, belts, gauge, safety valve, manhole."""
    lathe(a, 'enamel', [(0, .30), (.24, .32, 3), (.37, .40, 3), (.42, .54, 3), (.42, 1.56, 3), (.37, 1.70, 3), (.24, 1.78, 3), (0, 1.80)], seg=28, tint=PALE); [lathe(a, 'enamel', [(.424, z - .03), (.428, z, 2), (.424, z + .03)], seg=28, k=1, tint=c, cap=False) for z, c in ((.66, RUSTRED), (1.44, RUSTRED))]
    for i in range(3): t = i * 2 * pi / 3 + pi / 2; c, s = math.cos(t), math.sin(t); a.box('steel', (.05, .11, .52), (c * .36, s * .36, .26), (0, 0, t + pi / 2), bev=.006, tint=.5); a.box('steel', (.16, .16, .02), (c * .38, s * .38, .01), (0, 0, t), k=1, bev=.004, tint=.45)
    a.cyl('steel', .045, .16, (0, 0, 1.86), seg=12, tint=.7); a.cyl('steel', .030, .20, (.09, 0, 1.90), 'X', k=1, seg=10, tint=.8); lathe(a, 'enamel', [(.05, 0), (.05, .05, 2), (.03, .09, 2), (.03, .15, 2), (0, .16)], (0, 0, 1.93), (0, 0, 0), 12, k=1, tint=RUSTRED)
    gauge(a, 0, -.47, 1.18, .075, 1); a.cyl('steel', .014, .06, (0, -.43, 1.18), 'Y', k=1, seg=8); lathe(a, 'steel', [(.15, 0), (.15, .03, 2), (.13, .04, 2), (0, .042)], (0, -.405, .86), (pi / 2, 0, 0), 20, k=2, tint=.55); [a.cyl('steel', .013, .025, (math.cos(t) * .125, -.452, .86 + math.sin(t) * .125), 'Y', k=0, seg=6, tint=.95) for t in [i * pi / 4 for i in range(8)]]
    sweep(a, 'steel', [(.12, 0, 1.90), (.34, 0, 1.92), (.52, 0, 1.76), (.54, 0, 1.2), (.54, 0, .12)], .026, 1, 8, 8, .75)
def rg_drumPallet(a):
    """Four grey drums on a pallet under one strap. They are goods of the rig and hold nothing for a visitor, so they look unlike the barrels with loot."""
    [a.box('planks', (1.24, .13, .022), (0, -.55 + i * .22, .131), k=2 if i % 2 == 0 else 1, bev=.003, tint=.72) for i in range(6)]; [a.box('planks', (.10, 1.22, .10), (x, 0, .062), k=2, bev=.005, tint=.6) for x in (-.55, 0, .55)]
    for i, (x, y) in enumerate(((-.31, -.30), (.31, -.30), (-.31, .31), (.31, .31))):
        t = (DARK, (.16, .18, .18), (.14, .15, .15), DARK)[i]; lathe(a, 'enamel', [(.27, .145), (.287, .150, 2), (.287, .165, 2), (.278, .175), (.278, .42), (.290, .435, 2), (.278, .45), (.278, .72), (.290, .735, 2), (.278, .75), (.278, .985), (.287, .995, 2), (.287, 1.01, 2), (.265, 1.012, 2), (.262, .995, 2), (0, .995)], (x, y, 0), (0, 0, i * 1.1), 24, tint=t, colour=None); a.cyl('steel', .034, .018, (x + .16, y - .06, 1.004), k=1, seg=12, tint=.8); a.cyl('steel', .018, .016, (x - .17, y + .05, 1.003), k=0, seg=10, tint=.8); a.box('enamel', (.22, .003, .12), (x, y - .2805, .59), k=1, bev=0, tint=WHITE) if y < 0 else None
    sweep(a, 'canvas', [(math.copysign(.31 + .295 * abs(math.cos(t)) ** .5, math.cos(t)), math.copysign(.305 + .292 * abs(math.sin(t)) ** .5, math.sin(t)), .66) for t in [i / 28 * 2 * pi + .06 for i in range(28)]], .012, 1, 6, 1, (.62, .40, .10), closed=True, flat=2.6)
def rg_cableTray(a):
    """Two metres of perforated tray on two hangers with five cables; top at z 0."""
    [a.box('steel', (2.0, .012, .075), (0, s * .20, -.40), bev=.003, tint=.62) for s in (-1, 1)]; [a.box('steel', (.035, .40, .008), (-.92 + i * .23, 0, -.432), k=1 if i % 2 == 0 else 0, bev=0, tint=.62) for i in range(9)]
    for x in (-.62, .62): a.cyl('steel', .010, .42, (x, -.23, -.21), k=1, seg=6, tint=.7); a.cyl('steel', .010, .42, (x, .23, -.21), k=1, seg=6, tint=.7); a.box('steel', (.045, .54, .030), (x, 0, -.452), bev=.004, tint=.5)
    for i, (y, r, c) in enumerate(((-.14, .030, .28), (-.065, .022, (.62, .20, .10)), (0, .034, .22), (.075, .022, (.12, .24, .40)), (.145, .030, .30))): sweep(a, 'plastic', [(-1.0, y, -.40), (-.5, y + .012 * math.sin(i * 2), -.395), (0, y - .010 * math.sin(i), -.402), (.5, y + .010, -.396), (1.0, y, -.40)], r, 2 if i in (0, 2, 4) else 1, 8, 4, c)
def rg_steamVent(a):
    """A goose neck with a tired flange; steam comes from its mouth."""
    r = .085; a.box('steel', (.34, .34, .02), (0, 0, .01), bev=.004, tint=.45); P = [(0, 0, 0), (0, 0, .95)] + [(0, -.17 + .17 * math.cos(t), .95 + .17 * math.sin(t)) for t in [i * pi / 8 for i in range(1, 8)]] + [(0, -.34, .86)]
    sweep(a, 'rust', P, r, 2, 14, 18, (.62, .52, .44)); flange(a, (0, 0, .36), (0, 0, 0), r); lathe(a, 'steel', [(r * .8, 0), (r * 1.15, .004, 2), (r * 1.15, .05, 2), (r, .054)], (0, -.34, .83), (0, 0, 0), 16, tint=.5, cap=False); a.cyl('plastic', r * .82, .004, (0, -.34, .846), k=1, seg=14, tint=.1)
    wheel_(a, (0, -.20, .62), (pi / 2, 0, 0), .10, SAFE, 1); a.cyl('steel', .014, .14, (0, -.13, .62), 'Y', k=1, seg=8, tint=.9)
def rg_beacon(a):
    """Cage and foot of a warning lamp; the lens is lit by the game. Middle of the lens at 0."""
    lathe(a, 'steel', [(.17, .23), (.17, .27, 2), (.05, .275)], seg=20, tint=.4); lathe(a, 'enamel', [(.15, .16), (.175, .17, 2), (.175, .235, 2)], seg=20, tint=SAFE, cap=False)
    for i in range(6): t = i * pi / 3; sweep(a, 'steel', [(math.cos(t) * .19, math.sin(t) * .19, .17), (math.cos(t) * .205, math.sin(t) * .205, .0), (math.cos(t) * .15, math.sin(t) * .15, -.15), (0, 0, -.205)], .0085, 1 if i % 2 else 2, 6, 5, .55)
    ring(a, 'steel', .206, (0, 0, 0), .0085, 24, 6, 1, .55); a.cyl('steel', .030, .14, (0, 0, .33), seg=10, tint=.5)
def rg_hoseReel(a):
    """Fire hose on a red drum in an open box; the back at y 0."""
    a.box('enamel', (.86, .02, .86), (0, -.011, 0), bev=.004, tint=RUSTRED); [a.box('enamel', (.86, .26, .022), (0, -.13, z), k=2, bev=.004, tint=RUSTRED) for z in (-.42, .42)]; [a.box('enamel', (.022, .26, .86), (x, -.13, 0), k=2, bev=.004, tint=RUSTRED) for x in (-.42, .42)]
    a.cyl('steel', .05, .24, (0, -.13, 0), 'Y', k=1, seg=12, tint=.6); [ring(a, 'canvas', .13 + j * .040, (0, -.09 - .045 * (i % 2) , 0), .021, 26, 7, 2 if i % 2 else 1, (.66, .60, .46), (pi / 2, 0, 0)) for j in range(6) for i in range(2)]
    lathe(a, 'enamel', [(.38, 0), (.38, .012, 2), (.30, .014), (.30, 0)], (0, -.185, 0), (pi / 2, 0, 0), 28, k=2, tint=(.50, .07, .04), cap=False); [a.box('enamel', (.05, .010, .66), (0, -.192, 0), (0, t, 0), k=1, bev=0, tint=(.50, .07, .04)) for t in (0, pi / 3, 2 * pi / 3)]
    lathe(a, 'steel', [(.012, 0), (.016, .02, 2), (.024, .10, 2), (.030, .22, 2), (.030, .24)], (.30, -.22, -.30), (0, .35, 0), 12, k=1, tint=(1.5, 1.05, .45)); plate(a, 0, -.34, .30, .09, WHITE, -.024)
def rg_ductHatch(a):
    """Frame of a ventilation shaft, 1 m wide and 1.46 m high inside: only a crouching body fits. Stands on z 0 and looks to the front. Its louvre is a piece of its own."""
    for s in (-1, 1): a.box('steel', (.11, .16, 1.62), (s * .56, 0, .78), bev=.010, tint=.58); a.box('enamel', (.12, .165, .16), (s * .56, 0, .10), k=1, bev=.006, tint=SAFE)
    a.box('steel', (1.23, .16, .12), (0, 0, 1.53), bev=.010, tint=.58); a.box('steel', (1.23, .18, .03), (0, 0, .004), bev=.006, tint=.45); [a.cyl('steel', .016, .02, (s * .56, -.088, z), 'Y', k=0, seg=6, tint=.95) for s in (-1, 1) for z in (.30, .60, .90, 1.20, 1.50)]
    a.box('enamel', (1.10, .012, .20), (0, -.085, 1.71), k=1, bev=.004, tint=NAVY); [a.box('enamel', (.10, .003, .15), (-.40 + i * .20, -.093, 1.71), (0, .5, 0), k=1, bev=0, tint=SAFE) for i in range(5)]
def rg_ductGrille(a):
    """The louvre that swings up; hinges along its top edge at 0."""
    for s in (-1, 1): a.box('steel', (.05, .035, 1.42), (s * .475, 0, -.72), bev=.005, tint=.7)
    [a.box('steel', (1.0, .035, .05), (0, 0, z), bev=.005, tint=.7) for z in (-.03, -1.41)]; [a.box('steel', (.92, .008, .085), (0, 0, -.12 - i * .088), (.75, 0, 0), k=2 if i % 2 == 0 else 1, bev=0, tint=.55) for i in range(15)]
    a.box('steel', (.16, .05, .03), (0, -.04, -1.30), k=1, bev=.006, tint=1.0); a.cyl('steel', .016, .96, (0, .0, 0), 'X', k=1, seg=8, tint=.8)

# ------------------------------------------------------------------ laboratories
LAB, TEAL_ = (.52, .56, .54), (.10, .25, .26)
def lb_labDesk(a):
    """Workbench 3.1 m long: a folded steel top with a raised edge, three cabinets, a rail with sockets."""
    a.box('steel', (3.10, .76, .045), (0, -.40, .890), bev=.010, tint=1.05); a.box('steel', (3.10, .035, .10), (0, -.035, .955), bev=.006, tint=.9); a.box('plastic', (3.0, .56, .08), (0, -.36, .05), k=1, bev=.004, tint=.4)
    for x in (-1.03, 0, 1.03):
        a.box('enamel', (.98, .64, .78), (x, -.37, .47), bev=.010, tint=LAB)
        for i in range(3): z, h = ((.20, .26), (.48, .26), (.735, .19))[i]; a.box('enamel', (.92, .022, h), (x, -.698, z), k=2, bev=.007, tint=(.68, .71, .68)); sweep(a, 'steel', [(x - .16, -.71, z + h * .22), (x - .15, -.745, z + h * .22), (x + .15, -.745, z + h * .22), (x + .16, -.71, z + h * .22)], .0085, 1, 6, 4, .8)
        a.box('enamel', (.14, .003, .035), (x - .32, -.711, .735), k=0, bev=0, tint=WHITE)
    a.box('enamel', (2.8, .05, .12), (0, -.030, 1.18), k=1, bev=.008, tint=(.60, .62, .59)); [(a.box('plastic', (.085, .012, .085), (-1.2 + i * .48, -.060, 1.18), k=1, bev=.004, tint=.6), [a.cyl('plastic', .007, .004, (-1.2 + i * .48 + q, -.067, 1.18), 'Y', k=0, seg=8, tint=.08) for q in (-.016, .016)]) for i in range(6)]
def lb_monitor(a):
    """A deep green screen in a thick case on a foot, with knobs."""
    a.box('plastic', (.30, .26, .035), (0, -.02, .018), bev=.010, tint=.8); a.cyl('plastic', .045, .10, (0, 0, .08), seg=14, tint=.7); a.box('enamel', (.56, .30, .42), (0, .02, .345), (-.08, 0, 0), bev=.030, tint=(.50, .52, .48)); a.box('enamel', (.44, .16, .32), (0, .20, .355), (-.08, 0, 0), k=1, bev=.040, tint=(.42, .44, .41))
    a.box('plastic', (.47, .012, .31), (-.02, -.139, .365), (-.08, 0, 0), k=2, bev=.006, tint=.25); a.box('glow', (.43, .006, .27), (-.02, -.147, .366), (-.08, 0, 0), k=2, bev=0, tint=(.035, .30, .26))
    import random; R = random.Random(5)
    [(lambda w: a.box('glow', (w, .003, .010), (-.215 + w / 2, -.152 + (i - 3) * .0026, .265 + i * .033), (-.08, 0, 0), k=1, bev=0, tint=(.35, .95, .70)))(R.uniform(.05, .20)) for i in range(7)]; sweep(a, 'glow', [(.02 + i * .016, -.151, .36 + .05 * math.sin(i * 1.3) * (1 if i % 3 else .3)) for i in range(11)], .0028, 1, 4, 1, (.45, 1., .75))
    [a.cyl('plastic', .013, .018, (.245, -.142 + i * .004, .26 + i * .055), 'Y', k=1, seg=10, tint=.3) for i in range(3)]; a.cyl('glow', .008, .006, (.245, -.150, .46), 'Y', k=1, seg=8, tint=(.1, .9, .3))
def lb_instrument(a):
    """A rack instrument: two dials, a strip of lamps, sockets with leads, handles."""
    a.box('enamel', (.62, .36, .30), (0, 0, .165), bev=.012, tint=(.30, .35, .35)); a.box('steel', (.60, .010, .275), (0, -.184, .165), k=2, bev=.004, tint=1.15); [a.box('plastic', (.05, .05, .015), (sx * .25, sy * .13, .007), k=0, bev=.003, tint=.3) for sx in (-1, 1) for sy in (-1, 1)]
    for x in (-.19, -.03): a.cyl('plastic', .066, .014, (x, -.192, .20), 'Y', k=2, seg=20, tint=.3); a.cyl('hide', .056, .004, (x, -.200, .20), 'Y', k=1, seg=20, tint=1.7); a.box('plastic', (.004, .003, .045), (x + .010, -.203, .215), (0, .5, 0), k=0, bev=0, tint=(1.4, .2, .1))
    [a.cyl('glow', .0075, .006, (.09 + i * .035, -.191, .265), 'Y', k=1, seg=8, tint=((.1, .9, .3), (.1, .9, .3), (1., .6, .1), (.1, .9, .3), (1., .12, .05))[i]) for i in range(5)]; [lathe(a, 'plastic', [(.020, 0), (.018, .018, 2), (.012, .020), (0, .021)], (.10 + i * .065, -.189, .18), (pi / 2, 0, 0), 12, k=1, tint=.35) for i in range(3)]
    [a.cyl('steel', .010, .012, (-.20 + i * .075, -.193, .085), 'Y', k=0, seg=8, tint=(1.6, 1.1, .4)) for i in range(6)]; sweep(a, 'plastic', [(-.20, -.20, .085), (-.17, -.27, .03), (-.05, -.28, .012), (.10, -.20, .085)], .0055, 1, 6, 8, (1.6, .2, .12)); sweep(a, 'plastic', [(-.125, -.20, .085), (-.10, -.25, .025), (.05, -.26, .012), (.175, -.20, .085)], .0055, 1, 6, 8, .35); [sweep(a, 'steel', [(s * .285, -.19, .07), (s * .285, -.235, .09), (s * .285, -.235, .24), (s * .285, -.19, .26)], .0075, 1, 6, 4, .8) for s in (-1, 1)]
def lb_microscope(a):
    a.box('enamel', (.17, .24, .035), (0, -.02, .018), bev=.012, tint=(.62, .63, .59)); sweep(a, 'enamel', [(0, .07, .03), (0, .085, .14), (0, .07, .27), (0, .02, .33)], .026, 2, 10, 8, (.62, .63, .59)); a.box('plastic', (.15, .14, .012), (0, -.035, .125), bev=.003, tint=.3); a.box('glass', (.075, .025, .003), (0, -.035, .133), k=0, bev=0)
    a.cyl('steel', .030, .030, (0, -.035, .225), k=1, seg=14, tint=.7); [a.cyl('steel', .010, .045, (math.cos(t) * .015, -.035 + math.sin(t) * .015, .195), k=1, seg=8, tint=1.3) for t in (0, 2.1, 4.2)]; a.cyl('enamel', .021, .13, (0, -.035, .30), k=2, seg=14, tint=(.62, .63, .59)); [a.cyl('plastic', .015, .09, (s * .030, -.085, .39), rot=(.75, 0, 0), k=1, seg=12, tint=.3) for s in (-1, 1)]; a.box('enamel', (.085, .06, .05), (0, -.045, .365), k=1, bev=.012, tint=(.62, .63, .59)); [a.cyl('steel', .022, .014, (s * .038, .080, .11), 'X', k=1, seg=14, tint=.8) for s in (-1, 1)]; a.cyl('glow', .016, .006, (0, -.035, .055), k=1, seg=10, tint=(.9, 1., .8))
def lb_gasBottles(a):
    """Three tall bottles in a wall rack behind a chain."""
    for i, (x, c, top) in enumerate(((-.27, (.10, .24, .30), SAFE), (0, (.40, .43, .42), RUSTRED), (.27, (.10, .24, .30), WHITE))):
        lathe(a, 'enamel', [(.105, .02), (.118, .035, 3), (.118, 1.18, 3)], (x, -.17, 0), (0, 0, 0), 22, tint=c, cap=True); lathe(a, 'enamel', [(.118, 1.18, 3), (.105, 1.27, 3), (.060, 1.345, 3), (.034, 1.37, 2)], (x, -.17, 0), (0, 0, 0), 22, tint=top, cap=False)
        a.cyl('steel', .022, .07, (x, -.17, 1.40), k=1, seg=10, tint=(1.4, 1.0, .5)); a.cyl('steel', .014, .07, (x, -.205, 1.41), 'Y', k=1, seg=8, tint=(1.4, 1.0, .5)); wheel_(a, (x, -.17, 1.455), (0, 0, 0), .036, DARK, 1)
    a.box('steel', (.92, .32, .03), (0, -.17, .015), bev=.005, tint=.45); [a.box('steel', (.92, .045, .05), (0, -.022, z), bev=.005, tint=.6) for z in (.42, 1.02)]; [a.box('steel', (.030, .13, .04), (s * .44, -.09, z), k=1, bev=.004, tint=.6) for s in (-1, 1) for z in (.42, 1.02)]; chain(a, [(-.44, -.155, 1.02), (-.27, -.295, .99), (0, -.305, .975), (.27, -.295, .99), (.44, -.155, 1.02)], .017, .0045, .8, 1)
    a.cyl('steel', .034, .03, (0, -.235, 1.415), 'Y', k=1, seg=14, tint=.8); a.cyl('hide', .029, .004, (0, -.252, 1.415), 'Y', k=1, seg=14, tint=1.7); sweep(a, 'plastic', [(.27, -.23, 1.41), (.33, -.30, 1.30), (.36, -.26, 1.0), (.30, -.31, .72), (.38, -.27, .5)], .009, 1, 6, 8, .3)
def lb_tubeLight(a):
    """Housing with two tubes behind bars, 1.5 m, under a ceiling at z 0."""
    a.box('enamel', (.30, 1.56, .055), (0, 0, -.030), bev=.012, tint=(.60, .62, .59)); [a.box('enamel', (.012, 1.50, .06), (s * .145, 0, -.080), (0, -s * .35, 0), k=2, bev=.002, tint=(.72, .74, .70)) for s in (-1, 1)]; [a.box('plastic', (.27, .05, .055), (0, s * .745, -.082), k=1, bev=.006, tint=.5) for s in (-1, 1)]
    [a.cyl('glow', .019, 1.42, (s * .058, 0, -.090), 'Y', seg=10, tint=(.86, 1., .95)) for s in (-1, 1)]; [sweep(a, 'steel', [(-.135, y, -.10), (-.10, y, -.128), (.10, y, -.128), (.135, y, -.10)], .0042, 1, 5, 3, .9) for y in [-.60 + i * .20 for i in range(7)]]; [sweep(a, 'steel', [(x, -.70, -.128), (x, .70, -.128)], .0038, 1, 5, 1, .9) for x in (-.06, .06)]
def lb_pressureFrame(a):
    """Collar of a pressure door round an opening 1.5 by 2.25 m: thick, round at the corners, dogs and bolts. Its back at y 0."""
    w, h, c = .84, 2.36, .20; path = [(-w, 0, 0), (-w, 0, h - c)] + [(-w + c - c * math.cos(t), 0, h - c + c * math.sin(t)) for t in (pi / 8, pi / 4, 3 * pi / 8)] + [(-w + c, 0, h), (w - c, 0, h)] + [(w - c + c * math.sin(t), 0, h - c + c * math.cos(t)) for t in (pi / 8, pi / 4, 3 * pi / 8)] + [(w, 0, h - c), (w, 0, 0)]
    sweep(a, 'steel', [(x, -.055, z) for x, y, z in path], .075, 2, 8, 2, .62); sweep(a, 'enamel', [(x * .955, -.118, z * .985) for x, y, z in path], .026, 2, 8, 2, (.95, .95, .95)); sweep(a, 'plastic', [(x * .925, -.055, z * .972) for x, y, z in path], .020, 1, 6, 2, .2)
    for s in (-1, 1):
        for z in (.40, 1.05, 1.70): a.box('steel', (.10, .10, .13), (s * (w + .055), -.075, z), k=1, bev=.012, tint=.75); a.cyl('steel', .022, .16, (s * (w + .06), -.115, z), 'Y', k=1, seg=8, tint=1.1)
        [a.cyl('steel', .016, .022, (s * w, -.135, .22 + i * .325), 'Y', k=0, seg=6, tint=1.2) for i in range(7)]
    [a.cyl('steel', .016, .022, (-.55 + i * .22, -.135, h), 'Y', k=0, seg=6, tint=1.2) for i in range(6)]
def lb_porthole(a):
    """Round pressure window, 0.64 m clear, flush on a wall at y 0. What is seen through it comes from the game."""
    lathe(a, 'steel', [(.315, .0), (.315, .055, 2), (.335, .075, 3), (.415, .075, 3), (.445, .050, 3), (.450, 0)], (0, 0, 0), (pi / 2, 0, 0), 32, tint=.66, cap=False); ring(a, 'plastic', .318, (0, -.030, 0), .014, 28, 6, 1, .2, (pi / 2, 0, 0)); [a.cyl('steel', .021, .030, (math.cos(t) * .375, -.085, math.sin(t) * .375), 'Y', k=1 if i % 2 == 0 else 0, seg=6, tint=1.15) for i, t in enumerate([i * pi / 6 for i in range(12)])]
    a.box('steel', (.10, .06, .12), (.49, -.035, 0), k=1, bev=.010, tint=.7); a.cyl('steel', .020, .15, (.49, -.060, 0), k=1, seg=8, tint=1.0); sweep(a, 'rust', [(-.05, -.012, -.44), (-.055, -.014, -.58), (-.045, -.010, -.72)], .012, 1, 5, 3, (.8, .6, .45), flat=2.2)
def lb_wallValve(a):
    """Pipes with a wheel and a gauge on a plate, for the walls of corridors."""
    a.box('steel', (.52, .025, .62), (0, -.013, 0), bev=.006, tint=.5); [a.cyl('enamel', .036, .98, (x, -.095, 0), seg=12, tint=c) for x, c in ((-.15, (.12, .28, .42)), (.13, (.42, .44, .42)))]; [a.box('steel', (.12, .11, .035), (x, -.055, z), k=1, bev=.006, tint=.7) for x in (-.15, .13) for z in (-.24, .24)]
    lathe(a, 'enamel', [(.045, -.08), (.075, -.05, 2), (.075, .05, 2), (.045, .08)], (-.15, -.095, .02), (0, 0, 0), 14, tint=RUSTRED); a.cyl('steel', .012, .10, (-.15, -.20, .02), 'Y', k=1, seg=8, tint=1.); wheel_(a, (-.15, -.235, .02), (pi / 2, 0, 0), .085); sweep(a, 'enamel', [(-.15, -.095, -.12), (-.02, -.095, -.14), (.13, -.095, -.12)], .026, 1, 9, 4, (.12, .28, .42)); gauge(a, .13, -.165, .10, .055, 1); a.cyl('steel', .010, .06, (.13, -.13, .10), 'Y', k=1, seg=8)
def lb_wallBox(a):
    """A small distribution box with conduits up the wall."""
    a.box('enamel', (.42, .15, .54), (0, -.078, 0), bev=.012, tint=(.36, .41, .40)); a.box('enamel', (.37, .012, .48), (0, -.160, 0), k=2, bev=.006, tint=(.44, .49, .47)); a.box('steel', (.022, .02, .09), (.155, -.172, 0), k=1, bev=.004, tint=.9); warn(a, -.03, -.168, .04, .13); [a.cyl('steel', .017, 1.0, (x, -.075, .76), k=1, seg=8, tint=.62) for x in (-.12, 0, .12)]; a.cyl('glow', .010, .006, (-.13, -.168, -.18), 'Y', k=1, seg=8, tint=(.1, .9, .3)); [a.box('plastic', (.16, .003, .009), (0, -.167, -.10 - i * .022), k=0, bev=0, tint=.2) for i in range(4)]

PACKS = {'rig_props_v21': ('rg_', 2600), 'lab_props_v21': ('lb_', 2700)}
for pack in (argv[1] if len(argv) > 1 else ','.join(PACKS)).split(','):
    prefix, seed = PACKS[pack]; only = argv[2].split(',') if len(argv) > 2 and argv[2] else None; bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, (n, make) in enumerate((k[3:], v) for k, v in list(globals().items()) if k.startswith(prefix)):
        if only and n not in only: continue
        for lod in range(3): a = Asset(n, lod, seed + i); make(a); a.finish()
    save(pack)
