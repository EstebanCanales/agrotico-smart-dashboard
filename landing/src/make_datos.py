# Junta la profundidad y las máscaras de un cuadro en una sola imagen: R distancia, G primer plano, B cielo.
# Uso: python3 -I make_datos.py carpeta_web salida.png [ancho]
import sys
from PIL import Image
w, out = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 960
d = Image.open(f"{w}/colinas-depth.png").convert("L")
H = round(W * d.height / d.width)
d = d.resize((W, H), Image.BILINEAR)
cap = Image.open(f"{w}/colinas-capas.png").convert("RGB").resize((W, H), Image.BILINEAR)
sky, fg, _ = cap.split()
Image.merge("RGB", (d, fg, sky)).save(out, optimize=True)
