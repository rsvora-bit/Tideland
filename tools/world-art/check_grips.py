# Glove/item penetration of the v4 grips (same method as check_hands.py): blender -b -P tools/world-art/check_grips.py -- <models-v4 dir> <out.json> <item:set>[,...]
import bpy, sys, math, os, json
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]; F = dict(x.split(':') for x in a[2].split(',')); res = {}
for arms in (f'{a[0]}/fp_arms_v4.glb',):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=os.path.abspath(arms)); rig = next(o for o in sc.objects if o.type == 'ARMATURE'); arm = next(o for o in sc.objects if o.type == 'MESH' and o.name.startswith('FP_Arms')); R = res['v4'] = {}; [bpy.data.actions.remove(x) for x in list(bpy.data.actions)]; keep = set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'{a[0]}/fp_grips_v4.glb')); [bpy.data.objects.remove(o) for o in list(sc.objects) if o not in keep]; bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'{a[0]}/held_v4.glb')); held = [o for o in sc.objects if o not in keep and o.type == 'MESH']
    for t, f in F.items():
        new = [o for o in held if o.name.startswith(t + '__')]; bpy.context.view_layer.update(); parts = [(BVHTree.FromPolygons([o.matrix_world @ v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons])) for o in new if o.type == 'MESH']
        dirs = (Vector((.31, .52, .79)).normalized(), Vector((-.71, .23, -.66)).normalized(), Vector((.12, -.93, .34)).normalized())
        def inside(b, p):
            votes = 0
            for d in dirs:
                n, o = 0, p
                while n < 40:
                    h = b.ray_cast(o, d)
                    if h[0] is None: break
                    n += 1; o = h[0] + d * 1e-5
                votes += n % 2
            return votes > 1
        for clip in ('idle', 'swing', 'impact'):
            act = bpy.data.actions.get(f'{f}_{clip}'); rig.animation_data_create(); rig.animation_data.action = act; rig.animation_data.action_slot = act.slots[0]; f0, f1 = act.frame_range; sc.frame_set(int(f0 + (f1 - f0) * .5)); e = arm.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); s = rig.pose.bones['GripR']; I = (rig.matrix_world @ s.matrix @ Matrix.Rotation(-math.pi / 2, 4, 'X')).inverted() @ arm.matrix_world; P = [I @ v.co for v in me.vertices]; worst = area = 0
            for tr in me.loop_triangles:
                A, B_, C = (P[i] for i in tr.vertices)
                if min(A.length, B_.length, C.length) > .60: continue
                k = max(1, min(8, math.ceil(max((A - B_).length, (B_ - C).length, (C - A).length) / .004))); ar = (B_ - A).cross(C - A).length / 2; hit = tot = 0
                for i in range(k):
                    for j in range(k - i):
                        u, w = (i + 1 / 3) / k, (j + 1 / 3) / k; p = A + (B_ - A) * u + (C - A) * w; tot += 1
                        for b in parts:
                            h = b.find_nearest(p, .04)
                            if h[0] is not None and h[3] > .001 and inside(b, p): worst = max(worst, h[3]); hit += h[3] > .003; break
                area += ar * hit / tot
            e.to_mesh_clear(); n = round(area * 1e4, 1)
            R[f'{t}_{clip}'] = [round(worst * 1000, 1), n]
json.dump({'unit': '[deepest mm, glove surface deeper than 3 mm in cm2]; whole surface sampled every ~4 mm, inside = 3-ray parity', **res}, open(a[1], 'w'), indent=1)
for k, v in res.items(): print('PEN', k, v)
