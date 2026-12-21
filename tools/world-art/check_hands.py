# Glove/tool penetration at idle, swing and impact: blender -b -P tools/world-art/check_hands.py -- <assetsDir> <out.json> <arms.glb> [...]
import bpy, sys, math, os, json
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]; F = {'hatchet': 'stone_hatchet', 'pickaxe': 'stone_pickaxe', 'rock': 'held_rock', 'torch': 'hand_torch', 'hammer': 'builders_hammer', 'spear': 'field_spear', 'revolver': 'salvage_revolver', 'bow': 'hunting_bow'}; res = {}
for arms in a[2:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=os.path.abspath(arms)); rig = next(o for o in sc.objects if o.type == 'ARMATURE'); arm = next(o for o in sc.objects if o.type == 'MESH' and o.name.startswith('FP_Arms')); R = res[os.path.basename(arms)] = {}
    for t, f in F.items():
        before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'{a[0]}/{f}_proto.glb')); new = [o for o in sc.objects if o not in before]; bpy.context.view_layer.update(); parts = [(BVHTree.FromPolygons([o.matrix_world @ v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons])) for o in new if o.type == 'MESH' and 'string' not in o.name.lower()]
        for clip in ('idle', 'swing', 'impact'):
            act = bpy.data.actions.get(f'{t}_{clip}'); rig.animation_data_create(); rig.animation_data.action = act; rig.animation_data.action_slot = act.slots[0]; f0, f1 = act.frame_range; worst = 0; n = 0
            for k in (0, .5, 1):
                sc.frame_set(int(f0 + (f1 - f0) * k)); dg = bpy.context.evaluated_depsgraph_get(); e = arm.evaluated_get(dg); me = e.to_mesh(); s = rig.pose.bones['GripL' if t == 'bow' else 'GripR']; I = (rig.matrix_world @ s.matrix @ Matrix.Rotation(-math.pi / 2, 4, 'X')).inverted() @ arm.matrix_world; c = 0
                for v in me.vertices:
                    p = I @ v.co
                    if p.length > .22: continue
                    for b in parts:
                        h = b.find_nearest(p, .03)
                        if h[0] is not None and (p - h[0]).dot(h[1]) < 0: d = h[3]; worst = max(worst, d); c += d > .003; break
                e.to_mesh_clear(); n = max(n, c)
            R[f'{t}_{clip}'] = [round(worst * 1000, 1), n]
        [bpy.data.objects.remove(o) for o in new]
json.dump({'unit': '[deepest mm, vertices deeper than 3 mm]', **res}, open(a[1], 'w'), indent=1)
for k, v in res.items(): print('PEN', k, v)
