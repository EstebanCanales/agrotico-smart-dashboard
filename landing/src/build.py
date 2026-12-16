# Arma una página fija de un solo archivo para el hero: la foto por capas, sin 3D en vivo.
# Uso: python3 -I static/build.py <carpeta_static> <html_con_fuentes> <salida>
import base64, re, sys
d, fonts_html, out = sys.argv[1], sys.argv[2], sys.argv[3]
def uri(p, mime):
    return f"data:{mime};base64," + base64.b64encode(open(p, "rb").read()).decode()
src = open(fonts_html, encoding="utf-8").read()
faces = [f for f in re.findall(r"@font-face\{[^}]*\}", src)
         if re.search(r"font-family:(Inter Tight)[;,]", f) and "data:font" in f]
base, land, fg = uri(f"{d}/base.jpg", "image/jpeg"), uri(f"{d}/land.webp", "image/webp"), uri(f"{d}/fg.webp", "image/webp")
html = open(f"{d}/template.html", encoding="utf-8").read()
nm = f"{d}/../node_modules"
libs = "\n".join(open(f"{nm}/{x}", encoding="utf-8").read() for x in ("gsap/dist/gsap.min.js", "gsap/dist/ScrollTrigger.min.js"))
scroll = open(f"{d}/scroll.js", encoding="utf-8").read()
html = html.replace("{{CAFE}}", uri(f"{d}/sec_cafetal.jpg", "image/jpeg"))
html = re.sub(r"\{\{IMG:(\w+)\}\}", lambda m: uri(f"{d}/img/{m.group(1)}.jpg", "image/jpeg"), html)
html = html.replace("<script>/*LIBS*/</script>", "<script>" + libs.replace("</script", "<\\/script") + "</script>")
html = html.replace("<script>/*PANELJS*/</script>", "<script>" + open(f"{d}/panel.js", encoding="utf-8").read() + "</script>")
html = html.replace("<script>/*SCROLLJS*/</script>", "<script>" + scroll + "</script>")
html = html.replace("/*FONTS*/", "\n".join(faces)).replace("{{BASE}}", base).replace("{{LAND}}", land).replace("{{FG}}", fg)
open(out, "w", encoding="utf-8").write(html)
print(len(faces), "fuentes,", len(html) // 1024, "KB")
