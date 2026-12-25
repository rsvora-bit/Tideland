# Tideland world art (v0.19): woods of world revision 9. Original, procedural, no external sources.
# blender -b --factory-startup -P tools/world-art/build_woods_v6.py -- <outDir>
# Adds alder, willow, dune pine, aspen and rowan in the manner of build_vegetation.py (same tubes, cards, slots, three detail levels
# and leaf atlas), whose helpers it runs from source; that script and its nine files stay as they are.
import sys, os, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); OUT_DIR = sys.argv[sys.argv.index('--') + 1]
SOURCE = open(os.path.join(HERE, 'build_vegetation.py')).read().split("os.makedirs(OUT, exist_ok=True)")[0]
sys.argv = sys.argv[:sys.argv.index('--') + 1] + [OUT_DIR, 'woods']; exec(compile(SOURCE, 'build_vegetation.py', 'exec'))

LEAF = [1., 1., 1.]; _emit = Tree.emit
def emit(s, name):
    """Leaf colour of the species, before the tree is written."""
    G = s.g.get('foliage')
    if G: G['c'] = [(c[0] * LEAF[0], c[1] * LEAF[1], c[2] * LEAF[2], c[3]) for c in G['c']]
    _emit(s, name)
Tree.emit = emit
def species(leaf, call):
    LEAF[:] = leaf; call(); LEAF[:] = (1., 1., 1.)
def like(kind, **change):
    """The broadleaf builder with another bark and habit; the leaf card stays that of `kind`."""
    def run(*a, **k):
        kept = dict(BL[kind]); BL[kind].update(change)
        try: broad(a[0], a[1], kind, *a[2:], **k)
        finally: BL[kind].clear(); BL[kind].update(kept)
    return run

def willow(name, seed, H, R, stems, limbs, rb, lean=0., la=0., curtain=1.):
    """Crack willow: short heavy trunks that fork low, ascending limbs and curtains of hanging shoots."""
    tint = (.82, .78, .70)
    for lod in range(3):
        r = random.Random(seed); T = Tree(); shoots = []; C = Vector((lean * H * .5 * math.cos(la), lean * H * .5 * math.sin(la), H * .62)); RAD = Vector((R, R, H * .46))
        for s in range(stems):
            a = la + s * TAU / stems + .3; fh = H * r.uniform(.20, .30); tp = trunk(fh, r, lean + (.35 if stems > 1 else 0), a, .10, 6); o = hdir(a) * (rb * 1.1 if stems > 1 else 0); tp = [p + o for p in tp]
            T.tube(tp, [rb * (1 - .28 * i / 6) for i in range(7)], [11, 7, 4][lod], 'bark', tint, .7, seed + s, sway=.05)
            for k in range(limbs):
                a2 = a + (k - (limbs - 1) / 2) * TAU / limbs / (1.5 if stems > 1 else 1) + r.uniform(-.3, .3); L = H * r.uniform(.46, .60)
                limb = path(tp[-1] - Z * r.uniform(0, .25), hdir(a2) * r.uniform(.45, .8) + Z * r.uniform(.9, 1.3), L, 5, r, .22, .14); T.tube(limb[::(1 if lod < 2 else 5)] if lod == 2 else limb, [rb * .56 * (1 - .74 * i / 5) for i in range(6)][::(1 if lod < 2 else 5)], [7, 4, 3][lod], 'bark', tint, sway=.15)
                shoots += [limb[-3:]] * 2
                for j in range(10):
                    q, d = at(limb, .30 + .70 * j / 9); a3 = a2 + (-1) ** j * r.uniform(.4, 1.3); b = path(q, d * .6 + hdir(a3) * .9 + Z * (.15 + .75 * j / 9), H * r.uniform(.14, .23) * (1 - .3 * j / 9), 3, r, .55, .12); shoots.append(b)
                    if lod < 2: T.tube(b[:3], [rb * .13, rb * .08, rb * .02], [4, 3][lod], 'bark', (.72, .74, .44), sway=.4)
        n = [int(600 * curtain), int(250 * curtain), int(84 * curtain)][lod]; r2 = random.Random(seed + 5); size = [1.0, 1.42, 2.25][lod]
        for i in range(n):
            q, d = at(shoots[i % len(shoots)], 1 - .7 * r2.random()); out = Vector((q.x - C.x, q.y - C.y, 0)); out = out.normalized() if out.length > .1 else hdir(r2.random() * TAU); low = q.z < H * .5
            hang = (i * 7) % 20 < 10; L = (1.55 if hang else 1.0) * r2.uniform(.72, 1.15) * (size if not hang else size ** .8); W = L * ([.50, .56, .70][lod] if hang else .85)
            if q.z - L < .7 and hang: L = max(.8, q.z - .7); W = min(W, L * .7)
            dd = (out * .32 + runit(r2) * .22 - Z) if hang else out * .7 + hdir(r2.random() * TAU) * .6 + Z * .35
            T.card(q + Z * L * .06, dd, out + runit(r2) * .75 + Z * .15, L, W, 'birch', C - Z * RAD.z * .3, r2.uniform(.86, 1.12) * (.9 if low else 1), [.26, .22, 0][lod], 0 if hang else .16)
        T.shade(C, RAD, .50); T.emit(f'{name}__lod{lod}')

def rowan_fruit(name, seed, H, R, fork, bunches):
    """Rowan crown with hanging fruit: the same card tinted orange-red at the rim of the crown."""
    base = Tree.emit
    def with_fruit(s, full):
        lod = int(full[-1]); r = random.Random(seed + 3); G = s.g['foliage']; n = 6 if lod < 2 else 4; mid = [sum((Vector(q) for q in G['v'][i:i + n]), Vector((0, 0, 0))) / n for i in range(0, len(G['v']), n)]; rim = [q for q in mid if math.hypot(q.x, q.y) > R * .5]
        for k in range([bunches, bunches // 2, bunches // 4][lod]):
            v = rim[int(r.random() * len(rim))]; w = [.30, .40, .62][lod]; out = Vector((v.x, v.y, .2)); s.card(v + Z * .05, -Z + out.normalized() * .25, out, w, w * .8, 'bilberry', Vector((0, 0, H * .5)), 1., .3, color=(1.95 / LEAF[0], .42 / LEAF[1], .16 / LEAF[2]))
        base(s, full)
    Tree.emit = with_fruit
    try: like('birch', slot='bark', tint=(1.18, 1.14, 1.08), spread=.8, up=.5, kink=.16, card=.86)(name, seed, H, R, fork, stems=2, dens=.72, rb=.10)
    finally: Tree.emit = base

def g_woods():
    alder = like('beech', slot='bark', tint=(.66, .63, .60), spread=.55, up=.40, kink=.15, card=1.0)
    species((.74, .88, .74), lambda: (alder('alder_a', 205, 13.2, 2.6, .16, stems=2, dens=1.05, rb=.19), alder('alder_b', 202, 9.4, 2.7, .12, stems=3, dens=.95, rb=.15)))
    species((1.00, 1.06, .92), lambda: (willow('willow_a', 211, 9.6, 4.8, 1, 7, .38, .10, .8), willow('willow_b', 212, 6.6, 3.9, 3, 3, .21, curtain=.95)))
    species((.92, .98, .95), lambda: (pine('pine_dune', 221, 6.4, 4.1, .50, lean=.46, la=0., flat=.95, nb=13, crook=.12, rb=.17, flag=.72), pine('pine_wind', 222, 9.8, 4.3, .55, lean=.24, la=0., flat=.85, nb=14, crook=.10, rb=.20, flag=.5)))
    aspen = like('birch', slot='birchbark', tint=(1.12, 1.18, 1.00), spread=.55, up=.40, kink=.10, card=.92)
    species((1.02, 1.10, .82), lambda: aspen('aspen_a', 236, 16.2, 2.7, .38, dens=1.05, rb=.21))
    species((.90, 1.02, .84), lambda: rowan_fruit('rowan_a', 241, 6.8, 2.3, .22, 34))

os.makedirs(OUT, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear(); g_woods()
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'woods.glb'), export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
json.dump(REPORT, open(os.path.join(OUT, 'woods.json'), 'w'), indent=1); print('WOODS', {k: (v['tris'], v['height'], v['radius']) for k, v in REPORT.items()}, os.path.getsize(os.path.join(OUT, 'woods.glb')), flush=True)
