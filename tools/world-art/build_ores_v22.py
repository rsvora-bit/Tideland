# Tideland world art (v0.22): stone, metal and sulfur outcrops with a silhouette of their own. Original, procedural; made for Tideland, no outside sources.
# blender -b --factory-startup -P tools/world-art/build_ores_v22.py -- <outDir>            writes ore_<kind>.glb and ore_<kind>.json
# stone = low stacked blocks along bedding planes, metal = a fan of steep slabs leaning one way, sulfur = a cleft crag with crystals growing out of the gap.
# Node names, origin, buried foot, COLOR_0 and triangle limits are those of build_ores_v5.py, so mining stages and seating work unchanged.
import os
HERE22 = os.path.dirname(os.path.abspath(__file__)); exec(compile(open(os.path.join(HERE22, 'build_ores_v5.py')).read().split('os.makedirs(OUT')[0], 'build_ores_v5', 'exec'))
KINDS = ['stone', 'metal', 'sulfur']; SEED22 = {'stone': 7100, 'metal': 7200, 'sulfur': 7300}

def slab(size, seed, cuts=5, bite=(.72, .95)):
    """A block split along joints: a box of six slightly turned faces, then a few oblique breaks at the corners. Flat faces and sharp edges."""
    r = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); S = Vector(size)
    for v in bm.verts: v.co = Vector((v.co.x * S.x * r.uniform(.84, 1.06), v.co.y * S.y * r.uniform(.84, 1.06), v.co.z * S.z * r.uniform(.9, 1.05)))
    for _ in range(cuts):
        n = Vector((r.choice((-1, 1)) * r.uniform(.4, 1), r.choice((-1, 1)) * r.uniform(.4, 1), r.choice((-1, 1, 1)) * r.uniform(.3, 1))); n = Vector((n.x / S.x, n.y / S.y, n.z / S.z)).normalized()
        reach = max(v.co.dot(n) for v in bm.verts); hit = bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=n * reach * r.uniform(*bite), plane_no=n, clear_outer=True); edges = [e for e in hit['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if edges: bmesh.ops.contextual_create(bm, geom=edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def at(x, y, z, yaw, lean, turn=0.): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(lean, 4, 'Y') @ Matrix.Rotation(turn, 4, 'Z')

def layout(kind, i, r):
    """(half size, place, yaw, lean, turn) of every block."""
    out = []
    if kind == 'stone':  # beds: wide at the foot, every bed a little smaller and pushed aside; the whole pile dips gently
        dip = r.uniform(.10, .20); yaw = r.random() * 6; beds = [(.80, .62, .22, .10), (.68, .54, .20, .46), (.50, .42, .17, .80)][:3 if i != 1 else 2]
        for n, (a, b, h, z) in enumerate(beds):
            push = r.uniform(.06, .16) * n; out.append(((a, b * .62, h), (math.cos(yaw) * push, math.sin(yaw) * push - b * .34, z), yaw + r.uniform(-.12, .12), dip, 0)); out.append(((a * .66, b * .56, h * r.uniform(.8, 1.1)), (math.cos(yaw) * push - .16, math.sin(yaw) * push + b * .48, z - .03), yaw + r.uniform(-.2, .2), dip * r.uniform(.6, 1.3), 0))
        if i == 1: out += [((.40, .30, .34), (.42, .20, .50), yaw + .8, .30, .4), ((.30, .26, .24), (-.52, .30, .34), yaw - .5, -.35, .2)]
        if i == 2: out.append(((.26, .22, .16), (.66, -.44, .10), yaw + 1, .25, 0))
    elif kind == 'metal':  # plates standing on edge, all leaning to one side, tallest in the middle
        yaw = r.random() * 6; c, s = math.cos(yaw), math.sin(yaw); n = (7, 6, 8)[i]
        for k in range(n):
            u = (k / (n - 1) - .5) * 2; tall = (1.12 - .58 * abs(u) ** 1.3) * r.uniform(.86, 1.1); along = u * .50; side = r.uniform(-.13, .13)
            out.append(((.13 + .05 * r.random(), .34 * r.uniform(.8, 1.15), tall * .66), (c * along - s * side, s * along + c * side, tall * .30), yaw + r.uniform(-.16, .16), .26 + u * .24 + r.uniform(-.06, .06), 0))
        out.append(((.26, .30, .22), (-s * .46, c * .46, .06), yaw + .5, -.4, .3)); out.append(((.22, .26, .18), (s * .48, -c * .48, .04), yaw - .7, .4, .1))
    else:  # two horns with a cleft between them, and shoulders
        yaw = r.random() * 6; c, s = math.cos(yaw), math.sin(yaw); g = .27
        for q, tall in ((1, 1.16), (-1, (.84, 1.02, .66)[i])): out.append(((.30, .40, tall * .62), (c * g * q, s * g * q, tall * .28), yaw + r.uniform(-.2, .2), .20 * q, r.uniform(-.3, .3))); out.append(((.24, .28, tall * .40), (c * (g + .26) * q - s * .22, s * (g + .26) * q + c * .22, tall * .10), yaw + r.uniform(-.5, .5), .42 * q, .3))
        out.append(((.34, .24, .22), (-s * .44, c * .44, .05), yaw, 0, .4)); out.append(((.30, .24, .20), (s * .46, -c * .46, .02), yaw, .1, .2))
    return out
def body(kind, i):
    sd = SEED22[kind] + i * 13; r = random.Random(sd); bm = bmesh.new()
    for n, (size, p, yaw, lean, turn) in enumerate(layout(kind, i, r)): join(bm, slab(size, sd * 7 + n, 5 if kind == 'metal' else 6), at(*p, yaw, lean, turn))
    join(bm, slab((.80, .70, .36) if kind == 'stone' else (.62, .54, .36), sd + 90, 9, (.7, .9)), at(0, 0, -.38, r.random() * 6, 0))  # the buried foot
    for n in range(8 if kind != 'metal' else 6):  # pieces that broke off long ago, half in the soil
        a = r.random() * math.tau; d = r.uniform(.80, .94) if kind == 'stone' else r.uniform(.60, .80); s = r.uniform(.06, .13); join(bm, slab((s * 1.3, s, s * .75), sd + 20 + n, 4), at(math.cos(a) * d, math.sin(a) * d, s * .14, r.random() * 6, r.uniform(-.4, .4)))
    bm = fuse(bm, .021); off = Vector((sd * .37, sd * .11, 3)); bm.normal_update(); rough = {'stone': .011, 'metal': .009, 'sulfur': .017}[kind]
    for v, n in [(v, v.normal.copy()) for v in bm.verts]:
        p = v.co; d, _ = noise.voronoi(p * 2.6 + off); crack = max(0, 1 - (d[1] - d[0]) * 14); v.co = p + n * (noise.fractal(p * 6 + off, .7, 2.0, 5) * rough - crack * rough * 1.1)
        if v.co.z < BURIED: v.co.z = BURIED
    bm.normal_update(); return bm, r, sd
def ores(kind, rock, r, sd):
    out = bmesh.new(); bvh = BVHTree.FromBMesh(rock)
    def cast(o, d):
        h = bvh.ray_cast(o, d); return (h[0], h[1]) if h[0] is not None and h[0].z > .05 else None
    if kind == 'metal':  # flat flakes of metal let into the faces of the plates, in bands
        for band in range(4):
            z0 = r.uniform(.22, .95); a0 = r.random() * 6; tilt = r.uniform(-.4, .4)
            for k in range(15):
                a = a0 + k * .21 + r.uniform(-.06, .06); hit = cast(Vector((math.cos(a), math.sin(a), 0)) * 3 + Vector((0, 0, z0 + tilt * math.sin(a - a0) * .5 + r.uniform(-.07, .07))), Vector((-math.cos(a), -math.sin(a), 0)))
                if not hit: continue
                p, n = hit; w = r.uniform(.034, .085); join(out, slab((w * r.uniform(1, 1.9), w, .020), sd + band * 40 + k, 3, (.6, .9)), Matrix.Translation(p + n * .002) @ Z.rotation_difference((n + ru(r) * .16).normalized()).to_matrix().to_4x4() @ Matrix.Rotation(r.random() * 6, 4, 'Z'))
        return out
    # sulfur: clusters of crystals seen from above and from the sides, thickest in the cleft
    spots = [(Vector((r.gauss(0, .16), r.gauss(0, .16), 3)), Vector((0, 0, -1)), 1.25) for _ in range(9)]
    for k in range(17): a = k * 2.4 + r.random(); spots.append((Vector((math.cos(a) * 3, math.sin(a) * 3, r.uniform(.10, .62))), Vector((-math.cos(a), -math.sin(a), 0)), .9))
    for m, (o, d, big) in enumerate(spots):
        hit = cast(o, d)
        if not hit: continue
        p, n = hit; grow = (n + Vector((0, 0, .55))).normalized()
        for e in range(r.randint(4, 7)):
            t = (grow + ru(r) * .62).normalized(); w = r.uniform(.45, 1.0) * big; join(out, crystal('sulfur', .185 * w, .040 * w, sd + m * 9 + e), Matrix.Translation(p - n * .02 + ru(r) * .055) @ Z.rotation_difference(t).to_matrix().to_4x4() @ Matrix.Rotation(r.random() * 6, 4, 'Z'))
    return out
os.makedirs(OUT, exist_ok=True)
for kind in KINDS:
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i in range(3):
        rock, r, sd = body(kind, i); parts = {'rock': rock}
        if kind != 'stone': rock.normal_update(); parts['ore'] = ores(kind, rock, r, sd)
        emit5(f'node_{kind}_' + 'abc'[i], parts, [{'rock': 3600, 'ore': 1500}, {'rock': 1100, 'ore': 380}, {'rock': 260, 'ore': 70}])
    p = os.path.join(OUT, f'ore_{kind}.glb'); bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    json.dump(REPORT, open(os.path.join(OUT, f'ore_{kind}.json'), 'w'), indent=1); print('ORE', kind, {k: (v['tris'], v['size']) for k, v in REPORT.items()}, os.path.getsize(p), flush=True)
