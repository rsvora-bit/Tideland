# Tideland world art (v0.19): the eleven stations as things lying on the ground, packed for carrying. Original, procedural; no external sources.
# blender -b --factory-startup -P tools/world-art/build_kits_v5.py -- <outDir>     writes kits.glb and kits.json
# Nodes "<item id>__lod<k>__<slot>" like items.glb, ground = z 0, longest side .45-.75 m so a kit reads from a few metres. Each kit keeps the one part that names the station.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'build_props.py')).read(); exec(compile(src.split("for g in argv[1].split(',')")[0], 'build_props', 'exec'))
ROPE = (.80, .68, .46)
def rope(a, w, h, y, z=0, r=.008, k=1):  # around a bundle, in the XZ plane
    a.tube('canvas', [(-w / 2, y, z), (-w / 2, y, z + h), (w / 2, y, z + h), (w / 2, y, z), (-w / 2, y, z)], r, k=k, seg=6, tint=ROPE)
def ropex(a, d, h, x, z=0, r=.008, k=1): a.tube('canvas', [(x, -d / 2, z), (x, -d / 2, z + h), (x, d / 2, z + h), (x, d / 2, z), (x, -d / 2, z)], r, k=k, seg=6, tint=ROPE)
def handle(a, x, y, z, w=.14, axis='X'):
    d = (w / 2, 0) if axis == 'X' else (0, w / 2); a.tube('leather', [(x - d[0], y - d[1], z), (x - d[0] * .7, y - d[1] * .7, z + .04), (x + d[0] * .7, y + d[1] * .7, z + .04), (x + d[0], y + d[1], z)], .010, k=1, seg=6)
def kit_storage(a):  # small chest, iron corners, hasp
    w, d, h = .58, .36, .30; boards(a, 'planks', 4, h - .02, w, .022, (0, -d / 2, h / 2), False, tint=.95) if False else None
    for sy in (-1, 1): [a.box('planks', (w, .022, .068), (0, sy * d / 2, .04 + i * .073), tint=a.r.uniform(.8, 1.1), warp=.002) for i in range(3)]
    for sx in (-1, 1): [a.box('planks', (.022, d - .02, .068), (sx * (w / 2 - .012), 0, .04 + i * .073), tint=a.r.uniform(.8, 1.05), warp=.002) for i in range(3)]
    a.box('planks', (w - .02, d - .02, .02), (0, 0, .015), k=1); [a.box('planks', (w + .03, .096, .026), (0, -.146 + i * .098, h - .05), (0, 0, a.r.uniform(-.008, .008)), tint=a.r.uniform(.85, 1.15), warp=.002) for i in range(4)]
    for sx in (-1, 1): a.box('steel', (.035, d + .035, .008), (sx * .19, 0, h - .034), k=1, tint=.6, bev=.002); [a.box('steel', (.035, .008, .235), (sx * .19, sy * (d / 2 + .014), .135), k=1, tint=.6, bev=.002) for sy in (-1, 1)]; a.tube('canvas', [(sx * (w / 2 + .002), -.07, .20), (sx * (w / 2 + .03), -.05, .14), (sx * (w / 2 + .03), .05, .14), (sx * (w / 2 + .002), .07, .20)], .009, k=1, seg=6, tint=ROPE)
    a.box('steel', (.06, .014, .08), (0, -d / 2 - .016, .21), k=1, tint=.8); a.cyl('steel', .02, .014, (0, -d / 2 - .026, .19), 'Y', k=0, seg=10, tint=1.)
def kit_furnace(a):  # squat stone oven on a carrying frame, arched mouth and pipe stub
    for i in range(3):
        n = 7; r = .20 - i * .018
        for j in range(n):
            t = (j + (i % 2) * .5) / n * 2 * pi; front = math.cos(t + pi / 2) > .72 and i < 2
            if not front: a.blob('stone', (.17, .13, .125), (math.cos(t) * r, math.sin(t) * r, .10 + i * .105), (0, 0, t + pi / 2), sub=3, sq=.62, noi=.10, tint=a.r.uniform(.75, 1.05))
    a.cyl('stone', .16, .30, (0, 0, .19), seg=12, tint=.30); a.blob('stone', (.34, .34, .09), (0, 0, .38), sq=.55, noi=.08, tint=.9); a.cyl('steel', .055, .17, (.03, .05, .47), seg=14, tint=.55); a.cyl('steel', .064, .02, (.03, .05, .55), k=1, seg=14, tint=.7)
    a.box('steel', (.17, .02, .03), (0, -.215, .235), k=1, tint=.6); [a.box('steel', (.016, .02, .19), (-.06 + i * .04, -.205, .14), k=1, tint=.5) for i in range(4)]; a.box('glow', (.13, .012, .07), (0, -.166, .09), k=1, bev=0, tint=(1., .42, .12))
    for sy in (-1, 1): a.box('wood', (.66, .045, .045), (0, sy * .16, .022), tint=.8)
    for sx in (-1, 1): a.box('wood', (.045, .42, .03), (sx * .24, 0, .055), k=1, tint=.7)
def bench_kit(a, top, legs, tint, legtint):  # folded: top on edge-to-edge legs, tied
    a.box(top, (.70, .34, .035), (0, 0, .125), tint=tint) if top == 'steel' else [a.box(top, (.70, .082, .035), (0, -.127 + i * .085, .125), tint=tint * a.r.uniform(.8, 1.12), warp=.002) for i in range(4)]
    for sy in (-1, 1): a.box(legs, (.62, .05, .05), (.02 * sy, sy * .11, .026), (0, 0, .05 * sy), tint=legtint); a.box(legs, (.60, .045, .045), (-.02 * sy, sy * .045, .076), (0, 0, -.06 * sy), k=1, tint=legtint * .85)
    ropex(a, .37, .15, -.24); ropex(a, .37, .15, .24)
def kit_workbench1(a):  # plank top, hammer and saw tied on
    bench_kit(a, 'planks', 'wood', 1.0, .85); a.cyl('wood', .012, .30, (-.02, .05, .158), 'X', k=1, seg=8); a.box('steel', (.045, .11, .04), (.14, .05, .165), k=1, tint=.7)
    a.box('steel', (.30, .075, .004), (-.01, -.075, .150), (0, 0, .12), k=1, bev=0, tint=1.); a.box('wood', (.10, .085, .022), (-.20, -.098, .156), (0, 0, .12), k=1, tint=.8)
def kit_workbench2(a):  # steel legs, vice, tool roll
    bench_kit(a, 'planks', 'steel', .8, .7); a.box('steel', (.71, .02, .045), (0, -.18, .125), k=1, tint=.6); a.box('enamel', (.13, .12, .05), (.16, -.02, .168), tint=(.25, .36, .44)); a.box('enamel', (.15, .05, .08), (.16, .02, .225), tint=(.25, .36, .44)); a.box('enamel', (.15, .045, .08), (.16, -.075, .225), tint=(.28, .40, .48)); a.cyl('steel', .012, .18, (.16, -.14, .21), 'Y', k=1, seg=10, tint=.9); a.cyl('steel', .007, .14, (.16, -.21, .21), 'X', k=1, seg=8, tint=1.)
    a.cyl('canvas', .042, .27, (-.13, .02, .185), 'Y', seg=14, tint=(.36, .40, .28)); [a.cyl('leather', .044, .018, (-.13, y, .185), 'Y', k=1, seg=14) for y in (-.06, .10)]
def kit_workbench3(a):  # painted machine bench: steel top, small lathe, gauge
    bench_kit(a, 'steel', 'steel', .9, .6); G = (.24, .36, .28); a.box('enamel', (.52, .11, .05), (0, .02, .168), tint=G); a.box('enamel', (.13, .13, .14), (-.18, .02, .25), bev=.015, tint=G); a.cyl('steel', .042, .05, (-.09, .02, .26), 'X', seg=16, tint=1.); a.box('enamel', (.08, .09, .11), (.19, .02, .235), bev=.012, tint=G); a.cyl('steel', .013, .10, (.12, .02, .26), 'X', k=1, seg=10, r2=.004, tint=1.); a.cyl('steel', .010, .19, (.01, .02, .26), 'X', k=1, seg=10, tint=1.1); a.box('steel', (.07, .12, .04), (.02, .01, .205), k=1, tint=.7)
    a.cyl('steel', .034, .012, (.24, .02, .235), 'X', k=1, seg=14, tint=.9); a.cyl('hide', .026, .006, (-.18, -.049, .27), 'Y', k=1, seg=16, tint=1.5); a.box('poly', (.004, .004, .02), (-.18, -.053, .278), k=0, bev=0, tint=(.7, .1, .08))
def kit_bedroll(a):  # rolled mat, blanket end spiral, two straps
    a.cyl('canvas', .115, .58, (0, 0, .115), 'X', seg=22, tint=(.42, .46, .34)); a.cyl('canvas', .098, .60, (0, 0, .115), 'X', k=1, seg=20, tint=(.62, .36, .25)); a.cyl('canvas', .070, .612, (0, 0, .115), 'X', k=1, seg=18, tint=(.42, .46, .34)); a.cyl('canvas', .044, .622, (0, 0, .115), 'X', k=1, seg=14, tint=(.62, .36, .25)); a.cyl('canvas', .020, .630, (0, 0, .115), 'X', k=0, seg=10, tint=(.30, .32, .24))
    a.box('canvas', (.578, .10, .012), (0, -.10, .05), (.95, 0, 0), k=1, tint=(.38, .42, .31)); [(a.cyl('leather', .121, .030, (x, 0, .115), 'X', seg=22), a.box('steel', (.036, .008, .034), (x, -.121, .125), k=1, tint=1.)) for x in (-.18, .18)]; a.tube('leather', [(-.18, -.02, .235), (-.10, -.02, .285), (.10, -.02, .285), (.18, -.02, .235)], .011, k=1, seg=6)
def kit_generator(a):  # compact engine in a tube frame
    for sy in (-1, 1): a.tube('steel', [(-.25, sy * .16, .015), (-.25, sy * .16, .33), (-.21, sy * .16, .36), (.21, sy * .16, .36), (.25, sy * .16, .33), (.25, sy * .16, .015), (-.25, sy * .16, .015)], .013, seg=9, tint=.55)
    [a.tube('steel', [(x, -.16, z), (x, .16, z)], .012, k=1, seg=8, tint=.55) for x, z in ((-.25, .015), (.25, .015), (-.18, .36), (.18, .36))]; R = (.58, .19, .10); a.box('enamel', (.37, .24, .09), (0, 0, .31), bev=.03, tint=R); a.cyl('steel', .024, .025, (.10, 0, .367), k=1, seg=14, tint=.7); a.box('steel', (.17, .18, .17), (-.11, 0, .12), bev=.02, tint=.7); [a.box('steel', (.145, .20, .008), (-.11, 0, .20 + i * .015), k=0, bev=.002, tint=.9) for i in range(4)]
    a.cyl('enamel', .088, .19, (.10, 0, .13), 'X', seg=18, tint=R); a.cyl('steel', .092, .02, (.20, 0, .13), 'X', k=1, seg=18, tint=.7); a.cyl('steel', .085, .03, (-.21, 0, .14), 'X', k=1, seg=18, tint=.5); a.tube('rust', [(-.05, .10, .20), (.02, .14, .22), (.16, .14, .22)], .022, k=1, seg=10); a.box('steel', (.15, .02, .10), (.10, -.125, .215), k=1, tint=.6); a.box('glow', (.04, .004, .02), (.06, -.137, .235), k=1, bev=0, tint=(.4, .95, .6)); [a.cyl('plastic', .014, .01, (.10 + i * .035, -.138, .20), 'Y', k=0, seg=10) for i in range(2)]
def kit_powerSwitch(a):  # lever box with a coil of cable
    a.box('planks', (.36, .26, .022), (0, 0, .011), tint=.9); a.box('enamel', (.19, .24, .10), (-.07, 0, .072), bev=.012, tint=(.55, .56, .52)); a.box('enamel', (.17, .22, .012), (-.07, 0, .128), k=1, bev=.004, tint=(.68, .69, .64)); a.box('poly', (.10, .03, .003), (-.07, .08, .136), k=1, bev=0, tint=(.85, .62, .08)); a.box('steel', (.05, .09, .012), (-.07, -.01, .138), k=1, tint=.5)
    a.tube('steel', [(-.07, -.01, .14), (-.07, .04, .21)], .010, seg=8, tint=1.); a.cyl('enamel', .020, .05, (-.07, .05, .225), 'X', seg=12, tint=(.75, .12, .08)); [a.tube('plastic', [(.12 + math.cos(i / 14 * 2 * pi) * r, math.sin(i / 14 * 2 * pi) * r - .01, .032 + z) for i in range(15)], .010, k=2 if z == 0 else 1, seg=6, tint=.9) for r, z in ((.075, 0), (.080, .018), (.073, .036))]
    a.tube('plastic', [(.05, -.05, .06), (.02, -.06, .06)], .010, k=1, seg=6)
def kit_lamp(a):  # caged lantern beside its cut-down pole
    a.cyl('steel', .085, .03, (-.12, 0, .015), seg=16, tint=.6); a.cyl('steel', .06, .03, (-.12, 0, .045), k=1, seg=14, tint=.8); a.cyl('glass', .052, .15, (-.12, 0, .135), k=1, seg=14, r2=.046); a.cyl('glow', .024, .10, (-.12, 0, .12), seg=10, tint=(1, .82, .5)); [a.tube('steel', [(-.12 + math.cos(t) * .066, math.sin(t) * .066, .05), (-.12 + math.cos(t) * .066, math.sin(t) * .066, .21)], .005, k=1, seg=5) for t in [i / 6 * 2 * pi for i in range(6)]]
    a.tube('steel', [(-.12 + math.cos(i / 12 * 2 * pi) * .068, math.sin(i / 12 * 2 * pi) * .068, .13) for i in range(13)], .005, k=0, seg=5); a.cyl('steel', .080, .05, (-.12, 0, .235), seg=16, r2=.03, tint=.7); a.tube('steel', [(-.17, 0, .25), (-.15, 0, .31), (-.09, 0, .31), (-.07, 0, .25)], .006, k=1, seg=6)
    [a.cyl('steel', .017, .46, (.12 + i * .04, .01, .018 + (i % 2) * .028), 'Y', seg=10, tint=.75) for i in range(3)]; [a.cyl('canvas', .055, .02, (.16, y, .032), 'Y', k=1, seg=12, tint=ROPE) for y in (-.12, .14)]
def kit_homesteadCore(a):  # beacon head standing in its padded case
    T = (.62, .68, .60); a.box('enamel', (.46, .34, .17), (0, 0, .09), bev=.02, tint=T); a.box('steel', (.475, .355, .018), (0, 0, .165), k=1, tint=.6); [a.box('steel', (.03, .012, .05), (x, -.176, .15), k=1, tint=1.) for x in (-.14, .14)]; [a.box('plastic', (.05, .05, .02), (x, y, .008), k=0) for x in (-.19, .19) for y in (-.13, .13)]
    a.cyl('steel', .075, .05, (-.08, .02, .195), seg=16, tint=.7); a.cyl('glow', .050, .13, (-.08, .02, .275), seg=14, r2=.044, tint=(.35, .95, .72)); [a.tube('steel', [(-.08 + math.cos(t) * .064, .02 + math.sin(t) * .064, .21), (-.08 + math.cos(t) * .064, .02 + math.sin(t) * .064, .345)], .005, k=1, seg=5) for t in [i / 5 * 2 * pi for i in range(5)]]; a.cyl('steel', .076, .04, (-.08, .02, .36), seg=16, r2=.035, tint=.8)
    a.box('steel', (.18, .16, .012), (.13, .02, .235), (.6, 0, 0), tint=.45); a.box('glass', (.165, .145, .004), (.13, .017, .243), (.6, 0, 0), k=1, bev=0); a.box('steel', (.02, .02, .07), (.13, .05, .205), k=1); a.box('glow', (.07, .004, .025), (.02, -.173, .09), k=1, bev=0, tint=(.35, .9, .7)); a.box('poly', (.10, .003, .05), (-.12, -.172, .08), k=1, bev=0, tint=(.85, .50, .08))
def kit_campfire(a):  # tied firewood with tinder and a ring of small stones
    for i, (x, z) in enumerate(((-.075, .04), (0, .04), (.075, .04), (-.038, .105), (.038, .105), (0, .168))):
        r = .036 + a.r.uniform(-.004, .005); y = a.r.uniform(-.02, .02); a.cyl('bark', r, .46, (x, y, z), 'Y', seg=11, tint=a.r.uniform(.8, 1.15), r2=r * .92); [a.cyl('planks', r * .93, .004, (x, y + s * .231, z), 'Y', k=1, seg=11, tint=1.35) for s in (-1, 1)]
    [rope(a, .235, .205, y, .002, .009) for y in (-.11, .12)]; n = 7
    [a.blob('stone', (.11, .085, .075), (.21 + math.cos(i / n * 6.28) * .095, -.05 + math.sin(i / n * 6.28) * .095, .032), (0, 0, i), sub=3, sq=.4, noi=.2, tint=a.r.uniform(.6, .95)) for i in range(n)]; a.blob('canvas', (.12, .12, .06), (.21, -.05, .03), sq=.2, noi=.5, k=1, tint=(.62, .50, .26))
bpy.ops.wm.read_factory_settings(use_empty=True); REPORT.clear()
for i, name in enumerate(KITS):
    for lod in range(3): a = Asset(name, lod, 900 + i); globals()['kit_' + name](a); a.finish()
pack_colours(); f = os.path.join(OUT, 'kits.glb'); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
json.dump(REPORT, open(os.path.join(OUT, 'kits.json'), 'w'), indent=1); print('KITS', os.path.getsize(f), {k: (v['triangles'], v['slots'], v['max'][1]) for k, v in REPORT.items()})
