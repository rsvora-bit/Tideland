# Original key art of the menu and loading screen (first made for the UI concepts), composed only from the v4 world-art GLBs: blender -b --factory-startup -P tools/world-art/ui/render_keyart.py -- <coast|forest|camp> <out.png> [width]
# Also writes <out>-mask.png for the living menu picture: R = leaves and grass, G = open water, B = nearness (black = sky).
import bpy, sys, math, os, random
from mathutils import Vector, noise
a = sys.argv[sys.argv.index('--') + 1:]; shot, out = a[0], a[1]; WIDTH = int(a[2]) if len(a) > 2 else 2880; D = 'assets-qa/env-art/models-v4/'
G = {'coast': ['pine', 'understory', 'coastal', 'boulders', 'deadwood', 'mountain'], 'forest': ['spruce', 'fir', 'birch', 'understory', 'boulders', 'deadwood'], 'camp': ['pine', 'spruce', 'birch', 'understory', 'boulders', 'deadwood', 'stations', 'building_wood', 'mountain']}[shot]
os.environ['PROP'] = 'wood:textures-v3/old-wood:1.2,planks:textures-v3/building-wood:1.6,steel:textures-v4/metal-worn:1,paint:textures-v3/painted-metal:1,sheet:textures-ind/steel-sheet-rust:1.5,rust:textures-v3/rust-metal:1,canvas:textures-v4/canvas:.3,leather:textures-v4/leather:.45,concrete:textures-ind/concrete-old:2,stone:textures-v4/granite:1.2'
sys.argv = ['x', '--', ','.join(D + g + '.glb' for g in G), out, '0', '1']; exec(open('tools/world-art/preview.py').read().split('groups = {}')[0])
W = WIDTH  # preview.py sets its own width
rnd = random.Random(11); prot = {}
for o in list(sc.objects):
    p = o.name.split('__')
    if o.type == 'MESH' and len(p) > 2 and p[1] == 'lod0': prot.setdefault(p[0], []).append((o.data, o.matrix_world.copy()))
for o in list(sc.objects): bpy.data.objects.remove(o)
def put(n, x, y, s=1, r=None, z=None, dz=0):
    r = rnd.random() * math.tau if r is None else r; z = H(x, y) if z is None else z
    for me, mw in prot[n]: o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); from_ = __import__('mathutils').Matrix; o.matrix_world = from_.Translation((x, y, z + dz)) @ from_.Rotation(r, 4, 'Z') @ from_.Scale(s, 4) @ mw
N = lambda x, y, f, k=0: noise.fractal(Vector((x * f + k, y * f - k, k)), 1, 2, 4); sst = lambda p, q, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - p) / (q - p))))
if shot == 'coast': shore = lambda y: -4 + 9 * math.sin(y * .035) + 5 * noise.noise(Vector((y * .06, 3, 0))) - y * .10; H = lambda x, y: (lambda d: -2.2 + 2.4 * sst(-14, 3, d) + 5.5 * sst(4, 20, d) + 16 * sst(30, 130, d) + N(x, y, .05) * 1.5 * sst(2, 22, d))(x - shore(y)); hill = 1
elif shot == 'forest': path = lambda y: 3.0 * math.sin(y * .07); H = lambda x, y: N(x, y, .05) * 1.1 + 3.2 * sst(3, 26, abs(x - path(y))) + .02 * y; hill = 0
else: H = lambda x, y: N(x, y, .035) * 1.6 * sst(6, 26, math.hypot(x - 2, y - 15)) + 7 * sst(38, 110, math.hypot(x, y - 8)); hill = 0
n = 260; S = 210; vs, fs, cs = [], [], []
def gx(i): t = i / n * 2 - 1; return math.copysign(abs(t) ** 1.7, t) * S
for j in range(n + 1):
    for i in range(n + 1): x, y = gx(i), gx(j) + 40; vs.append((x, y, H(x, y)))
for j in range(n):
    for i in range(n): q = j * (n + 1) + i; fs.append((q, q + 1, q + n + 2, q + n + 1))
me = bpy.data.meshes.new('g'); me.from_pydata(vs, [], fs); me.polygons.foreach_set('use_smooth', [True] * len(fs)); g = bpy.data.objects.new('g', me); sc.collection.objects.link(g); ca = me.color_attributes.new('Mix', 'FLOAT_COLOR', 'POINT')
for i, (x, y, z) in enumerate(vs):
    sand = 1 - sst(.9, 2.4, z + N(x, y, .2) * .8) if shot == 'coast' else (1 - sst(.5, 1.5, abs(x - path(y)) + N(x, y, .4) * .5) if shot == 'forest' else (1 - sst(4, 9, math.hypot(x - 2, y - 13) + N(x, y, .3) * 2))); ca.data[i].color = (sand, 1 - sst(-.1, .6, z) if shot == 'coast' else 0, sst(-.2, .5, N(x, y, .12, 5)), 1)
m = bpy.data.materials.new('ground'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeNewGeometry'); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Mix'; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(at.outputs[0], sp.inputs[0])
def tx(f, t, kind):
    d = next(p for p in (f'{ROOT}/{v}/{f}/{kind}-{r}.webp' for r in (1024, 512) for v in ('textures-v3', 'textures-v2', 'textures')) if os.path.exists(p)); mp = nt.nodes.new('ShaderNodeVectorMath'); mp.operation = 'SCALE'; mp.inputs['Scale'].default_value = 1 / t; nt.links.new(tc.outputs['Position'], mp.inputs[0]); q = nt.nodes.new('ShaderNodeTexImage'); q.image = img(d, kind == 'albedo'); nt.links.new(mp.outputs[0], q.inputs[0]); return q.outputs[0]
def mixc(f, x, y): q = nt.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; nt.links.new(f, q.inputs[0]); nt.links.new(x, q.inputs[6]); nt.links.new(y, q.inputs[7]); return q.outputs[2]
fam = {'coast': ('green-grass', 'dry-grass', 'coastal-sand', 'wet-sand'), 'forest': ('forest-soil', 'moss', 'dirt', 'dirt'), 'camp': ('green-grass', 'dry-grass', 'dirt', 'dirt')}[shot]
for kind in ('albedo', 'nr'):
    c = mixc(sp.outputs[2], tx(fam[0], 2.6, kind), tx(fam[1], 3.1, kind)); c = mixc(sp.outputs[0], c, tx(fam[2], 3.4, kind)); c = mixc(sp.outputs[1], c, tx(fam[3], 3.4, kind))
    if kind == 'albedo': nt.links.new(c, b.inputs['Base Color'])
    else: nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(c, nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = .9; me.materials.append(m)
def scatter(names, cnt, ok, s=(.85, 1.2), box=(-60, 60, 2, 130), gap=0, dz=0):
    pts = []; t = 0
    while len(pts) < cnt and t < cnt * 30:
        t += 1; x, y = rnd.uniform(*box[:2]), box[2] + (box[3] - box[2]) * rnd.random() ** 1.5
        if not ok(x, y) or (gap and any((x - p) ** 2 + (y - q) ** 2 < gap * gap for p, q in pts)): continue
        pts.append((x, y)); put(rnd.choice(names), x, y, rnd.uniform(*s), dz=dz)
if shot == 'coast':
    d = lambda x, y: x - shore(y); wm = bpy.data.meshes.new('w'); wm.from_pydata([(-900, -200, 0), (300, -200, 0), (300, 1500, 0), (-900, 1500, 0)], [], [(0, 1, 2, 3)]); wo = bpy.data.objects.new('w', wm); sc.collection.objects.link(wo); wt = bpy.data.materials.new('w'); wt.use_nodes = True; q = wt.node_tree; bb = q.nodes['Principled BSDF']; bb.inputs[0].default_value = (.012, .035, .042, 1); bb.inputs['Roughness'].default_value = .09; nz = q.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .55; nz.inputs['Detail'].default_value = 7; tg = q.nodes.new('ShaderNodeNewGeometry'); q.links.new(tg.outputs['Position'], nz.inputs['Vector']); bp = q.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .35; q.links.new(nz.outputs[0], bp.inputs['Height']); q.links.new(bp.outputs[0], bb.inputs['Normal']); wm.materials.append(wt)
    scatter(['pine_coast', 'pine_a', 'pine_b'], 95, lambda x, y: d(x, y) > 13 and (x > 7 or y > 26), box=(-30, 80, 8, 150), gap=4.6, dz=-.1); scatter(['pine_young', 'juniper', 'shrub_hazel', 'juniper'], 90, lambda x, y: d(x, y) > 8 and abs(x - 1) > 1.6, box=(-25, 60, 5, 100), gap=2)
    scatter(['drygrass_a', 'drygrass_b', 'grass_a', 'heather_a'], 5200, lambda x, y: d(x, y) > 5.5 + N(x, y, .3) * 3, box=(-22, 30, 1.2, 60), s=(.8, 1.4)); scatter(['boulder_a', 'boulder_b', 'boulder_c', 'boulder_d'], 34, lambda x, y: -3 < d(x, y) < 7, box=(-30, 14, 7, 90), gap=3, dz=-.25, s=(.5, 1.2)); put('sea_stack_a', -25, 62, 2.2, z=-1); put('sea_stack_a', -42, 104, 3.4, z=-1.4); put('cliff_face_a', -13, 100, 2.2, r=1.1, z=-1); put('log_mossy', -2.8, 9.5, .8, r=.5); put('tide_boulders_a', -9, 17, 1.0, z=-.3); put('ridge_a', 20, 210, 9, z=-3, r=.3); put('crag_a', -34, 260, 8, z=-6)
    cam_p, look, lens = (1.0, -1.0, H(1, -1) + 2.0), (-6, 40, 5.4), 26; sun, sun_e, sky = (math.radians(77), 0, math.radians(38)), 4.2, ((.88, .62, .42), (.27, .42, .56)); fog = .0022; fogc = (.80, .72, .66)
elif shot == 'forest':
    pd = lambda x, y: abs(x - path(y)); scatter(['spruce_a', 'spruce_b', 'spruce_c', 'fir_a', 'fir_b', 'spruce_a', 'birch_a'], 210, lambda x, y: pd(x, y) > 3.4, box=(-52, 52, 5, 130), gap=3.3, dz=-.1); scatter(['spruce_young', 'fir_young', 'spruce_sapling', 'fir_sapling', 'birch_sapling'], 70, lambda x, y: pd(x, y) > 2.6, box=(-28, 28, 5, 80), gap=1.8)
    scatter(['fern_a', 'fern_b', 'fern_a', 'bilberry_a', 'bilberry_b'], 2600, lambda x, y: pd(x, y) > 1.3 + N(x, y, .5), box=(-20, 20, 1.6, 55), s=(.8, 1.5)); scatter(['grass_a', 'grass_b'], 900, lambda x, y: 1.0 < pd(x, y) < 3, box=(-14, 14, 1.4, 45)); scatter(['boulder_a', 'boulder_c', 'boulder_e'], 16, lambda x, y: pd(x, y) > 2.2, box=(-20, 20, 5, 60), gap=4, dz=-.2, s=(.4, .9)); put('log_mossy', 3.6, 9, .8, r=.9); put('stump_conifer', -2.3, 6.2, .9); put('windthrow_spruce', -8, 24, 1, r=2.2)
    cam_p, look, lens = (.3, -1.5, H(.3, -1.5) + 1.7), (1.4, 30, 4.4), 25; sun, sun_e, sky = (math.radians(56), 0, math.radians(150)), 9.5, ((.62, .70, .66), (.35, .47, .52)); fog = .0065; fogc = (.66, .74, .72)
else:
    cd = lambda x, y: math.hypot(x - 2, y - 13); scatter(['pine_a', 'pine_b', 'spruce_a', 'spruce_b', 'birch_a', 'birch_b'], 170, lambda x, y: cd(x, y) > 15, box=(-60, 60, 16, 130), gap=4.2, dz=-.1); scatter(['pine_young', 'birch_young', 'shrub_hazel', 'shrub_willow'], 40, lambda x, y: cd(x, y) > 11, box=(-30, 30, 10, 60), gap=3)
    scatter(['grass_a', 'grass_b', 'grass_a', 'grass_b', 'drygrass_a', 'grass_a', 'grass_b', 'meadow_white', 'grass_a', 'flax_a'], 5400, lambda x, y: cd(x, y) > 5.5 + N(x, y, .3) * 2, box=(-24, 26, 1.0, 55), s=(.8, 1.3)); scatter(['boulder_a', 'boulder_b'], 9, lambda x, y: 8 < cd(x, y) < 22, box=(-18, 20, 6, 40), gap=5, dz=-.25)
    Z = H(4, 17); B = lambda p, x, y, r, z=0: put(p + '_wood', 4.5 + x, 17.5 + y, 1, r=r, z=Z + z)
    print('PIECES', [k for k in prot if k.endswith('_wood')], [k for k in prot if 'fire' in k or 'bench' in k or 'storage' in k])
    F = .48
    for x in (0, 3):
        for y in (0, 3): B('foundation', x, y, 0); B('roof' if 'roof_wood' in prot else 'floor', x, y, 0, F + 2.8)
    for y in (0, 3): B('wall', 4.5, y, math.pi / 2, F); B('wall', -1.5, y, math.pi / 2, F)
    for x in (0, 3): B('wall', x, 4.5, 0, F)
    B('doorway', 0, -1.5, 0, F); B('wall', 3, -1.5, 0, F); put('campfire', -.6, 11.2, 1); put('storage', 2.6, 14.6, 1, r=.2); put('workbench1', 8.2, 13.6, 1, r=-.5) if 'workbench1' in prot else 0; put('log_birch', -2.6, 12.2, .5, r=1.2); put('ridge_a', -45, 190, 8, z=2); pl = bpy.data.lights.new('f', 'POINT'); pl.energy = 160; pl.color = (1, .5, .2); po = bpy.data.objects.new('f', pl); po.location = (-.6, 11.2, H(-.6, 11.2) + .7); sc.collection.objects.link(po)
    cam_p, look, lens = (.6, 0, H(.6, 0) + 1.68), (1.6, 16, 2.1), 24; sun, sun_e, sky = (math.radians(66), 0, math.radians(-52)), 5, ((.80, .74, .64), (.30, .48, .66)); fog = .0045; fogc = (.72, .76, .76)
su = bpy.data.lights.new('s', 'SUN'); su.energy = sun_e; su.angle = .012; su.color = (1, .80, .60); so = bpy.data.objects.new('s', su); so.rotation_euler = sun; sc.collection.objects.link(so)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; q = w.node_tree; bg = q.nodes['Background']; tc = q.nodes.new('ShaderNodeTexCoord'); sx = q.nodes.new('ShaderNodeSeparateXYZ'); q.links.new(tc.outputs['Generated'], sx.inputs[0]); cr = q.nodes.new('ShaderNodeValToRGB'); q.links.new(sx.outputs[2], cr.inputs[0]); cr.color_ramp.elements[0].color = (*sky[0], 1); cr.color_ramp.elements[1].color = (*sky[1], 1); cr.color_ramp.elements[1].position = .42; cn = q.nodes.new('ShaderNodeTexNoise'); cn.inputs['Scale'].default_value = 3.2; cn.inputs['Detail'].default_value = 9; mp = q.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 4.5); q.links.new(tc.outputs['Generated'], mp.inputs[0]); q.links.new(mp.outputs[0], cn.inputs[0]); r2 = q.nodes.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .48; r2.color_ramp.elements[1].position = .72; q.links.new(cn.outputs[0], r2.inputs[0]); mx = q.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; q.links.new(r2.outputs[0], mx.inputs[0]); q.links.new(cr.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*[min(1, c * 1.12) for c in sky[0]], 1); q.links.new(mx.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = .62 if shot == 'forest' else .85
# aerial perspective per material: mix towards the fog colour with camera distance (cheap, noise-free)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    q = m.node_tree; ou = next((x for x in q.nodes if x.type == 'OUTPUT_MATERIAL'), None)
    if not ou or not ou.inputs[0].links: continue
    src = ou.inputs[0].links[0].from_socket; cdn = q.nodes.new('ShaderNodeCameraData'); mu = q.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = -fog; q.links.new(cdn.outputs['View Distance'], mu.inputs[0]); ex = q.nodes.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; q.links.new(mu.outputs[0], ex.inputs[0]); inv = q.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; q.links.new(ex.outputs[0], inv.inputs[1]); em = q.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*fogc, 1); em.inputs[1].default_value = .8; tr = q.nodes.new('ShaderNodeBsdfTransparent'); ms = q.nodes.new('ShaderNodeMixShader'); q.links.new(inv.outputs[0], ms.inputs[0]); q.links.new(src, ms.inputs[1])
    al = next((x for x in q.nodes if x.type == 'BSDF_PRINCIPLED'), None); A = al.inputs['Alpha'] if al else None
    if A and A.links: m2 = q.nodes.new('ShaderNodeMixShader'); q.links.new(A.links[0].from_socket, m2.inputs[0]); q.links.new(tr.outputs[0], m2.inputs[1]); q.links.new(em.outputs[0], m2.inputs[2]); q.links.new(m2.outputs[0], ms.inputs[2])
    else: q.links.new(em.outputs[0], ms.inputs[2])
    q.links.new(ms.outputs[0], ou.inputs[0])
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = lens; cam.clip_end = 3000; co.location = cam_p; co.rotation_euler = (Vector(look) - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x = W; sc.render.resolution_y = round(W * 9 / 16); sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = int(os.environ.get('SAMPLES', 96)); sc.render.filter_size = 1.1; sc.eevee.use_raytracing = shot == 'coast'; sc.eevee.use_shadows = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True); print('KEYART', shot, len(sc.objects))
# Mask pass: same camera and geometry, every material replaced by flat data.
def flat(m, kind):
    m.use_nodes = True; q = m.node_tree; im = next((x.image for x in q.nodes if x.type == 'TEX_IMAGE' and x.image), None) if kind == 'leaf' else None; q.nodes.clear(); N_ = q.nodes.new; o = N_('ShaderNodeOutputMaterial'); e = N_('ShaderNodeEmission'); c = N_('ShaderNodeCameraData'); mu = N_('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = -.03; ex = N_('ShaderNodeMath'); ex.operation = 'EXPONENT'; ad = N_('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .85; ad.inputs[2].default_value = .15; cb = N_('ShaderNodeCombineColor')
    q.links.new(c.outputs['View Distance'], mu.inputs[0]); q.links.new(mu.outputs[0], ex.inputs[0]); q.links.new(ex.outputs[0], ad.inputs[0]); q.links.new(ad.outputs[0], cb.inputs[2]); cb.inputs[0].default_value = kind == 'leaf'; cb.inputs[1].default_value = kind == 'water'; q.links.new(cb.outputs[0], e.inputs[0]); last = e.outputs[0]
    if im: t = N_('ShaderNodeTexImage'); t.image = im; gt = N_('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .42; q.links.new(t.outputs[1], gt.inputs[0]); tr = N_('ShaderNodeBsdfTransparent'); mx = N_('ShaderNodeMixShader'); q.links.new(gt.outputs[0], mx.inputs[0]); q.links.new(tr.outputs[0], mx.inputs[1]); q.links.new(last, mx.inputs[2]); last = mx.outputs[0]
    q.links.new(last, o.inputs[0])
for m in bpy.data.materials: flat(m, 'leaf' if m.name.startswith('foliage') else 'water' if m.name == 'w' else 'solid')
bg.inputs[1].default_value = 0; sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.eevee.use_raytracing = False; sc.eevee.taa_render_samples = 24; sc.render.dither_intensity = 0; sc.render.resolution_x = W // 4; sc.render.resolution_y = round(W // 4 * 9 / 16); sc.render.filepath = os.path.abspath(out).replace('.png', '-mask.png'); bpy.ops.render.render(write_still=True)
