"""
prep_for_threejs.py: turns a raw model into a game-ready .glb for The Fractured Veil.
Blender 4.2 or later.

Command line (Blender must be on the PATH, or give its full path):
  blender -b -P tools/prep_for_threejs.py -- --mode CHARACTER --asset renji --input renji_raw.fbx
  blender -b -P tools/prep_for_threejs.py -- --mode CHARACTER --asset renji --input renji.blend \
          --clip Idle=idle.fbx --clip Run=run.fbx --clip Attack1=slash.fbx
  blender -b -P tools/prep_for_threejs.py -- --mode WEAPON --asset iron_wraps_R --input wraps.glb --mirror
  blender -b -P tools/prep_for_threejs.py -- --mode ACCESSORY --asset shrine_bell --input bell.obj
  blender -b -P tools/prep_for_threejs.py -- --mode ENVIRONMENT --asset kurosawa_ward --input ward.blend

Inside Blender: open your model, open this file in the Text Editor, edit SETTINGS, press Run Script.
It works on a temporary copy, so the open scene is never changed. Messages go to the system console.

What each mode does
  CHARACTER    turns the model to face -Y, scales it to its exact height, puts the feet center at the
               origin, applies every transform (skeleton and animation included), names the clips.
               Control rigs such as Rigify are baked down to a plain deform skeleton.
  WEAPON       turns the longest side to +Z, scales it to its exact length, puts the palm center of the
               grip at the origin. The blade's broad side runs along Y, with the edge toward -Y.
  ACCESSORY    scales it to its exact size and keeps the file's origin, which should be the attach point.
  ENVIRONMENT  keeps objects, instancing, COL_, Wall_ and MARK_ names; only tidies scale and textures.
"""
import argparse
import math
import os
import re
import subprocess
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Vector

# ------------------------------------ SETTINGS ------------------------------------
MODE = "CHARACTER"        # "CHARACTER" | "WEAPON" | "ACCESSORY" | "ENVIRONMENT"
ASSET = "renji"           # a name from TARGETS below; sets size, budget and output file
INPUT = ""                # .blend .glb .gltf .fbx .obj .vrm*; empty = the open scene (*needs a VRM add-on)
OUTPUT = ""               # empty = the game's own path for ASSET
CLIPS = {}                # extra animation files, for example {"Idle": "C:/anims/idle.fbx"}
TARGET_SIZE = 0.0         # metres; 0 = from TARGETS
GRIP_FROM_BASE = -1.0     # metres from a weapon's lower end to the palm center; -1 = from TARGETS
MIRROR_R_TO_L = False     # also write the _L file of a dual weapon, mirrored from _R
FLIP_TIP = False          # the weapon came out upside down
TURN_DEGREES = 0.0        # extra turn around +Z, for a wrong edge side or facing
ORIGIN = "KEEP"           # accessories: "KEEP" | "CENTER" | "TOP"
DECIMATE = False          # reduce triangles to the top of the budget
MAX_TEXTURE = 2048
DRACO_LEVEL = 6
# ----------------------------------------------------------------------------------

# TARGETS-BEGIN (written by tools/build.mjs from data/assets.json; edit sizes there)
TARGETS = {
    "renji": {"mode":"CHARACTER","height":1.88,"budget":[20000,40000]},
    "akane": {"mode":"CHARACTER","height":1.7,"budget":[20000,40000]},
    "riku": {"mode":"CHARACTER","height":1.86,"budget":[20000,40000]},
    "kuroda": {"mode":"CHARACTER","height":1.85,"budget":[8000,16000]},
    "ramen_vendor": {"mode":"CHARACTER","height":1.78,"budget":[8000,16000]},
    "pawnbroker": {"mode":"CHARACTER","height":1.76,"budget":[8000,16000]},
    "civilian_m": {"mode":"CHARACTER","height":1.78,"budget":[8000,16000]},
    "civilian_f": {"mode":"CHARACTER","height":1.66,"budget":[8000,16000]},
    "drifter": {"mode":"CHARACTER","height":1.94,"budget":[12000,25000]},
    "warden": {"mode":"CHARACTER","height":1.95,"budget":[12000,25000]},
    "captain": {"mode":"CHARACTER","height":1.91,"budget":[12000,25000]},
    "kagero": {"mode":"CHARACTER","height":1.96,"budget":[25000,45000]},
    "soryu": {"mode":"CHARACTER","height":2,"budget":[25000,45000]},
    "vespera": {"mode":"CHARACTER","height":1.82,"budget":[25000,45000]},
    "raizen": {"mode":"CHARACTER","height":2.02,"budget":[25000,45000]},
    "architect": {"mode":"CHARACTER","height":2.18,"budget":[25000,45000]},
    "kurosawa_katana": {"mode":"WEAPON","length":1.08,"grip":0.14,"budget":[1200,4500]},
    "nodachi": {"mode":"WEAPON","length":1.58,"grip":0.26,"budget":[1200,4500]},
    "ashen_staff": {"mode":"WEAPON","length":1.82,"grip":0.95,"budget":[1200,4500]},
    "iron_wraps_R": {"mode":"WEAPON","length":0.3,"grip":0.19,"budget":[1200,4500]},
    "iron_wraps_L": {"mode":"WEAPON","length":0.3,"grip":0.19,"budget":[1200,4500]},
    "warden_spear": {"mode":"WEAPON","length":2.05,"grip":0.85,"budget":[1200,4500]},
    "soryu_banner_spear": {"mode":"WEAPON","length":2.35,"grip":1,"budget":[1200,4500]},
    "reaper_scythe": {"mode":"WEAPON","length":2,"grip":0.8,"budget":[1200,4500]},
    "twin_dagger_R": {"mode":"WEAPON","length":0.44,"grip":0.07,"budget":[1200,4500]},
    "twin_dagger_L": {"mode":"WEAPON","length":0.44,"grip":0.07,"budget":[1200,4500]},
    "crimson_scarf": {"mode":"ACCESSORY","size":0.8,"axis":"z","budget":[1200,4500]},
    "waist_jacket": {"mode":"ACCESSORY","size":0.34,"axis":"x","budget":[1200,4500]},
    "hollow_mask": {"mode":"ACCESSORY","size":0.24,"axis":"z","budget":[1200,4500]},
    "tattered_coat": {"mode":"ACCESSORY","size":1.05,"axis":"z","budget":[1200,4500]},
    "shrine_bell": {"mode":"ACCESSORY","size":0.09,"axis":"z","budget":[1200,4500]},
    "iron_seal": {"mode":"ACCESSORY","size":0.028,"axis":"z","budget":[1200,4500]},
    "kagero_broken_blade": {"mode":"ACCESSORY","size":0.18,"axis":"z","budget":[1200,4500]},
    "kurosawa_ward": {"mode":"ENVIRONMENT"},
    "shirono_sanctum": {"mode":"ENVIRONMENT"},
    "ash_dunes": {"mode":"ENVIRONMENT"},
    "kurogane_spire": {"mode":"ENVIRONMENT"},
    "fractured_dream": {"mode":"ENVIRONMENT"},
    "effect_gate_ring": {"mode":"ENVIRONMENT"},
}
# TARGETS-END

CLIP_NAMES = ["Idle", "IntroAura", "Walk", "Run", "Dash", "Attack1", "Attack2", "Attack3",
              "ParryStance", "SkillCast", "Hit", "Death"]
FOLDERS = {"CHARACTER": "models", "WEAPON": "weapons", "ACCESSORY": "accessories", "ENVIRONMENT": "environments"}
# bone names by the part of the body they drive; the game knows the same ones
SOCKETS = {
    "rightHand": ["mixamorigRightHand", "RightHand", "hand.R", "DEF-hand.R", "J_Bip_R_Hand"],
    "leftHand": ["mixamorigLeftHand", "LeftHand", "hand.L", "DEF-hand.L", "J_Bip_L_Hand"],
    "spine2": ["mixamorigSpine2", "UpperChest", "spine.003", "DEF-spine.003", "J_Bip_C_UpperChest"],
    "head": ["mixamorigHead", "Head", "spine.006", "DEF-spine.006", "J_Bip_C_Head"],
    "hips": ["mixamorigHips", "Hips", "spine", "DEF-spine", "J_Bip_C_Hips"],
    "leftFoot": ["mixamorigLeftFoot", "LeftFoot", "foot.L", "DEF-foot.L", "J_Bip_L_Foot"],
    "leftThigh": ["mixamorigLeftUpLeg", "LeftUpperLeg", "thigh.L", "DEF-thigh.L", "J_Bip_L_UpperLeg"],
    "rightThigh": ["mixamorigRightUpLeg", "RightUpperLeg", "thigh.R", "DEF-thigh.R", "J_Bip_R_UpperLeg"],
    "rightFoot": ["mixamorigRightFoot", "RightFoot", "foot.R", "DEF-foot.R", "J_Bip_R_Foot"],
}
TRANSFORM_PATHS = ("location", "rotation_euler", "rotation_quaternion", "rotation_axis_angle", "scale")
# materials with these words in their name may be half see-through
SEE_THROUGH = re.compile(r"glass|crystal|ghost|spirit|aura|visor|highlight|smoke", re.I)
warnings = []


def warn(text):
    warnings.append(text)
    print("  WARNING:", text)


def stop(text):
    raise SystemExit("prep_for_threejs: " + text)


def is_fx(ob):
    """Halos, crowns and other parts the game moves by itself."""
    return ob.name.upper().startswith("FX_")


def bone_key(name):
    return re.sub(r"^mixamorig\d*", "", re.sub(r"[^a-z0-9]", "", name.lower()))


def find_bone(bones, socket):
    by_key = {}
    for bone in bones:
        by_key.setdefault(bone_key(bone.name), bone)
    return next((by_key[bone_key(n)] for n in SOCKETS[socket] if bone_key(n) in by_key), None)


# ---------------------------------- input and scene ----------------------------------
def import_file(path):
    """Adds a file to the scene and returns the new objects."""
    if not os.path.isfile(path):
        stop(f"file not found: {path}")
    before, ext = set(bpy.data.objects), os.path.splitext(path)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=path)
    elif ext == ".vrm" and hasattr(bpy.ops.import_scene, "vrm"):
        bpy.ops.import_scene.vrm(filepath=path)
    else:
        stop(f"cannot read {ext or 'this file'}. Use .blend, .glb, .gltf, .fbx or .obj")
    return [ob for ob in bpy.data.objects if ob not in before]


def load(path):
    if not path:
        return
    path = os.path.abspath(path)
    if path.lower().endswith(".blend"):
        if not os.path.isfile(path):
            stop(f"file not found: {path}")
        bpy.ops.wm.open_mainfile(filepath=path, load_ui=False)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        import_file(path)


def remove(obs):
    for ob in list(obs):
        bpy.data.objects.remove(ob, do_unlink=True)


def widget_shapes():
    """Meshes that only draw a rig's controls."""
    return {pb.custom_shape for ob in bpy.data.objects if ob.type == "ARMATURE" for pb in ob.pose.bones if pb.custom_shape}


def update():
    bpy.context.view_layer.update()


# -------------------------------------- actions --------------------------------------
def action_curves(action):
    """Every F-curve with its owner, for both old actions and the layered ones of 4.4 and later."""
    if getattr(action, "layers", None):
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in list(bag.fcurves):
                        yield bag.fcurves, curve
    elif hasattr(action, "fcurves"):
        for curve in list(action.fcurves):
            yield action.fcurves, curve


def bone_curves(action):
    return [c for _, c in action_curves(action) if c.data_path.startswith("pose.bones[")]


def clip_name(name):
    name = re.sub(r"\.\d{3}$", "", name.split("|")[-1])
    return next((c for c in CLIP_NAMES if c.lower() == name.lower()), name)


def use_action(ob, action):
    data = ob.animation_data or ob.animation_data_create()
    data.action = action
    if action and hasattr(data, "action_slot") and data.action_slot is None and data.action_suitable_slots:
        data.action_slot = data.action_suitable_slots[0]


def scale_action(action, factor):
    """Pose bone locations are in the skeleton's own units, so they follow its scale."""
    for curves, curve in action_curves(action):
        if curve.data_path.startswith("pose.bones["):
            if curve.data_path.endswith(".location"):
                for key in curve.keyframe_points:
                    key.co.y *= factor
                    key.handle_left.y *= factor
                    key.handle_right.y *= factor
        elif curve.data_path in TRANSFORM_PATHS:
            curves.remove(curve)  # the game moves the whole body; clips stay in place


def collect_clips(rig):
    """Returns {clip name: action} for the actions that move this skeleton."""
    names, found = {b.name for b in rig.data.bones}, {}
    for action in list(bpy.data.actions):
        used = {m.group(1) for c in bone_curves(action) if (m := re.match(r'pose\.bones\["(.+?)"\]', c.data_path))}
        if used & names:
            found.setdefault(clip_name(action.name), action)
    return found


def convert_action(rig, source, action, name):
    """Replays an action from another copy of the skeleton onto this one, frame by frame. The two rest
    poses may differ: an FBX without a mesh often stores the first frame of the motion as its rest pose."""
    def turned(ob):
        return (Matrix.Rotation(facing(ob), 4, "Z") @ ob.matrix_world).to_quaternion()

    scene, out = bpy.context.scene, bpy.data.actions.new(name)
    unit = source.matrix_world.median_scale / rig.matrix_world.median_scale
    root_turn = (turned(rig).inverted() @ turned(source)).to_matrix().to_4x4()
    shared = [b for b in rig.data.bones if b.name in source.data.bones]
    mover = find_bone(shared, "hips") or shared[0]
    change = {}
    for bone in shared:
        other = source.data.bones[bone.name]
        mine = bone.parent.matrix_local.inverted() @ bone.matrix_local if bone.parent else bone.matrix_local
        theirs = other.parent.matrix_local.inverted() @ other.matrix_local if other.parent else root_turn @ other.matrix_local
        theirs.translation *= unit
        change[bone.name] = mine.inverted() @ theirs
    use_action(source, action)
    use_action(rig, None)
    clear_pose(rig)
    rig.animation_data_create().action = out
    last = {}
    for frame in range(int(action.frame_range[0]), int(math.ceil(action.frame_range[1])) + 1):
        scene.frame_set(frame)
        for bone in shared:
            basis = source.pose.bones[bone.name].matrix_basis.copy()
            basis.translation *= unit
            loc, rot, _ = (change[bone.name] @ basis).decompose()
            if bone.name in last:
                rot.make_compatible(last[bone.name])
            last[bone.name] = rot.copy()
            pb = rig.pose.bones[bone.name]
            pb.rotation_mode, pb.rotation_quaternion = "QUATERNION", rot
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            if bone == mover:
                pb.location = loc
                pb.keyframe_insert("location", frame=frame)
    use_action(rig, None)
    clear_pose(rig)
    return out


def import_clips(rig, clips, extra):
    """Adds clips from other files that use the same skeleton."""
    rig.data.pose_position = "POSE"
    names = {b.name for b in rig.data.bones}
    for name, path in extra.items():
        before = set(bpy.data.actions)
        obs = import_file(os.path.abspath(path))
        source = next((ob for ob in obs if ob.type == "ARMATURE"), None)
        actions = sorted((a for a in bpy.data.actions if a not in before and bone_curves(a)), key=lambda a: -a.frame_range[1] + a.frame_range[0])
        if not source or not actions:
            warn(f"{path} has no skeleton animation, so clip {name} was skipped")
        else:
            missing = [b.name for b in source.data.bones if b.name not in names]
            if len(missing) > len(source.data.bones) / 2:
                warn(f"{path} uses another skeleton ({missing[0]}, ...), so clip {name} was skipped")
            else:
                update()
                clips[clip_name(name)] = convert_action(rig, source, actions[0], name)
        remove(obs)


def stack_clips(rig, clips):
    """One NLA track per clip; the exporter names clips after their tracks."""
    data = rig.animation_data_create() if not rig.animation_data else rig.animation_data
    data.action = None
    for track in list(data.nla_tracks):
        data.nla_tracks.remove(track)
    for name, action in clips.items():
        track = data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, int(action.frame_range[0]), action)
        if hasattr(strip, "action_slot") and strip.action_slot is None and strip.action_suitable_slots:
            strip.action_slot = strip.action_suitable_slots[0]
        if name not in CLIP_NAMES:
            warn(f"clip '{name}' is not one the game plays. Known clips: {', '.join(CLIP_NAMES)}")


# ----------------------------------- geometry -----------------------------------
def apply_modifiers(ob, ratio=1.0):
    """Applies everything except the skeleton, and optionally reduces triangles."""
    keys = ob.data.shape_keys
    rigs = [m for m in ob.modifiers if m.type == "ARMATURE"]
    others = [m for m in ob.modifiers if m.type != "ARMATURE" and m.show_viewport]
    if keys:
        warn(f"{ob.name}: its {len(keys.key_blocks) - 1} shape keys are not kept (the game does not use them)")
        ob.shape_key_clear()
    if ratio < 1:
        mod = ob.modifiers.new("Budget", "DECIMATE")
        mod.ratio = ratio
        others.append(mod)
    if ob.data.users > 1:
        ob.data = ob.data.copy()
    if not others:
        return
    for m in rigs:
        m.show_viewport = False
    update()
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    mesh.name = ob.data.name
    ob.data = mesh
    for m in list(ob.modifiers):
        if m.type != "ARMATURE":
            ob.modifiers.remove(m)
    for m in rigs:
        m.show_viewport = True


def triangles(obs):
    total = 0
    for ob in obs:
        if ob.type == "MESH":
            ob.data.calc_loop_triangles()
            total += len(ob.data.loop_triangles)
    return total


def bounds(obs):
    """Exact world bounds. Expects skeletons in their rest pose."""
    low, high = Vector((math.inf,) * 3), Vector((-math.inf,) * 3)
    for ob in obs:
        for v in ob.data.vertices:
            p = ob.matrix_world @ v.co
            for i in range(3):
                low[i], high[i] = min(low[i], p[i]), max(high[i], p[i])
    if low.x == math.inf:
        stop("no meshes found")
    return low, high


def is_uniform(matrix):
    s = matrix.to_scale()
    return max(s) - min(s) < 1e-3 * max(abs(x) for x in s) and matrix.determinant() > 0


def transform_mesh(mesh, matrix):
    mesh.transform(matrix)
    if matrix.determinant() < 0:
        mesh.flip_normals()
    mesh.update()


def apply_all(obs, rig, matrix, clips):
    """Moves everything by `matrix` and leaves every object with a clean, applied transform."""
    if rig:
        rig.data.pose_position = "REST"
    update()
    world = {ob: matrix @ ob.matrix_world for ob in obs}
    floating = {ob: (ob.parent_type, ob.parent_bone) for ob in obs if is_fx(ob) and ob.parent is rig and rig}
    if rig:
        to = world[rig]
        if not is_uniform(to):
            stop("the skeleton has an uneven or negative scale. Apply it in the source file first")
        rig.data.transform(to)
        for action in clips.values():
            scale_action(action, to.median_scale)
    for ob in obs:
        ob.parent = None
        ob.matrix_parent_inverse = Matrix()
        if ob.type == "MESH" and ob not in floating:
            transform_mesh(ob.data, world[ob])
            ob.matrix_basis = Matrix()
        elif ob is rig:
            ob.matrix_basis = Matrix()
    update()
    for ob in obs:
        if rig and ob is not rig:
            ob.parent = rig
            if ob in floating:
                ob.parent_type, ob.parent_bone = floating[ob]
    update()
    for ob in floating:
        ob.matrix_world = world[ob]
    update()


def weights_from_parent(obs, rig):
    """A part parented to a bone becomes a skinned part that follows only that bone."""
    for ob in obs:
        if ob.type != "MESH" or is_fx(ob):
            continue
        skins = [m for m in ob.modifiers if m.type == "ARMATURE"]
        if ob.parent_type == "BONE" and ob.parent is rig and not skins:
            world = ob.matrix_world.copy()
            for group in list(ob.vertex_groups):
                ob.vertex_groups.remove(group)
            ob.vertex_groups.new(name=ob.parent_bone).add(range(len(ob.data.vertices)), 1.0, "REPLACE")
            ob.parent_type = "OBJECT"
            ob.matrix_world = world
        if not skins:
            if not ob.vertex_groups:
                warn(f"{ob.name} is not attached to any bone, so it will not move with the body")
                continue
            ob.modifiers.new("Skeleton", "ARMATURE").object = rig
        else:
            skins[0].object = rig


# -------------------------------- control rigs --------------------------------
def deform_parent(bone, keep):
    """The nearest deform ancestor. Rigify hangs DEF- bones on ORG- bones of the same name."""
    p = bone.parent
    while p:
        for name in (p.name, re.sub(r"^(ORG|MCH)-", "DEF-", p.name)):
            if name in keep and name != bone.name:
                return name
        p = p.parent
    return None


def bake_rig(rig, meshes, clips):
    """Replaces a rig that has controls and constraints with a plain skeleton that moves the same way."""
    scene, deform = bpy.context.scene, [b for b in rig.data.bones if b.use_deform]
    keep = {b.name for b in deform}
    print(f"  Control rig found: baking {len(clips)} clips onto its {len(deform)} deform bones")
    parents = {b.name: deform_parent(b, keep) for b in deform}
    roots = [n for n, p in parents.items() if p is None]
    main = find_bone(deform, "hips")
    if main and main.name in roots:
        for n in roots:
            if n != main.name:
                parents[n] = main.name

    data = bpy.data.armatures.new(rig.data.name + "_game")
    out = bpy.data.objects.new(rig.name + "_game", data)
    scene.collection.objects.link(out)
    out.matrix_world = rig.matrix_world.copy()
    bpy.context.view_layer.objects.active = out
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    out.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for b in deform:
        e = data.edit_bones.new(b.name)
        e.head, e.tail = b.head_local, b.tail_local
        e.align_roll(b.matrix_local.to_3x3().col[2])
    for n, p in parents.items():
        if p:
            data.edit_bones[n].parent = data.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")

    order = sorted(keep, key=lambda n: len(data.bones[n].parent_recursive))
    rest = {n: data.bones[n].matrix_local.copy() for n in order}
    offset = {n: rest[n].inverted() @ rig.data.bones[n].matrix_local for n in order}
    local = {n: (rest[parents[n]].inverted() @ rest[n] if parents[n] else rest[n]).inverted() for n in order}
    rig.data.pose_position = "POSE"
    baked = {}
    for name, action in clips.items():
        use_action(rig, action)
        clear_pose(rig)
        new = bpy.data.actions.new(name + "_baked")
        out.animation_data_create().action = new
        last = {}
        for frame in range(int(action.frame_range[0]), int(math.ceil(action.frame_range[1])) + 1):
            scene.frame_set(frame)
            pose = {n: rig.pose.bones[n].matrix @ offset[n].inverted() for n in order}
            for n in order:
                basis = local[n] @ (pose[parents[n]].inverted() @ pose[n] if parents[n] else pose[n])
                pb, (loc, rot, _) = out.pose.bones[n], basis.decompose()
                if n in last:
                    rot.make_compatible(last[n])
                last[n] = rot.copy()
                pb.rotation_mode, pb.location, pb.rotation_quaternion = "QUATERNION", loc, rot
                pb.keyframe_insert("rotation_quaternion", frame=frame)
                pb.keyframe_insert("location", frame=frame)
        baked[name] = new
    use_action(out, None)
    for ob in meshes:
        world = ob.matrix_world.copy()
        if ob.parent is rig:
            kind, bone = ob.parent_type, re.sub(r"^(ORG|MCH)-", "DEF-", ob.parent_bone)
            ob.parent = out
            if kind == "BONE":
                if bone in keep:
                    ob.parent_type, ob.parent_bone = "BONE", bone
                else:
                    warn(f"{ob.name} was attached to the control bone {ob.parent_bone}; attach it to a deform bone")
            ob.matrix_world = world
        for m in ob.modifiers:
            if m.type == "ARMATURE":
                m.object = out
    remove([rig])
    return out, baked


def clear_pose(rig):
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()


# ----------------------------------- textures -----------------------------------
def image_behind(socket, seen=None):
    """The first image texture feeding a shader input."""
    seen = seen or set()
    for link in socket.links:
        node = link.from_node
        if node in seen:
            continue
        seen.add(node)
        if node.type == "TEX_IMAGE":
            return node.image
        for s in node.inputs:
            image = image_behind(s, seen)
            if image:
                return image
    return None


def is_opaque(image):
    pixels = np.empty(len(image.pixels), np.float32)
    image.pixels.foreach_get(pixels)
    return image.channels < 4 or bool((pixels[3::4] > .98).all())


def fix_alpha(mat, shader):
    """FBX files often mark every texture as see-through, which makes hair and clothes draw in the wrong
    order. Solid textures become solid, and cut-outs get a hard edge. Glass and ghosts stay see-through."""
    alpha, tree = shader.inputs["Alpha"], mat.node_tree
    image = image_behind(alpha)
    if not image or not image.size[0] or SEE_THROUGH.search(mat.name):
        return
    source, node = alpha.links[0].from_socket, alpha.links[0].from_node
    if node.type != "TEX_IMAGE":
        return  # already set up by hand
    for link in list(alpha.links):
        tree.links.remove(link)
    if is_opaque(image):
        alpha.default_value = 1
        return
    base = shader.inputs["Base Color"].links
    if base and base[0].from_node.type == "TEX_IMAGE" and re.sub(r"\.\d{3}$", "", base[0].from_node.image.name) == re.sub(r"\.\d{3}$", "", image.name):
        source = base[0].from_node.outputs["Alpha"]
    cut = tree.nodes.new("ShaderNodeMath")
    cut.operation = "ROUND"  # the glTF exporter reads this as alpha mode MASK
    tree.links.new(source, cut.inputs[0])
    tree.links.new(cut.outputs[0], alpha)
    print(f"  {mat.name}: see-through texture changed to a hard cut-out")


def check_textures(obs):
    done = {}
    for mat in {s.material for ob in obs for s in ob.material_slots if s.material and s.material.node_tree}:
        shader = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not shader:
            warn(f"material {mat.name} has no Principled BSDF, so it may export without its textures")
            continue
        fix_alpha(mat, shader)
        for name, space in (("Base Color", "sRGB"), ("Emission Color", "sRGB"), ("Roughness", "Non-Color"), ("Metallic", "Non-Color"), ("Normal", "Non-Color")):
            socket = shader.inputs.get(name)
            image = socket and image_behind(socket)
            if not image:
                continue
            if done.setdefault(image, space) != space:
                warn(f"{image.name} is used as both color and data")
            elif image.colorspace_settings.name != space:
                print(f"  {image.name}: color space {image.colorspace_settings.name} -> {space}")
                image.colorspace_settings.name = space
    for image in done:
        w, h = image.size
        if not w:
            warn(f"texture {image.name} could not be loaded")
        elif max(w, h) > MAX_TEXTURE:
            k = MAX_TEXTURE / max(w, h)
            image.scale(max(1, round(w * k)), max(1, round(h * k)))
            print(f"  {image.name}: {w}x{h} -> {image.size[0]}x{image.size[1]}")
        elif max(w, h) < 1024:
            warn(f"texture {image.name} is only {w}x{h}; 1024 to 2048 is expected")


# ------------------------------------ export ------------------------------------
def export(path):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    options = dict(
        filepath=path, export_format="GLB", export_yup=True, export_apply=True, export_animations=True,
        export_animation_mode="NLA_TRACKS", export_anim_slide_to_zero=True, export_force_sampling=True,
        export_optimize_animation_size=True, export_skins=True, export_morph=False, export_extras=True,
        export_cameras=False, export_lights=False, export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=DRACO_LEVEL, export_draco_position_quantization=14,
        export_draco_normal_quantization=10, export_draco_texcoord_quantization=12)
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in options.items() if k in known})


def report(path, size_label, size, target, tris, budget, clips=()):
    print(f"\n  File:      {path} ({os.path.getsize(path) / 1024:.0f} KB)")
    if size is not None:
        print(f"  {size_label + ':':<10} {size:.3f} m" + (f" (target {target:.3f} m)" if target else ""))
    if budget:
        low, high = budget
        state = "within" if low <= tris <= high else "OVER" if tris > high else "under"
        print(f"  Triangles: {tris:,} ({state} the budget of {low:,} to {high:,})")
        if tris > high:
            warn("too many triangles. Simplify the model, or run again with --decimate")
    else:
        print(f"  Triangles: {tris:,}")
    if clips:
        print(f"  Clips:     {', '.join(clips)}")


# ------------------------------------- modes -------------------------------------
def gather(rigged):
    """Keeps the meshes (and skeleton) that belong to the asset and removes the rest."""
    widgets, visible = widget_shapes(), []
    for ob in bpy.data.objects:
        if ob.type == "CURVE" or ob.type == "FONT" or ob.type == "SURFACE":
            warn(f"{ob.name} is a {ob.type.lower()} and was left out. Convert it to a mesh first")
        if ob.type == "MESH" and ob not in widgets and not ob.name.startswith(("WGT", "Icosphere")) and not ob.hide_render:
            visible.append(ob)
    rigs = [ob for ob in bpy.data.objects if ob.type == "ARMATURE"]
    used = {m.object for ob in visible for m in ob.modifiers if m.type == "ARMATURE" and m.object} | {ob.parent for ob in visible if ob.parent in rigs}
    rigs = [r for r in rigs if r in used]
    if len(rigs) > 1:
        stop(f"found {len(rigs)} skeletons ({', '.join(r.name for r in rigs)}). Keep one")
    if rigged and not rigs:
        stop("this character has no skeleton. Rig it first, for example with Mixamo or Rigify")
    if not visible:
        stop("no meshes found")
    return visible, rigs[0] if rigs else None


def finish_scene(keep):
    """Drops every object that is not exported."""
    remove(ob for ob in bpy.data.objects if ob not in keep)


def reduce(meshes, budget, decimate):
    for ob in meshes:
        apply_modifiers(ob)
    tris = triangles(meshes)
    if decimate and budget and tris > budget[1]:
        for ob in meshes:
            apply_modifiers(ob, budget[1] / tris * .99)
        print(f"  Reduced from {tris:,} to {triangles(meshes):,} triangles")


def settle(meshes, rig):
    """Rest pose, no object animation, modifiers' source state."""
    if rig:
        rig.data.pose_position = "REST"
    for ob in meshes:
        ob.animation_data_clear()
    update()


def between(rig, left, right):
    """World positions of a left and a right joint, or None."""
    a, b = find_bone(rig.data.bones, left), find_bone(rig.data.bones, right)
    return (rig.matrix_world @ a.head_local, rig.matrix_world @ b.head_local) if a and b else None


def facing(rig):
    """The turn around Z, in steps of 90 degrees, that makes a character face -Y. It reads the hip joints,
    because feet can be mid-stride."""
    pair = between(rig, "leftThigh", "rightThigh")
    if not pair:
        warn("could not find the thigh bones, so the facing was not checked")
        return 0.0
    side = pair[0] - pair[1]
    return round(-math.atan2(side.y, side.x) / (math.pi / 2)) * math.pi / 2


def prep_character(cfg):
    meshes, rig = gather(True)
    clips = collect_clips(rig)
    if any(pb.constraints for pb in rig.pose.bones) or any(b.name.startswith("DEF-") for b in rig.data.bones):
        settle(meshes, None)
        rig, clips = bake_rig(rig, meshes, clips)
    import_clips(rig, clips, cfg.clips)
    use_action(rig, None)
    clear_pose(rig)
    settle(meshes, rig)
    finish_scene(meshes + [rig])
    weights_from_parent(meshes, rig)
    reduce(meshes, cfg.budget, cfg.decimate)
    settle(meshes, rig)

    hips, head = find_bone(rig.data.bones, "hips"), find_bone(rig.data.bones, "head")
    if hips and head and (rig.matrix_world @ head.head_local).z <= (rig.matrix_world @ hips.head_local).z:
        stop("the character is not standing up along +Z")
    turn = facing(rig)
    if turn:
        print(f"  Turned {math.degrees(turn):.0f} degrees to face -Y")
    apply_all(meshes + [rig], rig, Matrix.Rotation(turn + math.radians(cfg.turn), 4, "Z"), clips)
    body = [ob for ob in meshes if not is_fx(ob)]
    low, high = bounds(body)
    k = cfg.size / (high.z - low.z)
    pair = between(rig, "leftFoot", "rightFoot")
    feet = (pair[0] + pair[1]) / 2 if pair else (low + high) / 2
    apply_all(meshes + [rig], rig, Matrix.Scale(k, 4) @ Matrix.Translation((-feet.x, -feet.y, -low.z)), clips)
    print(f"  Scaled by {k:.4f}")

    lost = [f"{s} ({', '.join(SOCKETS[s][:4])})" for s in SOCKETS if not find_bone(rig.data.bones, s)]
    if lost:
        warn("the game needs these bones and could not find them: " + "; ".join(lost))
    if not clips:
        warn("no animation clips. The game will use its built-in moves")
    check_textures(meshes)
    low, high = bounds(body)
    rig.data.pose_position = "POSE"
    stack_clips(rig, clips)
    if clips:
        bpy.context.scene.frame_start = 0
    export(cfg.output)
    report(cfg.output, "Height", high.z - low.z, cfg.size, triangles(meshes), cfg.budget, list(clips))


def prep_prop(cfg):
    """Weapons and accessories."""
    meshes, rig = gather(False)
    if rig:
        use_action(rig, None)
        clear_pose(rig)
    settle(meshes, rig)
    finish_scene(meshes + ([rig] if rig else []))
    if rig:
        weights_from_parent(meshes, rig)
    reduce(meshes, cfg.budget, cfg.decimate)
    everything = meshes + ([rig] if rig else [])
    apply_all(everything, rig, Matrix(), {})
    solid = [ob for ob in meshes if not is_fx(ob)]
    low, high = bounds(solid)
    size = high - low
    spin = Matrix.Rotation(math.radians(cfg.turn), 4, "Z")

    if cfg.mode == "WEAPON":
        long = max(range(3), key=lambda i: size[i])
        broad = max((i for i in range(3) if i != long), key=lambda i: size[i])
        z, y = Vector((0, 0, 0)), Vector((0, 0, 0))
        z[long], y[broad] = -1 if cfg.flip else 1, 1
        # rows are the new axes; X follows from the other two, so nothing is mirrored
        apply_all(everything, rig, spin @ Matrix((y.cross(z), y, z)).to_4x4(), {})
        low, high = bounds(solid)
        k = cfg.size / (high.z - low.z)
        # the grip is a thin slice around the palm; its middle becomes the origin
        grip = low.z + cfg.grip / k
        slab = [v.co for ob in solid for v in ob.data.vertices if abs(v.co.z - grip) < .05 / k]
        mid = Vector(((min(p.x for p in slab) + max(p.x for p in slab)) / 2, (min(p.y for p in slab) + max(p.y for p in slab)) / 2)) if slab else ((low + high) / 2).to_2d()
        move = Vector((-mid.x, -mid.y, -grip))
        label = "Length"
    else:
        axis = "xyz".index(cfg.axis)
        k, label = cfg.size / size[axis], "Size " + cfg.axis.upper()
        center = (low + high) / 2
        origin = {"KEEP": Vector(), "CENTER": center, "TOP": Vector((center.x, center.y, high.z))}[cfg.origin]
        if cfg.origin == "KEEP" and any(low[i] - size.length / 2 > 0 or high[i] + size.length / 2 < 0 for i in range(3)):
            warn("the file's origin is far from the mesh, so the mesh center was used. Set the attach point as the origin, or use --origin TOP")
            origin = center
        move = -origin
        apply_all(everything, rig, spin, {})
        move = spin @ move
    apply_all(everything, rig, Matrix.Scale(k, 4) @ Matrix.Translation(move), {})
    check_textures(meshes)
    low, high = bounds(solid)
    final = (high - low)["xyz".index("z" if cfg.mode == "WEAPON" else cfg.axis)]
    export(cfg.output)
    report(cfg.output, label, final, cfg.size, triangles(meshes), cfg.budget)
    if cfg.mode == "WEAPON":
        print(f"  Origin:    palm center, {-low.z:.3f} m above the lower end")

    if cfg.mirror:
        folder, name = os.path.split(cfg.output)
        left = re.sub(r"_R(\.\w+)$", r"_L\1", name)
        if left == name:
            stop("--mirror needs an output name that ends in _R.glb")
        if rig:
            stop("--mirror does not support weapons with bones. Mirror it in the source file")
        flip = Matrix.Diagonal((-1, 1, 1, 1))
        for ob in meshes:
            if is_fx(ob):
                ob.matrix_world = flip @ ob.matrix_world @ flip
                transform_mesh(ob.data, flip)
            else:
                transform_mesh(ob.data, flip)
        update()
        path = os.path.join(folder, left)
        export(path)
        report(path, label, final, cfg.size, triangles(meshes), cfg.budget)


def prep_environment(cfg):
    widgets = widget_shapes()
    remove(ob for ob in bpy.data.objects if ob.type in ("CAMERA", "LIGHT", "SPEAKER", "LIGHT_PROBE") or ob in widgets)
    update()
    meshes = [ob for ob in bpy.data.objects if ob.type == "MESH"]
    if not meshes:
        stop("no meshes found")
    kept = 0
    for ob in meshes:
        s = ob.scale
        if max(abs(x - 1) for x in s) < 1e-5:
            continue
        # shared meshes stay shared, so repeated props cost one upload
        if ob.data.users > 1 or ob.children or ob.animation_data or ob.modifiers or min(s) <= 0:
            kept += 1
            continue
        ob.data.transform(Matrix.Diagonal((*s, 1)))
        ob.scale = (1, 1, 1)
    update()
    check_textures(meshes)
    solid = [ob for ob in meshes if ob.name.startswith(("COL_", "Wall_"))]
    marks = [ob.name for ob in bpy.data.objects if ob.name.startswith("MARK_")]
    low, high = bounds([ob for ob in meshes if not ob.name.startswith("COL_")] or meshes)
    export(cfg.output)
    graph = bpy.context.evaluated_depsgraph_get()
    tris = 0
    for ob in meshes:
        ev = ob.evaluated_get(graph)
        mesh = ev.to_mesh()
        mesh.calc_loop_triangles()
        tris += len(mesh.loop_triangles)
        ev.to_mesh_clear()
    report(cfg.output, "", None, 0, tris, None)
    print(f"  Size:      {high.x - low.x:.1f} x {high.y - low.y:.1f} m, {high.z - low.z:.1f} m tall")
    print(f"  Colliders: {len(solid)} (names starting with COL_ or Wall_)")
    print(f"  Markers:   {', '.join(marks) or 'none'}")
    if kept:
        print(f"  {kept} objects keep their own scale because their mesh is shared, animated or has children")
    if not solid:
        warn("nothing is named COL_ or Wall_, so players will walk through everything")
    if low.z > .5 or high.z < 0:
        warn("the ground should be at Z = 0")


# -------------------------------------- run --------------------------------------
def parse(argv):
    p = argparse.ArgumentParser(prog="prep_for_threejs")
    p.add_argument("--mode", type=str.upper, choices=list(FOLDERS))
    p.add_argument("--asset", default=ASSET)
    p.add_argument("--input", default=INPUT)
    p.add_argument("--output", default=OUTPUT)
    p.add_argument("--clip", action="append", default=[], metavar="NAME=FILE")
    p.add_argument("--size", type=float, default=TARGET_SIZE)
    p.add_argument("--grip", type=float, default=GRIP_FROM_BASE)
    p.add_argument("--axis", choices=["x", "y", "z"])
    p.add_argument("--mirror", action="store_true", default=MIRROR_R_TO_L)
    p.add_argument("--flip", action="store_true", default=FLIP_TIP)
    p.add_argument("--turn", type=float, default=TURN_DEGREES)
    p.add_argument("--origin", type=str.upper, choices=["KEEP", "CENTER", "TOP"], default=ORIGIN)
    p.add_argument("--decimate", action="store_true", default=DECIMATE)
    cfg = p.parse_args(argv)
    row = TARGETS.get(cfg.asset, {})
    cfg.mode = cfg.mode or (row.get("mode") if argv else None) or MODE
    if row and row["mode"] != cfg.mode:
        stop(f"{cfg.asset} is a {row['mode']} asset, but the mode is {cfg.mode}")
    if not row and cfg.mode != "ENVIRONMENT" and not cfg.size:
        stop(f"unknown asset '{cfg.asset}'. Give --size in metres, or use one of: {', '.join(TARGETS)}")
    cfg.size = cfg.size or row.get("height") or row.get("length") or row.get("size") or 0
    cfg.grip = cfg.grip if cfg.grip >= 0 else row.get("grip", 0)
    cfg.axis = cfg.axis or row.get("axis", "z")
    cfg.budget = row.get("budget")
    bad = [c for c in cfg.clip if "=" not in c]
    if bad:
        stop(f"write clips as Name=file, not '{bad[0]}'")
    cfg.clips = {**CLIPS, **dict(c.split("=", 1) for c in cfg.clip)}
    if not cfg.output:
        here = os.path.dirname(os.path.abspath(__file__))
        root = os.path.dirname(here) if os.path.basename(here) == "tools" else here
        cfg.output = os.path.join(root, "assets", FOLDERS[cfg.mode], cfg.asset + ".glb")
    cfg.output = os.path.abspath(cfg.output)
    if cfg.input and os.path.abspath(cfg.input) == cfg.output:
        stop("the output would overwrite the input. Give another --output")
    return cfg


def run_on_copy():
    """From the Text Editor: process a temporary copy in a second Blender, leaving this scene alone."""
    folder = tempfile.mkdtemp(prefix="fractured_veil_")
    scene, script = os.path.join(folder, "scene.blend"), os.path.join(folder, "prep_for_threejs.py")
    text = next((t for t in bpy.data.texts if "TARGETS-BEGIN" in t.as_string()), None)
    source = text.as_string() if text else open(__file__, encoding="utf-8").read()
    with open(script, "w", encoding="utf-8") as f:
        f.write(source)
    output = OUTPUT
    if not output:
        disk = bpy.path.abspath(text.filepath) if text and text.filepath else __file__
        if os.path.basename(os.path.dirname(disk)) != "tools":
            stop("set OUTPUT, because this script is not running from the game's tools folder")
        output = os.path.join(os.path.dirname(os.path.dirname(disk)), "assets", FOLDERS[MODE], ASSET + ".glb")
    bpy.ops.wm.save_as_mainfile(filepath=scene, copy=True)
    done = subprocess.run([bpy.app.binary_path, "-b", "--python-exit-code", "1", "-P", script, "--",
                           "--mode", MODE, "--input", INPUT or scene, "--output", output], check=False)
    print("Finished." if done.returncode == 0 else "Failed. See the messages above.")


def main():
    if bpy.app.version < (4, 2, 0):
        stop(f"needs Blender 4.2 or later, this is {bpy.app.version_string}")
    if not bpy.app.background:
        run_on_copy()
        return
    cfg = parse(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    print(f"\nPreparing {cfg.asset} as {cfg.mode}")
    load(cfg.input)
    bpy.context.scene.frame_set(bpy.context.scene.frame_start)
    {"CHARACTER": prep_character, "WEAPON": prep_prop, "ACCESSORY": prep_prop, "ENVIRONMENT": prep_environment}[cfg.mode](cfg)
    print(f"  Done with {len(warnings)} warning{'' if len(warnings) == 1 else 's'}.\n")


if __name__ == "__main__":
    main()
