# Original Tideland industrial world art (v0.19). Procedural, no external sources.
# blender -b -P tools/env-art/build_industrial_art.py -- <outDir=assets-qa/env-art/models-ind>
# Writes harbor.glb, warehouse.glb, scrapyard.glb, triangles.json and collision.json.
#
# Object naming "<asset>__lod<k>__<slot>" (same convention as models-v3). Slots map to one shared runtime material
# each (see src/rendering/envArt/industrialArtShowcase.ts):
#   wwood  weathered wood (textures-ind/wood-weathered)      wetwood  wet wood, pilings / waterline (wood-wet)
#   sheet  rusted steel sheet, double sided (steel-sheet-rust) rust   heavy rusted steel parts (textures-v3/rust-metal)
#   peel   peeling painted metal (peeled-paint-metal)          paint  painted metal (textures-v3/painted-metal)
#   concrete  old concrete (concrete-old)                       floor  wet/stained floor slab (concrete-wet)
#   plastic   dark industrial plastic (plastic-dark)            galv   galvanised steel (textures-v3/building-metal)
# Every vertex has TEXCOORD_0 = box projection in metres (1 UV unit = 1 m; runtime divides by the family's tile size)
# so the meshes also work with ordinary UV materials; the QA runtime uses world-space triplanar mapping.
# COLOR_0 = (cavity, wear, tone, 1). Scale: 1 unit = 1 m, the player is 1.8 m tall; deck and floor heights, door,
# stair and rack dimensions follow real-world sizes. Harbor pieces use z = 0 as the deck top; z < 0 is underwater.
# collision.json: per asset a list of yaw-only boxes in glTF space (Y up): {c:[x,y,z], h:[hx,hy,hz], yaw}.
import bpy, bmesh, sys, math, random, os, json
from mathutils import Vector, Matrix, Euler, noise
out_dir = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'assets-qa/env-art/models-ind'
os.makedirs(out_dir, exist_ok=True)
SLOTS = ('wwood', 'wetwood', 'sheet', 'rust', 'peel', 'paint', 'concrete', 'floor', 'plastic', 'galv')
COLL = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n in SLOTS:
        m = bpy.data.materials.new(n); m.use_nodes = True

# ---------- primitives (all into a bmesh, in asset space) ----------
def _add(bm, tmp, at, rot):
    tmp.transform(Matrix.Translation(Vector(at)) @ Euler(rot, 'XYZ').to_matrix().to_4x4())
    me = bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)

def box(bm, size, at, rot=(0, 0, 0), bevel=0.0):
    tmp = bmesh.new(); bmesh.ops.create_cube(tmp, size=1)
    for v in tmp.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel: bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bevel, segments=1, affect='EDGES')
    _add(bm, tmp, at, rot)

def cyl(bm, r, h, at, segs, rot=(0, 0, 0), r2=None, caps=True):
    tmp = bmesh.new(); bmesh.ops.create_cone(tmp, cap_ends=caps, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
    _add(bm, tmp, at, rot)

def beam_between(bm, a, b, w, h, segs=0, sides=4):
    """Square tube / timber between two points (sides=4) or round pipe (sides>4)."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    q = d.to_track_quat('Z', 'Y').to_euler()
    if sides == 4: box(bm, (w, h, L), (a + b) / 2, q)
    else: cyl(bm, w, L, (a + b) / 2, sides, q)

def ibeam(bm, a, b, s, lod):
    """I-section steel member (flanges + web) between a and b; s = section depth."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; m = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    parts = [((s * .55, s * .08, L), (0, s * .46, 0)), ((s * .55, s * .08, L), (0, -s * .46, 0)), ((s * .07, s * .9, L), (0, 0, 0))] if lod < 2 else [((s * .55, s, L), (0, 0, 0))]
    for size, off in parts:
        tmp = bmesh.new(); bmesh.ops.create_cube(tmp, size=1)
        for v in tmp.verts: v.co = Vector((v.co.x * size[0] + off[0], v.co.y * size[1] + off[1], v.co.z * size[2]))
        tmp.transform(m); me = bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)

def corrugated(bm, w, h, at, rot, waves, rows, amp=.025, bend=None, tear=None, seed=0):
    """Corrugated sheet in the local XZ plane (w along X, h along Z), corrugation depth along Y.
    bend(x, z) -> extra Y offset; tear(x, z) -> True removes the quad (holes, torn edges)."""
    tmp = bmesh.new(); nx = waves * 2 + 1; grid = []
    for j in range(rows + 1):
        row = []
        for i in range(nx + 1):
            x = -w / 2 + w * i / nx; z = -h / 2 + h * j / rows; y = (amp if i % 2 else -amp) if waves else 0
            if bend: y += bend(x, z)
            row.append(tmp.verts.new((x, y, z)))
        grid.append(row)
    for j in range(rows):
        for i in range(nx):
            cx, cz = -w / 2 + w * (i + .5) / nx, -h / 2 + h * (j + .5) / rows
            if tear and tear(cx, cz): continue
            tmp.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    loose = [v for v in tmp.verts if not v.link_faces]
    bmesh.ops.delete(tmp, geom=loose, context='VERTS')
    _add(bm, tmp, at, rot)

def tube_path(bm, pts, r, sides):
    for a, b in zip(pts, pts[1:]): beam_between(bm, a, b, r, r, sides=sides)

# ---------- emit ----------
def finish(name, lod, parts, coll=None):
    """parts: {slot: bmesh}. Writes box-projected UVs (metres) and COLOR_0 (cavity, wear, tone)."""
    if coll is not None and lod == 0:
        COLL[name] = [{'c': [round(c[0], 3), round(c[2], 3), round(-c[1], 3)], 'h': [round(h[0] / 2, 3), round(h[2] / 2, 3), round(h[1] / 2, 3)], 'yaw': round(y, 4)} for c, h, y in coll]
    for slot, bm in parts.items():
        if not bm.faces: bm.free(); continue
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005)
        bm.normal_update()
        uv = bm.loops.layers.uv.new('UVMap'); col = bm.loops.layers.color.new('Col')
        for f in bm.faces:
            n = f.normal; ax = max(range(3), key=lambda k: abs(n[k]))
            for lp in f.loops:
                p = lp.vert.co
                lp[uv].uv = (p.y, p.z) if ax == 0 else (p.x, p.z) if ax == 1 else (p.x, p.y)
                wear = max(0.0, min(1.0, noise.noise(p * .7 + Vector((3.1, 1.7, 0))) * .8 + .4))
                cav = 1.0 - max(0.0, min(.5, (.15 - p.z) * .6)) if slot in ('sheet', 'rust', 'peel', 'concrete') else 1.0
                lp[col] = (cav, wear, noise.noise(p * .35) * .5 + .5, 1)
        me = bpy.data.meshes.new(f'{name}__lod{lod}__{slot}'); bm.to_mesh(me); bm.free()
        ca = me.color_attributes; ca.active_color_name = 'Col'; ca.render_color_index = list(ca.keys()).index('Col')
        for p in me.polygons: p.use_smooth = False
        o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(bpy.data.materials[slot])

def P(): return {s: bmesh.new() for s in SLOTS}

# =====================================================================================================
# 1) ABANDONED COASTAL HARBOR  (deck top at z = 0, water around z = -1.6, seabed about -4)
# =====================================================================================================
def dock_section(lod, seed, broken=False):
    """3 m wide x 6 m long modular deck segment: irregular planks (some missing / sagging), stringers, caps,
    pilings to the seabed with diagonal bracing and rusted brackets."""
    r = random.Random(seed); p = P(); n = [20, 10, 1][lod]
    for k in range(n):
        w = 3.0 / n; x = -1.5 + (k + .5) * w
        if lod == 0 and broken and r.random() < .12: continue  # missing plank
        L = 6.0 if not (lod == 0 and r.random() < .1) else r.uniform(3.6, 5.6)
        y = (6.0 - L) / 2 * (1 if r.random() < .5 else -1)
        box(p['wwood'], (w - (.018 if n > 1 else 0), L, .055), (x, y, -.0275 + r.uniform(-.006, .006) * (lod == 0)), (r.uniform(-.012, .012) * (lod == 0), 0, 0))
    for x in (-1.2, 0, 1.2) if lod < 2 else (-1.2, 1.2):
        box(p['wwood'], (.08, 6.0, .2), (x, 0, -.155))  # joists
    for y in (-2.9, 0.0, 2.9):
        box(p['wetwood'], (3.3, .25, .25), (0, y, -.38))  # pile caps
        for x in (-1.45, 1.45):
            cyl(p['wetwood'], .17, 4.6, (x, y, -2.55), [12, 7, 5][lod])
            if lod < 2: box(p['rust'], (.03, .3, .36), (x + (.19 if x > 0 else -.19), y, -.38))  # bolted bracket
        if lod < 2: beam_between(p['wetwood'], (-1.45, y, -.55), (1.45, y, -2.6), .1, .07)  # cross brace
    if lod == 0:
        for y in (-2.9, 2.9): beam_between(p['wetwood'], (-1.45, y, -2.9), (1.45, y, -.6), .1, .07)
        for k in range(6):  # rusty bolt heads along the joists
            cyl(p['rust'], .02, .02, (-1.2 + (k % 3) * 1.2, -2.6 + (k // 3) * 5.2, .002), 6)
    coll = [((0, 0, -.12), (3.0, 6.0, .24), 0)] + [((x, y, -2.4), (.36, .36, 4.4), 0) for y in (-2.9, 0, 2.9) for x in (-1.45, 1.45)]
    finish('dock_broken' if broken else 'dock_section', lod, p, coll)

def dock_platform(lod):
    """6 x 6 m loading head with a curb timber, mooring bollards and a crane stump."""
    r = random.Random(77); p = P(); n = [30, 14, 1][lod]
    for k in range(n):
        w = 6.0 / n; box(p['wwood'], (w - (.018 if n > 1 else 0), 6.0, .055), (-3 + (k + .5) * w, 0, -.0275))
    for x in (-2.6, -1.3, 0, 1.3, 2.6): box(p['wwood'], (.08, 6.0, .2), (x, 0, -.155))
    for y in (-2.9, 0, 2.9):
        box(p['wetwood'], (6.3, .25, .25), (0, y, -.38))
        for x in (-2.9, 0, 2.9): cyl(p['wetwood'], .18, 4.6, (x, y, -2.55), [12, 7, 5][lod])
    for x, y, rot in ((0, 3.05, 0), (3.05, 0, math.pi / 2), (-3.05, 0, math.pi / 2)):
        box(p['wetwood'], (6.0, .2, .2), (x, y, .1), (0, 0, rot))  # curb timber
    for x, y in ((-2.4, 2.6), (2.4, 2.6), (2.6, -2.2)):
        cyl(p['rust'], .14, .32, (x, y, .16), [12, 8, 6][lod]); cyl(p['rust'], .2, .06, (x, y, .34), [12, 8, 6][lod])  # bollard
    # crane stump: square base, slewing ring and a cut-off jib
    box(p['peel'], (1.2, 1.2, .6), (-1.6, -1.6, .3), bevel=.03 if lod == 0 else 0)
    cyl(p['peel'], .45, 1.8, (-1.6, -1.6, 1.5), [16, 10, 6][lod])
    cyl(p['rust'], .6, .14, (-1.6, -1.6, 2.45), [20, 12, 8][lod])
    if lod < 2:
        ibeam(p['peel'], (-1.6, -1.6, 2.7), (.8, .6, 3.6), .36, lod)
        beam_between(p['rust'], (-1.6, -1.6, 2.6), (-.3, -.4, 3.3), .05, .05, sides=6)
    coll = [((0, 0, -.12), (6, 6, .24), 0), ((-1.6, -1.6, 1.2), (1.2, 1.2, 2.4), 0)] + [((x, y, .17), (.3, .3, .34), 0) for x, y in ((-2.4, 2.6), (2.4, 2.6), (2.6, -2.2))]
    finish('dock_platform', lod, p, coll)

def dock_stairs(lod):
    """Stairs from the deck (z = 0) down 1.8 m to the beach: 10 risers of 0.18 m, 0.28 m treads, 1.1 m wide, handrails."""
    p = P(); n = 10
    for k in range(n):
        z = -.18 * (k + 1) + .09; y = .14 + .28 * k
        box(p['wwood'], (1.1, .3, .045), (0, y, z - .02))
    for x in (-.6, .6):
        beam_between(p['wetwood'], (x, 0, -.05), (x, .28 * n + .2, -1.85), .07, .26)
        if lod < 2:
            for y, z0 in ((.05, 0), (.28 * n, -1.8)): beam_between(p['galv'], (x, y, z0 - .1), (x, y, z0 + 1.0), .03, .03, sides=[8, 6, 4][lod])
            beam_between(p['galv'], (x, .05, 1.0), (x, .28 * n, -.8), .025, .025, sides=[8, 6, 4][lod])
    coll = [((0, 1.4, -.9), (1.2, 2.9, .3), 0)]
    finish('dock_stairs', lod, p, coll)

def railing(lod, broken=False, seed=5):
    """3 m galvanised railing: posts at 1.5 m, top rail 1.05 m, knee rail; broken variant leans and loses a rail."""
    r = random.Random(seed); p = P(); s = [8, 6, 4][lod]
    lean = .18 if broken else 0
    posts = [-1.5, 0, 1.5]
    for i, x in enumerate(posts):
        tip = (x + (lean * .6 if i == 2 else 0), lean if i > 0 else 0, 1.05 - (.25 if broken and i == 2 else 0))
        beam_between(p['peel'], (x, 0, 0), tip, .025, .025, sides=s)
        if lod < 2: box(p['rust'], (.12, .12, .01), (x, 0, .005))
    beam_between(p['peel'], (-1.5, 0, 1.05), (0, lean, 1.05), .022, .022, sides=s)
    if not broken: beam_between(p['peel'], (0, 0, 1.05), (1.5, 0, 1.05), .022, .022, sides=s)
    beam_between(p['peel'], (-1.5, 0, .52), (1.5 + lean * .3, lean, .52 - (.2 if broken else 0)), .018, .018, sides=s)
    finish('railing_broken' if broken else 'railing', lod, p, [((0, 0, .55), (3.0, .1, 1.1), 0)])

def pallet(lod):
    """EUR-size pallet 1.2 x 0.8 x 0.144 m."""
    p = P(); n = [5, 3, 1][lod]
    for k in range(n): box(p['wwood'], (1.2, .8 / n * .7 if n > 1 else .8, .022), (0, -.4 + .8 * (k + .5) / n, .133))
    for y in (-.35, 0, .35):
        box(p['wwood'], (1.2, .1, .022), (0, y, .1))
        for x in (-.5, 0, .5): box(p['wwood'], (.14, .1, .078), (x, y, .05))
    if lod == 0:
        for y in (-.35, .35): box(p['wwood'], (1.2, .1, .022), (0, y, .011))
    finish('pallet', lod, p, [((0, 0, .072), (1.2, .8, .144), 0)])

def cargo_crate(lod, seed=3, size=(1.2, 1.0, 1.0)):
    """Slatted timber crate with corner battens, stencil-free (no text)."""
    r = random.Random(seed); p = P(); w, d, h = size
    box(p['wwood'], (w - .06, d - .06, h - .06), (0, 0, h / 2))
    if lod < 2:
        for sx in (-1, 1):
            for sy in (-1, 1): box(p['wwood'], (.07, .07, h), (sx * (w / 2 - .03), sy * (d / 2 - .03), h / 2))
        for z in (.06, h - .06): box(p['wwood'], (w, d, .07), (0, 0, z))
    if lod == 0:
        for k in range(3): box(p['wwood'], (w + .01, .09, .02), (0, -d / 2 + .25 + k * (d - .5) / 2, h + .005))
        box(p['rust'], (.25, .006, .1), (0, -d / 2 - .003, h * .55))  # hasp plate
    finish(f'cargo_crate', lod, p, [((0, 0, h / 2), (w, d, h), 0)])

def drum(lod, kind):
    """200 L steel drum (r 0.29, h 0.88) with rolling hoops; 'drum_peel' painted, 'drum_rust' corroded and dented."""
    p = P(); s = [16, 10, 6][lod]; slot = 'peel' if kind == 'drum_peel' else 'sheet'
    cyl(p[slot], .286, .88, (0, 0, .44), s)
    if lod < 2:
        for z in (.29, .59): cyl(p['rust'], .295, .03, (0, 0, z), s)
        for z in (.005, .875): cyl(p['rust'], .292, .012, (0, 0, z), s)
    if lod == 0: cyl(p['rust'], .03, .015, (.15, .05, .888), 6)
    finish(kind, lod, p, [((0, 0, .44), (.58, .58, .88), 0)])

def tank_horizontal(lod):
    """Rusted fuel tank, 2.4 m diameter x 6.5 m, on concrete saddles, with manhole, ladder and pipe stubs."""
    p = P(); s = [28, 16, 10][lod]
    cyl(p['sheet'], 1.2, 6.5, (0, 0, 1.6), s, (0, math.pi / 2, 0))
    for x in (-3.25, 3.25): cyl(p['sheet'], 1.2, .1, (x + (.05 if x > 0 else -.05), 0, 1.6), s, (0, math.pi / 2, 0), r2=.9)
    if lod < 2:
        for x in (-2.2, -.7, .7, 2.2): cyl(p['rust'], 1.215, .06, (x, 0, 1.6), s, (0, math.pi / 2, 0))
        cyl(p['rust'], .32, .2, (.8, 0, 2.85), [14, 8, 6][lod]); cyl(p['rust'], .38, .04, (.8, 0, 2.96), [14, 8, 6][lod])
        beam_between(p['rust'], (-1.5, 0, 2.8), (-1.5, 0, 3.4), .07, .07, sides=8)
        beam_between(p['rust'], (-1.5, 0, 3.4), (-1.5, -1.6, 3.4), .07, .07, sides=8)
    for x in (-2.4, 2.4):
        box(p['concrete'], (.5, 2.2, .7), (x, 0, .35), bevel=.03 if lod == 0 else 0)
    if lod == 0:  # caged ladder on the side
        for y in (-1.32,):
            for dx in (-.22, .22): beam_between(p['rust'], (2.0 + dx, y, 0), (2.0 + dx, y, 2.9), .025, .025, sides=6)
            for k in range(9): beam_between(p['rust'], (1.78, y, .3 + k * .3), (2.22, y, .3 + k * .3), .015, .015, sides=5)
    finish('tank_horizontal', lod, p, [((0, 0, 1.6), (6.6, 2.4, 2.4), 0), ((-2.4, 0, .35), (.5, 2.2, .7), 0), ((2.4, 0, .35), (.5, 2.2, .7), 0)])

def tank_vertical(lod):
    """Standing rusted tank 3 m dia x 4.5 m on a concrete pad, roof cone, spiral-free straight ladder."""
    p = P(); s = [28, 16, 10][lod]
    box(p['concrete'], (3.8, 3.8, .3), (0, 0, .15))
    cyl(p['sheet'], 1.5, 4.5, (0, 0, 2.55), s)
    cyl(p['sheet'], 1.52, .45, (0, 0, 5.02), s, r2=.25)
    if lod < 2:
        for z in (1.4, 2.9, 4.3): cyl(p['rust'], 1.515, .05, (0, 0, z), s)
        for dx in (-.22, .22): beam_between(p['rust'], (dx, -1.58, .3), (dx, -1.58, 4.9), .025, .025, sides=6)
        for k in range(14): beam_between(p['rust'], (-.22, -1.58, .55 + k * .3), (.22, -1.58, .55 + k * .3), .015, .015, sides=5)
    finish('tank_vertical', lod, p, [((0, 0, 2.6), (3.0, 3.0, 5.2), 0)])

def pipe_run(lod):
    """6 m twin pipe run (0.3 m and 0.16 m) with flanges, an elbow down into the ground and two H-frame supports."""
    p = P(); s = [14, 8, 6][lod]
    for r, y, z in ((.15, 0, 1.2), (.08, .45, 1.2)):
        cyl(p['peel' if r > .1 else 'rust'], r, 6.0, (0, y, z), s, (0, math.pi / 2, 0))
        if lod < 2:
            for x in (-3, -1, 1, 3): cyl(p['rust'], r + .045, .05, (x, y, z), s, (0, math.pi / 2, 0))
    cyl(p['peel'], .15, 1.2, (3.15, 0, .6), s); cyl(p['rust'], .2, .05, (3.15, 0, .02), s)  # elbow leg into ground
    for x in (-2, 1.6):
        for y in (-.3, .75): box(p['rust'], (.1, .1, 1.3), (x, y, .65))
        box(p['rust'], (.12, 1.25, .1), (x, .22, 1.0))
    if lod == 0:  # valve wheel on the small pipe
        cyl(p['rust'], .05, .3, (0, .45, 1.42), 8); cyl(p['peel'], .18, .03, (0, .45, 1.58), 14)
        for a in range(3): beam_between(p['peel'], (0, .45, 1.58), (math.cos(a * 2.09) * .17, .45 + math.sin(a * 2.09) * .17, 1.58), .012, .012, sides=4)
    finish('pipe_run', lod, p, [((0, .22, 1.2), (6.0, .8, .4), 0), ((-2, .22, .65), (.2, 1.2, 1.3), 0), ((1.6, .22, .65), (.2, 1.2, 1.3), 0)])

def cable_reel(lod):
    """Wooden cable spool, 1.2 m flanges, lying on its side."""
    p = P(); s = [18, 10, 6][lod]
    for y in (-.4, .4): cyl(p['wwood'], .6, .06, (0, y, .6), s, (math.pi / 2, 0, 0))
    cyl(p['wwood'], .32, .8, (0, 0, .6), s, (math.pi / 2, 0, 0))
    if lod == 0: cyl(p['plastic'], .38, .5, (0, 0, .6), s, (math.pi / 2, 0, 0))  # remaining cable wraps
    finish('cable_reel', lod, p, [((0, 0, .6), (1.2, .9, 1.2), 0)])

def harbor_details(lod):
    """Small detail kit: mooring cleat, chain loop, tyre fender, jerrycan, plastic crate (one asset each)."""
    p = P(); box(p['rust'], (.36, .08, .05), (0, 0, .09)); box(p['rust'], (.08, .08, .07), (0, 0, .035))
    finish('cleat', lod, p, None)
    p = P(); cyl(p['plastic'], .38, .22, (0, 0, 0), [18, 10, 6][lod], (math.pi / 2, 0, 0))
    if lod < 2: cyl(p['plastic'], .2, .24, (0, 0, 0), [14, 8, 6][lod], (math.pi / 2, 0, 0))
    finish('tyre_fender', lod, p, None)
    p = P(); box(p['plastic'], (.34, .17, .45), (0, 0, .225), bevel=.02 if lod == 0 else 0)
    if lod < 2: box(p['plastic'], (.1, .04, .05), (.08, 0, .47))
    finish('jerrycan', lod, p, [((0, 0, .225), (.34, .17, .45), 0)])
    p = P(); box(p['plastic'], (.6, .4, .3), (0, 0, .15), bevel=.015 if lod == 0 else 0)
    if lod == 0:
        for x in (-.2, 0, .2): box(p['plastic'], (.03, .41, .2), (x, 0, .16))
    finish('plastic_crate_dark', lod, p, [((0, 0, .15), (.6, .4, .3), 0)])

# =====================================================================================================
# 2) INDUSTRIAL WAREHOUSE  18 x 12 m, eaves 6 m, ridge 7.4 m; roller door 4 x 4.5 m on the long side,
#    personnel door 1.0 x 2.1 m in a gable. Interior walkable (floor at z = 0.15).
# =====================================================================================================
W, D, EAVE, RIDGE = 18.0, 12.0, 6.0, 7.4
def warehouse_shell(lod):
    p = P(); bays = 3; bay = W / bays; holes = random.Random(9)
    # slab floor with saw-cut joints (separate tiles at LOD0 to read the joints) and a 1 m concrete plinth wall
    if lod == 0:
        for i in range(6):
            for j in range(4): box(p['floor'], (W / 6 - .012, D / 4 - .012, .3), (-W / 2 + (i + .5) * W / 6, -D / 2 + (j + .5) * D / 4, 0))
    else: box(p['floor'], (W, D, .3), (0, 0, 0))
    door_x0, door_x1 = -2.0, 2.0
    box(p['concrete'], (4.0, .25, 1.2), (0, -(D / 2 - .125), -.6))
    for side in (-1, 1):  # long walls plinth (front wall has the door gap)
        if side == -1:
            box(p['concrete'], (door_x0 + W / 2, .25, 2.2), ((-W / 2 + door_x0) / 2, side * (D / 2 - .125), -.1), bevel=.02 if lod == 0 else 0)
            box(p['concrete'], (W / 2 - door_x1, .25, 2.2), ((W / 2 + door_x1) / 2, side * (D / 2 - .125), -.1), bevel=.02 if lod == 0 else 0)
        else: box(p['concrete'], (W, .25, 2.2), (0, side * (D / 2 - .125), -.1), bevel=.02 if lod == 0 else 0)
    for side in (-1, 1):
        if side == 1: box(p['concrete'], (.25, D, 2.2), (side * (W / 2 - .125), 0, -.1))
        else:  # gable with personnel door gap 1.1 m at y in [-0.55, 0.55]... placed at y = 2.5
            box(p['concrete'], (.25, D / 2 + 1.95, 2.2), (side * (W / 2 - .125), (-D / 2 + 1.95) / 2, -.1))
            box(p['concrete'], (.25, D / 2 - 3.05, 2.2), (side * (W / 2 - .125), (D / 2 + 3.05) / 2, -.1))
    # steel portal frames (columns + rafters to the ridge) at every bay line, haunches, purlins and side rails
    for i in range(bays + 1):
        x = -W / 2 + i * bay
        for side in (-1, 1):
            ibeam(p['paint'], (x, side * (D / 2 - .3), 0), (x, side * (D / 2 - .3), EAVE), .4, lod)
            ibeam(p['paint'], (x, side * (D / 2 - .3), EAVE - .1), (x, 0, RIDGE - .1), .4, lod)
            if lod == 0: beam_between(p['paint'], (x, side * (D / 2 - .3), EAVE - 1.0), (x, side * (D / 2 - 1.5), EAVE + .1), .08, .08)
    nP = [7, 4, 0][lod]
    for k in range(nP):  # purlins
        t = (k + .5) / nP
        for side in (-1, 1):
            y = side * (D / 2 - .3) * (1 - t); z = EAVE + (RIDGE - EAVE) * t + .15
            box(p['galv'], (W, .08, .16), (0, y, z))
    if lod < 2:
        for z in (2.2, 4.2):
            for side in (-1, 1): box(p['galv'], (W, .1, .12), (0, side * (D / 2 - .12), z))
    # cladding: corrugated rusted sheets, double sided, 1 m wide panels so single ones can be bent / missing
    waves = [5, 0, 0][lod]; rows = [3, 1, 1][lod]
    def wall_panels(x0, x1, y, h0, h1, skip=lambda x: False, face=0):
        n = int(round(x1 - x0))
        for k in range(n):
            cx = x0 + k + .5
            if skip(cx): continue
            r = random.Random(int(cx * 13 + y * 7 + face))
            bend = (lambda a: (lambda x, z: a * max(0, z + .2) ** 2))(r.uniform(-.05, .05)) if lod == 0 else None
            tear = (lambda x, z: z > .9 and abs(x) < .3) if (lod == 0 and r.random() < .15) else None
            corrugated(p['sheet'], 1.02, h1 - h0, (cx, y, (h0 + h1) / 2), (0, 0, face), waves, rows, bend=bend, tear=tear)
    wall_panels(-W / 2, W / 2, -D / 2 + .02, 1.0, EAVE, skip=lambda x: door_x0 < x < door_x1)
    wall_panels(-W / 2, W / 2, D / 2 - .02, 1.0, EAVE, skip=lambda x: (lod == 0 and x in (-5.5, 6.5)))  # two missing panels (light)
    # door header panel above the roller door
    corrugated(p['sheet'], 4.0, EAVE - 5.0, (0, -D / 2 + .02, 5.5), (0, 0, 0), waves * 4 if waves else 0, 1)
    # gables (walls along Y), with the triangle up to the ridge, personnel door gap at y 1.95..3.05
    for side in (-1, 1):
        for k in range(int(D)):
            cy = -D / 2 + k + .5
            if side == -1 and 1.95 < cy < 3.05: lo = 2.1 + .15
            else: lo = 1.0
            top = EAVE + (RIDGE - EAVE) * (1 - abs(cy) / (D / 2))
            corrugated(p['sheet'], 1.02, top - lo, (side * (W / 2 - .02), cy, (lo + top) / 2), (0, 0, math.pi / 2), waves, rows)
    # roof: two slopes, panels 1 m wide along X, a few missing and some bent at LOD0
    slope = math.atan2(RIDGE - EAVE, D / 2); Lr = math.hypot(D / 2, RIDGE - EAVE) + .3
    for side in (-1, 1):
        for k in range(int(W)):
            cx = -W / 2 + k + .5
            if lod == 0 and holes.random() < .08: continue
            corrugated(p['sheet'], 1.02, Lr, (cx, side * D / 4, (EAVE + RIDGE) / 2 + .32), (side * (math.pi / 2 - slope), 0, 0), waves, [4, 1, 1][lod])
    if lod < 2: box(p['galv'], (W + .2, .5, .06), (0, 0, RIDGE + .36))  # ridge cap
    # roller door: steel frame, guide rails, drum housing and a half-open slatted shutter (to 2.6 m)
    for x in (door_x0, door_x1): ibeam(p['peel'], (x, -D / 2 + .1, 0), (x, -D / 2 + .1, 5.0), .25, lod)
    box(p['peel'], (4.4, .3, .3), (0, -D / 2 + .1, 5.0))
    cyl(p['peel'], .3, 4.2, (0, -D / 2 + .35, 4.75), [16, 10, 6][lod], (0, math.pi / 2, 0))
    slats = [16, 4, 1][lod]
    for k in range(slats):
        z = 2.6 + (k + .5) * (4.5 - 2.6) / slats
        box(p['peel'], (4.0, .05, (4.5 - 2.6) / slats - (.012 if slats > 1 else 0)), (0, -D / 2 + .16, z))
    # personnel door: frame, door leaf hanging open ~70 degrees, step
    dx = -W / 2 + .02; dy = 2.5
    for y in (dy - .55, dy + .55): box(p['paint'], (.3, .08, 2.25), (dx, y, 1.12))
    box(p['paint'], (.3, 1.18, .1), (dx, dy, 2.2))
    door = Matrix.Translation((dx - .02, dy - .5, 0)) @ Matrix.Rotation(-1.2, 4, 'Z')
    leaf = door @ Vector((0, .5, 1.05))
    box(p['peel'], (.05, 1.0, 2.05), leaf, (0, 0, -1.2))
    box(p['concrete'], (.6, 1.4, .2), (dx - .3, dy, .1))
    # window strip on the back wall: frames with a few broken panes (frames only, no glass)
    if lod < 2:
        for k in range(6):
            cx = -7.5 + k * 3
            box(p['paint'], (2.0, .1, .08), (cx, D / 2 - .05, 3.0)); box(p['paint'], (2.0, .1, .08), (cx, D / 2 - .05, 3.9))
            for x in (cx - 1, cx, cx + 1): box(p['paint'], (.06, .1, .9), (x, D / 2 - .05, 3.45))
    # collision: floor, plinths, wall planes (door/personnel gaps kept open), roof as one slab per side
    coll = [((0, 0, 0), (W, D, .3), 0),
            (((-W / 2 + door_x0) / 2, -D / 2 + .1, 3.0), (door_x0 + W / 2, .3, 6.0), 0), (((W / 2 + door_x1) / 2, -D / 2 + .1, 3.0), (W / 2 - door_x1, .3, 6.0), 0),
            ((0, -D / 2 + .1, 5.25), (4.0, .3, 1.5), 0), ((0, -D / 2 + .16, 3.55), (4.0, .1, 1.9), 0),
            ((0, D / 2 - .1, 3.0), (W, .3, 6.0), 0), ((W / 2 - .1, 0, 3.0), (.3, D, 6.0), 0),
            ((-W / 2 + .1, (-D / 2 + 1.95) / 2, 3.0), (.3, D / 2 + 1.95, 6.0), 0), ((-W / 2 + .1, (D / 2 + 3.05) / 2, 3.0), (.3, D / 2 - 3.05, 6.0), 0),
            ((-W / 2 + .1, 2.5, 4.15), (.3, 1.1, 3.7), 0)]
    finish('warehouse_shell', lod, p, coll)

def rack_bay(lod, loaded=True, seed=1):
    """Pallet racking bay: 2.7 m beams, 1.1 m deep frames, 3 levels to 4.2 m, timber decks, some pallets/crates."""
    r = random.Random(seed); p = P(); L, Dp = 2.7, 1.1
    for x in (-L / 2, L / 2):
        for y in (-Dp / 2, Dp / 2): box(p['peel'], (.09, .07, 4.4), (x, y, 2.2))
        if lod < 2:
            for k in range(5): beam_between(p['galv'], (x, -Dp / 2, .3 + k * .85), (x, Dp / 2, .75 + k * .85), .025, .025)
        box(p['rust'], (.16, .14, .01), (x, -Dp / 2, .005)); box(p['rust'], (.16, .14, .01), (x, Dp / 2, .005))
    for z in (1.4, 2.8, 4.2):
        for y in (-Dp / 2, Dp / 2): box(p['peel'], (L, .05, .12), (0, y, z))
        n = [6, 3, 1][lod]
        for k in range(n): box(p['wwood'], (L / n - (.02 if n > 1 else 0), Dp, .025), (-L / 2 + (k + .5) * L / n, 0, z + .07))
    if loaded and lod < 2:
        for z in (0, 1.48, 2.88):
            for x in (-.68, .68):
                if r.random() < .25: continue
                box(p['wwood'], (1.2, .8, .144), (x, 0, z + .07))
                kind = r.random(); h = r.uniform(.5, .95)
                if kind < .5: box(p['wwood'], (1.1, .75, h), (x, 0, z + .144 + h / 2), bevel=.01 if lod == 0 else 0)
                elif kind < .8:
                    for dx in (-.28, .28):
                        for dy in (-.18, .18): cyl(p['peel'], .27, .86, (x + dx, dy, z + .144 + .43), [12, 8][lod])
                else: box(p['plastic'], (1.0, .7, .6), (x, 0, z + .444))
    finish('rack_bay_loaded' if loaded else 'rack_bay', lod, p, [((0, 0, 2.2), (L + .1, Dp + .1, 4.4), 0)])

def shelf_unit(lod):
    """Steel workshop shelving 2.0 x 0.6 x 2.0 m, 5 levels, with boxes."""
    p = P(); r = random.Random(4)
    for x in (-1, 1):
        for y in (-.3, .3): box(p['galv'], (.04, .04, 2.0), (x, y, 1.0))
    for k in range(5):
        z = .1 + k * .45; box(p['galv'], (2.0, .6, .02), (0, 0, z))
        if lod < 2:
            xx = -.8
            while xx < .8:
                w = r.uniform(.25, .5); h = r.uniform(.15, .35)
                if r.random() < .75: box(p['wwood' if r.random() < .5 else 'plastic'], (w * .9, .45, h), (xx + w / 2, 0, z + .01 + h / 2))
                xx += w
    finish('shelf_unit', lod, p, [((0, 0, 1.0), (2.05, .65, 2.0), 0)])

def container(lod, seed=0, open_doors=False):
    """20 ft shipping container 6.06 x 2.44 x 2.59 m: corrugated walls, corner castings, doors with locking bars."""
    p = P(); r = random.Random(seed); Lc, Wc, Hc = 6.06, 2.44, 2.59
    waves = [14, 0, 0][lod]
    for side in (-1, 1):
        corrugated(p['paint'], Lc - .3, Hc - .3, (0, side * (Wc / 2 - .02), Hc / 2), (0, 0, 0), waves * 2, 2 if lod == 0 else 1, amp=.035)
    corrugated(p['paint'], Wc - .3, Hc - .3, (Lc / 2 - .02, 0, Hc / 2), (0, 0, math.pi / 2), waves // 2, 1, amp=.03)
    box(p['paint'], (Lc, Wc, .12), (0, 0, Hc - .06)); box(p['rust'], (Lc, Wc, .18), (0, 0, .09))
    for sx in (-1, 1):  # corner posts and castings
        for sy in (-1, 1):
            box(p['rust'], (.16, .16, Hc), (sx * (Lc / 2 - .08), sy * (Wc / 2 - .08), Hc / 2))
            if lod == 0:
                for z in (.06, Hc - .06): box(p['rust'], (.18, .18, .12), (sx * (Lc / 2 - .08), sy * (Wc / 2 - .08), z))
    ang = 1.9 if open_doors else 0
    for k, sy in enumerate((-1, 1)):
        hinge = Vector((-Lc / 2, sy * (Wc / 2 - .06), 0)); a = -sy * ang
        m = Matrix.Translation(hinge) @ Matrix.Rotation(a, 4, 'Z')
        c = m @ Vector((-.03, -sy * (Wc / 4 - .04), Hc / 2))
        box(p['paint'], (.05, Wc / 2 - .1, Hc - .3), c, (0, 0, a))
        if lod < 2:
            for t in (.3, .75):
                bp = m @ Vector((-.07, -sy * (Wc / 2 - .1) * t, Hc / 2))
                cyl(p['galv'], .022, Hc - .3, bp, 6)
    coll = [((0, 0, Hc / 2), (Lc, Wc, Hc), 0)] if not open_doors else [((.03, 0, Hc / 2), (Lc - .06, Wc, Hc), 0)]
    finish('container_open' if open_doors else 'container', lod, p, coll)

# =====================================================================================================
# 3) OVERGROWN SCRAPYARD: damaged structures, fence remains, broken parts, sheets, concrete, driftwood, debris
# =====================================================================================================
def bent_truss(lod, seed):
    """Collapsed lattice tower / gantry section: two chords bent by a kink, with diagonals, some missing."""
    r = random.Random(seed); p = P(); n = 6; L = 7.0; kink = r.uniform(.5, .9)
    def chord(t, y, z0):
        x = -L / 2 + t * L; k = max(0, t - kink) / (1 - kink)
        return Vector((x - k * k * 1.2, y + k * r.uniform(.3, .6), z0 + .2 - k * k * 1.4))
    for y in (-.5, .5):
        for z0 in (.25, 1.25):
            pts = [chord(i / n, y, z0) for i in range(n + 1)]
            for a, b in zip(pts, pts[1:]): ibeam(p['rust'], a, b, .16, lod) if lod < 2 else beam_between(p['rust'], a, b, .08, .08)
    if lod < 2:
        for i in range(n):
            if r.random() < .2: continue
            t0, t1 = i / n, (i + 1) / n
            for y in (-.5, .5): beam_between(p['rust'], chord(t0, y, .25), chord(t1, y, 1.25), .035, .035)
            beam_between(p['rust'], chord(t0, -.5, 1.25), chord(t0, .5, 1.25), .035, .035)
    finish(f'scrap_truss_{"a" if seed % 2 else "b"}', lod, p, [((0, 0, .8), (L, 1.4, 1.6), 0)])

def sheet_pile(lod, seed):
    """Leaning stack of bent, holed rusted sheets against a timber prop."""
    r = random.Random(seed); p = P(); waves = [6, 0, 0][lod]
    for k in range(4):
        a = r.uniform(.15, .55); bend = (lambda c: (lambda x, z: c * (z + .9) ** 2))(r.uniform(-.12, .12))
        holes = [(r.uniform(-.5, .5), r.uniform(-.5, .7)) for _ in range(3)]
        tear = (lambda hs: (lambda x, z: any(abs(x - hx) < .12 and abs(z - hz) < .12 for hx, hz in hs)))(holes) if lod == 0 else None
        corrugated(p['sheet'], 1.0, 2.2, (k * .35 - .5, -.2 + k * .06, 1.0 * math.cos(a)), (a, 0, r.uniform(-.15, .15)), waves, [6, 2, 1][lod], amp=.02, bend=bend if lod == 0 else None, tear=tear)
    beam_between(p['wwood'], (-.6, .9, 0), (.8, -.3, 1.4), .09, .09)
    finish(f'sheet_pile_{"a" if seed % 2 else "b"}', lod, p, [((.0, .1, .8), (1.9, 1.3, 1.6), 0)])

def fence(lod, broken, seed):
    """Welded-mesh security fence remains: 3 m panel between posts, 2 m high; broken variant torn and leaning."""
    r = random.Random(seed); p = P(); s = [6, 5, 4][lod]
    lean = .35 if broken else 0
    for x in (-1.5, 1.5): beam_between(p['galv'], (x, 0, -.3), (x + (lean * .2 if x > 0 else 0), lean * (x > 0), 2.1), .03, .03, sides=s)
    if lod < 2:
        step = [.2, .5][lod]
        nx = int(3 / step)
        for i in range(nx + 1):
            x = -1.5 + i * step
            if broken and 1.0 < i * step < 1.8: continue
            top = 2.0 - (r.uniform(.2, .9) if broken and i * step > 1.7 else 0)
            beam_between(p['galv'], (x, lean * (i / nx), .05), (x, lean * (i / nx), top), .006, .006, sides=3)
        for z in [.05 + k * step for k in range(int(1.95 / step) + 1)]:
            if broken and .6 < z < 1.1: continue
            beam_between(p['galv'], (-1.5, 0, z), (1.5, lean, z - (.15 if broken else 0)), .006, .006, sides=3)
    else:
        box(p['galv'], (3.0, .02, 1.95), (0, lean / 2, 1.02))
    for x in (-1.5, 1.5): box(p['concrete'], (.35, .35, .3), (x, 0, -.1))
    finish('fence_broken' if broken else 'fence_panel', lod, p, [((0, lean / 2, 1.0), (3.0, .2 + lean, 2.0), 0)])

def concrete_block(lod, seed):
    """Interlocking concrete block 1.6 x 0.8 x 0.8 m with chipped corners and lifting notch."""
    r = random.Random(seed); p = P()
    box(p['concrete'], (1.6, .8, .8), (0, 0, .4), bevel=[.04, .02, 0][lod])
    if lod < 2:
        for x in (-.4, .4): box(p['concrete'], (.38, .38, .12), (x, 0, .86), bevel=.02 if lod == 0 else 0)
    if lod == 0:
        bm = p['concrete']; bm.verts.ensure_lookup_table()
        for v in bm.verts:  # deterministic chipping: push corner verts inward
            c = v.co
            if abs(c.x) > .7 and abs(c.y) > .3 and c.z > .7 and r.random() < .6: v.co = c * .94 + Vector((0, 0, c.z * .06 - .03))
    finish(f'concrete_block_{"a" if seed % 2 else "b"}', lod, p, [((0, 0, .4), (1.6, .8, .8), 0)])

def concrete_pipe(lod):
    """Culvert ring 1.2 m inner diameter, 1.5 m long, lying on its side, cracked end."""
    p = P(); s = [24, 14, 8][lod]
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=s, radius1=.72, radius2=.72, depth=1.5)
    bmesh.ops.create_cone(bm, cap_ends=False, segments=s, radius1=.6, radius2=.6, depth=1.5)
    bmesh.ops.reverse_faces(bm, faces=bm.faces[s:])
    tmp = bmesh.new(); me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); tmp.from_mesh(me); bpy.data.meshes.remove(me)
    _add(p['concrete'], tmp, (0, 0, .72), (math.pi / 2, 0, 0))
    for y in (-.75, .75):  # end rings
        tmp = bmesh.new(); bmesh.ops.create_circle(tmp, cap_ends=False, segments=s, radius=.72)
        inner = bmesh.ops.create_circle(tmp, cap_ends=False, segments=s, radius=.6)['verts']
        outer = tmp.verts[:s]
        tmp.verts.ensure_lookup_table()
        for i in range(s): tmp.faces.new((tmp.verts[i], tmp.verts[(i + 1) % s], tmp.verts[s + (i + 1) % s], tmp.verts[s + i]))
        _add(p['concrete'], tmp, (0, y, .72), (math.pi / 2, 0, 0))
    finish('concrete_pipe', lod, p, [((0, 0, .72), (1.44, 1.5, 1.44), 0)])

def machine_part(lod, seed):
    """Broken industrial machinery: gearbox housing with flanges and shaft, or a pump with motor (two variants)."""
    r = random.Random(seed); p = P(); s = [16, 10, 6][lod]
    if seed % 2:
        box(p['peel'], (1.4, .9, .8), (0, 0, .45), (0, 0, .12), bevel=.04 if lod == 0 else 0)
        cyl(p['rust'], .12, 1.4, (.1, 0, .55), s, (0, math.pi / 2, .12))
        for x in (-.75, .75): cyl(p['peel'], .32, .1, (x * math.cos(.12), x * math.sin(.12), .55), s, (0, math.pi / 2, .12))
        box(p['rust'], (1.6, 1.1, .08), (0, 0, .04), (0, 0, .12))
        name = 'machine_gearbox'
    else:
        cyl(p['peel'], .35, 1.0, (-.4, 0, .45), s, (0, math.pi / 2, 0))
        if lod < 2:
            for k in range(8): box(p['peel'], (1.0, .02, .1), (-.4, 0, .45), (k * math.pi / 8, 0, 0))
        cyl(p['rust'], .42, .45, (.45, 0, .5), s, (math.pi / 2, 0, 0)); cyl(p['rust'], .12, .5, (.45, .45, .5), s, (math.pi / 2, 0, 0))
        box(p['rust'], (1.7, .8, .1), (0, 0, .05))
        name = 'machine_pump'
    finish(name, lod, p, [((0, 0, .45), (1.7, 1.1, .9), 0)])

def driftwood(lod, seed):
    """Sun-bleached driftwood log with snapped branches, lying on the ground."""
    r = random.Random(seed); p = P(); s = [9, 6, 4][lod]; L = r.uniform(3.2, 4.6)
    pts = [Vector((-L / 2 + L * t, math.sin(t * 3 + seed) * .15, .2 + math.sin(t * 2.4) * .05)) for t in [i / 5 for i in range(6)]]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        rr = .2 * (1 - i / 7)
        beam_between(p['wwood'], a, b, rr, rr, sides=s)
    cyl(p['wwood'], .26, .3, pts[0] + Vector((-.1, 0, .02)), s, (0, math.pi / 2, 0), r2=.2)  # root flare
    if lod < 2:
        for k in range(3):
            a = pts[1 + k]; d = Vector((r.uniform(-.4, .4), r.choice((-1, 1)) * r.uniform(.5, .9), r.uniform(.1, .5)))
            beam_between(p['wwood'], a, a + d, .05, .05, sides=max(4, s - 3))
    finish(f'driftwood_{"a" if seed % 2 else "b"}', lod, p, [((0, 0, .2), (L, .5, .4), 0)])

def debris(lod, seed):
    """Small rubble heap: concrete chunks, a rebar tangle, sheet scraps and bricks (for pile-ups and edges)."""
    r = random.Random(seed); p = P(); n = [22, 10, 5][lod]
    for k in range(n):
        a = r.uniform(0, 6.28); d = r.uniform(0, 1.1); s = r.uniform(.12, .38) * (1.3 - d * .5)
        slot = 'concrete' if r.random() < .7 else 'floor'
        box(p[slot], (s * r.uniform(.8, 1.6), s, s * r.uniform(.5, 1)), (math.cos(a) * d, math.sin(a) * d, s * .3 + max(0, .5 - d) * .4), (r.uniform(-.5, .5), r.uniform(-.5, .5), r.uniform(0, 3)))
    if lod < 2:
        for k in range(5 if lod == 0 else 2):
            a = Vector((r.uniform(-.6, .6), r.uniform(-.6, .6), .3)); b = a + Vector((r.uniform(-.8, .8), r.uniform(-.8, .8), r.uniform(-.2, .5)))
            beam_between(p['rust'], a, b, .012, .012, sides=4)
        for k in range(2): corrugated(p['sheet'], .7, .5, (r.uniform(-.8, .8), r.uniform(-.8, .8), .08), (r.uniform(1.3, 1.6), 0, r.uniform(0, 3)), 2 if lod == 0 else 0, 1)
    finish(f'debris_{"a" if seed % 2 else "b"}', lod, p, [((0, 0, .25), (2.2, 2.2, .5), 0)])

def scrap_frame(lod, seed):
    """Damaged steel frame: two columns, one buckled, a fallen beam and torn cladding still hanging."""
    r = random.Random(seed); p = P()
    ibeam(p['paint'], (-2.5, 0, 0), (-2.5, 0, 4.5), .3, lod)
    ibeam(p['paint'], (2.5, 0, 0), (2.7, .3, 2.2), .3, lod); ibeam(p['paint'], (2.7, .3, 2.2), (3.6, .9, 3.0), .3, lod)
    ibeam(p['paint'], (-2.5, 0, 4.3), (3.2, .5, .2), .28, lod)  # fallen rafter
    for x in (-2.5, 2.5): box(p['concrete'], (.6, .6, .5), (x, 0, .0))
    if lod < 2:
        for k in range(3):
            corrugated(p['sheet'], 1.0, 2.0 - k * .4, (-2.3 + k * 1.02, .2, 3.4 - k * .2), (.0, 0, 0), [5, 0][lod], [4, 1][lod],
                       bend=(lambda c: (lambda x, z: c * (z - 1) ** 2))(r.uniform(.1, .3)), tear=(lambda x, z: z < -.5 and x > .2) if lod == 0 else None)
    finish('scrap_frame', lod, p, [((-2.5, 0, 2.25), (.4, .4, 4.5), 0), ((2.8, .3, 1.5), (.6, .8, 3.0), 0), ((.35, .25, 2.2), (5.8, .4, .4), -.07)])

# =====================================================================================================
def export(path, report):
    for o in bpy.context.scene.objects: report[o.name] = sum(len(p.vertices) - 2 for p in o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_materials='PLACEHOLDER',
                              export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)

report = {}
reset()
for lod in range(3):
    dock_section(lod, 11); dock_section(lod, 12, broken=True); dock_platform(lod); dock_stairs(lod)
    railing(lod); railing(lod, broken=True); pallet(lod); cargo_crate(lod); drum(lod, 'drum_peel'); drum(lod, 'drum_rust')
    tank_horizontal(lod); tank_vertical(lod); pipe_run(lod); cable_reel(lod); harbor_details(lod)
export(os.path.join(out_dir, 'harbor.glb'), report)
reset()
for lod in range(3):
    warehouse_shell(lod); rack_bay(lod); rack_bay(lod, loaded=False); shelf_unit(lod); container(lod, 1); container(lod, 2, open_doors=True)
export(os.path.join(out_dir, 'warehouse.glb'), report)
reset()
for lod in range(3):
    bent_truss(lod, 1); bent_truss(lod, 2); sheet_pile(lod, 1); sheet_pile(lod, 2); fence(lod, False, 3); fence(lod, True, 4)
    concrete_block(lod, 1); concrete_block(lod, 2); concrete_pipe(lod); machine_part(lod, 1); machine_part(lod, 2)
    driftwood(lod, 1); driftwood(lod, 2); debris(lod, 1); debris(lod, 2); scrap_frame(lod, 7)
export(os.path.join(out_dir, 'scrapyard.glb'), report)
with open(os.path.join(out_dir, 'triangles.json'), 'w') as f: json.dump(report, f, indent=0, sort_keys=True)
with open(os.path.join(out_dir, 'collision.json'), 'w') as f: json.dump({'space': 'glTF asset space, metres, Y up; box centre c, half extents h, rotation yaw (radians) about Y', 'assets': COLL}, f, indent=1, sort_keys=True)
print('IND_ART_DONE ' + json.dumps({k: v for k, v in report.items()}))
