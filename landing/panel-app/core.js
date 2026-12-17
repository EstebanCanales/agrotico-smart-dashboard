// Núcleo del panel: rutas, menú y piezas de interfaz que usan todas las vistas.
(function(){
  var AG = window.AG = window.AG || {};
  var NS = "http://www.w3.org/2000/svg";
  var gradN = 0;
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
  AG.contar = function(el, fin, dec, dur){ dur = dur || 1100; var t0 = performance.now(); (function paso(t){ var k = Math.max(0, Math.min(1, (t - t0) / dur)); k = 1 - Math.pow(1 - k, 3); el.textContent = AG.fmt(fin * k, dec || 0); if (k < 1) requestAnimationFrame(paso); })(t0); };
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
    mas: '<path d="M12 5v14M5 12h14"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>'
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
      if (s.area){ var gid = "agGr" + (++gradN);
        g += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + s.color + '" stop-opacity="' + (si ? ".16" : ".30") + '"/><stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient></defs>';
        g += '<path class="area" d="' + d + " L" + X(n - 1) + " " + (H - pb) + " L" + pl + " " + (H - pb) + ' Z" fill="url(#' + gid + ')"/>'; }
      g += '<path class="ln" data-i="' + si + '" d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.grosor || 2.2) + '" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"' + (s.punteada ? ' stroke-dasharray="5 5"' : "") + "/>";
      g += '<circle class="punto" data-i="' + si + '" r="4.5" fill="' + s.color + '" stroke="#fff" stroke-width="2.2"/>';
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

  // Mini gráfica sin ejes. area: true agrega un relleno degradado bajo la línea
  AG.chispa = function(datos, color, w, h, area){
    w = w || 120; h = h || 32; color = color || "#5f7f2b"; var v = datos.map(function(p){ return p.v != null ? p.v : p; });
    var mn = Math.min.apply(0, v), mx = Math.max.apply(0, v); if (mx === mn) mx = mn + 1;
    var pts = v.map(function(y, i){ return [(i / (v.length - 1) * w).toFixed(1), (3 + (1 - (y - mn) / (mx - mn)) * (h - 6)).toFixed(1)]; });
    var d = pts.map(function(p, i){ return (i ? "L" : "M") + p[0] + " " + p[1]; }).join(" ");
    var g = '<svg viewBox="0 0 ' + w + " " + h + '" style="width:100%;height:' + h + 'px;display:block;overflow:visible" preserveAspectRatio="none" aria-hidden="true">';
    if (area){ var id = "agCh" + (++gradN);
      g += '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".28"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs><path d="' + d + " L" + w + " " + h + " L0 " + h + ' Z" fill="url(#' + id + ')"/>'; }
    return g + '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  };

  // Medidor radial (anillo de 270°). AG.medidor(valor, { min, max, color, unidad, etiqueta, dec, tam, grosor, rango: [a, b] })
  function arco(R, k0, k1){
    k1 = Math.min(k1, .9999); if (k1 <= k0) return "";
    var a0 = (135 + 270 * k0) * Math.PI / 180, a1 = (135 + 270 * k1) * Math.PI / 180;
    var p = function(a){ return (50 + R * Math.cos(a)).toFixed(2) + " " + (50 + R * Math.sin(a)).toFixed(2); };
    return "M" + p(a0) + " A" + R + " " + R + " 0 " + ((k1 - k0) * 270 > 180 ? 1 : 0) + " 1 " + p(a1);
  }
  AG.medidor = function(v, op){
    op = op || {}; var mn = op.min || 0, mx = op.max == null ? 100 : op.max, k = Math.max(0, Math.min(1, (v - mn) / (mx - mn)));
    var R = 40, col = op.color || "#5f7f2b", gr = op.grosor || 8;
    var g = '<div class="medidor"' + (op.tam ? ' style="width:' + op.tam + 'px"' : "") + '><svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path class="pista" d="' + arco(R, 0, 1) + '" fill="none" stroke="rgb(23 32 15/.08)" stroke-width="' + gr + '" stroke-linecap="round"/>';
    if (op.rango){ var a = (op.rango[0] - mn) / (mx - mn), b = (op.rango[1] - mn) / (mx - mn);
      g += '<path d="' + arco(R + gr / 2 + 3.5, Math.max(0, a), Math.min(1, b)) + '" fill="none" stroke="#5f7f2b" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>'; }
    if (k > 0) g += '<path class="arco" d="' + arco(R, 0, Math.max(k, .02)) + '" fill="none" stroke="' + col + '" stroke-width="' + gr + '" stroke-linecap="round"/>';
    g += '</svg><div class="cen"><b>' + AG.fmt(v, op.dec || 0) + (op.unidad ? "<small>" + AG.h(op.unidad) + "</small>" : "") + "</b>" + (op.etiqueta ? "<span>" + AG.h(op.etiqueta) + "</span>" : "") + "</div></div>";
    return g;
  };

  // Barras verticales simples. datos: [{ etiqueta, v, color }]
  AG.barras = function(cont, datos, op){
    op = op || {}; var H = op.alto || 160, mx = op.max || Math.max.apply(0, datos.map(function(d){ return d.v; })) || 1;
    cont.innerHTML = '<div style="display:flex;align-items:flex-end;gap:8px;height:' + H + 'px">' + datos.map(function(d){
      return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end"><span style="font:400 10.5px var(--mono);color:var(--suave)">' + AG.fmt(d.v, op.dec || 0) + (op.unidad || "") + '</span><i style="display:block;width:100%;max-width:38px;border-radius:6px 6px 2px 2px;background:' + (d.color || "var(--helecho)") + ';height:' + Math.max(2, d.v / mx * (H - 40)) + 'px;transition:height .8s"></i><span class="tag" style="font-size:9.5px">' + AG.h(d.etiqueta) + "</span></div>";
    }).join("") + "</div>";
  };

  // Mapa de Costa Rica con los robots: parcelas suaves y pines vivos. onElegir(robot)
  AG.colorEstado = function(e){ return e === "activo" ? "#5f7f2b" : e === "mantenimiento" ? "#5b7f95" : "rgb(23 32 15/.42)"; };
  AG.mapa = function(cont, robots, op){
    op = op || {};
    var vb = op.vista || "40 8 220 186", id = "agMp" + (++gradN), k = +vb.split(" ")[2] / 220, f = function(n){ return +(n * k).toFixed(2); };
    var g = '<div class="mapa"><svg viewBox="' + vb + '" role="img" aria-label="Mapa de Costa Rica con ' + robots.length + ' robots">' +
      '<defs><pattern id="' + id + 'p" width="' + f(4) + '" height="' + f(4) + '" patternUnits="userSpaceOnUse"><circle cx="' + f(1) + '" cy="' + f(1) + '" r="' + f(.45) + '" fill="rgb(23 32 15/.16)"/></pattern>' +
      '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#5f7f2b" stop-opacity=".42"/><stop offset=".7" stop-color="#5f7f2b" stop-opacity=".16"/><stop offset="1" stop-color="#5f7f2b" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + id + 'c"><stop offset="0" stop-color="#5b7f95" stop-opacity=".38"/><stop offset="1" stop-color="#5b7f95" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="' + AG.MAPA_CR + '" fill="#fbf9f3" stroke="rgb(23 32 15/.26)" stroke-width="' + f(.8) + '" stroke-linejoin="round"/>' +
      '<path d="' + AG.MAPA_CR + '" fill="url(#' + id + 'p)"/>';
    // parcelas: manchas suaves y un lote alrededor de cada robot
    robots.forEach(function(r, i){
      var e = r.estado === "activo" ? "g" : "c", rot = (i * 47) % 180, hex = e === "g" ? "#5f7f2b" : "#5b7f95", q = Math.max(k, .6);
      g += '<g class="parcela" transform="rotate(' + rot + " " + r.x + " " + r.y + ')"><ellipse cx="' + r.x + '" cy="' + r.y + '" rx="' + (16 * q).toFixed(1) + '" ry="' + (10 * q).toFixed(1) + '" fill="url(#' + id + e + ')"/>' +
        '<path d="M' + (r.x - 9 * q).toFixed(1) + " " + (r.y - 3 * q).toFixed(1) + "l" + [7, -4, 9, 3, 1, 7, -8, 4, -8, -3].map(function(n, j){ return (n * q).toFixed(1) + (j % 2 ? " " : " "); }).join("") + 'z" fill="' + hex + '" fill-opacity=".18" stroke="' + hex + '" stroke-opacity=".45" stroke-width="' + f(.5) + '" stroke-dasharray="' + f(1.5) + " " + f(1) + '" stroke-linejoin="round"/></g>';
    });
    robots.forEach(function(r){
      var izq = r.id === "AS02", col = AG.colorEstado(r.estado), w = f(r.id.length * 4.6 + 9), hh = f(11);
      var lx = izq ? r.x - f(8) - w : r.x + f(8);
      g += '<g class="pt' + (r.estado === "activo" ? " vivo" : "") + (op.sel === r.id ? " sel" : "") + '" data-id="' + r.id + '" tabindex="0" role="button" aria-label="' + AG.h(r.nombre) + ", " + AG.h(r.estado) + '">' +
        '<circle class="o" cx="' + r.x + '" cy="' + r.y + '" r="' + f(5) + '" style="stroke:' + col + ';stroke-width:' + f(1.2) + '"/>' +
        '<circle cx="' + r.x + '" cy="' + r.y + '" r="' + f(5.6) + '" fill="#fff"/><circle class="nucleo" cx="' + r.x + '" cy="' + r.y + '" r="' + f(3.6) + '" fill="' + col + '" style="stroke-width:' + f(1.2) + '"/>' +
        '<g class="eti"><rect x="' + lx.toFixed(2) + '" y="' + (r.y - hh / 2).toFixed(2) + '" width="' + w + '" height="' + hh + '" rx="' + (hh / 2) + '" fill="#fff" stroke="rgb(23 32 15/.14)" stroke-width="' + f(.6) + '"/><text x="' + (lx + w / 2).toFixed(2) + '" y="' + (r.y + f(2.3)).toFixed(2) + '" text-anchor="middle" font-family="Inter Tight,system-ui,sans-serif" font-weight="600" font-size="' + f(6.4) + '" fill="#17200f">' + r.id + "</text></g></g>";
    });
    if (!op.vista) g += '<text x="58" y="186" font-family="Inter Tight,system-ui,sans-serif" font-weight="600" font-size="6.5" letter-spacing="1.4" fill="rgb(23 32 15/.42)">COSTA RICA</text>' +
      '<text x="212" y="40" font-family="Inter Tight,system-ui,sans-serif" font-size="5.5" letter-spacing="1" fill="rgb(23 32 15/.35)">MAR CARIBE</text>' +
      '<text x="60" y="140" font-family="Inter Tight,system-ui,sans-serif" font-size="5.5" letter-spacing="1" fill="rgb(23 32 15/.35)">OCÉANO PACÍFICO</text>';
    g += "</svg></div>";
    cont.innerHTML = g;
    function elegir(p){
      [].forEach.call(cont.querySelectorAll(".pt"), function(x){ x.classList.toggle("sel", x === p); });
      if (op.onElegir) op.onElegir(AG.robot(p.dataset.id));
    }
    [].forEach.call(cont.querySelectorAll(".pt"), function(p){
      p.addEventListener("click", function(){ elegir(p); });
      p.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " "){ e.preventDefault(); elegir(p); } });
    });
  };

  // ---------- Rutas ----------
  var limpiar = null;
  var FUERA_MENU = { ajustes: 1 }; // Configuración vive al pie de la barra lateral
  function pintarMenu(actual){
    var html = AG.orden.filter(function(id){ return !FUERA_MENU[id]; }).map(function(id){ var v = AG.vistas[id], c = v.cuenta ? v.cuenta() : 0;
      return '<a class="navl' + (id === actual ? " on" : "") + '" href="#/' + id + '"' + (id === actual ? ' aria-current="page"' : "") + ">" + AG.icono(v.icono || id) + "<span>" + AG.h(v.titulo) + "</span>" + (c ? '<span class="cnt">' + c + "</span>" : "") + "</a>"; }).join("");
    var nl = document.getElementById("navL"); if (nl) nl.innerHTML = html;
    var nm = document.getElementById("navM"); if (nm) nm.innerHTML = html;
    var aj = document.getElementById("navAjustes"); if (aj){ aj.classList.toggle("on", actual === "ajustes"); if (actual === "ajustes") aj.setAttribute("aria-current", "page"); else aj.removeAttribute("aria-current"); }
    var u = AG.usuario || {};
    var set = function(idEl, t){ var n = document.getElementById(idEl); if (n && t != null) n.textContent = t; };
    set("cuentaIni", u.iniciales); set("cuentaNom", u.nombre); set("cuentaFinca", u.finca ? "Finca " + u.finca : "");
    var mg = document.getElementById("migas"), v = AG.vistas[actual];
    if (mg && v) mg.innerHTML = "<span>Finca " + AG.h(u.finca || "") + '</span><i aria-hidden="true"></i><b>' + AG.h(v.titulo) + "</b>";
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
    var marco = document.querySelector(".marco");
    if (marco){
      marco.scrollTop = 0;
      // el marco es el que se desplaza en escritorio: que reciba las teclas (flechas, Espacio, Fin)
      if (!marco.hasAttribute("tabindex")) marco.setAttribute("tabindex", "-1");
      var act = document.activeElement;
      if (!act || act === document.body || !marco.contains(act) && !document.getElementById("lateral").contains(act)) { try { marco.focus({ preventScroll: true }); } catch (e) {} }
    }
  }
  AG.arrancar = function(){ window.addEventListener("hashchange", ruta); ruta(); };
})();
