"""CP03 prototype: original first-person arms rig and stone hatchet for Tideland.

Run through `npm run assets:viewmodel-proto` (Blender in background mode).
Everything is authored procedurally here; no external meshes, textures or
third-party game assets are read. The script is deterministic.

Coordinate conventions (Blender, Z-up; glTF export converts to Y-up):
  * The armature object sits at the viewmodel camera. The camera looks along
    Blender +Y with +Z up and +X to the right (glTF -Z forward, +Y up).
  * Metric scale. Hands and tool use real proportions; the forearm is
    lengthened (about 0.40 m) so the wrist reaches the framing distance a
    first-person view needs. This is a documented prototype assumption.
  * Tool sockets `GripR` / `GripL` are bones whose head is the centre of the
    closed fist. A tool is authored in the socket's bone-local frame
    (+Y up the handle, +Z towards the striking edge) with its origin at the
    grip point, so the runtime attaches it as a child of the socket node with
    an identity transform.

Outputs:
  src/rendering/viewmodel/assets/fp_arms_proto.glb
  src/rendering/viewmodel/assets/stone_hatchet_proto.glb
  src/rendering/viewmodel/assets/viewmodel-proto-manifest.json
  test-results/cp03-viewmodel/blender/fp_prototype.blend   (git-ignored)
  test-results/cp03-viewmodel/blender/preview-*.png        (git-ignored)
"""
import bpy
import bmesh
import json
import math
import os
import random
import sys
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, "src/rendering/viewmodel/assets")
WORK = os.path.join(ROOT, "test-results/cp03-viewmodel/blender")
FPS = 60
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
RENDER_PREVIEWS = "--no-previews" not in ARGS
REPORT_ONLY = "--report-only" in ARGS

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS


# ---------------------------------------------------------------- materials
def material(name, color, roughness, metallic=0.0):
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    m.diffuse_color = (*color, 1)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return m

# Runtime maps these names to shared Tideland materials (see ViewmodelRig.ts);
# the authored colours are the fallback / preview look.
MAT_GLOVE = material("TL_glove", (.040, .052, .046), .98)
MAT_GLOVE_WEAR = material("TL_glove_wear", (.165, .140, .085), 1.0)
MAT_SLEEVE = material("TL_sleeve", (.090, .105, .075), 1.0)
MAT_WOOD = material("TL_wood", (.135, .085, .040), .84)
MAT_STONE = material("TL_stone", (.430, .410, .350), .94)
MAT_LASHING = material("TL_lashing", (.105, .085, .055), 1.0)
MAT_METAL = material("TL_metal", (.180, .185, .175), .55, .6)
# Torch fibre bundle: own slot because it carries a per-face COLOR_0 char tone, while TL_lashing
# (hatchet/pickaxe wraps) is exported without meaningful tone values.
MAT_FIBRE = material("TL_fibre", (.150, .120, .075), 1.0)


# ------------------------------------------------------------- mesh helpers
class PartMesh:
    """One bmesh with per-face material index and rigid per-part bone weights."""

    def __init__(self, materials, groups):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.verify()
        self.deform = self.bm.verts.layers.deform.verify()
        self.materials = materials
        self.groups = groups

    def _tag(self, verts, mat, group):
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            f.material_index = self.materials.index(mat)
            f.smooth = True
        if group is not None:
            gi = self.groups.index(group)
            for v in verts:
                v[self.deform][gi] = 1.0
        return verts

    def segment(self, p0, p1, r0, r1, mat, group=None, sides=10, caps=True):
        p0, p1 = Vector(p0), Vector(p1)
        axis = p1 - p0
        rot = axis.to_track_quat("Z", "Y").to_matrix().to_4x4()
        m = Matrix.Translation((p0 + p1) / 2) @ rot
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=sides,
                                    radius1=r0, radius2=r1, depth=axis.length, matrix=m, calc_uvs=True)
        return self._tag(res["verts"], mat, group)

    def ellipsoid(self, centre, radii, rotation, mat, group=None, u=12, v=8):
        m = Matrix.Translation(Vector(centre)) @ rotation.to_4x4() @ Matrix.Diagonal((*radii, 1))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=u, v_segments=v, radius=1.0, matrix=m, calc_uvs=True)
        return self._tag(res["verts"], mat, group)

    def to_object(self, name):
        mesh = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(mesh)
        self.bm.free()
        for mat in self.materials:
            mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        for g in self.groups:
            obj.vertex_groups.new(name=g)
        return obj


def triangle_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


# ------------------------------------------------------------ arm placement
# Canonical hand frame (right hand): wrist at origin, +Y towards the knuckles,
# +Z thumb side (up in a thumb-up grip), +X back of the hand, -X palm side.
SIDES = {"R": 1, "L": -1}
WRIST = {"R": Vector((0.268, 0.58, -0.222)), "L": Vector((-0.268, 0.58, -0.222))}
ELBOW = {"R": Vector((0.345, 0.22, -0.440)), "L": Vector((-0.345, 0.22, -0.440))}
SHOULDER = {"R": Vector((0.27, -0.16, -0.36)), "L": Vector((-0.27, -0.16, -0.36))}
# Hand orientation: forward tilted down (handle leans forward), small inward yaw.
HAND_EULER = (math.radians(-14), math.radians(-10), math.radians(12))


def hand_rotation(side):
    rx, ry, rz = HAND_EULER
    s = SIDES[side]
    return Euler((rx, ry * s, rz * s), "XYZ").to_matrix()


def place(side, p):
    s = SIDES[side]
    return WRIST[side] + hand_rotation(side) @ Vector((p[0] * s, p[1], p[2]))


def direction(side, d):
    s = SIDES[side]
    return (hand_rotation(side) @ Vector((d[0] * s, d[1], d[2]))).normalized()

# Finger chains: knuckle (canonical), segment lengths, finger radius.
KNUCKLE_X, KNUCKLE_Y = -0.008, 0.095
FINGERS = {
    "Index": (0.027, (0.042, 0.026, 0.021), 0.0098),
    "Middle": (0.009, (0.046, 0.029, 0.022), 0.0102),
    "Ring": (-0.009, (0.043, 0.027, 0.021), 0.0097),
    "Pinky": (-0.026, (0.034, 0.021, 0.018), 0.0088),
}
THUMB_LENGTHS = (0.040, 0.031, 0.024)
THUMB_RADIUS = 0.0135
# Handle centre of the closed fist (canonical XY); the handle runs along Z.
GRIP_CENTRE = (-0.031, 0.081)
HANDLE_RADIUS = 0.0172
# Held stone (CP03 rock): fingers wrap a ~0.1 m stone pressed into the palm (canonical XY centre).
ROCK_GRIP_CENTRE = (-0.060, 0.074)


def thumb_wrap():
    """Power grip: the thumb wraps the handle just above the index finger.

    Thumb1 runs from the base towards the tangent point of the wrap circle,
    Thumb2/Thumb3 follow the circle (clockwise in canonical XY) so the tip
    rests over the index finger's middle phalanx. Returns the base, the rest
    direction and the three local curls (canonical, right hand).
    """
    centre = Vector(GRIP_CENTRE)
    rho = HANDLE_RADIUS + THUMB_RADIUS
    base = Vector((-0.012, 0.028))
    v = base - centre
    tangent = math.atan2(v.y, v.x) - math.acos(rho / v.length)
    target = centre + Vector((math.cos(tangent), math.sin(tangent))) * rho
    d1 = (target - base).normalized()

    def ang(c):
        return math.atan2(-c.x, c.y)  # 0 = +Y, positive towards the palm (-X)
    curls = [0.0]
    p = base + d1 * THUMB_LENGTHS[0]
    previous = ang(d1)
    for length in THUMB_LENGTHS[1:]:
        w = (p - centre).length
        theta = math.atan2(p.y - centre.y, p.x - centre.x) - 2 * math.asin(min(.999, length / (2 * w)))
        q = centre + Vector((math.cos(theta), math.sin(theta))) * w
        chord = q - p
        curls.append(ang(chord) - previous)
        previous, p = ang(chord), q
    return (base.x, base.y, 0.052), (d1.x, d1.y, 0.0), curls

THUMB_BASE, THUMB_DIR, THUMB_CURLS = thumb_wrap()


def finger_bone_name(finger, i, side):
    return f"{finger}{i + 1}_{side}"


# ------------------------------------------------------------------ armature
arm_data = bpy.data.armatures.new("FP_ArmsRig")
arm_obj = bpy.data.objects.new("FP_ArmsRig", arm_data)
scene.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def new_bone(name, head, tail, parent=None, roll_to=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = Vector(head), Vector(tail)
    if roll_to is not None:
        b.align_roll(Vector(roll_to))
    if parent is not None:
        b.parent = eb[parent]
        b.use_connect = connect
    b.use_deform = True
    return b

new_bone("Root", (0, 0, -0.10), (0, 0.10, -0.10), roll_to=(0, 0, 1))
for side in SIDES:
    up = hand_rotation(side) @ Vector((0, 0, 1))
    new_bone(f"UpperArm_{side}", SHOULDER[side], ELBOW[side], "Root", roll_to=(0, 0, 1))
    new_bone(f"Forearm_{side}", ELBOW[side], WRIST[side], f"UpperArm_{side}", roll_to=(0, 0, 1), connect=True)
    new_bone(f"Hand_{side}", WRIST[side], place(side, (KNUCKLE_X, KNUCKLE_Y, 0)), f"Forearm_{side}", roll_to=up, connect=True)
    for finger, (z, lengths, _r) in FINGERS.items():
        p = Vector((KNUCKLE_X, KNUCKLE_Y, z))
        parent = f"Hand_{side}"
        for i, length in enumerate(lengths):
            q = p + Vector((0, length, 0))
            new_bone(finger_bone_name(finger, i, side), place(side, p), place(side, q), parent, roll_to=up, connect=i > 0)
            parent = finger_bone_name(finger, i, side)
            p = q
    p = Vector(THUMB_BASE)
    d = Vector(THUMB_DIR).normalized()
    parent = f"Hand_{side}"
    for i, length in enumerate(THUMB_LENGTHS):
        q = p + d * length
        new_bone(f"Thumb{i + 1}_{side}", place(side, p), place(side, q), parent, roll_to=up, connect=i > 0)
        parent = f"Thumb{i + 1}_{side}"
        p = q
    grip = (GRIP_CENTRE[0], GRIP_CENTRE[1], 0.0)
    socket = new_bone(f"Grip{side}", place(side, grip), place(side, (grip[0], grip[1], 0.05)), f"Hand_{side}",
                      roll_to=direction(side, (-0.64, 0.77, 0)))  # edge turned 40 deg towards the screen centre
    socket.use_deform = False

bpy.ops.object.mode_set(mode="OBJECT")
REST = {b.name: b.matrix_local.copy() for b in arm_data.bones}


# --------------------------------------------------------------- arms mesh
DEFORM_BONES = [b.name for b in arm_data.bones if b.use_deform]
arms = PartMesh([MAT_GLOVE, MAT_GLOVE_WEAR, MAT_SLEEVE], DEFORM_BONES)
for side in SIDES:
    rot = hand_rotation(side)
    # Sleeves: upper arm (mostly off-screen), forearm with rolled cuff.
    arms.segment(SHOULDER[side], ELBOW[side] + (ELBOW[side] - SHOULDER[side]).normalized() * 0.03, .058, .054, MAT_SLEEVE, f"UpperArm_{side}", 14)
    arms.ellipsoid(ELBOW[side], (.055, .055, .055), Matrix.Identity(3), MAT_SLEEVE, f"UpperArm_{side}", 12, 8)
    forearm_dir = (WRIST[side] - ELBOW[side]).normalized()
    wrist_back = WRIST[side] - forearm_dir * 0.050
    arms.segment(ELBOW[side], wrist_back, .050, .040, MAT_SLEEVE, f"Forearm_{side}", 14)
    # Rolled-back sleeve cuff.
    arms.segment(wrist_back - forearm_dir * 0.016, wrist_back + forearm_dir * 0.010, .045, .043, MAT_SLEEVE, f"Forearm_{side}", 14)
    # Long glove gauntlet tucked under the rolled sleeve (no bare wrist: seen end-on from the
    # camera a skin band reads as a pale disc).
    arms.segment(place(side, (0, -0.058, 0)), place(side, (0, -0.022, 0)), .034, .036, MAT_GLOVE, f"Forearm_{side}", 12)
    arms.segment(place(side, (0, -0.026, 0)), place(side, (0, 0.010, 0)), .036, .035, MAT_GLOVE, f"Hand_{side}", 12)
    # Worn leather rim where the gauntlet meets the hand.
    arms.segment(place(side, (0, 0.006, 0)), place(side, (0, 0.016, 0)), .0365, .0355, MAT_GLOVE_WEAR, f"Hand_{side}", 12)
    # Palm block: two overlapping ellipsoids give a flatter, broader palm.
    arms.ellipsoid(place(side, (-0.001, 0.050, 0.0)), (.017, .052, .042), rot, MAT_GLOVE, f"Hand_{side}", 14, 10)
    arms.ellipsoid(place(side, (0.004, 0.072, 0.0)), (.015, .030, .044), rot, MAT_GLOVE, f"Hand_{side}", 12, 8)
    # Thenar pad (thumb muscle) on the palm side, rising to the thumb base.
    arms.ellipsoid(place(side, (-0.010, 0.030, 0.024)), (.014, .028, .022), rot, MAT_GLOVE, f"Hand_{side}", 10, 8)
    arms.ellipsoid(place(side, (THUMB_BASE[0] - 0.001, THUMB_BASE[1] - 0.004, THUMB_BASE[2] - 0.008)), (.014, .018, .016), rot, MAT_GLOVE, f"Hand_{side}", 10, 8)
    # Worn knuckle guard on the back of the hand.
    arms.ellipsoid(place(side, (0.012, 0.082, 0.0)), (.006, .016, .040), rot, MAT_GLOVE_WEAR, f"Hand_{side}", 10, 6)
    for finger, (z, lengths, radius) in FINGERS.items():
        p = Vector((KNUCKLE_X, KNUCKLE_Y, z))
        for i, length in enumerate(lengths):
            q = p + Vector((0, length, 0))
            bone = finger_bone_name(finger, i, side)
            # Full work glove: fingers read as one mass with the fist; worn tips.
            mat = MAT_GLOVE
            r0 = radius * 1.14 * (1.0 - .07 * i)
            r1 = radius * 1.14 * (1.0 - .07 * (i + 1))
            arms.segment(place(side, p), place(side, q), r0, r1, mat, bone, 8, caps=False)
            arms.ellipsoid(place(side, p), (r0 * 1.04,) * 3, rot, mat, bone, 8, 6)
            if i == len(lengths) - 1:
                arms.ellipsoid(place(side, q), (r1,) * 3, rot, MAT_GLOVE, bone, 8, 6)
            p = q
    p = Vector(THUMB_BASE)
    d = Vector(THUMB_DIR).normalized()
    for i, length in enumerate(THUMB_LENGTHS):
        q = p + d * length
        r0, r1 = THUMB_RADIUS - .0010 * i, THUMB_RADIUS - .0008 - .0010 * i
        mat = MAT_GLOVE
        arms.segment(place(side, p), place(side, q), r0, r1, mat, f"Thumb{i + 1}_{side}", 8, caps=False)
        arms.ellipsoid(place(side, p), (r0 * 1.05,) * 3, rot, mat, f"Thumb{i + 1}_{side}", 8, 6)
        if i == 2:
            arms.ellipsoid(place(side, q), (r1,) * 3, rot, MAT_GLOVE, f"Thumb{i + 1}_{side}", 8, 6)
        p = q

arms_obj = arms.to_object("FP_Arms")
arms_obj.parent = arm_obj
mod = arms_obj.modifiers.new("Armature", "ARMATURE")
mod.object = arm_obj


# ------------------------------------------------------------ stone hatchet
def build_hatchet():
    """Hatchet in GripR bone-local space: +Y up the handle, +Z to the edge."""
    rng = random.Random(3031)
    part = PartMesh([MAT_WOOD, MAT_STONE, MAT_LASHING], [])
    # Handle (slightly flared butt, tapering towards the head).
    part.segment((0, -0.105, 0), (0, -0.080, 0), .0205, .0185, MAT_WOOD, None, 12)
    part.segment((0, -0.080, 0), (0, 0.205, .004), .0180, .0162, MAT_WOOD, None, 12)
    part.segment((0, 0.205, .004), (0, 0.318, .002), .0162, .0150, MAT_WOOD, None, 12)
    # Knapped stone head: lofted cross-sections from butt (-Z) to edge (+Z).
    sections = [(-0.040, .030, .015), (-0.012, .040, .018), (0.030, .047, .016),
                (0.070, .057, .011), (0.102, .067, .0055), (0.128, .072, .0014)]
    yc = 0.268
    profile = [(0, 1), (.8, .72), (1, 0), (.8, -.72), (0, -1), (-.8, -.72), (-1, 0), (-.8, .72)]
    bm = part.bm
    rings = []
    for z, h, t in sections:
        ring = []
        for px, py in profile:
            jitter = rng.uniform(-.0018, .0018) if abs(px) > .5 else 0.0
            ring.append(bm.verts.new((px * t + jitter * .5, yc + py * h + jitter, z)))
        rings.append(ring)
    faces = []
    for a, b in zip(rings, rings[1:]):
        for i in range(len(profile)):
            j = (i + 1) % len(profile)
            faces.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    faces.append(bm.faces.new(list(reversed(rings[0]))))
    faces.append(bm.faces.new(rings[-1]))
    tone = bm.loops.layers.float_color.get("Tone") or bm.loops.layers.float_color.new("Tone")
    for f in bm.faces:
        for loop in f.loops:
            loop[tone] = (1, 1, 1, 1)
    edge_z = sections[-1][0]
    for f in faces:
        f.material_index = 1
        f.smooth = False  # facets read as knapped stone
        # Knapping scars: each facet gets its own tone; the ground edge is lighter.
        centre_z = f.calc_center_median().z
        shade = rng.uniform(.62, .92) + .30 * max(0.0, (centre_z - (edge_z - .045)) / .045)
        for loop in f.loops:
            co = loop.vert.co
            loop[part.uv].uv = ((co.z + .05) / .18 * 2.6, (co.y - .19) / .16 * 2.6)
            loop[tone] = (min(1.0, shade), min(1.0, shade * .985), min(1.0, shade * .96), 1)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    # Lashing: three wraps under the head and two crossing straps over it.
    for i, y in enumerate((0.206, 0.219, 0.232)):
        part.segment((0, y - .0035, 0), (0, y + .0035, 0), .0196 - i * .0004, .0196 - i * .0004, MAT_LASHING, None, 12)
    for angle in (-0.62, 0.62):
        rot = Matrix.Rotation(angle, 4, "Z")
        m = Matrix.Translation((0, yc - .006, -.004)) @ rot @ Matrix.Diagonal((.039, .074, .010, 1))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=m, calc_uvs=True)
        part._tag(res["verts"], MAT_LASHING, None)
    obj = part.to_object("StoneHatchet")
    obj.data.color_attributes.active_color = obj.data.color_attributes["Tone"]
    obj.data.color_attributes.render_color_index = obj.data.color_attributes.active_color_index
    return obj


# Pickaxe socket-space reference points (head centre, striking point, butt), shared by the
# composition report and solve_pose.py (`--tool pickaxe`).
PICK_HEAD_Y = 0.372
PICK_POINT = (PICK_HEAD_Y - 0.046, 0.218)  # (y, z): the point curves down towards the hand
PICK_BUTT_Y = -0.125


def build_pickaxe():
    """One-handed stone pickaxe in GripR bone-local space: +Y up the haft, +Z to the point.

    Same family as the hatchet (wood haft, knapped flint, hide lashing) and the legacy procedural
    pickaxe silhouette: a longer haft and a double-ended head that curves down towards the hand,
    a long point (+Z, the striking end) and a short blunt back.
    """
    rng = random.Random(4049)
    part = PartMesh([MAT_WOOD, MAT_STONE, MAT_LASHING], [])
    part.segment((0, PICK_BUTT_Y, 0), (0, PICK_BUTT_Y + .028, 0), .0215, .0192, MAT_WOOD, None, 12)
    part.segment((0, PICK_BUTT_Y + .028, 0), (0, 0.250, .003), .0186, .0168, MAT_WOOD, None, 12)
    part.segment((0, 0.250, .003), (0, PICK_HEAD_Y + .040, .001), .0168, .0155, MAT_WOOD, None, 12)
    # (z, half-height along the haft, half-thickness, downward curve): back -> point.
    sections = [(-0.150, .010, .013, -.024), (-0.118, .021, .020, -.011), (-0.064, .031, .026, -.003),
                (0.000, .037, .029, 0.0), (0.062, .032, .025, -.005), (0.122, .023, .018, -.016),
                (0.176, .013, .011, -.030), (0.218, .0035, .0035, -.046)]
    profile = [(0, 1), (.8, .72), (1, 0), (.8, -.72), (0, -1), (-.8, -.72), (-1, 0), (-.8, .72)]
    bm = part.bm
    rings = []
    for z, h, t, dy in sections:
        ring = []
        for px, py in profile:
            jitter = rng.uniform(-.0016, .0016) if abs(px) > .5 and abs(z) < .2 else 0.0
            ring.append(bm.verts.new((px * t + jitter * .5, PICK_HEAD_Y + dy + py * h + jitter, z)))
        rings.append(ring)
    faces = []
    for a, b in zip(rings, rings[1:]):
        for i in range(len(profile)):
            j = (i + 1) % len(profile)
            faces.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    faces.append(bm.faces.new(list(reversed(rings[0]))))
    faces.append(bm.faces.new(rings[-1]))
    tone = bm.loops.layers.float_color.get("Tone") or bm.loops.layers.float_color.new("Tone")
    for f in bm.faces:
        for loop in f.loops:
            loop[tone] = (1, 1, 1, 1)
    for f in faces:
        f.material_index = 1
        f.smooth = False
        # Knapping scars per facet; the worked point and the blunt back are lighter (fresh stone).
        centre_z = f.calc_center_median().z
        worn = max(0.0, (centre_z - .15) / .07) + .5 * max(0.0, (-.11 - centre_z) / .04)
        shade = rng.uniform(.60, .88) + .28 * min(1.0, worn)
        for loop in f.loops:
            co = loop.vert.co
            loop[part.uv].uv = ((co.z + .16) / .38 * 3.2, (co.y - .30) / .12 * 2.6)
            loop[tone] = (min(1.0, shade), min(1.0, shade * .985), min(1.0, shade * .96), 1)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    # Lashing: four wraps under the head and two crossing straps over the eye.
    for i, y in enumerate((0.300, 0.313, 0.326, 0.339)):
        part.segment((0, y - .0035, 0), (0, y + .0035, 0), .0186 - i * .0004, .0186 - i * .0004, MAT_LASHING, None, 12)
    for angle in (-0.66, 0.66):
        rot = Matrix.Rotation(angle, 4, "Z")
        m = Matrix.Translation((0, PICK_HEAD_Y - .004, 0)) @ rot @ Matrix.Diagonal((.064, .086, .012, 1))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=m, calc_uvs=True)
        part._tag(res["verts"], MAT_LASHING, None)
    obj = part.to_object("StonePickaxe")
    obj.data.color_attributes.active_color = obj.data.color_attributes["Tone"]
    obj.data.color_attributes.render_color_index = obj.data.color_attributes.active_color_index
    return obj

def build_rock():
    """Hand-sized stone held in the right fist, authored in GripR bone-local space.

    The stone is shaped in the canonical hand frame (centred on ROCK_GRIP_CENTRE, pressed into the
    palm) and then moved into the socket's bone-local frame, so the runtime keeps the identity
    transform under GripR like the hafted tools. Facets are toned per face like the flint heads.
    """
    rng = random.Random(5123)
    part = PartMesh([MAT_STONE], [])
    bm = part.bm
    res = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0, calc_uvs=True)
    centre = Vector((ROCK_GRIP_CENTRE[0], ROCK_GRIP_CENTRE[1], -0.006))
    half = Vector((0.047, 0.052, 0.050))  # palm normal, along the fingers, along the fist (thumb axis)
    to_socket = REST["GripR"].inverted()
    for v in res["verts"]:
        d = v.co.normalized()
        # Broken, slightly flattened cobble: low-frequency lumps plus a flatter striking face.
        lump = 1 + .10 * math.sin(3.1 * d.x + 1.3) * math.cos(2.4 * d.z - .4) + .06 * math.sin(4.7 * d.y + .8) + rng.uniform(-.035, .035)
        p = Vector((d.x * half.x, d.y * half.y, d.z * half.z)) * lump
        if d.x < -.55:
            p.x = -half.x * (.82 + .06 * (d.y + d.z))  # flat outer face away from the palm
        canonical = centre + p
        v.co = to_socket @ place("R", canonical)
    tone = bm.loops.layers.float_color.get("Tone") or bm.loops.layers.float_color.new("Tone")
    faces = list(bm.faces)
    for f in faces:
        f.material_index = 0
        f.smooth = False
        shade = rng.uniform(.58, .86)
        for loop in f.loops:
            co = loop.vert.co
            loop[part.uv].uv = (co.x * 14, co.z * 14 + co.y * 6)
            loop[tone] = (shade, shade * .98, shade * .95, 1)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    obj = part.to_object("HeldRock")
    obj.data.color_attributes.active_color = obj.data.color_attributes["Tone"]
    obj.data.color_attributes.render_color_index = obj.data.color_attributes.active_color_index
    return obj


# Torch socket-space reference points: the flame socket sits just above the charred head.
TORCH_BUTT_Y = -0.135
TORCH_HEAD_Y = 0.360
TORCH_FLAME = (0.0, 0.452, 0.0)  # FX socket for the runtime flame (manifest "fxFlame")


def tone_layer(bm):
    tone = bm.loops.layers.float_color.get("Tone") or bm.loops.layers.float_color.new("Tone")
    for f in bm.faces:
        for loop in f.loops:
            loop[tone] = (1, 1, 1, 1)
    return tone


def finish_toned(part, name):
    obj = part.to_object(name)
    obj.data.color_attributes.active_color = obj.data.color_attributes["Tone"]
    obj.data.color_attributes.render_color_index = obj.data.color_attributes.active_color_index
    return obj


def build_torch():
    """Hand torch in GripR bone-local space: +Y up the stick, fibre bundle on top.

    Same family as the other tools: a wood stick of the hatchet's haft radius (so the approved
    power grip closes on it), a lashed fibre/hide bundle charred towards the top (TL_fibre with
    a per-face COLOR_0 tone, no texture) and an FX socket for the runtime flame, which
    reuses the game's procedural flame shader.
    """
    rng = random.Random(6007)
    part = PartMesh([MAT_WOOD, MAT_FIBRE, MAT_LASHING], [])
    part.segment((0, TORCH_BUTT_Y, 0), (0, TORCH_BUTT_Y + .022, 0), .0182, .0172, MAT_WOOD, None, 10)
    part.segment((0, TORCH_BUTT_Y + .022, 0), (0, 0.280, .002), .0170, .0178, MAT_WOOD, None, 10)
    bm = part.bm
    tone = tone_layer(bm)
    # Fibre bundle: a lofted, slightly lumpy club that flares above the collar and closes at the top.
    sections = [(0.272, .0205), (0.292, .0262), (0.318, .0305), (0.350, .0330), (0.382, .0328),
                (0.410, .0300), (0.432, .0245), (0.446, .0150)]
    # Fluted, slightly twisted ridges read as bundled fibre rather than a turned wooden club.
    sides = 14
    rings = []
    for k, (y, r) in enumerate(sections):
        ring = []
        for i in range(sides):
            a = 2 * math.pi * i / sides + k * .09
            rr = r * ((1.16 if i % 2 else .90) + rng.uniform(-.05, .05))
            ring.append(bm.verts.new((math.cos(a) * rr, y + rng.uniform(-.002, .002), math.sin(a) * rr)))
        rings.append(ring)
    bundle = []
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            bundle.append(bm.faces.new((a[i], b[i], b[j], a[j])))
    top = bm.verts.new((0, 0.451, 0))
    for i in range(sides):
        bundle.append(bm.faces.new((rings[-1][i], top, rings[-1][(i + 1) % sides])))
    bundle.append(bm.faces.new(list(reversed(rings[0]))))
    for n, f in enumerate(bundle):
        f.material_index = 1
        f.smooth = False
        y = f.calc_center_median().y
        # Raw fibre below, scorched brown, then charred black at the burning top; alternate
        # strands are darker so the bundle keeps its fibre stripes in the flame light.
        char = min(1.0, max(0.0, (y - 0.318) / 0.080)) ** .8
        strand = .72 if (n % sides) % 2 else 1.0
        shade = rng.uniform(.82, 1.0) * strand * (1 - .88 * char)
        for loop in f.loops:
            co = loop.vert.co
            loop[part.uv].uv = (math.atan2(co.z, co.x) / math.pi * 2, co.y * 9)
            loop[tone] = (shade, shade * (.92 - .10 * char), shade * (.85 - .20 * char), 1)
    bmesh.ops.recalc_face_normals(bm, faces=bundle)
    # Bindings: a collar where the bundle meets the stick and two tight wraps round the bundle.
    for y, r in ((0.268, .0215), (0.276, .0228), (0.322, .0322), (0.364, .0344)):
        part.segment((0, y - .0035, 0), (0, y + .0035, 0), r, r, MAT_LASHING, None, 12)
    return finish_toned(part, "HandTorch")


# Builder's hammer socket-space reference points (striking face centre, head centre, butt).
HAMMER_HEAD_Y = 0.292
HAMMER_FACE = (HAMMER_HEAD_Y, 0.092)  # (y, z)
HAMMER_BUTT_Y = -0.112


def build_hammer():
    """Builder's hammer in GripR bone-local space: +Y up the haft, +Z to the striking face.

    Crafted from metal and wood in game, so the head is forged iron (TL_metal, mapped at runtime to
    the shared oxidised-metal surface family) on a wood haft with a hide grip wrap at the butt and
    under the head, in the same lashing material as the stone tools.
    """
    rng = random.Random(7013)
    part = PartMesh([MAT_WOOD, MAT_METAL, MAT_LASHING], [])
    part.segment((0, HAMMER_BUTT_Y, 0), (0, HAMMER_BUTT_Y + .020, 0), .0192, .0180, MAT_WOOD, None, 10)
    part.segment((0, HAMMER_BUTT_Y + .020, 0), (0, HAMMER_HEAD_Y + .030, 0), .0172, .0150, MAT_WOOD, None, 10)
    bm = part.bm
    tone = tone_layer(bm)
    metal_faces = []

    def tag_metal(verts):
        part._tag(verts, MAT_METAL, None)
        metal_faces.extend({f for v in verts for f in v.link_faces})

    # Eye block round the haft, a neck towards the face, a round striking face and a split claw.
    m = Matrix.Translation((0, HAMMER_HEAD_Y, .006)) @ Matrix.Diagonal((.034, .046, .066, 1))
    tag_metal(bmesh.ops.create_cube(bm, size=1.0, matrix=m, calc_uvs=True)["verts"])
    tag_metal(part.segment((0, HAMMER_HEAD_Y, .039), (0, HAMMER_HEAD_Y, .072), .0175, .0205, MAT_METAL, None, 10))
    tag_metal(part.segment((0, HAMMER_HEAD_Y, .072), (0, HAMMER_HEAD_Y, HAMMER_FACE[1]), .0222, .0215, MAT_METAL, None, 10))
    for x in (-.0075, .0075):
        prev = None
        for k, (z, dy, w, h) in enumerate(((-.026, 0.0, .0075, .021), (-.052, -.006, .0065, .016),
                                           (-.076, -.017, .0055, .011), (-.094, -.032, .0035, .005))):
            ring = [bm.verts.new((x + px * w, HAMMER_HEAD_Y + dy + py * h, z)) for px, py in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
            if prev:
                for i in range(4):
                    j = (i + 1) % 4
                    f = bm.faces.new((prev[i], prev[j], ring[j], ring[i]))
                    metal_faces.append(f)
            else:
                metal_faces.append(bm.faces.new(list(reversed(ring))))
            prev = ring
        metal_faces.append(bm.faces.new(prev))
    for f in set(metal_faces):
        f.material_index = 1
        f.smooth = False
        z = f.calc_center_median().z
        # Darker forge scale on the cheeks, brighter worn metal on the striking face and claw tips.
        bright = max(0.0, (z - .080) / .012) + max(0.0, (-.080 - z) / .014)
        shade = rng.uniform(.70, .86) + .28 * min(1.0, bright)
        for loop in f.loops:
            co = loop.vert.co
            loop[part.uv].uv = (co.z * 9 + co.x * 4, (co.y - HAMMER_HEAD_Y) * 9)
            loop[tone] = (shade, shade, shade * .97, 1)
    bmesh.ops.recalc_face_normals(bm, faces=list(set(metal_faces)))
    for y in (HAMMER_HEAD_Y - .044, HAMMER_HEAD_Y - .036):
        part.segment((0, y - .0035, 0), (0, y + .0035, 0), .0170, .0170, MAT_LASHING, None, 10)
    for i, y in enumerate((-0.098, -0.088, -0.078)):
        part.segment((0, y - .0038, 0), (0, y + .0038, 0), .0196 - i * .0004, .0196 - i * .0004, MAT_LASHING, None, 10)
    return finish_toned(part, "BuildersHammer")


hatchet_obj = build_hatchet()
pickaxe_obj = build_pickaxe()
rock_obj = build_rock()
torch_obj = build_torch()
hammer_obj = build_hammer()
# Socket-space reference points of the stone (centre and the face that leads a strike, socket +Z).
_rock_verts = [v.co.copy() for v in rock_obj.data.vertices]
ROCK_CENTRE = sum(_rock_verts, Vector()) / len(_rock_verts)
ROCK_FACE = max(_rock_verts, key=lambda co: co.z)


# ----------------------------------------------------------------- posing
def world_rotation_local(bone, pitch=0.0, yaw=0.0, roll=0.0):
    """Rotation about rest-frame world axes (X pitch, Z yaw, Y roll), in bone-local space."""
    q_world = (Euler((math.radians(pitch), math.radians(roll), math.radians(yaw)), "XYZ")).to_quaternion()
    rest = REST[bone].to_quaternion()
    return rest.inverted() @ q_world @ rest


def finger_grip_pose(side, grip_centre=GRIP_CENTRE, thumb_scale=1.0):
    """Wrap each finger around a circle about `grip_centre`; returns local Z-axis curls.

    The default centre is the handle of the hafted tools. A held stone uses a centre further
    towards the palm, so the same chains wrap a larger, looser curve (CP03 rock).
    """
    pose = {}
    centre = Vector(grip_centre)
    s = SIDES[side]
    for finger, (_z, lengths, radius) in FINGERS.items():
        p = Vector((KNUCKLE_X, KNUCKLE_Y))
        wrap = (p - centre).length
        previous = 0.0
        # Angle of the current point around the handle centre (0 = +X axis).
        theta = math.atan2(p.y - centre.y, p.x - centre.x)
        for i, length in enumerate(lengths):
            step = 2 * math.asin(min(.999, length / (2 * wrap)))
            nxt = theta + step
            q = centre + Vector((math.cos(nxt), math.sin(nxt))) * wrap
            chord = q - p
            absolute = math.atan2(-chord.x, chord.y)  # 0 = straight along +Y, + towards palm (-X)
            pose[finger_bone_name(finger, i, side)] = (absolute - previous) * s
            previous, p, theta = absolute, q, nxt
    # Negative curl wraps the thumb across the front of the handle, over the
    # index finger (towards the back of the hand).
    for i, curl in enumerate(THUMB_CURLS):
        pose[f"Thumb{i + 1}_{side}"] = curl * s * thumb_scale
    return pose

GRIP_R = finger_grip_pose("R")
ROCK_GRIP_R = finger_grip_pose("R", ROCK_GRIP_CENTRE, thumb_scale=0.8)
RELAXED_L = {name: math.radians(12 + 10 * int(name[-3])) * -1 for name in
             [finger_bone_name(f, i, "L") for f in FINGERS for i in range(3)]}


def apply_pose(spec):
    """spec: bone -> dict(pitch,yaw,roll,loc) using rest-frame world axes."""
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()
    for bone, curl in {**spec.get("_grip", GRIP_R), **RELAXED_L}.items():
        arm_obj.pose.bones[bone].rotation_quaternion = Quaternion((0, 0, 1), curl)
    for bone, values in spec.items():
        if bone.startswith("_"):
            continue
        pb = arm_obj.pose.bones[bone]
        pb.rotation_quaternion = world_rotation_local(bone, values.get("pitch", 0), values.get("yaw", 0), values.get("roll", 0))
        if "loc" in values:
            rest = REST[bone].to_quaternion()
            pb.location = rest.inverted() @ Vector(values["loc"])


LEFT_AWAY = {"UpperArm_L": {"pitch": -72, "yaw": -10}}
IDLE = {**LEFT_AWAY, "Hand_R": {"roll": 10, "yaw": -6}}
# The shoulder sits ~0.75 m behind the hand, so it rotates only a little; most
# of the arc comes from the elbow and the wrist. Pitch alone only foreshortens
# in first person, so the readable part of the chop is a diagonal roll about
# the camera axis: wind up to the upper right, strike down towards the centre.
# Key poses were solved against screen-space targets (vfov 50, 1280x720) for the blade edge, the
# fist and the wrist, plus blade-face-to-camera and handle-in-screen-plane terms (so contact reads
# as a chop, not a stab), then checked in game at viewmodelFov 40-75 (see the COMPOSE report):
#   windup  : hatchet cocked high to the upper right, head still inside the frame at viewmodelFov 40
#   contact : diagonal chop, edge just below the crosshair, broad face of the blade to the camera,
#             handle in the screen plane, fist low right so the forearm only fills the corner
#   rebound : short kick back up and right; settle: small follow-through before recovery
def arm_pose(loc, ua, fa, hand):
    return {**LEFT_AWAY, "Root": {"loc": loc}, "UpperArm_R": {"pitch": ua[0], "yaw": ua[1]},
            "Forearm_R": {"pitch": fa[0], "roll": fa[1]}, "Hand_R": {"pitch": hand[0], "roll": hand[1], "yaw": hand[2]}}

WINDUP = arm_pose((0.0782, 0.1178, -0.0309), (20.8, -3.5), (-27.1, 21.4), (35.4, 3.8, 2.7))
CONTACT = arm_pose((0.0929, 0.0800, -0.0507), (9.8, 9.3), (-6.9, 8.2), (-7.5, -22.6, 12.7))
REBOUND = arm_pose((0.0854, 0.0778, -0.1110), (16.7, 6.8), (-7.9, 2.3), (-6.5, -9.1, 5.8))
SETTLE = arm_pose((0.0974, 0.0817, -0.0529), (10.2, 9.6), (-8.4, 10.5), (-4.5, -26.0, 11.4))
LOWERED = {**LEFT_AWAY, "Root": {"loc": (0.02, -0.06, -0.20)}, "UpperArm_R": {"pitch": -6, "yaw": 6},
           "Hand_R": {"pitch": -30, "roll": 12}}
OVERSHOOT = {**LEFT_AWAY, "UpperArm_R": {"pitch": 2.5}, "Hand_R": {"pitch": 3}}
BREATH = {**LEFT_AWAY, "Root": {"loc": (0, 0, 0.0038)}, "UpperArm_R": {"pitch": 1.1}, "Hand_R": {"pitch": -1.0}}

# name -> (frames, keys[(frame, pose)], loop, contact frame or None)
CLIPS = {
    "hatchet_idle": (120, [(0, IDLE), (60, BREATH), (120, IDLE)], True, None),
    "hatchet_equip": (18, [(0, LOWERED), (13, OVERSHOOT), (18, IDLE)], False, None),
    "hatchet_swing": (16, [(0, IDLE), (7, WINDUP, "EASE_IN_OUT"), (16, CONTACT)], False, 16),
    "hatchet_impact": (6, [(0, CONTACT, "EASE_OUT"), (2, REBOUND), (6, SETTLE)], False, None),
    "hatchet_recovery": (15, [(0, SETTLE), (15, IDLE)], False, None),
}

# Pickaxe (one-handed, same GripR socket and grip as the hatchet). The heavier tool sits lower at
# rest so its longer haft keeps the head away from the crosshair, and the strike is a steeper,
# more overhead blow than the hatchet's diagonal chop: wind up high, bring the point down just
# under the crosshair with the head side-on to the camera. Poses solved with
# `solve_pose.py --tool pickaxe` (see the README).
# Targets (vfov 50, 1280x720; "edge" = the pick point):
#   idle    : point (810, 448), head (945, 425), fist (912, 650) -> head clear of the right-hand HUD  -> point stays clear of the crosshair at FOV 40-75
#   windup  : point (875, 190), head (1015, 165), fist (960, 475) -> head and fist inside the frame at FOV 40
#   contact : point (628, 418), fist (850, 625), head side-on, haft in the screen plane
#   rebound / settle: anchored to contact
PICK_IDLE_LOC = (0.0165, 0.1200, -0.1162)
PICK_IDLE = arm_pose(PICK_IDLE_LOC, (22.2, -3.3), (-34.7, -19.0), (-21.1, 52.3, 5.6))
PICK_BREATH = arm_pose((PICK_IDLE_LOC[0], PICK_IDLE_LOC[1], PICK_IDLE_LOC[2] + .0042), (23.4, -3.3), (-34.7, -19.0), (-22.2, 52.3, 5.6))
PICK_OVERSHOOT = arm_pose(PICK_IDLE_LOC, (25.2, -3.3), (-34.7, -19.0), (-17.6, 52.3, 5.6))
PICK_WINDUP = arm_pose((0.0268, 0.1200, 0.0448), (22.9, -6.1), (-39.1, -2.7), (24.5, 29.9, 14.4))
PICK_CONTACT = arm_pose((0.0577, 0.1200, -0.0349), (18.5, 1.9), (-40.0, 21.9), (10.0, -15.8, -7.9))
PICK_REBOUND = arm_pose((0.0707, 0.1136, 0.0262), (12.8, 2.3), (-34.8, 11.0), (20.8, -5.8, -0.9))
PICK_SETTLE = arm_pose((0.0727, 0.1200, -0.0201), (16.9, 2.1), (-40.0, 17.3), (11.1, -14.4, 0.7))
PICK_LOWERED = {**LOWERED, "Root": {"loc": (0.02, -0.07, -0.23)}}

CLIPS.update({
    "pickaxe_idle": (120, [(0, PICK_IDLE), (60, PICK_BREATH), (120, PICK_IDLE)], True, None),
    "pickaxe_equip": (20, [(0, PICK_LOWERED), (14, PICK_OVERSHOOT), (20, PICK_IDLE)], False, None),
    "pickaxe_swing": (18, [(0, PICK_IDLE), (9, PICK_WINDUP, "EASE_IN_OUT"), (18, PICK_CONTACT)], False, 18),
    "pickaxe_impact": (6, [(0, PICK_CONTACT, "EASE_OUT"), (2, PICK_REBOUND), (6, PICK_SETTLE)], False, None),
    "pickaxe_recovery": (13, [(0, PICK_SETTLE), (13, PICK_IDLE)], False, None),
})

# Rock (gather/melee stone, one-handed). A short hammer-fist bash: lift the fist up and back, then
# drive the stone face down to just under the crosshair. Same 0.62 s cooldown budget as the tools.
def rock_pose(loc, ua, fa, hand):
    return {**arm_pose(loc, ua, fa, hand), "_grip": ROCK_GRIP_R}

# Solved with solve_pose.py and socket-space "points" (stone centre = head, leading face = edge;
# ROCK_POINTS line of the report) and "lo": {"ly": -0.02}, which keeps the fist at the same depth as
# the hafted tools (an unbounded solve pulled it ~0.1 m towards the camera and enlarged it).
# Targets (vfov 50, 1280x720):
#   idle    : stone (955, 612), wrist (1060, 690)  -> bottom-right corner between hotbar and vitals HUD
#   windup  : stone (900, 330), wrist (1000, 430)  -> fist cocked up and back, clear of the vitals HUD at FOV 40
#   contact : stone (725, 470), face (690, 450), wrist (880, 565) -> face just below-left of centre
#   rebound / settle: anchored to contact
ROCK_IDLE_LOC = (-0.0126, 0.0261, -0.0835)
ROCK_IDLE = rock_pose(ROCK_IDLE_LOC, (5.5, -4.7), (-4.5, 3.7), (-12.0, 56.9, -12.0))
ROCK_BREATH = rock_pose((ROCK_IDLE_LOC[0], ROCK_IDLE_LOC[1], ROCK_IDLE_LOC[2] + .0042), (6.7, -4.7), (-4.5, 3.7), (-13.0, 56.9, -12.0))
ROCK_OVERSHOOT = rock_pose(ROCK_IDLE_LOC, (8.5, -4.7), (-4.5, 3.7), (-8.5, 56.9, -12.0))
ROCK_WINDUP = rock_pose((0.1134, 0.0226, -0.0152), (21.2, 5.7), (-6.1, -22.4), (62.3, 50.1, 16.9))
ROCK_CONTACT = rock_pose((0.0843, 0.0352, 0.0323), (-5.5, 21.0), (20.8, 6.6), (40.6, 12.4, 6.4))
ROCK_REBOUND = rock_pose((0.0873, 0.0360, 0.0664), (-7.5, 13.3), (30.0, -11.2), (34.4, 21.9, -14.0))
ROCK_SETTLE = rock_pose((0.0837, 0.0416, 0.0344), (-6.6, 20.4), (22.9, 4.5), (36.8, 16.7, 5.9))
ROCK_LOWERED = {**LOWERED, "_grip": ROCK_GRIP_R}

CLIPS.update({
    "rock_idle": (120, [(0, ROCK_IDLE), (60, ROCK_BREATH), (120, ROCK_IDLE)], True, None),
    "rock_equip": (16, [(0, ROCK_LOWERED), (11, ROCK_OVERSHOOT), (16, ROCK_IDLE)], False, None),
    "rock_swing": (15, [(0, ROCK_IDLE), (7, ROCK_WINDUP, "EASE_IN_OUT"), (15, ROCK_CONTACT)], False, 15),
    "rock_impact": (6, [(0, ROCK_CONTACT, "EASE_OUT"), (2, ROCK_REBOUND), (6, ROCK_SETTLE)], False, None),
    "rock_recovery": (16, [(0, ROCK_SETTLE), (16, ROCK_IDLE)], False, None),
})

# Torch (one-handed, same power grip on a stick of the haft radius). Gameplay only calls hit() with
# a 0.5 s cooldown (no gather contact), so the action is a short forward sweep of the flame (a
# threatening wave towards whatever is ahead) and back; swing + recovery stays under 0.5 s.
# Solved with solve_pose.py ("points": flame socket = edge, bundle = head; "upright" keeps the stick
# pointing up in the world). Targets (vfov 50, 1280x720):
#   idle    : flame (905, 330), fist (960, 610)  -> torch held out ahead and right, flame below the
#             compass and left of the vitals HUD, clear of the crosshair
#   windup  : flame (960, 250), fist (995, 520)  -> short lift
#   contact : flame (770, 300), fist (860, 560)  -> sweep forward and left, flame above the crosshair
#   rebound / settle: anchored to contact
TORCH_IDLE_LOC = (-0.0193, 0.1200, -0.0306)
TORCH_IDLE = arm_pose(TORCH_IDLE_LOC, (0.7, -2.7), (-5.4, 26.6), (-29.5, 37.7, 40.0))
TORCH_BREATH = arm_pose((TORCH_IDLE_LOC[0], TORCH_IDLE_LOC[1], TORCH_IDLE_LOC[2] + .0042), (1.9, -2.7), (-5.4, 26.6), (-30.5, 37.7, 40.0))
TORCH_OVERSHOOT = arm_pose(TORCH_IDLE_LOC, (3.7, -2.7), (-5.4, 26.6), (-26.0, 37.7, 40.0))
TORCH_WINDUP = arm_pose((0.0093, 0.1200, -0.0641), (9.9, 0.5), (-6.7, 35.5), (-29.5, 47.8, 39.9))
TORCH_CONTACT = arm_pose((-0.0041, 0.0654, -0.0940), (1.7, 15.8), (17.0, 23.3), (-66.8, 80.0, 6.3))
TORCH_REBOUND = arm_pose((0.0023, 0.0908, -0.0704), (-1.5, 17.2), (22.0, 25.9), (-59.4, 72.3, 12.5))
TORCH_SETTLE = arm_pose((-0.0006, 0.0756, -0.0978), (1.3, 17.5), (18.0, 25.6), (-68.4, 78.9, 5.4))
TORCH_LOWERED = {**LOWERED}

CLIPS.update({
    "torch_idle": (120, [(0, TORCH_IDLE), (60, TORCH_BREATH), (120, TORCH_IDLE)], True, None),
    "torch_equip": (18, [(0, TORCH_LOWERED), (13, TORCH_OVERSHOOT), (18, TORCH_IDLE)], False, None),
    "torch_swing": (12, [(0, TORCH_IDLE), (4, TORCH_WINDUP, "EASE_IN_OUT"), (12, TORCH_CONTACT)], False, 12),
    "torch_impact": (6, [(0, TORCH_CONTACT, "EASE_OUT"), (2, TORCH_REBOUND), (6, TORCH_SETTLE)], False, None),
    "torch_recovery": (16, [(0, TORCH_SETTLE), (16, TORCH_IDLE)], False, None),
})

# Builder's hammer (one-handed). Building placement calls hit() every 0.28 s and other uses every
# 0.5 s, so the tap is short: a compact lift and a wrist-driven blow with the face just under the
# crosshair, then a quick return. A new tap during recovery restarts the swing (animator rule).
# The hammer head sits where the hatchet head sits (y 0.29 vs 0.27), so it reuses the approved
# hatchet arcs: the striking face (+Z) leads the diagonal blow and lands just under the crosshair
# (COMPOSE h-contact). Only the timing is shorter.
HAM_IDLE, HAM_BREATH, HAM_OVERSHOOT, HAM_LOWERED = IDLE, BREATH, OVERSHOOT, LOWERED
HAM_WINDUP, HAM_CONTACT, HAM_REBOUND, HAM_SETTLE = WINDUP, CONTACT, REBOUND, SETTLE

CLIPS.update({
    "hammer_idle": (120, [(0, HAM_IDLE), (60, HAM_BREATH), (120, HAM_IDLE)], True, None),
    "hammer_equip": (18, [(0, HAM_LOWERED), (13, HAM_OVERSHOOT), (18, HAM_IDLE)], False, None),
    "hammer_swing": (11, [(0, HAM_IDLE), (5, HAM_WINDUP, "EASE_IN_OUT"), (11, HAM_CONTACT)], False, 11),
    "hammer_impact": (6, [(0, HAM_CONTACT, "EASE_OUT"), (2, HAM_REBOUND), (6, HAM_SETTLE)], False, None),
    "hammer_recovery": (12, [(0, HAM_SETTLE), (12, HAM_IDLE)], False, None),
})

def fcurves_of(action):
    """F-curves of an action (Blender 5 layered actions keep them in channel bags)."""
    if hasattr(action, "fcurves") and len(getattr(action, "fcurves", [])):
        return list(action.fcurves)
    curves = []
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                curves.extend(bag.fcurves)
    return curves


arm_obj.animation_data_create()
for name, (frames, keys, loop, contact) in CLIPS.items():
    action = bpy.data.actions.new(name)
    arm_obj.animation_data.action = action
    for frame, pose, *easing in keys:
        apply_pose(pose)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            pb.keyframe_insert("location", frame=frame)
    # Strike accelerates into contact (quadratic ease-in after the windup); the rebound snaps out.
    for frame, pose, *easing in keys:
        mode = easing[0] if easing else None
        for fc in fcurves_of(action):
            for kp in fc.keyframe_points:
                if int(round(kp.co.x)) != frame:
                    continue
                if mode == "EASE_IN_OUT":
                    kp.interpolation, kp.easing = "QUAD", "EASE_IN"
                elif mode == "EASE_OUT":
                    kp.interpolation, kp.easing = "QUAD", "EASE_OUT"
    action.use_fake_user = True
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, action)
    strip.name = name
    track.mute = True
    arm_obj.animation_data.action = None
apply_pose(IDLE)


# ------------------------------------------------------- composition report
HEAD_Y, EDGE_Z = 0.268, 0.128  # hatchet head centre along the handle, edge offset (socket space)


def screen(point, vfov_deg, width=1280, height=720):
    """Project a camera-space point (Blender: +Y forward, +Z up) to pixels."""
    t = math.tan(math.radians(vfov_deg) / 2)
    if point.y <= 1e-4:
        return None
    x = point.x / (point.y * t * width / height)
    z = point.z / (point.y * t)
    return (round((x + 1) / 2 * width), round((1 - z) / 2 * height))


TOOL_POINTS = {
    "hatchet": {"edge": (HEAD_Y, EDGE_Z), "head": (HEAD_Y, 0.02), "butt": -0.105},
    "pickaxe": {"edge": PICK_POINT, "head": (PICK_HEAD_Y, 0.02), "butt": PICK_BUTT_Y},
    "torch": {"edge": (TORCH_FLAME[1], 0.0), "head": (TORCH_HEAD_Y, 0.0), "butt": TORCH_BUTT_Y},
    "hammer": {"edge": HAMMER_FACE, "head": (HAMMER_HEAD_Y, 0.02), "butt": HAMMER_BUTT_Y},
}


def tool_points(tool):
    if tool == "rock":
        return {"edge": ROCK_FACE, "head": ROCK_CENTRE, "butt": ROCK_CENTRE}
    ref = TOOL_POINTS[tool]
    return {"edge": Vector((0, *ref["edge"])), "head": Vector((0, *ref["head"])), "butt": Vector((0, ref["butt"], 0))}


def composition(pose, tool="hatchet"):
    apply_pose(pose)
    bpy.context.view_layer.update()
    grip = arm_obj.matrix_world @ arm_obj.pose.bones["GripR"].matrix
    ref = tool_points(tool)
    pts = {
        "edge": grip @ ref["edge"],
        "head": grip @ ref["head"],
        "butt": grip @ ref["butt"],
        "fist": grip @ Vector((0, 0, 0)),
        "wrist": arm_obj.matrix_world @ arm_obj.pose.bones["Hand_R"].head,
        "elbow": arm_obj.matrix_world @ arm_obj.pose.bones["Forearm_R"].head,
    }
    return {fov: {k: screen(v, fov) for k, v in pts.items()} for fov in (40, 50, 75)}


def print_composition(poses, tool="hatchet"):
    for name, pose in poses:
        for fov, pts in composition(pose, tool).items():
            print(f"COMPOSE {name:9s} fov{fov}", " ".join(f"{k}={v}" for k, v in pts.items()), flush=True)


# ---------------------------------------------------------------- export
print("THUMB", [round(v, 4) for v in THUMB_BASE], [round(v, 3) for v in THUMB_DIR], [round(math.degrees(c), 1) for c in THUMB_CURLS], flush=True)
print_composition([("idle", IDLE), ("windup", WINDUP), ("contact", CONTACT), ("rebound", REBOUND), ("settle", SETTLE)])
print_composition([("p-idle", PICK_IDLE), ("p-windup", PICK_WINDUP), ("p-contact", PICK_CONTACT),
                   ("p-rebound", PICK_REBOUND), ("p-settle", PICK_SETTLE)], "pickaxe")
print("ROCK_POINTS", json.dumps({"face": [round(v, 4) for v in ROCK_FACE], "centre": [round(v, 4) for v in ROCK_CENTRE]}), flush=True)
print_composition([("r-idle", ROCK_IDLE), ("r-windup", ROCK_WINDUP), ("r-contact", ROCK_CONTACT),
                   ("r-rebound", ROCK_REBOUND), ("r-settle", ROCK_SETTLE)], "rock")
print_composition([("t-idle", TORCH_IDLE), ("t-windup", TORCH_WINDUP), ("t-contact", TORCH_CONTACT),
                   ("t-rebound", TORCH_REBOUND), ("t-settle", TORCH_SETTLE)], "torch")
print_composition([("h-idle", HAM_IDLE), ("h-windup", HAM_WINDUP), ("h-contact", HAM_CONTACT),
                   ("h-rebound", HAM_REBOUND), ("h-settle", HAM_SETTLE)], "hammer")
apply_pose(IDLE)
if REPORT_ONLY:
    sys.exit(0)
os.makedirs(OUT, exist_ok=True)
os.makedirs(WORK, exist_ok=True)


def export(objects, path, animations, yup=True):
    """Export a GLB.

    Socket-space tools pass yup=False: glTF bone nodes keep Blender bone axes
    (node world = C * M_bone, verified against the exported GripR), so a tool
    authored in bone-local space must keep its raw coordinates to sit under
    the socket node with an identity transform.
    """
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=yup,
                              export_apply=False, export_materials="EXPORT", export_texcoords=True,
                              export_normals=True, export_skins=True, export_animations=animations,
                              export_animation_mode="NLA_TRACKS" if animations else "ACTIONS",
                              export_def_bones=False, export_force_sampling=True, export_vertex_color="ACTIVE", export_frame_step=1,
                              export_optimize_animation_size=True)
    print("Exported", os.path.relpath(path, ROOT), os.path.getsize(path), "bytes", flush=True)

ARMS_GLB = os.path.join(OUT, "fp_arms_proto.glb")
HATCHET_GLB = os.path.join(OUT, "stone_hatchet_proto.glb")
PICKAXE_GLB = os.path.join(OUT, "stone_pickaxe_proto.glb")
ROCK_GLB = os.path.join(OUT, "held_rock_proto.glb")
TORCH_GLB = os.path.join(OUT, "hand_torch_proto.glb")
HAMMER_GLB = os.path.join(OUT, "builders_hammer_proto.glb")
export([arm_obj, arms_obj], ARMS_GLB, True)
export([hatchet_obj], HATCHET_GLB, False, yup=False)
export([pickaxe_obj], PICKAXE_GLB, False, yup=False)
export([rock_obj], ROCK_GLB, False, yup=False)
export([torch_obj], TORCH_GLB, False, yup=False)
export([hammer_obj], HAMMER_GLB, False, yup=False)

manifest = {
    "schema": "tideland-viewmodel-prototype/1",
    "status": "prototype - not approved, not active in public builds",
    "generator": "tools/viewmodel-prototype/build_fp_prototype.py",
    "blender": bpy.app.version_string,
    "license": "Original Tideland work authored procedurally by the generator script; no third-party meshes, textures or game assets.",
    "fps": FPS,
    "assets": {
        "arms": {"file": "fp_arms_proto.glb", "triangles": triangle_count(arms_obj), "bytes": os.path.getsize(ARMS_GLB),
                 "deformBones": len(DEFORM_BONES), "sockets": ["GripR", "GripL"],
                 "materials": [m.name for m in arms_obj.data.materials]},
        "stoneHatchet": {"file": "stone_hatchet_proto.glb", "triangles": triangle_count(hatchet_obj), "bytes": os.path.getsize(HATCHET_GLB),
                          "socket": "GripR", "materials": [m.name for m in hatchet_obj.data.materials]},
        "stonePickaxe": {"file": "stone_pickaxe_proto.glb", "triangles": triangle_count(pickaxe_obj), "bytes": os.path.getsize(PICKAXE_GLB),
                         "socket": "GripR", "materials": [m.name for m in pickaxe_obj.data.materials]},
        "heldRock": {"file": "held_rock_proto.glb", "triangles": triangle_count(rock_obj), "bytes": os.path.getsize(ROCK_GLB),
                     "socket": "GripR", "materials": [m.name for m in rock_obj.data.materials]},
        "handTorch": {"file": "hand_torch_proto.glb", "triangles": triangle_count(torch_obj), "bytes": os.path.getsize(TORCH_GLB),
                      "socket": "GripR", "materials": [m.name for m in torch_obj.data.materials], "fxFlame": list(TORCH_FLAME)},
        "buildersHammer": {"file": "builders_hammer_proto.glb", "triangles": triangle_count(hammer_obj), "bytes": os.path.getsize(HAMMER_GLB),
                           "socket": "GripR", "materials": [m.name for m in hammer_obj.data.materials]},
    },
    "clips": {name: {"frames": frames, "duration": frames / FPS, "loop": loop,
                     "contactTime": (contact / FPS) if contact is not None else None}
              for name, (frames, _keys, loop, contact) in CLIPS.items()},
    "assumptions": [
        "Forearm lengthened to about 0.40 m so the metric hand reaches first-person framing distance.",
        "Full-finger work glove; power grip with fingers and thumb wrapped analytically around the handle (thumb above the index finger).",
        "Left arm is lowered out of view for one-handed tools.",
        "Clip timings fit the existing 0.62 s gather cooldown (swing + impact + recovery).",
        "The pickaxe is one-handed on GripR like the legacy procedural pickaxe; a two-handed grip is not part of this prototype.",
        "The rock is a gather/melee stone held in the right fist (no throw in gameplay); its clips use a looser per-tool finger wrap.",
        "The torch and the builder's hammer only receive hit() from gameplay (0.5 s cooldown; 0.28 s while placing builds), so swing + recovery stays under 0.5 s.",
        "The torch flame is not baked into the GLB: the runtime reuses the game's procedural flame shader at the fxFlame socket point.",
    ],
}
with open(os.path.join(OUT, "viewmodel-proto-manifest.json"), "w", encoding="utf8") as handle:
    json.dump(manifest, handle, indent=2)
    handle.write("\n")
print("Manifest", json.dumps({k: v["triangles"] for k, v in manifest["assets"].items()}), flush=True)


# --------------------------------------------------------- preview renders
def attach_preview(tool_obj):
    arm_obj.data.pose_position = "POSE"
    bpy.context.view_layer.update()
    pb = arm_obj.pose.bones["GripR"]
    for obj in (hatchet_obj, pickaxe_obj, rock_obj, torch_obj, hammer_obj):
        obj.hide_render = obj is not tool_obj
    tool_obj.matrix_world = arm_obj.matrix_world @ pb.matrix

if RENDER_PREVIEWS:
    cam_data = bpy.data.cameras.new("ViewmodelCamera")
    cam_data.sensor_fit = "VERTICAL"
    cam_data.angle_y = math.radians(50)
    cam_data.clip_start = 0.01
    cam = bpy.data.objects.new("ViewmodelCamera", cam_data)
    cam.rotation_euler = (math.radians(90), 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.film_transparent = False
    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    for tool_obj, prefix, poses in (
            (hatchet_obj, "", (("idle", IDLE), ("windup", WINDUP), ("contact", CONTACT), ("rebound", REBOUND), ("lowered", LOWERED))),
            (pickaxe_obj, "pickaxe-", (("idle", PICK_IDLE), ("windup", PICK_WINDUP), ("contact", PICK_CONTACT),
                                       ("rebound", PICK_REBOUND), ("lowered", PICK_LOWERED))),
            (rock_obj, "rock-", (("idle", ROCK_IDLE), ("windup", ROCK_WINDUP), ("contact", ROCK_CONTACT),
                                 ("rebound", ROCK_REBOUND), ("lowered", ROCK_LOWERED))),
            (torch_obj, "torch-", (("idle", TORCH_IDLE), ("windup", TORCH_WINDUP), ("contact", TORCH_CONTACT),
                                   ("rebound", TORCH_REBOUND), ("lowered", TORCH_LOWERED))),
            (hammer_obj, "hammer-", (("idle", HAM_IDLE), ("windup", HAM_WINDUP), ("contact", HAM_CONTACT),
                                     ("rebound", HAM_REBOUND), ("lowered", HAM_LOWERED)))):
        for name, keys in poses:
            apply_pose(keys)
            attach_preview(tool_obj)
            scene.render.filepath = os.path.join(WORK, f"preview-{prefix}{name}.png")
            bpy.ops.render.render(write_still=True)
    apply_pose(IDLE)
    attach_preview(hatchet_obj)
    for obj in (pickaxe_obj, rock_obj, torch_obj, hammer_obj):
        obj.hide_render = False

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, "fp_prototype.blend"))
print("Saved", os.path.join(WORK, "fp_prototype.blend"), flush=True)
