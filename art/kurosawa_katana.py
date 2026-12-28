"""Builds Renji's Kurosawa Katana: blender -b -P art/kurosawa_katana.py
Tip toward +Z, cutting edge toward -Y, origin at the center of the palm. Sizes in metres."""
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TAU = math.tau
BASE, GUARD, TIP = -.14, .14, .94

MATS = {"grip_wrap": ("#21232B", .85, 0), "grip_under": ("#C8C5BC", .8, 0), "guard_iron": ("#2C3039", .45, .8),
        "ring_red": ("#A61C28", .4, .2), "blade_steel": ("#8C95A6", .28, .9), "blade_bevel": ("#DCE4F0", .28, .9)}
verts, faces, mat_of, smooth = [], [], [], []


def add(mat, pts, soft=False):
    i = len(verts)
    verts.extend(Vector(p) for p in pts)
    faces.append(list(range(i, i + len(pts))))
    mat_of.append(mat)
    smooth.append(soft)


def loft(mat, rings, caps=(True, True), soft=False):
    """Rings run counter-clockwise seen from +Z. mat may be a list, one entry per side."""
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            add(mat if isinstance(mat, str) else mat[i], [a[i], a[j], b[j], b[i]], soft)
    for on, ring in zip(caps, (rings[0][::-1], rings[-1])):
        if on:
            add(mat if isinstance(mat, str) else mat[0], ring)


def oval(z, a, b, n=16, power=2.0, y=0.0):
    out = []
    for i in range(n):
        t = TAU * i / n
        c, s = math.cos(t), math.sin(t)
        out.append((a * math.copysign(abs(c) ** (2 / power), c), y + b * math.copysign(abs(s) ** (2 / power), s), z))
    return out


# ---- handle: a waisted oval, wider along the cutting direction ----
def grip(z):
    k = 1 - .1 * math.sin(math.pi * (z - BASE) / (GUARD - BASE))
    return .0125 * k, .0185 * k


loft("grip_under", [oval(z, *grip(z)) for z in (-.128, -.06, 0, .06, .122)], (False, False), True)
turns, seg, width = 4.5, 12, .0105             # two cords wound in opposite directions
z0, z1 = -.122, .118
for hand in (1, -1):
    steps = int(turns * seg)
    row = []
    for i in range(steps + 1):
        t = hand * TAU * i / seg
        z = z0 + (z1 - z0) * i / steps
        a, b = grip(z)
        over = .0032 + .0011 * hand * math.cos(TAU * i / seg)      # each cord passes over, then under
        c, s = math.cos(t), math.sin(t)
        n = Vector((c / a, s / b, 0)).normalized()
        p = Vector((a * c, b * s, z))
        side = Vector((0, 0, width / 2))
        row.append((p - side - n * .003, p - side * .82 + n * over, p + side * .82 + n * over, p + side - n * .003))
    for a, b in zip(row, row[1:]):
        for k in range(3):
            q = [a[k], b[k], b[k + 1], a[k + 1]]
            add("grip_wrap", q if hand > 0 else q[::-1])
for z, h in ((-.128, .012), (.113, .009)):       # tight turns at both ends
    a, b = grip(z)
    loft("grip_wrap", [oval(z - h / 2, a + .001, b + .001), oval(z - h / 3, a + .0052, b + .0052), oval(z + h / 3, a + .0052, b + .0052), oval(z + h / 2, a + .001, b + .001)], (False, False))
# pommel cap and the collar under the guard
loft("guard_iron", [oval(BASE, .009, .014), oval(BASE + .003, .0145, .0205), oval(BASE + .011, .0155, .0215), oval(BASE + .013, .0145, .0205)], (True, False), True)
loft("ring_red", [oval(.1175, .0155, .0215), oval(.119, .0165, .0225), oval(.1275, .0165, .0225), oval(.129, .0155, .0215)], (True, False), True)


# ---- rectangular guard with a chamfer and an inner ring ----
def plate(z, a, b, cut):
    return [(a, -b + cut, z), (a, b - cut, z), (a - cut, b, z), (-a + cut, b, z), (-a, b - cut, z), (-a, -b + cut, z), (-a + cut, -b, z), (a - cut, -b, z)]


loft("guard_iron", [plate(.130, .030, .037, .008), plate(.132, .032, .039, .008), plate(.138, .032, .039, .008), plate(.140, .030, .037, .008)])
for lo, hi, caps in ((.1262, .1345, (True, False)), (.1345, .1427, (False, True))):
    loft("ring_red", [oval(lo, .0185, .0265, 20), oval(hi, .0175, .0255, 20)], caps)
for sx in (-1, 1):                               # four raised studs on the guard
    for sy in (-1, 1):
        ring = lambda z, r: [(sx * .0225 + r * math.cos(TAU * i / 6), sy * .0295 + r * math.sin(TAU * i / 6), z) for i in range(6)]
        loft("blade_steel", [ring(.136, .0036), ring(.1412, .0036), ring(.1424, .002)], (False, True))
# blade collar
loft("ring_red", [oval(.139, .0062, .0185, 12, 3), oval(.166, .0056, .0178, 12, 3)], (False, True))


# ---- blade: ridge line, bright bevel, gentle curve, slanted tip ----
def bend(z):
    """How far the blade leans toward its back."""
    t = max(0, (z - GUARD) / (TIP - GUARD))
    return .030 * t * t


def section(z, w=1.0, thick=1.0, edge=1.0):
    y = bend(z)
    back, ridge, mid, cut = .0145 * w, .0050 * w, -.0065 * w, -.0165 * w * edge
    h = .0042 * thick
    top = back - .0012
    side = [(h * .62, mid), (h, ridge)]
    for g in (.14, .52):                          # the two edges of the groove
        side.append((h * (1 - .38 * g), ridge + (top - ridge) * g))
    side.append((h * .62, top))
    return [(0, y + cut, z)] + [(x, y + v, z) for x, v in side] + [(0, y + back, z)] + [(-x, y + v, z) for x, v in side[::-1]]


STEEL = ["blade_bevel"] + ["blade_steel"] * 10 + ["blade_bevel"]
GROOVE = [("guard_iron" if i in (3, 8) else m) for i, m in enumerate(STEEL)]
N = 22
rings = [section(.158 + (.885 - .158) * i / N, 1 - .16 * i / N, 1 - .22 * i / N) for i in range(N + 1)]
last, tip = rings[-1], Vector((0, bend(TIP) + .0105, TIP))
for f in (.35, .68, .9):                          # the edge sweeps up to meet the back
    z = .885 + (TIP - .885) * f
    k = f ** 1.7
    rings.append([tuple(Vector((p[0] * (1 - f * .8), p[1] - bend(.885) + bend(z), z)).lerp(Vector((0, bend(z) + .0108, z)), k * .93)) for p in last])
loft(GROOVE, rings[:N - 1], (False, False))
loft(STEEL, rings[N - 2:], (False, False))
for i in range(12):
    add(STEEL[i], [rings[-1][i], rings[-1][(i + 1) % 12], tip])

bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new("kurosawa_katana")
me.from_pydata(verts, [], faces)
names = list(MATS)
for n in names:
    color, rough, metal = MATS[n]
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    s = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    c = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    s.inputs["Base Color"].default_value = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c] + [1]
    s.inputs["Roughness"].default_value, s.inputs["Metallic"].default_value = rough, metal
    me.materials.append(m)
me.polygons.foreach_set("material_index", [names.index(m) for m in mat_of])
me.polygons.foreach_set("use_smooth", smooth)
import bmesh
bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
bm.to_mesh(me)
bm.free()
uv = me.uv_layers.new(name="UVMap")
for f in me.polygons:                             # flat projection along each face's main direction
    n = [abs(v) for v in f.normal]
    u, v = [(1, 2), (0, 2), (0, 1)][n.index(max(n))]
    for i in f.loop_indices:
        p = me.vertices[me.loops[i].vertex_index].co
        uv.data[i].uv = (p[u] + .5, p[v] * .9 + .14)
ob = bpy.data.objects.new("kurosawa_katana", me)
bpy.context.scene.collection.objects.link(ob)
me.calc_loop_triangles()
print("katana:", len(me.loop_triangles), "triangles,", "size", [round(v, 4) for v in ob.dimensions], "z", round(min(v.co.z for v in me.vertices), 3), round(max(v.co.z for v in me.vertices), 3))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "kurosawa_katana.blend"), compress=True)
