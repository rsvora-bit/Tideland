# Tideland landscape (v0.19): distant massifs. Original heightfields: warped ridged noise shaped by an authored plan, then droplet erosion
# (valleys, ribs and fans come from the simulated water, not from painted noise).
# blender -b --factory-startup -P tools/world-art/build_horizon.py -- <outDir> [index]
# Nodes "massif_<id>__lod<k>": local metres, x along the ring, -z (glTF) towards the viewer... front slope faces +y in Blender = -z in glTF.
# UV0 addresses one 512x256 cell of the shared 1024x1024 atlas: RG = local normal xz, B = gully flow, A = ambient occlusion.
import bpy, sys, os, json, math
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; NX, NY = 512, 256; CELL = 1.6
def vnoise(x, y, seed):
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); tx, ty = x - xi, y - yi; tx, ty = tx * tx * tx * (tx * (tx * 6 - 15) + 10), ty * ty * ty * (ty * (ty * 6 - 15) + 10)
    def g(a, b): h = (a * 374761393 + b * 668265263 + seed * 2147483647) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffffff) / 0xffffff
    return (g(xi, yi) * (1 - tx) + g(xi + 1, yi) * tx) * (1 - ty) + (g(xi, yi + 1) * (1 - tx) + g(xi + 1, yi + 1) * tx) * ty
def fbm(x, y, o, seed, gain=.5):
    s, a, n, f = 0, 1., 0, 1.
    for k in range(o): s = s + vnoise(x * f, y * f, seed + k * 13) * a; n += a; a *= gain; f *= 2.03
    return s / n
def ridged(x, y, o, seed):
    s, a, n, f, w = 0, 1., 0, 1., 1.
    for k in range(o): r = (1 - np.abs(vnoise(x * f, y * f, seed + k * 17) * 2 - 1)) ** 2 * w; s = s + r * a; n += a; w = np.clip(r * 1.7, 0, 1); a *= .5; f *= 2.05
    return s / n
def seg(x, y, a, b, w): d = np.array([b[0] - a[0], b[1] - a[1]]); t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t) / w, t
def erode(h, n, steps, rs, k=.32, dep=.28, cap=5.):
    flow = np.zeros_like(h); H, W = h.shape
    for batch in range(n):
        m = 26000; p = np.stack([rs.uniform(2, W - 3, m), rs.uniform(2, H - 3, m)], 1); d = np.zeros((m, 2)); v = np.ones(m); w = np.ones(m); s = np.zeros(m); live = np.ones(m, bool)
        for st in range(steps):
            xi, yi = p[:, 0].astype(int), p[:, 1].astype(int); fx, fy = p[:, 0] - xi, p[:, 1] - yi; a, b, c, e = h[yi, xi], h[yi, xi + 1], h[yi + 1, xi], h[yi + 1, xi + 1]
            gx = (b - a) * (1 - fy) + (e - c) * fy; gy = (c - a) * (1 - fx) + (e - b) * fx; z = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + e * fx * fy
            d = d * .12 - np.stack([gx, gy], 1) * .88; l = np.hypot(d[:, 0], d[:, 1]) + 1e-6; d /= l[:, None]; q = p + d; live &= (q[:, 0] > 2) & (q[:, 0] < W - 3) & (q[:, 1] > 2) & (q[:, 1] < H - 3); q = np.where(live[:, None], q, p)
            xj, yj = q[:, 0].astype(int), q[:, 1].astype(int); gx2, gy2 = q[:, 0] - xj, q[:, 1] - yj; z2 = h[yj, xj] * (1 - gx2) * (1 - gy2) + h[yj, xj + 1] * gx2 * (1 - gy2) + h[yj + 1, xj] * (1 - gx2) * gy2 + h[yj + 1, xj + 1] * gx2 * gy2
            dh = z2 - z; C = np.maximum(-dh, .02) * v * w * cap; up = dh > 0; amt = np.where(up, -np.minimum(dh, s), np.where(s > C, -(s - C) * dep, np.minimum((C - s) * k, np.maximum(-dh, 0)))) * live  # + erodes, - deposits
            s = s + amt
            idx = np.concatenate([yi * W + xi, yi * W + xi + 1, (yi + 1) * W + xi, (yi + 1) * W + xi + 1]); wts = np.concatenate([(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy])
            h -= np.clip(np.bincount(idx, np.tile(amt, 4) * wts, H * W), -.10, .10).reshape(H, W); flow += np.bincount(idx, np.tile(w * live, 4) * wts, H * W).reshape(H, W)  # droplets run in parallel: the per-step change of a cell is bounded
            v = np.sqrt(np.maximum(v * v - dh * .5, .05)); v = np.minimum(v, 3.); w *= .975; p = q
        hs = h.copy(); hs[1:-1, 1:-1] = (h[1:-1, 1:-1] * 4 + h[:-2, 1:-1] + h[2:, 1:-1] + h[1:-1, :-2] + h[1:-1, 2:]) / 8; h[:] = h * .55 + hs * .45
    return flow
# plan: crest lines (metres), peak height, character
PLANS = {
  'horn': dict(h=265, crest=[((-330, 30), (-60, -10), 150, .62, .85), ((-60, -10), (40, -20), 170, .95, 1.), ((40, -20), (330, 40), 160, .98, .45), ((40, -20), (110, -150), 90, .85, .30), ((-90, -10), (-150, -150), 90, .72, .2)], rough=.40, seed=11),
  'wall': dict(h=205, crest=[((-370, 0), (-120, -30), 130, .55, .86), ((-120, -30), (140, 0), 135, .86, .95), ((140, 0), (370, 40), 130, .92, .5), ((-20, -20), (-60, -160), 80, .8, .22), ((190, 0), (240, -150), 80, .8, .2)], rough=.45, seed=23),
  'twins': dict(h=235, crest=[((-360, 50), (-170, 0), 120, .35, .92), ((-170, 0), (-10, 20), 130, .92, .55), ((-10, 20), (150, -20), 130, .55, 1.), ((150, -20), (360, 50), 130, 1., .32), ((150, -20), (90, -160), 85, .85, .2)], rough=.42, seed=37),
  'dome': dict(h=165, crest=[((-340, 20), (0, 0), 190, .35, 1.), ((0, 0), (340, 30), 200, 1., .38)], rough=.26, seed=41),
  'escarp': dict(h=175, crest=[((-370, 60), (-80, 20), 120, .82, .92), ((-80, 20), (120, 10), 110, .92, .84), ((120, 10), (370, 80), 150, .62, .3)], rough=.34, seed=53, scarp=1),
  'foothills': dict(h=105, crest=[((-370, 30), (-190, 0), 120, .5, .9), ((-120, 40), (60, 0), 120, .95, .7), ((110, 10), (360, 40), 140, 1., .42), ((-190, -20), (-210, -150), 90, .7, .2)], rough=.34, seed=67),
}
def build(i, name, P):
    rs = np.random.RandomState(P['seed']); s = P['seed']; gx, gy = np.meshgrid((np.arange(NX) - NX / 2 + .5) * CELL, (np.arange(NY) - NY / 2 + .5) * CELL)
    wx = gx + (fbm(gx / 120, gy / 120, 4, s) - .5) * 95 + (fbm(gx / 32, gy / 32, 3, s + 5) - .5) * 20; wy = gy + (fbm(gx / 120, gy / 120, 4, s + 3) - .5) * 95 + (fbm(gx / 32, gy / 32, 3, s + 7) - .5) * 20
    env = np.zeros_like(gx)
    for a, b, w, ha, hb in P['crest']: d, t = seg(wx, wy, a, b, w); saddle = .86 + .14 * np.cos(t * 9 + s); env = np.maximum(env, (ha + (hb - ha) * t) * saddle * np.maximum(0, 1 - d) ** (1.05 if P['rough'] > .3 else 1.5))
    R = ridged(wx / 105, wy / 105, 6, s + 20); h = env * (1 - P['rough'] + P['rough'] * R * 1.75) + env * (fbm(gx / 14, gy / 14, 4, s + 9) - .5) * .10
    if P.get('scarp'): h = np.where(wy < -5, h * np.clip(1 + (wy + 5) / 70, .38, 1), h)
    edge = np.clip(np.minimum((gx + NX * CELL / 2) / 90, (NX * CELL / 2 - gx) / 90), 0, 1); edge2 = np.clip(np.minimum((gy + NY * CELL / 2) / 40, (NY * CELL / 2 - gy) / 40), 0, 1); h = h / h.max() * P['h'] / CELL * (edge * edge * (3 - 2 * edge)) * (edge2 * edge2 * (3 - 2 * edge2))  # in cells
    flow = erode(h, 10, 70, rs); h *= CELL; h = np.maximum(h, 0)
    gyx, gxx = np.gradient(h, CELL)[0], np.gradient(h, CELL)[1]; n = np.stack([-gxx, -gyx, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    ao = np.zeros_like(h)
    for k in range(16):
        a = k / 16 * math.tau; best = np.zeros_like(h)
        for r in (2, 4, 7, 12, 20, 32): sh = np.roll(np.roll(h, -int(round(math.cos(a) * r)), 1), -int(round(math.sin(a) * r)), 0); best = np.maximum(best, (sh - h) / (r * CELL))
        ao += 1 - best / np.sqrt(1 + best * best)
    ao /= 16; fl = np.clip(np.log1p(flow) / np.log1p(np.percentile(flow, 99.6)), 0, 1)
    np.save(os.path.join(OUT, f'_{name}.npy'), np.stack([n[..., 0] * .5 + .5, -n[..., 1] * .5 + .5, fl, np.clip(ao, 0, 1)], -1).astype(np.float32))
    info = {'cell': i, 'size': [NX * CELL, round(float(h.max()), 1), NY * CELL], 'tris': []}
    for lod, st in enumerate((4, 8, 16)):
        # keep crests: each LOD vertex takes the highest nearby sample for the upper part of the massif
        xs = list(range(0, NX, st)) + [NX - 1]; ys = list(range(0, NY, st)) + [NY - 1]; vs, uv, fs = [], [], []; pk = h.copy()
        for q in range(st // 2): pk = np.maximum.reduce([pk, np.roll(pk, 1, 1), np.roll(pk, -1, 1), np.roll(pk, 1, 0), np.roll(pk, -1, 0)])
        crest = np.clip((h - .55 * h.max()) / (.3 * h.max()), 0, 1) * .55; z = h * (1 - crest) + pk * crest
        for y in ys:
            for x in xs: vs.append((float(gx[y, x]), float(gy[y, x]), float(z[y, x]) - (6 if h[y, x] < 1 else 0))); uv.append((((i % 2) * NX + x + .5) / 1024, 1 - ((i // 2) * NY + (y + .5)) / 1024))
        W = len(xs)
        for y in range(len(ys) - 1):
            for x in range(W - 1):
                a = y * W + x; q = (a, a + 1, a + W + 1, a + W)
                if max(vs[k][2] for k in q) > .5: fs.append(q)
        me = bpy.data.meshes.new(f'massif_{name}__lod{lod}'); me.from_pydata(vs, [], fs); u = me.uv_layers.new(name='UV')
        for l in me.loops: u.data[l.index].uv = uv[l.vertex_index]
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); info['tris'].append(len(fs) * 2)
    return info
os.makedirs(OUT, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); rep = {}
for i, (n, P) in enumerate(PLANS.items()): rep[n] = build(i, n, P); print('MASSIF', n, rep[n], flush=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'horizon.glb'), export_format='GLB', export_yup=True, export_materials='NONE', export_normals=True, export_texcoords=True)
atlas = np.full((1024, 1024, 4), (.5, .5, 0, 1), np.float32)
for i, n in enumerate(PLANS): f = os.path.join(OUT, f'_{n}.npy'); atlas[(i // 2) * NY:(i // 2 + 1) * NY, (i % 2) * NX:(i % 2 + 1) * NX] = np.load(f); os.remove(f)
(atlas * 255 + .5).astype(np.uint8).tofile(os.path.join(OUT, 'horizon-atlas.raw')); json.dump(rep, open(os.path.join(OUT, 'horizon.json'), 'w'), indent=1)
