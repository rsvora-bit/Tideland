# Tideland landscape (v0.19): small natural details and coast pieces. Original, procedural.
# blender -b --factory-startup -P tools/world-art/build_details.py -- <outDir> <group>[,<group>]     groups: details_forest details_meadow details_stone details_shore coastal_b
# Nodes "<asset>__lod<k>__<slot>"; slots: plain (COLOR_0 is the surface colour), moss, drift (UV wood), rock (triplanar, same COLOR_0 meaning as build_rocks.py).
# COLOR_0 for plain/moss/drift: rgb linear colour or tint, a = 1 rigid .. 0 free to sway.
import bpy, bmesh, sys, math, random, os, json
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'build_rocks.py')).read(); exec(compile(src[:src.index('os.makedirs(OUT')], 'build_rocks.py', 'exec'))  # chunk, pile, place, emit, REPORT
tau = math.tau; R = random.Random(5)
class Asset:
    def __init__(s, name, seed): s.name, s.r, s.p = name, random.Random(seed), {}
    def bm(s, slot):
        if slot not in s.p: b = s.p[slot] = bmesh.new(); b.loops.layers.uv.new('UV'); b.verts.layers.float_color.new('Col')
        return s.p[slot]
    def add(s, slot, vs, fs, cols, uvs=None):
        b = s.bm(slot); c = b.verts.layers.float_color['Col']; u = b.loops.layers.uv['UV']; k = [b.verts.new(v) for v in vs]
        for v, q in zip(k, cols): v[c] = q if len(q) == 4 else (*q, 1)
        for f in fs:
            try: g = b.faces.new([k[i] for i in f])
            except ValueError: continue
            g.smooth = True
            if uvs:
                for l, i in zip(g.loops, f): l[u].uv = uvs[i]
        return k
    def tube(s, slot, pts, rad, col, n=8, noisy=0., uvs=1., cap=True, sway=None):
        vs, cs, fs, us = [], [], [], []; L = 0; up = Vector((.13, .2, 1)).normalized(); off = Vector((s.r.random() * 50, 0, 0))
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(up if abs(d.dot(up)) < .95 else Vector((1, 0, 0))).normalized(); b = d.cross(a); L += (p - pts[i - 1]).length if i else 0
            for k in range(n + 1):
                t = k / n * tau; q = a * math.cos(t) + b * math.sin(t); rr = rad[i] * (1 + noisy * (noise.noise((p + q * rad[i]) * 9 + off) + .6 * math.sin(t * 3 + i * .3) * .5)); vs.append(p + q * rr); f = i / (len(pts) - 1); c = col(f) if callable(col) else col; cs.append((*c[:3], 1 if sway is None else 1 - sway * f)); us.append((k / n * max(1, round(rad[0] * tau / uvs)), L / uvs))
            if i:
                for k in range(n): o = (i - 1) * (n + 1) + k; fs.append((o, o + 1, o + n + 2, o + n + 1))
        if cap:
            for e in (0, len(pts) - 1): m = len(vs); vs.append(pts[e]); cs.append(cs[e * (n + 1)]); us.append((.5, .5)); fs += [((e * (n + 1) + k + (1 if e else 0)), e * (n + 1) + k + (0 if e else 1), m)[::-1 if False else 1] for k in range(n)]
        s.add(slot, vs, fs, cs, us)
    def blob(s, slot, size, at, col, sub=3, noi=.15, f=2., flat=None, yaw=0., rx=0., var=.2):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); o = Vector((s.r.random() * 40, s.r.random() * 40, 0)); M = place(*at, yaw, rx); vs, cs = [], []
        for v in b.verts:
            n = noise.fractal(v.co * f + o, .6, 2., 4); p = v.co * (1 + n * noi); p = Vector((p.x * size[0], p.y * size[1], p.z * size[2]))
            if flat is not None: p.z = max(p.z, flat)
            vs.append(M @ p); k = 1 + var * n + .12 * v.co.z; cs.append((col[0] * k, col[1] * k, col[2] * k, 1))
        s.add(slot, vs, [[v.index for v in fc.verts] for fc in b.faces], cs, [(v.x * 1., v.y * 1.) for v in vs]); b.free()
    def leaf(s, at, yaw, L, W, col, lift, curl, lobed=False, sway=0):
        n = 6; M = place(*at, yaw, s.r.uniform(-.5, .5)); vs, cs, fs = [], [], []
        for i in range(n + 1):
            t = i / n; w = W * .5 * math.sin(min(1, t * 1.02 + .02) * math.pi) ** .7 * (1 - t * .25) * ((.72 + .28 * (i % 2)) if lobed else 1); z = lift * math.sin(t * math.pi) + curl * (t - .5) ** 2
            for q in (-1, 0, 1): vs.append(M @ Vector((q * w, (t - .5) * L, z + abs(q) * curl * .35))); k = 1.18 if q == 0 else s.r.uniform(.8, 1.05); cs.append((col[0] * k, col[1] * k, col[2] * k, 1 - sway))
            if i: o = i * 3; fs += [(o - 3, o - 2, o + 1, o), (o - 2, o - 1, o + 2, o + 1)]
        s.add('plain', vs, fs, cs)
    def done(s, ratios=(1, .4, .12), boxes=()):
        info = REPORT[s.name] = {'tris': []}; allv = []
        for lod, q in enumerate(ratios):
            n = 0
            for slot, b in s.p.items():
                me = bpy.data.meshes.new('t'); b.to_mesh(me); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
                if q < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = q
                out = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); out.color_attributes.active_color_name = 'Col'; out.color_attributes.render_color_index = 0; out.materials.clear(); out.materials.append(bpy.data.materials.get(slot) or bpy.data.materials.new(slot)); out.name = f'{s.name}__lod{lod}__{slot}'
                bpy.context.scene.collection.objects.link(bpy.data.objects.new(out.name, out)); n += sum(len(p.vertices) - 2 for p in out.polygons)
                if lod == 0: allv += [v.co.copy() for v in out.vertices]
            info['tris'].append(n)
        lo = [min(v[i] for v in allv) for i in range(3)]; hi = [max(v[i] for v in allv) for i in range(3)]; info['size'] = [round(hi[i] - lo[i], 3) for i in (0, 2, 1)]; info['contact'] = [[round(x, 2), 0, round(-y, 2)] for x, y in ((lo[0], lo[1]), (hi[0], lo[1]), (hi[0], hi[1]), (lo[0], hi[1]))]; info['collision'] = list(boxes)
LEAVES = [(.20, .105, .045), (.27, .16, .07), (.13, .07, .035), (.32, .21, .09), (.22, .09, .03), (.17, .13, .06)]
def details_forest():
    for i in range(2):
        a = Asset('moss_clump_' + 'ab'[i], 10 + i)
        for k in range(5 + i * 2): s = a.r.uniform(.10, .24); a.blob('moss', (s * 1.3, s, s * a.r.uniform(.42, .7)), (a.r.gauss(0, .2), a.r.gauss(0, .17), -.01), (1, 1, 1), sub=3, noi=.32, f=3.2, flat=-.02, var=.5)
        a.done()
    for i in range(2):
        a = Asset('leaf_pile_' + 'ab'[i], 20 + i)
        for k in range(34 + i * 12): d = abs(a.r.gauss(0, .26)); t = a.r.random() * tau; L = a.r.uniform(.055, .10); a.leaf((math.cos(t) * d * 1.2, math.sin(t) * d, .012 + max(0, .07 - d * .16) * a.r.random() + .004), a.r.random() * tau, L, L * .55, a.r.choice(LEAVES), a.r.uniform(.004, .02), a.r.uniform(-.1, .5) * L, a.r.random() < .4)
        a.done((1, .55, .25))
    for i in range(3):
        a = Asset('twigs_' + 'abc'[i], 30 + i)
        for k in range(5 + i):
            L = a.r.uniform(.25, .85); t = a.r.random() * tau; p = Vector((a.r.gauss(0, .16), a.r.gauss(0, .16), .012 + k * .006)); d = Vector((math.cos(t), math.sin(t), a.r.uniform(-.02, .05))); pts = [p + d * (L * (j / 6 - .5)) + Vector((a.r.gauss(0, .012), a.r.gauss(0, .012), abs(a.r.gauss(0, .006)))) for j in range(7)]; w = a.r.uniform(.006, .014); c = a.r.choice([(.14, .10, .065), (.20, .15, .10), (.11, .085, .06)])
            a.tube('plain', pts, [w * (1 - j / 6 * .65) for j in range(7)], c, n=5, noisy=.25)
            if L > .45: q = pts[3]; e = Vector((math.cos(t + .8), math.sin(t + .8), .12)); a.tube('plain', [q + e * (L * .28 * j / 3) for j in range(4)], [w * .6 * (1 - j / 3 * .6) for j in range(4)], c, n=4)
        a.done((1, .6, .3))
    a = Asset('cones_a', 40)
    for k in range(5):
        c = Vector((a.r.gauss(0, .15), a.r.gauss(0, .13), .026)); yaw = a.r.random() * tau; M = Matrix.Translation(c) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(math.pi / 2 + a.r.uniform(-.15, .15), 4, 'X'); L = a.r.uniform(.07, .10)
        for ring in range(8):
            z = (ring / 7 - .5) * L; rr = .026 * math.sin((ring + 1) / 9 * math.pi) ** .7
            for q in range(7):
                t = q / 7 * tau + ring * .45; o = Vector((math.cos(t), math.sin(t), 0)); s = Vector((-math.sin(t), math.cos(t), 0)); b = o * rr * .45 + Vector((0, 0, z)); e = o * rr * 1.2 + Vector((0, 0, z + L * .09)); w = rr * .52; cc = a.r.uniform(.8, 1.2); a.add('plain', [M @ (b - s * w * .5), M @ (b + s * w * .5), M @ (e + s * w), M @ (e - s * w), M @ (e * 1.02 - Vector((0, 0, L * .05)))], [(0, 1, 2, 3), (3, 2, 4)], [(.05, .03, .02)] * 2 + [(.20 * cc, .125 * cc, .07 * cc)] * 2 + [(.12, .075, .045)])
    a.done((1, .5, .2))
    for i, (cap, under, stem, n, hh) in enumerate([((.16, .065, .025), (.52, .44, .26), (.60, .52, .38), 4, .10), ((.62, .33, .05), (.55, .30, .06), (.62, .40, .12), 8, .055)]):
        a = Asset('mushroom_' + 'ab'[i], 50 + i)
        for k in range(n):
            x, y = a.r.gauss(0, .10), a.r.gauss(0, .09); h = hh * a.r.uniform(.6, 1.15); w = h * (.62 if i == 0 else .75); lean = Vector((a.r.uniform(-.15, .15), a.r.uniform(-.15, .15), 1)); base = Vector((x, y, -.01)); a.tube('plain', [base + lean * h * t for t in (0, .35, .7, 1)], [w * .36, w * .30, w * .24, w * .25] if i == 0 else [w * .13, w * .14, w * .2, w * .42], stem, n=9); top = base + lean * h; prof = [(1, -.10), (.98, .08), (.82, .32), (.5, .50), (0, .56)] if i == 0 else [(.6, .0), (1, .28), (.86, .30), (.45, .14), (0, .04)]; N = 12; vs, cs, fs = [], [], []
            for j, (rr, z) in enumerate(prof):
                for q in range(N): t = q / N * tau; wob = 1 + (.10 * math.sin(t * 3 + k) if i else .03 * math.sin(t * 2 + k)); vs.append(top + Vector((math.cos(t) * rr * w * wob, math.sin(t) * rr * w * wob, z * w))); s = .7 + .4 * j / 4; cs.append(tuple(v * s for v in cap))
                if j: fs += [((j - 1) * N + q, (j - 1) * N + (q + 1) % N, j * N + (q + 1) % N, j * N + q) for q in range(N)]
            m = len(vs); vs.append(top + Vector((0, 0, -.04 * w))); cs.append(under); fs += [((q + 1) % N, q, m) for q in range(N)]; a.add('plain', vs, fs, cs)
        a.done((1, .45, .18))
def flower(a, x, y, h, petals, pc, cc, size, cup, heads=1, leafcol=(.10, .17, .05)):
    lean = Vector((a.r.uniform(-.25, .25), a.r.uniform(-.25, .25), 1)); b = Vector((x, y, -.01)); pts = [b + Vector((lean.x * h * t * t, lean.y * h * t * t, h * t)) for t in (0, .3, .6, 1)]; a.tube('plain', pts, [.0035, .003, .0025, .002], leafcol, n=4, cap=False, sway=.9)
    for k in range(3): t = a.r.random() * tau; a.leaf((x + math.cos(t) * .03, y + math.sin(t) * .03, .015 + k * h * .15), t - math.pi / 2, min(.075, h * .45), min(.075, h * .45) * .2, leafcol, .012, .02, sway=.2 + k * .1)
    for hd in range(heads):
        top = pts[-1] - Vector((0, 0, hd * h * .13)) + (Vector((a.r.uniform(-.02, .02), a.r.uniform(-.02, .02), 0)) if hd else Vector()); ax = (lean + Vector((a.r.uniform(-.4, .4), a.r.uniform(-.4, .4), 0))).normalized(); q0 = Z.rotation_difference(ax)
        for p in range(petals):
            t = p / petals * tau + hd; o = q0 @ Vector((math.cos(t), math.sin(t), cup)); s = q0 @ Vector((-math.sin(t), math.cos(t), 0)); w = size * 2.4 / petals; k = a.r.uniform(.85, 1.1); a.add('plain', [top, top + o * size * .55 - s * w * .8, top + o * size + (q0 @ Vector((0, 0, cup * size * .3))), top + o * size * .55 + s * w * .8], [(0, 1, 2, 3)], [(*[v * .75 for v in pc], .1)] + [(*[v * k for v in pc], .1)] * 3)
        n = 6; vs = [top + (q0 @ Vector((math.cos(k / n * tau) * size * .26, math.sin(k / n * tau) * size * .26, .002))) for k in range(n)] + [top + (q0 @ Vector((0, 0, size * .2)))]; a.add('plain', vs, [(k, (k + 1) % n, n) for k in range(n)], [(*[v * .8 for v in cc], .1)] * n + [(*cc, .1)])
def details_meadow():
    for name, seed, n, h, pet, pc, cc, sz, cup, hd in [('flower_daisy', 60, 7, .24, 13, (.80, .80, .74), (.72, .45, .04), .020, .12, 1), ('flower_bell', 61, 6, .34, 5, (.20, .19, .55), (.55, .55, .35), .017, 1.1, 4), ('flower_hawkbit', 62, 8, .20, 11, (.80, .53, .04), (.62, .34, .02), .017, .3, 1), ('flower_thrift', 63, 9, .15, 7, (.62, .25, .38), (.50, .18, .26), .017, .7, 2), ('flower_gentian', 64, 7, .08, 5, (.05, .11, .52), (.55, .6, .6), .020, .55, 1), ('flower_poppy', 65, 4, .36, 4, (.62, .075, .03), (.03, .03, .025), .034, .45, 1)]:
        a = Asset(name, seed); [flower(a, a.r.gauss(0, .13), a.r.gauss(0, .13), h * a.r.uniform(.7, 1.15), pet, pc, cc, sz * a.r.uniform(.85, 1.15), cup, hd) for _ in range(n)]; a.done((1, .5, .22))
    a = Asset('alpine_cushion', 70); a.blob('moss', (.20, .17, .09), (0, 0, -.01), (.9, 1., .85), sub=3, noi=.12, f=4, flat=-.02)
    for k in range(46): t = a.r.random() * tau; e = math.acos(a.r.uniform(.25, 1)); d = Vector((math.sin(e) * math.cos(t), math.sin(e) * math.sin(t), math.cos(e))); p = Vector((d.x * .205, d.y * .175, d.z * .095)); q0 = Z.rotation_difference(d); a.add('plain', [p + (q0 @ Vector((math.cos(j / 5 * tau) * .009, math.sin(j / 5 * tau) * .009, .004))) for j in range(5)], [tuple(range(5))], [(.70, .34, .46)] * 5)
    a.done((1, .4, .15))
def details_stone():
    for i, (n, lo, hi, sp) in enumerate([(9, .03, .10, .22), (14, .025, .075, .34), (6, .06, .17, .26)]):
        r = random.Random(80 + i); emit('stones_' + 'abc'[i], {'rock': pile([((lambda s: ((s * r.uniform(1., 1.5), s, s * .72), 500 + k + i * 30, place(r.gauss(0, sp), r.gauss(0, sp * .85), s * .22, r.random() * 6, r.uniform(-.3, .3)), dict(sub=2, cuts=6)))(r.uniform(lo, hi))) for k in range(n)])}, [[620, 260, 80], [760, 300, 90], [520, 220, 70]][i], moss=.35); REPORT['stones_' + 'abc'[i]]['collision'] = []
    for i in range(2):
        r = random.Random(90 + i); emit('pebbles_' + 'ab'[i], {'rock': pile([((lambda s: ((s * r.uniform(1.1, 1.6), s, s * .5), 560 + k + i * 40, place(r.gauss(0, .3), r.gauss(0, .24), s * .12, r.random() * 6), dict(sub=2, cuts=0, rough=.01, crack=0, box=.1)))(r.uniform(.02, .075))) for k in range(24)])}, [900, 380, 110], moss=0); REPORT['pebbles_' + 'ab'[i]]['collision'] = []
def details_shore():
    W = [(1.25, 1.2, 1.1), (1.05, 1.02, .96), (.85, .84, .82)]
    for i, (L, w, root) in enumerate([(3.6, .17, True), (2.1, .085, False), (4.6, .13, False)]):
        a = Asset('driftwood_' + 'abc'[i], 100 + i); n = 18; bend = [.42, -.8, .22][i]; ph = a.r.random() * 6
        pts = [Vector(((j / n - .5) * L, (bend * (j / n - .5) ** 2 + .035 * math.sin(j * .8 + ph) + .02 * math.sin(j * 1.9)) * L * .8, w * .55 + (max(0, j / n - .55) ** 2 * L * .22 if i != 1 else abs(j / n - .5) ** 2 * L * .3))) for j in range(n + 1)]; rad = [w * (1 - .52 * (j / n) ** 1.3) * (1 + .13 * math.sin(j * 1.7 + ph) * math.sin(j * .6)) for j in range(n + 1)]; rad[-1] *= .72; a.tube('drift', pts, rad, lambda f: tuple(v * (.82 + .3 * abs(math.sin(f * 9 + ph))) for v in W[i % 3]), n=12, noisy=.34, uvs=.6)
        for k in range(3 + i):
            j = 5 + k * 3 + a.r.randint(0, 2); j = min(j, n - 2); t = a.r.choice((-1, 1)) * a.r.uniform(.5, 1.25); d = Vector((.75, math.sin(t), max(.12, math.cos(t)) * .7)).normalized(); l = a.r.uniform(.22, .8) * (L / 3.6) ** .5; q = pts[j]; e = Vector((a.r.gauss(0, .2), a.r.gauss(0, .2), .18)); a.tube('drift', [q + d * l * m / 6 + e * l * (m / 6) ** 2 for m in range(7)], [rad[j] * .5 * (1 - m / 6 * .62) for m in range(7)], W[1], n=7, noisy=.25, uvs=.6)
        if root:
            for k in range(9): t = k / 9 * tau; d = Vector((-.45 - a.r.random() * .5, math.cos(t), math.sin(t))).normalized(); l = a.r.uniform(.3, .62); p = [pts[0] + d * l * m / 5 + Vector((0, 0, -.02 * m if d.z > 0 else .01 * m)) for m in range(6)]; [setattr(v, 'z', max(v.z, .015)) for v in p]; a.tube('drift', p, [w * .52 * (1 - m / 5 * .8) for m in range(6)], W[2], n=7, noisy=.25, uvs=.6)
        a.done((1, .4, .13), [{'c': [0, round(w * .7, 3), 0], 'h': [round(L * .46, 3), round(w * .7, 3), round(w * 1.1 + abs(bend) * .1, 3)], 'yaw': 0}] if i != 1 else [])
    for i in range(2):
        a = Asset('kelp_' + 'ab'[i], 110 + i)
        for k in range(13 + i * 6):
            t = a.r.random() * tau; L = a.r.uniform(.3, .85); w = a.r.uniform(.012, .035); p = Vector((a.r.gauss(0, .16), a.r.gauss(0, .10), 0)); c = a.r.choice([(.075, .060, .022), (.11, .085, .03), (.05, .055, .025), (.14, .095, .035)]); vs, cs, fs = [], [], []; n = 9; z0 = .010 + .004 * k * a.r.random()
            for j in range(n + 1):
                t += a.r.gauss(0, .28); p = p + Vector((math.cos(t), math.sin(t), 0)) * L / n; s = Vector((-math.sin(t), math.cos(t), 0)); ww = w * math.sin((j + .6) / (n + 1) * math.pi) ** .5 * (1 + .35 * math.sin(j * 2.1)); z = z0 + .012 * abs(math.sin(j * 1.3 + k)); vs += [p - s * ww + Vector((0, 0, z * .4)), p + Vector((0, 0, z)), p + s * ww + Vector((0, 0, z * .5))]; q = a.r.uniform(.8, 1.25); cs += [tuple(v * q for v in c), tuple(v * q * 1.35 for v in c), tuple(v * q for v in c)]
                if j: o = j * 3; fs += [(o - 3, o - 2, o + 1, o), (o - 2, o - 1, o + 2, o + 1)]
            a.add('plain', vs, fs, cs)
        for k in range(7): a.blob('plain', (.012, .012, .010), (a.r.gauss(0, .2), a.r.gauss(0, .14), .012), (.12, .10, .035), sub=1, noi=.05)
        a.done((1, .5, .22))
    a = Asset('shells_a', 120)
    for k in range(9):
        s = a.r.uniform(.018, .038); M = place(a.r.gauss(0, .2), a.r.gauss(0, .16), .003, a.r.random() * tau, a.r.uniform(-.25, .25)); col = a.r.choice([(.62, .52, .42), (.70, .66, .58), (.50, .33, .26), (.35, .35, .38)]); N = 12; vs, cs, fs = [], [], []
        for j in range(5):
            f = j / 4
            for q in range(N + 1): t = (q / N - .5) * 2.5; rr = s * f * (1 + .07 * (q % 2) * f); vs.append(M @ Vector((math.sin(t) * rr, math.cos(t) * rr, s * .55 * math.sin(f * math.pi * .62) * (1 - .25 * f) + .001))); g = (.8 + .3 * (q % 2)) * (.8 + .25 * (j % 2)); cs.append(tuple(v * g for v in col))
            if j: o = j * (N + 1); fs += [(o - N - 1 + q, o - N + q, o + q + 1, o + q) for q in range(N)]
        a.add('plain', vs, fs, cs)
    a.done((1, .4, .15))
def coastal_b():
    emit('cliff_face_b', {'rock': pile([((2.2, 1.7, 2.2 + 1.5 * abs(math.sin(k * 1.35))), 610 + k, place((k - 1.5) * 2.9, .5 * math.sin(k * 2.7), 1.5, .3 * k, -.07), dict(cuts=19, strata=.55, keep=(.55, .88))) for k in range(4)] + [((1.5, 1.1, .5), 620 + k, place((k - 1) * 2.8, -2. - .3 * k % 2, .2, k * 1.1), dict(strata=.22, cuts=9)) for k in range(3)])}, [6200, 1750, 340], 4)
    emit('cliff_face_c', {'rock': pile([((3.1, 2.0, .62), 630 + k, place(k * .28 * (-1) ** k, k * .30, .35 + k * .92, k * .13, .03), dict(cuts=10, strata=.26, box=.45, crack=.08)) for k in range(5)] + [((.8, .7, .55), 640 + k, place(math.cos(k * 1.9) * 3., -1.7 - .5 * (k % 2), .18, k), {}) for k in range(4)])}, [6000, 1700, 330], 2)
    emit('sea_stack_b', {'rock': pile([((1.4, 1.3, 2.4), 650, place(0, 0, 1.4, .4, .08), dict(cuts=15, strata=.4)), ((1.15, 1.0, 1.5), 651, place(.2, .1, 3.6, .9, -.06), dict(cuts=13, strata=.35)), ((1.0, 1.0, 1.3), 652, place(2.1, .6, .5, 1.3), dict(cuts=12, strata=.3)), ((1.6, 1.3, .5), 653, place(-1.2, -.6, .15, .2), dict(strata=.2))])}, [4400, 1250, 250], 1)
    emit('reef_a', {'rock': pile([((1.3 - .12 * k, .95, .5 + .12 * math.sin(k * 3)), 660 + k, place(math.cos(k * 2.4) * (.5 + k * .42), math.sin(k * 2.4) * (.4 + k * .36), .12, k * .8, .12), dict(cuts=11, strata=.2, crack=.15)) for k in range(6)])}, [3200, 900, 180], 2)
os.makedirs(OUT, exist_ok=True)
for g in GROUPS:
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear(); globals()[g]()
    p = os.path.join(OUT, f'{g}.glb'); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=g == 'details_shore', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    json.dump(REPORT, open(os.path.join(OUT, f'{g}.json'), 'w'), indent=1); print('DETAIL', g, {k: (v['tris'], v['size']) for k, v in REPORT.items()}, os.path.getsize(p), flush=True)
