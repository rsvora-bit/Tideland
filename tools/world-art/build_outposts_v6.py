# Tideland world art (v0.19): seven small abandoned places of island revision 8. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_outposts_v6.py -- <outDir> [kind,kind]     writes site_<kind>.glb and adds the kinds to <outDir>/sites.json
# Same conventions and helpers as build_sites_v5.py. A fourth number of an anchor is its height above the yard; "note" is a sheet of paper the player can read.
import os, sys
HERE2 = os.path.dirname(os.path.abspath(__file__)); whole = open(os.path.join(HERE2, 'build_sites_v5.py')).read(); head, tail = whole.split('KINDS = [int(k)')
exec(compile(head.replace('os.path.dirname(os.path.abspath(__file__))', 'HERE2'), 'build_sites_v5', 'exec'))
GREEN = ((.30, .52, .12), (.24, .44, .10), (.40, .58, .16), (.20, .36, .09))
def place(a, name, x, y, yaw, z=0.):
    if not a.lod: ANCHORS[name] = [x, -y, yaw, z]
def leaves(a, spots, size, tints=GREEN, k=2):
    """Leaves as single bent quads. `spots` are (point, normal); far models get fewer and larger ones."""
    if a.skip(k): return
    step = [1, 3, 9][a.lod]; t = {}
    for i, (p, n) in enumerate(spots):
        if i % step: continue
        s = size * a.r.uniform(.6, 1.35) * [1, 1.55, 2.6][a.lod]; q = (V(n) + V((a.r.uniform(-.6, .6), a.r.uniform(-.6, .6), a.r.uniform(-.2, .8)))).to_track_quat('Z', 'Y') @ Quaternion((0, 0, 1), a.r.uniform(0, 6.28)); b = t.setdefault(i // step % len(tints), bmesh.new()); c = [V(p) + q @ V(v) for v in ((-.5 * s, 0, 0), (0, -.62 * s, .12 * s), (.5 * s, 0, 0), (0, .62 * s, .12 * s))]; vs = [b.verts.new(v) for v in c]; b.faces.new(vs)
    for i, b in t.items(): a._put('canvas', b, Matrix(), tints[i], '')
def ivy(a, x0, y0, x1, y1, z1, amount, side=1, size=.17, reach=.75):
    """Ivy that climbs a wall from A to B in tongues of different height."""
    A, B = V((x0, y0, 0)), V((x1, y1, 0)); d = B - A; n = V((d.y, -d.x, 0)).normalized() * side; spots = []; seed = a.r.random() * 9; r = random.Random(int(seed * 1e6))
    for _ in range(int(amount * d.length)):
        u = r.random(); h = z1 * (.35 + reach * max(0., noise.noise(V((u * d.length * .9 + seed, seed, 0))) + .45)); z = r.random() ** .8 * min(z1 * 1.04, h); spots.append((A + d * u + n * r.uniform(.03, .15) + V((0, 0, z)), n))
    leaves(a, spots, size)
    for i in range(int(d.length * 1.6)):
        u = r.random(); h = z1 * r.uniform(.4, .95); a.tube('bark', [A + d * u + n * .03, A + d * min(1, max(0, u + r.uniform(-.06, .06))) + n * .03 + V((0, 0, h * .5)), A + d * min(1, max(0, u + r.uniform(-.09, .09))) + n * .03 + V((0, 0, h))], .014, k=0, seg=5, tint=.8)
def bush(a, x, y, w, h, n, tints=GREEN): r = a.r; leaves(a, [((x + math.cos(b) * w * q, y + math.sin(b) * w * q, h * math.sqrt(max(0, 1 - q * q)) * r.uniform(.45, 1)), (math.cos(b) * q, math.sin(b) * q, .6)) for b, q in ((r.random() * 6.283, math.sqrt(r.random())) for _ in range(n))], .2, tints)
def logs(a, x0, y0, x1, y1, z0, rows, holes=(), r=.13, seed=1, over=.22):
    """Wall of round logs that cross at the corners, with openings like wall()."""
    A, B = V((x0, y0, 0)), V((x1, y1, 0)); L = (B - A).length; D = (B - A) / L; yaw = math.atan2(D.y, D.x); H = rows * r * 1.8; q = random.Random(seed)
    for j in range(rows):
        z = z0 + r + j * r * 1.8; cuts = [(-over - q.uniform(0, .08), L + over + q.uniform(0, .08))]
        for o in holes:
            if o[2] < z - z0 < o[3]: cuts = [c for a0, a1 in cuts for c in ((a0, min(a1, o[0])), (max(a0, o[1]), a1)) if c[1] - c[0] > .1]
        for c0, c1 in cuts: P, Q = A + D * c0 + V((0, 0, z)), A + D * c1 + V((0, 0, z)); a.cyl('bark' if q.random() < .3 else 'wood', r * q.uniform(.94, 1.05), c1 - c0, (P + Q) / 2, seg=12, r2=r * q.uniform(.9, 1.), tint=q.uniform(.75, 1.1), rot=(Q - P).to_track_quat('Z', 'Y').to_euler())
    us = sorted({0., L, *[u for o in holes for u in o[:2]]})
    for u0, u1 in zip(us, us[1:]):
        parts = [(0., H)]
        for o in holes:
            if o[0] < (u0 + u1) / 2 < o[1]: parts = [c for v0, v1 in parts for c in ((v0, min(v1, o[2])), (max(v0, o[3]), v1)) if c[1] - c[0] > .05]
        for v0, v1 in parts: c = A + D * (u0 + u1) / 2; solid(a, (u1 - u0, r * 1.9, v1 - v0), (c.x, c.y, z0 + (v0 + v1) / 2), (0, 0, yaw))
    for o in holes:
        at = lambda u, v: A + D * u + V((0, 0, z0 + v)); [beam(a, 'wood', at(u, o[2]), at(u, o[3]), .10, r * 2.3, k=1, tint=.6) for u in o[:2]]; beam(a, 'wood', at(o[0] - .08, o[3]), at(o[1] + .08, o[3]), .10, r * 2.3, k=1, tint=.6)
        if o[2] > .1: beam(a, 'wood', at(o[0] - .08, o[2]), at(o[1] + .08, o[2]), .10, r * 2.3, k=1, tint=.6)
    return H
def gable(a, x, y, w, d, z, rise, over=.4, slot='planks', boards_=9, missing=(), tint=.9):
    """Roof with its ridge along X; `missing` are (side, board) pairs that have fallen in."""
    half = d / 2 + over; L = math.hypot(half, rise); t = math.atan2(rise, half); b = (w + 2 * over) / boards_
    for s in (-1, 1):
        run = [i for i in range(boards_) if (s, i) not in missing]
        for i in run:
            px = x - w / 2 - over + (i + .5) * b; a.box(slot, (b + .02, L, .05), (px, y + s * half / 2, z + rise / 2 + a.r.uniform(-.008, .008)), (-s * t, 0, 0), tint=tint * a.r.uniform(.75, 1.15), bev=.006, warp=.004 if a.lod == 0 else 0)
            if (i + (s > 0)) % 3 == 0: a.blob('canvas', (b * .9, L * a.r.uniform(.2, .4), .05), (px, y + s * half * .62, z + rise * .38 + .035), (-s * t, 0, 0), k=1, sub=3, noi=.35, tint=GREEN[i % 4])
        while run:
            j = 0
            while j + 1 < len(run) and run[j + 1] == run[j] + 1: j += 1
            c = (run[0] + run[j] + 1) / 2; solid(a, ((j + 1) * b, L, .08), (x - w / 2 - over + c * b, y + s * half / 2, z + rise / 2), (-s * t, 0, 0)); run = run[j + 1:]
    beam(a, 'wood', (x - w / 2 - over, y, z + rise), (x + w / 2 + over, y, z + rise), .12, .10, tint=.6)
    for sx in (-1, 1):
        for i in range(n := [10, 6, 3][a.lod]): u = (i + .5) / n * 2 - 1; h = rise * (1 - abs(u)) * d / (2 * half) * 1.05 + .04; a.box('planks', (.045, d / n - .01, h), (x + sx * w / 2, y + u * d / 2, z + h / 2), tint=a.r.uniform(.7, 1.05), bev=.005)
        [beam(a, 'wood', (x + sx * (w / 2 + over - .04), y + s * half, z - .02), (x + sx * (w / 2 + over - .04), y, z + rise - .02), .06, .14, k=1, tint=.65) for s in (-1, 1)]; solid(a, (.08, d * .55, rise * .6), (x + sx * w / 2, y, z + rise * .3))
def paper(a, x, y, z, rot): a.box('canvas', (.21, .29, .004), (x, y, z), rot, k=1, bev=0, tint=(1.5, 1.45, 1.25)); [a.box('plastic', (.15, .008, .002), (V((x, y, z)) + Euler(rot).to_matrix() @ V((0, .09 - i * .035, .004))), rot, k=0, bev=0, tint=.8) for i in range(6)]
def sandbags(a, x0, y0, x1, y1, rows, tint=(.72, .62, .42)):
    A, B = V((x0, y0, 0)), V((x1, y1, 0)); L = (B - A).length; D = (B - A) / L; yaw = math.atan2(D.y, D.x); n = max(1, round(L / .52))
    for j in range(rows):
        for i in range(n - (j % 2)): p = A + D * (i + .5 + .5 * (j % 2)) * L / n; a.blob('canvas', (L / n * 1.06, .36, .2), (p.x, p.y, .09 + j * .165), (0, a.r.uniform(-.05, .05), yaw + a.r.uniform(-.08, .08)), k=2 if j == rows - 1 or i % 2 == 0 else 1, sub=3, sq=.55, noi=.08, tint=tuple(c * a.r.uniform(.75, 1.1) for c in tint))
    c = (A + B) / 2; solid(a, (L, .34, rows * .165 + .03), (c.x, c.y, rows * .0825), (0, 0, yaw))
def shelf(a, x, y, yaw, w=1.8, h=2.0, full=()):
    M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
    for sx in (-1, 1):
        for sy in (-1, 1): p = M @ V((sx * (w / 2 - .03), sy * .24, h / 2)); a.box('steel', (.05, .05, h), p, (0, 0, yaw), tint=.7)
    for i in range(4): p = M @ V((0, 0, .15 + i * (h - .25) / 3)); a.box('planks', (w, .52, .03), p, (0, 0, yaw), tint=a.r.uniform(.6, .95))
    for i, (u, lv, s, slot, tint) in enumerate(full): p = M @ V((u, 0, .165 + lv * (h - .25) / 3 + s / 2)); a.box(slot, (s * 1.25, s * .9, s), p, (0, 0, yaw + a.r.uniform(-.2, .2)), k=1, bev=.015, tint=tint)
    solid(a, (w, .52, h), (x, y, h / 2), (0, 0, yaw))

# ---------- 8 Forest cabin ----------
def site8(a):
    x0, x1, y0, y1 = -2.7, 2.5, 3.0, 7.1; a.box('stone', (5.7, 4.6, 1.0), (-.1, 5.05, -.38), tint=.75, bev=.03, warp=.02); boards(a, 'planks', 18, 5.1, 4.0, .05, (-.1, 5.05, .135), True, plane='XY', seed=8, tint=.8); solid(a, (5.7, 4.6, 1.04), (-.1, 5.05, -.36))
    n = 10; H = logs(a, x0, y0, x1, y0, .14, n, [(.7, 1.72, 0, 2.02), (3.1, 4.2, .92, 1.7)], seed=1); logs(a, x1, y0, x1, y1, .14, n, [(1.4, 2.5, .92, 1.7)], seed=2); logs(a, x1, y1, x0, y1, .14, n, [], seed=3); logs(a, x0, y1, x0, y0, .14, n, [(1.5, 2.5, .92, 1.7)], seed=4)
    gable(a, -.1, 5.05, 5.2, 4.1, .14 + H, 1.75, .5, missing=((-1, 7), (-1, 8), (1, 8)), boards_=11)
    for i in range(3): beam(a, 'planks', (1.3 + i * .32, 4.4 + i * .2, 1.0 - i * .2), (1.9 + i * .22, 3.6 + i * .3, 2.6 - i * .3), .28, .04, k=1, tint=a.r.uniform(.5, .9))
    # porch
    boards(a, 'planks', 16, 5.2, 1.5, .05, (-.1, 1.98, .115), True, plane='XY', seed=9, tint=.75); solid(a, (5.2, 1.5, .5), (-.1, 1.98, -.11)); [pole(a, 'wood', (x, 1.4, -.3), (x, 1.4, 2.25), .075, hit=True, tint=.8) for x in (-2.5, -.35, 2.3)]
    beam(a, 'wood', (-2.7, 1.4, 2.28), (2.5, 1.4, 2.28), .12, .14, tint=.7); [beam(a, 'planks', (-2.55 + i * .47, 1.1, 2.24), (-2.55 + i * .47, 2.9, 2.74), .44, .035, k=2, tint=a.r.uniform(.6, 1.)) for i in range(11) if i != 6]; solid(a, (5.4, 1.9, .08), (-.1, 2.0, 2.5), (.27, 0, 0)); [pole(a, 'wood', (x, 1.4, h), (y, 1.4, h), .035, k=1, tint=.8) for x, y in ((-2.5, -2.05), (.3, 2.3)) for h in (.55, .95)]; solid(a, (2.0, .08, .95), (1.3, 1.4, .55))
    # A laid door serves as a ramp to the porch: the low eave leaves no room for the automatic step.
    t = math.atan2(.17, .75); [a.box('planks', (.24, .84, .05), (-2.1 + i * .25, .87, .055), (t, 0, 0), tint=a.r.uniform(.6, .9), warp=.003 if a.lod == 0 else 0) for i in range(6)]; solid(a, (1.5, .84, .1), (-1.48, .87, .03), (t, 0, 0))
    # door hangs open, chimney
    a.box('planks', (.96, .05, 1.92), (-1.98 - .28, 2.6, 1.12), (0, 0, -1.25), tint=.7); solid(a, (.96, .08, 1.92), (-2.26, 2.6, 1.12), (0, 0, -1.25))
    for j in range([15, 9, 1][a.lod]):
        m = [15, 9, 1][a.lod]; h = 4.7 / m; w = 1.05 - .35 * min(1, j / m * 1.6); a.box('stone', (w, w * .95, h - .02), (2.95 + (1.05 - w) * -.2, 5.9, (j + .5) * h - .1), (0, 0, a.r.uniform(-.05, .05)), bev=.04, warp=.018 if a.lod < 2 else 0, tint=a.r.uniform(.65, 1.05))
    solid(a, (1.0, 1.0, 2.6), (2.98, 5.9, 1.3))
    # bed, table with the note, stove, shelf
    a.box('wood', (.95, 2.0, .3), (-2.0, 5.9, .35), tint=.7); a.blob('canvas', (.9, 1.9, .24), (-2.0, 5.9, .56), sq=.75, noi=.06, sub=4, tint=(.42, .40, .34)); a.blob('canvas', (.6, .36, .16), (-2.0, 6.6, .7), sq=.6, noi=.08, k=1, tint=(.8, .76, .64)); solid(a, (.95, 2.0, .62), (-2.0, 5.9, .4)); boards(a, 'wood', 5, 1.2, .75, .05, (.3, 6.4, .9), False, plane='XY', seed=3); [a.box('wood', (.07, .07, .74), (.3 + sx * .52, 6.4 + sy * .3, .52), k=1, tint=.7) for sx in (-1, 1) for sy in (-1, 1)]; solid(a, (1.2, .75, .8), (.3, 6.4, .53)); paper(a, .2, 6.3, .935, (0, 0, .3)); a.cyl('steel', .045, .11, (.62, 6.45, .98), k=1, seg=12); a.cyl('glow', .03, .015, (.62, 6.45, 1.045), k=1, seg=8)
    a.cyl('steel', .28, .7, (1.75, 6.25, .5), seg=18, tint=.45); a.cyl('steel', .3, .05, (1.75, 6.25, .87), seg=18, tint=.35); a.tube('steel', [(1.75, 6.25, .9), (1.75, 6.25, 1.9), (2.6, 6.0, 2.1)], .07, k=1, seg=10, tint=.4); solid(a, (.5, .5, .85), (1.75, 6.25, .55)); [a.box('planks', (1.5, .24, .03), (-.6, 6.88, z), k=1, tint=.8) for z in (1.45, 1.8)]; [a.cyl('rust', .05, .12, (-1.2 + i * .2, 6.88, 1.53), k=0, seg=10, tint=a.r.uniform(.7, 1.3)) for i in range(6)]
    # yard: stacked wood, chopping block, broken fence, brambles
    for r_ in range(5): [a.cyl('bark', .08, .7, (-4.0, 4.2 + i * .165 + (r_ % 2) * .08, .08 + r_ * .145), 'X', k=2 if (i + r_) % 2 == 0 else 1, seg=9, tint=a.r.uniform(.7, 1.15)) for i in range(10)]
    solid(a, (.72, 1.75, .74), (-4.0, 5.0, .37)); a.cyl('bark', .3, .5, (-4.4, 2.3, .22), seg=18, r2=.27, tint=.9); a.cyl('wood', .26, .02, (-4.4, 2.3, .475), k=1, seg=18, tint=1.3); solid(a, (.5, .5, .5), (-4.4, 2.3, .22)); drum(a, 3.4, 7.4, tint=(.6, .8, .9)); crate(a, 3.6, 3.4, .7, .4)
    ivy(a, 2.65, 3.0, 2.65, 5.3, 2.5, 60); ivy(a, 2.4, 7.25, -2.6, 7.25, 2.4, 55); bush(a, 3.6, 6.7, .8, .8, 260); bush(a, -3.3, 7.2, .9, .7, 260)
    place(a, 'loot', -.9, 4.0, .5, .16); place(a, 'recycler', 5.0, .2, -.5); place(a, 'note', .2, 6.3, 0, .95)
# ---------- 9 Old guard shelter ----------
def site9(a):
    slab(a, 3.0, 2.8, (-2.4, 3.6), .1); x0, x1, y0, y1 = -3.6, -1.2, 2.5, 4.7
    wall(a, 'planks', x0, y0, x1, y0, .1, 2.35, [(.45, 1.95, 1.0, 1.85)], tint=.9); wall(a, 'planks', x1, y0, x1, y1, .1, 2.35, [(.5, 1.45, 0, 2.05)]); wall(a, 'planks', x1, y1, x0, y1, .1, 2.35, [(.8, 1.7, 1.15, 1.75)]); wall(a, 'planks', x0, y1, x0, y0, .1, 2.35, [(.5, 1.6, 1.0, 1.85)])
    [a.box('wood', (.12, .12, 2.7), (x, y, 1.25), tint=.6) for x in (x0, x1) for y in (y0, y1)]; roofed(a, -2.4, 3.6, 2.6, 2.4, 2.85, 2.5, 4, 5, over=.45); a.box('planks', (1.7, .4, .05), (-2.55, 2.75, 1.08), tint=.8); solid(a, (1.7, .4, .1), (-2.55, 2.75, 1.05)); paper(a, -2.7, 2.78, 1.115, (0, 0, -.2)); a.box('enamel', (.26, .2, .14), (-2.15, 2.78, 1.18), k=1, tint=(.25, .3, .26)); a.tube('plastic', [(-2.05, 2.75, 1.22), (-1.9, 2.72, 1.12), (-1.8, 2.8, 1.12)], .01, k=0, seg=5); lamp(a, -2.4, 3.6, 2.4); a.box('wood', (.4, .4, .05), (-2.3, 3.5, .55), tint=.8); [a.box('wood', (.05, .05, .5), (-2.3 + sx * .16, 3.5 + sy * .16, .3), k=1) for sx in (-1, 1) for sy in (-1, 1)]; solid(a, (.4, .4, .5), (-2.3, 3.5, .33))
    # boom across the old road, counterweight, dragon's teeth
    a.box('concrete', (.6, .6, 1.0), (-.4, 1.2, .1), bev=.04); a.box('steel', (.22, .3, .7), (-.4, 1.2, .85), tint=.7); solid(a, (.55, .55, 1.25), (-.4, 1.2, .6)); P, Q = V((-1.3, 1.2, .95)), V((4.9, 1.0, 1.55)); [pole(a, 'enamel', P.lerp(Q, i / 10), P.lerp(Q, (i + 1) / 10), .045, k=2, tint=(1.3, .32, .2) if i % 2 else (1.4, 1.36, 1.25)) for i in range(10)]; solid(a, (.09, .09, (Q - P).length), (P + Q) / 2, (Q - P).to_track_quat('Z', 'Y').to_euler()); a.box('steel', (.35, .3, .4), (-1.35, 1.2, .93), tint=.5)
    for x, y, r_ in ((5.8, 1.6, .2), (6.6, 3.0, .7), (5.4, 4.3, -.3)): a.cyl('concrete', .62, .95, (x, y, .4), seg=4, r2=.2, rot=(0, .06, r_), tint=.9); solid(a, (.7, .7, .85), (x, y, .4), (0, 0, r_ + .78))
    sandbags(a, .4, 3.2, 3.2, 3.2, 5); sandbags(a, 3.4, 3.4, 3.4, 5.4, 4); sandbags(a, 1.2, 5.6, 2.8, 5.7, 1)
    # searchlight on a post, sign, crates
    pole(a, 'steel', (.8, 5.4, -.6), (.8, 5.4, 4.2), .07, hit=True); a.cyl('steel', .26, .34, (.8, 5.15, 4.2), 'Y', seg=18, tint=.6); a.cyl('glass', .23, .02, (.8, 4.97, 4.2), 'Y', k=1, seg=18); a.box('steel', (.5, .06, .4), (.8, 5.35, 4.1), k=1, tint=.5); [pole(a, 'wood', (x, 1.9, -.5), (x, 1.9, 1.9), .045, hit=True, tint=.8) for x in (-5.2, -4.3)]; a.box('enamel', (1.2, .03, .6), (-4.75, 1.85, 1.55), (0, .06, 0), tint=(1.25, 1.05, .35)); [a.box('plastic', (.16, .012, .62), (-5.15 + i * .3, 1.83, 1.55), (0, .7, 0), k=1, bev=0) for i in range(4)]
    crate(a, 2.2, 4.5, .75, .2); crate(a, -4.6, 4.6, .8, -.2); drum(a, -5.0, 5.7, tint=.9); drum(a, -4.4, 5.9, lying=True, tint=(.8, .6, .4)); ivy(a, -1.1, 4.85, -3.7, 4.85, 2.2, 70); bush(a, -3.9, 5.1, .7, .6, 200); bush(a, 6.0, 3.6, .8, .5, 200)
    place(a, 'loot', 1.3, 4.35, .3); place(a, 'recycler', 4.9, -.6, -.5); place(a, 'note', -2.7, 2.78, 0, 1.12)
# ---------- 10 Collapsed warehouse ----------
def site10(a):
    slab(a, 11.4, 7.2, (0, 5.4), .08); X = [-5.4, -2.7, 0, 2.7, 5.4]; y0, y1, ez, rz = 2.1, 8.7, 3.3, 4.5; ym = (y0 + y1) / 2
    for i, x in enumerate(X):
        broken = i >= 3; [beam(a, 'steel', (x, y, -.3), (x + (.25 if broken and y == y0 else 0), y, ez if not (broken and y == y0) else 2.2), .16, .2, tint=.75, hit=True) for y in (y0, y1)]
        if not broken: beam(a, 'steel', (x, y0, ez), (x, ym, rz), .12, .22, tint=.7); beam(a, 'steel', (x, ym, rz), (x, y1, ez), .12, .22, tint=.7)
        else: beam(a, 'steel', (x, y1, ez), (x - .2, y0 + 1.1, .5 if i == 4 else 1.5), .12, .22, tint=.6, hit=True)
    for s in (0, 1):
        for u in (.12, .5, .88): Y = y0 + (ym - y0) * u if s == 0 else y1 - (y1 - ym) * u; Z = ez + (rz - ez) * u; beam(a, 'steel', (X[0] - .3, Y, Z + .12), (X[2] + .3, Y, Z + .12), .07, .1, k=1, tint=.8)
    half = ym - y0; L = math.hypot(half + .4, (rz - ez) * (half + .4) / half); t = math.atan2(rz - ez, half)
    for s in (-1, 1):
        for i in range(6):
            if (s, i) in ((-1, 3), (1, 5)): continue
            corr(a, 1.05, L, (X[0] - .1 + i * 1.0 + .4, ym + s * (half + .4) / 2, rz - (rz - ez) * (half + .4) / half / 2 + .2), (-s * t, 0, 0), tint=a.r.uniform(.75, 1.15))
        solid(a, (6.0, L, .08), (-2.4, ym + s * (half + .4) / 2, rz - (rz - ez) * (half + .4) / half / 2 + .2), (-s * t, 0, 0))
    # the fallen half of the roof leans from the back wall to the floor
    A, B = V((4.1, 8.6, 3.35)), V((4.1, 3.2, .55)); d = B - A; tl = math.atan2(-d.z, d.y * -1)
    for i in range(4): corr(a, 1.0, d.length, V((2.6 + i * .95, 5.9 + a.r.uniform(-.2, .2), 1.98 + .03 * (i % 2))), (tl, a.r.uniform(-.05, .05), a.r.uniform(-.06, .06)), tint=a.r.uniform(.7, 1.1), bend=.01)
    solid(a, (3.9, d.length, .1), (4.05, 5.9, 1.95), (tl, 0, 0))
    wall(a, 'sheet', X[0], y1, X[4], y1, .1, 3.1, [(3.4, 4.6, 1.5, 2.3)], metal=True); wall(a, 'sheet', X[0], y1, X[0], y0, .1, 3.1, [(2.2, 4.4, 0, 2.7)], metal=True); wall(a, 'sheet', X[0], y0, X[1], y0, .1, 3.1, metal=True); wall(a, 'sheet', X[1], y0, X[2], y0, .1, 1.1, metal=True, tint=.9); corr(a, 1.0, 2.6, (1.0, 1.2, .1), (.05, .02, .5), tint=.8); corr(a, 1.0, 2.2, (6.6, 3.0, .15), (.1, .04, -.4), tint=.9)
    shelf(a, -3.9, 8.2, 0, 2.4, 2.1, ((-.8, 0, .4, 'planks', .9), (0, 0, .35, 'canvas', (.6, .5, .3)), (.7, 1, .4, 'planks', .8), (-.6, 1, .3, 'enamel', (.4, .6, .5)), (.2, 2, .3, 'planks', 1.))); shelf(a, -1.2, 8.2, 0, 2.2, 2.1, ((-.6, 0, .45, 'planks', .7), (.5, 0, .4, 'enamel', (.8, .5, .25)), (.1, 1, .3, 'planks', 1.), (.7, 2, .3, 'canvas', (.5, .55, .4)))); shelf(a, -4.0, 5.6, 1.57, 2.2, 2.1, ((-.6, 0, .4, 'planks', .8), (.4, 1, .4, 'planks', 1.), (.6, 0, .45, 'enamel', (.3, .4, .5))))
    for x, y, r_ in ((-2.0, 5.2, .1), (-1.9, 5.25, .1), (.4, 6.9, -.3)): z = .16 if (x, y) != (-1.9, 5.25) else .32; [a.box('planks', (1.2, .12, .025), (x, y - .4 + i * .2, z + .05), (0, 0, r_), k=1, tint=a.r.uniform(.7, 1.1)) for i in range(5)]; [a.box('wood', (.1, 1.0, .09), (x + u, y, z), (0, 0, r_), k=2, tint=.7) for u in (-.5, 0, .5)]
    solid(a, (1.2, 1.0, .3), (-2.0, 5.2, .22), (0, 0, .1)); solid(a, (1.2, 1.0, .16), (.4, 6.9, .14), (0, 0, -.3)); crate(a, .4, 6.9, .75, .1, .2); crate(a, -1.7, 5.2, .7, .3, .38); drum(a, -4.9, 3.0, tint=(.5, .7, .9)); drum(a, -4.3, 2.8, tint=.9); drum(a, 1.4, 3.5, lying=True, tint=(1., .7, .4)); rocks(a, 4.6, 2.3, 7, 1.1, .42, high=.1, slot='concrete')
    a.box('enamel', (.7, .45, 1.2), (-3.2, 2.5, .7), tint=(.35, .45, .5)); solid(a, (.7, .45, 1.2), (-3.2, 2.5, .7)); paper(a, -3.2, 2.735, 1.0, (pi / 2, 0, pi)); lamp(a, -2.7, 5.4, 3.4); ivy(a, 5.5, 8.85, -.5, 8.85, 3.0, 70); ivy(a, -5.55, 2.1, -2.9, 2.0, 2.4, 45, 1); bush(a, 5.6, 7.4, 1.0, 1.0, 320); bush(a, 6.3, 4.6, .8, .6, 220)
    place(a, 'loot', -2.6, 7.3, .1, .08); place(a, 'cache', .9, 7.95, -.2, .08); place(a, 'recycler', 4.2, -.4, -.5); place(a, 'note', -3.2, 2.8, 0, 1.05)
# ---------- 11 Small coast station ----------
def site11(a):
    F = .55; x0, x1, y0, y1 = -3.6, .4, 3.2, 6.6; [pole(a, 'wood', (x, y, -1.4), (x, y, F), .11, k=2, tint=.7) for x in (x0, -1.6, x1) for y in (1.9, y0, 5.0, y1)]
    boards(a, 'planks', 22, 4.7, 5.2, .06, (-1.6, 4.25, F - .03), True, plane='XY', seed=4, tint=.95); solid(a, (4.7, 5.2, .5), (-1.6, 4.25, F - .25)); [a.box('planks', (1.3, .32, .06), (-1.2, 1.55 - i * .3, F * (2 - i) / 3 - .03), tint=.85) for i in range(2)]; t = math.atan2(F, 1.1); solid(a, (1.4, 1.25, .2), (-1.2, 1.12, F / 2 - .1), (t, 0, 0))
    W = (1.15, 1.2, 1.12); wall(a, 'planks', x0, y0, x1, y0, F, 2.4, [(.4, 1.5, 1.0, 1.8), (2.1, 3.1, 0, 2.05)], tint=1.35); wall(a, 'planks', x1, y0, x1, y1, F, 2.4, [(1.0, 2.3, 1.0, 1.8)], tint=1.35); wall(a, 'planks', x1, y1, x0, y1, F, 2.4, [], tint=1.35); wall(a, 'planks', x0, y1, x0, y0, F, 2.4, [(1.0, 2.3, 1.0, 1.8)], tint=1.35); [a.box('wood', (.13, .13, 2.5), (x, y, F + 1.2), tint=1.5) for x in (x0, x1) for y in (y0, y1)]
    gable(a, -1.6, 4.9, 4.0, 3.4, F + 2.4, 1.2, .4, tint=.75, boards_=9, missing=((1, 2),)); a.box('planks', (.95, .05, 1.95), (-.45 + .55, 2.72, F + .98), (0, 0, 1.75), tint=(.5, .75, .85)); solid(a, (.95, .08, 1.95), (.1, 2.72, F + .98), (0, 0, 1.75))
    # life ring, oars, net, chart table with the log
    for i in range(16): b, c = i / 16 * 6.283, (i + 1) / 16 * 6.283; a.tube('canvas', [(-3.05 + math.cos(b) * .32, 3.05, F + 1.35 + math.sin(b) * .32), (-3.05 + math.cos(c) * .32, 3.05, F + 1.35 + math.sin(c) * .32)], .07, k=1, seg=8, tint=(1.5, .45, .2) if i % 4 < 2 else (1.4, 1.36, 1.25))
    [a.tube('wood', [(-3.72 - i * .08, 3.6 + i * .3, .3), (-3.70, 4.2 + i * .3, 2.7)], .028, k=1, seg=8, tint=1.2) for i in range(2)]; [a.box('wood', (.03, .16, .6), (-3.70, 4.25 + i * .3, 2.6), (-.25, 0, 0), k=1, tint=1.1) for i in range(2)]; boards(a, 'wood', 4, 1.6, .7, .05, (-2.6, 6.15, F + .85), False, plane='XY', seed=5); [a.box('wood', (.07, .07, .82), (-2.6 + sx * .7, 6.15 + sy * .28, F + .42), k=1) for sx in (-1, 1) for sy in (-1, 1)]; solid(a, (1.6, .7, .88), (-2.6, 6.15, F + .44)); paper(a, -2.8, 6.05, F + .885, (0, 0, .25)); a.box('enamel', (.4, .26, .3), (-2.15, 6.25, F + 1.02), k=1, tint=(.5, .56, .5)); a.box('glow', (.05, .01, .03), (-2.0, 6.115, F + 1.1), k=1, bev=0); lamp(a, -1.6, 4.9, F + 2.35)
    # boat on trestles, slip rails towards the sea, buoys, signal mast
    n = [18, 10, 6][a.lod]; m = [7, 5, 3][a.lod]; tb = bmesh.new(); g = []
    for i in range(n + 1):
        u = i / n * 2 - 1; w = .82 * (1 - abs(u) ** 2.6 * (.98 if u < 0 else .35)); h = .62 + .22 * u * u; g.append([tb.verts.new((3.5 + math.sin(s * pi / 2) * w * (1 - .12 * (1 - abs(s))), 4.2 + u * 2.3, .62 + h * (1 - abs(math.cos(s * pi / 2)) ** .7))) for s in [j / m * 2 - 1 for j in range(m + 1)]])
    for i in range(n):
        for j in range(m): tb.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    dup = tb.copy(); a._put('enamel', tb, Matrix(), (.55, .85, .9), ''); [f.normal_flip() for f in dup.faces]; a._put('planks', dup, Matrix.Translation((0, 0, .03)), .8, ''); [a.box('planks', (1.45, .22, .04), (3.5, y, 1.2), k=1, tint=.9) for y in (3.2, 4.4, 5.5)]; [a.box('wood', (1.7, .12, .12), (3.5, y, .58), tint=.7) for y in (3.0, 5.4)]; [beam(a, 'wood', (3.5 + s * .75, y, -.2), (3.5 + s * .55, y, .6), .09, k=1, tint=.7) for s in (-1, 1) for y in (3.0, 5.4)]; solid(a, (1.5, 4.3, 1.3), (3.5, 4.2, .66))
    [beam(a, 'steel', (3.5 + s * .55, 1.4, .05), (3.5 + s * .55, -6.5, -.9), .08, .1, tint=.6) for s in (-1, 1)]; [beam(a, 'wood', (2.7, y, -.02 + (y - 1.4) * .12), (4.3, y, -.02 + (y - 1.4) * .12), .14, .1, k=1, tint=.6) for y in (1.0, -.4, -1.8, -3.2, -4.6)]
    for x, y, c in ((1.4, 2.4, (1.5, .4, .2)), (1.9, 2.9, (1.3, 1.1, .4)), (1.3, 3.2, (1.4, .5, .25))): a.blob('enamel', (.5, .5, .55), (x, y, .26), (a.r.uniform(-.4, .4), .5, 0), sub=4, sq=0, tint=c); a.cyl('steel', .05, .14, (x, y, .56), k=1, seg=8); solid(a, (.42, .42, .5), (x, y, .25))
    pole(a, 'wood', (-5.2, 5.6, -.9), (-5.2, 5.6, 6.2), .09, hit=True, tint=1.1); beam(a, 'wood', (-6.1, 5.6, 5.2), (-4.3, 5.6, 5.2), .08, tint=1.1); a.cyl('steel', .12, .3, (-5.2, 5.6, 6.35), k=1, seg=12); a.cyl('glow', .09, .16, (-5.2, 5.6, 6.32), k=1, seg=12); [a.box('canvas', (.01, .5, .34), (-6.0 + i * .55, 5.6, 4.85), (0, 0, 1.57), k=1, bev=0, tint=c) for i, c in enumerate(((1.4, .4, .2), (.3, .5, 1.), (1.4, 1.3, .4)))]
    [pole(a, 'wood', (x, 7.6, -.6), (x, 7.6, 1.7), .05, hit=True) for x in (1.2, 3.2, 5.2)]; [pole(a, 'wood', (1.0, 7.6, z), (5.4, 7.6, z), .03, k=1) for z in (.9, 1.6)]
    if a.lod < 2: q = [22, 9][a.lod]; [a.tube('canvas', [(1.2 + 4 * i / q, 7.55, 1.58), (1.2 + 4 * (i + (1 if s else -1) * 2.2) / q, 7.42, .15)], .006, k=1, seg=4, tint=(.35, .5, .42)) for i in range(2, q - 1) for s in (0, 1)]
    crate(a, 5.6, 3.2, .7, .3); drum(a, 5.6, 5.6, tint=(.5, .8, .95)); place(a, 'loot', -.5, 5.9, .2, F + .02); place(a, 'cache', -4.6, 3.4, .5); place(a, 'recycler', 5.6, .2, -.5); place(a, 'note', -2.8, 6.05, 0, F + .9)
# ---------- 12 Remains of a camp ----------
def site12(a):
    tent(a, -3.9, 4.0, .75, 3.0, 2.4, 1.7, (1.0, .52, .22), torn=True)
    # a bare frame of poles and the canvas that slid off it
    c = V((3.4, 5.0, 0)); [pole(a, 'wood', c + V((math.cos(b) * 1.7, math.sin(b) * 1.7, -.3)), c + V((math.cos(b) * -.16, math.sin(b) * -.16, 3.3)), .045, k=2, tint=a.r.uniform(.7, 1.), hit=i % 2 == 0) for i, b in enumerate([k * 6.283 / 7 for k in range(7)])]; a.tube('canvas', [c + V((math.cos(b) * .1, math.sin(b) * .1, 3.02 + .02 * (b % 2))) for b in [k * .9 for k in range(9)]], .02, k=1, seg=6, tint=.8)
    n = [12, 6, 3][a.lod]; tb = bmesh.new(); g = [[tb.verts.new((1.75 + 2.2 * i / n, 3.0 + 2.0 * j / n, .04 + .16 * abs(noise.noise(V((i / n * 4, j / n * 4, 2)))) + .75 * max(0, i / n - .55) * (j / n))) for i in range(n + 1)] for j in range(n + 1)]; [tb.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i])) for j in range(n) for i in range(n)]; a._put('canvas', tb, Matrix(), (.55, .50, .36), '')
    for i in range(12): b = i / 12 * 6.283; s = a.r.uniform(.2, .32); a.blob('stone', (s * 1.2, s, s * .9), (math.cos(b) * .66, 1.9 + math.sin(b) * .66, .05), (0, 0, b), sub=3, sq=.3, noi=.25, tint=a.r.uniform(.45, .85))
    [a.tube('bark', [(math.cos(b) * .45, 1.9 + math.sin(b) * .45, .05), (math.cos(b) * -.1, 1.9, .13)], .05, k=1, seg=8, tint=.2) for b in (.5, 2.2, 3.9)]; a.cyl('stone', .5, .05, (0, 1.9, .01), k=1, seg=14, tint=.16); solid(a, (1.2, 1.2, .22), (0, 1.9, .08)); beam(a, 'steel', (-.75, 1.9, -.2), (-.75, 1.9, .8), .03, k=1); beam(a, 'steel', (.75, 1.9, -.2), (.75, 1.9, .5), .03, k=1)
    for p, q in (((-2.0, .7), (-1.0, 3.5)), ((1.9, 2.6), (1.5, .4)), ((-.9, 4.0), (1.2, 4.3))): p, q = V((*p, .2)), V((*q, .2)); e = (q - p).to_track_quat('Z', 'Y').to_euler(); a.cyl('bark', .22, (q - p).length, (p + q) / 2, seg=18, r2=.18, tint=.85, rot=e); solid(a, (.37, .37, (q - p).length), (p + q) / 2, e); [a.blob('canvas', (.34, .28, .07), p.lerp(q, u) + V((0, 0, .2)), k=1, sub=3, noi=.3, tint=GREEN[int(u * 9) % 4]) for u in (.2, .55, .8)]
    # tipped camp table, cool box, rucksack, lantern pole, map board
    a.box('planks', (1.5, .75, .04), (-1.6, 6.3, .42), (1.05, 0, .2), tint=.9); [beam(a, 'steel', (-1.6 + s * .6, 6.2, .5), (-1.6 + s * .7, 7.1, .1), .03, k=1) for s in (-1, 1)]; solid(a, (1.5, .5, .7), (-1.6, 6.35, .35), (0, 0, .2)); a.box('enamel', (.62, .4, .36), (.1, 6.5, .18), (0, 0, .5), bev=.03, tint=(.35, .6, .9)); a.box('enamel', (.64, .42, .06), (.45, 6.95, .05), (.1, .1, .9), bev=.02, tint=(1.3, 1.3, 1.25)); solid(a, (.62, .4, .36), (.1, 6.5, .18), (0, 0, .5)); a.blob('canvas', (.5, .34, .66), (-2.3, 2.6, .3), (.25, 0, .4), sq=.5, noi=.08, sub=4, tint=(.75, .3, .16)); a.blob('canvas', (.42, .16, .26), (-2.25, 2.4, .22), (0, 0, .4), sq=.5, k=1, tint=(.6, .25, .14)); solid(a, (.42, .32, .6), (-2.3, 2.6, .3), (0, 0, .4))
    pole(a, 'wood', (2.6, 1.2, -.5), (2.75, 1.3, 2.3), .045, hit=True); beam(a, 'wood', (2.7, 1.3, 2.2), (2.1, 1.25, 2.3), .05, k=1); a.tube('steel', [(2.15, 1.25, 2.28), (2.15, 1.25, 2.05)], .008, k=0, seg=4); a.cyl('steel', .09, .04, (2.15, 1.25, 2.05), k=1, seg=12); a.cyl('glass', .07, .16, (2.15, 1.25, 1.94), k=1, seg=12); a.cyl('steel', .09, .05, (2.15, 1.25, 1.84), k=1, seg=12)
    [pole(a, 'wood', (x, 7.2, -.5), (x, 7.2, 1.7), .05, hit=True, tint=.8) for x in (1.4, 2.6)]; a.box('planks', (1.35, .04, .8), (2.0, 7.14, 1.3), tint=.9); a.box('canvas', (.8, .004, .55), (1.85, 7.115, 1.32), k=1, bev=0, tint=(1.2, 1.15, .9)); paper(a, 2.42, 7.112, 1.3, (pi / 2, 0, 0)); solid(a, (1.35, .1, .8), (2.0, 7.14, 1.3))
    crate(a, -5.4, 5.9, .65, .3); [a.cyl('steel', .055, .13, (-.6 + i * .28, 5.3 + (i % 2) * .3, .06), 'X' if i % 2 else 'Z', k=1, seg=10, tint=a.r.uniform(.6, 1.2)) for i in range(4)]; bush(a, 4.6, 6.6, .8, .6, 220); bush(a, -5.6, 3.0, .7, .5, 200)
    place(a, 'loot', .9, 5.6, .5); place(a, 'recycler', 5.2, -.4, -.5); place(a, 'note', 2.42, 7.0, 0, 1.3)
# ---------- 13 Abandoned lookout ----------
def site13(a):
    F = 4.6; x0, x1, y0, y1 = -1.7, 1.9, 2.4, 6.0
    for x in (x0, x1):
        for y in (y0, y1): a.box('concrete', (.6, .6, .9), (x, y, -.25), k=1); beam(a, 'wood', (x * 1.12, (y - 4.2) * 1.12 + 4.2, -.3), (x, y, F + 3.0), .19, tint=.85, hit=True)
    for z0, z1 in ((.3, 2.3), (2.4, 4.4)):
        for p, q in (((x0, y1), (x1, y1)), ((x1, y0), (x1, y1)), ((x0, y0), (x1, y0))):
            if z0 < 1 and p == (x0, y0): continue
            beam(a, 'wood', (*p, z0), (*q, z1), .09, .05, k=1, tint=.7); beam(a, 'wood', (*q, z0), (*p, z1), .09, .05, k=1, tint=.7)
        [beam(a, 'wood', (*p, z1), (*q, z1), .12, tint=.7) for p, q in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0)))]
    boards(a, 'planks', 20, 5.0, 4.6, .06, (.1, 4.2, F - .03), True, plane='XY', seed=13, tint=.9); solid(a, (5.0, 4.6, .16), (.1, 4.2, F - .08)); [beam(a, 'wood', (-2.4, y, F - .14), (2.6, y, F - .14), .12, .18, tint=.65) for y in (2.1, 3.5, 4.9, 6.3)]
    # stair: one long flight along the left side, walked as a smooth ramp
    n, run = 23, 6.1; sx = -2.4 - run; yy = 4.2
    for i in range(n): a.box('planks', (run / n + .05, 1.05, .05), (sx + (i + .5) * run / n, yy, (i + 1) * F / n - .03), k=2 if i % 2 == 0 else 1, tint=a.r.uniform(.7, 1.05))
    [beam(a, 'wood', (sx - .1, yy + s * .55, -.15), (-2.4, yy + s * .55, F - .1), .07, .24, tint=.7) for s in (-1, 1)]; [beam(a, 'wood', (sx, yy + s * .57, 1.0), (-2.4, yy + s * .57, F + 1.0), .07, .06, tint=.85) for s in (-1, 1)]; [beam(a, 'wood', (sx + run * u, yy + s * .57, F * u - .1), (sx + run * u, yy + s * .57, F * u + 1.0), .07, k=1, tint=.8) for s in (-1, 1) for u in (.02, .25, .5, .75)]; [beam(a, 'wood', (sx + run * u, yy + s * .5, -.4), (sx + run * u, yy + s * .5, F * u - .1), .12, tint=.7, hit=True) for s in (-1, 1) for u in (.36, .7)]
    t = math.atan2(F, run); L = math.hypot(F, run); solid(a, (L + .1, 1.05, .16), (sx + run / 2 + .08 * math.sin(t), yy, F / 2 - .08 * math.cos(t)), (0, -t, 0)); [solid(a, (L, .06, .9), (sx + run / 2, yy + s * .58, F / 2 + .55), (0, -t, 0)) for s in (-1, 1)]
    for p, q in (((-2.4, 1.9), (2.6, 1.9)), ((2.6, 1.9), (2.6, 6.5)), ((2.6, 6.5), (-2.4, 6.5)), ((-2.4, 6.5), (-2.4, 4.75)), ((-2.4, 3.65), (-2.4, 1.9))):
        L = math.dist(p, q); [beam(a, 'wood', (*p, F + h), (*q, F + h), .06, .09, k=2 if h > 1 else 1, tint=.85) for h in (.5, 1.05)]; m = max(1, round(L / 1.2)); [beam(a, 'wood', (p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m, F), (p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m, F + 1.08), .07, k=1, tint=.8) for i in range(m + 1)]; solid(a, (L, .08, 1.08), ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, F + .54), (0, 0, math.atan2(q[1] - p[1], q[0] - p[0])))
    gable(a, .1, 4.2, 4.0, 4.0, F + 3.0, 1.1, .5, tint=.8, boards_=10, missing=((-1, 0), (-1, 1), (1, 6)))
    # telescope on its stand, desk with the watch log
    [a.tube('steel', [(1.6 + math.cos(b) * .4, 2.7 + math.sin(b) * .4, F), (1.6, 2.7, F + 1.05)], .018, k=1, seg=6) for b in (.5, 2.6, 4.7)]; a.cyl('enamel', .07, .8, (1.6, 2.6, F + 1.18), seg=14, r2=.05, rot=(pi / 2 - .12, 0, 0), tint=(.4, .5, .46)); a.cyl('steel', .085, .1, (1.6, 2.18, F + 1.23), k=1, seg=14, rot=(pi / 2 - .12, 0, 0)); solid(a, (.5, .5, 1.1), (1.6, 2.7, F + .55)); a.box('planks', (1.5, .6, .05), (.1, 6.0, F + .85), tint=.9); [a.box('wood', (.07, .07, .84), (.1 + s * .65, 6.0, F + .42), k=1) for s in (-1, 1)]; solid(a, (1.5, .6, .88), (.1, 6.0, F + .44)); paper(a, 0, 5.92, F + .885, (0, 0, .1)); a.cyl('steel', .05, .12, (.5, 6.0, F + .93), k=1, seg=12); lamp(a, .1, 4.2, F + 2.7)
    crate(a, 3.6, 5.6, .7, .3); drum(a, 3.9, 4.4, tint=.8); [a.box('planks', (1.4, .14, .03), (3.6 + i * .1, 3.0 + i * .16, .04 + i * .02), (0, 0, .4 + i * .3), k=1, tint=a.r.uniform(.6, 1.)) for i in range(5)]; bush(a, 2.4, 6.6, .7, .7, 220); bush(a, -2.2, 6.4, .6, .6, 180)
    place(a, 'loot', -1.5, 5.8, .3, F + .02); place(a, 'recycler', 4.8, .2, -.5); place(a, 'note', 0, 5.92, 0, F + .9)
# ---------- 14 Overgrown building ----------
def site14(a):
    slab(a, 8.2, 6.2, (0, 5.4), .08); x0, x1, y0, y1 = -3.8, 3.8, 2.6, 8.2; H = 3.0
    wall(a, 'concrete', x0, y0, x1, y0, .08, H, [(.8, 2.1, .9, 2.1), (3.1, 4.4, 0, 2.2), (5.4, 6.7, .9, 2.1)], t=.26, tint=1.05); wall(a, 'concrete', x0, y1, x0, y0, .08, H, [(1.6, 2.9, .9, 2.1)], t=.26, tint=1.05); wall(a, 'concrete', x0, y1, 1.4, y1, .08, H, [(1.8, 3.1, .9, 2.1)], t=.26, tint=1.05)
    # the back right corner has come down in steps
    for u0, u1, h in ((0, 2.0, 3.0), (2.0, 2.9, 2.1), (2.9, 3.7, 1.0), (3.7, 5.6, .45)): a.box('concrete', (.26, u1 - u0, h), (x1, y0 + (u0 + u1) / 2, .08 + h / 2), tint=1.0, warp=.03, bev=.03); solid(a, (.28, u1 - u0, h), (x1, y0 + (u0 + u1) / 2, .08 + h / 2))
    a.box('concrete', (.9, .26, 1.5), (1.85, y1, .8), tint=1., warp=.05, bev=.03); solid(a, (.9, .28, 1.5), (1.85, y1, .8)); rocks(a, 3.0, 7.4, 16, 1.3, .55, high=.35, slot='concrete', tint=1.); solid(a, (1.8, 1.4, .5), (3.0, 7.5, .22))
    wall(a, 'concrete', -.9, 5.0, -.9, y1, .08, H, [(.4, 1.4, 0, 2.1)], t=.16, tint=.95)
    # flat roof over the left part, torn edge with bent reinforcement
    a.box('concrete', (4.6, 6.0, .22), (-1.6, 5.4, H + .19), bev=.03, tint=.95); solid(a, (4.6, 6.0, .22), (-1.6, 5.4, H + .19)); a.box('concrete', (1.6, 3.0, .22), (1.35, 4.1, H - .12), (0, .38, 0), bev=.04, warp=.05, tint=.9); solid(a, (1.6, 3.0, .22), (1.35, 4.1, H - .12), (0, .38, 0)); [a.tube('steel', [(.7 + a.r.uniform(-.1, .1), 5.8 + i * .28, H + .2), (1.2 + a.r.uniform(0, .3), 5.8 + i * .28 + a.r.uniform(-.1, .1), H + a.r.uniform(-.3, .2)), (1.4 + a.r.uniform(0, .4), 5.9 + i * .28, H - a.r.uniform(.2, .8))], .010, k=1, seg=5) for i in range(8)]
    # inside: desk, cabinets, bunk; useful things on the shelf
    a.box('enamel', (1.4, .7, .05), (-2.6, 7.4, .85), tint=(.6, .6, .5)); [a.box('enamel', (.4, .62, .74), (-2.6 + s * .48, 7.4, .46), k=1, tint=(.45, .5, .42)) for s in (-1, 1)]; solid(a, (1.4, .7, .82), (-2.6, 7.4, .46)); paper(a, -2.7, 7.3, .885, (0, 0, -.15)); a.cyl('steel', .05, .3, (-2.1, 7.5, 1.02), k=1, seg=10); a.cyl('enamel', .12, .1, (-2.05, 7.42, 1.2), k=1, seg=12, r2=.06, rot=(.4, 0, 0), tint=(.4, .55, .4)); shelf(a, -3.4, 4.7, 1.57, 1.8, 1.9, ((-.5, 0, .35, 'planks', .9), (.4, 0, .4, 'enamel', (.7, .5, .3)), (-.3, 1, .3, 'canvas', (.6, .55, .4)), (.4, 2, .3, 'planks', 1.))); [a.box('enamel', (.5, .5, 1.5), (.1 + i * .54, 7.7, .84), (0, 0, .04 * i), tint=(.42, .5, .46)) for i in range(2)]; solid(a, (1.1, .5, 1.5), (.37, 7.7, .84)); drum(a, 2.6, 3.5, tint=(.9, .7, .4)); lamp(a, -2.4, 5.4, 2.95)
    # a young tree has grown through the hole in the roof
    P = [(2.2, 5.9, -.2), (2.3, 5.8, 1.4), (2.1, 5.9, 2.8), (2.35, 6.1, 4.2), (2.2, 6.0, 5.4)]; [a.cyl('bark', r0, (V(q) - V(p)).length + .1, (V(p) + V(q)) / 2, seg=12, r2=r1, rot=(V(q) - V(p)).to_track_quat('Z', 'Y').to_euler(), tint=1.1) for p, q, r0, r1 in zip(P, P[1:], (.15, .125, .10, .075), (.125, .10, .075, .045))]; solid(a, (.26, .26, 5.0), (2.2, 5.92, 2.4)); r = a.r; ends = []
    for i in range(13): b = i * 2.4; z = 2.7 + i * .22; L = 1.75 - .07 * i; s = V((2.2, 5.95, z)); e = s + V((math.cos(b) * L, math.sin(b) * L, .55)); a.tube('bark', [s, s.lerp(e, .5) + V((0, 0, .12)), e], .028, k=1, seg=6); ends += [(s.lerp(e, u), .62 if u > .8 else .45) for u in (.55, .8, 1.)]
    leaves(a, [(p + V((x, y, z)), (x, y, z + .3)) for p, w in ends for x, y, z in ((r.gauss(0, w * .5), r.gauss(0, w * .5), r.gauss(0, w * .4)) for _ in range(34))], .21)
    ivy(a, x0 - .14, 8.2, x0 - .14, 2.6, 3.1, 130, 1); ivy(a, x0, y0 - .14, -.8, y0 - .14, 3.0, 105, 1, reach=.6); ivy(a, 1.4, y1 + .14, x0, y1 + .14, 3.1, 120, 1); leaves(a, [((r.uniform(-3.9, .4), r.uniform(2.5, 8.3), H + .32 + r.random() * .12), (0, 0, 1)) for _ in range(900)], .2); leaves(a, [((r.uniform(-3.8, -1.0), 2.42 + r.uniform(-.06, .04), H + .2 - r.random() ** 2 * 1.3), (0, -1, 0)) for _ in range(260)], .17)
    bush(a, 4.6, 7.0, 1.1, .9, 380); bush(a, -4.6, 6.2, .8, .7, 260); bush(a, 4.5, 3.4, .8, .7, 240); bush(a, -3.0, 1.9, .7, .5, 200); crate(a, 5.3, 5.2, .7, .3)
    place(a, 'loot', -2.0, 5.5, .2, .08); place(a, 'cache', .5, 6.5, -.3, .08); place(a, 'recycler', 5.0, -.4, -.5); place(a, 'note', -2.7, 7.3, 0, .9)

exec(compile(('KINDS = [int(k)' + tail).replace('range(8)', 'range(8, 15)'), 'build_sites_tail', 'exec'))
