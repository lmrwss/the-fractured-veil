"""Shared kit for the districts after Kurosawa Ward: a face builder, props, and the bake.
Not run on its own; see shirono_sanctum.py, ash_dunes.py, kurogane_spire.py, fractured_dream.py.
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
    # Shirono Sanctum
    "chalk": ("#FFFFFF", "chalk", 4, .8, 0, 0), "gravel": ("#FFFFFF", "gravel", 4, .95, 0, 0),
    "limewash": ("#EFEAE0", "plaster", 5, .85, 0, 0), "vermilion": ("#C4342A", "plaster", 3, .5, 0, 0),
    "timber": ("#6E5648", "wood", 1.6, .75, 0, 0), "blossom": ("#FFFFFF", "blossom", 1.6, .9, 0, 0),
    "pond": ("#1E3A40", None, 1, .08, 0, 0), "paper": ("#FFE3B4", None, 1, .6, 0, .9),
    # The Ash Dunes
    "sand": ("#FFFFFF", "sand", 6, .95, 0, 0), "marble": ("#FFFFFF", "marble", 5, .6, 0, 0),
    "bone": ("#CFC8BC", "plaster", 3, .7, 0, 0), "blade": ("#8E96A6", None, 1, .3, .85, 0),
    "rust": ("#6A4238", "plaster", 1.5, .8, .4, 0), "tarp": ("#6A5C78", "plaster", 3, .95, 0, 0),
    "glow_moon": ("#B9C8FF", None, 1, .5, 0, 1.3),
    # Kurogane Spire
    "deck": ("#FFFFFF", "deck", 4, .42, .45, 0), "girder": ("#3C4656", "plaster", 2, .5, .55, 0),
    "hull": ("#59667C", "deck", 6, .5, .4, 0), "copper": ("#A8663C", None, 1, .35, .8, 0),
    "ceramic": ("#C9D3DE", None, 1, .3, 0, 0), "spirewin": ("#000000", "spirewin", 0, .4, 0, .7),
    # The Fractured Dream
    "inkfloor": ("#FFFFFF", "inkfloor", 8, .7, 0, 0), "ink": ("#0E0E11", None, 1, .22, 0, 0),
    "page": ("#EDEBE4", "plaster", 6, .9, 0, 0), "facade": ("#FFFFFF", "facade", 12, .85, 0, 0),
    "facade_neg": ("#FFFFFF", "facade_neg", 12, .85, 0, 0), "thread": ("#C2202E", None, 1, .7, 0, 0),
    "glow_thread": ("#FF2A3C", None, 1, .5, 0, 1.2),
}
GLOWS = {k for k, v in MATS.items() if v[5]}
WALLS = ["wall_slate", "wall_plum", "wall_cream", "wall_teal", "wall_rust", "wall_ink", "brick"]


class Builder:
    def __init__(self):
        self.faces, self.cols, self.marks, self.lamps = [], [], [], []
        self.far = False      # True while building scenery nobody can walk to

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
        self.faces.append((mat, pts, uv, 0 if self.far else light))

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


def floor(mat, x0, x1, z0, z1, y=0.0, size=5.0):
    nx, nz = max(1, round((x1 - x0) / size)), max(1, round((z1 - z0) / size))
    for i in range(nx):
        for j in range(nz):
            a, b = x0 + (x1 - x0) * i / nx, x0 + (x1 - x0) * (i + 1) / nx
            c, e = z0 + (z1 - z0) * j / nz, z0 + (z1 - z0) * (j + 1) / nz
            B.quad(mat, [(a, y, e), (b, y, e), (b, y, c), (a, y, c)])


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


def tree(x, z, h, r, seed, leaf="leaf", solid=True):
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
                B.quad(leaf, f)
    if solid:
        B.col(x - .35, x + .35, z - .35, z + .35, 5)


# ------------------------------ shapes the later districts share ------------------------------
def roof(x0, x1, z0, z1, y, rise, ridge="z", tile="rooftile", under="timber", gable="limewash", n=6):
    """Swept gable roof. `ridge` is the axis the ridge follows; y is the eave height."""
    along = (z0, z1) if ridge == "z" else (x0, x1)
    across = (x0, x1) if ridge == "z" else (z0, z1)
    half, mid = (across[1] - across[0]) / 2, sum(along) / 2
    P = (lambda a, h, l: Vector((a, h, l))) if ridge == "z" else (lambda a, h, l: Vector((l, h, a)))
    prof = [(0, 0), (.28, .1), (.55, .3), (.8, .62), (1, 1)]
    lift = lambda l: .09 * rise * abs((l - mid) / ((along[1] - along[0]) / 2)) ** 3
    for (a, p), (b, q) in zip(prof, prof[1:]):
        for i in range(n):
            la, lb = (along[0] + (along[1] - along[0]) * k / n for k in (i, i + 1))
            for s, e in ((1, across[0]), (-1, across[1])):
                f = [P(e + s * a * half, y + p * rise + lift(la), la), P(e + s * a * half, y + p * rise + lift(lb), lb),
                     P(e + s * b * half, y + q * rise + lift(lb), lb), P(e + s * b * half, y + q * rise + lift(la), la)]
                flip = (s > 0) == (ridge == "z")
                B.quad(tile, f if flip else f[::-1])
                g = [v - Vector((0, .14, 0)) for v in f]
                B.quad(under, g[::-1] if flip else g)
                if a == 0:
                    f = [f[0] - Vector((0, .14, 0)), f[1] - Vector((0, .14, 0)), f[1], f[0]]
                    B.quad(under, f if flip else f[::-1])
        for l, s in ((along[0] + .25, -1), (along[1] - .25, 1)):
            f = [P(across[0] + a * half, y + p * rise, l), P(across[1] - a * half, y + p * rise, l),
                 P(across[1] - b * half, y + q * rise, l), P(across[0] + b * half, y + q * rise, l)]
            flip = (s > 0) == (ridge == "z")
            B.quad(gable, f if flip else f[::-1])
    c = sum(across) / 2
    e = [P(c - .22, 0, along[0] - .1), P(c + .22, 0, along[1] + .1)]
    box(tile, min(v.x for v in e), max(v.x for v in e), y + rise - .1, y + rise + .32, min(v.z for v in e), max(v.z for v in e))


def disc(mat, x, z, r0, r1, seg=48, y=0.0, uv=None, skip=()):
    """Flat ring; r0 = 0 gives a full circle."""
    for i in range(seg):
        if i in skip:
            continue
        a, b = TAU * i / seg, TAU * (i + 1) / seg
        p = lambda r, t: (x + math.cos(t) * r, y, z + math.sin(t) * r)
        B.quad(mat, [p(r1, b), p(r1, a), p(r0, a), p(r0, b)] if r0 else [p(r1, b), p(r1, a), (x, y, z)], uv)


def torus(mat, c, R, r, seg=20, side=6, axis="y"):
    """Ring of round section around a vertical (y) or lying (x, z) axis."""
    c = Vector(c)
    def p(i, j):
        a, b = TAU * i / seg, TAU * j / side
        q, h = R + r * math.cos(b), r * math.sin(b)
        v = (math.cos(a) * q, h, math.sin(a) * q)
        return c + Vector(v if axis == "y" else (h, v[0], v[2]) if axis == "x" else (v[0], v[2], h))
    for i in range(seg):
        for j in range(side):
            f = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)]
            B.quad(mat, f if axis != "z" else f)


def field(mat, x0, x1, z0, z1, size, height):
    """Ground that rises and falls: height(x, z) in metres."""
    nx, nz = max(1, round((x1 - x0) / size)), max(1, round((z1 - z0) / size))
    X = [x0 + (x1 - x0) * i / nx for i in range(nx + 1)]
    Z = [z0 + (z1 - z0) * i / nz for i in range(nz + 1)]
    V = [[Vector((x, height(x, z), z)) for z in Z] for x in X]
    t = MATS[mat][2]
    for i in range(nx):
        for j in range(nz):
            f = [V[i][j + 1], V[i + 1][j + 1], V[i + 1][j], V[i][j]]
            for q in ((f[0], f[1], f[2]), (f[0], f[2], f[3])):
                B.quad(mat, q, [(p.x / t, -p.z / t) for p in q])


def pillar(x, z, r, h, mat="marble", seg=16, lean=(0, 0), broken=0, solid=True, base=True, y=0.0):
    """Fluted column; `broken` is how ragged the top is, in metres."""
    q = random.Random(int(x * 31 + z * 17))
    if base:
        box(mat, x - r * 1.3, x + r * 1.3, y, y + r * .35, z - r * 1.3, z + r * 1.3, "d")
        tube(mat, (x, y + r * .35, z), (x, y + r * .6, z), r * 1.18, seg, r * 1.05, True)
    n, y0 = seg * 2, y + (r * .6 if base else 0)
    top = [h - (q.uniform(0, broken) if broken else 0) for _ in range(n)]
    P = lambda i, u: Vector((x + lean[0] * u + math.cos(TAU * i / n) * r * (1 if i % 2 else .9) * (1 - .14 * u), 0, z + lean[1] * u + math.sin(TAU * i / n) * r * (1 if i % 2 else .9) * (1 - .14 * u)))
    cuts = max(1, round(h / 9))
    for i in range(n):
        j = (i + 1) % n
        for k in range(cuts):
            u, w = k / cuts, (k + 1) / cuts
            a, b, c, d = P(i, u), P(j, u), P(j, w), P(i, w)
            a.y = b.y = y0 + (h - y0) * u
            c.y, d.y = (top[j], top[i]) if k == cuts - 1 else [y0 + (h - y0) * w] * 2
            B.quad(mat, [b, a, d, c])
        a, b = P(i, 1), P(j, 1)
        a.y, b.y = top[i], top[j]
        B.quad(mat, [b, a, Vector((x + lean[0], h - broken * .6, z + lean[1]))])
    if solid:
        k = r * (1.3 if base else .95)
        B.col(x - k, x + k, z - k, z + k, 5)


def grave_blade(x, z, seed, size=1.0):
    """A weapon left standing in the ground, hilt up."""
    q = random.Random(seed)
    lean = Vector((q.uniform(-.28, .28), 1, q.uniform(-.28, .28))).normalized()
    yaw = q.uniform(0, math.pi)
    s = Vector((math.cos(yaw), 0, math.sin(yaw)))
    s = (s - lean * s.dot(lean)).normalized()
    d = lean.cross(s)
    o, kind = Vector((x, -.05, z)), q.randrange(4)
    L, w = size * q.uniform(.8, 1.2) * (1.5 if kind == 1 else 1), size * (.11 if kind == 2 else .055)
    at = lambda h, a, b: o + lean * h + s * a + d * b
    m = "rust" if q.random() < .45 else "blade"
    if kind == 3:                                       # spear
        tube("wood_dark", at(0, 0, 0), at(L * 1.9, 0, 0), .025 * size, 5)
        for e in (1, -1):
            f = [at(L * 1.9, -.07 * size, .01 * e), at(L * 1.9, .07 * size, .01 * e), at(L * 2.35, 0, 0)]
            B.quad(m, f if e > 0 else f[::-1])
        return
    for e in (1, -1):
        for a, b in ((-w, 0), (0, w)):
            f = [at(0, a, .014 * e * (a == 0)), at(0, b, .014 * e * (b == 0)), at(L, b, .014 * e * (b == 0)), at(L, a, .014 * e * (a == 0))]
            B.quad(m, f if e > 0 else f[::-1])
    g = .2 * size if kind != 0 else .1 * size
    tube("gold" if q.random() < .3 else "metal", at(L, -g, 0), at(L, g, 0), .028 * size, 5, caps=True)
    tube("cloth_indigo" if q.random() < .5 else "cloth_red", at(L, 0, 0), at(L + .3 * size, 0, 0), .024 * size, 5, caps=True)


def edge(x0, x1, z0, z1, gaps=()):
    """Invisible walls just inside the outer edge."""
    for a in ((x0, x0 + .5, z0, z1), (x1 - .5, x1, z0, z1), (x0, x1, z0, z0 + .5), (x0, x1, z1 - .5, z1)):
        B.col(*a, 8)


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
    for mat, pts, uv, near in faces:
        e = (pts[1] - pts[0])
        x = e.normalized()
        n = x.cross(pts[-1] - pts[0]).normalized()
        y = n.cross(x)
        q = [((p - pts[0]).dot(x), (p - pts[0]).dot(y)) for p in pts]
        x0, y0 = min(a for a, _ in q), min(b for _, b in q)
        q = [(a - x0, b - y0) for a, b in q]
        far = min(p.y for p in pts) > 9 or mat in GLOWS
        dims.append((q, max(a for a, _ in q), max(b for _, b in q), (.02 if mat in GLOWS else .4 if far else 1) * (1 if near else .12)))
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
    left, top = min(c[0] for c in b.cols), min(c[4] for c in b.cols)
    for f, l in zip(b.faces, light):
        c = sum((Vector(p) for p in f[1]), Vector()) / len(f[1])
        key = (name, int((c.x - left) // zone), int((c.z - top) // zone)) if f[3] else ("FAR", int(c.x > 0), int(c.z > 0))
        groups.setdefault(key, []).append((f, l))
    for (part, i, j), items in sorted(groups.items()):
        make_mesh(f"{part}_{i}{j}", [f for f, _ in items], [l for _, l in items], mats)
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
