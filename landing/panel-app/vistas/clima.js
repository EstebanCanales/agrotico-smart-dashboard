// Vista "clima": condiciones de hoy, ventanas para trabajar, pronóstico de 7 días, simulador de lluvia y aptitud por cultivo.
(function(){
  var AG = window.AG;
  var H = AG.h;

  var CIELO = { sol: "Soleado", nublado: "Nublado", lluvia: "Lluvioso", mixto: "Sol y nubes" };
  var DIAS = { "Lun": "Lunes", "Mar": "Martes", "Mié": "Miércoles", "Jue": "Jueves", "Vie": "Viernes", "Sáb": "Sábado", "Dom": "Domingo" };
  var SUELOS = {
    arcilloso: { nombre: "Arcilloso", tau: 40, infil: 12, nota: "retiene mucha agua y drena lento" },
    franco:    { nombre: "Franco",    tau: 55, infil: 25, nota: "equilibra retención y drenaje" },
    arenoso:   { nombre: "Arenoso",   tau: 90, infil: 45, nota: "drena rápido y retiene poco" }
  };
  var TAREAS = {
    fumigar:  { nombre: "Fumigar",  verbo: "fumigar",  regla: "Cuatro horas seguidas con menos de 30 % de lluvia, viento bajo 12 km/h y sin calor fuerte; el día no puede traer más de 8 mm." },
    cosechar: { nombre: "Cosechar", verbo: "cosechar", regla: "Horas de luz con menos de 35 % de lluvia; con más de 15 mm en el día el terreno queda muy pesado." },
    regar:    { nombre: "Regar",    verbo: "regar",    regla: "Temprano en la mañana o al final de la tarde, en días casi secos y solo si el suelo está bajo el rango del cultivo." }
  };
  var MAX_MM = 120;

  // Estado que se conserva mientras la persona navega
  var st = { robot: "AS01", dia: 0, mm: null, suelo: "franco", orden: "apto", cultivoSel: null, tarea: "fumigar" };

  // Colores de las variables de shell (para las gráficas que piden un color como atributo SVG)
  function cv(n){ try { return getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim() || "currentColor"; } catch (e){ return "currentColor"; } }
  function suma(l, f){ return l.reduce(function(s, x){ return s + f(x); }, 0); }
  function horaCR(){ var d = new Date(); return (d.getUTCHours() - 6 + 24) % 24 + d.getUTCMinutes() / 60; }

  function cieloHoy(r){
    var a = r.ahora;
    if (a.lluvia >= 2) return "lluvia";
    if (a.hum >= 85) return "nublado";
    if (a.lux > 35000 && a.uv >= 7) return "mixto";
    return AG.pronostico[0].cielo;
  }

  // ---------- Sol: amanecer y atardecer aproximados (fórmula de la NOAA) en hora de Costa Rica ----------
  function sol(fecha, lat, lng){
    var y = fecha.getUTCFullYear(), n = Math.round((Date.UTC(y, fecha.getUTCMonth(), fecha.getUTCDate()) - Date.UTC(y, 0, 0)) / 86400000);
    var g = 2 * Math.PI / 365 * (n - 1), rad = Math.PI / 180;
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var de = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(de)) - Math.tan(lat * rad) * Math.tan(de)) / rad;
    return { sale: 720 - 4 * (lng + ha) - eq - 360, pone: 720 - 4 * (lng - ha) - eq - 360 };
  }
  function hm(min){ return AG.hora(Date.UTC(2026, 0, 1) + (min + 360) * 60000); }
  function duracion(min){ var h = Math.floor(min / 60), m = Math.round(min % 60); return h + " h " + m + " min"; }

  // El pronóstico base es de Orosi; se ajusta para cada robot según su temperatura y humedad actual.
  function pronosticoDe(r){
    var base = AG.robot("AS01") || r;
    var dt = r.ahora.temp - base.ahora.temp;
    var f = Math.max(.6, 1 + (r.ahora.hum - base.ahora.hum) / 30);
    var hoy = new Date(); hoy.setHours(12, 0, 0, 0);
    return AG.pronostico.map(function(d, i){
      var t = new Date(hoy.getTime() + i * 86400000);
      return { dia: d.dia, t: t, cielo: d.cielo, sol: sol(t, r.lat, r.lng),
        max: Math.round(d.max + dt), min: Math.round(d.min + dt),
        lluvia: Math.min(95, Math.round(d.lluvia * (f > 1 ? Math.sqrt(f) : f))),
        mm: Math.round(d.mm * f), viento: Math.round(d.viento * (r.ahora.viento / base.ahora.viento)),
        hum: Math.min(98, Math.round(d.hum + (r.ahora.hum - base.ahora.hum) * .7)) };
    });
  }

  // ---------- Ventanas para trabajar: perfil por hora deducido del pronóstico diario ----------
  // En el Valle Central y las zonas altas la lluvia suele llegar después del mediodía.
  function forma(h, cielo){
    if (cielo === "lluvia") h += 1;
    if (h < 10) return .2; if (h < 12) return .2 + (h - 10) * .2; if (h < 13) return .8;
    if (h < 17) return 1; if (h < 19) return .8 - (h - 17) * .15; return .35;
  }
  function horas(d){
    var out = [];
    for (var h = 0; h < 24; h++){
      var p = Math.min(98, Math.round(d.lluvia * forma(h, d.cielo)));
      var v = d.viento * (.55 + .75 * Math.max(0, Math.sin((h - 7) / 12 * Math.PI)));
      var t = h >= 5 && h <= 21 ? d.min + (d.max - d.min) * Math.max(0, Math.sin((h - 5) / 16 * Math.PI)) : d.min;
      var luz = h * 60 >= d.sol.sale - 15 && (h + 1) * 60 <= d.sol.pone + 15;
      out.push({ h: h, p: p, v: v, t: t, luz: luz });
    }
    return out;
  }
  function ventanas(r, pron){
    var c = cultivoDe(r.cultivo), rango = c ? c.suelo : AG.sensor("suelo").optimo, ya = horaCR();
    var sueloAlto = r.ahora.suelo > rango[1];
    return pron.map(function(d, i){
      var hs = horas(d), previo = i ? pron[i - 1].mm : 0, res = {};
      Object.keys(TAREAS).forEach(function(k){
        var motivo = null;
        if (k === "fumigar" && d.mm > 8) motivo = "Mucha lluvia";
        if (k === "cosechar" && d.mm > 15) motivo = "Terreno pesado";
        if (k === "regar"){ if (sueloAlto) motivo = "Suelo húmedo"; else if (d.mm > 2 || previo >= 10) motivo = "Ya llueve"; }
        var ok = hs.map(function(x){
          if (motivo || !x.luz || (i === 0 && x.h < Math.ceil(ya))) return false;
          if (k === "fumigar"){ for (var j = 0; j < 4; j++){ var y = hs[x.h + j]; if (!y || y.p >= 30) return false; } return x.v < 12 && x.t <= 26; }
          if (k === "cosechar") return x.p < 35;
          return x.p < 30 && (x.h <= 8 || x.h >= 16);
        });
        var mejor = null, ini = -1;
        for (var h = 0; h <= 24; h++){
          if (h < 24 && ok[h]){ if (ini < 0) ini = h; }
          else if (ini >= 0){ if (!mejor || h - ini > mejor.fin - mejor.ini) mejor = { ini: ini, fin: h }; ini = -1; }
        }
        var largo = mejor ? mejor.fin - mejor.ini : 0;
        res[k] = { ok: ok, mejor: mejor, nivel: largo >= (k === "regar" ? 2 : 3) ? "buena" : largo ? "corta" : "no", motivo: motivo || (i === 0 && ya > 17 ? "Ya pasó" : "Sin ventana") };
      });
      res.hs = hs;
      return res;
    });
  }
  function hTxt(h){ h = (h + 24) % 24; return h === 0 ? "12 a. m." : h < 12 ? h + " a. m." : h === 12 ? "12 m." : (h - 12) + " p. m."; }
  function rangoTxt(w){
    if (!w) return "";
    var a = w.ini, b = w.fin, mismo = (a < 12) === (b < 12) && b !== 12;
    return mismo ? (a % 12 || 12) + " a " + hTxt(b) : hTxt(a) + " a " + hTxt(b);
  }
  function nombreDia(pron, i){ return i === 0 ? "hoy" : i === 1 ? "mañana" : (DIAS[pron[i].dia] || pron[i].dia).toLowerCase() + " " + AG.fecha(pron[i].t, { day: "numeric" }); }

  function cultivoDe(nombre){ for (var i = 0; i < AG.cultivos.length; i++) if (AG.cultivos[i].nombre === nombre) return AG.cultivos[i]; }
  function rangoAltitud(txt){ var p = String(txt).replace(/\./g, "").replace(/[^\d–-]/g, "").split(/[–-]/); return [+p[0] || 0, +p[1] || 0]; }
  function puntaje(v, rango){
    var a = rango[0], b = rango[1];
    if (v >= a && v <= b) return 100;
    var d = v < a ? a - v : v - b, w = Math.max(b - a, 1);
    return Math.max(0, Math.round(100 - d / w * 120));
  }
  function aptitud(c, r){
    var alt = rangoAltitud(c.altitud);
    var f = { temp: puntaje(r.ahora.temp, c.temp), hum: puntaje(r.ahora.hum, c.hum), suelo: puntaje(r.ahora.suelo, c.suelo), alt: puntaje(r.altitud, alt) };
    return { f: f, alt: alt, total: Math.round(f.temp * .3 + f.hum * .2 + f.suelo * .25 + f.alt * .25) };
  }
  function tonoApt(p){ return p >= 85 ? "var(--helecho)" : p >= 60 ? "var(--cielo)" : "rgb(23 32 15/.4)"; }
  function textoApt(p){ return p >= 85 ? "Muy apto" : p >= 60 ? "Apto con manejo" : "Poco apto"; }

  function queHacer(d){
    if (d.lluvia >= 70) return "No apliqués fungicidas ni abono ese día: la lluvia los lava. Revisá drenajes y canales antes de que empiece.";
    if (d.lluvia <= 20 && d.mm <= 1) return "Buen día para cosechar, fumigar o hacer labores de campo. Si el suelo está seco, regá temprano en la mañana.";
    if (d.viento >= 13) return "Viento fuerte: evitá fumigar porque el producto se dispersa. Revisá tutores y techos.";
    return "Día mixto: aprovechá la mañana para trabajar, en la zona la lluvia suele llegar después de la 1 p. m.";
  }

  function simular(r, mm, tipo){
    var s = SUELOS[tipo], base = r.ahora.suelo;
    var hum = base + (95 - base) * (1 - Math.exp(-mm / s.tau));
    var ratio = mm / s.infil;
    var riesgo = ratio < .6 ? 0 : ratio < 1.1 ? 1 : 2;
    if (hum > 85 && riesgo < 2) riesgo++;
    var c = cultivoDe(r.cultivo), rango = c ? c.suelo : AG.sensor("suelo").optimo;
    var rec;
    if (hum < rango[0]){
      var litros = Math.ceil((((rango[0] + rango[1]) / 2) - hum) * 2);
      rec = "Regá. Con " + AG.fmt(mm) + " mm el suelo quedaría en " + AG.fmt(hum) + " %, debajo del " + rango[0] + " % que necesita " + (c ? c.nombre.toLowerCase() : "el cultivo") + ". Aplicá unos " + litros + " L/m² temprano en la mañana para llevarlo a la mitad del rango.";
    } else if (hum <= rango[1]){
      rec = "No hace falta regar. El suelo quedaría en " + AG.fmt(hum) + " %, dentro del rango de " + rango[0] + " a " + rango[1] + " %. Revisá la lectura del robot de nuevo en dos días.";
    } else {
      rec = "No regués. El suelo quedaría en " + AG.fmt(hum) + " %, arriba del " + rango[1] + " %. " + (riesgo === 2 ? "Abrí drenajes, evitá pasar maquinaria y posponé el abono hasta que baje el agua." : "Dejá que drene y vigilá hongos en la base de las plantas.");
    }
    return { hum: hum, riesgo: riesgo, ratio: ratio, rango: rango, rec: rec, cultivo: c };
  }

  function exportar(){
    var r = AG.robot(st.robot) || AG.robots[0], pron = pronosticoDe(r), vs = ventanas(r, pron);
    var filas = [["Robot", "Lugar", "Día", "Fecha", "Cielo", "Máxima (°C)", "Mínima (°C)", "Prob. lluvia (%)", "Lluvia (mm)", "Viento (km/h)", "Humedad (%)", "Amanecer", "Atardecer", "Fumigar", "Cosechar", "Regar"]];
    pron.forEach(function(d, i){
      var v = vs[i], w = function(k){ return v[k].mejor ? rangoTxt(v[k].mejor) : v[k].motivo; };
      filas.push([r.id, r.lugar, DIAS[d.dia] || d.dia, AG.fecha(d.t, { year: "numeric" }), CIELO[d.cielo], d.max, d.min, d.lluvia, d.mm, d.viento, d.hum, hm(d.sol.sale), hm(d.sol.pone), w("fumigar"), w("cosechar"), w("regar")]);
    });
    if (AG.exportarCSV) AG.exportarCSV("pronostico-" + r.id.toLowerCase() + ".csv", filas);
    else AG.toast("La exportación no está disponible en este momento");
  }

  AG.registrar("clima", {
    titulo: "Clima", tag: "Pronóstico y suelo", sub: "Cómo viene la semana en cada finca y qué hacer con el agua.", icono: "clima",
    cabecera: function(){ return { tag: "Pronóstico y suelo", titulo: "Clima de la <em>semana</em>", sub: "Cómo viene la semana en cada finca y cuándo conviene trabajar.", tituloPlano: "Clima" }; },
    acciones: function(cont){
      var b = AG.el('<button type="button" class="btn peq">Exportar pronóstico</button>');
      b.addEventListener("click", exportar);
      cont.appendChild(b);
    },
    render: function(el){
      var root = AG.el('<div class="v-clima"></div>');
      el.appendChild(root);
      root.innerHTML =
        '<div class="vc-robots chips" role="group" aria-label="Robot o finca"></div>' +
        '<div class="vc-mant"></div>' +
        '<div class="grid g21 vc-arriba">' +
          '<section class="caja oscura vc-hoy" aria-label="Clima de hoy"></section>' +
          '<section class="caja vc-detalle" aria-live="polite"></section>' +
        '</div>' +
        '<div class="grid vc-medio">' +
          '<section class="caja vc-semana"><div class="ct"><div><span class="tag">Pronóstico</span><h2>Próximos 7 días</h2></div><span class="vc-pista">Tocá un día para ver el detalle</span></div><div class="vc-tira" role="group" aria-label="Días de la semana"></div></section>' +
          '<section class="caja vc-lluvia"><div class="ct"><div><span class="tag">Milímetros por día</span><h2>Lluvia esperada</h2></div><span class="vc-semana-tot"></span></div><div class="vc-barras"></div></section>' +
        '</div>' +
        '<section class="caja vc-vent">' +
          '<div class="ct vc-vent-ct"><div><span class="tag">Deducidas del pronóstico por hora</span><h2>Ventanas para trabajar</h2></div><div class="chips vc-tareas" role="group" aria-label="Labor"></div></div>' +
          '<p class="vc-vent-lead"></p>' +
          '<div class="scroll-x"><div class="vc-vent-g"></div></div>' +
          '<div class="vc-horas"></div>' +
          '<p class="vc-nota vc-regla"></p>' +
        '</section>' +
        '<section class="caja vc-temps"><div class="ct"><div><span class="tag">Grados Celsius</span><h2>Temperatura de la semana</h2></div><span class="vc-temps-r"></span></div><div class="vc-lineas"></div></section>' +
        '<section class="caja vc-sim">' +
          '<div class="ct"><div><span class="tag">Con la lectura actual del suelo</span><h2>Simulador de lluvia</h2></div></div>' +
          '<div class="vc-sim-grid">' +
            '<div class="vc-sim-ctrl">' +
              '<div class="campo"><label for="vcMmN">Lluvia acumulada (mm)</label>' +
                '<div class="vc-mm-fila"><input type="range" class="vc-rango" min="0" max="' + MAX_MM + '" step="1" aria-label="Lluvia acumulada en milímetros"><input type="number" id="vcMmN" class="input vc-mm-in" min="0" max="' + MAX_MM + '" step="1" inputmode="numeric" aria-describedby="vcMmErr"></div>' +
                '<p class="vc-err" id="vcMmErr" role="alert" hidden></p></div>' +
              '<div class="vc-presets"><button type="button" class="btn peq" data-pre="dia">Usar el día elegido</button><button type="button" class="btn peq" data-pre="semana">Usar toda la semana</button><button type="button" class="btn peq" data-pre="cero">Sin lluvia</button></div>' +
              '<div class="campo"><label>Tipo de suelo</label><div class="chips vc-suelos" role="group" aria-label="Tipo de suelo"></div><p class="vc-suelo-nota"></p></div>' +
            '</div>' +
            '<div class="vc-sim-res" aria-live="polite"></div>' +
          '</div>' +
        '</section>' +
        '<section class="caja vc-cult">' +
          '<div class="ct vc-cult-ct"><div><h2>Condiciones óptimas por cultivo</h2><p class="vc-cult-sub"></p></div><div class="chips vc-orden" role="group" aria-label="Ordenar">' +
            '<button type="button" class="chip" data-o="apto">Más apto primero</button><button type="button" class="chip" data-o="menos">Menos apto primero</button><button type="button" class="chip" data-o="az">A–Z</button></div></div>' +
          '<div class="scroll-x"><table class="tabla vc-tabla"><thead><tr><th>Cultivo</th><th>Temperatura</th><th>Humedad</th><th>Suelo</th><th>Altitud</th><th>Aptitud</th></tr></thead><tbody></tbody></table></div>' +
          '<div class="vc-cult-det"></div>' +
        '</section>';
      [].forEach.call(root.children, function(c, i){ c.style.setProperty("--n", i); });

      var q = function(s){ return root.querySelector(s); };
      var r, pron, vent, carga = 0, esperas = [];
      function despues(fn, ms){ esperas.push(setTimeout(fn, ms)); }
      function sk(lineas, alto){ var h = ""; for (var i = 0; i < lineas; i++) h += '<span class="vc-sk" style="height:' + (alto || 14) + "px;width:" + (i === lineas - 1 ? 62 : 100) + '%"></span>'; return '<div class="vc-sk-w" aria-hidden="true">' + h + "</div>"; }

      function pintarRobots(){
        q(".vc-robots").innerHTML = AG.robots.map(function(x){
          var on = x.id === st.robot;
          return '<button type="button" class="chip' + (on ? " on" : "") + '" data-r="' + x.id + '" aria-pressed="' + on + '"><span class="vc-pt ' + H(x.estado) + '"></span>' + H(x.id) + " · " + H(x.lugar.split(",")[0]) + "</button>";
        }).join("");
      }

      // Icono de una hora: luna de noche, nube con lluvia si la probabilidad es alta
      var LUNA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg>';
      function icHora(y){ return y.p >= 55 ? AG.iconoCielo("lluvia") : !y.luz ? LUNA : y.p >= 30 ? AG.iconoCielo("nublado") : y.p >= 15 ? AG.iconoCielo("mixto") : AG.iconoCielo("sol"); }
      function tiraHoras(){
        var ya = Math.floor(horaCR()), hs = vent[0].hs.concat(vent[1] ? vent[1].hs : []), out = "";
        for (var k = 0; k < 8; k++){
          var i = ya + 1 + k * 2, y = hs[i]; if (!y) break;
          out += '<li' + (k === 0 ? ' class="ya"' : "") + '><span class="vc-hh">' + (k === 0 ? "Ahora" : H(hTxt(y.h).replace(" a. m.", " a.m.").replace(" p. m.", " p.m."))) + '</span><span class="vc-hi">' + icHora(y) + '</span><b>' + AG.fmt(k === 0 ? r.ahora.temp : y.t) + '°</b><span class="vc-hp' + (y.p >= 50 ? " alta" : "") + '"><i style="width:' + Math.max(6, y.p) + '%"></i>' + y.p + " %</span></li>";
        }
        return '<ol class="vc-hrs" aria-label="Próximas horas">' + out + "</ol>";
      }

      function pintarHoy(){
        var cielo = cieloHoy(r), a = r.ahora, v = vent[0][st.tarea];
        var c = cultivoDe(r.cultivo), rg = c ? c.suelo : AG.sensor("suelo").optimo;
        function met(t, val, pct, ok){ return '<div><span class="tag">' + t + "</span><b>" + val + '</b><span class="vc-mb' + (ok === false ? " fuera" : "") + '"><i style="width:' + Math.max(3, Math.min(100, pct)) + '%"></i></span></div>'; }
        q(".vc-hoy").innerHTML =
          '<div class="vc-hoy-top"><div><span class="tag">Hoy en ' + H(r.lugar) + '</span><p class="vc-hoy-sub">' + H(r.nombre) + " · " + AG.fmt(r.altitud) + ' m</p></div><div class="vc-cielo-ic">' + AG.iconoCielo(cielo) + "</div></div>" +
          '<div class="vc-temp"><b class="serif"><span class="vc-num">0</span><small>°C</small></b><span class="vc-cielo-t">' + H(CIELO[cielo]) + '<br><span>Máx ' + pron[0].max + "° · mín " + pron[0].min + "°</span></span></div>" +
          '<p class="vc-hoy-vent"><span class="vc-dot ' + v.nivel + '"></span>' + (v.mejor ? "Ventana para " + TAREAS[st.tarea].verbo + " hoy: <b>" + H(rangoTxt(v.mejor)) + "</b>" : "Hoy no queda ventana para " + TAREAS[st.tarea].verbo + ".") + "</p>" +
          tiraHoras() +
          '<div class="vc-hoy-m">' +
            met("Humedad", AG.fmt(a.hum) + " %", a.hum) +
            met("Viento", AG.fmt(a.viento * 3.6) + " km/h", a.viento * 3.6 / 30 * 100) +
            met("Lluvia hoy", AG.fmt(a.lluvia, 1) + " mm", a.lluvia / 20 * 100) +
            met("Suelo · rango " + rg[0] + "–" + rg[1], AG.fmt(a.suelo) + " %", a.suelo, a.suelo >= rg[0] && a.suelo <= rg[1]) +
          "</div>";
        AG.contar(q(".vc-num"), a.temp, 1);
      }

      function arco(d, i){
        var sale = d.sol.sale, pone = d.sol.pone, ya = horaCR() * 60, f = (ya - sale) / (pone - sale);
        var punto = "";
        if (i === 0 && f >= 0 && f <= 1){ var ang = Math.PI * (1 - f); punto = '<circle cx="' + (100 + 86 * Math.cos(ang)).toFixed(1) + '" cy="' + (70 - 58 * Math.sin(ang)).toFixed(1) + '" r="6.5" fill="#d3ea6a" stroke="#24391a" stroke-width="1.5"/>'; }
        var nota = i !== 0 ? duracion(pone - sale) + " de luz" : f < 0 ? "Amanece en " + duracion(sale - ya) : f > 1 ? "El sol ya se ocultó" : "Quedan " + duracion(pone - ya) + " de luz";
        return '<div class="vc-ciclo"><svg viewBox="0 0 200 78" aria-hidden="true"><defs><linearGradient id="vcArG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3ea6a" stop-opacity=".55"/><stop offset="1" stop-color="#d3ea6a" stop-opacity="0"/></linearGradient></defs>' +
          '<path d="M14 70A86 58 0 0 1 186 70Z" fill="url(#vcArG)"/><path d="M6 70H194" fill="none" stroke="#17200f" stroke-opacity=".14" stroke-width="1"/><path d="M14 70A86 58 0 0 1 186 70" fill="none" stroke="#5f7f2b" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="3 4"/>' + punto + "</svg>" +
          '<div class="vc-ciclo-l"><span><span class="tag">Amanecer</span>' + H(hm(sale)) + '</span><span class="vc-ciclo-n">' + H(nota) + '</span><span><span class="tag">Atardecer</span>' + H(hm(pone)) + "</span></div></div>";
      }

      function pintarDetalle(){
        var d = pron[st.dia];
        q(".vc-detalle").innerHTML =
          '<div class="ct"><div><span class="tag">' + (st.dia === 0 ? "Hoy" : st.dia === 1 ? "Mañana" : "Pronóstico") + '</span><h3 class="vc-det-t">' + H(DIAS[d.dia] || d.dia) + " " + H(AG.fecha(d.t)) + '</h3></div><div class="vc-det-ic">' + AG.iconoCielo(d.cielo) + "</div></div>" +
          '<p class="vc-det-cielo">' + H(CIELO[d.cielo]) + " · <b>" + d.max + "°</b> / " + d.min + "°</p>" +
          '<div class="vc-prob"><div class="vc-prob-l"><span>Probabilidad de lluvia</span><b>' + d.lluvia + ' %</b></div><div class="barra"><i style="width:0"></i></div></div>' +
          '<dl class="vc-det-dl"><div><dt class="tag">Lluvia</dt><dd>' + d.mm + ' mm</dd></div><div><dt class="tag">Viento</dt><dd>' + d.viento + ' km/h</dd></div><div><dt class="tag">Humedad</dt><dd>' + d.hum + " %</dd></div></dl>" +
          arco(d, st.dia) +
          '<p class="vc-det-hacer"><span class="tag">Qué hacer</span>' + H(queHacer(d)) + "</p>";
        var b = q(".vc-prob .barra i");
        b.style.background = "linear-gradient(90deg,rgb(91 127 149/.35),var(--cielo))";
        requestAnimationFrame(function(){ b.style.width = d.lluvia + "%"; });
      }

      // Lista de 7 días con barra de rango de temperatura sobre la escala de la semana
      function pintarTira(){
        var lo = Math.min.apply(0, pron.map(function(d){ return d.min; })), hi = Math.max.apply(0, pron.map(function(d){ return d.max; })), span = Math.max(1, hi - lo);
        q(".vc-tira").innerHTML = pron.map(function(d, i){
          var a = (d.min - lo) / span * 100, w = (d.max - d.min) / span * 100;
          return '<button type="button" class="vc-dia' + (i === st.dia ? " on" : "") + '" data-d="' + i + '" aria-pressed="' + (i === st.dia) + '" style="--i:' + i + '" aria-label="' + H((DIAS[d.dia] || d.dia) + ": " + CIELO[d.cielo] + ", " + d.max + " a " + d.min + " grados, " + d.lluvia + " % de lluvia") + '">' +
            '<span class="vc-dia-n"><b>' + (i === 0 ? "Hoy" : H(DIAS[d.dia] || d.dia)) + '</b><span class="vc-dia-f">' + H(AG.fecha(d.t)) + "</span></span>" +
            '<span class="vc-dia-ic c-' + d.cielo + '">' + AG.iconoCielo(d.cielo) + "</span>" +
            '<span class="vc-dia-ll' + (d.lluvia >= 60 ? " alta" : "") + '"><svg viewBox="0 0 12 14" aria-hidden="true"><path d="M6 1C6 1 1.5 6.4 1.5 9.2A4.5 4.5 0 0 0 10.5 9.2C10.5 6.4 6 1 6 1Z" fill="currentColor" fill-opacity="' + (0.25 + d.lluvia / 130).toFixed(2) + '"/></svg>' + d.lluvia + " %</span>" +
            '<span class="vc-dia-t"><span class="vc-dia-min">' + d.min + '°</span><span class="vc-rg-b"><i style="left:' + a.toFixed(1) + "%;width:" + Math.max(6, w).toFixed(1) + '%"></i></span><b>' + d.max + "°</b></span></button>";
        }).join("");
      }

      // ---------- Ventanas ----------
      function pintarTareas(){
        q(".vc-tareas").innerHTML = Object.keys(TAREAS).map(function(k){ var on = k === st.tarea; return '<button type="button" class="chip' + (on ? " on" : "") + '" data-t="' + k + '" aria-pressed="' + on + '">' + TAREAS[k].nombre + "</button>"; }).join("");
        q(".vc-regla").textContent = TAREAS[st.tarea].nombre + ": " + TAREAS[st.tarea].regla;
      }
      function pintarVentanas(){
        pintarTareas();
        var t = st.tarea, buenas = vent.filter(function(v){ return v[t].nivel === "buena"; }).length, prox = -1;
        for (var i = 0; i < vent.length; i++) if (vent[i][t].nivel === "buena"){ prox = i; break; }
        q(".vc-vent-lead").innerHTML = prox >= 0
          ? '<span class="vc-vent-k serif"><span class="vc-vent-n">' + buenas + '</span><small>de 7 días</small></span><span>Próxima buena ventana para ' + TAREAS[t].verbo + ": <b>" + H(nombreDia(pron, prox)) + ", de " + H(rangoTxt(vent[prox][t].mejor)) + "</b></span>"
          : '<span class="vc-vent-k serif"><span class="vc-vent-n">0</span><small>de 7 días</small></span><span>No hay una buena ventana para ' + TAREAS[t].verbo + " esta semana" + (t === "regar" && vent[0].regar.motivo === "Suelo húmedo" ? ": el suelo de " + H(r.id) + " ya está sobre el rango del cultivo." : ". Revisá de nuevo cuando se actualice el pronóstico.") + "</span>";
        var cab = '<span></span>' + pron.map(function(d, i){ return '<span class="vc-vg-d tag' + (i === st.dia ? " on" : "") + '">' + (i === 0 ? "Hoy" : H(d.dia)) + "</span>"; }).join("");
        var filas = Object.keys(TAREAS).map(function(k){
          return '<span class="vc-vg-t' + (k === t ? " on" : "") + '">' + TAREAS[k].nombre + "</span>" + vent.map(function(v, i){
            var x = v[k];
            return '<button type="button" class="vc-vg-c ' + x.nivel + (i === st.dia ? " dia" : "") + (k === t ? " tarea" : "") + '" data-vd="' + i + '" data-vt="' + k + '" aria-label="' + H(TAREAS[k].nombre + " " + nombreDia(pron, i) + ": " + (x.mejor ? rangoTxt(x.mejor) : x.motivo)) + '">' + H(x.mejor ? rangoTxt(x.mejor) : x.motivo) + "</button>";
          }).join("");
        }).join("");
        q(".vc-vent-g").innerHTML = cab + filas;
        AG.contar(q(".vc-vent-n"), buenas, 0, 700);
        pintarHoras();
      }
      function pintarHoras(){
        var v = vent[st.dia], x = v[st.tarea], d = pron[st.dia], hs = v.hs.slice(5, 20);
        q(".vc-horas").innerHTML = '<div class="vc-horas-ct"><span class="tag">Por hora · ' + H(nombreDia(pron, st.dia)) + '</span><span class="vc-horas-ley"><i class="vc-ley-b"></i>Lluvia probable<i class="vc-ley-v"></i>Ventana para ' + TAREAS[st.tarea].verbo + "</span></div>" +
          '<div class="vc-horas-g">' + hs.map(function(y){
            return '<span class="vc-hr' + (y.luz ? "" : " noche") + (x.ok[y.h] ? " ok" : "") + '" title="' + H(hTxt(y.h) + ": " + y.p + " % de lluvia, viento " + AG.fmt(y.v) + " km/h, " + AG.fmt(y.t) + " °C") + '"><i style="--h:' + Math.max(4, y.p) + '%"></i><em>' + (y.h % 3 === 0 ? H(hTxt(y.h).replace(" a. m.", "a").replace(" p. m.", "p").replace(" m.", "m")) : "") + "</em></span>";
          }).join("") + "</div>" +
          '<p class="vc-nota">Sol de ' + H(hm(d.sol.sale)) + " a " + H(hm(d.sol.pone)) + " · " + (x.mejor ? "Mejor ventana: <b>" + H(rangoTxt(x.mejor)) + "</b>" : "Sin ventana para " + TAREAS[st.tarea].verbo + (x.motivo === "Sin ventana" ? " ese día" : ": " + H(x.motivo.toLowerCase()))) + "</p>";
      }

      function pintarGraficas(){
        AG.lineas(q(".vc-lineas"), { alto: 200, unidad: "°C", dec: 0, ejeX: "fecha", series: [
          { nombre: "Máxima", color: cv("helecho"), datos: pron.map(function(d){ return { t: d.t, v: d.max }; }), area: true },
          { nombre: "Mínima", color: cv("cielo"), datos: pron.map(function(d){ return { t: d.t, v: d.min }; }), area: true }
        ] });
        var hi = Math.max.apply(0, pron.map(function(d){ return d.max; })), lo = Math.min.apply(0, pron.map(function(d){ return d.min; }));
        q(".vc-temps-r").innerHTML = '<span class="vc-tr"><i class="mx"></i>Máx <b>' + hi + '°</b></span><span class="vc-tr"><i class="mn"></i>Mín <b>' + lo + "°</b></span>";
        pintarBarras();
      }
      function pintarBarras(){
        var cont = q(".vc-barras"), tot = suma(pron, function(d){ return d.mm; });
        AG.barras(cont, pron.map(function(d, i){ return { etiqueta: i === 0 ? "Hoy" : d.dia, v: d.mm, color: i === st.dia ? "linear-gradient(180deg,var(--helecho),var(--musgo))" : d.mm >= 15 ? "linear-gradient(180deg,var(--cielo),rgb(91 127 149/.55))" : "linear-gradient(180deg,rgb(91 127 149/.6),rgb(91 127 149/.22))" }; }), { alto: 196, unidad: " mm" });
        var fila = cont.firstChild;
        if (fila) [].forEach.call(fila.children, function(c, i){ c.classList.add("vc-barra"); c.title = "Ver " + (DIAS[pron[i].dia] || pron[i].dia); c.addEventListener("click", function(){ elegirDia(i); }); });
        var fuertes = pron.filter(function(d){ return d.mm >= 15; }).length;
        q(".vc-semana-tot").innerHTML = '<b class="serif">' + tot + "</b> mm en la semana";
        cont.insertAdjacentHTML("beforeend", '<div class="vc-p7" aria-label="Probabilidad de lluvia por día">' + pron.map(function(d, i){
          return '<span class="' + (i === st.dia ? "on" : "") + '" style="background:rgb(91 127 149/' + (0.06 + d.lluvia / 100 * .62).toFixed(2) + ');color:' + (d.lluvia >= 55 ? "var(--hoja)" : "var(--tinta)") + '"><b>' + d.lluvia + "%</b></span>";
        }).join("") + '</div><div class="vc-p7-l"><span>Probabilidad de lluvia</span><span class="vc-p7-g"><i></i>0 a 100 %</span></div>');
        cont.insertAdjacentHTML("beforeend", '<p class="vc-nota">' + (fuertes ? "<b>" + fuertes + (fuertes === 1 ? " día" : " días") + "</b> con 15 mm o más, con la barra más intensa. " : "") + "En verde, el día que estás viendo.</p>");
      }

      // ---------- Simulador ----------
      function errorMm(msg){
        var e = q(".vc-err"), inp = q(".vc-mm-in");
        inp.classList.toggle("err", !!msg); inp.setAttribute("aria-invalid", msg ? "true" : "false");
        e.hidden = !msg; e.textContent = msg || "";
      }
      function pintarSim(desdeCampo){
        var s = simular(r, st.mm, st.suelo), RT = ["Bajo", "Moderado", "Alto"], RC = ["ok", "medio", "alto"];
        q(".vc-rango").value = st.mm;
        q(".vc-rango").style.setProperty("--p", (st.mm / MAX_MM * 100) + "%");
        if (!desdeCampo){ q(".vc-mm-in").value = st.mm; errorMm(null); }
        q(".vc-suelos").innerHTML = Object.keys(SUELOS).map(function(k){ var on = k === st.suelo; return '<button type="button" class="chip' + (on ? " on" : "") + '" data-s="' + k + '" aria-pressed="' + on + '">' + SUELOS[k].nombre + "</button>"; }).join("");
        q(".vc-suelo-nota").textContent = "El suelo " + SUELOS[st.suelo].nombre.toLowerCase() + " " + SUELOS[st.suelo].nota + ": absorbe unos " + SUELOS[st.suelo].infil + " mm por día.";
        var a = s.rango[0], b = s.rango[1], dentro = s.hum >= a && s.hum <= b;
        q(".vc-sim-res").innerHTML =
          '<div class="vc-sim-k"><div><span class="tag">Humedad de suelo estimada</span><b class="serif"><span class="vc-sim-n">' + AG.fmt(s.hum) + '</span><small>%</small></b><span class="vc-desde">hoy ' + AG.fmt(r.ahora.suelo) + " %</span></div>" +
            '<div><span class="tag">Riesgo de encharcamiento</span><span class="vc-riesgo ' + RC[s.riesgo] + '">' + RT[s.riesgo] + '</span><span class="vc-desde">' + AG.fmt(Math.min(s.ratio, 9.9), 1) + "× lo que absorbe por día</span></div></div>" +
          '<div class="vc-medidor" aria-hidden="true"><span class="vc-zona" style="left:' + a + "%;width:" + (b - a) + '%"></span><span class="vc-hoy-m2" style="left:' + r.ahora.suelo + '%"></span><span class="vc-aguja" style="left:' + Math.min(100, s.hum) + '%"></span></div>' +
          '<div class="vc-medidor-l"><span>0 %</span><span>Rango ' + (s.cultivo ? H(s.cultivo.nombre.toLowerCase()) : "óptimo") + ": " + a + "–" + b + ' %</span><span>100 %</span></div>' +
          '<div class="aviso' + (dentro ? " ok" : "") + ' vc-rec"><div><b>Recomendación de riego</b><br>' + H(s.rec) + "</div></div>";
      }

      // ---------- Cultivos ----------
      function filasCultivos(){
        var lista = AG.cultivos.map(function(c){ return { c: c, a: aptitud(c, r) }; });
        lista.sort(function(x, y){
          if (st.orden === "az") return x.c.nombre.localeCompare(y.c.nombre, "es");
          return st.orden === "menos" ? x.a.total - y.a.total : y.a.total - x.a.total;
        });
        return lista;
      }
      function celda(v, rango, u, dec){
        var ok = v >= rango[0] && v <= rango[1];
        return '<td><span class="vc-rg">' + AG.fmt(rango[0]) + "–" + AG.fmt(rango[1]) + u + '</span><span class="vc-act ' + (ok ? "ok" : "no") + '">' + (ok ? "dentro" : v < rango[0] ? "bajo" : "alto") + " · " + AG.fmt(v, dec || 0) + u + "</span></td>";
      }
      function pintarCultivos(){
        var a = r.ahora;
        q(".vc-cult-sub").textContent = "Comparado con " + r.id + ": " + AG.fmt(a.temp, 1) + " °C, " + a.hum + " % de humedad, suelo " + a.suelo + " %, " + AG.fmt(r.altitud) + " m.";
        [].forEach.call(root.querySelectorAll(".vc-orden .chip"), function(c){ var on = c.dataset.o === st.orden; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        q(".vc-tabla tbody").innerHTML = filasCultivos().map(function(x, i){
          var c = x.c, ap = x.a, sel = st.cultivoSel === c.nombre;
          return '<tr class="clic' + (sel ? " sel" : "") + '" data-c="' + H(c.nombre) + '" tabindex="0" aria-expanded="' + sel + '" style="--i:' + i + '">' +
            "<td><b>" + H(c.nombre) + "</b>" + (c.nombre === r.cultivo ? ' <span class="vc-actual">actual</span>' : "") + "</td>" +
            celda(a.temp, c.temp, " °C", 1) + celda(a.hum, c.hum, " %") + celda(a.suelo, c.suelo, " %") + celda(r.altitud, ap.alt, " m") +
            '<td class="vc-apt"><div class="vc-apt-w"><div class="barra"><i style="width:0;background:' + tonoApt(ap.total) + '" data-w="' + ap.total + '"></i></div><b>' + ap.total + '</b></div><span class="vc-apt-t">' + textoApt(ap.total) + "</span></td></tr>";
        }).join("");
        requestAnimationFrame(function(){ [].forEach.call(root.querySelectorAll(".vc-apt i"), function(i){ i.style.width = i.dataset.w + "%"; }); });
        pintarDetCultivo();
      }
      function pintarDetCultivo(){
        var box = q(".vc-cult-det"), c = st.cultivoSel && cultivoDe(st.cultivoSel);
        if (!c){ box.innerHTML = '<p class="vc-nota vc-vacio">Tocá un cultivo para ver qué le falta en esta finca.</p>'; return; }
        var ap = aptitud(c, r), a = r.ahora;
        function linea(nombre, v, rango, u, p){
          var dd = Math.abs(v - (v < rango[0] ? rango[0] : rango[1])), dc = dd % 1 ? 1 : 0;
          var t = v < rango[0] ? "faltan " + AG.fmt(dd, dc) + u : v > rango[1] ? "sobran " + AG.fmt(dd, dc) + u : "en rango";
          return "<li><span>" + nombre + '</span><span class="vc-det-v">' + t + '</span><span class="vc-det-p" style="color:' + tonoApt(p) + '">' + p + "</span></li>";
        }
        box.innerHTML = '<div class="vc-cd"><div><span class="tag">Detalle</span><h3>' + H(c.nombre) + " en " + H(r.lugar.split(",")[0]) + "</h3><p>" + H(textoApt(ap.total)) + " · pH ideal " + AG.fmt(c.ph[0], 1) + "–" + AG.fmt(c.ph[1], 1) + " · lluvia " + H(c.lluvia) + "</p></div>" +
          "<ul>" + linea("Temperatura", a.temp, c.temp, " °C", ap.f.temp) + linea("Humedad", a.hum, c.hum, " %", ap.f.hum) + linea("Suelo", a.suelo, c.suelo, " %", ap.f.suelo) + linea("Altitud", r.altitud, ap.alt, " m", ap.f.alt) + "</ul>" +
          '<button type="button" class="btn peq vc-cerrar">Cerrar detalle</button></div>';
      }

      function elegirDia(i){
        st.dia = i;
        [].forEach.call(root.querySelectorAll(".vc-dia"), function(b){ var on = +b.dataset.d === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
        pintarDetalle(); pintarBarras(); if (vent) pintarVentanas();
      }

      function todo(){
        r = AG.robot(st.robot) || AG.robots[0];
        pron = pronosticoDe(r);
        vent = ventanas(r, pron);
        if (st.mm == null) st.mm = pron[st.dia].mm;
        pintarRobots();
        q(".vc-mant").innerHTML = r.estado !== "activo" ? '<div class="aviso vc-aviso-mant">' + AG.icono("alerta", "vc-ic") + "<div><b>" + H(r.id) + " está en " + H(r.estado) + ".</b> Las lecturas pueden estar desactualizadas; tomalas como referencia.</div></div>" : "";
        pintarHoy(); pintarDetalle(); pintarTira(); pintarGraficas();
        // Las partes que "calculan" muestran un esqueleto breve
        var yo = ++carga;
        pintarTareas();
        q(".vc-vent-lead").innerHTML = sk(1, 22); q(".vc-vent-g").innerHTML = ""; q(".vc-horas").innerHTML = sk(3, 12);
        q(".vc-sim-res").innerHTML = sk(4, 16);
        q(".vc-tabla tbody").innerHTML = '<tr><td colspan="6">' + sk(4, 14) + "</td></tr>";
        q(".vc-cult-det").innerHTML = "";
        despues(function(){
          if (yo !== carga || !root.isConnected) return;
          pintarVentanas(); pintarSim(); pintarCultivos();
        }, 260);
      }

      root.addEventListener("click", function(ev){
        var b;
        if ((b = ev.target.closest("[data-r]"))){ if (b.dataset.r !== st.robot){ st.robot = b.dataset.r; st.cultivoSel = null; todo(); AG.toast("Mostrando el clima de " + AG.robot(st.robot).lugar); } return; }
        if ((b = ev.target.closest(".vc-dia"))){ elegirDia(+b.dataset.d); return; }
        if ((b = ev.target.closest("[data-vd]"))){ st.tarea = b.dataset.vt; elegirDia(+b.dataset.vd); pintarHoy(); return; }
        if ((b = ev.target.closest("[data-t]"))){ if (b.dataset.t !== st.tarea){ st.tarea = b.dataset.t; pintarVentanas(); pintarHoy(); } return; }
        if ((b = ev.target.closest("[data-s]"))){ st.suelo = b.dataset.s; pintarSim(); return; }
        if ((b = ev.target.closest("[data-pre]"))){
          var p = b.dataset.pre;
          st.mm = p === "dia" ? pron[st.dia].mm : p === "semana" ? Math.min(MAX_MM, suma(pron, function(d){ return d.mm; })) : 0;
          pintarSim();
          AG.toast(p === "dia" ? "Simulando " + st.mm + " mm del " + (DIAS[pron[st.dia].dia] || "día").toLowerCase() : p === "semana" ? "Simulando la lluvia de toda la semana" : "Simulando una semana sin lluvia");
          return;
        }
        if ((b = ev.target.closest("[data-o]"))){ st.orden = b.dataset.o; pintarCultivos(); return; }
        if ((b = ev.target.closest(".vc-cerrar"))){ st.cultivoSel = null; pintarCultivos(); return; }
        if ((b = ev.target.closest("tr[data-c]"))){ st.cultivoSel = st.cultivoSel === b.dataset.c ? null : b.dataset.c; pintarCultivos(); var f = q('tr[data-c="' + st.cultivoSel + '"]'); if (f && ev.detail === 0) f.focus(); return; }
      });
      root.addEventListener("keydown", function(ev){
        var tr = ev.target.closest && ev.target.closest("tr[data-c]");
        if (tr && (ev.key === "Enter" || ev.key === " ")){ ev.preventDefault(); tr.click(); }
      });
      root.addEventListener("input", function(ev){
        var t = ev.target;
        if (t.classList.contains("vc-rango")){ st.mm = +t.value; pintarSim(); return; }
        if (t.classList.contains("vc-mm-in")){
          var txt = String(t.value).trim(), n = Number(txt);
          if (txt === "" || isNaN(n)){ errorMm("Escribí la lluvia en milímetros, por ejemplo 18."); return; }
          if (n < 0 || n > MAX_MM){ errorMm("Usá un valor entre 0 y " + MAX_MM + " mm."); return; }
          if (n % 1){ errorMm("Usá milímetros enteros, sin decimales."); return; }
          errorMm(null); st.mm = n; pintarSim(true);
        }
      });
      root.addEventListener("change", function(ev){
        // Al salir del campo con un valor inválido, vuelve al último válido
        if (ev.target.classList.contains("vc-mm-in") && ev.target.getAttribute("aria-invalid") === "true"){ despues(function(){ if (root.isConnected){ pintarSim(); } }, 1800); }
      });

      todo();
      return function(){ carga++; esperas.forEach(clearTimeout); esperas = []; };
    }
  });
})();
