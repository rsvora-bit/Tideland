# Tideland world art (v0.20): four locomotives, seven wagons, bogie and axle of the island railway. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_trains_v12.py -- <outDir> [<name>,...]
# Helpers, node names and surfaces are those of build_items_v7.py, which is only read. Everything is written in the frame of the
# vehicle: x to the left of the driver, y up from the top of the rail, z ahead (glTF axes); put into Blender by P().
import os, sys
HERE12 = os.path.dirname(os.path.abspath(__file__)); os.environ['TIDELAND_ART_TOOLS'] = HERE12
exec(compile(open(os.path.join(HERE12, 'build_items_v7.py')).read().split("if __name__ == '__main__':")[0], 'build_items_v7', 'exec'))
P = lambda x, y, z: (x, -z, y)
AX = {'X': 'X', 'Y': 'Z', 'Z': 'Y'}
def B(a, slot, x, y, z, w, h, d, tint=1., k=2, bev=.010, part='', pitch=0., yaw=0., roll=0.): a.box(slot, (w, d, h), P(x, y, z), (pitch, -roll, yaw), k=k, bev=bev, tint=tint, part=part)
def C(a, slot, r, h, x, y, z, axis='Y', k=2, seg=14, r2=None, tint=1., part=''): a.cyl(slot, r, h, P(x, y, z), AX[axis], k=k, seg=seg, r2=r2, tint=tint, part=part)
def T(a, slot, pts, r, k=2, seg=8, tint=1., part=''): a.tube(slot, [P(*p) for p in pts], r, k=k, seg=seg, tint=tint, part=part)
def S(a, slot, pts, r, k=1, seg=8, tint=1., closed=False, part='', n=4): sweep(a, slot, [P(*p) for p in pts], r, k, seg, n, tint, closed=closed, part=part)
def N(a, slot, prof, x, y, z, axis='Y', end=1, seg=22, k=2, tint=1., part='', colour=None):
    """Lathe along an axis of the vehicle; `end` -1 turns it round."""
    rot = {'Y': (0, 0, 0), 'X': (0, end * pi / 2, 0), 'Z': (end * pi / 2, 0, 0)}[axis]; lathe(a, slot, prof, P(x, y, z), rot, seg, k=k, tint=tint, part=part, colour=colour)
def bolts(a, pts, axis='X', r=.016, tint=.75, slot='steel'): [C(a, slot, r, .022, *p, axis=axis, k=0, seg=6, tint=tint) for p in pts]
def stripes(a, x, y, z, w, h, d, n, k=1, part=''):
    """Black and yellow warning boards; n fields along the longest side."""
    long = max(w, d)
    for i in range(n): q = (i + .5) / n * long - long / 2; B(a, 'enamel', x + (q if w >= d else 0), y, z + (0 if w >= d else q), long / n if w >= d else w, h, d if w >= d else long / n, (.95, .62, .06) if i % 2 else (.05, .05, .05), k=k, bev=0, part=part)

DARK, IRON, GREY, CREAM = .16, .42, .75, (1.05, 1.0, .82)
MINT, RUBBER = (.50, .60, .52), (.24, .24, .25)

# ------------------------------------------------------------------ running gear
def tr_bogie(a):
    """Frame of one bogie with springs and brakes; the axles are a part of their own. Middle of the bogie at rail height."""
    for s in (-1, 1):
        x = s * .99
        S(a, 'steel', [(x, .50, -.86), (x, .52, -.42), (x, .33, -.24), (x, .33, .24), (x, .52, .42), (x, .50, .86)], .055, 2, 8, DARK, n=3); B(a, 'steel', x, .66, 0, .10, .10, 1.10, DARK * 1.2); B(a, 'steel', x, .58, 0, .13, .06, .46, IRON)
        for q in (-1, 1):
            z = q * .55; B(a, 'rust', x + s * .02, .38, z, .17, .24, .26, .55); N(a, 'steel', [(.0, .05), (.075, .045, 2), (.085, 0, 2)], x + s * .11, .38, z, 'X', s, 12, 1, .7); bolts(a, [(x + s * .165, .38 + math.sin(t) * .05, z + math.cos(t) * .05) for t in (.5, 1.75, 3.0, 4.25, 5.5)])
            T(a, 'steel', [(x, .50, z), (x, .66, z)], .035, 1, 6, IRON)
            # coil springs between the frame and the bolster
            if a.lod == 0: S(a, 'steel', [(x + math.cos(t * 1.05) * .062, .37 + t * .0125, q * .13 + math.sin(t * 1.05) * .062) for t in range(24)], .013, 0, 5, (.62, .16, .07), n=1)
            else: C(a, 'steel', .07, .26, x, .50, q * .13, k=2, seg=8, tint=(.55, .14, .06))
            B(a, 'rust', s * .78, .40, q * .13 + q * .02, .09, .30, .05, .5, k=1); T(a, 'steel', [(s * .80, .55, q * .16), (s * .80, .60, 0)], .016, 1, 6, IRON)
        B(a, 'steel', x + s * .07, .20, 0, .02, .03, 1.0, IRON, k=0)
    B(a, 'steel', 0, .62, 0, 1.94, .15, .34, DARK); C(a, 'steel', .24, .10, 0, .72, 0, seg=18, tint=IRON); [B(a, 'steel', 0, .50, q * .80, 1.9, .07, .08, DARK, k=1) for q in (-1, 1)]
def tr_axle(a):
    """Axle with two flanged wheels, turning about x; origin on its middle, wheel radius .38."""
    C(a, 'steel', .062, 1.96, 0, 0, 0, 'X', seg=12, tint=IRON)
    for s in (-1, 1):
        rust = rust_at(4 + s, .15, (1, 1, 1), (.62, .34, .2), 5.)
        N(a, 'steel', [(.06, -.09), (.12, -.085, 2), (.13, -.035, 1), (.29, -.02, 2), (.30, -.065, 2), (.425, -.062, 2), (.43, -.036, 2), (.384, -.026, 2), (.375, .066, 2), (.30, .070, 2), (.29, .02, 2), (.13, .035, 1), (.12, .10, 2), (.06, .11)], s * .735, 0, 0, 'X', s, 30, 2, .66, colour=rust)
        for i in range(6): t = i * pi / 3; C(a, 'steel', .034, .010, s * .762, math.sin(t) * .212, math.cos(t) * .212, 'X', k=1, seg=8, tint=.10)
        B(a, 'steel', s * .772, 0, .335, .006, .03, .05, (1.2, 1.15, .9), k=1, bev=0)  # chalk mark: shows that the wheel turns

# ------------------------------------------------------------------ underframe
def under(a, H, W=1.35, F=1., tint=DARK, beam=(.55, .11, .05), tank=False, hazard=False):
    """Frame, cross members, headstocks, buffers, coupling, hoses and brake gear shared by all vehicles."""
    for s in (-1, 1):
        x = s * (W - .10); B(a, 'steel', x, F - .19, 0, .05, .30, H * 2 - .16, tint); [B(a, 'steel', x + s * .035, F - .19 + q * .145, 0, .11, .025, H * 2 - .16, tint * 1.3) for q in (-1, 1)]
        T(a, 'steel', [(s * .62, F - .30, -H + .5), (s * .62, F - .52, -.62), (s * .62, F - .52, .62), (s * .62, F - .30, H - .5)], .018, 1, 6, IRON)
        bolts(a, [(x + s * .035, F - .19 + q * .07, z * .55 - H + .5) for z in range(int((H * 2 - .6) / .55)) for q in (-1, 1)])
    B(a, 'steel', 0, F - .18, 0, .30, .24, H * 2 - .2, tint)
    n = 6
    for i in range(n): B(a, 'steel', 0, F - .12, (i + .5) / n * (H * 2 - .5) - H + .25, W * 2 - .24, .12, .08, tint, k=1)
    B(a, 'steel', 0, F - .035, 0, W * 2, .05, H * 2, GREY * .7)
    for e in (-1, 1):
        z = e * (H - .05); B(a, 'enamel', 0, F - .24, z, W * 2 - .04, .42, .10, beam); hazard and stripes(a, 0, F - .035, z + e * .054, W * 2 - .05, .08, .012, 14)
        bolts(a, [(x * .31, F - .24 + q * .15, z + e * .056) for x in range(-4, 5) for q in (-1, 1) if abs(x) > 1], 'Z')
        for s in (-1, 1):
            x = s * .86; B(a, 'steel', x, F - .34, z + e * .06, .32, .32, .03, IRON, k=1); N(a, 'steel', [(.085, 0), (.085, .10, 2), (.060, .105, 1), (.060, .16, 1), (.205, .185, 2), (.215, .20, 2), (.205, .222, 2), (.0, .235)], x, F - .34, z + e * .06, 'Z', e, 24, 2, .55)
            B(a, 'steel', s * (W - .09), F - .62, z - e * .30, .26, .035, .34, IRON, k=2); [B(a, 'steel', s * (W - .02), F - .42, z - e * (.30 + q * .15), .03, .42, .03, IRON, k=1) for q in (-1, 1)]
            S(a, 'plastic', [(s * .36, F - .28, z + e * .06), (s * .37, F - .36, z + e * .20), (s * .34, F - .56, z + e * .17), (s * .26, F - .62, z + e * .25)], .022, 1, 7, RUBBER)
            C(a, 'steel', .03, .06, s * .36, F - .28, z + e * .075, 'Z', k=1, seg=8, tint=(1.2, .25, .1) if s > 0 else (.2, .45, .9))
        # hinged bar with a ring pin: two of them meet between the vehicles
        B(a, 'steel', 0, F - .36, z + e * .12, .22, .20, .18, DARK); B(a, 'steel', 0, F - .36, z + e * .24, .10, .09, .14, IRON); ring(a, 'steel', .055, P(0, F - .36, z + e * .285), .020, 14, 7, 1, IRON, (0, 0, 0)); C(a, 'steel', .018, .20, .10, F - .27, z + e * .16, k=1, seg=8, tint=(1.1, .72, .08))
        T(a, 'steel', [(.18, F - .28, z + e * .075), (.62, F - .28, z + e * .075), (.62, F - .40, z + e * .075)], .012, 1, 6, IRON)
    if not tank:
        C(a, 'steel', .15, .62, .45, F - .46, .0, 'Z', seg=16, tint=IRON); C(a, 'steel', .09, .34, -.50, F - .44, .10, 'Z', seg=12, tint=IRON); T(a, 'steel', [(.45, F - .46, .3), (.45, F - .40, .9), (0, F - .36, 1.2)], .014, 1, 6, IRON)
def ladder(a, x, z, s, y0, y1, w=.42, k=2, tint=(1.0, .68, .08)):
    """Steps and two grab irons on the side `s`."""
    for i in range(int((y1 - y0) / .28) + 1): B(a, 'steel', x + s * .04, y0 + i * .28, z, .11, .022, w - .02, GREY, k=k)
    for q in (-1, 1): T(a, 'steel', [(x + s * .05, y0 - .03, z + q * w / 2), (x + s * .05, y1, z + q * w / 2)], .016, k, 7, tint)
def railing(a, pts, h=.95, y=1., tint=(1.0, .68, .08), posts=True, r=.021):
    for i in (.52, 1): T(a, 'steel', [(p[0], y + h * i, p[1]) for p in pts], r if i == 1 else r * .8, 2, 8, tint)
    if posts:
        for p, q in zip(pts, pts[1:]):
            n = max(1, round(math.hypot(q[0] - p[0], q[1] - p[1]) / 1.0))
            for i in range(n + 1): t = i / n; T(a, 'steel', [(p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t), (p[0] + (q[0] - p[0]) * t, y + h, p[1] + (q[1] - p[1]) * t)], r, 2, 7, tint)
def lampbox(a, x, y, z, e, r=.13, tint=DARK):
    """Housing of a head or tail lamp; the lens itself is lit by the game."""
    N(a, 'steel', [(r * .6, -.10), (r * .95, -.06, 2), (r * 1.08, .0, 2), (r * 1.08, .035, 2), (r * .92, .035, 2), (r * .88, .006)], x, y, z, 'Z', e, 20, 2, tint); [B(a, 'steel', x + q * r * .45, y, z + e * .05, .012, r * 1.9, .012, IRON, k=0) for q in (-1, 1)]
def louvres(a, x, y, z, w, h, d, n, axis, tint=.30, slot='enamel', k=1):
    """A field of slanted plates: axis x = on a side wall, z = on an end wall, y = on a roof."""
    for i in range(n):
        q = (i + .5) / n - .5
        if axis == 'x': B(a, slot, x, y + q * h, z, .035, h / n * .75, d, tint, k=k, bev=0, roll=.5 if x > 0 else -.5)
        elif axis == 'z': B(a, slot, x, y + q * h, z, w, h / n * .75, .035, tint, k=k, bev=0, pitch=.5)
        else: B(a, slot, x, y, z + q * d, w, .03, d / n * .7, tint, k=k, bev=0, pitch=.35)

# ------------------------------------------------------------------ cab
def rr(cx, cy, w, h, r=.07, n=3):
    out = []
    for qx, qy, t0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 1.5 * pi)):
        for i in range(n + 1): t = t0 + i / n * pi / 2; out.append((cx + qx * (w / 2 - r) + math.cos(t) * r, cy + qy * (h / 2 - r) + math.sin(t) * r))
    return out
def seal(a, plane, c, cx, cy, w, h, r=.016):
    """Rubber round a window: plane 'z' lies in x,y at depth c; plane 'x' in z,y."""
    q = rr(cx, cy, w, h); S(a, 'plastic', [(x, y, c) if plane == 'z' else (c, y, x) for x, y in q], r, 2, 6, RUBBER, closed=True, n=1)
def cab(a, z0, z1, F, W, top, body, band, door=(.12, .84), rear=.52, lamp=True, back=True):
    """
    Closed cab from z0 to z1 with its front window at z1. Doorways on both sides over z0+door, a passage of half width `rear` behind.
    Walls are painted outside and lined inside; the desk, the seat and all parts the driver touches stand inside.
    """
    t, sill, head = .07, F + 1.10, top - .24; d0, d1 = z0 + door[0], z0 + door[1]
    def wall(x, y0, y1, z, w, d, side):
        """side: which way the lining looks: +-1 x, +-2 z."""
        y, h = (y0 + y1) / 2, y1 - y0; B(a, 'enamel', x, y, z, w, h, d, body); ix, iz = (side, 0) if abs(side) == 1 else (0, side / 2); B(a, 'enamel', x + ix * (w / 2 + .006), y, z + iz * (d / 2 + .006), .012 if ix else max(.02, w - .02), h - .01, .012 if iz else max(.02, d - .02), MINT if y1 > F + 1.0 else (.24, .30, .27), k=1, bev=0)
    for s in (-1, 1):
        x = s * (W - t / 2)
        wall(x, F, top, (z0 + d0) / 2, t, d0 - z0, -s); wall(x, F, F + .95, (d1 + z1) / 2, t, z1 - d1, -s); wall(x, F + .95, sill, (d1 + z1) / 2, t, z1 - d1, -s); wall(x, head, top, (d0 + z1) / 2, t, z1 - d0, -s); wall(x, sill, head, d1 + .04, t, .08, -s); wall(x, sill, head, z1 - .055, t, .11, -s)
        zc, zw = (d1 + .08 + z1 - .11) / 2, z1 - .11 - d1 - .08; B(a, 'glass', x, (sill + head) / 2, zc, .008, head - sill, zw, 1, bev=0); [seal(a, 'x', x + q * .036, zc, (sill + head) / 2, zw - .005, head - sill - .005) for q in (-1, 1)]
        band and B(a, 'enamel', s * (W + .003), F + .72, (d1 + z1) / 2, .008, .13, z1 - d1 - .01, band, bev=0, k=1)
        T(a, 'steel', [(s * (W + .05), F + .35, d0 - .05), (s * (W + .05), F + 1.55, d0 - .05)], .017, 2, 7, (1.0, .68, .08)); T(a, 'steel', [(s * (W + .05), F + .35, d1 + .05), (s * (W + .05), F + 1.25, d1 + .05)], .017, 2, 7, (1.0, .68, .08))
        ladder(a, s * W, (d0 + d1) / 2, s, .12, F - .02, .56); bolts(a, [(s * (W + .008), F + .10, d1 + .12 + i * .22) for i in range(int((z1 - d1 - .15) / .22))]); B(a, 'steel', s * (W - .12), F + .012, (d0 + d1) / 2, .22, .02, d1 - d0 - .02, GREY, k=1)
        # door slid open behind the lining, drip rail, small mirror
        B(a, 'steel', s * (W + .02), top - .13, (z0 + z1) / 2, .05, .03, z1 - z0 - .1, IRON, k=1); T(a, 'steel', [(s * (W + .01), head - .1, z1 - .06), (s * (W + .20), head - .08, z1 - .02)], .011, 1, 6, IRON); B(a, 'plastic', s * (W + .21), head - .22, z1 - .02, .13, .26, .03, RUBBER, k=1)
    # front: panel, two narrow posts and one wide window
    wall(0, F, sill, z1 - t / 2, W * 2 - t * 2, t, -2); wall(0, head, top, z1 - t / 2, W * 2 - t * 2, t, -2); [wall(s * (W - t - .035), sill, head, z1 - t / 2, .07, t, -2) for s in (-1, 1)]
    ww = (W - t - .07) * 2; B(a, 'glass', 0, (sill + head) / 2, z1 - t / 2, ww, head - sill, .008, 1, bev=0); [seal(a, 'z', z1 - t / 2 + q * .036, 0, (sill + head) / 2, ww - .005, head - sill - .005) for q in (-1, 1)]
    for s in (-1, 1): T(a, 'plastic', [(s * .42, sill - .03, z1 + .015), (s * .42 + .30, sill + .10, z1 + .012)], .009, 0, 5, RUBBER); T(a, 'plastic', [(s * .42 + .02, sill + .035, z1 + .008), (s * .42 + .48, sill + .10, z1 + .008)], .007, 0, 5, RUBBER)
    band and B(a, 'enamel', 0, F + .72, z1 + .003, W * 2 - .1, .13, .008, band, bev=0, k=1)
    if back:
        for s in (-1, 1): w = W - t - rear; x = s * (rear + w / 2); wall(x, F, sill, z0 + t / 2, w, t, 2); wall(x, head, top, z0 + t / 2, w, t, 2); B(a, 'glass', x, (sill + head) / 2, z0 + t / 2, w - .02, head - sill, .008, 1, bev=0); w > .3 and seal(a, 'z', z0 + t + .004, x, (sill + head) / 2, w - .03, head - sill - .01); T(a, 'steel', [(s * rear, F, z0 + t / 2), (s * rear, top, z0 + t / 2)], .03, 2, 8, body)
        wall(0, head + .06, top, z0 + t / 2, rear * 2, t, 2)
    # floor, ceiling with a lamp and a fan, roof with a rounded edge
    B(a, 'steel', 0, F + .004, (z0 + z1) / 2, W * 2 - .16, .016, z1 - z0 - .1, .55); [B(a, 'steel', x * .2, F + .014, (z0 + z1) / 2, .02, .008, z1 - z0 - .16, .75, k=0, bev=0) for x in range(-5, 6)]
    zc, long = (z0 + z1) / 2, z1 - z0 + .26; B(a, 'enamel', 0, top - .015, zc, W * 2 - .14, .02, z1 - z0 - .1, MINT, bev=0, k=1); B(a, 'sheet', 0, top + .035, zc, W * 2 + .16, .07, long, .72, bev=.03); B(a, 'sheet', 0, top + .10, zc, W * 2 - .40, .07, long - .16, .8, bev=.03)
    B(a, 'glow', 0, top - .040, z0 + .55, .46, .022, .12, (1, .9, .7), k=1, bev=0, part='lamp'); B(a, 'steel', 0, top - .032, z0 + .55, .52, .018, .18, IRON, k=1)
    desk(a, z1 - .075, F, W, sill)
def desk(a, z, F, W, sill):
    """Everything in front of the driver; z is the inner face of the front wall. Moving parts are named and turn about their pivots."""
    y = F + .80; B(a, 'steel', 0, F + .40, z - .24, W * 2 - .30, .80, .42, (.30, .34, .33)); B(a, 'plastic', 0, y + .035, z - .28, W * 2 - .24, .07, .56, (.42, .44, .43), bev=.02); [B(a, 'steel', x * .55, F + .40, z - .456, .50, .66, .010, (.36, .41, .39), k=1) for x in (-1, 0, 1)]; bolts(a, [(x * .55 + q * .21, F + .40 + r * .29, z - .464) for x in (-1, 0, 1) for q in (-1, 1) for r in (-1, 1)], 'Z', .010)
    # pod with two round gauges and the display between them, looking up at the driver
    tilt = .42; c, s_ = math.cos(tilt), math.sin(tilt); M = lambda u, v, w: (u, y + .305 + v * c + w * s_, z - .22 - w * c + v * s_)
    B(a, 'plastic', 0, y + .285, z - .165, 1.10, .29, .13, (.34, .35, .36), pitch=tilt, bev=.03); B(a, 'steel', 0, y + .11, z - .15, .30, .20, .10, DARK, k=1)
    for x in (-.40, .40): p = M(x, .02, .000); ring(a, 'steel', .108, P(*p), .013, 26, 8, 1, .8, (pi / 2 + tilt, 0, 0))
    p = M(0, .02, .002); [B(a, 'steel', p[0] + q * .205, p[1], p[2], .012, .20, .02, .45, k=1, pitch=tilt) for q in (-1, 1)]; [B(a, 'steel', 0, *(lambda e: (e[1], e[2]))(M(0, .02 + q * .10, .002)), .42, .012, .02, .45, k=1, pitch=tilt) for q in (-1, 1)]
    # levers: power on the driver's right, brake on the left; horn button, light switch, red stop knob
    a.piv.update({'power': P(-.74, y + .06, z - .40), 'brake': P(.74, y + .06, z - .40)})
    for part, x, col in (('power', -.74, (.05, .05, .05)), ('brake', .74, (1.0, .12, .05))):
        B(a, 'steel', x, y + .075, z - .38, .15, .02, .30, IRON, k=1); B(a, 'plastic', x, y + .087, z - .38, .022, .006, .25, .02, k=1, bev=0); [B(a, 'enamel', x + .05, y + .088, z - .49 + i * .036, .03, .004, .006, CREAM, k=0, bev=0) for i in range(7)]
        T(a, 'steel', [(x, y + .06, z - .40), (x, y + .25, z - .40)], .013, 2, 8, .85, part=part); T(a, 'plastic', [(x - .055, y + .26, z - .40), (x + .055, y + .26, z - .40)], .024, 2, 10, col, part=part)
    N(a, 'steel', [(.045, 0), (.045, .012, 2), (.034, .016)], -.30, y + .07, z - .47, 'Y', 1, 16, 1, .5); a.piv['horn'] = P(-.30, y + .085, z - .47); N(a, 'plastic', [(.030, 0), (.030, .018, 2), (.022, .026, 2), (0, .028)], -.30, y + .083, z - .47, 'Y', 1, 14, 1, (1.1, .62, .05), 'horn')
    a.piv['light'] = P(-.12, y + .08, z - .47); C(a, 'steel', .026, .012, -.12, y + .075, z - .47, k=1, seg=12, tint=.5); T(a, 'steel', [(-.12, y + .08, z - .47), (-.12, y + .125, z - .47)], .008, 1, 6, 1.1, part='light')
    N(a, 'plastic', [(.018, 0), (.018, .025, 2), (.040, .032, 2), (.040, .046, 2), (0, .052)], .36, y + .07, z - .47, 'Y', 1, 16, 1, (1.3, .06, .04)); [C(a, 'plastic', .014, .014, .06 + i * .05, y + .078, z - .47, k=0, seg=10, tint=q) for i, q in enumerate(((.1, .5, .15), (.8, .8, .75), (.8, .8, .75), (.1, .2, .7)))]
    # seat on a post, extinguisher, cables, first-aid box and a mug
    q = z - 1.62; C(a, 'steel', .04, .50, 0, F + .26, q, seg=12, tint=IRON); C(a, 'steel', .20, .02, 0, F + .02, q, seg=18, tint=IRON); a.blob('leather', (.46, .42, .10), P(0, F + .53, q), sub=4, sq=.75, tint=(.30, .24, .20)); a.blob('leather', (.44, .09, .40), P(0, F + .84, q - .22), (.12, 0, 0), sub=4, sq=.75, tint=(.30, .24, .20)); T(a, 'steel', [(0, F + .50, q - .1), (0, F + .62, q - .27), (0, F + .80, q - .27)], .018, 1, 7, IRON)
    N(a, 'enamel', [(.0, 0), (.062, .004, 2), (.065, .03, 2), (.065, .34, 2), (.05, .39, 2), (.018, .41, 1), (.018, .45)], W - .20, F + .05, z - .62, 'Y', 1, 16, 2, (1.1, .08, .04)); S(a, 'plastic', [(W - .20, F + .47, z - .62), (W - .28, F + .44, z - .60), (W - .29, F + .20, z - .58)], .011, 0, 6, RUBBER)
    [S(a, 'plastic', [(-W + .10 + i * .03, F + .1, z - .06), (-W + .10 + i * .03, sill - .1, z - .06), (-W + .10 + i * .03, sill + .05, z - .035)], .009, 1, 6, ((.5, .05, .04), RUBBER, (.6, .5, .1))[i]) for i in range(3)]

# ------------------------------------------------------------------ locomotives
MUSTARD, TEAL, OXIDE, NAVY = (.86, .50, .05), (.06, .33, .27), (.50, .10, .045), (.055, .13, .26)
def tr_metro(a):
    """Small workcart of the tunnels: low, short, engine beside a passage."""
    H, W, F, top = 2.9, 1.28, 1., 3.05; under(a, H, W, F, beam=(.05, .05, .05), hazard=True); cab(a, .35, H - .12, F, W, top, MUSTARD, (.06, .06, .06))
    stripes(a, 0, F + .20, H - .112, W * 2 - .2, .16, .014, 12); [lampbox(a, s * .95, F + .52, H - .09, 1, .11) for s in (-1, 1)]; B(a, 'steel', 0, top + .17, H - .35, .62, .12, .16, DARK); [lampbox(a, s * .17, top + .18, H - .24, 1, .085) for s in (-1, 1)]
    # engine box on the driver's right, passage on the left
    B(a, 'enamel', -.52, F + .52, -1.45, 1.38, 1.04, 2.40, MUSTARD, bev=.04); B(a, 'steel', -.52, F + 1.06, -1.45, 1.30, .05, 2.30, .5); louvres(a, -1.225, F + .55, -1.75, 0, .62, 1.3, 7, 'x'); louvres(a, -.52, F + .55, -2.665, 1.0, .62, 0, 7, 'z'); [B(a, 'steel', .175, F + .55, z, .02, .10, .05, IRON, k=1) for z in (-.7, -1.9)]
    C(a, 'rust', .075, .95, -.85, F + 1.5, -.75, seg=12, tint=.7); N(a, 'rust', [(.075, 0), (.10, .02, 2), (.10, .16, 2), (.075, .18)], -.85, F + 1.95, -.75, 'Y', 1, 14, 1, .6); C(a, 'steel', .16, .10, -.35, F + 1.12, -1.6, seg=16, tint=DARK)
    railing(a, [(W - .05, .30), (W - .05, -.15)], y=F); railing(a, [(W - .05, -1.0), (W - .05, -H + .06), (.95, -H + .06)], y=F); railing(a, [(-W + .05, -2.70), (-W + .05, -H + .06), (.20, -H + .06)], y=F); ladder(a, W, -.58, 1, .12, F - .02, .56); [lampbox(a, s * 1.02, F - .16, -H + .02, -1, .06) for s in (-1, 1)]
def tr_open(a):
    """Workcart with an open deck of planks and stakes behind the cab."""
    H, W, F, top = 3.4, 1.35, 1., 3.22; under(a, H, W, F, beam=(.80, .45, .04), hazard=True); cab(a, 1.05, H - .12, F, W, top, TEAL, CREAM)
    B(a, 'steel', 0, top + .19, H - .32, 1.5, .10, .12, DARK); [lampbox(a, x, top + .20, H - .21, 1, .10) for x in (-.55, -.18, .18, .55)]; [lampbox(a, s * 1.02, F + .42, H - .09, 1, .12) for s in (-1, 1)]
    for i in range(14): B(a, 'planks', 0, F + .018, .92 - i * .305, W * 2 - .06, .035, .29, .8 + .1 * (i * 7 % 3), k=2, bev=.006)
    B(a, 'enamel', -.86, F + .46, .52, .84, .86, .86, TEAL, bev=.03); louvres(a, -1.30, F + .5, .52, 0, .5, .66, 6, 'x'); louvres(a, -.86, F + .5, .075, .6, .5, 0, 6, 'z'); C(a, 'rust', .06, 1.55, -1.12, F + 1.6, .82, seg=12, tint=.7); C(a, 'steel', .13, .08, -.75, F + .93, .55, seg=16, tint=DARK)
    B(a, 'steel', .92, F + .30, .62, .72, .56, .62, (.32, .36, .34)); B(a, 'steel', .92, F + .60, .62, .76, .03, .66, GREY, k=1); [B(a, 'steel', .92 + q * .2, F + .36, .305, .06, .08, .02, IRON, k=1) for q in (-1, 1)]
    for s in (-1, 1):
        for z in (-.75, -1.55, -2.35, -3.22): B(a, 'steel', s * (W - .03), F + .02, z, .10, .12, .12, IRON, k=1); T(a, 'steel', [(s * (W - .03), F - .05, z), (s * (W - .03), F + .85, z)], .030, 2, 8, (1.0, .68, .08))
        S(a, 'steel', [(s * (W - .03), F + .80 - .12 * math.sin(t * pi / 3 % pi), -.75 - t * .206) for t in range(13)], .010, 1, 6, GREY, n=1)
    railing(a, [(-W + .05, -H + .06), (-.50, -H + .06)], y=F); railing(a, [(.50, -H + .06), (W - .05, -H + .06)], y=F); [lampbox(a, s * 1.06, F - .16, -H + .02, -1, .065) for s in (-1, 1)]
    ladder(a, W, -.30, 1, .12, F - .02, .56); ladder(a, -W, -.30, -1, .12, F - .02, .56)
def tr_covered(a):
    """Workcart with a shed of corrugated sheet for goods that must stay dry."""
    H, W, F, top = 3.7, 1.35, 1., 3.22; under(a, H, W, F, beam=(.80, .45, .04), hazard=True); cab(a, 1.45, H - .12, F, W, top, OXIDE, CREAM)
    B(a, 'steel', 0, top + .19, H - .32, .9, .10, .12, DARK); [lampbox(a, x, top + .20, H - .21, 1, .10) for x in (-.28, .28)]; [lampbox(a, s * 1.02, F + .42, H - .09, 1, .12) for s in (-1, 1)]
    z0, z1, y1 = -3.35, 1.42, F + 1.98
    def corr(x, y0, h, za, zb, side):
        n = max(2, round((zb - za) / .085))
        for i in range(n): z = za + (i + .5) / n * (zb - za); B(a, 'sheet', x + side * (.012 if i % 2 else -.012), y0 + h / 2, z, .022, h, (zb - za) / n + .004, (.72, .66, .58) if (i // 2) % 5 else (.62, .42, .30), k=2 if i % 2 else 1, bev=0)
        B(a, 'sheet', x - side * .02, y0 + h / 2, (za + zb) / 2, .010, h, zb - za, .55, bev=0)
    for s in (-1, 1):
        x = s * (W - .05); corr(x, F, y1 - F, z0, -1.62, s); corr(x, F, y1 - F, -.38, z1, s); corr(x, F + 1.9, y1 - F - 1.9, -1.62, -.38, s); [T(a, 'steel', [(s * (W - .09), F, z), (s * (W - .09), y1, z)], .035, 2, 6, IRON) for z in (z0 + .03, -1.62, -.38, z1 - .03)]
        B(a, 'steel', s * (W + .03), F + 1.93, -1.6, .04, .06, 2.7, IRON, k=1); corr(s * (W + .035), F + .04, 1.85, -2.86, -1.64, s); [B(a, 'steel', s * (W + .062), F + .5 + q * .9, -2.25, .02, .06, 1.2, IRON, k=1) for q in (0, 1)]; ladder(a, s * W, -1.0, s, .12, F - .02, .56); T(a, 'steel', [(s * (W + .06), F + .3, -.32), (s * (W + .06), F + 1.4, -.32)], .016, 2, 7, (1.0, .68, .08))
        # roof: two slopes with a ridge
        for i in range(24): z = z0 - .08 + (i + .5) / 24 * (z1 - z0 + .10); B(a, 'sheet', s * .70, y1 + .14 + (.008 if i % 2 else -.008), z, 1.46, .022, (z1 - z0 + .10) / 24 + .004, .66 if i % 7 else (.60, .40, .28), k=2 if i % 2 else 1, bev=0, roll=-s * .16)
        B(a, 'sheet', s * .70, y1 + .125, (z0 + z1) / 2, 1.44, .012, z1 - z0, .5, bev=0, roll=-s * .16)
        corr_w = W - .55; B(a, 'sheet', s * (.55 + corr_w / 2), (F + y1) / 2 + .03, z0, corr_w, y1 - F + .1, .03, .62)
    B(a, 'sheet', 0, y1 - .02, z0, 1.12, .32, .03, .62); B(a, 'steel', 0, y1 + .27, (z0 + z1) / 2, .24, .03, z1 - z0 + .1, IRON); [B(a, 'steel', 0, y1 + .12, z, 2.5, .05, .05, IRON, k=1) for z in (-2.2, -1, .2)]
    for i in range(15): B(a, 'planks', 0, F + .014, z1 - .16 - i * .312, W * 2 - .18, .028, .30, .72 + .1 * (i * 5 % 3), k=2, bev=.006)
    # engine under a bench at the front right of the shed
    B(a, 'enamel', -.86, F + .42, 1.0, .72, .80, .74, OXIDE, bev=.03); louvres(a, -.86, F + .45, .615, .5, .5, 0, 6, 'z'); C(a, 'rust', .065, 2.75, -1.05, F + 1.55, .86, seg=12, tint=.7); N(a, 'rust', [(.065, 0), (.11, .03, 2), (.11, .05, 2), (0, .12)], -1.05, F + 2.90, .86, 'Y', 1, 14, 1, .6)
    B(a, 'glow', 0, y1 + .055, -1, .10, .05, .5, (1, .9, .7), k=1, bev=0, part='lamp'); [lampbox(a, s * 1.06, F - .16, -H + .02, -1, .065) for s in (-1, 1)]
def tr_heavy(a):
    """Heavy diesel: short nose, high cab, long engine house, a walkway on both sides and a fuel tank between the bogies."""
    H, W, F, top = 4.6, 1.30, 1.5, 3.80; under(a, H, W, 1., beam=(.80, .45, .04), tank=True, hazard=True)
    B(a, 'steel', 0, F - .24, 0, W * 2 - .5, .46, H * 2 - .3, DARK); B(a, 'steel', 0, F - .03, 0, W * 2, .06, H * 2 - .04, .55); [B(a, 'enamel', s * (W + .002), F - .10, 0, .02, .17, H * 2 - .5, CREAM, k=2, bev=0) for s in (-1, 1)]
    for e in (-1, 1): stripes(a, 0, F - .11, e * (H - .012), W * 2 - .1, .16, .016, 14)
    # nose: lower than the eyes of the driver, bevelled forward
    zc = 3.1; B(a, 'enamel', 0, F + .42, zc + .60, 1.62, .84, 1.20, NAVY, bev=.07); B(a, 'enamel', 0, F + .855, zc + .55, 1.50, .05, 1.06, NAVY, bev=.02); B(a, 'enamel', 0, F + .62, zc + 1.215, 1.44, .14, .012, CREAM, bev=0); [lampbox(a, s * .30, F + .42, zc + 1.22, 1, .125) for s in (-1, 1)]; louvres(a, 0, F + .16, zc + 1.215, .9, .16, 0, 3, 'z'); [B(a, 'steel', s * .814, F + .45, zc + .62, .012, .55, .70, NAVY, k=1) for s in (-1, 1)]; [T(a, 'steel', [(s * .84, F + .35, zc + .92), (s * .84, F + .58, zc + .92)], .012, 1, 6, .7) for s in (-1, 1)]
    cab(a, 1.0, zc, F, W, top, NAVY, CREAM, door=(.10, .82), rear=.0, back=False)
    # rear wall of the cab with a door to the engine house and two windows over the walkways
    wl = lambda x, y0, y1, w, tint=NAVY: (B(a, 'enamel', x, (y0 + y1) / 2, 1.035, w, y1 - y0, .07, tint), B(a, 'enamel', x, (y0 + y1) / 2, 1.076, w - .02, y1 - y0 - .01, .012, MINT, k=1, bev=0))
    wl(0, F, top, 1.50); [(wl(s * .98, F, F + 1.10, .46), wl(s * .98, top - .24, top, .46), B(a, 'glass', s * .98, F + 1.58, 1.035, .44, .96, .008, 1, bev=0), seal(a, 'z', 1.08, s * .98, F + 1.58, .42, .94)) for s in (-1, 1)]; B(a, 'steel', 0, F + .95, 1.09, .74, 1.86, .02, (.42, .48, .44), k=1); C(a, 'steel', .018, .10, .28, F + .95, 1.12, 'X', k=1, seg=8, tint=.8); [B(a, 'steel', 0, F + .30 + i * .06, 1.104, .5, .02, .012, .2, k=0, bev=0) for i in range(6)]
    B(a, 'steel', 0, top + .19, zc - .30, .9, .11, .14, DARK); [lampbox(a, x, top + .20, zc - .20, 1, .105) for x in (-.27, .27)]; [(N(a, 'steel', [(.025, -.25), (.03, -.1, 2), (.045, 0, 2), (.10, .12, 2), (.105, .13)], s * .10 + .55, top + .22, zc - .55, 'Z', 1, 14, 1, (1.0, .72, .30)), B(a, 'steel', s * .10 + .55, top + .16, zc - .65, .03, .10, .03, IRON, k=1)) for s in (-1, 1)]
    # engine house with doors, grilles, fans, exhaust and a hand rail
    hw, z0, z1, y1 = .74, -4.02, .97, 3.36; B(a, 'enamel', 0, (F + y1) / 2, (z0 + z1) / 2, hw * 2, y1 - F, z1 - z0, NAVY, bev=.05); B(a, 'enamel', 0, y1 + .04, (z0 + z1) / 2, hw * 2 - .16, .09, z1 - z0 - .1, NAVY, bev=.03)
    for s in (-1, 1):
        x = s * (hw + .008); B(a, 'enamel', x, F + 1.30, (z0 + z1) / 2, .010, .14, z1 - z0 - .12, CREAM, bev=0, k=1)
        for i in range(7):
            z = z1 - .42 - i * .70; B(a, 'enamel', x, F + .70, z, .022, .94, .60, (.068, .155, .30), k=1, bev=.006); T(a, 'steel', [(x + s * .02, F + .60, z + .22), (x + s * .02, F + .80, z + .22)], .010, 1, 6, .75); [B(a, 'steel', x + s * .012, F + .70 + q * .33, z - .30, .02, .07, .05, IRON, k=0) for q in (-1, 1)]
            if i in (1, 2, 4, 5): louvres(a, x + s * .014, F + .72, z, 0, .55, .42, 7, 'x', (.04, .09, .18))
        louvres(a, x + s * .010, F + 1.62, -.55, 0, .26, 1.5, 4, 'x', .22); louvres(a, x + s * .010, F + 1.62, -2.9, 0, .26, 1.7, 4, 'x', .22)
        railing(a, [(s * (W - .03), .90), (s * (W - .03), -3.72)], y=F, h=1.0); railing(a, [(s * (W - .03), zc + .50), (s * (W - .03), H - .55)], y=F, h=1.0); railing(a, [(s * .95, H - .06), (s * .45, H - .06)], y=F, h=1.0); railing(a, [(s * .95, -H + .06), (s * .45, -H + .06)], y=F, h=1.0)
        for e in (-1, 1): ladder(a, s * (W - .02), e * (H - .32), s, .14, F - .03, .46); T(a, 'steel', [(s * (W + .03), F, e * (H - .58)), (s * (W + .03), F + 1.0, e * (H - .58))], .018, 2, 7, (1.0, .68, .08))
    for z in (-1.0, -2.3, -3.4): N(a, 'steel', [(.44, 0), (.46, .02, 2), (.46, .09, 2), (.41, .10, 2), (.40, .03)], 0, y1 + .08, z, 'Y', 1, 28, 2, DARK); [B(a, 'steel', 0, y1 + .115, z, .80, .012, .05, IRON, k=1, yaw=i * pi / 3, bev=0) for i in range(3)]; C(a, 'steel', .09, .03, 0, y1 + .125, z, k=1, seg=12, tint=IRON)
    B(a, 'rust', .0, y1 + .16, .25, .30, .20, .62, .6, bev=.03); B(a, 'steel', 0, y1 + .265, .25, .22, .02, .54, .06, k=1, bev=0); C(a, 'steel', .12, 1.1, .46, y1 + .14, .3, 'Z', seg=14, tint=IRON)
    louvres(a, 0, F + .95, z0 - .01, 1.1, 1.0, 0, 9, 'z', .2); [lampbox(a, s * .30, y1 - .20, z0 - .01, -1, .11) for s in (-1, 1)]; [lampbox(a, s * 1.02, .80, -H + .02, -1, .065) for s in (-1, 1)]
    # tank and air bottles between the bogies
    B(a, 'steel', 0, .70, -.05, 2.10, .66, 2.5, (.20, .21, .22), bev=.12); [B(a, 'steel', 0, .70, z, 2.13, .69, .05, IRON, k=1, bev=.10) for z in (-.9, .8)]; C(a, 'steel', .05, .08, 1.06, .92, .3, 'X', k=1, seg=12, tint=(1.0, .68, .08)); [C(a, 'steel', .13, 1.2, s * .92, 1.10, -.1, 'Z', k=1, seg=14, tint=IRON) for s in (-1, 1)]

# ------------------------------------------------------------------ wagons
def plate(a, x, y, z, s, tint):
    """Coloured plate with the mark of the load and a card holder."""
    B(a, 'enamel', x, y, z, .012, .30, .52, tint, k=2, bev=0); B(a, 'steel', x + s * .006, y - .27, z, .02, .14, .22, IRON, k=1)
def handbrake(a, H, F): T(a, 'steel', [(-.95, F, -H + .12), (-.95, F + 1.02, -H + .12)], .02, 2, 7, IRON); ring(a, 'steel', .17, P(-.95, F + 1.03, -H + .15), .014, 20, 7, 1, (1.1, .1, .05), (pi / 2, 0, 0)); [B(a, 'steel', -.95, F + 1.03, -H + .15, .33, .018, .014, IRON, k=1, roll=i * pi / 2) for i in range(2)]
def tr_flat(a):
    """Flat wagon: a deck of planks, stake pockets, end railings."""
    H, W, F = 3.3, 1.35, 1.; under(a, H, W, F)
    for i in range(22): B(a, 'planks', 0, F + .02, -H + .16 + i * .2985, W * 2 - .06, .036, .285, .70 + .11 * (i * 7 % 4), k=2, bev=.006)
    for s in (-1, 1):
        for z in (-2.8, -1.7, -.9, .9, 1.7, 2.8): B(a, 'steel', s * (W + .01), F - .06, z, .09, .15, .13, IRON, k=1)
        for z in (-2.8, 2.8): T(a, 'steel', [(s * (W + .01), F - .06, z), (s * (W + .01), F + .55, z)], .030, 2, 8, (1.0, .68, .08))
        for e in (-1, 1): railing(a, [(s * (W - .05), e * (H - .05)), (s * .50, e * (H - .05))], y=F)
        ladder(a, s * W, 0, s, .12, F - .02, .60)
    handbrake(a, H, F)
def tub(a, mark, body, rim):
    """High tub for loose loads: ribbed walls that lean out, a drop door on each side; the load is drawn by its own part."""
    H, W, F = 3.3, 1.35, 1.; under(a, H, W, F); y1 = F + 1.36; L = 2.72; lean = .07
    for s in (-1, 1):
        B(a, 'enamel', s * (1.13 + .055), F + .68, 0, .045, 1.36, L * 2, body, roll=-s * lean, bev=0); B(a, 'rust', s * (1.13 + .025), F + .68, 0, .012, 1.34, L * 2 - .05, .62, roll=-s * lean, bev=0)
        for i in range(8): z = -L + .06 + i * (L * 2 - .12) / 7; B(a, 'enamel', s * (1.13 + .11), F + .67, z, .08, 1.32, .085, body, k=2, roll=-s * lean); bolts(a, [(s * (1.255 + q * .055), F + .68 + q * .5, z) for q in (-1, 0, 1)])
        B(a, 'steel', s * 1.245, y1, 0, .12, .07, L * 2 + .10, rim, bev=.012); z = L + .02
        B(a, 'enamel', s * 1.205, F + .25, 0, .03, .36, 1.45, body, k=1, roll=-s * lean); [C(a, 'steel', .026, .16, s * 1.245, F + .45, q * .55, 'Z', k=1, seg=8, tint=IRON) for q in (-1, 1)]; B(a, 'steel', s * 1.24, F + .10, 0, .05, .05, 1.2, (1.0, .68, .08), k=1); plate(a, s * 1.275, F + .86, -1.95, s, mark)
        B(a, 'enamel', 0, F + .68, s * L, 2.34, 1.36, .05, body, bev=0); B(a, 'rust', 0, F + .68, s * (L - .03), 2.30, 1.34, .012, .6, bev=0); [B(a, 'enamel', x * .62, F + .66, s * (L + .055), .08, 1.30, .07, body, k=2) for x in (-1, 0, 1)]; B(a, 'steel', 0, y1, s * (L + .02), 2.55, .07, .12, rim, bev=.012); B(a, 'enamel', 0, F + .98, s * (L + .096), 2.2, .16, .012, mark, bev=0, k=1)
        T(a, 'steel', [(.98, F + .05, s * (L + .16)), (.98, y1 + .02, s * (L + .16))], .015, 2, 7, (1.0, .68, .08)); T(a, 'steel', [(.62, F + .05, s * (L + .16)), (.62, y1 + .02, s * (L + .16))], .015, 2, 7, (1.0, .68, .08)); [B(a, 'steel', .80, F + .18 + i * .28, s * (L + .16), .36, .022, .05, GREY, k=1) for i in range(5)]
        for e in (-1, 1): ladder(a, s * W, e * (H - .33), s, .14, F - .02, .40)
    B(a, 'rust', 0, F + .03, 0, 2.3, .03, L * 2, .5, bev=0); handbrake(a, H, F)
def load(a, slot, tint, seed, big=.20, vein=None):
    """The heap in a tub: a mound with lumps on it. Origin at the floor of the tub: the game lifts and lowers it."""
    a.piv['load'] = P(0, 1.05, 0); r = random.Random(seed); n = [26, 14, 8][a.lod]; m = [10, 6, 4][a.lod]; vs, F, uv = [], [], []
    for i in range(n + 1):
        for j in range(m + 1): z, x = (i / n - .5) * 5.38, (j / m - .5) * 2.32; e = min(1, (1 - abs(j / m - .5) * 2) * 2.2) * min(1, (1 - abs(i / n - .5) * 2) * 5); h = 1.02 + .20 * e * (.7 + .5 * noise.noise(V((x * 1.1, z * .8, seed)))) + noise.noise(V((x * 4, z * 4, seed))) * .05; vs.append(V(P(x, 1.05 + h, z))); uv.append((x, z))
    for i in range(n):
        for j in range(m): q = i * (m + 1) + j; F.append([q, q + 1, q + m + 2, q + m + 1])
    skin(a, slot, vs, F, uv, tint=tint, part='load', colour=lambda p: (lambda k: (k, k, k))(.55 + .6 * abs(noise.noise(p * 5))))
    for i in range([84, 30, 10][a.lod]):
        x, z = r.uniform(-1.05, 1.05), r.uniform(-2.58, 2.58); s = big * r.uniform(.6, 1.35); e = min(1, (1 - abs(x) / 1.16) * 2.2) * min(1, (1 - abs(z) / 2.69) * 5); c = vein if vein and r.random() < .3 else tint; c = tuple(v * r.uniform(.7, 1.25) for v in c)
        a.blob(slot, (s, s * r.uniform(.7, 1), s * r.uniform(.6, .9)), P(x, 1.05 + 1.0 + .20 * e * .8, z), (r.random() * 3, r.random() * 3, r.random() * 3), sub=2, sq=.35, noi=.5, tint=c, part='load')
def tr_metalOre(a): tub(a, (.62, .30, .12), (.30, .19, .13), (.40, .24, .16)); load(a, 'stone', (.50, .42, .38), 3, .24, (1.3, .58, .28))
def tr_sulfurOre(a): tub(a, (1.15, .85, .06), (.38, .37, .22), (.55, .50, .22)); load(a, 'stone', (.80, .74, .50), 5, .22, (1.7, 1.45, .22))
def tr_charcoal(a): tub(a, (.04, .04, .045), (.17, .18, .19), (.28, .29, .30)); load(a, 'stone', (.075, .072, .070), 7, .19, (.12, .11, .105))
def tr_fuelTank(a):
    """Tank held by hoops on two saddles, with a dome, a walkway and valves below."""
    H, W, F = 3.3, 1.35, 1.; under(a, H, W, F); R, y, L = 1.0, F + 1.18, 2.72; col = (.62, .64, .62); rust = rust_at(9, .02, (1, 1, 1), (.70, .42, .26), 1.1)
    N(a, 'enamel', [(0, -L - .02), (.45, -L, 2), (.80, -L + .10, 1), (.96, -L + .26, 2), (R, -L + .44, 2)] + [(R, z) for z in (-1.4, -.7, 0, .7, 1.4)] + [(R, L - .44, 2), (.96, L - .26, 2), (.80, L - .10, 1), (.45, L, 2), (0, L + .02)], 0, y, 0, 'Z', 1, 36, 2, col, colour=rust)
    for z in (-1.75, 1.75): ring(a, 'steel', R + .012, P(0, y, z), .028, 36, 6, 2, IRON, (pi / 2, 0, 0)); B(a, 'steel', 0, F + .16, z, 1.7, .34, .34, DARK)
    B(a, 'enamel', 0, y, 0, R * 2 + .012, .26, 2.5, (1.05, .42, .04), k=2, bev=0); N(a, 'enamel', [(.36, -.08), (.36, .20, 2), (.33, .24, 2), (0, .28)], 0, y + R - .02, 0, 'Y', 1, 24, 2, col); [C(a, 'steel', .022, .06, math.cos(t) * .30, y + R + .24, math.sin(t) * .30, k=0, seg=8, tint=IRON) for t in [i * pi / 4 for i in range(8)]]
    for s in (-1, 1): B(a, 'steel', s * .52, y + R - .07, 0, .34, .03, 3.6, GREY, k=2); railing(a, [(s * .72, 1.8), (s * .72, -1.8)], y=y + R - .10, h=.55, r=.016); plate(a, s * (R + .02), y + .32, -1.0, s, (1.05, .42, .04)); [ladder(a, s * W, e * (H - .33), s, .14, F - .02, .40) for e in (-1, 1)]
    for q in (-1, 1): T(a, 'steel', [(.70, F + .02, q * .26), (.98, F + 1.18, q * .26), (.60, y + R - .02, q * .26)], .017, 2, 7, (1.0, .68, .08))
    for i in range(7): t = i / 6; B(a, 'steel', .74 + .24 * math.sin(t * pi * .62), F + .2 + t * 1.6, 0, .05, .022, .52, GREY, k=1)
    C(a, 'steel', .07, .44, 0, F + .02, .5, k=1, seg=12, tint=IRON); T(a, 'steel', [(-1.18, F - .30, .5), (1.18, F - .30, .5)], .05, 2, 10, IRON); [(ring(a, 'steel', .10, P(s * 1.12, F - .16, .5), .012, 16, 6, 1, (1.1, .1, .05)), C(a, 'steel', .07, .05, s * 1.2, F - .30, .5, 'X', k=1, seg=12, tint=(1.0, .72, .3))) for s in (-1, 1)]
    # level glass on the right side: the game moves the red float
    B(a, 'steel', -(R + .02), y, 1.75, .05, 1.0, .10, DARK, k=1); a.piv['level'] = P(-(R + .05), y - .42, 1.75); B(a, 'plastic', -(R + .05), y - .42, 1.75, .02, .05, .07, (1.4, .08, .04), k=1, part='level'); handbrake(a, H, F)
def tr_loot(a):
    """Closed goods wagon with a steel box, a doorway on both sides and a roof hatch."""
    H, W, F = 3.3, 1.35, 1.; under(a, H, W, F); col, y1, L = (.34, .09, .055), F + 2.15, 2.95
    def ribbed(x, za, zb, s):
        n = round((zb - za) / .13)
        for i in range(n): B(a, 'enamel', x + s * (.014 if i % 2 else -.014), F + 1.08, za + (i + .5) / n * (zb - za), .03, 2.10, (zb - za) / n + .003, col, k=2 if i % 2 else 1, bev=0)
        B(a, 'enamel', x - s * .028, F + 1.08, (za + zb) / 2, .014, 2.10, zb - za, (.30, .31, .28), bev=0)
    for s in (-1, 1):
        x = s * (W - .06); ribbed(x, -L, -.78, s); ribbed(x, .78, L, s); [T(a, 'steel', [(x, F, z), (x, y1, z)], .042, 2, 6, col) for z in (-L, -.78, .78, L)]; [B(a, 'steel', x, y, 0, .10, .10, L * 2 + .1, col) for y in (F + .05, y1)]
        # one leaf slid open along the wall
        B(a, 'enamel', s * (W + .035), F + 1.05, -1.60, .04, 1.98, 1.56, (.44, .12, .07)); [B(a, 'steel', s * (W + .06), F + .35 + i * .70, -1.60, .02, .07, 1.5, .40, k=1) for i in range(3)]; T(a, 'steel', [(s * (W + .085), F + .75, -1.02), (s * (W + .085), F + 1.25, -1.02)], .014, 1, 7, .8); [B(a, 'steel', s * (W + .035), y, -.80, .06, .05, 3.3, IRON, k=1) for y in (F + .03, F + 2.08)]
        ladder(a, s * W, 0, s, .12, F - .02, .60); plate(a, s * (W + .004), F + 1.45, 1.9, s, CREAM)
        for i in range(17): B(a, 'enamel', 0, F + 1.08, s * (L + (.014 if i % 2 else -.014)), .01, .01, .01, col, k=-1)
        B(a, 'enamel', 0, F + 1.08, s * L, W * 2 - .14, 2.10, .05, col); [B(a, 'enamel', q * .55, F + 1.08, s * (L + .045), .09, 2.0, .05, col, k=2) for q in (-2, -1, 0, 1, 2)]
        [B(a, 'steel', .85, F + .25 + i * .30, s * (L + .12), .36, .022, .05, GREY, k=1) for i in range(7)]; [T(a, 'steel', [(.85 + q * .18, F + .1, s * (L + .12)), (.85 + q * .18, y1 + .05, s * (L + .12))], .014, 2, 6, (1.0, .68, .08)) for q in (-1, 1)]
    B(a, 'sheet', 0, y1 + .07, 0, W * 2 - .04, .06, L * 2 + .08, .62, bev=.02); [B(a, 'sheet', 0, y1 + .105, -L + .3 + i * .59, W * 2 - .10, .03, .08, .7, k=1) for i in range(11)]; B(a, 'steel', .4, y1 + .13, -1.6, .8, .07, .8, IRON, k=1)
    for i in range(20): B(a, 'planks', 0, F + .014, -L + .15 + i * .295, W * 2 - .20, .028, .285, .65 + .1 * (i * 7 % 4), k=2, bev=.005)
    handbrake(a, H, F)
def tr_service(a):
    """End wagon of the crew: a small cabin with a bench, table and stove, and an open platform at the rear."""
    H, W, F = 3.3, 1.35, 1.; under(a, H, W, F, beam=(.80, .45, .04), hazard=True); col, y1, z0, z1 = (.10, .24, .15), F + 2.05, -1.75, 3.2; sill, head = F + 1.0, F + 1.68
    def panel(x, y0, y, za, zb, s): B(a, 'planks', x, (y0 + y) / 2, (za + zb) / 2, .05, y - y0, zb - za, (.20, .46, .30), bev=0); B(a, 'planks', x - s * .03, (y0 + y) / 2, (za + zb) / 2, .012, y - y0, zb - za, .85, bev=0); [B(a, 'enamel', x + s * .028, (y0 + y) / 2, za + (i + .5) * .16, .006, y - y0, .012, .06, k=0, bev=0) for i in range(int((zb - za) / .16))]
    for s in (-1, 1):
        x = s * (W - .05); panel(x, F, sill, z0, z1, s); panel(x, head, y1, z0, z1, s); cuts = [(z0, -1.15), (-.25, .35), (1.25, 1.75), (2.65, z1)]; [panel(x, sill, head, *c, s) for c in cuts]
        for za, zb in ((-1.15, -.25), (.35, 1.25), (1.75, 2.65)): B(a, 'glass', x, (sill + head) / 2, (za + zb) / 2, .008, head - sill, zb - za, 1, bev=0); [B(a, 'wood', x + s * .03, yy, (za + zb) / 2, .04, .05, zb - za + .1, CREAM, k=1) for yy in (sill, head)]; [B(a, 'wood', x + s * .03, (sill + head) / 2, zz, .04, head - sill, .05, CREAM, k=1) for zz in (za, zb, (za + zb) / 2)]
        ladder(a, s * W, -2.35, s, .12, F - .02, .60); railing(a, [(s * (W - .05), -2.70), (s * (W - .05), -H + .06), (s * .50, -H + .06)], y=F)
        for e, zz in ((-1, z0), (1, z1)): B(a, 'planks', s * .90, F + 1.02, zz, .80, 2.04, .05, (.20, .46, .30), bev=0); B(a, 'planks', s * .90, F + 1.02, zz - e * .03, .80, 2.04, .012, .85, bev=0)
        lampbox(a, s * 1.10, F + 1.85, z0 - .06, -1, .085); lampbox(a, s * 1.06, F - .16, -H + .02, -1, .065)
        B(a, 'wood', s * .92, F + .43, .9 if s > 0 else 1.6, .52, .05, 2.6 if s > 0 else 1.5, .9); [B(a, 'wood', s * .74, F + .21, (.9 if s > 0 else 1.6) + q * (1.1 if s > 0 else .6), .06, .42, .06, .8, k=1) for q in (-1, 1)]
    [B(a, 'planks', 0, F + 2.0, zz, 1.05, .20, .05, (.20, .46, .30), bev=0) for zz in (z0, z1)]
    B(a, 'sheet', 0, y1 + .05, (z0 + z1) / 2 - .35, W * 2 + .12, .06, z1 - z0 + .9, .6, bev=.02); B(a, 'sheet', 0, y1 + .16, (z0 + z1) / 2, 1.0, .20, z1 - z0 - .6, .66, bev=.05); B(a, 'planks', 0, y1 + .005, (z0 + z1) / 2, W * 2 - .16, .02, z1 - z0, .9, k=1, bev=0); [T(a, 'steel', [(s * (W - .06), F, -H + .10), (s * (W - .06), y1 + .03, -2.55)], .02, 1, 7, IRON) for s in (-1, 1)]
    for i in range(22): B(a, 'planks', 0, F + .02, -H + .16 + i * .2985, W * 2 - .12, .036, .285, .62 + .1 * (i * 7 % 4), k=2, bev=.006)
    N(a, 'rust', [(.0, .10), (.20, .10, 2), (.21, .16, 2), (.19, .62, 2), (.16, .72, 2), (.06, .75)], -.92, F, .35, 'Y', 1, 18, 2, .45); C(a, 'rust', .055, 1.85, -.92, F + 1.62, .35, seg=10, tint=.5); [T(a, 'rust', [(-.92 + math.cos(t) * .15, F, .35 + math.sin(t) * .15), (-.92 + math.cos(t) * .15, F + .14, .35 + math.sin(t) * .15)], .016, 1, 6, .5) for t in (.5, 2.6, 4.7)]
    B(a, 'glow', 0, y1 - .02, 1.0, .14, .05, .14, (1, .85, .6), k=1, bev=0, part='lamp'); handbrake(a, H, F)

# Goods that stand on the vehicles; the origin lies on the floor under the middle.
def tr_crate(a):
    """Shipping crate: boards in a frame, a stencil bar, rope handles."""
    w, h = .88, .78
    for s in (-1, 1):
        for i in range(4): B(a, 'planks', s * (w / 2 - .02), .10 + (i + .5) * .165, 0, .022, .158, w - .06, .72 + .12 * (i * 5 % 3), k=2, bev=.004); B(a, 'planks', 0, .10 + (i + .5) * .165, s * (w / 2 - .02), w - .06, .158, .022, .66 + .12 * (i * 7 % 3), k=2, bev=.004)
        for q in (-1, 1): B(a, 'planks', s * (w / 2 - .01), h / 2, q * (w / 2 - .06), .04, h, .09, .52, k=2, bev=.006); B(a, 'planks', q * (w / 2 - .06), h / 2, s * (w / 2 - .01), .09, h, .04, .52, k=2, bev=.006)
        T(a, 'steel', [(s * (w / 2 + .02), .50, -.13), (s * (w / 2 + .05), .44, 0), (s * (w / 2 + .02), .50, .13)], .012, 1, 6, IRON); bolts(a, [(s * (w / 2 + .012), y, q * (w / 2 - .06)) for y in (.12, h - .10) for q in (-1, 1)], r=.012)
    for i in range(5): B(a, 'planks', -w / 2 + .09 + i * .175, h - .015, 0, .168, .024, w, .80 + .10 * (i * 3 % 3), k=2, bev=.004)
    B(a, 'planks', 0, .03, 0, w - .08, .05, w - .08, .5, k=1); [B(a, 'planks', x, h + .008, 0, .07, .022, w, .5, k=1) for x in (-.30, .30)]
def tr_logs(a):
    """Seven debarked logs on two bearers, tied with chains."""
    r = random.Random(11); R = .145
    for z in (-.7, .7): B(a, 'planks', 0, .04, z, 1.06, .08, .12, .5, k=1)
    rows = [(4, .08 + R), (3, .08 + R + .245)]
    for n, y in rows:
        for i in range(n):
            x = (i - (n - 1) / 2) * .272; q = R * r.uniform(.86, 1.); dz = r.uniform(-.05, .05); C(a, 'planks', q, 2.02, x, y, dz, 'Z', k=2, seg=[14, 9, 6][a.lod], r2=q * .93, tint=(.62 + .12 * r.random(), .52, .42)); [C(a, 'planks', q * .90, .012, x, y, dz + e * 1.012, 'Z', k=1, seg=[14, 9, 6][a.lod], tint=(1.25, 1.08, .82)) for e in (-1, 1)]
    for z in (-.45, .45): S(a, 'steel', [(-.56, .06, z), (-.50, .40, z), (-.22, .68, z), (.22, .68, z), (.50, .40, z), (.56, .06, z)], .013, 1, 6, IRON)
def tr_rubble(a):
    """Quarried stone in a low box of boards."""
    r = random.Random(23)
    for s in (-1, 1):
        for i in range(2): B(a, 'planks', s * .53, .13 + i * .21, 0, .035, .20, 1.96, .62 + .1 * i, k=2, bev=.005); B(a, 'planks', 0, .13 + i * .21, s * .97, 1.04, .20, .035, .58 + .1 * i, k=2, bev=.005)
        for q in (-1, 1): B(a, 'steel', s * .55, .24, q * .95, .03, .46, .08, IRON, k=1)
    B(a, 'planks', 0, .03, 0, 1.04, .05, 1.94, .5, k=1)
    for i in range([46, 22, 9][a.lod]): x, z = r.uniform(-.40, .40), r.uniform(-.84, .84); s = r.uniform(.13, .23) * [1, 1.2, 1.7][a.lod]; e = 1 - max(abs(x) / .5, abs(z) / .95) ** 2; g = r.uniform(.75, 1.2); a.blob('stone', (s, s * .8, s * .8), P(x, .34 + .28 * e * r.uniform(.6, 1), z), (r.random() * 3, r.random() * 3, r.random() * 3), sub=2, sq=.4, noi=.4, tint=(g, g * .97, g * .92))
def tr_pipes(a):
    """Steel pipes over a few sheets, on bearers and under two straps."""
    for z in (-.7, .7): B(a, 'planks', 0, .04, z, 1.0, .08, .12, .5, k=1)
    for i in range(3): B(a, 'steel', .01 * (i - 1), .092 + i * .014, 0, .94, .010, 1.96 - i * .03, (.72, .74, .76), k=2, bev=0)
    for n, y in ((8, .19), (7, .29), (6, .39)):
        for i in range(n): x = (i - (n - 1) / 2) * .112; C(a, 'rust' if (i * 5 + n) % 6 == 0 else 'steel', .054, 2.05, x, y, .02 * ((i * 3 + n) % 4 - 1.5), 'Z', k=2, seg=[12, 8, 5][a.lod], tint=.8); [C(a, 'steel', .043, .006, x, y, .02 * ((i * 3 + n) % 4 - 1.5) + e * 1.026, 'Z', k=0, seg=10, tint=(.02, .02, .02)) for e in (-1, 1)]
    for z in (-.45, .45): S(a, 'steel', [(-.50, .06, z), (-.50, .22, z), (-.36, .455, z), (.36, .455, z), (.50, .22, z), (.50, .06, z)], .011, 1, 6, IRON)

ONLY = argv[1].split(',') if len(argv) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for i, (n, fn) in enumerate([(k[3:], v) for k, v in list(globals().items()) if k.startswith('tr_')]):
    if ONLY and n not in ONLY: continue
    for lod in range(3): a = Asset(n, lod, 1200 + i); fn(a); a.finish()
save('trains_v12' if not ONLY else 'part_' + ONLY[0])
