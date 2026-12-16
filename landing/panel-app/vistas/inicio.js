// Vista "inicio": parte del día, cifras, gráfica de 24 h, alertas (resolver y reabrir), mapa y clima de hoy.
(function(){
  const AG = window.AG;
  const CIELO = { sol: "Soleado", nublado: "Nublado", lluvia: "Lluvioso", mixto: "Sol y nubes" };
  const SENS_GRAF = ["temp", "hum", "suelo", "co2"];
  // Sensores que deciden si un robot está "en rango" en el parte del día
  const CLAVE = ["temp", "hum", "suelo", "co2"];
  let sensorElegido = "temp";
  let robotElegido = null;

  // Colores tomados de las variables del shell (con respaldo por si no se pueden leer)
  function color(n, def){ try { return getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim() || def; } catch (e){ return def; } }
  function paleta(){ return [color("helecho", "#5f7f2b"), color("cielo", "#5b7f95"), color("teja", "#b5512d"), color("musgo", "#24391a")]; }

  // Mueve un poco los valores "ahora" de un robot activo (compartido con la vista de robots)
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

  function ahoraCR(){
    const partes = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: "America/Costa_Rica" }).formatToParts(new Date());
    const o = {}; partes.forEach(function(p){ o[p.type] = p.value; });
    return { h: (+o.hour) % 24, m: +o.minute };
  }
  function saludo(){ const h = ahoraCR().h; return h < 12 ? "Buenos días" : h < 18 ? "Buenas tardes" : "Buenas noches"; }
  function animarNum(el, desde, hasta, dec, dur){
    if (!el) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches){ el.textContent = AG.fmt(hasta, dec); return; }
    dur = dur || 700; const t0 = performance.now();
    (function paso(t){ let k = Math.min(1, (t - t0) / dur); k = 1 - Math.pow(1 - k, 3); el.textContent = AG.fmt(desde + (hasta - desde) * k, dec); if (k < 1) requestAnimationFrame(paso); })(t0);
  }
  const corto = function(r){ return (r.nombre.split(" · ")[1] || r.nombre); };
  const activos = function(){ return AG.robots.filter(function(r){ return r.estado === "activo"; }); };
  const abiertas = function(){ return AG.alertas.filter(function(a){ return !a.resuelta; }); };
  const resueltas = function(){ return AG.alertas.filter(function(a){ return a.resuelta; }); };
  const enRango = function(s, v){ return v >= s.optimo[0] && v <= s.optimo[1]; };
  const minus = function(t){ return t.charAt(0).toLowerCase() + t.slice(1); };
  const plural = function(n, uno, varios){ return n === 1 ? uno : varios; };
  function tempProm(){ const a = activos(); return a.length ? a.reduce(function(s, r){ return s + r.ahora.temp; }, 0) / a.length : 0; }
  function lecturasHoy(){ const t = ahoraCR(); return Math.floor((t.h * 60 + t.m) / 5) * activos().length; }

  // ---------- Parte del día: una frase con el estado de la finca ----------
  function parte(){
    const act = activos(), ab = abiertas(), urg = ab.filter(function(a){ return a.nivel === "alerta"; });
    const fuera = [];
    act.forEach(function(r){ CLAVE.forEach(function(k){ const s = AG.sensor(k); if (!enRango(s, r.ahora[k])) fuera.push({ r: r, s: s, v: r.ahora[k] }); }); });
    const okRobots = act.filter(function(r){ return !fuera.some(function(f){ return f.r === r; }); }).length;
    const tono = urg.length ? "alerta" : (fuera.length || ab.length) ? "atento" : "ok";
    const estado = { alerta: "pide atención", atento: "está bien", ok: "está en orden" }[tono];
    const trozos = [];
    trozos.push(act.length ? okRobots + " de " + act.length + plural(act.length, " robot activo", " robots activos") + " en rango" : "ningún robot transmitiendo ahora");
    if (urg.length === 1) trozos.push("una alerta: " + minus(urg[0].titulo));
    else if (urg.length > 1) trozos.push(urg.length + " alertas urgentes");
    else if (ab.length) trozos.push(ab.length === 1 ? "un aviso por revisar" : ab.length + " avisos por revisar");
    else trozos.push("sin alertas abiertas");
    // Pasos sugeridos: lo concreto que conviene revisar primero (máximo 3)
    const pasos = [], vistos = {};
    fuera.slice(0, 2).forEach(function(f){
      vistos[f.r.id] = 1;
      pasos.push({ tipo: "alerta", ir: "robots/" + f.r.id, txt: f.r.id + ": " + minus(f.s.corto) + " en " + AG.fmt(f.v, f.s.dec) + " " + f.s.unidad + " (óptimo " + AG.fmt(f.s.optimo[0]) + "–" + AG.fmt(f.s.optimo[1]) + ")" });
    });
    urg.forEach(function(a){ if (pasos.length < 2 && !vistos[a.robot]){ vistos[a.robot] = 1; pasos.push({ tipo: "alerta", ir: "robots/" + a.robot, txt: a.titulo }); } });
    const lluvia = AG.pronostico.slice(0, 3).filter(function(d){ return d.mm >= 10; })[0];
    if (lluvia) pasos.push({ tipo: "clima", ir: "clima", txt: lluvia.dia + ": " + AG.fmt(lluvia.mm) + " mm de lluvia" });
    return { tono: tono, html: "Tu finca <em>" + estado + "</em>: " + AG.h(trozos.join(", ")) + ".", pasos: pasos.slice(0, 3) };
  }

  AG.registrar("inicio", {
    titulo: "Inicio", icono: "inicio",
    cabecera: function(){
      const u = AG.usuario;
      return { tag: AG.fecha(new Date(), { weekday: "long", day: "numeric", month: "long" }),
        titulo: saludo() + ", <em>" + AG.h(u.nombre) + "</em>",
        sub: "Finca " + u.finca + " · " + u.ubicacion + ".", tituloPlano: "Inicio" };
    },
    acciones: function(cont){
      cont.innerHTML = '<span class="v-inicio-vivo" role="status" aria-live="off"><i aria-hidden="true"></i><span>En vivo</span><small class="v-inicio-vivohora"></small></span>';
    },
    render: function(el){
      const sensT = AG.sensor("temp");
      const timers = [];
      el.innerHTML = '<div class="v-inicio">' +
        '<section class="v-inicio-parte" aria-labelledby="vi-parte-t" style="--i:0">' +
          '<p class="tag">Parte del día · <span class="v-inicio-partehora"></span></p>' +
          '<h2 id="vi-parte-t" class="serif v-inicio-frase" aria-live="polite"></h2>' +
          '<div class="v-inicio-pasos"></div>' +
        "</section>" +
        '<section class="caja v-inicio-tira" aria-label="La finca en cifras" style="--i:1">' +
          '<div class="kpi"><span class="tag">Robots activos</span><b><span data-k="activos">0</span><small>de ' + AG.robots.length + '</small></b><p class="nota" data-k="activosNota"></p></div>' +
          '<div class="kpi"><span class="tag">Lecturas de hoy</span><b><span data-k="lecturas">0</span></b><p class="nota">Una cada 5 min por robot activo</p></div>' +
          '<div class="kpi"><span class="tag">Temperatura promedio</span><b><span data-k="temp">0</span><small>°C</small></b><p class="nota" data-k="tempNota"></p></div>' +
          '<div class="kpi"><span class="tag">Alertas abiertas</span><b><span data-k="alertas">0</span></b><p class="nota" data-k="alertasNota"></p></div>' +
        "</section>" +
        '<div class="grid g21" style="--i:2">' +
          '<section class="caja v-inicio-graf" aria-labelledby="vi-graf-t">' +
            '<div class="ct v-inicio-grafcab"><div><h2 id="vi-graf-t">Últimas 24 horas</h2><p class="tag v-inicio-grafsub"></p></div>' +
            '<div class="chips" role="group" aria-label="Sensor de la gráfica">' + SENS_GRAF.map(function(k){ const s = AG.sensor(k);
              return '<button type="button" class="chip" data-k="' + k + '" aria-pressed="false">' + AG.h(k === "suelo" ? "Suelo" : s.corto) + "</button>"; }).join("") + "</div></div>" +
            '<div class="v-inicio-ahora"></div><div class="v-inicio-lienzo"></div>' +
          "</section>" +
          '<section class="caja v-inicio-alertas" aria-labelledby="vi-al-t">' +
            '<div class="ct"><h2 id="vi-al-t">Alertas</h2><span class="v-inicio-cont" data-k="alertasCab"></span></div>' +
            '<ul class="v-inicio-lista"></ul>' +
            '<details class="v-inicio-res" hidden><summary><span>Resueltas hoy</span> <span class="v-inicio-resn"></span></summary><ul class="v-inicio-reslista"></ul></details>' +
          "</section>" +
        "</div>" +
        '<div class="grid g21" style="--i:3">' +
          '<section class="caja v-inicio-mapa" aria-labelledby="vi-mapa-t">' +
            '<div class="ct"><h2 id="vi-mapa-t">Tus robots en el mapa</h2><span class="tag">Tocá un punto</span></div>' +
            '<div class="v-inicio-mapawrap"><div class="v-inicio-lienzomapa"></div><div><div class="chips v-inicio-mapachips" role="group" aria-label="Elegir robot"></div><div class="v-inicio-ficha" aria-live="polite"></div></div></div>' +
          "</section>" +
          climaHtml() +
        "</div>" +
      "</div>";

      const $ = function(s){ return el.querySelector(s); };
      const K = function(k){ return el.querySelector('[data-k="' + k + '"]'); };
      const vals = { activos: activos().length, lecturas: lecturasHoy(), temp: tempProm(), alertas: abiertas().length };
      const avisar = function(){ if (AG.actualizarAvisos) AG.actualizarAvisos(); };

      // ---------- Parte del día ----------
      let fraseActual = "";
      function pintarParte(){
        const p = parte();
        $(".v-inicio-partehora").textContent = AG.hora(new Date());
        const sec = $(".v-inicio-parte");
        sec.className = "v-inicio-parte t-" + p.tono;
        if (p.html === fraseActual) return;
        fraseActual = p.html;
        $(".v-inicio-frase").innerHTML = p.html;
        $(".v-inicio-pasos").innerHTML = p.pasos.map(function(x){
          return '<a class="v-inicio-paso t-' + x.tipo + '" href="#/' + AG.h(x.ir) + '"><i aria-hidden="true"></i><span>' + AG.h(x.txt) + '</span><span class="v-inicio-flecha" aria-hidden="true">→</span></a>';
        }).join("");
      }
      pintarParte();

      // ---------- Cifras ----------
      AG.contar(K("activos"), vals.activos, 0);
      AG.contar(K("lecturas"), vals.lecturas, 0);
      AG.contar(K("temp"), vals.temp, 1);
      AG.contar(K("alertas"), vals.alertas, 0);
      const otros = AG.robots.length - vals.activos;
      const mant = AG.robots.filter(function(r){ return r.estado === "mantenimiento"; }).length;
      K("activosNota").textContent = otros ? (mant ? mant + " en mantenimiento" : "") + (otros - mant ? (mant ? " · " : "") + (otros - mant) + " inactivo" + (otros - mant > 1 ? "s" : "") : "") : "Todos en línea";
      function notaTemp(){
        const n = K("tempNota"), t = vals.temp, ok = enRango(sensT, t);
        n.className = "nota " + (ok ? "sube" : "baja");
        n.textContent = (ok ? "Dentro" : "Fuera") + " del óptimo (" + sensT.optimo[0] + "–" + sensT.optimo[1] + " °C)";
      }
      notaTemp();
      function notaAlertas(){
        const a = abiertas(), urg = a.filter(function(x){ return x.nivel === "alerta"; }).length, inf = a.length - urg;
        K("alertasNota").textContent = a.length ? urg + " urgente" + (urg === 1 ? "" : "s") + " · " + inf + " aviso" + (inf === 1 ? "" : "s") : "Todo en orden";
        K("alertasNota").className = "nota " + (urg ? "baja" : "sube");
        K("alertasCab").textContent = a.length ? a.length + " abierta" + (a.length === 1 ? "" : "s") : "";
        $(".v-inicio-tira").classList.toggle("urg", urg > 0);
      }
      notaAlertas();

      // ---------- Gráfica (con esqueleto breve al entrar) ----------
      let tGraf = null;
      function pintarAhora(){
        const s = AG.sensor(sensorElegido), C = paleta();
        $(".v-inicio-ahora").innerHTML = activos().map(function(r, i){
          const ok = enRango(s, r.ahora[s.k]);
          return '<span style="--c:' + C[i % C.length] + '"' + (ok ? "" : ' class="fuera"') + "><b>" + r.id + "</b> " + AG.fmt(r.ahora[s.k], s.dec) + " " + AG.h(s.unidad) + (ok ? "" : " · fuera del óptimo") + "</span>"; }).join("");
      }
      function marcarChips(){
        [].forEach.call(el.querySelectorAll(".v-inicio-graf .chip"), function(c){ const on = c.dataset.k === sensorElegido; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        const s = AG.sensor(sensorElegido);
        $(".v-inicio-grafsub").textContent = s.nombre + " · una línea por robot activo";
      }
      function pintarGraf(){
        clearTimeout(tGraf); tGraf = null;
        const s = AG.sensor(sensorElegido), act = activos(), C = paleta();
        marcarChips();
        const lienzo = $(".v-inicio-lienzo");
        if (!act.length){ lienzo.innerHTML = '<div class="v-inicio-vacio"><b>No hay robots transmitiendo</b><p>Cuando un robot vuelva a estar activo, su línea aparece aquí.</p><a class="btn peq" href="#/robots">Ver robots</a></div>'; $(".v-inicio-ahora").innerHTML = ""; return; }
        AG.lineas(lienzo, { series: act.map(function(r, i){
          return { nombre: corto(r) + " (" + r.id + ")", color: C[i % C.length], datos: AG.serie(r.id, s.k, 24, 30), area: i === 0, unidad: s.unidad, dec: s.dec };
        }), alto: 250, unidad: s.unidad, dec: s.dec, ejeX: "hora", leyenda: true });
        pintarAhora();
      }
      el.querySelector(".v-inicio-graf .chips").addEventListener("click", function(e){
        const b = e.target.closest(".chip"); if (!b || (b.dataset.k === sensorElegido && !tGraf)) return;
        sensorElegido = b.dataset.k; pintarGraf();
      });
      marcarChips();
      $(".v-inicio-ahora").innerHTML = '<span class="v-inicio-esq" style="width:120px;height:14px"></span><span class="v-inicio-esq" style="width:120px;height:14px"></span>';
      $(".v-inicio-lienzo").innerHTML = '<div class="v-inicio-esq v-inicio-esqgraf" aria-hidden="true"></div><span class="v-inicio-sr">Cargando la gráfica</span>';
      tGraf = setTimeout(pintarGraf, 320);

      // ---------- Alertas ----------
      const lista = $(".v-inicio-lista"), resBox = $(".v-inicio-res");
      function itemAlerta(x){
        const urg = x.nivel === "alerta";
        return '<li class="v-inicio-al' + (urg ? " urg" : "") + '" data-id="' + x.id + '"><div class="v-inicio-alin">' +
          '<div class="v-inicio-alcab"><span class="est ' + (urg ? "alerta" : "activo") + '">' + (urg ? "Alerta" : "Aviso") + '</span><span class="tag">' + AG.h(x.hace) + "</span></div>" +
          "<b>" + AG.h(x.titulo) + "</b><p>" + AG.h(x.texto) + "</p>" +
          '<div class="v-inicio-alpie"><a class="v-inicio-alrob" href="#/robots/' + AG.h(x.robot) + '">Ver ' + AG.h(x.robot) + '</a><button type="button" class="btn peq" data-resolver="' + x.id + '">Marcar como resuelta</button></div>' +
          "</div></li>";
      }
      function pintarAlertas(){
        const a = abiertas();
        lista.innerHTML = a.length ? a.map(itemAlerta).join("") :
          '<li class="v-inicio-nada"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.5L16 9.5"/></svg><b>Todo en orden</b><p>No hay alertas abiertas en la finca. Te avisamos aquí si algo cambia.</p></li>';
        pintarResueltas();
      }
      function pintarResueltas(){
        const r = resueltas();
        resBox.hidden = !r.length;
        $(".v-inicio-resn").textContent = r.length;
        $(".v-inicio-reslista").innerHTML = r.map(function(x){
          return '<li><span>' + AG.h(x.titulo) + '</span><button type="button" class="btn peq" data-reabrir="' + x.id + '">Reabrir</button></li>';
        }).join("");
      }
      function cambiarCuenta(){
        const antes = vals.alertas; vals.alertas = abiertas().length;
        animarNum(K("alertas"), antes, vals.alertas, 0);
        notaAlertas(); pintarParte(); avisar();
      }
      pintarAlertas();
      lista.addEventListener("click", function(e){
        const b = e.target.closest("[data-resolver]"); if (!b) return;
        const al = AG.alertas.filter(function(x){ return String(x.id) === b.dataset.resolver; })[0];
        if (!al || al.resuelta) return;
        al.resuelta = true;
        const li = b.closest("li");
        li.style.maxHeight = li.scrollHeight + "px"; li.offsetHeight; li.classList.add("fuera");
        cambiarCuenta();
        AG.toast("Resolviste: " + al.titulo);
        timers.push(setTimeout(function(){ li.remove(); if (!abiertas().length) pintarAlertas(); else pintarResueltas(); }, 420));
      });
      resBox.addEventListener("click", function(e){
        const b = e.target.closest("[data-reabrir]"); if (!b) return;
        const al = AG.alertas.filter(function(x){ return String(x.id) === b.dataset.reabrir; })[0];
        if (!al) return;
        al.resuelta = false;
        pintarAlertas(); cambiarCuenta();
        const li = lista.querySelector('[data-id="' + al.id + '"]'); if (li) li.classList.add("vuelve");
        if (!resueltas().length && lista.querySelector("[data-resolver]")) lista.querySelector("[data-resolver]").focus();
        AG.toast("Reabriste: " + al.titulo);
      });

      // ---------- Mapa ----------
      const enMapa = AG.robots.filter(function(r){ return r.x != null && r.y != null; });
      const lienzoMapa = $(".v-inicio-lienzomapa"), ficha = $(".v-inicio-ficha"), chipsMapa = $(".v-inicio-mapachips");
      if (!robotElegido || !AG.robot(robotElegido) || AG.robot(robotElegido).x == null) robotElegido = enMapa.length ? enMapa[0].id : null;
      AG.mapa(lienzoMapa, enMapa, { sel: robotElegido, onElegir: function(r){ elegir(r.id); } });
      chipsMapa.innerHTML = enMapa.map(function(r){ return '<button type="button" class="chip" data-id="' + r.id + '" aria-pressed="false">' + r.id + "</button>"; }).join("");
      chipsMapa.addEventListener("click", function(e){ const b = e.target.closest(".chip"); if (b) elegir(b.dataset.id); });
      function elegir(id){
        robotElegido = id;
        [].forEach.call(lienzoMapa.querySelectorAll(".pt"), function(p){ p.classList.toggle("sel", p.dataset.id === id); });
        [].forEach.call(chipsMapa.querySelectorAll(".chip"), function(c){ const on = c.dataset.id === id; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        pintarFicha();
      }
      function pintarFicha(){
        const r = AG.robot(robotElegido);
        if (!r){ ficha.innerHTML = '<p class="v-inicio-vacio">Todavía no hay robots con ubicación. Cuando vincules uno, aparece en el mapa.</p>'; return; }
        const bajo = r.bateria < 20;
        ficha.innerHTML = '<div class="v-inicio-fin">' +
          '<div class="v-inicio-fcab"><span class="tag">' + r.id + '</span><span class="est ' + r.estado + '">' + AG.h(r.estado) + "</span></div>" +
          '<h3 class="serif">' + AG.h(corto(r)) + "</h3>" +
          '<p class="v-inicio-flug">' + AG.h(r.lugar) + (r.altitud ? " · " + AG.fmt(r.altitud) + " m" : "") + "</p>" +
          '<dl class="v-inicio-fdl"><div><dt>Cultivo</dt><dd>' + AG.h(r.cultivo) + "</dd></div>" +
          '<div><dt>Temperatura</dt><dd class="v-inicio-ftemp">' + AG.fmt(r.ahora.temp, 1) + " °C</dd></div>" +
          '<div class="ancho"><dt>Batería</dt><dd><span' + (bajo ? ' class="baja"' : "") + ">" + r.bateria + ' %</span><span class="barra"><i style="width:' + r.bateria + "%" + (bajo ? ";background:var(--teja)" : "") + '"></i></span></dd></div></dl>' +
          '<button type="button" class="btn prim peq" data-ver="' + r.id + '">Ver robot <span aria-hidden="true">→</span></button></div>';
      }
      ficha.addEventListener("click", function(e){ const b = e.target.closest("[data-ver]"); if (b) AG.ir("robots/" + b.dataset.ver); });
      if (robotElegido) elegir(robotElegido); else pintarFicha();

      // ---------- En vivo ----------
      const vivo = document.querySelector(".v-inicio-vivo"), vivoHora = document.querySelector(".v-inicio-vivohora");
      function marcarHora(){ if (vivoHora) vivoHora.textContent = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "America/Costa_Rica" }); }
      marcarHora();
      AG.cada(function(){
        activos().forEach(AG.moverAhora);
        const t = tempProm(), l = vals.lecturas + activos().length;
        animarNum(K("temp"), vals.temp, t, 1); vals.temp = t; notaTemp();
        animarNum(K("lecturas"), vals.lecturas, l, 0); vals.lecturas = l;
        if (!tGraf) pintarAhora();
        pintarParte();
        const dd = ficha.querySelector(".v-inicio-ftemp"), r = AG.robot(robotElegido);
        if (dd && r) dd.textContent = AG.fmt(r.ahora.temp, 1) + " °C";
        marcarHora();
        if (vivo){ vivo.classList.remove("late"); vivo.offsetWidth; vivo.classList.add("late"); }
        [].forEach.call(el.querySelectorAll(".v-inicio-ahora span"), function(s){ s.classList.remove("flash"); s.offsetWidth; s.classList.add("flash"); });
      }, 5000);

      return function(){ clearTimeout(tGraf); timers.forEach(clearTimeout); };
    }
  });

  function climaHtml(){
    const p = AG.pronostico[0], prox = AG.pronostico.slice(1, 4);
    return '<a class="caja oscura v-inicio-clima" href="#/clima" aria-label="Clima de hoy: ' + AG.h(CIELO[p.cielo] || p.cielo) + ", máxima " + p.max + " grados. Ver pronóstico de 7 días\">" +
      '<div class="v-inicio-ccab"><span class="tag">Clima de hoy · ' + AG.h(AG.usuario.ubicacion.split(",")[0]) + '</span><span class="v-inicio-cico">' + AG.iconoCielo(p.cielo) + "</span></div>" +
      '<b class="v-inicio-ctemp serif">' + p.max + '°<small>/ ' + p.min + "°</small></b>" +
      '<p class="v-inicio-ccielo">' + AG.h(CIELO[p.cielo] || p.cielo) + ", " + p.lluvia + " % de lluvia</p>" +
      '<dl class="v-inicio-cdl"><div><dt>Lluvia</dt><dd>' + p.mm + " mm</dd></div><div><dt>Viento</dt><dd>" + p.viento + " km/h</dd></div><div><dt>Humedad</dt><dd>" + p.hum + " %</dd></div></dl>" +
      '<div class="v-inicio-cprox">' + prox.map(function(d){ return '<div><span class="tag">' + AG.h(d.dia) + "</span>" + AG.iconoCielo(d.cielo) + "<b>" + d.max + "°</b><small>" + d.lluvia + " %</small></div>"; }).join("") + "</div>" +
      '<span class="v-inicio-cmas">Ver pronóstico de 7 días <span aria-hidden="true">→</span></span></a>';
  }
})();
