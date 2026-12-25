# Tideland world art (v0.20): new places of island revision 10. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_places_v10.py -- <outDir> [kind,kind]     writes site_<kind>.glb and adds the kinds to <outDir>/sites.json
# 15 roadside garage, 16 boat shed, 17 field clinic, 18 sunken fishing boat. Same conventions and helpers as build_outposts_v6.py.
import os
HERE3 = os.path.dirname(os.path.abspath(__file__)); outposts = open(os.path.join(HERE3, 'build_outposts_v6.py')).read(); exec(compile(outposts.split('# ---------- 8 Forest cabin')[0].replace('os.path.dirname(os.path.abspath(__file__))', 'HERE3'), 'build_outposts_v6', 'exec'))
def prism(a, slot, profile, half, M, tint, k=2):
    """Side silhouette (x, z) pushed out to both sides; `half` is a width or a function of (x, z), so a roof can be narrower than the sill."""
    if a.skip(k): return
    w = half if callable(half) else (lambda x, z: half); t = bmesh.new(); L = [t.verts.new((x, w(x, z), z)) for x, z in profile]; R = [t.verts.new((x, -w(x, z), z)) for x, z in profile]; n = len(profile); t.faces.new(L[::-1]); t.faces.new(R)
    for i in range(n): t.faces.new((L[i], L[(i + 1) % n], R[(i + 1) % n], R[i]))
    bmesh.ops.triangulate(t, faces=[f for f in t.faces if len(f.verts) > 4]); bmesh.ops.recalc_face_normals(t, faces=t.faces); a._put(slot, t, M, tint, '')
def arch(a, cx, r, z0): n = [9, 6, 3][a.lod]; b0 = math.asin(max(-1., min(1., (z0 - .36) / r))); return [(cx + math.cos(b) * r, .36 + math.sin(b) * r) for b in [pi - b0 - (pi - 2 * b0) * i / n for i in range(n + 1)]]
class Car:
    """Local axes: x forward, y left, z up."""
    def __init__(s, a, x, y, yaw, z=0., roll=0.): s.a, s.yaw, s.M = a, yaw, Matrix.Translation((x, y, z)) @ Euler((roll, 0, yaw)).to_matrix().to_4x4()
    def p(s, *v): return s.M @ V(v)
    def e(s, rx=0., ry=0., rz=0.): return (s.M.to_3x3() @ Euler((rx, ry, rz)).to_matrix()).to_euler()
    def box(s, slot, size, at, rot=(0, 0, 0), **k): s.a.box(slot, size, s.p(*at), s.e(*rot), **k)
    def beam(s, slot, p, q, w, h=None, **k): beam(s.a, slot, s.p(*p), s.p(*q), w, h, **k)
    def solid(s, size, at, rot=(0, 0, 0)): solid(s.a, size, s.p(*at), s.e(*rot))
    def wheel(s, x, side, missing=False, w=.23):
        d = (s.M.to_3x3() @ V((0, side, 0))).to_track_quat('Z', 'Y').to_euler(); y = side * .76
        if missing: s.a.cyl('rust', .15, .12, s.p(x, y - side * .02, .36), rot=d, seg=16); s.a.box('concrete', (.4, .3, .24), s.p(x, y - side * .2, .1), s.e(0, 0, .1), tint=.9); return
        s.a.cyl('plastic', .355, w, s.p(x, y, .34), rot=d, seg=26, tint=1.4); s.a.cyl('plastic', .30, w + .03, s.p(x, y, .34), rot=d, k=1, seg=22, tint=1.0); s.a.cyl('steel', .2, w + .045, s.p(x, y, .34), rot=d, k=1, seg=18, tint=.75); s.a.cyl('rust', .07, w + .075, s.p(x, y, .34), rot=d, k=1, seg=12)
        for i in range(5): b = i * 1.257; s.a.cyl('steel', .016, w + .07, s.p(x + math.cos(b) * .12, y, .34 + math.sin(b) * .12), rot=d, k=0, seg=6)
def pickup(a, x, y, yaw, tint, missing=None):
    c = Car(a, x, y, yaw); A, B = 1.42, -1.42; w = lambda px, pz: .86 - max(0, pz - .8) * .10 - max(0, px - 1.95) * .22
    prism(a, 'enamel', [(-.62, .40), *[(px, pz) for px, pz in arch(a, A, .44, .40)], (2.16, .42), (2.28, .55), (2.28, .84), (2.18, .96), (1.1, 1.07), (.72, 1.08), (-.62, 1.08)], w, c.M, tint)
    prism(a, 'enamel', [(-.56, 1.66), (-.42, 1.72), (.16, 1.72), (.30, 1.66)], lambda px, pz: .70 if pz < 1.7 else .64, c.M, tuple(q * .95 for q in tint))
    for s in (-1, 1):
        c.beam('enamel', (.74, s * .80, 1.06), (.28, s * .69, 1.68), .06, .07, tint=tint); c.beam('enamel', (-.56, s * .80, 1.06), (-.52, s * .69, 1.68), .09, .07, tint=tint); c.beam('plastic', (.0, s * .80, 1.08), (-.0, s * .70, 1.67), .035, k=1)
        prism(a, 'enamel', [(-2.3, .50), *arch(a, B, .44, .50), (-.64, .50), (-.64, 1.06), (-2.3, 1.06)], lambda px, pz: .03, c.M @ Matrix.Translation((0, s * .83, 0)), tint); c.box('enamel', (1.68, .09, .05), (-1.47, s * .82, 1.08), tint=tuple(q * .8 for q in tint)); c.box('steel', (.95, .16, .32), (-1.42, s * .70, .74), k=1, tint=.6)
        c.box('plastic', (.014, .012, .6), (.60, s * .855, .76), k=1, bev=0); c.box('plastic', (.014, .012, .6), (-.50, s * .855, .76), k=1, bev=0); c.box('steel', (.14, .03, .03), (-.34, s * .87, .93), k=1); c.box('rust', (1.1, .02, .1), (.05, s * .862, .47), k=1, tint=1.1); c.box('plastic', (.06, .16, .12), (.66, s * .95, 1.12), (0, 0, s * .2), k=1)
        c.box('glass', (.03, .26, .15), (2.275, s * .58, .74), k=1, bev=.02, tint=1.6); c.box('plastic', (.03, .12, .12), (-2.32, s * .78, .82), k=1, tint=(2.6, .5, .4)); [c.wheel(q, s, missing=(i, s) == missing) for i, q in enumerate((A, B))]
    c.box('glass', (.75, 1.34, .012), (.50, 0, 1.37), (0, 0.92, 0), k=1, bev=0, tint=.9); c.box('glass', (.012, 1.3, .5), (-.54, 0, 1.36), k=1, bev=0, tint=.8); c.box('glass', (.5, .012, .5), (-.28, .755, 1.37), (.17, 0, 0), k=1, bev=0, tint=.8)
    c.box('steel', (1.7, 1.62, .04), (-1.47, 0, .62), tint=.7); [c.box('steel', (1.66, .05, .02), (-1.47, -.7 + i * .2, .65), k=0, tint=.6) for i in range(8)]; c.box('enamel', (.05, 1.6, .5), (-.66, 0, .84), tint=tint); c.box('enamel', (.05, 1.6, .46), (-2.36, 0, .42), (0, .25, 0), tint=tint)
    c.box('steel', (.12, 1.72, .16), (2.32, 0, .52), bev=.03, tint=.7); c.box('steel', (.12, 1.7, .14), (-2.34, 0, .42), bev=.03, tint=.6) ; [c.box('plastic', (.03, .78, .03), (2.285, 0, .66 + i * .055), k=1, bev=0) for i in range(4)]; c.box('steel', (4.2, .9, .12), (0, 0, .42), k=1, tint=.5); c.box('plastic', (1.2, 1.4, .3), (0.05, 0, .8), k=1); [c.box('canvas', (.5, .55, .5), (-.18, s * .36, 1.12), (0, -.12, 0), k=1, bev=.05, tint=(.4, .34, .28)) for s in (-1, 1)]
    if a.lod < 2: q = [18, 9][a.lod]; a.tube('plastic', [c.p(.36 + .06 * math.sin(i / q * 6.283), .36 + math.cos(i / q * 6.283) * .18, 1.13 + math.sin(i / q * 6.283) * .17) for i in range(q + 1)], .016, k=1, seg=6)
    c.solid((4.55, 1.76, .86), (0, 0, .62)); c.solid((1.0, 1.45, .7), (-.1, 0, 1.38)); return c
def van(a, x, y, yaw, tint):
    c = Car(a, x, y, yaw); A, B = 1.55, -1.45;
    prism(a, 'enamel', [(-2.42, .42), *arch(a, B, .46, .42), *arch(a, A, .46, .42), (2.34, .44), (2.46, .60), (2.46, .92), (2.34, 1.1), (-2.44, 1.1)], .95, c.M, tint); prism(a, 'enamel', [(-2.44, 1.1), (2.34, 1.1), (1.86, 1.22), (1.22, 2.10), (1.02, 2.20), (-2.30, 2.24), (-2.44, 2.12)], lambda px, pz: .95 - (pz - 1.1) * .10, c.M, tint)
    c.box('glass', (1.02, 1.5, .02), (1.565, 0, 1.68), (0, .945, 0), k=2, bev=0, tint=.75)
    for s in (-1, 1):
        c.box('glass', (.62, .014, .50), (1.12, s * .905, 1.52), (-s * .1, 0, 0), k=1, bev=0, tint=.75); [c.box('plastic', (.014, .012, h), (px, s * (.952 - max(0, pz - 1.1) * .1), pz), (-s * .05, 0, 0), k=1, bev=0) for px, h, pz in ((.72, 1.5, 1.24), (1.62, .7, .92), (-.55, 1.6, 1.28))]; c.box('steel', (1.5, .02, .03), (-.6, s * .945, 1.22), k=1, tint=.6); [c.box('steel', (.14, .03, .035), (px, s * .965, 1.12), k=1) for px in (.84, .58)]
        c.box('enamel', (.62, .012, .20), (-1.35, s * .885, 1.68), (-s * .1, 0, 0), k=2, bev=0, tint=(.16, .62, .30)); c.box('enamel', (.20, .012, .62), (-1.35, s * .885, 1.68), (-s * .1, 0, 0), k=2, bev=0, tint=(.16, .62, .30)); c.box('enamel', (3.9, .012, .14), (-.25, s * .957, .98), k=1, bev=0, tint=(.16, .5, .28)); c.box('rust', (1.6, .012, .10), (-.1, s * .957, .49), k=1, bev=0); c.box('plastic', (.08, .18, .22), (1.72, s * 1.04, 1.30), k=1); c.box('glass', (.04, .3, .18), (2.45, s * .66, .82), k=1, bev=.02, tint=1.6); c.box('plastic', (.03, .13, .3), (-2.45, s * .82, .98), k=1, tint=(2.6, .5, .4)); [c.wheel(q, s) for q in (A, B)]
        c.box('glass', (.016, .6, .46), (-2.45, s * .40, 1.70), k=1, bev=0, tint=.7)
    c.box('plastic', (.014, .014, 1.6), (-2.44, 0, 1.3), k=1, bev=0); c.box('steel', (.12, 1.8, .16), (2.48, 0, .50), bev=.03, tint=.6); c.box('steel', (.12, 1.8, .16), (-2.48, 0, .46), bev=.03, tint=.6); [c.box('plastic', (.03, .84, .03), (2.462, 0, .70 + i * .055), k=1, bev=0) for i in range(4)]; c.box('steel', (4.4, 1., .12), (0, 0, .42), k=1, tint=.5); c.box('steel', (1.6, 1.3, .05), (-.8, 0, 2.27), k=1, tint=.6); c.solid((4.85, 1.84, 1.0), (0, 0, .72)); c.solid((3.75, 1.7, 1.1), (-.6, 0, 1.72)); return c
def hull(a, M, L, W, H, out, inn, planks=0, gap=()):
    """Open boat hull, bow towards +y. `gap` are (first, last) stations that have broken away on the +x side."""
    n, m = [22, 12, 6][a.lod], [8, 5, 3][a.lod]; t = bmesh.new(); g = []
    for i in range(n + 1):
        u = i / n * 2 - 1; w = W / 2 * (1 - max(0, u) ** 2.4 * .97) * (.80 + .20 * min(1, (u + 1) * 1.6)); h = H * (1 + .30 * max(0, u) ** 2); g.append([t.verts.new((math.sin(s * pi / 2) * w * (1 - .10 * (1 - abs(s))), u * L / 2 + max(0, u) * .25 * (1 - math.cos(s * pi / 2)) * L * .12, h * (1 - max(0, math.cos(s * pi / 2)) ** .75) + .02)) for s in [j / m * 2 - 1 for j in range(m + 1)]])
    for i in range(n):
        for j in range(m):
            if any(p <= i / n < q for p, q in gap) and j >= m // 2 + 1: continue
            t.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    t.faces.new([g[0][j] for j in range(m + 1)]); d = t.copy(); a._put('planks' if planks else 'enamel', t, M, out, ''); [f.normal_flip() for f in d.faces]; a._put('planks', d, M @ Matrix.Translation((0, .02, .035)) @ Matrix.Diagonal((.965, .985, .97, 1)), inn, '')
    for s in (-1, 1):
        rail = [M @ Vector((s * W / 2 * (1 - max(0, u) ** 2.4 * .97) * (.80 + .20 * min(1, (u + 1) * 1.6)), u * L / 2 + max(0, u) * .25 * L * .12, H * (1 + .30 * max(0, u) ** 2) + .03)) for u in [i / 14 * 2 - 1 for i in range(15)]]
        for i in range(14):
            if s > 0 and any(p - .04 <= (i + .5) / 14 < q for p, q in gap): continue
            beam(a, 'wood', rail[i], rail[i + 1], .07, .09, k=2 if i % 2 == 0 or a.lod < 2 else 1, tint=.75)
    q = (M.to_3x3()).to_euler()
    for u in [k / 7 * 2 - 1 for k in range(1, 7)]: # ribs
        w = W / 2 * (1 - max(0, u) ** 2.4 * .97) * .95
        for s in (-1, 1): a.tube('wood', [M @ V((s * math.sin(b) * w, u * L / 2, H * (1 - max(0, math.cos(b)) ** .75) + .07)) for b in (0, .5, 1.0, 1.35, 1.52)], .035, k=1, seg=6, tint=.6)
from mathutils import Vector
def cot(a, x, y, yaw, z=.1, tint=(.42, .5, .36)):
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z'); [a.tube('steel', [M @ V((s * .36, -.98, .46)), M @ V((s * .36, .98, .46))], .02, k=1, seg=8, tint=.8) for s in (-1, 1)]; [a.tube('steel', [M @ V((s * .36, u, 0)), M @ V((-s * .36, u, .46))], .016, k=1, seg=6, tint=.7) for s in (-1, 1) for u in (-.8, 0, .8)]
    a.box('canvas', (.74, 1.94, .035), M @ V((0, 0, .47)), (0, 0, yaw), bev=.01, tint=tint); a.blob('canvas', (.5, .3, .13), M @ V((0, .74, .54)), (0, 0, yaw), k=1, sub=3, sq=.6, noi=.06, tint=(1.2, 1.16, 1.0)); a.blob('canvas', (.74, .9, .1), M @ V((.02, -.42, .52)), (0, 0, yaw), k=1, sub=3, sq=.7, noi=.10, tint=(.5, .42, .30)); solid(a, (.76, 1.96, .5), M @ V((0, 0, .25)), (0, 0, yaw))
def tyre(a, x, y, z, rot=(0, 0, 0)):
    if a.lod == 2: a.cyl('plastic', .36, .22, (x, y, z), seg=10, rot=rot, tint=1.4); return
    M = Matrix.Translation((x, y, z)) @ Euler(rot).to_matrix().to_4x4(); q = [20, 12][a.lod]; a.tube('plastic', [M @ V((math.cos(i / q * 6.2832) * .26, math.sin(i / q * 6.2832) * .26, 0)) for i in range(q + 1)], .105, k=1, seg=9, tint=1.4)

# ---------- 15 Roadside garage ----------
def site15(a):
    slab(a, 10.6, 7.6, (0, 5.5), .09); x0, x1, y0, y1 = -5.0, 5.0, 2.7, 8.9; H = 3.5; T = dict(t=.24, tint=1.05)
    wall(a, 'concrete', x0, y0, x1, y0, .09, H, [(.7, 3.9, 0, 2.75), (4.5, 7.4, 0, 2.75), (8.3, 9.2, 0, 2.1)], **T); wall(a, 'concrete', x1, y0, x1, y1, .09, H, [(1.6, 3.2, 1.1, 2.1)], **T); wall(a, 'concrete', x1, y1, x0, y1, .09, H, [(2.2, 3.8, 1.6, 2.4), (6.2, 7.8, 1.6, 2.4)], **T); wall(a, 'concrete', x0, y1, x0, y0, .09, H, [(2.2, 4.2, 1.6, 2.4)], **T)
    wall(a, 'planks', 2.75, y0 + .2, 2.75, 6.2, .09, 2.7, [(1.4, 2.4, 0, 2.05)], tint=.9)
    for i in range(6): # flat sheet roof on trusses with one fallen sheet
        if i != 4: corr(a, 1.76, 6.15, (x0 + .86 + i * 1.66, 5.92, H + .30 + .015 * (i % 2)), (.035, 0, a.r.uniform(-.01, .01)), tint=a.r.uniform(.8, 1.15))
    solid(a, (6.7, 6.6, .1), (-1.65, 5.8, H + .28)); solid(a, (1.6, 6.6, .1), (4.2, 5.8, H + .28)); corr(a, 1.66, 3.2, (2.45, 7.3, 1.75), (1.05, .05, .1), tint=.8); solid(a, (1.6, 3.2, .08), (2.45, 7.3, 1.75), (1.05, 0, .1)); [beam(a, 'steel', (x0, y, H + .16), (x1, y, H + .16), .12, .18, k=1, tint=.65) for y in (3.4, 5.0, 6.6, 8.2)]; [a.box('concrete', s, p, k=2, bev=.02, tint=.95) for s, p in (((10.3, .3, .5), (0, 2.68, H + .3)), ((.3, 6.4, .4), (-5.02, 5.8, H + .28)), ((.3, 6.4, .4), (5.02, 5.8, H + .28)))]
    # roller doors: one half open and bent, the other only its box
    for (u0, u1, open_) in ((-4.3, -1.1, 1.35), (-.5, 2.4, 2.5)):
        c = (u0 + u1) / 2; a.cyl('steel', .17, u1 - u0, (c, y0 + .28, 2.98), 'X', seg=16, tint=.7); n = round((2.75 - open_) / .13)
        for i in range(n if a.lod < 2 else 1): h = (2.75 - open_) / (n if a.lod < 2 else 1); a.box('enamel', (u1 - u0 - .04, .035, h - .012), (c, y0 + .16 + .01 * (i % 2), open_ + .09 + (i + .5) * h), (0, .02 if open_ < 2 else 0, 0), tint=(.36, .46, .50), bev=.01)
        if open_ < 2: solid(a, (u1 - u0, .1, 2.75 - open_), (c, y0 + .16, open_ + .09 + (2.75 - open_) / 2))
        [beam(a, 'steel', (u, y0 + .15, .1), (u, y0 + .15, 2.8), .08, .1, k=1, tint=.7) for u in (u0, u1)]
    # painted sign: wrench and wheel, no letters
    a.box('enamel', (4.4, .06, .8), (-1.0, 2.48, H + .42), tint=(1.35, 1.05, .32), bev=.02); a.cyl('plastic', .27, .03, (-2.5, 2.44, H + .42), 'Y', k=2, seg=22); a.cyl('enamel', .13, .04, (-2.5, 2.43, H + .42), 'Y', k=1, seg=16, tint=(1.35, 1.05, .32)); a.box('plastic', (1.5, .03, .13), (-.8, 2.44, H + .42), (0, .12, 0), k=1, bev=.01); [a.cyl('plastic', .17, .03, (-.8 + s * .78, 2.44, H + .42 - s * .09), 'Y', k=1, seg=6) for s in (-1, 1)]; [a.box('enamel', (.13, .04, .2), (-.8 + s * .90, 2.43, H + .42 - s * .10), (0, .12, 0), k=1, bev=0, tint=(1.35, 1.05, .32)) for s in (-1, 1)]
    # inside: ramps with a chassis, bench, shelves, tyres, engine on a hoist
    t = math.atan2(.55, 1.5)
    for s in (-1, 1): a.box('steel', (.5, 2.6, .08), (-2.7 + s * .72, 6.9, .66), tint=.7); a.box('steel', (.5, 1.62, .07), (-2.7 + s * .72, 4.86, .36), (t, 0, 0), tint=.7); [beam(a, 'steel', (-2.7 + s * .72 + v * .2, y, .09), (-2.7 + s * .72 + v * .2, y, .62), .07, k=1, tint=.6) for v in (-1, 1) for y in (5.75, 6.9, 8.1)]; solid(a, (.5, 2.6, .6), (-2.7 + s * .72, 6.9, .38)); solid(a, (.5, 1.62, .1), (-2.7 + s * .72, 4.86, .33), (t, 0, 0))
    for s in (-1, 1): beam(a, 'rust', (-2.7 + s * .4, 5.7, 1.08), (-2.7 + s * .4, 8.2, 1.08), .1, .14); [tyre(a, -2.7 + s * .72, y, 1.06, (0, pi / 2, 0)) for y in (6.1, 7.8)]
    [beam(a, 'rust', (-3.4, y, 1.06), (-2.0, y, 1.06), .09, k=1) for y in (6.1, 7.0, 7.8)]; solid(a, (1.7, 2.6, .5), (-2.7, 6.9, 1.0)); boards(a, 'wood', 6, 2.4, .75, .06, (1.2, 8.35, .95), False, plane='XY', seed=3); [a.box('wood', (.09, .09, .84), (1.2 + sx * 1.1, 8.35 + sy * .28, .5), k=1, tint=.7) for sx in (-1, 1) for sy in (-1, 1)]; solid(a, (2.4, .75, .9), (1.2, 8.35, .54)); paper(a, .7, 8.2, .985, (0, 0, .2)); a.box('steel', (.22, .3, .2), (2.0, 8.2, 1.08), bev=.03, tint=.5); a.box('steel', (.34, .1, .1), (2.0, 8.05, 1.2), k=1, tint=.6); a.box('enamel', (.5, .24, .2), (1.35, 8.4, 1.08), bev=.02, tint=(1.3, .32, .2)); a.box('planks', (2.2, .03, 1.0), (1.2, 8.75, 1.8), tint=.8); [a.box('steel', (.045, .02, .34 + .05 * (i % 3)), (.35 + i * .2, 8.71, 1.85), k=1, tint=.9) for i in range(9)]
    shelf(a, 4.62, 7.7, pi / 2, 2.0, 2.0, ((-.6, 0, .4, 'enamel', (.8, .5, .25)), (.4, 0, .36, 'planks', .9), (-.2, 1, .3, 'enamel', (.3, .45, .6)), (.6, 1, .34, 'planks', .8), (.1, 2, .26, 'canvas', (.6, .5, .3)))); [tyre(a, -4.45, 8.25, .2 + i * .21) for i in range(4)]; solid(a, (.72, .72, .9), (-4.45, 8.25, .52)); tyre(a, -4.75, 7.3, .42, (0, 1.25, 0)); lamp(a, -2.7, 5.2, 3.2); lamp(a, 1.0, 5.6, 3.2)
    for s in (-1, 1): beam(a, 'steel', (.9 + s * .6, 5.9, .1), (.9, 6.5, 2.4), .07, k=1, tint=.7); beam(a, 'steel', (.9 + s * .6, 7.1, .1), (.9, 6.5, 2.4), .07, k=1, tint=.7)
    a.tube('steel', [(.9, 6.5, 2.38), (.9, 6.5, 1.25)], .015, k=1, seg=5); a.box('rust', (.5, .62, .46), (.9, 6.5, .98), bev=.04); [a.cyl('steel', .06, .5, (.9, 6.28 + i * .15, 1.18), 'X', k=1, seg=8, tint=.6) for i in range(4)]; solid(a, (.55, .7, .55), (.9, 6.5, .98))
    # yard: pickup without a wheel, one fuel pump on an island, drums
    pickup(a, -5.4, -.3, 1.95, (.42, .72, .78), missing=(0, -1)); a.box('concrete', (1.8, .9, .5), (4.9, .6, -.08), bev=.05); solid(a, (1.8, .9, .5), (4.9, .6, -.08)); a.box('enamel', (.62, .42, 1.35), (4.9, .6, .84), bev=.05, tint=(1.3, .36, .22)); a.box('glass', (.42, .02, .26), (4.9, .38, 1.22), k=1, tint=1.2); a.box('steel', (.5, .02, .34), (4.9, .385, .72), k=1, tint=.8); a.box('enamel', (.66, .46, .16), (4.9, .6, 1.58), bev=.04, tint=(1.35, 1.3, 1.2)); a.tube('plastic', [(5.22, .55, 1.2), (5.5, .5, .75), (5.42, .45, .35), (5.26, .5, .8), (5.24, .55, 1.0)], .022, k=1, seg=7); solid(a, (.66, .46, 1.65), (4.9, .6, .9)); drum(a, 5.9, 3.6, tint=(1.1, .3, .2)); drum(a, 6.5, 4.1, tint=(.8, .75, .4)); [tyre(a, 6.1 + i * .06, 5.6, .11 + i * .21) for i in range(3)]; solid(a, (.75, .75, .66), (6.15, 5.6, .33)); ivy(a, 5.16, 5.4, 5.16, 8.9, 3.4, 60, 1); ivy(a, 4.9, 9.05, .8, 9.05, 2.8, 45, 1); bush(a, 5.8, 7.8, .9, .8, 260); bush(a, -5.8, 8.2, .8, .8, 240)
    place(a, 'loot', 3.7, 5.4, .2, .09); place(a, 'cache', 3.6, 8.3, -.2, .09); place(a, 'recycler', 2.2, .2, -.5); place(a, 'note', .7, 8.0, 0, 1.0)
# ---------- 16 Boat shed ----------
def site16(a):
    F = .35; x0, x1, y0, y1 = -3.7, 3.7, 2.2, 8.4; [pole(a, 'wood', (x, y, -1.5), (x, y, F), .12, k=2, tint=.65) for x in (x0, -1.2, 1.2, x1) for y in (y0, 4.3, 6.4, y1)]
    boards(a, 'planks', 34, 7.8, 6.6, .06, (0, 5.3, F - .03), True, plane='XY', seed=6, tint=.85); solid(a, (7.8, 6.6, .7), (0, 5.3, F - .35)); t = math.atan2(F + .02, 1.3); a.box('planks', (6.4, 1.38, .06), (0, 1.38, F / 2 - .03), (t, 0, 0), tint=.75); solid(a, (6.4, 1.4, .14), (0, 1.38, F / 2 - .07), (t, 0, 0))
    wall(a, 'planks', x1, y0, x1, y1, F, 3.0, [(1.6, 2.8, 1.2, 2.1), (4.0, 5.2, 1.2, 2.1)], tint=1.05); wall(a, 'planks', x1, y1, x0, y1, F, 3.0, [(2.7, 3.7, 0, 2.05)], tint=1.05); wall(a, 'planks', x0, y1, x0, y0, F, 3.0, [(2.4, 3.6, 1.2, 2.1)], tint=1.05); wall(a, 'planks', x0, y0, x0 + 1.1, y0, F, 3.0, tint=1.05); wall(a, 'planks', x1 - 1.1, y0, x1, y0, F, 3.0, tint=1.05)
    [beam(a, 'wood', (x, y, F), (x, y, F + 3.05), .17, tint=.75) for x in (x0, x1) for y in (y0, 4.3, 6.4, y1)]; beam(a, 'wood', (x0, y0, F + 2.95), (x1, y0, F + 2.95), .16, .24, tint=.75, hit=True); [beam(a, 'wood', (x0, y, F + 2.98), (x1, y, F + 2.98), .13, .16, k=1, tint=.7) for y in (4.3, 6.4)]
    gable(a, 0, 5.3, 7.4, 6.2, F + 3.05, 2.0, .5, tint=.8, boards_=17, missing=((1, 3), (1, 4), (-1, 13)))
    # sliding door hangs open at the side; a painted anchor over the entrance
    a.box('planks', (2.4, .07, 2.7), (-4.9, 2.05, F + 1.4), tint=(.42, .66, .72)); [beam(a, 'planks', (-6.0, 1.99, F + .2), (-3.8, 1.99, F + 2.6), .16, .04, k=1, tint=.8)]; solid(a, (2.4, .1, 2.7), (-4.9, 2.05, F + 1.4)); a.tube('steel', [(-6.1, 2.0, F + 2.82), (3.6, 2.0, F + 2.82)], .03, k=1, seg=8)
    # boat under repair on a cradle: ribs visible where the planks are gone
    hull(a, Matrix.Translation((-.6, 5.2, F + .55)) @ Matrix.Rotation(pi, 4, 'Z'), 5.0, 1.9, .85, (.95, .5, .3), .85, gap=((.22, .55),)); [a.box('wood', (2.0, .16, .16), (-.6, y, F + .47), tint=.7) for y in (3.7, 6.6)]; [beam(a, 'wood', (-.6 + s * .95, y, F), (-.6 + s * .78, y, F + 1.0), .1, tint=.7) for s in (-1, 1) for y in (3.7, 6.6)]; [a.box('planks', (1.7, .24, .04), (-.6, y, F + 1.16), k=1, tint=.9) for y in (4.2, 5.6, 6.8)]; solid(a, (1.8, 4.9, 1.4), (-.6, 5.2, F + .72))
    # workbench with the note, oars, buoys, net, paint
    boards(a, 'wood', 5, 2.6, .7, .06, (2.2, 8.0, F + .88), False, plane='XY', seed=2); [a.box('wood', (.09, .09, .85), (2.2 + sx * 1.2, 8.0 + sy * .26, F + .43), k=1, tint=.7) for sx in (-1, 1) for sy in (-1, 1)]; solid(a, (2.6, .7, .9), (2.2, 8.0, F + .45)); paper(a, 1.6, 7.85, F + .915, (0, 0, -.2)); a.box('wood', (.6, .1, .1), (2.4, 7.95, F + .97), (0, 0, .3), k=1); [a.cyl('enamel', .09, .16, (3.0 + i * .2, 8.1 - i * .05, F + .99), k=1, seg=12, tint=c) for i, c in enumerate(((.95, .4, .25), (.4, .7, .8)))]
    [a.tube('wood', [(3.55 - i * .1, 3.0 + i * .22, F), (3.6, 3.1 + i * .22, F + 2.6)], .028, k=1, seg=8, tint=1.2) for i in range(4)]; [a.box('wood', (.03, .16, .6), (3.58, 3.1 + i * .22, F + 2.6), k=1, tint=1.1) for i in range(4)]; [a.blob('enamel', (.42, .42, .46), (-3.25, 7.7 - i * .5, F + .24), (.4 * i, .3, 0), sub=4, sq=0, tint=c) for i, c in enumerate(((1.4, .4, .2), (1.3, 1.1, .4), (1.4, .45, .22)))]; solid(a, (.5, 1.6, .45), (-3.25, 7.2, F + .23))
    if a.lod < 2: q = [26, 11][a.lod]; [a.tube('canvas', [(-3.6, 3.0 + 1.8 * i / q, F + 2.4 - .12 * math.sin(i / q * pi)), (-3.52, 3.0 + 1.8 * (i + (1 if s else -1) * 2) / q, F + .5)], .006, k=1, seg=4, tint=(.35, .5, .42)) for i in range(2, q - 1) for s in (0, 1)]
    a.tube('canvas', [(-2.7 + math.cos(i * .7) * (.26 + .01 * i), 3.2 + math.sin(i * .7) * (.26 + .01 * i), F + .04 + i * .006) for i in range([30, 16, 8][a.lod])], .025, k=1, seg=6, tint=(.8, .66, .42)); lamp(a, 0, 4.3, F + 2.8)
    # slipway: rails and sleepers down into the sea, a winch, an upturned rowing boat
    [beam(a, 'steel', (-.6 + s * .6, .9, .10), (-.6 + s * .6, -9.0, -1.35), .08, .1, tint=.6) for s in (-1, 1)]; [beam(a, 'wood', (-1.6, y, .02 + (y - .9) * .146), (.4, y, .02 + (y - .9) * .146), .16, .12, k=1, tint=.6) for y in (.6, -.8, -2.2, -3.6, -5.0, -6.4, -7.8)]
    a.cyl('steel', .16, .8, (1.6, .9, .55), 'X', seg=16, tint=.6); [a.box('steel', (.07, .5, .85), (1.6 + s * .45, .9, .3), k=2, tint=.55) for s in (-1, 1)]; a.cyl('canvas', .2, .5, (1.6, .9, .55), 'X', k=1, seg=16, tint=(.7, .58, .36)); solid(a, (1.1, .55, .85), (1.6, .9, .35)); hull(a, Matrix.Translation((5.6, 4.6, .72)) @ Euler((0, pi, .25)).to_matrix().to_4x4(), 3.2, 1.3, .55, (.5, .8, .85), .8); solid(a, (1.2, 3.1, .75), (5.6, 4.6, .34), (0, 0, .25)); crate(a, 5.2, 7.6, .75, .3); drum(a, 6.0, 7.2, tint=(.5, .8, .95)); drum(a, -5.0, 6.6, tint=.9)
    pole(a, 'wood', (-5.6, 3.8, -.9), (-5.6, 3.8, 5.4), .09, hit=True, tint=1.1); a.cyl('steel', .12, .3, (-5.6, 3.8, 5.5), k=1, seg=12); a.cyl('glow', .09, .16, (-5.6, 3.8, 5.5), k=1, seg=12)
    place(a, 'loot', 2.5, 6.0, .2, F + .02); place(a, 'cache', 2.9, 4.4, -.4, F + .02); place(a, 'recycler', 4.6, .4, -.5); place(a, 'note', 1.6, 7.7, 0, F + .95)
# ---------- 17 Field clinic ----------
def site17(a):
    # steel container used as a dispensary, open towards the yard
    x0, x1, y0, y1, z = -5.6, -1.2, 4.6, 7.2, 2.6; a.box('steel', (4.5, 2.7, .16), (-3.4, 5.9, .10), tint=.6); solid(a, (4.5, 2.7, .4), (-3.4, 5.9, -.02))
    for p, q, holes in (((x0, y0), (x1, y0), [(1.4, 3.2, 0, 2.2)]), ((x1, y0), (x1, y1), []), ((x1, y1), (x0, y1), [(1.6, 2.8, 1.1, 1.8)]), ((x0, y1), (x0, y0), [])): corr_wall(a, p, q, holes)
    [beam(a, 'steel', (x, y, 0), (x, y, z + .1), .13, tint=.8) for x in (x0, x1) for y in (y0, y1)]; [beam(a, 'steel', p, q, .12, tint=.8) for p, q in (((x0, y0, z + .05), (x1, y0, z + .05)), ((x0, y1, z + .05), (x1, y1, z + .05)), ((x0, y0, z + .05), (x0, y1, z + .05)), ((x1, y0, z + .05), (x1, y1, z + .05)))]; corr(a, 4.4, 2.6, (-3.4, 5.9, z + .1), tint=(1.2, 1.25, 1.2), slot='enamel'); solid(a, (4.4, 2.6, .12), (-3.4, 5.9, z + .06))
    for s, u in ((-1, -4.2), (1, -2.4)): a.box('enamel', (.9, .05, 2.2), (u + s * .42, 4.22, 1.3), (0, 0, s * 1.2), tint=(1.15, 1.2, 1.15), bev=.01); solid(a, (.9, .08, 2.2), (u + s * .42, 4.22, 1.3), (0, 0, s * 1.2))
    # A laid board in the doorway: under the low lintel there is no room for the automatic step.
    a.box('planks', (1.55, 1.1, .05), (-3.3, 4.1, .06), (.185, 0, 0), tint=.75); solid(a, (1.6, 1.12, .12), (-3.3, 4.1, .025), (.185, 0, 0))
    [a.box('enamel', q, (-1.75, 4.52, 1.75), k=2, bev=0, tint=(.16, .62, .30)) for q in ((.62, .03, .2), (.2, .03, .62))]
    # container inside: counter, medicine shelves, note
    shelf(a, -4.3, 6.85, 0, 2.2, 2.0, ((-.8, 0, .32, 'enamel', (1.3, 1.3, 1.25)), (-.2, 0, .28, 'planks', .9), (.6, 0, .34, 'enamel', (.5, .8, .6)), (-.6, 1, .24, 'enamel', (1.2, .5, .35)), (.1, 1, .26, 'enamel', (1.3, 1.3, 1.25)), (.7, 1, .22, 'planks', 1.), (0, 2, .24, 'enamel', (.4, .6, .8)))); a.box('steel', (1.3, .55, .05), (-1.95, 6.75, .98), tint=1.1); [a.box('steel', (.05, .05, .8), (-1.95 + sx * .58, 6.75 + sy * .22, .58), k=1) for sx in (-1, 1) for sy in (-1, 1)]; solid(a, (1.3, .55, .85), (-1.95, 6.75, .58)); paper(a, -2.2, 6.68, 1.008, (0, 0, .15)); [a.cyl('glass', .035, .13, (-1.75 + i * .1, 6.8, 1.07), k=1, seg=10, tint=c) for i, c in enumerate(((1.6, 1., .4), (.6, 1.4, .8), (1.4, 1.4, 1.3)))]; lamp(a, -3.2, 5.9, 2.5)
    # ward tent on a steel frame, open at the front, one side torn
    tx, w, d, ty, h, r = 2.6, 4.6, 5.6, 5.6, 2.0, 1.2; X0, X1, Y0, Y1 = tx - w / 2, tx + w / 2, ty - d / 2, ty + d / 2
    for y in (Y0, ty, Y1): [beam(a, 'steel', (x, y, -.4), (x, y, h), .06, tint=.8, hit=True) for x in (X0, X1)]; [beam(a, 'steel', (x, y, h), (tx, y, h + r), .05, k=1, tint=.8) for x in (X0, X1)]
    [beam(a, 'steel', (x, Y0, z_), (x, Y1, z_), .05, k=1, tint=.8) for x, z_ in ((X0, h), (tx, h + r), (X1, h))]
    def sheet(P, nx, ny, tint, torn=None):
        nx, ny = max(1, nx >> a.lod), max(1, ny >> a.lod); t = bmesh.new(); g = [[t.verts.new(P(i / nx, j / ny)) for i in range(nx + 1)] for j in range(ny + 1)]
        for j in range(ny):
            for i in range(nx):
                if torn and torn((i + .5) / nx, (j + .5) / ny): continue
                t.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
        b = t.copy(); [f.normal_flip() for f in b.faces]; a._put('canvas', t, Matrix(), tint, ''); a._put('canvas', b, Matrix.Translation((0, 0, -.012)), tint, '')
    cloth = (.62, .70, .54); sag = lambda u, v: -.09 * math.sin(u * pi) * abs(math.sin(v * 2 * pi))
    for s in (-1, 1): sheet(lambda u, v, s=s: (tx + s * (w / 2 + .3) * u, Y0 - .15 + (d + .3) * v, h + r + .05 - (r + .16) * u + sag(u, v)), 12, 20, cloth); L = math.hypot(w / 2 + .3, r + .16); solid(a, (L, d + .3, .07), (tx + s * (w / 2 + .3) / 2, ty, h + r / 2), (0, s * math.atan2(r + .16, w / 2 + .3), 0))
    sheet(lambda u, v: (X1 + .04 + .04 * math.sin(v * 25), Y0 + d * v, .02 + (h - .04) * u), 8, 24, cloth); solid(a, (.08, d, h), (X1 + .04, ty, h / 2)); sheet(lambda u, v: (X0 - .04 - .04 * math.sin(v * 22), Y0 + d * v, .02 + (h - .04) * u), 8, 24, cloth, torn=lambda u, v: v < .45 and u < .8 + .2 * math.sin(v * 20)); solid(a, (.08, d * .55, h), (X0 - .04, ty + d * .225, h / 2)); sheet(lambda u, v: (X0 + w * u, Y1 + .03 * math.sin(u * 20), .02 + v * (h + r * (1 - abs(2 * u - 1)) - .02)), 16, 10, cloth); solid(a, (w, .08, h + r * .5), (tx, Y1, (h + r * .5) / 2))
    [a.box('enamel', q, (X1 + .10, 5.6, 1.25), k=2, bev=0, tint=(.16, .62, .30)) for q in ((.02, .8, .26), (.02, .26, .8))]; boards(a, 'planks', 16, 4.4, 5.4, .05, (tx, ty, .055), True, plane='XY', seed=12, tint=.8); solid(a, (4.4, 5.4, .3), (tx, ty, -.07))
    cot(a, X1 - .55, 4.2, 0, .08); cot(a, X1 - .55, 6.9, 0, .08, (.5, .5, .42)); cot(a, X0 + .55, 7.0, 0, .08); [a.tube('steel', [(X1 - 1.15, 5.6, .08), (X1 - 1.15, 5.6, 1.85)], .014, k=1, seg=6), a.box('glass', (.13, .04, .22), (X1 - 1.15, 5.55, 1.68), k=1, bev=.02, tint=1.4), a.cyl('steel', .2, .03, (X1 - 1.15, 5.6, .1), k=1, seg=12), a.tube('plastic', [(X1 - 1.15, 5.55, 1.57), (X1 - 1.1, 5.4, 1.1), (X1 - .8, 5.1, .7)], .006, k=0, seg=4)]; lamp(a, tx, 5.6, h + r - .15)
    # yard: van with the same sign, stretcher against the container, planter with herbs, sandbags
    van(a, 6.6, .4, 2.05, (1.25, 1.25, 1.2)); [a.tube('wood', [(-5.95, 5.0 + s * .28 + .3, .05), (-5.72, 5.0 + s * .28 + .3, 2.1)], .022, k=1, seg=8) for s in (-1, 1)]; a.box('canvas', (.03, .54, 1.7), (-5.82, 5.3, 1.1), (0, .11, 0), k=1, tint=(.42, .5, .36)); a.box('planks', (2.2, .8, .4), (-4.6, 2.2, .18), tint=.8); a.box('bark', (2.05, .66, .06), (-4.6, 2.2, .39), k=1, tint=.5); solid(a, (2.2, .8, .42), (-4.6, 2.2, .19)); leaves(a, [((-4.6 + a.r.uniform(-.95, .95), 2.2 + a.r.uniform(-.28, .28), .44 + a.r.random() * .28), (a.r.uniform(-.4, .4), a.r.uniform(-.4, .4), .8)) for _ in range(260)], .13); sandbags(a, -.4, 3.0, -.4, 5.0, 3); crate(a, -.6, 6.6, .7, .2); crate(a, -.55, 7.5, .65, -.1); drum(a, -6.3, 7.4, tint=(.5, .7, .9)); bush(a, -6.4, 3.8, .7, .6, 200); bush(a, 5.7, 8.0, .8, .7, 220)
    place(a, 'loot', -2.0, 5.5, .1, .2); place(a, 'cache', .9, 5.0, .3, .09); place(a, 'recycler', 2.2, -.6, -.5); place(a, 'note', -2.2, 6.5, 0, 1.02)
def corr_wall(a, p, q, holes):
    """Pale container wall: corrugated panels around the openings."""
    A, B = V((*p, 0)), V((*q, 0)); L = (B - A).length; D = (B - A) / L; yaw = math.atan2(D.y, D.x); z0, h = .18, 2.42; us = sorted({0., L, *[u for o in holes for u in o[:2]]})
    for u0, u1 in zip(us, us[1:]):
        parts = [(0., h)]
        for o in holes:
            if o[0] < (u0 + u1) / 2 < o[1]: parts = [c for v0, v1 in parts for c in ((v0, min(v1, o[2])), (max(v0, o[3]), v1)) if c[1] - c[0] > .03]
        for v0, v1 in parts: c = A + D * (u0 + u1) / 2 + V((0, 0, z0 + (v0 + v1) / 2)); corr(a, u1 - u0, v1 - v0, c, (pi / 2, 0, yaw), tint=(1.2, 1.25, 1.2), pitch=.26, amp=.03, slot='enamel'); solid(a, (u1 - u0, .08, v1 - v0), c, (0, 0, yaw))
# ---------- 18 Sunken fishing boat ----------
WEED = ((.20, .34, .16), (.26, .36, .12), (.16, .30, .20), (.34, .34, .14))
def site18(a):
    # heeled over on the sand, stern towards deep water; everything hangs on one tilted frame
    M = Matrix.Translation((0, 1.0, .02)) @ Euler((.05, .33, 0)).to_matrix().to_4x4(); e = M.to_3x3().to_euler(); P = lambda *v: M @ V(v)
    hull(a, M, 9.2, 3.1, 1.55, (.62, .74, .70), .55, gap=((.30, .52),)); q = [40, 20, 8][a.lod]
    for (s, x) in ((-1, -1.32), (1, 1.32)):
        for (v0, v1) in (((-4.4, 3.3),) if s < 0 else ((-4.4, -1.9), (.35, 3.3))): solid(a, (.16, v1 - v0, 1.5), P(x, (v0 + v1) / 2, .85), e)
    solid(a, (2.4, 7.6, .22), P(0, -.5, .16), e); solid(a, (2.4, .16, 1.4), P(0, -4.55, .85), e); solid(a, (1.5, 1.6, 1.5), P(0, 3.9, 1.0), e)
    # foredeck, wheelhouse without glass, mast that broke over the side
    [a.box('planks', (2.6 - i * .34, .26, .05), P(0, 2.2 + i * .3, 1.5 + i * .03), e, tint=a.r.uniform(.5, .8)) for i in range(7) if i != 3]; solid(a, (2.4, 1.9, .1), P(0, 3.0, 1.55), e)
    for sx in (-1, 1): [beam(a, 'wood', P(sx * .85, y, .3), P(sx * .8, y, 2.75), .12, tint=.6, hit=True) for y in (-3.6, -2.0)]; a.box('planks', (.05, 1.6, 1.0), P(sx * .86, -2.8, 1.35), e, tint=(.6, .72, .7)); solid(a, (.08, 1.6, 1.0), P(sx * .86, -2.8, 1.35), e)
    a.box('planks', (1.7, .05, 1.0), P(0, -3.62, 1.35), e, tint=(.6, .72, .7)); solid(a, (1.7, .08, 1.0), P(0, -3.62, 1.35), e); [a.box('planks', (.28, 2.1, .05), P(-.86 + i * .3, -2.8, 2.8), e, tint=a.r.uniform(.45, .75)) for i in range(7) if i != 4]; solid(a, (2.0, 2.1, .08), P(0, -2.8, 2.8), e)
    a.tube('wood', [P(0, 1.2, .3), P(.05, 1.2, 1.9)], .10, seg=12, tint=.6); p0, p1 = P(.1, 1.25, 1.9), V((4.6, 2.9, .22)); a.tube('wood', [p0, p1], .085, seg=12, tint=.6); d = p1 - p0; solid(a, (.16, .16, d.length), (p0 + p1) / 2, d.to_track_quat('Z', 'Y').to_euler()); [a.tube('canvas', [p0.lerp(p1, u), p0.lerp(p1, u) + V((.3, -1.4 - u, -.9 + u * .1))], .012, k=1, seg=5, tint=.5) for u in (.3, .6, .9)]
    # winch, spilled crates, planks and net on the sand, anchor
    a.cyl('rust', .2, .8, P(0, .4, .62), seg=16, rot=(e.x, e.y + pi / 2, e.z)); [a.box('rust', (.06, .5, .6), P(s * .44, .4, .5), e, k=1) for s in (-1, 1)]; crate(a, 2.6, -1.2, .7, .4, -.12); a.box('planks', (.7, .7, .66), (3.5, -.4, .18), (.5, .2, .3), tint=.6); solid(a, (.7, .7, .7), (3.5, -.4, .2), (.5, .2, .3)); [a.box('planks', (.2, 1.5 + .2 * (i % 3), .04), (2.2 + .5 * i, -2.4 + .35 * (i % 4), .04), (.05, .04, .5 + i * .9), tint=a.r.uniform(.45, .8)) for i in range(7)]
    A = V((-3.4, 3.2, .05)); a.tube('rust', [A + V((0, 0, .75)), A], .05, seg=8, tint=.8); a.tube('rust', [A + V((math.cos(b) * .5, 0, .5 - math.sin(b) * .5)) for b in (.1, .6, 1.1, 1.57, 2.04, 2.54, 3.04)], .05, k=1, seg=8, tint=.8); a.tube('rust', [A + V((0, -.4, .7)), A + V((0, .4, .7))], .035, k=1, seg=8); a.tube('canvas', [A + V((0, 0, .8)), V((-2.6, 3.4, .1)), V((-2.0, 3.9, .3)), P(-.9, 3.9, 1.6)], .025, k=1, seg=6, tint=.5)
    if a.lod < 2: n = [20, 9][a.lod]; [a.tube('canvas', [(-3.6 + 2.2 * i / n, -3.3, .05 + .05 * math.sin(i)), (-3.6 + 2.2 * (i + s * 2.4) / n, -1.4, .08)], .007, k=1, seg=4, tint=(.30, .42, .34)) for i in range(2, n) for s in (-1, 1)]
    [a.cyl('enamel', .09, .12, (-3.5 + i * .5, -1.35, .08), 'X', k=1, seg=10, tint=(1.2, .5, .25)) for i in range(5)]
    # weed on everything that faces up, kelp blades around the hull, stones
    leaves(a, [(P(a.r.uniform(-1.5, -1.2) if i % 2 else a.r.uniform(-1.1, 1.1), a.r.uniform(-4.2, 3.6), 1.62 if i % 2 else (.34 if a.r.random() < .5 else 1.62)), (0, 0, 1)) for i in range(420)], .16, WEED); leaves(a, [(P(a.r.uniform(-.9, .9), a.r.uniform(-3.7, -1.9), 2.86), (0, 0, 1)) for _ in range(160)], .15, WEED)
    for i in range([46, 20, 7][a.lod]):
        b = a.r.random() * 6.283; x, y = math.cos(b) * a.r.uniform(1.9, 3.4), 1 + math.sin(b) * a.r.uniform(4.6, 5.6); h = a.r.uniform(.6, 1.5); t = bmesh.new(); L, R = [], []; w = a.r.uniform(.04, .08) * [1, 1.6, 3][a.lod]; ph = a.r.random() * 6
        for j in range(6): v = j / 5; q0 = V((x + math.sin(v * 3 + ph) * .14 * v, y + v * .25, h * v - .05)); L.append(t.verts.new(q0 + V((-w * (1.05 - v), 0, 0)))); R.append(t.verts.new(q0 + V((w * (1.05 - v), .03, 0))))
        for j in range(5): t.faces.new((L[j], R[j], R[j + 1], L[j + 1]))
        u = t.copy(); [f.normal_flip() for f in u.faces]; a._put('canvas', t, Matrix(), WEED[i % 4], ''); a._put('canvas', u, Matrix(), WEED[i % 4], '')
    rocks(a, -3.0, -3.8, 5, .9, .5, tint=.55, high=.0); rocks(a, 3.4, 4.6, 4, .7, .45, tint=.55, high=.0)
    place(a, 'loot', 2.5, .4, .5); place(a, 'cache', -2.7, .4, 1.57)

exec(compile(('KINDS = [int(k)' + tail).replace('range(8)', 'range(15, 19)'), 'build_sites_tail', 'exec'))
