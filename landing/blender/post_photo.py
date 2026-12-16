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
top = np.array([0.36, 0.58, 0.79], np.float32)
warm = np.array([0.98, 0.96, 0.92], np.float32)
# quitar el grano del cielo y de las nubes con un desenfoque leve solo ahí
soft = np.asarray(Image.fromarray((img * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255.0
img = img * (1 - sky[..., None]) + soft * sky[..., None]
# no teñir de azul las nubes: proteger lo claro y poco saturado
mx = img.max(axis=2); mn = img.min(axis=2)
lum = img.mean(axis=2)
sat = (mx - mn) / np.maximum(mx, 1e-4)
cloud = np.clip((lum - 0.55) / 0.2, 0, 1) * (1 - np.clip(sat / 0.22, 0, 1))
cloud = np.asarray(Image.fromarray((cloud * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32) / 255.0
f = (t * 0.78 * (1 - cloud * 0.85))[..., None] * sky[..., None]
out = img * (1 - f) + top * f
low = (np.clip(1 - np.abs(y - horizon) / (H * 0.12), 0, 1) ** 2 * 0.25)[..., None] * sky[..., None]
out = out * (1 - low) + warm * low

# Fondo más tranquilo: la cordillera lejana se suaviza, se aclara con bruma y pierde algo de color,
# como pasa con la distancia en una foto real
farm = np.clip((mist - 0.22) / 0.28, 0, 1)
farm = farm * farm * (3 - 2 * farm) * (1 - sky)
farm = np.asarray(Image.fromarray((farm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255.0
blur = np.asarray(Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.6 * W / 1920))).astype(np.float32) / 255.0
out = out * (1 - farm[..., None]) + blur * farm[..., None]
hzc = out[max(horizon - 6, 0):horizon + 1].reshape(-1, 3).mean(axis=0) * 0.6 + np.array([0.80, 0.84, 0.86], np.float32) * 0.4
fl = out.mean(axis=2, keepdims=True)
out = out * (1 - 0.15 * farm[..., None]) + fl * 0.15 * farm[..., None]
out = out * (1 - 0.2 * farm[..., None]) + hzc * 0.2 * farm[..., None]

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
alpha = cov * np.clip(env, 0, 1) * sky * 0.0
alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.9))).astype(np.float32) / 255.0
shade = np.clip(0.86 + (lit - nz) * 2.2, 0.72, 1.05)[..., None]
cloud = np.array([0.99, 0.985, 0.97], np.float32) * shade
out = out * (1 - alpha[..., None]) + cloud * alpha[..., None]

# Gradación tipo cámara: curva en S suave, más color, luces cálidas y sombras algo frías
x = np.clip(out, 0, 1)
# más fuerza: contraste más marcado en el suelo, negros más profundos y verdes más vivos, sin tocar tanto el cielo
ground = (1 - sky)[..., None]
x = x + (0.22 + 0.14 * ground) * (x - 0.5) * (1 - np.abs(2 * x - 1))
x = np.clip(x - 0.018 * ground * (1 - x), 0, 1)
lum = (x * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(axis=2, keepdims=True)
x = lum + (x - lum) * (1.1 + 0.08 * ground)
x = x * (1 + (lum - 0.5) * np.array([0.09, 0.015, -0.1], np.float32))
# viñeta suave, como un lente
rr = ((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2
x = x * (1 - 0.16 * np.clip(rr - 0.35, 0, 1.2))[..., None]
# aberración cromática muy leve en los bordes, como un lente real
cx, cy = W / 2.0, H / 2.0
from PIL import Image as _I
def shift(ch, k):
    im = _I.fromarray((np.clip(ch, 0, 1) * 65535).astype(np.uint16))
    w2, h2 = int(W * k), int(H * k)
    big = np.asarray(im.resize((w2, h2), _I.BICUBIC)).astype(np.float32) / 65535.0
    ox, oy = (w2 - W) // 2, (h2 - H) // 2
    return big[oy:oy + H, ox:ox + W]
x[..., 0] = shift(x[..., 0], 1.0012)
x[..., 2] = shift(x[..., 2], 0.9988 * 1.0024) if False else x[..., 2]
out = np.clip(x, 0, 1)
Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(f"{dst}/colinas.jpg", quality=86, optimize=True, progressive=True)

# Profundidad: 1 cerca, 0 en el cielo, en escala logarítmica para que las lomas del medio también se muevan
with np.errstate(divide="ignore"):
    z = np.where(disp > 1e-5, 5.0 / np.maximum(disp, 1e-5), 1e9)
d = 1.0 - (np.log(np.clip(z, 4.0, 8000.0)) - math.log(4.0)) / (math.log(8000.0) - math.log(4.0))
d[z > 1e8] = 0.0
dm = Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8))
dm = dm.resize((W // 2, H // 2), Image.BILINEAR).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(3))
dm.save(f"{dst}/colinas-depth.png", optimize=True)
print("horizonte", horizon, "de", H)

# Capas para la web: R = cielo (para poner textos detrás de las montañas),
# G = primer plano cercano (pasto alto y postes de la cerca, para poner fichas detrás).
FG_NEAR, FG_FAR = float(sys.argv[3]) if len(sys.argv) > 3 else 11.0, float(sys.argv[4]) if len(sys.argv) > 4 else 13.5
sky_a = np.clip((mist - 0.985) / 0.012, 0, 1)
fg_a = np.clip((FG_FAR - z) / (FG_FAR - FG_NEAR), 0, 1)
fg_a[z > 1e8] = 0.0
lay = np.zeros((H, W, 3), np.uint8)
lay[..., 0] = (sky_a * 255 + 0.5).astype(np.uint8)
lay[..., 1] = (fg_a * 255 + 0.5).astype(np.uint8)
Image.fromarray(lay).save(f"{dst}/colinas-capas.png", optimize=True)
print("capas: cielo", round(float(sky_a.mean()), 3), "primer plano", round(float(fg_a.mean()), 3))
