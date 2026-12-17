// Vista "inicio": la finca hoy (foto, parte del día, lecturas en vivo y clima), cifras con mini gráficas,
// gráfica de 24 h, medidores de suelo y batería, mapa con parcelas y alertas (resolver y reabrir).
(function(){
  const AG = window.AG;
  const CIELO = { sol: "Soleado", nublado: "Nublado", lluvia: "Lluvioso", mixto: "Sol y nubes" };
  const SENS_GRAF = ["temp", "hum", "suelo", "co2"];
  // Sensores que deciden si un robot está "en rango" en el parte del día
  const CLAVE = ["temp", "hum", "suelo", "co2"];
  // Lecturas que se muestran sobre la foto
  const HERO = ["temp", "hum", "suelo", "co2"];
  let sensorElegido = "temp";
  let robotElegido = null;

  // Colores de la paleta (con respaldo por si no se pueden leer las variables)
  function color(n, def){ try { return getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim() || def; } catch (e){ return def; } }
  function paleta(){ return [color("helecho", "#5f7f2b"), color("cielo", "#5b7f95"), color("musgo", "#24391a")]; }
  const COL = function(){ return { helecho: color("helecho", "#5f7f2b"), cielo: color("cielo", "#5b7f95"), teja: color("teja", "#b5512d"), musgo: color("musgo", "#24391a") }; };
  const reducido = function(){ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); };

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
    if (reducido()){ el.textContent = AG.fmt(hasta, dec); return; }
    dur = dur || 700; const t0 = performance.now();
    (function paso(t){ let k = Math.max(0, Math.min(1, (t - t0) / dur)); k = 1 - Math.pow(1 - k, 3); el.textContent = AG.fmt(desde + (hasta - desde) * k, dec); if (k < 1) requestAnimationFrame(paso); })(t0);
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
  // Robot principal de la finca: el primero activo en la ubicación del usuario, o el primero activo
  function principal(){
    const a = activos(), u = (AG.usuario.ubicacion || "").split(",")[0];
    return a.filter(function(r){ return r.lugar.indexOf(u) === 0; })[0] || a[0] || AG.robots[0] || null;
  }

  // Iconos pequeños de las cifras
  const ICO = {
    robots: AG.icono("robots"),
    lecturas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>',
    temp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 11v6"/></svg>',
    alerta: AG.icono("alerta"),
    gota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/></svg>',
    viento: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3"/></svg>'
  };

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
      const rp = principal();
      el.innerHTML = '<div class="v-inicio">' +
        heroHtml(rp) +
        '<section class="v-inicio-kpis" aria-label="La finca en cifras" style="--i:1">' +
          '<a class="v-inicio-kpi" href="#/robots"><span class="v-inicio-kcab"><span class="v-inicio-kico">' + ICO.robots + '</span><span class="tag">Robots activos</span></span>' +
            '<b class="v-inicio-knum"><span data-k="activos">0</span><small>de ' + AG.robots.length + "</small></b>" +
            '<span class="v-inicio-flota" data-k="flota"></span><span class="v-inicio-knota" data-k="activosNota"></span></a>' +
          '<a class="v-inicio-kpi" href="#/robots/' + AG.h(rp ? rp.id : "") + '"><span class="v-inicio-kcab"><span class="v-inicio-kico">' + ICO.lecturas + '</span><span class="tag">Lecturas de hoy</span></span>' +
            '<b class="v-inicio-knum"><span data-k="lecturas">0</span></b>' +
            '<span class="v-inicio-kbarras" data-k="barras" aria-hidden="true"></span><span class="v-inicio-knota">Una cada 5 min por robot activo</span></a>' +
          '<a class="v-inicio-kpi" href="#/clima"><span class="v-inicio-kcab"><span class="v-inicio-kico">' + ICO.temp + '</span><span class="tag">Temperatura promedio</span></span>' +
            '<b class="v-inicio-knum"><span data-k="temp">0</span><small>°C</small></b>' +
            '<span class="v-inicio-kchispa" data-k="tchispa" aria-hidden="true"></span><span class="v-inicio-knota" data-k="tempNota"></span></a>' +
          '<button type="button" class="v-inicio-kpi v-inicio-kal" data-cajon aria-label="Ver los avisos"><span class="v-inicio-kcab"><span class="v-inicio-kico">' + ICO.alerta + '</span><span class="tag">Alertas abiertas</span></span>' +
            '<b class="v-inicio-knum"><span data-k="alertas">0</span></b>' +
            '<span class="v-inicio-kmix" data-k="mix" aria-hidden="true"></span><span class="v-inicio-knota" data-k="alertasNota"></span></button>' +
        "</section>" +
        '<div class="v-inicio-fila" style="--i:2">' +
          '<section class="caja v-inicio-graf" aria-labelledby="vi-graf-t">' +
            '<div class="ct v-inicio-grafcab"><div><h2 id="vi-graf-t">Últimas 24 horas</h2><p class="v-inicio-grafsub"></p></div>' +
            '<div class="v-inicio-seg" role="group" aria-label="Sensor de la gráfica">' + SENS_GRAF.map(function(k){ const s = AG.sensor(k);
              return '<button type="button" class="v-inicio-segb" data-k="' + k + '" aria-pressed="false">' + AG.h(k === "suelo" ? "Suelo" : s.corto) + "</button>"; }).join("") + "</div></div>" +
            '<div class="v-inicio-ahora"></div><div class="v-inicio-lienzo"></div>' +
          "</section>" +
          '<section class="caja v-inicio-med" aria-labelledby="vi-med-t">' +
            '<div class="ct"><h2 id="vi-med-t">Suelo y energía</h2><a class="v-inicio-link" href="#/robots">Robots <span aria-hidden="true">→</span></a></div>' +
            '<p class="v-inicio-medsub">Humedad del suelo · óptimo 40–70 %</p>' +
            '<div class="v-inicio-anillos" data-k="anillos"></div>' +
            '<p class="v-inicio-medsub v-inicio-medsub2">Batería</p>' +
            '<ul class="v-inicio-bats" data-k="bats"></ul>' +
            '<a class="v-inicio-agua" href="#/clima"><span class="v-inicio-aguacab"><span>Lluvia prevista · 7 días</span><b data-k="aguaTot"></b></span><span class="v-inicio-aguabar" data-k="agua" aria-hidden="true"></span></a>' +
          "</section>" +
        "</div>" +
        '<div class="v-inicio-fila" style="--i:3">' +
          '<section class="caja v-inicio-mapa" aria-labelledby="vi-mapa-t">' +
            '<div class="ct"><div><h2 id="vi-mapa-t">Tus robots en el mapa</h2><p class="v-inicio-grafsub">Parcelas monitoreadas · tocá un punto</p></div><div class="v-inicio-seg v-inicio-mapachips" role="group" aria-label="Elegir robot"></div></div>' +
            '<div class="v-inicio-mapawrap"><div class="v-inicio-lienzomapa"><span class="v-inicio-leyenda"><span><i class="t-activo"></i>Activo</span><span><i class="t-mant"></i>Mantenimiento</span></span></div><div class="v-inicio-ficha" aria-live="polite"></div></div>' +
          "</section>" +
          '<section class="caja v-inicio-alertas" aria-labelledby="vi-al-t">' +
            '<div class="ct"><h2 id="vi-al-t">Alertas</h2><span class="v-inicio-cont" data-k="alertasCab"></span></div>' +
            '<ul class="v-inicio-lista"></ul>' +
            '<details class="v-inicio-res" hidden><summary><span>Resueltas hoy</span> <span class="v-inicio-resn"></span></summary><ul class="v-inicio-reslista"></ul></details>' +
          "</section>" +
        "</div>" +
      "</div>";

      const $ = function(s){ return el.querySelector(s); };
      const K = function(k){ return el.querySelector('[data-k="' + k + '"]'); };
      const vals = { activos: activos().length, lecturas: lecturasHoy(), temp: tempProm(), alertas: abiertas().length };
      const avisar = function(){ if (AG.actualizarAvisos) AG.actualizarAvisos(); };

      // ---------- Parte del día (sobre la foto) ----------
      let fraseActual = "";
      function pintarParte(){
        const p = parte();
        $(".v-inicio-partehora").textContent = AG.hora(new Date());
        const sec = $(".v-inicio-hero");
        sec.classList.remove("t-ok", "t-atento", "t-alerta"); sec.classList.add("t-" + p.tono);
        if (p.html === fraseActual) return;
        fraseActual = p.html;
        $(".v-inicio-frase").innerHTML = p.html;
        $(".v-inicio-pasos").innerHTML = p.pasos.map(function(x){
          return '<a class="v-inicio-paso t-' + x.tipo + '" href="#/' + AG.h(x.ir) + '"><i aria-hidden="true"></i><span>' + AG.h(x.txt) + '</span><span class="v-inicio-flecha" aria-hidden="true">→</span></a>';
        }).join("");
      }
      pintarParte();

      // Lecturas en vivo sobre la foto
      function pintarHeroLect(flash){
        if (!rp) return;
        HERO.forEach(function(k){
          const s = AG.sensor(k), v = rp.ahora[k], n = el.querySelector('.v-inicio-lect[data-s="' + k + '"]'); if (!n) return;
          const ok = enRango(s, v);
          n.classList.toggle("fuera", !ok);
          n.querySelector("b span").textContent = AG.fmt(v, s.dec);
          n.querySelector(".v-inicio-lest").textContent = ok ? "En rango" : (v < s.optimo[0] ? "Bajo" : "Alto");
          if (flash){ n.classList.remove("flash"); n.offsetWidth; n.classList.add("flash"); }
        });
      }
      pintarHeroLect(false);

      // ---------- Cifras ----------
      AG.contar(K("activos"), vals.activos, 0);
      AG.contar(K("lecturas"), vals.lecturas, 0);
      AG.contar(K("temp"), vals.temp, 1);
      AG.contar(K("alertas"), vals.alertas, 0);
      const otros = AG.robots.length - vals.activos;
      const mant = AG.robots.filter(function(r){ return r.estado === "mantenimiento"; }).length;
      K("activosNota").textContent = otros ? (mant ? mant + " en mantenimiento" : "") + (otros - mant ? (mant ? " · " : "") + (otros - mant) + " inactivo" + (otros - mant > 1 ? "s" : "") : "") : "Todos en línea";
      K("flota").innerHTML = AG.robots.map(function(r){ return '<span class="v-inicio-fr t-' + r.estado + '" title="' + AG.h(r.id + " · " + r.estado) + '"><i></i>' + AG.h(r.id) + "</span>"; }).join("");
      // Lecturas por hora (últimas 12 h): barras pequeñas
      (function(){
        const R = AG.rnd(4242), n = activos().length || 1, h = ahoraCR().h, barras = [];
        for (let i = 11; i >= 0; i--){ const hr = (h - i + 24) % 24, falta = R() > .82 ? 1 + Math.floor(R() * 3) : 0; barras.push({ h: hr, v: Math.max(0, 12 * n - falta) }); }
        const mx = 12 * n;
        K("barras").innerHTML = barras.map(function(b, i){ return '<i style="height:' + Math.max(12, b.v / mx * 100).toFixed(0) + '%"' + (i === barras.length - 1 ? ' class="ult"' : "") + ' title="' + b.h + ':00 · ' + b.v + ' lecturas"></i>'; }).join("");
      })();
      // Temperatura promedio de 24 h
      (function(){
        const a = activos(); if (!a.length){ K("tchispa").innerHTML = ""; return; }
        const series = a.map(function(r){ return AG.serie(r.id, "temp", 24, 60); });
        const prom = series[0].map(function(p, i){ return { v: series.reduce(function(s, x){ return s + x[i].v; }, 0) / series.length }; });
        K("tchispa").innerHTML = AG.chispa(prom, COL().helecho, 200, 44, true);
      })();
      function notaTemp(){
        const n = K("tempNota"), t = vals.temp, ok = enRango(sensT, t);
        n.className = "v-inicio-knota " + (ok ? "sube" : "baja");
        n.textContent = (ok ? "Dentro" : "Fuera") + " del óptimo (" + sensT.optimo[0] + "–" + sensT.optimo[1] + " °C)";
      }
      notaTemp();
      function notaAlertas(){
        const a = abiertas(), urg = a.filter(function(x){ return x.nivel === "alerta"; }).length, inf = a.length - urg;
        K("alertasNota").textContent = a.length ? urg + " urgente" + (urg === 1 ? "" : "s") + " · " + inf + " aviso" + (inf === 1 ? "" : "s") : "Todo en orden";
        K("alertasCab").textContent = a.length ? a.length + " abierta" + (a.length === 1 ? "" : "s") : "";
        K("mix").innerHTML = a.length ? '<i class="u" style="flex:' + urg + '"></i><i class="a" style="flex:' + inf + '"></i>' : '<i class="ok" style="flex:1"></i>';
        $(".v-inicio-kal").classList.toggle("urg", urg > 0);
      }
      notaAlertas();

      // ---------- Medidores: humedad del suelo y batería ----------
      const sSuelo = AG.sensor("suelo");
      function pintarMedidores(){
        const c = COL();
        K("anillos").innerHTML = AG.robots.filter(function(r){ return r.lecturas; }).map(function(r){
          const v = r.ahora.suelo, ok = enRango(sSuelo, v), act = r.estado === "activo";
          const col = !act ? c.cielo : ok ? c.helecho : c.teja;
          return '<a class="v-inicio-anillo' + (act ? "" : " pausa") + '" href="#/robots/' + AG.h(r.id) + '" aria-label="' + AG.h(r.id) + ": suelo " + AG.fmt(v) + ' %">' +
            AG.medidor(v, { min: 0, max: 100, color: col, unidad: "%", rango: sSuelo.optimo }) +
            '<span class="v-inicio-anid"><b>' + AG.h(r.id) + "</b>" + (act ? (ok ? "En rango" : v < sSuelo.optimo[0] ? "Seco" : "Húmedo") : "Última lectura") + "</span></a>";
        }).join("");
        K("bats").innerHTML = AG.robots.map(function(r){
          const bajo = r.bateria < 20;
          return '<li><span class="v-inicio-batid">' + AG.h(r.id) + '</span><span class="v-inicio-batbar' + (bajo ? " baja" : "") + '"><i style="width:' + r.bateria + '%"></i></span><b class="' + (bajo ? "baja" : "") + '">' + r.bateria + " %</b></li>";
        }).join("");
      }
      pintarMedidores();
      // Lluvia prevista de la semana (barras en azul cielo)
      (function(){
        const p = AG.pronostico, mx = Math.max.apply(0, p.map(function(d){ return d.mm; })) || 1, tot = p.reduce(function(x, d){ return x + d.mm; }, 0);
        K("aguaTot").textContent = AG.fmt(tot) + " mm";
        K("agua").innerHTML = p.map(function(d, i){ return '<span class="' + (d.mm >= 10 ? "fuerte" : "") + '"><i style="height:' + Math.max(4, d.mm / mx * 44).toFixed(0) + 'px"></i><small>' + (i ? AG.h(d.dia).charAt(0) : "H") + "</small></span>"; }).join("");
      })();

      // ---------- Gráfica (con esqueleto breve al entrar) ----------
      let tGraf = null;
      function pintarAhora(){
        const s = AG.sensor(sensorElegido), C = paleta();
        $(".v-inicio-ahora").innerHTML = activos().map(function(r, i){
          const ok = enRango(s, r.ahora[s.k]);
          return '<span style="--c:' + C[i % C.length] + '"' + (ok ? "" : ' class="fuera"') + "><em>" + AG.h(corto(r)) + "</em><b>" + AG.fmt(r.ahora[s.k], s.dec) + "<small>" + AG.h(s.unidad) + "</small></b>" + (ok ? "" : '<small class="v-inicio-fueratxt">fuera del óptimo</small>') + "</span>"; }).join("");
      }
      function marcarChips(){
        [].forEach.call(el.querySelectorAll(".v-inicio-graf .v-inicio-segb"), function(c){ const on = c.dataset.k === sensorElegido; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        const s = AG.sensor(sensorElegido);
        $(".v-inicio-grafsub").textContent = s.nombre + " · óptimo " + AG.fmt(s.optimo[0]) + "–" + AG.fmt(s.optimo[1]) + " " + s.unidad;
      }
      function pintarGraf(){
        clearTimeout(tGraf); tGraf = null;
        const s = AG.sensor(sensorElegido), act = activos(), C = paleta();
        marcarChips();
        const lienzo = $(".v-inicio-lienzo");
        if (!act.length){ lienzo.innerHTML = '<div class="v-inicio-vacio"><b>No hay robots transmitiendo</b><p>Cuando un robot vuelva a estar activo, su línea aparece aquí.</p><a class="btn peq" href="#/robots">Ver robots</a></div>'; $(".v-inicio-ahora").innerHTML = ""; return; }
        AG.lineas(lienzo, { series: act.map(function(r, i){
          return { nombre: corto(r) + " (" + r.id + ")", color: C[i % C.length], datos: AG.serie(r.id, s.k, 24, 30), area: true, unidad: s.unidad, dec: s.dec };
        }), alto: 250, unidad: s.unidad, dec: s.dec, ejeX: "hora", leyenda: true });
        pintarAhora();
      }
      el.querySelector(".v-inicio-graf .v-inicio-seg").addEventListener("click", function(e){
        const b = e.target.closest(".v-inicio-segb"); if (!b || (b.dataset.k === sensorElegido && !tGraf)) return;
        sensorElegido = b.dataset.k; pintarGraf();
      });
      marcarChips();
      $(".v-inicio-ahora").innerHTML = '<span class="v-inicio-esq" style="width:150px;height:38px"></span><span class="v-inicio-esq" style="width:150px;height:38px"></span>';
      $(".v-inicio-lienzo").innerHTML = '<div class="v-inicio-esq v-inicio-esqgraf" aria-hidden="true"></div><span class="v-inicio-sr">Cargando la gráfica</span>';
      tGraf = setTimeout(pintarGraf, 320);

      // ---------- Alertas ----------
      const lista = $(".v-inicio-lista"), resBox = $(".v-inicio-res");
      function itemAlerta(x){
        const urg = x.nivel === "alerta";
        return '<li class="v-inicio-al' + (urg ? " urg" : " inf") + '" data-id="' + x.id + '"><div class="v-inicio-alin">' +
          '<span class="v-inicio-alico" aria-hidden="true">' + (urg ? ICO.alerta : AG.iconoCielo("lluvia")) + "</span>" +
          '<div class="v-inicio-altxt"><div class="v-inicio-alcab"><b>' + AG.h(x.titulo) + '</b><span class="v-inicio-alhace">' + AG.h(x.hace) + "</span></div>" +
          "<p>" + AG.h(x.texto) + "</p>" +
          '<div class="v-inicio-alpie"><span class="est ' + (urg ? "alerta" : "info") + '">' + (urg ? "Alerta" : "Aviso") + '</span><a class="v-inicio-alrob" href="#/robots/' + AG.h(x.robot) + '">Ver ' + AG.h(x.robot) + '</a><button type="button" class="v-inicio-alok" data-resolver="' + x.id + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4L19 7"/></svg>Resolver</button></div>' +
          "</div></div></li>";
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
      const capaMapa = document.createElement("div"); capaMapa.className = "v-inicio-capamapa"; lienzoMapa.insertBefore(capaMapa, lienzoMapa.firstChild);
      AG.mapa(capaMapa, enMapa, { sel: robotElegido, vista: "92 46 116 76", onElegir: function(r){ elegir(r.id); } });
      const svgMapa = capaMapa.querySelector("svg"); if (svgMapa) svgMapa.setAttribute("preserveAspectRatio", "xMidYMid slice");
      chipsMapa.innerHTML = enMapa.map(function(r){ return '<button type="button" class="v-inicio-segb" data-id="' + r.id + '" aria-pressed="false">' + r.id + "</button>"; }).join("");
      chipsMapa.addEventListener("click", function(e){ const b = e.target.closest(".v-inicio-segb"); if (b) elegir(b.dataset.id); });
      function elegir(id){
        robotElegido = id;
        [].forEach.call(lienzoMapa.querySelectorAll(".pt"), function(p){ p.classList.toggle("sel", p.dataset.id === id); });
        [].forEach.call(chipsMapa.querySelectorAll(".v-inicio-segb"), function(c){ const on = c.dataset.id === id; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        pintarFicha();
      }
      function pintarFicha(){
        const r = AG.robot(robotElegido);
        if (!r){ ficha.innerHTML = '<p class="v-inicio-vacio">Todavía no hay robots con ubicación. Cuando vincules uno, aparece en el mapa.</p>'; return; }
        const bajo = r.bateria < 20;
        ficha.innerHTML = '<div class="v-inicio-fin">' +
          '<div class="v-inicio-fcab"><span class="tag">' + r.id + " · " + AG.h(r.cultivo) + '</span><span class="est ' + r.estado + '">' + AG.h(r.estado) + "</span></div>" +
          '<h3>' + AG.h(corto(r)) + "</h3>" +
          '<p class="v-inicio-flug">' + AG.h(r.lugar) + (r.altitud ? " · " + AG.fmt(r.altitud) + " m s. n. m." : "") + "</p>" +
          '<dl class="v-inicio-fdl">' +
            '<div><dt>Temperatura</dt><dd class="v-inicio-ftemp">' + AG.fmt(r.ahora.temp, 1) + " °C</dd></div>" +
            '<div><dt>Suelo</dt><dd class="v-inicio-fsuelo' + (enRango(sSuelo, r.ahora.suelo) ? "" : " baja") + '">' + AG.fmt(r.ahora.suelo) + " %</dd></div>" +
            '<div class="ancho"><dt>Batería <span' + (bajo ? ' class="baja"' : "") + ">" + r.bateria + ' %</span></dt><dd><span class="v-inicio-batbar' + (bajo ? " baja" : "") + '"><i style="width:' + r.bateria + '%"></i></span></dd></div></dl>' +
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
        pintarParte(); pintarHeroLect(true); pintarMedidores();
        const r = AG.robot(robotElegido), dd = ficha.querySelector(".v-inicio-ftemp"), ds = ficha.querySelector(".v-inicio-fsuelo");
        if (dd && r) dd.textContent = AG.fmt(r.ahora.temp, 1) + " °C";
        if (ds && r) ds.textContent = AG.fmt(r.ahora.suelo) + " %";
        marcarHora();
        if (vivo){ vivo.classList.remove("late"); vivo.offsetWidth; vivo.classList.add("late"); }
        [].forEach.call(el.querySelectorAll(".v-inicio-ahora span"), function(s){ s.classList.remove("flash"); s.offsetWidth; s.classList.add("flash"); });
      }, 5000);

      return function(){ clearTimeout(tGraf); timers.forEach(clearTimeout); };
    }
  });

  // ---------- La finca hoy: foto, parte del día, lecturas y clima ----------
  function heroHtml(rp){
    const p = AG.pronostico[0], prox = AG.pronostico.slice(1, 4), u = AG.usuario;
    const lect = rp ? HERO.map(function(k){ const s = AG.sensor(k);
      return '<div class="v-inicio-lect" data-s="' + k + '"><span class="v-inicio-lnom">' + AG.h(k === "suelo" ? "Suelo" : s.corto) + '</span><b><span>' + AG.fmt(rp.ahora[k], s.dec) + "</span><small>" + AG.h(s.unidad) + '</small></b><span class="v-inicio-lest"></span></div>'; }).join("") : "";
    return '<section class="v-inicio-hero" aria-labelledby="vi-parte-t" style="--i:0">' +
      '<div class="v-inicio-hcont">' +
        '<p class="v-inicio-htag"><span class="v-inicio-hvivo"><i aria-hidden="true"></i>Hoy en Finca ' + AG.h(u.finca) + '</span><span class="v-inicio-hsep" aria-hidden="true"></span>Parte del día · <span class="v-inicio-partehora"></span></p>' +
        '<h2 id="vi-parte-t" class="v-inicio-frase" aria-live="polite"></h2>' +
        '<div class="v-inicio-pasos"></div>' +
        (rp ? '<div class="v-inicio-lects" aria-label="Lecturas en vivo de ' + AG.h(rp.id) + '"><p class="v-inicio-lfuente">' + AG.h(rp.id) + " · " + AG.h(corto(rp)) + "</p><div class=\"v-inicio-lgrid\">" + lect + "</div></div>" : "") +
      "</div>" +
      '<a class="v-inicio-clima" href="#/clima" aria-label="Clima de hoy: ' + AG.h(CIELO[p.cielo] || p.cielo) + ", máxima " + p.max + ' grados. Ver pronóstico de 7 días">' +
        '<span class="v-inicio-ccab"><span class="v-inicio-ctag">Clima · ' + AG.h(u.ubicacion.split(",")[0]) + '</span><span class="v-inicio-cico">' + AG.iconoCielo(p.cielo) + "</span></span>" +
        '<b class="v-inicio-ctemp">' + p.max + "°<small>/ " + p.min + "°</small></b>" +
        '<span class="v-inicio-ccielo">' + AG.h(CIELO[p.cielo] || p.cielo) + "</span>" +
        '<span class="v-inicio-cdl"><span>' + ICO.gota + p.lluvia + " %</span><span>" + ICO.viento + p.viento + " km/h</span></span>" +
        '<span class="v-inicio-cprox">' + prox.map(function(d){ return '<span class="' + (d.mm >= 10 ? "moja" : "") + '"><small>' + AG.h(d.dia) + "</small>" + AG.iconoCielo(d.cielo) + "<b>" + d.max + "°</b></span>"; }).join("") + "</span>" +
        '<span class="v-inicio-cmas">Pronóstico de 7 días <span aria-hidden="true">→</span></span>' +
      "</a>" +
    "</section>";
  }
})();
