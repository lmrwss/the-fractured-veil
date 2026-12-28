"""Builds Kurosawa Ward and its gate frame, bakes the night light, and saves two .blend files.

  blender -b -P art/kurosawa_ward.py               build and bake
  blender -b -P art/kurosawa_ward.py -- --draft    quick, noisy bake

Then run tools/prep_for_threejs.py on art/kurosawa_ward.blend and art/effect_gate_ring.blend.
Everything is written in game coordinates (x east, y up, z south); to_blender() turns them.
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "textures")
DRAFT = "--draft" in sys.argv
rng = random.Random(11)
TAU = math.tau

# name: color, texture, tile size (m), roughness, metallic, glow strength
MATS = {
    "asphalt": ("#FFFFFF", "asphalt", 6, .55, 0, 0), "paving": ("#FFFFFF", "paving", 3, .6, 0, 0),
    "plaza": ("#FFFFFF", "plaza", 0, .6, 0, 0), "moss": ("#FFFFFF", "moss", 5, .95, 0, 0),
    "stone": ("#FFFFFF", "stone", 2, .8, 0, 0), "brick": ("#FFFFFF", "brick", 2.4, .85, 0, 0),
    "wall_slate": ("#5E6880", "plaster", 5, .85, 0, 0), "wall_plum": ("#6B5670", "plaster", 5, .85, 0, 0),
    "wall_cream": ("#A89C88", "plaster", 5, .85, 0, 0), "wall_teal": ("#48686E", "plaster", 5, .85, 0, 0),
    "wall_rust": ("#8A5A4C", "plaster", 5, .85, 0, 0), "wall_ink": ("#39405A", "plaster", 5, .85, 0, 0),
    "concrete": ("#7C808C", "plaster", 4, .9, 0, 0), "paint": ("#A9AEB8", "plaster", 3, .6, 0, 0),
    "wood": ("#FFFFFF", "wood", 1.6, .75, 0, 0), "wood_dark": ("#6A5A58", "wood", 1.6, .75, 0, 0),
    "torii": ("#D0483C", "plaster", 3, .6, 0, 0), "rooftile": ("#FFFFFF", "rooftile", 1.6, .5, 0, 0),
    "shutter": ("#FFFFFF", "shutter", 2.4, .5, 0, 0), "leaf": ("#FFFFFF", "leaf", 1.6, .9, 0, 0),
    "trunk": ("#5A4A44", "wood", 1.2, .9, 0, 0), "bamboo": ("#8E9A5C", "wood", 1, .7, 0, 0),
    "metal": ("#3A404E", None, 1, .45, .6, 0), "metal_pale": ("#9AA2B0", None, 1, .5, .3, 0),
    "glass": ("#141C2E", None, 1, .12, 0, 0), "rubber": ("#15161C", None, 1, .9, 0, 0),
    "cloth_red": ("#A83240", None, 1, .9, 0, 0), "cloth_indigo": ("#33406E", None, 1, .9, 0, 0),
    "cloth_cream": ("#D8CDB6", None, 1, .9, 0, 0), "gold": ("#C99A4A", None, 1, .35, .8, 0),
    "poster": ("#FFFFFF", "signs", 0, .8, 0, 0),
    "windows": ("#000000", "windows", 0, .4, 0, .62), "shops": ("#000000", "shops", 0, .3, 0, .85),
    "signs": ("#000000", "signs", 0, .4, 0, .8),
    "glow_warm": ("#FFB46A", None, 1, .5, 0, 1.7), "glow_red": ("#FF3A4E", None, 1, .5, 0, 1.7),
    "glow_cyan": ("#4FD8FF", None, 1, .5, 0, 1.5), "glow_violet": ("#A06BFF", None, 1, .5, 0, 1.7),
    "glow_white": ("#DDE8FF", None, 1, .5, 0, 1.4),
}
GLOWS = {k for k, v in MATS.items() if v[5]}
WALLS = ["wall_slate", "wall_plum", "wall_cream", "wall_teal", "wall_rust", "wall_ink", "brick"]


class Builder:
    def __init__(self):
        self.faces, self.cols, self.marks, self.lamps = [], [], [], []

    def quad(self, mat, pts, uv=None, light=1.0):
        """Corners counter-clockwise seen from outside. uv in tiles; default is metres / tile size."""
        pts = [Vector(p) for p in pts]
        n = (pts[1] - pts[0]).cross(pts[-1] - pts[0])
        if n.length < 1e-9:
            return
        if uv is None:
            t = MATS[mat][2] or 1
            n.normalize()
            if abs(n.y) > .75:
                uv = [(p.x / t, -p.z / t) for p in pts]
            else:
                side = Vector((n.z, 0, -n.x)).normalized()
                uv = [(p.dot(side) / t, p.y / t) for p in pts]
        self.faces.append((mat, pts, uv, light))

    def col(self, x0, x1, z0, z1, h=4.0, y0=0.0):
        self.cols.append((x0, x1, y0, h, z0, z1))


B = Builder()


class Frame:
    """A wall to build on: u runs right, y up, d out toward the viewer."""

    def __init__(self, x, z, nx, nz):
        self.o, self.n, self.u = Vector((x, 0, z)), Vector((nx, 0, nz)).normalized(), None
        self.u = Vector((self.n.z, 0, -self.n.x))

    def at(self, u, y, d):
        p = self.o + self.u * u + self.n * d
        return Vector((p.x, y, p.z))

    def quad(self, mat, u0, u1, y0, y1, d, uv=None, light=1.0):
        B.quad(mat, [self.at(u0, y0, d), self.at(u1, y0, d), self.at(u1, y1, d), self.at(u0, y1, d)], uv, light)

    def box(self, mat, u0, u1, y0, y1, d0, d1, skip="", light=1.0):
        """skip: letters of faces to leave out: f(ront) b(ack) l r t(op) d(own)"""
        a = self.at
        c = {"f": [(u0, y0, d1), (u1, y0, d1), (u1, y1, d1), (u0, y1, d1)], "b": [(u1, y0, d0), (u0, y0, d0), (u0, y1, d0), (u1, y1, d0)],
             "l": [(u0, y0, d0), (u0, y0, d1), (u0, y1, d1), (u0, y1, d0)], "r": [(u1, y0, d1), (u1, y0, d0), (u1, y1, d0), (u1, y1, d1)],
             "t": [(u0, y1, d1), (u1, y1, d1), (u1, y1, d0), (u0, y1, d0)], "d": [(u0, y0, d0), (u1, y0, d0), (u1, y0, d1), (u0, y0, d1)]}
        for k, v in c.items():
            if k not in skip:
                B.quad(mat, [a(*p) for p in v], None, light)

    def solid(self, u0, u1, d0, d1, h=4.0):
        p = [self.at(u, 0, d) for u in (u0, u1) for d in (d0, d1)]
        B.col(min(v.x for v in p), max(v.x for v in p), min(v.z for v in p), max(v.z for v in p), h)


FLAT = Frame(0, 0, 0, 1)      # u = x, d = z


def box(mat, x0, x1, y0, y1, z0, z1, skip="", light=1.0):
    FLAT.box(mat, x0, x1, y0, y1, z0, z1, skip, light)


def cell(cols, rows, i, x0=0., y0=0., x1=1., y1=1.):
    """uv corners of a picture cell; y0..y1 measured from the top of the image"""
    w, h = (x1 - x0) / cols, (y1 - y0) / rows
    x, y = x0 + i % cols * w, y0 + i // cols * h
    e = .0012
    return [(x + e, 1 - y - h + e), (x + w - e, 1 - y - h + e), (x + w - e, 1 - y - e), (x + e, 1 - y - e)]


tall_sign = lambda i: cell(8, 1, i % 8, 0, 0, 1, .5)
wide_sign = lambda i: cell(2, 4, i % 8, 0, .5, 1, .875)
poster = lambda i: cell(8, 1, i % 8, 0, .875, 1, 1)
window_pic = lambda i: cell(4, 4, i % 16)
shop_pic = lambda i: cell(2, 4, i % 8)


def tube(mat, a, b, r, seg=6, r2=None, caps=False):
    a, b = Vector(a), Vector(b)
    r2 = r if r2 is None else r2
    ax = (b - a).normalized()
    s = ax.cross(Vector((0, 1, 0)) if abs(ax.y) < .9 else Vector((1, 0, 0))).normalized()
    t = ax.cross(s)
    ring = lambda c, q: [c + (s * math.cos(TAU * i / seg) + t * math.sin(TAU * i / seg)) * q for i in range(seg)]
    A, C = ring(a, r), ring(b, r2)
    for i in range(seg):
        j = (i + 1) % seg
        B.quad(mat, [A[i], A[j], C[j], C[i]])
    if caps:
        for i in range(1, seg - 1, 2):
            k = (i + 2) % seg
            B.quad(mat, [C[0], C[i], C[i + 1], C[k]] if k else [C[0], C[i], C[i + 1]])
            B.quad(mat, [A[0], A[k], A[i + 1], A[i]] if k else [A[0], A[i + 1], A[i]])


def cable(a, b, sag, r=.018, n=7):
    a, b = Vector(a), Vector(b)
    p = [a.lerp(b, i / n) - Vector((0, sag * 4 * (i / n) * (1 - i / n), 0)) for i in range(n + 1)]
    for q, w in zip(p, p[1:]):
        tube("rubber", q, w, r, 3)


def lantern(x, y, z, r=.2, h=.42, mat="glow_red"):
    """Paper lantern: three stacked rings with dark caps."""
    for y0, y1, r0, r1 in ((0, .25, .7, 1), (.25, .75, 1, 1), (.75, 1, 1, .7)):
        tube(mat, (x, y + h * y0, z), (x, y + h * y1, z), r * r0, 8, r * r1)
    tube("rubber", (x, y - .04, z), (x, y + .01, z), r * .72, 8, caps=True)
    tube("rubber", (x, y + h - .01, z), (x, y + h + .04, z), r * .72, 8, caps=True)


# --------------------------------- buildings ---------------------------------
def window(f, u, y, w, h, lit, sill=True):
    if lit:
        f.quad("windows", u, u + w, y, y + h, .03, window_pic(rng.randrange(16)))
    else:
        f.quad("glass", u, u + w, y, y + h, .03)
    t = .06
    for a in ((u - t, u, y - t, y + h + t), (u + w, u + w + t, y - t, y + h + t), (u, u + w, y + h, y + h + t), (u, u + w, y - t, y)):
        f.box("metal", *a, 0, .09, "b")
    f.box("metal", u + w / 2 - .025, u + w / 2 + .025, y, y + h, .03, .07, "btd")
    if sill:
        f.box("concrete", u - .12, u + w + .12, y - t - .07, y - t, 0, .2, "b")


def ac_unit(f, u, y):
    f.box("metal_pale", u, u + .8, y, y + .55, .08, .42)
    f.quad("metal", u + .08, u + .5, y + .07, y + .48, .425)
    f.box("metal", u + .05, u + .1, y - .15, y, 0, .4)
    f.box("metal", u + .7, u + .75, y - .15, y, 0, .4)


def awning(f, u0, u1, y, out, mat):
    n = max(2, round((u1 - u0) / .55))
    w = (u1 - u0) / n
    for i in range(n):
        m = mat if i % 2 else "cloth_cream"
        a, b = u0 + i * w, u0 + (i + 1) * w
        B.quad(m, [f.at(a, y - .42, out), f.at(b, y - .42, out), f.at(b, y, .05), f.at(a, y, .05)])
        B.quad(m, [f.at(a, y, .05), f.at(b, y, .05), f.at(b, y - .42, out), f.at(a, y - .42, out)][::1] if False else [f.at(b, y - .44, out), f.at(a, y - .44, out), f.at(a, y - .02, .05), f.at(b, y - .02, .05)])
        f.quad(m, a, b, y - .62, y - .42, out)
        B.quad(m, [f.at(b, y - .62, out - .01), f.at(a, y - .62, out - .01), f.at(a, y - .42, out - .01), f.at(b, y - .42, out - .01)])


def hanging_sign(f, u, y, h, i, out=.95):
    w = h / 4
    f.box("metal", u - .07, u + .07, y, y + h, .2, .2 + w, "lr")
    uv = tall_sign(i)
    a = f.at
    B.quad("signs", [a(u - .07, y, .2), a(u - .07, y, .2 + w), a(u - .07, y + h, .2 + w), a(u - .07, y + h, .2)], uv)
    B.quad("signs", [a(u + .07, y, .2 + w), a(u + .07, y, .2), a(u + .07, y + h, .2), a(u + .07, y + h, .2 + w)], uv)
    for q in (.12, .88):
        f.box("metal", u - .03, u + .03, y + h * q - .03, y + h * q + .03, 0, .2)


def shopfront(f, u0, u1, pic, sign, cover):
    """Lit window, door and sign band, 3.3 m high."""
    m, d = .3, u1 - 1.45
    f.box("concrete", u0 + m, d - .1, 0, .45, 0, .12, "b")
    f.quad("shops", u0 + m, d - .1, .45, 2.45, .05, shop_pic(pic))
    n = max(2, round((d - u0) / 1.3))
    for i in range(n + 1):
        u = u0 + m + (d - .1 - u0 - m) * i / n
        f.box("metal", u - .035, u + .035, .45, 2.45, .05, .12, "btd")
    uv = shop_pic(pic)
    k = .28
    f.quad("shops", d, d + 1.05, .08, 2.45, .04, [uv[0], (uv[0][0] + (uv[1][0] - uv[0][0]) * k, uv[1][1]), (uv[0][0] + (uv[1][0] - uv[0][0]) * k, uv[2][1]), uv[3]])
    for a in ((d - .07, d, 0, 2.52), (d + 1.05, d + 1.12, 0, 2.52)):
        f.box("metal", *a, 0, .14, "b")
    f.box("metal", d, d + 1.05, 1.0, 1.06, .04, .1, "b")
    f.box("metal", u0 + m, d + 1.12, 2.45, 2.55, 0, .14, "b")
    f.box("metal", u0 + .15, u1 - .15, 2.62, 3.24, 0, .16, "bf")
    w = (u1 - u0 - .3)
    c, half = (u0 + u1) / 2, min(w, 3.4) / 2
    f.quad("metal", u0 + .15, u1 - .15, 2.62, 3.24, .16)
    f.quad("signs", c - half, c + half, 2.64, 3.22, .175, wide_sign(sign))
    if cover:
        awning(f, u0 + .1, u1 - .1, 2.6, 1.0, cover)


def building(f, u0, u1, H, wall, ground, depth=5.0, lit=.45, sign=None, back=False):
    """One house front with everything on it."""
    w = u1 - u0
    f.box(wall, u0, u1, 0, H, -depth, 0, "bd")
    f.box("concrete", u0 - .02, u1 + .02, H, H + .55, -.3, .1, "")
    f.box("concrete", u0, u1, 3.32, 3.5, 0, .14, "b")
    if ground == "shop":
        shopfront(f, u0, u1, rng.randrange(8), rng.randrange(8), rng.choice([None, "cloth_red", "cloth_indigo"]))
    elif ground == "shutter":
        c = u0 + .5
        f.quad("shutter", c, u1 - .5, .05, 2.7, .04)
        for a in ((c - .1, c, 0, 2.95), (u1 - .5, u1 - .4, 0, 2.95), (c, u1 - .5, 2.7, 2.95)):
            f.box("metal", *a, 0, .16, "b")
        f.quad("poster", c + .3, c + 1.1, 1.1, 1.9, .05, poster(rng.randrange(8)))
    else:
        c = (u0 + u1) / 2
        f.quad("glass", c - .55, c + .55, .05, 2.25, .03)
        for a in ((c - .65, c - .55, 0, 2.35), (c + .55, c + .65, 0, 2.35), (c - .55, c + .55, 2.25, 2.35)):
            f.box("wood_dark", *a, 0, .16, "b")
        f.box("concrete", c - 1, c + 1, 2.6, 2.72, 0, .8)
        f.box("glow_warm", c - .22, c + .22, 2.5, 2.58, .25, .55, "t", 3)
        if w > 4:
            f.quad("poster", u0 + .5, u0 + 1.2, 1.1, 1.8, .02, poster(rng.randrange(8)))
            f.box("metal_pale", u1 - 1.3, u1 - .7, .9, 1.8, 0, .22, "b")
            f.box("metal", u1 - 1.03, u1 - .97, 1.8, 3.3, 0, .06, "b")
    # upper floors
    n = max(1, int((w - .8) / 1.9))
    gap = (w - n * 1.25) / (n + 1)
    floors = int((H - 3.6) / 2.75)
    for q in range(floors):
        y = 4.35 + q * 2.75
        if y + 1.4 > H:
            break
        balcony = not back and q % 2 == 0 and rng.random() < .28
        for i in range(n):
            u = u0 + gap + i * (1.25 + gap)
            window(f, u, y, 1.25, 1.35, rng.random() < lit, not balcony)
            if not balcony and gap > .95 and rng.random() < .3 and i < n - 1:
                ac_unit(f, u + 1.25 + (gap - .8) / 2, y - .2)
        if balcony:
            f.box("concrete", u0 + .3, u1 - .3, y - .65, y - .5, 0, .85, "b")
            for i in range(int((w - .6) / .3) + 1):
                u = u0 + .34 + i * .3
                f.box("metal", u, u + .035, y - .5, y + .3, .8, .835, "td")
            f.box("metal", u0 + .3, u1 - .3, y + .3, y + .36, .78, .85)
    f.box("metal", u1 - .22, u1 - .12, 0, H, 0, .1, "bd")
    if sign is not None and H > 7:
        hanging_sign(f, u0 + .3, 3.75, min(3.6, H - 4.4), sign)
    r = rng.random()
    if r < .35:
        c = f.at((u0 + u1) / 2, 0, -2.4)
        for dx, dz in ((-.6, -.6), (.6, -.6), (-.6, .6), (.6, .6)):
            tube("metal", (c.x + dx, H, c.z + dz), (c.x + dx, H + 1.1, c.z + dz), .05, 4)
        tube("wood_dark", (c.x, H + 1.1, c.z), (c.x, H + 2.9, c.z), 1, 10, caps=True)
        tube("metal", (c.x, H + 2.9, c.z), (c.x, H + 3.5, c.z), 1.1, 10, .1)
    elif r < .6:
        p = f.at(u0 + w * .7, 0, -1.2)
        tube("metal", (p.x, H, p.z), (p.x, H + 3.2, p.z), .035, 4)
        box("glow_red", p.x - .06, p.x + .06, H + 3.2, H + 3.32, p.z - .06, p.z + .06)


def street(f, plan, depth=5.0, back=False, lit=.45):
    """plan: (width, height, wall, ground, sign) from left to right"""
    u = 0
    for w, H, wall, ground, sign in plan:
        building(f, u, u + w, H, wall, ground, depth, lit, sign, back)
        u += w
    return u


# ---------------------------------- ground ----------------------------------
def floor(mat, x0, x1, z0, z1, y=0.0, size=5.0):
    nx, nz = max(1, round((x1 - x0) / size)), max(1, round((z1 - z0) / size))
    for i in range(nx):
        for j in range(nz):
            a, b = x0 + (x1 - x0) * i / nx, x0 + (x1 - x0) * (i + 1) / nx
            c, e = z0 + (z1 - z0) * j / nz, z0 + (z1 - z0) * (j + 1) / nz
            B.quad(mat, [(a, y, e), (b, y, e), (b, y, c), (a, y, c)])


floor("paving", -7, -4.2, -21, 49)
floor("asphalt", -4.2, 5.2, -21, 49)
floor("paving", 5.2, 8.5, -21, 49)
floor("asphalt", -43, -7, -6, 6)
floor("asphalt", -43, -37, 6, 37)
floor("paving", -37, -7, 29, 37)
floor("paving", 8.5, 13, 27, 34)
floor("moss", 13, 31, 20, 40, .016)
for i in range(6):      # plaza picture, 36 m square around (0, -39)
    for j in range(6):
        a, c = -18 + i * 6, -57 + j * 6
        B.quad("plaza", [(a, 0, c + 6), (a + 6, 0, c + 6), (a + 6, 0, c), (a, 0, c)],
               [(i / 6, 1 - (j + 1) / 6), ((i + 1) / 6, 1 - (j + 1) / 6), ((i + 1) / 6, 1 - j / 6), (i / 6, 1 - j / 6)])
for x0, x1, z0, z1 in ((-19, -18, -59, -21), (18, 19, -59, -21), (-18, 18, -59, -57)):
    floor("paving", x0, x1, z0, z1)
for x in (-4.2, 5.2):   # kerb stones, flush with the road
    for z0, z1 in ((-21, -6), (6, 29), (37, 49)) if x < 0 else ((-21, 49),):
        n = int((z1 - z0) / 1.5)
        for i in range(n):
            q = z0 + (z1 - z0) * i / n
            B.quad("concrete", [(x - .11, .006, q + (z1 - z0) / n - .03), (x + .11, .006, q + (z1 - z0) / n - .03), (x + .11, .006, q), (x - .11, .006, q)])


def paint(x0, x1, z0, z1):
    B.quad("paint", [(x0, .006, z1), (x1, .006, z1), (x1, .006, z0), (x0, .006, z0)])


for i in range(8):
    paint(-3.7 + i * 1.12, -3.1 + i * 1.12, -20.3, -17.2)
for z in range(-14, 46, 4):
    paint(.42, .58, z, z + 2)
for z in (-16.6, 7.2):
    paint(-3.9, 4.9, z, z + .32)
for x in range(-40, -9, 4):
    paint(x, x + 2, -.08, .08)
for x, z in ((2.6, 22.5), (-1.8, -8.6), (-24, 2.8), (2.4, 3)):   # manhole covers
    for k, (r0, r1, m) in enumerate(((0, .3, "metal"), (.3, .42, "metal_pale"), (.42, .5, "metal"))):
        for i in range(12):
            a, b = TAU * i / 12, TAU * (i + 1) / 12
            P = lambda r, t: (x + math.cos(t) * r, .007, z + math.sin(t) * r)
            B.quad(m, [P(r0, b), P(r1, b), P(r1, a), P(r0, a)] if r0 else [P(0, 0), P(r1, b), P(r1, a)])

# ---------------------------------- streets ----------------------------------
W1 = Frame(-7, 29, 1, 0)                       # west side of the main street, going north
street(W1, [(6, 10.2, "wall_plum", "shop", 1), (6, 8.2, "wall_cream", "shutter", None)])
street(Frame(-7, 11, 1, 0), [(5, 11.6, "wall_teal", "shop", 5)])
street(Frame(-7, 49, 1, 0), [(6.4, 9.6, "brick", "shop", 6), (5.6, 12, "wall_slate", "entry", 3)])
street(Frame(-7, -6, 1, 0), [(7.4, 12.2, "wall_ink", "shop", 4), (7.6, 9.4, "wall_rust", "shop", 0)])
street(Frame(-12, 29, 0, 1), [(0, 1, "brick", "entry", None)][:0])
street(Frame(-32, 29, 0, 1), [(6.6, 9, "wall_rust", "shutter", None), (7, 11.4, "wall_slate", "entry", 2), (6.4, 8.6, "brick", "shop", None)])
street(Frame(-12, 37, 0, -1), [(7, 10.2, "wall_teal", "entry", 1), (6, 8.4, "wall_cream", "shop", None), (7, 11.8, "wall_ink", "shutter", 6), (6, 9, "wall_plum", "entry", None), (8, 10.6, "brick", "shutter", None)])
street(Frame(-43, 42, 1, 0), [(9, 11, "wall_slate", "entry", None), (9, 9, "wall_rust", "shutter", 3), (8, 12, "wall_plum", "shop", None), (9, 9.6, "wall_teal", "entry", 5), (8, 11.4, "brick", "shop", None), (10, 10, "wall_ink", "shutter", None)], 3)
street(Frame(-37, 6, -1, 0), [(7, 9, "wall_cream", "shutter", None), (8, 11, "wall_ink", "entry", None), (8, 8.6, "brick", "shop", 7)])
street(Frame(-12, 6, 0, -1), [(7, 9.8, "wall_slate", "shop", 2), (6.5, 11.6, "wall_rust", "entry", None), (6.5, 8.8, "wall_plum", "shop", 7)])
street(Frame(-43, -6, 0, 1), [(8, 10, "wall_teal", "shop", 0), (7, 12.2, "wall_cream", "entry", None), (8, 9, "wall_ink", "shutter", 5), (8, 11, "brick", "shop", 1)])
street(Frame(8.5, -21, -1, 0), [(8, 10.8, "wall_slate", "shop", 2), (8, 12.4, "wall_plum", "entry", 6), (8, 9.2, "brick", "shop", 0)])
street(Frame(8.5, 11, -1, 0), [(8.4, 11.6, "wall_ink", "shop", 1), (7.6, 9.2, "wall_teal", "shutter", None)], 4.5)
street(Frame(8.5, 34, -1, 0), [(6, 8.8, "wall_rust", "shop", 3), (9, 11.8, "wall_slate", "shop", 7)], 4.5)
# around the plaza
street(Frame(-19, -21, 1, 0), [(9, 12.6, "wall_slate", "entry", 4), (9.5, 10.4, "wall_plum", "shop", None), (9.5, 13.4, "wall_ink", "shutter", 1), (10, 11, "brick", "entry", None)])
street(Frame(19, -59, -1, 0), [(9.5, 11.4, "wall_teal", "entry", None), (9.5, 13.8, "wall_ink", "shutter", 3), (9.5, 10.2, "wall_rust", "shop", None), (9.5, 12.4, "wall_slate", "entry", 6)])
street(Frame(-12, -21, 0, -1), [(7, 9.4, "wall_rust", "shutter", None)])
street(Frame(19, -21, 0, -1), [(5.5, 9.8, "wall_plum", "entry", None)])
N0 = Frame(-19, -59, 0, 1)
building(N0, 0, 12.5, 12.8, "wall_ink", "shutter", 2)
building(N0, 25.5, 38, 11.8, "wall_plum", "shutter", 2)
N0.box("stone", 12.5, 25.5, 0, 7.6, -2, -.1, "bd")
N0.box("concrete", 12.5, 25.5, 7.6, 8, -2, .15)
for u in (13.4, 24.0):
    N0.quad("cloth_red", u, u + .6 * 1.0, 2.6, 6.8, -.04)
    N0.box("wood_dark", u - .15, u + .75, 6.8, 6.9, -.1, .12)
# big plaza screens
for f, u, i in ((Frame(-19, -21, 1, 0), 13.4, 1), (Frame(19, -59, -1, 0), 14.0, 3)):
    f.box("metal", u - 3.2, u + 3.2, 5.0, 8.9, .2, .55)
    f.quad("signs", u - 3, u + 3, 7.3, 8.6, .57, wide_sign(i))
    f.quad("signs", u - 3, u + 3, 5.25, 6.55, .57, wide_sign(i + 3))
    f.box("glow_red" if i == 1 else "glow_cyan", u - 3, u + 3, 6.85, 6.97, .55, .62, "b")

# courtyard backs and the south end
street(Frame(13, 20, 0, 1), [(9, 8.6, "wall_ink", "entry", None), (9, 10.6, "wall_slate", "entry", None)][:0])
for f, w in ((Frame(13, 20, 0, 1), 18), (Frame(31, 40, 0, -1), 18), (Frame(31, 20, -1, 0), 20)):
    f.box("wall_cream", 0, w, 0, 2.3, -.3, 0, "bd")
    f.box("stone", 0, w, 0, .5, 0, .08, "bd")
    for i in range(int(w / 2) + 1):
        f.box("wood_dark", min(i * 2, w - .14), min(i * 2, w - .14) + .14, .5, 2.3, 0, .06, "bd")
    B.quad("rooftile", [f.at(0, 2.25, .4), f.at(w, 2.25, .4), f.at(w, 2.7, -.15), f.at(0, 2.7, -.15)])
    f.box("wood_dark", 0, w, 2.17, 2.25, -.3, .38, "b")
    f.box("rooftile", 0, w, 2.66, 2.82, -.3, -.05, "b")
for f, w in ((Frame(13, 27, 1, 0), 7), (Frame(13, 40, 1, 0), 6)):
    f.box("wood_dark", 0, w, 0, 2.6, 0, .06, "bd")
# rows of houses behind the courtyard wall
street(Frame(13, 17.5, 0, 1), [(6, 9.6, "wall_slate", "entry", None), (6, 11.4, "wall_ink", "entry", None), (6, 8.8, "wall_plum", "entry", None)], 3, True, .5)
street(Frame(31, 42.5, 0, -1), [(6.5, 10.6, "wall_ink", "entry", None), (5.5, 8.8, "wall_rust", "entry", None), (6, 11.2, "wall_teal", "entry", None)], 3, True, .5)

# college gate
S = Frame(8.5, 49, 0, -1)
for u0, u1 in ((0, 4.2), (11.3, 15.5)):
    S.box("brick", u0, u1, 0, 2.6, -.4, 0, "bd")
    S.box("concrete", u0, u1, 2.6, 2.78, -.45, .08)
for u in (4.2, 10.4):
    S.box("brick", u, u + .9, 0, 3.6, -.7, .2, "d")
    S.box("concrete", u - .08, u + .98, 3.6, 3.8, -.78, .28)
    S.box("glow_warm", u + .27, u + .63, 3.8, 4.25, -.43, -.07, "d", 4)
    S.box("metal", u + .2, u + .7, 4.25, 4.33, -.5, 0)
for i in range(27):
    u = 5.18 + i * .2
    S.box("metal", u, u + .04, .1, 2.7 - .5 * abs(i - 13) / 13, -.3, -.26, "")
for y in (.25, 1.4, 2.1):
    S.box("metal", 5.1, 10.4, y, y + .07, -.32, -.24)
S.box("brick", 0, 15.5, 0, 9.4, -6, -3.2, "bd")
S.box("concrete", -.1, 15.6, 9.4, 9.9, -6, -3.05)
for q in range(3):
    for i in range(7):
        if 2 <= i <= 4 and q == 2:
            continue
        g = Frame(8.5, 52.2, 0, -1)
        window(g, .8 + i * 2.06, 1.2 + q * 2.8, 1.4, 1.6, rng.random() < .55)
G = Frame(8.5, 52.2, 0, -1)
G.box("concrete", 5.4, 10.1, 6.6, 12.4, -2.5, .35, "bd")
G.box("rooftile", 5.1, 10.4, 12.4, 12.7, -2.8, .65)
c = G.at(7.75, 10, .36)
for i in range(20):
    a, b = TAU * i / 20, TAU * (i + 1) / 20
    P = lambda t, r, d: G.at(7.75 + math.cos(t) * r, 10 + math.sin(t) * r, d)
    B.quad("glow_white", [P(0, 0, .39), P(a, 1.3, .39), P(b, 1.3, .39)])
    B.quad("metal", [P(a, 1.3, .42), P(a, 1.5, .42), P(b, 1.5, .42), P(b, 1.3, .42)])
G.box("rubber", 7.7, 7.8, 10, 11, .4, .43)
B.quad("rubber", [G.at(7.75, 9.95, .43), G.at(8.5, 10.35, .43), G.at(8.47, 10.43, .43), G.at(7.72, 10.05, .43)])
floor("paving", -7, 8.5, 49, 55)

# ---------------------------------- ramen nook ----------------------------------
R = Frame(-7, 17, 1, 0)                        # u 0..6 runs north, alcove 3.2 m deep
box("wall_rust", -12, -10.2, 0, 9, 11, 17, "bd")
R.box("wall_rust", 0, .5, 0, 3, -3.2, 0, "bdt")
R.box("wall_rust", 5.5, 6, 0, 3, -3.2, 0, "bdt")
R.box("wall_rust", 0, 6, 3, 9, -5, 0, "bd")
R.quad("wood", .5, 5.5, 0, 3, -3.19)
B.quad("wood_dark", [R.at(.5, 2.98, -3.2), R.at(5.5, 2.98, -3.2), R.at(5.5, 2.98, 0), R.at(.5, 2.98, 0)][::1])
floor("wood_dark", -10.2, -7, 11.5, 16.5, .003)
R.box("concrete", -.02, 6.02, 9, 9.55, -.3, .1)
for i in range(3):
    window(R, .7 + i * 1.75, 4.9, 1.15, 1.35, i != 1)
R.box("wood", .5, 5.5, .98, 1.08, -.45, .12)          # counter
R.box("wood_dark", .5, 5.5, 0, .98, -.3, -.02, "d")
for i in range(5):
    R.box("wood", .7 + i, .78 + i, .1, .95, -.02, .02, "b")
for i in range(9):                                      # cloth over the counter
    u = .55 + i * .55
    for d, flip in ((.1, 0), (.09, 1)):
        p = [R.at(u, 2.05 + .05 * (i % 2), d), R.at(u + .5, 2.05 + .05 * (i % 2), d), R.at(u + .5, 2.72, d), R.at(u, 2.72, d)]
        B.quad("cloth_red", p[::-1] if flip else p)
R.box("wood_dark", .3, 5.7, 2.72, 2.8, .05, .15)
R.box("wood", -.1, 6.1, 3.0, 3.95, 0, .22, "b")
R.quad("signs", .7, 5.3, 3.08, 3.88, .235, wide_sign(6))
B.quad("rooftile", [R.at(-.2, 3.95, 1.05), R.at(6.2, 3.95, 1.05), R.at(6.2, 4.4, 0), R.at(-.2, 4.4, 0)])
B.quad("wood_dark", [R.at(6.2, 3.92, 1.05), R.at(-.2, 3.92, 1.05), R.at(-.2, 4.3, 0), R.at(6.2, 4.3, 0)])
for u in (.35, 5.65):
    p = R.at(u, 0, .45)
    lantern(p.x, 2.35, p.z, .24, .55)
    tube("rubber", (p.x, 2.9, p.z), (p.x, 4.05, p.z), .012, 3)
for u in (1.6, 3, 4.4):
    p = R.at(u, 0, -1.5)
    tube("rubber", (p.x, 2.55, p.z), (p.x, 2.98, p.z), .012, 3)
    tube("cloth_red", (p.x, 2.36, p.z), (p.x, 2.55, p.z), .24, 8, .06)
    tube("glow_warm", (p.x, 2.33, p.z), (p.x, 2.37, p.z), .17, 8, caps=True)
for y in (1.35, 1.9):                                   # shelves of bowls and jars
    R.box("wood_dark", .8, 5.2, y, y + .05, -3.18, -2.8)
    for i in range(12):
        p = R.at(1 + i * .36, 0, -3)
        if (i + int(y * 10)) % 3:
            tube(("cloth_cream", "cloth_red", "cloth_indigo")[i % 3], (p.x, y + .05, p.z), (p.x, y + .17, p.z), .07, 8, .13, True)
        else:
            tube("glass" if i % 2 else "gold", (p.x, y + .05, p.z), (p.x, y + .33, p.z), .07, 6, caps=True)
for u, r, h in ((1.4, .3, .5), (2.2, .24, .38)):        # stove and pots
    p = R.at(u, 0, -2.4)
    tube("metal_pale", (p.x, .85, p.z), (p.x, .85 + h, p.z), r, 12, caps=True)
R.box("metal", .9, 2.7, 0, .85, -2.75, -2.0, "d")
R.box("glow_warm", 1.1, 2.5, .3, .36, -2.0, -1.98)
for u in (1.05, 1.75, 4.3, 5.0):                        # stools and bowls
    p = R.at(u, 0, .62)
    tube("metal", (p.x, 0, p.z), (p.x, .62, p.z), .045, 6)
    tube("metal", (p.x, 0, p.z), (p.x, .03, p.z), .19, 8, caps=True)
    tube("cloth_red", (p.x, .62, p.z), (p.x, .7, p.z), .18, 10, caps=True)
    B.col(p.x - .16, p.x + .16, p.z - .16, p.z + .16, .7)
    q = R.at(u, 0, -.12)
    tube("cloth_cream", (q.x, 1.08, q.z), (q.x, 1.18, q.z), .07, 8, .13, True)
R.solid(0, .5, -3.2, 0)
R.solid(5.5, 6, -3.2, 0)
R.solid(.5, 5.5, -.45, .12, 1.1)
R.solid(0, 6, -5, -3.2)
B.lamps += [((-8.6, 2.3, 14), 90, "#FFB46A", .3), ((-6.2, 2.4, 14), 50, "#FF9A5A", .3)]

# ---------------------------------- pawnbroker ----------------------------------
K = Frame(8.5, 3, -1, 0)                       # u 0..8 runs south, door in the middle
K.box("wood_dark", 0, 8, 0, 3.6, -5, 0, "bd")
K.box("wall_cream", 0, 8, 3.6, 9.8, -5, 0, "bd")
K.box("concrete", -.02, 8.02, 9.8, 10.3, -.3, .1)
for u0, u1, i in ((.5, 3.1, 3), (4.9, 7.5, 3)):
    K.box("wood", u0 - .1, u1 + .1, 0, .7, 0, .14, "b")
    K.quad("shops", u0, u1, .7, 2.5, .03, shop_pic(i))
    n = 9
    for q in range(n + 1):
        u = u0 + (u1 - u0) * q / n
        K.box("wood_dark", u - .025, u + .025, .7, 2.5, .03, .11, "btd")
    for y in (1.3, 1.9, 2.5):
        K.box("wood_dark", u0 - .1, u1 + .1, y - .03, y + .03, .03, .13, "b")
K.quad("shops", 3.4, 4.6, .05, 2.3, .03, shop_pic(0))
for u in (3.3, 4.6):
    K.box("wood", u, u + .1, 0, 2.4, 0, .16, "b")
for i in range(3):
    K.quad("cloth_indigo", 3.42 + i * .4, 3.78 + i * .4, 1.75, 2.42, .17)
K.box("wood", 3.2, 4.8, 2.4, 2.5, 0, .22, "b")
K.box("wood", .3, 7.7, 2.75, 3.5, 0, .2, "b")
K.quad("signs", 2.1, 5.9, 2.82, 3.43, .215, wide_sign(7))
B.quad("rooftile", [K.at(-.1, 3.6, 1.1), K.at(8.1, 3.6, 1.1), K.at(8.1, 4.15, 0), K.at(-.1, 4.15, 0)])
B.quad("wood_dark", [K.at(8.1, 3.57, 1.1), K.at(-.1, 3.57, 1.1), K.at(-.1, 4.05, 0), K.at(8.1, 4.05, 0)])
for i in range(4):
    window(K, .75 + i * 1.8, 5, 1.1, 1.4, i in (0, 2))
    window(K, .75 + i * 1.8, 7.6, 1.1, 1.4, i == 3)
p = K.at(6.9, 0, .75)                          # round violet emblem on a bracket
K.box("metal", 6.87, 6.93, 5.98, 6.02, 0, .75)
for s in (-1, 1):
    ring = lambda t, r: Vector((p.x + math.cos(t) * r, 5.4 + math.sin(t) * r, p.z + .05 * s))
    for i in range(16):
        a, b = TAU * i / 16, TAU * (i + 1) / 16
        if s < 0:
            a, b = b, a
        B.quad("glow_violet", [ring(a, .42), ring(a, .55), ring(b, .55), ring(b, .42)])
        B.quad("metal", [ring(0, 0), ring(a, .42), ring(b, .42)])
        if i % 5 == 0:
            B.quad("gold", [ring(a, .1) + Vector((0, 0, .012 * s)), ring(a, .3) + Vector((0, 0, .012 * s)), ring(b, .3) + Vector((0, 0, .012 * s))])
for u in (.25, 7.75):
    q = K.at(u, 0, .55)
    lantern(q.x, 2.5, q.z, .2, .46, "glow_violet")
B.lamps += [((7.1, 2.6, 7), 45, "#FFC08A", .3), ((7.4, 5.2, 10), 18, "#A06BFF", .2)]

# ---------------------------------- moss shrine ----------------------------------
def torii(x, z, w, h, r, mat, along="z"):
    """Gate whose opening is w wide; `along` is the axis its beam follows."""
    a = (0, 1) if along == "z" else (1, 0)
    P = lambda s, y, k=0: (x + a[0] * s + a[1] * k, y, z + a[1] * s + a[0] * k)
    for s in (-1, 1):
        tube("stone", P(s * (w / 2 + r), 0), P(s * (w / 2 + r), .45), r * 1.45, 10, caps=True)
        tube(mat, P(s * (w / 2 + r), .4), P(s * (w / 2 + r) * .97, h - .1), r, 10, r * .9)
    q = w / 2 + r * 2
    def beam(m, e, y0, y1, t, lift=0):
        n = 8
        for i in range(n):
            u0, u1 = -e + 2 * e * i / n, -e + 2 * e * (i + 1) / n
            l0, l1 = lift * (u0 / e) ** 2, lift * (u1 / e) ** 2
            for k0, k1, up in ((t, t, 0), (-t, -t, 1)):
                f = [P(u0, y0 + l0, k0), P(u1, y0 + l1, k0), P(u1, y1 + l1, k1), P(u0, y1 + l0, k1)]
                B.quad(m, f if (up == 0) == (along == "x") else f[::-1])
            f = [P(u0, y1 + l0, t), P(u1, y1 + l1, t), P(u1, y1 + l1, -t), P(u0, y1 + l0, -t)]
            B.quad(m, f if along == "x" else f[::-1])
            f = [P(u0, y0 + l0, -t), P(u1, y0 + l1, -t), P(u1, y0 + l1, t), P(u0, y0 + l0, t)]
            B.quad(m, f if along == "x" else f[::-1])
        for s in (-1, 1):
            f = [P(s * e, y0 + lift, t * s), P(s * e, y0 + lift, -t * s), P(s * e, y1 + lift, -t * s), P(s * e, y1 + lift, t * s)]
            B.quad(m, f if along == "x" else f[::-1])
    beam(mat, q + .35, h - .95, h - .7, r * .7)
    beam(mat, q + .55, h - .12, h + .18, r, .16)
    beam("metal", q + .75, h + .18, h + .34, r * 1.35, .2)
    box_ = (P(-.2, h - .72, -r * .6), P(.2, h - .1, r * .6))
    lo, hi = [min(v) for v in zip(*box_)], [max(v) for v in zip(*box_)]
    box(mat, lo[0], hi[0], lo[1], hi[1], lo[2], hi[2])


def rope(a, b, sag, r=.07):
    a, b = Vector(a), Vector(b)
    p = [a.lerp(b, i / 10) - Vector((0, sag * 4 * (i / 10) * (1 - i / 10), 0)) for i in range(11)]
    for q, w in zip(p, p[1:]):
        tube("cloth_cream", q, w, r, 6)
    side = (b - a).cross(Vector((0, 1, 0))).normalized()
    for i in (2, 5, 8):
        q = p[i]
        w = (b - a).normalized() * .11
        for k in range(3):
            o = w * (.5 if k % 2 else -.5)
            f = [q - w + o - Vector((0, .1 + k * .17 + .17, 0)), q + w + o - Vector((0, .1 + k * .17 + .17, 0)), q + w + o - Vector((0, .1 + k * .17, 0)), q - w + o - Vector((0, .1 + k * .17, 0))]
            B.quad("glow_white", f)
            B.quad("glow_white", f[::-1])


torii(13.4, 30.5, 4.6, 4.7, .22, "torii")
B.col(13.0, 13.8, 27.6, 28.2); B.col(13.0, 13.8, 32.8, 33.4)
rope((13.4, 3.7, 28.1), (13.4, 3.7, 32.9), .35)
for i in range(13):                              # stepping path
    x = 14.4 + i * .82
    box("stone", x, x + .72, 0, .03, 29.6 + .12 * math.sin(i * 2.1), 31.5 + .12 * math.sin(i * 1.7 + 1), "d")


def stone_lantern(x, z):
    tube("stone", (x, 0, z), (x, .2, z), .36, 6, .3, True)
    tube("stone", (x, .2, z), (x, 1.0, z), .13, 6)
    tube("stone", (x, 1.0, z), (x, 1.15, z), .18, 6, .32, True)
    tube("glow_warm", (x, 1.15, z), (x, 1.5, z), .2, 6)
    for i in range(4):
        a = TAU * i / 4 + .4
        tube("stone", (x + math.cos(a) * .22, 1.15, z + math.sin(a) * .22), (x + math.cos(a) * .22, 1.5, z + math.sin(a) * .22), .045, 4)
    tube("stone", (x, 1.5, z), (x, 1.58, z), .46, 6, .44, True)
    tube("moss", (x, 1.58, z), (x, 1.85, z), .44, 6, .08)
    B.col(x - .3, x + .3, z - .3, z + .3, 1.9)
    B.lamps.append(((x, 1.35, z), 12, "#FFB46A", .25))


for x, z in ((15.6, 28.2), (15.6, 32.9), (20.2, 27.4), (20.2, 34.2)):
    stone_lantern(x, z)

# hall: stone base, posts, lattice doors, curved roof
box("stone", 24.9, 30.4, 0, .55, 26.6, 34.4, "d")
box("stone", 24.4, 24.9, 0, .27, 29, 32, "d")
box("wood", 25.9, 30, .55, 3.2, 27.6, 33.4, "bd")
for z in (27, 28.9, 32.1, 34):
    tube("wood", (25.4, .55, z), (25.4, 3.3, z), .13, 8)
box("wood_dark", 25.25, 25.55, 3.1, 3.35, 26.7, 34.3)
D = Frame(25.9, 28.9, -1, 0)
D.box("wood_dark", 0, 3.2, .55, 3.0, 0, .05, "b")
D.quad("windows", .3, 1.55, .9, 2.6, .06, window_pic(3 * 4 - 4))
D.quad("windows", 1.65, 2.9, .9, 2.6, .06, window_pic(3 * 4 - 4))
for i in range(12):
    u = .3 + i * .236
    D.box("wood_dark", u, u + .035, .9, 2.6, .06, .1, "btd")
for y in (1.4, 1.95, 2.5):
    D.box("wood_dark", .3, 2.9, y, y + .035, .06, .1, "b")
eave = [(0, 3.35), (.9, 3.62), (1.8, 4.1), (2.7, 4.85), (3.3, 5.6)]    # distance in from the eave, height
X0, X1, Z0, Z1 = 24.2, 31.0, 25.7, 35.3
xm = (X0 + X1) / 2
for (a, ya), (b, yb) in zip(eave, eave[1:]):
    n = 8
    for i in range(n):
        za, zb = Z0 + (Z1 - Z0) * i / n, Z0 + (Z1 - Z0) * (i + 1) / n
        up = lambda z: .28 * abs((z - 30.5) / 4.8) ** 3
        for s, x in ((1, X0), (-1, X1)):
            f = [(x + s * a, ya + up(za), za), (x + s * a, ya + up(zb), zb), (x + s * b, yb + up(zb), zb), (x + s * b, yb + up(za), za)]
            B.quad("rooftile", f if s > 0 else f[::-1])
            g = [(q[0], q[1] - .12, q[2]) for q in f]
            B.quad("wood_dark", g[::-1] if s > 0 else g)
    for z, s in ((Z0, -1), (Z1, 1)):
        f = [(X0 + a, ya + .16, z), (X1 - a, ya + .16, z), (X1 - b, yb + .28, z), (X0 + b, yb + .28, z)]
        B.quad("wall_cream", f if s > 0 else f[::-1])
box("rooftile", xm - .2, xm + .2, 5.55, 5.95, Z0 - .15, Z1 + .15)
for z in (Z0 + .2, Z1 - .2):
    for s in (-1, 1):
        tube("gold", (xm, 5.8, z), (xm + s * .7, 6.7, z), .05, 6)
rope((25.35, 3.05, 28.9), (25.35, 3.05, 32.1), .3, .1)
box("wood", 24.35, 24.85, .27, .95, 30.0, 31.0, "d")      # offering box
for i in range(6):
    box("wood_dark", 24.38, 24.82, .95, .99, 30.03 + i * .165, 30.12 + i * .165, "d")
lantern(25.1, 2.3, 28.0, .22, .5, "glow_warm"); lantern(25.1, 2.3, 33.0, .22, .5, "glow_warm")
B.col(24.9, 31, 26.6, 34.4, 6); B.col(24.35, 24.9, 29.0, 32.0, 1)
B.lamps += [((24.2, 2.7, 30.5), 45, "#FFC27A", .3), ((18, 5, 30.5), 20, "#9FB4FF", 1.2)]


def tree(x, z, h, r, seed):
    q = random.Random(seed)
    top = Vector((x + .5, h, z - .3))
    base, mid = Vector((x, 0, z)), Vector((x + .35, h * .5, z + .2))
    tube("trunk", base, mid, .34, 8, .24)
    tube("trunk", mid, top, .24, 8, .1)
    for i in range(5):
        a = TAU * i / 5 + .3
        tube("trunk", mid + Vector((0, h * .1, 0)), top + Vector((math.cos(a) * r * .6, -.2, math.sin(a) * r * .6)), .1, 5, .04)
    for i in range(9):
        a = TAU * i / 8
        c = top + (Vector((math.cos(a) * r * .72, q.uniform(-.5, .4), math.sin(a) * r * .72)) if i < 8 else Vector((0, .9, 0)))
        s = r * q.uniform(.44, .6)
        rows, seg = 5, 8
        v = [[c + Vector((math.cos(TAU * k / seg + j) * math.sin(math.pi * j / rows), math.cos(math.pi * j / rows) * .72, math.sin(TAU * k / seg + j) * math.sin(math.pi * j / rows))) * s * q.uniform(.9, 1.1) for k in range(seg)] for j in range(rows + 1)]
        for j in range(rows):
            for k in range(seg):
                l = (k + 1) % seg
                f = [v[j + 1][k], v[j][k], v[j][l], v[j + 1][l]]
                if j == 0:
                    f = [v[1][k], v[0][0], v[1][l]]
                elif j == rows - 1:
                    f = [v[rows][0], v[j][k], v[j][l]]
                B.quad("leaf", f)
    B.col(x - .35, x + .35, z - .35, z + .35, 5)


tree(17.6, 24.0, 5.4, 2.7, 1); tree(28.6, 23.2, 6.0, 2.5, 2); tree(18.4, 37.4, 5.8, 2.6, 3); tree(28.4, 37.6, 5.0, 2.2, 4)
box("stone", 21.6, 23.0, 0, .75, 23.6, 24.6, "d")          # water basin
B.quad("glass", [(21.72, .76, 24.48), (22.88, .76, 24.48), (22.88, .76, 23.72), (21.72, .76, 23.72)])
for x in (21.5, 23.1):
    tube("wood", (x, 0, 24.1), (x, 2.1, 24.1), .06, 6)
B.quad("rooftile", [(21.2, 2.0, 24.9), (23.4, 2.0, 24.9), (23.4, 2.4, 24.1), (21.2, 2.4, 24.1)])
B.quad("rooftile", [(23.4, 2.0, 23.3), (21.2, 2.0, 23.3), (21.2, 2.4, 24.1), (23.4, 2.4, 24.1)])
B.col(21.4, 23.2, 23.6, 24.6, 2)
for x in (21.4, 24.0):                                       # wish plaques
    tube("wood", (x, 0, 37.2), (x, 1.9, 37.2), .06, 6)
for y in (1.0, 1.55):
    box("wood_dark", 21.3, 24.1, y + .22, y + .27, 37.15, 37.25)
    for i in range(9):
        box("wood", 21.52 + i * .28, 21.74 + i * .28, y, y + .2, 37.05 - .02 * (i % 2), 37.08)
B.col(21.3, 24.1, 37.0, 37.4, 2)
for i in range(40):                                          # bamboo along the north wall
    x = 13.5 + (i * .618 % 1) * 4 if i % 2 else 24 + (i * .618 % 1) * 6.4
    z = 20.45 + (i * .37 % 1) * .7
    tube("bamboo", (x, 0, z), (x + rng.uniform(-.2, .2), rng.uniform(3.4, 5), z), .045, 5)
B.col(13, 18, 20, 21.1, 3); B.col(24, 31, 20, 21.1, 3)

# ---------------------------------- street furniture ----------------------------------
def vending(f, u, mat):
    f.box(mat, u, u + 1, 0, 1.85, .05, .8, "d")
    f.quad("shops", u + .08, u + .92, .85, 1.7, .81, shop_pic(1))
    f.box("glow_white", u + .08, u + .92, 1.72, 1.79, .8, .82, "b")
    f.quad("rubber", u + .15, u + .85, .2, .42, .81)
    f.solid(u, u + 1, 0, .85, 1.9)


vending(Frame(-7, 29, 1, 0), 8.3, "cloth_red"); vending(Frame(-7, 29, 1, 0), 9.45, "cloth_indigo")
vending(Frame(-7, 37, 0, -1), 13.2, "cloth_cream"); vending(Frame(19, -59, -1, 0), 31.2, "cloth_red")
vending(Frame(8.5, 11, -1, 0), 9.6, "metal_pale")


def pole(x, z, lamp):
    tube("concrete", (x, 0, z), (x, 8.4, z), .16, 8, .11)
    for y in (7.3, 7.9):
        box("metal", x - .9, x + .9, y, y + .09, z - .05, z + .05)
    tube("metal_pale", (x + .35, 6.2, z), (x + .35, 7.1, z), .24, 8, caps=True)
    B.col(x - .18, x + .18, z - .18, z + .18, 5)
    if lamp:
        tube("metal", (x, 5.2, z), (x + lamp * 1.3, 5.6, z), .045, 5)
        a, b = sorted((x + lamp * 1.0, x + lamp * 1.7))
        box("metal", a, b, 5.56, 5.66, z - .14, z + .14)
        box("glow_white", a + .05, b - .05, 5.52, 5.56, z - .1, z + .1, "t")
        B.lamps.append(((x + lamp * 1.35, 5.4, z), 130, "#C9DAFF", .25))


poles = [(-4.75, 44, 1), (-4.75, 23.5, 1), (-4.75, 8.4, 1), (-4.75, -8.6, 1)]
for p in poles:
    pole(*p)
for (x, z, _), (x2, z2, _) in zip(poles, poles[1:]):
    for k in (-.8, -.3, .3, .8):
        cable((x + k, 7.99, z), (x2 + k, 7.99, z2), .5)
for z, y, z2, y2 in ((23.5, 7.4, 22, 8.6), (8.4, 7.4, 14.5, 8.8), (-8.6, 7.4, -14, 7.6), (44, 7.4, 41, 8)):
    cable((-4.7, y, z), (8.5, y2, z2), .7)
pole(5.9, 40, -1); pole(5.9, 19.2, -1); pole(5.9, -4.6, -1)
pole(-26, -5.2, 1); pole(-38.0, 20, -1); pole(-30.5, 36.4, 0)
for z in (22.6, 43.2):                                      # lantern strings over the street
    cable((-7, 5.4, z), (8.5, 5.4, z + .6), .8, .015)
    for i in range(1, 8):
        t = i / 8
        lantern(-7 + 15.5 * t, 5.4 - .8 * 4 * t * (1 - t) - .5, z + .6 * t, .17, .38, "glow_red" if i % 2 else "glow_warm")
B.lamps += [((-22, 4.6, 33), 85, "#FFC890", .3), ((-12.5, 3.6, 33), 45, "#8FB4FF", .3), ((-33, 4, 33), 40, "#FF7A86", .3)]
for x, z, r in ((-11, 29.7, .3), (-30, 29.6, .3), (-36.4, 8, .3), (8, -8, .28), (-12.6, -5.5, .3)):   # bins and bags
    tube("metal_pale", (x, 0, z), (x, .8, z), r, 10, r * 1.08)
    tube("metal", (x, .8, z), (x, .9, z), r * 1.14, 10, r * .7, True)
    B.col(x - r, x + r, z - r, z + r, .9)
for x, z in ((-28.6, 29.75), (-9.6, 36.4), (-36.3, 27)):
    for k in range(3):
        c = Vector((x + k * .42, .2, z + .1 * (k % 2)))
        tube("rubber", c - Vector((0, .2, 0)), c + Vector((0, .15, 0)), .2, 7, .25)
        tube("rubber", c + Vector((0, .15, 0)), c + Vector((0, .42, 0)), .25, 7, .05)
    B.col(x - .25, x + 1.1, z - .25, z + .35, .6)
for x, z in ((7.7, -10.5), (7.7, -11.1), (-34, 36.2)):       # crates
    box("wood", x - .27, x + .27, 0, .42, z - .27, z + .27, "d")
    box("wood_dark", x - .24, x + .24, .42, .8, z - .24, z + .24, "d")
    B.col(x - .28, x + .28, z - .28, z + .28, .8)


def planter(x, z):
    box("concrete", x - .8, x + .8, 0, .5, z - .35, z + .35, "d")
    for i in range(6):
        a = Vector((x - .6 + i * .24, .45, z))
        for k in range(5):
            t = TAU * k / 5 + i
            q = a + Vector((math.cos(t) * .3, .45 + .1 * (k % 2), math.sin(t) * .3))
            w = Vector((-math.sin(t), 0, math.cos(t))) * .09
            B.quad("leaf", [a - w * .4, a + w * .4, q + w, q - w])
            B.quad("leaf", [q - w, q + w, a + w * .4, a - w * .4])
    B.col(x - .8, x + .8, z - .35, z + .35, .9)


for x, z in ((7.5, 17.4), (7.4, 37.6), (-6, 40), (-6, -17.6), (7.4, -17.6)):
    planter(x, z)
# plaza bollards with a light band, outside the fighting circle
for i in range(20):
    a = TAU * (i + .5) / 20
    x, z = math.cos(a) * 18.1, -39 + math.sin(a) * 18.1
    if abs(x) < 6.5 and z > -30 or abs(x) < 4 or abs(x) > 18.6:
        continue
    tube("stone", (x, 0, z), (x, .75, z), .2, 8, .17)
    tube("glow_red" if i % 2 else "glow_warm", (x, .75, z), (x, .87, z), .15, 8)
    tube("stone", (x, .87, z), (x, 1.0, z), .19, 8, .13, True)
    B.col(x - .18, x + .18, z - .18, z + .18, 1)
for x in (-17.6, 17.6):
    for z in (-23, -55):
        tube("metal", (x, 0, z), (x, 6.2, z), .1, 8, .07)
        s = -1 if x > 0 else 1
        tube("metal", (x, 6.1, z), (x + s * 1.2, 6.4, z), .05, 5)
        a, b = sorted((x + s * .9, x + s * 1.7))
        box("metal", a, b, 6.36, 6.46, z - .16, z + .16)
        box("glow_white", a + .05, b - .05, 6.32, 6.36, z - .11, z + .11, "t")
        B.lamps.append(((x + s * 1.3, 6.2, z), 230, "#BFD2FF", .3))
        B.col(x - .15, x + .15, z - .15, z + .15, 5)
B.lamps += [((0, 4.5, -57.2), 60, "#A98BFF", .6), ((-3, 5, -39), 0, "#FFFFFF", 1)]

# ---------------------------------- colliders ----------------------------------
for c in ((-46, -7, 37, 55), (-37, -12, 6, 29), (-12, -7, 17, 29), (-12, -7, 6, 11), (-46, -43, -21, 37), (-46, -7, -21, -6),
          (-46, -19, -61, -21), (8.5, 34, -21, 20), (8.5, 13, 20, 27), (8.5, 34, 34, 55), (31, 34, 20, 40), (19, 34, -61, -21),
          (-7, 8.5, 48.6, 55), (-19, 19, -61, -58.9)):
    B.col(*c, 9.0)
B.cols = [c for c in B.cols if c != (8.5, 34, 0.0, 9.0, 34, 55)]
B.col(8.5, 13, 34, 55, 9.0); B.col(13, 34, 40, 55, 9.0)
for s in (-1, 1):
    B.col(s * 2.62 - .3, s * 2.62 + .3, -56.85, -56.15, 5)
B.marks = [("spawn", -5.5, 33, 1.2), ("boss", 0, -48, 0), ("akane", -4.3, 17.6, 1.9), ("riku", 5.6, -13.6, -2.2), ("kuroda", 22.6, 29.6, -1.9),
           ("broker", 7.4, 7, -1.57), ("vendor", -7.8, 14, 1.57), ("ramen", -6, 14, 0), ("plaza", 0, -26, 0), ("gate", 0, -56.5, 0)]
ward = B


# ================================== Blender side ==================================
def to_blender(p):
    return (p[0], -p[2], p[1])


def linear(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c] + [1]


def picture(name, data=False):
    im = bpy.data.images.load(os.path.join(TEX, name + ".jpg"), check_existing=True)
    if data:
        im.colorspace_settings.name = "Non-Color"
    return im


def occlusion_group():
    """The glTF exporter reads ambient occlusion from a node group with this name."""
    g = bpy.data.node_groups.get("glTF Material Output")
    if not g:
        g = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        g.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return g


def material(name, lit=None, ao=None):
    color, tex, _, rough, metal, glow = MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    T = m.node_tree
    N, L = T.nodes, T.links
    s = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    s.inputs["Roughness"].default_value, s.inputs["Metallic"].default_value = rough, metal

    def tex_node(image, layer):
        n, uv = N.new("ShaderNodeTexImage"), N.new("ShaderNodeUVMap")
        n.image, uv.uv_map = image, layer
        L.new(uv.outputs[0], n.inputs[0])
        return n

    src = tex_node(picture(tex), "UVMap") if tex else None
    if glow:
        s.inputs["Base Color"].default_value = (0, 0, 0, 1)
        s.inputs["Emission Strength"].default_value = glow
        if src:
            L.new(src.outputs[0], s.inputs["Emission Color"])
        else:
            s.inputs["Emission Color"].default_value = linear(color)
        return m
    if src and color != "#FFFFFF":
        mix = N.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs[0].default_value = 1
        L.new(src.outputs[0], mix.inputs[6])
        mix.inputs[7].default_value = linear(color)
        L.new(mix.outputs[2], s.inputs["Base Color"])
    elif src:
        L.new(src.outputs[0], s.inputs["Base Color"])
    else:
        s.inputs["Base Color"].default_value = linear(color)
    if tex and os.path.exists(os.path.join(TEX, tex + "_n.jpg")):
        nm = N.new("ShaderNodeNormalMap")
        nm.uv_map = "UVMap"
        L.new(tex_node(picture(tex + "_n", True), "UVMap").outputs[0], nm.inputs["Color"])
        L.new(nm.outputs[0], s.inputs["Normal"])
    if lit:
        L.new(tex_node(lit, "Light").outputs[0], s.inputs["Emission Color"])
        s.inputs["Emission Strength"].default_value = 1
    if ao:
        g = N.new("ShaderNodeGroup")
        g.node_tree = occlusion_group()
        L.new(tex_node(ao, "Light").outputs[0], g.inputs[0])
    return m


def pack_light(faces, size):
    """Gives every face its own rectangle in the light picture."""
    dims = []
    for mat, pts, uv, _ in faces:
        e = (pts[1] - pts[0])
        x = e.normalized()
        n = x.cross(pts[-1] - pts[0]).normalized()
        y = n.cross(x)
        q = [((p - pts[0]).dot(x), (p - pts[0]).dot(y)) for p in pts]
        x0, y0 = min(a for a, _ in q), min(b for _, b in q)
        q = [(a - x0, b - y0) for a, b in q]
        far = min(p.y for p in pts) > 9 or mat in GLOWS
        dims.append((q, max(a for a, _ in q), max(b for _, b in q), .02 if mat in GLOWS else .4 if far else 1))
    scale = 40.0
    while True:
        rects = []
        for i, (q, w, h, k) in enumerate(dims):
            a, b = max(2, math.ceil(w * scale * k)) + 2, max(2, math.ceil(h * scale * k)) + 2
            rects.append((min(b, a), max(a, b), a > b, i))
        if max(r[1] for r in rects) <= size:
            rects.sort(reverse=True)
            x = y = row = 0
            out, ok = [None] * len(dims), True
            for s, l, turned, i in rects:          # l runs along x
                if x + l > size:
                    x, y, row = 0, y + row, 0
                row = max(row, s)
                if y + row > size:
                    ok = False
                    break
                q, w, h, k = dims[i]
                p = []
                for a, b in q:
                    a, b = a / max(w, 1e-6), b / max(h, 1e-6)
                    if not turned:
                        a, b = b, a
                    p.append(((x + 1.5 + a * (l - 3)) / size, (y + 1.5 + b * (s - 3)) / size))
                out[i] = p
                x += l
            if ok:
                print(f"light picture: {scale:.1f} pixels per metre, {len(faces)} faces")
                return out
        scale *= .97


def make_mesh(name, faces, light, mats):
    me = bpy.data.meshes.new(name)
    verts, idx, used = [], [], sorted({f[0] for f in faces})
    for _, pts, _, _ in faces:
        idx.append(range(len(verts), len(verts) + len(pts)))
        verts += [to_blender(p) for p in pts]
    me.from_pydata(verts, [], [list(i) for i in idx])
    for m in used:
        me.materials.append(mats[m])
    me.polygons.foreach_set("material_index", [used.index(f[0]) for f in faces])
    for layer, data in (("UVMap", [f[2] for f in faces]), ("Light", light)):
        uv = me.uv_layers.new(name=layer)
        uv.data.foreach_set("uv", np.array([c for f in data for c in f], np.float32).ravel())
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def bake(faces, name, size, lamps):
    """Bakes lamp and sign light, then corner shading, into two pictures."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            p.compute_device_type = kind
        except TypeError:
            continue
        p.get_devices()
        if any(d.type == kind for d in p.devices):
            for d in p.devices:
                d.use = d.type == kind
            sc.cycles.device = "GPU"
            break
    light = pack_light(faces, size)
    mats = {m: material(m) for m in {f[0] for f in faces}}
    boost = {"windows": 1.2, "shops": 5, "signs": 5}
    for m in mats:
        if m in GLOWS:
            s = next(n for n in mats[m].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            s.inputs["Emission Strength"].default_value *= boost.get(m, 7)
    ob = make_mesh("bake", faces, light, mats)
    for at, power, color, r in lamps:
        d = bpy.data.lights.new("lamp", "POINT")
        d.energy, d.color, d.shadow_soft_size = power, linear(color)[:3], r
        o = bpy.data.objects.new("lamp", d)
        o.location = to_blender(at)
        sc.collection.objects.link(o)
    world = bpy.data.worlds.new("dark")
    sc.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[1].default_value = 0
    world.light_settings.distance = 2.2
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    ob.data.uv_layers.active = ob.data.uv_layers["Light"]
    out = []
    for kind, samples in (("DIFFUSE", 32 if DRAFT else 256), ("AO", 16 if DRAFT else 96)):
        im = bpy.data.images.new(f"{name}_{kind}", size, size, float_buffer=True)
        im.colorspace_settings.name = "Linear Rec.709"
        for m in mats.values():
            n = m.node_tree.nodes.new("ShaderNodeTexImage")
            n.image = im
            m.node_tree.nodes.active = n
        sc.cycles.samples = samples
        extra = {"pass_filter": {"DIRECT", "INDIRECT", "COLOR"}} if kind == "DIFFUSE" else {}
        bpy.ops.object.bake(type=kind, margin=2, margin_type="EXTEND", use_clear=True, uv_layer="Light", **extra)
        a = np.empty(size * size * 4, np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(size, size, 4)[..., :3]
        if kind == "DIFFUSE":
            print("light: mean %.4f, 95%% %.3f, 99%% %.3f" % (a.mean(), np.percentile(a, 95), np.percentile(a, 99)))
            a = a * 8
            a = a / (1 + a.max(2, keepdims=True) * .45)          # soft shoulder instead of clipping
            a = np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055)
        path = os.path.join(TEX, f"{name}_{'light' if kind == 'DIFFUSE' else 'shade'}.jpg")
        j = bpy.data.images.new("out", size, size)
        full = np.ones((size, size, 4), np.float32)
        full[..., :3] = np.clip(a, 0, 1)
        j.colorspace_settings.name = "Non-Color"
        j.pixels.foreach_set(full.ravel())
        j.filepath_raw, j.file_format = path, "JPEG"
        sc.render.image_settings.quality = 92
        j.save()
        out.append(path)
    return light, out


def finish(b, name, size, zone):
    """One .blend: visible meshes split into zones, colliders and markers."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.name = name
    light, (lit, ao) = bake(b.faces, name, size, b.lamps)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    li, ai = bpy.data.images.load(lit), bpy.data.images.load(ao)
    ai.colorspace_settings.name = "Non-Color"
    mats = {m: material(m, li, ai) for m in {f[0] for f in b.faces}}
    groups = {}
    for f, l in zip(b.faces, light):
        c = sum((Vector(p) for p in f[1]), Vector()) / len(f[1])
        groups.setdefault((int((c.x + 46) // zone), int((c.z + 61) // zone)), []).append((f, l))
    for (i, j), items in sorted(groups.items()):
        make_mesh(f"{name}_{i}{j}", [f for f, _ in items], [l for _, l in items], mats)
    for i, (x0, x1, y0, y1, z0, z1) in enumerate(b.cols):
        me = bpy.data.meshes.new(f"COL_{i:03d}")
        hx, hy, hz = (x1 - x0) / 2, (z1 - z0) / 2, (y1 - y0) / 2
        v = [(a * hx, c * hy, e * hz) for a in (-1, 1) for c in (-1, 1) for e in (-1, 1)]
        me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        o = bpy.data.objects.new(me.name, me)
        o.location = ((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2)
        bpy.context.scene.collection.objects.link(o)
    for n, x, z, yaw in b.marks:
        o = bpy.data.objects.new("MARK_" + n, None)
        o.location, o.rotation_euler = (x, -z, 0), (0, 0, yaw)
        o.empty_display_type = "SINGLE_ARROW"
        bpy.context.scene.collection.objects.link(o)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + ".blend"), compress=True)
    print(f"{name}: {len(b.faces)} faces, {len(groups)} zones, {len(b.cols)} colliders")


# the frame around the way to Shirono Sanctum is its own small file, centered on the gate
B = gate = Builder()
torii(0, 0, 4.7, 4.75, .3, "stone", "x")
for s in (-1, 1):
    for y in (.9, 2.1, 3.3):
        tube("metal", (s * 2.64, y, 0), (s * 2.64, y + .16, 0), .345, 10, caps=True)
    tube("glow_violet", (s * 2.64, 1.5, 0), (s * 2.64, 1.56, 0), .325, 10)
    tube("glow_violet", (s * 2.64, 2.7, 0), (s * 2.64, 2.76, 0), .325, 10)
rope((-2.4, 4.0, .32), (2.4, 4.0, .32), .3, .08)
box("stone", -3.4, 3.4, 0, .03, -.7, .7, "d")

finish(ward, "kurosawa_ward", 2048, 34)
finish(gate, "effect_gate_ring", 1024, 200)
