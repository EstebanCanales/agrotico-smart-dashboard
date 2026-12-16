# Simula el hero en un tamaño de pantalla: fondo, título detrás de la tierra y ficha detrás del primer plano.
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
web, W, H, top_vh, ficha_b_vh, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]), sys.argv[6]
img = Image.open(f"{web}/colinas.jpg").convert("RGB"); lay = Image.open(f"{web}/colinas-capas.png").convert("RGB")
IA = img.width / img.height; ca = W / H; Z = 1.08
kx = 1 if ca > IA else ca / IA; ky = IA / ca if ca > IA else 1
def cover(im):
    # recorte igual al shader: ventana de tamaño (kx/Z, ky/Z) centrada
    w = im.width * kx / Z; h = im.height * ky / Z
    box = (im.width / 2 - w / 2, im.height / 2 - h / 2, im.width / 2 + w / 2, im.height / 2 + h / 2)
    return im.resize((W, H), Image.LANCZOS, box=box)
bg = cover(img); L = np.asarray(cover(lay)).astype(np.float32) / 255
land = 1 - L[..., 0]; fg = L[..., 1]
base = np.asarray(bg).astype(np.float32)
# capa de título
t = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(t)
fs = max(54, min(148, 0.086 * W)); f = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", int(fs))
fi = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf", int(fs))
pad = 0.5 * max(0, W - 1400) + 40 + 12
y0 = 12 + top_vh / 100 * (H - 24) + 40
d.text((pad, y0), "La tierra tiene", font=f, fill=(26, 31, 20, 255))
d.text((pad, y0 + fs * 0.88), "memoria.", font=fi, fill=(180, 80, 50, 255))
ta = np.asarray(t).astype(np.float32) / 255
comp = base * (1 - ta[..., 3:]) + ta[..., :3] * 255 * ta[..., 3:]
comp = comp * (1 - land[..., None]) + base * land[..., None]
# ficha
c = Image.new("RGBA", (W, H), (0, 0, 0, 0)); dc = ImageDraw.Draw(c)
fx1 = W - 12 - 0.07 * W; fx0 = fx1 - 310; fy1 = H - 12 - ficha_b_vh / 100 * H; fy0 = fy1 - 300
dc.rectangle((fx0, fy0, fx1, fy1), fill=(244, 239, 226, 255))
sx0 = 12 + 0.04 * W; sy1 = H - 12 - float(sys.argv[7]) / 100 * H if len(sys.argv) > 7 else H - 12 - 0.07 * H
dc.ellipse((sx0, sy1 - 124, sx0 + 124, sy1), outline=(255, 255, 255, 255), width=3)
ca_ = np.asarray(c).astype(np.float32) / 255
comp = comp * (1 - ca_[..., 3:]) + ca_[..., :3] * 255 * ca_[..., 3:]
comp = comp * (1 - fg[..., None]) + base * fg[..., None]
Image.fromarray(np.clip(comp, 0, 255).astype(np.uint8)).save(out)
