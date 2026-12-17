# Saca el vuelo (window.FLY + gl.js) a hero.js para que la página pese poco y la pantalla de
# carga pueda mostrar cuánto falta. Uso: python3 -I split.py <index-3d.html> <carpeta_salida>
import hashlib, os, sys
src, outdir = sys.argv[1:3]
html = open(src, encoding="utf-8").read()
ini = html.index("<script>window.FLY=")
fin = html.index("</script>", ini)
js = html[ini + len("<script>"):fin]
data = js.encode("utf-8")
ver = hashlib.sha1(data).hexdigest()[:10]
os.makedirs(outdir, exist_ok=True)
open(os.path.join(outdir, "hero.js"), "wb").write(data)
cargador = """<script>
(function(){
  var TOTAL=%d, c=window.__carga||{progreso:function(){},listo:function(){}};
  function fallo(){ try{ window.dispatchEvent(new Event("hero-listo")); }catch(e){} }
  var x=new XMLHttpRequest();
  x.open("GET","hero.js?v=%s");
  x.onprogress=function(e){ c.progreso(e.loaded/TOTAL); };
  x.onload=function(){
    if(x.status<200||x.status>299) return fallo();
    c.progreso(1);
    var s=document.createElement("script");
    s.src=URL.createObjectURL(new Blob([x.responseText],{type:"text/javascript"}));
    s.onerror=fallo;
    document.body.appendChild(s);
  };
  x.onerror=fallo;
  x.send();
})();
</script>""" % (len(data), ver)
out = html[:ini] + cargador + html[fin + len("</script>"):]
open(os.path.join(outdir, "index.html"), "w", encoding="utf-8").write(out)
print("index.html", len(out.encode()) // 1024, "KB · hero.js", len(data) // 1024, "KB · v", ver)
