"""Builds Shirono Sanctum: chalk courtyard, vermilion bridge over the pond, timber galleries,
lantern posts and the round boss court.  blender -b -P art/shirono_sanctum.py [-- --draft]
Then run tools/prep_for_threejs.py on art/shirono_sanctum.blend."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

X0, X1, Z0, Z1 = -22, 22, -37, 49

# ground: chalk paving down the middle, raked gravel beside it, the pond lies lower
for x0, x1, z0, z1, m in ((-22, -9, 30, 49, "gravel"), (-9, 9, 30, 49, "chalk"), (9, 22, 30, 49, "gravel"),
                          (-22, -11, 4, 22, "gravel"), (-11, 11, 4, 22, "chalk"), (11, 22, 4, 22, "gravel")):
    floor(m, x0, x1, z0, z1)
floor("gravel", -22, 22, -37, 4)
disc("chalk", 0, -15, 0, 15.4, 48, .012)
disc("vermilion", 0, -15, 15.4, 15.75, 64, .014)
disc("chalk", 0, -15, 15.75, 18, 48, .012)
disc("timber", 0, -15, 6.2, 6.4, 48, .02)
for i in range(12):                                   # short rays in the court floor
    a = TAU * i / 12
    c, s = math.cos(a), math.sin(a)
    P = lambda r, w: (c * r - s * w, .02, -15 + s * r + c * w)
    B.quad("vermilion", [P(6.4, .16), P(14, .04), P(14, -.04), P(6.4, -.16)][::-1])

# pond and its banks
floor("pond", -22, 22, 22, 30, -.75, 11)
for z, s in ((22, 1), (30, -1)):
    f = [(-22, -.75, z), (22, -.75, z), (22, 0, z), (-22, 0, z)]
    B.quad("stone", f if s > 0 else f[::-1])
    for i in range(22):
        x = -22 + i * 2
        if abs(x + 1) > 4:
            box("stone", x + .04, x + 1.96, 0, .16, z - .3, z + .3, "d")
    for x0, x1 in ((-22, -3.9), (3.9, 22)):
        B.col(x0, x1, min(z, z + s * 1), max(z, z + s * 1), 1.2)
for x, z, r in ((-13, 26.5, 1.1), (-15.2, 24.6, .7), (12, 25, 1.2), (16.4, 27.6, .8), (8.2, 28.3, .6)):
    tube("stone", (x, -.8, z), (x + .2, -.15, z), r, 9, r * .6, True)
for i in range(34):                                   # floating leaves
    x, z = rng.uniform(-21, 21), rng.uniform(22.6, 29.4)
    if abs(x) > 4.4:
        disc("moss", x, z, 0, rng.uniform(.2, .45), 7, -.735)

# bridge: flat to walk on, the rails and ribs carry the arch
W = 3.5
for i in range(18):
    z = 21.4 + i * .51
    box("vermilion" if i in (0, 17) else "timber", -W, W, -.12, .02, z + .02, z + .49, "")
arch = lambda t: .9 + 1.05 * math.sin(math.pi * t)
for s in (-1, 1):
    x = s * (W + .02)
    pts = [(x, arch(i / 12), 21 + 10 * i / 12) for i in range(13)]
    for a, b in zip(pts, pts[1:]):
        tube("vermilion", a, b, .1, 6)
        tube("vermilion", (x, a[1] - .42, a[2]), (x, b[1] - .42, b[2]), .06, 5)
        tube("vermilion", (x, a[1] - 1.75, a[2]), (x, b[1] - 1.75, b[2]), .16, 6)
    for i in range(0, 13, 2):
        q = pts[i]
        tube("vermilion", (x, -.6, q[2]), (x, q[1] + .2, q[2]), .11, 8)
        tube("gold", (x, q[1] + .2, q[2]), (x, q[1] + .48, q[2]), .12, 8, .02)
    B.col(x - .25, x + .25, 21, 31, 1.6)

# perimeter: limewashed wall on a stone foot, tiled cap
def wall(x0, z0, x1, z1, h=3.4):
    lx = abs(x1 - x0) > abs(z1 - z0)
    a, b, c, d = (x0, x1, z0 - .3, z0 + .3) if lx else (x0 - .3, x0 + .3, z0, z1)
    box("stone", a - .05 * (not lx), b + .05 * (not lx), 0, .55, c - .05 * lx, d + .05 * lx, "d")
    box("limewash", a, b, .55, h, c, d, "d")
    n = max(1, round((x1 - x0 if lx else z1 - z0) / 3.2))
    for i in range(n + 1):
        q = (x0 if lx else z0) + ((x1 - x0) if lx else (z1 - z0)) * i / n
        if lx:
            box("timber", q - .1, q + .1, .5, h, c - .06, d + .06, "td")
        else:
            box("timber", a - .06, b + .06, .5, h, q - .1, q + .1, "td")
    roof(a - .45 * (not lx), b + .45 * (not lx), c - .45 * lx, d + .45 * lx, h, .55, "x" if lx else "z", gable="timber", n=max(2, n // 2))
    B.col(a - .1, b + .1, c - .1, d + .1, 6)


for z0, z1 in ((-37, 4), (4, 22), (30, 49)):
    for x in (-21.6, 21.6):
        wall(x, z0 + .4, x, z1 - (.4 if z1 != 4 else -.4))
for x in (-21.6, 21.6):
    wall(x, 22, x, 30, 2.4)
wall(-21.3, 48.6, -3.4, 48.6); wall(3.4, 48.6, 21.3, 48.6)
wall(-21.3, -36.6, -3.4, -36.6); wall(3.4, -36.6, 21.3, -36.6)


def gatehouse(z, face):
    for x in (-3.1, 3.1):
        box("stone", x - .5, x + .5, 0, .5, z - .5, z + .5, "d")
        box("timber", x - .3, x + .3, .5, 4.4, z - .3, z + .3, "d")
        B.col(x - .5, x + .5, z - .5, z + .5, 6)
    box("timber", -4.2, 4.2, 4.0, 4.4, z - .22, z + .22)
    box("vermilion", -3.6, 3.6, 3.45, 3.65, z - .16, z + .16)
    for i in range(7):
        box("timber", -3 + i * .95, -2.8 + i * .95, 4.4, 4.6, z - 1.5, z + 1.5)
    roof(-5, 5, z - 1.9, z + 1.9, 4.6, 1.9, "x")
    for x in (-2.2, 2.2):
        lantern(x, 2.75, z + face * .75, .26, .6, "paper")
        B.lamps.append(((x, 2.9, z + face * 1.2), 22, "#FFC98A", .25))


gatehouse(47.7, -1)
gatehouse(-36.3, 1)

# galleries: raised timber walk, posts, paper screens, deep eaves
def gallery(x, s, z0, z1, h=3.5):
    """Along the side wall; s = +1 opens to the east."""
    a, b = (x, x + s * 4.2)
    lo, hi = min(a, b), max(a, b)
    box("stone", lo + .1, hi - .1, 0, .22, z0 + .1, z1 - .1, "d")
    box("timber", lo, hi, .22, .5, z0, z1, "d")
    back = Frame(a + s * 1.6, (z0 + z1) / 2, s, 0)
    L = z1 - z0
    n = round(L / 2.6)
    back.box("limewash", -L / 2 + .2, L / 2 - .2, .5, h, -1.4, 0, "bd")
    for i in range(n):
        u0, u1 = -L / 2 + .2 + (L - .4) * i / n, -L / 2 + .2 + (L - .4) * (i + 1) / n
        back.box("timber", u0 - .09, u0 + .09, .5, h, 0, .1, "bd")
        if i % 3 != 2:
            back.quad("paper" if i % 3 == 0 else "limewash", u0 + .3, u1 - .3, .95, 2.75, .03)
            for k in range(5):
                q = u0 + .3 + (u1 - u0 - .6) * k / 4
                back.box("timber", q - .02, q + .02, .95, 2.75, .03, .07, "btd")
            for k in range(4):
                y = .95 + .6 * k
                back.box("timber", u0 + .3, u1 - .3, y - .02, y + .02, .03, .07, "blr")
        back.box("timber", u0, u1, 2.95, 3.08, 0, .08, "b")
        if i % 3 == 0:
            p = back.at((u0 + u1) / 2, 1.9, .7)
            B.lamps.append(((p.x, p.y, p.z), 14, "#FFD09A", .3))
    for i in range(n + 1):
        z = z0 + .2 + (L - .4) * i / n
        box("timber", b - s * .3 - .1, b - s * .3 + .1, .5, h, z - .1, z + .1, "td")
    box("timber", min(b - s * .42, b - s * .18), max(b - s * .42, b - s * .18), h - .22, h, z0, z1)
    roof(lo - .7, hi + .7, z0 - .8, z1 + .8, h, 1.9, "z")
    B.col(lo, hi, z0, z1, 6)


gallery(-21.2, 1, -8, 19); gallery(21.2, -1, -8, 19)
gallery(-21.2, 1, 32.5, 37.5); gallery(21.2, -1, 31.5, 45)

# tea place on the west side, open toward the path
for x, z in ((-10.6, 42.4), (-5.2, 42.4)):
    box("timber", x - .1, x + .1, 0, 2.7, z - .1, z + .1, "d")
box("timber", -11.2, -4.6, 2.55, 2.75, 42.25, 42.55)
B.quad("vermilion", [(-11.1, 2.05, 41.2), (-4.7, 2.05, 41.2), (-4.7, 2.7, 42.4), (-11.1, 2.7, 42.4)])
B.quad("vermilion", [(-4.7, 2.02, 41.2), (-11.1, 2.02, 41.2), (-11.1, 2.67, 42.4), (-4.7, 2.67, 42.4)])
box("timber", -10.2, -5.6, 0, .85, 41.3, 41.9, "d"); box("wood", -10.4, -5.4, .85, .93, 41.2, 42.0)
for x in (-9.6, -8.7, -7.2, -6.3):
    tube("limewash", (x, .93, 41.6), (x, 1.05, 41.6), .07, 8, .09)
tube("metal", (-8, .93, 41.65), (-8, 1.16, 41.65), .13, 9, .09, True)
for x in (-9.6, -6.2):
    box("timber", x - .7, x + .7, .3, .4, 40.4, 40.8); box("timber", x - .6, x + .6, 0, .3, 40.5, 40.7, "td")
lantern(-10.6, 1.85, 41.7, .2, .5, "paper"); lantern(-5.2, 1.85, 41.7, .2, .5, "paper")
B.lamps.append(((-8, 2.0, 40.9), 40, "#FFC480", .4))
B.col(-10.7, -5.1, 41.2, 42.6, 3)

# lantern posts down the way and around the court
def post(x, z, s):
    box("stone", x - .28, x + .28, 0, .3, z - .28, z + .28, "d")
    tube("timber", (x, .3, z), (x, 3.3, z), .09, 6)
    tube("timber", (x - .1 * s, 3.15, z), (x + .95 * s, 3.15, z), .06, 5, caps=True)
    lantern(x + .75 * s, 2.35, z, .24, .58, "paper")
    B.col(x - .25, x + .25, z - .25, z + .25, 3)
    B.lamps.append(((x + .75 * s, 2.6, z), 26, "#FFCB90", .25))


for z in (44, 33.5, 19.5, 8.5):
    post(-9.6, z, 1); post(9.6, z, -1)
for i in range(10):
    a = TAU * (i + .5) / 10
    x, z = math.cos(a) * 19.4, -15 + math.sin(a) * 19.4
    if abs(x) < 20.4 and z < 2:
        post(x, z, -1 if x > 0 else 1)
for x, z in ((-6, -34.6), (6, -34.6), (-14, 33), (14.5, 47)):
    stone_lantern(x, z)
for z in (12, 5.2):
    torii(0, z, 6.4, 5.1, .26, "vermilion", "x")
    for x in (-3.46, 3.46):
        B.col(x - .36, x + .36, z - .36, z + .36, 6)
for i, (x, z, h, r) in enumerate(((-14.2, 45, 5.2, 2.5), (13.6, 34.2, 5.8, 2.7), (-13.8, 15.2, 5.6, 2.6), (13.8, 11, 6, 2.8), (-14.8, 6, 4.8, 2.2), (-17.4, -31, 6.2, 3), (17.2, -31.4, 5.6, 2.6))):
    tree(x, z, h, r, 20 + i, "blossom")

# beyond the wall: the main hall and its tower, only to look at
B.far = True
def tier(w, d, y, h, z, rise):
    box("limewash", -w, w, y, y + h, z - d, z + d, "td")
    for i in range(int(w)):
        x = -w + .5 + i * 2
        box("timber", x - .12, x + .12, y, y + h, z + d, z + d + .12, "btd")
    for i in range(0, int(w) - 1, 2):
        x = -w + 1 + i * 2
        B.quad("paper", [(x - .3, y + .8, z + d + .05), (x + .9, y + .8, z + d + .05), (x + .9, y + h - .9, z + d + .05), (x - .3, y + h - .9, z + d + .05)])
    roof(-w - 2, w + 2, z - d - 2, z + d + 2, y + h, rise, "x")


box("stone", -19, 19, 0, 3, -62, -42, "d")
tier(16, 7, 3, 5.5, -52, 5); tier(9, 5, 13, 4.5, -52, 3.6); tier(5.5, 3.6, 20.6, 4, -52, 3.4)
for x, z, h in ((-31, -30, 7), (30, -26, 8), (-29, 8, 7), (31, 14, 7), (-30, 38, 8), (29, 42, 7), (-26, -46, 9), (27, -48, 9)):
    tree(x, z, h, h * .5, int(x * 7 + z), "blossom" if h != 7 else "moss", False)
floor("moss", -60, -22, -75, 60, -.1, 20); floor("moss", 22, 60, -75, 60, -.1, 20); floor("moss", -22, 22, -75, -37, -.1, 20); floor("stone", -22, 22, 49, 60, -.1, 11)
B.far = False

edge(X0, X1, Z0, Z1)
B.marks += [("spawn", 0, 39, math.pi), ("boss", 0, -26, 0), ("back", 0, 47.2, math.pi), ("ash", 0, -35.2, 0),
            ("rikuS", -5.5, 35, 0), ("akaneS", 5.4, 36.5, 0), ("isori", 4.6, 13.5, 0), ("tea", -7.9, 39.9, 0), ("court", 0, 1.5, 0)]
finish(B, "shirono_sanctum", 2048, 32)
