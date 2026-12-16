# Arma panel.html en un solo archivo: fuentes, datos, núcleo y vistas.
import re, sys, glob, os
d = os.path.dirname(os.path.abspath(__file__))
fonts_html, out = sys.argv[1], sys.argv[2]
src = open(fonts_html, encoding="utf-8").read()
faces = [f for f in re.findall(r"@font-face\{[^}]*\}", src)
         if re.search(r"font-family:(Fraunces|Inter Tight|JetBrains Mono)[;,]", f) and "data:font" in f]
r = lambda p: open(p, encoding="utf-8").read()
orden = ["inicio", "robots", "clima", "asistente", "mercado", "noticias", "ajustes", "acceso"]
js = sorted(glob.glob(os.path.join(d, "vistas", "*.js")), key=lambda p: orden.index(os.path.basename(p)[:-3]) if os.path.basename(p)[:-3] in orden else 99)
css = sorted(glob.glob(os.path.join(d, "vistas", "*.css")))
s = r(os.path.join(d, "shell.html"))
s = s.replace("/*FONTS*/", "\n".join(faces), 1)
s = s.replace("/*VISTASCSS*/", "\n".join(r(p) for p in css), 1)
s = s.replace("/*DATOSJS*/", r(os.path.join(d, "datos.js")), 1)
s = s.replace("/*COREJS*/", r(os.path.join(d, "core.js")), 1)
s = s.replace("/*VISTASJS*/", "\n;\n".join(r(p) for p in js), 1)
open(out, "w", encoding="utf-8").write(s)
print(out, len(s) // 1024, "KB", [os.path.basename(p) for p in js])
