# Item icons from the v4 models (transparent, one light rig, one camera): blender -b --factory-startup -P tools/world-art/render_icons_v4.py -- <outDir> <k/n> [<item,...> <newer.glb>]   the last two render only those items from a newer model file
import sys, os, json, math
a = sys.argv[sys.argv.index('--') + 1:]; OUT, (KK, NN) = os.path.abspath(a[0]), map(int, a[1].split('/')); ONLY, NEWER = (a[2].split(','), a[3]) if len(a) > 3 else (None, None); os.makedirs(OUT, exist_ok=True)
os.environ['PROP'] = 'wood:textures-v3/old-wood:1.2,planks:textures-v3/building-wood:1.6,bark:textures-v2/bark:1,steel:textures-v4/metal-worn:1,paint:textures-v3/painted-metal:1,sheet:textures-ind/steel-sheet-rust:1.5,rust:textures-v3/rust-metal:1,canvas:textures-v4/canvas:.3,leather:textures-v4/leather:.45,concrete:textures-ind/concrete-old:2,stone:textures-v4/granite:1.2,oreiron:textures-v4/ore-iron:.5,oresulfur:textures-v4/ore-sulfur:.5,orehq:textures-v4/ore-hq:.5,fur:textures-v4/fur:.36,plastic:textures-ind/plastic-dark:1,hide:textures-v4/hide:.5,poly:textures-v4/suede:.12'
D = 'assets-qa/env-art/models-v4/'; J = json.load(open(D + 'items.json')); J = J.get('assets', J); sys.argv = ['x', '--', NEWER or D + 'items.glb,' + D + 'stations.glb', 'x', '0', '1']; exec(open('tools/world-art/preview.py').read().split('groups = {}')[0])
G = {}
for o in list(sc.objects):
    p = o.name.split('__')
    if o.type != 'MESH' or len(p) < 2 or p[1] != 'lod0': o.hide_render = True; continue
    G.setdefault(p[0], []).append(o); o.hide_render = True
ids = ONLY or sorted(i for i in J if isinstance(J[i], dict)); cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.type = 'ORTHO'
for e, r, c in ((4.2, (48, 0, 30), (1, .95, .88)), (2.2, (62, 0, -120), (.75, .88, 1)), (1.2, (20, 0, -60), (1, 1, 1))): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = .1; o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(x) for x in r]; sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.7, .78, .82, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 32; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; miss = []
for i in ids[KK::NN]:
    obs = G.get(i) or G.get(J[i].get('station') or '')
    if not obs: miss.append(i); continue
    P = [o.matrix_world @ v.co for o in obs for v in o.data.vertices][::3]; lo = Vector([min(p[q] for p in P) for q in range(3)]); hi = Vector([max(p[q] for p in P) for q in range(3)]); s = hi - lo; c = (lo + hi) / 2; long = max(range(3), key=lambda q: s[q]); rest = sorted(s)[1]; thin = s[long] > 2.6 * rest
    d = Vector((.62, -1, .62)).normalized() if not thin else Vector([1.0 if t == min(range(3), key=lambda q: s[q]) else -.22 if t == long else .30 for t in range(3)]).normalized(); q = d.to_track_quat('Z', 'Y')
    if thin:
        ax = q.inverted() @ Vector([1.0 if t == long else 0 for t in range(3)]); ang = math.atan2(ax.y, ax.x); q = q @ __import__('mathutils').Quaternion((0, 0, 1), ang - math.radians(52))
    U = [q.inverted() @ (p - c) for p in P]; mnx, mxx, mny, mxy = min(p.x for p in U), max(p.x for p in U), min(p.y for p in U), max(p.y for p in U); cam.ortho_scale = max(mxx - mnx, mxy - mny) * 1.1; R = s.length; cam.clip_end = R * 8 + 10; cam.clip_start = .001; co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = q; co.location = c + q @ Vector(((mnx + mxx) / 2, (mny + mxy) / 2, R * 2 + .1))
    for o in obs: o.hide_render = False
    sc.render.filepath = f'{OUT}/{i}.png'; bpy.ops.render.render(write_still=True)
    for o in obs: o.hide_render = True
print('ICONS', KK, len(ids[KK::NN]) - len(miss), 'missing', miss)
