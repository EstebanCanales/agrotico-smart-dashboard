// Vista "robots": lista con filtros, orden y modal para vincular; detalle con estado, métricas en vivo,
// historial comparable y exportable, ficha editable y registro de eventos.
(function(){
  const AG = window.AG;
  const NS = "http://www.w3.org/2000/svg";
  const RANGOS = { "24h": { nombre: "24 h", horas: 24, paso: 30 }, "7d": { nombre: "7 días", horas: 168, paso: 180 }, "30d": { nombre: "30 días", horas: 720, paso: 720 } };
  const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const SENAL = ["Sin señal", "Débil", "Regular", "Buena", "Excelente"];
  const ORDEN = { nombre: "Nombre", bateria: "Batería, menor primero", ultima: "Última lectura" };
  // Sensores que se vigilan en el registro de eventos (los de luz cambian con el día y harían ruido)
  const VIGILADOS = ["temp", "hum", "suelo", "co2", "tsuelo", "viento"];
  // Mantenimientos de ejemplo por robot (días atrás)
  const MANT = {
    AS01: [{ dias: 9, txt: "Limpieza del panel solar" }, { dias: 34, txt: "Calibración del sensor de suelo" }],
    AS02: [{ dias: 15, txt: "Cambio del filtro del sensor de CO2" }, { dias: 41, txt: "Revisión de la estación de viento y lluvia" }],
    AS03: [{ dias: 3, txt: "Pasó a mantenimiento por batería baja" }, { dias: 22, txt: "Reemplazo del cable del sensor de suelo" }]
  };
  const lista = { filtro: "todos", texto: "", modo: "tarjetas", orden: "nombre" };
  const detalle = { k: "temp", rango: "24h", comparar: false };
  let refrescarLista = null, modalAbierto = null;

  function color(n, def){ try { return getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim() || def; } catch (e){ return def; } }
  const C = function(){ return { helecho: color("helecho", "#5f7f2b"), teja: color("teja", "#b5512d"), musgo: color("musgo", "#24391a"), cielo: color("cielo", "#5b7f95") }; };

  // Igual que en inicio.js: mueve un poco los valores de un robot activo
  AG.moverAhora = AG.moverAhora || function(r){
    if (!r || r.estado !== "activo" || !r.ahora) return false;
    if (!r._base) r._base = Object.assign({}, r.ahora);
    AG.sensores.forEach(function(s){
      const rango = s.max - s.min, b = r._base[s.k];
      if (b == null) return;
      let v = r.ahora[s.k] + (Math.random() - .5) * rango * .008;
      v = Math.max(b - rango * .025, Math.min(b + rango * .025, v));
      v = Math.max(s.min, Math.min(s.max, v));
      r.ahora[s.k] = +v.toFixed(s.dec);
    });
    r.lecturas += 1; r._ultima = Date.now();
    return true;
  };

  const corto = function(r){ return r.nombre.split(" · ")[1] || r.nombre; };
  const enRango = function(s, v){ return v >= s.optimo[0] && v <= s.optimo[1]; };
  const unidad = function(s){ return s.unidad || "índice"; };
  const minus = function(t){ return t.charAt(0).toLowerCase() + t.slice(1); };
  const ICO_CSV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/></svg>';
  function senalSvg(n){
    let g = '<svg class="v-robots-senal" viewBox="0 0 19 12" aria-hidden="true">';
    for (let i = 0; i < 4; i++){ const h = 3 + i * 3; g += '<rect x="' + i * 5 + '" y="' + (12 - h) + '" width="3.4" height="' + h + '" rx="1"' + (i < n ? ' class="on"' : "") + "/>"; }
    return g + "</svg>";
  }
  // Segundos desde la última lectura (para mostrar y para ordenar)
  function segUltima(r){
    if (!r.lecturas) return Infinity;
    if (r.estado === "mantenimiento") return 3 * 86400;
    if (r.estado !== "activo") return 2 * 86400;
    return r._ultima ? Math.max(1, Math.round((Date.now() - r._ultima) / 1000)) : 70;
  }
  function ultima(r){
    const s = segUltima(r);
    if (s === Infinity) return "Sin lecturas";
    if (s >= 86400) return "Hace " + Math.round(s / 86400) + " días";
    return s < 60 ? "Hace " + s + " s" : "Hace " + Math.round(s / 60) + " min";
  }
  function bateria(r, conTexto){
    const bajo = r.bateria < 20;
    return (conTexto ? '<span class="v-robots-batn' + (bajo ? " baja" : "") + '">' + r.bateria + " %</span>" : "") +
      '<span class="barra" role="img" aria-label="Batería ' + r.bateria + ' %"><i style="width:' + r.bateria + "%" + (bajo ? ";background:var(--teja)" : "") + '"></i></span>';
  }
  function sensoresOk(r){ return r.lecturas ? AG.sensores.filter(function(s){ return enRango(s, r.ahora[s.k]); }).length : null; }
  function animarNum(el, desde, hasta, dec, dur){
    if (!el) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches){ el.textContent = AG.fmt(hasta, dec); return; }
    dur = dur || 600; const t0 = performance.now();
    (function paso(t){ let k = Math.max(0, Math.min(1, (t - t0) / dur)); k = 1 - Math.pow(1 - k, 3); el.textContent = AG.fmt(desde + (hasta - desde) * k, dec); if (k < 1) requestAnimationFrame(paso); })(t0);
  }
  function subLista(){ const a = AG.robots.filter(function(r){ return r.estado === "activo"; }).length; return AG.robots.length + " robots vinculados · " + a + " transmitiendo ahora"; }
  function refrescarMenu(){
    [].forEach.call(document.querySelectorAll('.navl[href="#/robots"]'), function(a){
      let c = a.querySelector(".cnt"); if (!c){ c = document.createElement("span"); c.className = "cnt"; a.appendChild(c); }
      c.textContent = AG.robots.length;
    });
  }
  function evento(r, txt, tipo){ (r._eventos = r._eventos || []).push({ t: new Date(), txt: txt, tipo: tipo || "equipo" }); }

  AG.registrar("robots", {
    titulo: "Robots", icono: "robots", tag: "Equipos en campo",
    cuenta: function(){ return AG.robots.length; },
    cabecera: function(p){
      if (!p[0]) return { tag: "Equipos en campo", titulo: "Robots", sub: subLista() };
      const r = AG.robot(p[0]);
      if (!r) return { tag: "Robots", titulo: "Robot no encontrado", sub: "Revisá el identificador o volvé a la lista." };
      return { tag: "Robots / " + r.id, titulo: AG.h(corto(r)) + " <em>" + AG.h(r.id) + "</em>", sub: r.lugar + " · " + r.cultivo + (r.altitud ? " · " + AG.fmt(r.altitud) + " m s. n. m." : ""), tituloPlano: r.nombre };
    },
    acciones: function(cont, p){
      if (!p[0]){
        cont.innerHTML = '<button type="button" class="btn prim v-robots-acc">' + AG.icono("mas") + "Vincular robot</button>";
        const b = cont.querySelector("button");
        b.addEventListener("click", function(){ abrirModal(b); });
        return;
      }
      const r = AG.robot(p[0]);
      cont.innerHTML = '<a class="btn v-robots-acc" href="#/robots"><span aria-hidden="true">←</span> Todos los robots</a>' +
        (r && r.lecturas ? '<a class="btn lima v-robots-acc" href="#/asistente/' + AG.h(r.id) + '">' + AG.icono("asistente") + "Análisis con IA</a>" : "");
    },
    render: function(el, p){ return p[0] ? renderDetalle(el, p[0]) : renderLista(el); }
  });

  // =====================================================================
  // Lista
  // =====================================================================
  function renderLista(el){
    const estados = ["todos", "activo", "mantenimiento", "inactivo"];
    const nombres = { todos: "Todos", activo: "Activos", mantenimiento: "En mantenimiento", inactivo: "Inactivos" };
    el.innerHTML = '<div class="v-robots">' +
      '<div class="v-robots-atn" style="--i:0"></div>' +
      '<section class="v-robots-resumen" aria-label="Resumen de la flota" style="--i:0"></section>' +
      '<div class="v-robots-barra" style="--i:1">' +
        '<label class="v-robots-buscar"><span class="v-robots-sr">Buscar robot</span>' +
          '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
          '<input class="input" type="search" placeholder="Buscar por nombre, lugar o cultivo" value="' + AG.h(lista.texto) + '"></label>' +
        '<div class="chips v-robots-filtros" role="group" aria-label="Filtrar por estado"></div>' +
        '<div class="v-robots-der">' +
          '<label class="v-robots-orden"><span class="tag">Ordenar</span><select class="input v-robots-sel">' +
            Object.keys(ORDEN).map(function(k){ return '<option value="' + k + '"' + (lista.orden === k ? " selected" : "") + ">" + ORDEN[k] + "</option>"; }).join("") + "</select></label>" +
          '<div class="chips v-robots-modo" role="group" aria-label="Modo de vista">' +
            '<button type="button" class="chip" data-modo="tarjetas">Tarjetas</button><button type="button" class="chip" data-modo="tabla">Tabla</button></div>' +
        "</div>" +
      "</div>" +
      '<p class="v-robots-res tag" aria-live="polite" style="--i:2"></p>' +
      '<div class="v-robots-cont" style="--i:2"></div></div>';
    const $ = function(s){ return el.querySelector(s); };
    const filtros = $(".v-robots-filtros"), cont = $(".v-robots-cont"), input = $(".v-robots-buscar input"), selOrden = $(".v-robots-orden select");
    let tEsq = null;

    function visibles(){
      const q = lista.texto.trim().toLowerCase();
      const rs = AG.robots.filter(function(r){
        if (lista.filtro !== "todos" && r.estado !== lista.filtro) return false;
        return !q || [r.id, r.nombre, r.lugar, r.cultivo, r.uuid].join(" ").toLowerCase().indexOf(q) >= 0;
      });
      if (lista.orden === "bateria") rs.sort(function(a, b){ return a.bateria - b.bateria || a.id.localeCompare(b.id); });
      else if (lista.orden === "ultima") rs.sort(function(a, b){ return segUltima(a) - segUltima(b) || a.id.localeCompare(b.id); });
      else rs.sort(function(a, b){ return a.id.localeCompare(b.id); });
      return rs;
    }
    function pintarAtencion(){
      const bajos = AG.robots.filter(function(r){ return r.bateria < 20; });
      $(".v-robots-atn").innerHTML = bajos.map(function(r){
        return '<div class="aviso v-robots-aviso">' + AG.icono("alerta") + "<div><b>" + AG.h(r.id) + " tiene " + r.bateria + " % de batería.</b> Revisá el panel solar o cambiá la batería antes de que deje de medir. " +
          '<a href="#/robots/' + AG.h(r.id) + '">Ver ' + AG.h(r.id) + "</a></div></div>";
      }).join("");
    }
    function pintarResumen(){
      const c = C(), n = AG.robots.length || 1;
      const cuenta = function(e){ return AG.robots.filter(function(r){ return r.estado === e; }).length; };
      const act = cuenta("activo"), man = cuenta("mantenimiento"), ina = cuenta("inactivo");
      const bat = AG.robots.reduce(function(x, r){ return x + r.bateria; }, 0) / n;
      const lec = AG.robots.reduce(function(x, r){ return x + (r.lecturas || 0); }, 0);
      const conDatos = AG.robots.filter(function(r){ return r.lecturas; });
      const sOk = conDatos.reduce(function(x, r){ return x + sensoresOk(r); }, 0), sTot = conDatos.length * AG.sensores.length || 1;
      $(".v-robots-resumen").innerHTML =
        '<div class="v-robots-rs"><span class="tag">Estado de la flota</span><div class="v-robots-rsbar" aria-hidden="true"><i class="a" style="flex:' + act + '"></i><i class="m" style="flex:' + man + '"></i><i class="n" style="flex:' + ina + '"></i></div>' +
          '<p class="v-robots-rsley"><span class="a"><b>' + act + "</b> activos</span><span class=\"m\"><b>" + man + "</b> en mantenimiento</span><span class=\"n\"><b>" + ina + "</b> inactivos</span></p></div>" +
        '<div class="v-robots-rs v-robots-rsg">' + AG.medidor(bat, { color: bat < 30 ? c.teja : c.helecho, unidad: "%", tam: 64, grosor: 10 }) + '<span><span class="tag">Batería promedio</span><b>' + AG.fmt(bat) + " %</b><small>" + AG.robots.filter(function(r){ return r.bateria < 20; }).length + " con batería baja</small></span></div>" +
        '<div class="v-robots-rs v-robots-rsg">' + AG.medidor(sOk / sTot * 100, { color: c.helecho, unidad: "%", tam: 64, grosor: 10 }) + '<span><span class="tag">Sensores en rango</span><b>' + sOk + " de " + sTot + "</b><small>En los robots con lecturas</small></span></div>" +
        '<div class="v-robots-rs v-robots-rsg"><span class="v-robots-rsico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg></span><span><span class="tag">Lecturas totales</span><b>' + AG.fmt(lec) + "</b><small>Desde la instalación</small></span></div>";
    }
    function pintarFiltros(){
      filtros.innerHTML = estados.map(function(e){
        const n = e === "todos" ? AG.robots.length : AG.robots.filter(function(r){ return r.estado === e; }).length;
        return '<button type="button" class="chip' + (lista.filtro === e ? " on" : "") + '" data-f="' + e + '" aria-pressed="' + (lista.filtro === e) + '">' + nombres[e] + ' <span class="v-robots-n">' + n + "</span></button>";
      }).join("");
      [].forEach.call(el.querySelectorAll(".v-robots-modo .chip"), function(c){ const on = c.dataset.modo === lista.modo; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
      selOrden.value = lista.orden;
    }
    function puntos(r){
      const n = sensoresOk(r);
      if (n == null) return '<p class="v-robots-sens vacio-s">Sin lecturas todavía</p>';
      return '<p class="v-robots-sens"><span class="v-robots-ticks" aria-hidden="true">' + AG.sensores.map(function(s){ return '<i' + (enRango(s, r.ahora[s.k]) ? "" : ' class="fuera"') + "></i>"; }).join("") + "</span>" +
        '<span><b class="' + (n === AG.sensores.length ? "sube" : "") + '">' + n + " de " + AG.sensores.length + "</b> sensores en rango</span></p>";
    }
    function tarjeta(r){
      const c = C(), bajo = r.bateria < 20, n = sensoresOk(r);
      const chis = r.lecturas ? AG.chispa(AG.serie(r.id, "temp", 24, 60), r.estado === "activo" ? c.helecho : c.cielo, 260, 46, true) : "";
      return '<a class="caja v-robots-card t-' + r.estado + '" href="#/robots/' + AG.h(r.id) + '" data-id="' + AG.h(r.id) + '">' +
        '<div class="v-robots-ctop"><div class="v-robots-ctxt">' +
          '<div class="v-robots-ccab"><span class="v-robots-id">' + AG.h(r.id) + '</span><span class="est ' + r.estado + '">' + AG.h(r.estado) + "</span></div>" +
          "<h3>" + AG.h(corto(r)) + "</h3>" +
          '<p class="v-robots-lugar">' + AG.h(r.lugar) + (r.altitud ? " · " + AG.fmt(r.altitud) + " m" : "") + "</p></div>" +
          '<div class="v-robots-cbat" title="Batería ' + r.bateria + ' %">' + AG.medidor(r.bateria, { color: bajo ? c.teja : r.estado === "activo" ? c.helecho : c.cielo, unidad: "%", grosor: 9 }) + '<span class="tag">Batería</span></div>' +
        "</div>" +
        puntos(r) +
        '<dl class="v-robots-datos"><div><dt>Cultivo</dt><dd>' + AG.h(r.cultivo) + "</dd></div>" +
          '<div><dt>Señal</dt><dd title="' + SENAL[r.senal] + '">' + senalSvg(r.senal) + '<span class="v-robots-sr">' + SENAL[r.senal] + "</span></dd></div>" +
          '<div><dt>Última lectura</dt><dd class="v-robots-ult" data-id="' + AG.h(r.id) + '">' + ultima(r) + "</dd></div></dl>" +
        (chis ? '<div class="v-robots-cchis"><span class="v-robots-cchl"><span>Temperatura · 24 h</span><b>' + AG.fmt(r.ahora.temp, 1) + " °C</b></span>" + chis + "</div>" :
          '<div class="v-robots-cchis vacia"><span class="v-robots-cchl"><span>Sin lecturas todavía</span></span></div>') +
        '<span class="v-robots-ir" aria-hidden="true">→</span></a>';
    }
    function th(txt, k){
      if (!k) return "<th>" + txt + "</th>";
      const on = lista.orden === k;
      return '<th aria-sort="' + (on ? "ascending" : "none") + '"><button type="button" class="v-robots-th' + (on ? " on" : "") + '" data-orden="' + k + '">' + txt + '<span aria-hidden="true">' + (on ? "↓" : "↕") + "</span></button></th>";
    }
    function tabla(rs){
      return '<div class="caja v-robots-tabla scroll-x"><table class="tabla"><thead><tr>' + th("Robot", "nombre") + th("Estado") + th("Lugar") + th("Cultivo") + th("Sensores en rango") + th("Batería", "bateria") + th("Señal") + th("Última lectura", "ultima") + "</tr></thead><tbody>" +
        rs.map(function(r){
          const n = sensoresOk(r);
          return '<tr class="clic" tabindex="0" data-id="' + AG.h(r.id) + '" aria-label="Abrir ' + AG.h(r.nombre) + '"><td><span class="v-robots-id">' + AG.h(r.id) + "</span><br><b>" + AG.h(corto(r)) + "</b></td>" +
            '<td><span class="est ' + r.estado + '">' + AG.h(r.estado) + "</span></td><td>" + AG.h(r.lugar) + "</td><td>" + AG.h(r.cultivo) + "</td>" +
            '<td class="v-robots-num">' + (n == null ? "—" : '<span class="' + (n === AG.sensores.length ? "sube" : "") + '">' + n + "</span> de " + AG.sensores.length) + "</td>" +
            '<td class="v-robots-tbat">' + bateria(r, true) + "</td><td>" + senalSvg(r.senal) + '<span class="v-robots-sr">' + SENAL[r.senal] + '</span></td><td class="v-robots-ult" data-id="' + AG.h(r.id) + '">' + ultima(r) + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    }
    function pintar(nuevo){
      clearTimeout(tEsq); tEsq = null;
      pintarFiltros(); pintarAtencion(); pintarResumen();
      const rs = visibles();
      $(".v-robots-res").textContent = (rs.length === AG.robots.length ? "Mostrando los " + rs.length + " robots" : "Mostrando " + rs.length + " de " + AG.robots.length + " robots") + " · orden: " + ORDEN[lista.orden].toLowerCase();
      if (!rs.length){
        cont.innerHTML = '<div class="caja v-robots-vacio"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.5 11h5"/></svg>' +
          "<b>Ningún robot coincide</b><p>" + (lista.texto.trim() ? "No encontramos «" + AG.h(lista.texto.trim()) + "»" + (lista.filtro !== "todos" ? " entre los " + nombres[lista.filtro].toLowerCase() : "") + "." : "No hay robots " + nombres[lista.filtro].toLowerCase() + " en este momento.") + " Probá con otro nombre, lugar o cultivo.</p>" +
          '<button type="button" class="btn peq" data-limpiar>Limpiar filtros</button></div>';
        return;
      }
      cont.innerHTML = lista.modo === "tabla" ? tabla(rs) : '<div class="v-robots-grid">' + rs.map(tarjeta).join("") + "</div>";
      if (nuevo){ const n = cont.querySelector('[data-id="' + nuevo + '"]'); if (n) n.classList.add("v-robots-nuevo"); }
    }
    filtros.addEventListener("click", function(e){ const b = e.target.closest(".chip"); if (!b) return; lista.filtro = b.dataset.f; pintar(); });
    $(".v-robots-modo").addEventListener("click", function(e){ const b = e.target.closest(".chip"); if (!b) return; lista.modo = b.dataset.modo; pintar(); });
    selOrden.addEventListener("change", function(){ lista.orden = selOrden.value; pintar(); });
    input.addEventListener("input", function(){ lista.texto = input.value; pintar(); });
    cont.addEventListener("click", function(e){
      if (e.target.closest("[data-limpiar]")){ lista.filtro = "todos"; lista.texto = ""; input.value = ""; pintar(); input.focus(); return; }
      const o = e.target.closest("[data-orden]");
      if (o){ lista.orden = o.dataset.orden; pintar(); const b = cont.querySelector('[data-orden="' + lista.orden + '"]'); if (b) b.focus(); return; }
      const tr = e.target.closest("tr.clic"); if (tr) AG.ir("robots/" + tr.dataset.id);
    });
    cont.addEventListener("keydown", function(e){ if (e.target.closest("button")) return; const tr = e.target.closest("tr.clic"); if (tr && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); AG.ir("robots/" + tr.dataset.id); } });

    // Entrada: esqueleto breve mientras "llegan" los equipos
    pintarFiltros(); pintarAtencion(); pintarResumen();
    $(".v-robots-res").textContent = "Cargando robots…";
    cont.innerHTML = '<div class="v-robots-grid" aria-hidden="true">' + AG.robots.map(function(){
      return '<div class="caja v-robots-esqcard"><span class="v-robots-esq" style="width:40%;height:12px"></span><span class="v-robots-esq" style="width:70%;height:26px"></span><span class="v-robots-esq" style="width:55%;height:12px"></span><span class="v-robots-esq" style="height:56px;margin-top:8px"></span></div>';
    }).join("") + "</div>";
    tEsq = setTimeout(function(){ pintar(); }, 260);

    refrescarLista = function(nuevo){ lista.filtro = "todos"; lista.texto = ""; input.value = ""; pintar(nuevo); };
    AG.cada(function(){
      AG.robots.forEach(AG.moverAhora);
      [].forEach.call(el.querySelectorAll(".v-robots-ult"), function(d){ const r = AG.robot(d.dataset.id); if (r) d.textContent = ultima(r); });
    }, 5000);
    return function(){ clearTimeout(tEsq); refrescarLista = null; cerrarModal(true); };
  }

  // ---------- Modal para vincular ----------
  function abrirModal(disparador){
    if (modalAbierto) return;
    const fondo = AG.el('<div class="v-robots-modal">' +
      '<div class="v-robots-dlg" role="dialog" aria-modal="true" aria-labelledby="vrm-t" aria-describedby="vrm-d">' +
        '<div class="v-robots-dcab"><div><p class="tag">Nuevo equipo</p><h2 id="vrm-t" class="serif">Vincular robot</h2></div>' +
          '<button type="button" class="v-robots-x" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
        '<p id="vrm-d" class="v-robots-dtxt">Buscá el UUID en la etiqueta del robot o en su pantalla de arranque. Queda inactivo hasta que envíe su primera lectura.</p>' +
        '<form novalidate>' +
          '<div class="campo"><label for="vrm-uuid">UUID del robot</label><input id="vrm-uuid" class="input v-robots-mono" autocomplete="off" spellcheck="false" maxlength="36" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" aria-describedby="vrm-uuid-e">' +
            '<p class="v-robots-err" id="vrm-uuid-e"></p><button type="button" class="v-robots-ej" data-ejemplo>Usar un UUID de ejemplo</button></div>' +
          '<div class="campo"><label for="vrm-nom">Nombre</label><input id="vrm-nom" class="input" maxlength="40" autocomplete="off" placeholder="Por ejemplo, Invernadero norte" aria-describedby="vrm-nom-e"><p class="v-robots-err" id="vrm-nom-e"></p></div>' +
          '<div class="v-robots-dpie"><button type="button" class="btn" data-cerrar>Cancelar</button><button type="submit" class="btn prim">Vincular robot</button></div>' +
        "</form></div></div>");
    document.body.appendChild(fondo);
    document.body.style.overflow = "hidden";
    modalAbierto = { fondo: fondo, disparador: disparador };
    const uuid = fondo.querySelector("#vrm-uuid"), nom = fondo.querySelector("#vrm-nom"), form = fondo.querySelector("form");
    fondo.offsetHeight; fondo.classList.add("ver");
    setTimeout(function(){ uuid.focus(); }, 30);

    function error(input, txt){
      const p = fondo.querySelector("#" + input.id + "-e"); p.textContent = txt || "";
      if (txt) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    }
    function validarUuid(){
      const v = uuid.value.trim().toLowerCase();
      if (!v) return "Escribí el UUID del robot.";
      if (!RE_UUID.test(v)) return "El formato no es válido. Debe verse así: 8-4-4-4-12 caracteres hexadecimales.";
      if (AG.robots.some(function(r){ return r.uuid.toLowerCase() === v; })) return "Ese robot ya está vinculado a tu finca.";
      return "";
    }
    function validarNom(){ const v = nom.value.trim(); return !v ? "Ponele un nombre para reconocerlo." : v.length < 3 ? "Usá al menos 3 caracteres." : ""; }
    uuid.addEventListener("input", function(){ if (uuid.getAttribute("aria-invalid")) error(uuid, validarUuid()); });
    uuid.addEventListener("blur", function(){ if (uuid.value.trim()) error(uuid, validarUuid()); });
    nom.addEventListener("input", function(){ if (nom.getAttribute("aria-invalid")) error(nom, validarNom()); });
    fondo.addEventListener("click", function(e){
      if (e.target === fondo || e.target.closest("[data-cerrar]")) return cerrarModal();
      if (e.target.closest("[data-ejemplo]")){
        const hx = function(n){ let s = ""; for (let i = 0; i < n; i++) s += "0123456789abcdef"[Math.floor(Math.random() * 16)]; return s; };
        uuid.value = hx(8) + "-" + hx(4) + "-4" + hx(3) + "-" + "89ab"[Math.floor(Math.random() * 4)] + hx(3) + "-" + hx(12);
        error(uuid, ""); nom.focus();
      }
    });
    fondo.addEventListener("keydown", function(e){
      if (e.key === "Escape"){ e.preventDefault(); cerrarModal(); return; }
      if (e.key !== "Tab") return;
      const f = [].filter.call(fondo.querySelectorAll("button, input"), function(x){ return !x.disabled; });
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0){ e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1){ e.preventDefault(); f[0].focus(); }
    });
    form.addEventListener("submit", function(e){
      e.preventDefault();
      const eu = validarUuid(), en = validarNom();
      error(uuid, eu); error(nom, en);
      if (eu || en){ (eu ? uuid : nom).focus(); fondo.querySelector(".v-robots-dlg").classList.remove("sacude"); fondo.querySelector(".v-robots-dlg").offsetWidth; fondo.querySelector(".v-robots-dlg").classList.add("sacude"); return; }
      let n = AG.robots.length + 1, id;
      do { id = "AS" + String(n).padStart(2, "0"); n++; } while (AG.robot(id));
      const ahora = {}; AG.sensores.forEach(function(s){ ahora[s.k] = +((s.optimo[0] + s.optimo[1]) / 2).toFixed(s.dec); });
      const r = { id: id, nombre: id + " · " + nom.value.trim(), uuid: uuid.value.trim().toLowerCase(), estado: "inactivo", lugar: "Sin ubicación", altitud: null, cultivo: "Sin asignar",
        lat: null, lng: null, x: null, y: null, bateria: 100, senal: 0, lecturas: 0, instalado: new Date().toISOString().slice(0, 10), ahora: ahora, nuevo: true };
      AG.robots.push(r);
      evento(r, "Vinculaste el robot a tu finca");
      cerrarModal();
      if (refrescarLista) refrescarLista(id);
      refrescarMenu();
      const sub = document.getElementById("cabSub"); if (sub) sub.textContent = subLista();
      AG.toast(id + " vinculado. Queda inactivo hasta su primera lectura.");
    });
  }
  function cerrarModal(inmediato){
    if (!modalAbierto) return;
    const m = modalAbierto; modalAbierto = null;
    document.body.style.overflow = "";
    m.fondo.classList.remove("ver");
    setTimeout(function(){ m.fondo.remove(); }, inmediato ? 0 : 260);
    if (!inmediato && m.disparador && document.contains(m.disparador)) m.disparador.focus();
  }


  // =====================================================================
  // Detalle
  // =====================================================================
  function fechaCR(d){
    const t = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Costa_Rica", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
    return t.replace(",", "");
  }
  function relativo(t){
    const s = Math.max(0, (Date.now() - t.getTime()) / 1000);
    if (s < 90) return "Ahora";
    if (s < 3600) return "Hace " + Math.round(s / 60) + " min";
    if (s < 86400) return "Hace " + Math.round(s / 3600) + " h";
    const d = Math.round(s / 86400);
    return d < 45 ? "Hace " + d + (d === 1 ? " día" : " días") : AG.fecha(t, { year: "numeric" });
  }
  function haceMs(txt){
    const m = /(\d+)\s*(min|h|d)/i.exec(txt || ""); if (!m) return 0;
    return +m[1] * ({ min: 60, h: 3600, d: 86400 }[m[2].toLowerCase()]) * 1000;
  }
  function otroRobot(r){ return AG.robots.filter(function(x){ return x.id !== r.id && x.estado === "activo" && x.lecturas; })[0] || null; }

  // Eventos recientes armados con los datos de ejemplo
  function eventos(r, series){
    const ev = [], ahora = Date.now();
    if (r.estado === "activo" && series){
      VIGILADOS.forEach(function(k){
        const s = AG.sensor(k), d = series[k]; if (!d || !d.length) return;
        const b = d.map(function(p){ return enRango(s, p.v); });
        for (let i = 1; i < b.length - 1; i++) if (b[i] !== b[i - 1] && b[i] !== b[i + 1]) b[i] = b[i - 1]; // quita parpadeos de un punto
        const u = s.unidad ? " " + s.unidad : "", opt = " (óptimo " + AG.fmt(s.optimo[0]) + "–" + AG.fmt(s.optimo[1]) + u + ")";
        if (b.every(function(x){ return !x; })){
          const vs = d.map(function(p){ return p.v; });
          ev.push({ t: d[d.length - 1].t, tipo: "fuera", grupo: "lecturas", txt: s.corto + " sigue fuera de rango: lleva 24 h entre " + AG.fmt(Math.min.apply(0, vs), s.dec) + " y " + AG.fmt(Math.max.apply(0, vs), s.dec) + u + opt });
          return;
        }
        for (let i = 1; i < b.length; i++){
          if (b[i] === b[i - 1]) continue;
          const v = d[i].v;
          ev.push(b[i] ? { t: d[i].t, tipo: "ok", grupo: "lecturas", txt: s.corto + " volvió al rango: " + AG.fmt(v, s.dec) + u }
                       : { t: d[i].t, tipo: "fuera", grupo: "lecturas", txt: s.corto + (v > s.optimo[1] ? " subió" : " bajó") + " a " + AG.fmt(v, s.dec) + u + opt });
        }
      });
    }
    AG.alertas.filter(function(a){ return a.robot === r.id; }).forEach(function(a){
      ev.push({ t: new Date(ahora - haceMs(a.hace)), tipo: a.nivel === "alerta" ? "alerta" : "info", grupo: /bater/i.test(a.titulo) ? "equipo" : "lecturas", txt: "Alerta: " + a.titulo + (a.resuelta ? " (resuelta)" : "") });
    });
    if (r.estado === "mantenimiento") ev.push({ t: new Date(ahora - 3 * 86400000 + 600000), tipo: "info", grupo: "lecturas", txt: "Última lectura recibida antes del mantenimiento" });
    (MANT[r.id] || []).forEach(function(m){ ev.push({ t: new Date(ahora - m.dias * 86400000), tipo: "equipo", grupo: "equipo", txt: m.txt }); });
    if (r.instalado) ev.push({ t: new Date(r.instalado + "T09:00:00-06:00"), tipo: "equipo", grupo: "equipo", txt: "Instalado en " + r.lugar });
    (r._eventos || []).forEach(function(e){ ev.push({ t: e.t, tipo: e.tipo, grupo: "equipo", txt: e.txt }); });
    return ev.filter(function(e){ return e.t.getTime() <= ahora + 1000; }).sort(function(a, b){ return b.t - a.t; });
  }

  function renderDetalle(el, id){
    const r = AG.robot(id);
    if (!r){
      el.innerHTML = '<div class="v-robots"><div class="caja v-robots-vacio"><b>No encontramos ese robot</b><p>No hay un robot con el identificador ' + AG.h(id) + ". Puede que lo hayas desvinculado o que el enlace esté incompleto.</p>" +
        '<a class="btn peq" href="#/robots">Ver todos los robots</a></div></div>';
      return;
    }
    const sinDatos = !r.lecturas;
    const vivo = r.estado === "activo";
    const otro = sinDatos ? null : otroRobot(r);
    const timers = [];
    let visible = null, verTodo = false, grupoReg = "todos";

    el.innerHTML = '<div class="v-robots v-robots-det">' +
      '<section class="v-robots-parte t-' + r.estado + '" aria-labelledby="vr-parte-t" style="--i:0"><div class="v-robots-ptxt">' +
        '<p class="v-robots-ptag"><span class="v-robots-pulso' + (vivo ? " on" : "") + '"><i aria-hidden="true"></i>' + (vivo ? "En vivo" : "En pausa") + '</span><span class="v-robots-psep" aria-hidden="true"></span>' + (sinDatos ? "Sin lecturas todavía" : 'Última lectura <span class="v-robots-ultd">' + ultima(r).toLowerCase() + "</span>") + "</p>" +
        '<h2 id="vr-parte-t" class="v-robots-frase" aria-live="polite"></h2><p class="v-robots-partesub"></p></div>' +
        '<div class="v-robots-psalud" aria-label="Salud del equipo"></div>' +
      "</section>" +
      '<section class="v-robots-sec" aria-labelledby="vr-met-t" style="--i:1"><div class="ct"><h2 id="vr-met-t">Sensores</h2><span class="tag">' + (vivo ? "Se actualizan cada 5 s · tocá uno para verlo en la gráfica" : "Última lectura recibida") + "</span></div>" +
        (sinDatos ? '<div class="caja v-robots-vacio"><b>Sin lecturas todavía</b><p>Las métricas aparecen aquí con la primera medición.</p></div>' : '<div class="v-robots-mets"></div>') + "</section>" +
      '<div class="grid g21 v-robots-detgrid" style="--i:2">' +
        '<section class="caja v-robots-graf" aria-labelledby="vr-graf-t">' +
          '<div class="v-robots-gcab"><div><h2 id="vr-graf-t">Historial</h2><p class="tag v-robots-gsub"></p></div>' +
            (sinDatos ? "" : '<button type="button" class="btn peq v-robots-csv" data-csv>' + ICO_CSV + "Exportar CSV</button>") + "</div>" +
          (sinDatos ? "" : '<div class="v-robots-gctl"><label class="v-robots-sr" for="vr-sel">Métrica</label><select id="vr-sel" class="input v-robots-sel">' +
            AG.sensores.map(function(s){ return '<option value="' + s.k + '">' + AG.h(s.nombre) + "</option>"; }).join("") + "</select>" +
            '<div class="chips v-robots-rangos" role="group" aria-label="Rango de tiempo">' + Object.keys(RANGOS).map(function(k){ return '<button type="button" class="chip" data-r="' + k + '">' + RANGOS[k].nombre + "</button>"; }).join("") + "</div>" +
            (otro ? '<button type="button" class="chip v-robots-comp" data-comparar aria-pressed="false"><i aria-hidden="true"></i>Comparar con ' + AG.h(otro.id) + "</button>" : "") + "</div>") +
          (sinDatos ? '<div class="v-robots-vacio"><b>Todavía no hay historial</b><p>Se empieza a dibujar cuando llegue la primera lectura.</p></div>' : '<div class="v-robots-lienzo"></div><dl class="v-robots-stats"></dl><p class="v-robots-compnota" hidden></p>') +
        "</section>" +
        '<aside class="caja v-robots-equipo" aria-labelledby="vr-eq-t"></aside>' +
        '<section class="caja v-robots-reg" aria-labelledby="vr-reg-t">' +
          '<div class="ct"><h2 id="vr-reg-t">Registro reciente</h2><div class="chips" role="group" aria-label="Tipo de evento">' +
            '<button type="button" class="chip on" data-g="todos" aria-pressed="true">Todo</button><button type="button" class="chip" data-g="lecturas" aria-pressed="false">Lecturas</button><button type="button" class="chip" data-g="equipo" aria-pressed="false">Equipo</button></div></div>' +
          '<ol class="v-robots-ev"></ol><button type="button" class="btn peq v-robots-vermas" data-vermas hidden></button>' +
        "</section>" +
      "</div></div>";
    const $ = function(s){ return el.querySelector(s); };

    // ---------- Estado en una frase ----------
    function pintarParte(){
      const f = $(".v-robots-frase"), sub = $(".v-robots-partesub");
      let html, txt = "";
      if (sinDatos){ html = "Esperando la <em>primera lectura</em>."; txt = "Encendelo y conectalo a la red de la finca. Las métricas aparecen aquí con la primera medición."; }
      else if (r.estado === "mantenimiento"){ html = "<em>En mantenimiento</em>: batería al " + r.bateria + " % y señal " + SENAL[r.senal].toLowerCase() + "."; txt = "Las métricas muestran la última lectura recibida y no se actualizan hasta que vuelva a estar activo."; }
      else {
        const fuera = AG.sensores.filter(function(s){ return !enRango(s, r.ahora[s.k]); });
        if (!fuera.length) html = "<em>Todo en rango</em>: los " + AG.sensores.length + " sensores dentro del óptimo.";
        else if (fuera.length === 1){ const s = fuera[0], v = r.ahora[s.k];
          html = "<em>Un sensor fuera de rango</em>: " + AG.h(minus(s.nombre)) + " en " + AG.fmt(v, s.dec) + (s.unidad ? " " + AG.h(s.unidad) : "") + ", " + (v < s.optimo[0] ? "debajo del mínimo de " + AG.fmt(s.optimo[0]) : "arriba del máximo de " + AG.fmt(s.optimo[1])) + "."; }
        else html = "<em>" + fuera.length + " sensores fuera de rango</em>: " + AG.h(fuera.map(function(s){ return minus(s.corto); }).join(", ").replace(/, ([^,]*)$/, " y $1")) + ".";
        if (!vivo) txt = "El robot está inactivo. Mostramos su última lectura.";
        $(".v-robots-parte").classList.toggle("t-fuera", fuera.length > 0);
      }
      if (f.innerHTML !== html) f.innerHTML = html;
      sub.textContent = txt; sub.hidden = !txt;
      const u = $(".v-robots-ultd"); if (u) u.textContent = ultima(r).toLowerCase();
    }
    pintarParte();
    if (sinDatos || r.estado === "mantenimiento") $(".v-robots-parte").classList.add("t-fuera");
    function pintarSalud(){
      const c = C(), n = sensoresOk(r), bajo = r.bateria < 20;
      $(".v-robots-psalud").innerHTML =
        '<div class="v-robots-ps">' + AG.medidor(r.bateria, { color: bajo ? c.teja : "#d3ea6a", unidad: "%", grosor: 9 }) + "<span>Batería</span></div>" +
        '<div class="v-robots-ps">' + (n == null ? AG.medidor(0, { unidad: "", etiqueta: "—" }) : AG.medidor(n, { max: AG.sensores.length, color: n === AG.sensores.length ? "#d3ea6a" : "#d3ea6a", grosor: 9, unidad: "/" + AG.sensores.length })) + "<span>Sensores en rango</span></div>" +
        '<div class="v-robots-ps v-robots-pss"><span class="v-robots-pbar" aria-hidden="true">' + [0, 1, 2, 3].map(function(i){ return '<i style="height:' + (30 + i * 22) + '%"' + (i < r.senal ? ' class="on"' : "") + "></i>"; }).join("") + "</span><b>" + SENAL[r.senal] + "</b><span>Señal</span></div>";
    }
    pintarSalud();

    // ---------- Métricas ----------
    const series = {};
    function claseMet(s){ return enRango(s, r.ahora[s.k]) ? "ok" : "fuera"; }
    function chispa(s){ const c = C(); return AG.chispa(series[s.k], r.estado !== "activo" ? c.cielo : enRango(s, r.ahora[s.k]) ? c.helecho : c.teja, 140, 34, true); }
    if (!sinDatos){
      AG.sensores.forEach(function(s){ series[s.k] = AG.serie(r.id, s.k, 24, 30); });
      $(".v-robots-mets").innerHTML = AG.sensores.map(function(s){
        const v = r.ahora[s.k];
        return '<button type="button" class="v-robots-met ' + claseMet(s) + '" data-k="' + s.k + '" aria-pressed="false" title="' + AG.h(s.nombre) + " · sensor " + AG.h(s.sensor) + '">' +
          '<span class="v-robots-mcab"><span class="tag">' + AG.h(s.corto) + '</span><i class="v-robots-dot" aria-hidden="true"></i></span>' +
          '<span class="v-robots-val"><b>0</b><small>' + AG.h(unidad(s)) + "</small></span>" +
          '<span class="v-robots-chis">' + chispa(s) + "</span>" +
          '<span class="v-robots-rgo"><span class="v-robots-est">' + (enRango(s, v) ? "En rango" : "Fuera de rango") + "</span> · óptimo " + AG.fmt(s.optimo[0]) + "–" + AG.fmt(s.optimo[1]) + "</span></button>";
      }).join("");
      AG.sensores.forEach(function(s){ animarNum($('.v-robots-met[data-k="' + s.k + '"] .v-robots-val b'), 0, r.ahora[s.k], s.dec, 900); });
      $(".v-robots-mets").addEventListener("click", function(e){
        const b = e.target.closest(".v-robots-met"); if (!b) return;
        detalle.k = b.dataset.k; pintarGraf();
        if ($(".v-robots-graf").scrollIntoView && window.innerWidth < 900) $(".v-robots-graf").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    // ---------- Gráfica ----------
    let tGraf = null;
    function marcarControles(){
      const s = AG.sensor(detalle.k), cfg = RANGOS[detalle.rango];
      $(".v-robots-sel").value = s.k;
      [].forEach.call(el.querySelectorAll(".v-robots-rangos .chip"), function(c){ const on = c.dataset.r === detalle.rango; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
      [].forEach.call(el.querySelectorAll(".v-robots-met"), function(m){ const on = m.dataset.k === s.k; m.classList.toggle("sel", on); m.setAttribute("aria-pressed", on); });
      const cmp = $("[data-comparar]"); if (cmp){ cmp.classList.toggle("on", detalle.comparar); cmp.setAttribute("aria-pressed", detalle.comparar); }
      $(".v-robots-gsub").textContent = s.nombre + " · " + cfg.nombre + " · sensor " + s.sensor;
    }
    function pintarGraf(){
      if (sinDatos) return;
      clearTimeout(tGraf); tGraf = null;
      const s = AG.sensor(detalle.k), cfg = RANGOS[detalle.rango], col = C();
      marcarControles();
      const datos = AG.serie(r.id, s.k, cfg.horas, cfg.paso);
      const datosOtro = otro && detalle.comparar ? AG.serie(otro.id, s.k, cfg.horas, cfg.paso) : null;
      visible = { s: s, rango: detalle.rango, datos: datos, otro: datosOtro };
      const vs = datos.map(function(d){ return d.v; }), todos = datosOtro ? vs.concat(datosOtro.map(function(d){ return d.v; })) : vs;
      const dmin = Math.min.apply(0, vs), dmax = Math.max.apply(0, vs);
      const tmin = Math.min.apply(0, todos), tmax = Math.max.apply(0, todos), span = (tmax - tmin) || Math.max(1, (s.max - s.min) * .02);
      let lo = Math.min(tmin, Math.max(s.optimo[0], tmin - span)), hi = Math.max(tmax, Math.min(s.optimo[1], tmax + span));
      const pad = (hi - lo) * .1; lo = Math.max(s.min, lo - pad); hi = Math.min(s.max, hi + pad); if (hi <= lo) hi = lo + 1;
      const ALTO = window.innerWidth < 600 ? 220 : 260, lienzo = $(".v-robots-lienzo");
      const ser = [{ nombre: corto(r) + " (" + r.id + ")", color: col.musgo, datos: datos, area: true, unidad: s.unidad, dec: s.dec }];
      if (datosOtro) ser.push({ nombre: corto(otro) + " (" + otro.id + ")", color: col.cielo, datos: datosOtro, punteada: true, unidad: s.unidad, dec: s.dec });
      AG.lineas(lienzo, { series: ser, alto: ALTO, unidad: s.unidad, dec: s.dec, ejeX: cfg.horas > 24 ? "fecha" : "hora", min: lo, max: hi });
      // Banda del rango óptimo (mismas medidas internas que AG.lineas)
      const W = 640, pl = 38, pr = 10, pt = 12, pb = 24, Y = function(v){ return pt + (1 - (v - lo) / (hi - lo)) * (ALTO - pt - pb); };
      const a = Math.max(lo, s.optimo[0]), b = Math.min(hi, s.optimo[1]), svg = lienzo.querySelector("svg");
      if (svg && b > a){
        const g = document.createElementNS(NS, "g"); g.setAttribute("class", "v-robots-banda");
        const mk = function(tag, at){ const n = document.createElementNS(NS, tag); Object.keys(at).forEach(function(k){ n.setAttribute(k, at[k]); }); g.appendChild(n); return n; };
        mk("rect", { x: pl, y: Y(b), width: W - pl - pr, height: Math.max(0, Y(a) - Y(b)), fill: "#d3ea6a", "fill-opacity": ".26" });
        if (b < hi) mk("path", { class: "lim", d: "M" + pl + " " + Y(b) + "H" + (W - pr), stroke: "#5f7f2b", "stroke-opacity": ".55", "stroke-dasharray": "2 4", fill: "none" });
        if (a > lo) mk("path", { class: "lim", d: "M" + pl + " " + Y(a) + "H" + (W - pr), stroke: "#5f7f2b", "stroke-opacity": ".55", "stroke-dasharray": "2 4", fill: "none" });
        const t = mk("text", { x: W - pr - 6, y: Math.max(pt + 10, Y(b) + 12), "text-anchor": "end", class: "eje", fill: "#5f7f2b" });
        t.textContent = "Rango óptimo " + AG.fmt(s.optimo[0]) + "–" + AG.fmt(s.optimo[1]) + " " + s.unidad;
        svg.insertBefore(g, svg.firstChild);
      }
      // Resumen
      const prom = vs.reduce(function(x, y){ return x + y; }, 0) / vs.length;
      const dentro = vs.filter(function(v){ return enRango(s, v); }).length / vs.length * 100;
      const u = AG.h(s.unidad);
      $(".v-robots-stats").innerHTML =
        "<div><dt>Mínimo</dt><dd><span data-n>" + AG.fmt(dmin, s.dec) + "</span> <small>" + u + "</small></dd></div>" +
        "<div><dt>Máximo</dt><dd><span data-n>" + AG.fmt(dmax, s.dec) + "</span> <small>" + u + "</small></dd></div>" +
        "<div><dt>Promedio</dt><dd><span data-n>" + AG.fmt(prom, s.dec) + "</span> <small>" + u + "</small></dd></div>" +
        '<div><dt>En rango óptimo</dt><dd class="' + (dentro >= 70 ? "sube" : "") + '"><span data-n>' + AG.fmt(dentro) + "</span> <small>% del tiempo</small></dd></div>";
      const ns = el.querySelectorAll(".v-robots-stats [data-n]");
      [dmin, dmax, prom, dentro].forEach(function(v, i){ animarNum(ns[i], v * .92, v, i === 3 ? 0 : s.dec, 500); });
      const nota = $(".v-robots-compnota");
      if (datosOtro){
        const po = datosOtro.reduce(function(x, y){ return x + y.v; }, 0) / datosOtro.length, dif = prom - po, umbral = Math.pow(10, -s.dec);
        nota.innerHTML = Math.abs(dif) < umbral ? "En " + cfg.nombre + ", " + AG.h(r.id) + " y " + AG.h(otro.id) + " tuvieron casi el mismo promedio." :
          "En " + cfg.nombre + ", <b>" + AG.h(r.id) + "</b> estuvo en promedio <b>" + AG.fmt(Math.abs(dif), s.dec) + (s.unidad ? " " + u : "") + (dif > 0 ? " por encima" : " por debajo") + "</b> de " + AG.h(otro.id) + " (" + AG.h(corto(otro)) + ", " + AG.h(otro.lugar) + ").";
        nota.hidden = false;
      } else nota.hidden = true;
    }
    function exportar(){
      if (!visible) pintarGraf();
      if (!visible) return;
      const s = visible.s, nom = function(x){ return x.id + " · " + s.nombre + (s.unidad ? " (" + s.unidad + ")" : ""); };
      const filas = [["Fecha y hora (Costa Rica)", nom(r)].concat(visible.otro ? [nom(otro)] : [])];
      visible.datos.forEach(function(d, i){ filas.push([fechaCR(d.t), d.v].concat(visible.otro ? [visible.otro[i] ? visible.otro[i].v : ""] : [])); });
      const nombre = r.id.toLowerCase() + "-" + s.k + "-" + visible.rango + (visible.otro ? "-vs-" + otro.id.toLowerCase() : "") + ".csv";
      if (AG.exportarCSV) AG.exportarCSV(nombre, filas); else AG.toast("La exportación no está disponible en este momento");
    }
    if (!sinDatos){
      $(".v-robots-sel").addEventListener("change", function(e){ detalle.k = e.target.value; pintarGraf(); });
      $(".v-robots-gctl").addEventListener("click", function(e){
        const b = e.target.closest(".chip"); if (!b) return;
        if (b.hasAttribute("data-comparar")) detalle.comparar = !detalle.comparar;
        else if (b.dataset.r === detalle.rango && !tGraf) return;
        else detalle.rango = b.dataset.r;
        pintarGraf();
      });
      $("[data-csv]").addEventListener("click", exportar);
      marcarControles();
      $(".v-robots-lienzo").innerHTML = '<span class="v-robots-esq v-robots-esqgraf" aria-hidden="true"></span><span class="v-robots-sr">Cargando el historial</span>';
      $(".v-robots-stats").innerHTML = [0, 1, 2, 3].map(function(){ return '<div><span class="v-robots-esq" style="width:60%;height:10px"></span><span class="v-robots-esq" style="width:80%;height:22px;margin-top:8px"></span></div>'; }).join("");
      tGraf = setTimeout(pintarGraf, 320);
    }

    // ---------- Registro de eventos ----------
    const reg = $(".v-robots-reg"), ol = $(".v-robots-ev"), verMas = $("[data-vermas]");
    let tReg = null;
    function pintarRegistro(){
      clearTimeout(tReg); tReg = null;
      const todos = eventos(r, sinDatos ? null : series).filter(function(e){ return grupoReg === "todos" || e.grupo === grupoReg; });
      const lim = verTodo ? todos.length : 6;
      if (!todos.length){ ol.innerHTML = '<li class="v-robots-evvacio">Nada que reportar' + (grupoReg === "lecturas" ? " en las lecturas de las últimas 24 horas" : grupoReg === "equipo" ? " sobre el equipo" : "") + ". Todo tranquilo por aquí.</li>"; verMas.hidden = true; return; }
      ol.innerHTML = todos.slice(0, lim).map(function(e){
        return '<li class="t-' + e.tipo + '"><time datetime="' + e.t.toISOString() + '" title="' + AG.h(fechaCR(e.t)) + '">' + relativo(e.t) + '</time><i aria-hidden="true"></i><span>' + AG.h(e.txt) + "</span></li>";
      }).join("");
      verMas.hidden = todos.length <= 6;
      verMas.textContent = verTodo ? "Ver menos" : "Ver todo el registro (" + todos.length + ")";
    }
    reg.addEventListener("click", function(e){
      const g = e.target.closest("[data-g]");
      if (g){ grupoReg = g.dataset.g; verTodo = false; [].forEach.call(reg.querySelectorAll("[data-g]"), function(c){ const on = c === g; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); }); pintarRegistro(); return; }
      if (e.target.closest("[data-vermas]")){ verTodo = !verTodo; pintarRegistro(); }
    });
    ol.innerHTML = [0, 1, 2].map(function(){ return '<li class="v-robots-evesq" aria-hidden="true"><span class="v-robots-esq" style="width:64px;height:10px"></span><span class="v-robots-esq" style="height:12px"></span></li>'; }).join("");
    tReg = setTimeout(pintarRegistro, 320);

    // ---------- Ficha del equipo ----------
    const eq = $(".v-robots-equipo");
    function diasDesde(f){ return Math.max(0, Math.round((Date.now() - new Date(f + "T12:00:00").getTime()) / 86400000)); }
    function pintarEquipo(editando){
      const d = diasDesde(r.instalado);
      eq.innerHTML = '<form class="v-robots-ficha' + (editando ? " editando" : "") + '" novalidate>' +
        '<div class="ct"><h2 id="vr-eq-t">Ficha del equipo</h2>' + (editando ? "" : '<button type="button" class="btn peq" data-editar aria-label="Editar nombre y ubicación">Editar</button>') + "</div>" +
        "<dl>" +
          '<div class="v-robots-fuuid"><dt>UUID</dt><dd><code>' + AG.h(r.uuid) + '</code><button type="button" class="btn peq" data-copiar>Copiar</button></dd></div>' +
          "<div><dt>" + (editando ? '<label for="vr-ed-nom">Nombre</label>' : "Nombre") + "</dt><dd>" + (editando ? '<input id="vr-ed-nom" class="input" maxlength="40" value="' + AG.h(corto(r)) + '" aria-describedby="vr-ed-nom-e"><span class="v-robots-err" id="vr-ed-nom-e"></span>' : AG.h(corto(r))) + "</dd></div>" +
          "<div><dt>" + (editando ? '<label for="vr-ed-lug">Ubicación</label>' : "Ubicación") + "</dt><dd>" + (editando ? '<input id="vr-ed-lug" class="input" maxlength="60" value="' + AG.h(r.lugar) + '" aria-describedby="vr-ed-lug-e"><span class="v-robots-err" id="vr-ed-lug-e"></span>' : AG.h(r.lugar)) + "</dd></div>" +
          (editando ? '<div class="v-robots-edacc"><button type="button" class="btn peq" data-cancelar>Cancelar</button><button type="submit" class="btn prim peq">Guardar cambios</button></div>' : "") +
          '<div class="v-robots-dos"><div><dt>Cultivo</dt><dd>' + AG.h(r.cultivo) + "</dd></div><div><dt>Altitud</dt><dd>" + (r.altitud ? AG.fmt(r.altitud) + " m" : "—") + "</dd></div></div>" +
          '<div class="v-robots-dos"><div><dt>Instalado</dt><dd>' + AG.fecha(r.instalado + "T12:00:00", { year: "numeric" }) + "<small>" + (d ? "Hace " + d + " día" + (d === 1 ? "" : "s") : "Hoy") + "</small></dd></div>" +
            '<div><dt>Lecturas totales</dt><dd><span class="v-robots-lect">' + AG.fmt(r.lecturas) + "</span></dd></div></div>" +
          '<div class="v-robots-fbat"><dt>Batería</dt><dd>' + bateria(r, true) + "</dd></div>" +
          '<div><dt>Señal</dt><dd class="v-robots-fsen">' + senalSvg(r.senal) + " " + SENAL[r.senal] + "</dd></div>" +
        "</dl>" +
        (sinDatos ? '<p class="v-robots-iano">El análisis con IA se habilita cuando el robot tenga lecturas.</p>' : '<a class="v-robots-ia" href="#/asistente/' + AG.h(r.id) + '">' + AG.icono("asistente") + "<span><b>Análisis con IA</b><small>Recomendaciones de cultivo y riesgos para " + AG.h(r.id) + '</small></span><span aria-hidden="true">→</span></a>') +
        "</form>";
      if (editando){ const i = eq.querySelector("#vr-ed-nom"); i.focus(); if (i.select) i.select(); }
    }
    pintarEquipo(false);
    eq.addEventListener("click", function(e){
      if (e.target.closest("[data-editar]")) return pintarEquipo(true);
      if (e.target.closest("[data-cancelar]")) { pintarEquipo(false); return focoEditar(); }
      if (e.target.closest("[data-copiar]")) return copiar(r.uuid);
    });
    eq.addEventListener("keydown", function(e){ if (e.key === "Escape" && eq.querySelector(".editando")){ e.preventDefault(); pintarEquipo(false); focoEditar(); } });
    eq.addEventListener("submit", function(e){
      e.preventDefault();
      const n = eq.querySelector("#vr-ed-nom"), l = eq.querySelector("#vr-ed-lug"); if (!n || !l) return;
      const vn = n.value.trim(), vl = l.value.trim();
      const en = vn.length < 3 ? "Usá al menos 3 caracteres." : "", el2 = vl.length < 3 ? "Escribí el lugar, por ejemplo Orosi, Cartago." : "";
      eq.querySelector("#vr-ed-nom-e").textContent = en; eq.querySelector("#vr-ed-lug-e").textContent = el2;
      if (en) n.setAttribute("aria-invalid", "true"); else n.removeAttribute("aria-invalid");
      if (el2) l.setAttribute("aria-invalid", "true"); else l.removeAttribute("aria-invalid");
      if (en || el2){ (en ? n : l).focus(); return; }
      const antesNom = corto(r), antesLug = r.lugar;
      if (vn === antesNom && vl === antesLug){ pintarEquipo(false); focoEditar(); AG.toast("No había cambios que guardar"); return; }
      r.nombre = r.id + " · " + vn; r.lugar = vl;
      if (vn !== antesNom) evento(r, "Cambiaste el nombre a " + vn);
      if (vl !== antesLug) evento(r, "Cambiaste la ubicación a " + vl);
      pintarEquipo(false); focoEditar(); pintarRegistro();
      const t = document.getElementById("cabTit"), sub = document.getElementById("cabSub");
      if (t) t.innerHTML = AG.h(vn) + " <em>" + AG.h(r.id) + "</em>";
      if (sub) sub.textContent = r.lugar + " · " + r.cultivo + (r.altitud ? " · " + AG.fmt(r.altitud) + " m s. n. m." : "");
      document.title = r.nombre + " · Agrótico Smart";
      AG.toast("Cambios guardados en " + r.id);
    });
    function focoEditar(){ const b = eq.querySelector("[data-editar]"); if (b) b.focus(); }
    function copiar(txt){
      const listo = function(){ AG.toast("UUID copiado"); }, falla = function(){
        try {
          const ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select(); const ok = document.execCommand && document.execCommand("copy"); ta.remove();
          AG.toast(ok ? "UUID copiado" : "Seleccioná el UUID y copialo a mano");
        } catch (err){ AG.toast("Seleccioná el UUID y copialo a mano"); }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(listo, falla); else falla();
    }

    // ---------- En vivo ----------
    if (vivo && !sinDatos){
      AG.cada(function(){
        const antes = Object.assign({}, r.ahora);
        AG.moverAhora(r);
        AG.sensores.forEach(function(s){
          const m = el.querySelector('.v-robots-met[data-k="' + s.k + '"]'); if (!m) return;
          const v = r.ahora[s.k];
          series[s.k].push({ t: new Date(), v: v }); series[s.k].shift();
          if (v !== antes[s.k]) animarNum(m.querySelector(".v-robots-val b"), antes[s.k], v, s.dec);
          m.querySelector(".v-robots-chis").innerHTML = chispa(s);
          const ok = enRango(s, v);
          m.classList.toggle("ok", ok); m.classList.toggle("fuera", !ok);
          m.querySelector(".v-robots-est").textContent = ok ? "En rango" : "Fuera de rango";
          if (v !== antes[s.k]){ m.classList.remove("late"); m.offsetWidth; m.classList.add("late"); }
        });
        pintarParte(); pintarSalud();
        const lec = eq.querySelector(".v-robots-lect"); if (lec) lec.textContent = AG.fmt(r.lecturas);
      }, 5000);
    }
    return function(){ clearTimeout(tGraf); clearTimeout(tReg); timers.forEach(clearTimeout); };
  }
})();
