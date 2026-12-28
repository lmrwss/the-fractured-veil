"""Paints every texture for Kurosawa Ward, plus the night sky. Run: python art/make_textures.py"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "textures")
SKY = os.path.join(HERE, "..", "assets", "hdri", "night_city.hdr")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def noise(n, power, seed, stretch=(1, 1)):
    """Tileable noise from 0 to 1."""
    r = np.random.default_rng(seed)
    fy, fx = np.meshgrid(np.fft.fftfreq(n) * n * stretch[1], np.fft.fftfreq(n) * n * stretch[0], indexing="ij")
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * f ** -power).real
    a = (a - a.mean()) / a.std()
    return np.clip(a * .22 + .5, 0, 1)


def step(a, x, w=.03):
    return np.clip((a - x) / w + .5, 0, 1)


def save(name, a):
    if isinstance(a, np.ndarray):
        a = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    a.convert("RGB").save(os.path.join(OUT, name + ".jpg"), quality=90, subsampling=0)


def normal(name, h, k):
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k
    n = np.dstack([-dx, -dy, np.ones_like(h)])
    save(name + "_n", n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5)


def tint(c, v):
    return rgb(c)[None, None] * v[..., None]


N = 1024
Y, X = np.mgrid[0:N, 0:N] / N

# wet asphalt
big, fine = noise(N, 1.5, 1), noise(N, .25, 2)
crack = 1 - step(np.abs(noise(N, 1.7, 3) - .5), .0035, .004)
crack *= step(noise(N, 1.6, 4), .55)
v = .92 + .28 * step(big, .56, .05) - .16 * step(1 - big, .6, .05) + (fine - .5) * .5
save("asphalt", tint("#1C1F28", v * (1 - .55 * crack)) * 1.25)
normal("asphalt", fine * .5 + big - crack * .6, 1.6)


def slabs(rows, cols, shift, gap, seed):
    """Block id brightness and joint mask for a tiled pattern."""
    r = np.random.default_rng(seed)
    row = (Y * rows).astype(int)
    x = X * cols + (row % 2) * shift
    col = np.floor(x).astype(int) % cols
    fx, fy = x % 1, Y * rows % 1
    edge = np.minimum(np.minimum(fx, 1 - fx) / cols, np.minimum(fy, 1 - fy) / rows)
    return r.uniform(0, 1, (rows, cols))[row, col], step(edge, gap, gap * .6), edge


# pavement, plaza stone, brick
tone, face, edge = slabs(5, 5, 0, .0035, 5)
grime = noise(N, 1.6, 6)
save("paving", tint("#4B4F5C", (.72 + .3 * tone + (fine - .5) * .16 - .18 * step(grime, .58, .06)) * (.35 + .65 * face)))
normal("paving", np.minimum(edge, .008) * 60 + fine * .12 + tone * .2, 2.2)
tone, face, edge = slabs(10, 5, .5, .003, 8)
save("brick", tint("#6B3F3A", (.62 + .5 * tone + (fine - .5) * .2 - .2 * step(grime, .57, .06)) * (.45 + .55 * face)))
normal("brick", np.minimum(edge, .007) * 80 + fine * .15, 2)
tone, face, edge = slabs(4, 2, .5, .005, 9)
save("stone", tint("#6E7079", (.68 + .28 * tone + (fine - .5) * .22 - .22 * step(noise(N, 1.4, 10), .56, .05)) * (.4 + .6 * face)))
normal("stone", np.minimum(edge, .012) * 50 + noise(N, 1.2, 11) * .7, 2)

# painted wall: light gray so the wall color comes from the material
streak = noise(N, 1.3, 12, (.06, 1)) * .7 + noise(N, 1.5, 13) * .3
v = .9 - .2 * step(streak, .56, .04) - .13 * step(streak, .64, .03) + (fine - .5) * .07
save("plaster", np.repeat(v[..., None], 3, 2))

# vertical planks
P = 8
pid = (X * P).astype(int)
gap = step(np.minimum(X * P % 1, 1 - X * P % 1), .025, .02)
grain = noise(N, 1.1, 14, (.05, 1))
v = .7 + .35 * np.random.default_rng(15).uniform(0, 1, P)[pid] - .25 * step(grain, .57, .05)
save("wood", tint("#8A6A4C", v * (.3 + .7 * gap)))
normal("wood", gap * .5 + grain * .5, 2)

# roof tiles: 8 columns of half-round tiles, 6 rows
cx, cy = X * 8 % 1, Y * 6 % 1
h = np.sqrt(np.clip(1 - ((cx - .5) / .5) ** 2, 0, 1)) * .7 + cy * .5
save("rooftile", tint("#3B4252", (.45 + .75 * step(h, .62, .1) * .6 + .25 * h) * (.5 + .5 * step(cy, .06, .05)) + (fine - .5) * .1))
normal("rooftile", h, 6)

# roller shutter
rib = .5 + .5 * np.sin(Y * 2 * np.pi * 24)
save("shutter", tint("#7E8794", .62 + .3 * step(rib, .45, .3) - .2 * step(streak, .58, .05)))
normal("shutter", rib, 4)

# moss and gravel ground of the shrine
m, m2 = noise(N, 1.25, 16), noise(N, .7, 17)
moss = tint("#3E4A34", .8 + .35 * step(m2, .55, .05) - .25 * step(1 - m2, .58, .05))
grav = tint("#6A6860", .6 + .6 * noise(N, .35, 18))
k = step(m, .53, .05)[..., None]
save("moss", moss * k + grav * (1 - k) * .75)
normal("moss", m2 + k[..., 0] * .4, 2.5)
leaf = noise(N, .8, 19)
save("leaf", tint("#4B6340", .62 + .3 * step(leaf, .5, .04) + .35 * step(leaf, .6, .04)))


# ---------------- plaza floor: 36 m square, drawn at double size ----------------
S = 4096
im = Image.new("RGB", (S, S), "#3A3E4A")
d = ImageDraw.Draw(im)
px = S / 36
r = np.random.default_rng(20)


def poly(r0, r1, a0, a1, fill):
    a = np.linspace(a0, a1, 7)
    pts = [(S / 2 + np.cos(t) * r1 * px, S / 2 + np.sin(t) * r1 * px) for t in a] + [(S / 2 + np.cos(t) * r0 * px, S / 2 + np.sin(t) * r0 * px) for t in a[::-1]]
    d.polygon(pts, fill=fill)


def shade(c, k):
    return tuple(int(min(255, v * 255 * k)) for v in rgb(c))


for i in range(18):
    for j in range(18):
        d.rectangle([i * 2 * px + 5, j * 2 * px + 5, (i + 1) * 2 * px - 5, (j + 1) * 2 * px - 5], fill=shade("#474B58", r.uniform(.78, 1.05)))
d.ellipse([S / 2 - 17.3 * px, S / 2 - 17.3 * px, S / 2 + 17.3 * px, S / 2 + 17.3 * px], fill="#20232C")
rings = [(1.7, 3.2), (3.2, 4.9), (5.3, 7.2), (7.2, 9.2), (9.2, 11.2), (11.6, 13.4), (13.4, 15.2), (15.2, 16.5)]
for k, (a, b) in enumerate(rings):
    n = max(10, int(2 * np.pi * b / 1.9))
    for i in range(n):
        g = .045 / b
        t = (i + (k % 2) * .5) / n * 2 * np.pi
        poly(a + .04, b - .04, t + g, t + 2 * np.pi / n - g, shade("#525767" if k % 2 else "#454957", r.uniform(.78, 1.08)))
for a, b, c in ((4.95, 5.25, "#7B2A34"), (11.25, 11.55, "#2F3340"), (16.6, 17.0, "#7B2A34")):
    for i in range(24):
        poly(a, b, i / 24 * 2 * np.pi + .02, (i + 1) / 24 * 2 * np.pi - .02, shade(c, r.uniform(.85, 1.1)))
# the ward's emblem: a circle broken by one diagonal cut
poly(0, 1.55, 0, 2 * np.pi, shade("#2A2E39", 1))
d.ellipse([S / 2 - 1.55 * px, S / 2 - 1.55 * px, S / 2 + 1.55 * px, S / 2 + 1.55 * px], fill=shade("#2A2E39", 1))
for a0 in (.95, .95 + np.pi):
    for q in range(4):
        poly(.85, 1.2, a0 + q * .68, a0 + (q + 1) * .68 + .01, shade("#A9ABB4", 1))
c, s = np.cos(.62), np.sin(.62)
d.polygon([(S / 2 + (c * a - s * b) * px, S / 2 + (s * a + c * b) * px) for a, b in ((-1.45, -.07), (1.45, -.02), (1.45, .02), (-1.45, .07))], fill=shade("#B23644", 1))
a = np.asarray(im.resize((2048, 2048), Image.LANCZOS), float) / 255
g = np.kron(noise(N, 1.5, 21), np.ones((2, 2)))
f = noise(2048, .3, 22)
save("plaza", a * (.94 + (f - .5) * .3 - .2 * step(g, .57, .05))[..., None])


# ---------------- lit windows: 4 x 4 cells ----------------
def cell_grid(size, cols, rows):
    w, h = size[0] // cols, size[1] // rows
    return [(i % cols * w, i // cols * h, w, h) for i in range(cols * rows)]


im = Image.new("RGB", (1024, 1024))
d = ImageDraw.Draw(im)
warm = ["#FFC27A", "#FFB05C", "#FFD59A", "#9FC4FF", "#FFBE86", "#C9B2FF", "#FFA96B", "#BFE3FF"]
for i, (x, y, w, h) in enumerate(cell_grid((1024, 1024), 4, 4)):
    c = warm[i % 8]
    for j in range(h):
        d.line([x, y + j, x + w, y + j], fill=shade(c, .95 - .42 * j / h))
    kind = i % 5
    if kind == 0:      # curtains
        for side in (0, 1):
            for q in range(4):
                x0 = x + q * 18 if not side else x + w - (q + 1) * 18
                d.rectangle([x0, y, x0 + 17, y + h], fill=shade(c, .42 + .14 * (q % 2)))
    elif kind == 1:    # blinds
        for q in range(12):
            d.rectangle([x, y + q * 14, x + w, y + q * 14 + 8], fill=shade(c, .5))
    elif kind == 2:    # shelf and plant
        d.rectangle([x, y + h - 74, x + w, y + h - 66], fill=shade(c, .2))
        for q in range(9):
            bx = x + 14 + q * 25
            d.rectangle([bx, y + h - 74 - int(r.integers(24, 58)), bx + 18, y + h - 74], fill=shade(c, .28 + .1 * (q % 3)))
    elif kind == 3:    # paper screen
        for q in range(1, 4):
            d.rectangle([x + q * w // 4 - 3, y, x + q * w // 4 + 3, y + h], fill=shade(c, .32))
            d.rectangle([x, y + q * h // 4 - 3, x + w, y + q * h // 4 + 3], fill=shade(c, .32))
    else:              # ceiling lamp and leaves
        d.ellipse([x + 98, y + 28, x + 158, y + 68], fill=shade("#FFF4DC", 1))
        for q in range(9):
            t = q / 8 * np.pi
            d.line([x + 190, y + h, x + 190 + np.cos(t) * 60, y + h - 40 - np.sin(t) * 70], fill=shade(c, .18), width=9)
save("windows", im)

# ---------------- shop interiors: 2 x 4 wide cells ----------------
im = Image.new("RGB", (2048, 2048))
d = ImageDraw.Draw(im)
themes = [("#FFB46A", "books"), ("#CFE4FF", "goods"), ("#FFC98A", "cafe"), ("#FFA25E", "pawn"), ("#A9D8FF", "wash"), ("#FFBE80", "goods"), ("#D9C2FF", "books"), ("#FFB870", "cafe")]
for (x, y, w, h), (c, kind) in zip(cell_grid((2048, 2048), 2, 4), themes):
    for j in range(h):
        d.line([x, y + j, x + w, y + j], fill=shade(c, (.92 - .3 * j / h) * .82))
    d.polygon([(x, y + h), (x + 150, y + h - 110), (x + w - 150, y + h - 110), (x + w, y + h)], fill=shade(c, .4))
    d.rectangle([x + 150, y + 60, x + w - 150, y + h - 110], fill=shade(c, .62))
    for q in range(4):
        d.rectangle([x + 190 + q * 170, y + 22, x + 310 + q * 170, y + 40], fill=shade("#FFF8EA", 1))
    if kind in ("books", "goods", "pawn"):
        for row in range(3):
            sy = y + 150 + row * 92
            d.rectangle([x + 40, sy, x + w - 40, sy + 9], fill=shade(c, .2))
            q = x + 48
            while q < x + w - 70:
                bw, bh = int(r.integers(10, 20) if kind == "books" else r.integers(22, 46)), int(r.integers(44, 72))
                col = ["#8E3540", "#3E5C86", "#D8C9A8", "#4B6A4F", "#6B4A7A", "#C98A4A"][int(r.integers(6))]
                if kind == "pawn" and q % 3 == 0:
                    d.ellipse([q, sy - bw - 14, q + bw + 12, sy - 2], outline=shade("#FFE3A8", 1), width=6)
                    bw += 14
                else:
                    d.rectangle([q, sy - bh, q + bw, sy], fill=shade(col, .95))
                q += bw + int(r.integers(3, 14))
    elif kind == "cafe":
        for q in range(4):
            cx = x + 170 + q * 230
            d.line([cx, y, cx, y + 105], fill=shade(c, .2), width=5)
            d.pieslice([cx - 44, y + 80, cx + 44, y + 168], 180, 360, fill=shade("#A83A3A", 1))
            d.ellipse([cx - 20, y + 116, cx + 20, y + 142], fill=shade("#FFF6DE", 1))
            d.rectangle([cx - 70, y + 330, cx + 70, y + 344], fill=shade(c, .18))
            d.rectangle([cx - 7, y + 344, cx + 7, y + 440], fill=shade(c, .18))
    else:
        for q in range(5):
            bx = x + 70 + q * 184
            d.rounded_rectangle([bx, y + 170, bx + 160, y + 440], 14, fill=shade("#E8EEF6", .9))
            d.ellipse([bx + 24, y + 238, bx + 136, y + 350], fill=shade("#42618A", 1), outline=shade("#9AAEC6", 1), width=12)
save("shops", im)


# ---------------- signs: invented marks, no real writing ----------------
def mark(d, x, y, s, c, r):
    """One made-up glyph in an s x s square."""
    w = max(4, int(s * .1))
    q = lambda a, b: (x + a * s, y + b * s)
    kind = int(r.integers(6))
    if kind in (0, 3):
        d.arc([*q(.12, .12), *q(.88, .88)], int(r.integers(0, 90)), int(r.integers(230, 330)), fill=c, width=w)
    if kind in (1, 4):
        d.line([q(.5, .1), q(.15, .85)], fill=c, width=w)
        d.line([q(.5, .1), q(.85, .85)], fill=c, width=w)
    if kind in (2, 5):
        d.polygon([q(.5, .08), q(.86, .36), q(.5, .64), q(.14, .36)], outline=c, width=w)
    if kind in (0, 1, 5):
        d.line([q(.2, .72), q(.8, .72)], fill=c, width=w)
    if kind == 3:
        d.line([q(.5, .3), q(.5, .92)], fill=c, width=w)
    if kind in (3, 4):
        d.ellipse([*q(.4, .42), *q(.6, .62)], fill=c)


SG = 2048
im = Image.new("RGB", (SG, SG), "#08080C")
d = ImageDraw.Draw(im)
r = np.random.default_rng(31)
pal = [("#C32A3C", "#FFF1E4"), ("#0E1626", "#58E0FF"), ("#F3E6CB", "#B3222F"), ("#1A1030", "#C48BFF"), ("#FFB04E", "#3A160C"), ("#10202A", "#7CFFD9"), ("#26080E", "#FF6072"), ("#E9EEF8", "#24407E")]
for i, (bg, fg) in enumerate(pal):     # 8 tall signs, 256 x 1024, top half
    x = i * 256
    d.rectangle([x, 0, x + 255, 1023], fill=bg)
    d.rectangle([x + 14, 14, x + 241, 1009], outline=fg, width=8)
    for q in range(4):
        mark(d, x + 48, 60 + q * 236, 160, fg, r)
for i in range(8):                      # 8 wide signs, 1024 x 192
    bg, fg = pal[(i * 3 + 2) % 8]
    x, y = i % 2 * 1024, 1024 + i // 2 * 192
    d.rectangle([x, y, x + 1023, y + 191], fill=bg)
    d.rectangle([x + 10, y + 10, x + 1013, y + 181], outline=fg, width=6)
    for q in range(5):
        mark(d, x + 240 + q * 128, y + 40, 112, fg, r)
    d.ellipse([x + 60, y + 36, x + 180, y + 156], outline=fg, width=14)
for i in range(8):                      # 8 square posters, 256 x 256
    bg, fg = pal[(i * 5 + 1) % 8]
    x, y = i * 256, 1792
    d.rectangle([x, y, x + 255, y + 255], fill=shade(bg, .8))
    d.ellipse([x + 60, y + 34, x + 196, y + 170], fill=shade(fg, .8))
    d.polygon([(x + 30, y + 190), (x + 128, y + 70), (x + 226, y + 190)], fill=shade(bg, .55))
    for q in range(3):
        d.rectangle([x + 40, y + 200 + q * 16, x + 216 - q * 40, y + 208 + q * 16], fill=shade(fg, .7))
save("signs", im)


# ---------------- night sky, 2048 x 1024, light values above 1 allowed ----------------
W, H = 2048, 1024
v, u = np.mgrid[0:H, 0:W]
el = (.5 - (v + .5) / H) * 180
az = (u + .5) / W * 360
t = np.clip(el / 60, 0, 1)[..., None]
sky = rgb("#3A3560") ** 2.2 * .9 * (1 - t) ** 2.2 + rgb("#141B38") ** 2.2 * 1.6 * (1 - (1 - t) ** 2.2)
cl = np.tile(noise(1024, 1.6, 40, (7, 2)), (1, 2))
sky += (rgb("#6E5A9A") ** 2.2 * .5)[None, None] * (step(cl, .56, .06) * np.clip(1 - el / 55, 0, 1) * np.clip(el / 6, 0, 1))[..., None]
sky += (rgb("#C04A6A") ** 2.2 * .35)[None, None] * np.exp(-np.clip(el, 0, 90) / 7)[..., None]
dist = np.hypot((az - 232) * np.cos(np.radians(38)), el - 38)
sky += np.array([.75, .84, 1.])[None, None] * (np.exp(-dist / 5) * .12 + (dist < 2.6) * 2.2)[..., None]
r = np.random.default_rng(41)
for layer, (low, high, body, lit) in enumerate(((9, 21, "#2A2B4C", .10), (6, 16, "#191B33", .30), (4, 11, "#0C0E1B", .55))):
    x = 0
    while x < W:
        w = int(r.integers(26, 84))
        top = r.uniform(low, high) * (1.35 if r.random() < .12 else 1)
        y0 = int((.5 - top / 180) * H)
        x1 = min(W, x + w)
        sky[y0:H // 2 + 8, x:x1] = rgb(body) ** 2.2
        if r.random() < .3:
            m = (x + x1) // 2
            sky[max(0, y0 - 16):y0, m:m + 2] = rgb(body) ** 2.2
            sky[max(0, y0 - 18):max(0, y0 - 18) + 3, m - 1:m + 3] = (3, .2, .25)
        hue = np.array([(1, .62, .3), (.55, .75, 1), (1, .8, .55)][int(r.integers(3))])
        for yy in range(y0 + 5, H // 2 + 6, 6):
            for xx in range(x + 4, x1 - 5, 7):
                if r.random() < .28:
                    sky[yy:yy + 3, xx:xx + 3] = hue * lit * r.uniform(.6, 1.6)
        if layer == 1 and r.random() < .3:
            sky[y0 + 8:y0 + 36, x + 6:x + 12] = np.array([(2, .15, .3), (.2, 1.4, 2), (1.2, .4, 2)][int(r.integers(3))])
        x += w + int(r.integers(0, 16)) * (layer < 2)
sky[H // 2 + 8:] = rgb("#0B0D16") ** 2.2
# Radiance .hdr, uncompressed
m = np.maximum(sky.max(2), 1e-9)
e = np.ceil(np.log2(m))
out = np.dstack([np.clip(sky / (2. ** e)[..., None] * 256, 0, 255), e + 128]).astype(np.uint8)
with open(SKY, "wb") as f:
    f.write(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n" % (H, W) + out.tobytes())
Image.fromarray((np.clip(sky, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(os.path.join(HERE, "sky_preview.png"))
