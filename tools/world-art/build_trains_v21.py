# Tideland world art (v0.21): the four engines of build_trains_v12.py again, each with a cab of its own. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_trains_v21.py -- <outDir> [<engine>,...]
# The outside is that of v0.20: its script is only read. New are the lining, the desk, the gauges, the levers, the seat, half doors that
# slide and wipers that move. Places of everything that moves are written down in src/world/cabs.ts too; a test compares both.
import os, sys
HERE21 = os.path.dirname(os.path.abspath(__file__)); SRC = open(os.path.join(HERE21, 'build_trains_v12.py')).read().replace("__file__", "HERE21 + '/x'")
def swap(a, b):
    global SRC
    assert SRC.count(a) == 1, (SRC.count(a), a[:70]); SRC = SRC.replace(a, b)
swap("MINT if y1 > F + 1.0 else (.24, .30, .27)", "LOOK['top'] if y1 > F + 1.0 else LOOK['low']")
swap("W * 2 - .14, .02, z1 - z0 - .1, MINT", "W * 2 - .14, .02, z1 - z0 - .1, LOOK['top']")
swap("y1 - y0 - .01, .012, MINT", "y1 - y0 - .01, .012, LOOK['top']")
swap("    for s in (-1, 1): T(a, 'plastic', [(s * .42, sill - .03, z1 + .015)", "    for s in (): T(a, 'plastic', [(s * .42, sill - .03, z1 + .015)")
swap("    desk(a, z1 - .075, F, W, sill)\n", "    inside(a, z0, z1, F, W, top, sill, head, d0, d1, body)\n")
LOOK = {}
exec(compile(SRC.split('# ------------------------------------------------------------------ wagons')[0], 'build_trains_v12', 'exec'))

AMBER, BRASS, BLACK, RED = (1.1, .62, .05), (1.05, .72, .30), (.05, .05, .055), (1.25, .07, .04)
LOOKS = {'metro': dict(top=(.46, .45, .37), low=(.17, .18, .175)), 'open': dict(top=(.98, .90, .70), low=(.42, .25, .13)), 'covered': dict(top=(.70, .69, .62), low=(.34, .11, .065)), 'heavy': dict(top=(.60, .65, .69), low=(.12, .16, .22))}
# Dials: place on the board in metres (driver's right is -x), radius.
DIALS = {'metro': [(0, 0, .108), (.211, 0, .078), (-.211, 0, .078)], 'open': [(.400, .022, .094), (-.400, .022, .094), (.140, .018, .080), (-.140, .018, .080)], 'covered': [(.400, .022, .094), (-.400, .022, .094)], 'heavy': [(.1115, 0, .106), (-.1115, 0, .106)]}
TILT = .42

def inside(a, z0, z1, F, W, top, sill, head, d0, d1, body):
    kind = LOOK['kind']; z = z1 - .075; y = F + .80; c, s_ = math.cos(TILT), math.sin(TILT); M = lambda u, v, w: (u, y + .305 + v * c + w * s_, z - .22 - w * c + v * s_)
    at = lambda x, h, d: (x, F + h, z - d)
    def piv(name, x, h, d): a.piv[name] = P(*at(x, h, d))
    # half doors: painted outside, lined inside; the game slides them along the wall
    for name, s in (('doorL', 1), ('doorR', -1)):
        x, zm, w = s * (W - .100), (d0 + d1) / 2, d1 - d0 - .02; a.piv[name] = P(x, F, zm)
        B(a, 'enamel', x + s * .006, F + .54, zm, .012, 1.02, w, body, part=name); B(a, 'enamel', x - s * .006, F + .54, zm, .012, 1.02, w, LOOK['low'], part=name, k=1)
        B(a, 'steel', x, F + 1.055, zm, .034, .03, w, IRON, part=name); B(a, 'steel', x, F + .04, zm, .034, .03, w, IRON, part=name, k=1); [B(a, 'steel', x, F + .55, zm + q * (w / 2 - .012), .034, 1.0, .024, IRON, part=name, k=1) for q in (-1, 1)]
        T(a, 'steel', [(x - s * .03, F + .78, zm - .25), (x - s * .03, F + .92, zm - .25)], .010, 1, 7, GREY, part=name); B(a, 'steel', s * (W - .115), F + 1.085, d1 + (d1 - d0) / 2 + .01, .02, .025, d1 - d0, DARK, k=1)  # the rail of the door ends at the post: nothing crosses the open way
    # wipers: arm and blade about a pivot below the glass
    for name, s in (('wiperL', 1), ('wiperR', -1)):
        x = s * .42; a.piv[name] = P(x, sill - .03, z1 + .015); C(a, 'steel', .018, .03, x, sill - .03, z1 + .012, 'Z', k=1, seg=10, tint=DARK)
        T(a, 'plastic', [(x, sill - .03, z1 + .018), (x + .30, sill + .015, z1 + .016)], .008, 1, 5, RUBBER, part=name); T(a, 'plastic', [(x + .10, sill + .005, z1 + .010), (x + .50, sill + .030, z1 + .010)], .007, 1, 5, RUBBER, part=name)
    dials = DIALS[kind]; rim = {'metro': (.30, .30, .31), 'open': BRASS, 'covered': .8, 'heavy': (.10, .11, .12)}[kind]
    for u, v, r in dials: p = M(u, v, .000); ring(a, 'steel', r + .013, P(*p), .012, 28, 8, 1, rim, (pi / 2 + TILT, 0, 0))
    def knob(name, x, h, d, tint, r=.030): N(a, 'steel', [(r * 1.5, 0), (r * 1.5, .012, 2), (r * 1.15, .016)], *at(x, h - .012, d), 'Y', 1, 16, 1, .5); piv(name, x, h, d); N(a, 'plastic', [(r, 0), (r, .018, 2), (r * .73, .026, 2), (0, .028)], *at(x, h, d), 'Y', 1, 14, 1, tint, name)
    def toggle(name, x, h, d, tint=1.1): piv(name, x, h, d); C(a, 'steel', .024, .012, *at(x, h - .006, d), k=1, seg=12, tint=.5); T(a, 'steel', [at(x, h, d), at(x, h + .048, d)], .008, 1, 6, tint, part=name); a.blob('plastic', (.020, .020, .020), P(*at(x, h + .05, d)), sub=2, sq=0, tint=tint if isinstance(tint, tuple) else (.8, .8, .78), part=name)
    def mushroom(x, h, d): B(a, 'enamel', *at(x, h - .004, d), .10, .008, .10, AMBER, k=1); piv('stop', x, h, d); N(a, 'plastic', [(.016, 0), (.016, .026, 2), (.038, .033, 2), (.038, .048, 2), (0, .054)], *at(x, h, d), 'Y', 1, 18, 1, RED, 'stop')
    def fan(x, h, d, r, tint, wall=True):
        """Small fan that looks at the driver: guard, hub and blades about z."""
        piv('rotor', x, h, d); q = at(x, h, d); C(a, 'plastic', .045, .10, x, F + h, z - d + .07, 'Z', k=1, seg=14, tint=tint); C(a, 'steel', .024, .03, *q, 'Z', k=1, seg=12, tint=.5, part='rotor')
        for i in range(4): t = i * pi / 2 + .4; B(a, 'plastic', x + math.cos(t) * r * .52, F + h + math.sin(t) * r * .52, z - d, r * .80, r * .42, .008, (.12, .12, .13) if kind != 'open' else BRASS, k=1, bev=0, roll=-t, pitch=.0, part='rotor')
        for rr_, dd in ((r, -.03), (r, .03), (r * .66, -.042), (r * .33, -.048)): ring(a, 'steel', rr_, P(x, F + h, z - d + dd), .0045, 24, 5, 1, .8 if kind != 'open' else BRASS, (pi / 2, 0, 0))
        for i in range(8): t = i * pi / 4; T(a, 'steel', [(x + math.cos(t) * r, F + h + math.sin(t) * r, z - d + .03), (x + math.cos(t) * r, F + h + math.sin(t) * r, z - d - .03), (x + math.cos(t) * r * .3, F + h + math.sin(t) * r * .3, z - d - .049)], .003, 0, 4, .8)
        if wall: S(a, 'steel', [(x, F + h, z - d + .10), (x, F + h + .06, z - d + .16), (x, F + h + .16, z - d + .17)], .013, 1, 7, IRON)
    def bottle(x, d): N(a, 'enamel', [(.0, 0), (.062, .004, 2), (.065, .03, 2), (.065, .34, 2), (.05, .39, 2), (.018, .41, 1), (.018, .45)], x, F + .05, z - d, 'Y', 1, 16, 2, (1.1, .08, .04)); S(a, 'plastic', [(x, F + .47, z - d), (x - .08, F + .44, z - d + .02), (x - .09, F + .20, z - d + .04)], .011, 0, 6, RUBBER)
    q = z - 1.62
    if kind == 'metro':
        # Tunnel cart: bare steel, two tram controllers that turn, gauges in round cans, a cord for the horn, a folding seat.
        B(a, 'steel', 0, F + .38, z - .20, W * 2 - .34, .76, .32, (.22, .23, .235)); B(a, 'steel', 0, y + .02, z - .27, W * 2 - .24, .04, .52, (.40, .41, .41), bev=.008); stripes(a, 0, y + .018, z - .533, W * 2 - .26, .036, .008, 18)
        [B(a, 'steel', x * .30, F + .40, z - .366, .24, .58, .012, (.19, .195, .20), k=1) for x in (-1, 0, 1)]; bolts(a, [(x * .30 + e * .10, F + .40 + r * .26, z - .374) for x in (-1, 0, 1) for e in (-1, 1) for r in (-1, 1)], 'Z', .010, .5)
        B(a, 'steel', *M(0, -.004, -.045), .66, .25, .05, (.12, .12, .125), pitch=TILT, bev=.012, k=2); [T(a, 'steel', [M(u, v, -.10), M(u, v, -.002 - .3 * (r + .012))], r + .012, 2, 26, (.10, .10, .105)) for u, v, r in dials]
        for s in (-1, 1): B(a, 'steel', *M(s * .43, 0, -.03), .17, .22, .06, (.16, .16, .165), pitch=TILT, bev=.010); T(a, 'steel', [(s * .25, y + .02, z - .16), (s * .25, y + .25, z - .13)], .018, 1, 8, IRON)
        for name, x, tint in (('power', .62, BRASS), ('brake', -.62, RED)):
            C(a, 'steel', .085, 1.0, x, F + .50, z - .34, seg=20, tint=(.20, .22, .20)); C(a, 'steel', .098, .035, x, F + .985, z - .34, seg=22, tint=BRASS); piv(name, x, 1.0, .34)
            C(a, 'steel', .030, .05, *at(x, 1.03, .34), seg=12, tint=.55, part=name); T(a, 'steel', [at(x, 1.05, .34), at(x, 1.06, .50)], .014, 2, 8, BRASS, part=name); T(a, 'wood', [at(x, 1.05, .50), at(x, 1.16, .50)], .021, 2, 10, tint if name == 'brake' else (.35, .18, .10), part=name)
            for i in range(8): t = -.95 + i * .27; B(a, 'enamel', x + math.sin(t) * .075, F + 1.004, z - .34 - math.cos(t) * .075, .006, .003, .022, CREAM, k=0, bev=0, yaw=t)
        piv('horn', .30, 1.72, .46); T(a, 'canvas', [at(.30, 1.99, .46), at(.30, 1.74, .46)], .006, 1, 5, (.8, .72, .55), part='horn'); T(a, 'wood', [at(.25, 1.72, .46), at(.35, 1.72, .46)], .018, 1, 9, RED, part='horn')
        B(a, 'steel', *at(-.18, .885, .43), .34, .09, .12, (.17, .17, .175), k=2); toggle('light', -.28, .935, .43); toggle('fan', -.14, .935, .43, BRASS); mushroom(.16, .845, .44)
        fan(.88, 1.66, .20, .13, DARK); bottle(-W + .20, .62)
        [S(a, 'plastic', [(-W + .12 + i * .035, F + .1, z - .05), (-W + .12 + i * .035, head - .02, z - .05), (-W + .20 + i * .03, top - .06, z - .20), (-W + .20 + i * .03, top - .06, z0 + .1)], .012, 1, 6, (RUBBER, (.5, .28, .03), RUBBER, (.4, .05, .04))[i]) for i in range(4)]
        # caged lamp and the folding seat
        for t in (0, 1): ring(a, 'steel', .17 - t * .05, P(0, top - .06 - t * .05, z0 + .55), .006, 20, 5, 1, IRON, (0, 0, 0))
        B(a, 'steel', .30, F + .52, q + .02, .40, .035, .34, (.14, .14, .145)); B(a, 'canvas', .30, F + .548, q + .02, .36, .03, .30, (.36, .30, .18), bev=.012); [T(a, 'steel', [(.30 + e * .16, F + .02, q - .10), (.30 + e * .16, F + .50, q + .14)], .013, 1, 7, IRON) for e in (-1, 1)]
    elif kind == 'open':
        # Cart of the open line: boards, brass rims, a long lever from the floor and a hand wheel for the brake.
        for i in range(8): B(a, 'planks', -(W - .20) + (i + .5) * (W * 2 - .40) / 8, F + .39, z - .43, (W * 2 - .40) / 8 - .006, .78, .03, .62 + .13 * (i * 5 % 3), k=2, bev=.004)
        B(a, 'planks', 0, F + .40, z - .22, W * 2 - .42, .78, .38, .4, k=2, bev=0); [B(a, 'planks', 0, y + .03, z - .085 - i * .155, W * 2 - .24, .05, .150, .92 + .10 * (i % 2), k=2, bev=.006) for i in range(3)]; B(a, 'steel', 0, y + .03, z - .478, W * 2 - .24, .054, .014, BRASS, k=1)
        B(a, 'planks', *M(0, 0, -.030), 1.10, .27, .05, 1.05, pitch=TILT, bev=.012); [B(a, 'planks', s * .47, y + .13, z - .15, .06, .24, .16, .6, k=1) for s in (-1, 1)]; bolts(a, [M(s * .525, v, 0) for s in (-1, 1) for v in (-.1, .1)], 'Z', .009, BRASS)
        [T(a, 'steel', [M(u, v, -.05), M(u, v, .003 - .3 * (r + .010))], r + .010, 2, 26, BRASS) for u, v, r in dials]
        piv('power', .64, .80, .52); B(a, 'steel', *at(.64, .815, .52), .10, .03, .30, IRON, k=1); [B(a, 'steel', .64 + e * .035, F + .84, z - .52, .008, .07, .28, BRASS, k=1) for e in (-1, 1)]; T(a, 'steel', [at(.64, .80, .52), at(.64, 1.16, .52)], .014, 2, 8, .8, part='power'); a.blob('wood', (.064, .064, .085), P(*at(.64, 1.20, .52)), sub=3, sq=0, tint=(.55, .20, .08), part='power'); T(a, 'steel', [at(.64, 1.02, .555), at(.64, 1.17, .545)], .006, 1, 6, BRASS, part='power')
        piv('brake', -.64, 1.10, .40); ring(a, 'steel', .150, P(*at(-.64, 1.10, .40)), .014, 30, 8, 2, RED, (pi / 2, 0, 0), part='brake'); C(a, 'steel', .034, .05, *at(-.64, 1.10, .40), 'Z', seg=14, tint=BRASS, part='brake')
        [T(a, 'steel', [at(-.64, 1.10, .40), at(-.64 + math.cos(t) * .148, 1.10 + math.sin(t) * .148, .40)], .009, 1, 7, RED, part='brake') for t in (pi / 2, pi * 7 / 6, pi * 11 / 6)]; T(a, 'wood', [at(-.64, 1.248, .40), at(-.64, 1.248, .48)], .015, 1, 9, (.5, .22, .10), part='brake'); T(a, 'steel', [at(-.64, 1.10, .39), at(-.64, 1.10, .10)], .020, 2, 9, IRON); B(a, 'steel', *at(-.64, .97, .12), .09, .30, .06, IRON, k=1)
        knob('horn', .30, .87, .42, BRASS, .034); toggle('light', -.28, .87, .42, BRASS); toggle('fan', -.14, .87, .42, BRASS); mushroom(.14, .865, .42)
        fan(.94, 1.03, .26, .10, BRASS, False); C(a, 'steel', .012, .14, .94, F + .93, z - .20, k=1, seg=8, tint=BRASS); C(a, 'steel', .055, .015, .94, F + .865, z - .20, k=1, seg=16, tint=BRASS); bottle(W - .20, .62)
        # map in a frame, mug, stool with a fleece
        B(a, 'planks', W - .098, F + 1.02, d1 + .40, .014, .30, .44, .7, k=1); B(a, 'canvas', W - .107, F + 1.02, d1 + .40, .006, .25, .38, (1.0, .92, .70), k=1, bev=0); N(a, 'enamel', [(.032, 0), (.036, .005, 2), (.036, .08, 2), (.031, .08), (.029, .012), (0, .010)], *at(-.95, .855, .20), 'Y', 1, 16, 1, (.75, .20, .10))
        [T(a, 'planks', [(e * .19, F + .02, q + r * .17), (e * .13, F + .56, q + r * .12)], .022, 2, 7, .7) for e in (-1, 1) for r in (-1, 1)]; C(a, 'planks', .20, .045, 0, F + .57, q, seg=20, tint=.8); a.blob('leather', (.42, .40, .07), P(0, F + .61, q), sub=4, sq=.4, noi=.10, tint=(.85, .78, .62))
    elif kind == 'covered':
        # Goods cart: the known grey desk with its green display, now with raised levers, papers and a ceiling fan.
        B(a, 'steel', 0, F + .40, z - .24, W * 2 - .30, .80, .42, (.30, .34, .31)); B(a, 'plastic', 0, y + .035, z - .28, W * 2 - .24, .07, .56, (.46, .45, .40), bev=.02); [B(a, 'steel', x * .55, F + .40, z - .456, .50, .66, .010, (.38, .42, .38), k=1) for x in (-1, 0, 1)]; bolts(a, [(x * .55 + e * .21, F + .40 + r * .29, z - .464) for x in (-1, 0, 1) for e in (-1, 1) for r in (-1, 1)], 'Z', .010)
        B(a, 'plastic', 0, y + .285, z - .165, 1.10, .29, .13, (.42, .40, .34), pitch=TILT, bev=.03); B(a, 'steel', 0, y + .11, z - .15, .30, .20, .10, DARK, k=1); p = M(0, .02, .002); [B(a, 'steel', p[0] + e * .205, p[1], p[2], .012, .20, .02, .45, k=1, pitch=TILT) for e in (-1, 1)]; [B(a, 'steel', 0, *M(0, .02 + e * .10, .002)[1:], .42, .012, .02, .45, k=1, pitch=TILT) for e in (-1, 1)]
        for name, x, tint in (('power', .66, BLACK), ('brake', -.66, RED)):
            B(a, 'steel', *at(x, .95, .36), .15, .16, .30, (.32, .35, .32), bev=.02); B(a, 'plastic', *at(x, 1.032, .36), .024, .006, .26, .02, k=1, bev=0); [B(a, 'enamel', x + .05, F + 1.033, z - .47 + i * .036, .03, .004, .006, CREAM, k=0, bev=0) for i in range(7)]
            piv(name, x, 1.0, .36); T(a, 'steel', [at(x, 1.0, .36), at(x, 1.19, .36)], .013, 2, 8, .85, part=name); T(a, 'plastic', [at(x - .055, 1.20, .36), at(x + .055, 1.20, .36)], .024, 2, 12, tint, part=name)
        knob('horn', .30, .885, .46, AMBER); toggle('light', -.28, .885, .46); toggle('fan', -.14, .885, .46, (.2, .45, .9)); mushroom(.14, .877, .46)
        fan(.86, 1.86, .26, .15, (.75, .74, .68)); bottle(W - .20, .62)
        # delivery notes on a clip, a calendar, the padded seat
        B(a, 'wood', *at(-.98, .885, .30), .22, .012, .30, .8, k=1, yaw=.15); B(a, 'canvas', *at(-.98, .894, .30), .19, .005, .26, (1.1, 1.08, 1.0), k=1, bev=0, yaw=.15); B(a, 'steel', *at(-.965, .905, .175), .08, .018, .03, .8, k=1, yaw=.15); B(a, 'canvas', -W + .092, F + 1.0, d1 + .36, .006, .34, .24, (1.1, 1.05, .95), k=1, bev=0); B(a, 'enamel', -W + .096, F + 1.13, d1 + .36, .006, .08, .24, (.75, .12, .07), k=1, bev=0)
        C(a, 'steel', .04, .50, 0, F + .26, q, seg=12, tint=IRON); C(a, 'steel', .20, .02, 0, F + .02, q, seg=18, tint=IRON); a.blob('leather', (.46, .42, .10), P(0, F + .53, q), sub=4, sq=.75, tint=(.42, .17, .10)); a.blob('leather', (.44, .09, .40), P(0, F + .84, q - .22), (.12, 0, 0), sub=4, sq=.75, tint=(.42, .17, .10)); T(a, 'steel', [(0, F + .5, q - .16), (0, F + .8, q - .25)], .018, 1, 7, IRON)
    else:
        # Heavy engine: a dark wrap-round console with a hood, two screens, a pair of big gauges, thick levers and an armchair.
        B(a, 'steel', 0, F + .39, z - .22, W * 2 - .30, .78, .38, (.15, .17, .20)); B(a, 'plastic', 0, y + .03, z - .28, W * 2 - .24, .06, .56, (.13, .14, .155), bev=.025); [B(a, 'steel', x * .55, F + .40, z - .416, .50, .62, .010, (.20, .23, .27), k=1) for x in (-1, 0, 1)]; B(a, 'enamel', 0, y - .015, z - .565, W * 2 - .26, .022, .010, (.95, .55, .06), k=1, bev=0)
        B(a, 'plastic', 0, y + .285, z - .165, 1.16, .30, .13, (.12, .13, .145), pitch=TILT, bev=.03); B(a, 'plastic', *M(0, .150, .030), 1.20, .025, .16, (.09, .095, .105), pitch=TILT, bev=.010); [B(a, 'plastic', *M(s * .595, .01, .010), .03, .27, .14, (.09, .095, .105), pitch=TILT, bev=.010, k=1) for s in (-1, 1)]
        for s in (-1, 1):
            [B(a, 'plastic', *M(s * .382 + e * .134, 0, .001), .012, .21, .016, (.06, .065, .07), pitch=TILT, k=1) for e in (-1, 1)]; [B(a, 'plastic', *M(s * .382, e * .104, .001), .28, .012, .016, (.06, .065, .07), pitch=TILT, k=1) for e in (-1, 1)]; B(a, 'plastic', s * .82, y + .12, z - .30, .30, .16, .44, (.13, .14, .155), bev=.03, yaw=-s * .0)
        for name, x, tint in (('power', .74, AMBER), ('brake', -.74, RED)):
            B(a, 'steel', *at(x, 1.005, .32), .13, .012, .32, .30, k=1); B(a, 'plastic', *at(x, 1.013, .32), .03, .006, .28, .02, k=1, bev=0); [B(a, 'enamel', x + .048, F + 1.013, z - .455 + i * .038, .03, .004, .007, (1.1, 1.1, 1.05), k=0, bev=0) for i in range(8)]
            piv(name, x, .98, .32); B(a, 'steel', *at(x, 1.09, .32), .030, .20, .045, .75, part=name, bev=.008); T(a, 'plastic', [at(x - .07, 1.20, .32), at(x + .07, 1.20, .32)], .031, 2, 14, BLACK, part=name); [C(a, 'plastic', .034, .018, *at(x + e * .062, 1.20, .32), 'X', k=1, seg=14, tint=tint, part=name) for e in (-1, 1)]
        piv('horn', .90, 1.0, .34); C(a, 'steel', .020, .03, *at(.90, 1.01, .34), k=1, seg=10, tint=.5); T(a, 'steel', [at(.90, 1.0, .34), at(.90, 1.12, .34)], .009, 1, 7, .9, part='horn'); a.blob('plastic', (.045, .045, .045), P(*at(.90, 1.135, .34)), sub=2, sq=0, tint=AMBER, part='horn')
        toggle('light', -.28, .87, .46); toggle('fan', -.14, .87, .46, (.2, .45, .9)); [toggle(f'spare{i}', x, .87, .46) for i, x in enumerate((.30, .38, .46))]; mushroom(.12, .864, .46); [a.piv.pop(f'spare{i}') for i in range(3)]
        fan(1.0, 1.72, .20, .13, (.12, .13, .14)); bottle(W - .20, .70)
        # radio with its hand set, papers, sun shades, armchair
        B(a, 'plastic', -.62, top - .15, z - .17, .34, .13, .22, (.09, .095, .10), bev=.012); B(a, 'glow', -.68, top - .135, z - .282, .13, .035, .004, (.25, .9, 1.0), k=1, bev=0); [C(a, 'plastic', .014, .02, -.52 - i * .045, top - .185, z - .285, 'Z', k=1, seg=10, tint=.5) for i in range(2)]
        B(a, 'plastic', -.42, top - .16, z - .24, .05, .12, .045, (.10, .10, .11), k=1); S(a, 'plastic', [(-.42, top - .22, z - .24), (-.44, top - .36, z - .22), (-.50, top - .34, z - .20), (-.54, top - .21, z - .20)], .006, 0, 5, RUBBER); [B(a, 'plastic', s * .30 - (.12 if s < 0 else 0), head - .045, z - .04, .46, .13, .012, (.10, .16, .15), k=1, pitch=.25) for s in (1,)]
        C(a, 'steel', .055, .34, 0, F + .19, q, seg=14, tint=IRON); C(a, 'steel', .24, .03, 0, F + .025, q, seg=20, tint=IRON); a.blob('leather', (.54, .50, .15), P(0, F + .46, q), sub=4, sq=.8, tint=(.10, .11, .13)); a.blob('leather', (.52, .14, .62), P(0, F + .84, q - .25), (.12, 0, 0), sub=4, sq=.8, tint=(.10, .11, .13)); a.blob('leather', (.32, .11, .18), P(0, F + 1.25, q - .31), (.12, 0, 0), sub=3, sq=.8, tint=(.10, .11, .13))
        [(a.blob('leather', (.09, .34, .07), P(e * .31, F + .70, q + .0), sub=3, sq=.8, tint=(.10, .11, .13)), T(a, 'steel', [(e * .31, F + .68, q - .05), (e * .27, F + .45, q - .08)], .016, 1, 7, IRON)) for e in (-1, 1)]

ONLY = argv[1].split(',') if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for i, n in enumerate(('metro', 'open', 'covered', 'heavy')):
    if ONLY and n not in ONLY: continue
    LOOK.clear(); LOOK.update(LOOKS[n], kind=n)
    for lod in range(3): a = Asset(n, lod, 2100 + i); globals()['tr_' + n](a); a.finish()
save('trains_v21' if not ONLY else 'part21_' + ONLY[0])
