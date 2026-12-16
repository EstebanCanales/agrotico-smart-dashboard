# Arma las capas fijas del respaldo (foto entera, lomas sin cielo y primer plano) desde un cuadro procesado.
# Uso: python3 -I make_capas.py carpeta_web carpeta_static
import sys
from PIL import Image, ImageFilter
w, d = sys.argv[1], sys.argv[2]
im = Image.open(f"{w}/colinas.jpg").convert("RGB").resize((1920, 1080), Image.LANCZOS)
cap = Image.open(f"{w}/colinas-capas.png").convert("RGB").resize((1920, 1080), Image.BILINEAR)
sky, fg, _ = cap.split()
im.save(f"{d}/base.jpg", quality=86, optimize=True, progressive=True)
land = im.copy(); land.putalpha(sky.point(lambda v: 255 - v).filter(ImageFilter.GaussianBlur(1)))
land.save(f"{d}/land.webp", quality=84)
fgl = im.copy(); fgl.putalpha(fg.filter(ImageFilter.GaussianBlur(1)))
fgl.save(f"{d}/fg.webp", quality=84)
print("capas listas")
