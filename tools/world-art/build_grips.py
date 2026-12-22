# Tideland v0.19: first-person grips for every item CP03 had no clips for. Same rig, poses solved here; CP03 files and fp_arms_v4.glb are only read.
# blender -b --factory-startup -P tools/world-art/build_grips.py -- <outDir> [--solve] [--preview=<dir>]
# Writes fp_grips_v4.glb (armature + clips `<set>_<clip>`, no mesh), held_v4.glb (items in the space of the socket that holds them) and fp_grips_v4-manifest.json.
# --solve recomputes tools/world-art/grip-poses.json from the targets below (seeded random search over both arms); otherwise the stored poses are used.
import bpy, bmesh, sys, os, math, random, json
from mathutils import Vector, Matrix, Quaternion, Euler
ARG = sys.argv[sys.argv.index('--') + 1:]; OUTDIR = os.path.abspath(ARG[0]); ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); V = Vector; SOLVE = '--solve' in ARG; PREVIEW = next((a.split('=')[1] for a in ARG if a.startswith('--preview=')), None)
POSES = os.path.join(ROOT, 'tools/world-art/grip-poses.json')

# ---- the CP03 generator supplies the rig, the finger wraps and the shared arcs; nothing of it is exported from here
path = os.path.join(ROOT, 'tools/viewmodel-prototype/build_fp_prototype.py'); src = open(path).read(); head, tail = src.split('arm_obj.animation_data_create()\n', 1); clip_loop = tail.split('apply_pose(IDLE)\n')[0]
P = {'__file__': path, '__name__': 'proto'}; exec(compile(head, path, 'exec'), P); rig, REST, sc = P['arm_obj'], P['REST'], bpy.context.scene
wrap, GRIP_R, GRIP_L, RELAXED_L, RELAXED_R = P['finger_grip_pose'], P['GRIP_R'], P['GRIP_L'], P['RELAXED_L'], P['RELAXED_R']
def sock(side, canonical): return REST[f'Grip{side}'].inverted() @ P['place'](side, V(canonical))
def sdir(side, d): return (REST[f'Grip{side}'].to_quaternion().inverted() @ P['direction'](side, d)).normalized()

# ---- forward kinematics without the dependency graph (the solver evaluates it many thousand times)
CH = {s: ['Root', f'UpperArm_{s}', f'Forearm_{s}', f'Hand_{s}', f'Grip{s}'] for s in 'RL'}; LOCAL = {}
for c in CH.values():
    for i, b in enumerate(c): LOCAL[b] = REST[b] if i == 0 else REST[c[i - 1]].inverted() @ REST[b]
RQ = {b: REST[b].to_quaternion() for b in LOCAL}
def rot(b, p=0, y=0, r=0): return (RQ[b].inverted() @ Euler((math.radians(p), math.radians(r), math.radians(y)), 'XYZ').to_quaternion() @ RQ[b]).to_matrix().to_4x4()
def fk(x, s):
    o = 3 if s == 'R' else 10; u, f, h, g = CH[s][1:]
    return LOCAL['Root'] @ Matrix.Translation(RQ['Root'].inverted() @ V(x[:3])) @ LOCAL[u] @ rot(u, x[o], x[o + 1]) @ LOCAL[f] @ rot(f, x[o + 2], 0, x[o + 3]) @ LOCAL[h] @ rot(h, x[o + 4], x[o + 6], x[o + 5]) @ LOCAL[g]
LIM = [.45, .45, .45] + [80, 80, 90, 110, 80, 110, 70] * 2; STEP = [.03, .03, .03] + [6, 6, 10, 12, 15, 15, 10] * 2
def solve(name, terms, sides='R', start=None, reg=8, iters=26000):
    """terms: ('at', side, socketPoint, cameraPoint, weight) | ('dir', side, socketAxis, cameraDirection, weight) | ('meet', L-point, R-point, weight) | ('par', L-axis, R-axis, weight)"""
    free = [0, 1, 2] + list(range(3, 10)) * ('R' in sides) + list(range(10, 17)) * ('L' in sides)
    def cost(x):
        M = {s: fk(x, s) for s in sides}; c = reg * sum(((x[i] - (start[i] if start else 0)) / LIM[i]) ** 2 for i in free)
        for t in terms:
            if t[0] == 'at': c += t[4] * 1e6 * (M[t[1]] @ V(t[2]) - V(t[3])).length_squared
            elif t[0] == 'dir': c += t[4] * 2e3 * (1 - (M[t[1]].to_3x3() @ V(t[2])).normalized().dot(V(t[3]).normalized()))
            elif t[0] == 'meet': c += t[3] * 1e6 * (M['L'] @ V(t[1]) - M['R'] @ V(t[2])).length_squared
            else: c += t[3] * 2e3 * (1 - (M['L'].to_3x3() @ V(t[1])).normalized().dot((M['R'].to_3x3() @ V(t[2])).normalized()))
        return c
    top = None
    for seed in ((3,) if start else (3, 11, 29)):
        r = random.Random(seed); best = list(start or [0.] * 17); bc = cost(best)
        for it in range(iters):
            k = max(.015, (1 - it / iters) ** 1.5); cand = list(best)
            for i in (free if r.random() < .4 else r.sample(free, 3)): cand[i] = min(LIM[i], max(-LIM[i], best[i] + r.gauss(0, STEP[i] * k)))
            c = cost(cand)
            if c < bc: best, bc = cand, c
        if top is None or bc < top[0]: top = (bc, best)
    bc, x = top; M = {s: fk(x, s) for s in sides}; rep = []
    for t in terms: rep.append(f"{t[0]}{t[1] if t[0] in ('at', 'dir') else ''}=" + (f'{(M[t[1]] @ V(t[2]) - V(t[3])).length * 1000:.0f}mm' if t[0] == 'at' else f"{math.degrees((M[t[1]].to_3x3() @ V(t[2])).angle(V(t[3]))):.0f}deg" if t[0] == 'dir' else f"{(M['L'] @ V(t[1]) - M['R'] @ V(t[2])).length * 1000:.0f}mm" if t[0] == 'meet' else f"{math.degrees((M['L'].to_3x3() @ V(t[1])).angle(M['R'].to_3x3() @ V(t[2]))):.0f}deg"))
    print('SOLVE', name, round(bc, 1), *rep, flush=True); return [round(v, 4) if i < 3 else round(v, 1) for i, v in enumerate(x)]
def cam(px, py, depth): t = math.tan(math.radians(25)); return V(((px / 640 - 1) * depth * t * 16 / 9, depth, (1 - py / 360) * depth * t))  # pixel at FOV 50, 1280x720

# ---- what is held where (socket space)
Y, Z = V((0, 1, 0)), V((0, 0, 1)); B, U, O = P['REV_B'], P['REV_U'], P['REV_O']  # shotgun: bore, up and rear of the frame follow the approved revolver grip
CUP, FORE, FLAT = (-.092, .066), (-.052, .076), (-.30, .05)                          # finger wrap centres: open palm, fore-end, almost flat hand
CUP_R, FORE_L, FLAT_R, FLAT_L, TIGHT_R = wrap('R', CUP, .45), wrap('L', FORE, .75), wrap('R', FLAT, .3), wrap('L', FLAT, .3), wrap('R', (-.020, .088), 1.12); OPEN_R = {k: v * .45 for k, v in RELAXED_R.items()}
FORE_AT = O + B * .205 - U * .006; ROLL = .34; W = .30                                # fore-end centre under the barrels; distance of the plan's rollers; width of a carried load
PALM = {s: sock(s, (-.020, .055, 0)) for s in 'RL'}; IN = {s: sdir(s, (-1, 0, 0)) for s in 'RL'}; FING = {s: sdir(s, (0, 1, 0)) for s in 'RL'}
MAUL_L, MAUL_HEAD = V((0, -.24, 0)), V((0, .46, 0)); CARRY_AT = V((0, .52, -.200))
T = {}
def maul(rf, d, z): d = V(d).normalized(); return [('at', 'R', (0, 0, 0), rf, 1), ('dir', 'R', Y, d, 1.5), ('dir', 'R', Z, z, .3), ('meet', (0, 0, 0), MAUL_L, 1.5), ('par', Y, Y, 1.5)]
T['maul_idle'] = maul((.170, .56, -.120), (.36, .66, .66), (-.5, .75, -.4)); T['maul_windup'] = maul((.20, .47, .085), (.40, -.12, .91), (0, 1, .1)); T['maul_contact'] = maul((.125, .53, -.200), (-.27, .93, .25), (0, .25, -.97))
def gun(rf, bore, left=True): return [('at', 'R', (0, 0, 0), rf, 1), ('dir', 'R', B, bore, 8), ('dir', 'R', U, (0, -.05, 1), .6)] + ([('meet', sock('L', (FORE[0] - .008, FORE[1] - .001, 0)), FORE_AT, 1.5), ('par', Y, B, .35)] if left else [])
T['shotgun_idle'] = gun((.165, .45, -.170), (-.07, .99, .06)); T['shotgun_kick'] = gun((.160, .405, -.150), (-.05, .95, .27)); T['shotgun_tilt'] = gun((.150, .43, -.135), (-.42, .84, .34))
T['shotgun_load'] = [('at', 'R', (0, 0, 0), (.150, .43, -.140), 1), ('dir', 'R', B, (-.42, .84, .34), 2), ('dir', 'R', U, (0, -.05, 1), .6), ('meet', sock('L', (-.03, .165, .015)), O + B * .070 + U * .030, 1), ('dir', 'L', FING['L'], (.80, .45, .40), 1), ('dir', 'L', IN['L'], (.35, .1, -.9), .4)]
T['shotgun_fetch'] = [('at', 'R', (0, 0, 0), (.150, .43, -.140), 1), ('dir', 'R', B, (-.42, .84, .34), 2), ('dir', 'R', U, (0, -.05, 1), .6), ('at', 'L', (0, 0, 0), (-.10, .36, -.34), 1)]
def pair(r, l, yr, fr): m = lambda d: (-d[0], d[1], d[2]); return [('at', 'R', (0, 0, 0), r, 1), ('at', 'L', (0, 0, 0), l, 1), ('dir', 'R', Y, yr, .6), ('dir', 'L', Y, m(yr), .6), ('dir', 'R', FING['R'], fr, .5), ('dir', 'L', FING['L'], m(fr), .5)]
T['empty_idle'] = pair(cam(985, 655, .52), cam(295, 655, .52), (-.55, .25, .80), (-.35, .90, -.10))
T['empty_reach'] = [('at', 'R', (0, 0, 0), cam(760, 500, .66), 1), ('dir', 'R', Y, (-.45, .1, .88), .6), ('dir', 'R', FING['R'], (-.30, .95, -.05), .6), ('at', 'L', (0, 0, 0), cam(280, 690, .50), 1), ('dir', 'L', Y, (.55, .25, .80), .6)]
T['plan_idle'] = [('at', s, (0, 0, 0), (g * ROLL / 2, .47, -.160), 1.5) for s, g in (('R', 1), ('L', -1))] + [('dir', s, Y, (0, .42, .90), 2) for s in 'RL']
def flat(s, g): return [('at', s, PALM[s], CARRY_AT + V((g * W / 2, 0, 0)), 1.5), ('dir', s, IN[s], (-g, 0, .12), 1.5), ('dir', s, FING[s], (0, .90, -.25), .6)]
T['carry_idle'] = flat('R', 1) + flat('L', -1)
def cup(at, palm, fing): return [('at', 'R', PALM['R'], at, 1), ('dir', 'R', IN['R'], palm, 1.2), ('dir', 'R', FING['R'], fing, .8)]
T['hold_idle'] = cup(cam(925, 590, .47), (-.30, -.38, .87), (-.45, .85, .22)); T['hold_use'] = cup(cam(735, 610, .34), (-.10, -.80, .58), (-.80, .45, .35)); 
RC = sock('R', (*P['ROCK_GRIP_CENTRE'], 0))
def can(at, up, side): return [('at', 'R', RC, at, 1), ('dir', 'R', Y, up, 1.2), ('dir', 'R', IN['R'], side, .5)]
T['canteen_idle'] = can(cam(900, 560, .50), (-.12, .15, .97), (-.75, .6, .1)); T['canteen_use'] = can(cam(735, 520, .34), (-.10, -.80, .58), (-.95, .1, 0))
def arrow(at, d): return [('at', 'R', (0, 0, 0), at, 1), ('dir', 'R', Y, d, 1.5)]
T['arrow_idle'] = arrow(cam(940, 610, .50), (-.38, .55, .74)); T['arrow_jab'] = arrow(cam(830, 560, .66), (-.35, .92, .10))
if SOLVE:
    old = json.load(open(POSES)) if os.path.exists(POSES) else {}; only = next((a.split('=')[1].split(',') for a in ARG if a.startswith('--only=')), None); X = dict(old)
    for n, t in T.items():
        if only and n.split('_')[0] not in only: continue
        base = n.split('_')[0] + '_idle'; sides = 'RL' if any(q[0] in ('meet', 'par') or q[1] == 'L' for q in t) else 'R'; X[n] = solve(n, t, sides, X[base] if n != base else None, 8 if n == base else 12)
    json.dump(X, open(POSES, 'w'), indent=1)
X = json.load(open(POSES))

# ---- key poses and clips (60 fps; every timing fits the cooldown the game already uses for that item)
def pose(n, gr, gl=None):
    x = X[n]; two = gl is not None; return P['rig_pose'](tuple(x[:3]), ((x[3], x[4]), (x[5], x[6]), (x[7], x[8], x[9])), ((x[10], x[11]), (x[12], x[13]), (x[14], x[15], x[16])) if two else None, gr, gl)
def move(p, dx=0, dy=0, dz=0): l = p.get('Root', {}).get('loc', (0, 0, 0)); return {**p, 'Root': {'loc': (l[0] + dx, l[1] + dy, l[2] + dz)}}
def std(name, idle, low, swing, contact, after, times, hold=None):
    e, w, s, i, r = times; C = {f'{name}_idle': (120, [(0, idle), (60, move(idle, dz=.004)), (120, idle)], True, None), f'{name}_equip': (e, [(0, low, 'EASE_OUT'), (e, idle)], False, None), f'{name}_swing': (s, ([(0, idle), (w, swing, 'EASE_IN_OUT')] if swing else [(0, idle)]) + [(s, contact)], False, s),
        f'{name}_impact': (i, [(0, contact, 'EASE_OUT'), (max(2, i // 3), after[0]), (i, after[1])], False, None), f'{name}_recovery': (r, [(0, after[1]), (r, idle)], False, None)}
    if hold: C[f'{name}_hold'] = (60, hold, False, None)
    return C
CL = {}
CL.update(std('cleaver', P['IDLE'], P['LOWERED'], P['WINDUP'], P['CONTACT'], (P['REBOUND'], P['SETTLE']), (18, 7, 15, 6, 18)))
mi, mw, mc = (pose(f'maul_{k}', GRIP_R, GRIP_L) for k in ('idle', 'windup', 'contact')); CL.update(std('maul', mi, move(mi, .03, -.05, -.26), mw, mc, (move(mc, 0, -.02, .035), move(mc, 0, -.008, .008)), (24, 13, 25, 8, 23)))
TR = P['TRIGGER_R']; gi, gk, gt, gf, gl = pose('shotgun_idle', TR, FORE_L), pose('shotgun_kick', TR, FORE_L), pose('shotgun_tilt', TR, FORE_L), pose('shotgun_fetch', TR, RELAXED_L), pose('shotgun_load', TR, RELAXED_L)
CL.update(std('shotgun', gi, move(gi, .03, -.06, -.24), None, gi, (gk, move(gi, 0, -.012, -.004)), (22, 0, 2, 12, 18), [(0, gi), (9, gt), (18, gf), (27, gl), (33, gf), (41, gl), (48, gt), (60, gi)]))
ei, er, eg = pose('empty_idle', RELAXED_R, RELAXED_L), pose('empty_reach', OPEN_R, RELAXED_L), pose('empty_reach', wrap('R', (-.045, .078)), RELAXED_L); CL.update(std('empty', ei, move(ei, dy=-.04, dz=-.18), er, eg, (move(eg, 0, -.05, -.01), move(eg, .02, -.09, -.02)), (14, 8, 11, 5, 14)))
pi_ = pose('plan_idle', GRIP_R, GRIP_L); CL.update(std('plan', pi_, move(pi_, dy=-.05, dz=-.26), None, move(pi_, dy=.035, dz=-.022), (move(pi_, dy=.030, dz=-.018), move(pi_, dy=.018, dz=-.010)), (18, 0, 5, 4, 9)))
ci = pose('carry_idle', FLAT_R, FLAT_L); CL.update(std('carry', ci, move(ci, dy=-.05, dz=-.26), None, move(ci, dy=.07, dz=.025), (move(ci, dy=.06, dz=.018), move(ci, dy=.03, dz=.006)), (18, 0, 9, 5, 15)))
hi, hu = pose('hold_idle', CUP_R), pose('hold_use', CUP_R); CL.update(std('hold', hi, move(hi, .02, -.05, -.22), None, hu, (move(hu, 0, -.012, .010), move(hu, 0, 0, -.004)), (16, 0, 15, 9, 16)))
ROCK = P['ROCK_GRIP_R']; qi, qu = pose('canteen_idle', ROCK), pose('canteen_use', ROCK); CL.update(std('canteen', qi, move(qi, .02, -.05, -.24), None, qu, (move(qu, 0, -.006, .008), qu), (16, 0, 15, 9, 16)))
ai, aj = pose('arrow_idle', TIGHT_R), pose('arrow_jab', TIGHT_R); CL.update(std('arrow', ai, move(ai, .02, -.05, -.22), move(ai, .01, -.05, .01), aj, (move(aj, dy=-.03), move(aj, dy=-.02)), (16, 5, 10, 5, 14)))
P['CLIPS'] = CL; exec(compile('arm_obj.animation_data_create()\n' + clip_loop, path, 'exec'), P)

# ---- held items
def world(p, side='R'): P['apply_pose'](p); bpy.context.view_layer.update(); return rig.matrix_world @ rig.pose.bones[f'Grip{side}'].matrix
AX = lambda x, y, z: Matrix((V(x), V(y), V(z))).transposed().to_4x4()
A = {'__file__': os.path.join(ROOT, 'tools/world-art/build_props.py'), '__name__': 'props'}; av = sys.argv; sys.argv = ['x', '--', OUTDIR, 'none']; exec(compile(open(A['__file__']).read().split('def group(g):')[0], A['__file__'], 'exec'), A); sys.argv = av; Asset = A['Asset']
keep = set(bpy.data.objects); HELD = {}; REP = {}
def adopt(item, objs, M, pivots=None):
    for o in objs:
        n = o.name.split('.')[0].split('__'); slot, part = n[2], n[3] if len(n) > 3 else ''; pv = V((pivots or {}).get(part, (0, 0, 0))); o.parent = None; o.data.transform(Matrix.Translation(-(M @ pv)) @ M @ o.matrix_world if part else M @ o.matrix_world); o.matrix_world = Matrix.Translation(M @ pv) if part else Matrix(); o.name = o.data.name = f'{item}__{slot}' + (f'__{part}' if part else ''); HELD.setdefault(item, []).append(o)
    REP[item] = {'triangles': sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in HELD[item])}
def make(item, fn, M, pivots=None): before = set(bpy.data.objects); a = Asset(item, 0, 900 + len(HELD)); fn(a); a.finish(); adopt(item, [o for o in bpy.data.objects if o not in before], M, pivots)
def m_maul(a):  # 0.83 m sledge; the haft is slimmer than the dropped model so the gloves close around it
    L = [(-.41 + .85 * i / 8, .003 * math.sin(i * 1.3), .002 * math.sin(i * 2)) for i in range(9)]; a.tube('wood', L, .0165, seg=12, tint=.95); [a.cyl('leather', .0175, .013, (x + i * .014, 0, 0), 'X', k=0, seg=12, tint=1. + .2 * (i % 2)) for x in (-.32, -.075) for i in range(11)]
    a.box('steel', (.10, .20, .10), (.46, 0, 0), bev=.012, tint=.62); [a.box('steel', (.088, .028, .088), (.46, s * .108, 0), bev=.010, tint=1.05) for s in (-1, 1)]; [a.box('rust', (.106, .014, .106), (.46, s * .055, 0), bev=.003) for s in (-1, 1)]; [a.cyl('steel', .022, .016, (x, 0, 0), 'X', seg=14, tint=.6) for x in (.31, .39)]; a.box('steel', (.012, .03, .008), (.512, 0, 0), bev=.002, tint=1.2)
def m_gun(a):  # x = bore, z = up, origin at the rear of the frame like the revolver; the barrels tip on the hinge
    a.box('steel', (.105, .046, .050), (.012, 0, -.006), bev=.007, tint=.62); a.box('rust', (.060, .0475, .026), (.010, 0, -.010), bev=.003, tint=.9); a.bolts([(x, s * .0245, z) for s in (-1, 1) for x, z in ((-.022, .006), (.044, -.018), (.044, .008))], .0045, 'Y', tint=1.1)
    a.box('steel', (.016, .012, .010), (-.030, 0, .024), (0, -.5, 0), bev=.002, tint=.9)  # top lever
    [a.box('steel', (.010, .007, .022), (-.044, s * .012, .022), (0, -.45, 0), bev=.002, tint=.8) for s in (-1, 1)]  # hammers
    a.tube('wood', [(-.030, 0, .004), (-.090, 0, .002), (-.150, 0, -.014)], .0155, seg=12, tint=.8); a.box('rust', (.012, .044, .062), (-.166, 0, -.020), (0, .25, 0), bev=.005); a.cyl('leather', .0175, .055, (-.112, 0, -.004), rot=(0, math.pi / 2 - .22, 0), seg=12, tint=1.05)
    a.tube('steel', [(.018, 0, -.030), (.022, 0, -.052), (.002, 0, -.062), (-.020, 0, -.052)], .0032, seg=6, tint=.7); a.box('steel', (.005, .006, .022), (.002, 0, -.042), (0, .3, 0), bev=.001, tint=1.2)
    [a.cyl('steel', .0125, .43, (.285, s * .0135, .012), 'X', seg=16, tint=.70, part='barrel') for s in (-1, 1)]; [a.cyl('steel', .0140, .012, (.494, s * .0135, .012), 'X', seg=16, tint=1.1, part='barrel') for s in (-1, 1)]; [a.cyl('poly', .0092, .003, (.5005, s * .0135, .012), 'X', seg=14, tint=.04, part='barrel') for s in (-1, 1)]
    a.box('steel', (.40, .006, .006), (.29, 0, .024), bev=.001, tint=.9, part='barrel'); a.cyl('steel', .0028, .008, (.492, 0, .030), seg=8, tint=(1.6, 1.2, .6), part='barrel'); [a.box('rust', (.014, .058, .034), (x, 0, .010), bev=.004, part='barrel') for x in (.365,)]
    a.box('wood', (.165, .042, .028), (.235, 0, -.018), bev=.010, tint=.85, part='barrel'); [a.box('wood', (.006, .0435, .016), (.18 + i * .022, 0, -.020), bev=.001, tint=.5, part='barrel') for i in range(6)]
    [a.cyl('steel', .0106, .005, (.0685, s * .0135, .012), 'X', seg=14, tint=(1.9, 1.35, .55), part='barrel') for s in (-1, 1)]; [a.cyl('paint', .0098, .010, (.066, s * .0135, .012), 'X', seg=14, tint=(4, .35, .3), part='shell') for s in (-1, 1)]
def m_gunstock(a):  # pistol grip along the socket's handle axis
    a.tube('wood', [(0, -.052, 0), (0, .050, -.002)], .0165, seg=12, tint=.8); a.cyl('steel', .0185, .008, (0, -.056, 0), 'Y', seg=12, tint=.7); [a.cyl('leather', .0178, .010, (0, -.034 + i * .0125, 0), 'Y', k=0, seg=12, tint=.95 + .2 * (i % 2)) for i in range(5)]
def m_plan(a):  # open sheet between two rollers (x across, y along the rollers)
    for s in (-1, 1): a.cyl('wood', .0145, .30, (s * ROLL / 2, -.03, 0), 'Y', seg=14, tint=.9); [a.cyl('leather', .0170, .012, (s * ROLL / 2, y, 0), 'Y', seg=14) for y in (-.186, .126)]; a.cyl('canvas', .0162, .225, (s * ROLL / 2, -.03, 0), 'Y', seg=14, tint=(.28, .42, .62))
    n = 12; g = bmesh.new(); z = lambda u: -.004 - .016 * math.sin(math.pi * u); q = [[g.verts.new((-ROLL / 2 + ROLL * i / n, -.1425 + .225 * j, z(i / n))) for j in (0, 1)] for i in range(n + 1)]; [g.faces.new((q[i][0], q[i + 1][0], q[i + 1][1], q[i][1])) for i in range(n)]; a._put('canvas', g, Matrix(), (.30, .46, .68), '')
    def line(x, y, w, h):
        k = max(1, int(w / .02))
        for i in range(k): xx = x + w * (i + .5) / k; a.box('hide', (w / k * 1.02, h, .0008), (xx, y, z((xx + ROLL / 2) / ROLL) + .0012), bev=0, tint=1.05)
    for x, y, w, h in ((-.09, .050, .18, .002), (-.09, -.060, .18, .002), (-.09, -.005, .11, .002), (-.09, -.005, .002, .11), (.088, -.005, .002, .11), (.02, .022, .002, .056), (-.12, -.090, .10, .002), (-.12, -.102, .07, .002), (.05, -.096, .07, .002), (.05, -.112, .07, .002), (.05, -.104, .002, .016), (.118, -.104, .002, .016), (-.09, .066, .18, .0012), (-.09, .066, .0015, .008), (.088, .066, .0015, .008)): line(x, y, w, h)
make('quarryMaul', m_maul, AX(Y, Z, V((1, 0, 0)))); GUN = Matrix.Translation(O) @ AX(B, U.cross(B), U); HINGE = V((.050, 0, -.016))
make('fieldShotgun', m_gun, GUN, {'barrel': HINGE, 'shell': HINGE}); make('fieldShotgun', m_gunstock, Matrix())
by = {}; [by.setdefault(o.name.split('.')[0], []).append(o) for o in HELD['fieldShotgun']]
for a_, b_ in [v for v in by.values() if len(v) == 2]:  # one mesh per slot
    bpy.ops.object.select_all(action='DESELECT'); a_.select_set(True); b_.select_set(True); bpy.context.view_layer.objects.active = a_; HELD['fieldShotgun'].remove(b_); bpy.ops.object.join(); a_.name = a_.data.name = a_.name.split('.')[0]
make('plan', m_plan, world(pi_).inverted() @ Matrix.Translation((world(pi_).translation + world(pi_, 'L').translation) / 2) @ AX((1, 0, 0), (0, .423, .906), (0, -.906, .423)))
before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets-qa/env-art/models-v4/items.glb')); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets-qa/env-art/models-v4/stations.glb')); lib = {}
for o in list(bpy.data.objects):
    if o in before: continue
    n = o.name.split('__')
    if o.type == 'MESH' and n[1] == 'lod0': lib.setdefault(n[0], []).append(o)
    else: bpy.data.objects.remove(o)
for m in bpy.data.materials: m.name = m.name.split('.')[0] if m.name.split('.')[0] not in bpy.data.materials else m.name
def size(item): p = [o.matrix_world @ v.co for o in lib[item] for v in o.data.vertices]; return [V([f(q[i] for q in p) for i in range(3)]) for f in (min, max)]
adopt('docksideCleaver', lib['docksideCleaver'], AX((0, 1, 0), (0, 0, -1), (-1, 0, 0)) @ Matrix.Translation((.115, -.004, -.016)))
HI, CI, QI = world(hi), world(ci), world(qi); CENTRE = (world(ci) @ PALM['R'] + world(ci, 'L') @ PALM['L']) / 2
N, F = IN['R'], (FING['R'] - IN['R'] * FING['R'].dot(IN['R'])).normalized(); S = F.cross(N)
for it, (k, turn) in {'berries': (1, 0), 'bandage': (1, .5), 'rawMeat': (.70, 1.2), 'cookedMeat': (.70, 1.2), 'relayAccessCard': (1.15, .9), 'sulfurOre': (.62, .3), 'hqMetalOre': (.62, .8), 'homesteadCore': (.22 / (size('homesteadCore')[1].z - size('homesteadCore')[0].z), 1.6)}.items():  # lies in the open palm, item up = palm normal
    lo, hi_ = size(it); c = (lo + hi_) / 2; adopt(it, lib[it], Matrix.Translation(sock('R', (-.034 - (.010 if 'Meat' in it else 0), .062, 0))) @ AX(S, F, N) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((-c.x, -c.y, -lo.z)))
lo, hi_ = size('canteen'); adopt('canteen', lib['canteen'], Matrix.Translation(sock('R', (-.071, .078, 0))) @ AX(F, V((0, 1, 0)).cross(F), Y) @ Matrix.Scale(.80, 4) @ Matrix.Diagonal((.62, 1, 1, 1)) @ Matrix.Translation((0, 0, -.098)))
adopt('arrow', lib['arrow'], Matrix.Translation(sock('R', (-.020, .088, 0))) @ AX(Y, Z, V((1, 0, 0))) @ Matrix.Translation((.10, 0, -.012)))
for it, tilt in {'traumaKit': .15, 'shirt': .55, 'pants': .55, 'boots': .25, 'salvageVest': .55, 'yardPlate': .55, 'warmJacket': .5, 'protectiveHood': .1, 'hide': .5}.items():  # both palms on its sides
    lo, hi_ = size(it); c = (lo + hi_) / 2; k = (W - .044) / (hi_.x - lo.x); k = min(k, .33 / max(.01, hi_.z - lo.z)); adopt(it, lib[it], CI.inverted() @ Matrix.Translation(CENTRE) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Scale(k, 4) @ Matrix.Translation(-c)); REP[it]['scale'] = round(k, 3); REP[it]['width'] = round((hi_.x - lo.x) * k, 3)
for o in [o for v in lib.values() for o in v]:
    if not any(o in h for h in HELD.values()): bpy.data.objects.remove(o)
SETS = {'docksideCleaver': 'cleaver', 'quarryMaul': 'maul', 'fieldShotgun': 'shotgun', 'plan': 'plan', 'canteen': 'canteen', 'arrow': 'arrow', **{k: 'hold' for k in ('berries', 'bandage', 'rawMeat', 'cookedMeat', 'relayAccessCard', 'sulfurOre', 'hqMetalOre', 'homesteadCore')}, **{k: 'carry' for k in ('traumaKit', 'shirt', 'pants', 'boots', 'salvageVest', 'yardPlate', 'warmJacket', 'protectiveHood', 'hide')}}
assert set(SETS) == set(HELD), set(SETS) ^ set(HELD)

# ---- export
A['pack_colours'](); P['apply_pose'](P['IDLE']); os.makedirs(OUTDIR, exist_ok=True)
def export(objs, name, **k):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUTDIR, name), export_format='GLB', use_selection=True, export_apply=False, **k); return os.path.getsize(os.path.join(OUTDIR, name))
bytes_ = {'fp_grips_v4.glb': export([rig], 'fp_grips_v4.glb', export_yup=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_def_bones=False, export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True), 'held_v4.glb': export([o for h in HELD.values() for o in h], 'held_v4.glb', export_yup=False, export_animations=False, export_materials='PLACEHOLDER', export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)}
json.dump({'generator': 'tools/world-art/build_grips.py', 'provenance': 'original, procedural; rig, finger wraps and the cleaver arcs from tools/viewmodel-prototype/build_fp_prototype.py (CP03)', 'bytes': bytes_, 'clips': {n: {'duration': f / 60, 'loop': l, 'contactTime': None if c is None else c / 60} for n, (f, _, l, c) in CL.items()}, 'sets': SETS, 'items': REP, 'shotgun': {'muzzle': [round(v, 4) for v in O + B * .505 + U * .012], 'bore': [round(v, 4) for v in B], 'up': [round(v, 4) for v in U], 'hinge': [round(v, 4) for v in GUN @ HINGE]}}, open(os.path.join(OUTDIR, 'fp_grips_v4-manifest.json'), 'w'), indent=1)
print('GRIPS', len(CL), 'clips', len(HELD), 'items', bytes_, {k: v['triangles'] for k, v in REP.items()}, flush=True)

# ---- workbench previews of the key poses (CP03 arm mesh; the v4 gloves are checked with preview_hands.py and in the game)
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True); arms = P['arms_obj']; C = {'wood': (.35, .22, .12, 1), 'steel': (.45, .47, .5, 1), 'leather': (.3, .15, .08, 1), 'rust': (.45, .2, .1, 1), 'canvas': (.45, .5, .6, 1), 'paint': (.7, .1, .1, 1), 'poly': (.2, .3, .25, 1), 'hide': (.7, .5, .4, 1)}
    for m in bpy.data.materials: m.diffuse_color = C.get(m.name.split('.')[0], m.diffuse_color)
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c; c.rotation_euler = (math.pi / 2, 0, 0); c.data.sensor_fit = 'VERTICAL'; c.data.angle = math.radians(50); c.data.clip_start = .01; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.color_type = 'MATERIAL'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True; sc.render.resolution_x, sc.render.resolution_y = 640, 360
    H = {'cleaver': 'docksideCleaver', 'maul': 'quarryMaul', 'shotgun': 'fieldShotgun', 'plan': 'plan', 'canteen': 'canteen', 'arrow': 'arrow', 'hold': 'rawMeat', 'carry': 'traumaKit', 'empty': None}; want = next((a.split('=')[1].split(',') for a in ARG if a.startswith('--shots=')), None)
    shots = [tuple(s.split(':')) for s in want] if want else [(k, f) for k in ('empty', 'cleaver', 'maul', 'shotgun', 'plan', 'carry', 'hold', 'canteen', 'arrow') for f in ('idle', 'swing.5', 'swing1', 'impact.4')] + [('shotgun', f'hold{v}') for v in (.15, .3, .45, .8)]
    base = {o: o.matrix_world.copy() for h in HELD.values() for o in h}
    for o in sc.objects:
        if o.type == 'MESH' and o is not arms and o not in base: o.hide_render = True
    for i, (st, f, *it) in enumerate(shots):
        clip = f.rstrip('.0123456789'); fr = float(f[len(clip):] or 0); rig.animation_data.action = bpy.data.actions[f'{st}_{clip}']; rig.animation_data.action_slot = rig.animation_data.action.slots[0]; sc.frame_set(int(fr * CL[f'{st}_{clip}'][0])); bpy.context.view_layer.update(); G = rig.matrix_world @ rig.pose.bones['GripR'].matrix; item = it[0] if it else H[st]
        for h, objs in HELD.items():
            for o in objs: o.hide_render = h != item; o.matrix_world = G @ base[o]
        sc.render.filepath = os.path.join(os.path.abspath(PREVIEW), f'{i:02d}-{st}-{f}{"-" + it[0] if it else ""}.png'); bpy.ops.render.render(write_still=True)
