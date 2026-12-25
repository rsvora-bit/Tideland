"""CP03 pose solver (development aid for build_fp_prototype.py key poses).

Loads the generated working file and searches Root location + right-arm rotations so that
screen-space points of the first-person rig land on pixel targets (vertical FOV 50, 1280x720):
the blade edge/head, the fist, the handle butt and the wrist. Optional terms keep the broad
face of the blade towards the camera (`face`) and the handle in the screen plane (`depth`,
`depth_ok`), and `anchor` keeps a follow-through pose close to another pose.

Usage (prints ORIENT and SOLVE lines; copy the values into arm_pose(...) in the generator):
  Blender --background test-results/cp03-viewmodel/blender/fp_prototype.blend \
    --python tools/viewmodel-prototype/solve_pose.py -- '{"targets": {"edge": [608, 415], "fist": [871, 600]}, "face": 30000}'
  # pickaxe: add "tool": "pickaxe" (edge = the striking point of the pick head)

The solved values used by the prototype are recorded in the generator; re-running the solver is
only needed when the rig rest pose or targets change. Random search with a fixed seed.
"""
import bpy, math, sys, json, random
from mathutils import Euler, Vector
args = json.loads(sys.argv[sys.argv.index("--") + 1])
arm = bpy.data.objects["FP_ArmsRig"]
REST = {b.name: b.matrix_local.copy() for b in arm.data.bones}
# Socket-space reference points per tool (keep in step with TOOL_POINTS in the generator).
TOOLS = {"hatchet": {"edge": (0.268, 0.128), "head": (0.268, 0.02), "butt": -0.105},
         "pickaxe": {"edge": (0.326, 0.218), "head": (0.372, 0.02), "butt": -0.125}}
TOOL = TOOLS.get(args.get("tool", "hatchet"))
# Tools without a straight haft (the rock) pass full socket-space points: {"edge": [x, y, z], ...}.
POINTS = {k: Vector(v) for k, v in args["points"].items()} if "points" in args else {
    "edge": Vector((0, *TOOL["edge"])), "head": Vector((0, *TOOL["head"])), "butt": Vector((0, TOOL["butt"], 0))}
def screen(p, fov=50, w=1280, h=720):
    t = math.tan(math.radians(fov) / 2)
    if p.y <= 1e-4: return (1e4, 1e4)
    return ((p.x / (p.y * t * w / h) + 1) / 2 * w, (1 - p.z / (p.y * t)) / 2 * h)
def wrl(bone, pitch=0, yaw=0, roll=0):
    q = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), "XYZ").to_quaternion()
    r = REST[bone].to_quaternion(); return r.inverted() @ q @ r
NAMES = ["lx", "ly", "lz", "ua_p", "ua_y", "fa_p", "fa_r", "h_p", "h_r", "h_y"]
def apply(x):
    pb = arm.pose.bones
    for b in ("Root", "UpperArm_R", "Forearm_R", "Hand_R"):
        pb[b].rotation_mode = "QUATERNION"
    pb["Root"].rotation_quaternion = (1, 0, 0, 0)
    pb["Root"].location = REST["Root"].to_quaternion().inverted() @ Vector((x[0], x[1], x[2]))
    pb["UpperArm_R"].rotation_quaternion = wrl("UpperArm_R", x[3], x[4], 0)
    pb["Forearm_R"].rotation_quaternion = wrl("Forearm_R", x[5], 0, x[6])
    pb["Hand_R"].rotation_quaternion = wrl("Hand_R", x[7], x[9], x[8])
    bpy.context.view_layer.update()
def points():
    g = arm.matrix_world @ arm.pose.bones["GripR"].matrix
    return {"edge": g @ POINTS["edge"], "head": g @ POINTS["head"], "fist": g @ Vector((0, 0, 0)),
            "butt": g @ POINTS["butt"], "wrist": arm.matrix_world @ arm.pose.bones["Hand_R"].head}
targets = args["targets"]; weights = args.get("weights", {}); start = args.get("start", [0] * 10)
lim = [.12, .12, .12, 25, 25, 40, 50, 70, 80, 40]
# Optional lower bounds per parameter, e.g. {"ly": -0.03} keeps the hand from moving towards the camera.
lo = [args.get("lo", {}).get(n, -lim[i]) for i, n in enumerate(NAMES)]
def cost(x):
    apply(x); pts = points(); c = 0
    for k, t in targets.items():
        sx, sy = screen(pts[k]); c += weights.get(k, 1) * ((sx - t[0]) ** 2 + (sy - t[1]) ** 2)
    g = (arm.matrix_world @ arm.pose.bones["GripR"].matrix).to_3x3()
    face, handle = (g @ Vector((1, 0, 0))).normalized(), (g @ Vector((0, 1, 0))).normalized()
    view = pts["head"].normalized()
    # Broad face of the blade towards the camera; handle mostly in the screen plane (not a stab).
    c += args.get("face", 0) * (1 - abs(face.dot(view))) ** 2
    c += args.get("depth", 0) * max(0.0, abs(handle.dot(view)) - args.get("depth_ok", 0.45)) ** 2
    # Optional: keep the haft upright in the world (torch carried with the flame up).
    c += args.get("upright", 0) * (1 - max(0.0, handle.z)) ** 2
    anchor = args.get("anchor")
    if anchor:  # stay close to the anchor pose (small follow-through deviations)
        c += 400 * sum(((x[i] - anchor[i]) / lim[i]) ** 2 for i in range(10))
    else:
        c += 40 * sum((x[i] / lim[i]) ** 2 for i in range(10))  # prefer small, natural motion
    return c
random.seed(7); best = list(start); bc = cost(best)
step = [.03, .03, .03, 6, 6, 10, 12, 15, 15, 10]
for it in range(int(args.get("iters", 2500))):
    scale = max(.05, 1 - it / args.get("iters", 2500))
    cand = [min(lim[i], max(lo[i], best[i] + random.gauss(0, step[i] * scale))) for i in range(10)]
    c = cost(cand)
    if c < bc: best, bc = cand, c
apply(best); pts = points()
g = (arm.matrix_world @ arm.pose.bones["GripR"].matrix).to_3x3(); view = pts["head"].normalized()
print("ORIENT", round(abs((g @ Vector((1, 0, 0))).normalized().dot(view)), 3), round(abs((g @ Vector((0, 1, 0))).normalized().dot(view)), 3))
print("SOLVE", json.dumps({"x": dict(zip(NAMES, [round(v, 4) for v in best])), "cost": round(bc, 1),
      "fov50": {k: [round(v) for v in screen(p)] for k, p in pts.items()},
      "fov40": {k: [round(v) for v in screen(p, 40)] for k, p in pts.items()},
      "fov75": {k: [round(v) for v in screen(p, 75)] for k, p in pts.items()}}))
