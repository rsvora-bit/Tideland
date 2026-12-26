# Tideland world art (v0.20): small places of island revision 12. Original, procedural; no external sources, no brands.
# blender -b --factory-startup -P tools/world-art/build_places_v13.py -- <outDir> [kind,kind]     writes site_<kind>.glb and adds the kinds to <outDir>/sites.json
# 19 lighthouse, 20 petrol station, 21 substation. Same conventions and helpers as build_places_v10.py; the front (road, sea) is -y.
import os
HERE4 = os.path.dirname(os.path.abspath(__file__)); places = open(os.path.join(HERE4, 'build_places_v10.py')).read(); exec(compile(places.split('# ---------- 15 Roadside garage')[0].replace('os.path.dirname(os.path.abspath(__file__))', 'HERE4'), 'build_places_v10', 'exec'))
D2 = pi / 180
def ring(a, slot, cx, cy, r0, r1, z0, z1, n, tint=1., skip=(), t=0., k=2, hit=0, inner=None):
    """Round wall of `n` flat panels, r0 at the foot and r1 at the top; `skip` are panels left open. With `t` it has an inner face."""
    if a.skip(k): return
    if t and inner is not None and a.lod == 0: # lining in its own colour, a finger before the inner face
        l = bmesh.new()
        for i in range(n):
            if i in skip: continue
            u, v = i / n * 2 * pi, (i + 1) / n * 2 * pi; w = t + .012; c = lambda q, r, z: l.verts.new((cx + math.cos(q) * r, cy + math.sin(q) * r, z)); l.faces.new((c(v, r0 - w, z0), c(u, r0 - w, z0), c(u, r1 - w, z1), c(v, r1 - w, z1)))
        a._put(slot, l, Matrix(), inner, '')
    if inner is not None and a.lod == 2: t = 0. # nobody looks inside from that far
    b = bmesh.new()
    for i in range(n):
        if i in skip: continue
        u, v = i / n * 2 * pi, (i + 1) / n * 2 * pi; c = lambda q, r, z: b.verts.new((cx + math.cos(q) * r, cy + math.sin(q) * r, z))
        b.faces.new((c(u, r0, z0), c(v, r0, z0), c(v, r1, z1), c(u, r1, z1)))
        if t: b.faces.new((c(v, r0 - t, z0), c(u, r0 - t, z0), c(u, r1 - t, z1), c(v, r1 - t, z1))); b.faces.new((c(u, r1, z1), c(v, r1, z1), c(v, r1 - t, z1), c(u, r1 - t, z1)))
        if t: # sides beside an opening
            for q, o in ((u, (i - 1) % n), (v, (i + 1) % n)):
                if o in skip: e = [c(q, r0, z0), c(q, r0 - t, z0), c(q, r1 - t, z1), c(q, r1, z1)]; b.faces.new(e if q == v else e[::-1])
    a._put(slot, b, Matrix(), tint, '')
    if hit:
        for i in range(n):
            if i in skip: continue
            q = (i + .5) / n * 2 * pi; r = (r0 + r1) / 2 - (t or .1) / 2; solid(a, (2 * r * math.tan(pi / n) + .06, t or .1, z1 - z0), (cx + math.cos(q) * r, cy + math.sin(q) * r, (z0 + z1) / 2), (0, 0, q + pi / 2))
def sector(a, slot, cx, cy, r0, r1, z, h, u, v, n, tint=1., hit=True, k=2):
    """Flat ring floor between two angles (degrees), as wedge boxes."""
    if not a.skip(k):
        b = bmesh.new()
        for i in range(n):
            p, q = (u + (v - u) * i / n) * D2, (u + (v - u) * (i + 1) / n) * D2; c = [b.verts.new((cx + math.cos(w) * r, cy + math.sin(w) * r, y)) for y in (z - h, z) for w, r in ((p, r0), (p, r1), (q, r1), (q, r0))]
            for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): b.faces.new([c[j] for j in f])
        a._put(slot, b, Matrix(), tint, '')
    if hit:
        for i in range(n): w = (u + (v - u) * (i + .5) / n) * D2; r = (r0 + r1) / 2; solid(a, (r1 - r0, 2 * r1 * math.sin((v - u) / n * D2 / 2) + .03, h), (cx + math.cos(w) * r, cy + math.sin(w) * r, z - h / 2), (0, 0, w))
WHITE, RED, NAVY = (1.35, 1.32, 1.22), (1.15, .26, .17), (.20, .34, .46); LINING = (1.55, 1.52, 1.42)
# ---------- 19 Lighthouse ----------
def site19(a):
    X, Y = 0., 3.6; N = 24; door = (16, 17, 18, 19); Z = 9.1
    ring(a, 'stone', X, Y, 3.5, 3.3, -.9, .12, N, tint=.95); sector(a, 'concrete', X, Y, 0., 3.32, .12, .3, 0, 360, 12, tint=.9); slab(a, 2.4, 2.4, (0, -.3), .10)
    zs = [(.12, 2.25, 3.0, 2.86), (2.25, 4.1, 2.86, 2.74), (4.1, 6.0, 2.74, 2.61), (6.0, 7.9, 2.61, 2.48), (7.9, Z, 2.48, 2.4)]
    for i, (z0, z1, r0, r1) in enumerate(zs): ring(a, 'enamel', X, Y, r0, r1, z0, z1, N, tint=RED if i in (1, 3) else WHITE, skip=door if i == 0 else (), t=.28, hit=1, inner=LINING)
    a.box('concrete', (1.7, .5, .22), (X, Y - 2.86, 2.36), bev=.03, tint=1.1); [a.box('concrete', (.18, .42, 2.2), (X + s * .80, Y - 2.78, 1.2), bev=.02, tint=1.05) for s in (-1, 1)]; a.box('planks', (1.4, .07, 2.05), (X + 1.45, Y - 3.35, 1.14), (0, 0, -.75), tint=(.35, .55, .62)); solid(a, (1.4, .1, 2.05), (X + 1.45, Y - 3.35, 1.14), (0, 0, -.75))
    for q, z in ((200, 3.4), (20, 5.2), (120, 6.9)): # small windows
        w = q * D2; r = 2.86 - (z - 2.2) * .067; a.box('steel', (.62, .12, .86), (X + math.cos(w) * r, Y + math.sin(w) * r, z), (0, 0, w + pi / 2), tint=.6, bev=.02); a.box('glass', (.46, .15, .70), (X + math.cos(w) * r, Y + math.sin(w) * r, z), (0, 0, w + pi / 2), k=1, tint=.9)
    # winding stairs round the shaft: treads for the eye, tilted slabs for the feet
    a.cyl('steel', .34, Z + .4, (X, Y, (Z + .4) / 2 + .1), seg=16, tint=.7); solid(a, (.56, .56, Z + .4), (X, Y, (Z + .4) / 2)); S0, SWEEP = -50., 1098.; steps = [51, 26, 0][a.lod]
    for i in range(steps):
        u = S0 + SWEEP * i / steps; z = .12 + (Z - .12) * (i + 1) / steps; sector(a, 'steel', X, Y, .3, 2.06, z, .05, u, u + SWEEP / steps + 1, 1, tint=.75 if i % 2 else .85, hit=False)
    if a.lod < 2: a.tube('steel', [(X + math.cos(q) * .52, Y + math.sin(q) * .52, z + .95) for q, z in (((S0 + SWEEP * i / 80) * D2, .12 + (Z - .12) * i / 80) for i in range(81))], .022, k=1, seg=6, tint=.6)
    n = 40
    for i in range(n): u = (S0 + SWEEP * (i + .5) / n) * D2; z = .12 + (Z - .12) * (i + .5) / n; dz = (Z - .12) / n; run = 1.25 * SWEEP / n * D2; solid(a, (1.72, 2.06 * SWEEP / n * D2 + .06, .1), (X + math.cos(u) * 1.2, Y + math.sin(u) * 1.2, z - .04), Euler((math.atan2(dz, run), 0, u)))
    # lamp room: a part of the floor, glazing, lens on the shaft, balcony
    e = S0 + SWEEP - 1080; sector(a, 'steel', X, Y, .3, 2.14, Z, .1, e, e + 92, 4, tint=.7); gap = (0, 1) # panels of 12 that open to the balcony
    ring(a, 'enamel', X, Y, 2.34, 2.34, Z, Z + .55, 12, tint=WHITE, skip=gap, t=.12, hit=1); ring(a, 'glass', X, Y, 2.26, 2.26, Z + .55, Z + 2.25, 12, tint=.8, skip=gap, k=1)
    for i in range(12):
        q = i / 12 * 2 * pi; beam(a, 'steel', (X + math.cos(q) * 2.3, Y + math.sin(q) * 2.3, Z), (X + math.cos(q) * 2.3, Y + math.sin(q) * 2.3, Z + 2.3), .08, k=2, tint=.45)
        if i not in gap: q += pi / 12; solid(a, (1.2, .08, 1.7), (X + math.cos(q) * 2.2, Y + math.sin(q) * 2.2, Z + 1.4), (0, 0, q + pi / 2))
    ring(a, 'enamel', X, Y, 2.62, 1.0, Z + 2.25, Z + 3.35, N, tint=RED, t=.06, inner=LINING); ring(a, 'enamel', X, Y, 1.0, .12, Z + 3.35, Z + 3.75, N, tint=RED, t=.06, inner=LINING); ring(a, 'steel', X, Y, 2.0, 2.62, Z + 2.26, Z + 2.24, N, tint=.5, k=1); a.blob('steel', (.42, .42, .42), (X, Y, Z + 3.95), sub=2, tint=.6); beam(a, 'steel', (X, Y, Z + 4.0), (X, Y, Z + 5.1), .035, k=1, tint=.5); solid(a, (4.6, 4.6, .2), (X, Y, Z + 2.5))
    a.cyl('steel', .42, .3, (X, Y, Z + .6), seg=16, tint=.6); a.cyl('glass', .46, .85, (X, Y, Z + 1.22), seg=16, tint=1.5); [a.cyl('steel', .49, .03, (X, Y, Z + .82 + i * .2), k=1, seg=16, tint=.6) for i in range(5)]; solid(a, (.7, .7, 1.7), (X, Y, Z + .85))
    sector(a, 'steel', X, Y, 2.3, 3.5, Z, .1, 0, 360, 16, tint=.8)
    for i in range(16):
        q = i / 16 * 2 * pi; c, s = math.cos(q), math.sin(q); beam(a, 'steel', (X + c * 3.42, Y + s * 3.42, Z), (X + c * 3.42, Y + s * 3.42, Z + 1.08), .05, k=2, tint=.55); beam(a, 'steel', (X + c * 2.42, Y + s * 2.42, Z - .75), (X + c * 3.4, Y + s * 3.4, Z - .08), .07, k=1, tint=.55); q += pi / 16; solid(a, (1.42, .07, 1.1), (X + math.cos(q) * 3.44, Y + math.sin(q) * 3.44, Z + .55), (0, 0, q + pi / 2))
    [a.tube('steel', [(X + math.cos(i / 32 * 2 * pi) * 3.42, Y + math.sin(i / 32 * 2 * pi) * 3.42, Z + h) for i in range(33)], .024, k=1 if h < 1 else 2, seg=6, tint=.6) for h in (.36, .72, 1.08)]
    # keeper's store beside the tower
    x0, x1, y0, y1 = -7.6, -3.9, 2.6, 6.2; slab(a, 4.1, 4.0, (-5.75, 4.4), .10); wall(a, 'stone', x0, y0, x1, y0, .1, 2.4, [(1.3, 2.35, 0, 2.05)], t=.26, tint=1.1); wall(a, 'stone', x1, y0, x1, y1, .1, 2.4, [], t=.26, tint=1.1); wall(a, 'stone', x1, y1, x0, y1, .1, 2.4, [(1.3, 2.3, .95, 1.7)], t=.26, tint=1.1); wall(a, 'stone', x0, y1, x0, y0, .1, 2.4, [], t=.26, tint=1.1)
    gable(a, -5.75, 4.4, 3.7, 3.6, 2.5, 1.2, over=.3, missing=((1, 6),)); shelf(a, -7.2, 4.5, pi / 2, 1.9, 1.7, ((-.5, 0, .34, 'enamel', RED), (.4, 0, .36, 'planks', .9), (-.1, 1, .3, 'canvas', .8), (.6, 2, .26, 'enamel', NAVY))); a.box('planks', (1.1, .6, .06), (-4.6, 5.7, .86), tint=.8); [a.box('wood', (.07, .07, .74), (-4.6 + s * .48, 5.7, .47), k=1, tint=.6) for s in (-1, 1)]; solid(a, (1.1, .6, .8), (-4.6, 5.7, .5)); paper(a, -4.6, 5.7, .90, (0, 0, .3)); drum(a, -3.2, 7.0, tint=(.4, .55, .6)); crate(a, 3.9, 5.4, .8, .4); rocks(a, 4.4, .8, 6, 1.3, .7, high=.1); rocks(a, -4.8, .2, 4, 1.0, .5, high=.05); fence(a, [(-7.8, 8.0), (-1.0, 8.9), (5.2, 7.8)], broken=(1,))
    w = 150 * D2; place(a, 'loot', -6.0, 5.4, .3, .1); place(a, 'cache', X + math.cos(w) * 2.86, Y + math.sin(w) * 2.86, w + pi / 2, Z); place(a, 'note', -4.6, 5.7, 0, .92); place(a, 'panel', X - 2.2, Y - 1.35, 0, 1.45)
    a.box('enamel', (.36, .14, .5), (X - 2.2, Y - 1.35, 1.45), (0, 0, .55), tint=(.55, .62, .5), bev=.02); a.tube('plastic', [(X - 2.22, Y - 1.38, 1.7), (X - 2.3, Y - 1.4, 3.6), (X - 2.1, Y - 1.3, 7.6)], .02, k=1, seg=5, tint=.6)
# ---------- 20 Petrol station ----------
def site20(a):
    slab(a, 14.6, 7.4, (.3, .2), .06, tint=.62); slab(a, 9.4, 5.0, (-1.2, 7.0), .12); H = 3.0; x0, x1, y0, y1 = -5.6, 3.2, 5.0, 9.2; T = dict(t=.22, tint=1.25)
    wall(a, 'concrete', x0, y0, x1, y0, .12, H, [(.6, 3.4, .75, 2.35), (3.9, 4.95, 0, 2.15), (5.5, 8.2, .75, 2.35)], **T); wall(a, 'concrete', x1, y0, x1, y1, .12, H, [(1.4, 2.6, 1.2, 2.1)], **T); wall(a, 'concrete', x1, y1, x0, y1, .12, H, [(.6, 1.6, 0, 2.05)], **T); wall(a, 'concrete', x0, y1, x0, y0, .12, H, [], **T)
    a.box('sheet', (9.3, 4.9, .16), (-1.2, 7.1, H + .22), tint=.8); solid(a, (9.3, 4.9, .2), (-1.2, 7.1, H + .22)); a.box('enamel', (9.4, .14, .55), (-1.2, 4.62, H + .32), tint=RED, bev=.02); a.box('enamel', (9.42, .15, .14), (-1.2, 4.61, H + .30), tint=WHITE, bev=0)
    for u0, u1 in ((-5.0, -2.2), (-.1, 2.6)): # shop windows, one broken
        c = (u0 + u1) / 2; [a.box('steel', (.07, .1, 1.62), (u, y0, 1.67), k=1, tint=.6) for u in (u0, c, u1)]; a.box('steel', (u1 - u0, .1, .07), (c, y0, 2.46), k=1, tint=.6); a.box('glass', ((u1 - u0) / 2 - .06, .02, 1.5), (u0 + (u1 - u0) / 4, y0, 1.67), k=1, bev=0, tint=.8); solid(a, (u1 - u0, .1, 1.6), (c, y0, 1.67))
        if u0 < -1: a.box('glass', ((u1 - u0) / 2 - .06, .02, 1.5), (u1 - (u1 - u0) / 4, y0, 1.67), k=1, bev=0, tint=.8)
        else: a.box('planks', (1.5, .05, .26), (u1 - .7, y0 - .08, 1.4), (0, .12, 0), tint=.9); a.box('planks', (1.5, .05, .26), (u1 - .7, y0 - .08, 1.95), (0, -.09, 0), tint=.8)
    # canopy on two legs with a broad painted edge
    cy, ch = .2, 4.25; a.box('sheet', (9.6, 5.6, .14), (0, cy, ch), tint=.9); solid(a, (9.6, 5.6, .5), (0, cy, ch + .12))
    for (w, d, x, y) in ((9.7, .12, 0, cy - 2.82), (9.7, .12, 0, cy + 2.82), (.12, 5.7, -4.85, cy), (.12, 5.7, 4.85, cy)): a.box('enamel', (w, d, .62), (x, y, ch + .16), tint=WHITE, bev=.02); a.box('enamel', (w + .02, d + .02, .20), (x, y, ch + .02), tint=RED, bev=0)
    [beam(a, 'steel', (x, cy - 2.6, ch - .14), (x, cy + 2.6, ch - .14), .1, .16, k=1, tint=.6) for x in (-3.6, -1.2, 1.2, 3.6)]
    for x in (-2.7, 2.7):
        a.box('concrete', (1.3, 3.2, .36), (x, cy, .06), bev=.05, tint=1.1); solid(a, (1.3, 3.2, .36), (x, cy, .06)); a.box('enamel', (.36, .36, ch - .1), (x, cy + 1.2, ch / 2), tint=WHITE, bev=.03); solid(a, (.4, .4, ch), (x, cy + 1.2, ch / 2)); [a.box('enamel', (.10, .10, 1.0), (x + s * .5, cy - 1.45, .6), k=1, tint=(1.2, .95, .1), bev=.03) for s in (-1, 1)]
        for i, y in enumerate((cy - .75, cy + .25)): # pumps
            a.box('enamel', (.62, .5, 1.5), (x, y, .98), bev=.06, tint=RED if (x < 0) == (i == 0) else (1.2, 1.15, 1.0)); a.box('enamel', (.66, .54, .26), (x, y, 1.84), bev=.05, tint=WHITE); solid(a, (.66, .54, 1.8), (x, y, 1.05))
            for s in (-1, 1): a.box('plastic', (.02, .36, .30), (x + s * .315, y, 1.36), k=1, tint=.8); a.box('glow', (.012, .24, .07), (x + s * .326, y, 1.42), k=0, bev=0); a.box('steel', (.02, .34, .4), (x + s * .315, y, .72), k=1, tint=.8); a.tube('plastic', [(x + s * .33, y + .2, 1.2), (x + s * .52, y + .24, .72), (x + s * .46, y + .22, .32), (x + s * .36, y + .1, .7), (x + s * .35, y + .06, 1.02)], .024, k=1, seg=7)
        lamp(a, x, cy - .4, ch - .1)
    # tall price board without letters: a drop and four bars
    px, py = 7.0, -2.4; [beam(a, 'steel', (px + s * .75, py, -.4), (px + s * .75, py, 5.2), .14, tint=.65, hit=True) for s in (-1, 1)]; a.box('enamel', (1.9, .24, 2.7), (px, py, 4.1), tint=WHITE, bev=.04); solid(a, (1.9, .3, 2.7), (px, py, 4.1))
    for s in (-1, 1):
        y = py + s * .13; a.cyl('enamel', .40, .03, (px, y, 4.72), 'Y', seg=20, tint=RED); prism(a, 'enamel', [(-.29, .24), (0, .78), (.29, .24)], .016, Matrix.Translation((px, y, 4.72)), RED, k=2); [a.box('plastic', (1.3, .03, .26), (px, y, 3.86 - i * .36), k=1, bev=.01, tint=.8) for i in range(3)]; [a.box('enamel', (.13 + .05 * ((i + j) % 3), .035, .12), (px - .1 + j * .28, y, 3.86 - i * .36), k=1, bev=0, tint=(1.3, 1.1, .5)) for i in range(3) for j in range(3)]
    # inside: counter, shelves, fridge; outside: air stand, tanks, wreck
    a.box('planks', (2.4, .7, .95), (-3.9, 7.6, .6), tint=.8); a.box('enamel', (2.5, .8, .06), (-3.9, 7.6, 1.1), tint=(.8, .85, .8)); solid(a, (2.5, .8, 1.05), (-3.9, 7.6, .62)); a.box('steel', (.42, .4, .3), (-4.5, 7.6, 1.28), bev=.03, tint=.6); paper(a, -3.3, 7.5, 1.135, (0, 0, .2))
    shelf(a, 1.3, 7.2, 0, 2.2, 1.7, ((-.6, 0, .34, 'enamel', (.3, .45, .6)), (.4, 0, .36, 'planks', .9), (-.2, 1, .3, 'enamel', RED), (.6, 2, .26, 'canvas', .8))); shelf(a, -.6, 8.9, 0, 2.2, 2.0, ((-.6, 1, .3, 'planks', .8), (.5, 0, .3, 'enamel', NAVY))); a.box('enamel', (.9, .7, 1.95), (2.6, 8.6, 1.1), tint=(1.2, 1.2, 1.15), bev=.04); a.box('glass', (.7, .02, 1.5), (2.6, 8.24, 1.2), k=1, tint=.8); solid(a, (.9, .7, 1.95), (2.6, 8.6, 1.1)); lamp(a, -1.2, 7.0, 2.9)
    pickup(a, 5.6, 5.2, 1.35, (.95, .72, .28), missing=(1, 1)); [tyre(a, -6.4, 4.0, .17 + i * .21) for i in range(3)]; solid(a, (.75, .75, .66), (-6.4, 4.0, .38)); drum(a, 4.2, 8.7, tint=(1.1, .3, .2)); drum(a, 4.9, 8.9, tint=.9); a.box('enamel', (.4, .34, 1.1), (-6.3, .9, .6), tint=NAVY, bev=.04); a.tube('plastic', [(-6.1, .9, 1.0), (-5.8, .8, .5), (-6.0, .7, .12), (-6.3, .5, .10)], .02, k=1, seg=6); solid(a, (.4, .34, 1.1), (-6.3, .9, .6)); ivy(a, 3.34, 5.4, 3.34, 9.0, 2.9, 40, 1); bush(a, -6.4, 8.0, .9, .8, 260); bush(a, 5.6, -3.4, .6, .5, 120)
    place(a, 'loot', -1.0, 6.3, .2, .12); place(a, 'cache', -5.0, 8.7, 0, .12); place(a, 'recycler', -6.6, -2.0, .5); place(a, 'note', -3.3, 7.5, 0, 1.14); place(a, 'pump', -2.7, cy - .75, pi / 2, 1.3)
# ---------- 21 Substation ----------
def site21(a):
    slab(a, 12.4, 9.6, (0, 4.4), .05, tint=.72)
    def insulator(x, y, z, h=.62): a.cyl('stone', .05, h, (x, y, z + h / 2), k=1, seg=10, tint=(.62, .32, .2)); [a.cyl('stone', .115, .05, (x, y, z + .09 + i * .11), k=1, seg=14, r2=.07, tint=(.72, .36, .22)) for i in range(int(h / .12))]; a.cyl('steel', .035, .12, (x, y, z + h + .05), k=1, seg=8, tint=.8)
    for i, x in enumerate((-3.4, .4)): # transformers
        y = 6.2; a.box('concrete', (2.8, 2.2, .4), (x, y, .12), bev=.04); solid(a, (2.8, 2.2, .4), (x, y, .12)); a.box('enamel', (1.7, 1.15, 1.7), (x, y, 1.2), bev=.05, tint=(.62, .72, .66)); a.box('enamel', (1.8, 1.25, .1), (x, y, 2.08), bev=.03, tint=(.55, .64, .58)); solid(a, (2.5, 1.95, 1.9), (x, y, 1.25))
        for s in (-1, 1):
            for j in range([9, 5, 1][a.lod]): m = [9, 5, 1][a.lod]; a.box('enamel', (.05 if m > 1 else 1.4, .34, 1.35), (x + ((j + .5) / m - .5) * 1.5, y + s * .77, 1.12), bev=.01 if m > 5 else 0, tint=(.52, .62, .56))
        a.cyl('enamel', .24, 1.5, (x, y + .3, 2.62), 'X', seg=16, tint=(.62, .72, .66)); [a.box('steel', (.08, .1, .34), (x + s * .5, y + .3, 2.3), k=1, tint=.6) for s in (-1, 1)]; [insulator(x + (j - 1) * .52, y - .3, 2.12) for j in range(3)]; a.box('rust' if i else 'enamel', (.5, .16, .62), (x, y - .66, 1.0), tint=(.8, .75, .6), bev=.02)
    # gantry with three wires to the transformers
    for x in (-5.4, 2.6): lattice(a, (x, 3.4, .05), (x, 3.4, 6.2), .9, .5, 6, tint=.85)
    [beam(a, 'steel', (-5.6, 3.4 + s * .22, 6.1 + h), (2.8, 3.4 + s * .22, 6.1 + h), .08, k=2 if h == 0 else 1, tint=.8) for s in (-1, 1) for h in (0, .4)]; n = [16, 8, 0][a.lod]; [beam(a, 'steel', (-5.4 + 8 * i / n, 3.4 + (.22 if i % 2 else -.22), 6.1), (-5.4 + 8 * (i + 1) / n, 3.4 + (-.22 if i % 2 else .22), 6.5), .035, k=1, tint=.75) for i in range(n)]
    for i, x in enumerate((-3.92, -3.4, -2.88, -.12, .4, .92)):
        g = V((x, 3.4, 6.05)); [a.cyl('stone', .10, .06, (x, 3.4, 5.98 - j * .10), k=1, seg=12, r2=.06, tint=(.72, .36, .22)) for j in range(5)]
        if i != 4: a.tube('plastic', [(x, 3.4, 5.5), (x, 4.2, 4.0), (x, 5.2, 3.0), (x, 5.9, 2.86)], .014, k=1, seg=5, tint=.5)
        else: a.tube('plastic', [(x, 3.4, 5.5), (x + .1, 3.3, 3.2), (x + .5, 3.0, .4), (x + 1.2, 2.6, .08)], .014, k=1, seg=5, tint=.5)
    # control house with the board that brings the power back
    x0, x1, y0, y1 = 3.4, 6.4, 5.4, 8.6; slab(a, 3.4, 3.6, (4.9, 7.0), .12); wall(a, 'concrete', x0, y0, x1, y0, .12, 2.6, [(1.0, 2.05, 0, 2.05)], t=.2, tint=1.2); wall(a, 'concrete', x1, y0, x1, y1, .12, 2.6, [(1.0, 2.0, 1.2, 1.9)], t=.2, tint=1.2); wall(a, 'concrete', x1, y1, x0, y1, .12, 2.6, [], t=.2, tint=1.2); wall(a, 'concrete', x0, y1, x0, y0, .12, 2.6, [], t=.2, tint=1.2); a.box('concrete', (3.6, 3.8, .18), (4.9, 7.0, 2.8), bev=.03, tint=1.1); solid(a, (3.6, 3.8, .2), (4.9, 7.0, 2.8))
    a.box('enamel', (2.0, .34, 1.9), (4.9, 8.28, 1.1), tint=(.55, .64, .58), bev=.03); solid(a, (2.0, .4, 1.9), (4.9, 8.28, 1.1)); [a.cyl('enamel', .13, .03, (4.3 + i * .4, 8.09, 1.72), 'Y', k=1, seg=16, tint=(1.2, 1.18, 1.0)) for i in range(4)]; [a.box('steel', (.05, .16, .05), (4.3 + i * .4, 8.04, 1.3), (.5 if i % 2 else -.5, 0, 0), k=1, tint=.8) for i in range(4)]; [a.cyl('enamel', .03, .03, (4.2 + i * .2, 8.1, 1.05), 'Y', k=0, seg=8, tint=RED if i % 3 else (.3, .9, .3)) for i in range(8)]; a.box('plastic', (.7, .03, .5), (5.35, 8.1, .55), k=1, tint=.6); lamp(a, 4.9, 6.6, 2.7)
    a.box('planks', (.9, .5, .05), (3.95, 6.6, .85), tint=.8); solid(a, (.9, .5, .8), (3.95, 6.6, .45)); [a.box('wood', (.06, .06, .72), (3.95 + s * .38, 6.6, .46), k=1, tint=.6) for s in (-1, 1)]; paper(a, 3.95, 6.6, .885, (0, 0, .4))
    # fence with an open gate and warning plates
    fence(a, [(-1.4, -.2), (-6.4, -.2), (-6.4, 9.2), (6.9, 9.4), (6.9, -.2), (2.0, -.2)], broken=(2,)); [prism(a, 'enamel', [(-.24, 0), (0, .42), (.24, 0)], .012, Matrix.Translation((x, -.26, 1.15)), (1.3, 1.0, .12), k=1) for x in (-3.6, 4.4)]; [a.box('plastic', (.045, .035, .16), (x, -.27, 1.29), (0, .3, 0), k=1, bev=0) for x in (-3.6, 4.4)]
    a.cyl('wood', .62, .08, (-4.6, 1.2, .55), 'X', seg=20, tint=.8); a.cyl('wood', .62, .08, (-3.9, 1.2, .55), 'X', seg=20, tint=.8); a.cyl('plastic', .42, .62, (-4.25, 1.2, .55), 'X', seg=18, tint=1.2); solid(a, (.8, 1.2, 1.2), (-4.25, 1.2, .6)); crate(a, 5.6, 2.2, .8, .3); drum(a, 5.9, 3.4, tint=(.7, .75, .5)); bush(a, -5.8, 8.4, .8, .7, 220); bush(a, 6.4, 1.0, .5, .5, 110)
    place(a, 'loot', 5.82, 6.3, -pi / 2, .12); place(a, 'cache', -5.2, 4.8, 1.5, .05); place(a, 'note', 3.95, 6.6, 0, .9); place(a, 'panel', 4.9, 8.0, 0, 1.4)

exec(compile(('KINDS = [int(k)' + tail).replace('range(8)', 'range(19, 22)'), 'build_sites_tail', 'exec'))
