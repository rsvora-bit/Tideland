# Contact-sheet renderer for the world-art GLBs (Blender EEVEE; preview only, the game renders with its own materials).
# blender -b --factory-startup -P tools/world-art/preview.py -- <glb[,glb]> <out.png> <lod> <spacing> [name,name...] [width] [azimuth]
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; glbs, out, lod, gap = a[0].split(','), a[1], a[2], float(a[3]); names = a[4].split(',') if len(a) > 4 and a[4] != '*' else None; W = int(a[5]) if len(a) > 5 else 2000; az = float(a[6]) if len(a) > 6 else 0
ROOT = os.path.abspath('assets-qa/env-art'); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
for g in glbs: bpy.ops.import_scene.gltf(filepath=os.path.abspath(g))
TEX = {'cbark': 'textures-v3/conifer-bark', 'birchbark': 'textures-v3/birch-bark', 'bark': 'textures-v3/bark', 'rock': 'textures-v3/cliff-rock'}
FAM = dict(x.split(':') for x in os.environ.get('FAMILY', '').split(',') if x); TILES = {'rock': 3, 'ore': .8}
PROP = {k: (f, t) for k, f, t in (x.split(':') for x in os.environ.get('PROP', '').split(',') if x)}  # slot:family:tileMetres, authored UVs in metres
def img(p, srgb=True):
    if not os.path.exists(p): p = p.replace('-1024', '-512')
    i = bpy.data.images.load(p, check_existing=True); i.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return i
slots = {}
for o in sc.objects:
    if o.type == 'MESH' and o.name.count('__') >= 2:
        k = o.name.split('__')[2].split('.')[0]; slots.setdefault(k, bpy.data.materials.new(k)); o.data.materials.clear(); o.data.materials.append(slots[k])
for s, m in slots.items():
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], o.inputs[0]); b.inputs['Roughness'].default_value = .8
    vc = nt.nodes.new('ShaderNodeVertexColor'); mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'SCALE'; mul.inputs['Scale'].default_value = 2.0; nt.links.new(vc.outputs[0], mul.inputs[0]); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; nt.links.new(mul.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[0], b.inputs['Base Color']); t = nt.nodes.new('ShaderNodeTexImage')
    if s == 'foliage':
        t.image = img(f'{ROOT}/textures-v4/foliage-atlas/albedo-alpha-2048.webp'); nt.links.new(t.outputs[0], mx.inputs[1]); c = nt.nodes.new('ShaderNodeMath'); c.operation = 'GREATER_THAN'; c.inputs[1].default_value = .42; nt.links.new(t.outputs[1], c.inputs[0]); nt.links.new(c.outputs[0], b.inputs['Alpha']); b.inputs['Transmission Weight'].default_value = 0
    elif s in PROP:
        d = f'{ROOT}/{PROP[s][0]}'; uvn = nt.nodes.new('ShaderNodeUVMap'); mp = nt.nodes.new('ShaderNodeVectorMath'); mp.operation = 'SCALE'; mp.inputs['Scale'].default_value = 1 / float(PROP[s][1]); nt.links.new(uvn.outputs[0], mp.inputs[0]); t.image = img(f'{d}/albedo-1024.webp'); nt.links.new(mp.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], mx.inputs[1]); n2 = nt.nodes.new('ShaderNodeTexImage'); n2.image = img(f'{d}/nr-1024.webp', False); n2.image.alpha_mode = 'CHANNEL_PACKED'; nt.links.new(mp.outputs[0], n2.inputs[0]); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n2.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal']); nt.links.new(n2.outputs[1], b.inputs['Roughness'])
    elif s in ('glow', 'fire', 'glass'): mx.inputs[1].default_value = {'glow': (1, 1, 1), 'fire': (1, .35, .08), 'glass': (.8, .85, .8)}[s]; nt.links.new(mx.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = {'glow': 1.5, 'fire': 3, 'glass': 0}[s]
    elif s in FAM or s in ('rock', 'ore'):
        d = f"{ROOT}/{FAM.get(s, 'textures-v4/granite')}"; k = 1 / TILES.get(s, .5); tc = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeVectorMath'); mp.operation = 'SCALE'; mp.inputs['Scale'].default_value = k; nt.links.new(tc.outputs['Position'], mp.inputs[0]); t.image = img(f'{d}/albedo-1024.webp'); t.projection = 'BOX'; t.projection_blend = .3; nt.links.new(mp.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], mx.inputs[1])
        sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(vc.outputs[0], sp.inputs[0]); cb = nt.nodes.new('ShaderNodeCombineXYZ'); [nt.links.new(sp.outputs[0], cb.inputs[i]) for i in range(3)]; nt.links.new(cb.outputs[0], mx.inputs[0])
        n2 = nt.nodes.new('ShaderNodeTexImage'); n2.image = img(f'{d}/nr-1024.webp', False); n2.image.alpha_mode = 'CHANNEL_PACKED'; n2.projection = 'BOX'; n2.projection_blend = .3; nt.links.new(mp.outputs[0], n2.inputs[0]); bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(t.outputs[0], bw.inputs[0]); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .02; nt.links.new(bw.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); nt.links.new(n2.outputs[1], b.inputs['Roughness'])
    elif s in TEX:
        d = f'{ROOT}/{TEX[s]}'; f = next((x for x in (f'{d}/albedo-1024.webp', f'{d}/albedo-512.webp', f'{ROOT}/textures/{s}/albedo-1024.webp') if os.path.exists(x)), None)
        if f: t.image = img(f); nt.links.new(t.outputs[0], mx.inputs[1])
        else: mx.inputs[1].default_value = (.3, .25, .2)
    else: mx.inputs[1].default_value = (.5, .5, .5)
groups = {}
for o in list(sc.objects):
    p = o.name.split('__')
    if o.type != 'MESH' or len(p) < 2 or p[1] != f'lod{lod}' or (names and p[0] not in names): bpy.data.objects.remove(o); continue
    groups.setdefault(p[0], []).append(o)
order = names or list(groups); x = 0; H = 0
for n in order:
    obs = groups.get(n, []); xs = [(o.matrix_world @ Vector(c)) for o in obs for c in o.bound_box]; w = max(abs(v.x) for v in xs); w = max(w, max(abs(v.y) for v in xs)); H = max(H, max(v.z for v in xs))
    x += w
    for o in obs: o.location.x += x
    x += w + gap
x -= gap; me = bpy.data.meshes.new('g'); s = 400; me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('g', me); sc.collection.objects.link(g); gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.20, .21, .17, 1); me.materials.append(gm)
su = bpy.data.lights.new('s', 'SUN'); su.energy = 5.5; su.angle = .02; so = bpy.data.objects.new('s', su); so.rotation_euler = (math.radians(50), 0, math.radians(28)); sc.collection.objects.link(so)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .80, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 60; asp = float(os.environ['ASP']) if 'ASP' in os.environ else max(.22, min(1.2, (H * 1.16) / (x * 1.04))); sc.render.resolution_x = W; sc.render.resolution_y = int(W * asp); cam.sensor_fit = 'HORIZONTAL'; dist = max(x * 1.04, H * 1.16 / asp) / 36 * 60 + 1; cam.clip_end = 2000
co.location = (x / 2 + math.sin(az) * dist, -dist * math.cos(az), H * .5 + dist * float(os.environ.get('UP', '.10'))); co.rotation_euler = (Vector((x / 2, 0, H * .47)) - co.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 24; sc.view_settings.view_transform = 'AgX'; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
