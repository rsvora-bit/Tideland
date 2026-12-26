# Tideland world art (v0.20, ocean): bicycle for the roads. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_bike_v15.py -- <outDir>
# Frame of the bicycle: x right, y up from the ground, front at -z. Helpers are those of build_craft_v15.py, which is only read.
# Moving parts, turned by the game about the pivots of bikeView.ts: steer, wheelF, wheelR, crank, hands, thighL/R, shinL/R.
import os
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_craft_v15.py')).read().split('# ------------------------------------------------------------------ kayak')[0], 'craft15', 'exec'))
PAINT, CREAM, R0 = (.10, .30, .26), (.86, .80, .64), .335
def wheel_(a, z, part, x=0.):
    ring = lambda r, n: [(x, R0 + math.sin(i / n * 2 * pi) * r, z + math.cos(i / n * 2 * pi) * r) for i in range(n)]
    S(a, 'leather', ring(R0 - .020, 18), .0205, 2, 10, (.075, .075, .075), True, part, 2); S(a, 'steel', ring(R0 - .043, 18), .0105, 1, 7, .85, True, part, 2); C(a, 'steel', .021, .074, x, R0, z, 'X', 1, 12, tint=.75, part=part); [C(a, 'steel', .034, .006, x + s * .030, R0, z, 'X', 1, 14, tint=.8, part=part) for s in (-1, 1)]
    for i in range(20):
        q = i / 20 * 2 * pi; w = q + (.42 if i % 2 else -.42); s = 1 if i % 4 < 2 else -1; T(a, 'steel', [(x + s * .030, R0 + math.sin(w) * .030, z + math.cos(w) * .030), (x, R0 + math.sin(q) * (R0 - .045), z + math.cos(q) * (R0 - .045))], .0021 if a.lod == 0 else .003, 1 if i % 2 else 0, 4, .9, part)
    B(a, 'enamel', x + .012, R0 + .20, z, .004, .035, .055, (.95, .45, .08), k=1, bev=.002, part=part)
def guard(a, z, q0, q1, part=''):
    """Mudguard: a bowed strip over the wheel."""
    n = [16, 8, 4][a.lod]; vs, F, uv = [], [], []
    for i in range(n + 1):
        q = q0 + (q1 - q0) * i / n
        for j in range(5): u = (j - 2) / 2; r = R0 + .030 - .010 * u * u; vs.append(V(P(u * .030, R0 + math.sin(q) * r, z + math.cos(q) * r))); uv.append((u * .03, q * .36))
    for i in range(n):
        for j in range(4): k = i * 5 + j; F += [[k, k + 1, k + 6, k + 5]]
    skin(a, 'enamel', vs, F, uv, tint=CREAM, part=part, fix=False, colour=wear(23, .04)); skin(a, 'enamel', [V((v.x, (v.y + z) * .985 - z, R0 + (v.z - R0) * .985)) for v in vs], [f[::-1] for f in F], uv, tint=(.30, .29, .26), part=part, fix=False)
def tr_bicycle(a):
    F, Rr, BB, SEAT, HEAD, FOOT = (0, R0, -.555), (0, R0, .505), (0, .285, .085), (0, .80, .245), (0, .865, -.355), (0, .665, -.420); t = lambda p, q, r, tint=PAINT, k=2, part='': T(a, 'enamel', [p, q], r, k, 12, tint, part)
    t(BB, SEAT, .0165); t((0, .745, .230), (0, .835, -.365), .0165); t(BB, (0, .690, -.412), .0195); t(FOOT, HEAD, .0215); C(a, 'enamel', .026, .078, *BB, 'X', 2, 14, tint=PAINT)
    for s in (-1, 1): t((s * .022, BB[1], BB[2] + .02), (s * .052, R0, .505), .010); t((s * .016, .735, .226), (s * .052, R0, .505), .0085); C(a, 'steel', .013, .016, s * .060, R0, .505, 'X', 1, 8, tint=.8)
    [N(a, 'enamel', [(.0225, -.012), (.0250, -.010), (.0250, .010), (.0225, .012)], x, y, z, 'Y', 1, 14, 1, CREAM) for x, y, z in ((0, .855, -.358),)]
    # seat with springs, carrier, chain guard, stand
    T(a, 'steel', [(0, .79, .242), (0, .915, .285)], .0125, 1, 10, .9); a.blob('leather', (.118, .150, .034), P(0, .955, .330), k=2, sub=3, sq=.55, tint=(.36, .18, .09)); a.blob('leather', (.036, .115, .026), P(0, .960, .200), k=2, sub=3, sq=.4, tint=(.36, .18, .09))
    for s in (-1, 1):
        S(a, 'steel', [(s * .062 + math.cos(i * 1.2) * .017, .905 + i * .0032, .385 + math.sin(i * 1.2) * .017) for i in range(12)], .0032, 0, 5, .9, n=2); T(a, 'steel', [(0, .915, .285), (s * .062, .902, .385)], .006, 1, 6, .8)
        S(a, 'steel', [(s * .055, .745, .300), (s * .062, .745, .46), (s * .062, .745, .80), (s * .020, .745, .83)], .0065, 1, 7, .55, n=4); T(a, 'steel', [(s * .062, .745, .66), (s * .056, R0, .505)], .0055, 1, 6, .55)
    [T(a, 'steel', [(-.062, .745, z), (.062, .745, z)], .005, 1, 6, .55) for z in (.42, .54, .66, .78)]; guard(a, .505, -.10, 2.65); T(a, 'steel', [(-.045, .275, .13), (-.105, .02, .20)], .008, 1, 7, .7)
    N(a, 'steel', [(.0, -.002), (.088, -.002), (.092, 0), (.088, .002), (0, .002)], .040, BB[1], BB[2], 'X', 1, 26, 1, .75, 'crank'); N(a, 'steel', [(.0, -.003), (.040, -.003), (.042, 0), (.040, .003), (0, .003)], .040, R0, .505, 'X', 1, 16, 1, .7, 'wheelR')
    [T(a, 'steel', [(.040, BB[1] + s * .089, BB[2]), (.040, R0 + s * .040, .505)], .0042, 1, 5, .35) for s in (-1, 1)]; S(a, 'enamel', [(.052, BB[1] + .112, BB[2] - .06), (.052, BB[1] + .118, BB[2] + .04), (.052, R0 + .070, .40), (.052, R0 + .045, .46)], .012, 1, 7, CREAM, n=4, flat=.35)
    for s in (-1, 1): T(a, 'steel', [(s * .058, BB[1], BB[2]), (s * .070, BB[1] + s * .165, BB[2])], .0095, 2, 8, .85, 'crank'); C(a, 'steel', .008, .10, s * .115, BB[1] + s * .165, BB[2], 'X', 1, 8, tint=.7, part='crank'); B(a, 'leather', s * .118, BB[1] + s * .165, BB[2], .082, .022, .066, (.07, .07, .07), k=1, bev=.005, part='crank')
    C(a, 'steel', .012, .13, 0, *BB[1:], 'X', 1, 10, tint=.8, part='crank'); wheel_(a, .505, 'wheelR')
    # fork, stem, bar, lamp, bell, front mudguard
    for s in (-1, 1): S(a, 'enamel', [(s * .012, .672, -.418), (s * .048, .640, -.428), (s * .050, .52, -.468), (s * .050, R0, -.555)], .0105, 2, 9, PAINT, n=3, part='steer'); C(a, 'steel', .012, .016, s * .058, R0, -.555, 'X', 1, 8, tint=.8, part='steer')
    T(a, 'steel', [(0, .86, -.357), (0, .985, -.316)], .0125, 2, 10, .95, 'steer'); C(a, 'steel', .021, .05, 0, .985, -.316, 'X', 1, 10, tint=.85, part='steer')
    S(a, 'steel', [(-.300, 1.015, -.165), (-.285, 1.020, -.255), (-.200, 1.030, -.330), (-.085, .995, -.330), (0, .985, -.318), (.085, .995, -.330), (.200, 1.030, -.330), (.285, 1.020, -.255), (.300, 1.015, -.165)], .0110, 2, 10, .95, part='steer', n=5)
    for s in (-1, 1): T(a, 'leather', [(s * .290, 1.018, -.232), (s * .301, 1.015, -.120)], .0168, 2, 12, (.34, .16, .08), 'steer'); S(a, 'steel', [(s * .268, 1.022, -.290), (s * .245, 1.000, -.30), (s * .258, .985, -.215), (s * .270, .985, -.165)], .0045, 1, 6, .85, part='steer', n=3)
    S(a, 'leather', [(.245, 1.0, -.30), (.16, 1.02, -.43), (.04, .93, -.44), (.03, .74, -.44)], .0036, 1, 5, .05, part='steer', n=5); a.blob('steel', (.026, .026, .018), P(-.135, 1.030, -.322), k=1, sub=2, sq=0, tint=1., part='steer')
    N(a, 'steel', [(0, -.055), (.028, -.050), (.043, -.020), (.047, .022), (.043, .026)], 0, .905, -.425, 'Z', -1, 20, 2, .9, 'steer'); C(a, 'glow', .038, .006, 0, .905, -.449, 'Z', 1, 18, tint=(1., .9, .66), part='steer'); T(a, 'steel', [(0, .905, -.40), (0, .905, -.345)], .009, 1, 7, .8, 'steer'); guard(a, -.555, .20, 2.05, 'steer'); wheel_(a, -.555, 'wheelF')
    B(a, 'glow', 0, .60, .815, .05, .05, .012, (.9, .06, .03), k=1, bev=.004)
    if a.lod == 0:
        [fist(a, (s * .296, 1.0165, -.176), (.10 * s, 0, 1), (s * .27, 1.10, .16), 'hands') for s in (-1, 1)]
        # legs of the rider, straight down from the hip and from the knee; the game sets them on the pedals
        for s, n in ((-1, 'L'), (1, 'R')):
            S(a, 'canvas', [(s * .10, .96, .24), (s * .10, .85, .24), (s * .10, .70, .24), (s * .10, .52, .24)], lambda t: .082 - .024 * t, 1, 14, (.17, .20, .22), n=4, part='thigh' + n); S(a, 'canvas', [(s * .10, .55, .24), (s * .10, .47, .24), (s * .10, .33, .245), (s * .10, .16, .24)], lambda t: .060 - .012 * t, 1, 14, (.17, .20, .22), n=4, part='shin' + n)
            S(a, 'leather', [(s * .10, .22, .24), (s * .10, .13, .24), (s * .10, .075, .215), (s * .10, .062, .10), (s * .10, .060, .04)], lambda t: .052 - .010 * t, 1, 12, (.20, .13, .08), n=4, part='shin' + n); B(a, 'leather', s * .10, .028, .135, .085, .022, .25, (.05, .05, .05), k=1, bev=.008, part='shin' + n)
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for lod in range(3): a = Asset('bicycle', lod, 1600); tr_bicycle(a); a.finish()
save('bike_v15')
