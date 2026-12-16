// Piezas globales del panel: buscador rápido (Ctrl+K), avisos, atajos y exportar CSV.
(function(){
  var AG = window.AG;
  // ---------- Exportar CSV ----------
  // AG.exportarCSV("nombre.csv", [["col1","col2"], [1,2]])
  AG.exportarCSV = function(nombre, filas){
    var txt = filas.map(function(f){ return f.map(function(c){ c = c instanceof Date ? c.toISOString() : String(c == null ? "" : c); return /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\n");
    try {
      var b = new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click();
      setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
      AG.toast("Descargaste " + nombre);
    } catch (e){ AG.toast("No se pudo descargar el archivo en este navegador"); }
  };

  // ---------- Avisos ----------
  function avisos(){
    var l = [];
    (AG.alertas || []).forEach(function(a){ if (!a.resuelta) l.push({ tipo: "alerta", titulo: a.titulo || a.mensaje || "Alerta", det: (a.texto || a.detalle || "") + (a.hace ? " · " + a.hace : ""), ir: a.robot ? "robots/" + a.robot : "inicio" }); });
    AG.robots.forEach(function(r){ if (r.bateria != null && r.bateria < 20 && !l.some(function(x){ return /bater/i.test(x.titulo) && x.titulo.indexOf(r.id) >= 0; })) l.push({ tipo: "bateria", titulo: "Batería baja en " + r.id, det: r.bateria + " % · " + r.lugar, ir: "robots/" + r.id }); });
    var dia = (AG.pronostico || []).filter(function(d){ return d.mm >= 15; })[0];
    if (dia && !l.some(function(x){ return /lluvia/i.test(x.titulo); })) l.push({ tipo: "clima", titulo: "Lluvia fuerte el " + dia.dia, det: AG.fmt(dia.mm) + " mm previstos · revisá el drenaje", ir: "clima" });
    var p = (AG.precios || []).slice().sort(function(a, b){ return AG.pct(b.actual, b.anterior) - AG.pct(a.actual, a.anterior); })[0];
    if (p) l.push({ tipo: "precio", titulo: p.producto + " subió " + AG.fmt(AG.pct(p.actual, p.anterior), 1) + " %", det: AG.colones(p.actual) + " por " + p.unidad, ir: "mercado/" + p.producto });
    return l;
  }
  var leidos = {};
  function pendientes(){ return avisos().filter(function(a){ return !leidos[a.titulo]; }).length; }

  // ---------- Buscador ----------
  function indice(){
    var l = [];
    AG.orden.forEach(function(id){ var v = AG.vistas[id]; l.push({ grupo: "Ir a", txt: v.titulo, det: v.sub || "", ir: id, ic: v.icono || id }); });
    AG.robots.forEach(function(r){ l.push({ grupo: "Robots", txt: r.nombre.indexOf(r.id) >= 0 ? r.nombre : r.id + " · " + r.nombre, det: r.lugar + " · " + r.cultivo, ir: "robots/" + r.id, ic: "robots" });
      if (AG.analisis && AG.analisis[r.id]) l.push({ grupo: "Análisis", txt: "Análisis con IA de " + r.id, det: r.lugar, ir: "asistente/" + r.id, ic: "asistente" }); });
    (AG.precios || []).forEach(function(p){ l.push({ grupo: "Precios", txt: p.producto, det: AG.colones(p.actual) + " por " + p.unidad, ir: "mercado/" + p.producto, ic: "mercado" }); });
    (AG.noticias || []).forEach(function(n){ l.push({ grupo: "Noticias", txt: n.titulo, det: n.cat + " · " + n.fuente, ir: "noticias", ic: "noticias" }); });
    l.push({ grupo: "Acciones", txt: "Vincular un robot nuevo", det: "Por su UUID", ir: "robots", ic: "mas", accion: "vincular" });
    l.push({ grupo: "Acciones", txt: "Cerrar sesión", det: "Volver a la pantalla de entrar", ir: "acceso", ic: "salir" });
    return l;
  }
  var sinTilde = function(s){ return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };

  function montar(){
    var cmd = AG.el('<div class="cmd" id="cmd" role="dialog" aria-modal="true" aria-label="Buscar en el panel" hidden><div class="cmd-fondo"></div><div class="cmd-caja"><label class="cmd-campo">' + AG.icono("noticias") + '<input id="cmdI" placeholder="Buscá un robot, un precio, una vista…" autocomplete="off"><kbd>Esc</kbd></label><div class="cmd-lista" id="cmdL" role="listbox"></div><p class="cmd-pie"><span><kbd>↑</kbd><kbd>↓</kbd> moverte</span><span><kbd>Enter</kbd> abrir</span></p></div></div>');
    var cajon = AG.el('<aside class="cajon" id="cajon" aria-label="Avisos" hidden><div class="cajon-fondo"></div><div class="cajon-panel"><div class="cajon-cab"><div><p class="tag">Avisos</p><h2 class="serif">Lo que pide atención</h2></div><button class="btn peq" id="cajonLeer">Marcar leídos</button></div><div id="cajonL"></div></div></aside>');
    document.body.appendChild(cmd); document.body.appendChild(cajon);
    var LUPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
    var barra = '<div class="util"><button type="button" class="util-b util-buscar" data-cmd aria-label="Buscar (Ctrl K)">' + LUPA + '<span>Buscar robots, precios, vistas…</span><kbd>Ctrl K</kbd></button><button type="button" class="util-b util-campana" data-cajon aria-label="Avisos">' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg><i class="util-n"></i></button></div>';
    var sitio = document.getElementById("utilSitio");
    if (sitio) sitio.innerHTML = barra;
    else { var logoL = document.querySelector(".lateral .logo"); if (logoL) logoL.insertAdjacentHTML("afterend", barra); }

    // ---------- Menú lateral como cajón en pantallas chicas ----------
    var hamb = document.getElementById("hamb"), velo = document.getElementById("velo"), lat = document.getElementById("lateral");
    function menu(abrir){
      document.body.classList.toggle("menu-abierto", abrir);
      if (hamb) hamb.setAttribute("aria-expanded", abrir ? "true" : "false");
      if (abrir && lat){ var a = lat.querySelector(".navl.on") || lat.querySelector(".navl"); if (a) setTimeout(function(){ a.focus(); }, 60); }
      else if (!abrir && hamb && lat && lat.contains(document.activeElement)) hamb.focus();
    }
    AG.menu = menu;
    if (hamb) hamb.addEventListener("click", function(){ menu(!document.body.classList.contains("menu-abierto")); });
    if (velo) velo.addEventListener("click", function(){ menu(false); });
    window.addEventListener("hashchange", function(){ if (document.body.classList.contains("menu-abierto")) menu(false); });
    // Cerrar sesión: vuelve a la pantalla de entrar
    var salir = document.getElementById("cerrarSesion");
    if (salir) salir.addEventListener("click", function(){ menu(false); AG.toast("Cerraste la sesión"); AG.ir("acceso"); });

    var I = document.getElementById("cmdI"), L = document.getElementById("cmdL"), sel = 0, res = [], foco = null;
    function pintar(){
      var q = sinTilde(I.value.trim()), base = indice();
      res = q ? base.filter(function(x){ return sinTilde(x.txt + " " + x.det + " " + x.grupo).indexOf(q) >= 0; }) : base.filter(function(x){ return x.grupo === "Ir a" || x.grupo === "Robots" || x.grupo === "Acciones"; });
      res = res.slice(0, 14); sel = Math.min(sel, Math.max(0, res.length - 1));
      if (!res.length){ L.innerHTML = '<p class="cmd-vacio">Nada con "' + AG.h(I.value) + '". Probá con un cultivo, un robot o un producto.</p>'; return; }
      var g = null, html = "";
      res.forEach(function(x, i){ if (x.grupo !== g){ g = x.grupo; html += '<p class="cmd-grupo tag">' + AG.h(g) + "</p>"; }
        html += '<button class="cmd-it' + (i === sel ? " on" : "") + '" data-i="' + i + '" role="option">' + AG.icono(x.ic) + '<span><b>' + AG.h(x.txt) + "</b><small>" + AG.h(x.det) + "</small></span><i>↵</i></button>"; });
      L.innerHTML = html;
      var on = L.querySelector(".on"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest" });
    }
    function abrir(){ foco = document.activeElement; cmd.hidden = false; requestAnimationFrame(function(){ cmd.classList.add("ver"); }); I.value = ""; sel = 0; pintar(); I.focus(); }
    function cerrar(){ cmd.classList.remove("ver"); setTimeout(function(){ cmd.hidden = true; }, 180); if (foco && foco.focus) foco.focus(); }
    function elegir(i){ var x = res[i]; if (!x) return; cerrar(); AG.ir(x.ir); if (x.accion === "vincular") setTimeout(function(){ var b = [].filter.call(document.querySelectorAll("#cabAcc button, #cabAcc a"), function(b){ return /Vincular/i.test(b.textContent); })[0]; if (b) b.click(); }, 120); }
    AG.buscar = abrir;
    I.addEventListener("input", function(){ sel = 0; pintar(); });
    I.addEventListener("keydown", function(e){
      if (e.key === "ArrowDown"){ e.preventDefault(); sel = (sel + 1) % Math.max(1, res.length); pintar(); }
      else if (e.key === "ArrowUp"){ e.preventDefault(); sel = (sel - 1 + res.length) % Math.max(1, res.length); pintar(); }
      else if (e.key === "Enter"){ e.preventDefault(); elegir(sel); }
    });
    L.addEventListener("click", function(e){ var b = e.target.closest(".cmd-it"); if (b) elegir(+b.dataset.i); });
    L.addEventListener("mousemove", function(e){ var b = e.target.closest(".cmd-it"); if (b && +b.dataset.i !== sel){ sel = +b.dataset.i; [].forEach.call(L.querySelectorAll(".cmd-it"), function(x){ x.classList.toggle("on", +x.dataset.i === sel); }); } });
    cmd.querySelector(".cmd-fondo").addEventListener("click", cerrar);

    var CL = document.getElementById("cajonL");
    function pintarCajon(){
      var l = avisos();
      CL.innerHTML = l.length ? l.map(function(a){ return '<button class="aviso-it t-' + a.tipo + (leidos[a.titulo] ? " leido" : "") + '" data-ir="' + AG.h(a.ir) + '" data-t="' + AG.h(a.titulo) + '"><i></i><span><b>' + AG.h(a.titulo) + "</b><small>" + AG.h(a.det) + "</small></span></button>"; }).join("") : '<p class="vacio">Todo en orden. No hay avisos.</p>';
    }
    function contador(){ var n = pendientes(); [].forEach.call(document.querySelectorAll(".util-n"), function(i){ i.textContent = n || ""; i.classList.toggle("ver", n > 0); }); }
    AG.actualizarAvisos = contador;
    function abrirCajon(){ cajon.hidden = false; pintarCajon(); requestAnimationFrame(function(){ cajon.classList.add("ver"); }); }
    function cerrarCajon(){ cajon.classList.remove("ver"); setTimeout(function(){ cajon.hidden = true; }, 250); }
    CL.addEventListener("click", function(e){ var b = e.target.closest(".aviso-it"); if (!b) return; leidos[b.dataset.t] = 1; contador(); cerrarCajon(); AG.ir(b.dataset.ir); });
    document.getElementById("cajonLeer").addEventListener("click", function(){ avisos().forEach(function(a){ leidos[a.titulo] = 1; }); pintarCajon(); contador(); AG.toast("Marcaste todos los avisos como leídos"); });
    cajon.querySelector(".cajon-fondo").addEventListener("click", cerrarCajon);

    document.addEventListener("click", function(e){
      if (e.target.closest("[data-cmd]")) abrir();
      if (e.target.closest("[data-cajon]")) abrirCajon();
    });
    var atajos = { "1": "inicio", "2": "robots", "3": "clima", "4": "asistente", "5": "mercado", "6": "noticias" };
    document.addEventListener("keydown", function(e){
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")){ e.preventDefault(); cmd.hidden ? abrir() : cerrar(); return; }
      if (e.key === "Escape"){ if (!cmd.hidden) cerrar(); else if (!cajon.hidden) cerrarCajon(); else if (document.body.classList.contains("menu-abierto")) menu(false); return; }
      var t = e.target; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "/"){ e.preventDefault(); abrir(); }
      else if (atajos[e.key] && cmd.hidden){ AG.ir(atajos[e.key]); }
    });
    window.addEventListener("hashchange", contador);
    setInterval(contador, 4000);
    contador();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar); else montar();
})();
