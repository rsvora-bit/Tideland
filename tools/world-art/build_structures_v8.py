# Tideland world art (v0.20): the building pieces added in v0.20, in the boards, masonry and plates of build_props.py. Original, procedural.
# blender -b --factory-startup -P tools/world-art/build_structures_v8.py -- <outDir>      writes building_v8_wood.glb, _stone.glb, _metal.glb
# Origins and envelopes follow src/building/shapes.ts: x along the wall, Blender -Y = game +Z, so the outer side (-Z in the game) is Blender +Y.
import os, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(ROOT, 'build_props.py')).read().split("for g in argv[1].split(',')")[0]; exec(compile(src, 'build_props', 'exec'))
AP = S / (2 * math.sqrt(3)); WW, SILL, WH = 1.2, .95, 1.05; LOW = .95; HO = 1.1; STEPS, RISE = 12, H + T; FOOT = -.12
STYLE = {'wood': dict(main='planks', trim='planks', tt=.66), 'stone': dict(main='stone', trim='concrete', tt=1.05), 'metal': dict(main='steel', trim='steel', tt=.62)}
def panel(a, gr, cx, w, z0, h, seed):
    """A filled piece of wall between two heights."""
    if w <= .02 or h <= .02: return
    if gr == 'wood': n = max(2, round(w / .21)); wall_boards(a, 'planks', cx, w, z0, h, [n, n, max(1, n // 3)][a.lod], seed)
    elif gr == 'stone': masonry(a, cx, w, z0, h, T, max(1, round(h / .32)), max(1, round(w / .6)), seed)
    else:
        r = random.Random(seed); a.box('steel', (w, T * .5, h), (cx, 0, z0 + h / 2), bev=0, tint=.42); nx, nz = max(1, round(w / .95)), max(1, round(h / .9))
        for i in range(nx):
            for j in range(nz):
                pw, ph = w / nx, h / nz; x, z = cx - w / 2 + (i + .5) * pw, z0 + (j + .5) * ph; [a.box('steel', (pw - .012, .016, ph - .012), (x, s * (T / 2 - .014), z), k=1, bev=.004, tint=r.uniform(.88, 1.12)) for s in (-1, 1)]; a.bolts([(x + sx * (pw / 2 - .05), -T / 2 + .004, z + sz * (ph / 2 - .05)) for sx in (-1, 1) for sz in (-1, 1)], .013)
def beam(a, gr, size, at, **k): st = STYLE[gr]; a.box(st['trim'], size, at, bev=.010, tint=st['tt'], **k)
def wallish(a, gr, height, seed):
    panel(a, gr, 0, S - .24, .10, height - .20, seed); [beam(a, gr, (.14, T + .02, height), (s * (S / 2 - .07), 0, height / 2)) for s in (-1, 1)]; [beam(a, gr, (S - .28, T + .01, .11), (0, 0, z)) for z in (.055, height - .055)]
def tri(a, slot, z0, z1, inset=0., tint=1., k=2):
    """A solid equal-sided triangle; its first edge faces the game's -Z."""
    if a.skip(k): return
    t = bmesh.new(); f = 1 - inset / AP; pts = [(-S / 2 * f, AP * f), (S / 2 * f, AP * f), (0, -2 * AP * f)]; lo = [t.verts.new((x, y, z0)) for x, y in pts]; hi = [t.verts.new((x, y, z1)) for x, y in pts]
    t.faces.new(lo); t.faces.new(hi[::-1]); [t.faces.new((lo[(i + 1) % 3], lo[i], hi[i], hi[(i + 1) % 3])) for i in range(3)]; bmesh.ops.recalc_face_normals(t, faces=t.faces[:]); a._put(slot, t, Matrix(), tint, '', lambda p, f: (p.x, p.y) if abs(f.normal.z) > .5 else (p.x + p.y, p.z))
def tri_boards(a, slot, n, z, t, seed, tint=1.):
    """Boards along the first edge, cut to the triangle."""
    r = random.Random(seed); n = [n, n, max(2, n // 3)][a.lod]; d = 3 * AP / n
    for i in range(n):
        w0, w1 = S * (1 - i / n), S * (1 - (i + 1) / n); y0 = AP - i * d - .003; y1 = AP - (i + 1) * d + .003; b = bmesh.new(); q = [(-w0 / 2, y0), (w0 / 2, y0)] + ([(w1 / 2, y1), (-w1 / 2, y1)] if w1 > .01 else [(0, y1)]); lo = [b.verts.new((x, y, z)) for x, y in q]; hi = [b.verts.new((x, y, z + t)) for x, y in q]; m = len(q)
        b.faces.new(lo); b.faces.new(hi[::-1]); [b.faces.new((lo[(k + 1) % m], lo[k], hi[k], hi[(k + 1) % m])) for k in range(m)]; bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); a._put(slot, b, Matrix(), tint * r.uniform(.84, 1.16), '', lambda p, f: (p.y, p.x) if abs(f.normal.z) > .5 else (p.z, p.x + p.y))
def rim(a, gr, z, h, w):
    for i in range(3):
        th = i * 2 * pi / 3; ox, oy = -math.sin(th), math.cos(th); r = AP - w / 2; beam(a, gr, (S - w * 2.2, w, h), (ox * r, oy * r, z), rot=(0, 0, th))
def deck_boards(a, gr, x0, x1, y0, y1, z, t, seed):
    w, d = x1 - x0, y1 - y0; at = ((x0 + x1) / 2, (y0 + y1) / 2, z)
    if gr == 'wood': n = max(2, round(w / .25)); boards(a, 'planks', [n, n, max(1, n // 3)][a.lod], w, d, t, at, True, plane='XY', seed=seed)
    else:
        r = random.Random(seed); nx, ny = (1, 1) if a.lod == 2 else (max(1, round(w / .75)), max(1, round(d / .75))); [a.box(STYLE[gr]['main'], (w / nx - .010, d / ny - .010, t), (x0 + (i + .5) * w / nx, y0 + (j + .5) * d / ny, z), bev=.008, tint=r.uniform(.85, 1.12)) for i in range(nx) for j in range(ny)]
# ------------------------------------------------------------------ pieces
def triFoundation(a, gr):
    tri(a, 'stone' if gr != 'metal' else 'concrete', 0, F - .09, .05, .8); rim(a, gr, F - .16, .17, .13)
    if gr == 'wood': tri_boards(a, 'planks', 11, F - .08, .08, 301)
    else: tri(a, STYLE[gr]['main'], F - .09, F, .004, 1.)
def triFloor(a, gr):
    if gr == 'wood': tri_boards(a, 'planks', 11, T - .06, .06, 302)
    else: tri(a, STYLE[gr]['main'], T - .06, T, .004, 1.)
    rim(a, gr, .035, .13, .10); [beam(a, gr, (S * f, .10, .12), (0, y, .035), k=1) for f, y in ((.62, .25), (.30, -.62))]
def pileFoundation(a, gr):
    deck_boards(a, gr, -S / 2, S / 2, -S / 2, S / 2, F - .04, .08, 303); [beam(a, gr, (S, .14, .18), (0, s * (S / 2 - .07), F - .17)) for s in (-1, 1)]; [beam(a, gr, (.14, S - .28, .18), (s * (S / 2 - .07), 0, F - .17)) for s in (-1, 1)]; [beam(a, gr, (.12, S - .3, .15), (x, 0, F - .16), k=1) for x in (-.5, .5)]
def window(a, gr):
    side = (S - WW) / 2; top = SILL + WH; [panel(a, gr, s * (WW / 2 + side / 2), side - .26, .10, H - .20, 310 + s) for s in (-1, 1)]; panel(a, gr, 0, WW + .02, .10, SILL - .16, 312); panel(a, gr, 0, WW + .02, top + .06, H - top - .16, 313)
    [beam(a, gr, (.14, T + .02, H), (s * (S / 2 - .07), 0, H / 2)) for s in (-1, 1)]; [beam(a, gr, (S - .28, T + .01, .11), (0, 0, z)) for z in (.055, H - .055)]; [beam(a, gr, (.14, T + .04, H - .22), (s * (WW / 2 + .07), 0, H / 2)) for s in (-1, 1)]; beam(a, gr, (WW + .34, T + .11, .07), (0, 0, SILL - .035)); beam(a, gr, (WW + .28, T + .05, .10), (0, 0, top + .05))
def shutter(a, gr):  # hinge at the origin's x, sill height kept: the game moves it by half the opening
    w, h, z = WW - .03, WH - .04, SILL + WH / 2
    if gr == 'metal': a.box('steel', (w, .035, h), (WW / 2, 0, z), tint=.95); [a.box('steel', (w - .1, .05, .06), (WW / 2, 0, z + q), k=1, tint=.6) for q in (-.38, 0, .38)]
    else: boards(a, 'planks', [6, 6, 2][a.lod], w, h, .045, (WW / 2, 0, z), True, seed=320, tint=.95 if gr == 'wood' else .7); [a.box('planks' if gr == 'wood' else 'steel', (w - .08, .03, .10), (WW / 2, -.036, z + q), k=1, tint=.66) for q in (-.34, .34)]; a.box('planks' if gr == 'wood' else 'steel', (.09, .028, .84), (WW / 2, -.036, z), rot=(0, .95, 0), k=1, tint=.62)
    [a.box('steel', (.34, .008, .045), (.18, .030, z + q), k=1, bev=.002, tint=.7) for q in (-.34, .34)]; a.cyl('steel', .028, .03, (WW - .14, -.055, z), 'Y', k=1, seg=12, tint=.8)
def halfWall(a, gr): wallish(a, gr, H / 2, 330)
def lowWall(a, gr):
    if gr == 'wood':
        [beam(a, gr, (.13, .13, LOW - .05), (x, 0, (LOW - .05) / 2)) for x in (-S / 2 + .07, 0, S / 2 - .07)]; [a.box('planks', (S / 2 - .20, .045, .13), (s * S / 4, 0, z), tint=.95 + .1 * s, warp=.003) for s in (-1, 1) for z in (.24, .52)]; beam(a, gr, (S, .19, .07), (0, 0, LOW - .035))
    else: panel(a, gr, 0, S - .20, .04, LOW - .13, 331); [beam(a, gr, (.12, T + .02, LOW - .08), (s * (S / 2 - .06), 0, (LOW - .08) / 2)) for s in (-1, 1)]; beam(a, gr, (S, T + .06, .09), (0, 0, LOW - .045))
def frame(a, gr):
    [beam(a, gr, (.18, T + .02, H), (s * (S / 2 - .09), 0, H / 2)) for s in (-1, 1)]; beam(a, gr, (S - .36, T + .01, .20), (0, 0, H - .10)); [beam(a, gr, (.10, .10, .72), (s * (S / 2 - .40), 0, H - .42), rot=(0, s * pi / 4, 0), k=1) for s in (-1, 1)]; a.bolts([(s * (S / 2 - .09), -T / 2 - .012, z) for s in (-1, 1) for z in (.25, H - .12)], .016)
def hatchFloor(a, gr):
    h = HO / 2; e = S / 2; z, t = T - .03, .06; deck_boards(a, gr, -e, -h, -e, e, z, t, 340); deck_boards(a, gr, h, e, -e, e, z, t, 341); deck_boards(a, gr, -h, h, -e, -h, z, t, 342); deck_boards(a, gr, -h, h, h, e, z, t, 343)
    [beam(a, gr, (.12, S, .13), (x, 0, .035)) for x in (-1.40, -h - .06, h + .06, 1.40)]; [beam(a, gr, (S, .10, .13), (0, s * (e - .05), .035), k=1) for s in (-1, 1)]; [beam(a, gr, (HO, .12, .13), (0, s * (h + .06), .035)) for s in (-1, 1)]
def hatch(a, gr):  # lies in the opening, hinge at the origin's edge towards the game's -Z
    y = -HO / 2; slot = 'steel' if gr == 'metal' else 'planks'
    if gr == 'metal': a.box('steel', (HO - .03, HO - .03, .035), (0, y, .01), tint=.95)
    else: boards(a, 'planks', [6, 6, 2][a.lod], HO - .03, HO - .03, .045, (0, y, .005), True, plane='XY', seed=350, tint=.95 if gr == 'wood' else .7)
    [a.box(slot if gr == 'wood' else 'steel', (HO - .10, .10, .03), (0, y + s * .34, -.032), k=1, tint=.64) for s in (-1, 1)]; [a.box('steel', (.05, .42, .010), (s * .32, -.21, .032), k=1, bev=.002, tint=.7) for s in (-1, 1)]; a.tube('steel', [(-.08, -HO + .16, .03), (-.08, -HO + .16, .062), (.08, -HO + .16, .062), (.08, -HO + .16, .03)], .010, k=1, seg=8)
def stairs(a, gr):
    d = S / STEPS; r = random.Random(360); L = math.hypot(S, RISE); ang = math.atan2(RISE, S)
    for i in range(STEPS):
        z = (i + 1) * RISE / STEPS; y = -S / 2 + (i + .5) * d
        if gr == 'stone': a.box('stone', (S - .26, d + .02, min(z, .42)), (0, y, z - min(z, .42) / 2), bev=.014, tint=r.uniform(.86, 1.12))
        else: a.box(STYLE[gr]['main'], (S - .36, d + .035, .05), (0, y - .012, z - .025), bev=.010, tint=r.uniform(.85, 1.12), warp=.002 if gr == 'wood' else 0); a.box(STYLE[gr]['main'], (S - .40, .02, RISE / STEPS - .05), (0, y - d / 2 + .02, z - .05 - (RISE / STEPS - .05) / 2), k=1, bev=0, tint=.62)
    if gr != 'stone': [beam(a, gr, (.08, L, .30), (s * (S / 2 - .16), .04, RISE / 2 - .10), rot=(ang, 0, 0)) for s in (-1, 1)]
def ramp(a, gr):
    dz = F - FOOT; L = math.hypot(S, dz); ang = math.atan2(dz, S); mid = (F + FOOT) / 2 + .02; n = [14, 14, 4][a.lod]; r = random.Random(361)
    for i in range(n):
        u = (i + .5) / n - .5; a.box(STYLE[gr]['main'], (S - .26, L / n - .008, .06), (0, u * S, mid + u * dz - .03), rot=(ang, 0, 0), bev=.008, tint=r.uniform(.85, 1.14), warp=.002 if gr == 'wood' else 0)
    [beam(a, gr, (.12, L, .26), (s * (S / 2 - .17), 0, mid - .19), rot=(ang, 0, 0)) for s in (-1, 1)]
    if gr == 'wood': [beam(a, gr, (S - .5, .05, .03), (0, u * S, mid + u * dz + .012), rot=(ang, 0, 0), k=1) for u in (-.36, -.18, 0, .18, .36)]
PIECES = (triFoundation, pileFoundation, triFloor, window, shutter, halfWall, lowWall, frame, hatchFloor, hatch, stairs, ramp)
for gr in ('wood', 'stone', 'metal'):
    bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
    for i, fn in enumerate(PIECES):
        for lod in range(3): a = Asset(f'{fn.__name__}_{gr}', lod, 800 + i); fn(a, gr); a.finish()
    pack_colours(); path = os.path.join(OUT, f'building_v8_{gr}.glb'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False); json.dump(REPORT, open(os.path.join(OUT, f'building_v8_{gr}.json'), 'w'), indent=1); print('PIECES', gr, os.path.getsize(path), {k: v['triangles'] for k, v in REPORT.items()}, flush=True)
