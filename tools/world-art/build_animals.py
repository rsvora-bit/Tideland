# Tideland world art (v0.19): skinned wildlife. Original, procedural sculpt + rig + clips; no external sources.
# blender -b --factory-startup -P tools/world-art/build_animals.py -- <outDir> <species>[,<species>]
# species: islandWolf coastalBoar islandDeer islandScavenger (ids of src/combat/wildlife.ts). Authored at SPECIES scale 1, facing Blender +Y (glTF -Z),
# feet on z = 0, the same convention as the current procedural mesh (rotation.y = yaw + PI). Nodes "<species>__lod<k>__<slot>" share one skin.
# Slots: fur / hide / eye (animals), canvas / leather / skin / steel (scavenger). COLOR_0 carries the painted coat; textures are neutral detail.
# Clips are in place. <species>.json records seconds and, for gaits, metresPerSecond so playback rate = actor speed / metresPerSecond (no foot sliding).
import bpy, bmesh, sys, math, random, os, json
from mathutils import Vector, Matrix, Quaternion, noise
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; os.makedirs(OUT, exist_ok=True); V = Vector; X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); FPS = 30
def mix(a, b, t): t = max(0, min(1, t)); return tuple(x + (y - x) * t for x, y in zip(a, b))
def sst(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def loft(bm, rings, n=14, up=None):
    """rings: [(centre, half width, half height)] swept along their own path, closed ends."""
    P = [V(r[0]) for r in rings]; prev = None
    for i, (c, a, b) in enumerate(rings):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = X.copy() if up is None and abs(d.x) < .3 else d.cross(up or (Z if abs(d.z) < .8 else Y)).normalized(); s = (s - d * s.dot(d)).normalized(); t = s.cross(d); ring = [bm.verts.new(P[i] + s * math.cos(k / n * math.tau) * a + t * math.sin(k / n * math.tau) * b) for k in range(n)]
        if prev: [bm.faces.new((prev[k], prev[(k + 1) % n], ring[(k + 1) % n], ring[k])) for k in range(n)]
        else: bm.faces.new(ring[::-1])
        prev = ring
    bm.faces.new(prev)
def obj(bm, name):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me; return o
def fuse(bm, voxel, smooth=6, name='body', detail=None):
    """Union of overlapping lofts: voxel remesh + smoothing gives one closed organic surface."""
    o = obj(bm, name); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = smooth; apply(o)
    if detail:
        ns = [v.normal.copy() for v in o.data.vertices]
        for v, n in zip(o.data.vertices, ns): v.co += n * detail(v.co, n)
    for p in o.data.polygons: p.use_smooth = True
    return o
def armature(bones):
    a = bpy.data.armatures.new('rig'); o = bpy.data.objects.new('rig', a); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    for n, h, t, p in bones:
        b = a.edit_bones.new(n); b.head, b.tail = V(h), V(t); b.roll = 0
        if p: b.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return o
def segd(p, a, b): ab = b - a; t = max(0, min(1, (p - a).dot(ab) / max(1e-9, ab.length_squared))); return (p - a - ab * t).length, t
def skin(o, rig, bones, allow=None, power=5):
    """Smooth distance weights on up to 4 bones; `allow` keeps left and right limbs from grabbing each other."""
    S = [(n, V(h), V(t)) for n, h, t, p in bones if n != 'root']; [o.vertex_groups.new(name=n) for n, *_ in S]
    for v in o.data.vertices:
        w = []
        for n, h, t in S:
            if (n.endswith('.L') and v.co.x < -.012) or (n.endswith('.R') and v.co.x > .012) or (allow and not allow(n, v.co)): continue
            d, _ = segd(v.co, h, t); w.append((1 / (d + .012) ** power, n))
        w = sorted(w, reverse=True)[:4]; s = sum(x for x, _ in w)
        for x, n in w:
            if x / s > .02: o.vertex_groups[n].add([v.index], x / s, 'REPLACE')
    bind(o, rig)
def rigid(o, rig, bone): o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1, 'REPLACE'); bind(o, rig)
def bind(o, rig): o.parent = rig; o.modifiers.new('a', 'ARMATURE').object = rig
def paint(o, fn):
    ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for v in o.data.vertices: c = fn(v.co, v.normal); ca.data[v.index].color = (*(max(0, min(1, x)) for x in c), 1)
def fur_uv(o, bones, tile=.42, forced=None, segs=None):
    """v follows the hair along a few long body segments, u wraps around them a whole number of times; seams fall only between segments."""
    S = [forced] if forced else segs or [(n, V(h), V(t)) for n, h, t, p in bones if n != 'root' and not n.startswith('ear')]; near = [min(S, key=lambda s: segd(p.center, s[1], s[2])[0]) for p in o.data.polygons]; R = {}
    for p, sg in zip(o.data.polygons, near): R.setdefault(sg[0], []).append(segd(p.center, sg[1], sg[2])[0])
    wraps = {n: max(1, round(sum(r) / len(r) * math.tau / tile * 2)) / 2 for n, r in R.items()}; uv = o.data.uv_layers.new(name='UVMap')
    for p, (n, h, t) in zip(o.data.polygons, near):
        ax = (t - h).normalized(); e1 = ax.cross(X).normalized() if abs(ax.x) < .7 else ax.cross(Y).normalized(); e2 = ax.cross(e1); q = p.center - h; ac = math.atan2(q.dot(e2), q.dot(e1))
        for l in p.loop_indices: q = o.data.vertices[o.data.loops[l].vertex_index].co - h; a = math.atan2(q.dot(e2), q.dot(e1)); a = ac + (a - ac + math.pi) % math.tau - math.pi; uv.data[l].uv = (a / math.tau * wraps[n], q.dot(ax) / tile)
def box_uv(o, tile):
    uv = o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        n = p.normal; k = max(range(3), key=lambda i: abs(n[i]))
        for l in p.loop_indices: c = o.data.vertices[o.data.loops[l].vertex_index].co; uv.data[l].uv = ((c.y if k == 0 else c.x) / tile, (c.y if k == 2 else c.z) / tile)
def join(objs, name):
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs): bpy.ops.object.join()
    objs[0].name = name; return objs[0]
def lods(parts, rig, sp, counts, merge_small=None):
    """parts {slot: object}. LOD0 is the working mesh decimated to budget; attributes and weights survive the decimation."""
    tot = {}; info = [0, 0, 0]; size = {s: sum(len(p.vertices) - 2 for p in o.data.polygons) for s, o in parts.items()}
    for lod in range(3):
        for s, o in parts.items():
            if lod == 2 and s == 'eye': continue
            c = bpy.data.objects.new(f'{sp}__lod{lod}__{s}', o.data.copy()); bpy.context.scene.collection.objects.link(c); [c.vertex_groups.new(name=g.name) for g in o.vertex_groups]; want = counts[s][lod]
            if size[s] > want: m = c.modifiers.new('d', 'DECIMATE'); m.ratio = want / size[s]; apply(c)
            c.data.name = c.name; c.data.materials.clear(); c.data.materials.append(bpy.data.materials.get(s.split('__')[0]) or bpy.data.materials.new(s.split('__')[0])); ca = c.data.color_attributes; ca.active_color_name = 'Col'; ca.render_color_index = 0
            for p in c.data.polygons: p.use_smooth = True
            bind(c, rig); info[lod] += sum(len(p.vertices) - 2 for p in c.data.polygons)
    for o in parts.values(): bpy.data.objects.remove(o)
    return info

class Clip:
    """Poses are armature-space rotation deltas from rest; children inherit from their parent."""
    def __init__(s, rig, bones): s.rig, s.bones = rig, bones; s.par = {n: p for n, h, t, p in bones}; s.head = {n: V(h) for n, h, t, p in bones}; s.tail = {n: V(t) for n, h, t, p in bones}; s.rest = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}; s.clips = {}; s.soft = False
    def bake(s, name, sec, fn, loop=True, **meta):
        rig = s.rig; rig.animation_data_create(); act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data.action = act; n = max(2, round(sec * FPS)); last = {}
        for f in range(n + 1):
            t = f / n; pose, loc = fn(t % 1 if loop else t); G = {None: Quaternion()}
            for b, h, tl, p in s.bones:
                g = G[p] @ pose[b][0] if b in pose and pose[b][1] else pose[b][0] if b in pose else (G[p] if p else Quaternion()); G[b] = g; par = G[p] if p else Quaternion(); q = s.rest[b].inverted() @ par.inverted() @ g @ s.rest[b]
                if b in last and last[b].dot(q) < 0: q = -q
                last[b] = q.copy(); pb = rig.pose.bones[b]; pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=f)
            for bn, lv in (loc if isinstance(loc, dict) else {'root': loc}).items(): pb = rig.pose.bones[bn]; pb.location = s.rest[bn].inverted() @ V(lv); pb.keyframe_insert('location', frame=f)
        s.clips[name] = dict(seconds=round(n / FPS, 3), loop=loop, **meta)
        for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    def settle(s, name, objs):
        """Lift the root so that no vertex of the pose sinks below z = 0 (bodies coming to rest)."""
        act = bpy.data.actions[name]; s.rig.animation_data.action = act; sc = bpy.context.scene; pb = s.rig.pose.bones['root']; f0, f1 = (int(x) for x in act.frame_range); L = []
        for f in range(f0, f1 + 1):
            sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); m = 9
            for o in objs: e = o.evaluated_get(dg); me = e.to_mesh(); m = min(m, min(v.co.z for v in me.vertices)); e.to_mesh_clear()
            L.append((f, pb.location.copy(), max(0, -m)))
        for f, l, d in L: pb.location = l + s.rest['root'].inverted() @ V((0, 0, d)); pb.keyframe_insert('location', frame=f)
        pb.location = (0, 0, 0)
def rx(a): return Quaternion(X, a)
def rel(q): return (q, True)
def absr(q): return (q, False)
def eul(x=0, y=0, z=0): return Quaternion(Z, z) @ Quaternion(X, x) @ Quaternion(Y, y)

def leg_ik(C, chain, foot, hoofang, cannon, body):
    """Planar IK in the sagittal plane: bones upper, lower, cannon, toe. foot = desired fetlock position in rest space (y, z), cannon = its lean delta."""
    up, lo, ca, toe = chain; h0 = C.head[up]; P0 = body(h0); k0, a0, f0 = C.head[lo], C.head[ca], C.head[toe]; L1 = math.hypot(k0.y - h0.y, k0.z - h0.z); L2 = math.hypot(a0.y - k0.y, a0.z - k0.z); cv = a0 - f0; ch = rx(cannon) @ cv; F = V((0, foot[0], foot[1])); A = V((0, F.y + ch.y, F.z + ch.z)); d = V((0, A.y - P0.y, A.z - P0.z)); D = max(abs(L1 - L2) + .01, min(L1 + L2 - .004, d.length)); base = math.atan2(d.z, d.y); ca1 = max(-1, min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))
    side = 1 if (k0 - h0).cross(a0 - h0).x < 0 else -1; th1 = base + side * math.acos(ca1); K = V((0, P0.y + math.cos(th1) * L1, P0.z + math.sin(th1) * L1)); A2 = V((0, P0.y + d.y / d.length * D, P0.z + d.z / d.length * D)); th2 = math.atan2(A2.z - K.z, A2.y - K.y); r1 = math.atan2(k0.z - h0.z, k0.y - h0.y); r2 = math.atan2(a0.z - k0.z, a0.y - k0.y)
    return {up: absr(rx(th1 - r1)), lo: absr(rx(th2 - r2)), ca: absr(rx(cannon)), toe: absr(rx(hoofang))}
def gait(C, phases, duty, stride, lift, legs, extra, cannon=(.35, .9), hind=(.25, .55)):
    """One stride cycle; stance feet travel straight back at constant speed, so root speed = stride / (duty * T)."""
    def fn(t):
        pose, loc, body = extra(t); 
        for name, chain in legs.items():
            u = (t + phases[name]) % 1; f0 = C.head[chain[3]]; amp = cannon if name[0] == 'F' else hind
            if u < duty: s = u / duty; y = stride * (.5 - s); z = 0; ca = amp[0] * (s - .5) * -1.2; toe = -max(0, s - .72) / .28 * (.25 if C.soft else .7)
            else: s = (u - duty) / (1 - duty); e = s * s * (3 - 2 * s); y = stride * (-.5 + e); z = math.sin(math.pi * s) ** .8 * lift * (1.15 - .3 * s); ca = (-amp[0] * .6) * (1 - s) + amp[0] * .6 * s - math.sin(math.pi * min(1, s * 1.15)) * amp[1]; toe = ca - .55 * math.sin(math.pi * min(1, s * 1.2))
            pose.update(leg_ik(C, chain, (f0.y + y + (loc[1]), f0.z + z), toe, ca, body))
        return pose, loc
    return fn

SP = {
 'islandWolf': dict(torso=[(-.52, .74, .05, .07), (-.47, .735, .115, .13), (-.35, .715, .145, .17), (-.18, .695, .135, .16), (0, .68, .155, .19), (.16, .665, .172, .218), (.30, .68, .168, .222), (.41, .72, .13, .185), (.49, .75, .07, .10)],
   neck=[((0, .24, .75), .14, .18), ((0, .38, .82), .150, .175), ((0, .49, .885), .135, .150), ((0, .57, .925), .105, .11)], head=[((0, .51, .925), .090, .085), ((0, .60, .945), .104, .092), ((0, .675, .925), .086, .074), ((0, .73, .90), .054, .052), ((0, .82, .878), .040, .038), ((0, .865, .87), .028, .027)], jaw=[((0, .62, .875), .055, .027), ((0, .74, .85), .037, .021), ((0, .82, .838), .023, .014)],
   F=[(.100, .30, .70), (.116, .235, .47), (.108, .275, .235), (.108, .262, .075), (.108, .33, .022)], H=[(.100, -.35, .72), (.116, -.225, .47), (.106, -.455, .27), (.104, -.415, .075), (.104, -.345, .022)], fr=[.092, .056, .036, .031, .047], hr=[.135, .073, .033, .030, .046], tail=[((0, -.46, .775), .045), ((0, -.58, .70), .062), ((0, -.68, .565), .078), ((0, -.735, .40), .030)], ear=((.062, .565, 1.005), (.092, .540, 1.125), .050), eye=(.068, .680, .943, .0125), vox=.013),
 'coastalBoar': dict(torso=[(-.54, .66, .05, .07), (-.48, .66, .13, .16), (-.32, .65, .185, .225), (-.12, .64, .20, .25), (.08, .665, .21, .285), (.26, .70, .20, .30), (.40, .69, .17, .26), (.50, .67, .12, .19)],
   neck=[((0, .34, .70), .17, .23), ((0, .48, .67), .165, .205), ((0, .58, .64), .14, .165)], head=[((0, .50, .665), .15, .165), ((0, .62, .625), .125, .135), ((0, .73, .56), .095, .10), ((0, .86, .485), .065, .067), ((0, .97, .43), .054, .055), ((0, 1.005, .415), .057, .058)], jaw=[((0, .64, .52), .075, .045), ((0, .80, .435), .05, .03), ((0, .91, .39), .035, .02)],
   F=[(.13, .30, .56), (.142, .235, .37), (.135, .27, .20), (.135, .255, .065), (.135, .295, .02)], H=[(.13, -.34, .58), (.142, -.225, .385), (.13, -.43, .24), (.13, -.39, .065), (.13, -.35, .02)], fr=[.115, .066, .042, .034, .036], hr=[.16, .085, .040, .034, .036], tail=[((0, -.44, .74), .034), ((0, -.565, .70), .024), ((0, -.605, .57), .018), ((0, -.60, .45), .022)], ear=((.105, .535, .775), (.155, .49, .93), .056), eye=(.098, .665, .655, .0115), vox=.015),
 'islandDeer': dict(torso=[(-.58, 1.0, .04, .06), (-.52, .985, .10, .13), (-.38, .965, .14, .185), (-.16, .93, .15, .195), (.06, .92, .158, .215), (.24, .94, .145, .22), (.38, .98, .105, .175), (.46, 1.02, .055, .10)],
   neck=[((0, .26, 1.0), .115, .19), ((0, .40, 1.13), .095, .145), ((0, .51, 1.29), .074, .108), ((0, .585, 1.44), .062, .084)], head=[((0, .55, 1.475), .058, .058), ((0, .625, 1.50), .073, .07), ((0, .71, 1.475), .058, .058), ((0, .80, 1.435), .040, .042), ((0, .885, 1.40), .033, .033), ((0, .915, 1.39), .026, .026)], jaw=[((0, .66, 1.425), .04, .025), ((0, .78, 1.385), .026, .018), ((0, .87, 1.365), .018, .012)],
   F=[(.095, .29, .92), (.105, .225, .665), (.095, .265, .37), (.095, .248, .10), (.095, .285, .03)], H=[(.10, -.40, .96), (.118, -.245, .69), (.10, -.515, .435), (.095, -.462, .10), (.095, -.425, .03)], fr=[.092, .050, .027, .0215, .026], hr=[.135, .068, .027, .0215, .026], tail=[((0, -.56, 1.02), .035), ((0, -.61, .97), .045), ((0, -.635, .89), .035), ((0, -.64, .83), .014)], ear=((.052, .575, 1.555), (.165, .535, 1.655), .040), eye=(.062, .70, 1.497, .0145), vox=.0125),
}
def coat(sp):
    n1 = lambda p, f: noise.fractal(p * f, .7, 2, 3) * .5 + .5
    if sp == 'islandWolf':
        def c(p, n):
            k = n1(p, 5); up = sst(-.2, .75, n.z) * sst(.60, .84, p.z); base = mix((.40, .335, .255), (.27, .245, .215), k); base = mix(base, (.075, .072, .072), sst(-.35, .6, n.z) * sst(.58, .78, p.z) * (.72 + .3 * k) * (1 if p.y < .52 else .5)); lo = sst(.50, .30, p.z); base = mix(base, (.52, .44, .33), lo * .75); base = mix(base, (.60, .54, .44), sst(.0, -.7, n.z) * .7)
            if p.y > .56: base = mix(base, (.66, .61, .52), sst(.925, .875, p.z) * .9); base = mix(base, (.30, .26, .22), sst(.045, .0, abs(p.x)) * sst(.88, .93, p.z) * .7); base = mix(base, (.10, .09, .08), sst(1.02, 1.10, p.z) * .8)
            if p.y < -.52: base = mix(base, (.10, .10, .10), sst(.55, .42, p.z))
            return mix(base, tuple(x * .72 for x in base), n1(p, 17) * .5)
    elif sp == 'coastalBoar':
        def c(p, n):
            k = n1(p, 5); base = mix((.33, .235, .165), (.20, .145, .11), k); base = mix(base, (.095, .075, .065), sst(.1, .8, n.z) * sst(.7, .92, p.z) * .85); base = mix(base, (.075, .065, .06), sst(.42, .22, p.z) * (.95 if p.y < .6 else .2)); base = mix(base, (.44, .36, .28), sst(.10, -.7, n.z) * .35)
            if p.y > .58: base = mix(base, (.50, .42, .34), sst(.07, .13, abs(p.x)) * .45 * k); base = mix(base, (.25, .20, .18), sst(.86, .96, p.y) * .9)
            return mix(base, tuple(x * .6 for x in base), n1(p, 19) * .6)
    else:
        def c(p, n):
            k = n1(p, 4); base = mix((.56, .345, .185), (.44, .27, .15), k); base = mix(base, (.27, .17, .11), sst(.3, .95, n.z) * sst(.98, 1.12, p.z) * .6 * (1 if p.y < .3 else .3)); base = mix(base, (.78, .68, .54), sst(-.05, -.7, n.z) * sst(.45, .6, p.z)); base = mix(base, (.40, .29, .20), sst(.62, .30, p.z) * .7)
            if p.y < -.40 and p.z > .7: base = mix(base, (.84, .77, .64), sst(-.46, -.54, p.y) * sst(.13, .05, abs(p.x)))
            if p.y > .30 and p.z > 1.0: base = mix(base, (.36, .24, .16), .5 * sst(.25, .0, n.z)); base = mix(base, (.78, .70, .58), sst(1.44, 1.38, p.z) * sst(.62, .7, p.y) * .9); base = mix(base, (.20, .15, .12), sst(.80, .88, p.y) * sst(1.385, 1.42, p.z))
            return mix(base, tuple(x * .78 for x in base), n1(p, 15) * .45)
    return lambda p, n: tuple(x * 1.42 for x in c(p, n))  # neutral fur detail averages about 0.7

def animal(sp):
    A = SP[sp]; t = A['torso']; Yz = lambda y: next(((a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0])) for a, b in zip(t, t[1:]) if a[0] <= y <= b[0]), t[-1][1]); N = [V(n[0]) for n in A['neck']]; H = [V(h[0]) for h in A['head']]; T = [V(x[0]) for x in A['tail']]
    ys = [t[1][0], -.18, .05, .28]; sp_ = [V((0, y, Yz(y) + .05)) for y in ys]; bones = [('root', (0, 0, 0), (0, .2, 0), None), ('pelvis', sp_[1], sp_[0], 'root'), ('spine', sp_[1], sp_[2], 'root'), ('chest', sp_[2], sp_[3], 'spine'), ('neck1', N[0], N[len(N) // 2], 'chest'), ('neck2', N[len(N) // 2], H[0], 'neck1'), ('head', H[0], H[-1], 'neck2'), ('jaw', V(A['jaw'][0][0]), V(A['jaw'][-1][0]), 'head'), ('tail1', T[0], T[1], 'pelvis'), ('tail2', T[1], T[2], 'tail1'), ('tail3', T[2], T[3], 'tail2')]
    legs = {}
    for sd, sx in (('L', 1), ('R', -1)):
        e0, e1, er = A['ear']; m = lambda p: V((p[0] * sx, p[1], p[2])); bones.append((f'ear.{sd}', m(e0), m(e1), 'head'))
        for L, par in (('F', 'chest'), ('H', 'pelvis')):
            ps = [m(p) for p in A[L]]; ns = [f'{L}{q}.{sd}' for q in ('upper', 'lower', 'cannon', 'toe')]; pr = par
            for i, n in enumerate(ns): bones.append((n, ps[i], ps[i + 1], pr)); pr = n
            legs[L + sd] = ns
    bm = bmesh.new(); loft(bm, [((0, y, z), a, b) for y, z, a, b in t], 18); loft(bm, A['neck'], 16); loft(bm, A['head'], 16); loft(bm, A['jaw'], 10); loft(bm, [(p, r, r) for p, r in A['tail']], 10)
    for sx in (1, -1):
        for L, rr in (('F', A['fr']), ('H', A['hr'])):
            ps = [V((p[0] * sx, p[1], p[2])) for p in A[L]]; loft(bm, [(ps[0] + Z * rr[0] * .5, rr[0] * .55, rr[0] * .8), (ps[0].lerp(ps[1], .3), rr[0] * .72, rr[0] * 1.15), (ps[1], rr[1], rr[1] * 1.12)], 12, Y); loft(bm, [(ps[1] + (ps[0] - ps[1]) * .2, rr[1], rr[1] * 1.1), (ps[1].lerp(ps[2], .3), rr[1] * .92, rr[1] * 1.05), (ps[2], rr[2] * 1.12, rr[2] * 1.2)], 12, Y); loft(bm, [(ps[2] + (ps[1] - ps[2]) * .12, rr[2] * 1.1, rr[2] * 1.2), (ps[2].lerp(ps[3], .5), rr[3] * .95, rr[3] * 1.05), (ps[3], rr[3] * 1.15, rr[3] * 1.15)], 10, Y); loft(bm, [(ps[3] + Z * .015, rr[3], rr[3]), (ps[3].lerp(ps[4], .6) + Z * .006, rr[4], rr[4] * .8), (ps[4], rr[4] * .85, .020)], 10)
        e0, e1, er = A['ear']; e0, e1 = V((e0[0] * sx, *e0[1:])), V((e1[0] * sx, *e1[1:])); loft(bm, [(e0 - (e1 - e0) * .25, er, er * .5), (e0.lerp(e1, .35), er * 1.02, er * .36), (e0.lerp(e1, .75), er * .6, er * .26), (e1, er * .12, er * .12)], 10, Y)
        if sp != 'coastalBoar': loft(bm, [(V((A['eye'][0] * .75 * sx, A['eye'][1] - .03, A['eye'][2] + .022)), .012, .010), (V((A['eye'][0] * .85 * sx, A['eye'][1] + .015, A['eye'][2] + .018)), .012, .008)], 8)
    seed = V((3, 1, 7)); amp = {'islandWolf': .0065, 'coastalBoar': .008, 'islandDeer': .0022}[sp]
    def det(p, n):  # fur clumps: elongated noise along the body, stronger on ruff, mantle and tail
        k = 1.9 if sp == 'islandWolf' and ((.26 < p.y < .54 and p.z > .6) or p.y < -.54) else 1.5 if sp == 'coastalBoar' and p.z > .75 else 0.25 if p.y > H[1].y or p.z < A['F'][2][2] else 1
        return (noise.noise(V((p.x * 42, p.y * 15, p.z * 26)) + seed) + .5 * noise.noise(V((p.x * 80, p.y * 30, p.z * 55)))) * amp * k
    body = fuse(bm, A['vox'], 5, 'body', det); rig = armature(bones); skin(body, rig, bones, lambda n, p: not (n[0] in 'FH' and n[1:6] in ('upper', 'lower', 'canno', 'toe.L', 'toe.R') and p.z > A[n[0]][0][2] + .09) and not (n in ('jaw',) and p.y < A['jaw'][0][0][1]) and not (n.startswith('tail') and p.y > T[0].y + .03), 5); cf = coat(sp); paint(body, cf); sg = [('torso', T[0], V((0, .30, Yz(.28)))), ('neck', V((0, .30, Yz(.28))), H[0]), ('head', H[0], H[-1]), ('tail', T[0], T[-1])]
    for sd, sx in (('L', 1), ('R', -1)):
        for L in 'FH': ps = [V((p[0] * sx, p[1], p[2])) for p in A[L]]; sg += [(L + 'u' + sd, ps[0].lerp(ps[1], .35), ps[1]), (L + 'l' + sd, ps[1], ps[2]), (L + 'c' + sd, ps[2], ps[4])]
    fur_uv(body, bones, .36, segs=sg)
    # hard parts: hooves / claws, nose, tusks, antlers, bristle crest
    hard = []; 
    def add(bm, bone, col, sm=True): o = obj(bm, 'p'); rigid(o, rig, bone); paint(o, col if callable(col) else (lambda p, n: tuple(x * 1.25 for x in col))); box_uv(o, .5); hard.append(o)
    for sd, sx in (('L', 1), ('R', -1)):
        for L in 'FH':
            f, toe = V(A[L][3]), V(A[L][4]); r = (A['fr'] if L == 'F' else A['hr'])[4]
            for q in (-1, 1):
                b = bmesh.new()
                if sp == 'islandWolf':
                    for c in (.35, 1.0): o = V((toe.x * sx + q * r * c * .50, toe.y + r * (.16 if c < .5 else -.08) - (.030 if L == 'H' else .012), .015)); loft(b, [(o, .0065, .006), (o + V((0, .016, -.003)), .004, .004), (o + V((0, .026, -.009)), .0012, .0012)], 6)
                else: o = V((toe.x * sx + q * r * .48, toe.y, 0)); loft(b, [(o + V((0, -.022, .058)), r * .42, r * .62), (o + V((0, -.004, .028)), r * .46, r * .85), (o + V((0, .006, .001)), r * .46, r * 1.0)], 10, Y); 
                add(b, f'{L}toe.{sd}', (.16, .13, .11) if sp != 'islandWolf' else (.13, .12, .11))
    nose = H[-1]; b = bmesh.new()
    if sp == 'coastalBoar': loft(b, [(nose + V((0, -.012, .004)), .058, .060), (nose + V((0, .012, -.004)), .062, .064), (nose + V((0, .018, -.006)), .050, .052)], 16); add(b, 'head', (.30, .215, .19))
    else: r = A['head'][-1][1]; loft(b, [(nose + V((0, -.022, .014)), r * .75, r * .5), (nose + V((0, .006, .010)), r * .95, r * .72), (nose + V((0, .016, .004)), r * .55, r * .45)], 12); add(b, 'head', (.055, .05, .05))
    if sp == 'coastalBoar':
        for sx in (1, -1):
            b = bmesh.new(); loft(b, [((.040 * sx, .855, .425), .013, .013), ((.066 * sx, .890, .445), .012, .012), ((.088 * sx, .905, .49), .009, .009), ((.090 * sx, .890, .545), .002, .002)], 8, Y); add(b, 'jaw', (.76, .70, .56))
        r = random.Random(5); b = bmesh.new()
        for i in range(150):
            y = r.uniform(-.36, .52); top = Yz(y) + next(a[3] + (q[3] - a[3]) * (y - a[0]) / (q[0] - a[0]) for a, q in zip(t, t[1:]) if a[0] <= y <= q[0]) if y < .49 else .86; p = V((r.gauss(0, .020), y, top - .022)); L = r.uniform(.07, .125) * (1 if y > -.1 else .7); d = V((r.gauss(0, .16), -.55, 1)).normalized(); w = .0045; v = [b.verts.new(q) for q in (p - X * w, p + X * w, p + d * L)]; b.faces.new(v); v = [b.verts.new(q) for q in (p - Y * w, p + Y * w, p + d * L * .97)]; b.faces.new(v)
        o = obj(b, 'crest'); [o.vertex_groups.new(name=g.name) for g in body.vertex_groups]; from mathutils.kdtree import KDTree; kd = KDTree(len(body.data.vertices)); [kd.insert(v.co, v.index) for v in body.data.vertices]; kd.balance()
        for i in range(0, len(o.data.vertices), 6):  # both blades of one bristle share the weights of its root
            c = (o.data.vertices[i].co + o.data.vertices[i + 1].co) / 2
            for g in body.data.vertices[kd.find(c)[1]].groups: o.vertex_groups[g.group].add(range(i, i + 6), g.weight, 'REPLACE')
        bind(o, rig); paint(o, lambda p, n: (.13, .10, .085)); box_uv(o, .5); hard.append(o)
    if sp == 'islandDeer':
        for sx in (1, -1):
            b = bmesh.new(); S = lambda *ps: [V((p[0] * sx, p[1], p[2])) for p in ps]; beam = S((.030, .605, 1.555), (.055, .575, 1.64), (.135, .515, 1.76), (.205, .50, 1.88), (.215, .555, 2.0), (.185, .62, 2.09)); loft(b, [(p, r, r) for p, r in zip(beam, (.020, .0155, .0145, .013, .010, .003))], 8, Y)
            for ps, r in ((S((.042, .59, 1.60), (.066, .665, 1.625), (.075, .725, 1.70)), .0115), (S((.10, .545, 1.71), (.150, .61, 1.735), (.165, .665, 1.80)), .0105), (S((.205, .50, 1.88), (.262, .475, 1.95), (.285, .485, 2.04)), .010), (S((.215, .545, 1.99), (.245, .60, 2.045), (.245, .635, 2.11)), .008)): loft(b, [(ps[0], r, r), (ps[1], r * .8, r * .8), (ps[2], .002, .002)], 7, Y)
            loft(b, [(beam[0] - Z * .012, .026, .026), (beam[0] + Z * .010, .025, .025)], 9, Y); add(b, 'head', lambda p, n: tuple(x * 1.25 for x in mix((.30, .20, .125), (.70, .60, .46), sst(1.68, 2.08, p.z) + (.25 if p.y > .66 else 0))))
    eyes = []
    for sx in (1, -1):
        ex, ey, ez, er = A['eye']; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=12, v_segments=8, radius=er); bmesh.ops.translate(b, vec=(ex * sx, ey, ez), verts=b.verts); o = obj(b, 'e'); rigid(o, rig, 'head'); iris = {'islandWolf': (.72, .46, .10), 'coastalBoar': (.16, .09, .05), 'islandDeer': (.10, .06, .035)}[sp]; look = V((sx * .86, .5, .05)).normalized(); c0 = V((ex * sx, ey, ez)); paint(o, lambda p, n, c0=c0, look=look: (.01, .01, .01) if (p - c0).normalized().dot(look) > .90 else iris if (p - c0).normalized().dot(look) > .55 else (.05, .04, .035)); box_uv(o, .5); eyes.append(o)
        # seat the globe on the sculpted surface
        hit = body.closest_point_on_mesh(c0); dlt = hit[1] - c0 - hit[2] * er * .38
        for v in o.data.vertices: v.co += dlt
        paint_fix = o.data.color_attributes['Col']
    parts = {'fur': body, 'hide': join(hard, 'hide'), 'eye': join(eyes, 'eye')}; info = lods(parts, rig, sp, {'fur': [6200, 1700, 420], 'hide': [2200, 560, 90], 'eye': [360, 90, 0]}); C = Clip(rig, bones); C.soft = sp == 'islandWolf'; clips(sp, A, C, legs); C.settle('death', [o for o in bpy.data.objects if '__lod0__' in o.name]); return rig, info, C, bones

def clips(sp, A, C, legs):
    W = {'islandWolf': dict(ws=.46, wT=1.00, wl=.075, rs=1.05, rT=.46, rl=.16, flex=.20), 'coastalBoar': dict(ws=.36, wT=.95, wl=.055, rs=.80, rT=.42, rl=.12, flex=.12), 'islandDeer': dict(ws=.60, wT=1.15, wl=.10, rs=1.45, rT=.50, rl=.26, flex=.18)}[sp]; tau = math.tau; s = math.sin; c = math.cos; piv = C.head['spine']
    def bodyfn(q, loc, pel=None, che=None):
        def f(h):  # where a hip or shoulder ends up after root motion and spine flexion
            g = q; p = q @ (h) + V(loc)
            if h.y < 0 and pel is not None: a = C.head['pelvis']; p = q @ (a + pel @ (h - a)) + V(loc)
            if h.y > 0 and che is not None: a = C.head['chest']; p = q @ (a + che @ (h - a)) + V(loc)
            return p
        return f
    def stand(extra):
        def fn(t):
            pose, loc, q = extra(t); body = bodyfn(q, loc); pose['root'] = rel(q)
            for n, ch in legs.items(): f = C.head[ch[3]]; pose.update(leg_ik(C, ch, (f.y, f.z), 0, 0, body))
            return pose, loc
        return fn
    hv = -1 if sp == 'coastalBoar' else 1
    def idle(t):
        b = s(t * tau * 2); look = s(t * tau) * .32 * sst(.05, .3, t) * sst(1, .75, t); flick = max(0, s(t * tau * 7)) ** 6 * (1 if .55 < t < .72 else 0); sw = s(t * tau * 2 + 1) * .10
        return {'chest': rel(rx(b * .010)), 'neck1': rel(eul(b * .015, 0, look * .45)), 'neck2': rel(eul(0, 0, look * .35)), 'head': rel(eul(.03 * b, look * .15, look * .3)), 'ear.L': rel(eul(0, 0, flick * .6)), 'ear.R': rel(eul(0, 0, -max(0, s(t * tau * 6 + 2)) ** 6 * (.5 if .2 < t < .4 else 0))), 'tail1': rel(eul(0, 0, sw)), 'tail2': rel(eul(0, 0, sw * 1.4))}, (0, 0, -.004 + .003 * b), Quaternion()
    C.bake('idle', 5.0, stand(idle))
    down = {'islandWolf': (-.62, -.45, .20), 'coastalBoar': (-.26, -.10, .02), 'islandDeer': (-1.05, -.72, .42)}[sp]
    def forage(t):
        k = sst(0, .22, t) * sst(1, .80, t); n = s(t * tau * 6) * .035 * k; sway = s(t * tau * 2) * .14 * k; return {'chest': rel(rx(-.10 * k)), 'neck1': rel(eul(down[0] * k, 0, sway)), 'neck2': rel(eul(down[1] * k + n, 0, sway * .5)), 'head': rel(rx(down[2] * k - n * 2)), 'jaw': rel(rx(-abs(s(t * tau * 9)) * .16 * k)), 'tail1': rel(eul(0, 0, s(t * tau * 3) * .12))}, (0, 0, -.018 * k), rx(-.035 * k)
    C.bake('forage', 6.0, stand(forage))
    ph = {'HL': 0, 'FL': .75, 'HR': .5, 'FR': .25}
    def walk(t):
        b = s(t * tau * 2 + .6); r = s(t * tau); loc = (r * .008, 0, -.012 + b * .008); q = eul(b * .010, r * .018, 0); pel, che = eul(0, 0, r * .035), eul(0, 0, -r * .03); return {'root': rel(q), 'pelvis': rel(pel), 'chest': rel(che), 'neck1': rel(rx(-.10 + s(t * tau * 2) * .035)), 'neck2': rel(rx(-.04 + s(t * tau * 2 + .8) * .03)), 'head': rel(rx(.13 - s(t * tau * 2 + .5) * .05)), 'tail1': rel(eul(0, 0, r * .10)), 'tail2': rel(eul(0, 0, s(t * tau - .8) * .16)), 'tail3': rel(eul(0, 0, s(t * tau - 1.5) * .2))}, loc, bodyfn(q, loc, pel, che)
    duty = .64; C.bake('walk', W['wT'], gait(C, ph, duty, W['ws'], W['wl'], legs, walk), metresPerSecond=round(W['ws'] / (duty * W['wT']), 3))
    # trot: diagonal pairs, tuned to the game's chase speeds (src/combat/wildlife.ts SPECIES.speed)
    tS, tT, tL = {'islandWolf': (.62, .467, .10), 'coastalBoar': (.52, .467, .075), 'islandDeer': (.90, .533, .15)}[sp]
    def trot(t):
        b = s(t * tau * 2 + .9); r = s(t * tau); loc = (0, 0, -.012 + b * .016); q = eul(s(t * tau * 2) * .012, r * .012, 0); pel, che = eul(0, 0, r * .03), eul(0, 0, -r * .025); return {'root': rel(q), 'pelvis': rel(pel), 'chest': rel(che), 'neck1': rel(rx(-.06 + s(t * tau * 2 + .3) * .02)), 'neck2': rel(rx(-.03)), 'head': rel(rx(.09 - s(t * tau * 2 + .3) * .02)), 'ear.L': rel(rx(.2)), 'ear.R': rel(rx(.2)), 'tail1': rel(eul(-.35 if sp != 'coastalBoar' else -.8, 0, r * .08)), 'tail2': rel(eul(-.05, 0, s(t * tau - .8) * .12)), 'tail3': rel(eul(0, 0, s(t * tau - 1.5) * .15))}, loc, bodyfn(q, loc, pel, che)
    C.bake('trot', tT, gait(C, {'HL': 0, 'FR': 0, 'HR': .5, 'FL': .5}, .40, tS, tL, legs, trot, (.45, 1.1), (.35, .75)), metresPerSecond=round(tS / (.40 * tT), 3))
    pr = {'HL': 0, 'HR': .90, 'FL': .52, 'FR': .40}; F = W['flex']; dr = .30
    def run(t):
        a = t * tau; g = s(a + .5); z = .025 + .055 * s(a - 2.1) * (1.6 if sp == 'islandDeer' else 1); loc = (0, 0, z - .045); q = rx(s(a + 2.7) * .075); pel, che = rx(g * F), rx(-g * F * .55); return {'root': rel(q), 'pelvis': rel(pel), 'chest': rel(che), 'neck1': rel(rx(-.24 + g * F * .55 - s(a + 2.7) * .06)), 'neck2': rel(rx(-.06 + g * .05)), 'head': rel(rx(.24 - g * F * .4)), 'ear.L': rel(rx(.7)), 'ear.R': rel(rx(.7)), 'tail1': rel(rx((-.75 if sp != 'coastalBoar' else -1.3) - g * .25)), 'tail2': rel(rx(-.1 - s(a - .6) * .22)), 'tail3': rel(rx(-s(a - 1.2) * .25))}, loc, bodyfn(q, loc, pel, che)
    C.bake('run', W['rT'], gait(C, pr, dr, W['rs'], W['rl'], legs, run, (.55, 1.25), (.45, .95)), metresPerSecond=round(W['rs'] / (dr * W['rT']), 3))
    if sp != 'islandDeer':
        def attack(t):
            w = sst(0, .26, t) * sst(.42, .28, t); h = sst(.28, .42, t) * sst(.95, .52, t); snap = sst(.22, .34, t) * sst(.50, .42, t); boar = sp == 'coastalBoar'; loc = (0, -.10 * w + .16 * h, -.055 * w + .01 * h); q = rx((-.08 if boar else -.02) * w + (.10 if boar else .06) * h); pos = {'chest': rel(rx(-.06 * w + .07 * h)), 'neck1': rel(eul((-.28 if boar else .16) * w + (.16 if boar else -.20) * h, 0, (.25 * h if boar else 0))), 'neck2': rel(rx((-.12 if boar else .12) * w + (.10 if boar else -.12) * h)), 'head': rel(eul((-.18 if boar else .05) * w + (.20 if boar else .10) * h, (.22 * h if boar else .20 * h), 0)), 'jaw': rel(rx(-.62 * max(w * .5, snap) if not boar else -.12 * h)), 'ear.L': rel(rx(.8 * (w + h))), 'ear.R': rel(rx(.8 * (w + h))), 'tail1': rel(rx(-.5 * (w + h)))}; return pos, loc, q
        C.bake('attack', .90, stand(attack), loop=False, contact=.38)
    def hit(t): k = sst(0, .14, t) * sst(1, .30, t); j = s(t * 22) * k * .04; return {'chest': rel(eul(.05 * k, 0, .10 * k)), 'neck1': rel(eul(.26 * k, 0, .34 * k)), 'head': rel(eul(.18 * k + j, .22 * k, .1 * k)), 'jaw': rel(rx(-.3 * k)), 'tail1': rel(rx(.5 * k))}, (-.035 * k, -.075 * k, -.055 * k), eul(.05 * k, -.10 * k, 0)
    C.bake('hit', .50, stand(hit), loop=False)
    hip = A['torso'][3][1]; wid = A['torso'][4][2]
    def death(t):
        k = sst(.04, .60, t); f = sst(.0, .22, t); set_ = sst(.60, .74, t) * sst(1, .74, t); roll = -1.50 * k ** 1.25 - .05 * set_; q = eul(-.10 * s(math.pi * min(1, t * 1.7)), roll, .05 * k); zc = hip * (1 - k ** 1.6) + (wid * .92) * k ** 1.6 + .012 * set_; c0 = V((0, 0, hip)); loc = V((hip * .55 * k, 0, zc)) - q @ c0; pose = {'root': rel(q), 'neck1': rel(eul(-.25 * f - .10 * k, 0, .22 * f * (1 - k) + .05 * k)), 'neck2': rel(eul(-.12 * k, 0, .03 * k)), 'head': rel(eul(.10 * f, 0, .02 * k)), 'jaw': rel(rx(-.24 * k)), 'tail1': rel(rx(.2 * f)), 'tail2': rel(rx(.2 * k))}
        for n, ch in legs.items(): sg = 1 if n[0] == 'F' else -1; far = 1 if n[1] == 'R' else 0; pose[ch[0]] = rel(eul((.42 * f - .25 * k) * sg + .10 * far * k, .12 * far * k, 0)); pose[ch[1]] = rel(rx((-.75 * f + .42 * k) * sg)); pose[ch[2]] = rel(rx((.55 * f - .28 * k) * (1 if n[0] == 'F' else 1))); pose[ch[3]] = rel(rx(-.5 * f))
        return pose, tuple(loc)
    C.bake('death', 1.5, death, loop=False)

def export(rig, sp, info, C, extra=None):
    rig.animation_data.action = None; p = os.path.join(OUT, f'{sp}.glb'); bpy.context.scene.render.fps = FPS
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_skins=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True, export_def_bones=False)
    json.dump({'triangles': info, 'bones': len(rig.data.bones), 'clips': C.clips, **(extra or {})}, open(os.path.join(OUT, f'{sp}.json'), 'w'), indent=1); print('ANIMAL', sp, info, {k: v['seconds'] for k, v in C.clips.items()}, os.path.getsize(p), flush=True)
if __name__ == '__main__':
    for sp in argv[1].split(','):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if sp == 'islandScavenger': exec(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[sys.argv.index('-P') + 1])), 'scavenger.py')).read()); rig, info, C, bones = scavenger(); export(rig, sp, info, C, {'archetypes': {'scavenger': 'base + scav', 'lookout': 'base + lookout', 'guard': 'base + guard'}})
        else: rig, info, C, bones = animal(sp); export(rig, sp, info, C)
