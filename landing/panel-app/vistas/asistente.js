// Vista "asistente": chat por reglas con los datos de ejemplo y análisis de IA por robot.
(function(){
  var AG = window.AG;
  var H = AG.h;

  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
  var DIAS = { "Lun": "lunes", "Mar": "martes", "Mié": "miércoles", "Jue": "jueves", "Vie": "viernes", "Sáb": "sábado", "Dom": "domingo" };
  var ENFERMEDAD = { "Café": "roya", "Tomate": "tizón tardío", "Papa": "gota (tizón de la papa)" };
  var PLAGA = { "Café": "broca", "Tomate": "mosca blanca y polilla del tomate", "Papa": "polilla de la papa" };
  var SUGERENCIAS = [
    ["¿Cuándo riego?", "¿Cuándo tengo que regar?"],
    ["Riesgo de hongos", "¿Hay riesgo de hongos esta semana?"],
    ["Plagas", "¿Qué plagas debo vigilar?"],
    ["Precios", "¿Cómo están los precios del mercado?"],
    ["Qué sembrar", "¿Qué conviene sembrar?"],
    ["Clima", "¿Cómo viene el clima esta semana?"],
    ["CO2", "¿Cómo está el CO2?"],
    ["Batería", "¿Cómo está la batería de los robots?"],
    ["Cuál cultivo", "¿Cuál cultivo me conviene en Orosi?"]
  ];

  // Estado de la vista (se conserva al cambiar de pestaña o de vista)
  var st = { tab: "chat", robot: "AS01", msgs: [], ocupado: false, pendiente: null, generados: {}, marcadas: {}, hist: null, histPos: -1, ctxListo: false };
  var CLAVE_HIST = "agrotico.asistente.recientes";
  function cargarHist(){ if (st.hist) return st.hist; st.hist = []; try { var v = JSON.parse(localStorage.getItem(CLAVE_HIST) || "[]"); if (Array.isArray(v)) st.hist = v.filter(function(x){ return typeof x === "string"; }).slice(0, 8); } catch (e){} return st.hist; }
  function guardarHist(){ try { localStorage.setItem(CLAVE_HIST, JSON.stringify(st.hist)); } catch (e){} }
  function anotarHist(txt){ cargarHist(); st.hist = [txt].concat(st.hist.filter(function(x){ return x.toLowerCase() !== txt.toLowerCase(); })).slice(0, 8); guardarHist(); }
  var timers = [];
  function despues(fn, ms){ var id = setTimeout(function(){ timers = timers.filter(function(x){ return x !== id; }); fn(); }, ms); timers.push(id); return id; }
  function pararTimers(){ timers.forEach(clearTimeout); timers = []; }

  function ahoraTxt(){ return AG.hora(new Date()); }
  function norm(s){ return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function pctTxt(n, dec){ return AG.fmt(n, dec == null ? 0 : dec) + " %"; }
  function lugar(r){ return r.lugar.split(",")[0]; }
  function etiqueta(r){ return "**" + r.id + " (" + lugar(r) + ")**"; }
  function cultivoDe(nombre){ for (var i = 0; i < AG.cultivos.length; i++) if (AG.cultivos[i].nombre === nombre) return AG.cultivos[i]; }
  function activos(){ return AG.robots.filter(function(r){ return r.estado === "activo"; }); }
  function sumaMm(){ return AG.pronostico.reduce(function(s, d){ return s + d.mm; }, 0); }
  function diasLluvia(){ return AG.pronostico.filter(function(d){ return d.lluvia >= 70; }); }
  function diasSecos(){ return AG.pronostico.filter(function(d){ return d.mm === 0; }); }
  function listaDias(ds){ var n = ds.map(function(d){ return DIAS[d.dia] || d.dia; }); return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : n[0] || ""; }

  // Aptitud de un cultivo para las lecturas actuales de un robot (misma idea que la vista de clima)
  function puntaje(v, a, b){ if (v >= a && v <= b) return 100; var d = v < a ? a - v : v - b; return Math.max(0, Math.round(100 - d / Math.max(b - a, 1) * 120)); }
  function aptitud(c, r){
    var p = String(c.altitud).replace(/\./g, "").replace(/[^\d–-]/g, "").split(/[–-]/);
    return Math.round(puntaje(r.ahora.temp, c.temp[0], c.temp[1]) * .3 + puntaje(r.ahora.hum, c.hum[0], c.hum[1]) * .2 + puntaje(r.ahora.suelo, c.suelo[0], c.suelo[1]) * .25 + puntaje(r.altitud, +p[0] || 0, +p[1] || 0) * .25);
  }

  function robotEn(n){
    for (var i = 0; i < AG.robots.length; i++){
      var r = AG.robots[i];
      if (n.indexOf(norm(r.id)) >= 0 || n.indexOf(norm(lugar(r))) >= 0 || n.indexOf(norm(r.cultivo)) >= 0) return r;
    }
    if (/cafetal/.test(n)) return AG.robot("AS01");
    if (/huerta|hortaliza/.test(n)) return AG.robot("AS02");
    if (/potrero/.test(n)) return AG.robot("AS03");
    return null;
  }

  // ---------- Respuestas por reglas ----------
  var R = {
    saludo: function(){ return "¡Hola, " + AG.usuario.nombre + "! Tengo las lecturas de tus " + AG.robots.length + " robots y el pronóstico de la semana. Preguntame por riego, hongos, plagas, precios, siembra, clima, CO2, batería o qué cultivo te conviene."; },
    gracias: function(){ return "Con gusto. Si querés, revisá también la pestaña **Análisis** para ver el plan de seis meses de cada robot."; },
    riego: function(r){
      var lista = r ? [r] : AG.robots, partes = [], lim = AG.sensor("suelo").optimo[0];
      lista.forEach(function(x){
        var s = x.ahora.suelo;
        var cu = cultivoDe(x.cultivo), meta = cu ? (cu.suelo[0] + cu.suelo[1]) / 2 : 55;
        if (s < lim) partes.push(etiqueta(x) + " tiene el suelo en **" + pctTxt(s) + "**, debajo del " + lim + " % mínimo: conviene un riego de apoyo hoy temprano, unos **" + Math.ceil((meta - s) * 2) + " L/m²** para llevarlo a " + AG.fmt(meta) + " %, lo ideal para " + x.cultivo.toLowerCase() + ".");
        else partes.push(etiqueta(x) + " está en " + pctTxt(s) + " de humedad de suelo" + (s > 70 ? ", más bien con exceso: no regués." : ", no necesita riego por ahora."));
      });
      var ll = diasLluvia()[0];
      if (ll) partes.push("Ojo: el " + (DIAS[ll.dia] || ll.dia) + " vienen **" + ll.mm + " mm** con " + ll.lluvia + " % de probabilidad, así que si regás hoy, no repitás el riego antes del fin de semana.");
      return partes.join("\n");
    },
    hongos: function(r){
      var lista = r ? [r] : AG.robots, partes = [];
      lista.forEach(function(x){
        var h = x.ahora.hum, nivel = h >= 85 ? "alto" : h >= 80 ? "medio" : "bajo";
        partes.push(etiqueta(x) + ": humedad de **" + pctTxt(h) + "**, riesgo " + nivel + " de " + (ENFERMEDAD[x.cultivo] || "hongos") + " en " + x.cultivo.toLowerCase() + ".");
      });
      var ll = diasLluvia();
      if (ll.length) partes.push("Con lluvia el " + listaDias(ll) + " la humedad va a subir sobre 85 %. Revisá el envés de las hojas y, si vas a aplicar fungicida, hacelo antes de las lluvias en un día seco.");
      return partes.join("\n");
    },
    plagas: function(r){
      var lista = r ? [r] : activos(), partes = [];
      lista.forEach(function(x){ partes.push(etiqueta(x) + " con " + x.cultivo.toLowerCase() + ": vigilá **" + (PLAGA[x.cultivo] || "insectos") + "**. Temperatura actual " + AG.fmt(x.ahora.temp, 1) + " °C."); });
      var secos = diasSecos();
      if (secos.length) partes.push("Los días secos y más calientes (" + listaDias(secos) + ", hasta " + Math.max.apply(0, secos.map(function(d){ return d.max; })) + " °C) favorecen a los insectos. Poné trampas amarillas y recogé los granos o frutos caídos.");
      return partes.join("\n");
    },
    precio: function(r){
      var p = AG.precios.map(function(x){ return { x: x, c: AG.pct(x.actual, x.anterior) }; }).sort(function(a, b){ return b.c - a.c; });
      var sube = p.slice(0, 2), baja = p.slice(-2).reverse();
      function t(o){ return "**" + o.x.producto + "** " + AG.colones(o.x.actual) + "/" + o.x.unidad + " (" + (o.c > 0 ? "+" : "") + AG.fmt(o.c, 1) + " %)"; }
      var out = ["Lo que más sube: " + sube.map(t).join(" y ") + ".", "Lo que más baja: " + baja.map(t).join(" y ") + "."];
      var mios = (r ? [r] : AG.robots).map(function(x){ var o = p.filter(function(q){ return norm(q.x.producto).indexOf(norm(x.cultivo)) >= 0; })[0]; return o ? x.cultivo + " " + AG.colones(o.x.actual) + " (" + (o.c > 0 ? "+" : "") + AG.fmt(o.c, 1) + " %)" : null; }).filter(Boolean);
      if (mios.length) out.push("Tus cultivos: " + mios.join(", ") + ". Si podés guardar café, enero suele pagar mejor.");
      return out.join("\n");
    },
    siembra: function(r){
      var lista = r ? [r] : AG.robots;
      return lista.map(function(x){
        var a = AG.analisis[x.id]; if (!a) return null;
        var c = a.cultivos_recomendados.slice().sort(function(p, q){ return q.probabilidad_exito - p.probabilidad_exito; })[0];
        return etiqueta(x) + ": **" + c.nombre + "**, época " + c.epoca_siembra.toLowerCase() + ", " + pctTxt(c.probabilidad_exito * 100) + " de éxito. " + c.razon;
      }).filter(Boolean).join("\n") + "\nEn la pestaña **Análisis** tenés el plan completo de cada robot.";
    },
    clima: function(){
      var hoy = AG.pronostico[0], ll = diasLluvia(), secos = diasSecos();
      return "Hoy " + (DIAS[hoy.dia] || hoy.dia) + ": máxima **" + hoy.max + " °C**, mínima " + hoy.min + " °C y " + hoy.lluvia + " % de probabilidad de lluvia.\n" +
        (ll.length ? "Lo más lluvioso: " + ll.map(function(d){ return (DIAS[d.dia] || d.dia) + " (" + d.mm + " mm, " + d.lluvia + " %)"; }).join(" y ") + ". " : "") +
        (secos.length ? "Los días secos son " + listaDias(secos) + ", buenos para cosechar o fumigar. " : "") +
        "En total se esperan **" + sumaMm() + " mm** en la semana.";
    },
    co2: function(r){
      var o = AG.sensor("co2").optimo, lista = r ? [r] : AG.robots;
      return "El CO2 está " + (lista.every(function(x){ return x.ahora.co2 >= o[0] && x.ahora.co2 <= o[1]; }) ? "normal" : "fuera de rango en algún robot") + ": " +
        lista.map(function(x){ return etiqueta(x) + " " + x.ahora.co2 + " ppm"; }).join(", ") + ". El rango sano al aire libre es de " + o[0] + " a " + o[1] + " ppm; arriba de eso pasa sobre todo en invernaderos cerrados sin ventilación.";
    },
    bateria: function(r){
      var lista = r ? [r] : AG.robots;
      var out = lista.map(function(x){ return etiqueta(x) + ": **" + x.bateria + " %**, señal " + x.senal + " de 4" + (x.bateria < 20 ? ". Está crítica: limpiá el panel solar o cambiá la batería hoy." : x.bateria < 50 ? ". Vigilala en días nublados." : ", bien."); });
      return out.join("\n");
    },
    cultivo: function(r){
      r = r || AG.robot("AS01");
      var top = AG.cultivos.map(function(c){ return { c: c, p: aptitud(c, r) }; }).sort(function(a, b){ return b.p - a.p; }).slice(0, 3);
      var a = AG.analisis[r.id], rec = a ? a.cultivos_recomendados[0] : null;
      return "Para " + etiqueta(r) + " (" + AG.fmt(r.ahora.temp, 1) + " °C, " + r.ahora.hum + " % de humedad, suelo " + r.ahora.suelo + " %, " + AG.fmt(r.altitud) + " m), los más aptos son: " +
        top.map(function(t){ return "**" + t.c.nombre + "** " + t.p + "/100"; }).join(", ") + "." +
        (rec ? "\nEl análisis de IA recomienda **" + rec.nombre + "**: " + rec.razon : "");
    },
    estado: function(r){
      var lista = r ? [r] : AG.robots;
      return lista.map(function(x){ return etiqueta(x) + (x.estado === "activo" ? " está activo: " : ", en " + x.estado + ": ") + AG.fmt(x.ahora.temp, 1) + " °C, humedad " + x.ahora.hum + " %, suelo " + x.ahora.suelo + " %, batería " + x.bateria + " %."; }).join("\n");
    },
    defecto: function(txt){
      return "No estoy seguro de entender “" + txt.slice(0, 60) + "”. Puedo ayudarte con riego, hongos, plagas, precios, siembra, clima, CO2, batería o qué cultivo conviene.\nLo más urgente ahora: el suelo de **AS01** está en " + AG.robot("AS01").ahora.suelo + " % y la batería de **AS03** en " + AG.robot("AS03").bateria + " %.";
    }
  };
  var REGLAS = [
    ["cultivo", /(cual|que) cultivo|me conviene|mas apto|conviene mas/],
    ["riego", /rieg|regar|riego|agua|seco|sequi/],
    ["hongos", /hongo|roya|tizon|gota|moho|fung|enfermedad/],
    ["plagas", /plaga|broca|insect|gusano|mosca|acaro|pulgon|polilla/],
    ["precio", /precio|mercado|vender|venta|cenada|colones|pagan|cotiza/],
    ["siembra", /siembr|sembrar|plantar|semilla/],
    ["clima", /clima|lluvi|llover|pronostic|tiempo|temperatura|calor|frio/],
    ["co2", /co2|dioxido|carbono/],
    ["bateria", /bateri|carga|energia|panel solar/],
    ["estado", /estado|como esta|robot|sensor|lectura/],
    ["gracias", /gracias|muchas gracias|tuanis/],
    ["saludo", /^(hola|buenas|buenos dias|buenas tardes|pura vida|hey)\b/]
  ];
  function responder(txt){
    var n = norm(txt), r = robotEn(n), k = null;
    for (var i = 0; i < REGLAS.length; i++) if (REGLAS[i][1].test(n)){ k = REGLAS[i][0]; break; }
    if (!k) k = r ? "estado" : "defecto";
    return { texto: k === "defecto" ? R.defecto(txt) : R[k](r), tj: tarjetasDe(k, r) };
  }

  // ---------- Mini tarjetas con datos debajo de una respuesta ----------
  function cv(n){ try { return getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim() || "currentColor"; } catch (e){ return "currentColor"; } }
  function extremo(k, mayor){ var v = function(x){ return k === "bateria" ? x.bateria : x.ahora[k]; }; return AG.robots.slice().sort(function(a, b){ return mayor ? v(b) - v(a) : v(a) - v(b); })[0]; }
  function precioDe(cultivo){ var c = norm(cultivo); return AG.precios.filter(function(p){ return norm(p.producto).indexOf(c) >= 0; })[0]; }
  function verRobot(x){ return { txt: "Ver " + x.id, ir: "robots/" + x.id }; }
  function tarjetasDe(k, r){
    var x;
    switch (k){
      case "riego": x = r || extremo("suelo"); return { datos: [{ t: "sensor", robot: x.id, k: "suelo" }], acc: [verRobot(x), { txt: "Simular lluvia", ir: "clima" }] };
      case "hongos": x = r || extremo("hum", true); return { datos: [{ t: "sensor", robot: x.id, k: "hum" }], acc: [verRobot(x)] };
      case "plagas": x = r || AG.robots[0]; return { datos: [{ t: "sensor", robot: x.id, k: "temp" }], acc: [verRobot(x)] };
      case "precio": var p = precioDe((r || AG.robots[0]).cultivo) || AG.precios[0]; return { datos: [{ t: "precio", producto: p.producto }], acc: [{ txt: "Ver " + p.producto.toLowerCase(), ir: "mercado/" + encodeURIComponent(p.producto) }] };
      case "siembra": case "cultivo": x = r || AG.robots[0]; return { datos: [], acc: [{ txt: "Ver análisis de " + x.id, an: x.id }] };
      case "clima": return { datos: [{ t: "semana" }], acc: [{ txt: "Ver clima", ir: "clima" }] };
      case "co2": x = r || AG.robots[0]; return { datos: [{ t: "sensor", robot: x.id, k: "co2" }], acc: [verRobot(x)] };
      case "bateria": x = r || extremo("bateria"); return { datos: [{ t: "bateria", robot: x.id }], acc: [verRobot(x)] };
      case "estado": if (!r) return { datos: [], acc: [{ txt: "Ver robots", ir: "robots" }] }; return { datos: [{ t: "sensor", robot: r.id, k: "suelo" }, { t: "bateria", robot: r.id }], acc: [verRobot(r)] };
      case "defecto": return { datos: [{ t: "sensor", robot: "AS01", k: "suelo" }, { t: "bateria", robot: "AS03" }], acc: [] };
    }
    return null;
  }
  function tarjetasHtml(tj){
    if (!tj || (!tj.datos.length && !tj.acc.length)) return "";
    var html = tj.datos.map(function(d){
      if (d.t === "sensor"){
        var x = AG.robot(d.robot), s = AG.sensor(d.k), v = x.ahora[d.k], o = s.optimo, ok = v >= o[0] && v <= o[1];
        return '<div class="va-tj-c"><span class="tag">' + H(s.corto) + " · " + H(x.id) + '</span><b class="serif"><span data-n="' + v + '" data-d="' + s.dec + '">' + AG.fmt(v, s.dec) + "</span><small>" + H(s.unidad) + '</small></b><span class="va-tj-e ' + (ok ? "ok" : "no") + '">' + (ok ? "Dentro" : v < o[0] ? "Debajo" : "Encima") + " del rango " + AG.fmt(o[0]) + "–" + AG.fmt(o[1]) + " " + H(s.unidad) + '</span><div class="va-tj-ch">' + AG.chispa(AG.serie(x.id, d.k, 24, 60), cv(ok ? "helecho" : "cielo"), 160, 30) + '</div><span class="va-tj-n">Últimas 24 horas</span></div>';
      }
      if (d.t === "bateria"){
        var y = AG.robot(d.robot), crit = y.bateria < 20;
        return '<div class="va-tj-c"><span class="tag">Batería · ' + H(y.id) + '</span><b class="serif"><span data-n="' + y.bateria + '" data-d="0">' + y.bateria + '</span><small>%</small></b><span class="va-tj-e ' + (crit ? "crit" : "ok") + '">' + (crit ? "Crítica" : y.bateria < 50 ? "Vigilala" : "Bien") + " · señal " + y.senal + ' de 4</span><div class="barra va-tj-b"><i style="width:' + y.bateria + "%;background:" + (crit ? "var(--teja)" : "var(--helecho)") + '"></i></div></div>';
      }
      if (d.t === "precio"){
        var p = AG.precios.filter(function(q){ return q.producto === d.producto; })[0], c = AG.pct(p.actual, p.anterior);
        return '<div class="va-tj-c"><span class="tag">' + H(p.producto) + " · " + H(p.region) + '</span><b class="serif">₡<span data-n="' + p.actual + '" data-d="0">' + AG.fmt(p.actual) + "</span><small>/" + H(p.unidad) + '</small></b><span class="va-tj-e ' + (c >= 0 ? "ok" : "no") + '">' + (c >= 0 ? "+" : "") + AG.fmt(c, 1) + ' % frente a la semana pasada</span><div class="va-tj-ch">' + AG.chispa(AG.historialPrecio(p.producto, 30), cv(c >= 0 ? "helecho" : "cielo"), 160, 30) + '</div><span class="va-tj-n">Últimos 30 días</span></div>';
      }
      if (d.t === "semana"){
        var mx = Math.max.apply(0, AG.pronostico.map(function(z){ return z.mm; })) || 1;
        return '<div class="va-tj-c"><span class="tag">Lluvia · 7 días</span><b class="serif"><span data-n="' + sumaMm() + '" data-d="0">' + sumaMm() + '</span><small>mm</small></b><span class="va-tj-e">' + diasLluvia().length + " días con lluvia fuerte</span>" +
          '<div class="va-tj-sem">' + AG.pronostico.map(function(z){ return '<span title="' + H(z.dia + ": " + z.mm + " mm") + '"><i style="height:' + Math.max(2, z.mm / mx * 100) + "%" + (z.lluvia >= 70 ? ";background:var(--cielo)" : "") + '"></i><em>' + H(z.dia.charAt(0)) + "</em></span>"; }).join("") + "</div></div>";
      }
      return "";
    }).join("");
    var acc = tj.acc.map(function(a){ return '<button type="button" class="btn peq va-tj-btn"' + (a.ir ? ' data-ir="' + H(a.ir) + '"' : ' data-ver-an="' + H(a.an) + '"') + ">" + H(a.txt) + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>'; }).join("");
    return '<div class="va-tj">' + (html ? '<div class="va-tj-g">' + html + "</div>" : "") + (acc ? '<div class="va-tj-acc">' + acc + "</div>" : "") + "</div>";
  }

  // ---------- Lo más urgente de un robot, en una línea ----------
  function urgente(r){
    var a = r.ahora, cu = cultivoDe(r.cultivo), rango = cu ? cu.suelo : AG.sensor("suelo").optimo, l = [];
    if (r.bateria < 20) l.push({ p: 3, t: "batería en " + r.bateria + " %, limpiá el panel solar o cambiala hoy" });
    if (a.suelo < rango[0]) l.push({ p: 2, t: "suelo en " + a.suelo + " %, bajo el " + rango[0] + " % que pide " + r.cultivo.toLowerCase() + ": regá temprano" });
    if (r.estado !== "activo") l.push({ p: 2, t: "está en " + r.estado + ", sus datos pueden venir incompletos" });
    if (a.hum >= 85) l.push({ p: 2, t: "humedad de " + a.hum + " %, riesgo alto de " + (ENFERMEDAD[r.cultivo] || "hongos") });
    var ll = diasLluvia()[0];
    if (ll) l.push({ p: 1, t: "lluvia fuerte el " + (DIAS[ll.dia] || ll.dia) + " (" + ll.mm + " mm), revisá drenajes" });
    l.sort(function(x, y){ return y.p - x.p; });
    return { nivel: l.length ? l[0].p : 0, txt: l.length ? l[0].t : "", mas: Math.max(0, l.length - 1) };
  }
  function formato(t){ return H(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*\*/g, "").replace(/\n/g, "<br>"); }

  // ---------- Riesgos: nivel calculado con las lecturas actuales ----------
  function nivelRiesgo(txt, r){
    var n = norm(txt), a = r.ahora, maxMm = Math.max.apply(0, AG.pronostico.map(function(d){ return d.mm; }));
    if (/incomplet|mantenimiento/.test(n)) return r.estado !== "activo" ? [2, "El robot está en " + r.estado + "."] : [0, "El robot envía datos con normalidad."];
    if (/humedad/.test(n)) return a.hum >= 85 ? [2, "Humedad actual " + a.hum + " %."] : a.hum >= 78 ? [1, "Humedad actual " + a.hum + " %, sube de noche."] : [0, "Humedad actual " + a.hum + " %."];
    if (/suelo/.test(n)) return a.suelo < 40 ? [2, "Suelo hoy en " + a.suelo + " %."] : [1, "Suelo hoy en " + a.suelo + " %."];
    if (/encharc|lluvia fuerte|15 mm/.test(n)) return maxMm >= 15 ? [2, "Hasta " + maxMm + " mm en un día esta semana."] : [1, "Máximo " + maxMm + " mm por día."];
    if (/lluvias seguidas/.test(n)){ var s = 0, m = 0; AG.pronostico.forEach(function(d){ s = d.lluvia >= 70 ? s + 1 : 0; m = Math.max(m, s); }); return m >= 2 ? [2, m + " días seguidos de lluvia en el pronóstico."] : [1, "Sin rachas largas de lluvia."]; }
    return [1, "Revisalo en la próxima visita."];
  }
  var NIVELES = ["Bajo", "Medio", "Alto"];

  function mesDe(a, i){ var d = new Date(a.fecha_analisis + "T12:00:00"); var m = (d.getMonth() + i) % 12; return MESES[m]; }

  function textoPlano(r){
    var a = AG.analisis[r.id], c = a.condiciones_terreno, p = a.predicciones_climaticas, L = [];
    L.push("Análisis de IA · " + r.nombre, "Fecha: " + a.fecha_analisis + " · Modelo: " + a.modelo_ia + " · Confianza: " + Math.round(a.confianza_analisis * 100) + " %", "", a.analisis_general, "", "CONDICIONES DEL TERRENO");
    L.push("- pH estimado: " + AG.fmt(c.ph_estimado, 1), "- Materia orgánica: " + AG.fmt(c.materia_organica, 1) + " %", "- Textura: " + c.textura, "- Drenaje: " + c.drenaje);
    if (c.nitrogeno != null) L.push("- NPK: N " + c.nitrogeno + " · P " + c.fosforo + " · K " + c.potasio);
    L.push("", "PREDICCIONES CLIMÁTICAS");
    [["proximos_30_dias", 30], ["proximos_90_dias", 90], ["proximos_180_dias", 180]].forEach(function(k){ var x = p[k[0]]; L.push("- " + k[1] + " días: " + AG.fmt(x.temperatura_promedio, 1) + " °C, " + x.precipitacion_esperada + ", humedad " + x.humedad_relativa + " %, " + x.dias_lluvia + " días de lluvia"); });
    L.push("", "CULTIVOS RECOMENDADOS");
    a.cultivos_recomendados.forEach(function(x){ L.push("- " + x.nombre + " (" + Math.round(x.probabilidad_exito * 100) + "/100, " + x.epoca_siembra + "): " + x.razon); });
    L.push("", "PLAN DE SEIS MESES");
    for (var i = 1; i <= 6; i++) L.push("- Mes " + i + " (" + mesDe(a, i - 1) + "): " + a.plan_seis_meses["mes_" + i]);
    L.push("", "FACTORES DE RIESGO");
    a.factores_riesgo.forEach(function(f){ var nv = nivelRiesgo(f, r); L.push("- [" + NIVELES[nv[0]] + "] " + f + ". " + nv[1]); });
    L.push("", "OPORTUNIDADES DE OPTIMIZACIÓN");
    var mk = st.marcadas[r.id] || {};
    a.oportunidades_optimizacion.forEach(function(o, i){ L.push((mk[i] ? "[x] " : "[ ] ") + o); });
    return L.join("\n");
  }

  AG.registrar("asistente", {
    titulo: "Asistente IA", tag: "Inteligencia artificial", sub: "Preguntale a tu finca y generá análisis con los datos de tus robots.", icono: "asistente",
    cabecera: function(p){
      var r = p[0] && AG.robot(p[0]);
      return { tag: "Inteligencia artificial", titulo: r ? "Análisis de <em>" + H(r.id) + "</em>" : "Asistente <em>IA</em>", sub: r ? r.nombre + " · " + r.lugar : "Preguntale a tu finca y generá análisis con los datos de tus robots.", tituloPlano: r ? "Análisis " + r.id : "Asistente IA" };
    },
    render: function(el, params){
      if (params[0] && AG.robot(params[0])){ st.tab = "analisis"; st.robot = params[0]; }
      else { st.robot = "AS01"; }
      if (!st.msgs.length) st.msgs.push({ de: "ia", texto: R.saludo(), hora: ahoraTxt() });

      var root = AG.el('<div class="v-asis"><div class="va-tabs" role="tablist"><button type="button" class="va-tab" data-tab="chat" role="tab">Conversar</button><button type="button" class="va-tab" data-tab="analisis" role="tab">Análisis</button></div><div class="va-cuerpo"></div></div>');
      el.appendChild(root);
      var cuerpo = root.querySelector(".va-cuerpo");

      function marcarTabs(){
        [].forEach.call(root.querySelectorAll(".va-tab"), function(b){
          var on = b.dataset.tab === st.tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on);
        });
        root.classList.toggle("en-analisis", st.tab === "analisis");
      }
      function urlTab(){
        try { history.replaceState(null, "", "#/asistente" + (st.tab === "analisis" ? "/" + st.robot : "")); } catch (e){}
        var def = AG.vistas.asistente.cabecera(st.tab === "analisis" ? [st.robot] : []), t = document.getElementById("cabTit"), sb = document.getElementById("cabSub");
        if (t) t.innerHTML = def.titulo; if (sb) sb.textContent = def.sub; document.title = def.tituloPlano + " · Agrótico Smart";
      }

      // ================= Conversar =================
      var msgsEl = null, genId = 0;
      function pintarChat(){
        cuerpo.innerHTML =
          '<div class="va-chat-grid">' +
            '<section class="caja va-chat">' +
              '<div class="va-chat-cab"><div class="va-av">' + AG.icono("asistente") + '</div><div><b>Asistente Agrótico</b><span class="va-en-linea">Usa las lecturas de tus robots · modelo ' + H(AG.usuario.modeloIA) + '</span></div><button type="button" class="btn peq va-nueva">Nueva conversación</button></div>' +
              '<div class="va-msgs" aria-live="polite"></div>' +
              '<div class="chips va-sug" role="group" aria-label="Preguntas sugeridas"></div>' +
              '<form class="va-form" autocomplete="off" novalidate><div class="va-campo"><input class="input va-in" name="q" maxlength="300" placeholder="Escribí tu pregunta, por ejemplo: ¿cuándo riego?" aria-label="Pregunta" aria-describedby="vaErr"><span class="va-cnt" aria-hidden="true"></span></div><button type="submit" class="btn prim va-env" aria-label="Enviar"><span>Enviar</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>' +
              '<p class="va-err" id="vaErr" role="alert" hidden></p>' +
            "</section>" +
            '<aside class="caja plana va-ctx">' +
              '<div class="ct"><h3>Datos que estoy usando</h3><span class="tag">En vivo</span></div><div class="va-robots"></div>' +
              '<div class="va-pron"><span class="tag">Lluvia de la semana en Orosi</span><div class="va-pron-d"></div></div>' +
              '<div class="va-rec"><div class="ct"><h3>Preguntas recientes</h3><button type="button" class="va-link va-hist-x">Borrar</button></div><div class="va-hist"></div></div>' +
            "</aside>" +
          "</div>";
        msgsEl = cuerpo.querySelector(".va-msgs");
        msgsEl.innerHTML = st.msgs.map(burbuja).join("") + (st.msgs.length === 1 && !st.pendiente ? bienvenida() : "");
        cuerpo.querySelector(".va-sug").innerHTML = SUGERENCIAS.map(function(s, i){ return '<button type="button" class="chip" data-sug="' + i + '">' + H(s[0]) + "</button>"; }).join("");
        function robotsCtx(){
          var box = cuerpo.querySelector(".va-robots"); if (!box) return;
          box.innerHTML = AG.robots.map(function(r, i){
            return '<button type="button" class="va-rob" data-rob="' + r.id + '" style="--i:' + i + '"><span class="va-rob-top"><b>' + H(r.id) + " · " + H(lugar(r)) + '</b><span class="est ' + H(r.estado) + '">' + H(r.estado) + '</span></span><span class="va-rob-d">' + H(r.cultivo) + " · suelo " + r.ahora.suelo + " % · hum. " + r.ahora.hum + " % · bat. " + r.bateria + " %</span></button>";
          }).join("") + '<p class="va-ctx-n">Tocá un robot para preguntarme por él.</p>';
        }
        if (st.ctxListo) robotsCtx();
        else {
          cuerpo.querySelector(".va-robots").innerHTML = [0, 1, 2].map(function(){ return '<div class="va-sk-rob" aria-hidden="true"><span class="va-sk" style="width:55%"></span><span class="va-sk" style="width:85%;height:10px"></span></div>'; }).join("");
          despues(function(){ st.ctxListo = true; robotsCtx(); }, 280);
        }
        var mx = Math.max.apply(0, AG.pronostico.map(function(d){ return d.mm; })) || 1;
        cuerpo.querySelector(".va-pron-d").innerHTML = AG.pronostico.map(function(d){ return '<span title="' + H((DIAS[d.dia] || d.dia) + ": " + d.mm + " mm") + '"><i style="height:' + Math.max(4, d.mm / mx * 100) + "%" + (d.lluvia >= 70 ? ";background:var(--cielo)" : "") + '"></i><em>' + H(d.dia.charAt(0)) + "</em></span>"; }).join("");
        pintarHist();
        if (st.pendiente && !st.pendiente.msg) msgsEl.insertAdjacentHTML("beforeend", escribiendo());
        abajo();
      }
      function pintarHist(){
        var box = cuerpo.querySelector(".va-hist"); if (!box) return;
        var l = cargarHist();
        cuerpo.querySelector(".va-hist-x").hidden = !l.length;
        box.innerHTML = l.length ? l.slice(0, 5).map(function(q, i){ return '<button type="button" class="va-hist-i" data-hist="' + i + '"><span>' + H(q) + "</span></button>"; }).join("")
          : '<p class="va-hist-v">Todavía no preguntaste nada. Tus últimas preguntas van a aparecer acá para repetirlas con un toque.</p>';
      }
      // Primeras ideas: cuatro tarjetas con datos reales para empezar la conversación
      function bienvenida(){
        var r1 = AG.robot("AS01"), r3 = AG.robot("AS03"), ll = diasLluvia()[0], caf = precioDe("Café");
        var ideas = [
          [0, "Riego", "Suelo de AS01 en " + r1.ahora.suelo + " %", '<path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/>'],
          [1, "Hongos", "Humedad hasta " + Math.max.apply(0, AG.robots.map(function(x){ return x.ahora.hum; })) + " % esta semana", '<path d="M4 13a8 8 0 0 1 16 0z"/><path d="M10 13v6a2 2 0 0 0 4 0v-6"/>'],
          [5, "Clima", ll ? "Lluvia fuerte el " + (DIAS[ll.dia] || ll.dia) : sumaMm() + " mm en la semana", '<path d="M7 15h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.6A3.2 3.2 0 0 0 7 15z"/><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/>'],
          [3, "Precios", caf ? "Café a " + AG.colones(caf.actual) + " por " + caf.unidad : "Cómo está el mercado", '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>']
        ];
        return '<div class="va-ini" role="group" aria-label="Ideas para empezar"><span class="tag">Para empezar</span><div class="va-ini-g">' + ideas.map(function(x, i){
          return '<button type="button" class="va-ini-c" data-sug="' + x[0] + '" style="--i:' + i + '"><span class="va-ini-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + x[3] + '</svg></span><b>' + H(SUGERENCIAS[x[0]][1]) + "</b><small>" + H(x[2]) + "</small></button>";
        }).join("") + "</div></div>";
      }
      function burbuja(m){
        return '<div class="va-m ' + m.de + '"' + (m.id ? ' data-id="' + m.id + '"' : "") + ">" + (m.de === "ia" ? '<div class="va-av peq">' + AG.icono("asistente") + "</div>" : "") +
          '<div class="va-b"><div class="va-t">' + formato(m.texto) + (m.escribiendo ? '<span class="va-cursor"></span>' : "") + "</div>" + (m.escribiendo ? "" : tarjetasHtml(m.tarjetas)) + '<span class="va-h">' + H(m.hora) + "</span></div></div>";
      }
      function escribiendo(){ return '<div class="va-m ia va-typing"><div class="va-av peq">' + AG.icono("asistente") + '</div><div class="va-b"><span class="va-dots" aria-label="Escribiendo"><i></i><i></i><i></i></span></div></div>'; }
      function abajo(){ if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight; }
      function vivo(){ return msgsEl && root.contains(msgsEl); }
      function nodoDe(m){ return vivo() ? msgsEl.querySelector('[data-id="' + m.id + '"] .va-t') : null; }
      function errorForm(msg){
        var e = cuerpo.querySelector(".va-err"), inp = cuerpo.querySelector(".va-in"); if (!e || !inp) return;
        inp.classList.toggle("err", !!msg); inp.setAttribute("aria-invalid", msg ? "true" : "false");
        e.hidden = !msg; e.textContent = msg || "";
      }
      function contador(){
        var inp = cuerpo.querySelector(".va-in"), c = cuerpo.querySelector(".va-cnt"); if (!inp || !c) return;
        var n = inp.value.length; c.textContent = n >= 240 ? n + "/300" : ""; c.classList.toggle("lim", n >= 290);
      }

      function enviar(txt){
        txt = String(txt || "").trim();
        if (!txt){ errorForm("Escribí una pregunta primero. Podés tocar una sugerencia de arriba."); return false; }
        if (st.ocupado){ errorForm("Esperá a que termine de responder la pregunta anterior."); return false; }
        errorForm(null);
        st.ocupado = true; st.histPos = -1;
        anotarHist(txt); pintarHist();
        var yo = { de: "yo", texto: txt, hora: ahoraTxt() };
        st.msgs.push(yo);
        var res = responder(txt), full = res.texto;
        st.pendiente = { msg: null, full: full, tj: res.tj };
        if (vivo()){ var ini = msgsEl.querySelector(".va-ini"); if (ini) ini.remove(); msgsEl.insertAdjacentHTML("beforeend", burbuja(yo) + escribiendo()); abajo(); }
        despues(function(){
          var m = { de: "ia", texto: "", hora: ahoraTxt(), escribiendo: true, id: "m" + st.msgs.length + "-" + Date.now() };
          st.msgs.push(m); st.pendiente.msg = m;
          var tipo = vivo() && msgsEl.querySelector(".va-typing");
          if (tipo) tipo.remove();
          if (vivo()) msgsEl.insertAdjacentHTML("beforeend", burbuja(m));
          var tokens = full.split(/(\s+)/), i = 0;
          (function paso(){
            i = Math.min(tokens.length, i + 3);
            m.texto = tokens.slice(0, i).join("");
            var nodo = nodoDe(m);
            if (nodo){ nodo.innerHTML = formato(m.texto) + '<span class="va-cursor"></span>'; abajo(); }
            if (i < tokens.length) despues(paso, 30);
            else terminar();
          })();
        }, 550 + Math.min(650, full.length * 1.5));
        return true;
      }
      function terminar(){
        var p = st.pendiente; if (!p) return;
        if (p.msg){ p.msg.texto = p.full; p.msg.escribiendo = false; p.msg.tarjetas = p.tj; }
        else st.msgs.push({ de: "ia", texto: p.full, hora: ahoraTxt(), tarjetas: p.tj });
        st.pendiente = null; st.ocupado = false;
        var nd = p.msg && nodoDe(p.msg);
        if (nd){
          nd.innerHTML = formato(p.full);
          var extra = tarjetasHtml(p.tj);
          if (extra){
            nd.insertAdjacentHTML("afterend", extra);
            var tj = nd.nextElementSibling;
            if (tj) [].forEach.call(tj.querySelectorAll("[data-n]"), function(x){ AG.contar(x, +x.dataset.n, +x.dataset.d, 800); });
            abajo();
          }
        }
        if (vivo()){ var c = msgsEl.querySelector(".va-cursor"); if (c) c.remove(); var t = msgsEl.querySelector(".va-typing"); if (t) t.remove(); }
      }

      // ================= Análisis =================
      var PASOS = function(r){ return ["Leyendo los " + AG.sensores.length + " sensores de " + r.id + " (" + AG.fmt(r.lecturas) + " lecturas)", "Comparando con el pronóstico de 7 días", "Estimando suelo y nutrientes", "Armando el plan de seis meses"]; };
      function pintarAnalisis(esqueleto){
        var r = AG.robot(st.robot), a = AG.analisis[st.robot], u = urgente(r), gen = !!st.generados[st.robot];
        cuerpo.innerHTML =
          '<div class="va-an-bar"><div class="chips va-an-robots">' + AG.robots.map(function(x){ return '<button type="button" class="chip' + (x.id === st.robot ? " on" : "") + '" data-an="' + x.id + '">' + H(x.id) + " · " + H(lugar(x)) + "</button>"; }).join("") + "</div>" +
          '<div class="va-an-acc"><button type="button" class="btn peq va-copiar">Copiar como texto</button><button type="button" class="btn prim va-gen">' + (st.generados[st.robot] ? "Volver a generar" : "Generar análisis") + "</button></div></div>" +
          '<div class="va-urg n' + u.nivel + '" role="status"><span class="va-urg-p" aria-hidden="true"></span><p><b>' + (u.nivel ? "Lo más urgente en " + H(r.id) + ":" : "Todo en orden en " + H(r.id) + ":") + "</b> " +
            (u.nivel ? H(u.txt) + (u.mas ? '<span class="va-urg-m"> · ' + u.mas + (u.mas === 1 ? " punto más" : " puntos más") + "</span>" : "") : "ningún riesgo alto con las lecturas de hoy.") + "</p>" +
            (gen ? '<button type="button" class="btn peq va-urg-b">Ver riesgos</button>' : '<button type="button" class="btn peq" data-ir="robots/' + H(r.id) + '">Ver ' + H(r.id) + "</button>") + "</div>" +
          '<div class="va-an"></div>';
        var cont = cuerpo.querySelector(".va-an");
        if (!a){ cont.innerHTML = '<div class="vacio">No hay datos suficientes para analizar este robot.</div>'; return; }
        if (gen && esqueleto){
          var tok = genId;
          cont.innerHTML = '<div class="va-sk-an" aria-hidden="true"><span class="va-sk va-sk-top"></span><div class="grid g2"><span class="va-sk va-sk-caja"></span><span class="va-sk va-sk-caja"></span></div></div>';
          despues(function(){ if (tok !== genId || !root.contains(cont)) return; pintarResultado(cont, r, a, true); }, 280);
        }
        else if (gen){ pintarResultado(cont, r, a, st.recien === st.robot); st.recien = null; }
        else cont.innerHTML = '<section class="caja va-inicio"><div class="va-av gr">' + AG.icono("asistente") + '</div><div><h3 class="serif">Análisis de ' + H(r.nombre) + "</h3><p>El asistente cruza las lecturas de " + H(r.id) + ", el pronóstico y los datos de suelo para darte un plan de seis meses. Último análisis guardado: " + H(AG.fecha(a.fecha_analisis + "T12:00:00", { year: "numeric" })) + ", confianza " + Math.round(a.confianza_analisis * 100) + ' %.</p><button type="button" class="btn lima va-gen">Generar análisis</button></div></section>' +
          (r.estado !== "activo" ? '<div class="aviso">' + H(r.id) + " está en " + H(r.estado) + ". El análisis usa las últimas lecturas disponibles.</div>" : "");
      }
      function generar(){
        var r = AG.robot(st.robot), cont = cuerpo.querySelector(".va-an"), pasos = PASOS(r);
        if (!cont || !AG.analisis[st.robot]) return;
        var token = ++genId, rid = st.robot;
        cont.innerHTML = '<section class="caja va-proc"><div class="ct"><h3>Generando análisis de ' + H(r.id) + '</h3><span class="tag va-proc-p">0 %</span></div><div class="barra va-proc-b"><i style="width:0"></i></div><ol class="va-pasos">' +
          pasos.map(function(p, i){ return '<li data-p="' + i + '"><span class="va-paso-ic"></span>' + H(p) + "</li>"; }).join("") + "</ol></section>";
        var gen = cuerpo.querySelectorAll(".va-gen"); [].forEach.call(gen, function(b){ b.disabled = true; });
        var i = 0;
        (function paso(){
          if (token !== genId || !root.contains(cont)) return;
          var lis = cont.querySelectorAll(".va-pasos li");
          [].forEach.call(lis, function(li, k){ li.classList.toggle("hecho", k < i); li.classList.toggle("activo", k === i); });
          var pct = Math.round(i / pasos.length * 100);
          cont.querySelector(".va-proc-b i").style.width = pct + "%"; cont.querySelector(".va-proc-p").textContent = pct + " %";
          if (i < pasos.length){ i++; despues(paso, 700); }
          else despues(function(){ if (token !== genId || !root.contains(cont)) return; st.generados[rid] = true; st.recien = rid; pintarAnalisis(); AG.toast("Análisis de " + r.id + " listo"); }, 450);
        })();
      }

      function pintarResultado(cont, r, a, anim){
        var c = a.condiciones_terreno, p = a.predicciones_climaticas, conf = Math.round(a.confianza_analisis * 100);
        var tieneNPK = c.nitrogeno != null && c.fosforo != null && c.potasio != null;
        var phPos = Math.max(0, Math.min(100, (c.ph_estimado - 4) / 4 * 100));
        var periodos = [["proximos_30_dias", "30 días"], ["proximos_90_dias", "90 días"], ["proximos_180_dias", "180 días"]];
        var mk = st.marcadas[r.id] = st.marcadas[r.id] || {};
        var cultivos = a.cultivos_recomendados.slice().sort(function(x, y){ return y.probabilidad_exito - x.probabilidad_exito; });
        cont.innerHTML =
          '<section class="caja oscura va-res-top"><div><span class="tag">Análisis de IA · ' + H(a.modelo_ia) + " · " + H(AG.fecha(a.fecha_analisis + "T12:00:00", { year: "numeric" })) + '</span><p class="va-gral serif">' + H(a.analisis_general) + '</p></div><div class="va-conf"><div class="va-conf-r" style="--p:' + conf + '"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#f1ede2" stroke-opacity=".14" stroke-width="10"/><circle cx="60" cy="60" r="50" fill="none" stroke="#d3ea6a" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (314.16 * conf / 100).toFixed(1) + ' 314.16" transform="rotate(-90 60 60)"/></svg><b class="serif"><span class="va-conf-n">' + conf + '</span><small>%</small></b></div><span class="tag">Confianza del análisis</span></div></section>' +
          '<div class="grid g2">' +
            '<section class="caja"><div class="ct"><h3>Condiciones del terreno</h3><span class="tag">' + H(c.textura) + '</span></div>' +
              '<div class="va-ph"><div class="va-ph-l"><span>pH estimado</span><b>' + AG.fmt(c.ph_estimado, 1) + '</b></div><div class="va-ph-esc"><span class="va-ph-m" style="left:' + phPos + '%"></span></div><div class="va-ph-e"><span>4 ácido</span><span>6</span><span>8 alcalino</span></div></div>' +
              '<dl class="va-dl"><div><dt class="tag">Materia orgánica</dt><dd>' + AG.fmt(c.materia_organica, 1) + ' %</dd></div><div><dt class="tag">Textura</dt><dd>' + H(c.textura) + '</dd></div><div><dt class="tag">Drenaje</dt><dd>' + H(c.drenaje) + "</dd></div></dl>" +
              (tieneNPK ? '<div class="va-npk"><span class="tag">Nutrientes NPK (índice 0–100)</span><div class="va-npk-g"></div></div>' : "") +
            "</section>" +
            '<section class="caja"><div class="ct"><h3>Predicciones climáticas</h3><span class="tag">Promedios</span></div><div class="va-pred">' +
              periodos.map(function(k){ var x = p[k[0]], dias = parseInt(k[1], 10); return '<div class="va-pred-c"><span class="tag">' + k[1] + '</span><b class="serif">' + AG.fmt(x.temperatura_promedio, 1) + '<small>°C</small></b><dl><div><dt>Lluvia</dt><dd>' + H(x.precipitacion_esperada) + '</dd></div><div><dt>Humedad</dt><dd>' + x.humedad_relativa + ' %</dd></div><div><dt>Días de lluvia</dt><dd>' + x.dias_lluvia + ' de ' + dias + '</dd></div></dl><div class="barra"><i style="width:0;background:var(--cielo)" data-w="' + Math.round(x.dias_lluvia / dias * 100) + '"></i></div></div>'; }).join("") +
            "</div></section>" +
          "</div>" +
          '<section class="caja"><div class="ct"><h3>Cultivos recomendados</h3><span class="tag">Puntaje de éxito</span></div><div class="va-cult">' +
            cultivos.map(function(x, i){ var s = Math.round(x.probabilidad_exito * 100); return '<div class="va-cult-i" style="--i:' + i + '"><div class="va-anillo" style="--p:' + s + '"><b>' + s + '</b></div><div><b>' + H(x.nombre) + '</b><span class="va-epoca">Siembra: ' + H(x.epoca_siembra) + "</span><p>" + H(x.razon) + "</p></div></div>"; }).join("") +
          "</div></section>" +
          '<section class="caja"><div class="ct"><h3>Plan de seis meses</h3><span class="tag">Desde ' + H(mesDe(a, 0)) + '</span></div><ol class="va-plan">' +
            [1, 2, 3, 4, 5, 6].map(function(i){ return '<li style="--i:' + i + '"><span class="va-plan-m">Mes ' + i + "<em>" + H(mesDe(a, i - 1)) + '</em></span><span class="va-plan-p"></span><p>' + H(a.plan_seis_meses["mes_" + i] || "") + "</p></li>"; }).join("") +
          "</ol></section>" +
          '<div class="grid g2">' +
            '<section class="caja va-riesgos-sec"><div class="ct"><h3>Factores de riesgo</h3><span class="tag">Con las lecturas de hoy</span></div><ul class="va-riesgos">' +
              a.factores_riesgo.map(function(f){ var nv = nivelRiesgo(f, r); return '<li><span class="va-nivel n' + nv[0] + '">' + NIVELES[nv[0]] + "</span><div><b>" + H(f) + "</b><span>" + H(nv[1]) + "</span></div></li>"; }).join("") +
            "</ul></section>" +
            '<section class="caja"><div class="ct"><h3>Oportunidades de optimización</h3><span class="tag va-op-c"></span></div><ul class="va-ops">' +
              a.oportunidades_optimizacion.map(function(o, i){ return '<li><label><input type="checkbox" data-op="' + i + '"' + (mk[i] ? " checked" : "") + '><span class="va-check"></span><span class="va-op-t">' + H(o) + "</span></label></li>"; }).join("") +
            '</ul><div class="barra va-op-b"><i style="width:0"></i></div></section>' +
          "</div>";
        if (tieneNPK) AG.barras(cont.querySelector(".va-npk-g"), [{ etiqueta: "N · nitrógeno", v: c.nitrogeno, color: "linear-gradient(180deg,var(--helecho),rgb(95 127 43/.55))" }, { etiqueta: "P · fósforo", v: c.fosforo, color: "linear-gradient(180deg,var(--cielo),rgb(91 127 149/.55))" }, { etiqueta: "K · potasio", v: c.potasio, color: "linear-gradient(180deg,var(--lima),rgb(211 234 106/.6))" }], { alto: 150, max: 100 });
        contarOps();
        if (anim !== false) AG.contar(cont.querySelector(".va-conf-n"), conf, 0);
        requestAnimationFrame(function(){ [].forEach.call(cont.querySelectorAll("[data-w]"), function(i){ i.style.width = i.dataset.w + "%"; }); });
      }
      function contarOps(){
        var a = AG.analisis[st.robot], mk = st.marcadas[st.robot] || {}, tot = a.oportunidades_optimizacion.length, n = 0;
        for (var i = 0; i < tot; i++) if (mk[i]) n++;
        var c = cuerpo.querySelector(".va-op-c"), b = cuerpo.querySelector(".va-op-b i");
        if (c) c.textContent = n + " de " + tot + " hechas";
        if (b) b.style.width = (n / tot * 100) + "%";
        return [n, tot];
      }

      function copiar(){
        if (!st.generados[st.robot]){ AG.toast("Primero generá el análisis"); return; }
        var txt = textoPlano(AG.robot(st.robot));
        function manual(){
          var box = cuerpo.querySelector(".va-manual");
          if (!box){ cuerpo.querySelector(".va-an").insertAdjacentHTML("afterbegin", '<section class="caja va-manual"><div class="ct"><h3>Copiá el análisis</h3><button type="button" class="btn peq va-manual-x">Cerrar</button></div><textarea class="input" rows="8" readonly></textarea></section>'); box = cuerpo.querySelector(".va-manual"); }
          var ta = box.querySelector("textarea"); ta.value = txt; ta.focus(); ta.select();
          AG.toast("Seleccioné el texto: copialo con Ctrl+C");
        }
        function respaldo(){
          var ok = false, ta = document.createElement("textarea");
          ta.value = txt; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; ta.style.top = "0";
          document.body.appendChild(ta); ta.select();
          try { ok = typeof document.execCommand === "function" && document.execCommand("copy"); } catch (e){ ok = false; }
          ta.remove();
          if (ok) AG.toast("Análisis copiado al portapapeles"); else manual();
        }
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function"){
          navigator.clipboard.writeText(txt).then(function(){ AG.toast("Análisis copiado al portapapeles"); }, respaldo);
        } else respaldo();
      }

      // ================= Eventos =================
      function pintar(){ marcarTabs(); if (st.tab === "chat") pintarChat(); else pintarAnalisis(); }
      root.addEventListener("click", function(ev){
        var b = ev.target.closest("button"); if (!b || !root.contains(b)) return;
        if (b.dataset.tab){ if (b.dataset.tab !== st.tab){ genId++; st.tab = b.dataset.tab; urlTab(); pintar(); } return; }
        if (b.dataset.sug != null){ enviar(SUGERENCIAS[+b.dataset.sug][1]); return; }
        if (b.dataset.rob){ enviar("¿Cómo está " + b.dataset.rob + "?"); return; }
        if (b.classList.contains("va-nueva")){
          if (st.ocupado){ AG.toast("Esperá a que termine de responder"); return; }
          st.msgs = [{ de: "ia", texto: R.saludo(), hora: ahoraTxt() }]; pintarChat(); AG.toast("Conversación nueva"); return;
        }
        if (b.dataset.an){ if (b.dataset.an !== st.robot){ genId++; st.robot = b.dataset.an; urlTab(); pintarAnalisis(true); } return; }
        if (b.dataset.ir){ AG.ir(b.dataset.ir); return; }
        if (b.dataset.verAn){ genId++; st.tab = "analisis"; st.robot = b.dataset.verAn; urlTab(); pintar(); return; }
        if (b.dataset.hist != null){ var hq = cargarHist()[+b.dataset.hist]; if (hq) enviar(hq); return; }
        if (b.classList.contains("va-hist-x")){ st.hist = []; guardarHist(); pintarHist(); AG.toast("Borraste las preguntas recientes"); return; }
        if (b.classList.contains("va-urg-b")){ var sec = cuerpo.querySelector(".va-riesgos-sec"); if (sec){ if (sec.scrollIntoView) sec.scrollIntoView({ behavior: "smooth", block: "start" }); sec.classList.remove("va-pulso"); void sec.offsetWidth; sec.classList.add("va-pulso"); } return; }
        if (b.classList.contains("va-gen")){ generar(); return; }
        if (b.classList.contains("va-copiar")){ copiar(); return; }
        if (b.classList.contains("va-manual-x")){ var m = cuerpo.querySelector(".va-manual"); if (m) m.remove(); return; }
      });
      root.addEventListener("submit", function(ev){
        ev.preventDefault();
        var inp = root.querySelector(".va-in"); if (!inp) return;
        if (enviar(inp.value)){ inp.value = ""; contador(); }
        inp.focus();
      });
      root.addEventListener("input", function(ev){
        if (!ev.target.classList.contains("va-in")) return;
        if (ev.target.value.trim()) errorForm(null);
        contador();
      });
      root.addEventListener("keydown", function(ev){
        var t = ev.target; if (!t.classList || !t.classList.contains("va-in")) return;
        var l = cargarHist(); if (!l.length) return;
        // Flecha arriba con el campo vacío (o recorriendo el historial) trae preguntas anteriores
        if (ev.key === "ArrowUp" && (!t.value || st.histPos >= 0)){ ev.preventDefault(); st.histPos = Math.min(l.length - 1, st.histPos + 1); t.value = l[st.histPos]; contador(); }
        else if (ev.key === "ArrowDown" && st.histPos >= 0){ ev.preventDefault(); st.histPos--; t.value = st.histPos >= 0 ? l[st.histPos] : ""; contador(); }
        else if (ev.key.length === 1) st.histPos = -1;
      });
      root.addEventListener("change", function(ev){
        var t = ev.target; if (!t.dataset || t.dataset.op == null) return;
        var mk = st.marcadas[st.robot] = st.marcadas[st.robot] || {};
        mk[+t.dataset.op] = t.checked;
        var c = contarOps();
        if (c[0] === c[1]) AG.toast("Completaste todas las oportunidades de " + st.robot);
      });

      pintar();
      return function(){ genId++; pararTimers(); if (st.pendiente) terminar(); };
    }
  });
})();
