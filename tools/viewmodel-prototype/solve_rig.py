"""CP03 two-arm pose solver (development aid for the weapon key poses in build_fp_prototype.py).

`solve_pose.py` solves the right arm against screen targets for one-handed tools. Two-handed
weapons also need the other arm to reach a point on the weapon held by the first one (spear front
grip, bow string, revolver cylinder). This solver searches any subset of

  loc (Root location, 3) | R (right arm: ua pitch/yaw, fa pitch/roll, hand pitch/roll/yaw, 7) | L (left arm, 7)

with a seeded random search and these cost terms (pixels at vertical FOV 50, 1280x720; metres):

  "screen": [{"p": P, "t": [px, py], "w": 1}]           point P lands on a pixel target
  "reach":  [{"p": P, "to": P, "w": 1e6}]               two points coincide in 3D
  "axis":   [{"s": "R", "a": [x,y,z], "d": [x,y,z], "w": 2e4}]   socket axis -> world direction
  "align":  [{"s": "L", "a": [...], "to": {"s": "R", "a": [...]}, "w": 2e4}]  two socket axes parallel
  "world":  [{"p": P, "at": [x, y, z], "w": 1e6}]       point at a camera-space position (sets depth)
  "anchor": full start vector weight (keeps follow-through poses near their key pose)

A point P is {"s": "R"|"L", "p": [x,y,z]} in GripR/GripL socket space or {"bone": "Middle2_R"} (bone head).
Usage:
  Blender --background test-results/cp03-viewmodel/blender/fp_prototype.blend \
    --python tools/viewmodel-prototype/solve_rig.py -- '<json>'
Prints SOLVE (python literals for rig_pose in the generator) and the solved screen points.
"""
import bpy, math, sys, json, random
from mathutils import Euler, Vector
args = json.loads(sys.argv[sys.argv.index("--") + 1])
arm = bpy.data.objects["FP_ArmsRig"]
REST = {b.name: b.matrix_local.copy() for b in arm.data.bones}
GROUPS = {"loc": range(0, 3), "R": range(3, 10), "L": range(10, 17)}
LIM = [.30, .30, .30] + [60, 60, 70, 90, 90, 90, 60] * 2
STEP = [.03, .03, .03] + [6, 6, 10, 12, 15, 15, 10] * 2


def screen(p, fov=50, w=1280, h=720):
    t = math.tan(math.radians(fov) / 2)
    if p.y <= 1e-4:
        return (1e4, 1e4)
    return ((p.x / (p.y * t * w / h) + 1) / 2 * w, (1 - p.z / (p.y * t)) / 2 * h)


def wrl(bone, pitch=0, yaw=0, roll=0):
    q = Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), "XYZ").to_quaternion()
    r = REST[bone].to_quaternion()
    return r.inverted() @ q @ r


def apply(x):
    pb = arm.pose.bones
    for b in pb:
        b.rotation_mode = "QUATERNION"
    pb["Root"].rotation_quaternion = (1, 0, 0, 0)
    pb["Root"].location = REST["Root"].to_quaternion().inverted() @ Vector((x[0], x[1], x[2]))
    for side, o in (("R", 3), ("L", 10)):
        pb[f"UpperArm_{side}"].rotation_quaternion = wrl(f"UpperArm_{side}", x[o], x[o + 1], 0)
        pb[f"Forearm_{side}"].rotation_quaternion = wrl(f"Forearm_{side}", x[o + 2], 0, x[o + 3])
        pb[f"Hand_{side}"].rotation_quaternion = wrl(f"Hand_{side}", x[o + 4], x[o + 6], x[o + 5])
    bpy.context.view_layer.update()


def socket(side):
    return arm.matrix_world @ arm.pose.bones[f"Grip{side}"].matrix


def point(spec):
    if "bone" in spec:
        return arm.matrix_world @ arm.pose.bones[spec["bone"]].head
    return socket(spec["s"]) @ Vector(spec["p"])


def axis(spec):
    return (socket(spec["s"]).to_3x3() @ Vector(spec["a"])).normalized()


start = args.get("start", [0.0] * 17)
free = [i for g in args.get("free", ["loc", "R"]) for i in GROUPS[g]]
anchor = args.get("anchor")
lo = {int(k): v for k, v in args.get("lo", {}).items()}
hi = {int(k): v for k, v in args.get("hi", {}).items()}


def cost(x):
    apply(x)
    c = 0.0
    for term in args.get("screen", []):
        sx, sy = screen(point(term))
        c += term.get("w", 1) * ((sx - term["t"][0]) ** 2 + (sy - term["t"][1]) ** 2)
    for term in args.get("reach", []):
        c += term.get("w", 1e6) * (point(term) - point(term["to"])).length_squared
    for term in args.get("world", []):
        c += term.get("w", 1e6) * (point(term) - Vector(term["at"])).length_squared
    for term in args.get("axis", []):
        c += term.get("w", 2e4) * (1 - axis(term).dot(Vector(term["d"]).normalized())) ** 2
    for term in args.get("align", []):
        c += term.get("w", 2e4) * (1 - axis(term).dot(axis(term["to"]))) ** 2
    ref = anchor or start
    weight = 400 if anchor else args.get("reg", 30)
    c += weight * sum(((x[i] - ref[i]) / LIM[i]) ** 2 for i in free)
    return c


random.seed(args.get("seed", 7))
best = list(start)
bc = cost(best)
iters = int(args.get("iters", 4000))
for it in range(iters):
    scale = max(.04, 1 - it / iters)
    cand = list(best)
    for i in free:
        cand[i] = min(hi.get(i, LIM[i]), max(lo.get(i, -LIM[i]), best[i] + random.gauss(0, STEP[i] * scale)))
    c = cost(cand)
    if c < bc:
        best, bc = cand, c
apply(best)
r = [round(v, 4) if i < 3 else round(v, 1) for i, v in enumerate(best)]
print("SOLVE", json.dumps({"x": r, "cost": round(bc, 1)}))
print("POSE", f"loc=({r[0]}, {r[1]}, {r[2]}), right=(({r[3]}, {r[4]}), ({r[5]}, {r[6]}), ({r[7]}, {r[8]}, {r[9]})), "
      f"left=(({r[10]}, {r[11]}), ({r[12]}, {r[13]}), ({r[14]}, {r[15]}, {r[16]}))")
for term in args.get("screen", []):
    print("SCREEN", json.dumps(term.get("name", term.get("bone", term.get("p")))), [round(v) for v in screen(point(term))], "target", term["t"])
for term in args.get("reach", []):
    print("REACH", round((point(term) - point(term["to"])).length, 4), "m")
for term in args.get("world", []):
    print("WORLD", round((point(term) - Vector(term["at"])).length, 4), "m")
for term in args.get("axis", []):
    print("AXIS", term["s"], term["a"], round(axis(term).dot(Vector(term["d"]).normalized()), 3))
for term in args.get("align", []):
    print("ALIGN", term["s"], round(axis(term).dot(axis(term["to"])), 3))
for side in ("R", "L"):
    print("WRIST", side, [round(v) for v in screen(arm.matrix_world @ arm.pose.bones[f"Hand_{side}"].head)],
          "ELBOW", [round(v) for v in screen(arm.matrix_world @ arm.pose.bones[f"Forearm_{side}"].head)])


# Optional workbench preview of the solved pose: {"render": {"path": "...png", "attach": [["FieldSpear", "R"]]}}
# Tool objects come from the generator's saved working file; fingers keep the curls saved there.
if "render" in args:
    scene = bpy.context.scene
    spec = args["render"]
    names = {name for name, _side in spec.get("attach", [])}
    def root_of(obj):
        while obj.parent is not None and obj.parent.type == "MESH":
            obj = obj.parent
        return obj
    for obj in scene.objects:
        if obj.type == "MESH" and obj.name != "FP_Arms":
            obj.hide_render = root_of(obj).name not in names
    for name, side in spec.get("attach", []):
        bpy.data.objects[name].matrix_world = socket(side)
    cam = bpy.data.objects.get("ViewmodelCamera")
    if cam is None:
        data = bpy.data.cameras.new("ViewmodelCamera")
        data.sensor_fit, data.angle_y, data.clip_start = "VERTICAL", math.radians(spec.get("fov", 50)), 0.01
        cam = bpy.data.objects.new("ViewmodelCamera", data)
        cam.rotation_euler = (math.radians(90), 0, 0)
        scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.filepath = spec["path"]
    bpy.ops.render.render(write_still=True)
    print("RENDER", spec["path"])
