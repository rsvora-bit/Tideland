# Tideland world art (v0.20): fishing, locked crates, barrel fire, water wheel and cable line. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_items_v11.py -- <outDir> [items_v11,stations_v11,held_v11]
# Helpers, node names and surfaces are those of build_items_v7.py, which is only read. Front of an item = Blender -Y = glTF +Z.
import os, sys
HERE11 = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERE11
exec(compile(open(os.path.join(HERE11, 'build_items_v7.py')).read().split("if __name__ == '__main__':")[0], 'build_items_v7', 'exec'))
V7 = {k for k in globals() if k[:3] in ('st_', 'it_', 'ic_')}

def fish(a, L, tint, back, belly, z=0., x=0., y=0., cooked=False):
    """Trout lying on its side, head to +X: a flattened lathe, forked tail, fins, eye."""
    P = [(.50, .010), (.46, .040), (.38, .078), (.24, .112), (.06, .118), (-.12, .098), (-.28, .062), (-.40, .036), (-.44, .034)]; n = [16, 10, 6][a.lod]; vs, F, uv = [], [], []
    for t, r in P:
        for j in range(n): w = j / n * 2 * pi; vs.append(V((x + t * L, y + math.cos(w) * r * L, z + .052 * L + math.sin(w) * r * L * .44))); uv.append((t * L, w * r * L))
    for i in range(len(P) - 1):
        for j in range(n): F.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
    F += [list(range(n))[::-1], [(len(P) - 1) * n + j for j in range(n)]]
    def colour(p):
        q = (p.y - y) / (.118 * L); s = noise.noise(V((p.x * 95 / L * .4, p.y * 95 / L * .4, 3))); m = max(0, min(1, (q + .15) * 1.3)); c = [b_ + (k_ - b_) * m for b_, k_ in zip(belly, back)]; d = .45 if s > .34 and q > -.25 else 1
        if cooked: d *= .42 if abs(math.sin((p.x - x) / L * 15 + (p.y - y) / L * 3)) > .90 else 1
        return tuple(k_ * d for k_ in c)
    skin(a, 'enamel', vs, F, uv, tint=tint, colour=colour)
    dark = tuple(b_ * .7 for b_ in back)
    pelt(a, 'enamel', [(-.42, .024), (-.60, .125), (-.555, .0), (-.60, -.125), (-.42, -.024)], .006 * L * 3, (x, y, z + .045 * L), n=1, round_=False, grid=.1, tint=dark, shape=lambda p: V((p.x * L, p.y * L, p.z)))
    for O in ([(.12, .10), (-.02, .185), (-.10, .165), (-.08, .09)], [(-.14, -.085), (-.20, -.15), (-.26, -.13), (-.24, -.055)], [(.10, -.10), (.04, -.165), (-.01, -.145), (.02, -.10)]): pelt(a, 'enamel', O, .014 * L, (x, y, z + .046 * L), k=1, n=1, round_=False, grid=.1, tint=dark, shape=lambda p: V((p.x * L, p.y * L, p.z)))
    a.blob('enamel', (.013 * L, .013 * L, .008 * L), (x + .41 * L, y + .022 * L, z + .073 * L), k=1, sub=2, sq=0, tint=(.75, .62, .30) if not cooked else (.8, .78, .7)); a.blob('enamel', (.007 * L, .007 * L, .006 * L), (x + .41 * L, y + .022 * L, z + .079 * L), k=0, sub=1, sq=0, tint=.02)
    sweep(a, 'enamel', [(x + .31 * L, y + .075 * L, z + .078 * L), (x + .285 * L, y + .0, z + .098 * L), (x + .31 * L, y - .07 * L, z + .078 * L)], .004 * L, 1, 5, 3, tuple(k_ * .4 for k_ in back))
def it_rawFish(a): fish(a, .40, 1., (.17, .20, .12), (.66, .62, .50))
def it_cookedFish(a):
    a.box('planks', (.42, .155, .016), (-.005, 0, .008), bev=.006, tint=(1.0, .82, .60)); a.cyl('wood', .016, .06, (-.235, 0, .008), 'X', k=1, seg=10, tint=.9); [sweep(a, 'enamel', [(x + .016, .030, .0420), (x, .0, .0475), (x - .016, -.030, .0420)], .0028, 1, 5, 3, (.10, .045, .015)) for x in (-.045, -.005, .035, .075)]; fish(a, .34, 1., (.36, .17, .05), (.80, .48, .17), z=.018, cooked=True)
    for i in range(3): a.blob('hide', (.018, .006, .004), (-.03 + i * .055, -.058, .024), (0, 0, .7 * i), k=1, sub=1, sq=0, tint=(.30, .52, .16))
def it_bait(a):
    c = (.50, .33, .12); lathe(a, 'enamel', [(.046, 0), (.050, .003, 3), (.050, .040, 3), (.047, .042), (.045, .030), (0, .030)], seg=26, tint=c, colour=rusty(5, .1)); a.blob('hide', (.043, .043, .012), (0, 0, .029), k=2, sub=3, sq=0, noi=.3, tint=(.16, .10, .06))
    for i in range(6): t = i * 1.05; r = .017 + .012 * (i % 2); sweep(a, 'enamel', [(math.cos(t + q * .55) * (r + .006 * math.sin(q * 2)), math.sin(t + q * .55) * (r + .006 * math.sin(q * 2)), .040 + .006 * math.sin(q * 1.9 + i)) for q in range(5)], lambda u: .0036 * (1 - .5 * abs(2 * u - 1) ** 3), 1 if i < 4 else 0, 6, 3, (.60, .24, .19))
    lathe(a, 'enamel', [(.051, 0), (.0515, .010, 2), (.047, .013, 3), (0, .013)], (.062, .030, .012), (.0, .95, 0), 24, tint=c, colour=rusty(9, .1))
def rodparts(a, L=2.15):
    z = .035; sweep(a, 'wood', [(-.30, 0, z), (.1, 0, z), (L * .55, 0, z + .012), (L, 0, z + .05)], lambda t: .0125 * (1 - t) + .0032, 2, 9, 5, (1.25, 1.0, .66), noi=.12)
    a.cyl('leather', .0175, .23, (-.13, 0, z), 'X', seg=12, tint=.8); a.cyl('leather', .0165, .10, (.14, 0, z), 'X', k=1, seg=12, tint=.8); [ring(a, 'canvas', .0165, (x, 0, z), .003, 12, 5, 0, ROPE, (0, pi / 2, 0)) for x in (-.245, -.012, .088, .192)]; a.cyl('steel', .019, .014, (-.302, 0, z), 'X', k=1, seg=12, tint=.7)
    # reel under the grip
    a.box('steel', (.07, .010, .018), (.04, 0, z - .019), k=1, bev=.002, tint=.7); a.cyl('wood', .040, .012, (.04, -.020, z - .062), 'Y', seg=20, tint=(.9, .58, .36)); a.cyl('wood', .040, .012, (.04, .020, z - .062), 'Y', seg=20, tint=(.9, .58, .36)); a.cyl('canvas', .031, .030, (.04, 0, z - .062), 'Y', k=1, seg=16, tint=(.80, .78, .66)); a.cyl('steel', .006, .066, (.04, 0, z - .062), 'Y', k=1, seg=8, tint=.9); a.cyl('steel', .005, .022, (.066, -.036, z - .062), 'Y', k=1, seg=8, tint=.9); a.cyl('wood', .008, .018, (.066, -.053, z - .062), 'Y', k=1, seg=9, tint=.6)
    # eyes and line
    E = [(x, z + .012 * min(1, x / (L * .55)) + .038 * max(0, (x - L * .55) / (L * .45)) ** 1.6) for x in (.55, 1.0, 1.40, 1.75, L - .01)]; [ring(a, 'steel', .011 - i * .0014, (x, 0, h - .017 + i * .0014), .0016, 10, 4, 1, .9, (0, pi / 2, 0)) for i, (x, h) in enumerate(E)]
    sweep(a, 'canvas', [(.05, 0, z - .030)] + [(x, 0, h - .017) for x, h in E], .0010, 0, 3, 1, (1.1, 1.1, 1.0))
    return E
def it_fishingRod(a):
    E = rodparts(a); x, h = E[-1]
    sweep(a, 'canvas', [(x, 0, h - .015), (x - .12, -.05, .03), (x - .42, -.09, .012), (x - .60, -.10, .012)], .0012, 0, 3, 3, (1.1, 1.1, 1.0)); lathe(a, 'enamel', [(.002, -.034), (.015, -.010, 1), (.017, .004, 3), (.012, .018, 2), (.002, .034)], (x - .60, -.10, .018), (0, pi / 2, 0), 16, k=1, tint=1., colour=lambda p: (.58, .07, .04) if p.z > .002 else (.80, .77, .68))
def it_pryBar(a):
    sweep(a, 'steel', [(-.30, 0, .014), (-.20, 0, .014), (.18, 0, .014), (.265, .004, .014), (.305, .035, .014), (.298, .075, .014), (.268, .092, .014)], .0115, 2, 6, 5, (.70, .13, .07), noi=.05); pelt(a, 'steel', [(-.36, -.020), (-.29, -.012), (-.29, .012), (-.36, .020)], .010, (0, 0, .008), n=1, round_=False, grid=.1, tint=1.1)
    for s in (-1, 1): sweep(a, 'steel', [(.272, .090, .014), (.250, .096, .014 + s * .006), (.222, .092, .014 + s * .011)], lambda t: .0085 * (1 - .75 * t), 2, 6, 2, 1.15)
    a.cyl('canvas', .0150, .13, (-.13, 0, .014), 'X', k=1, seg=10, tint=(.42, .36, .26)); [ring(a, 'canvas', .0148, (-.19 + i * .0155, 0, .014), .0030, 10, 4, 0, (.48, .41, .30), (0, pi / 2, 0)) for i in range(9)]

def st_fishTrap(a):
    """Willow basket lying on its side; the mouth in front leads through a funnel."""
    R, L, z = .30, .95, .31; n = 18
    for i in range(n): t = i / n * 2 * pi; c, s = math.cos(t), math.sin(t); sweep(a, 'wood', [(c * R, -L / 2, z + s * R), (c * R * 1.04, -.1, z + s * R * 1.04), (c * R * .86, .28, z + s * R * .86), (c * .05, L / 2 + .06, z + s * .05)], .0085, 2 if i % 2 == 0 else 1, 5, 3, (1.15 + .15 * (i % 3), .95, .60), noi=.2)
    for y, r in ((-L / 2, 1.), (-.36, 1.02), (-.18, 1.045), (0, 1.03), (.16, .96), (.30, .84), (.42, .56)): ring(a, 'wood', R * r, (0, y, z), .012 if y < -.45 else .009, 26, 5, 2 if y in (-L / 2, 0, .30) else 1, (.95, .72, .42), (pi / 2, 0, 0)); ring(a, 'canvas', R * r + .008, (0, y + .014, z), .005, 26, 4, 0, ROPE, (pi / 2, 0, 0))
    for i in range(12): t = i / 12 * 2 * pi; c, s = math.cos(t), math.sin(t); sweep(a, 'wood', [(c * R * .97, -L / 2 + .01, z + s * R * .97), (c * .09, -.10, z + s * .09)], .006, 1, 4, 1, (1.2, .98, .62))
    ring(a, 'wood', .095, (0, -.12, z), .007, 16, 5, 1, (.9, .7, .42), (pi / 2, 0, 0)); [a.blob('stone', (.09, .07, .05), (s * .27, y, .045), (0, 0, y * 5), k=1, sub=2, sq=.3, noi=.2, tint=.8) for s, y in ((-1, -.2), (1, .12))]
    sweep(a, 'canvas', [(0, .40, z + .13), (.02, .10, z + .35), (.0, -.05, z + .42), (.10, -.12, z + .52)], .010, 1, 6, 4, ROPE); lathe(a, 'enamel', [(.004, 0), (.055, .025, 2), (.065, .07, 3), (.045, .115, 2), (.004, .135)], (.10, -.12, z + .50), seg=16, tint=(.62, .22, .06), colour=rusty(3, .1))
def st_barrelFire(a):
    R = .285; H = .74; B = (.17, .13, .10); prof = [(R - .03, 0), (R, .004, 1), (R, .02, 3), (R - .008, .03), (R - .008, .24), (R + .010, .262, 2), (R - .008, .284, 2), (R - .008, .50), (R + .010, .522, 2), (R - .008, .544, 2), (R - .008, H - .02), (R + .006, H, 3), (R - .020, H - .002, 1), (R - .024, H - .05), (R - .03, .30), (0, .30)]
    global RUSTY; RUSTY = (1.6, .75, .35); lathe(a, 'enamel', prof, seg=30, tint=B, shape=lambda p: V((p.x * (1 + noise.noise(p * 4) * .02), p.y * (1 + noise.noise(p * 4) * .02), p.z + (noise.noise(V((p.x * 9, p.y * 9, 1))) * .035 if p.z > H - .06 else 0))), colour=rusty(4, .35))
    for j, (z, m) in enumerate(((.13, 8), (.40, 8))):
        for i in range(m): t = (i + .5 * j) / m * 2 * pi; a.cyl('glow', .024, .008, (math.cos(t) * (R - .006), math.sin(t) * (R - .006), z), 'Z', k=1, seg=9, tint=(1., .38, .08), rot=(0, pi / 2, t), part='ember') ; ring(a, 'steel', .025, (math.cos(t) * (R - .004), math.sin(t) * (R - .004), z), .005, 10, 4, 0, .3, (0, pi / 2, t))
    a.blob('hide', (R - .04, R - .04, .06), (0, 0, .50), k=1, sub=3, sq=0, noi=.4, tint=(.05, .045, .04)); a.blob('glow', (.16, .15, .05), (0, 0, .535), k=1, sub=2, sq=0, noi=.4, tint=(1., .30, .05), part='ember')
    for i in range(6): t = i * 1.05 + .3; pole(a, (math.cos(t) * .17, math.sin(t) * .17, .46), (-math.cos(t) * .10, -math.sin(t) * .15, .76 + .05 * (i % 3)), .030, k=2 if i < 4 else 1, slot='bark', tint=(.5, .40, .34))
    [a.box('concrete', (.20, .10, .06), (math.cos(t) * .27, math.sin(t) * .27, .018), (0, 0, t), k=1, bev=.008, tint=(.8, .5, .4)) for t in (.4, 2.5, 4.6)]
def st_waterWheel(a):
    """Undershot wheel on a frame that stands in a river; the axle drives a dynamo in a painted box. The wheel turns about X."""
    A, W, R = 1.12, .52, .92
    for s in (-1, 1):
        x = s * .52
        for y in (-.78, .78): pole(a, (x, y, 0), (x, y * .10, A + .08), .055, tint=(1.0, .82, .60))
        pole(a, (x, -.60, .30), (x, .60, .30), .036, k=1); a.box('steel', (.09, .16, .12), (x, 0, A), bev=.012, tint=.62); lashing(a, (x, 0, A + .10), .075, n=4); [a.blob('stone', (.17, .13, .09), (x + .05 * s, y, .05), (0, 0, y * 3), k=1, sub=2, sq=.3, noi=.2, tint=.8) for y in (-.80, .80)]
    a.piv['rotor'] = (0, 0, A); a.cyl('steel', .032, 1.42, (.10, 0, A), 'X', seg=12, tint=.72, part='rotor'); n = 10
    for s in (-1, 1):
        x = s * W / 2 * .92; a.cyl('wood', .10, .05, (x, 0, A), 'X', k=1, seg=12, tint=.8, part='rotor')
        for r, w in ((R * .80, .030), (R * .46, .024)): ring(a, 'steel', r, (x, 0, A), w * .5, 30, 6, 2 if r > .5 else 1, (.60, .46, .38), (0, pi / 2, 0), part='rotor')
        for i in range(n // 2): t = i / (n // 2) * 2 * pi; sweep(a, 'wood', [(x, math.cos(t) * .06, A + math.sin(t) * .06), (x, math.cos(t) * R * .84, A + math.sin(t) * R * .84)], .024, 2, 6, 1, (1.1, .9, .66), part='rotor')
    for i in range(n): t = i / n * 2 * pi; a.box('planks', (W, .030, .30), (0, math.cos(t) * R * .82, A + math.sin(t) * R * .82), (-(pi / 2 - t) , 0, 0), bev=.006, tint=(.95, .80, .62), part='rotor'); a.box('steel', (.03, .040, .24), (W * .44, math.cos(t) * R * .82, A + math.sin(t) * R * .82), (-(pi / 2 - t), 0, 0), k=0, bev=.002, tint=.6, part='rotor')
    # belt drive and dynamo on the right
    lathe(a, 'steel', [(.13, -.03), (.145, -.028, 2), (.12, 0, 1), (.145, .028, 2), (.13, .03)], (.72, 0, A), (0, pi / 2, 0), 22, tint=.62, part='rotor'); a.box('planks', (.42, .52, .05), (.76, .0, .60), bev=.008, tint=.8); [pole(a, (.60 + .32 * q, y, .0), (.60 + .32 * q, y, .58), .032, k=1) for q in (0, 1) for y in (-.2, .2)]
    a.cyl('paint', .13, .30, (.80, .08, .76), 'X', seg=18, tint=(.9, 1.1, 1.0)); lathe(a, 'steel', [(.05, -.02), (.058, -.02, 2), (.045, 0, 1), (.058, .02, 2), (.05, .02)], (.72, .08, .76), (0, pi / 2, 0), 14, k=1, tint=.7); sweep(a, 'leather', [(.72, .148, A), (.72, .138, .76)], .012, 1, 4, 1, .4, flat=.3); sweep(a, 'leather', [(.72, -.148, A), (.72, .022, .76)], .012, 1, 4, 1, .4, flat=.3)
    a.box('paint', (.16, .12, .20), (.86, -.15, .73), k=1, bev=.010, tint=1.1); a.box('glow', (.05, .006, .03), (.86, -.213, .78), k=1, bev=0, tint=(.4, .95, .5), part='meter')
def st_zipPost(a):
    """End of a cable line: a braced post with a pulley head; the cable leaves from the hook on top."""
    H = 2.75; pole(a, (0, 0, 0), (0, .02, H), .085, tint=(1.05, .85, .62), seg=12)
    for t in (.5, 2.6, 4.7): pole(a, (math.cos(t) * .72, math.sin(t) * .72, 0), (math.cos(t) * .06, math.sin(t) * .06, 1.55), .046, k=2, tint=(1.1, .9, .66)); a.blob('stone', (.15, .12, .10), (math.cos(t) * .74, math.sin(t) * .74, .05), k=1, sub=2, sq=.3, noi=.2, tint=.8)
    lashing(a, (0, .01, 1.52), .12, n=5); a.box('steel', (.20, .20, .10), (0, .02, H - .02), bev=.012, tint=.60); [a.box('steel', (.016, .10, .26), (s * .05, .02, H + .14), k=1, bev=.004, tint=.7) for s in (-1, 1)]; lathe(a, 'steel', [(.085, -.028), (.095, -.026, 2), (.075, 0, 1), (.095, .026, 2), (.085, .028)], (0, .02, H + .20), (0, pi / 2, 0), 20, tint=(1.0, .75, .40)); a.cyl('steel', .016, .16, (0, .02, H + .20), 'X', k=1, seg=8, tint=.9)
    a.box('planks', (.70, .60, .05), (0, -.34, .30), bev=.010, tint=.85); [pole(a, (s * .30, y, 0), (s * .30, y, .30), .032, k=1) for s in (-1, 1) for y in (-.58, -.12)]; sweep(a, 'canvas', [(.0, .10, H - .20), (.09, .10, 2.0), (.05, .12, 1.6)], .012, 1, 6, 3, ROPE); a.box('enamel', (.26, .012, .16), (0, -.092, 1.90), k=1, bev=.004, tint=(.66, .40, .05)); a.box('enamel', (.16, .006, .030), (0, -.101, 1.90), k=0, bev=0, tint=.05)

def ic_fishingRod(a): it_fishingRod(a); [setattr(v.co, 'x', .22 + (v.co.x - .22) * .24) for bm in a.g.values() for v in bm.verts if v.co.x > .22]

TILT, ROLL = 36, 45  # the rod leans away from the eyes with the reel under it
HELD = {'fishingRod': ('rod',), 'pryBar': ('knife',)}
def save_held(name):
    src = open(os.path.join(HERE11, 'build_items_v7.py')).read(); i = src.index('def write_held'); body = src[i:src.index('# ------------------------------------------------------------------ output', i)].replace("elif h[0] == 'knife':", "elif h[0] == 'rod': M = AX(Y, -Z, -X) @ Matrix.Rotation(math.radians(ROLL), 4, 'X') @ Matrix.Rotation(math.radians(TILT), 4, 'Y') @ Matrix.Translation((.130, 0, -.035))\n        elif h[0] == 'knife':")
    exec(compile(body, 'held11', 'exec'), globals()); write_held(name)
def write11(name, prefix):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, (n, fn) in enumerate([(k[3:], v) for k, v in globals().items() if k.startswith(prefix) and k not in V7]):
        for lod in range(3): a = Asset(n, lod, 1100 + i); fn(a); ground(a); a.finish()
    save(name)
for g in (argv[1] if len(argv) > 1 else 'items_v11,stations_v11,held_v11').split(','):
    if g == 'items_v11': write11(g, 'it_')
    elif g == 'stations_v11': write11(g, 'st_')
    elif g == 'icons_v11': write11(g, 'ic_')
    elif g == 'held_v11': save_held(g)
