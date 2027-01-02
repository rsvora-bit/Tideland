# Tideland world art (v0.19): the eight landmark sites of island revision 7. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_sites_v5.py -- <outDir> [kind,kind]     writes site_<kind>.glb and sites.json
# Nodes "site<kind>__lod<k>__<slot>", surfaces and COLOR_0 as in build_props.py; "enamel" is worn paint whose colour is only the tint. Origin = middle of the open yard where the road arrives, ground = z 0.
# Front (Blender -Y, glTF +Z) looks down the road, or out to sea at the wreck and the pier. Foundations and piles continue below ground, so uneven terrain never shows a gap.
# sites.json: solids = oriented boxes in glTF space {c, h, q}; anchors = places for saved containers {loot, cache, recycler: [x, z, yaw]} standing on the ground.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ARGS = sys.argv[sys.argv.index('--') + 1:]
src = open(os.path.join(HERE, 'build_props.py')).read(); exec(compile(src.split("for g in argv[1].split(',')")[0], 'build_props', 'exec'))
from mathutils import Quaternion
SOLIDS, ANCHORS = [], {}
def solid(a, size, at, rot=(0, 0, 0)):
    if a.lod: return
    q = Euler(rot).to_quaternion(); SOLIDS.append({'c': [round(at[0], 3), round(at[2], 3), round(-at[1], 3)], 'h': [round(size[0] / 2, 3), round(size[2] / 2, 3), round(size[1] / 2, 3)], 'q': [round(q.x, 4), round(q.z, 4), round(-q.y, 4), round(q.w, 4)]})
def anchor(a, name, x, y, yaw):
    if not a.lod: ANCHORS[name] = [x, -y, yaw]
def beam(a, slot, p, q, w, h=None, k=2, tint=1., hit=False):
    p, q = V(p), V(q); d = q - p; r = d.to_track_quat('Z', 'Y').to_euler(); a.box(slot, (w, h or w, d.length), (p + q) / 2, r, k=k, bev=.006, tint=tint)
    if hit: solid(a, (w, h or w, d.length), (p + q) / 2, r)
def pole(a, slot, p, q, r, k=2, seg=10, tint=1., hit=False):
    a.tube(slot, [p, q], r, k=k, seg=seg, tint=tint)
    if hit: d = V(q) - V(p); solid(a, (r * 1.8, r * 1.8, d.length), (V(p) + V(q)) / 2, d.to_track_quat('Z', 'Y').to_euler())
def corr(a, w, h, at, rot=(0, 0, 0), tint=1., k=2, pitch=.15, amp=.022, bend=0., slot='sheet'):
    """Corrugated sheet in its own XY plane, ribs along Y."""
    if a.skip(k): return
    n = [max(4, int(w / pitch) * 4), max(3, int(w / pitch)), 1][a.lod]; rows = 3 if a.lod == 0 else 1; t = bmesh.new(); g = [[t.verts.new(((i / n - .5) * w, (j / rows - .5) * h, (amp * math.sin(i / n * w / pitch * 2 * pi) if a.lod == 0 else (amp * (i % 2) if a.lod == 1 else 0)) - bend * (j / rows) ** 2 * h * (.6 + .4 * math.sin(i / n * 3)) + (a.r.uniform(-.006, .006) if a.lod == 0 else 0))) for i in range(n + 1)] for j in range(rows + 1)]
    for j in range(rows):
        for i in range(n): t.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    a._put(slot, t, Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(), tint, '')
def dish(a, r, depth, at, rot, k=2, slot='enamel', tint=.95):
    """Paraboloid with a real back shell, rim, feed horn and struts; looks along local +Z."""
    if a.skip(k): return
    M = Matrix.Translation(V(at)) @ Euler(rot).to_matrix().to_4x4(); rings = [5, 3, 2][a.lod]; seg = [28, 16, 9][a.lod]
    for side in (0, 1):
        t = bmesh.new(); c = t.verts.new((0, 0, -side * .03)); prev = None
        for i in range(1, rings + 1):
            q = r * i / rings; ring = [t.verts.new((math.cos(j / seg * 2 * pi) * q, math.sin(j / seg * 2 * pi) * q, depth * (q / r) ** 2 - side * .03)) for j in range(seg)]
            for j in range(seg):
                vs = [c, ring[j], ring[(j + 1) % seg]] if prev is None else [prev[j], ring[j], ring[(j + 1) % seg], prev[(j + 1) % seg]]; t.faces.new(vs[::-1] if side else vs)
            prev = ring
        a._put(slot, t, M, tint * (.8 if side else 1), '')
    P = lambda *p: M @ V(p); n = 20
    if a.lod < 2: a.tube('steel', [P(math.cos(j / n * 2 * pi) * r, math.sin(j / n * 2 * pi) * r, depth) for j in range(n + 1)], .022, k=1, seg=6, tint=.8)
    [a.tube('steel', [P(math.cos(b) * r * .72, math.sin(b) * r * .72, depth * .5), P(0, 0, r * .85)], .012, k=1, seg=5) for b in (.5, 2.6, 4.7)]; f = Euler(rot); a.cyl('steel', .06 * r + .03, .16, P(0, 0, r * .85), k=1, seg=10, rot=f, tint=.6); a.cyl('steel', r * .22, .18, P(0, 0, -.10), k=1, seg=12, rot=f, tint=.6)
def lattice(a, base, top, w0, w1, n, legs=4, slot='steel', leg=.09, tint=.9, turn=0., hit=True, roll=0.):
    """Tapered lattice mast between two points; it may stand, lean or lie."""
    base, top = V(base), V(top); d = top - base; F = d.to_track_quat('Z', 'Y') @ Quaternion((0, 0, 1), roll + pi / legs); r = lambda t: (w0 + (w1 - w0) * t) * .5 / math.cos(pi / legs) * 1.0
    P = lambda t, i: base + d * t + F @ V((math.cos(i / legs * 2 * pi) * r(t), math.sin(i / legs * 2 * pi) * r(t), 0))
    for i in range(legs): beam(a, slot, P(0, i), P(1, i), leg, tint=tint)
    if hit: solid(a, (w0 * .95, w0 * .95, d.length * .5), base + d * .25, F.to_euler()); solid(a, (w1 * 1.3, w1 * 1.3, d.length * .5), base + d * .75, F.to_euler())
    for j in range(n):
        t0, t1 = j / n, (j + 1) / n
        for i in range(legs):
            beam(a, slot, P(t1, i), P(t1, i + 1), leg * .55, k=1, tint=tint * .9); beam(a, slot, P(t0, i), P(t1, i + 1), leg * .5, k=2 if j % 2 == 0 else 1, tint=tint * .85)
            if a.lod == 0: beam(a, slot, P(t0, i + 1), P(t1, i), leg * .5, k=0, tint=tint * .85)
    return P
def slab(a, w, d, at, top=.10, deep=.9, tint=.9):
    x, y = at; a.box('concrete', (w, d, top + deep), (x, y, (top - deep) / 2), bev=.03, tint=tint, warp=.012); solid(a, (w, d, top + deep), (x, y, (top - deep) / 2))
def wall(a, slot, x0, y0, x1, y1, z0, h, holes=(), n=5, t=.05, seed=1, tint=1., metal=False, inner=None):
    """Wall from A to B with rectangular openings (u0, u1, v0, v1) measured along the wall and from its foot. Solids follow the openings."""
    A, B = V((x0, y0, 0)), V((x1, y1, 0)); L = (B - A).length; yaw = math.atan2(y1 - y0, x1 - x0); at = lambda u, v: (x0 + math.cos(yaw) * u, y0 + math.sin(yaw) * u, z0 + v); us = sorted({0., L, *[u for o in holes for u in o[:2]]})
    for ui, (u0, u1) in enumerate(zip(us, us[1:])):
        if u1 - u0 < .02: continue
        cuts = [(0., h)]
        for o in holes:
            if o[0] < (u0 + u1) / 2 < o[1]: cuts = [c for v0, v1 in cuts for c in ((v0, min(v1, o[2])), (max(v0, o[3]), v1)) if c[1] - c[0] > .02]
        for v0, v1 in cuts:
            w, hh = u1 - u0, v1 - v0; c = at((u0 + u1) / 2, (v0 + v1) / 2); solid(a, (w, max(t, .08), hh), c, (0, 0, yaw))
            if metal: # painted sheets have a face on both sides
                q = tint * a.r.uniform(.9, 1.1); corr(a, w, hh, c, (pi / 2, 0, yaw), tint=q, slot=slot)
                if slot == 'enamel': corr(a, w, hh, c, (pi / 2, 0, yaw + pi), tint=q, slot=slot)
            elif a.lod == 2 or slot in ('concrete', 'plaster', 'brick'): a.box(slot, (w, t, hh), c, (0, 0, yaw), tint=tint, bev=.01)
            else:
                m = max(1, round(w / .19)); W = [1 + a.r.uniform(-.25, .25) for _ in range(m)]; e = 0
                for q in W: b = q / sum(W) * w; p = at(u0 + e + b / 2, (v0 + v1) / 2); a.box(slot, (b - .008, t + a.r.uniform(-.006, .006), hh - a.r.uniform(0, .02)), p, (0, a.r.uniform(-.004, .004), yaw), tint=tint * a.r.uniform(.8, 1.15), bev=.005, warp=.002 if a.lod == 0 else 0); e += b
            if inner: a.box(inner, (w, .03, hh), V(c) + V((-math.sin(yaw), math.cos(yaw), 0)) * -.03, (0, 0, yaw), k=1, tint=.75)
    for o in holes:
        for u in o[:2]: beam(a, 'wood' if not metal else 'steel', at(u, o[2]), at(u, o[3]), .09, t + .06, k=1, tint=.7)
        for v in o[2:]:
            if v > .05: beam(a, 'wood' if not metal else 'steel', at(o[0] - .05, v), at(o[1] + .05, v), .09, t + .06, k=1, tint=.7)
def drum(a, x, y, rot=0, tint=1., lying=False, slot='rust'):
    R, H = .29, .88; z = R if lying else H / 2; ax = 'X' if lying else 'Z'; a.cyl(slot, R, H, (x, y, z), ax, seg=20, tint=tint)
    for u in (-.42, -.14, .14, .42): a.cyl(slot, R + .014, .022, (x + (u if lying else 0), y, z + (0 if lying else u)), ax, k=0, seg=20, tint=tuple(c * .8 for c in tint) if isinstance(tint, tuple) else tint * .8)
    solid(a, (H, R * 1.8, R * 2) if lying else (R * 1.8, R * 1.8, H), (x, y, z))
def crate(a, x, y, s=.8, yaw=0., z=0., tint=1.):
    M = Euler((0, 0, yaw)).to_matrix()
    for sx in (-1, 1): boards_at(a, (x, y, z), M, s, sx)
    a.box('planks', (s, s, .03), (x, y, z + s - .015), (0, 0, yaw), tint=tint * .95); a.box('planks', (s * .98, s * .98, .03), (x, y, z + .03), (0, 0, yaw), k=1, tint=tint * .6); solid(a, (s, s, s), (x, y, z + s / 2), (0, 0, yaw))
def boards_at(a, o, M, s, sx):
    for i in range(4):
        h = s / 4; zz = o[2] + (i + .5) * h; p = M @ V((sx * (s / 2 - .015), 0, 0)); q = M @ V((0, sx * (s / 2 - .015), 0)); e = M.to_euler(); a.box('planks', (.03, s - .02, h - .01), (o[0] + p.x, o[1] + p.y, zz), e, k=2 if i % 2 == 0 else 1, tint=a.r.uniform(.8, 1.1)); a.box('planks', (s - .02, .03, h - .01), (o[0] + q.x, o[1] + q.y, zz), e, k=2 if i % 2 == 0 else 1, tint=a.r.uniform(.8, 1.1))
    for sy in (-1, 1): p = M @ V((sx * (s / 2 + .008), sy * (s / 2 - .05), 0)); a.box('wood', (.05, .09, s), (o[0] + p.x, o[1] + p.y, o[2] + s / 2), M.to_euler(), k=0, tint=.7)
def rocks(a, x, y, n, spread, size, tint=.8, slot='stone', high=.35):
    for i in range(n): b = a.r.random() * 6.283; d = math.sqrt(a.r.random()) * spread; s = size * a.r.uniform(.5, 1.3); a.blob(slot, (s * 1.3, s, s * .85), (x + math.cos(b) * d, y + math.sin(b) * d, s * .2 + (1 - d / spread) * high), (a.r.random(), a.r.random(), b), k=2 if s > size * .8 else 1, sub=3, sq=.25, noi=.28, tint=tint * a.r.uniform(.8, 1.15))
def fence(a, pts, broken=()):
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        p, q = V((*p, 0)), V((*q, 0)); d = q - p; n = max(1, round(d.length / 2.4))
        for j in range(n + 1): b = p + d * j / n; lean = V((a.r.uniform(-.12, .12), a.r.uniform(-.12, .12), 0)); pole(a, 'steel', b - V((0, 0, .5)), b + V((0, 0, 1.9)) + lean, .03, seg=8, tint=.8, hit=True)
        if i in broken: continue
        for z in (.25, 1.05, 1.8): pole(a, 'steel', p + V((0, 0, z)), q + V((0, 0, z + a.r.uniform(-.08, .08))), .012, k=1, seg=5)
        if a.lod < 2:
            m = int(d.length / (.28 if a.lod == 0 else .56))
            for j in range(m): u = j / m; b = p + d * u; c = p + d * min(1, u + 1.4 / d.length); a.tube('steel', [b + V((0, 0, .15)), c + V((0, 0, 1.8))], .005, k=1, seg=4, tint=.8); a.tube('steel', [b + V((0, 0, 1.8)), c + V((0, 0, .15))], .005, k=1, seg=4, tint=.8)
        solid(a, (d.length, .08, 1.8), (p + q) / 2 + V((0, 0, .9)), (0, 0, math.atan2(d.y, d.x)))
def tank(a, x, y, z, r, L, slot='enamel', tint=1.):
    a.cyl(slot, r, L, (x, y, z), 'X', seg=30, tint=tint); [a.cyl(slot, r, .22, (x + s * (L / 2 + .11), y, z), 'X', seg=30, r2=r * .72, tint=tint, rot=(0, s * pi / 2, 0)) for s in (-1, 1)]; [a.cyl('steel', r + .015, .06, (x + u * L, y, z), 'X', k=1, seg=30, tint=.7) for u in (-.34, 0, .34)]
    for s in (-1, 1): a.box('concrete', (.28, r * 1.7, z), (x + s * L * .32, y, z / 2 - .15), tint=.85)
    a.cyl('steel', .16, .14, (x, y, z + r + .05), k=1, seg=14); solid(a, (L + .4, r * 1.75, z + r), (x, y, (z + r) / 2))
def roofed(a, x, y, w, d, z0, z1, sheets, seed, over=.35, missing=(), slant=0):
    """Mono-pitch sheet roof, z0 at the front eave, z1 at the back."""
    L = math.hypot(d + 2 * over, z1 - z0); tilt = math.atan2(z1 - z0, d + 2 * over); zc = (z0 + z1) / 2
    for i in range(3 if w < 5 else 4): u = x - w / 2 + .08 + i * (w - .16) / (2 if w < 5 else 3); beam(a, 'wood', (u, y - d / 2 - over, z0 - .07), (u, y + d / 2 + over, z1 - .07), .08, .11, k=1, tint=.75)
    b = (w + 2 * over) / sheets
    for i in range(sheets):
        if i in missing: continue
        corr(a, b + .10, L, (x - w / 2 - over + (i + .5) * b, y + a.r.uniform(-.05, .05), zc + .03 + .012 * (i % 2)), (tilt, 0, a.r.uniform(-.015, .015)), tint=a.r.uniform(.8, 1.15), bend=.02 if i == sheets - 1 else 0)
    solid(a, (w + 2 * over, L, .08), (x, y, zc), (tilt, 0, 0))
def lamp(a, x, y, z): a.cyl('steel', .10, .06, (x, y, z), k=1, seg=12, r2=.05); a.blob('glow', (.10, .10, .12), (x, y, z - .07), k=2, sub=2)

# ---------- 0 Coastal utility shack ----------
def site0(a):
    slab(a, 5.6, 4.5, (0, 3.4)); x0, x1, y0, y1 = -2.4, 2.4, 1.6, 5.2
    wall(a, 'wood', x0, y0, x1, y0, .1, 2.75, [(.7, 1.75, 0, 2.05), (2.9, 4.1, 1.0, 1.85)]); wall(a, 'wood', x1, y0, x1, y1, .1, 2.45, [(1.1, 2.2, 1.05, 1.8)]); wall(a, 'wood', x1, y1, x0, y1, .1, 2.2); wall(a, 'wood', x0, y1, x0, y0, .1, 2.45)
    for x in (x0, x1):
        for y in (y0, y1): a.box('wood', (.15, .15, 3.2), (x, y, 1.3), tint=.6)
    roofed(a, 0, 3.4, 4.8, 3.6, 3.02, 2.42, 6, 3)
    a.box('planks', (1.0, .05, 2.0), (-1.95, 1.18, 1.08), (0, 0, -1.15), tint=.85); [a.box('steel', (.7, .012, .06), (-1.95, 1.15, z), (0, 0, -1.15), k=0) for z in (.5, 1.7)]; solid(a, (1.0, .08, 2.0), (-1.95, 1.18, 1.08), (0, 0, -1.15))
    # pump bench under the window
    boards(a, 'wood', 4, 1.9, .62, .05, (1.1, 4.7, .92), False, plane='XY', seed=2); [a.box('wood', (.08, .08, .82), (x, y, .5), k=1, tint=.7) for x in (.25, 1.95) for y in (4.5, 4.95)]; solid(a, (1.9, .62, .85), (1.1, 4.7, .5))
    a.cyl('enamel', .17, .42, (.75, 4.72, 1.18), 'X', seg=20, tint=(.5, .8, .75)); a.box('steel', (.5, .26, .06), (.75, 4.72, .98), k=1); a.cyl('steel', .10, .20, (.75, 4.72, 1.42), k=1); a.tube('steel', [(.75, 4.72, 1.5), (.75, 4.72, 2.0), (-1.6, 4.95, 2.0), (-2.55, 4.95, 2.0), (-2.55, 4.95, .55), (-3.1, 4.6, .55)], .04, k=1, seg=9, tint=.85)
    a.cyl('enamel', .11, .04, (1.45, 4.98, 1.5), 'Y', k=1, seg=18, tint=(1.2, 1.15, .95)); a.box('steel', (.012, .012, .08), (1.45, 4.955, 1.52), (0, .6, 0), k=0, tint=.3); lamp(a, 0, 3.3, 2.45); [a.box('planks', (1.6, .26, .03), (-1.3, 5.02, z), k=1, tint=.8) for z in (1.25, 1.7)]
    [a.cyl('rust', .06, .15, (-1.9 + i * .22, 5.02, 1.34), k=0, seg=12, tint=a.r.uniform(.7, 1.3)) for i in range(5)]
    # water tank, standpipe and yard
    tank(a, -4.9, 4.3, 1.05, .78, 2.5, tint=(.62, .82, .80)); [a.tube('steel', [(-5.7, 3.45, 0), (-5.7, 3.45, 2.0)], .02, k=1), a.tube('steel', [(-5.35, 3.45, 0), (-5.35, 3.45, 2.0)], .02, k=1)]; [a.tube('steel', [(-5.7, 3.45, z), (-5.35, 3.45, z)], .013, k=0) for z in (.3, .65, 1., 1.35, 1.7)]
    drum(a, 3.4, 3.1, tint=(1., .8, .6)); drum(a, 3.75, 3.7, tint=.9); drum(a, 3.9, 2.2, lying=True); crate(a, 3.5, 4.7, .85, .2); crate(a, 3.45, 4.75, .6, .5, .85)
    for i in range(5): beam(a, 'wood', (-3.2 + i * .13, 1.3 + i * .05, .02), (-3.0 + i * .10, 1.75, 2.3 - i * .1), .15, .03, k=1, tint=a.r.uniform(.6, 1.1))
    a.tube('canvas', [(4.6 + math.cos(t * .55) * (.34 - t * .004), 1.2 + math.sin(t * .55) * (.34 - t * .004), .04 + t * .006) for t in range(34)], .022, k=1, seg=6, tint=(.6, .5, .3)); pole(a, 'wood', (4.8, 5.4, -.8), (4.85, 5.5, 5.2), .09, hit=True, tint=.8); beam(a, 'wood', (4.35, 5.45, 4.9), (5.3, 5.45, 4.95), .08, tint=.7); a.tube('steel', [(4.5, 5.45, 5.0), (3.4, 5.1, 3.6), (2.4, 4.9, 2.9)], .010, k=1, seg=4, tint=.3)
    anchor(a, 'loot', -1.7, 4.4, .1); anchor(a, 'recycler', 4.9, .2, -.5)
# ---------- 1 Collapsed relay site ----------
def site1(a):
    slab(a, 3.6, 3.6, (-5.4, 4.4), .25); slab(a, 4.4, 3.4, (3.0, 4.4), .15)
    lattice(a, (-5.4, 4.4, .2), (-5.1, 4.3, 3.0), 2.0, 1.75, 2, leg=.13, tint=(.95)); lattice(a, (-4.8, 4.35, 3.1), (3.2, 4.7, 3.05), 1.7, 1.15, 6, leg=.11, roll=.2); lattice(a, (3.2, 4.7, 3.0), (7.6, 3.0, .35), 1.1, .65, 4, leg=.09, roll=.5)  # snapped, folded over the hut and into the ground
    for p in ((-5.9, 3.6), (-4.6, 5.1), (-4.4, 3.7)): a.tube('steel', [(p[0], p[1], 3.0), (p[0] + .5, p[1] + .1, 3.5), (p[0] + 1.1, p[1] - .1, 3.3)], .05, k=1, seg=6, tint=.7)
    x0, x1, y0, y1 = 1.2, 4.8, 3.0, 5.8; wall(a, 'sheet', x0, y0, x1, y0, .15, 2.2, [(.5, 1.5, 0, 2.0)], metal=True); wall(a, 'sheet', x1, y0, x1, y1, .15, 2.2, metal=True); wall(a, 'sheet', x1, y1, x0, y1, .15, 2.2, metal=True); wall(a, 'sheet', x0, y1, x0, y0, .15, 2.2, [(1., 1.8, 1.0, 1.7)], metal=True)
    [a.box('steel', (.10, .10, 2.3), (x, y, 1.25), tint=.7) for x in (x0, x1) for y in (y0, y1)]
    corr(a, 1.9, 3.1, (2.05, 4.4, 2.18), (0, .20, 0), .9); corr(a, 1.9, 3.1, (3.95, 4.4, 2.10), (0, -.26, .03), .8); solid(a, (1.9, 3.1, .08), (2.05, 4.4, 2.18), (0, .20, 0)); solid(a, (1.9, 3.1, .08), (3.95, 4.4, 2.10), (0, -.26, 0))
    # racks and a console that still draws current
    for i in range(3): x = 2.9 + i * .62; a.box('enamel', (.56, .55, 1.75), (x, 5.35, 1.03), tint=(.42, .48, .45)); [a.box('plastic', (.46, .02, .16), (x, 5.065, z), k=1, tint=a.r.uniform(.5, .9)) for z in (.5, .75, 1.0, 1.25, 1.5)]; [a.box('glow', (.02, .012, .02), (x - .15 + j * .07, 5.05, 1.5), k=0, bev=0) for j in range(3 if i == 1 else 0)]; solid(a, (.56, .55, 1.75), (x, 5.35, 1.03))
    a.box('enamel', (1.1, .5, .8), (1.75, 5.4, .55), tint=(.4, .5, .42)); a.box('glow', (.34, .02, .18), (1.75, 5.22, 1.05), (-.35, 0, 0), k=1, bev=0); a.box('plastic', (.5, .06, .3), (1.75, 5.27, 1.06), (-.35, 0, 0)); solid(a, (1.1, .5, .8), (1.75, 5.4, .55))
    dish(a, 1.55, .5, (6.6, 1.9, .95), (1.05, .25, .5)); solid(a, (2.6, .7, 1.9), (6.6, 1.8, .9), (0, 0, .5)); dish(a, .75, .24, (-1.7, 3.5, 3.0), (1.5, 0, -.3), k=2); a.tube('steel', [(-1.7, 3.6, 3.0), (-1.7, 4.0, 3.0)], .05, k=1)
    # leaking batteries
    for x, y, t, l in ((-1.6, 2.3, (.9, .75, .5), 0), (-2.3, 2.8, .9, 0), (-1.0, 3.0, (.8, .9, .6), 1), (-2.9, 1.9, 1., 1), (.4, 1.7, .8, 0)): drum(a, x, y, tint=t, lying=bool(l))
    for x, y, r in ((-1.3, 1.9, 1.35), (-2.7, 1.3, .7), (.5, 1.1, .6)):
        if a.lod < 2: t = bmesh.new(); vs = [t.verts.new((math.cos(j / 20 * 6.283) * r * (.8 + .16 * math.sin(j * .94 + r * 7)), math.sin(j / 20 * 6.283) * r * .75 * (.85 + .15 * math.cos(j * 1.26)), .035)) for j in range(20)]; t.faces.new(vs); a._put('plastic', t, Matrix.Translation((x, y, 0)), (.42, .62, .16), '')
    [a.tube('plastic', [(1.5, 3.0, .5), (.8, 2.6 - i * .2, .06), (-.4, 2.4 - i * .3, .04), (-1.4 - i * .5, 2.4 + i * .2, .12)], .028, k=1, seg=6, tint=.5) for i in range(2)]
    fence(a, [(-8.2, 1.4), (-8.4, 6.6), (-3.4, 7.8), (2.2, 7.7), (6.6, 7.2)], broken=(1,)); rocks(a, -5.0, 2.2, 6, 1.2, .35, slot='concrete', high=.05)
    anchor(a, 'loot', 2.2, 4.2, .2); anchor(a, 'cache', -6.9, 1.6, .7); anchor(a, 'recycler', 5.6, -.4, -.6)
# ---------- 2 Quarry outpost ----------
def site2(a):
    for x in (-1.0, 2.0, 5.0):
        for y in (3.2, 6.6): a.box('steel', (.16, .16, 3.9), (x, y, 1.2), tint=.8); a.box('concrete', (.42, .42, .7), (x, y, -.15), k=1); solid(a, (.16, .16, 3.4), (x, y, 1.6))
    roofed(a, 2.0, 4.9, 6.2, 3.4, 3.35, 2.9, 7, 5, missing=(5,)); [beam(a, 'steel', (-1, y, 3.0), (5, y, 3.0), .12, .16, k=1, tint=.8) for y in (3.2, 6.6)]; [beam(a, 'steel', (x, 3.2, 2.2), (x + 1.1, 3.2, 3.0), .07, k=1) for x in (-1.0, 2.0)]; wall(a, 'sheet', 5.0, 6.7, -1.0, 6.7, 0, 2.6, metal=True)
    boards(a, 'wood', 5, 2.3, .85, .06, (.6, 5.7, .9), False, plane='XY', seed=8); [beam(a, 'wood', (x, y, -.1), (x, y, .88), .10, k=1, tint=.7) for x in (-.4, 1.6) for y in (5.4, 6.0)]; solid(a, (2.3, .85, .93), (.6, 5.7, .46))
    for i in range(6): a.cyl('stone', .045, .75, (-.3 + i * .16, 5.72, .98), 'Y', k=1, seg=10, tint=a.r.uniform(.6, 1.2))
    a.box('canvas', (.6, .42, .004), (1.2, 5.6, .935), (0, 0, .15), k=1, bev=0, tint=(1.1, 1.05, .85)); lamp(a, 2.0, 4.9, 2.9)
    [a.tube('wood', [(3.3 + i * .25, 6.5, .1), (3.32 + i * .25, 6.62, 1.35)], .018, k=1, tint=.8) for i in range(5)]; [a.box('steel', (.22, .05, .05), (3.32 + i * .5, 6.6, 1.33), (0, .1, 0), k=0) for i in range(3)]
    # jaw crusher, belt conveyor and spoil heap
    a.box('concrete', (3.0, 2.4, 1.3), (-4.6, 4.4, -.1), tint=.85); solid(a, (3.0, 2.4, 1.3), (-4.6, 4.4, -.1)); a.box('enamel', (1.7, 1.3, 1.25), (-4.6, 4.4, 1.15), bev=.03, tint=(1.15, .72, .22)); [a.cyl('rust', .62, .16, (-4.6, 4.4 + s * .78, 1.25), 'Y', seg=28) for s in (-1, 1)]; [a.cyl('steel', .14, .2, (-4.6, 4.4 + s * .85, 1.25), 'Y', k=1) for s in (-1, 1)]; solid(a, (1.7, 1.9, 1.3), (-4.6, 4.4, 1.15))
    for s in (-1, 1): a.box('rust', (2.2, .06, 1.05), (-4.6, 4.4 + s * .95, 2.2), (s * -.38, 0, 0)); a.box('rust', (.06, 1.9, 1.05), (-4.6 + s * 1.05, 4.4, 2.2), (0, s * .38, 0)); [a.box('rust', (.07, .08, 1.0), (-4.6 + u, 4.4 + s * 1.0, 2.2), (s * -.38, 0, 0), k=1, tint=.7) for u in (-.7, 0, .7)]
    solid(a, (2.4, 2.2, 1.0), (-4.6, 4.4, 2.2)); rocks(a, -4.6, 4.4, 7, .55, .42, high=2.2)
    A, B = V((-5.5, 4.9, .65)), V((-10.2, 7.4, 3.7)); d = B - A; s = V((-d.y, d.x, 0)).normalized() * .42; [beam(a, 'steel', A + s * q, B + s * q, .07, .2, tint=.8) for q in (-1, 1)]; [beam(a, 'steel', A + d * u - s, A + d * u + s, .05, k=1) for u in [i / 9 for i in range(10)]]; beam(a, 'plastic', A + V((0, 0, .14)), B + V((0, 0, .14)), .70, .02, tint=.7); solid(a, (.95, .3, d.length), (A + B) / 2, d.to_track_quat('Z', 'Y').to_euler()); [a.cyl('steel', .13, .8, p + V((0, 0, .04)), k=1, rot=s.to_track_quat('Z', 'Y').to_euler()) for p in (A, B)]
    for u in (.45, .8): p = A + d * u; [beam(a, 'steel', (p.x + s.x * q * 1.8, p.y + s.y * q * 1.8, -.8), p + s * q, .08, hit=True) for q in (-1, 1)]
    a.blob('stone', (5.0, 4.8, 4.2), (-10.8, 7.8, -.35), sub=4, sq=.05, noi=.22, f=5, tint=.62); rocks(a, -10.8, 7.8, 26, 2.3, .5, high=1.35); solid(a, (3.0, 3.0, 1.5), (-10.8, 7.8, .5), (0, 0, .6)); solid(a, (1.8, 1.8, 1.0), (-10.8, 7.8, 1.5), (0, 0, .2))
    # rails with a tipping wagon, dressed blocks
    for y in (1.45, 2.15): beam(a, 'rust', (-8.2, y, .10), (7.2, y, .10), .05, .11, tint=.8)
    [a.box('wood', (.20, 1.35, .14), (-8 + i * .72, 1.8, .0), (0, 0, a.r.uniform(-.05, .05)), k=1, tint=a.r.uniform(.5, .8)) for i in range(22)]
    X = -2.4; [a.cyl('rust', .19, .07, (X + sx * .5, 1.8 + sy * .36, .31), 'Y', k=1, seg=18) for sx in (-1, 1) for sy in (-1, 1)]; a.box('steel', (1.5, .8, .12), (X, 1.8, .48), tint=.7); a.box('rust', (1.5, .05, .7), (X, 1.35, .92), (.22, 0, 0)); a.box('rust', (1.5, .05, .7), (X, 2.25, .92), (-.22, 0, 0)); [a.box('rust', (.05, 1.0, .68), (X + s_ * .74, 1.8, .92)) for s_ in (-1, 1)]; rocks(a, X, 1.8, 8, .42, .30, high=.95); solid(a, (1.6, 1.15, 1.25), (X, 1.8, .65))
    for x, y, z, r in ((6.7, 4.1, .35, .1), (6.9, 5.2, .35, -.05), (6.75, 4.6, 1.05, .2), (7.9, 4.5, .35, .3)): a.box('stone', (1.25, .85, .7), (x, y, z), (0, 0, r), bev=.03, warp=.02, tint=a.r.uniform(.85, 1.1)); solid(a, (1.25, .85, .7), (x, y, z), (0, 0, r))
    drum(a, 5.7, 3.0, tint=.8); drum(a, 6.3, 2.75, tint=(.6, .7, .9)); crate(a, 4.3, 5.9, .8, .1)
    anchor(a, 'loot', 3.0, 4.6, -.2); anchor(a, 'cache', -7.4, 3.4, .5); anchor(a, 'recycler', 5.2, -.6, -.7)
# ---------- 3 Overgrown camp ----------
def tent(a, x, y, yaw, L, W, H, tint, torn=False):
    if a.lod < 3:
        M = Matrix.Translation((x, y, 0)) @ Euler((0, 0, yaw)).to_matrix().to_4x4(); n, m = ([10, 5, 2][a.lod], [6, 4, 2][a.lod])
        for s in (-1, 1):
            t = bmesh.new(); g = [[t.verts.new((s * W / 2 * v, (u - .5) * L, H * (1 - v) - .10 * math.sin(pi * u) * (1 - v) - (.09 * math.sin(pi * u) * math.sin(pi * v)) + (.03 * math.sin(u * 19 + s) * v if a.lod == 0 else 0))) for u in [i / n for i in range(n + 1)]] for v in [j / m for j in range(m + 1)]]
            for j in range(m):
                for i in range(n):
                    if torn and s > 0 and a.lod < 2 and j in (1, 2) and i in (n // 2, n // 2 + 1): continue
                    t.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
            a._put('canvas', t, M, tint, '')
        t = bmesh.new(); t.faces.new([t.verts.new(p) for p in ((-W / 2, L / 2, 0), (W / 2, L / 2, 0), (0, L / 2, H))]); a._put('canvas', t, M, tuple(c * .85 for c in tint), '')
        for s in (-1, 1): t = bmesh.new(); t.faces.new([t.verts.new(p) for p in ((s * W / 2, -L / 2, 0), (s * W * .30, -L / 2 - .25, .02), (s * .10, -L / 2 - .04, H * .82), (0, -L / 2, H))]); a._put('canvas', t, M, tuple(c * .95 for c in tint), '')
        P = lambda *p: M @ V(p); [pole(a, 'wood', P(0, q * L / 2, -.4), P(0, q * L / 2, H + .12), .035, tint=.8) for q in (-1, 1)]; a.tube('wood', [P(0, -L / 2, H), P(0, L / 2, H - .02)], .03, k=1, tint=.8)
        [a.tube('canvas', [P(0, q * L / 2, H), P(0, q * (L / 2 + 1.3), 0)], .008, k=1, seg=4, tint=(.8, .7, .5)) for q in (-1, 1)]; [a.tube('canvas', [P(s * W * .4, (u - .5) * L, H * .2), P(s * W * .75, (u - .5) * L, 0)], .007, k=0, seg=4, tint=(.8, .7, .5)) for s in (-1, 1) for u in (.05, .5, .95)]
        if a.lod < 2: [a.box('canvas', (.62, 1.8, .10), P(s * W * .22, .1, .07), (0, 0, yaw + .05 * s), k=1, bev=.03, tint=(.42, .45, .33) if s > 0 else (.5, .38, .28)) for s in (-1, 1)]
        for s in (-1, 1): solid(a, (.10, L, math.hypot(W / 2, H)), P(s * W / 4, 0, H / 2), Euler((0, s * -math.atan2(W / 2, H), 0)).to_matrix().to_4x4().to_euler() if not yaw else (Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(-s * math.atan2(W / 2, H), 4, 'Y')).to_euler())
def site3(a):
    tent(a, -3.6, 4.6, .35, 3.4, 2.7, 1.95, (.62, .66, .42)); tent(a, 3.7, 4.9, -.45, 3.2, 2.5, 1.85, (.72, .56, .36), torn=True)
    for i in range(11): b = i / 11 * 6.283; s = a.r.uniform(.22, .34); a.blob('stone', (s * 1.2, s, s * .9), (math.cos(b) * .62, 1.6 + math.sin(b) * .62, .06), (0, 0, b), sub=3, sq=.3, noi=.25, tint=a.r.uniform(.5, .9))
    [a.tube('bark', [(math.cos(b) * .4, 1.6 + math.sin(b) * .4, .05), (0, 1.6, .22)], .05, k=1, seg=8, tint=.22) for b in (.3, 1.6, 2.8, 4.0, 5.3)]; a.cyl('stone', .45, .05, (0, 1.6, .01), k=1, seg=14, tint=.18); [pole(a, 'wood', (math.cos(b) * .85, 1.6 + math.sin(b) * .85, -.1), (0, 1.6, 1.55), .025, k=1, tint=.7) for b in (.5, 2.6, 4.7)]; a.tube('steel', [(0, 1.6, 1.5), (0, 1.6, .72)], .008, k=0, seg=4); a.cyl('steel', .16, .22, (0, 1.6, .58), seg=18, tint=.35); solid(a, (1.1, 1.1, .25), (0, 1.6, .1))
    for p, q in (((-1.9, .3), (-1.5, 2.6)), ((1.3, 3.2), (2.0, 1.1))): p, q = V((*p, .2)), V((*q, .2)); a.cyl('bark', .21, (q - p).length, (p + q) / 2, seg=18, r2=.18, tint=.8, rot=(q - p).to_track_quat('Z', 'Y').to_euler()); solid(a, (.36, .36, (q - p).length), (p + q) / 2, (q - p).to_track_quat('Z', 'Y').to_euler()); [a.blob('foliage' if False else 'canvas', (.3, .26, .06), p.lerp(q, u) + V((0, 0, .19)), k=1, sub=3, noi=.3, tint=(.24, .36, .10)) for u in (.25, .6)]
    # tarp kitchen between poles, firewood, washing line
    for x, y, h in ((-1.2, 5.6, 2.3), (1.4, 5.6, 2.3), (-1.2, 7.6, 1.6), (1.4, 7.6, 1.6)): pole(a, 'wood', (x, y, -.5), (x, y, h), .05, hit=True, tint=.75)
    if a.lod < 3:
        n = [9, 5, 2][a.lod]; t = bmesh.new(); g = [[t.verts.new((-1.35 + 2.9 * i / n, 5.45 + 2.3 * j / n, 2.3 - .7 * j / n - .22 * math.sin(pi * i / n) * math.sin(pi * j / n))) for i in range(n + 1)] for j in range(n + 1)]; [t.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i])) for j in range(n) for i in range(n)]; a._put('canvas', t, Matrix(), (.36, .46, .48), '')
    boards(a, 'wood', 4, 1.7, .7, .05, (.1, 6.9, .8), False, plane='XY', seed=4); [beam(a, 'wood', (x, y, -.1), (x, y, .78), .08, k=1, tint=.7) for x in (-.6, .8) for y in (6.65, 7.15)]; solid(a, (1.7, .7, .82), (.1, 6.9, .41)); [a.cyl('steel', .09, .14, (-.4 + i * .3, 6.9, .9), k=1, seg=12, tint=a.r.uniform(.4, 1.)) for i in range(3)]
    for r_ in range(4): [a.cyl('bark', .075, .85, (-6.2 + .5 * 0, 3.0 + i * .155 + (r_ % 2) * .077, .08 + r_ * .135), 'X', k=2 if (i + r_) % 2 == 0 else 1, seg=9, tint=a.r.uniform(.7, 1.1)) for i in range(8 - r_)]
    solid(a, (.9, 1.25, .55), (-6.2, 3.55, .27)); L0, L1 = V((5.9, 2.2, 1.9)), V((6.6, 5.6, 1.85)); [pole(a, 'wood', (p.x, p.y, -.5), (p.x, p.y, 2.0), .045, hit=True, tint=.7) for p in (L0, L1)]; a.tube('canvas', [L0.lerp(L1, u) - V((0, 0, .12 * math.sin(pi * u))) for u in (0, .25, .5, .75, 1)], .007, k=1, seg=4)
    for i, c in enumerate(((.7, .62, .5), (.36, .42, .5), (.6, .34, .26))):
        if a.lod < 2: u = .22 + i * .26; p = L0.lerp(L1, u) - V((0, 0, .12 * math.sin(pi * u))); t = bmesh.new(); g = [[t.verts.new((.03 * math.sin(j * 2 + i), (j / 4 - .5) * .7, -v * .8)) for j in range(5)] for v in (0, .5, 1)]; [t.faces.new((g[v][j], g[v][j + 1], g[v + 1][j + 1], g[v + 1][j])) for v in range(2) for j in range(4)]; a._put('canvas', t, Matrix.Translation(p) @ Matrix.Rotation(-.2, 4, 'Z'), c, '')
    crate(a, 5.2, 2.9, .62, .4); crate(a, -5.6, 1.4, .7, -.3); drum(a, -5.0, 6.6, tint=.8)
    anchor(a, 'loot', 1.9, 6.9, -.1); anchor(a, 'recycler', 5.0, -.4, -.5)
# ---------- 4 Stormwatch Station ----------
def site4(a):
    F = 1.55; x0, x1, y0, y1 = -2.3, 2.3, 3.0, 6.6
    for x in (x0 + .2, 0, x1 - .2):
        for y in (y0 + .2, y1 - .2): a.box('steel', (.17, .17, F + .9), (x, y, F / 2 - .45), tint=.8); a.box('concrete', (.5, .5, .9), (x, y, -.3), k=1); solid(a, (.17, .17, F), (x, y, F / 2))
    [beam(a, 'steel', (x0 + .2, y, .1), (0, y, F - .1), .06, k=1) for y in (y0 + .2, y1 - .2)]; [beam(a, 'steel', (x1 - .2, y, .1), (0, y, F - .1), .06, k=1) for y in (y0 + .2, y1 - .2)]
    boards(a, 'planks', 22, 6.6, 5.4, .07, (0, 4.3, F - .035), True, plane='XY', seed=6, tint=.95); solid(a, (6.6, 5.4, .12), (0, 4.3, F - .06)); [a.box('steel', (6.6, .1, .18), (0, y, F - .16), tint=.75) for y in (1.65, 4.3, 6.95)]; [solid(a, (.12, .12, F + .4), (x, 1.75, F / 2 - .2)) for x in (-3.2, 3.2)]; [a.box('steel', (.12, .12, F + .6), (x, 1.75, F / 2 - .3), tint=.8) for x in (-3.2, 3.2)]
    z = F; W = [(.9, 2.0, 1.0, 1.95), (3.0, 4.2, 0, 2.05)]; wall(a, 'sheet', x0, y0, x1, y0, z, 2.35, W, metal=True, tint=(1.0)); wall(a, 'sheet', x1, y0, x1, y1, z, 2.35, [(.7, 2.9, 1.0, 1.95)], metal=True); wall(a, 'sheet', x1, y1, x0, y1, z, 2.35, [(1.2, 3.4, 1.0, 1.95)], metal=True); wall(a, 'sheet', x0, y1, x0, y0, z, 2.35, [(.7, 2.9, 1.0, 1.95)], metal=True)
    [a.box('steel', (.12, .12, 2.45), (x, y, z + 1.2), tint=.7) for x in (x0, x1) for y in (y0, y1)]
    if a.lod < 2: [a.box('glass', s, p, bev=0, k=1) for s, p in (((1.1, .02, .95), (x0 + 1.45, y0, z + 1.47)), ((.02, 2.2, .95), (x1, y0 + 1.8, z + 1.47)), ((2.2, .02, .95), (0, y1, z + 1.47)), ((.02, 2.2, .95), (x0, y0 + 1.8, z + 1.47)))]
    a.box('steel', (5.2, 4.2, .12), (0, 4.8, z + 2.42), tint=.85); solid(a, (5.2, 4.2, .12), (0, 4.8, z + 2.42)); [a.box('steel', (5.2, .05, .22), (0, 4.8 + s * 2.1, z + 2.45), k=1, tint=.65) for s in (-1, 1)]
    # radome, wind mast, stairs and railing
    a.cyl('enamel', .75, .45, (-.9, 5.2, z + 2.7), seg=20, tint=(1.1, 1.12, 1.1)); a.blob('enamel', (2.3, 2.3, 2.3), (-.9, 5.2, z + 3.85), k=2, sub=3, sq=0, tint=(1.25, 1.28, 1.25)); solid(a, (1.7, 1.7, 2.4), (-.9, 5.2, z + 3.7))
    n = 8; [a.box('planks', (1.1, .27, .05), (.95 + 0, 1.55 - (n - i) * .25, (i + .5) * F / n), k=2, tint=a.r.uniform(.75, 1.)) for i in range(n)]
    # Physics walks a smooth ramp over the step edges: quarter-metre treads are too short for the player's automatic step, which could stop halfway.
    t = math.atan2(F / n, .25); solid(a, (1.1, 1.55 / math.sin(t) + .2, .3), (.95, .2 + .15 * math.sin(t) - .1 * math.cos(t), F / 2 - .15 * math.cos(t) - .1 * math.sin(t)), (t, 0, 0)); solid(a, (1.1, .57, .3), (.95, 1.485, F - .15))
    [beam(a, 'steel', (.95 + s * .6, -.5, 0), (.95 + s * .6, 1.6, F), .05, .16) for s in (-1, 1)]; [a.tube('steel', [(.95 + s * .6, -.45, .95), (.95 + s * .6, 1.6, F + .95)], .024, k=1) for s in (-1, 1)]; [a.tube('steel', [(.95 + s * .6, y, h), (.95 + s * .6, y, h + .95)], .02, k=1) for s in (-1, 1) for y, h in ((-.4, .05), (.6, .8), (1.6, F))]
    R = [(.35, 1.65), (-3.25, 1.65), (-3.25, 6.95), (3.25, 6.95), (3.25, 1.65), (1.55, 1.65)]
    for p, q in zip(R, R[1:]):
        [a.tube('steel', [(*p, F + h), (*q, F + h)], .022, k=1 if h < 1 else 2) for h in (.55, 1.05)]; L = math.dist(p, q); m = max(1, round(L / 1.3)); [a.tube('steel', [(p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m, F), (p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m, F + 1.05)], .02, k=1) for i in range(m + 1)]; solid(a, (L, .06, 1.05), ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, F + .52), (0, 0, math.atan2(q[1] - p[1], q[0] - p[0])))
    lattice(a, (5.6, 5.4, -.4), (5.6, 5.4, 10.4), .55, .32, 11, legs=3, leg=.045); T = 10.4; beam(a, 'steel', (4.9, 5.4, T), (6.3, 5.4, T), .05)
    for i in range(3): b = i * 2.094; a.tube('steel', [(6.25, 5.4, T + .22), (6.25 + math.cos(b) * .24, 5.4 + math.sin(b) * .24, T + .22)], .008, k=1, seg=4); a.blob('plastic', (.13, .13, .12), (6.25 + math.cos(b) * .26, 5.4 + math.sin(b) * .26, T + .22), k=1, sub=2, sq=0)
    a.tube('steel', [(6.25, 5.4, T), (6.25, 5.4, T + .25)], .014, k=1); a.tube('steel', [(4.95, 5.4, T), (4.95, 5.4, T + .3)], .014, k=1); a.box('enamel', (.62, .015, .16), (4.75, 5.4, T + .32), k=1, tint=(1.2, .4, .2)); [a.cyl('canvas', .19 - i * .018, .26, (5.62 + .2 + i * .25, 5.33, 9.3 - i * .06), k=1, seg=12, r2=.175 - i * .018, caps=False, rot=(0, pi / 2 + .22, 0), tint=(1.5, .45, .18) if i % 2 == 0 else (1.4, 1.35, 1.2)) for i in range(5)]
    [a.tube('steel', [(5.6, 5.4, 8.2), (5.6 + math.cos(b) * 3.2, 5.4 + math.sin(b) * 3.2, 0)], .008, k=1, seg=4, tint=.6) for b in (.4, 2.3, 4.6)]
    # inside: chart desk, barograph; outside: instrument screen, rain gauge, solar rack
    a.box('planks', (2.0, .7, .05), (-.9, 6.1, z + .82), tint=.95); [a.box('steel', (.05, .6, .8), (x, 6.1, z + .4), k=1) for x in (-1.8, 0)]; a.box('canvas', (.8, .5, .004), (-1.1, 6.05, z + .85), (0, 0, .08), k=1, bev=0, tint=(1.15, 1.1, .92)); a.box('enamel', (.42, .24, .30), (-.2, 6.2, z + 1.0), k=1, tint=(.4, .55, .5)); a.box('glow', (.26, .012, .14), (-.2, 6.075, z + 1.03), k=1, bev=0); solid(a, (2.0, .7, .85), (-.9, 6.1, z + .42)); lamp(a, 0, 4.7, z + 2.3)
    x, y = -5.4, 3.2; [beam(a, 'wood', (x + sx * .28, y + sy * .24, -.5), (x + sx * .28, y + sy * .24, 1.2), .06, tint=(1.3)) for sx in (-1, 1) for sy in (-1, 1)]; [a.box('planks', (.72, .02, .055), (x, y + s * .30, 1.25 + i * .07), (s * .5, 0, 0), k=1, tint=(1.5, 1.48, 1.4)) for i in range(8) for s in (-1, 1)]; [a.box('planks', (.02, .6, .055), (x + s * .36, y, 1.25 + i * .07), (0, s * -.5, 0), k=1, tint=(1.5, 1.48, 1.4)) for i in range(8) for s in (-1, 1)]; a.box('planks', (.62, .5, .55), (x, y, 1.5), tint=(1.2, 1.18, 1.1)); a.box('planks', (.95, .85, .05), (x, y, 1.86), (.06, 0, 0), tint=(1.4, 1.38, 1.3)); solid(a, (.75, .65, 1.9), (x, y, .95))
    a.cyl('steel', .11, .5, (-5.2, 1.7, .55), seg=16); pole(a, 'steel', (-5.2, 1.7, -.4), (-5.2, 1.7, .4), .03, k=1)
    for i in range(2): x = -5.6 + i * .1; a.box('plastic', (2.1, 1.15, .05), (-5.4, 5.3 + i * 1.6, .95), (.55, 0, 0), tint=(.32, .42, .75)); [a.box('steel', (.02, 1.15, .012), (-6.4 + j * .5, 5.3 + i * 1.6 - .014, .98), (.55, 0, 0), k=1) for j in range(5)]; [beam(a, 'steel', (-5.4 + s * .85, 5.75 + i * 1.6, -.3), (-5.4 + s * .85, 5.75 + i * 1.6, 1.2), .05, k=1) for s in (-1, 1)]; [beam(a, 'steel', (-5.4 + s * .85, 4.85 + i * 1.6, -.3), (-5.4 + s * .85, 4.85 + i * 1.6, .65), .05, k=1) for s in (-1, 1)]; solid(a, (2.1, 1.0, 1.0), (-5.4, 5.3 + i * 1.6, .6))
    anchor(a, 'loot', 4.4, 2.3, -.3); anchor(a, 'cache', -3.9, 1.3, .5); anchor(a, 'recycler', 5.4, -.4, -.5)
# ---------- 5 Breakwater Cargo Wreck ----------
def hull(a, M, xs, broken, seed):
    """Lofted steel hull: stations (x, half beam at deck, keel z, deck z, fullness). Outer and inner shell, frames, jagged break."""
    m = [9, 6, 4][a.lod]; r = random.Random(seed); P = lambda st, s, j: (lambda t: V((st[0], s * st[1] * (min(1, (t / .62)) ** st[4] if t < .62 else 1 - .04 * (t - .62)), st[2] + (st[3] - st[2]) * (0 if t == 0 else (t ** 1.35)))))(j / m)
    for off in (0, 1):
        for s in (-1, 1):
            for band, (slot, tint) in enumerate((('rust', (.95, .72, .62)), ('enamel', (.34, .52, .58)))):
                t = bmesh.new(); g = []
                for i, st in enumerate(xs):
                    q = (st[0], max(.02, st[1] - off * .09), st[2] + off * .12, st[3] + off * 0, st[4]); row = []
                    for j in range(m + 1):
                        p = P(q, s, j)
                        if i == broken: p.x += (r.uniform(-.55, .55) if not off else 0) * (1 if a.lod < 2 else 0)
                        row.append(t.verts.new(p))
                    g.append(row)
                for i in range(len(xs) - 1):
                    for j in range(m):
                        if (j / m > .58) != bool(band): continue
                        vs = (g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]); t.faces.new(vs if (s < 0) != bool(off) else vs[::-1])
                bmesh.ops.delete(t, geom=[v for v in t.verts if not v.link_faces], context='VERTS')
                a._put(slot, t, M, tuple(c * (.62 if off else 1) for c in tint), '')
    for i, st in enumerate(xs):  # frames
        if a.lod < 2 and .3 < st[1]: [a.tube('rust', [M @ P((st[0], st[1] - .10, st[2] + .14, st[3], st[4]), s, j) for j in range(m + 1)], .05, k=1, seg=5, tint=.6) for s in (-1, 1)]
    for p, q in zip(xs, xs[1:]):  # sheer strake, solids
        for s in (-1, 1):
            A, B = V((p[0], s * p[1], p[3])), V((q[0], s * q[1], q[3])); a.tube('rust', [M @ A, M @ B], .06, k=2, seg=6, tint=.7); d = B - A; z0 = (p[2] + q[2]) / 2 + .35 * (p[3] - p[2]); h = (p[3] + q[3]) / 2 - z0; c = (A + B) / 2 - V((0, s * .06, 0)); c.z = z0 + h / 2; solid(a, (math.hypot(d.x, d.y), .16, h), M @ c, (M.to_3x3() @ Euler((0, 0, math.atan2(d.y, d.x))).to_matrix()).to_euler())
def container(a, x, y, z, rot, tint, opened=False):
    M = Matrix.Translation((x, y, z)) @ Euler(rot).to_matrix().to_4x4(); E = lambda r=(0, 0, 0): (M.to_3x3() @ Euler(r).to_matrix()).to_euler(); P = lambda *p: M @ V(p); L, W, H = 4.6, 2.2, 2.3
    for s in (-1, 1): corr(a, L, H - .2, P(0, s * (W / 2 - .03), H / 2), E((pi / 2, 0, 0)), tint, pitch=.28, amp=.03, slot='enamel' if a.lod == 2 else 'sheet'); [a.box('rust', (L, .11, .13), P(0, s * (W / 2 - .04), h), E(), tint=.8) for h in (.07, H - .07)]; solid(a, (L, .10, H), P(0, s * (W / 2 - .04), H / 2), E())
    corr(a, W, H - .2, P(L / 2 - .04, 0, H / 2), E((pi / 2, 0, pi / 2)), tint, pitch=.28, amp=.03); solid(a, (.10, W, H), P(L / 2 - .04, 0, H / 2), E()); corr(a, L, W, P(0, 0, H - .04), E(), tint, pitch=.28, amp=.02); a.box('wood', (L, W, .10), P(0, 0, .12), E(), tint=.6); solid(a, (L, W, .16), P(0, 0, .10), E()); solid(a, (L, W, .10), P(0, 0, H - .05), E())
    [a.box('rust', (.13, .13, H), P(sx * (L / 2 - .06), sy * (W / 2 - .06), H / 2), E(), tint=.75) for sx in (-1, 1) for sy in (-1, 1)]
    for s in (-1, 1):
        o = s * 1.95 if opened else 0; c = P(-L / 2 - (math.sin(1.95) * W / 4 if opened else -.03), s * (W / 2 - (math.cos(1.95) * W / 4 if opened else W / 4)), H / 2); a.box('enamel', (.06, W / 2 - .03, H - .22), c, E((0, 0, o)), tint=tint); [a.tube('steel', [c + M.to_3x3() @ V((-.05, u, -.95)), c + M.to_3x3() @ V((-.05, u, .95))], .02, k=0) for u in (-.2, .2)]; solid(a, (.08, W / 2, H), c, E((0, 0, o)))
def site5(a):
    bow = Matrix.Translation((2.2, -7.5, .1)) @ Euler((-.13, -.045, .10)).to_matrix().to_4x4()
    hull(a, bow, [(-1.2, 2.6, -1.7, 3.0, .55), (.4, 2.62, -1.7, 3.0, .55), (2.0, 2.6, -1.7, 3.02, .58), (3.6, 2.45, -1.65, 3.08, .66), (5.1, 2.1, -1.5, 3.2, .80), (6.5, 1.5, -1.2, 3.38, 1.0), (7.7, .75, -.7, 3.58, 1.25), (8.6, .06, .2, 3.78, 1.4)], 0, 5)
    B = lambda *p: bow @ V(p); E = lambda r=(0, 0, 0): (bow.to_3x3() @ Euler(r).to_matrix()).to_euler()
    a.box('planks', (8.2, 3.6, .08), B(2.9, 0, -.55), E(), tint=.6); solid(a, (8.6, 4.4, .3), B(2.9, 0, -.62), E())  # hold floor
    if a.lod < 3: t = bmesh.new(); pts = [(2.1, 2.52), (3.6, 2.42), (5.1, 2.07), (6.5, 1.47), (7.7, .72), (8.4, .1)]; vs = [t.verts.new((x, -w, 2.86 + (x - 2) * .045)) for x, w in pts] + [t.verts.new((x, w, 2.86 + (x - 2) * .045)) for x, w in reversed(pts)]; f = t.faces.new(vs); e = bmesh.ops.extrude_face_region(t, geom=[f]); [setattr(v.co, 'z', v.co.z - .08) for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]; t.normal_update(); bmesh.ops.recalc_face_normals(t, faces=t.faces[:]); a._put('rust', t, bow, .85, '')
    solid(a, (2.6, 4.7, .12), B(3.4, 0, 2.9), E()); solid(a, (2.2, 3.2, .12), B(5.8, 0, 3.0), E()); solid(a, (1.6, 1.5, .12), B(7.4, 0, 3.08), E())
    [beam(a, 'rust', B(x, -2.4, 2.75), B(x, 2.4, 2.75), .10, .16, k=1, tint=.6) for x in (-.6, .6, 1.8)]
    for s in (-1, 1): R_ = [(2.3, 2.5), (3.6, 2.35), (5.1, 2.0), (6.5, 1.4), (7.7, .68)]; [a.tube('steel', [B(x, s * w, 2.95 + (x - 2) * .06), B(x, s * w, 3.85 + (x - 2) * .07)], .024, k=1) for x, w in R_]; [a.tube('steel', [B(x, s * w, h + (x - 2) * .068) for x, w in R_], .02, k=1) for h in (3.4, 3.85)]
    [a.cyl('rust', .14, .42, B(6.6, s * .5, 3.35), k=1, seg=14, rot=E()) for s in (-1, 1)]; a.cyl('rust', .22, .9, B(5.7, 0, 3.4), k=1, seg=16, rot=E((pi / 2, 0, 0))); mb, mt = B(3.2, 0, 2.9), B(1.6, .3, 10.6); pole(a, 'enamel', mb, mt, .16, seg=14, tint=(1.15, .92, .6), hit=True); pole(a, 'steel', B(3.1, 0, 3.9), B(-2.4, 1.6, 8.0), .09, seg=10, tint=.8); [a.tube('steel', [mt, B(*p)], .014, k=1, seg=4, tint=.5) for p in ((8.3, 0, 3.8), (4.8, 2.1, 3.2), (4.8, -2.1, 3.2), (-2.4, 1.6, 8.0))]; a.tube('steel', [B(-2.4, 1.6, 8.0), B(-2.5, 1.7, 4.2)], .014, k=1, seg=4); a.cyl('rust', .12, .3, B(-2.5, 1.7, 4.1), k=1, seg=10)
    [a.cyl('steel', .035, .10, B(7.4, s * .95, 2.4), k=0, seg=8) for s in (-1, 1)]
    for s in (-1, 1): a.tube('rust', [B(7.55, s * .86, 2.6), B(7.6, s * .95, 1.5)], .09, k=1, seg=8); a.box('rust', (.7, .12, .14), B(7.6, s * .98, 1.35), E((0, 0, s * -.45)), k=1); a.box('rust', (.12, .10, .7), B(7.6, s * .99, 1.6), E(), k=1)
    # stern section: rolled over to the other side, wheelhouse still on it
    st = Matrix.Translation((-6.3, -8.6, -.35)) @ Euler((.20, .07, -.28)).to_matrix().to_4x4(); hull(a, st, [(-3.4, 1.75, -.6, 3.0, .9), (-2.6, 2.3, -1.4, 2.95, .7), (-1.2, 2.55, -1.7, 2.92, .56), (.4, 2.6, -1.7, 2.9, .55), (1.8, 2.6, -1.7, 2.9, .55)], 4, 9); S = lambda *p: st @ V(p); Q = lambda r=(0, 0, 0): (st.to_3x3() @ Euler(r).to_matrix()).to_euler()
    a.box('rust', (.10, 3.5, 3.0), S(-3.42, 0, 1.35), Q(), tint=(.8, .66, .6)); solid(a, (.14, 3.5, 3.4), S(-3.42, 0, 1.3), Q()); a.box('planks', (3.9, 4.6, .08), S(-1.35, 0, 2.78), Q(), tint=.8); solid(a, (3.9, 4.7, .12), S(-1.35, 0, 2.76), Q())
    w0, w1, d_ = -2.9, -.2, 1.55; z = 2.82
    for y, L in ((-d_, 1), (d_, 1)): [a.box('enamel', (2.7, .07, h), S(-1.55, y, z + c), Q(), tint=(1.05, 1.05, .98)) for h, c in ((1.0, .5), (.35, 2.05))]; [a.box('enamel', (.16, .07, .9), S(x, y, z + 1.43), Q(), tint=(1., 1., .95)) for x in (w0 + .08, -1.55, w1 - .08)]; solid(a, (2.7, .1, 2.2), S(-1.55, y, z + 1.1), Q())
    for x in (w0, w1): [a.box('enamel', (.07, 3.1, h), S(x, 0, z + c), Q(), tint=(1.05, 1.05, .98)) for h, c in ((1.0, .5), (.35, 2.05))]; [a.box('enamel', (.07, .16, .9), S(x, y, z + 1.43), Q(), tint=(1., 1., .95)) for y in (-1.45, -.5, .5, 1.45)]; solid(a, (.1, 3.1, 2.2), S(x, 0, z + 1.1), Q())
    a.box('enamel', (3.3, 3.7, .10), S(-1.55, 0, z + 2.27), Q(), tint=(.45, .56, .56)); solid(a, (3.3, 3.7, .12), S(-1.55, 0, z + 2.27), Q()); a.cyl('enamel', .34, 1.5, S(-2.3, 0, z + 3.0), seg=18, rot=Q(), tint=(1.1, .5, .28)); a.cyl('plastic', .35, .22, S(-2.3, 0, z + 3.65), k=1, seg=18, rot=Q(), tint=.4); a.tube('steel', [S(-.9, .6, z + 2.3), S(-.9, .6, z + 4.6)], .035, k=1); a.box('steel', (.9, .08, .10), S(-.9, .6, z + 4.4), Q(), k=1); [a.cyl('canvas', .28, .09, S(-1.55 + u, -d_ - .06, z + .55), k=1, seg=18, rot=Q((pi / 2, 0, 0)), tint=(1.5, .5, .2)) for u in (-.7, .7)]
    container(a, -2.0, -2.9, -.15, (.03, -.04, .55), (.75, .34, .22), True); container(a, 5.6, -2.3, -.25, (-.05, .06, -.25), (.30, .48, .55)); container(a, 1.8, -7.2, 0, (0, 0, 0), (.5, .5, .3)) if False else None
    crate(a, 1.6, -3.2, .8, .4); crate(a, 2.5, -2.4, .7, -.2); drum(a, .6, -1.6, lying=True); drum(a, -4.9, -1.9, tint=(.6, .7, .8)); [beam(a, 'wood', p, q, .22, .06, k=1, tint=.8) for p, q in (((-.4, -4.6, .02), (1.9, -4.9, .3)), ((3.6, -4.6, .02), (4.4, -3.9, .10)), ((-6.6, -4.2, .03), (-5.0, -5.0, .2)))]
    for p in ((-2.1, -6.9), (-3.0, -5.6), (.1, -5.7)): a.box('rust', (1.1, .8, .05), (*p, .05), (a.r.uniform(-.2, .2), a.r.uniform(-.2, .2), a.r.random() * 3), k=1, warp=.08, tint=.8)
    anchor(a, 'loot', -2.6, 1.0, .3); anchor(a, 'cache', 3.6, .6, -.4); anchor(a, 'recycler', 6.4, 1.0, -.5)
# ---------- 6 Tidal Survey Pier ----------
def site6(a):
    Z = .55; W = 2.6; Y0, Y1 = 1.5, -23.0; r = random.Random(4); a.box('stone', (3.4, 1.6, 1.8), (0, 2.0, Z - .98), bev=.05, warp=.03); solid(a, (3.4, 1.6, 1.8), (0, 2.0, Z - .98)); a.box('planks', (2.4, 2.0, .08), (0, 3.6, Z / 2 - .06), (-.29, 0, 0)); solid(a, (2.4, 2.2, .12), (0, 3.6, Z / 2 - .08), (-.29, 0, 0))
    n = 88
    for i in range(n):
        y = Y0 - (i + .5) * (Y0 - Y1) / n
        if i in (37, 38, 61): continue
        a.box('planks', (W + r.uniform(-.06, .12), (Y0 - Y1) / n - .018, .06), (r.uniform(-.03, .03), y, Z - .03 + r.uniform(-.006, .006)), (0, r.uniform(-.006, .006), r.uniform(-.012, .012)), k=1 if i % 2 else 1, tint=r.uniform(.72, 1.12), bev=.006)
    if a.lod == 2: a.box('planks', (W, Y0 - Y1, .06), (0, (Y0 + Y1) / 2, Z - .03), tint=.95)
    [a.box('wood', (.16, Y0 - Y1, .24), (x, (Y0 + Y1) / 2, Z - .18), tint=.65) for x in (-1.0, 1.0)]; solid(a, (W, Y0 - Y1, .22), (0, (Y0 + Y1) / 2, Z - .11))
    for i in range(9):
        y = 0 - i * 2.8
        for s in (-1, 1): t = Z + (.95 if i % 2 == 0 else .08); a.cyl('bark', .16, 8.0 + t, (s * 1.22, y, t / 2 - 4.0), seg=14, r2=.145, tint=r.uniform(.5, .75)); a.cyl('stone', .175, 1.2, (s * 1.22, y, -1.6), k=1, seg=14, tint=(.25, .33, .2)); solid(a, (.28, .28, 8.0 + t), (s * 1.22, y, t / 2 - 4.0)); (a.cyl('steel', .17, .10, (s * 1.22, y, t - .02), k=1, seg=14, tint=.7) if i % 2 == 0 else None)
        a.box('wood', (2.9, .14, .22), (0, y, Z - .40), tint=.6); [beam(a, 'wood', (-1.2 * s, y + .1, Z - .5), (1.2 * s, y + .1, -1.9), .05, .16, k=1, tint=.6) for s in (-1, 1)]
    for s in (-1, 1):
        for i in range(4):
            if (s, i) == (1, 1): continue
            y0, y1 = -i * 5.6, -(i + 1) * 5.6 if i < 3 else -22.4; [a.tube('canvas', [(s * 1.22, y0 + (y1 - y0) * u, Z + .82 - .22 * math.sin(pi * u)) for u in [j / 6 for j in range(7)]], .028, k=1, seg=6, tint=(.85, .72, .48))]
    # head platform on its own piles, hut, crane, tide staff and survey mast
    H = -26.2; boards(a, 'planks', 24, 7.2, 6.4, .07, (0, H, Z - .035), True, plane='XY', seed=31, tint=.95); solid(a, (7.2, 6.4, .24), (0, H, Z - .12)); [a.box('wood', (7.2, .2, .26), (0, H + y, Z - .22), tint=.6) for y in (-2.9, 0, 2.9)]
    for x in (-3.3, 0, 3.3):
        for y in (-2.9, 2.9): a.cyl('bark', .19, 9.0 + (Z + .9 if abs(x) > 1 else Z), (x, H + y, (Z + .9 if abs(x) > 1 else Z) / 2 - 4.5), seg=14, tint=.65); solid(a, (.34, .34, 10), (x, H + y, Z + .9 - 5 if abs(x) > 1 else Z - 5)); a.cyl('stone', .205, 1.4, (x, H + y, -1.6), k=1, seg=14, tint=(.25, .33, .2))
    [beam(a, 'wood', (-3.2, H + y, -2.0), (3.2, H + y, Z - .4), .08, .18, k=1, tint=.6) for y in (-2.9, 2.9)]
    x0, x1, y0, y1 = -3.0, -.3, H - 2.6, H + .1; wall(a, 'planks', x1, y1, x0, y1, Z, 2.3, [(.9, 1.8, 1.0, 1.8)], tint=(.95)); wall(a, 'planks', x0, y1, x0, y0, Z, 2.3, [(.9, 1.8, 1.0, 1.8)]); wall(a, 'planks', x0, y0, x1, y0, Z, 2.3); wall(a, 'planks', x1, y0, x1, y1, Z, 2.3, [(.9, 1.9, 0, 2.0)]); roofed(a, (x0 + x1) / 2, (y0 + y1) / 2, 2.7, 2.7, Z + 2.75, Z + 2.35, 4, 6, over=.25)
    a.box('planks', (1.4, .55, .05), (-1.7, y0 + .4, Z + .85)); a.box('enamel', (.5, .3, .4), (-2.0, y0 + .35, Z + 1.08), k=1, tint=(.45, .6, .56)); a.box('glow', (.3, .012, .16), (-2.0, y0 + .51, Z + 1.14), k=1, bev=0); [a.cyl('glass', .04, .2, (-1.4 + i * .13, y0 + .35, Z + .98), k=0, seg=10) for i in range(3)]; solid(a, (1.4, .55, .88), (-1.7, y0 + .4, Z + .44)); lamp(a, -1.6, y0 + 1.3, Z + 2.25)
    a.box('enamel', (.26, .05, 4.2), (3.55, H - 1.2, -.3), tint=(1.35, 1.3, 1.15)); [a.box('enamel', (.27, .055, .09), (3.55, H - 1.2, -2.2 + i * .28), k=1, tint=(1.3, .3, .2) if i % 5 == 0 else (.2, .2, .2)) for i in range(14)]
    lattice(a, (2.5, H - 2.2, Z), (2.5, H - 2.2, Z + 8.5), .7, .35, 9, legs=3, leg=.05); dish(a, .62, .2, (2.5, H - 2.65, Z + 7.2), (pi / 2, 0, 0)); a.blob('glow', (.16, .16, .2), (2.5, H - 2.2, Z + 8.7), sub=2); [a.tube('steel', [(2.5, H - 2.2, Z + 7), p], .008, k=1, seg=4, tint=.6) for p in ((-3.3, H - 2.9, Z + .9), (3.3, H + 2.9, Z + .9))]
    pole(a, 'enamel', (2.7, H + 1.9, Z), (2.7, H + 1.9, Z + 2.4), .10, tint=(1.2, .75, .25), hit=True); pole(a, 'enamel', (2.7, H + 1.9, Z + 2.3), (4.6, H + 2.3, Z + 3.0), .07, tint=(1.2, .75, .25)); pole(a, 'enamel', (2.7, H + 1.9, Z + 1.2), (3.7, H + 2.1, Z + 2.6), .045, k=1, tint=(1.2, .75, .25)); a.tube('steel', [(4.55, H + 2.3, Z + 2.95), (4.55, H + 2.3, Z + .9)], .010, k=1, seg=4); a.box('steel', (.7, .7, .06), (4.55, H + 2.3, Z + .3), k=1); [a.tube('steel', [(4.55 + sx * .33, H + 2.3 + sy * .33, Z + .3), (4.55, H + 2.3, Z + .95)], .012, k=0, seg=4) for sx in (-1, 1) for sy in (-1, 1)]
    crate(a, .9, H - 2.3, .7, .15, Z); crate(a, 1.6, H + 2.2, .55, -.3, Z); drum_at = None; [a.tube('canvas', [(.9 + math.cos(t * .6) * .3, H + 2.4 + math.sin(t * .6) * .3, Z + .03 + t * .005) for t in range(30)], .024, k=1, seg=5, tint=(.8, .66, .42))]
    # rowing boat pulled up beside the abutment
    for off in (0, 1):
        for s in (-1, 1):
            t = bmesh.new(); m = [9, 6, 4][a.lod]; g = [[t.verts.new((s * max(.02, .62 * math.sin(pi * min(1, .10 + .9 * u)) ** .6 * (1 if u < .5 else 1 - (u - .5) ** 2 * 1.2)) * w - s * off * .025, (u - .5) * 3.3, h + off * .03 + .16 * (2 * u - 1) ** 2)) for w, h in ((0, 0), (.62, .06), (.9, .26), (1, .48))] for u in [i / m for i in range(m + 1)]]
            for i in range(m):
                for j in range(3): vs = (g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]); t.faces.new(vs if (s < 0) == bool(off) else vs[::-1])
            a._put('planks', t, Matrix.Translation((3.4, 1.4, .02)) @ Euler((0, .28, .5)).to_matrix().to_4x4(), (.5, .72, .78) if not off else (.8, .75, .65), '')
    [a.box('planks', (1.05, .22, .03), (3.4 + math.sin(-.5) * y, 1.4 + math.cos(.5) * y, .42), (0, .28, .5), k=1) for y in (-.7, .1, .8)]; solid(a, (1.2, 3.1, .5), (3.4, 1.4, .27), (0, .28, .5))
    anchor(a, 'loot', -3.6, 2.4, .4); anchor(a, 'cache', 2.6, 5.0, -.4); anchor(a, 'recycler', 5.4, 3.6, -.5)
# ---------- 7 Highland Relay ----------
def site7(a):
    [slab(a, .9, .9, (x, y), .3, 1.4) for x in (-3.2, .2) for y in (3.4, 6.8)]; P = lattice(a, (-1.5, 5.1, .2), (-1.5, 5.1, 18.5), 3.4, .95, 11, leg=.15, tint=1.0, hit=False); T = V((-1.5, 5.1, 0))
    for i in range(4): p, q = P(0, i), P(.55, i); solid(a, (.2, .2, (q - p).length), (p + q) / 2, (q - p).to_track_quat('Z', 'Y').to_euler())
    solid(a, (1.5, 1.5, 8), T + V((0, 0, 14.5))); z = 9.6; a.box('steel', (3.0, 3.0, .08), T + V((0, 0, z)), tint=.75); solid(a, (3.0, 3.0, .1), T + V((0, 0, z)))
    R = [(-1.5, -1.5), (1.5, -1.5), (1.5, 1.5), (-1.5, 1.5), (-1.5, -1.5)]; [a.tube('steel', [T + V((*p, z + h)), T + V((*q, z + h))], .025, k=1) for p, q in zip(R, R[1:]) for h in (.55, 1.05)]; [a.tube('steel', [T + V((*p, z)), T + V((*p, z + 1.05))], .025, k=1) for p in R[:4]]
    [a.tube('steel', [T + V((x, -1.95, .2)), T + V((x, -1.55, z + 1.0))], .028, k=1, seg=6) for x in (-.24, .24)]; [a.tube('steel', [T + V((-.24, -1.95 + .4 * i / 32, .3 + i * .3)), T + V((.24, -1.95 + .4 * i / 32, .3 + i * .3))], .014, k=0, seg=5) for i in range(33)]
    dish(a, 1.7, .55, T + V((-.2, -1.35, 11.8)), (pi / 2 - .06, 0, -.3)); dish(a, 1.15, .36, T + V((1.25, .3, 13.7)), (pi / 2, 0, 1.4)); dish(a, .85, .28, T + V((-1.05, .5, 15.4)), (pi / 2, 0, -1.9)); [a.tube('steel', [T + V(p), T + V(q)], .06, k=1) for p, q in (((-.2, -1.25, 11.8), (-.1, -.5, 11.8)), ((1.1, .3, 13.7), (.4, .2, 13.7)), ((-.9, .45, 15.4), (-.3, .2, 15.4)))]
    for i in range(3): b = i * 2.094 + .4; a.box('enamel', (.26, .12, 1.7), T + V((math.cos(b) * .72, math.sin(b) * .72, 17.2)), (0, 0, b + pi / 2), tint=(1.2, 1.2, 1.15))
    a.tube('steel', [T + V((0, 0, 18.5)), T + V((0, 0, 21.0))], .035); a.blob('glow', (.3, .3, .36), T + V((0, 0, 18.75)), sub=2); [a.box('enamel', (.98 * (1 - u * .4), .98 * (1 - u * .4), .9), T + V((0, 0, 14.2 + u * 5)), k=2, bev=0, tint=(1.3, .32, .2)) for u in ()]
    [(a.tube('steel', [T + V((math.cos(b) * .4, math.sin(b) * .4, 16.2)), T + V((math.cos(b) * 9, math.sin(b) * 9, -.4))], .014, k=1, seg=4, tint=.55), a.box('concrete', (.7, .7, 1.2), T + V((math.cos(b) * 9, math.sin(b) * 9, -.35)), tint=.85)) for b in (.55, 2.6, 3.9)]
    # masonry equipment hut with generator lean-to
    slab(a, 5.4, 4.2, (4.6, 5.2), .15); x0, x1, y0, y1 = 2.6, 6.4, 3.7, 6.7; H = 2.5
    def ms(xa, ya, xb, yb, holes):  # stone walls: solids and openings come from the same list
        wall(a, 'concrete', xa, ya, xb, yb, .15, H, holes, t=.28, tint=.62); L = math.dist((xa, ya), (xb, yb)); yaw = math.atan2(yb - ya, xb - xa); rows = 8; q = random.Random(int(xa * 10 + yb))
        if a.lod < 2:
            for j in range(rows):
                u = -(j % 2) * .22
                while u < L:
                    b = q.uniform(.38, .72); c0, c1 = max(0, u), min(L, u + b); u += b; v = (j + .5) * H / rows
                    if c1 - c0 < .1 or any(o[0] - .02 < (c0 + c1) / 2 + .15 and (c0 + c1) / 2 - .15 < o[1] + .02 and o[2] < v < o[3] for o in holes): continue
                    a.box('stone', (c1 - c0 - .025, .36, H / rows - .025), (xa + math.cos(yaw) * (c0 + c1) / 2, ya + math.sin(yaw) * (c0 + c1) / 2, .15 + v), (0, 0, yaw), k=1, bev=.022, warp=.008 if a.lod == 0 else 0, tint=q.uniform(.78, 1.15))
    ms(x0, y0, x1, y0, [(.5, 1.5, 0, 2.05), (2.4, 3.2, 1.0, 1.75)]); ms(x1, y0, x1, y1, []); ms(x1, y1, x0, y1, []); ms(x0, y1, x0, y0, [(1.1, 1.9, 1.0, 1.75)]); roofed(a, 4.5, 5.2, 3.8, 3.0, 2.95, 2.75, 5, 8, over=.4)
    a.box('enamel', (.98, .06, 1.95), (3.2 - .55, 3.25, 1.15), (0, 0, -1.9), tint=(.35, .5, .42)); solid(a, (.98, .08, 1.95), (2.65, 3.25, 1.15), (0, 0, -1.9))
    for i in range(3): x = 4.1 + i * .66; a.box('enamel', (.6, .55, 1.8), (x, 6.2, 1.05), tint=(.48, .52, .5)); [a.box('plastic', (.5, .02, .15), (x, 5.915, h), k=1, tint=a.r.uniform(.5, .9)) for h in (.5, .75, 1.0, 1.25)]; [a.box('glow', (.022, .012, .022), (x - .18 + j * .09, 5.9, 1.55), k=0, bev=0) for j in range(4)]; solid(a, (.6, .55, 1.8), (x, 6.2, 1.05))
    a.box('glow', (.3, .012, .18), (4.76, 5.9, 1.38), k=1, bev=0); lamp(a, 4.4, 5.0, 2.5); tank(a, 7.6, 5.4, .75, .48, 1.5, tint=(.9, .85, .7)) if False else None
    a.box('enamel', (1.5, .8, .85), (7.7, 5.6, .62), bev=.03, tint=(.55, .62, .35)); a.box('steel', (1.6, .9, .14), (7.7, 5.6, .12)); [a.box('plastic', (.02, .5, .03), (8.46, 5.6, .4 + i * .07), k=0) for i in range(7)]; a.tube('rust', [(7.3, 5.6, 1.0), (7.3, 5.6, 1.7), (7.3, 5.3, 1.8)], .05, k=1); solid(a, (1.6, .9, 1.1), (7.7, 5.6, .55)); slab(a, 2.2, 1.5, (7.7, 5.6), .06)
    [a.box('steel', (.4, .06, .05), (2.3 - i * .5, 5.1 - i * .02, 2.3), k=1) for i in range(5)]; [a.tube('plastic', [(2.6, 5.05 + i * .06, 2.33), (.1, 5.0 + i * .06, 2.33), (-.4, 5.0 + i * .06, 3.2), (-1.3, 5.1, 9.4)], .02, k=1, seg=5, tint=.5) for i in range(3)]
    fence(a, [(-6.6, 1.6), (-6.8, 8.6), (.6, 9.4), (9.2, 8.6), (9.4, 2.6)], broken=(1,)); drum(a, 8.0, 3.4, tint=(.7, .8, .6)); drum(a, 8.6, 3.9, tint=.9); crate(a, 6.6, 2.4, .8, .3); rocks(a, -5.2, 2.4, 5, .8, .5, high=.05)
    anchor(a, 'loot', 5.8, 4.4, -.2); anchor(a, 'cache', -5.4, 5.6, .8); anchor(a, 'recycler', 5.6, -.6, -.5)

KINDS = [int(k) for k in ARGS[1].split(',')] if len(ARGS) > 1 else range(8); path = os.path.join(OUT, 'sites.json'); ALL = json.load(open(path)) if os.path.exists(path) else {}
for k in KINDS:
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear(); SOLIDS.clear(); ANCHORS.clear()
    for lod in range(3): a = Asset(f'site{k}', lod, 700 + k); globals()[f'site{k}'](a); a.finish()
    pack_colours(); f = os.path.join(OUT, f'site_{k}.glb'); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    R = REPORT[f'site{k}']; ALL[str(k)] = {'triangles': R['triangles'], 'min': R['min'], 'max': R['max'], 'solids': list(SOLIDS), 'anchors': dict(ANCHORS)}; print('SITE', k, os.path.getsize(f), R['triangles'], R['slots'], len(SOLIDS), flush=True)
json.dump(ALL, open(path, 'w'), separators=(',', ':'))
