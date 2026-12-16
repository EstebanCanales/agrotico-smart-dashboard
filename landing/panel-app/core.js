// Núcleo del panel: rutas, menú y piezas de interfaz que usan todas las vistas.
(function(){
  var AG = window.AG = window.AG || {};
  var NS = "http://www.w3.org/2000/svg";
  AG.MAPA_CR = "M220.1 180.0 L190.3 167.8 L179.2 156.3 L185.5 146.8 L183.5 134.7 L168.3 121.6 L146.7 110.8 L127.9 103.8 L124.3 87.8 L109.9 78.0 L113.4 93.9 L102.5 107.0 L90.0 91.8 L72.3 86.4 L64.9 75.3 L65.2 58.6 L72.4 41.4 L56.9 33.6 L69.5 23.1 L77.8 16.0 L113.9 30.5 L126.5 23.4 L143.9 27.9 L152.9 39.2 L169.1 42.9 L182.2 31.3 L196.1 61.0 L217.3 83.1 L243.1 106.5 L221.9 111.4 L222.2 133.4 L233.6 141.6 L225.4 148.1 L227.5 158.0 L222.9 169.1 L220.1 180.0Z";
  AG.vistas = {}; AG.orden = [];
  // AG.registrar("robots", { titulo, tag, sub, icono, menu: true|false, cuenta(), acciones(cont, params), render(el, params) -> limpiar() })
  AG.registrar = function(id, def){ def.id = id; AG.vistas[id] = def; if (def.menu !== false) AG.orden.push(id); };

  // ---------- Utilidades ----------
  AG.h = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  AG.fmt = function(n, dec){ dec = dec || 0; return Number(n).toLocaleString("es-CR", { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
  AG.colones = function(n){ return "₡" + AG.fmt(n); };
  AG.hora = function(d){ return new Date(d).toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Costa_Rica" }); };
  AG.fecha = function(d, op){ return new Date(d).toLocaleDateString("es-CR", Object.assign({ day: "numeric", month: "short", timeZone: "America/Costa_Rica" }, op || {})); };
  AG.pct = function(a, b){ return (a - b) / b * 100; };
  AG.el = function(html){ var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  AG.ir = function(ruta){ location.hash = "#/" + ruta; };
  AG.toast = function(txt){ var t = document.getElementById("toast"); t.textContent = txt; t.classList.add("ver"); clearTimeout(t._t); t._t = setTimeout(function(){ t.classList.remove("ver"); }, 2600); };
  AG.contar = function(el, fin, dec, dur){ dur = dur || 1100; var t0 = performance.now(); (function paso(t){ var k = Math.min(1, (t - t0) / dur); k = 1 - Math.pow(1 - k, 3); el.textContent = AG.fmt(fin * k, dec || 0); if (k < 1) requestAnimationFrame(paso); })(t0); };
  // Intervalos que se limpian solos al cambiar de vista
  var timers = [];
  AG.cada = function(fn, ms){ var id = setInterval(function(){ if (!document.hidden) fn(); }, ms); timers.push(id); return id; };

  // ---------- Iconos (trazo fino, 24x24) ----------
  var IC = {
    inicio: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
    robots: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M8 19v2M16 19v2"/>',
    clima: '<path d="M7 17h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.6A3.2 3.2 0 0 0 7 17z"/><path d="M9 20l-1 2M13 20l-1 2M17 20l-1 2"/>',
    asistente: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>',
    mercado: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    noticias: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/>',
    ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    mas: '<path d="M12 5v14M5 12h14"/>'
  };
  AG.icono = function(n, cls){ return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + (IC[n] || IC.inicio) + "</svg>"; };
  AG.iconoCielo = function(c){
    var p = { sol: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
      nublado: '<path d="M7 18h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.6A3.2 3.2 0 0 0 7 18z"/>',
      lluvia: '<path d="M7 15h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.6A3.2 3.2 0 0 0 7 15z"/><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/>',
      mixto: '<circle cx="8" cy="8" r="3.5"/><path d="M8 2v1.5M2 8h1.5M3.8 3.8l1 1"/><path d="M9 20h9a3.5 3.5 0 0 0 0-7 4.8 4.8 0 0 0-9.2 1.4A2.9 2.9 0 0 0 9 20z"/>' }[c] || "";
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>";
  };

  // ---------- Gráfica de líneas con cursor ----------
  // AG.lineas(contenedor, { series: [{ nombre, color, datos: [{t, v}], area: true }], alto: 220, unidad: "°C", dec: 1, ejeX: "hora"|"fecha" })
  AG.lineas = function(cont, op){
    var W = 640, H = op.alto || 220, pl = 38, pr = 10, pt = 12, pb = 24;
    var todos = []; op.series.forEach(function(s){ s.datos.forEach(function(p){ todos.push(p.v); }); });
    var mn = op.min != null ? op.min : Math.min.apply(0, todos), mx = op.max != null ? op.max : Math.max.apply(0, todos);
    if (mx === mn){ mx += 1; mn -= 1; } var pad = (mx - mn) * .12; if (op.min == null) mn -= pad; if (op.max == null) mx += pad;
    var n = op.series[0].datos.length;
    var X = function(i){ return pl + i / (n - 1) * (W - pl - pr); }, Y = function(v){ return pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb); };
    var g = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" style="height:' + H + 'px">';
    for (var k = 0; k <= 3; k++){ var vv = mn + (mx - mn) * k / 3, yy = Y(vv); g += '<path class="guia" d="M' + pl + " " + yy + "H" + (W - pr) + '"/><text class="eje" x="' + (pl - 6) + '" y="' + (yy + 3) + '" text-anchor="end">' + AG.fmt(vv, op.dec && (mx - mn) < 10 ? 1 : 0) + "</text>"; }
    var marcas = 5; for (var m = 0; m < marcas; m++){ var i = Math.round(m / (marcas - 1) * (n - 1)), t = op.series[0].datos[i].t; g += '<text class="eje" x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="' + (m === 0 ? "start" : m === marcas - 1 ? "end" : "middle") + '">' + (op.ejeX === "fecha" ? AG.fecha(t) : AG.hora(t)) + "</text>"; }
    op.series.forEach(function(s, si){
      var d = s.datos.map(function(p, i){ return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1); }).join(" ");
      if (s.area) g += '<path d="' + d + " L" + X(n - 1) + " " + (H - pb) + " L" + pl + " " + (H - pb) + ' Z" fill="' + s.color + '" fill-opacity=".09"/>';
      g += '<path class="ln" data-i="' + si + '" d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.grosor || 2) + '" stroke-linejoin="round"' + (s.punteada ? ' stroke-dasharray="5 5"' : "") + "/>";
      g += '<circle class="punto" data-i="' + si + '" r="4" fill="' + s.color + '" stroke="#fff" stroke-width="2"/>';
    });
    g += '<path class="cruz" d=""/></svg><div class="tip"></div>';
    cont.classList.add("graf"); cont.innerHTML = g;
    if (op.series.length > 1 || op.leyenda) cont.insertAdjacentHTML("beforeend", '<div class="ley">' + op.series.map(function(s){ return '<span style="--c:' + s.color + '">' + AG.h(s.nombre) + "</span>"; }).join("") + "</div>");
    // dibujado de entrada
    [].forEach.call(cont.querySelectorAll(".ln"), function(p){ var L = p.getTotalLength ? p.getTotalLength() : 0; if (!L) return; p.style.strokeDasharray = p.getAttribute("stroke-dasharray") ? "" : L; if (!p.getAttribute("stroke-dasharray")){ p.style.strokeDashoffset = L; p.getBoundingClientRect(); p.style.transition = "stroke-dashoffset 1.1s cubic-bezier(.2,.7,.1,1)"; p.style.strokeDashoffset = 0; } });
    var svg = cont.querySelector("svg"), tip = cont.querySelector(".tip"), cruz = cont.querySelector(".cruz"), pts = cont.querySelectorAll(".punto");
    function mover(ev){
      var r = svg.getBoundingClientRect(), cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
      var i = Math.round((cx / r.width * W - pl) / (W - pl - pr) * (n - 1)); i = Math.max(0, Math.min(n - 1, i));
      cruz.setAttribute("d", "M" + X(i) + " " + pt + "V" + (H - pb));
      var html = "<b>" + (op.ejeX === "fecha" ? AG.fecha(op.series[0].datos[i].t, { weekday: "short" }) : AG.hora(op.series[0].datos[i].t)) + "</b>";
      op.series.forEach(function(s, si){ var v = s.datos[i].v; pts[si].setAttribute("cx", X(i)); pts[si].setAttribute("cy", Y(v)); html += "<br>" + AG.h(s.nombre) + ": " + AG.fmt(v, s.dec != null ? s.dec : (op.dec || 0)) + " " + (s.unidad || op.unidad || ""); });
      tip.innerHTML = html; tip.style.left = (X(i) / W * r.width) + "px"; tip.style.top = (Y(op.series[0].datos[i].v) / H * r.height) + "px";
      cont.classList.add("hover");
    }
    svg.addEventListener("mousemove", mover); svg.addEventListener("touchmove", mover, { passive: true });
    svg.addEventListener("mouseleave", function(){ cont.classList.remove("hover"); });
  };

  // Mini gráfica sin ejes
  AG.chispa = function(datos, color, w, h){
    w = w || 120; h = h || 32; var v = datos.map(function(p){ return p.v != null ? p.v : p; });
    var mn = Math.min.apply(0, v), mx = Math.max.apply(0, v); if (mx === mn) mx = mn + 1;
    var d = v.map(function(y, i){ return (i ? "L" : "M") + (i / (v.length - 1) * w).toFixed(1) + " " + (2 + (1 - (y - mn) / (mx - mn)) * (h - 4)).toFixed(1); }).join(" ");
    return '<svg viewBox="0 0 ' + w + " " + h + '" style="width:100%;height:' + h + 'px;display:block" preserveAspectRatio="none"><path d="' + d + '" fill="none" stroke="' + (color || "#5f7f2b") + '" stroke-width="1.6"/></svg>';
  };

  // Barras verticales simples. datos: [{ etiqueta, v, color }]
  AG.barras = function(cont, datos, op){
    op = op || {}; var H = op.alto || 160, mx = op.max || Math.max.apply(0, datos.map(function(d){ return d.v; })) || 1;
    cont.innerHTML = '<div style="display:flex;align-items:flex-end;gap:8px;height:' + H + 'px">' + datos.map(function(d){
      return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end"><span style="font:400 10.5px var(--mono);color:var(--suave)">' + AG.fmt(d.v, op.dec || 0) + (op.unidad || "") + '</span><i style="display:block;width:100%;max-width:38px;border-radius:6px 6px 2px 2px;background:' + (d.color || "var(--helecho)") + ';height:' + Math.max(2, d.v / mx * (H - 40)) + 'px;transition:height .8s"></i><span class="tag" style="font-size:9.5px">' + AG.h(d.etiqueta) + "</span></div>";
    }).join("") + "</div>";
  };

  // Mapa de Costa Rica con los robots. onElegir(robot)
  AG.mapa = function(cont, robots, op){
    op = op || {};
    var g = '<div class="mapa"><svg viewBox="0 0 300 210"><path d="' + AG.MAPA_CR + '" fill="#e3ddcc" stroke="rgb(23 32 15/.25)" stroke-width="1" stroke-linejoin="round"/>';
    robots.forEach(function(r){
      var izq = r.id === "AS02";
      g += '<g class="pt' + (op.sel === r.id ? " sel" : "") + '" data-id="' + r.id + '"><circle class="o" cx="' + r.x + '" cy="' + r.y + '" r="6"/><circle cx="' + r.x + '" cy="' + r.y + '" r="5" fill="' + (r.estado === "activo" ? "#5f7f2b" : "#b5512d") + '"/><text x="' + (izq ? r.x - 9 : r.x + 9) + '" y="' + (r.y + 3) + '" text-anchor="' + (izq ? "end" : "start") + '" font-family="JetBrains Mono,monospace" font-size="8" fill="rgb(23 32 15/.7)">' + r.id + "</text></g>";
    });
    g += '<text x="14" y="202" font-family="JetBrains Mono,monospace" font-size="7.5" letter-spacing="1.2" fill="rgb(23 32 15/.45)">COSTA RICA</text></svg></div>';
    cont.innerHTML = g;
    [].forEach.call(cont.querySelectorAll(".pt"), function(p){ p.addEventListener("click", function(){
      [].forEach.call(cont.querySelectorAll(".pt"), function(x){ x.classList.toggle("sel", x === p); });
      if (op.onElegir) op.onElegir(AG.robot(p.dataset.id));
    }); });
  };

  // ---------- Rutas ----------
  var limpiar = null;
  function pintarMenu(actual){
    var html = AG.orden.map(function(id){ var v = AG.vistas[id], c = v.cuenta ? v.cuenta() : 0;
      return '<a class="navl' + (id === actual ? " on" : "") + '" href="#/' + id + '">' + AG.icono(v.icono || id) + "<span>" + AG.h(v.titulo) + "</span>" + (c ? '<span class="cnt">' + c + "</span>" : "") + "</a>"; }).join("");
    document.getElementById("navL").innerHTML = html; document.getElementById("navM").innerHTML = html;
  }
  function ruta(){
    var partes = (location.hash.replace(/^#\/?/, "") || "inicio").split("/"), id = partes[0], v = AG.vistas[id];
    if (!v){ id = "inicio"; v = AG.vistas.inicio; partes = ["inicio"]; }
    if (!v) return;
    if (limpiar){ try { limpiar(); } catch (e){} limpiar = null; }
    timers.forEach(clearInterval); timers = [];
    var params = partes.slice(1);
    pintarMenu(id);
    var cab = v.cabecera ? v.cabecera(params) : {};
    document.getElementById("cabTag").textContent = cab.tag || v.tag || "Panel";
    document.getElementById("cabTit").innerHTML = cab.titulo || AG.h(v.titulo);
    document.getElementById("cabSub").textContent = cab.sub || v.sub || "";
    var acc = document.getElementById("cabAcc"); acc.innerHTML = "";
    if (v.acciones) v.acciones(acc, params);
    var el = document.getElementById("vista"); el.innerHTML = ""; el.style.animation = "none"; el.offsetHeight; el.style.animation = "";
    document.title = (cab.tituloPlano || v.titulo) + " · Agrótico Smart";
    try { limpiar = v.render(el, params) || null; }
    catch (e){ el.innerHTML = '<div class="aviso">No se pudo mostrar esta vista: ' + AG.h(e.message) + "</div>"; if (window.console) console.error(e); }
    window.scrollTo(0, 0);
  }
  AG.arrancar = function(){ window.addEventListener("hashchange", ruta); ruta(); };
})();
