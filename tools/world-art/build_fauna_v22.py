# Tideland world art (v0.22, Fauna 2.0): the seven land animals again with better proportions, coats and real tufts of fur, and polar bear, horse, crocodile, chicken, viper and shark.
# Original, procedural sculpt + rig + clips; no external sources. blender -b --factory-startup -P tools/world-art/build_fauna_v22.py -- <outDir> <species>[,<species>]
# Builds on build_animals_v5.py (which builds on build_animals.py); both are only read. Facing Blender +Y (glTF -Z), feet on z = 0; the shark lies with its middle at z = 0.
# Authored about one metre long and scaled by SPECIES.scale of src/combat/fauna/species.ts. New clips: warn (threat before an attack), swim (crocodile).
import os, sys
HERE22 = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE22, 'build_animals_v5.py')).read().split("for sp in argv[1].split(','):")[0].replace("SP.update({", "KIN.update({'polarBear': 'islandWolf', 'horse': 'islandDeer', 'crocodile': 'islandWolf'})\nSP.update({", 1), 'build_animals_v5', 'exec'))
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
s_, c_ = math.sin, math.cos; tau = math.tau

# ------------------------------------------------------------------ bodies
def widen(sp, part, w=1., h=1., only=None): SP[sp][part] = [(*r[:-2], r[-2] * w, r[-1] * h) if only is None or i in only else r for i, r in enumerate(SP[sp][part])]
SP['islandDeer']['neck'] = [((0, .25, 1.0), .128, .205), ((0, .385, 1.105), .110, .172), ((0, .49, 1.235), .092, .136), ((0, .565, 1.365), .076, .102)]
SP['islandDeer']['head'] = [((0, .53, 1.395), .066, .066), ((0, .60, 1.42), .080, .078), ((0, .685, 1.395), .064, .066), ((0, .775, 1.35), .046, .048), ((0, .855, 1.315), .038, .037), ((0, .885, 1.305), .030, .029)]
SP['islandDeer']['jaw'] = [((0, .635, 1.343), .045, .030), ((0, .755, 1.302), .031, .021), ((0, .84, 1.282), .022, .013)]
SP['islandDeer'].update(ear=((.056, .55, 1.475), (.172, .505, 1.545), .046), eye=(.066, .675, 1.415, .0150), fr=[.100, .056, .030, .024, .029], hr=[.148, .074, .031, .024, .029])
widen('islandWolf', 'neck', 1.12, 1.12); widen('islandWolf', 'head', 1.12, 1.08); widen('islandWolf', 'torso', 1.05, 1.04); SP['islandWolf'].update(fr=[.100, .062, .042, .036, .052], hr=[.142, .080, .038, .034, .050], tail=[((0, -.46, .775), .050), ((0, -.58, .69), .074), ((0, -.68, .55), .086), ((0, -.72, .37), .030)])
widen('coastalBoar', 'head', 1.10, 1.06, (2, 3, 4)); widen('islandFox', 'neck', 1.06, 1.06); widen('islandFox', 'head', 1.08, 1.05)
B = SP['brownBear']; B['torso'] = [(-.53, .60, .09, .11), (-.47, .625, .195, .215), (-.32, .645, .262, .275), (-.14, .635, .268, .282), (.04, .645, .265, .285), (.20, .70, .255, .305), (.33, .705, .228, .292), (.43, .67, .175, .235), (.51, .64, .10, .14)]
B.update(neck=[((0, .26, .72), .20, .24), ((0, .39, .715), .188, .222), ((0, .485, .71), .168, .19), ((0, .55, .71), .148, .160)], head=[((0, .49, .725), .150, .145), ((0, .585, .735), .170, .156), ((0, .665, .705), .132, .120), ((0, .725, .672), .080, .076), ((0, .79, .650), .066, .060), ((0, .828, .643), .046, .043)], jaw=[((0, .60, .640), .086, .046), ((0, .71, .610), .054, .031), ((0, .785, .600), .035, .020)],
   fr=[.165, .112, .084, .072, .088], hr=[.210, .132, .082, .070, .086], ear=((.120, .545, .845), (.150, .530, .915), .058), eye=(.082, .688, .752, .0100))
SP['polarBear'] = {**B, 'torso': [(-.54, .62, .09, .11), (-.48, .64, .195, .215), (-.32, .655, .255, .270), (-.14, .645, .260, .275), (.06, .635, .250, .270), (.22, .645, .232, .268), (.35, .655, .200, .245), (.46, .66, .150, .195), (.54, .665, .09, .13)],
   'neck': [((0, .30, .68), .175, .215), ((0, .46, .705), .150, .178), ((0, .59, .735), .128, .146), ((0, .68, .75), .114, .124)], 'head': [((0, .63, .765), .110, .108), ((0, .71, .775), .124, .115), ((0, .79, .750), .102, .093), ((0, .855, .722), .070, .066), ((0, .925, .700), .058, .052), ((0, .965, .693), .041, .038)], 'jaw': [((0, .73, .695), .066, .038), ((0, .84, .664), .046, .027), ((0, .92, .652), .031, .018)], 'ear': ((.092, .675, .855), (.116, .660, .905), .040), 'eye': (.066, .810, .782, .0095)}
SP['horse'] = dict(torso=[(-.57, .93, .06, .08), (-.51, .935, .140, .160), (-.37, .925, .182, .202), (-.16, .885, .186, .208), (.06, .872, .186, .216), (.24, .90, .176, .230), (.38, .925, .148, .205), (.47, .945, .085, .13)],
   neck=[((0, .27, .955), .120, .225), ((0, .415, 1.085), .098, .185), ((0, .525, 1.225), .080, .145), ((0, .595, 1.335), .068, .112)], head=[((0, .55, 1.375), .062, .074), ((0, .625, 1.385), .080, .100), ((0, .705, 1.315), .068, .086), ((0, .785, 1.220), .050, .062), ((0, .848, 1.140), .050, .053), ((0, .874, 1.105), .040, .038)], jaw=[((0, .645, 1.275), .050, .046), ((0, .752, 1.160), .036, .030), ((0, .828, 1.085), .028, .021)],
   F=[(.115, .30, .87), (.128, .235, .66), (.114, .265, .385), (.114, .250, .105), (.114, .285, .030)], H=[(.125, -.40, .90), (.148, -.255, .66), (.122, -.50, .425), (.117, -.455, .105), (.117, -.415, .030)], fr=[.112, .068, .039, .031, .041], hr=[.168, .094, .041, .032, .041], tail=[((0, -.53, 1.00), .042), ((0, -.60, .95), .038), ((0, -.635, .84), .028), ((0, -.645, .72), .012)], ear=((.044, .568, 1.462), (.060, .572, 1.572), .034), eye=(.072, .668, 1.372, .0155), vox=.0125)
SP['crocodile'] = dict(torso=[(-.56, .20, .075, .075), (-.48, .205, .135, .100), (-.30, .21, .195, .122), (-.08, .21, .215, .126), (.14, .21, .205, .124), (.32, .215, .170, .112), (.44, .22, .140, .098), (.50, .225, .10, .078)],
   neck=[((0, .36, .22), .145, .102), ((0, .46, .225), .135, .094), ((0, .54, .23), .128, .086), ((0, .60, .232), .122, .078)], head=[((0, .56, .238), .115, .072), ((0, .66, .248), .124, .074), ((0, .76, .236), .100, .052), ((0, .88, .222), .070, .035), ((0, 1.02, .214), .060, .030), ((0, 1.13, .217), .062, .032)], jaw=[((0, .60, .166), .100, .040), ((0, .78, .138), .078, .024), ((0, .96, .141), .054, .019), ((0, 1.11, .146), .050, .016)],
   F=[(.17, .28, .21), (.262, .235, .160), (.285, .285, .085), (.290, .275, .040), (.297, .345, .015)], H=[(.17, -.36, .21), (.272, -.300, .165), (.295, -.390, .090), (.297, -.375, .042), (.303, -.295, .015)], fr=[.080, .056, .040, .034, .046], hr=[.098, .066, .042, .036, .050], tail=[((0, -.50, .205), .125), ((0, -.86, .175), .092), ((0, -1.22, .120), .060), ((0, -1.58, .058), .014)], ear=((.070, .640, .295), (.072, .610, .318), .026), eye=(.066, .672, .322, .0150), vox=.0125)
GAIT.update(polarBear=GAIT['brownBear'], horse=dict(ws=.66, wT=1.15, wl=.095, rs=1.62, rT=.54, rl=.25, flex=.10), crocodile=dict(ws=.24, wT=1.25, wl=.035, rs=.40, rT=.46, rl=.05, flex=.05)); TROT.update(polarBear=TROT['brownBear'], horse=(1.0, .56, .15), crocodile=(.32, .56, .045)); DOWN.update(polarBear=DOWN['brownBear'], horse=(-1.02, -.62, .42), crocodile=(-.10, -.04, .06)); IRIS.update(polarBear=(.10, .06, .04), horse=(.13, .07, .03), crocodile=(.62, .52, .10))
SLOT = {'crocodile': 'hide__skin'}

# ------------------------------------------------------------------ coats: broad shading of the animal instead of spots
src_n1 = lambda p, f: noise.fractal(p * f, .7, 2, 3) * .20 + .5
def calm(fn):
    """The older coats mix two colours by strong noise, which reads as spots. The same coat with a quarter of that noise."""
    import types
    real = noise.fractal; ns = dict(noise=types.SimpleNamespace(fractal=lambda *a: real(*a) * .34, noise=noise.noise), mix=mix, sst=sst, base_coat=None, KIN=KIN, V=V, math=math); return types.FunctionType(fn.__code__, {**fn.__globals__, **ns}, fn.__name__, fn.__defaults__, fn.__closure__)
calm_old, calm_v5 = calm(base_coat), calm(coat); calm_v5.__globals__['base_coat'] = calm_old
def coat(sp):
    n1 = src_n1
    if sp == 'polarBear': f = lambda p, n: (lambda b: mix(b, (.70, .64, .50), sst(.5, -.6, n.z) * .45 + .25 * n1(p, 12)))(mix((.90, .87, .78), (.80, .75, .63), sst(.45, .18, p.z)))
    elif sp == 'horse':
        def f(p, n):
            b = mix((.40, .205, .095), (.33, .155, .070), n1(p, 4)); b = mix(b, (.24, .115, .055), sst(.2, .95, n.z) * sst(.95, 1.1, p.z) * .5); b = mix(b, (.50, .30, .16), sst(-.1, -.8, n.z) * sst(.6, .75, p.z) * .7); b = mix(b, (.055, .042, .038), sst(.46, .30, p.z) if p.y < .6 else 0)
            if p.z < .20 and p.y < 0: b = mix(b, (.84, .80, .74), sst(.19, .16, p.z))
            if p.y > .55: b = mix(b, (.86, .82, .76), sst(.026, .012, abs(p.x)) * sst(1.44, 1.40, p.z) * sst(1.10, 1.16, p.z) * sst(-.2, .3, n.y + n.z)); b = mix(b, (.10, .075, .07), sst(1.16, 1.09, p.z))
            return b
    elif sp == 'crocodile':
        def f(p, n):
            band = s_(p.y * 17 + noise.noise(p * 6) * 1.2) * .5 + .5; b = mix((.175, .185, .095), (.105, .115, .062), sst(.45, .85, band)); b = mix(b, (.44, .41, .25), sst(.05, -.55, n.z)); b = mix(b, (.085, .09, .05), sst(.3, .95, n.z) * .4); cell = noise.voronoi(V((p.x * 30, p.y * 24, p.z * 30)))[0]; return tuple(x * (.62 + 1.5 * min(.42, cell[1] - cell[0])) for x in b)
    else: return calm_v5(sp)
    return lambda p, n: tuple(x * 1.42 for x in f(p, n))

# ------------------------------------------------------------------ tufts: blades of fur along the lie of the coat, with the weights and normals of the skin under them
FUR = {  # region(p, n) -> length; how many blades on LOD0
 'islandWolf': (1150, lambda p, n: 0 if p.z > .96 and p.y > .5 else .105 if .22 < p.y < .56 and p.z > .52 else .115 if p.y < -.50 else .075 if p.z > .72 else .06 if p.z > .46 and p.y < .5 else .03 if p.z < .46 and n.y < .1 else 0),
 'brownBear': (1250, lambda p, n: 0 if p.z > .84 and p.y > .5 else .10 if .10 < p.y < .50 and p.z > .72 else .10 if n.z < -.2 and p.z > .30 else .075 if p.y < .56 else .06 if p.y < .64 and p.z < .74 else 0),
 'polarBear': (1250, lambda p, n: .11 if n.z < -.2 and .22 < p.z else .075 if p.y < .62 else .04 if p.y < .74 else 0),
 'islandFox': (950, lambda p, n: .10 if p.y < -.56 else .075 if .30 < p.y < .56 and p.z < .74 and p.z > .42 else .045 if p.z > .44 and p.y < .5 else 0),
 'islandHare': (600, lambda p, n: 0 if p.z > .66 else .045 if p.z > .24 and p.y < .36 else .05 if p.y < -.42 else 0),
 'islandDeer': (900, lambda p, n: .085 if .30 < p.y < .56 and p.z < 1.30 and n.z < .55 else .06 if p.y < -.52 else .032 if .75 < p.z < 1.15 and p.y < .3 else 0),
 'mountainGoat': (1250, lambda p, n: .15 if n.z < .15 and .50 < p.z < .82 and p.y < .5 else .10 if p.z > .46 and p.y < .52 else 0),
 'coastalBoar': (1000, lambda p, n: .075 if p.z > .40 and p.y < .58 else .05 if .58 < p.y < .72 and p.z > .5 else 0)}
def flow(sp, p, n):
    d = V((0, -1, -.35 - (.9 if p.z < .5 or n.z < .1 else 0)));
    if p.y < SP[sp]['tail'][0][0].__getitem__(1): T = [V(x[0]) for x in SP[sp]['tail']]; d = (T[-1] - T[0]).normalized() + n * .15
    d = d - n * d.dot(n); return (d.normalized() if d.length > .05 else V((0, -.3, -1)).normalized())
def tufts(sp, body, rig, count, width, name, colour):
    me = body.data; r = random.Random(17); F = [p for p in me.polygons]; acc, tot = [], 0
    for p in F: tot += p.area; acc.append(tot)
    import bisect
    b = bmesh.new(); N, W, C = [], [], []; made = 0; tries = 0
    while made < count and tries < count * 6:
        tries += 1; f = F[min(len(F) - 1, bisect.bisect(acc, r.random() * tot))]; q = V((0, 0, 0)); w = [r.random() for _ in f.vertices]; sw = sum(w)
        for i, k in zip(f.vertices, w): q += me.vertices[i].co * (k / sw)
        n = f.normal.copy(); L = FUR[sp][1](q, n) * r.uniform(.7, 1.2)
        if L <= .001: continue
        d = (flow(sp, q, n) + n * r.uniform(.16, .42) + V((r.gauss(0, .10), 0, 0))).normalized(); s = d.cross(n).normalized() * L * width; o = q - n * .006; v = [b.verts.new(x) for x in (o - s, o + s, o + d * L * .55 + s * .62, o + d * L * .55 - s * .62, o + d * L + n * -.012 * r.random())]
        for a_ in ((0, 1, 2, 3), (3, 2, 4)): b.faces.new([v[i] for i in a_])
        k = r.uniform(.84, 1.12); c = colour(q, n); N += [n] * 5; W += [f.vertices[0]] * 5; C += [tuple(x * k * .80 for x in c)] * 2 + [tuple(x * k for x in c)] * 2 + [tuple(x * k * 1.18 for x in c)]; made += 1
    # both sides, so that no blade vanishes when it is seen from below
    nv = len(b.verts); [b.verts.new(v.co) for v in list(b.verts)]
    b.verts.index_update(); b.verts.ensure_lookup_table()
    for f in list(b.faces): b.faces.new([b.verts[v.index + nv] for v in reversed(f.verts)])
    o = obj(b, name); N += N; W += W; C += C; [o.vertex_groups.new(name=g.name) for g in body.vertex_groups]
    for i, w in enumerate(W):
        for g in me.vertices[w].groups: o.vertex_groups[g.group].add([i], g.weight, 'REPLACE')
    ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for i, c in enumerate(C): ca.data[i].color = (*(max(0, min(1, x)) for x in c), 1)
    uv = o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops: p = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = ((p.x + p.z * .4) / .36, p.y / .36)
    for p in o.data.polygons: p.use_smooth = True
    o.data.normals_split_custom_set_from_vertices([tuple(n) for n in N]); o.data.materials.append(bpy.data.materials.get('fur') or bpy.data.materials.new('fur')); bind(o, rig); return sum(len(p.vertices) - 2 for p in o.data.polygons)
base_lods = lods
def lods(parts, rig, sp, counts, merge_small=None):
    extra = [0, 0, 0]
    if sp in FUR: colour = coat(sp); n = FUR[sp][0]; extra = [tufts(sp, parts['fur'], rig, n, .15, f'{sp}__lod0__fur__tufts', colour), tufts(sp, parts['fur'], rig, n // 4, .24, f'{sp}__lod1__fur__tufts', colour), 0]
    if sp in SLOT: parts = {SLOT[sp] if k == 'fur' else k: v for k, v in parts.items()}; counts = {SLOT[sp] if k == 'fur' else k: v for k, v in counts.items()}
    info = base_lods(parts, rig, sp, counts); return [a + b for a, b in zip(info, extra)]

# ------------------------------------------------------------------ hard parts
v5_extras = extras
def extras(sp, A, add, V):
    v5_extras(sp, A, add, V); S = lambda sx, *ps: [V((p[0] * sx, p[1], p[2])) for p in ps]
    if sp == 'islandDeer':
        dy, dz = -.030, -.080; O = V((0, dy, dz)); bone = lambda p, n: tuple(x * 1.25 for x in mix((.27, .18, .11), (.72, .62, .48), sst(1.60, 2.02, p.z) + (.25 if p.y > .63 else 0)))
        for sx in (1, -1):
            b = bmesh.new(); beam = [p + O for p in S(sx, (.032, .605, 1.555), (.062, .570, 1.64), (.155, .505, 1.75), (.250, .475, 1.88), (.275, .530, 2.02), (.235, .610, 2.14))]; loft(b, [(p, r, r) for p, r in zip(beam, (.024, .0185, .0170, .0150, .0115, .003))], 8, Y)
            for ps, r in ((S(sx, (.045, .59, 1.60), (.075, .680, 1.620), (.085, .765, 1.72)), .0135), (S(sx, (.075, .565, 1.65), (.115, .650, 1.69), (.130, .715, 1.79)), .0115), (S(sx, (.155, .505, 1.75), (.215, .585, 1.79), (.235, .650, 1.89)), .0125), (S(sx, (.250, .475, 1.88), (.325, .440, 1.96), (.350, .450, 2.07)), .0115), (S(sx, (.272, .520, 2.00), (.310, .575, 2.07), (.310, .615, 2.16)), .0095)): loft(b, [(ps[0] + O, r, r), (ps[1] + O, r * .8, r * .8), (ps[2] + O, .002, .002)], 7, Y)
            loft(b, [(beam[0] - Z * .014, .030, .030), (beam[0] + Z * .012, .029, .029)], 9, Y); add(b, 'head', bone)
    if sp == 'crocodile':
        r = random.Random(9); t = A['torso']; dark = lambda p, n: tuple(x * 1.25 * r.uniform(.85, 1.1) for x in (.13, .135, .07)); top = lambda y: next((a[1] + a[3] + (q[1] + q[3] - a[1] - a[3]) * (y - a[0]) / (q[0] - a[0]) for a, q in zip(t, t[1:]) if a[0] <= y <= q[0]), .30)
        for bone, y0, y1 in (('pelvis', -.52, -.20), ('spine', -.20, .05), ('chest', .05, .40)):  # rows of keeled scutes
            b = bmesh.new(); y = y0
            while y < y1:
                for x in (-.105, -.055, 0, .055, .105): h = .020 if abs(x) > .08 else .027; z = top(y) - .012 - x * x * 2.2; loft(b, [((x, y + .030, z), .016, .003), ((x, y, z + h * .62), .013, h * .5), ((x, y - .020, z + h), .003, .003)], 6, Y)
                y += .058
            add(b, bone, dark)
        T = A['tail']
        for bone, i in (('tail1', 0), ('tail2', 1), ('tail3', 2)):
            b = bmesh.new(); (p0, r0), (p1, r1) = T[i], T[i + 1]
            for k in range(7):
                f = k / 7; p = V(p0).lerp(V(p1), f); rr = r0 + (r1 - r0) * f
                for x in ((-.5, .5) if i == 0 else (0,)): z = p.z + rr * (.86 if x else .96); h = .045 * (1 - .25 * i * f); loft(b, [((x * rr, p.y + .030, z - .008), .006, .004), ((x * rr, p.y, z + h * .5), .006, h * .45), ((x * rr * 1.1, p.y - .030, z + h), .002, .002)], 6, Y)
            add(b, bone, dark)
        for bone, z0, sgn, ys in (('head', .190, -1, [.70 + i * .037 for i in range(12)]), ('jaw', .160, 1, [.72 + i * .037 for i in range(11)])):
            b = bmesh.new(); prof = A['head'] if bone == 'head' else A['jaw']; w = lambda y: next((a[1] + (q[1] - a[1]) * (y - a[0][1]) / (q[0][1] - a[0][1]) for a, q in zip(prof, prof[1:]) if a[0][1] <= y <= q[0][1]), prof[-1][1])
            for i, y in enumerate(ys):
                for sx in (1, -1): L = .020 + .012 * (i % 3 == 0); x = w(y) * .90 * sx; loft(b, [((x, y, z0), .0065, .0065), ((x * 1.02, y, z0 + sgn * L), .0012, .0012)], 5, Y)
            add(b, bone, (.80, .76, .60))
    if sp == 'horse':
        r = random.Random(4); N = [V(n[0]) for n in A['neck']]; hair = (.060, .046, .040)
        def strand(b, o, d, L, w, drop): k = d.cross(Z); k = (k.normalized() if k.length > .1 else X) * w; q = [o, o + d * L * .35 + Z * -drop * .10, o + d * L * .7 + Z * -drop * .45, o + d * L + Z * -drop]; vs = [[b.verts.new(p - k * f), b.verts.new(p + k * f)] for p, f in zip(q, (.8, 1, .75, .1))]; [(b.faces.new((a[0], a[1], c[1], c[0])), b.faces.new((c[0], c[1], a[1], a[0])) if False else None) for a, c in zip(vs, vs[1:])]
        for bone, i in (('chest', 0), ('neck1', 1), ('neck2', 2)):
            b = bmesh.new(); p0, p1 = N[i], N[i + 1]; h0, h1 = A['neck'][i][2], A['neck'][i + 1][2]; up = (p1 - p0).cross(X).normalized(); up = up if up.z > 0 else -up
            for k in range(34): f = (k + r.random()) / 34; o = p0.lerp(p1, f) + up * ((h0 + (h1 - h0) * f) * .96); side = 1 if r.random() < .82 else -1; [strand(b, o + X * x_, V((side * r.uniform(.45, .8), -.12 + r.gauss(0, .1), .10)).normalized(), r.uniform(.12, .20), .014, r.uniform(.07, .13)) for x_ in (-.008, .008)]
            loft(b, [(tuple(p0.lerp(p1, f) + up * ((h0 + (h1 - h0) * f) * .955 - .004)), .024, .024) for f in (-.06, .25, .5, .75, 1.04)], 7, Y) # roots of the mane: the crest is never bare
            add(b, bone, hair)
        b = bmesh.new(); [strand(b, V((r.gauss(0, .014), .585, 1.478)), V((r.gauss(0, .25), .9, .02)).normalized(), r.uniform(.10, .15), .012, r.uniform(.05, .09)) for _ in range(16)]; add(b, 'head', hair)
        T = [V(x[0]) for x in A['tail']]
        for bone, i in (('tail1', 0), ('tail2', 1), ('tail3', 2)):
            b = bmesh.new()
            for k in range(26): f = r.random(); o = T[i].lerp(T[i + 1], f) + V((r.gauss(0, .014), 0, 0)); strand(b, o, V((r.gauss(0, .16), -.55 + .16 * i, -.8)).normalized(), r.uniform(.18, .30) + .06 * i, .015, r.uniform(.06, .16))
            add(b, bone, hair)

base_clips = clips
def clips(sp, A, C, legs):
    if sp == 'crocodile':  # the shared clips lift the tail like a wolf's: keep it level and let it sweep from side to side
        shared = C.bake; sway = dict(walk=.16, trot=.22, run=.28, attack=.12, hit=.20)
        def level(name, sec, fn, **k):
            w = sway.get(name)
            def flat(t):
                r = fn(t); a = t * tau; r[0].update(tail1=absr(eul(0, 0, w * s_(a))), tail2=rel(eul(0, 0, w * 1.2 * s_(a - .8))), tail3=rel(eul(0, 0, w * 1.4 * s_(a - 1.6)))); return r
            shared(name, sec, flat if w else fn, **k)
        C.bake = level
    base_clips(sp, A, C, legs)
    if sp == 'crocodile': C.bake = shared
    def stand(extra, free=()):
        def fn(t):
            pose, loc, q = extra(t); pose['root'] = rel(q); body = lambda h: q @ h + V(loc)
            for n, ch in legs.items():
                if n[0] not in free: f = C.head[ch[3]]; pose.update(leg_ik(C, ch, (f.y, f.z), 0, 0, body))
            return pose, loc
        return fn
    if sp in ('brownBear', 'polarBear'):
        hip = V((0, A['H'][0][1], A['H'][0][2]))
        def warn(t):  # rises on its hind legs, looks down at you, falls back
            k = sst(0, .28, t) * sst(1, .78, t); sway = s_(t * tau * 2) * .05 * k; q = eul(1.02 * k, 0, sway); loc = hip - q @ hip + V((0, .10 * k, -.02 * k)); p = {'neck1': rel(rx(-.42 * k)), 'neck2': rel(rx(-.30 * k)), 'head': rel(eul(-.18 * k, sway, 0)), 'jaw': rel(rx(-(.20 + .20 * s_(t * tau * 5)) * k))}
            for sd, sg in (('L', 1), ('R', -1)): p[f'Fupper.{sd}'] = rel(eul(-.75 * k + sway, 0, 0)); p[f'Flower.{sd}'] = rel(rx(.55 * k)); p[f'Fcannon.{sd}'] = rel(rx(-.75 * k + .12 * s_(t * tau * 2 + sg) * k))
            return p, tuple(loc), q
        C.bake('warn', 2.2, stand(warn, 'F'), loop=False)
    elif sp == 'crocodile':
        def warn(t): k = sst(0, .18, t) * sst(1, .82, t); h = s_(t * tau * 6) * .03 * k; return {'chest': rel(rx(.10 * k)), 'neck2': rel(rx(.14 * k)), 'head': rel(rx(.14 * k + h)), 'jaw': rel(rx(-.55 * k)), 'tail1': rel(eul(0, 0, .25 * s_(t * tau * 2) * k)), 'tail2': rel(eul(0, 0, .35 * s_(t * tau * 2 - .8) * k)), 'tail3': rel(eul(0, 0, .45 * s_(t * tau * 2 - 1.6) * k))}, (0, 0, .015 * k), Quaternion()
        C.bake('warn', 1.6, stand(warn), loop=False)
        def swim(t):
            a = t * tau; p = {'pelvis': rel(eul(0, 0, .10 * s_(a))), 'chest': rel(eul(0, 0, -.06 * s_(a + .8))), 'neck1': rel(eul(0, 0, .05 * s_(a + 1.6))), 'tail1': rel(eul(0, 0, .30 * s_(a - .7))), 'tail2': rel(eul(0, 0, .42 * s_(a - 1.6))), 'tail3': rel(eul(0, 0, .52 * s_(a - 2.5)))}
            for sd in 'LR':
                for L, g in (('F', 1), ('H', 1)): p[f'{L}upper.{sd}'] = rel(rx(-.75 * g)); p[f'{L}lower.{sd}'] = rel(rx(-.45 * g)); p[f'{L}toe.{sd}'] = rel(rx(-.6))
            return p, (0, 0, 0)
        C.bake('swim', 1.3, swim, metresPerSecond=1.1)
    elif sp in ('islandWolf', 'coastalBoar'):
        def warn(t): k = sst(0, .2, t) * sst(1, .8, t); g = s_(t * tau * 11) * .018 * k; b_ = sp == 'coastalBoar'; return {'chest': rel(rx(-.10 * k)), 'neck1': rel(rx(-.40 * k if not b_ else -.16 * k)), 'neck2': rel(rx(.10 * k + g)), 'head': rel(eul(.22 * k + g, 0, (.16 * s_(t * tau * 3) if b_ else 0) * k)), 'jaw': rel(rx(-.30 * k)), 'ear.L': rel(rx(.8 * k)), 'ear.R': rel(rx(.8 * k)), 'tail1': rel(rx(-.55 * k))}, (0, -.03 * k, -.045 * k), rx(-.03 * k)
        C.bake('warn', 1.4, stand(warn), loop=False)
    elif sp == 'horse':
        hip = V((0, A['H'][0][1], A['H'][0][2]))
        def rear(t):
            k = sst(0, .35, t) * sst(1, .68, t); q = rx(.62 * k); loc = hip - q @ hip + V((0, .05 * k, -.05 * k)); p = {'neck1': rel(rx(-.10 * k)), 'head': rel(rx(-.25 * k)), 'jaw': rel(rx(-.25 * k))}
            for sd, o in (('L', 0), ('R', 1.4)): p[f'Fupper.{sd}'] = rel(rx((.55 + .25 * s_(t * tau * 2 + o)) * k)); p[f'Flower.{sd}'] = rel(rx(-1.35 * k)); p[f'Fcannon.{sd}'] = rel(rx(.10 * k))
            return p, tuple(loc), q
        C.bake('warn', 1.5, stand(rear, 'F'), loop=False)

# ------------------------------------------------------------------ animals without four legs
def finish(sp, rig, C, bones, body, hard, eyes, slot, counts, settle=True):
    soft = [o for o in hard if o.get('soft')]; hard = [o for o in hard if not o.get('soft')]; parts = {slot: body, 'hide': join(hard, 'hide')} if slot != 'hide' else {slot: join([body, *hard], 'hide')}
    if soft: parts['fur__wing'] = join(soft, 'wing'); counts['fur__wing'] = [1500, 520, 150]
    parts['eye'] = join(eyes, 'eye'); info = base_lods(parts, rig, sp, counts); return info
def adder(rig, hard):
    def add(bm, bone, col, soft=False):
        o = obj(bm, 'p'); rigid(o, rig, bone); paint(o, col if callable(col) else (lambda p, n: tuple(x * 1.25 for x in col))); box_uv(o, .3 if soft else .5); hard.append(o)
        if soft: o['soft'] = 1
    return add
def eye(rig, body, at, r, iris, slit=False, bone='head'):
    out = []
    for sx in (1, -1):
        c0 = V((at[0] * sx, at[1], at[2])); hit = body.closest_point_on_mesh(c0); c0 = hit[1] - hit[2] * r * .35; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=12, v_segments=8, radius=r); bmesh.ops.translate(b, vec=c0, verts=b.verts); o = obj(b, 'e'); rigid(o, rig, bone); look = V((sx * .90, .35, .10)).normalized()
        paint(o, lambda p, n, c0=c0: (.01, .01, .01) if (abs((p - c0).normalized().y - .35) < .20 if slit else (p - c0).normalized().dot(look) > .86) else iris); box_uv(o, .5); out.append(o)
    return out

def viper(sp='snake'):
    L, N = 1.44, 16; y0 = -L / 2; ys = [y0 + L * i / N for i in range(N + 1)]; mid = N // 2; z = .034
    R = lambda y: (lambda t: .006 + .034 * sst(0, .28, t) * (1 - .38 * sst(.62, .95, t)))((y - y0) / L)
    bones = [('root', (0, 0, 0), (0, .1, 0), None)]; F = [f'f{i}' for i in range(1, N - mid + 1)]; K = [f'b{i}' for i in range(1, mid + 1)]
    for i, n in enumerate(F): bones.append((n, (0, ys[mid + i], z), (0, ys[mid + i + 1], z), F[i - 1] if i else 'root'))
    for i, n in enumerate(K): bones.append((n, (0, ys[mid - i], z), (0, ys[mid - i - 1], z), K[i - 1] if i else 'root'))
    hy = ys[-1]; bones += [('head', (0, hy, z), (0, hy + .10, z), F[-1]), ('jaw', (0, hy + .015, z - .010), (0, hy + .085, z - .014), 'head')]
    bm = bmesh.new(); loft(bm, [((0, y, max(R(y) * .92, .008) + (z - .034) * 1), R(y), R(y) * .90) for y in [y0 + (L + .01) * i / 60 for i in range(61)]], 14)
    loft(bm, [((0, hy - .02, z), .024, .022), ((0, hy + .015, z + .002), .034, .024), ((0, hy + .045, z + .003), .040, .024), ((0, hy + .075, z + .002), .031, .020), ((0, hy + .105, z), .017, .013), ((0, hy + .112, z), .010, .008)], 14); loft(bm, [((0, hy + .010, z - .016), .030, .010), ((0, hy + .05, z - .017), .033, .009), ((0, hy + .095, z - .013), .016, .006)], 12)
    body = fuse(bm, .0072, 3, 'body'); rig = armature(bones); skin(body, rig, bones, lambda n, p: not (n == 'jaw' and (p.y < hy + .02 or p.z > z - .012)), 6)
    def c(p, n):
        zig = abs(((p.y / .115) % 1) * 2 - 1) * .026 - .013; k = noise.noise(p * 60) * .5 + .5; b = mix((.40, .32, .18), (.31, .245, .14), k); b = mix(b, (.060, .044, .032), sst(.0165, .0105, abs(p.x - zig)) * sst(-.1, .3, n.z)); b = mix(b, (.17, .13, .09), sst(.011, .007, abs(p.z - .026)) * sst(.6, .9, abs(n.x)) * (.5 + .5 * s_(p.y * 110))); b = mix(b, (.66, .58, .40), sst(-.2, -.8, n.z))
        if p.y > hy + .01: b = mix(b, (.12, .085, .06), sst(.008, .004, abs(abs(p.x) - (.010 + (hy + .11 - p.y) * .16))) * sst(0, .4, n.z))
        cell = noise.voronoi(V((p.x * 105, p.y * 75, p.z * 105)))[0]; return tuple(x * 1.42 * (.72 + 1.1 * min(.36, cell[1] - cell[0])) for x in b)
    paint(body, c); fur_uv(body, bones, .075, segs=[('all', V((0, y0, z)), V((0, hy + .1, z)))]); hard = []; add = adder(rig, hard)
    for sx in (1, -1): b = bmesh.new(); loft(b, [((.013 * sx, hy + .088, z - .004), .0022, .0022), ((.013 * sx, hy + .092, z - .014), .0016, .0016), ((.013 * sx, hy + .087, z - .024), .0004, .0004)], 6, Y); add(b, 'head', (.92, .88, .78))
    b = bmesh.new(); loft(b, [((0, hy + .10, z - .009), .003, .001), ((0, hy + .135, z - .010), .0026, .001)], 6); [loft(b, [((0, hy + .133, z - .010), .002, .001), ((.010 * sx, hy + .160, z - .008), .0008, .0006)], 5) for sx in (1, -1)]; add(b, 'jaw', (.30, .04, .05))
    info = finish(sp, rig, None, bones, body, hard, eye(rig, body, (.034, hy + .062, z + .012), .0052, (.78, .42, .06), True), 'hide__skin', {'hide__skin': [3600, 1100, 300], 'hide': [220, 90, 24], 'eye': [260, 60, 0]}); C = Clip(rig, bones)
    def body_pose(heading, pitch=lambda y: 0): return {n: absr(eul(pitch(C.head[n].y + .045 * (1 if n[0] == 'f' else -1)), 0, heading(C.head[n].y + .045 * (1 if n[0] == 'f' else -1)))) for n in F + K}
    def slither(amp, wave, T, name):
        k = tau / wave
        def fn(t): p = body_pose(lambda y: amp * (1 - .35 * sst(.45, .72, y)) * c_(k * y + t * tau), lambda y: .10 * sst(.55, .72, y)); p['head'] = absr(eul(.02, 0, amp * .25 * c_(k * .72 + t * tau))); return p, (0, 0, 0)
        C.bake(name, T, fn, metresPerSecond=round(wave / T * (1 - amp * amp / 4), 3))
    slither(.62, .62, 1.25, 'walk'); slither(.66, .66, .62, 'trot'); slither(.60, .72, .36, 'run'); coil = lambda y: 1.55 * s_(y * 9.5 + .4) + .9 * sst(-.1, -.7, y)
    def rest(t, lift=0, shake=0, open_=0, reach=0):
        br = s_(t * tau * 2) * .02; hd = lambda y: (coil(y) * (1 - reach) * (1 - .55 * lift * sst(.10, .5, y))) + (shake * .30 * s_(t * tau * 14) if y < -.60 else 0); up = lambda y: lift * (1 - reach) * (1.0 * sst(.14, .32, y) * sst(.58, .40, y) + .0) + reach * .16 * sst(.1, .3, y) + br * (y > .3); p = body_pose(hd, up); look = .25 * s_(t * tau) * (1 - lift); p['head'] = absr(eul(.10 + .10 * lift * (1 - reach) + br, 0, look)); p['jaw'] = rel(rx(-open_)); return p, (0, 0, 0)
    C.bake('idle', 4.0, lambda t: rest(t, .10)); C.bake('forage', 5.0, lambda t: rest(t, .16 + .08 * s_(t * tau)))
    C.bake('warn', 1.6, lambda t: rest(t, 1, 1, .10 + .10 * s_(t * tau * 3)))
    C.bake('attack', .7, lambda t: rest(t, 1, .4, .95 * sst(.14, .30, t) * sst(.60, .44, t) + .08, sst(.18, .36, t) * sst(.95, .55, t)), loop=False, contact=.36)
    C.bake('hit', .4, lambda t: rest(t, .8 * sst(0, .3, t) * sst(1, .5, t), 1, .3 * sst(0, .2, t) * sst(1, .5, t)), loop=False)
    def death(t): k = sst(0, .8, t); p, l = rest(.2, .1 * (1 - k), 0, .25 * k); tw = s_(t * 30) * (1 - k) * .3; return {n: (absr(Quaternion(Y, 2.7 * k * sst(-.8, .6, C.head[n].y)) if False else eul(0, 2.6 * k, coil(C.head[n].y) * (1 - .35 * k) + tw)) if n not in ('jaw',) else v) for n, v in p.items()}, (0, 0, .012 * k)
    C.bake('death', 1.2, death, loop=False); return rig, info, C, bones

def shark(sp='shark'):
    R = [(-.80, .030, .020, .034), (-.70, .020, .040, .055), (-.52, .006, .078, .100), (-.30, 0, .118, .145), (-.05, 0, .150, .178), (.20, 0, .160, .188), (.42, .002, .148, .172), (.60, .008, .118, .136), (.76, .014, .080, .088), (.88, .020, .040, .044), (.92, .022, .016, .018)]
    bones = [('root', (0, 0, 0), (0, .2, 0), None), ('spine', (0, 0, 0), (0, .32, 0), 'root'), ('head', (0, .32, 0), (0, .85, .01), 'spine'), ('jaw', (0, .52, -.055), (0, .76, -.055), 'head'), ('t1', (0, 0, 0), (0, -.28, 0), 'root'), ('t2', (0, -.28, 0), (0, -.52, .004), 't1'), ('t3', (0, -.52, .004), (0, -.74, .02), 't2'), ('t4', (0, -.74, .02), (0, -1.0, .10), 't3'), ('Fin.L', (.13, .30, -.06), (.40, .10, -.16), 'spine'), ('Fin.R', (-.13, .30, -.06), (-.40, .10, -.16), 'spine')]
    bm = bmesh.new(); loft(bm, [((0, y, z), a, b) for y, z, a, b in R], 24); loft(bm, [((0, .46, -.070), .108, .062), ((0, .58, -.074), .096, .050), ((0, .70, -.062), .070, .036), ((0, .765, -.050), .034, .018)], 16)
    fins = bmesh.new()
    def blade(root, tip, chord0, chord1, th, sweep=(0, -1, 0), n=7):  # flat fin: rings across the chord from root to tip
        bm = fins; a, b_ = V(root), V(tip); out = (b_ - a).normalized(); cd = V(sweep); cd = (cd - out * cd.dot(out)).normalized(); side = out.cross(cd); prev = None; m = 12
        for i in range(n + 1):
            f = i / n; q = a.lerp(b_, f) + cd * (f * f * chord0 * .20); ch = (chord0 + (chord1 - chord0) * f ** .8) * (1 if i < n else .5); w = th * (1 - .75 * f); ring = [bm.verts.new(q + cd * (c_(k / m * tau) * ch / 2) + side * (s_(k / m * tau) * w / 2 * (1 - .5 * c_(k / m * tau)))) for k in range(m)]
            [bm.faces.new((prev[k], prev[(k + 1) % m], ring[(k + 1) % m], ring[k])) for k in range(m)] if prev else bm.faces.new(ring[::-1]); prev = ring
        bm.faces.new(prev)
    blade((0, .10, .15), (0, -.10, .40), .25, .05, .044); blade((0, -.50, .09), (0, -.575, .16), .075, .02, .022); blade((0, -.74, .02), (0, -1.02, .30), .15, .05, .036, (0, -1, .2)); blade((0, -.74, .02), (0, -.92, -.17), .12, .035, .030, (0, -1, -.2))
    for sx in (1, -1): blade((.12 * sx, .28, -.07), (.46 * sx, .04, -.17), .21, .05, .034); blade((.055 * sx, -.36, -.09), (.13 * sx, -.45, -.145), .09, .025, .020)
    def det(p, n): return -.006 * sst(.006, .0, min(abs(p.y - (.40 - i * .030) - .02 * p.z) for i in range(5))) if abs(p.x) > .09 and -.07 < p.z < .07 and .24 < p.y < .43 else 0
    body = fuse(bm, .0125, 3, 'body', det); fo = obj(fins, 'fins'); [setattr(p, 'use_smooth', True) for p in fo.data.polygons]; body = join([body, fo], 'body'); rig = armature(bones); skin(body, rig, bones, lambda n, p: not (n == 'jaw' and (p.z > -.052 or p.y < .50)) and not (n.startswith('Fin') and abs(p.x) < .125), 5)
    def c(p, n):
        k = noise.noise(p * 9) * .5 + .5; b = mix((.215, .245, .265), (.165, .19, .21), k); line = -.045 + .020 * noise.noise(V((0, p.y * 9, 3))) - (.02 if p.y > .5 else 0); b = mix(b, (.74, .745, .72), sst(line + .012, line - .012, p.z) if abs(p.x) < .19 and p.z > -.24 else 0)
        if abs(p.x) > .19: b = mix((.20, .225, .24), (.70, .70, .68), sst(.1, -.4, n.z)); b = mix(b, (.07, .075, .08), sst(.38, .45, abs(p.x)))
        if abs(p.x) > .08 and -.075 < p.z < .075: b = mix(b, (.055, .05, .055), max((sst(.007, .002, abs(p.y - (.40 - i * .030) - .02 * p.z)) for i in range(5))) if .24 < p.y < .43 else 0)
        if p.y > .52 and p.y < .775 and -.072 < p.z < -.044: b = mix(b, (.16, .045, .045), .85)
        return tuple(x * 1.42 for x in b)
    paint(body, c); fur_uv(body, bones, .11, segs=[('all', V((0, -.8, 0)), V((0, .9, 0)))]); hard = []; add = adder(rig, hard)
    for bone, z0, sg in (('head', -.040, -1), ('jaw', -.064, 1)):
        b = bmesh.new()
        for i in range(24): a = -1.25 + 2.5 * i / 23; x, y = s_(a) * .088, .600 + c_(a) * .150; L = .026 * (1.15 - abs(a) * .35); loft(b, [((x, y, z0), .0072, .0032), ((x * .96, y * .996, z0 + sg * L), .0009, .0007)], 5, Y)
        add(b, bone, (.90, .88, .82))
    info = finish(sp, rig, None, bones, body, hard, eye(rig, body, (.10, .655, .040), .0105, (.03, .03, .035)), 'hide', {'hide': [6200, 1900, 460], 'eye': [260, 60, 0]}); C = Clip(rig, bones)
    def wave(t, amp, roll=0, jaw=0, pitch=0, head=0):
        a = t * tau; q = lambda ph, k: rel(eul(0, 0, amp * k * s_(a - ph))); return {'root': rel(eul(pitch, roll, amp * .10 * s_(a + .6))), 'spine': q(-.5, .16), 'head': rel(eul(head, 0, -amp * .20 * s_(a - .2))), 't1': q(.5, .30), 't2': q(1.1, .46), 't3': q(1.8, .62), 't4': q(2.5, .72), 'jaw': rel(rx(-.10 - jaw)), 'Fin.L': rel(eul(0, .08 * s_(a), 0)), 'Fin.R': rel(eul(0, .08 * s_(a), 0))}
    for name, T, amp, mps in (('idle', 2.6, .42, .4), ('forage', 2.6, .42, .4), ('walk', 1.9, .50, .9), ('trot', 1.1, .56, 1.7), ('run', .62, .62, 3.2)): C.bake(name, T, lambda t, amp=amp: (wave(t, amp), (0, 0, 0)), **({'metresPerSecond': mps} if name not in ('idle', 'forage') else {}))
    C.bake('warn', 1.4, lambda t: (wave(t * 2, .75, .30 * s_(t * tau), .25, 0, .12), (0, 0, 0)))
    C.bake('attack', .8, lambda t: (wave(t * 2, .7, .25 * sst(.2, .4, t) * sst(1, .6, t), .85 * sst(.08, .30, t) * sst(.55, .40, t), 0, .34 * sst(.05, .28, t) * sst(.7, .42, t)), (0, .16 * sst(.2, .4, t) * sst(1, .6, t), 0)), loop=False, contact=.38)
    C.bake('hit', .5, lambda t: (wave(t * 2, .9 * sst(1, .2, t) + .3, .5 * sst(0, .2, t) * sst(1, .4, t), .3 * sst(1, .3, t)), (0, 0, 0)), loop=False); C.bake('death', 2.6, lambda t: (wave(t * 1.5, .55 * (1 - sst(0, .7, t)), 2.95 * sst(.05, .9, t), .25 * sst(.2, .8, t)), (0, 0, 0)), loop=False); return rig, info, C, bones

def hen(sp='chicken'):
    bones = [('root', (0, 0, 0), (0, .05, 0), None), ('body', (0, -.03, .20), (0, .09, .225), 'root'), ('neck1', (0, .085, .235), (0, .115, .30), 'body'), ('neck2', (0, .115, .30), (0, .125, .355), 'neck1'), ('head', (0, .125, .355), (0, .18, .365), 'neck2'), ('jaw', (0, .150, .352), (0, .182, .348), 'head'), ('tail', (0, -.10, .23), (0, -.20, .32), 'body')]; legs = {}
    for sd, sx in (('L', 1), ('R', -1)):
        P = [(.042 * sx, .000, .175), (.046 * sx, .045, .128), (.044 * sx, -.012, .082), (.044 * sx, .008, .014), (.044 * sx, .062, .006)]; ns = [f'H{q}.{sd}' for q in ('upper', 'lower', 'cannon', 'toe')]; pr = 'body'
        for i, n in enumerate(ns): bones.append((n, P[i], P[i + 1], pr)); pr = n
        legs['H' + sd] = ns; bones.append((f'wing.{sd}', (.066 * sx, .060, .235), (.080 * sx, -.095, .205), 'body'))
    bm = bmesh.new(); loft(bm, [((0, -.150, .262), .018, .024), ((0, -.115, .240), .052, .056), ((0, -.055, .212), .078, .078), ((0, .010, .200), .086, .084), ((0, .065, .212), .076, .078), ((0, .105, .238), .054, .058), ((0, .125, .262), .036, .040)], 18); loft(bm, [((0, .095, .235), .050, .056), ((0, .112, .290), .036, .040), ((0, .122, .335), .027, .029), ((0, .128, .365), .026, .026)], 14); loft(bm, [((0, .108, .362), .020, .020), ((0, .132, .367), .029, .028), ((0, .154, .364), .022, .021), ((0, .166, .360), .012, .012)], 14)
    for sx in (1, -1): loft(bm, [((.045 * sx, .004, .185), .040, .046), ((.047 * sx, .034, .140), .024, .026), ((.045 * sx, .008, .105), .013, .013)], 10, Y)
    def det(p, n): return (noise.noise(V((p.x * 90, p.y * 45, p.z * 70))) * .0022) if p.z > .10 and p.z < .33 else 0
    body = fuse(bm, .0062, 3, 'body', det); rig = armature(bones); skin(body, rig, bones, lambda n, p: not (n.startswith('H') and p.z > .165) and not n.startswith('wing') and not (n == 'jaw'), 5)
    def plume_c(p, n): sc = s_(p.y * 260 + s_(p.x * 330) * 1.4 + p.z * 90) * .5 + .5; b = mix((.80, .70, .55), (.62, .42, .24), sst(.23, .30, p.z)); b = mix(b, (.42, .24, .13), sst(.55, .95, sc) * .55); b = mix(b, (.90, .84, .73), sst(.19, .13, p.z)); return tuple(x * 1.35 for x in b)
    paint(body, plume_c); box_uv(body, .34); hard = []; add = adder(rig, hard)
    def feather(b, o, d, up, L, w, bend=0): s = d.cross(up).normalized(); q = [(0, .30), (.35, .9), (.75, 1.), (1, .35)]; vs = [[b.verts.new(o + d * L * f - up * bend * f * f + s * w * k * e) for e in (-1, 0, 1)] for f, k in q]; [vs[i][1].__setattr__('co', vs[i][1].co + up * .004) for i in range(4)]; [b.faces.new((a[j], a[j + 1], c2[j + 1], c2[j])) for a, c2 in zip(vs, vs[1:]) for j in (0, 1)]
    def twosided(b): b.verts.index_update(); b.verts.ensure_lookup_table(); n = len(b.verts); [b.verts.new(v.co) for v in list(b.verts)]; b.verts.ensure_lookup_table(); b.verts.index_update(); [b.faces.new([b.verts[v.index + n] for v in reversed(f.verts)]) for f in list(b.faces)]
    fc = lambda base, tip: (lambda p, n: tuple(x * 1.25 for x in mix(base, tip, sst(-.02, -.12, p.y))))
    for sd, sx in (('L', 1), ('R', -1)):
        b = bmesh.new(); loft(b, [((.070 * sx, .070, .232), .010, .022), ((.083 * sx, .030, .222), .011, .044), ((.086 * sx, -.035, .212), .009, .046), ((.076 * sx, -.090, .212), .005, .026)], 12, X); add(b, f'wing.{sd}', lambda p, n: tuple(x * 1.3 for x in mix((.60, .39, .22), (.36, .20, .11), s_(p.y * 190 + p.z * 60) * .5 + .5)), True)
        b = bmesh.new(); [feather(b, V((.086 * sx, -.02 - i * .008, .245 - i * .013)), V((-.06 * sx, -1, -.10 - i * .06)).normalized(), V((sx, 0, .1)).normalized(), .105 - i * .006, .012) for i in range(5)]; twosided(b); add(b, f'wing.{sd}', fc((.42, .24, .13), (.13, .10, .09)), True)
        b = bmesh.new(); P = [V(x) for x in ((.045 * sx, .012, .110), (.044 * sx, -.012, .080), (.044 * sx, .008, .012))]; loft(b, [(P[0], .010, .010), (P[1], .0075, .0085)], 7, Y); add(b, f'Hlower.{sd}', (.72, .50, .16)); b = bmesh.new(); loft(b, [(P[1], .0072, .008), (P[2], .0062, .0065)], 7, Y); add(b, f'Hcannon.{sd}', (.72, .50, .16)); b = bmesh.new()
        for a in (-.55, 0, .55, 3.14): d = V((s_(a), c_(a), 0)); L = .052 if a < 3 else .026; o = V((.044 * sx, .008, .010)); loft(b, [(o, .0055, .0055), (o + d * L * .6 + Z * .002, .0045, .0045), (o + d * L - Z * .006, .0012, .0012)], 6)
        add(b, f'Htoe.{sd}', (.70, .48, .15))
        b = bmesh.new(); loft(b, [((.008 * sx, .158, .346), .005, .006), ((.009 * sx, .160, .326), .0065, .009), ((.009 * sx, .159, .314), .003, .004)], 8, Y); add(b, 'head', (.68, .055, .045))
    b = bmesh.new()
    for i in range(11): a = (i - 5) / 5; feather(b, V((a * .018, -.115, .245)), V((a * .55, -.62, .85 - abs(a) * .35)).normalized(), V((a * .4, .8, .5)).normalized(), .135 - abs(a) * .025, .018, .02)
    twosided(b); add(b, 'tail', lambda p, n: tuple(x * 1.25 for x in mix((.48, .28, .15), (.07, .07, .075), sst(.27, .33, p.z))), True)
    b = bmesh.new()
    for i in range(5): y = .118 + i * .012; h = (.016, .024, .028, .022, .012)[i]; loft(b, [((0, y, .384), .0055, .009), ((0, y - .003, .384 + h * .7), .0045, .0065), ((0, y - .006, .384 + h), .0015, .002)], 7, Y)
    add(b, 'head', (.72, .055, .045)); b = bmesh.new(); loft(b, [((0, .158, .364), .0105, .0085), ((0, .174, .361), .0065, .0055), ((0, .190, .353), .001, .001)], 9); add(b, 'head', (.80, .58, .22)); b = bmesh.new(); loft(b, [((0, .158, .353), .0085, .0035), ((0, .182, .349), .001, .001)], 8); add(b, 'jaw', (.70, .48, .18))
    info = finish(sp, rig, None, bones, body, hard, eye(rig, body, (.026, .145, .371), .0045, (.80, .36, .05)), 'fur', {'fur': [2200, 700, 220], 'hide': [2600, 900, 200], 'eye': [260, 60, 0]}); C = Clip(rig, bones); sm = s_
    def stand(extra):
        def fn(t):
            pose, loc, q = extra(t); pose['root'] = rel(q); body_ = lambda h: q @ h + V(loc)
            for n, ch in legs.items(): f = C.head[ch[3]]; pose.update(leg_ik(C, ch, (f.y, f.z), 0, 0, body_))
            return pose, loc
        return fn
    jerk = lambda t, *at: sum(sst(a, a + .03, t) - sst(b_, b_ + .03, t) for a, b_ in at)
    C.bake('idle', 5.0, stand(lambda t: ({'neck1': rel(eul(.05 * sm(t * tau * 2), 0, 0)), 'head': rel(eul(0, .25 * jerk(t, (.7, .82)), .8 * jerk(t, (.15, .35)) - .9 * jerk(t, (.45, .62)))), 'tail': rel(eul(.05 * sm(t * tau * 3), 0, 0))}, (0, 0, .002 * sm(t * tau * 2)), Quaternion())))
    def peck(t): k = sst(.04, .16, t) * sst(1, .86, t); n = max(0, sm(t * tau * 5)) ** 3 * k; return {'neck1': rel(rx(-1.05 * k - .35 * n)), 'neck2': rel(rx(-.55 * k - .25 * n)), 'head': rel(rx(.10 * k)), 'jaw': rel(rx(-.3 * n)), 'tail': rel(rx(-.15 * k))}, (0, 0, -.012 * k), rx(-.35 * k)
    C.bake('forage', 4.0, stand(peck)); PH = {'HL': 0, 'HR': .5}
    def stride(flap, lean, bob):
        def fn(t): a = t * tau; f = flap * (.8 + .5 * sm(a * 2)); q = eul(lean, .035 * sm(a), 0); loc = (0, 0, .004 * sm(a * 2)); return {'neck1': rel(rx(-lean + bob * sm(a * 2))), 'neck2': rel(rx(-bob * 1.6 * sm(a * 2))), 'head': rel(rx(bob * .6 * sm(a * 2))), 'wing.L': rel(eul(0, -f, f * .35)), 'wing.R': rel(eul(0, f, -f * .35)), 'tail': rel(rx(.10 * sm(a * 2)))}, loc, (lambda h: q @ h + V(loc)) if not fn.__dict__.update(q=q) else None
        return fn
    def go(name, T, S_, lift, duty, flap, lean, bob): ex = stride(flap, lean, bob); wrap = lambda t: (lambda r: ({'root': rel(ex.q), **r[0]}, r[1], r[2]))(ex(t)); C.bake(name, T, gait(C, PH, duty, S_, lift, legs, wrap, hind=(.35, .9)), metresPerSecond=round(S_ / (duty * T), 3))
    go('walk', .62, .115, .032, .60, 0, 0, .20); go('trot', .34, .150, .045, .48, .20, -.12, .12); go('run', .24, .185, .055, .40, 1.0, -.28, .06)
    C.bake('attack', .5, stand(lambda t: ({'neck1': rel(rx(-.9 * sst(.2, .4, t) * sst(1, .5, t))), 'wing.L': rel(eul(0, -.9 * sst(0, .2, t) * sst(1, .6, t), 0)), 'wing.R': rel(eul(0, .9 * sst(0, .2, t) * sst(1, .6, t), 0))}, (0, .02 * sst(.2, .4, t) * sst(1, .5, t), 0), Quaternion())), loop=False, contact=.38)
    C.bake('hit', .4, stand(lambda t: (lambda k: ({'neck1': rel(rx(.5 * k)), 'wing.L': rel(eul(0, -1.2 * k, 0)), 'wing.R': rel(eul(0, 1.2 * k, 0))}, (0, -.02 * k, -.01 * k), eul(0, .1 * k, 0)))(sst(0, .2, t) * sst(1, .4, t))), loop=False)
    def death(t): k = sst(.05, .6, t); f = (1 - k) * abs(sm(t * 40)); q = eul(-.1 * k, -1.45 * k, 0); hip = V((0, 0, .19)); loc = V((.05 * k, 0, .19 * (1 - k) + .078 * k)) - q @ hip; return {'root': rel(q), 'neck1': rel(rx(-.7 * k)), 'neck2': rel(rx(-.5 * k)), 'wing.L': rel(eul(0, -1.4 * f - .25 * k, 0)), 'wing.R': rel(eul(0, 1.2 * f, 0)), **{n: rel(rx(a * k)) for sd in 'LR' for n, a in ((f'Hupper.{sd}', .5), (f'Hlower.{sd}', -.5), (f'Hcannon.{sd}', .4), (f'Htoe.{sd}', -1.))}}, tuple(loc)
    C.bake('death', 1.1, death, loop=False); C.settle('death', [o for o in bpy.data.objects if '__lod0__' in o.name]); return rig, info, C, bones

for sp in argv[1].split(','):
    bpy.ops.wm.read_factory_settings(use_empty=True); rig, info, C, bones = {'snake': viper, 'shark': shark, 'chicken': hen}.get(sp, lambda: animal(sp))(); export(rig, sp, info, C)
