# Ground contact of skinned clips: blender -b -P tools/world-art/check_anim.py -- <out.json> <glb> [...]. Reports the lowest vertex per clip (metres) at LOD0.
import bpy, sys, json, os
a = sys.argv[sys.argv.index('--') + 1:]; res = {}
for glb in a[1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.abspath(glb)); sc = bpy.context.scene; rig = next(o for o in sc.objects if o.type == 'ARMATURE'); ms = [o for o in sc.objects if o.type == 'MESH' and '__lod0__' in o.name]; r = res[os.path.basename(glb)[:-4]] = {}
    for act in bpy.data.actions:
        rig.animation_data.action = act
        if act.slots: rig.animation_data.action_slot = act.slots[0]
        f0, f1 = act.frame_range; lo = []
        for k in range(13):
            f = f0 + (f1 - f0) * k / 12; sc.frame_set(int(f), subframe=f % 1); dg = bpy.context.evaluated_depsgraph_get(); m = 9
            for o in ms: e = o.evaluated_get(dg); me = e.to_mesh(); M = o.matrix_world; m = min(m, min((M @ v.co).z for v in me.vertices)); e.to_mesh_clear()
            lo.append(round(m, 3))
        r[act.name] = {'min': min(lo), 'max': max(lo), 'end': lo[-1]}
json.dump(res, open(a[0], 'w'), indent=1); print('CHECK', json.dumps(res))
