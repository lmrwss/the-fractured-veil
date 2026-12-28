"""Builds Kurogane Spire: a gutted steel floor open to the storm, live conduits in the deck and the
great coil at its north end.  blender -b -P art/kurogane_spire.py
Then run tools/prep_for_threejs.py on art/kurogane_spire.blend."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

X0, X1, Z0, Z1 = -24, 24, -46, 48
ARENA = (0, -20, 16)

floor("deck", X0, X1, Z0, Z1, 0, 6)
for z in range(-44, 48, 8):                              # seams and cross drains
    box("metal", -24, 24, 0, .015, z - .08, z + .08, "d")


def conduit(pts, w=.09, mat="glow_cyan"):
    """A live line set in the deck, between dark lips."""
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        a, b = Vector((x0, 0, z0)), Vector((x1, 0, z1))
        s = Vector((0, 1, 0)).cross(b - a).normalized()
        for m, k, y in (("metal", w * 2.6, .018), (mat, w, .026)):
            o = Vector((0, y, 0))
            B.quad(m, [a + s * k + o, b + s * k + o, b - s * k + o, a - s * k + o])
        B.lamps.append((((x0 + x1) / 2, .5, (z0 + z1) / 2), 10, "#59C4FF", .3))


for s in (-1, 1):
    conduit([(s * 4.6, 46), (s * 4.6, 30), (s * 7, 26), (s * 7, 6), (s * 3.5, 1), (s * 3.5, -4.4)])
    conduit([(s * 15.6, -20), (s * 22.5, -20)])
disc("metal", 0, -20, 15.5, 16.1, 56, .018); disc("glow_cyan", 0, -20, 15.72, 15.88, 56, .027)
disc("metal", 0, -20, 5.2, 5.7, 32, .018); disc("glow_cyan", 0, -20, 5.38, 5.5, 32, .027)
for i in range(6):
    a = TAU * i / 6 + .52
    conduit([(math.cos(a) * 5.6, -20 + math.sin(a) * 5.6), (math.cos(a) * 15.6, -20 + math.sin(a) * 15.6)], .05)


def girder(a, b, r, mat="girder"):
    """I-beam between two points."""
    a, b = Vector(a), Vector(b)
    ax = (b - a).normalized()
    s = ax.cross(Vector((0, 1, 0)) if abs(ax.y) < .9 else Vector((1, 0, 0))).normalized()
    t = ax.cross(s)
    def slab(w, h0, h1):
        c = [a + s * u + t * v for u, v in ((-w, h0), (w, h0), (w, h1), (-w, h1))]
        d = [p + (b - a) for p in c]
        for i in range(4):
            j = (i + 1) % 4
            B.quad(mat, [c[i], d[i], d[j], c[j]][::-1])
        B.quad(mat, d); B.quad(mat, c[::-1])
    slab(r, -r, -r * .72); slab(r, r * .72, r); slab(r * .16, -r * .72, r * .72)


# standing frame: columns down both sides, some torn off, ribs overhead
for i, z in enumerate(range(-42, 49, 9)):
    for s in (-1, 1):
        k = (i * 2 + (s > 0)) % 5
        h = 15 if k != 2 else 6.5
        girder((s * 21.6, 0, z), (s * 21.6 - s * (0 if h > 9 else .8), h, z), .55)
        box("hull", s * 21.6 - .85, s * 21.6 + .85, 0, .35, z - .85, z + .85, "d")
        B.col(s * 21.6 - .7, s * 21.6 + .7, z - .7, z + .7, 8)
        if h > 9 and z < 44:
            girder((s * 21.6, 7.4, z), (s * 21.6, 7.4, z + 9), .3)
        if h > 9:
            girder((s * 21.6, 14.6, z), (s * (3 if k in (0, 3) else 11), 15.6 - (k == 1) * 2.4, z), .4)
# walls of broken glazing between the columns
for s in (-1, 1):
    f = Frame(s * 23.2, 1, -s, 0)
    f.box("hull", -47, 47, 0, 1.0, -.3, .3, "d")
    for i in range(47):
        u = -46.5 + i * 2
        if (i * 7 + (s > 0) * 3) % 11 < 8:
            h = 3 + (i * 13 % 7) * .7
            f.box("metal", u - .05, u + .05, 1, h, -.05, .05, "d")
            if (i * 5) % 4:
                f.quad("glass", u + .05, u + 1.95, 1, 1 + (h - 1) * (.4 + (i * 3 % 5) * .13), 0); 
    B.col(min(s * 22.8, s * 24), max(s * 22.8, s * 24), Z0, Z1, 8)
for z, face in ((-45.4, 1), (47.4, -1)):
    f = Frame(0, z, 0, face)
    for u0, u1 in ((-24, -3.2), (3.2, 24)):
        f.box("hull", u0, u1, 0, 5.4, -.4, .4, "d"); f.solid(u0, u1, -.6, .6, 8)
        for i in range(6):
            q = u0 + (u1 - u0) * (i + .5) / 6
            f.box("girder", q - .14, q + .14, 0, 5.6, .4, .55, "bd")
    f.box("girder", -3.6, 3.6, 4.5, 5.6, -.5, .5)
    for u in (-3.4, 3.4):
        f.box("girder", u - .25, u + .25, 0, 4.6, -.5, .6, "d")
        p = f.at(u * .92, 4.2, .75)
        tube("glow_cyan", (p.x, 3.9, p.z), (p.x, 4.3, p.z), .1, 6, caps=True); B.lamps.append(((p.x, 4, p.z + face * .5), 26, "#6FCBFF", .2))


def coil(x, z, r, h, rings, solid=True):
    """Stacked insulator with copper windings and a live crown."""
    tube("hull", (x, 0, z), (x, .5, z), r * 1.3, 14, r * 1.2, True)
    tube("girder", (x, .5, z), (x, h, z), r * .45, 10, caps=True)
    for i in range(rings):
        y = .9 + (h - 1.6) * i / rings
        q = r * (1 - .35 * i / rings)
        tube("ceramic", (x, y, z), (x, y + .14, z), q * .7, 14, q, False); tube("ceramic", (x, y + .14, z), (x, y + .24, z), q, 14, q * .66, True)
        torus("copper", (x, y + .36, z), q * .74, .06 * r + .02, 16, 5)
    torus("glow_cyan", (x, h - .35, z), r * .8, .07 + .03 * r, 18, 5)
    tube("copper", (x, h - .1, z), (x, h + .6 * r + .4, z), .1 * r + .03, 6, .01)
    if solid:
        B.col(x - r * 1.05, x + r * 1.05, z - r * 1.05, z + r * 1.05, 6)
    B.lamps.append(((x, h - .3, z), 60 + 40 * r, "#5FC6FF", .5))


for x, z, r, h in ((-16.5, 31, 1.1, 5.4), (16.5, 24, 1.1, 5.4), (-16, 10, 1.2, 6), (16.4, 4, 1.2, 6)):
    coil(x, z, r, h, 7)
for i in range(4):
    a = math.pi * (.25 + .5 * i)
    coil(math.cos(a) * 19.0, -20 + math.sin(a) * 19.0, .9, 4.6, 6)
coil(0, -41.5, 2.6, 15, 12)                              # the great coil
for i in range(8):
    a = math.pi * (i + .5) / 8
    q = Vector((math.cos(a) * 11, .1, -41.5 + math.sin(a) * 3))
    tube("rubber", (math.cos(a) * 3, .15, -41.5 + math.sin(a) * 3), (math.cos(a) * 7, .15, -42 + math.sin(a) * 4.6), .16, 6)
for a, b, g in (((-16.5, 5.6, 31), (-16, 6.2, 10), 1.4), ((16.5, 5.6, 24), (16.4, 6.2, 4), 1.2), ((-16, 6.2, 10), (-13.4, 4.9, -6.6), 1), ((16.4, 6.2, 4), (13.4, 4.9, -6.6), .8), ((-13.4, 4.9, -33.4), (0, 14.6, -41.5), 1.6), ((13.4, 4.9, -33.4), (0, 14.6, -41.5), 1.6)):
    cable(a, b, g, .05, 9)
for i in range(16):                                      # torn cables from the ribs
    x, z = rng.choice([-1, 1]) * rng.uniform(5, 19), rng.uniform(-40, 44)
    y = rng.uniform(5, 9)
    cable((x, 15, z), (x + rng.uniform(-2, 2), y, z + rng.uniform(-2, 2)), .3, .045, 4)

# wreckage: crates of cells, a fallen beam, a bent stair
def cells(x, z, w, d, h):
    box("hull", x - w, x + w, 0, h, z - d, z + d, "d")
    for i in range(int(w * 2 / .5)):
        u = x - w + .25 + i * .5
        tube("ceramic", (u, h, z), (u, h + .25, z), .15, 8, caps=True); tube("glow_cyan", (u, h + .25, z), (u, h + .33, z), .09, 6, caps=True)
    B.col(x - w, x + w, z - d, z + d, 2)
    B.lamps.append(((x, h + .7, z + .4), 12, "#59C4FF", .3))


cells(-11, 37.6, 1.5, .5, 1.1); cells(12, 41, 1.5, .5, 1.1); cells(12.6, 13, 1, .6, 1.3); cells(-12.4, 19.5, 1.5, .6, 1); cells(-19.4, -30, 1, .6, 1.2)
girder((-9.2, .5, -1), (-19, 6.4, 3), .45); B.col(-12.4, -8.8, -1.6, .8, 2)
girder((9.6, .5, 18.4), (19.4, .5, 16.4), .45); B.col(9.2, 19.6, 15.8, 19, 1.4)
for i in range(16):
    box("girder", 17.6, 20.4, .28 * i, .28 * i + .07, 33 + i * .36, 33.34 + i * .36)
for x in (17.5, 20.5):
    girder((x, 0, 32.9), (x, 4.6, 38.8), .16)
B.col(17.2, 20.8, 32.6, 39, 5)
box("girder", 16.6, 21.4, 4.48, 4.62, 38.8, 43)
# shelter of the people who hold out here
box("tarp", -11.6, -5.8, 2.5, 2.56, 33.4, 36.4)
for x in (-11.5, -5.9):
    for z in (33.5, 36.3):
        tube("metal", (x, 0, z), (x, 2.5, z), .05, 5); B.col(x - .12, x + .12, z - .12, z + .12, 2)
lantern(-8.6, 1.75, 34.9, .18, .42, "glow_warm"); B.lamps.append(((-8.6, 1.8, 34.4), 60, "#FFB46A", .3))
box("wood", -10.8, -9.4, 0, .5, 33.7, 34.4, "d"); B.col(-10.9, -9.3, 33.6, 34.5, 1)

# the rest of the ruin, too far to reach
B.far = True
def tower(x, z, w, d, y0, y1, cut):
    n = 4
    for i, f in enumerate((Frame(x, z + d, 0, 1), Frame(x, z - d, 0, -1), Frame(x + w, z, 1, 0), Frame(x - w, z, -1, 0))):
        q = w if i < 2 else d
        for j in range(n):
            u0, u1 = -q + 2 * q * j / n, -q + 2 * q * (j + 1) / n
            top = y1 - cut * ((j * 7 + i * 3) % 5) / 4
            f.quad("spirewin", u0, u1, y0, top, 0, [((j) / n, y0 / 40), ((j + 1) / n, y0 / 40), ((j + 1) / n, top / 40), (j / n, top / 40)])
            f.box("girder", u0 - .3, u0 + .3, y0, top + 3, -.2, .5, "bd")
    B.quad("girder", [(x - w, y1 - cut, z + d), (x + w, y1 - cut, z + d), (x + w, y1 - cut, z - d), (x - w, y1 - cut, z - d)])


for t in ((-52, -34, 9, 9, -40, 46, 14), (54, -58, 11, 9, -40, 70, 20), (-66, -86, 13, 12, -40, 96, 22), (22, -112, 14, 12, -40, 84, 18), (62, 10, 9, 11, -40, 38, 12), (-58, 30, 9, 9, -40, 54, 16), (-26, -96, 9, 9, -40, 58, 14), (34, 84, 10, 9, -40, 50, 14), (-24, 90, 12, 10, -40, 64, 16)):
    tower(*t)
coil(0, -66, 9, 74, 14, False)                           # the spire itself
for s in (-1, 1):
    girder((s * 12, -40, -66), (s * 3, 60, -66), 1.2); girder((s * 24, 12, -46), (s * 6, 34, -62), .9)
box("hull", -24, 24, -40, -.02, -46, 48, "t")
B.far = False

edge(X0, X1, Z0, Z1)
B.marks += [("spawn", 0, 40, math.pi), ("boss", 0, -31, 0), ("back", 0, 46.5, math.pi), ("dream", 0, -36.6, 0)]
finish(B, "kurogane_spire", 2048, 34)
