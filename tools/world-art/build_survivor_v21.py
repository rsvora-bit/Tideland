# Tideland world art (v0.21): the survivor of the inventory with a layer for every worn item, the mesh of the player's shadow, and new people of the island.
# Original procedural sculpt; no external sources. The items follow the project's own icons. Rig, weapons and clips come from scavenger.py.
#   blender -b --factory-startup -P tools/world-art/build_survivor_v21.py -- <outDir> survivor|people|shadow [preview.png]
# Nodes: survivor__lod0__<slot>__<part>, shadow, islandScavenger__lod<k>__<slot>__<role>. Slots: skin eye canvas leather steel. Facing Blender +Y, feet on z = 0.
import sys, os
HERE = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index('-P') + 1])); MODE = sys.argv[sys.argv.index('--') + 2]; SHOT = (sys.argv[sys.argv.index('--') + 3:] + [None])[0]
exec(compile(open(os.path.join(HERE, 'build_animals.py')).read().replace("if __name__ == '__main__':", "if False:"), 'build_animals.py', 'exec'))
src = open(os.path.join(HERE, 'scavenger.py')).read(); mark = '    J2 = {k: join(v, k) for k, v in parts.items()}'; assert src.count(mark) == 1
src = src.replace(mark, '    dress(parts, rig, bones, dict(fl=fl, fr=fr, box=box, tube=tube, wr=wr, vary=vary, armx=armx)); BUDGET = globals()["BUDGET"]\n' + mark).replace("budget.get(k) or", "BUDGET.get(k) or budget.get(k) or")
end = "    C.bake('walk', 1.10,"; assert src.count(end) == 1
src = src.replace(end, "    C.bake('crouch', 3.0, lambda t: crouched(t, plant, arms)); C.bake('crouch_walk', 1.30, hgait(.44, .62, .05, .010, .42, .35, .75, crouch=.30))\n" + end)
exec(compile(src, 'scavenger.py', 'exec')); BUDGET = {}
def crouched(t, plant, arms):
    b = math.sin(t * math.tau); loc = (0, -.05, -.33 + .004 * b); p = {'hips': rel(rx(-.30)), 'spine': rel(rx(-.16 + .01 * b)), 'chest': rel(rx(-.10)), 'neck': rel(rx(.26)), 'head': rel(rx(.22))}; plant(p, loc, foot={'HL': (.10, 0), 'HR': (-.12, 0)}); arms(p, 0, .95, .05); return p, loc

# ---- tools ----
def ring(bm, pts): vs = [bm.verts.new(p) for p in pts]; return vs
def seg_region(p):
    a = abs(p.x)
    if a > .185 + max(0, 1.34 - p.z) * .13: return 'arm'
    return 'leg' if p.z < .86 else 'torso'
def cut(src, field, off, name, smooth=0, wrinkle=None, rim=.005, inner=0):
    """A garment out of the surface of the body: the part where field > 0, hem drawn exactly onto field = 0, pushed out by off(p, n). Weights come along."""
    o = src.copy(); o.data = src.data.copy(); o.name = name; bpy.context.scene.collection.objects.link(o); o.modifiers.clear(); [o.data.color_attributes.remove(c) for c in list(o.data.color_attributes)]; [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]
    b = bmesh.new(); b.from_mesh(o.data); F = {v: field(v.co, v.normal) for v in b.verts}; bmesh.ops.delete(b, geom=[f for f in b.faces if sum(F[v] > 0 for v in f.verts) < 2], context='FACES')
    for _ in range(2):  # loose teeth of the hem
        bmesh.ops.delete(b, geom=[f for f in b.faces if sum(e.is_boundary for e in f.edges) >= 3], context='FACES')
    bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS'); b.normal_update(); N = {v: v.normal.copy() for v in b.verts}; edge = [v for v in b.verts if v.is_boundary]
    for v in edge:
        for _ in range(4):
            f = field(v.co, N[v]); g = V([(field(v.co + d * .004, N[v]) - field(v.co - d * .004, N[v])) / .008 for d in (X, Y, Z)]); g -= N[v] * g.dot(N[v]); L = g.length_squared
            if L < 1e-4: break
            s = g * (f / L); v.co -= s if s.length < .012 else s.normalized() * .012
    for _ in range(3): new = {v: sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), V((0, 0, 0))) / 2 for v in edge if sum(e.is_boundary for e in v.link_edges) == 2}; [setattr(v, 'co', v.co.lerp(c, .5)) for v, c in new.items()]
    for v in b.verts: v.co += N[v] * off(v.co, N[v])
    inside = [v for v in b.verts if not v.is_boundary]
    for _ in range(smooth): bmesh.ops.smooth_vert(b, verts=inside, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    b.normal_update()
    if wrinkle: W = {v: wrinkle(v.co, v.normal) for v in b.verts}; [setattr(v, 'co', v.co + v.normal * w) for v, w in W.items()]
    b.to_mesh(o.data); b.free(); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = rim; s.offset = -1; s.use_rim = True; s.use_rim_only = True; groups = [g.name for g in o.vertex_groups]; apply(o)
    for p in o.data.polygons: p.use_smooth = True
    return o
def cloth(o, col, uv=.30, segs=None, bones=None, extra=None):
    paint(o, (lambda p, n: tuple(x * k for x, k in zip(col(p, n), extra(p, n)))) if extra else col); (fur_uv(o, bones, uv, segs=segs) if segs else box_uv(o, uv)); return o

class Wardrobe:
    """The body and everything that can be worn. put(part, slot, object) collects the pieces; a part is an item or a piece of the body."""
    def __init__(s, rig, bones, K):
        s.rig, s.bones, s.K = rig, [b for b in bones if b[0] != 'nock'], K; s.parts = {}; s.body(); s.head()
    def put(s, part, slot, o): s.parts.setdefault((part, slot), []).append(o); return o
    def rigid(s, part, slot, b, bone, col, tile=.4, amt=.3):
        o = obj(b, 'k'); rigid(o, s.rig, bone); paint(o, s.K['vary'](col, amt, 16) if not callable(col) else col); box_uv(o, tile); return s.put(part, slot, o)
    def segs(s): return [('t', V((0, 0, .8)), V((0, 0, 1.45)))] + [(k + str(sx), V((x * sx, y, z)), V((x2 * sx, y2, z2))) for sx in (1, -1) for k, x, y, z, x2, y2, z2 in (('u', .20, -.005, 1.37, .295, -.035, 1.13), ('f', .295, -.035, 1.13, .35, .015, .885), ('l', .09, 0, .84, .125, -.01, .10))]
    def allow(s, n, p):
        armx = s.K['armx']; k = n[:-2]; limb = k in ('upperarm', 'forearm'); leg = k in ('thigh', 'shin', 'foot', 'toe')
        if k == 'hand': return p.z < .93 and armx(p)
        if limb: return armx(p) or (p.z > 1.30 and abs(p.x) > .12)
        if armx(p) and p.z < 1.25: return False
        if leg: return p.z < .99 and (k != 'foot' or p.z < .20) and (k != 'toe' or p.z < .09)
        if n == 'hips': return .74 < p.z < 1.14
        if n == 'head': return p.z > 1.52
        if n == 'neck': return p.z > 1.42
        return p.z > .96
    def body(s):
        b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((.0, .845, .145, .098), (-.006, .90, .166, .116), (-.006, .95, .166, .114), (0, 1.03, .149, .099), (.003, 1.10, .142, .094), (.004, 1.18, .152, .102), (.004, 1.27, .171, .114), (.0, 1.34, .176, .110), (-.004, 1.395, .150, .092), (-.006, 1.435, .112, .076), (-.005, 1.47, .076, .068), (.000, 1.51, .063, .065), (.004, 1.55, .061, .067), (.006, 1.58, .058, .066))], 26)
        for sx in (1, -1):
            F = lambda x, y, z: (x * sx, y, z)
            loft(b, [(F(.075, .062, 1.305), .062, .048), (F(.085, .070, 1.27), .064, .042), (F(.080, .066, 1.235), .052, .030)], 14); loft(b, [(F(.09, -.055, 1.36), .070, .040), (F(.095, -.066, 1.29), .070, .040), (F(.085, -.058, 1.20), .056, .032)], 14)
            loft(b, [(F(.05, -.010, 1.425), .046, .052), (F(.115, -.008, 1.415), .054, .058), (F(.170, -.008, 1.390), .060, .064), (F(.208, -.012, 1.340), .056, .062), (F(.240, -.020, 1.26), .047, .053), (F(.275, -.031, 1.17), .042, .047), (F(.296, -.036, 1.12), .040, .042), (F(.312, -.026, 1.06), .043, .045), (F(.332, -.006, .97), .034, .037), (F(.347, .012, .895), .025, .031), (F(.350, .015, .875), .023, .031)], 16)
            loft(b, [(F(.080, -.004, .905), .086, .110), (F(.096, .004, .80), .083, .097), (F(.107, .016, .66), .071, .081), (F(.117, .026, .53), .056, .063), (F(.119, .025, .48), .054, .058), (F(.122, .000, .38), .056, .064), (F(.124, -.011, .27), .044, .050), (F(.125, -.016, .15), .033, .039), (F(.125, -.016, .085), .035, .044)], 16)
            loft(b, [(F(.125, -.066, .030), .024, .024), (F(.125, -.046, .040), .034, .038), (F(.125, .00, .050), .037, .048), (F(.126, .05, .040), .041, .038), (F(.128, .10, .028), .046, .026), (F(.129, .140, .021), .044, .019)], 14)
            for q, (dx, ln, r) in enumerate(((-.030, .062, .0145), (-.008, .060, .0105), (.010, .052, .010), (.026, .042, .0095), (.039, .030, .009))): loft(b, [(F(.128 + dx, .120 + (0 if q < 3 else -.012), .019), r, r), (F(.128 + dx, .120 + ln * .7, .018), r, r * .95), (F(.128 + dx, .120 + ln, .012), r * .75, r * .7)], 8)
        o = fuse(b, .0062, 9, 'body')
        for v in o.data.vertices: v.co.z = max(0, v.co.z)
        skin(o, s.rig, s.bones, s.allow, 4); s.B = o; tone = s.K['vary']((.40, .245, .165), .16, 18); s.tone = tone
        paint(o, lambda p, n: mix(tone(p, n), (.30, .13, .08), .30 * sst(.05, .0, abs(p.z - .49)) * (n.y > .2) + .25 * sst(.05, 0, abs(p.z - 1.12)) * (n.y < -.2) + .22 * sst(.05, 0, p.z))); box_uv(o, .3); s.put('body', 'skin', o)
        for sd, sx in (('L', 1), ('R', -1)):
            b = bmesh.new(); F = lambda x, y, z: V((x * sx, y, z)); loft(b, [(F(.347, .012, .905), .0245, .030), (F(.350, .015, .880), .0225, .030), (F(.354, .022, .850), .0185, .038), (F(.357, .030, .820), .0165, .0425), (F(.357, .034, .795), .0145, .041)], 14)
            for q, L in enumerate((.058, .074, .080, .070)):
                y = .034 + (q - 1.5) * .0208; r = .0088 if q else .0078; loft(b, [(F(.357, y, .805), r * 1.1, r * 1.1), (F(.358, y, .805 - L * .45), r * 1.02, r), (F(.352, y, .805 - L * .78), r * .95, r * .95), (F(.342, y, .805 - L), r * .85, r * .85), (F(.337, y, .800 - L * 1.05), r * .5, r * .5)], 8, Y)
            loft(b, [(F(.350, .040, .870), .014, .017), (F(.346, .064, .842), .0125, .0135), (F(.341, .078, .812), .0108, .0115), (F(.337, .083, .790), .0098, .010), (F(.335, .084, .780), .006, .006)], 9, Y); g = fuse(b, .0042, 3, 'hand')
            g.vertex_groups.new(name=f'forearm.{sd}'); g.vertex_groups.new(name=f'hand.{sd}')
            for v in g.data.vertices: w = sst(.905, .87, v.co.z); g.vertex_groups[f'hand.{sd}'].add([v.index], w, 'REPLACE'); g.vertex_groups[f'forearm.{sd}'].add([v.index], 1 - w, 'REPLACE')
            bind(g, s.rig); s.hands = getattr(s, 'hands', {}); s.hands[sd] = g; paint(g, lambda p, n: mix(tone(p, n), (.30, .13, .08), .30 * sst(.80, .74, p.z))); box_uv(g, .3); s.put('hands', 'skin', g)
    def head(s):
        b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((.004, 1.50, .046, .052), (.008, 1.555, .050, .060), (.016, 1.582, .054, .074), (.012, 1.612, .063, .085), (.007, 1.638, .0705, .092), (.002, 1.665, .0745, .096), (-.004, 1.705, .0765, .098), (-.006, 1.745, .068, .088), (-.006, 1.772, .046, .060), (-.006, 1.785, .018, .024))], 24)
        loft(b, [((0, .068, 1.588), .030, .018), ((0, .077, 1.575), .025, .014), ((0, .068, 1.562), .018, .012)], 12)  # chin
        loft(b, [((0, .090, 1.676), .0085, .008), ((0, .099, 1.655), .009, .0095), ((0, .108, 1.634), .0115, .0105), ((0, .100, 1.624), .0135, .008)], 10)  # nose
        [loft(b, [((x * .001, .0925 - (x * .001) ** 2 * 26 + dy, z + abs(x) * -.00006), r * (1 - (abs(x) / 27) ** 2 * .7), r * (1 - (abs(x) / 27) ** 2 * .7)) for x in range(-24, 25, 6)], 8, Z) for z, r, dy in ((1.6045, .0048, .0), (1.5960, .0056, -.001))]  # lips
        for sx in (1, -1):
            loft(b, [((.010 * sx, .092, 1.680), .008, .0075), ((.034 * sx, .090, 1.684), .010, .0075), ((.056 * sx, .072, 1.678), .009, .008)], 8); loft(b, [((.036 * sx, .070, 1.636), .017, .016), ((.056 * sx, .048, 1.642), .016, .018)], 10); loft(b, [((.050 * sx, .026, 1.590), .012, .018), ((.030 * sx, .062, 1.576), .014, .014)], 10)
            loft(b, [((.074 * sx, -.004, 1.625), .006, .008), ((.080 * sx, -.010, 1.645), .008, .014), ((.083 * sx, -.012, 1.668), .008, .017), ((.080 * sx, -.010, 1.684), .006, .010)], 10)
        def carve(p, n):
            e = (V((abs(p.x), p.y, p.z)) - V((.0335, .094, 1.655))); m = math.hypot(p.x / .024, (p.z - 1.6005) / .0020); return -.0125 * math.exp(-((e.x / .015) ** 2 + (e.z / .0095) ** 2)) * (p.y > .05) - .0028 * math.exp(-m * m) * (p.y > .06)
        h = fuse(b, .0044, 5, 'head', carve); rigid(h, s.rig, 'head'); s.H = h; tone = s.tone; w = lambda p, a, b_, c, r: math.exp(-(((abs(p.x) - a) / r[0]) ** 2 + ((p.z - c) / r[1]) ** 2)) * (p.y > b_)
        def face(p, n):
            c = tone(p, n); c = mix(c, (.42, .16, .11), .5 * w(p, 0, .07, 1.601, (.022, .007))); c = mix(c, (.42, .19, .13), .30 * w(p, 0, .09, 1.632, (.014, .010)) + .25 * w(p, .045, .04, 1.630, (.018, .014))); c = mix(c, (.16, .10, .07), .40 * w(p, .0335, .06, 1.655, (.018, .012)))
            c = mix(c, (.07, .045, .03), .85 * w(p, .035, .06, 1.6815, (.017, .0036)) if abs(p.x) > .010 else 0); return mix(c, (.17, .13, .105), .34 * (noise.noise(p * 260) * .5 + .7) * sst(1.622, 1.600, p.z + abs(p.x) * -.30) * sst(1.555, 1.575, p.z) * (p.y > .015))
        paint(h, face); box_uv(h, .3); s.put('head', 'skin', h)
        for sx in (1, -1):
            c0 = V((.0335 * sx, .0790, 1.6545)); b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=16, v_segments=12, radius=.0122); bmesh.ops.translate(b, vec=c0, verts=b.verts); d0 = V((-.03 * sx, 1, 0)).normalized()
            s.rigid('head', 'eye', b, 'head', lambda p, n, c0=c0, d0=d0: (.010, .010, .010) if (p - c0).normalized().dot(d0) > .965 else (.13, .16, .13) if (p - c0).normalized().dot(d0) > .86 else (.50, .47, .43), .5)
            for up in (1, -1): b = bmesh.new(); q = 7; loft(b, [((.0335 * sx + (k / (q - 1) - .5) * .031, .0905 - abs(k / (q - 1) - .5) ** 2 * .040, 1.6545 + up * (.0062 - abs(k / (q - 1) - .5) ** 2 * .023)), .0030, .0030) for k in range(q)], 6, Z); s.rigid('head', 'skin', b, 'head', (.27, .150, .10) if up > 0 else (.33, .19, .13), .3)
        # short hair, cut from the skull
        def hair(p, n): side = abs(p.x); front = 1.726 - .115 * sst(.075, .0, p.y) + .006 * math.cos(p.x * 55); ear = math.hypot(p.y + .008, (p.z - 1.658) * .72) - .027; return min(p.z - max(front, 1.590 + .050 * sst(-.03, .03, p.y)), ear if side > .05 else 1)
        g = cut(h, hair, lambda p, n: .0045 + .0075 * sst(1.66, 1.75, p.z), 'hair', 0, lambda p, n: .0042 * noise.noise(V((p.x * 95, p.y * 26, p.z * 60))) + .003 * noise.noise(p * 34), .006); cloth(g, lambda p, n: tuple(x * (.7 + .9 * abs(noise.noise(V((p.x * 170, p.y * 30, p.z * 70))))) for x in (.085, .055, .036)), .2); s.put('hair', 'canvas', g)

    # ---- cloth on the body ----
    def neckline(s, p, r=.082, up=.095, z=1.475): return (math.hypot(p.x / r, (p.z - z) / (up if p.y > 0 else up * .55)) - 1) * .07
    def base(s):
        lim = lambda z: .148 + sst(1.33, 1.24, z) * .055
        t = cut(s.B, lambda p, n: -.05 if seg_region(p) == 'arm' and p.z < 1.36 else min(p.z - .915, s.neckline(p), lim(p.z) - abs(p.x)) if p.z < 1.50 else -.05, lambda p, n: .0055 + .004 * sst(1.2, 1.05, p.z), 'tank', 5, s.K['wr'](.0035, 15)); cloth(t, s.K['vary']((.40, .39, .355), .20), .26, s.segs(), s.bones); s.put('tank', 'canvas', t)
        q = cut(s.B, lambda p, n: -.05 if seg_region(p) == 'arm' else min(.985 - p.z, p.z - .655), lambda p, n: .0068 + .006 * sst(.80, .66, p.z), 'shorts', 9, s.K['wr'](.003, 15)); cloth(q, s.K['vary']((.105, .125, .145), .22), .26, s.segs(), s.bones, lambda p, n: (1.5,) * 3 if p.z > .955 else (.75,) * 3 if p.z < .672 else (1,) * 3); s.put('shorts', 'canvas', q)
        for sx, sd in ((1, 'L'), (-1, 'R')):
            b = bmesh.new(); [loft(b, [(V((.3435 * sx + .0012 * k * sx, .008 + .0025 * k, .915 - .010 * k + d)), .0305 + .001 * (k % 2), .0355 + .001 * (k % 2)) for d in (.006, -.006)], 16) for k in range(4)]; s.rigid('wraps', 'canvas', b, f'forearm.{sd}', (.42, .39, .31), .26)
    def top(s, part, col, thick, hem, cuff, uv=.30, wr=.0036, collar=None, sleeve=True, slot='canvas', trim=None, neck=.078, loose=.010):
        """A garment with sleeves: thick from the skin, down to hem, sleeves to cuff."""
        f = lambda p, n: ((p.z - cuff) if sleeve else -.05) if seg_region(p) == 'arm' and p.z < (1.28 if sleeve else 1.36) else min(p.z - hem, s.neckline(p, neck, .070, 1.478), 1.495 - p.z, 1 if sleeve else .172 + sst(1.33, 1.24, p.z) * .03 - abs(p.x))
        o = cut(s.B, f, lambda p, n: thick + loose * sst(1.26, 1.10, p.z) + (.013 * sst(1.04, .97, p.z) if seg_region(p) != 'arm' else .005), part, 7, s.K['wr'](wr, 13), .007)
        cloth(o, s.K['vary'](col), uv, s.segs(), s.bones, trim); return s.put(part, slot, o)
    def collar(s, part, col, r=.074, z=1.468, h=.030, t=.012, slot='canvas', bone='neck', fat=0):
        b = bmesh.new(); loft(b, [((0, -.004 + q[0], z + q[1]), r + q[2], r * .98 + q[2]) for q in ((0, -.022, .014 + t), (0, 0, .004 + t), (0, h * .6, t + fat), (0, h, t * .8 + fat), (0, h + .004, t * .2), (0, h * .5, -.002), (0, -.02, 0))], 26); return s.rigid(part, slot, b, 'chest', col, .26)
    def belt(s, part, col, z0=.945, z1=.982, off=.0185, buckle=(.42, .42, .41)):
        o = cut(s.B, lambda p, n: -.05 if seg_region(p) == 'arm' else min(z1 - p.z, p.z - z0), lambda p, n: off, 'belt', 6, None, .006); cloth(o, s.K['vary'](col), .4); s.put(part, 'leather', o)
        if buckle: s.rigid(part, 'steel', s.K['box']((0, s.front(0, (z0 + z1) / 2) + off + .003, (z0 + z1) / 2), (.024, .005, .021), .003), 'hips', buckle)
    def front(s, x, z, back=False):
        hit = s.B.ray_cast(V((x, -1 if back else 1, z)), V((0, 1 if back else -1, 0))); return hit[1].y
    def on(s, x, z, off, back=False, tilt=True):
        """Place and turn of something flat on the chest or on the back."""
        d = -1 if back else 1; hit = s.B.ray_cast(V((x, d, z)), V((0, -d, 0))); q0 = [s.front(x + dx, z + dz, back) for dx, dz in ((.03, 0), (-.03, 0), (0, .03), (0, -.03))]; n = V((-(q0[0] - q0[1]) / .06 * d, 1, -(q0[2] - q0[3]) / .06 * d)); n = V((n.x, d, n.z)).normalized(); return hit[1] + n * off, Y.rotation_difference(n) if d > 0 else (Quaternion(Z, math.pi) @ Y.rotation_difference(Quaternion(Z, -math.pi) @ n))
    def shirt(s):
        s.top('shirt', (.42, .385, .285), .0125, .845, .915, trim=lambda p, n: (.80,) * 3 if seg_region(p) == 'arm' and p.z < .945 and p.z < 1.2 else (.62,) * 3 if abs(p.x) < .004 and n.y > .3 else (1,) * 3); s.collar('shirt', (.38, .345, .25), h=.024, t=.010)
        for sx, sd in ((1, 'L'), (-1, 'R')): b = bmesh.new(); loft(b, [(V((.3395 * sx, .001, .955)), .041, .045), (V((.3415 * sx, .004, .945)), .045, .049), (V((.346 * sx, .010, .905)), .043, .047), (V((.347 * sx, .011, .900)), .036, .040)], 18); s.rigid('shirt', 'canvas', b, f'forearm.{sd}', (.36, .33, .24), .26)
        for k in range(5): b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=8, v_segments=6, radius=.0062); z = 1.37 - k * .095; bmesh.ops.translate(b, vec=V((0, s.front(0, z) + .021 + .010 * sst(1.26, 1.1, z), z)), verts=b.verts); s.rigid('shirt', 'steel', b, 'chest' if z > 1.2 else 'spine' if z > 1.02 else 'hips', (.20, .20, .19))
    def warmJacket(s):
        s.top('warmJacket', (.330, .190, .095), .024, .822, .905, wr=.0055, loose=.013, trim=lambda p, n: (.5,) * 3 if abs(p.x) < .006 and n.y > .3 else (.72,) * 3 if seg_region(p) != 'arm' and p.z < .852 else (1,) * 3); s.collar('warmJacket', (.52, .46, .35), r=.080, z=1.462, h=.044, t=.022, fat=.006)
        for sx, sd in ((1, 'L'), (-1, 'R')):
            b = bmesh.new(); loft(b, [(V((.340 * sx, .002, .945)), .046, .049), (V((.343 * sx, .006, .930)), .053, .056), (V((.347 * sx, .011, .905)), .052, .055), (V((.349 * sx, .014, .893)), .043, .046)], 18); s.rigid('warmJacket', 'canvas', b, f'forearm.{sd}', (.52, .46, .35), .22)
            c, q = s.on(.088 * sx, 1.02, .043); s.rigid('warmJacket', 'canvas', s.K['box'](c, (.050, .010, .055), .010, q), 'spine', (.290, .165, .080), .3); s.rigid('warmJacket', 'canvas', s.K['box'](c + V((0, .006, .050)), (.054, .010, .016), .006, q), 'spine', (.250, .140, .068), .3)
    def rainCape(s):
        b = bmesh.new(); n = 72; prof = ((1.478, .074, .076), (1.462, .118, .100), (1.448, .204, .128), (1.418, .266, .150), (1.33, .290, .164), (1.21, .330, .182), (1.08, .362, .198), (.96, .392, .212), (.86, .412, .224), (.80, .420, .230)); prev = None
        for i, (z, a, d) in enumerate(prof):
            u = max(0, (1.40 - z) / .6); r = [b.verts.new((math.sin(k / n * math.tau) * (a + u * .020 * math.sin(k / n * math.tau * 9 + 1)), math.cos(k / n * math.tau) * (d + u * .026 * math.sin(k / n * math.tau * 9 + 1)) - .006, z + (.018 * u * math.cos(k / n * math.tau * 9 + 1.6)))) for k in range(n)]
            if prev: [b.faces.new((prev[k], r[k], r[(k + 1) % n], prev[(k + 1) % n])) for k in range(n)]
            prev = r
        o = obj(b, 'cape'); m = o.modifiers.new('u', 'SUBSURF'); m.levels = 1; m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .005; m.offset = -1; apply(o); skin(o, s.rig, s.bones, lambda n, p: n in ('chest', 'spine') or (n[:-2] in ('upperarm', 'forearm') and abs(p.x) > .14 and p.z < 1.38), 3)
        cloth(o, s.K['vary']((.24, .32, .315), .3), .30, extra=lambda p, n: (.55,) * 3 if abs(p.x) < .006 and p.y > 0 else (.8,) * 3 if p.z < .83 else (1,) * 3); s.put('rainCape', 'canvas', o)
        b = bmesh.new(); loft(b, [((0, -.012, 1.447), .110, .104), ((0, -.022, 1.462), .124, .122), ((0, -.030, 1.492), .118, .120), ((0, -.022, 1.510), .098, .100), ((0, -.012, 1.500), .080, .082), ((0, -.008, 1.470), .074, .076)], 30); s.rigid('rainCape', 'canvas', b, 'chest', (.21, .285, .28), .28)
        for sx in (1, -1): s.rigid('rainCape', 'canvas', s.K['tube']([V((.012 * sx, .116, 1.47)), V((.022 * sx, .148, 1.42)), V((.018 * sx, .166, 1.35)), V((.026 * sx, .180, 1.29))], .0035, 6), 'chest', (.50, .45, .34), .2)
    def vest(s, part, col, plates, strap=(.20, .115, .065)):
        s.top(part, col, .021, .925, 0, sleeve=False, neck=.092, wr=.004, loose=.004)
        for x, z, w, h, c, back in plates: at, q = s.on(x, z, .031, back); s.plate(part, at, q, w, h, c, 'chest' if z > 1.19 else 'spine')
        for sx in (1, -1):
            for back in (False, True): pts = [s.on(.098 * sx, z, .0345, back)[0] for z in (1.36, 1.26, 1.14, 1.03, .955)]; s.strip(part, 'leather', pts, .014, 'chest', strap, Y if not back else -Y)
            top_ = [V((.098 * sx, y, z)) for y, z in ((s.front(.098 * sx, 1.36) + .031, 1.36), (.075, 1.445), (.02, 1.475), (-.04, 1.470), (s.front(.098 * sx, 1.36, True) - .031, 1.36))]; s.strip(part, 'leather', top_, .015, 'chest', strap, Z)
    def strip(s, part, slot, ps, w, bone, col, up):
        b = bmesh.new(); pr = None
        for i, p in enumerate(ps): d = (ps[min(i + 1, len(ps) - 1)] - ps[max(0, i - 1)]).normalized(); sd = d.cross(up).normalized() if abs(d.dot(up)) < .95 else X.copy(); r = (b.verts.new(p - sd * w), b.verts.new(p + sd * w)); pr and b.faces.new((pr[0], pr[1], r[1], r[0])); pr = r
        bmesh.ops.solidify(b, geom=b.faces[:], thickness=.006); s.rigid(part, slot, b, bone, col)
    def plate(s, part, at, q, w, h, col, bone, rivets=True, bend=.9):
        """A sheet of steel hammered around the body, with rivets in its corners."""
        b = bmesh.new(); nx, nz = 6, 4; R = .22 / max(.2, bend); V_ = [[b.verts.new((math.sin((i / nx - .5) * 2 * w / R) * R, (math.cos((i / nx - .5) * 2 * w / R) - 1) * R, (j / nz - .5) * 2 * h)) for i in range(nx + 1)] for j in range(nz + 1)]
        for j in range(nz): [b.faces.new((V_[j][i], V_[j][i + 1], V_[j + 1][i + 1], V_[j + 1][i])) for i in range(nx)]
        bmesh.ops.solidify(b, geom=b.faces[:], thickness=.006); bmesh.ops.transform(b, matrix=Matrix.Translation(at) @ q.to_matrix().to_4x4(), verts=b.verts); rust = lambda p, n: mix(tuple(c * 1.35 for c in col[0]), tuple(c * 1.35 for c in col[1]), sst(.05, .35, noise.fractal(p * 16, .8, 2, 3))) if isinstance(col[0], tuple) else s.K['vary'](col, .35, 14)(p, n); s.rigid(part, 'steel', b, bone, rust)
        if rivets:
            for i in (-1, 1):
                for j in (-1, 1): x = i * (w - .012); b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=8, v_segments=5, radius=.0055); bmesh.ops.translate(b, vec=at + q @ V((math.sin(x / R) * R, (math.cos(x / R) - 1) * R + .003, j * (h - .012))), verts=b.verts); s.rigid(part, 'steel', b, bone, (.45, .43, .39))
    def salvageVest(s):
        g = ((.31, .34, .37), (.23, .20, .17)); s.vest('salvageVest', (.27, .27, .19), [(.066, 1.285, .058, .062, g, False), (-.066, 1.285, .058, .062, g, False), (0, 1.12, .105, .058, g, False), (0, 1.27, .115, .085, g, True)]); s.belt('salvageVest', (.20, .115, .065), .955, .985, .028)
    def yardPlate(s):
        r = ((.50, .135, .055), (.17, .25, .245)); t = ((.16, .27, .26), (.40, .13, .06)); s.vest('yardPlate', (.255, .26, .185), [(.068, 1.295, .062, .066, r, False), (-.068, 1.295, .062, .066, t, False), (.062, 1.13, .058, .072, t, False), (-.062, 1.13, .058, .072, r, False), (0, 1.29, .125, .080, r, True), (0, 1.11, .110, .070, t, True)])
        for sx, sd in ((1, 'L'), (-1, 'R')):
            for k in range(3): s.plate('yardPlate', V(((.262 + .015 * k) * sx, -.014, 1.372 - .046 * k)), Quaternion(Z, -sx * math.pi / 2) @ Quaternion(X, .55 - .17 * k), .066 - .004 * k, .030, r if k % 2 == 0 else t, f'upperarm.{sd}', False, 2.6)
    def pants(s, part='pants', col=(.215, .225, .155), belt=(.19, .11, .065)):
        o = cut(s.B, lambda p, n: -.05 if seg_region(p) == 'arm' else min(.978 - p.z, p.z - .125), lambda p, n: .0135 + .007 * sst(.75, .55, p.z) * sst(.2, .4, p.z) - .004 * sst(.36, .30, p.z), 'pants', 9, s.K['wr'](.0040, 13), .007); cloth(o, s.K['vary'](col), .30, s.segs(), s.bones, lambda p, n: (.6,) * 3 if p.z < .15 else (1,) * 3); s.put(part, 'canvas', o); s.belt(part, belt)
        for sx, sd in ((1, 'L'), (-1, 'R')): s.rigid(part, 'canvas', s.K['box']((.184 * sx, .010, .70), (.010, .058, .070), .009, Quaternion(Y, .05 * sx)), f'thigh.{sd}', tuple(c * .9 for c in col), .3); s.rigid(part, 'canvas', s.K['box']((.190 * sx, .010, .765), (.010, .062, .018), .007, Quaternion(Y, .05 * sx)), f'thigh.{sd}', tuple(c * .78 for c in col), .3)
    def boots(s, part='boots', col=(.21, .115, .065), sole=(.055, .055, .055), cuff=(.50, .44, .33), laces=True, shaft=1.0):
        for sd, sx in (('L', 1), ('R', -1)):
            x = .125 * sx; b = bmesh.new(); loft(b, [((x, -.010, .318), .071 * shaft, .076 * shaft), ((x, -.013, .22), .067 * shaft, .072 * shaft), ((x, -.016, .12), .055, .064), ((x, -.016, .06), .050, .058)], 18); loft(b, [((x, -.090, .055), .032, .038), ((x, -.066, .058), .048, .054), ((x, .01, .068), .050, .066), ((x + .002 * sx, .08, .055), .056, .052), ((x + .003 * sx, .145, .046), .056, .043), ((x + .003 * sx, .192, .038), .036, .030)], 18); o = fuse(b, .0085, 3, 'boot', s.K['wr'](.0022, 30))
            for v in o.data.vertices: v.co.z = max(.012, v.co.z)
            allow = lambda n, p, sd=sd: n in (f'shin.{sd}', f'foot.{sd}', f'toe.{sd}') and (p.z < .17 or n.startswith('shin')); skin(o, s.rig, s.bones, allow, 4); lc = s.K['vary'](col, .4, 14); paint(o, lambda p, n: tuple(c * (.72 if p.y > .125 or p.y < -.075 else 1) for c in lc(p, n))); box_uv(o, .45); s.put(part, 'leather', o)
            b = bmesh.new(); out = [(math.cos(k / 28 * math.tau), math.sin(k / 28 * math.tau)) for k in range(28)]; L = [[b.verts.new((x + c * (.056 if q > 0 else .050) * (1 + .10 * (q > 0) - .0 * q) * (1.0 if abs(q) < .95 else .9), .050 + q * .150, z)) for c, q in out] for z in (0, .020, .024)]; [b.faces.new((L[j][k], L[j][(k + 1) % 28], L[j + 1][(k + 1) % 28], L[j + 1][k])) for j in range(2) for k in range(28)]; b.faces.new(L[0][::-1]); b.faces.new(L[2]); o = obj(b, 'sole'); skin(o, s.rig, s.bones, lambda n, p, sd=sd: n in (f'foot.{sd}', f'toe.{sd}'), 4); paint(o, lambda p, n: sole); box_uv(o, .4); s.put(part, 'leather', o)
            if cuff: b = bmesh.new(); loft(b, [((x, -.010, .294), .068, .073), ((x, -.010, .302), .079, .084), ((x, -.010, .330), .080, .085), ((x, -.010, .340), .071, .076), ((x, -.010, .325), .060, .064)], 20); s.rigid(part, 'canvas', b, f'shin.{sd}', cuff, .22)
            if laces:
                for k in range(5): z = .272 - k * .036; y = .060 + .010 * k * (k > 2); s.rigid(part, 'canvas', s.K['tube']([V((x - .024, y - .010, z)), V((x, y + .004, z + (.008 if k % 2 else -.008))), V((x + .024, y - .010, z))], .0032, 6), f'shin.{sd}', (.50, .46, .37), .2)
    # ---- armour and gear ----
    def roadsignKilt(s, part='roadsignKilt'):
        """Our own apron of armour: three rows of overlapping plates of sheet steel on a leather skirt."""
        o = cut(s.B, lambda p, n: -.05 if seg_region(p) == 'arm' else min(.978 - p.z, p.z - .60), lambda p, n: .0125, 'under', 9, s.K['wr'](.004, 13), .006); cloth(o, s.K['vary']((.15, .145, .125)), .30, s.segs(), s.bones); s.put(part, 'canvas', o); s.belt(part, (.21, .11, .06), .930, .978, .034, (.46, .33, .10))
        for row in range(3):
            for k in range(12):
                a = (k + .5 * (row % 2)) / 12 * math.tau; g = .010 * (2 - row) + .012 * row; c = V((math.sin(a) * (.196 + g), math.cos(a) * (.150 + g) - .004, .900 - .066 * row)); col = ((.13, .23, .24), (.31, .14, .07)) if (k + row) % 3 else ((.34, .36, .36), (.30, .14, .07)); s.plate(part, c, Quaternion(Z, -a) @ Quaternion(X, .10), .052, .042, col, 'hips', False, 1.6)
    def fieldPack(s):
        P = lambda x, y, z: V((x, -.105 - y, 1.16 + z)); o_ = (.25, .255, .17); d_ = (.205, .21, .14); l_ = (.20, .105, .06)
        def bag(c, h, col, bev, k=.010):
            b = s.K['box'](c, h, bev); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=3, use_grid_fill=True); o = obj(b, 'bag'); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .011; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 6; apply(o); w = s.K['wr'](k, 12); ns = [v.normal.copy() for v in o.data.vertices]
            for v, n in zip(o.data.vertices, ns): v.co += n * w(v.co, n)
            rigid(o, s.rig, 'chest'); paint(o, s.K['vary'](col)); box_uv(o, .30); s.put('fieldPack', 'canvas', o)
        bag(P(0, .115, 0), (.150, .092, .205), o_, .04); bag(P(0, .222, -.085), (.105, .034, .085), d_, .02, .006); bag(P(0, .120, .185), (.158, .105, .040), d_, .03, .006); bag(P(.168, .110, -.085), (.036, .062, .092), o_, .02, .006); bag(P(-.168, .110, -.085), (.036, .062, .092), o_, .02, .006)
        b = bmesh.new(); loft(b, [(P(x, .115, .285), r, r) for x, r in ((-.205, .040), (-.200, .060), (-.1, .064), (0, .062), (.1, .064), (.200, .060), (.205, .040))], 20, Z); s.rigid('fieldPack', 'canvas', b, 'chest', lambda p, n: tuple(1.2 * c * (.65 if abs(p.x) > .200 and int(math.hypot(p.y + .22, p.z - 1.445) * 130) % 2 else 1) for c in (.40, .150, .085)), .3)
        for sx in (1, -1):
            b = bmesh.new(); s.strip('fieldPack', 'leather', [P(.075 * sx, y, z) for y, z in ((.05, .32), (.12, .353), (.185, .32), (.232, .215), (.240, .10), (.258, .01))], .010, 'chest', l_, Y); s.rigid('fieldPack', 'steel', s.K['box'](P(.075 * sx, .252, .045), (.015, .004, .013), .002), 'chest', (.50, .36, .14))
            pts = [V((.100 * sx, y, z)) for y, z in ((-.140, 1.40), (-.085, 1.475), (.0, 1.492), (.070, 1.462))] + [s.on(.104 * sx, z, .036)[0] for z in (1.37, 1.28, 1.18)] + [V((.165 * sx, .070, 1.08)), V((.172 * sx, -.04, 1.03)), V((.13 * sx, -.13, 1.01))]; s.strip('fieldPack', 'leather', pts, .017, 'chest', l_, V((.25 * sx, .6, .75)))
    def divingTank(s):
        P = lambda x, y, z: V((x, -.118 - y, 1.17 + z)); yel, bl = (.55, .36, .035), (.055, .058, .060); b = bmesh.new(); loft(b, [(P(0, .095, z), r, r) for z, r in ((-.275, .070), (-.27, .082), (-.10, .083), (.0, .083), (.15, .083), (.195, .076), (.225, .052), (.240, .026), (.262, .022))], 28); s.rigid('divingTank', 'steel', b, 'chest', lambda p, n: tuple(1.3 * c for c in ((.55, .54, .50) if .055 < p.z - 1.17 < .100 else mix(yel, (.35, .22, .05), sst(.2, .5, noise.fractal(p * 12, .8, 2, 3))))), .4)
        b = bmesh.new(); loft(b, [(P(0, .095, z), r, r) for z, r in ((-.300, .080), (-.295, .088), (-.225, .089), (-.220, .083))], 28); s.rigid('divingTank', 'leather', b, 'chest', bl); s.rigid('divingTank', 'leather', s.K['box'](P(0, .008, .0), (.105, .012, .205), .012), 'chest', (.10, .105, .11)); s.rigid('divingTank', 'steel', s.K['tube']([P(-.045, .095, .275), P(.050, .095, .275)], .015, 12, Z), 'chest', (.40, .40, .39)); s.rigid('divingTank', 'steel', s.K['tube']([P(.050, .095, .275), P(.080, .095, .275)], .021, 12, Z), 'chest', (.48, .05, .035))
        for z in (-.09, .125): b = bmesh.new(); loft(b, [(P(0, .095, z + d), .0875, .0875) for d in (-.014, .014)], 28); s.rigid('divingTank', 'leather', b, 'chest', bl)
        s.rigid('divingTank', 'leather', s.K['tube']([P(-.045, .095, .275), P(-.10, .080, .30), P(-.165, .00, .27), P(-.180, -.12, .20), P(-.150, -.225, .12), P(-.095, -.262, .10)], .0095, 10), 'chest', bl); c, q = s.on(-.092, 1.265, .034); s.rigid('divingTank', 'steel', s.K['tube']([c, c + q @ V((0, .030, 0))], (.030, .026), 18, Z), 'chest', (.12, .125, .13))
        for sx in (1, -1): pts = [V((.092 * sx, y, z)) for y, z in ((-.125, 1.37), (-.085, 1.465), (.0, 1.488), (.070, 1.458))] + [s.on(.100 * sx, z, .024)[0] for z in (1.37, 1.27, 1.17)] + [V((.160 * sx, .066, 1.09)), V((.165 * sx, -.04, 1.05)), V((.11 * sx, -.12, 1.03))]; s.strip('divingTank', 'leather', pts, .018, 'chest', (.085, .09, .095), V((.25 * sx, .6, .75)))
        s.belt('divingTank', (.085, .09, .095), 1.02, 1.058, .018, None); s.rigid('divingTank', 'steel', s.K['box']((0, s.front(0, 1.04) + .022, 1.04), (.022, .005, .020), .003), 'spine', (.42, .42, .41))
    def divingFins(s):
        te, bl = (.035, .27, .30), (.055, .06, .065)
        for sd, sx in (('L', 1), ('R', -1)):
            x = .127 * sx; b = bmesh.new(); loft(b, [((x, -.030, .044), .046, .046), ((x, .02, .050), .050, .052), ((x, .08, .040), .056, .044), ((x, .145, .030), .058, .032), ((x, .20, .024), .052, .018)], 18); o = fuse(b, .008, 3, 'pocket')
            for v in o.data.vertices: v.co.z = max(.004, v.co.z)
            rigid(o, s.rig, f'foot.{sd}'); paint(o, s.K['vary'](bl)); box_uv(o, .4); s.put('divingFins', 'leather', o); b = bmesh.new(); nx, ny = 14, 14; G = [[b.verts.new((x + (i / nx - .5) * 2 * (.056 + .058 * j / ny) + .02 * sx * j / ny, .165 + .345 * j / ny + (.016 * math.cos((i / nx - .5) * math.tau * 1.5) if j == ny else 0), .020 + .010 * math.sin(j / ny * 3) + .004 * math.cos((i / nx - .5) * math.tau * 2))) for i in range(nx + 1)] for j in range(ny + 1)]; [b.faces.new((G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i])) for j in range(ny) for i in range(nx)]; bmesh.ops.solidify(b, geom=b.faces[:], thickness=.007); s.rigid('divingFins', 'leather', b, f'foot.{sd}', te, .5)
            for u in (-1, 1): s.rigid('divingFins', 'leather', s.K['tube']([V((x + .056 * u, .150, .024)), V((x + .086 * u + .01 * sx, .34, .034)), V((x + .115 * u + .02 * sx, .505, .026))], (.0095, .008, .006), 8, Z), f'foot.{sd}', bl); s.rigid('divingFins', 'leather', s.K['tube']([V((x + .022 * u, .19, .040)), V((x + .034 * u + .012 * sx, .42, .036))], (.006, .003), 6, Z), f'foot.{sd}', bl)
            s.rigid('divingFins', 'leather', s.K['tube']([V((x + .052, .020, .052)), V((x + .050, -.045, .060)), V((x + .025, -.082, .064)), V((x - .025, -.082, .064)), V((x - .050, -.045, .060)), V((x - .052, .020, .052))], .0075, 8, Z), f'foot.{sd}', (.10, .105, .11))
    # ---- heads ----
    def shell(s, part, slot, field, off, col, smooth=8, wrinkle=None, uv=.3, rim=.006, extra=None): o = cut(s.skull(), field, off, part, smooth, wrinkle, rim); cloth(o, col if callable(col) else s.K['vary'](col), uv, extra=extra); return s.put(part, slot, o)
    def skull(s):
        """The head without its features: what soft headwear lies on."""
        if not hasattr(s, 'S'): b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((-.004, 1.46, .072, .074), (.004, 1.52, .060, .068), (.012, 1.565, .064, .080), (.012, 1.60, .072, .092), (.004, 1.645, .080, .099), (-.002, 1.70, .081, .101), (-.006, 1.745, .072, .090), (-.006, 1.774, .048, .062), (-.006, 1.787, .018, .024))], 28); s.S = fuse(b, .0062, 6, 'skull'); s.S.vertex_groups.new(name='head').add(range(len(s.S.data.vertices)), 1, 'REPLACE'); s.S.hide_render = True
        return s.S
    def leatherCap(s, part='leatherCap', col=(.27, .125, .055)):
        s.shell(part, 'leather', lambda p, n: p.z - 1.700, lambda p, n: .012, col, 6, lambda p, n: -.0028 * math.exp(-(math.sin(math.atan2(p.x, p.y) * 3) * 9) ** 2) * (p.z < 1.785), .35); b = bmesh.new(); loft(b, [((0, 0, z), a, a * 1.24) for z, a in ((1.688, .086), (1.690, .097), (1.716, .098), (1.720, .088))], 30); s.rigid(part, 'canvas', b, 'head', (.52, .46, .35), .2)
        for sx in (1, -1): b = s.K['box']((.089 * sx, .004, 1.655), (.007, .036, .048), .006, Quaternion(Y, .05 * sx)); s.rigid(part, 'leather', b, 'head', tuple(c * .85 for c in col)); s.rigid(part, 'leather', s.K['tube']([V((.090 * sx, .006, 1.612)), V((.083 * sx, .030, 1.565)), V((.076 * sx, .052, 1.520))], .0030, 6), 'head', (.13, .07, .04))
        b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=10, v_segments=6, radius=.010); bmesh.ops.translate(b, vec=V((0, -.006, 1.801)), verts=b.verts); s.rigid(part, 'leather', b, 'head', (.16, .08, .04)); pass
    def clothHeadwrap(s, part='clothHeadwrap', col=(.47, .42, .31), face=False):
        s.shell(part, 'canvas', lambda p, n: p.z - 1.695, lambda p, n: .010, col, 5, s.K['wr'](.004, 24), .26)
        for k in range(5): z = 1.700 + k * .0155; t = .16 * math.sin(k * 2.3); r = .088 - .0022 * k * k * .45; ps = [V((math.sin(a) * r, math.cos(a) * r * 1.21 - .003, z + math.sin(a + k) * .008 + t * .02)) for a in [i / 26 * math.tau for i in range(27)]]; b = bmesh.new(); loft(b, [(p, .0125, .0085) for p in ps], 8, Z); s.rigid(part, 'canvas', b, 'head', tuple(c * (1 - .07 * (k % 2)) for c in col), .24)
        for dx, L in ((-.085, .13), (-.074, .10)): b = bmesh.new(); loft(b, [(V((dx, -.050 - .02 * q, 1.70 - L * q)), .006, .020 + .004 * q) for q in (0, .4, .8, 1)], 8, Y); s.rigid(part, 'canvas', b, 'head', col, .24)
    def scarf(s, part, col):
        b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((.0, 1.425, .122, .112), (.004, 1.45, .128, .118), (.004, 1.485, .100, .100), (.012, 1.52, .084, .096), (.020, 1.555, .078, .100), (.022, 1.59, .080, .104), (.020, 1.618, .082, .104), (.016, 1.628, .070, .088))], 26); o = fuse(b, .0080, 2, 'scarf', s.K['wr'](.007, 20)); skin(o, s.rig, s.bones, lambda n, p: n in ('chest', 'neck', 'head') and not (n == 'chest' and p.z > 1.50) and not (n == 'head' and p.z < 1.48), 4); paint(o, s.K['vary'](col, .3)); fur_uv(o, s.bones, .30, forced=('neck', V((0, 0, 1.44)), V((0, 0, 1.6)))); s.put(part, 'canvas', o)
    def visor(s, part, y, z, w, h, frame, glass, q=Quaternion()):
        b = bmesh.new(); n = 32; sq = lambda t, a: math.copysign(abs(math.cos(t)) ** .5, math.cos(t)) * a; sr = lambda t, a: math.copysign(abs(math.sin(t)) ** .5, math.sin(t)) * a; bend = lambda x: -x * x * 3.2; ps = [V((sq(t, w), y + bend(sq(t, w)), z + sr(t, h))) for t in [k / n * math.tau for k in range(n + 1)]]; loft(b, [(p, .0085, .011) for p in ps], 8, Y); s.rigid(part, 'leather', b, 'head', frame); b = bmesh.new(); c = b.verts.new((0, y + .004, z)); r = [b.verts.new(p + V((0, .002, 0))) for p in ps[:-1]]; [b.faces.new((c, r[k], r[(k + 1) % n])) for k in range(n)]; bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=2); s.rigid(part, 'eye', b, 'head', lambda p, n: mix(glass, (.60, .68, .68), .75 * sst(.012, .0, abs((p.x + (p.z - z) * .9) - .012))), .4)
    def filters(s, part, z=1.585, y=.098, col=(.07, .20, .20)):
        for sx in (1, -1): d = V((.55 * sx, .80, -.22)).normalized(); c = V((.034 * sx, y, z)); s.rigid(part, 'steel', s.K['tube']([c, c + d * .030], (.024, .027), 18), 'head', col); s.rigid(part, 'steel', s.K['tube']([c + d * .028, c + d * .042], (.029, .028), 18), 'head', (.36, .37, .37))
    def protectiveHood(s, part='protectiveHood', col=(.275, .28, .19)):
        b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((-.004, 1.405, .150, .120), (-.002, 1.445, .132, .112), (.004, 1.49, .098, .100), (.010, 1.545, .092, .106), (.008, 1.60, .100, .116), (.002, 1.66, .106, .122), (-.004, 1.72, .103, .118), (-.006, 1.775, .080, .092), (-.006, 1.808, .040, .046))], 28); o = fuse(b, .0085, 4, 'hood', s.K['wr'](.0065, 15)); skin(o, s.rig, s.bones, lambda n, p: n == 'head' and p.z > 1.47 or n == 'neck' and 1.43 < p.z < 1.56 or n == 'chest' and p.z < 1.50, 4); paint(o, s.K['vary'](col, .3)); box_uv(o, .28); s.put(part, 'canvas', o); s.visor(part, .134, 1.665, .064, .030, (.10, .105, .11), (.20, .33, .33)); s.filters(part, 1.590, .108)
    def divingMask(s):
        s.visor('divingMask', .122, 1.660, .064, .032, (.62, .20, .03), (.20, .36, .38)); o_ = (.60, .19, .03); bl = (.055, .06, .065); b = bmesh.new(); n = 26; ps = [V((math.copysign(abs(math.cos(t)) ** .5, math.cos(t)) * .060, .098 - (math.cos(t) * .060) ** 2 * 4.5, 1.660 + math.copysign(abs(math.sin(t)) ** .5, math.sin(t)) * .029)) for t in [k / n * math.tau for k in range(n + 1)]]; loft(b, [(p, .016, .010) for p in ps], 8, Y); s.rigid('divingMask', 'leather', b, 'head', bl)
        s.rigid('divingMask', 'leather', s.K['tube']([V((math.cos(a) * .090, math.sin(a) * .112 - .004, 1.665)) for a in [math.pi * (-.12 - .76 * -k / 14) * -1 if False else -.45 + (-2.24) * k / 14 for k in range(15)]], .0060, 8, Z), 'head', bl); s.rigid('divingMask', 'leather', s.K['tube']([V((.0, .108, 1.600)), V((.045, .100, 1.585)), V((.088, .060, 1.585)), V((.102, .030, 1.620)), V((.104, .015, 1.72)), V((.100, .000, 1.84))], .0095, 12), 'head', lambda p, n: tuple(1.3 * c for c in (bl if p.z > 1.805 or p.x < .055 else o_)))
        b = bmesh.new(); loft(b, [((0, .098, 1.640), .014, .010), ((0, .116, 1.625), .017, .011), ((0, .112, 1.612), .014, .008)], 10); s.rigid('divingMask', 'leather', b, 'head', bl)
    def coffeeCanHelmet(s): s.wardenHelmet('coffeeCanHelmet', True, (.46, .33, .10))
    def metalFacemask(s, part='metalFacemask'):
        """Our own face guard: one smooth bowed plate with a wide window behind wire and three louvres. No features of a face."""
        win = lambda p: max(abs(p.x) / .058, abs(p.z - 1.658) / .0155); f = lambda p, n: min(p.y - .030, .090 - abs(p.x), 1.745 - p.z, p.z - 1.560, (win(p) - 1) * .012) if p.y > 0 else -.05; col = lambda p, n: tuple(1.3 * c for c in mix((.13, .23, .24), (.31, .14, .07), sst(.18, .46, noise.fractal(p * 14, .8, 2, 3))))
        s.shell(part, 'steel', f, lambda p, n: .021, col, 5, None, .4, .006); hit = lambda x, z: s.skull().ray_cast(V((x, 1, z)), V((0, -1, 0)))[1].y
        for x in (-.036, -.012, .012, .036): s.rigid(part, 'steel', s.K['tube']([V((x, hit(x, z) + .021, z)) for z in (1.638, 1.658, 1.678)], .0022, 6), 'head', (.42, .42, .40))
        for k in range(3): z = 1.618 - k * .016; s.strip(part, 'steel', [V((x, hit(x, z) + .026, z)) for x in [(-.050 + .008 * k) + (.100 - .016 * k) * i / 8 for i in range(9)]], .0055, 'head', (.46, .33, .10), V((0, .8, .6)))
        for z in (1.700, 1.612): s.strip(part, 'leather', [V((math.cos(a) * .096, math.sin(a) * .118 - .002, z)) for a in [.10 - (math.pi + .20) * k / 18 for k in range(19)]], .009, 'head', (.21, .11, .06), Z.cross(X))
    def wardenHelmet(s, part, grille, tone=(.115, .215, .205)):
        """Our own helmet of the guards: a pressed dome with a ridge, a flared rim and a leather curtain; with a louvred face guard, or with goggles pushed up."""
        tea, ru = tone, (.30, .125, .06); col = lambda p, n: tuple(1.3 * c for c in mix(tea, ru, sst(.16, .46, noise.fractal(p * 15, .8, 2, 3)))); b = bmesh.new(); loft(b, [((0, -.004, z), a, a * 1.17) for z, a in ((1.690, .098), (1.688, .124), (1.697, .126), (1.706, .108), (1.735, .105), (1.768, .092), (1.795, .066), (1.808, .030))], 36); s.rigid(part, 'steel', b, 'head', col)
        s.rigid(part, 'steel', s.K['tube']([V((0, math.cos(a) * .128 - .004, 1.690 + math.sin(a) * .124)) for a in [k / 16 * math.pi for k in range(1, 16)]], .0085, 8, X), 'head', (.34, .35, .34)); s.shell(part, 'leather', lambda p, n: min(1.700 - p.z, p.z - 1.560 - .06 * sst(-.02, .05, p.y), .040 - p.y), lambda p, n: .016 + .012 * sst(1.68, 1.57, p.z), (.17, .10, .055), 4)
        for sx in (1, -1):
            b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=10, v_segments=6, radius=.011); bmesh.ops.translate(b, vec=V((.110 * sx, .0, 1.712)), verts=b.verts); s.rigid(part, 'steel', b, 'head', (.45, .42, .36))
        if grille:
            for k in range(5): z = 1.678 - k * .021; r = .101 - .004 * k; w = .95 - .06 * k; s.strip(part, 'steel', [V((math.sin(a) * r, math.cos(a) * r * 1.20 + .010, z)) for a in [(-w + 2 * w * i / 12) for i in range(13)]], .0075, 'head', (.30, .32, .32), V((0, .75, .66)))
            for sx in (-1, 0, 1): s.rigid(part, 'steel', s.K['tube']([V((math.sin(.62 * sx) * r, math.cos(.62 * sx) * r * 1.20 + .013, z)) for z, r in ((1.695, .102), (1.63, .095), (1.588, .086))], .0050, 8), 'head', (.26, .27, .27))
        else:
            for sx in (1, -1): b = bmesh.new(); loft(b, [(V((.036 * sx, .108, 1.728)), .027, .025), (V((.037 * sx, .136, 1.732)), .026, .024)], 18, Z); s.rigid(part, 'leather', b, 'head', (.10, .09, .08)); b = bmesh.new(); loft(b, [(V((.037 * sx, .134, 1.732)), .021, .019), (V((.037 * sx, .139, 1.733)), .019, .017)], 18, Z); s.rigid(part, 'eye', b, 'head', (.36, .20, .05))
    # ---- the whole suit ----
    def hazmatSuit(s):
        y_, bl = (.60, .43, .045), (.050, .052, .055); P = 'hazmatSuit'; o = cut(s.B, lambda p, n: min(1.50 - p.z, p.z - .10) if seg_region(p) != 'arm' or p.z > 1.28 else p.z - .895, lambda p, n: .024 + .010 * sst(1.26, 1.1, p.z) * (seg_region(p) == 'torso') + .006 * sst(.8, .5, p.z), 'suit', 10, s.K['wr'](.0085, 11), .008); cloth(o, s.K['vary'](y_, .22), .32, s.segs(), s.bones, lambda p, n: (.75,) * 3 if .93 < p.z < .95 else (1,) * 3); s.put(P, 'canvas', o)
        b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((-.004, 1.430, .130, .112), (-.002, 1.47, .116, .108), (.006, 1.53, .102, .110), (.008, 1.60, .108, .122), (.002, 1.67, .112, .128), (-.004, 1.73, .107, .122), (-.006, 1.785, .082, .094), (-.006, 1.818, .040, .046))], 28); o = fuse(b, .0085, 4, 'hood', s.K['wr'](.006, 13)); skin(o, s.rig, s.bones, lambda n, p: n == 'head' and p.z > 1.49 or n == 'neck' and 1.43 < p.z < 1.56 or n == 'chest' and p.z < 1.50, 4); paint(o, s.K['vary'](y_, .22)); box_uv(o, .3); s.put(P, 'canvas', o); s.visor(P, .140, 1.668, .070, .042, bl, (.10, .20, .22)); s.filters(P, 1.578, .108, (.085, .09, .095))
        for k in range(11): z = 1.42 - k * .042; s.rigid(P, 'steel', s.K['box']((0, s.front(0, z) + .034 + .010 * sst(1.26, 1.1, z), z), (.010, .005, .022), .002), 'chest' if z > 1.2 else 'spine' if z > 1.02 else 'hips', (.15, .155, .16) if k else (.45, .45, .44))
        for sx, sd in ((1, 'L'), (-1, 'R')):
            c, q = s.on(.088 * sx, 1.215, .040); s.rigid(P, 'canvas', s.K['box'](c, (.045, .010, .045), .008, q), 'chest', tuple(v * .88 for v in y_), .3); s.rigid(P, 'canvas', s.K['box'](c + V((0, .006, .042)), (.048, .010, .012), .005, q), 'chest', tuple(v * .72 for v in y_), .3)
            g = cut(s.hands[sd], lambda p, n: .915 - p.z, lambda p, n: .0052 + .012 * sst(.865, .90, p.z), 'glove', 1, None, .005); cloth(g, s.K['vary'](bl), .35); s.put(P, 'leather', g)
            b = bmesh.new(); loft(b, [(V((.3425 * sx, .006, .925)), .050, .054), (V((.344 * sx, .008, .915)), .052, .056), (V((.347 * sx, .011, .895)), .051, .055)], 18); s.rigid(P, 'canvas', b, f'forearm.{sd}', (.46, .46, .42), .26)
        s.boots(P, bl, (.035, .035, .036), None, False, .72); s.belt(P, (.16, .085, .045), .950, .985, .042)
        c, q = s.on(.088, 1.215, .052); b = bmesh.new()
        for k in range(3): a0 = k * math.tau / 3 + math.pi / 2; pts = [b.verts.new(c + q @ V((math.cos(a) * r, .001, math.sin(a) * r))) for r, a in ((.007, a0 - .5), (.026, a0 - .5), (.029, a0), (.026, a0 + .5), (.007, a0 + .5))]; b.faces.new(pts)
        bmesh.ops.solidify(b, geom=b.faces[:], thickness=.002); s.rigid(P, 'leather', b, 'chest', bl)

ITEMS = ['shirt', 'warmJacket', 'rainCape', 'salvageVest', 'yardPlate', 'pants', 'roadsignKilt', 'boots', 'divingFins', 'fieldPack', 'divingTank', 'leatherCap', 'clothHeadwrap', 'protectiveHood', 'divingMask', 'coffeeCanHelmet', 'metalFacemask', 'hazmatSuit']
MOST = {('body', 'skin'): 9000, ('hands', 'skin'): 3000, ('head', 'skin'): 6500, ('hair', 'canvas'): 3500, ('roadsignKilt', 'steel'): 9000}
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def finish(W, name):
    """One object for every part and slot, brought to its budget."""
    out = {}
    for (part, slot), objs in W.parts.items():
        o = join(objs, f'{name}__lod0__{slot}__{part}') if len(objs) > 1 else objs[0]; o.name = o.data.name = f'{name}__lod0__{slot}__{part}'; want = MOST.get((part, slot), 7000 if slot == 'canvas' else 4500); n = tris(o); o.modifiers.clear()
        if n > want: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / n; apply(o)
        o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get(slot) or bpy.data.materials.new(slot)); ca = o.data.color_attributes; ca.active_color_name = 'Col'; ca.render_color_index = 0
        for p in o.data.polygons: p.use_smooth = True
        o.data.set_sharp_from_angle(angle=.9) if slot in ('steel', 'leather') else None; bind(o, W.rig); out[(part, slot)] = o
    return out
def picture(sets, objs, rig, path, size=(420, 900), yaw=(0, 2.6), focus=None):
    """Quick look with flat light and painted colours: every set from the front and from behind."""
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'VERTEX'; sc.display.shading.show_cavity = True; sc.display.shading.show_shadows = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = size; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; z, h = focus or (.95, 2.05); cam.data.ortho_scale = h
    if sc.world is None: sc.world = bpy.data.worlds.new('w')
    sc.world.color = (.05, .06, .06); n = 0
    for st in sets:
        for (part, slot), o in objs.items(): o.hide_render = part not in st
        for a in yaw: cam.location = V((math.sin(a) * 4, math.cos(a) * 4, z + .25)); cam.rotation_euler = (V((0, 0, z)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{path}-{n:02d}.png'; bpy.ops.render.render(write_still=True); n += 1

def dress(parts, rig, bones, K):
    if MODE in ('survivor', 'shadow', 'gear'):
        for os_ in parts.values(): [bpy.data.objects.remove(o) for o in os_]
        parts.clear()
    W = Wardrobe(rig, bones, K)
    if MODE == 'survivor':
        W.base(); only = os.environ.get('ITEMS'); [getattr(W, i)() for i in (only.split(',') if only is not None else ITEMS) if i]; globals()['OBJS'] = finish(W, 'survivor'); print('SURVIVOR', {f'{p}.{s}': tris(o) for (p, s), o in OBJS.items()}, flush=True); globals()['RIG'] = rig
        if SHOT: nude = {'body', 'hands', 'head', 'hair', 'base', 'wraps'}; bald = lambda i: nude - {'hair'}; sets = eval(os.environ.get('SETS', '[nude]'), dict(nude=nude, bald=bald(0))); picture(sets, OBJS, rig, SHOT, focus=eval(os.environ.get('FOCUS', 'None')), size=eval(os.environ.get('SIZE', '(420,900)')))
        return
    if MODE == 'gear': return gear(W)
    people(W, parts) if MODE == 'people' else silhouette(W, parts)
def gear(W):
    """Helmet, face guard and apron as they lie on the ground and on their icons: the worn pieces, front to -Y, standing on z = 0."""
    for item in ('coffeeCanHelmet', 'metalFacemask', 'roadsignKilt'):
        W.parts.clear() if False else None; getattr(W, item)(); mine = {k: W.parts.pop(k) for k in list(W.parts) if k[0] == item}; objs = []
        for (_, slot), os_ in mine.items():
            o = join(os_, 'x') if len(os_) > 1 else os_[0]; o.modifiers.clear(); o.parent = None; o.vertex_groups.clear(); o.name = o.data.name = f'{item}__lod0__{slot}'; objs.append((slot, o))
        lo = min(v.co.z for _, o in objs for v in o.data.vertices); ys = [v.co.y for _, o in objs for v in o.data.vertices]; my = (min(ys) + max(ys)) / 2; M = Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Translation(V((0, -my, -lo)))
        for slot, o in objs:
            o.data.transform(M); want = {'steel': 5200, 'leather': 2600, 'canvas': 2400}.get(slot, 800); n = tris(o); base = o.data.copy()
            for lod, share in enumerate((1, .32, .09)):
                c = o if lod == 0 else bpy.data.objects.new(f'{item}__lod{lod}__{slot}', base.copy())
                if lod: bpy.context.scene.collection.objects.link(c)
                k = min(1, want * share / n)
                if k < 1: m = c.modifiers.new('d', 'DECIMATE'); m.ratio = k; apply(c)
                c.data.name = c.name; c.data.materials.clear(); c.data.materials.append(bpy.data.materials.get(slot) or bpy.data.materials.new(slot)); c.data.color_attributes.active_color_name = 'Col'; c.data.color_attributes.render_color_index = 0; [setattr(p, 'use_smooth', True) for p in c.data.polygons]
    for q in W.parts.values(): [bpy.data.objects.remove(x) for x in q]
def people(W, parts):
    """Three trades from the same wardrobe, two heads for each. Weapons, quiver and closed gloves stay from scavenger.py."""
    for slot, objs in list(parts.items()):
        keep = [o for o in objs if o.name.startswith('glove') or ('__' in slot and o.vertex_groups[0].name.startswith(('hand', 'nock'))) or (slot.endswith('__lookout') and o.vertex_groups[0].name == 'chest' and min((o.matrix_world @ v.co).y for v in o.data.vertices) < -.15)]
        for o in objs:
            if o not in keep: bpy.data.objects.remove(o)
        parts[slot] = keep
        if not keep: del parts[slot]
    def take(role, *names):
        for n in names:
            for (part, slot) in [k for k in W.parts if k[0] == n]: parts.setdefault(slot + role, []).extend(W.parts.pop((part, slot)))
    take('', 'head'); W.pants(col=(.20, .185, .145), belt=(.15, .10, .07)); W.boots(col=(.16, .105, .07), cuff=(.33, .29, .22)); take('', 'pants', 'boots')
    W.top('coat', (.29, .235, .150), .024, .80, .905, wr=.0065, loose=.014, trim=lambda p, n: (.55,) * 3 if abs(p.x) < .007 and n.y > .3 else (.7,) * 3 if seg_region(p) != 'arm' and p.z < .83 else (1,) * 3); W.belt('coat', (.17, .10, .06), .985, 1.022, .060)
    for sx, sd in ((1, 'L'), (-1, 'R')): W.plate('coat', V((.119 * sx, .118, .50)), Quaternion(X, .06), .044, .058, (.20, .15, .10), f'shin.{sd}', False, 2.2)
    W.strip('coat', 'leather', [V((-.118, -.02, 1.478))] + [W.on(x, z, .042)[0] for x, z in ((-.095, 1.38), (-.045, 1.28), (.02, 1.17), (.08, 1.08))], .020, 'chest', (.19, .11, .065), Y); c, q = W.on(-.02, 1.225, .056); W.rigid('coat', 'canvas', K_box(c, (.036, .016, .040), .008, q), 'chest', (.24, .20, .125)); take('__scavenger', 'coat')
    W.clothHeadwrap('h1', (.33, .29, .20)); W.rigid('h1', 'canvas', K_hood(W), 'head', (.27, .22, .14)); W.scarf('h1', (.36, .125, .075)); take('__scavenger__1', 'h1'); W.protectiveHood('h2', (.235, .20, .135)); take('__scavenger__2', 'h2')
    W.top('tunic', (.225, .245, .175), .0165, .835, .905, wr=.0045); W.vest('tunic', (.17, .15, .105), [(.066, 1.285, .056, .058, (.23, .22, .19), False)]); W.scarf('tunic', (.30, .27, .19)); take('__lookout', 'tunic')
    W.leatherCap('l1', (.22, .12, .06)); W.parts[('l1h', 'canvas')] = [W.parts[('hair', 'canvas')][0].copy()]; o = W.parts[('l1h', 'canvas')][0]; o.data = o.data.copy(); bpy.context.scene.collection.objects.link(o)
    for sx in (1, -1): b = bmesh.new(); loft(b, [(V((.034 * sx, .100, 1.722)), .024, .024), (V((.035 * sx, .124, 1.727)), .023, .023)], 16, Z); W.rigid('l1', 'steel', b, 'head', (.36, .28, .15)); b = bmesh.new(); loft(b, [(V((.035 * sx, .122, 1.727)), .019, .019), (V((.035 * sx, .127, 1.728)), .017, .017)], 16, Z); W.rigid('l1', 'eye', b, 'head', (.10, .17, .17))
    take('__lookout__1', 'l1', 'l1h'); W.clothHeadwrap('l2', (.20, .22, .15)); take('__lookout__2', 'l2')
    W.top('jacket', (.105, .120, .125), .0175, .83, .905, wr=.0045); W.yardPlate(); W.belt('jacket', (.10, .09, .08), .950, .990, .050)
    for sx, sd in ((1, 'L'), (-1, 'R')): W.plate('jacket', V((.121 * sx, .124, .50)), Quaternion(X, .05), .048, .085, ((.30, .32, .33), (.32, .14, .07)), f'shin.{sd}', True, 2.2); W.plate('jacket', V((.110 * sx, .136, .74)), Quaternion(X, -.04), .060, .085, ((.17, .26, .25), (.36, .13, .06)), f'thigh.{sd}', True, 1.8)
    take('__guard', 'jacket', 'yardPlate'); W.scarf('jacket', (.075, .15, .155)); W.parts[('jacket2', 'canvas')] = [o for o in W.parts[('jacket', 'canvas')] if o.name.startswith('scarf')]; W.parts[('jacket', 'canvas')] = []; take('__guard', 'jacket2'); W.wardenHelmet('g1', True); take('__guard__1', 'g1'); W.wardenHelmet('g2', False); take('__guard__2', 'g2')
    for objs in W.parts.values(): [bpy.data.objects.remove(o) for o in objs]
    for k in parts:
        slot, role, var = (k.split('__') + ['', ''])[:3]; BUDGET[k] = {'': {'canvas': [4200, 1200, 340], 'leather': [2800, 800, 200], 'skin': [1800, 300, 60], 'eye': [260, 60, 0]}, 'x': {'canvas': [6800, 1500, 360], 'steel': [6000, 1100, 160], 'leather': [1400, 380, 80], 'wood': [900, 260, 60], 'eye': [200, 60, 0]}, 'v': {'canvas': [2200, 520, 120], 'steel': [2200, 520, 110], 'leather': [1000, 280, 60], 'eye': [260, 60, 0]}}['v' if var else 'x' if role else ''].get(slot, [900, 260, 60])
def K_box(c, h, bev=.006, rot=None):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=2); bmesh.ops.scale(b, vec=h, verts=b.verts); bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bev, min(h) * .6), segments=2, affect='EDGES', profile=.5); bmesh.ops.transform(b, matrix=Matrix.Translation(V(c)) @ (rot.to_matrix().to_4x4() if rot else Matrix()), verts=b.verts); return b
def K_hood(W):
    """A hood thrown back over the collar."""
    b = bmesh.new(); loft(b, [((0, -.030, 1.440), .115, .095), ((0, -.052, 1.470), .118, .098), ((0, -.066, 1.505), .100, .082), ((0, -.058, 1.525), .074, .058)], 22); return b
def silhouette(W, parts):
    """The outline of the player for shadows: coat, trousers and boots as one closed skin of a thousand triangles."""
    W.boots(); src = [W.B, W.H, *W.hands.values(), *W.parts[('hair', 'canvas')], *W.parts[('boots', 'leather')]]; objs = []
    for o in src: c = bpy.data.objects.new('c', o.data.copy()); bpy.context.scene.collection.objects.link(c); objs.append(c)
    o = join(objs, 'shade'); ns = [v.normal.copy() for v in o.data.vertices]
    for v, n in zip(o.data.vertices, ns): v.co += n * (.012 if .12 < v.co.z < 1.48 else .002)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .013; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .06; apply(o); o.vertex_groups.clear(); skin(o, W.rig, W.bones, W.allow, 4); paint(o, lambda p, n: (0, 0, 0)); box_uv(o, 1)
    for q in W.parts.values(): [bpy.data.objects.remove(x) for x in q]
    parts['skin'] = [o]; BUDGET['skin'] = [1100, 60, 30]
def out(name, rig, keep):
    for a in list(bpy.data.actions):
        if a.name not in keep: bpy.data.actions.remove(a)
    export(rig, name, [sum(tris(o) for o in bpy.data.objects if o.type == 'MESH')], CLIPS, {'nodes': {o.name: tris(o) for o in sorted(bpy.data.objects, key=lambda o: o.name) if o.type == 'MESH'}})
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); rig, info, CLIPS, bones = scavenger()
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and (o.name == 'skull' or o.name.startswith('skull') or MODE == 'shadow' and '__lod0__' not in o.name)]: bpy.data.objects.remove(o)
    if MODE == 'gear':
        for o in [o for o in bpy.data.objects if '__lod' not in o.name or o.type != 'MESH']: bpy.data.objects.remove(o)
        [bpy.data.actions.remove(a) for a in list(bpy.data.actions)]; p = os.path.join(OUT, 'gear_v21.glb'); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_materials='PLACEHOLDER', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_skins=False)
        json.dump({'triangles': {o.name: tris(o) for o in sorted(bpy.data.objects, key=lambda o: o.name)}}, open(os.path.join(OUT, 'gear_v21.json'), 'w'), indent=1); print('GEAR', os.path.getsize(p), flush=True)
    elif MODE == 'people':
        if SHOT:
            rig.data.pose_position = 'REST'
            for o in bpy.data.objects: o.hide_render = o.type == 'MESH' and '__lod0__' not in o.name
            objs = {(o.name, ''): o for o in bpy.data.objects if o.type == 'MESH' and '__lod0__' in o.name}; role = lambda n: (n.split('__') + ['', ''])[3:5]; picture([{n for (n, _) in objs if role(n)[0] in ('', r) and role(n)[1] in ('', v)} for r in ('scavenger', 'lookout', 'guard') for v in '12'], objs, rig, SHOT); rig.data.pose_position = 'POSE'
        for c in ('crouch', 'crouch_walk'): bpy.data.actions.remove(bpy.data.actions[c]); CLIPS.clips.pop(c)
        export(rig, 'islandScavenger', info, CLIPS, {'archetypes': {r: 'base + role, two heads' for r in ('scavenger', 'lookout', 'guard')}})
    elif MODE == 'shadow': CLIPS.clips = {k: v for k, v in CLIPS.clips.items() if k in ('idle', 'walk', 'run', 'crouch', 'crouch_walk')}; out('survivor_shadow', rig, set(CLIPS.clips))
    else: CLIPS.clips = {'idle': CLIPS.clips['idle']}; out('survivor', rig, {'idle'})
