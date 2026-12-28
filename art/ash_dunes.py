"""Builds the Ash Dunes: pale quartz sand, colossal white pillars, thousands of dumped weapons and
the ring of broken columns around the Hollow Crown's seat.  blender -b -P art/ash_dunes.py
Then run tools/prep_for_threejs.py on art/ash_dunes.blend."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

from mathutils import noise

X0, X1, Z0, Z1 = -30, 30, -46, 50
ARENA = (0, -20, 17)
wave = lambda x, z, s, k=0: noise.noise(Vector((x / s, z / s, k)))


def dune(x, z):
    """Flat to walk on; rises into banks at the sides and far beyond."""
    out = max(abs(x) - 21 - 3 * wave(0, z, 13, 3), 0)
    far = max(-47 - z, z - 51, 0)
    d = max(out, far)
    k = min(d / 9, 1)
    return k * k * (3 - 2 * k) * (3.4 + 2.2 * wave(x, z, 16) + min(d, 60) * .05 + 3 * max(0, wave(x, z, 38, 5)) * min(d / 25, 1))


field("sand", X0, X1, Z0, Z1, 2.4, dune)
B.far = True
field("sand", -130, X0, -130, 120, 8, lambda x, z: dune(x, z) - .05); field("sand", X1, 130, -130, 120, 8, lambda x, z: dune(x, z) - .05)
field("sand", X0, X1, -130, Z0, 7.5, lambda x, z: dune(x, z) - .05); field("sand", X0, X1, Z1, 120, 7.5, lambda x, z: dune(x, z) - .05)
B.far = False
for z0, z1 in ((-46, 50),):
    for i in range(24):                                 # the banks hold you in
        a, b = z0 + (z1 - z0) * i / 24, z0 + (z1 - z0) * (i + 1) / 24
        w = 24.5 + 3 * wave(0, (a + b) / 2, 13, 3)
        B.col(-30, -w, a, b, 6); B.col(w, 30, a, b, 6)

# the way: worn slabs, half drowned in sand
for i in range(26):
    z = 45 - i * 2.05
    if z < -2:
        break
    x = 1.6 * math.sin(i * .5)
    if i % 6 != 4:
        box("marble", x - 1.5 + .3 * wave(i, 0, 1.7), x + 1.5 + .3 * wave(0, i, 1.7), -.1, .035, z - .85, z + .85, "d")

# colossal pillars, some whole, some snapped
for x, z, r, h, br in ((-13.5, 27, 1.9, 34, 0), (14, 20, 2.1, 38, 0), (-15, 4, 2, 30, 2), (15.5, 1, 1.8, 11, 3), (12.5, 39, 1.7, 7, 2.4), (-11.5, 44, 1.6, 26, 0)):
    pillar(x, z, r, h, broken=br)
for i in range(12):                                     # ring around the seat
    a = TAU * (i + .5) / 12
    x, z = ARENA[0] + math.cos(a) * 19, ARENA[1] + math.sin(a) * 19
    if abs(x) < 6 and z > -20:
        continue
    pillar(x, z, 1.05, rng.choice([3.2, 5.5, 13, 16, 9]), broken=1.4, seg=12)
B.far = True
for x, z, r, h, br in ((-48, -40, 4.5, 74, 0), (46, -62, 5, 88, 4), (-62, 20, 5, 80, 0), (58, 10, 4.5, 60, 8), (-30, -84, 5.5, 96, 0), (22, -100, 6, 104, 0), (70, -20, 5, 82, 0), (-78, -58, 6, 100, 6), (40, 66, 4, 60, 0), (-44, 74, 4.6, 70, 0)):
    pillar(x, z, r, h, broken=br, seg=10, solid=False, y=-1)
B.far = False


def drum(x, z, r, L, yaw):
    """A fallen piece of column."""
    c, s = math.cos(yaw), math.sin(yaw)
    tube("marble", (x - c * L / 2, r * .72, z - s * L / 2), (x + c * L / 2, r * .72, z + s * L / 2), r, 18, r * .96, True)
    hx, hz = abs(c) * L / 2 + abs(s) * r, abs(s) * L / 2 + abs(c) * r
    B.col(x - hx * .9, x + hx * .9, z - hz * .9, z + hz * .9, 2.5)


drum(9.6, 9, 1.4, 3.6, .1); drum(-9.8, 15.5, 1.3, 3.2, 1.5); drum(17.6, 29.5, 1.6, 5, 1.62)

# the seat: three steps, a tall split slab, a halo of blades
box("marble", -4.4, 4.4, 0, .3, -42.6, -38.4, "d"); box("marble", -3.4, 3.4, .3, .6, -42.4, -39, "d"); box("marble", -1.2, 1.2, .6, 1.15, -41.9, -40.2, "d")
for s in (-1, 1):
    B.quad("marble", [(s * .15, .6, -41.6), (s * 1.7, .6, -41.6), (s * 1.25, 6.2, -41.8), (s * .3, 5.2, -41.8)][::s])
    B.quad("marble", [(s * 1.7, .6, -41.6), (s * 1.6, .6, -42.3), (s * 1.2, 6.2, -42.2), (s * 1.25, 6.2, -41.8)][::s])
    B.quad("marble", [(s * 1.6, .6, -42.3), (s * .15, .6, -42.3), (s * .3, 5.2, -42.2), (s * 1.2, 6.2, -42.2)][::s])
    B.quad("marble", [(s * .15, .6, -42.3), (s * .15, .6, -41.6), (s * .3, 5.2, -41.8), (s * .3, 5.2, -42.2)][::s])
    box("marble", min(s * .9, s * 1.35), max(s * .9, s * 1.35), 1.15, 1.75, -41.9, -40.4, "d")
for i in range(15):
    a = math.pi * (.06 + .88 * i / 14)
    c, s = math.cos(a), math.sin(a)
    p = Vector((c * 2.3, 3.7 + s * 2.3, -42.0))
    d = Vector((c, s, 0))
    L = 1.7 if i % 2 else 2.6
    side = Vector((-s, c, 0)) * .1
    for e in (1, -1):
        f = [p - side, p + side, p + d * L]
        B.quad("blade", f[::-1] if e > 0 else f)
B.col(-4.4, 4.4, -46, -39.4, 6)
B.lamps += [((0, 3.4, -40.2), 90, "#9A7BFF", .6), ((-6, 2.5, -38), 40, "#B9C8FF", .8), ((6, 2.5, -38), 40, "#B9C8FF", .8)]
disc("marble", ARENA[0], ARENA[1], 16.2, 16.9, 60, .02, skip={k for k in range(60) if k % 7 in (2, 3)})
disc("marble", ARENA[0], ARENA[1], 4.6, 5, 36, .02, skip={k for k in range(36) if k % 5 == 1})

# weapons: a field of them, thick at the banks, clear where people fight
n = 0
for i in range(1500):
    x, z = rng.uniform(-24, 24), rng.uniform(-44, 48)
    if abs(x) < 7.5 or math.hypot(x - ARENA[0], z - ARENA[1]) < 18.2 or dune(x, z) > 1.6 or n > 330:
        continue
    if rng.random() < .3 + abs(x) / 34:
        o = len(B.faces)
        grave_blade(x, z, i, rng.uniform(.9, 1.5))
        for _, p, _, _ in B.faces[o:]:
            for v in p:
                v.y += dune(x, z)
        n += 1
for hx, hz, k in ((-18, 33, 40), (18.4, 10.5, 46), (-18.5, -5, 34)):       # heaps
    for i in range(k):
        a, q = rng.uniform(0, TAU), rng.uniform(0, 2.2)
        o = len(B.faces)
        grave_blade(hx + math.cos(a) * q, hz + math.sin(a) * q, 5000 + i + k * 100, 1.3)
        for _, p, _, _ in B.faces[o:]:
            for v in p:
                v.y += max(0, 1.5 - q * .7)
    tube("sand", (hx, -.1, hz), (hx, 1.6, hz), 3, 12, .3)
    B.col(hx - 2, hx + 2, hz - 2, hz + 2, 3)
B.far = True
for x, z, h, a in ((-37, 8, 15, .3), (36, 34, 19, -.25), (-40, -24, 22, -.2), (38, -30, 17, .3)):   # giant blades
    o = Vector((x, 0, z)); L = Vector((math.sin(a), math.cos(a), 0)); s = Vector((math.cos(a), -math.sin(a), 0))
    for e in (1, -1):
        for p, q in ((-1.1, 0), (0, 1.1)):
            f = [o + s * p + Vector((0, 0, .25 * e * (p == 0))), o + s * q + Vector((0, 0, .25 * e * (q == 0))), o + s * q + L * h + Vector((0, 0, .25 * e * (q == 0))), o + s * p + L * h + Vector((0, 0, .25 * e * (p == 0)))]
            B.quad("rust", f if e > 0 else f[::-1])
    tube("metal", o + L * h - s * 3, o + L * h + s * 3, .5, 6, caps=True); tube("wood_dark", o + L * h, o + L * (h + 6), .45, 6, caps=True)
B.far = False

# the salvagers' camp by the way in
def tent(x, z, w, d, h, m):
    for s in (-1, 1):
        f = [(x + s * w, .1, z + d), (x + s * w, .1, z - d), (x, h, z - d), (x, h, z + d)]
        B.quad(m, f if s > 0 else f[::-1]); B.quad(m, [(p[0], p[1] - .03, p[2]) for p in (f[::-1] if s > 0 else f)])
    for q in (-d, d):
        tube("wood_dark", (x, 0, z + q), (x, h + .3, z + q), .05, 5)
    B.quad(m, [(x + w, .1, z - d + .1), (x - w, .1, z - d + .1), (x, h, z - d + .1)]); B.quad(m, [(x - w, .1, z - d + .1), (x + w, .1, z - d + .1), (x, h, z - d + .1)])
    B.col(x - w * .8, x + w * .8, z - d, z + d, 3)


tent(-9.5, 38.5, 1.9, 1.8, 2.3, "tarp"); tent(9.2, 43.4, 1.7, 1.6, 2.1, "cloth_indigo")
for x, y, z in ((-6.6, 0, 41.2), (-7.6, 0, 41.6), (-7.1, .62, 41.4), (7, 0, 45.4)):
    box("wood", x - .4, x + .4, y, y + .6, z - .35, z + .35, "d"); box("metal", x - .42, x + .42, y + .24, y + .32, z - .37, z + .37)
B.col(-8.1, -6.1, 40.7, 42, 1.6)
for x, z in ((-5.6, 36.8), (5.4, 38.2), (-4.8, 45.6), (4.8, 45.6)):
    tube("wood_dark", (x, 0, z), (x, 2.2, z), .05, 5); lantern(x, 1.7, z + .02, .17, .4, "glow_warm")
    B.col(x - .15, x + .15, z - .15, z + .15, 2)
    B.lamps.append(((x, 1.9, z + .3), 34, "#FFB46A", .25))
for i in range(7):
    a = TAU * i / 7
    tube("stone", (1.9 + math.cos(a) * .55, -.05, 41 + math.sin(a) * .55), (1.9 + math.cos(a) * .55, .2, 41 + math.sin(a) * .55), .2, 6, .13, True)
tube("glow_warm", (1.9, .02, 41), (1.9, .5, 41), .24, 7, .03); B.lamps.append(((1.9, .8, 41), 60, "#FF9A4A", .3)); B.col(1.2, 2.6, 40.3, 41.7, 1)

# gates: back to the sanctum, and the iron door the ash is carted to
for z, m in ((48.2, "marble"), (-43.6, None)):
    if m:
        for x in (-2.9, 2.9):
            pillar(x, z, .5, 5.2, m, 10, broken=.8)
edge(X0, X1, Z0, Z1)
for x in (-2.7, 2.7):
    box("hull", 15.4 + x - .35, 15.4 + x + .35, 0, 5, -37.4, -36.7, "d"); B.col(15.4 + x - .4, 15.4 + x + .4, -37.5, -36.6, 6)
box("hull", 12.2, 18.6, 4.4, 5.2, -37.5, -36.6)
for x in (13.1, 17.7):
    tube("glow_cyan", (x, 4.1, -36.65), (x, 4.35, -36.65), .12, 6, caps=True); B.lamps.append(((x, 4, -36.1), 24, "#6FCBFF", .2))
for x in (14.6, 16.2):
    box("rust", x - .08, x + .08, .0, .07, -36.6, -28, "d")
B.marks += [("spawn", 0, 41.5, math.pi), ("boss", 0, -33, 0), ("back", 0, 47.4, math.pi), ("kurogane", 15.4, -36.2, 0)]
finish(B, "ash_dunes", 2048, 34)
