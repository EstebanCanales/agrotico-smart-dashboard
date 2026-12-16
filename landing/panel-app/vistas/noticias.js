// Vista "noticias": lo que toca tus cultivos arriba, filtros, destacada, lectura con teclado y guardadas.
(function(){
  var AG = window.AG;

  // Estado en memoria (se conserva al cambiar de vista)
  var guardadas = {}, leidas = {};
  var estado = { cat: "Todas", q: "", abierta: null, robot: null };
  var repintar = null;

  var COLOR = { "Clima": "var(--cielo)", "Café": "var(--musgo)", "Tecnología": "var(--lima)", "Mercado": "var(--helecho)", "Plagas": "var(--tinta)" };
  var SLUG = { "Clima": "clima", "Café": "cafe", "Tecnología": "tec", "Mercado": "mercado", "Plagas": "plagas" };
  // Ilustraciones por categoría (trazo con atributos para que se vea igual en cualquier render)
  var DIB = {
    clima: '<path d="M18 36h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 8 8 0 0 0-1 18z"/><path d="M22 42l-2 5M30 42l-2 5M38 42l-2 5"/>',
    cafe: '<ellipse cx="30" cy="28" rx="11" ry="15" transform="rotate(-28 30 28)"/><path d="M23 39c6-5 8-15 14-22"/>',
    tec: '<rect x="17" y="17" width="26" height="26" rx="5"/><rect x="24" y="24" width="12" height="12" rx="2"/><path d="M24 11v6M36 11v6M24 43v6M36 43v6M11 24h6M11 36h6M43 24h6M43 36h6"/>',
    mercado: '<path d="M10 44l11-12 8 7 15-17"/><path d="M36 22h8v8"/><path d="M10 50h40"/>',
    plagas: '<path d="M30 46c-7 0-11-6-11-13s4-13 11-13 11 6 11 13-4 13-11 13z"/><path d="M30 20v26M22 14l4 6M38 14l-4 6M19 30h-7M41 30h7M20 39l-6 4M40 39l6 4"/>'
  };
  var TRAZO = { clima: "#5b7f95", cafe: "#d3ea6a", tec: "#24391a", mercado: "#5f7f2b", plagas: "#17200f" };
  function dib(n, cls, trazo){ var k = SLUG[n.cat] || "mercado";
    return '<svg class="' + cls + '" viewBox="0 0 60 60" fill="none" stroke="' + (trazo || TRAZO[k]) + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + DIB[k] + "</svg>"; }
  function contar(c){ return AG.noticias.filter(function(n){ return c === "Todas" || n.cat === c; }).length; }

  // Datos de ejemplo propios de esta vista: robots a los que toca cada noticia y el texto completo
  var EXTRA = {
    1: { robots: ["AS01", "AS02"], cuerpo: [
      "El Instituto Meteorológico Nacional prevé que un sistema de baja presión se acerque al país desde el Caribe a partir del jueves. Los modelos muestran aguaceros fuertes por la tarde y parte de la noche en Cartago, San José y Heredia, con acumulados que podrían superar los 40 milímetros en pocas horas.",
      "Las zonas altas del Valle Central serían las más afectadas, sobre todo en laderas con suelos ya húmedos por las lluvias de noviembre. El IMN recomienda limpiar cunetas y drenajes, revisar techos de beneficios y bodegas, y evitar labores de campo en las horas de más lluvia.",
      "Para el fin de semana se espera que el sistema se aleje y vuelvan las mañanas secas, lo que abre una ventana para cosechar y secar grano."
    ] },
    2: { robots: ["AS01"], cuerpo: [
      "Productores de Orosi y Paraíso reportan que la maduración del café llegó unas dos semanas antes de lo normal. Las noches frescas de octubre y un buen llenado del grano adelantaron el color en las zonas altas.",
      "El Instituto del Café recomienda planear las cuadrillas de recolección con tiempo, porque la mano de obra se vuelve más escasa cuando varias zonas cosechan a la vez. También sugiere separar los lotes por altura para cuidar la calidad en taza.",
      "Algunas cooperativas ya abrieron recibidores antes de la fecha habitual para recibir el grano adelantado."
    ] },
    3: { robots: ["AS03"], cuerpo: [
      "Un estudio del Tecnológico de Costa Rica con fincas pequeñas de Zarcero comparó el riego por calendario con el riego guiado por sensores de humedad del suelo. Las fincas que regaron solo cuando el suelo bajaba de un límite usaron hasta 30 % menos agua.",
      "Los investigadores midieron la humedad cada hora durante seis meses en hortalizas y papa. Además del ahorro de agua, vieron menos problemas de hongos en la raíz, porque el suelo pasaba menos tiempo encharcado.",
      "El equipo destaca que el beneficio aparece cuando la persona productora ajusta el límite según el cultivo y la época, no solo por tener el sensor instalado."
    ] },
    4: { robots: [], cuerpo: [
      "El precio del chile dulce en el CENADA subió de ₡1.065 a ₡1.150 el kilo en una semana, según el Consejo Nacional de Producción. La menor oferta de diciembre, por lluvias en zonas productoras, explica buena parte del aumento.",
      "Los comerciantes esperan que el precio se mantenga alto hasta que entren las cosechas de enero. Para quien tenga producto listo, puede ser un buen momento para vender, sobre todo calidad de primera."
    ] },
    5: { robots: [], cuerpo: [
      "El IMN anticipa que la estación seca llegará con lluvias por debajo del promedio al Pacífico Norte entre enero y marzo. Guanacaste y parte de Puntarenas podrían tener déficits importantes en los primeros meses del año.",
      "Se recomienda revisar reservorios, planear la siembra según el agua disponible y priorizar sistemas de riego eficientes. Las autoridades también piden atención al riesgo de incendios forestales en potreros secos."
    ] },
    6: { robots: ["AS01"], cuerpo: [
      "El Ministerio de Agricultura y Ganadería reporta un aumento de casos de roya en cafetales sobre los 1.200 metros. La humedad alta y constante de noviembre, con noches nubladas, favoreció el desarrollo del hongo.",
      "Los técnicos piden revisar el envés de las hojas en busca del polvillo anaranjado, sobre todo en lotes con sombra densa o poca ventilación. Detectarla temprano permite controlar con menos aplicaciones y menos costo.",
      "También recomiendan regular la sombra, mantener la nutrición al día y llevar un registro de los focos para ver si avanzan de una semana a otra."
    ] },
    7: { robots: ["AS03"], cuerpo: [
      "El precio de la papa en el CENADA se movió menos de 2 % en el último mes, pese a la temporada de lluvias que suele complicar la cosecha en las zonas altas de Cartago y Alajuela.",
      "El Consejo Nacional de Producción atribuye la estabilidad a una buena oferta almacenada y a que las lluvias no afectaron tanto las principales zonas productoras. Para quien planea sembrar en febrero, un precio estable ayuda a calcular costos con más certeza."
    ] }
  };

  // Qué significa cada noticia para la finca, con datos de los robots y del mercado
  function paraTuFinca(n){
    var as1 = AG.robot("AS01"), jue = AG.pronostico[1];
    switch (n.id){
      case 1: return { txt: "AS01 y AS02 están en la zona. El pronóstico marca " + jue.lluvia + " % de lluvia el jueves con " + jue.mm + " mm: revisá drenajes y cosechá antes si podés." };
      case 2: return { txt: "Tu parcela de café en Orosi está a " + AG.fmt(as1.altitud) + " m. Si el grano ya maduró, aprovechá los días secos del fin de semana.", producto: "Café en fruta" };
      case 3: return { txt: "AS01 mide la humedad del suelo todo el día; hoy marca " + as1.ahora.suelo + " %, debajo del 40 % que necesita el café. Regá solo cuando baje de ese límite." };
      case 4: return { txt: "Si tenés chile dulce listo, es buen momento para vender.", producto: "Chile dulce" };
      case 5: return { txt: "Tus robots están en el Valle Central y la zona norte alta, así que el efecto directo en tus fincas es menor." };
      case 6: return { txt: "La humedad del aire en AS01 está en " + as1.ahora.hum + " %. Con noches sobre 85 % sube el riesgo de roya: revisá el envés de las hojas esta semana." };
      case 7: return { txt: "AS03 en Zarcero está preparando terreno para papa. Un precio estable ayuda a planear la siembra de febrero.", producto: "Papa" };
    }
    return null;
  }
  function precio(nombre){ for (var i = 0; i < AG.precios.length; i++) if (AG.precios[i].producto === nombre) return AG.precios[i]; return null; }
  function robotsDe(n){ return ((EXTRA[n.id] || {}).robots || []).map(AG.robot).filter(Boolean); }
  function etiquetaRobot(r){ return r.cultivo.toLowerCase() + " en " + r.lugar.split(",")[0]; }
  function afectaTxt(n){ var l = robotsDe(n).map(etiquetaRobot); return l.length ? l.join(" y ") : ""; }
  function minutos(n){
    var txt = [n.titulo, n.resumen].concat((EXTRA[n.id] || {}).cuerpo || []).join(" ");
    return Math.max(1, Math.round(txt.split(/\s+/).length / 170));
  }

  function horas(h){
    var m;
    if ((m = /(\d+)\s*h\b/.exec(h))) return +m[1];
    if (/ayer/.test(h)) return 24;
    if ((m = /(\d+)\s*d[ií]as?/.exec(h))) return +m[1] * 24;
    if ((m = /(\d+)\s*semanas?/.exec(h))) return +m[1] * 168;
    return 9999;
  }
  function esNueva(n){ return horas(n.hace) <= 48 && !leidas[n.id]; }
  function nuevas(){ return AG.noticias.filter(esNueva).length; }
  function nGuardadas(){ return Object.keys(guardadas).length; }
  function norm(s){ return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function noticia(id){ for (var i = 0; i < AG.noticias.length; i++) if (AG.noticias[i].id === id) return AG.noticias[i]; return null; }
  function categorias(){ var v = []; AG.noticias.forEach(function(n){ if (v.indexOf(n.cat) < 0) v.push(n.cat); }); return v; }
  function mover(el){ if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ behavior: "smooth", block: "start" }); }

  function actualizarMenu(){
    var c = nuevas();
    [].forEach.call(document.querySelectorAll('.navl[href="#/noticias"]'), function(a){
      var s = a.querySelector(".cnt");
      if (c){ if (!s){ s = document.createElement("span"); s.className = "cnt"; a.appendChild(s); } s.textContent = c; }
      else if (s) s.parentNode.removeChild(s);
    });
  }

  function filtradas(){
    var q = norm(estado.q.trim());
    return AG.noticias.filter(function(n){
      if (estado.cat === "Guardadas" ? !guardadas[n.id] : estado.cat !== "Todas" && n.cat !== estado.cat) return false;
      if (estado.robot && ((EXTRA[n.id] || {}).robots || []).indexOf(estado.robot) < 0) return false;
      return !q || norm(n.titulo + " " + n.resumen + " " + n.fuente + " " + n.cat + " " + afectaTxt(n)).indexOf(q) >= 0;
    });
  }

  var MARCA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';
  var HOJA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>';
  function catHtml(n){ return '<span class="vn-cat" style="--c:' + (COLOR[n.cat] || "var(--helecho)") + '">' + AG.h(n.cat) + "</span>"; }
  function afectaHtml(n){ var t = afectaTxt(n); return t ? '<span class="vn-afe">' + HOJA + "Te afecta: " + AG.h(t) + "</span>" : ""; }
  function btnGuardar(n, extra){
    var on = !!guardadas[n.id];
    return '<button class="vn-marca' + (on ? " on" : "") + (extra ? " " + extra : "") + '" type="button" data-guardar="' + n.id + '" aria-pressed="' + on + '" aria-label="' + (on ? "Quitar de guardadas" : "Guardar noticia") + '" title="' + (on ? "Guardada" : "Guardar") + '">' + MARCA + "</button>";
  }

  AG.registrar("noticias", {
    titulo: "Noticias", tag: "Noticias del agro", icono: "noticias",
    sub: "Lo que pasa en el clima, el mercado y el campo de Costa Rica, filtrado para tu finca.",
    cuenta: function(){ return nuevas(); },
    acciones: function(cont){
      var b = AG.el('<button class="btn peq vn-acc" type="button">Marcar como leídas</button>');
      b.addEventListener("click", function(){
        var c = nuevas();
        if (!c){ AG.toast("No tenés noticias nuevas"); return; }
        AG.noticias.forEach(function(n){ leidas[n.id] = true; });
        actualizarMenu(); if (repintar) repintar();
        AG.toast(c === 1 ? "Marcaste 1 noticia como leída" : "Marcaste " + c + " noticias como leídas");
      });
      cont.appendChild(b);
    },
    render: function(el){
      var raiz = AG.el(
        '<div class="v-noticias vn-carga">' +
          '<section class="vn-afecta" aria-label="Noticias que tocan tus cultivos"></section>' +
          '<div class="vn-filtros"><div class="chips vn-chips" aria-label="Categorías"></div>' +
            '<input class="input vn-q" type="search" placeholder="Buscá por tema, fuente o palabra" aria-label="Buscar noticias"></div>' +
          '<p class="tag vn-res" aria-live="polite"></p>' +
          '<div class="vn-slot"></div>' +
          '<div class="vn-cuerpo"></div>' +
        "</div>");
      el.appendChild(raiz);
      var $ = function(s){ return raiz.querySelector(s); };
      $(".vn-q").value = estado.q;

      // ---------- Te afecta: una fila por cultivo de tus robots ----------
      function pintarAfecta(){
        var filas = AG.robots.map(function(r){
          var rel = AG.noticias.filter(function(n){ return ((EXTRA[n.id] || {}).robots || []).indexOf(r.id) >= 0; });
          return { r: rel.length ? r : null, rel: rel, sin: rel.filter(function(n){ return !leidas[n.id]; }).length };
        }).filter(function(f){ return f.r; });
        var total = {}; filas.forEach(function(f){ f.rel.forEach(function(n){ total[n.id] = 1; }); });
        var n = Object.keys(total).length;
        if (!n){ $(".vn-afecta").innerHTML = ""; return; }
        $(".vn-afecta").innerHTML =
          '<div class="vn-acab"><span class="tag">Te afecta</span><p><b class="serif">' + n + "</b> " + (n === 1 ? "noticia toca" : "noticias tocan") + " los cultivos de tus robots</p></div>" +
          '<div class="vn-alista">' + filas.map(function(f){
            var ult = f.rel.filter(function(n){ return !leidas[n.id]; })[0] || f.rel[0], on = estado.robot === f.r.id;
            return '<button class="vn-afila sk' + (on ? " on" : "") + '" type="button" data-robot="' + f.r.id + '" aria-pressed="' + on + '">' +
              '<span class="vn-acul">' + HOJA + "<b>" + AG.h(etiquetaRobot(f.r).replace(/^./, function(c){ return c.toUpperCase(); })) + '</b><small class="tag">' + f.r.id + " · " + f.rel.length + (f.rel.length === 1 ? " noticia" : " noticias") + "</small></span>" +
              '<span class="vn-ault">' + AG.h(ult.titulo) + "</span>" +
              (f.sin ? '<span class="vn-asin">' + f.sin + " sin leer" + "</span>" : '<span class="vn-asin leido">Al día</span>') +
            "</button>";
          }).join("") + "</div>";
      }

      function pintarChips(){
        var cats = ["Todas"].concat(categorias()), g = nGuardadas();
        $(".vn-chips").innerHTML = cats.map(function(c){
          var on = estado.cat === c;
          return '<button class="chip vn-chc' + (on ? " on" : "") + '" type="button" data-cat="' + AG.h(c) + '" aria-pressed="' + on + '"' + (COLOR[c] ? ' style="--c:' + COLOR[c] + '"' : "") + ">" + (COLOR[c] ? '<i class="vn-cd"></i>' : "") + AG.h(c) + '<span class="vn-cn">' + contar(c) + "</span></button>";
        }).join("") + '<button class="chip vn-chg' + (estado.cat === "Guardadas" ? " on" : "") + '" type="button" data-cat="Guardadas" aria-pressed="' + (estado.cat === "Guardadas") + '">' + MARCA + "Guardadas" + (g ? "<b>" + g + "</b>" : "") + "</button>";
      }

      function vecinas(n){
        var lista = filtradas(), i = lista.indexOf(n);
        if (i < 0) return { lista: lista, i: -1, ant: null, sig: lista[0] || null };
        return { lista: lista, i: i, ant: i > 0 ? lista[i - 1] : null, sig: i < lista.length - 1 ? lista[i + 1] : null };
      }

      function pintarLector(animar){
        var slot = $(".vn-slot"), n = estado.abierta && noticia(estado.abierta);
        if (!n){ slot.innerHTML = ""; return; }
        var f = paraTuFinca(n), p = f && f.producto ? precio(f.producto) : null, on = !!guardadas[n.id], vc = vecinas(n);
        var cuerpo = (EXTRA[n.id] || {}).cuerpo || [];
        var precioHtml = "";
        if (p){ var v = AG.pct(p.actual, p.anterior);
          precioHtml = '<div class="vn-dato"><span class="tag">' + AG.h(p.producto) + " hoy</span><b>" + AG.colones(p.actual) + "<small> por " + AG.h(p.unidad) + '</small></b><span class="' + (v >= 0 ? "sube" : "baja") + '">' + (v >= 0 ? "+" : "−") + AG.fmt(Math.abs(v), 1) + " % vs anterior</span></div>"; }
        slot.innerHTML =
          '<article class="caja vn-lector' + (animar ? " entra" : "") + '" aria-label="Lectura de la noticia" tabindex="-1">' +
            '<div class="vn-lcab">' + catHtml(n) + '<span class="tag">' + AG.h(n.fuente) + " · " + AG.h(n.hace) + " · " + minutos(n) + " min de lectura</span>" +
              '<button class="btn peq vn-cerrar" type="button" aria-label="Cerrar la lectura">Cerrar</button></div>' +
            (afectaTxt(n) ? '<div class="vn-lafe">' + afectaHtml(n) + "</div>" : "") +
            '<h2 class="serif vn-ltit">' + AG.h(n.titulo) + "</h2>" +
            '<p class="vn-lres">' + AG.h(n.resumen) + "</p>" +
            (cuerpo.length ? '<div class="vn-ltxt">' + cuerpo.map(function(t){ return "<p>" + AG.h(t) + "</p>"; }).join("") + "</div>" : "") +
            (f ? '<div class="vn-finca"><div><span class="tag">Para tu finca</span><p>' + AG.h(f.txt) + "</p></div>" + precioHtml + "</div>" : "") +
            '<div class="vn-lacc">' +
              '<button class="btn ' + (on ? "lima" : "prim") + ' vn-lguardar" type="button" data-guardar="' + n.id + '" aria-pressed="' + on + '">' + MARCA + (on ? "Guardada" : "Guardar") + "</button>" +
              (p ? '<button class="btn vn-vprecio" type="button" data-prod="' + AG.h(p.producto) + '">Ver precio de ' + AG.h(p.producto.toLowerCase()) + "</button>" : "") +
            "</div>" +
            '<nav class="vn-lnav" aria-label="Moverse entre noticias">' +
              '<button class="btn peq vn-ant" type="button"' + (vc.ant ? ' data-id="' + vc.ant.id + '"' : " disabled") + '>← Anterior</button>' +
              '<span class="vn-lpos">' + (vc.i >= 0 ? (vc.i + 1) + " de " + vc.lista.length : "Fuera del filtro actual") + '<small class="vn-kbd"> · usá <kbd>←</kbd> <kbd>→</kbd></small></span>' +
              '<button class="btn peq vn-sig" type="button"' + (vc.sig ? ' data-id="' + vc.sig.id + '"' : " disabled") + ">Siguiente →</button>" +
            "</nav>" +
          "</article>";
      }

      function esqueleto(){
        $(".vn-cuerpo").innerHTML = '<div class="vn-sk vn-skdest" aria-hidden="true"></div><div class="vn-grilla" aria-hidden="true">' +
          [0, 1, 2].map(function(){ return '<div class="caja vn-skt"><i></i><i></i><i></i><i></i></div>'; }).join("") + "</div>";
        $(".vn-res").textContent = "Cargando noticias…";
      }

      function pintar(){
        pintarChips(); pintarAfecta();
        if (raiz.classList.contains("vn-carga")) return;
        var lista = filtradas(), total = AG.noticias.length, cuerpo = $(".vn-cuerpo");
        var partes = [];
        if (estado.cat !== "Todas") partes.push(estado.cat);
        if (estado.robot){ var rb = AG.robot(estado.robot); if (rb) partes.push(etiquetaRobot(rb)); }
        if (estado.q.trim()) partes.push("“" + estado.q.trim() + "”");
        $(".vn-res").textContent = (lista.length === 1 ? "1 noticia" : lista.length + " noticias") + (lista.length !== total ? " de " + total : "") + (partes.length ? " · " + partes.join(" · ") : "");
        if (!lista.length){
          var sinGuardadas = estado.cat === "Guardadas" && !nGuardadas() && !estado.q.trim() && !estado.robot;
          cuerpo.innerHTML = '<div class="caja plana vn-vacio">' +
            '<span class="vn-vicono">' + (sinGuardadas ? MARCA : AG.icono("noticias")) + "</span>" +
            (sinGuardadas
              ? '<h3 class="serif">Todavía no guardaste noticias</h3><p>Abrí una noticia y tocá <b>Guardar</b> para tenerla a mano cuando la necesités.</p><button class="btn peq vn-todas" type="button">Ver todas las noticias</button>'
              : '<h3 class="serif">No encontramos noticias' + (estado.q.trim() ? " con “" + AG.h(estado.q.trim()) + "”" : "") + (estado.cat !== "Todas" ? " en " + AG.h(estado.cat.toLowerCase()) : "") + "</h3><p>Probá con otra palabra o revisá otra categoría.</p>" +
                '<button class="btn peq vn-limpiar" type="button">Limpiar filtros</button>') +
            "</div>";
          return;
        }
        var d = lista[0], fd = paraTuFinca(d);
        var html = '<article class="caja oscura vn-dest vn-c-' + (SLUG[d.cat] || "mercado") + (estado.abierta === d.id ? " abierta" : "") + '" data-id="' + d.id + '" tabindex="0" role="button" aria-label="Leer: ' + AG.h(d.titulo) + '">' +
          dib(d, "vn-ddeco", "#d3ea6a") + '<div class="vn-dgrid"><div class="vn-dprin"><div class="vn-meta">' + catHtml(d) + '<span class="tag">' + AG.h(d.fuente) + " · " + AG.h(d.hace) + " · " + minutos(d) + " min</span>" + (esNueva(d) ? '<span class="vn-nueva">Nueva</span>' : "") + "</div>" +
            '<h2 class="serif">' + AG.h(d.titulo) + "</h2><p>" + AG.h(d.resumen) + "</p>" +
            '<div class="vn-dacc"><span class="btn lima peq vn-leer">Leer completa</span>' + btnGuardar(d, "claro") + "</div></div>" +
          (fd ? '<aside class="vn-dlado">' + (afectaTxt(d) ? afectaHtml(d) : '<span class="tag">Para tu finca</span>') + "<p>" + AG.h(fd.txt) + "</p></aside>" : "") + "</div>" +
          "</article>";
        if (lista.length > 1){
          html += '<div class="vn-grilla">' + lista.slice(1).map(function(n, i){
            return '<article class="caja vn-tarj vn-c-' + (SLUG[n.cat] || "mercado") + (estado.abierta === n.id ? " abierta" : "") + '" data-id="' + n.id + '" tabindex="0" role="button" style="animation-delay:' + (i * 50) + 'ms" aria-label="Leer: ' + AG.h(n.titulo) + '">' +
              '<div class="vn-port">' + dib(n, "vn-pdib") + '<span class="vn-ptag">' + AG.h(n.cat) + "</span>" + (esNueva(n) ? '<span class="vn-nueva">Nueva</span>' : "") + "</div>" +
              '<div class="vn-meta">' + catHtml(n) + '<span class="tag">' + AG.h(n.fuente) + "</span>" + btnGuardar(n) + "</div>" +
              '<h3 class="serif">' + AG.h(n.titulo) + "</h3>" +
              "<p>" + AG.h(n.resumen) + "</p>" +
              afectaHtml(n) +
              '<div class="vn-pie"><span>' + AG.h(n.hace) + " · " + minutos(n) + " min de lectura</span>" + '<span class="vn-ir">Leer</span></div>' +
            "</article>";
          }).join("") + "</div>";
        }
        cuerpo.innerHTML = html;
      }

      function abrir(id, op){
        op = op || {};
        estado.abierta = id;
        if (!leidas[id]){ leidas[id] = true; actualizarMenu(); }
        pintarLector(!op.teclado); pintar();
        var lec = $(".vn-lector");
        if (op.teclado){ if (lec && lec.focus) lec.focus({ preventScroll: true }); }
        else mover($(".vn-slot"));
      }
      function cerrar(){
        var id = estado.abierta; estado.abierta = null; pintarLector(false); pintar();
        var t = raiz.querySelector('.vn-cuerpo [data-id="' + id + '"]'); if (t) t.focus();
      }
      function alternarGuardar(id){
        var n = noticia(id); if (!n) return;
        if (guardadas[id]){ delete guardadas[id]; AG.toast("La quitaste de guardadas"); }
        else { guardadas[id] = true; AG.toast("Noticia guardada"); }
        pintarLector(false); pintar();
      }
      repintar = function(){ pintarLector(false); pintar(); };

      // ---------- Eventos ----------
      $(".vn-chips").addEventListener("click", function(e){
        var b = e.target.closest(".chip"); if (!b) return;
        estado.cat = b.dataset.cat; pintar(); pintarLector(false);
      });
      $(".vn-q").addEventListener("input", function(e){ estado.q = e.target.value; pintar(); pintarLector(false); });
      raiz.addEventListener("click", function(e){
        var g = e.target.closest("[data-guardar]");
        if (g){ e.stopPropagation(); alternarGuardar(+g.dataset.guardar); return; }
        var af = e.target.closest(".vn-afila");
        if (af){ estado.robot = estado.robot === af.dataset.robot ? null : af.dataset.robot; pintar(); pintarLector(false); return; }
        if (e.target.closest(".vn-cerrar")){ cerrar(); return; }
        var vp = e.target.closest(".vn-vprecio"); if (vp){ AG.ir("mercado/" + encodeURIComponent(vp.dataset.prod)); return; }
        var nv = e.target.closest(".vn-sig, .vn-ant"); if (nv){ if (nv.dataset.id) abrir(+nv.dataset.id, { teclado: true }); return; }
        if (e.target.closest(".vn-limpiar")){ estado.q = ""; estado.cat = "Todas"; estado.robot = null; $(".vn-q").value = ""; pintar(); pintarLector(false); return; }
        if (e.target.closest(".vn-todas")){ estado.cat = "Todas"; pintar(); pintarLector(false); return; }
        var t2 = e.target.closest(".vn-tarj, .vn-dest"); if (t2) abrir(+t2.dataset.id);
      });
      raiz.addEventListener("keydown", function(e){
        if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".vn-tarj, .vn-dest")){ e.preventDefault(); abrir(+e.target.dataset.id); }
      });
      // Flechas y Escape con el panel de lectura abierto (no interfiere con campos ni con el buscador global)
      function teclas(e){
        if (!estado.abierta || !raiz.isConnected) return;
        var t = e.target; if (t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)) return;
        if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        if (document.querySelector(".cmd:not([hidden]), .cajon:not([hidden])")) return;
        if (e.key === "Escape"){ cerrar(); return; }
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        var vc = vecinas(noticia(estado.abierta)), dest = e.key === "ArrowRight" ? vc.sig : vc.ant;
        e.preventDefault();
        if (dest) abrir(dest.id, { teclado: true });
        else AG.toast(e.key === "ArrowRight" ? "Es la última noticia de esta lista" : "Es la primera noticia de esta lista");
      }
      document.addEventListener("keydown", teclas);

      // ---------- Primera pintura: esqueleto breve ----------
      pintarChips(); pintarAfecta(); esqueleto(); pintarLector(false);
      var espera = setTimeout(function(){
        if (!raiz.isConnected) return;
        raiz.classList.remove("vn-carga"); pintar();
      }, 280);
      return function(){ repintar = null; clearTimeout(espera); document.removeEventListener("keydown", teclas); };
    }
  });
})();
