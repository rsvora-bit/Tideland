# Tideland world art (v0.20, ocean): diving tank, mask and fins, paddle. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_items_v14.py -- <outDir> [items_v14]
# Helpers, node names and surfaces are those of build_items_v7.py, which is only read. Front of an item = Blender -Y = glTF +Z.
import os, sys
HERE14 = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERE14
exec(compile(open(os.path.join(HERE14, 'build_items_v7.py')).read().split("if __name__ == '__main__':")[0], 'build_items_v7', 'exec'))
V7 = {k for k in globals() if k[:3] in ('st_', 'it_', 'ic_')}
RUBBER = (.055, .062, .064); STRAP = (.22, .25, .22)

def it_divingTank(a):
    """Steel bottle in a harness, standing on its boot. The valve and the hose are on top, the straps in front."""
    Y_ = (.74, .50, .07); lathe(a, 'enamel', [(0, .012), (.098, .012), (.100, .05, 2), (.100, .47, 3), (.092, .515, 2), (.068, .548, 2), (.034, .566, 1), (.030, .585), (0, .585)], (0, .03, 0), seg=30, tint=Y_, colour=rusty(4, .06))
    lathe(a, 'enamel', [(0, 0), (.108, 0), (.112, .008, 2), (.110, .080, 2), (.101, .084), (.100, .03)], (0, .03, 0), seg=26, k=1, tint=RUBBER)
    [lathe(a, 'enamel', [(.1005, 0), (.1022, .002), (.1022, h_), (.1005, h_ + .002)], (0, .03, z), seg=30, k=1, tint=t_) for z, h_, t_ in ((.405, .038, (.80, .78, .70)), (.450, .012, (.10, .12, .12)))]
    # valve, knob, gauge
    a.cyl('steel', .021, .05, (0, .03, .605), 'Z', seg=14, tint=1.05); a.box('steel', (.085, .032, .030), (.01, .03, .640), k=1, bev=.005, tint=1.1); lathe(a, 'enamel', [(.010, 0), (.026, .002, 2), (.028, .012, 2), (.026, .026, 2), (.008, .028)], (.052, .03, .640), (0, pi / 2, 0), 14, tint=(.50, .07, .05))
    a.cyl('steel', .030, .036, (-.030, -.018, .640), 'Y', k=1, seg=18, tint=.9)
    # hose with the mouthpiece, laid over the front
    sweep(a, 'enamel', [(-.030, -.036, .640), (-.075, -.085, .650), (-.150, -.105, .560), (-.150, -.120, .400), (-.080, -.135, .290), (.005, -.140, .285)], .0115, 2, 9, 7, RUBBER)
    [ring(a, 'enamel', .0118, p, .0022, 9, 4, 0, (.10, .11, .11), r_) for p, r_ in (((-.152, -.112, .50), (0, 0, 0)), ((-.152, -.118, .44), (0, 0, 0)))]
    lathe(a, 'enamel', [(0, -.022), (.030, -.020, 2), (.038, -.006, 2), (.038, .010, 2), (.028, .020, 2), (0, .022)], (.035, -.145, .285), (pi / 2, 0, 0), 20, k=1, tint=RUBBER); a.cyl('steel', .020, .004, (.035, -.168, .285), 'Y', k=1, seg=18, tint=1.1); a.box('enamel', (.040, .024, .018), (.035, -.128, .252), k=1, bev=.006, tint=(.62, .60, .52))
    # back plate, bands and straps
    pelt(a, 'enamel', both([(0, .13), (.070, .13), (.088, .20), (.080, .44), (.052, .50), (0, .505)]), .010, (0, -.074, 0), (pi / 2, 0, 0), k=1, soft=.01, grid=.05, n=3, tint=(.13, .15, .15))
    [lathe(a, 'canvas', [(.102, 0), (.1055, .003), (.1055, .032), (.102, .035)], (0, .03, z), seg=26, k=1, tint=STRAP) for z in (.17, .345)]; [a.box('steel', (.038, .010, .044), (.0, .137, z + .017), k=1, bev=.003, tint=.95) for z in (.17, .345)]
    for s in (-1, 1): sweep(a, 'canvas', [(s * .050, -.080, .475), (s * .085, -.120, .490), (s * .108, -.165, .400), (s * .104, -.160, .270), (s * .072, -.090, .160)], .016, 2, 8, 6, STRAP, flat=.28); a.box('steel', (.036, .008, .026), (s * .108, -.172, .350), (.1, 0, 0), k=1, bev=.002, tint=1.)
    sweep(a, 'canvas', [(-.080, -.086, .150), (-.150, -.110, .105), (-.10, -.175, .055), (.02, -.185, .040), (.13, -.150, .060)], .015, 1, 8, 6, STRAP, flat=.26); a.box('steel', (.044, .010, .034), (.03, -.196, .042), k=1, bev=.003, tint=1.)

def it_divingMask(a):
    """One wide pane in a rubber skirt, with a snorkel lying behind it."""
    O = both([(0, -.018), (.022, -.022), (.034, -.044), (.066, -.046), (.086, -.022), (.088, .018), (.068, .044), (.030, .049), (0, .046)]); t = (pi / 2 - .30, 0, 0); at = (0, -.045, .055); M = Euler(t).to_matrix(); W = lambda x, y, z: tuple(V(at) + M @ V((x, y, z)))
    rim = [V((x, y, 0)) for x, y in O]; sweep(a, 'enamel', [W(p.x, p.y, 0) for p in rim], .0085, 2, 8, 3, (.70, .22, .05), closed=True); sweep(a, 'steel', [W(p.x * .95, p.y * .93, .006) for p in rim], .0030, 1, 6, 3, 1.1, closed=True)
    pelt(a, 'glass', [(x * .95, y * .93) for x, y in O], .004, at, t, k=2, soft=.002, grid=.04, n=3, tint=(.75, .95, .95))
    for i, (s, z) in enumerate(((1.02, -.012), (1.05, -.026), (1.02, -.042), (.94, -.056))): sweep(a, 'enamel', [W(p.x * s, p.y * s, z) for p in rim], .0095 - i * .0008, 2 if i < 2 else 1, 7, 3, RUBBER, closed=True)
    pelt(a, 'enamel', [(x * .93, y * .92) for x, y in O], .004, W(0, 0, -.052), t, k=1, soft=.002, grid=.05, n=2, tint=(.03, .035, .035))
    for s in (-1, 1): a.box('steel', (.012, .022, .026), W(s * .097, .0, -.018), t, k=1, bev=.003, tint=1.)
    sweep(a, 'enamel', [W(.100, .002, -.020), (.120, .040, .040), (.085, .105, .022), (0, .130, .014), (-.085, .105, .022), (-.120, .040, .040), W(-.100, .002, -.020)], .011, 2, 7, 6, RUBBER, flat=.30)
    sweep(a, 'enamel', [(.150, -.085, .013), (.158, .02, .013), (.150, .150, .013), (.120, .205, .013), (.075, .212, .013)], .0125, 2, 10, 6, (.70, .22, .05)); sweep(a, 'enamel', [(.151, -.060, .013), (.150, -.115, .013)], .0145, 1, 10, 2, RUBBER); a.blob('enamel', (.044, .022, .022), (.056, .213, .013), k=1, sub=2, sq=.4, tint=RUBBER)

def it_divingFins(a):
    """A pair, one leaning over the other; blade with ribs, foot pocket, heel strap."""
    for s, x, r_, z in ((-1, -.088, .06, .0), (1, .092, -.10, .004)):
        P = both([(0, -.17), (.060, -.17), (.090, -.10), (.108, .10), (.102, .240), (.060, .262), (.022, .238), (0, .232)]); c, d = math.cos(r_), math.sin(r_); T = lambda q: (x + q[0] * c - q[1] * d, q[0] * d + q[1] * c, z + q[2])
        pelt(a, 'enamel', P, .009, (x, 0, z + .004), (0, 0, r_), soft=.006, grid=.03, n=3, tint=(.05, .30, .34), seed=s + 3, relief=lambda u, v: .003 * math.cos(u * 95), colour=lambda p: 1 + .10 * noise.noise(p * 14))
        for u in (-1, 1): sweep(a, 'enamel', [T((u * .062, -.17, .012)), T((u * .092, -.09, .016)), T((u * .107, .10, .013)), T((u * .102, .235, .009))], .0085, 2, 7, 4, RUBBER)
        for u in (-.034, .034): sweep(a, 'enamel', [T((u * .8, -.10, .012)), T((u, .06, .013)), T((u * 1.1, .20, .009))], .0045, 1, 6, 3, RUBBER)
        # pocket: a sleeve that opens towards the heel
        n = [16, 10, 7][a.lod]; vs, F, uv = [], [], []
        for i, (y, w_, h_) in enumerate(((-.065, .052, .018), (-.10, .056, .045), (-.16, .055, .066), (-.225, .050, .078), (-.226, .043, .070), (-.15, .046, .050))):
            for j in range(n): t = j / n * 2 * pi; vs.append(V(T((math.cos(t) * w_, y, .008 + h_ * .5 + math.sin(t) * h_ * .5)))); uv.append((t * .05, y))
        for i in range(5):
            for j in range(n): F.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
        F.append(list(range(n))); skin(a, 'enamel', vs, F, uv, tint=(.075, .085, .085))
        sweep(a, 'enamel', [T((-.050, -.20, .045)), T((-.048, -.27, .050)), T((0, -.305, .052)), T((.048, -.27, .050)), T((.050, -.20, .045))], .0095, 2, 7, 5, RUBBER, flat=.45); [a.box('steel', (.008, .026, .018), T((u * .056, -.215, .045)), (0, 0, r_), k=1, bev=.002, tint=1.) for u in (-1, 1)]

def it_paddle(a):
    """Double paddle for a kayak, 2.1 m."""
    z = .028; sweep(a, 'wood', [(-.80, 0, z), (0, 0, z + .004), (.80, 0, z)], .0155, 2, 10, 5, (1.15, .88, .58), noi=.10)
    for s in (-1, 1):
        solid(a, 'wood', [(s * x, y) for x, y in ((.70, -.012), (.78, -.050), (.90, -.082), (1.02, -.074), (1.055, -.030), (1.050, .034), (1.00, .070), (.88, .068), (.77, .040), (.70, .012))][::s], lambda x, y: .007 + .011 * max(0, 1 - abs(y) * 30), (0, 0, z), (0, 0, 0), grid=.03, n=3, tint=(1.05, .78, .48), round_=True, mid=lambda x, y: -.10 * y * y * 8); [a.cyl('steel', .017, .012, (s * x, 0, z), 'X', k=1, seg=12, tint=.75) for x in (.695, .66)]
        solid(a, 'enamel', [(s * x, y) for x, y in ((.985, -.079), (1.045, -.058), (1.060, -.02), (1.056, .036), (1.005, .073), (.985, .073))][::s], lambda x, y: .0095, (0, 0, z), (0, 0, 0), k=1, grid=.05, n=2, tint=(.62, .15, .06), mid=lambda x, y: -.10 * y * y * 8)
        a.cyl('canvas', .0185, .16, (s * .34, 0, z + .002), 'X', k=1, seg=12, tint=(.55, .46, .32)); [ring(a, 'canvas', .0185, (s * (.265 + i * .0167), 0, z + .002), .003, 11, 4, 0, ROPE, (0, pi / 2, 0)) for i in range(10)]; ring(a, 'enamel', .020, (s * .56, 0, z), .006, 14, 6, 1, RUBBER, (0, pi / 2, 0))
def it_foldingKayak(a):
    """Kayak taken apart: the skin rolled round its wooden ribs, two rings of the frame on top, all under two straps."""
    TEAL, ORANGE = (.13, .36, .37), (.86, .30, .08); roll(a, 'canvas', .86, .125, (0, 0, .003), 3.4, .014, TEAL, 2, .05, .10, 3)
    for i in range(7): t = i * 2 * pi / 6; a.cyl('wood', .0135, .98 + .03 * (i % 3), (.01 * (i % 2), (math.cos(t) * .045 if i < 6 else 0), .125 + (math.sin(t) * .045 if i < 6 else 0)), 'X', seg=9, tint=(1.1, .84, .56))
    for x in (-.36, .36): lathe(a, 'canvas', [(.131, 0), (.137, .003), (.137, .035), (.131, .038)], (x - .019, 0, .128), (0, pi / 2, 0), 24, k=2, tint=ORANGE)
    for s, x in ((-1, -.20), (1, .16)): sweep(a, 'wood', [(x - .16, s * .012, .262), (x - .12, s * .012 - .075, .270), (x, s * .012 - .105, .272), (x + .12, s * .012 - .075, .270), (x + .16, s * .012, .262), (x + .10, s * .012 + .060, .268), (x - .10, s * .012 + .060, .268)], .0095, 2, 8, 4, (1.0, .74, .48), closed=True)
    for x in (-.17, .17): sweep(a, 'leather', [(x + math.cos(j * pi / 5) * 0, math.sin(j * pi / 5) * .140, .135 + math.cos(j * pi / 5) * .150) for j in range(10)], .014, 2, 7, 3, (.30, .16, .08), closed=True, flat=.35); a.box('steel', (.040, .012, .034), (x, -.139, .16), k=1, bev=.003, tint=1.)
    sweep(a, 'canvas', [(-.13, -.05, .283), (-.10, -.07, .335), (0, -.08, .352), (.10, -.07, .335), (.13, -.05, .283)], .013, 1, 8, 4, ORANGE, flat=.5)
def folded_wheel(a, x, y0, z0, r):
    ring = lambda q, n: [(x, y0 + math.cos(i / n * 2 * pi) * q, z0 + math.sin(i / n * 2 * pi) * q) for i in range(n)]
    sweep(a, 'leather', ring(r - .020, 16), .0205, 2, 9, 2, (.075, .075, .075), closed=True); sweep(a, 'steel', ring(r - .043, 16), .0100, 1, 6, 2, .85, closed=True); a.cyl('steel', .021, .07, (x, y0, z0), 'X', seg=12, tint=.75)
    for i in range(14): q = i / 14 * 2 * pi; w = q + (.42 if i % 2 else -.42); a.tube('steel', [(x + (.022 if i % 4 < 2 else -.022), y0 + math.cos(w) * .028, z0 + math.sin(w) * .028), (x, y0 + math.cos(q) * (r - .045), z0 + math.sin(q) * (r - .045))], .0028, k=1, seg=4, tint=.9)
def it_bicycle(a):
    """The bicycle folded in the middle: wheels side by side, frame between them, bar turned down, seat on top."""
    PAINT = (.10, .30, .26); folded_wheel(a, -.085, -.03, .335, .335); folded_wheel(a, .085, .06, .335, .335)
    for p, q, r, c in (((-.02, -.03, .335), (-.01, .10, .74), .0165, PAINT), ((.02, .06, .335), (.01, .10, .74), .0165, PAINT), ((-.03, -.24, .40), (0, .10, .60), .0190, PAINT), ((.03, .30, .40), (0, .02, .58), .0190, PAINT), ((0, .10, .70), (0, .12, .90), .0125, (.7, .7, .7))): a.tube('enamel' if r > .013 else 'steel', [p, q], r, k=2, seg=11, tint=c)
    a.blob('leather', (.105, .140, .034), (0, .14, .925), k=2, sub=3, sq=.55, tint=(.36, .18, .09)); a.cyl('steel', .088, .005, (.0, .04, .40), 'X', seg=24, tint=.75); a.tube('steel', [(0, .04, .40), (0, .15, .27)], .009, k=1, seg=7, tint=.85); a.box('leather', (.09, .066, .022), (.03, .15, .27), k=1, bev=.005, tint=.07)
    sweep(a, 'steel', [(-.155, -.22, .42), (-.150, -.25, .52), (-.09, -.27, .66), (0, -.25, .70), (.09, -.27, .66), (.150, -.25, .52), (.155, -.22, .42)], .0110, 2, 9, 4, .95)
    for s in (-1, 1): a.tube('leather', [(s * .155, -.22, .43), (s * .153, -.215, .32)], .0168, k=2, seg=11, tint=(.34, .16, .08))
    a.tube('steel', [(0, -.24, .40), (0, -.25, .70)], .0125, k=1, seg=9, tint=.95)
def it_seaWater(a):
    """Clear carboy in a rope net: sea water with a crust of salt at the neck."""
    lathe(a, 'glass', [(.0, .004), (.072, .004), (.088, .018, 2), (.092, .060, 2), (.090, .135, 2), (.070, .178, 2), (.032, .200, 2), (.027, .232), (.030, .236)], (0, 0, 0), (0, 0, 0), 24, k=2, tint=(.50, .72, .74), cap=False)
    lathe(a, 'enamel', [(0, .008), (.068, .008), (.083, .021, 2), (.0865, .060, 2), (.0855, .128, 2), (.0, .129)], (0, 0, 0), (0, 0, 0), 22, k=2, tint=(.06, .34, .38)); a.cyl('wood', .0245, .045, (0, 0, .246), 'Z', seg=12, tint=(1.05, .78, .50))
    for i in range(11): q = i / 11 * 2 * pi; a.blob('canvas', (.013, .013, .008 + .004 * (i % 3)), (math.cos(q) * .033, math.sin(q) * .033, .203 + .004 * (i % 2)), k=1, sub=1, sq=.2, tint=(1.5, 1.5, 1.45))
    for z, r in ((.030, .0935), (.085, .0955), (.140, .0925)): sweep(a, 'canvas', [(math.cos(j * pi / 6) * r, math.sin(j * pi / 6) * r, z) for j in range(12)], .0042, 1, 6, 2, (.62, .50, .32), closed=True)
    for i in range(8): q = i * pi / 4; sweep(a, 'canvas', [(math.cos(q) * .094, math.sin(q) * .094, .020), (math.cos(q + .25) * .097, math.sin(q + .25) * .097, .085), (math.cos(q) * .093, math.sin(q) * .093, .145), (math.cos(q) * .040, math.sin(q) * .040, .204)], .0036, 1, 5, 4, (.62, .50, .32))
    sweep(a, 'canvas', [(-.034, 0, .206), (-.060, 0, .262), (0, 0, .300), (.060, 0, .262), (.034, 0, .206)], .0055, 1, 7, 4, (.62, .50, .32))
def ic_paddle(a): it_paddle(a); [setattr(v.co, 'x', math.copysign(.30 + (abs(v.co.x) - .30) * (.25 if abs(v.co.x) < .68 else 1) - (0 if abs(v.co.x) < .68 else .285), v.co.x)) for bm in a.g.values() for v in bm.verts if abs(v.co.x) > .30]

def write14(name, prefix):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, (n, fn) in enumerate([(k[3:], v) for k, v in globals().items() if k.startswith(prefix) and k not in V7]):
        for lod in range(3): a = Asset(n, lod, 1400 + i); fn(a); ground(a); a.finish()
    save(name)
if 'NO_WRITE' not in globals():
    for g in (argv[1] if len(argv) > 1 else 'items_v14').split(','): write14(g, {'items_v14': 'it_', 'icons_v14': 'ic_', 'stations_v14': 'st_'}[g])
