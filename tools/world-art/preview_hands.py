# First-person view of arms + tool: blender -b -P tools/world-art/preview_hands.py -- <arms.glb> <assetsDir> <out> <tool:clip:frac[:L]>,...
import bpy, sys, math, os
from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index('--') + 1:]; arms, adir, out = a[:3]; os.makedirs(out, exist_ok=True); shots = [x.split(':') for x in a[3].split(',')]; ROOT = 'assets-qa/env-art/textures-v4'
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=os.path.abspath(arms)); rig = next(o for o in sc.objects if o.type == 'ARMATURE'); print('CLIPS', [x.name for x in bpy.data.actions]); print('MESH', [(o.name, len(o.data.vertices), sum(len(p.vertices) - 2 for p in o.data.polygons), [m.name for m in o.data.materials], [u.name for u in o.data.uv_layers], [c.name for c in o.data.color_attributes]) for o in sc.objects if o.type == 'MESH']); print('BONES', len(rig.data.bones), [b.name for b in rig.data.bones][:12])
print('XFORM', rig.matrix_world, [tuple(round(x, 3) for x in rig.matrix_world @ rig.data.bones[n].head_local) for n in ('Hand_R', 'Hand_L')])
for o in list(sc.objects):
    if o.type != 'MESH': continue
    for m in o.data.materials:
        fam = {'V4_glove': 'suede', 'V4_sleeve': 'canvas', 'V4_strap': 'leather', 'V4_metal': 'metal-worn', 'V4_skin': 'skin'}.get(m.name.split('.')[0])
        if not fam or m.get('done'): continue
        m['done'] = 1; m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); ou = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], ou.inputs[0]); vc = nt.nodes.new('ShaderNodeVertexColor'); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; sc2 = nt.nodes.new('ShaderNodeVectorMath'); sc2.operation = 'SCALE'; sc2.inputs['Scale'].default_value = 2; nt.links.new(vc.outputs[0], sc2.inputs[0]); nt.links.new(sc2.outputs[0], mx.inputs[0]); t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(f'{ROOT}/{fam}/albedo-1024.webp'), check_existing=True); nt.links.new(t.outputs[0], mx.inputs[1]); nt.links.new(mx.outputs[0], b.inputs['Base Color']); n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.abspath(f'{ROOT}/{fam}/nr-1024.webp'), check_existing=True); n.image.colorspace_settings.name = 'Non-Color'; n.image.alpha_mode = 'CHANNEL_PACKED'; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal']); nt.links.new(n.outputs[1], b.inputs['Roughness'])
F = {'hatchet': 'stone_hatchet', 'pickaxe': 'stone_pickaxe', 'rock': 'held_rock', 'torch': 'hand_torch', 'hammer': 'builders_hammer', 'bow': 'hunting_bow', 'spear': 'field_spear', 'revolver': 'salvage_revolver'}
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.clip_start = .01; cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(float(os.environ.get('FOV', '55'))); co.rotation_euler = (math.pi / 2, 0, 0)
if 'CAM' in os.environ: c = [float(x) for x in os.environ['CAM'].split('/')]; co.location = c[:3]; co.rotation_euler = (Vector(c[3:6]) - co.location).to_track_quat('-Z', 'Y').to_euler()
su = bpy.data.lights.new('s', 'SUN'); su.energy = 4; so = bpy.data.objects.new('s', su); so.rotation_euler = (math.radians(40), 0, math.radians(-30)); sc.collection.objects.link(so); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .50, .52, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
sc.render.resolution_x, sc.render.resolution_y = 860, 860; sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 24; tools = {}
for tool, clip, fr, *side in shots:
    for v in tools.values(): v.hide_render = True; [setattr(c, 'hide_render', True) for c in v.children_recursive]
    if tool not in tools:
        before = set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'{adir}/{F[tool]}_proto.glb')); new = [o for o in sc.objects if o not in before]; e = bpy.data.objects.new('hold_' + tool, None); sc.collection.objects.link(e); [setattr(o, 'parent', e) for o in new if o.parent is None]; [setattr(o, 'rotation_mode', o.rotation_mode) for o in new]; tools[tool] = e
    e = tools[tool]; e.hide_render = False; [setattr(c, 'hide_render', False) for c in e.children_recursive]; act = next((x for x in bpy.data.actions if x.name.split('_rig')[0] in (clip, f'{tool}_{clip}', f'{clip}_{tool}') or x.name.lower().startswith(f'{tool}_{clip}')), None)
    if not act: print('NOCLIP', tool, clip); continue
    rig.animation_data_create(); rig.animation_data.action = act
    if act.slots: rig.animation_data.action_slot = act.slots[0]
    f0, f1 = act.frame_range; f = f0 + (f1 - f0) * float(fr); sc.frame_set(int(f), subframe=f % 1); bpy.context.view_layer.update(); s = 'GripL' if side else 'GripR'; sock = rig.pose.bones.get(s); M = rig.matrix_world @ sock.matrix if sock else next(o for o in sc.objects if o.name.startswith(s)).matrix_world
    e.matrix_world = M @ Matrix.Rotation(-math.pi / 2, 4, 'X'); sc.render.filepath = os.path.abspath(f'{out}/{tool}-{clip}-{fr}.png'); bpy.ops.render.render(write_still=True); print('SHOT', f'{out}/{tool}-{clip}-{fr}.png')
