# Ajusta el render para la web: cielo más azul arriba y mapa de profundidad suave.
# Uso: python3 -I post.py carpeta_render carpeta_salida
import sys, math
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
img = np.asarray(Image.open(f"{src}/hero.png").convert("RGB")).astype(np.float32) / 255.0
disp = np.asarray(Image.open(f"{src}/hero_depth_0001.png")).astype(np.float32) / 65535.0
mist = np.asarray(Image.open(f"{src}/hero_mist_0001.png")).astype(np.float32) / 65535.0
H, W, _ = img.shape

# Cielo: azul más profundo hacia arriba, blanco cálido en el horizonte
sky = (mist > 0.995).astype(np.float32)
sky = np.asarray(Image.fromarray((sky * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32) / 255.0
rows = np.where(sky.mean(axis=1) > 0.5)[0]
horizon = rows.max() if len(rows) else H // 2
y = np.arange(H, dtype=np.float32)[:, None]
t = np.clip(1.0 - y / max(horizon, 1), 0, 1) ** 1.35
top = np.array([0.36, 0.58, 0.82], np.float32)
warm = np.array([0.98, 0.96, 0.92], np.float32)
f = (t * 0.62)[..., None] * sky[..., None]
out = img * (1 - f) + top * f
low = (np.clip(1 - np.abs(y - horizon) / (H * 0.12), 0, 1) ** 2 * 0.25)[..., None] * sky[..., None]
out = out * (1 - low) + warm * low

# Nubes suaves: un plano alto con ruido, visto en perspectiva, solo sobre el cielo
rng = np.random.default_rng(4)
N = 1024
tex = np.zeros((N, N), np.float32)
amp, tot = 1.0, 0.0
for cells in (6, 12, 24, 48, 96, 192):
    g = rng.random((cells, cells)).astype(np.float32)
    g = np.tile(g, (2, 2))
    big = np.asarray(Image.fromarray(g).resize((N * 2, N * 2), Image.BICUBIC))[:N, :N]
    tex += big * amp
    tot += amp
    amp *= 0.55
tex /= tot
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
sc = N / 1920.0
def sample(uu, vv):
    i = np.floor(uu).astype(np.int64) % N
    j = np.floor(vv).astype(np.int64) % N
    return tex[j, i]
u = xx * sc * 0.55 + 210
v = yy * sc * 1.25 + 90
nz = sample(u, v)
lit = sample(u + 5, v + 4)
# franjas donde viven las nubes: unas medianas arriba y otras pequeñas cerca del horizonte
hz = float(horizon)
env = np.exp(-((yy - (hz - 0.36 * hz)) / (0.13 * hz)) ** 2) * 0.95 + np.exp(-((yy - (hz - 0.12 * hz)) / (0.05 * hz)) ** 2) * 0.6
cov = np.clip((nz - (0.62 - 0.12 * env)) / 0.12, 0, 1)
cov = cov * cov * (3 - 2 * cov)
alpha = cov * np.clip(env, 0, 1) * sky * 0.92
alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255.0
shade = np.clip(0.86 + (lit - nz) * 2.2, 0.72, 1.05)[..., None]
cloud = np.array([0.99, 0.985, 0.97], np.float32) * shade
out = out * (1 - alpha[..., None]) + cloud * alpha[..., None]

# Un poco más de vida en los verdes cercanos
lum = out.mean(axis=2, keepdims=True)
out = np.clip(lum + (out - lum) * 1.08, 0, 1)
Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(f"{dst}/colinas.jpg", quality=86, optimize=True, progressive=True)

# Profundidad: 1 cerca, 0 en el cielo, en escala logarítmica para que las lomas del medio también se muevan
with np.errstate(divide="ignore"):
    z = np.where(disp > 1e-5, 5.0 / np.maximum(disp, 1e-5), 1e9)
d = 1.0 - (np.log(np.clip(z, 4.0, 1500.0)) - math.log(4.0)) / (math.log(1500.0) - math.log(4.0))
d[z > 1e8] = 0.0
dm = Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8))
dm = dm.resize((W // 2, H // 2), Image.BILINEAR).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(3))
dm.save(f"{dst}/colinas-depth.png", optimize=True)
print("horizonte", horizon, "de", H)
