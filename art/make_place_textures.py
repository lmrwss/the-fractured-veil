"""Paints the textures and skies for Shirono Sanctum, the Ash Dunes, Kurogane Spire and the
Fractured Dream. Run: python art/make_place_textures.py"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT, HDRI = os.path.join(HERE, "textures"), os.path.join(HERE, "..", "assets", "hdri")
os.makedirs(OUT, exist_ok=True)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def noise(n, power, seed, stretch=(1, 1)):
    """Tileable noise from 0 to 1."""
    r = np.random.default_rng(seed)
    fy, fx = np.meshgrid(np.fft.fftfreq(n) * n * stretch[1], np.fft.fftfreq(n) * n * stretch[0], indexing="ij")
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * f ** -power).real
    return np.clip((a - a.mean()) / a.std() * .22 + .5, 0, 1)


def step(a, x, w=.03):
    return np.clip((a - x) / w + .5, 0, 1)


def save(name, a):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).convert("RGB").save(os.path.join(OUT, name + ".jpg"), quality=90, subsampling=0)


def normal(name, h, k):
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k
    n = np.dstack([-dx, -dy, np.ones_like(h)])
    save(name + "_n", n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5)


def tint(c, v):
    return rgb(c)[None, None] * v[..., None]


def slabs(rows, cols, shift, gap, seed):
    """Running-bond stones: face mask and a tone for each stone."""
    r = np.random.default_rng(seed)
    row = np.floor(Y * rows).astype(int) % rows
    x = (X * cols + row * shift) % cols
    col = np.floor(x).astype(int)
    e = np.minimum(np.minimum(x % 1, 1 - x % 1) / cols, np.minimum(Y * rows % 1, 1 - Y * rows % 1) / rows)
    return step(e, gap, gap * .8), r.random((rows, cols))[row, col]


N = 1024
Y, X = np.mgrid[0:N, 0:N] / N
fine, soft = noise(N, .3, 1), noise(N, 1.5, 2)
crack = (1 - step(np.abs(noise(N, 1.7, 3) - .5), .0035, .004)) * step(noise(N, 1.6, 4), .55)

face, tone = slabs(4, 4, .5, .006, 5)                                        # chalk paving
save("chalk", tint("#D9D3C6", (.9 + .12 * tone + (fine - .5) * .1 - .1 * step(soft, .6, .08)) * (.62 + .38 * face) * (1 - .3 * crack)))
normal("chalk", face * .8 + fine * .12 - crack * .5, 2)

wave = np.sin((Y * 32 + (soft - .5) * .8) * 2 * np.pi)                       # raked gravel
grain = noise(N, .1, 6)
save("gravel", tint("#CFC9BD", .84 + .12 * wave + (grain - .5) * .55))
normal("gravel", wave * .5 + grain * .8, 1.6)

leaf = noise(N, .75, 7)                                                      # cherry blossom
save("blossom", tint("#E3A3B4", .7 + .28 * step(leaf, .48, .05) + .24 * step(leaf, .6, .04)))

rip = np.sin((Y * 24 + (soft - .5) * 1.6 + np.sin(X * 2 * np.pi) * .5) * 2 * np.pi)   # quartz sand
rip = rip * step(noise(N, 1.6, 8), .45, .3)
glint = (np.random.default_rng(9).random((N, N)) > .9992) * .5
save("sand", tint("#B9B5C2", .82 + .1 * rip + (grain - .5) * .16 + (noise(N, 1.4, 10) - .5) * .22) + glint[..., None])
normal("sand", rip * 1.1 + grain * .3, 1.6)

vein = 1 - step(np.abs(noise(N, 1.5, 11, (1, .5)) - .5), .006, .012)         # pillar marble
save("marble", tint("#DAD6D8", .9 + (soft - .5) * .25 + (fine - .5) * .08) - (vein * .16 + crack * .4)[..., None])
normal("marble", soft * .4 + fine * .15 - crack * .9, 2)

face, tone = slabs(4, 4, 0, .005, 12)                                        # riveted deck plate
gx, gy = X * 4 % 1, Y * 4 % 1
riv = np.minimum(np.hypot(np.minimum(gx, 1 - gx) - .07, np.minimum(gy, 1 - gy) - .07), 1)
u, w = (X + Y) * 32, (X - Y) * 32
tread = step(np.minimum(np.abs(u % 1 - .5), 9 * np.abs(w % 1 - .5)), .3, .1) * (tone > .5)
wear = step(noise(N, 1.3, 13), .58, .07)
v = (.72 + .2 * tone + (fine - .5) * .14 + .2 * step(.03 - riv, 0, .01) - .1 * tread)
save("deck", tint("#4A5364", v * (.35 + .65 * face)) * (1 - .4 * wear[..., None]) + tint("#6B4634", v) * (.4 * wear * step(soft, .5, .2))[..., None])
normal("deck", face * .8 + step(.03 - riv, 0, .012) * .8 + tread * .35 + fine * .1, 2)

wash = step(noise(N, 1.5, 14), .57, .012) * .06 + step(noise(N, 1.5, 15), .63, .008) * .1      # ink on paper
spat = step(noise(N, 1.2, 16), .9, .01)
g = .93 + (fine - .5) * .05 - wash - spat * .75 - crack * .5
save("inkfloor", np.repeat(g[..., None], 3, 2) * np.array([1, .99, .965]))

r = np.random.default_rng(17)                                                # drawn windows, black on white and back
im = Image.new("L", (N, N), 238)
d = ImageDraw.Draw(im)
for j in range(8):
    y = j * 128
    d.line([(0, y + 4), (N, y + 4)], fill=30, width=5)
    for i in range(8):
        x = i * 128
        if r.random() < .14:
            continue
        a, b, c, e = x + 24, y + 28, x + 104, y + 108
        dark = r.random() < .62
        d.rectangle([a, b, c, e], outline=20, width=4, fill=22 if dark else 238)
        ln = 238 if dark else 20
        d.line([(x + 64, b), (x + 64, e)], fill=ln, width=3)
        if r.random() < .5:
            d.line([(a, y + 62), (c, y + 62)], fill=ln, width=3)
        if r.random() < .35:
            for k in range(6):
                d.line([(a + 6 + k * 12, e - 4), (a + 22 + k * 12, b + 4)], fill=130, width=2)
im = np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), float) / 255
im = np.clip(im + (fine - .5) * .08, 0, 1)
save("facade", np.repeat(im[..., None], 3, 2))
save("facade_neg", np.repeat(1 - im[..., None] * .94, 3, 2))

im = Image.new("RGB", (N, N), (3, 5, 9))                                     # a few windows still powered
d = ImageDraw.Draw(im)
for j in range(16):
    for i in range(16):
        if r.random() < .16:
            c = [(120, 190, 255), (255, 190, 110), (90, 130, 200)][int(r.integers(3))]
            k = r.uniform(.25, 1)
            d.rectangle([i * 64 + 10, j * 64 + 14, i * 64 + 54, j * 64 + 50], fill=tuple(int(q * k) for q in c))
save("spirewin", np.asarray(im, float) / 255)

# ---------------- skies, 2048 x 1024, light values above 1 allowed ----------------
W, H = 2048, 1024
v, u = np.mgrid[0:H, 0:W]
el = (.5 - (v + .5) / H) * 180
az = (u + .5) / W * 360


def lin(c):
    return rgb(c)[None, None] ** 2.2


def cloud(seed, stretch):
    return np.tile(noise(1024, 1.6, seed, stretch), (1, 2))


def ridge(seed, base, amp):
    """Outline of far hills in degrees, one value per column."""
    r = np.random.default_rng(seed)
    a = np.zeros(W)
    for k in range(2, 60):
        a += np.sin(np.arange(W) / W * 2 * np.pi * k + r.random() * 7) * r.uniform(.3, 1) / k ** 1.15
    return base + a / np.abs(a).max() * amp


def write(name, sky):
    m = np.maximum(sky.max(2), 1e-9)
    e = np.ceil(np.log2(m))
    out = np.dstack([np.clip(sky / (2. ** e)[..., None] * 256, 0, 255), e + 128]).astype(np.uint8)
    with open(os.path.join(HDRI, name + ".hdr"), "wb") as f:
        f.write(b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n" % (H, W) + out.tobytes())
    Image.fromarray((np.clip(sky, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize((1024, 512)).save(os.path.join(HERE, name + "_preview.png"))


def glow(a, e, size):
    return np.exp(-np.hypot(((az - a + 180) % 360 - 180) * np.cos(np.radians(e)), el - e) / size)[..., None]


t = np.clip(el / 70, 0, 1)[..., None]
# Shirono Sanctum: low late sun behind layered hills
sky = lin("#F1D9BE") * 1.15 * (1 - t) ** 3 + lin("#7F9CC0") * .9 * (1 - (1 - t) ** 3)
c = step(cloud(50, (5, 1.4)), .54, .16) * np.clip(el / 8, 0, 1) * np.clip(1.25 - el / 60, 0, 1)
sky = sky * (1 - .6 * c[..., None]) + lin("#FFE9D2") * (1.1 * .6 * c)[..., None]
sky += np.array([1, .78, .5])[None, None] * (glow(222, 24, 9) * 1.1 + (glow(222, 24, 1) > .2) * 9)
for s, base, amp, body in ((51, 13, 5, "#B9B8CC"), (52, 8, 4, "#9298B4"), (53, 4, 2.6, "#6A7494")):
    top = ridge(s, base, amp)
    mist = np.clip((top[None] - el) / 9, 0, 1)[..., None]
    sky = np.where((el < top[None])[..., None], lin(body) * (1 - mist * .5) + lin("#E3D2C6") * mist * .5, sky)
sky[el < -1] = rgb("#8D8C93") ** 2.2
write("sanctum_sky", sky)

# The Ash Dunes: a huge pale moon, stars, dunes on the horizon
sky = lin("#5A5F96") * .55 * (1 - t) ** 2.4 + lin("#0E1230") * (1 - (1 - t) ** 2.4)
r = np.random.default_rng(60)
for _ in range(2600):
    x, y = int(r.integers(W)), int(r.integers(int(H * .47)))
    sky[y, x] += np.array([.8, .88, 1]) * r.random() ** 4 * 3
band = np.exp(-((el - 48 - 16 * np.sin(np.radians(az))) / 11) ** 2) * step(cloud(61, (3, 1)), .5, .3)
sky += lin("#7F7BC0") * .28 * band[..., None]
d = np.hypot((az - 196) * np.cos(np.radians(27)), el - 27)
moon = (1.7 - .5 * step(cloud(62, (6, 6)), .54, .08)) * np.clip((9 - d) * 4, 0, 1)
sky = np.where((moon > 0)[..., None], np.array([.86, .9, 1.])[None, None] * moon[..., None], sky + np.array([.5, .58, .95])[None, None] * (np.exp(-np.clip(d - 9, 0, 99) / 8) * .22)[..., None])
for s, base, amp, body in ((63, 5.5, 2.5, "#4C4F7C"), (64, 2.8, 1.6, "#64688F")):
    sky = np.where((el < ridge(s, base, amp)[None])[..., None], lin(body) * .8, sky)
sky[el < -1] = rgb("#4B4C68") ** 2.2
write("dune_sky", sky)

# Kurogane Spire: storm ceiling lit from inside by lightning
c1, c2 = cloud(70, (3, 1.3)), cloud(71, (6, 2.6))
k = np.clip(c1 * .75 + c2 * .5 - .12, 0, 1)
sky = lin("#141B2B") * (.4 + 1.4 * k)[..., None] + lin("#56749C") * (.5 * np.clip(k - .5, 0, 1) * 2)[..., None]
sky += lin("#4E6A96") * .5 * np.exp(-np.clip(el, 0, 90) / 9)[..., None]
for a, e, s in ((186, 34, 11), (70, 22, 8), (292, 40, 9)):
    sky += np.array([.45, .75, 1.2])[None, None] * glow(a, e, s) * (.25 + 1.5 * np.clip(k - .4, 0, 1))[..., None]
r = np.random.default_rng(72)
for a0, e0 in ((188, 36), (72, 24)):                                         # two bolts
    x, y = a0 / 360 * W, (.5 - e0 / 180) * H
    while y < H * .485:
        x += r.normal() * 3.2
        y += 1.4
        sky[int(y), int(x) - 1:int(x) + 2] = (3.5, 4.6, 6.5)
for s, base, amp, body in ((73, 6, 3, "#1A2436"), (74, 3, 2, "#0E1420")):
    top = np.repeat(ridge(s, base, amp)[::16], 16)
    sky = np.where((el < top[None])[..., None], lin(body), sky)
sky[el < -1] = rgb("#0C1119") ** 2.2
write("storm_sky", sky)

# The Fractured Dream: bare paper, ink wash, one red sun
g = .8 - .1 * step(cloud(80, (2, 1)), .55, .03) - .12 * step(cloud(81, (3, 1.6)), .6, .02) - .4 * step(cloud(82, (7, 1)), .72, .015)
for s, base, amp, body in ((83, 14, 9, .55), (84, 8, 6, .3), (85, 3, 3, .1)):
    top = ridge(s, base, amp)[None]
    g = np.where(el < top, body + np.clip((top - el) / 14, 0, 1) * (.8 - body), g)
sky = np.repeat(g[..., None], 3, 2) * np.array([1, .985, .95])
d = np.hypot((az - 180) * np.cos(np.radians(30)), el - 30)
sky = np.where((d < 7)[..., None], lin("#C2202E") * 1.3, sky)
sky[el < -1] = .62
write("ink_sky", sky)
