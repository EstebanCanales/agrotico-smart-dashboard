# Suaviza el mapa de materiales de cada cuadro para la web: R copas, G pasto (más suave), B cafetal.
# Uso: python3 -I prep_masc.py <carpeta_render> <carpeta_web>
import glob, os, sys
from PIL import Image, ImageFilter
src, dst = sys.argv[1:3]
for p in sorted(glob.glob(f"{src}/masc_*.png")):
    k = p.rsplit("_", 1)[1]
    r, g, b = Image.open(p).convert("RGB").split()
    r = r.filter(ImageFilter.GaussianBlur(0.7)); g = g.filter(ImageFilter.GaussianBlur(2.2)); b = b.filter(ImageFilter.GaussianBlur(1.0))
    Image.merge("RGB", (r, g, b)).save(f"{dst}/masc_{k[:-4]}.jpg", quality=82)
print("listo")
