"""Builds the Fractured Dream: a paper-white square under a city that hangs upside down, drawn in ink,
with one red thread through it.  blender -b -P art/fractured_dream.py
Then run tools/prep_for_threejs.py on art/fractured_dream.blend."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

X0, X1, Z0, Z1 = -24, 24, -46, 48

floor("inkfloor", X0, X1, Z0, Z1, 0, 6)
# the square is a broken clock face without hands
disc("ink", 0, -20, 16, 16.5, 72, .015); disc("ink", 0, -20, 13.6, 13.75, 72, .015); disc("ink", 0, -20, 4, 4.3, 48, .015)
for i in range(60):
    a = TAU * i / 60
    c, s = math.cos(a), math.sin(a)
    w, r0 = (.22, 13.8) if i % 5 == 0 else (.05, 15)
    P = lambda r, k: (c * r - s * k, .016, -20 + s * r + c * k)
    B.quad("ink", [P(r0, w), P(16, w), P(16, -w), P(r0, -w)])


def blot(x, z, r, seed, y=.012):
    """Pool of standing ink."""
    q = random.Random(seed)
    n = 22
    R = [r * (1 + .28 * math.sin(i * 1.7 + seed) * q.random() + q.uniform(-.1, .1)) for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        a, b = TAU * i / n, TAU * j / n
        B.quad("ink", [(x + math.cos(b) * R[j], y, z + math.sin(b) * R[j]), (x + math.cos(a) * R[i], y, z + math.sin(a) * R[i]), (x, y, z)])
    for k in range(5):
        a, d, s = q.uniform(0, TAU), r * q.uniform(1.3, 1.8), r * q.uniform(.05, .14)
        disc("ink", x + math.cos(a) * d, z + math.sin(a) * d, 0, s, 9, y)


for i, (x, z, r) in enumerate(((-9, 28, 2.6), (10.5, 21, 3), (-13, 9, 2.4), (12.6, 2, 2), (6, 34, 1.3), (-17, -6, 2.2), (18.6, -34, 2.2), (-18, -36, 2.4), (-16, 38, 1.8), (16, 39, 2))):
    blot(x, z, r, i)

# the red thread: along the ground, then up to the seam
line = [Vector((1.3 * math.sin(z * .23), .03, z)) for z in [46 - i * 1.5 for i in range(33)]]
for a, b in zip(line, line[1:]):
    tube("glow_thread", a, b, .028, 4)
for i, (x, z) in enumerate(((-6, 24), (6.4, 15), (-6.2, 6))):
    p = Vector((1.3 * math.sin(z * .23), .03, z))
    tube("ink", (x, 0, z), (x, 3.6, z), .07, 6); cable_ = [p, Vector((x * .5, 1.2, z)), Vector((x, 3.4, z))]
    for a, b in zip(cable_, cable_[1:]):
        tube("glow_thread", a, b, .02, 4)
    B.col(x - .2, x + .2, z - .2, z + .2, 4)

# houses drawn on both sides: paper walls, ink edges
def block(x0, x1, z0, z1, h, mat, y=0.0, down=False, solid=True):
    """Drawn building. down: hangs from height y instead of standing on it."""
    a, b = (y - h, y) if down else (y, y + h)
    t = 12
    for f, q in ((Frame((x0 + x1) / 2, z1, 0, 1), (x1 - x0) / 2), (Frame((x0 + x1) / 2, z0, 0, -1), (x1 - x0) / 2), (Frame(x1, (z0 + z1) / 2, 1, 0), (z1 - z0) / 2), (Frame(x0, (z0 + z1) / 2, -1, 0), (z1 - z0) / 2)):
        v0, v1 = (h / t, 0) if down else (0, h / t)
        f.quad(mat, -q, q, a, b, 0, [(-q / t, v0), (q / t, v0), (q / t, v1), (-q / t, v1)])
        e = "ink" if mat == "facade" else "page"
        for u in (-q, q):
            f.box(e, u - .1, u + .1, a, b, -.1, .1, "btd")
    m = "page" if mat == "facade" else "ink"
    if down:
        B.quad(m, [(x0, a, z0), (x1, a, z0), (x1, a, z1), (x0, a, z1)])
        box("ink", x0 - .3, x1 + .3, a - .25, a, z0 - .3, z1 + .3)
    else:
        B.quad(m, [(x0, b, z1), (x1, b, z1), (x1, b, z0), (x0, b, z0)])
        box("ink", x0 - .25, x1 + .25, b, b + .25, z0 - .25, z1 + .25, "d")
    if solid:
        B.col(x0, x1, z0, z1, 8)


z = 47.5
for i, (d, h, w) in enumerate(((9, 9, 4.4), (7, 13, 5.2), (10, 7, 3.8), (8, 15, 5), (9, 10, 4.2), (8, 6, 3))):
    block(-24, -24 + w, z - d, z - .4, h, "facade" if i % 2 else "facade_neg")
    block(24 - w, 24, z - d - 2 * (i % 2), z - .4 - 2 * (i % 2), h * (1.3 if i % 2 else .8), "facade_neg" if i % 3 == 1 else "facade")
    z -= d
for x0, x1, h in ((-24, -14, 12), (-14, -3.4, 7), (3.4, 13, 9), (13, 24, 15)):
    block(x0, x1, -46, -42.6, h, "facade" if h != 7 else "facade_neg")
for x0, x1 in ((-19, -3.2), (3.2, 19)):
    box("page", x0, x1, 0, 2.6, 46.9, 47.5, "d"); box("ink", x0, x1, 2.6, 2.8, 46.8, 47.6); B.col(x0, x1, 46.8, 48, 6)
for x in (-3.2, 3.2):                                    # frames of the two gates
    for g in (46.9, -43):
        box("ink", x - .22, x + .22, 0, 4.7, g - .22, g + .22, "d")
for g in (46.9, -43):
    box("ink", -3.4, 3.4, 4.6, 4.9, g - .2, g + .2)


# lamp posts: half of them hang from the sky
def lamp(x, z, down):
    P = (lambda y: 17 - y) if down else (lambda y: y)
    k = -1 if down else 1
    lo = lambda a, b: (min(P(a), P(b)), max(P(a), P(b)))
    tube("ink", (x, lo(0, 4.4)[0], z), (x, lo(0, 4.4)[1], z), .07, 6)
    tube("ink", (x, P(4.3), z), (x + .9, P(4.3), z), .05, 5, caps=True)
    y = lo(3.75, 4.2)
    tube("glow_white", (x + .85, y[0], z), (x + .85, y[1], z), .16, 6, caps=True)
    if not down:
        B.col(x - .15, x + .15, z - .15, z + .15, 4)


for i, z in enumerate((40, 30, 20, 10, 0)):
    lamp(-8.4, z, i % 2 == 1); lamp(7.6, z - 4, i % 2 == 0)
# stairs that go nowhere, and a tree without colour
for i in range(12):
    box("page", 12.6, 15.6, .32 * i, .32 * i + .32, 27 + i * .4, 27.4 + i * .4, "d" if i == 0 else "")
    box("ink", 12.58, 15.62, .32 * i + .27, .32 * i + .33, 26.97 + i * .4, 27.1 + i * .4)
B.col(12.6, 15.6, 27, 31.8, 5)
MATS["leaf_ink"] = MATS["ink"]
tree(-12.4, 18.6, 5.6, 2.4, 4, "ink"); tree(12.8, 11, 5, 2.1, 9, "ink")
# cards: empty ones, standing around the square like gravestones
for i in range(14):
    a = TAU * (i + .5) / 14
    x, z = math.cos(a) * 18.4, -20 + math.sin(a) * 18.4
    if z > -4 or z < -37 or abs(x) > 18.3:
        continue
    f = Frame(x, z, -math.cos(a), -math.sin(a))
    f.box("ink", -.75, .75, 0, 2.3, -.07, .07, "d"); f.quad("page", -.62, .62, .13, 2.17, .08); f.quad("thread", -.08, .08, .3, 2, .09)
    f.solid(-.7, .7, -.35, .35, 3)

# overhead: the other half of the city
B.far = True
q = random.Random(5)
for i in range(-4, 5):
    for j in range(-6, 5):
        x, z = i * 17 + q.uniform(-2, 2), j * 17 - 6 + q.uniform(-2, 2)
        near = math.hypot(x, z + 10)
        h = q.uniform(12, 30) * (1 if near > 26 else .55)
        w, d = q.uniform(4, 6.4), q.uniform(4, 6.4)
        block(x - w, x + w, z - d, z + d, h, "facade" if (i + j) % 2 else "facade_neg", 62, True, False)
floor("page", -90, 90, -124, 90, 62.1, 60)
B.faces[-9:] = [(m, p[::-1], u[::-1], l) for m, p, u, l in B.faces[-9:]] if B.faces[-1][0] == "page" else B.faces[-9:]
for x, z, w, h in ((-44, -30, 9, 34), (46, -48, 10, 42), (-52, 14, 10, 28), (50, 6, 9, 36), (-30, -78, 11, 50), (28, -84, 10, 38), (0, -96, 12, 58), (-40, 62, 9, 30), (42, 58, 10, 26), (4, 84, 12, 34)):
    block(x - w, x + w, z - w * .8, z + w * .8, h, "facade" if w % 2 else "facade_neg", -1, False, False)
floor("page", -100, -24, -130, 100, -.05, 76); floor("page", 24, 100, -130, 100, -.05, 76); floor("page", -24, 24, -130, -46, -.05, 48); floor("page", -24, 24, 48, 100, -.05, 48)
B.far = False

edge(X0, X1, Z0, Z1)
B.marks += [("spawn", 0, 40, math.pi), ("boss", 0, -31, 0), ("back", 0, 46.2, math.pi)]
finish(B, "fractured_dream", 2048, 34)
