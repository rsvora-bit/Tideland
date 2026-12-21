# Tideland world art (v0.19): first-person arms v4 surface. Same rest pose, bones and grip contact as the CP03 rig (tools/viewmodel-prototype/build_fp_prototype.py); only the skin changes.
# blender -b --factory-startup -P tools/world-art/build_hands.py -- <fp_arms_proto.glb> <mesh-out.glb>   then tools/world-art/splice-hands.mjs puts the mesh into the untouched rig + clips.
# Slots V4_glove, V4_sleeve, V4_strap, V4_metal. COLOR_0 = tint x painted wear/occlusion at half range; UV already divided by the tile.
import bpy, bmesh, sys, math, os, random
from mathutils import Vector, Matrix, Euler, noise
a = sys.argv[sys.argv.index('--') + 1:]; V = Vector; tau = math.tau; sst = lambda p, q, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - p) / (q - p))))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.abspath(a[0])); sc = bpy.context.scene; rig = next(o for o in sc.objects if o.type == 'ARMATURE'); rig.animation_data_clear(); [bpy.data.actions.remove(x) for x in list(bpy.data.actions) if x.name not in ('hatchet_idle', 'spear_idle')]; [bpy.data.objects.remove(o) for o in list(sc.objects) if o.type == 'MESH']
for pb in rig.pose.bones: pb.matrix_basis = Matrix()
WR = V((.268, .58, -.222)); EL = V((.345, .22, -.440)); SH = V((.27, -.16, -.36)); HE = [math.radians(x) for x in (-14, -10, 12)]; KX, KY = -.008, .095
FING = {'Index': (.027, (.042, .026, .021), .0098), 'Middle': (.009, (.046, .029, .022), .0102), 'Ring': (-.009, (.043, .027, .021), .0097), 'Pinky': (-.026, (.034, .021, .018), .0088)}
objs = []
class M:
    def __init__(s, slot, tile): s.bm = bmesh.new(); s.slot, s.tile = slot, tile; s.uv = s.bm.loops.layers.uv.new('UVMap'); s.col = s.bm.verts.layers.float_color.new('Col'); s.df = s.bm.verts.layers.deform.verify(); s.names = []
    def gi(s, n):
        if n not in s.names: s.names.append(n)
        return s.names.index(n)
    def vert(s, p, col, w):
        v = s.bm.verts.new(p); v[s.col] = (*[max(0, min(1, c * .5)) for c in (col if isinstance(col, tuple) else (col,) * 3)], 1); t = sum(w.values())
        for n, k in w.items(): v[s.df][s.gi(n)] = k / t
        return v
    def rings(s, R, cap=(True, True)):
        """R: [(points, colour fn/tuple, weights)] with equal point counts; UV from arc lengths."""
        prev = None; L = 0; n = len(R[0][0]); pr = None
        for pts, col, w in R:
            r = [s.vert(p, col[i] if isinstance(col, list) else col, w) for i, p in enumerate(pts)]; c = sum(pts, V()) / n; per = sum((pts[i] - pts[i - 1]).length for i in range(n))
            if prev:
                L2 = L + (c - pr).length
                for i in range(n):
                    f = s.bm.faces.new((prev[i], prev[(i + 1) % n], r[(i + 1) % n], r[i])); f.smooth = True
                    for l, (u, v) in zip(f.loops, ((i, L), (i + 1, L), (i + 1, L2), (i, L2))): l[s.uv].uv = (u / n * max(1, round(P0 / s.tile * 2)) / 2, v / s.tile)
                L = L2
            else: P0 = per
            if not prev and cap[0]: f = s.bm.faces.new(r[::-1]); f.smooth = True
            prev, pr = r, c
        if cap[1]: f = s.bm.faces.new(prev); f.smooth = True
    def done(s, name):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces); me = bpy.data.meshes.new(name); s.bm.to_mesh(me); s.bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); [o.vertex_groups.new(name=n) for n in s.names]; fin(o, s.slot)
def fin(o, slot):
    m = bpy.data.materials.get(slot) or bpy.data.materials.new(slot); m.use_nodes = True; o.data.materials.clear(); o.data.materials.append(m); o.parent = rig; o.modifiers.new('a', 'ARMATURE').object = rig; objs.append(o)
for sd, sx in (('R', 1), ('L', -1)):
    mir = lambda p: V((p[0] * sx, p[1], p[2])); rot = Euler((HE[0], HE[1] * sx, HE[2] * sx)).to_matrix(); W, E, S = mir(WR), mir(EL), mir(SH); pl = lambda x, y, z: W + rot @ V((x * sx, y, z)); r = random.Random(3 if sx > 0 else 4)
    lea, wear, dark = (.36, .245, .145), (.62, .47, .31), (.42, .38, .34); g = M('V4_glove', .12)
    # fingers: one continuous tube per finger, palmar side flattened onto the handle, creased joints, stitched side seam, worn tip
    def finger(chain, radius, frame, names, n=14, tip=.6):
        """chain: joint positions (canonical), frame(p, angle, r, palmShift) -> world point."""
        Ls = [(q - p).length for p, q in zip(chain, chain[1:])]; tot = sum(Ls); J = [0]; [J.append(J[-1] + l) for l in Ls]; st = [-.012]
        for k in range(3): l = Ls[k]; st += [J[k] + l * f for f in ((.04, .13, .24, .50, .76, .90) if k else (.10, .26, .50, .76, .90))]
        st += [tot, tot + radius * .50, tot + radius * .82]; R = []
        for q in st:
            k = 0 if q < J[1] else 1 if q < J[2] else 2; d = (chain[k + 1] - chain[k]).normalized(); p = chain[k] + d * (q - J[k]); dj = min(abs(q - J[1]), abs(q - J[2])); bulge = 1 + .055 * math.exp(-(dj / .0042) ** 2) - .05 * math.exp(-((dj - .0062) / .0018) ** 2); taper = 1 - .16 * max(0, q) / tot; e = max(0, (q - tot) / radius); rr = radius * taper * bulge * math.sqrt(max(.05, 1 - e * e)) * (.5 if q < -.008 else 1.04 if q < .004 else 1); pts, cols = [], []
            for i in range(n):
                t = i / n * tau; c = math.cos(t); fl = 1 - .10 * max(0, -c) ** 2; seam = .06 * (math.exp(-((math.sin(t) - 1) / .02) ** 2)); pts.append(frame(p, d, t, rr * (fl + seam), rr)); nz = noise.noise(V((q * 90, t, r.random() * .0 + radius * 900))); wr = sst(tot * .80, tot * 1.04, q) * .65 + .35 * math.exp(-(dj / .005) ** 2) * max(0, c); crease = .32 * math.exp(-((dj - .0062) / .0016) ** 2); cols.append(tuple((lea[j] + (wear[j] - lea[j]) * min(1, max(0, wr + nz * .25))) * (1 - crease) * (.60 if seam > .03 else 1) * (.55 + .45 * sst(-.006, .012, q)) for j in range(3)))
            w = {}; bl = .0055
            for b in range(3):
                lo = 1 if b == 0 else sst(J[b] - bl, J[b] + bl, q); hi = 1 if b == 2 else 1 - sst(J[b + 1] - bl, J[b + 1] + bl, q); x = lo * hi
                if x > .001: w[names[b]] = x
            if q < 0: w = {names[0]: .55, f'Hand_{sd}': .45}
            R.append((pts, cols, w))
        g.rings(R)
    def fr(p, d, t, rr, r0): return pl(p.x + math.cos(t) * rr - .0008, p.y, p.z + math.sin(t) * rr * .95) if abs(d.z) < .01 and abs(d.x) < .01 else pl(*(p + d.cross(V((0, 0, 1))).normalized() * math.cos(t) * rr + V((0, 0, 1)) * math.sin(t) * rr))
    for f, (z, Ls, rad) in FING.items():
        P = [V((KX, KY, z))]; [P.append(P[-1] + V((0, l, 0))) for l in Ls]; finger(P, rad * 1.03, fr, [f'{f}{i + 1}_{sd}' for i in range(3)])
    tb = rig.data.bones; TP = [tb[f'Thumb{i}_{sd}'].head_local for i in (1, 2, 3)] + [tb[f'Thumb3_{sd}'].tail_local]; inv = rot.inverted(); can = [(lambda q: V((q.x * sx, q.y, q.z)))(inv @ (p - W)) for p in TP]; can = [V((c.x, c.y, .052)) for c in can]; d0 = (can[1] - can[0]).normalized(); can = [can[0], can[0] + d0 * .040, can[0] + d0 * .071, can[0] + d0 * .095]; finger(can, .0128, fr, [f'Thumb{i}_{sd}' for i in (1, 2, 3)], 16)
    g.done('fingers_' + sd)
    # palm: fused anatomical volumes
    b = bmesh.new()
    def ell(c, rad, rx=(0, 0, 0)): m = Matrix.Translation(pl(*c)) @ (rot @ Matrix.Diagonal((sx, 1, 1)) @ Euler(rx).to_matrix()).to_4x4() @ Matrix.Diagonal((*rad, 1)); bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=1, matrix=m)
    ell((-.001, .046, .001), (.0165, .055, .040)); ell((.002, .074, .001), (.0150, .030, .0425)); ell((-.010, .032, .025), (.0145, .030, .021)); ell((-.014, .026, .044), (.0140, .021, .017)); ell((-.007, .040, -.024), (.0145, .036, .017)); ell((0, .010, 0), (.0225, .032, .031)); [ell((.0035, KY - .006, z), (.0112, .0135, .0088)) for z, *_ in FING.values()]
    me = bpy.data.meshes.new('palm_' + sd); b.to_mesh(me); b.free(); o = bpy.data.objects.new(me.name, me); sc.collection.objects.link(o); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0028; m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 4; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .30; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; me.name = o.name; hg = o.vertex_groups.new(name=f'Hand_{sd}'); fg = o.vertex_groups.new(name=f'Forearm_{sd}'); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); uv = me.uv_layers.new(name='UVMap'); loc = lambda p: (lambda q: V((q.x * sx, q.y, q.z)))(inv @ (p - W))
    for v in me.vertices:
        q = loc(v.co); n = v.normal.copy(); nl = loc(v.co + n) - q; w = sst(-.022, .004, q.y); hg.add([v.index], w, 'REPLACE') if w > 0 else None; fg.add([v.index], 1 - w, 'REPLACE') if w < 1 else None; patch = 1 if nl.x < -.3 and .018 < q.y < .088 and -.034 < q.z < .030 else 0; edge = 0
        if nl.x < -.2: edge = max(math.exp(-((q.y - .018) / .0018) ** 2), math.exp(-((q.z - .030) / .0018) ** 2)) * .4
        back = .28 * sum(math.exp(-((q.z - z) / .0018) ** 2) for z in (.018, 0, -.0175)) * (1 if nl.x > .4 and .025 < q.y < .078 else 0); knk = sst(.075, .092, q.y) * max(0, nl.x) * .8; nz = noise.fractal(q * 60, .7, 2, 3); k = min(1, max(0, knk + patch * .25 + nz * .25)); web = 1 - .35 * sst(.092, .104, q.y); ca.data[v.index].color = (*[max(0, min(1, (lea[j] + (wear[j] - lea[j]) * k) * (1 - edge - back) * web * (.78 if patch else 1) * .5)) for j in range(3)], 1); v.co += n * (noise.noise(q * 120) * .0005 - back * .0012 - edge * .001)
    for v in me.vertices:  # seat the palm on the handle: canonical grip axis (-.031, .081), radius .0172
        q = loc(v.co); dx, dy = q.x + .031, q.y - .081; D = math.hypot(dx, dy); lim = .0178
        if D < lim: k = lim / max(D, 1e-4); v.co = pl(-.031 + dx * k, .081 + dy * k, q.z)
    me.update()
    for p in me.polygons:
        p.use_smooth = True; c = loc(p.center + p.normal) - loc(p.center); k = abs(c.x) > .55
        for l in p.loop_indices: q = loc(me.vertices[me.loops[l].vertex_index].co); uv.data[l].uv = ((q.z if k else q.x + q.z * .3) / .12, q.y / .12)
    fin(o, 'V4_glove')
    # gauntlet, strap and buckle
    fd = (W - E).normalized(); e1 = fd.cross(V((0, 0, 1))).normalized(); e2 = fd.cross(e1); gg = M('V4_glove', .12); R = []; N = 22
    g1 = fd.cross(rot @ V((0, 0, 1))).normalized() * -1; g2 = rot @ V((0, 0, 1)); g2 = (g2 - fd * g2.dot(fd)).normalized(); g1 = g2.cross(fd) * (1 if (rot @ V((1, 0, 0))).dot(g2.cross(fd)) > 0 else -1)
    def wrist(y, th, rr, dy=0):
        # follows the forearm behind the wrist and the hand in front of it, so the gauntlet always runs inside the sleeve
        h = pl(math.cos(th) * rr * .84, y + dy, math.sin(th) * rr); f = W + fd * (y + dy) + g1 * sx * math.cos(th) * rr * .9 + g2 * math.sin(th) * rr; return f.lerp(h, sst(-.034, .004, y))
    for y, rr, c in ((-.080, .0330, .5), (-.064, .0335, .6), (-.050, .0338, .7), (-.040, .0336, .8), (-.030, .0330, .9), (-.022, .0325, .8), (-.012, .0318, 1.), (.0, .0312, .95), (.012, .0295, .7), (.020, .0250, .6)): R.append(([wrist(y, i / N * tau, rr * (1 + .02 * math.sin(i * 1.7 + y * 200)), .0012 * math.sin(i / N * tau * 5 + y * 90)) for i in range(N)], tuple(x * c for x in lea), {f'Forearm_{sd}': 1 - sst(-.022, .006, y) + 1e-4, f'Hand_{sd}': sst(-.022, .006, y) + 1e-4}))
    gg.rings(R, (False, False)); gg.done('gauntlet_' + sd); st = M('V4_strap', .2); R = []
    for y, o_ in ((-.0290, 0), (-.0290, .0030), (-.0140, .0030), (-.0140, 0)): R.append(([wrist(y, i / N * tau, .0338 + o_) for i in range(N)], (.85, .85, .85) if o_ else (.5, .4, .3), {f'Forearm_{sd}': .55, f'Hand_{sd}': .45}))
    st.rings(R, (False, False)); st.done('strap_' + sd); mt = M('V4_metal', .3); wS = {f'Forearm_{sd}': .55, f'Hand_{sd}': .45}
    for t0, (hy, hz) in ((.0, (.0105, .0020)), (.0, (.0020, .0100))):
        for s_ in (-1, 1):
            cy, cz = (-.0215, s_ * .0090) if hy > hz else (-.0215 + s_ * .0098, 0); R = [[wrist(cy + qy * hy, 0, .0362 + dx) + g2 * (.004 + cz + qz * hz) for qy, qz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for dx in (-.002, .0022)]; mt.rings([(R[0], 1., wS), (R[1], 1.5, wS)])
    mt.done('buckle_' + sd)
    # sleeve: folded cloth, bunched at the elbow, turned-back cuff
    sl = M('V4_sleeve', .26); R = []; N = 26; ud = (E - S).normalized(); wb = W - fd * .050; PTS = []
    for i in range(9): PTS.append((S.lerp(E, i / 8.6), .060 - .004 * i / 8, 0, i / 8))
    n2 = 20
    for i in range(1, n2 + 1): PTS.append((E.lerp(wb, i / n2), .055 - .0115 * i / n2, 1, i / n2))
    for j, (c, rr, seg, t) in enumerate(PTS):
        d = (PTS[min(j + 1, len(PTS) - 1)][0] - PTS[max(0, j - 1)][0]).normalized(); u = d.cross(V((0, 0, 1))).normalized(); v = d.cross(u); near = math.exp(-((c - E).length / .07) ** 2); end = math.exp(-((c - wb).length / .06) ** 2); pts, cols = [], []
        for i in range(N): th = i / N * tau; h = noise.noise(V((math.cos(th) * 1.4, math.sin(th) * 1.4, (c - S).length * 26 + math.cos(th) * 1.1)) + V((sx * 3, 0, 0))); k = 1 + h * (.05 + .10 * near + .06 * end); pts.append(c + (u * math.cos(th) + v * math.sin(th)) * rr * k); q = .78 + .42 * h + .06 * math.sin(th); cols.append((.34 * q, .37 * q, .27 * q))
        wf = 0 if seg == 0 and (c - E).length > .05 else sst(-.05, .05, (c - E).length * (1 if seg else -1)); R.append((pts, cols, {f'UpperArm_{sd}': 1 - wf + 1e-4, f'Forearm_{sd}': wf + 1e-4}))
    d = fd; u = d.cross(V((0, 0, 1))).normalized(); v = d.cross(u)
    for off, rr, q in ((.000, .0462, .55), (-.002, .0490, 1.15), (.006, .0502, 1.2), (.018, .0496, 1.1), (.023, .0476, .95), (.0225, .0440, .5), (.012, .0420, .3)): R.append(([wb + d * off + (u * math.cos(i / N * tau) + v * math.sin(i / N * tau)) * rr * (1 + .022 * noise.noise(V((math.cos(i / N * tau) * 3, math.sin(i / N * tau) * 3, sx * 2 + off * 60)))) for i in range(N)], (.38 * q, .41 * q, .31 * q), {f'Forearm_{sd}': 1}))
    sl.rings(R, (True, False)); sl.done('sleeve_' + sd)
with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
    for o in objs:
        c = o.data.color_attributes['Col']; d = [0.0] * (len(o.data.vertices) * 4); c.data.foreach_get('color', d); o.data.color_attributes.remove(c); c = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); c.data.foreach_set('color', d); o.data.color_attributes.active_color_name = 'Col'; o.data.color_attributes.render_color_index = 0
    bpy.ops.object.join()
o = objs[0]; o.name = o.data.name = 'FP_Arms'
# Press the glove onto the handle: in the real grip pose, skin inside the 17.2 mm handle is moved to its surface, then un-posed.
for act, sock, sd in (('hatchet_idle', 'GripR', 'R'), ('spear_idle', 'GripL', 'L')):
    act = bpy.data.actions[act]; rig.animation_data_create(); rig.animation_data.action = act; rig.animation_data.action_slot = act.slots[0]; sc.frame_set(int(act.frame_range[0])); bpy.context.view_layer.update(); T = rig.pose.bones[sock].matrix @ Matrix.Rotation(-math.pi / 2, 4, 'X'); TI = T.inverted(); B = {g.index: rig.pose.bones[g.name].matrix @ rig.data.bones[g.name].matrix_local.inverted() for g in o.vertex_groups}; own = {g.index for g in o.vertex_groups if g.name.endswith('_' + sd) and 'Arm' not in g.name and 'arm' not in g.name}; moved = 0
    for v in o.data.vertices:
        if not any(g.group in own and g.weight > .5 for g in v.groups): continue
        K = Matrix(((0,) * 4,) * 4); tw = sum(g.weight for g in v.groups)
        for g in v.groups: K += B[g.group] * (g.weight / tw)
        q = TI @ (K @ v.co); D = math.hypot(q.x, q.y)
        if D < .0177 and abs(q.z) < .07: k = .0177 / max(D, 1e-4); v.co = K.inverted() @ (T @ V((q.x * k, q.y * k, q.z))); moved += 1
    print('PRESSED', sd, moved)
rig.animation_data_clear(); [bpy.data.actions.remove(x) for x in list(bpy.data.actions)]
for pb in rig.pose.bones: pb.matrix_basis = Matrix()
print('HANDS', sum(len(p.vertices) - 2 for p in o.data.polygons), len(o.data.vertices)); bpy.ops.export_scene.gltf(filepath=os.path.abspath(a[1]), export_format='GLB', export_yup=True, export_materials='EXPORT', export_skins=True, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_def_bones=False)
