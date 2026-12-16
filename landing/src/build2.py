# Página del hero: intro de vuelo y bucle de viento en WebGL, con la foto por capas como respaldo.
# Uso: python3 -I build2.py <carpeta_static> <html_con_fuentes> <carpeta_cuadros> <salida>
import base64, glob, json, os, subprocess, sys
d, fonts_html, fly, out = sys.argv[1:5]
def uri(p, mime): return f"data:{mime};base64," + base64.b64encode(open(p, "rb").read()).decode()
subprocess.run([sys.executable, "-I", f"{d}/build.py", d, fonts_html, out + ".tmp"], check=True)
html = open(out + ".tmp", encoding="utf-8").read(); os.remove(out + ".tmp")
intro = sorted(glob.glob(f"{fly}/intro_*.jpg")); winds = sorted(glob.glob(f"{fly}/viento_*.jpg"))
assert intro and winds, (len(intro), len(winds))
# con video, los cuadros sueltos solo son respaldo: se guardan menos para que la página pese menos
si, sw = int(os.environ.get("SUB_INTRO", "1")), int(os.environ.get("SUB_WIND", "1"))
intro = intro[::si] if intro[::si][-1] == intro[-1] else intro[::si] + [intro[-1]]
winds = winds[::sw]
data = {"intro": [uri(p, "image/jpeg") for p in intro], "wind": [uri(p, "image/jpeg") for p in winds],
        "datos0": uri(f"{fly}/datos_0001.png", "image/png"), "dur": float(os.environ.get("INTRO_DUR", "5.2"))}
if os.path.exists(f"{fly}/masc_0001.jpg"): data["masc0"] = uri(f"{fly}/masc_0001.jpg", "image/jpeg")
if os.path.exists(f"{fly}/intro.mp4") and os.path.exists(f"{fly}/viento.mp4"):
    data["vIntro"] = uri(f"{fly}/intro.mp4", "video/mp4"); data["vWind"] = uri(f"{fly}/viento.mp4", "video/mp4")
gl = open(f"{d}/gl.js", encoding="utf-8").read()
js = "window.FLY=" + json.dumps(data) + ";\n" + gl
html = html.replace("<script>/*GLJS*/</script>", "<script>" + js.replace("</script", "<\\/script") + "</script>")
open(out, "w", encoding="utf-8").write(html)
print(len(intro), "cuadros de intro,", len(winds), "de viento,", "con video" if "vIntro" in data else "sin video", len(html) // 1024, "KB")
