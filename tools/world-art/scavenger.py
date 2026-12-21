# Island scavenger: one skinned base plus parts per archetype. Executed by build_animals.py. Original design; most of the face is covered by a scarf and hood.
# Nodes: islandScavenger__lod<k>__<slot> (shared by all) and islandScavenger__lod<k>__<slot>__<archetype>. Weapons hang on hand.R (club, rifle) and hand.L (bow).
def scavenger():
    J = {'shoulder': (.185, -.005, 1.405), 'elbow': (.295, -.035, 1.13), 'wrist': (.350, .015, .885), 'fist': (.362, .035, .79), 'hip': (.098, 0, .92), 'knee': (.118, .028, .50), 'ankle': (.125, -.015, .10), 'ball': (.125, .11, .03), 'toe': (.125, .19, .03)}
    bones = [('root', (0, 0, 0), (0, .2, 0), None), ('hips', (0, 0, .92), (0, 0, 1.02), 'root'), ('spine', (0, 0, 1.02), (0, 0, 1.20), 'hips'), ('chest', (0, 0, 1.20), (0, 0, 1.42), 'spine'), ('neck', (0, -.005, 1.44), (0, .005, 1.54), 'chest'), ('head', (0, .005, 1.54), (0, .005, 1.76), 'neck')]
    legs = {}
    for sd, sx in (('L', 1), ('R', -1)):
        m = lambda n: V((J[n][0] * sx, *J[n][1:])); bones += [(f'clavicle.{sd}', V((.03 * sx, 0, 1.40)), m('shoulder'), 'chest'), (f'upperarm.{sd}', m('shoulder'), m('elbow'), f'clavicle.{sd}'), (f'forearm.{sd}', m('elbow'), m('wrist'), f'upperarm.{sd}'), (f'hand.{sd}', m('wrist'), m('fist'), f'forearm.{sd}'), (f'thigh.{sd}', m('hip'), m('knee'), 'hips'), (f'shin.{sd}', m('knee'), m('ankle'), f'thigh.{sd}'), (f'foot.{sd}', m('ankle'), m('ball'), f'shin.{sd}'), (f'toe.{sd}', m('ball'), m('toe'), f'foot.{sd}')]; legs['H' + sd] = [f'thigh.{sd}', f'shin.{sd}', f'foot.{sd}', f'toe.{sd}']
    fl, fr = V(J['fist']), V((-J['fist'][0], *J['fist'][1:])); bones.append(('nock', fl + V((0, 0, .17)), fl + V((0, 0, .24)), 'hand.L')); rig = armature(bones); parts = {}
    def put(slot, o): parts.setdefault(slot, []).append(o)
    def wr(k, f): return lambda p, n: (noise.noise(V((p.x * f, p.y * f, p.z * f * 1.9)) + V((4, 1, 2))) + .5 * noise.noise(V((p.x * f * 2.1, p.y * f * 2.1, p.z * f * 4)))) * k
    vary = lambda base, amt=.22, f=9: (lambda p, n: tuple(x * 1.35 * (1 - amt * .5 + amt * (noise.fractal(p * f, .7, 2, 3) * .5 + .5)) for x in base))
    skinb = [b for b in bones if b[0] != 'nock']; armx = lambda p: abs(p.x) > .185 + max(0, 1.34 - p.z) * .13
    # jacket
    b = bmesh.new(); loft(b, [((0, 0, z), a, d) for z, a, d in ((.79, .20, .150), (.82, .205, .155), (.92, .192, .142), (1.02, .176, .128), (1.16, .188, .138), (1.30, .200, .142), (1.38, .172, .118), (1.455, .092, .085), (1.475, .075, .075))], 22)
    for sx in (1, -1): loft(b, [((.13 * sx, 0, 1.40), .07, .075), ((.195 * sx, -.005, 1.385), .083, .085), ((.235 * sx, -.015, 1.28), .072, .076), ((.290 * sx, -.033, 1.13), .058, .060), ((.325 * sx, -.012, 1.00), .055, .056), ((.347 * sx, .010, .905), .048, .049), ((.350 * sx, .014, .882), .052, .053)], 14)
    j = fuse(b, .0115, 4, 'jacket', wr(.0055, 14)); skin(j, rig, skinb, lambda n, p: not n.startswith(('thigh', 'shin', 'foot', 'toe', 'head')) and (n[:-2] not in ('upperarm', 'forearm', 'hand') or armx(p) or (p.z > 1.30 and abs(p.x) > .12)) and not (armx(p) and p.z < 1.25 and n[:-2] not in ('upperarm', 'forearm', 'hand')) and not n.startswith('hand'), 4); jc = vary((.36, .325, .235)); paint(j, lambda p, n: tuple(x * (.55 if abs(p.x) < .012 and n.y > .3 and p.z < 1.42 else .72 if p.z < .835 and not armx(p) else .80 if armx(p) and p.z < .925 else 1) for x in jc(p, n))); fur_uv(j, skinb, .30, segs=[('t', V((0, 0, .8)), V((0, 0, 1.45)))] + [(k, V((x * sx, y, z)), V((x2 * sx, y2, z2))) for sx in (1, -1) for k, x, y, z, x2, y2, z2 in ((f'u{sx}', .20, -.005, 1.37, .295, -.035, 1.13), (f'f{sx}', .295, -.035, 1.13, .35, .015, .885))]); put('canvas', j)
    # trousers
    b = bmesh.new(); loft(b, [((0, 0, z), a, d) for z, a, d in ((1.0, .150, .105), (.92, .165, .120), (.84, .165, .122))], 18)
    for sx in (1, -1): loft(b, [((.085 * sx, 0, .90), .085, .108), ((.105 * sx, .012, .74), .083, .094), ((.118 * sx, .025, .52), .064, .070), ((.122 * sx, .008, .36), .062, .068), ((.125 * sx, -.008, .235), .066, .070), ((.125 * sx, -.012, .20), .054, .056)], 14)
    t = fuse(b, .012, 4, 'trousers', wr(.0055, 13)); skin(t, rig, skinb, lambda n, p: n == 'hips' and p.z > .74 or n.startswith(('thigh', 'shin')), 4); paint(t, vary((.235, .215, .175))); fur_uv(t, skinb, .30, segs=[(f't{sx}', V((.09 * sx, 0, .98)), V((.125 * sx, -.01, .18))) for sx in (1, -1)]); put('canvas', t)
    # boots
    for sd, sx in (('L', 1), ('R', -1)):
        b = bmesh.new(); x = .125 * sx; loft(b, [((x, -.012, .275), .057, .060), ((x, -.014, .18), .052, .056), ((x, -.016, .09), .048, .056), ((x, -.016, .05), .044, .05)], 14); loft(b, [((x, -.082, .05), .030, .036), ((x, -.060, .052), .043, .052), ((x, .02, .058), .045, .060), ((x, .09, .046), .052, .047), ((x, .150, .038), .047, .036), ((x, .188, .032), .026, .024)], 14); o = fuse(b, .0095, 3, 'boot', wr(.0018, 40))
        for v in o.data.vertices: v.co.z = max(0, v.co.z)
        skin(o, rig, skinb, lambda n, p, sd=sd: n in (f'shin.{sd}', f'foot.{sd}', f'toe.{sd}'), 4); lc = vary((.17, .125, .09)); paint(o, lambda p, n, lc=lc: (.07, .065, .06) if p.z < .022 else lc(p, n)); box_uv(o, .45); put('leather', o)
        # gloved fist closed around the Y axis through (.362, *, .79)
        b = bmesh.new(); F = lambda x, y, z: V((x * sx, y, z)); loft(b, [(F(.350, .014, .915), .033, .036), (F(.352, .016, .875), .033, .037), (F(.366, .030, .835), .030, .046), (F(.383, .034, .805), .020, .046), (F(.388, .034, .785), .016, .043)], 12)
        for q in range(4): y = .034 + (q - 1.5) * .0215; loft(b, [(F(.386, y, .803), .0125, .0115), (F(.391, y, .772), .0125, .0115), (F(.375, y, .748), .0122, .011), (F(.352, y, .748), .0118, .0105), (F(.340, y, .766), .011, .010), (F(.344, y, .782), .008, .008)], 8, Y)
        loft(b, [(F(.355, .055, .850), .016, .016), (F(.335, .068, .815), .0145, .0145), (F(.332, .058, .780), .013, .013), (F(.342, .036, .764), .010, .010)], 8, Y); g = fuse(b, .0055, 2, 'glove'); g.vertex_groups.new(name=f'forearm.{sd}'); g.vertex_groups.new(name=f'hand.{sd}')
        for v in g.data.vertices: w = sst(.905, .87, v.co.z); g.vertex_groups[f'hand.{sd}'].add([v.index], w, 'REPLACE'); g.vertex_groups[f'forearm.{sd}'].add([v.index], 1 - w, 'REPLACE')
        bind(g, rig); gc = vary((.27, .20, .135)); paint(g, lambda p, n, gc=gc: tuple(c * (.7 if p.z > .895 else 1) for c in gc(p, n))); box_uv(g, .35); put('leather', g)
    # head, scarf, eyes
    b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((-.005, 1.43, .058, .062), (.0, 1.51, .054, .064), (.016, 1.545, .052, .078), (.016, 1.59, .066, .090), (.008, 1.645, .074, .097), (.0, 1.70, .074, .097), (-.004, 1.745, .058, .078), (-.004, 1.768, .025, .035))], 18); loft(b, [((0, .088, 1.668), .010, .010), ((0, .100, 1.640), .012, .012), ((0, .104, 1.618), .014, .010)], 8)
    for sx in (1, -1): loft(b, [((.012 * sx, .094, 1.668), .009, .008), ((.036 * sx, .092, 1.671), .010, .008), ((.058 * sx, .074, 1.664), .008, .007)], 8); loft(b, [((.030 * sx, .084, 1.615), .018, .014), ((.055 * sx, .062, 1.617), .016, .016)], 8)
    h = fuse(b, .0065, 3, 'head'); rigid(h, rig, 'head'); sc_ = vary((.36, .215, .145), .2, 22); paint(h, lambda p, n: mix(sc_(p, n), (.22, .13, .09), sst(.018, .008, (p - V((math.copysign(.034, p.x), .090, 1.645))).length) * .55 + (.7 * sst(.006, .003, abs(p.z - 1.671)) if n.y > .2 and .015 < abs(p.x) < .055 else 0))); box_uv(h, .3); put('skin', h)
    for sx in (1, -1): b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=10, v_segments=6, radius=.0125); c0 = V((.034 * sx, .0855, 1.646)); bmesh.ops.translate(b, vec=c0, verts=b.verts); o = obj(b, 'e'); rigid(o, rig, 'head'); paint(o, lambda p, n, c0=c0: (.012, .012, .012) if (p - c0).normalized().y > .93 else (.16, .11, .06) if (p - c0).normalized().y > .74 else (.42, .38, .34)); box_uv(o, .5); hq = h.closest_point_on_mesh(c0); dl = hq[1] - hq[2] * .0085 - c0; [setattr(v, 'co', v.co + dl) for v in o.data.vertices]; put('eye', o)
    b = bmesh.new(); loft(b, [((0, y, z), a, d) for y, z, a, d in ((.0, 1.425, .122, .112), (.004, 1.45, .128, .118), (.004, 1.485, .100, .100), (.012, 1.52, .084, .096), (.020, 1.555, .078, .097), (.022, 1.59, .080, .100), (.020, 1.605, .080, .101), (.016, 1.612, .068, .086))], 24); s_ = fuse(b, .0075, 2, 'scarf', wr(.006, 20)); skin(s_, rig, skinb, lambda n, p: n in ('chest', 'neck', 'head') and not (n == 'chest' and p.z > 1.50) and not (n == 'head' and p.z < 1.48), 4); paint(s_, vary((.40, .145, .085), .3)); fur_uv(s_, skinb, .30, forced=('neck', V((0, 0, 1.44)), V((0, 0, 1.6)))); put('canvas', s_)
    # rigid kit
    def box(c, h, bev=.006, rot=None):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=2); bmesh.ops.scale(b, vec=h, verts=b.verts); bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bev, min(h) * .6), segments=2, affect='EDGES', profile=.5); M = Matrix.Translation(V(c)) @ (rot.to_matrix().to_4x4() if rot else Matrix()); bmesh.ops.transform(b, matrix=M, verts=b.verts); return b
    def kit(slot, b, bone, col, tile=.4): o = obj(b, 'k'); rigid(o, rig, bone); paint(o, vary(col, .3, 16)); box_uv(o, .30 if slot.startswith('canvas') else tile); put(slot, o)
    def tube(ps, rs, n=8, up=None): b = bmesh.new(); loft(b, [(p, r, r) for p, r in zip(ps, rs if isinstance(rs, (list, tuple)) else [rs] * len(ps))], n, up); return b
    lea, dk, st, wd, cv = (.24, .165, .10), (.13, .115, .10), (.42, .42, .41), (.42, .29, .17), (.33, .31, .22)
    b = bmesh.new(); n = 26; [b.verts.new((math.cos(k / n * math.tau) * a, math.sin(k / n * math.tau) * d, z)) for z, a, d in ((.915, .199, .150), (.955, .194, .145)) for k in range(n)]; b.verts.ensure_lookup_table(); [b.faces.new((b.verts[k], b.verts[(k + 1) % n], b.verts[n + (k + 1) % n], b.verts[n + k])) for k in range(n)]; bmesh.ops.solidify(b, geom=b.faces[:], thickness=-.006); kit('leather', b, 'hips', lea); kit('steel', box((0, .152, .935), (.026, .006, .024), .003), 'hips', st)
    for x, w in ((.115, .040), (-.120, .046)): kit('canvas', box((x, .150, .885), (w, .030, .050), .010, Quaternion(Z, -x * 3.2)), 'hips', (.29, .25, .17)); kit('canvas', box((x, .158, .915), (w + .003, .028, .018), .008, Quaternion(Z, -x * 3.2)), 'hips', (.24, .205, .14))
    for sx in (1, -1): kit('leather', box((.119 * sx, .098, .50), (.045, .012, .058), .010, Quaternion(X, .06)), f'shin.{"L" if sx > 0 else "R"}', dk)
    # archetypes: soft headwear is an open shell cut from an enlarged skull
    def shell(rings, cut, slot, col, k=.004, th=.007, bone='head', vox=.009):
        b = bmesh.new(); loft(b, rings, 24); o = fuse(b, vox, 3, 'sh', wr(k, 15)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if cut(f.calc_center_median())], context='FACES'); bm.to_mesh(o.data); bm.free(); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = th; m.offset = 1; apply(o); rigid(o, rig, bone); paint(o, vary(col, .25)); box_uv(o, .30); put(slot, o)
    hd = lambda g, zs: [((0, y - .004, z), a + g, d + g) for y, z, a, d in zs]
    shell(hd(.010, ((.004, 1.655, .076, .099), (.0, 1.70, .077, .100), (-.004, 1.750, .062, .083), (-.006, 1.778, .030, .042))), lambda c: c.z < 1.668, 'canvas__scavenger', (.20, .235, .235), .003, .010); hood = ((-.03, 1.475, .110, .095), (-.022, 1.53, .092, .100), (-.012, 1.60, .090, .108), (-.004, 1.68, .090, .110), (-.012, 1.75, .076, .096), (-.03, 1.79, .036, .050))
    shell(hd(.010, hood), lambda c: c.z < 1.49 or (c.y > .035 and c.z < 1.708 - abs(c.x) * .35), 'canvas__lookout', (.235, .265, .195), .005, .008)
    shell(hd(.016, ((.004, 1.57, .080, .101), (.0, 1.64, .080, .102), (.0, 1.70, .078, .101), (-.004, 1.752, .062, .083), (-.006, 1.782, .030, .042))), lambda c: c.z < 1.580 or (c.y > .03 and 1.632 < c.z < 1.668 and abs(c.x) < .072), 'steel__guard', (.34, .355, .33), 0, .006, vox=.008)
    kit('steel__guard', box((0, .121, 1.683), (.074, .007, .009), .003, Quaternion(X, -.1)), 'head', (.27, .28, .26)); kit('steel__guard', box((0, .122, 1.598), (.010, .006, .034), .003), 'head', (.27, .28, .26)); [kit('steel__guard', box((x, .121, 1.600), (.004, .004, .016), .001), 'head', (.05, .05, .05)) for x in (-.034, -.024, .024, .034)]
    # scavenger: rolled bag, satchel strap, club
    kit('canvas__scavenger', box((0, -.215, 1.18), (.135, .070, .165), .035), 'chest', cv); kit('canvas__scavenger', tube([V((x, -.235, 1.40)) for x in (-.17, -.165, 0, .165, .17)], (.030, .055, .057, .055, .030), 14, Z), 'chest', (.30, .20, .15)); [kit('leather__scavenger', box((x, -.292, 1.40), (.010, .008, .058), .003), 'chest', lea) for x in (-.09, .09)]
    def strap(ps, w, slot, bone='chest', col=lea):
        b = bmesh.new(); pr = None
        for i, p in enumerate(ps):
            p = V(p); d = (V(ps[min(i + 1, len(ps) - 1)]) - V(ps[max(0, i - 1)])).normalized(); nr = V((p.x, p.y, 0)).normalized(); sd = d.cross(nr).normalized(); r = (b.verts.new(p - sd * w), b.verts.new(p + sd * w))
            if pr: b.faces.new((pr[0], pr[1], r[1], r[0]))
            pr = r
        bmesh.ops.solidify(b, geom=b.faces[:], thickness=.006); kit(slot, b, bone, col)
    for sl in ('scavenger', 'guard', 'lookout'):
        for sx in ((1, -1) if sl != 'lookout' else (1,)): strap([(.105 * sx, -.150, 1.33), (.115 * sx, -.10, 1.435), (.118 * sx, .02, 1.440), (.112 * sx, .115, 1.37), (.105 * sx, .152, 1.27), (.108 * sx, .150, 1.16), (.150 * sx, .100, 1.07), (.190 * sx, .0, 1.03)], .016, f'leather__{sl}')
    P = lambda dx, dy, dz: fr + V((dx, dy, dz)); kit('wood__scavenger', tube([P(0, -.10, 0), P(0, 0, 0), P(0, .16, 0), P(0, .38, 0), P(0, .56, .004), P(0, .60, .004)], (.016, .015, .018, .027, .034, .022), 12, Z), 'hand.R', wd); [kit('steel__scavenger', tube([P(0, y, 0), P(0, y + .03, 0)], .034, 12, Z), 'hand.R', st) for y in (.42, .52)]
    for k in range(7): a = k * 2.4; y = .435 + k * .021; kit('steel__scavenger', tube([P(math.cos(a) * .02, y, math.sin(a) * .02), P(math.cos(a) * .062, y + .004, math.sin(a) * .062), P(math.cos(a) * .070, y + .005, math.sin(a) * .070)], (.0035, .0032, .0065), 6, Y), 'hand.R', st)
    # guard: plates and a long gun; barrel follows the forearm (rest -Z), grip runs along -Y
    kit('steel__guard', box((0, .160, 1.235), (.128, .010, .130), .008, Quaternion(X, .07)), 'chest', (.38, .39, .36)); kit('steel__guard', box((0, .150, 1.06), (.110, .009, .038), .006), 'spine', (.33, .34, .31)); kit('steel__guard', box((0, -.155, 1.22), (.130, .010, .150), .008), 'chest', (.31, .32, .30)); kit('canvas__guard', box((0, -.205, 1.16), (.100, .045, .11), .02), 'chest', cv)
    for sx in (1, -1):
        sd = 'L' if sx > 0 else 'R'
        for k in range(3): kit('steel__guard', box((.262 * sx + .012 * k * sx, -.014, 1.375 - .052 * k), (.012, .070 - .006 * k, .034), .005, Quaternion(Y, sx * (.72 - .22 * k))), f'upperarm.{sd}', (.36, .37, .34))
        kit('steel__guard', box((.119 * sx, .104, .515), (.047, .011, .066), .008, Quaternion(X, .06)), f'shin.{sd}', (.34, .35, .32)); kit('canvas__guard', box((.055 * sx, .172, 1.05), (.030, .022, .045), .008), 'spine', (.25, .24, .18))
    gx = lambda x, f, u: fr + V((x, u, -f))  # f forward along barrel, u up from the grip
    def gb(f, u, hf, hu, hx, slot, col, bev=.004): kit(slot, box(gx(0, f, u), (hx, hu, hf), bev), 'hand.R', col)
    gb(.0, -.005, .017, .055, .014, 'wood__guard', wd); gb(.10, .070, .155, .026, .020, 'steel__guard', (.25, .255, .25)); gb(-.165, .045, .125, .022, .016, 'wood__guard', wd, .008); gb(-.290, .030, .012, .055, .019, 'leather__guard', dk); gb(.335, .055, .105, .020, .021, 'wood__guard', wd, .009); kit('steel__guard', tube([gx(0, .24, .084), gx(0, .64, .084)], .0105, 10, Y), 'hand.R', (.22, .22, .22)); kit('steel__guard', tube([gx(0, .60, .084), gx(0, .665, .084)], .0165, 10, Y), 'hand.R', (.28, .27, .26)); gb(.155, .005, .026, .058, .012, 'steel__guard', (.30, .29, .27)); gb(.575, .108, .006, .013, .003, 'steel__guard', st, .001); gb(.0, .106, .016, .010, .010, 'steel__guard', st, .002); gb(.055, .022, .034, .003, .006, 'steel__guard', st, .001)
    # lookout: recurve bow in the left hand (limbs along Y at rest, arrow along -Z), quiver, goggles
    B = lambda y, back: fl + V((0, y, -back)); bow = [(-.62, -.085), (-.585, -.125), (-.50, -.095), (-.34, -.02), (-.16, .012), (0, .0), (.16, .012), (.34, -.02), (.50, -.095), (.585, -.125), (.62, -.085)]; b = bmesh.new(); loft(b, [(B(y, k), .013 if abs(y) > .1 else .016, .006 + .012 * (1 - abs(y) / .62)) for y, k in bow], 8, X); kit('wood__lookout', b, 'hand.L', wd); kit('leather__lookout', tube([B(-.055, .001), B(.055, .001)], .0195, 10, Z), 'hand.L', lea)
    b = bmesh.new(); nk = fl + V((0, 0, .17)); T0, T1 = B(-.60, -.105), B(.60, -.105); nk.z = T0.z; loft(b, [(T0, .0022, .0022), (nk, .0022, .0022), (T1, .0022, .0022)], 5, X); o = obj(b, 'str'); o.vertex_groups.new(name='hand.L'); o.vertex_groups.new(name='nock'); [o.vertex_groups['nock' if abs(v.co.y - nk.y) < .1 else 'hand.L'].add([v.index], 1, 'REPLACE') for v in o.data.vertices]; bind(o, rig); paint(o, lambda p, n: (.75, .70, .58)); box_uv(o, .4); put('leather__lookout', o)
    kit('leather__lookout', tube([V((.09, -.185, 1.02)), V((-.02, -.200, 1.28)), V((-.075, -.205, 1.42))], (.040, .046, .049), 12), 'chest', lea)
    for k in range(6): a = k * 1.05; e = V((-.075 + math.cos(a) * .025, -.205 + math.sin(a) * .025, 1.40)); d = V((-.36, -.02, .93)).normalized(); kit('wood__lookout', tube([e, e + d * .17], .0036, 5), 'chest', wd); q = e + d * .13; b = bmesh.new(); [b.faces.new([b.verts.new(q + x) for x in (V((0, 0, 0)), w * .014 + d * .008, w * .014 + d * .05, d * .055)]) for w in (V((0, 1, 0)), V((0, -1, 0)), d.cross(Y))]; kit('canvas__lookout', b, 'chest', (.55, .50, .42))
    for sx in (1, -1): kit('steel__lookout', tube([V((.034 * sx, .098, 1.700)), V((.035 * sx, .128, 1.706))], (.024, .023), 14, Z), 'head', (.36, .30, .20)); kit('eye', tube([V((.035 * sx, .126, 1.7055)), V((.035 * sx, .130, 1.7065))], (.018, .017), 12, Z), 'head', (.06, .10, .10)) if False else None
    kit('leather__lookout', box((0, .104, 1.700), (.080, .008, .013), .004), 'head', dk)
    J2 = {k: join(v, k) for k, v in parts.items()}; tri = {k: sum(len(p.vertices) - 2 for p in o.data.polygons) for k, o in J2.items()}
    budget = {'canvas': [5200, 1500, 420], 'leather': [2600, 760, 200], 'skin': [900, 220, 60], 'eye': [240, 60, 0]}; cnt = {k: budget.get(k) or [min(tri[k], 1500), min(tri[k], 420), min(tri[k], 90)] for k in J2}; info = lods(J2, rig, 'islandScavenger', cnt); C = Clip(rig, bones); hclips(C, legs, fl, fr); C.settle('death', [o for o in bpy.data.objects if '__lod0__' in o.name and not o.name.endswith(('__guard', '__lookout', '__scavenger'))]); return rig, info, C, bones

def hclips(C, legs, fl, fr):
    s, c, tau = math.sin, math.cos, math.tau; par = C.par; H = C.head; order = [b[0] for b in C.bones]
    def fk(pose, loc):
        G, Ps = {}, {}
        for b in order:
            p = par[b]; g = G[p] if p else Quaternion(); q = pose.get(b); G[b] = g if q is None else (g @ q[0] if q[1] else q[0]); Ps[b] = (Ps[p] + g @ (H[b] - H[p])) if p else H[b] + V(loc)
        return G, Ps
    def reach(pose, loc, sd, target, pole, hand=None):
        """Two-bone IK: puts the wrist of side sd at target with the elbow towards pole."""
        G, Ps = fk(pose, loc); u, f, h = f'upperarm.{sd}', f'forearm.{sd}', f'hand.{sd}'; a = Ps[u]; L1, L2 = (H[f] - H[u]).length, (H[h] - H[f]).length; d = target - a; D = max(.12, min(L1 + L2 - .003, d.length)); d = d.normalized(); x = (L1 * L1 + D * D - L2 * L2) / (2 * D); y = math.sqrt(max(0, L1 * L1 - x * x)); pl = V(pole); pl = (pl - d * pl.dot(d)).normalized(); e = a + d * x + pl * y; w = a + d * D
        pose[u] = absr((H[f] - H[u]).rotation_difference(e - a)); pose[f] = absr((H[h] - H[f]).rotation_difference(w - e)); pose[h] = absr(hand if hand is not None else pose[f][0]); return pose
    wristR, wristL = H['hand.R'], H['hand.L']
    def rifle(pose, loc, grip, q, left=True):
        """Right fist at grip with gun orientation q; the left fist closes on the fore-end."""
        reach(pose, loc, 'R', grip + q @ (wristR - fr), (-.75, -.35, -.8), q); 
        if left: fe = grip + q @ V((.002, .050, -.335)); ql = q @ Quaternion(Y, -1.25) @ Quaternion(Z, math.pi); ql = q @ Quaternion(V((0, 0, 1)), 1.35); reach(pose, loc, 'L', fe + ql @ (wristL - fl), (.7, -.2, -.9), ql)
        return pose
    def plant(pose, loc, q=Quaternion(), foot=None):
        pose['root'] = rel(q)
        for n, ch in legs.items(): f = H[ch[3]]; dx = (foot or {}).get(n, (0, 0)); pose.update(leg_ik(C, ch, (f.y + dx[0], f.z + dx[1]), 0, 0, lambda h: q @ h + V(loc)))
        return pose
    LOW = Quaternion(Z, .75) @ rx(.95); AIM = rx(math.pi / 2)  # low ready across the body / level
    def upper(kind, pose, loc, t, amp=0.0, ph=0.0):
        G, Ps = fk(pose, loc); ch = lambda p: Ps['chest'] + G['chest'] @ (V(p) - H['chest'])
        if kind == 'rifle_low': g = G['chest']; rifle(pose, loc, ch((-.13, .20, 1.06)) + V((0, s(ph) * amp * .03, 0)), g @ LOW)
        elif kind == 'rifle_aim': rifle(pose, loc, ch((-.125, .235, 1.335)), G['chest'] @ rx(math.pi / 2)); 
        return pose
    def arms(pose, a, el=.35, out=.08): pose['upperarm.L'] = rel(eul(a, -out, 0)); pose['upperarm.R'] = rel(eul(-a, out, 0)); pose['forearm.L'] = rel(rx(el + max(0, a) * .5)); pose['forearm.R'] = rel(rx(el + max(0, -a) * .5))
    FT = {'HL': (.07, 0), 'HR': (-.07, 0)}
    def idle(t):
        b = s(t * tau * 2); lk = s(t * tau) * .5; sh = s(t * tau) * .012; loc = (sh, 0, -.012 + .002 * b); p = {'hips': rel(eul(0, sh * 1.5, 0)), 'spine': rel(rx(-.03 + .012 * b)), 'chest': rel(eul(-.02 + .018 * b, 0, lk * .12)), 'neck': rel(eul(.05, 0, lk * .5)), 'head': rel(eul(.02, 0, lk * .6))}; arms(p, 0, .22 + .02 * b); return plant(p, loc, foot=FT), loc
    C.bake('idle', 5.0, idle)
    def ridle(t): p, loc = idle(t); [p.pop(k) for k in list(p) if 'arm' in k]; return upper('rifle_low', p, loc, t), loc
    C.bake('idle_rifle', 5.0, ridle)
    def hgait(stride, duty, lift, bob, lean, armamp, el, kind=None, crouch=.02, kick=.9):
        def fn(t):
            a = t * tau; loc = (s(a) * -.014, 0, -crouch + bob * c(a * 2 + (.6 if duty > .5 else 2.4))); tw = c(a) * .16 * armamp; q = Quaternion(); p = {'root': rel(q), 'hips': rel(eul(-lean * .3, s(a) * .025, tw * .5)), 'spine': rel(eul(-lean * .4, 0, -tw * .5)), 'chest': rel(eul(-lean * .3, 0, -tw * .7)), 'neck': rel(eul(lean * .45, 0, tw * .4)), 'head': rel(eul(lean * .45, 0, tw * .3))}
            for n, ch in legs.items():
                u = (t + (0 if n == 'HL' else .5)) % 1; f0 = H[ch[3]]; ql = p['hips'][0]
                if u < duty: w = u / duty; y = stride * (.5 - w); hl = sst(.55, 1, w); ca = -hl * .75 + .22 * sst(.14, 0, w); z = .22 * .14 * sst(.14, 0, w); toe = .22 * sst(.14, 0, w)
                else: w = (u - duty) / (1 - duty); e = w * w * (3 - 2 * w); y = stride * (-.5 + e); z = s(math.pi * w) ** .9 * lift + .031 * sst(.7, 1, w); ca = -.75 * (1 - w) + .22 * w - s(math.pi * min(1, w * 1.25)) * kick * (1 - w * .6); toe = ca * sst(0, .2, w)
                p.update(leg_ik(C, ch, (f0.y + y + stride * .04, f0.z + z), toe, ca, lambda h: V(loc) + H['hips'] + ql @ (h - H['hips'])))
            if kind: upper(kind, p, loc, t, 1, a * 2)
            else: arms(p, -c(a) * armamp * .55, el)
            return p, loc
        return fn
    C.bake('walk', 1.10, hgait(.62, .60, .055, .016, .06, .75, .28), metresPerSecond=round(.62 / (.60 * 1.10), 3)); C.bake('run', .66, hgait(.82, .36, .17, .034, .24, 1.35, 1.25, crouch=.055, kick=1.1), metresPerSecond=round(.82 / (.36 * .66), 3)); C.bake('walk_rifle', 1.10, hgait(.62, .60, .055, .014, .08, .45, 0, 'rifle_low'), metresPerSecond=round(.62 / (.60 * 1.10), 3)); C.bake('run_rifle', .66, hgait(.82, .36, .17, .030, .22, .6, 0, 'rifle_low', .055, 1.1), metresPerSecond=round(.82 / (.36 * .66), 3))
    STN = {'HL': (.16, 0), 'HR': (-.14, 0)}
    def melee(t):
        w = sst(0, .30, t) * sst(.46, .32, t); h = sst(.32, .46, t) * sst(1, .62, t); loc = (0, -.05 * w + .13 * h, -.045 - .035 * h); p = {'hips': rel(eul(0, 0, -.25 * w + .28 * h)), 'spine': rel(eul(.10 * w - .16 * h, 0, -.22 * w + .22 * h)), 'chest': rel(eul(.12 * w - .20 * h, 0, -.35 * w + .38 * h)), 'neck': rel(eul(.08 * h, 0, .35 * w - .35 * h)), 'head': rel(eul(.08 * h, 0, .3 * w - .3 * h))}; arms(p, 0, .5); r = 1 - w - h; p['upperarm.R'] = rel(eul(2.55 * w + .85 * h, .30 * w + .05 * r, 0)); p['forearm.R'] = rel(rx(1.25 * w + .22 * h + .5 * r)); p['hand.R'] = rel(rx(.35 * w - .55 * h)); p['upperarm.L'] = rel(eul(.75 * w - .35 * h, -.25, 0)); p['forearm.L'] = rel(rx(.9 * w + .6 * h + .5 * r)); return plant(p, loc, foot=STN), loc
    C.bake('attack_melee', .95, melee, loop=False, contact=.44)
    def aim(t, k=0):
        b = s(t * tau); loc = (0, -.02 - .02 * k, -.05); p = {'hips': rel(eul(0, 0, -.30)), 'spine': rel(eul(-.05 + .05 * k, 0, .02)), 'chest': rel(eul(-.05 + .06 * k + .006 * b, 0, .28)), 'neck': rel(eul(.03, 0, 0)), 'head': rel(eul(-.02, -.16, 0))}; plant(p, loc, foot=STN); G, Ps = fk(p, loc); rifle(p, loc, Ps['chest'] + V((-.120, .215 - .045 * k, .130 + .006 * k + .002 * b)), rx(math.pi / 2 + .10 * k)); return p, loc
    C.bake('aim_rifle', 3.0, aim); C.bake('fire_rifle', .40, lambda t: aim(0, sst(0, .10, t) * sst(1, .10, t)), loop=False, contact=.0)
    def bow(t, d, k=0):
        b = s(t * tau) * .003; loc = (0, -.02, -.035); p = {'hips': rel(eul(0, 0, -.55)), 'spine': rel(eul(0, 0, -.18)), 'chest': rel(eul(0, -.03, -.22)), 'neck': rel(eul(0, 0, .42)), 'head': rel(eul(.02, -.05, .48))}; plant(p, loc, foot=STN); G, Ps = fk(p, loc); ql = Quaternion(Y, -.10) @ rx(math.pi / 2); gL = V((.03, .60 + .02 * k, 1.42 + b)); n0 = gL + ql @ V((0, 0, .105)); an = V((-.055, .125, 1.505 + b)); n1 = n0.lerp(an, d); reach(p, loc, 'L', gL + ql @ (wristL - fl), (.6, 0, -.8), ql); qr = Quaternion(Z, 0) @ rx(math.pi / 2); rest = V((-.10, .30, 1.30)); tg = (n1 + V((-.012, -.02, 0))) if k == 0 else an + V((-.05, -.10 * k, .01)); reach(p, loc, 'R', tg + qr @ (wristR - fr), (-.8, -.5, .10), qr); G, Ps = fk(p, loc); nockd = G['hand.L'].inverted() @ (n1 - Ps['hand.L']) - (V((fl.x, fl.y, fl.z + .105)) - H['hand.L']) if k == 0 else V((0, 0, 0)); return p, {'root': loc, 'nock': nockd}
    C.bake('aim_bow', 3.0, lambda t: bow(t, 1)); C.bake('draw_bow', .80, lambda t: bow(0, sst(.1, .9, t)), loop=False); C.bake('fire_bow', .45, lambda t: bow(0, 1, 0) if t < .02 else bow(0, 0, max(.02, sst(0, .12, t) * sst(1.2, .4, t))), loop=False, contact=.02)
    def hit(t): k = sst(0, .14, t) * sst(1, .30, t); loc = (-.02 * k, -.09 * k, -.05 * k); p = {'spine': rel(eul(.12 * k, .06 * k, .18 * k)), 'chest': rel(eul(.16 * k, .05 * k, .25 * k)), 'neck': rel(rx(-.22 * k)), 'head': rel(eul(-.18 * k, 0, -.1 * k))}; arms(p, .25 * k, .22 + .7 * k, .08 + .22 * k); return plant(p, loc, foot=FT), loc
    C.bake('hit', .50, hit, loop=False)
    def death(t):
        k = sst(.02, .42, t); f = sst(.26, .72, t); q = rx(1.50 * f ** 1.3); hz = .92 * (1 - .52 * k * (1 - f)); hz = hz * (1 - f ** 1.5) + .13 * f ** 1.5; ctr = V((0, 0, .92)); loc = V((0, -.10 * k - .38 * f, hz)) - q @ ctr; p = {'root': rel(q), 'spine': rel(rx(-.30 * k * (1 - f) + .02 * f)), 'chest': rel(rx(-.25 * k * (1 - f) + .03 * f)), 'neck': rel(eul(-.35 * k * (1 - f), 0, .15 * f)), 'head': rel(eul(-.25 * k * (1 - f), 0, .45 * f))}
        for sd, sg in (('L', 1), ('R', -1)): p[f'thigh.{sd}'] = rel(eul(1.25 * k * (1 - f) + (.42 if sd == 'L' else .10) * f, -.16 * sg * f, 0)); p[f'shin.{sd}'] = rel(rx(-1.75 * k * (1 - f) - (.75 if sd == 'L' else .16) * f)); p[f'foot.{sd}'] = rel(rx(.35 * k * (1 - f) - .35 * f)); p[f'upperarm.{sd}'] = rel(eul(.45 * k * (1 - f) + .10 * f, -sg * (.15 * k + (.75 if sd == 'R' else .40) * f), 0)); p[f'forearm.{sd}'] = rel(rx(.7 * k * (1 - f) + .25 * f))
        return p, tuple(loc)
    C.bake('death', 1.6, death, loop=False)
