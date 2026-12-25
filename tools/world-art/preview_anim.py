# Film strips of skinned clips: blender -b -P tools/world-art/preview_anim.py -- <glb> <out.png> <lod> <clip:frames,...> [azimuth] [hide-pattern] [family slot:path,...]
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; glb, out, lod = a[0], a[1], a[2]; want = [(c.split(':')[0], int(c.split(':')[1])) for c in a[3].split(',')]; az = float(a[4]) if len(a) > 4 else 1.2; hide = a[5].split('|') if len(a) > 5 and a[5] != '-' else []; ROOT = os.path.abspath('assets-qa/env-art/textures-v4')
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=os.path.abspath(glb)); FAM = {'fur': 'fur', 'hide': 'hide', 'canvas': 'canvas', 'leather': 'leather', 'skin': 'skin', 'steel': 'metal-worn'}; FAM.update(dict(x.split(':') for x in (a[6].split(',') if len(a) > 6 else [])))
rig = next(o for o in sc.objects if o.type == 'ARMATURE'); mats = {}
for o in list(sc.objects):
    if o.type != 'MESH': continue
    p = o.name.split('__')
    if len(p) < 3 or p[1] != f'lod{lod}' or any(h in o.name for h in hide): bpy.data.objects.remove(o); continue
    s = p[2].split('.')[0]; m = mats.get(s)
    if not m:
        m = mats[s] = bpy.data.materials.new(s); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; vc = nt.nodes.new('ShaderNodeVertexColor'); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; nt.links.new(vc.outputs[0], mx.inputs[0]); mx.inputs[1].default_value = (1, 1, 1); nt.links.new(mx.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .08 if s == 'eye' else .8
        if s in FAM:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{ROOT}/{FAM[s]}/albedo-1024.webp'); nt.links.new(t.outputs[0], mx.inputs[1]); n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'{ROOT}/{FAM[s]}/nr-1024.webp'); n.image.colorspace_settings.name = 'Non-Color'; n.image.alpha_mode = 'CHANNEL_PACKED'; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = 1; nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal']); nt.links.new(n.outputs[1], b.inputs['Roughness'])
    o.data.materials.clear(); o.data.materials.append(m)
me = bpy.data.meshes.new('g'); me.from_pydata([(-50, -50, 0), (50, -50, 0), (50, 50, 0), (-50, 50, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('g', me); sc.collection.objects.link(g); gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.20, .21, .17, 1); me.materials.append(gm)
su = bpy.data.lights.new('s', 'SUN'); su.energy = 4.5; su.angle = .03; so = bpy.data.objects.new('s', su); so.rotation_euler = (math.radians(45), 0, az + math.radians(35)); sc.collection.objects.link(so); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.60, .70, .80, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = float(os.environ.get('LENS', '60')); R = int(os.environ.get('RES', '460')); sc.render.resolution_x = sc.render.resolution_y = R; H = float(os.environ.get('H', '1.3')); d = H * 2.9; cy = float(os.environ.get('CY', '.1')); T = Vector((0, cy, float(os.environ.get('CZ', H * .45)))); co.location = T + Vector((math.sin(az) * d, math.cos(az) * d * (1 if az > 0 else 1), H * .28)); co.rotation_euler = (T - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 16; sc.view_settings.view_transform = 'AgX'
files = []; tmp = out + '.d'; os.makedirs(tmp, exist_ok=True); acts = {x.name.split('_rig')[0]: x for x in bpy.data.actions}; print('ACTIONS', list(acts))
for c, n in want:
    act = acts.get(c); rig.animation_data_create(); rig.animation_data.action = act
    if act and hasattr(rig.animation_data, 'action_slot') and act.slots: rig.animation_data.action_slot = act.slots[0]
    f0, f1 = act.frame_range if act else (0, 1)
    for k in range(n): f = f0 + (f1 - f0) * k / max(1, n - (1 if c in ('death', 'attack', 'hit') else 0)); sc.frame_set(int(f), subframe=f % 1); p = os.path.join(tmp, f'{c}-{k}.png'); sc.render.filepath = os.path.abspath(p); bpy.ops.render.render(write_still=True); files.append(p)
print('FILES', ' '.join(files))
