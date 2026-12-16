// Vista "mercado": tus cultivos hoy, precios de referencia, historial comparable, alertas y calculadora.
(function(){
  var AG = window.AG;

  // Estado que se conserva en memoria mientras la página esté abierta
  var alertas = [
    { id: 1, producto: "Chile dulce", cond: "sube", monto: 1100 },
    { id: 2, producto: "Tomate", cond: "baja", monto: 900 }
  ];
  var sigId = 3;
  var estado = { sel: "Café en fruta", rango: 30, orden: "nombre", dir: 1, q: "", cant: 100, comp: "" };
  var cache = {};

  function precio(nombre){ for (var i = 0; i < AG.precios.length; i++) if (AG.precios[i].producto === nombre) return AG.precios[i]; return null; }
  function variacion(p){ return AG.pct(p.actual, p.anterior); }
  function pctTxt(v){ return (v > 0.05 ? "+" : v < -0.05 ? "−" : "") + AG.fmt(Math.abs(v), 1) + " %"; }
  function clsVar(v){ return v > 0.05 ? "sube" : v < -0.05 ? "baja" : ""; }
  function norm(s){ return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function plural(u, n){ if (n === 1) return u; return { rollo: "rollos", unidad: "unidades" }[u] || u; }
  function hist(nombre, dias){ var k = nombre + "|" + dias; return cache[k] || (cache[k] = AG.historialPrecio(nombre, dias)); }
  function cumple(a){ var p = precio(a.producto); return !!p && (a.cond === "sube" ? p.actual >= a.monto : p.actual <= a.monto); }
  function condTxt(a){ return (a.cond === "sube" ? "si sube de " : "si baja de ") + AG.colones(a.monto); }
  function mover(el){ if (el && typeof el.scrollIntoView === "function" && window.innerWidth < 900) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
  function prom(vals){ return vals.reduce(function(s, x){ return s + x; }, 0) / vals.length; }
  function fechaCSV(d){ var x = new Date(d); return x.getFullYear() + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + ("0" + x.getDate()).slice(-2); }
  function archivo(s){ return norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  // Colores tomados de las variables del shell (las gráficas SVG necesitan el valor resuelto)
  function color(nombre, resp){ try { var v = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim(); return v || resp; } catch (e){ return resp; } }

  // Mini gráfica con área en degradado (no depende de la versión del núcleo)
  var chN = 0;
  function spark(datos, col, w, h, op){
    op = op || {}; var v = datos.map(function(p){ return p.v != null ? p.v : p; });
    var mn = Math.min.apply(0, v), mx = Math.max.apply(0, v); if (mx === mn) mx = mn + 1;
    var pts = v.map(function(y, i){ return [(i / (v.length - 1) * w).toFixed(1), (3 + (1 - (y - mn) / (mx - mn)) * (h - 6)).toFixed(1)]; });
    var d = pts.map(function(p, i){ return (i ? "L" : "M") + p[0] + " " + p[1]; }).join(" "), id = "vmCh" + (++chN), u = pts[pts.length - 1];
    return '<svg viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" style="display:block;width:100%;height:' + h + 'px;overflow:visible" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity="' + (op.o || .28) + '"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + d + " L" + w + " " + h + " L0 " + h + ' Z" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + (op.g || 1.6) + '" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      (op.punto ? '<circle cx="' + u[0] + '" cy="' + u[1] + '" r="2.6" fill="' + col + '"/>' : "") + "</svg>";
  }
  // Rellena con degradado el área de la gráfica principal (AG.lineas)
  function degradar(cont, col){
    var svg = cont.querySelector("svg"); if (!svg) return;
    var ar = svg.querySelector("path.area, path[fill-opacity]"); if (!ar) return;
    var id = "vmGr" + (++chN), NS = "http://www.w3.org/2000/svg", defs = document.createElementNS(NS, "defs");
    defs.innerHTML = '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".32"/><stop offset=".75" stop-color="' + col + '" stop-opacity=".04"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient>';
    svg.insertBefore(defs, svg.firstChild);
    ar.setAttribute("fill", "url(#" + id + ")"); ar.removeAttribute("fill-opacity");
  }

  // Productos que siembran tus robots
  function tusCultivos(){
    var vistos = {}, l = [];
    AG.robots.forEach(function(r){
      var p = AG.precios.filter(function(x){ return norm(x.producto).indexOf(norm(r.cultivo)) === 0; })[0];
      if (p && !vistos[p.producto]){ vistos[p.producto] = 1; l.push({ p: p, r: r }); }
    });
    return l;
  }

  // Lectura en texto de la tendencia con promedios semanales de las últimas 12 semanas
  function tendencia(p){
    var h = hist(p.producto, 84).map(function(d){ return d.v; }), sem = [];
    for (var i = 0; i < 12; i++) sem.push(prom(h.slice(i * 7, i * 7 + 7)));
    var dif = function(j){ return AG.pct(sem[j], sem[j - 1]); }, signo = function(x){ return x > 0.4 ? 1 : x < -0.4 ? -1 : 0; };
    var s = signo(dif(11)), n = 0;
    if (s) for (var j = 11; j > 0 && signo(dif(j)) === s; j--) n++;
    var h90 = hist(p.producto, 90).map(function(d){ return d.v; }), p90 = prom(h90), vsProm = AG.pct(p.actual, p90);
    var frase, tono = "";
    if (n >= 2){
      frase = "Lleva " + n + " semanas " + (s > 0 ? "subiendo" : "bajando") + ": el promedio semanal pasó de " + AG.colones(Math.round(sem[11 - n])) + " a " + AG.colones(Math.round(sem[11])) + ".";
      tono = s > 0 ? "sube" : "baja";
    } else if (s){
      frase = "La última semana " + (s > 0 ? "subió " : "bajó ") + AG.fmt(Math.abs(dif(11)), 1) + " %, después de " + (signo(dif(10)) === 0 ? "una semana estable" : "una semana en sentido contrario") + ". Todavía no hay una tendencia clara.";
    } else {
      frase = "Se mantuvo estable la última semana (" + pctTxt(dif(11)) + "). Sin una tendencia clara por ahora.";
    }
    var pos = Math.abs(vsProm) < 1 ? "Hoy está en línea con su promedio de 90 días." : "Hoy está " + AG.fmt(Math.abs(vsProm), 1) + " % " + (vsProm > 0 ? "sobre" : "bajo") + " su promedio de 90 días (" + AG.colones(Math.round(p90)) + ").";
    return { frase: frase, pos: pos, tono: tono, semanas: n, signo: s };
  }

  // Actualiza el número del menú sin esperar a cambiar de ruta
  function actualizarMenu(){
    var c = alertas.filter(cumple).length;
    [].forEach.call(document.querySelectorAll('.navl[href="#/mercado"]'), function(a){
      var s = a.querySelector(".cnt");
      if (c){ if (!s){ s = document.createElement("span"); s.className = "cnt"; a.appendChild(s); } s.textContent = c; }
      else if (s) s.parentNode.removeChild(s);
    });
  }

  var ORDEN = [ { k: "nombre", txt: "Nombre", dir: 1 }, { k: "precio", txt: "Precio", dir: -1 }, { k: "variacion", txt: "Variación", dir: -1 } ];
  var DESCARGA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';

  AG.registrar("mercado", {
    titulo: "Precios", tag: "Mercado", icono: "mercado",
    sub: "Precios de referencia en colones para tus cultivos, con alertas y calculadora.",
    cuenta: function(){ return alertas.filter(cumple).length; },
    acciones: function(cont){
      var b = AG.el('<button class="btn peq vm-acc" type="button">' + AG.icono("mas") + "<span>Nueva alerta</span></button>");
      b.addEventListener("click", function(){
        var m = document.querySelector(".v-mercado .vm-monto");
        if (!m) return;
        var caja = document.querySelector(".v-mercado .vm-alertas");
        if (caja && typeof caja.scrollIntoView === "function") caja.scrollIntoView({ behavior: "smooth", block: "start" });
        m.focus();
      });
      cont.appendChild(b);
    },
    render: function(el, params){
      if (params && params[0]){ var dp = decodeURIComponent(params[0]); if (precio(dp)) estado.sel = dp; }
      if (estado.comp === estado.sel) estado.comp = "";
      var C = { sube: color("--helecho", "#5f7f2b"), baja: color("--cielo", "#5b7f95"), comp: color("--musgo", "#24391a"), lima: color("--lima", "#d3ea6a") };
      var opciones = AG.precios.map(function(p){ return '<option value="' + AG.h(p.producto) + '">' + AG.h(p.producto) + "</option>"; }).join("");
      var mios = tusCultivos();

      var raiz = AG.el(
        '<div class="v-mercado vm-carga">' +
          '<div class="grid g21 vm-arriba">' +
            '<section class="caja oscura vm-hero" aria-label="Tus cultivos hoy">' +
              '<div class="vm-hprin"><span class="tag">Tus cultivos hoy</span>' +
                '<p class="vm-hval sk"><b class="serif"><span class="vm-hnum">0</span><small> de ' + mios.length + "</small></b></p>" +
                '<p class="vm-hnota"></p></div>' +
              '<ul class="vm-hlista">' + mios.map(function(m){
                return '<li><button class="vm-hfila sk" type="button" data-p="' + AG.h(m.p.producto) + '"><span class="vm-hn"><b>' + AG.h(m.p.producto) + '</b><small class="tag">' + AG.h(m.r.id + " · " + m.r.lugar.split(",")[0]) + '</small></span><span class="vm-hs">' + spark(hist(m.p.producto, 30), C.lima, 96, 30, { o: .3, punto: true }) + '</span><span class="vm-hp"></span><span class="vm-hv"></span></button></li>';
              }).join("") + "</ul>" +
            "</section>" +
            '<section class="caja vm-mov" aria-label="Movimientos del mercado">' +
              '<div class="vm-movit sk"><span class="vm-mic sube" aria-hidden="true">↗</span><span class="tag">Más subió</span><b class="serif sube vm-k1">—</b><small class="vm-k1n"></small><span class="vm-ms vm-k1s"></span></div>' +
              '<div class="vm-movit sk"><span class="vm-mic baja" aria-hidden="true">↘</span><span class="tag">Más bajó</span><b class="serif baja vm-k2">—</b><small class="vm-k2n"></small><span class="vm-ms vm-k2s"></span></div>' +
              '<div class="vm-movit sk"><span class="vm-mic" aria-hidden="true">◎</span><span class="tag">Alertas</span><b class="serif vm-k3">—</b><small class="vm-k3n"></small></div>' +
            "</section>" +
          "</div>" +

          '<section class="caja vm-lista">' +
            '<div class="ct"><h2>Productos</h2><div class="vm-ctder"><span class="tag vm-cuantos"></span><button class="btn peq vm-csv" type="button" data-csv="tabla" title="Descargar la tabla en CSV">' + DESCARGA + "<span>CSV</span></button></div></div>" +
            '<div class="vm-herr"><input class="input vm-q" type="search" placeholder="Buscá un producto o región" aria-label="Buscar producto">' +
              '<div class="vm-ordenar"><span class="tag">Ordenar</span><div class="chips vm-orden"></div></div></div>' +
            '<div class="scroll-x"><table class="tabla vm-tabla"><thead><tr><th>Producto</th><th class="vm-r">Precio</th><th class="vm-r">Variación</th><th class="vm-ch">30 días</th></tr></thead><tbody></tbody></table></div>' +
          "</section>" +

          '<div class="grid g21">' +
            '<section class="caja vm-detalle">' +
              '<div class="vm-dcab"><div><span class="tag vm-dtag"></span><h2 class="serif vm-dnom"></h2></div>' +
                '<div class="vm-dprecio"><b class="serif">₡<span class="vm-dval">0</span></b><small class="vm-duni"></small><span class="vm-dvar"></span></div></div>' +
              '<p class="vm-tend sk" aria-live="polite"></p>' +
              '<div class="vm-dbarra"><div class="chips vm-rango" aria-label="Rango del historial">' +
                [7, 30, 90].map(function(d){ return '<button class="chip" type="button" data-d="' + d + '">' + d + " días</button>"; }).join("") + "</div>" +
                '<div class="vm-dher"><label class="vm-comp"><span class="tag">Comparar</span><select class="input vm-csel" aria-label="Comparar con otro producto"></select></label>' +
                '<button class="btn peq vm-csv" type="button" data-csv="historial" title="Descargar el historial en CSV">' + DESCARGA + "<span>CSV</span></button></div></div>" +
              '<div class="vm-graf sk"></div>' +
              '<p class="vm-gnota"></p>' +
              '<div class="vm-stats sk"></div>' +
            "</section>" +

            '<section class="caja vm-calc">' +
              '<div class="ct"><h2>Calculadora de ingreso</h2></div>' +
              '<div class="campo"><label for="vm-cprod">Producto</label><select class="input vm-cprod" id="vm-cprod">' + opciones + "</select></div>" +
              '<div class="campo"><label for="vm-ccant">Cantidad en <span class="vm-cuni"></span></label><input class="input vm-ccant" id="vm-ccant" type="number" min="0" step="any" inputmode="decimal" aria-describedby="vm-cdet"></div>' +
              '<div class="chips vm-rap" aria-label="Cantidades rápidas">' + [50, 100, 500, 1000].map(function(n){ return '<button class="chip" type="button" data-n="' + n + '">' + AG.fmt(n) + "</button>"; }).join("") + "</div>" +
              '<div class="vm-cres"><span class="tag">Ingreso estimado</span><b class="serif vm-ctot"></b><p class="vm-cdet" id="vm-cdet"></p><p class="vm-ccomp"></p></div>' +
            "</section>" +
          "</div>" +

          '<section class="caja vm-alertas">' +
            '<div class="ct"><h2>Alertas de precio</h2><span class="tag vm-acuantas"></span></div>' +
            '<p class="vm-ayuda">Elegí un producto y un monto. Marcamos la alerta cuando el precio de hoy cumple la condición.</p>' +
            '<form class="vm-form" novalidate>' +
              '<div class="campo"><label for="vm-aprod">Producto</label><select class="input vm-aprod" id="vm-aprod">' + opciones + "</select></div>" +
              '<div class="campo"><label for="vm-acond">Condición</label><select class="input vm-acond" id="vm-acond"><option value="sube">Sube de</option><option value="baja">Baja de</option></select></div>' +
              '<div class="campo"><label for="vm-amonto">Monto en colones</label><input class="input vm-monto" id="vm-amonto" type="number" min="1" step="1" inputmode="numeric" aria-describedby="vm-aerr"></div>' +
              '<button class="btn prim vm-agregar" type="submit">Guardar alerta</button>' +
            "</form>" +
            '<p class="vm-err" id="vm-aerr" role="alert"></p>' +
            '<ul class="vm-alist"></ul>' +
          "</section>" +
        "</div>");
      el.appendChild(raiz);
      var $ = function(s){ return raiz.querySelector(s); };
      var tbody = $(".vm-tabla tbody");
      var listaActual = [];

      // ---------- Arriba: tus cultivos y movimientos ----------
      function pintarHero(animar){
        var suben = mios.filter(function(m){ return variacion(m.p) > 0.05; }).length;
        var nota = !mios.length ? "Vinculá un robot para seguir los precios de lo que sembrás."
          : suben === mios.length ? "Todos tus cultivos están por encima del precio anterior."
          : suben === 0 ? "Ninguno de tus cultivos subió frente al precio anterior."
          : (suben === 1 ? "subió" : "subieron") + " frente al precio anterior.";
        $(".vm-hnota").textContent = nota;
        if (animar) AG.contar($(".vm-hnum"), suben, 0, 700); else $(".vm-hnum").textContent = suben;
        [].forEach.call(raiz.querySelectorAll(".vm-hfila"), function(b){
          var p = precio(b.dataset.p), v = variacion(p);
          b.querySelector(".vm-hp").textContent = AG.colones(p.actual) + " / " + p.unidad;
          var s = b.querySelector(".vm-hv"); s.className = "vm-hv " + clsVar(v); s.textContent = pctTxt(v);
          b.classList.toggle("on", p.producto === estado.sel); b.setAttribute("aria-pressed", p.producto === estado.sel);
        });
      }
      function pintarMov(){
        var orden = AG.precios.slice().sort(function(a, b){ return variacion(b) - variacion(a); });
        var top = orden[0], bajo = orden[orden.length - 1];
        $(".vm-k1").textContent = pctTxt(variacion(top)); $(".vm-k1n").textContent = top.producto + " · " + AG.colones(top.actual);
        $(".vm-k2").textContent = pctTxt(variacion(bajo)); $(".vm-k2n").textContent = bajo.producto + " · " + AG.colones(bajo.actual);
        $(".vm-k1s").innerHTML = spark(hist(top.producto, 30), C.sube, 120, 34);
        $(".vm-k2s").innerHTML = spark(hist(bajo.producto, 30), C.baja, 120, 34);
        var ok = alertas.filter(cumple).length;
        $(".vm-k3").textContent = alertas.length ? ok + " de " + alertas.length : "0";
        $(".vm-k3n").textContent = !alertas.length ? "Todavía no tenés alertas" : ok === 1 ? "se cumple hoy" : ok ? "se cumplen hoy" : "ninguna se cumple todavía";
      }

      // ---------- Tabla ----------
      function pintarOrden(){
        $(".vm-orden").innerHTML = ORDEN.map(function(o){
          var on = estado.orden === o.k;
          return '<button class="chip' + (on ? " on" : "") + '" type="button" data-k="' + o.k + '" aria-pressed="' + on + '">' + o.txt + (on ? (estado.dir > 0 ? " ↑" : " ↓") : "") + "</button>";
        }).join("");
      }
      function pintarTabla(){
        var q = norm(estado.q.trim());
        var lista = AG.precios.filter(function(p){ return !q || norm(p.producto + " " + p.region + " " + p.unidad).indexOf(q) >= 0; });
        lista.sort(function(a, b){
          var r = estado.orden === "precio" ? a.actual - b.actual : estado.orden === "variacion" ? variacion(a) - variacion(b) : a.producto.localeCompare(b.producto, "es");
          return r * estado.dir;
        });
        listaActual = lista;
        var conAlerta = {}; alertas.forEach(function(a){ conAlerta[a.producto] = Math.max(conAlerta[a.producto] || 0, cumple(a) ? 2 : 1); });
        var esMio = {}; mios.forEach(function(m){ esMio[m.p.producto] = m.r.id; });
        $(".vm-cuantos").textContent = lista.length === AG.precios.length ? AG.precios.length + " productos" : lista.length + " de " + AG.precios.length;
        if (!lista.length){
          tbody.innerHTML = '<tr><td colspan="4"><div class="vacio vm-tvacio"><b class="serif">Nada con “' + AG.h(estado.q.trim()) + '”</b><span>Probá con otro producto o una región como CENADA.</span><button class="btn peq vm-limpiar" type="button">Limpiar búsqueda</button></div></td></tr>';
          return;
        }
        tbody.innerHTML = lista.map(function(p){
          var v = variacion(p), c = clsVar(v), ca = conAlerta[p.producto], sel = p.producto === estado.sel;
          return '<tr class="clic' + (sel ? " sel" : "") + '" data-p="' + AG.h(p.producto) + '" tabindex="0"' + (sel ? ' aria-current="true"' : "") + ">" +
            '<td><b class="vm-pn">' + AG.h(p.producto) + (ca ? '<i class="vm-punto' + (ca === 2 ? " ok" : "") + '" title="' + (ca === 2 ? "Alerta cumplida" : "Con alerta") + '"></i>' : "") +
              (esMio[p.producto] ? '<span class="vm-mio">' + esMio[p.producto] + "</span>" : "") + "</b>" +
              '<span class="vm-pr">' + AG.h(p.region) + "</span></td>" +
            '<td class="vm-r"><span class="vm-num">' + AG.colones(p.actual) + '</span><span class="vm-u">por ' + AG.h(p.unidad) + "</span></td>" +
            '<td class="vm-r"><span class="vm-var ' + c + '">' + pctTxt(v) + '</span><span class="vm-u">antes ' + AG.colones(p.anterior) + "</span></td>" +
            '<td class="vm-ch sk">' + spark(hist(p.producto, 30), v >= 0 ? C.sube : C.baja, 110, 30, { punto: true }) + "</td></tr>";
        }).join("");
      }

      // ---------- Detalle ----------
      function pintarComp(){
        $(".vm-csel").innerHTML = '<option value="">Sin comparar</option>' + AG.precios.filter(function(p){ return p.producto !== estado.sel; }).map(function(p){
          return '<option value="' + AG.h(p.producto) + '"' + (p.producto === estado.comp ? " selected" : "") + ">" + AG.h(p.producto) + "</option>";
        }).join("");
      }
      function pintarDetalle(){
        var p = precio(estado.sel), v = variacion(p), datos = hist(p.producto, estado.rango);
        $(".vm-dtag").textContent = p.region + " · precio por " + p.unidad;
        var nom = $(".vm-dnom"); nom.textContent = p.producto; nom.style.animation = "none"; nom.offsetHeight; nom.style.animation = "";
        $(".vm-duni").textContent = "/" + p.unidad;
        var dv = $(".vm-dvar"); dv.className = "vm-dvar " + clsVar(v); dv.textContent = pctTxt(v) + " vs anterior";
        AG.contar($(".vm-dval"), p.actual, 0, 800);
        [].forEach.call(raiz.querySelectorAll(".vm-rango .chip"), function(c){ var on = +c.dataset.d === estado.rango; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        var t = tendencia(p);
        $(".vm-tend").className = "vm-tend " + t.tono;
        $(".vm-tend").innerHTML = '<i aria-hidden="true">' + (t.signo > 0 && t.semanas >= 2 ? "↗" : t.signo < 0 && t.semanas >= 2 ? "↘" : "→") + "</i><span><b>" + AG.h(t.frase) + "</b> " + AG.h(t.pos) + "</span>";

        var vals = datos.map(function(d){ return d.v; });
        var mx = Math.max.apply(0, vals), mn = Math.min.apply(0, vals), pr = prom(vals);
        var iMx = vals.indexOf(mx), iMn = vals.indexOf(mn), cambio = AG.pct(vals[vals.length - 1], vals[0]);
        var col = cambio >= 0 ? C.sube : C.baja, q = estado.comp && precio(estado.comp);
        if (q){
          var otro = hist(q.producto, estado.rango), b0 = vals[0], o0 = otro[0].v;
          var base = function(serie, v0){ return serie.map(function(d){ return { t: d.t, v: Math.round(d.v / v0 * 1000) / 10 }; }); };
          var A = base(datos, b0), B = base(otro, o0), fa = A[A.length - 1].v, fb = B[B.length - 1].v;
          AG.lineas($(".vm-graf"), {
            series: [
              { nombre: p.producto, color: col, datos: A, grosor: 2.2 },
              { nombre: q.producto, color: C.comp, datos: B, grosor: 2 },
              { nombre: "Base 100", color: "rgb(23 32 15/.35)", datos: A.map(function(d){ return { t: d.t, v: 100 }; }), punteada: true, grosor: 1 }
            ],
            alto: 260, unidad: "", dec: 1, ejeX: "fecha"
          });
          var gana = Math.abs(fa - fb) < 0.5 ? "Los dos se movieron casi igual" : (fa > fb ? p.producto : q.producto) + " rindió mejor por " + AG.fmt(Math.abs(fa - fb), 1) + " puntos";
          $(".vm-gnota").textContent = "Índice base 100 al " + AG.fecha(datos[0].t) + ". " + p.producto + " " + pctTxt(fa - 100) + ", " + q.producto + " " + pctTxt(fb - 100) + ". " + gana + ".";
        } else {
          AG.lineas($(".vm-graf"), {
            series: [
              { nombre: p.producto, color: col, datos: datos, area: true, grosor: 2.2 },
              { nombre: "Promedio del rango", color: "rgb(23 32 15/.4)", datos: datos.map(function(d){ return { t: d.t, v: Math.round(pr) }; }), punteada: true, grosor: 1.2 }
            ],
            alto: 260, unidad: "₡/" + p.unidad, dec: 0, ejeX: "fecha"
          });
          degradar($(".vm-graf"), col);
          $(".vm-gnota").textContent = "";
        }
        function st(tt, val, nota, cls){ return '<div class="vm-st"><span class="tag">' + tt + '</span><b class="' + (cls || "") + '">' + val + "</b><small>" + nota + "</small></div>"; }
        $(".vm-stats").innerHTML =
          st("Máximo", AG.colones(mx), AG.fecha(datos[iMx].t)) +
          st("Mínimo", AG.colones(mn), AG.fecha(datos[iMn].t)) +
          st("Promedio", AG.colones(Math.round(pr)), "últimos " + estado.rango + " días") +
          st("Cambio", pctTxt(cambio), "desde " + AG.colones(vals[0]), clsVar(cambio));
      }

      // ---------- Calculadora ----------
      function pintarCalc(){
        var p = precio($(".vm-cprod").value), inp = $(".vm-ccant"), raw = inp.value, cant = parseFloat(raw);
        $(".vm-cuni").textContent = plural(p.unidad, 2);
        [].forEach.call(raiz.querySelectorAll(".vm-rap .chip"), function(c){ var on = +c.dataset.n === cant; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        var tot = $(".vm-ctot"), det = $(".vm-cdet"), comp = $(".vm-ccomp");
        var malo = raw !== "" && (isNaN(cant) || cant < 0);
        inp.classList.toggle("vm-mal", malo); inp.setAttribute("aria-invalid", malo);
        det.classList.toggle("vm-errt", malo);
        if (raw === "" || isNaN(cant) || cant < 0){
          tot.textContent = "—"; det.textContent = raw === "" ? "Escribí cuántas " + plural(p.unidad, 2) + " pensás vender." : "La cantidad tiene que ser un número positivo."; comp.textContent = ""; comp.className = "vm-ccomp"; return;
        }
        estado.cant = cant;
        var ingreso = Math.round(cant * p.actual), antes = Math.round(cant * p.anterior), dif = ingreso - antes;
        tot.textContent = AG.colones(ingreso);
        det.textContent = AG.fmt(cant, cant % 1 ? (Math.round(cant * 10) === cant * 10 ? 1 : 2) : 0) + " " + plural(p.unidad, cant) + " × " + AG.colones(p.actual) + " (" + p.region + ")";
        comp.className = "vm-ccomp " + (dif > 0 ? "sube" : dif < 0 ? "baja" : "");
        comp.textContent = dif === 0 ? "Igual que con el precio anterior." : AG.colones(Math.abs(dif)) + (dif > 0 ? " más" : " menos") + " que con el precio anterior";
      }

      // ---------- Alertas ----------
      function pintarAlertas(){
        var ok = alertas.filter(cumple).length;
        $(".vm-acuantas").textContent = alertas.length ? alertas.length + (alertas.length === 1 ? " alerta" : " alertas") + " · " + ok + (ok === 1 ? " se cumple" : " se cumplen") : "Sin alertas";
        var ul = $(".vm-alist");
        if (!alertas.length){ ul.innerHTML = '<li class="vacio vm-avacio"><b class="serif">Sin alertas por ahora</b><span>Creá una arriba y te avisamos cuando el precio llegue a tu monto.</span></li>'; return; }
        ul.innerHTML = alertas.map(function(a){
          var p = precio(a.producto), c = cumple(a), falta = a.cond === "sube" ? a.monto - p.actual : p.actual - a.monto;
          return '<li class="vm-al' + (c ? " ok" : "") + '">' +
            '<div class="vm-alinfo"><b>' + AG.h(a.producto) + "</b><span>" + condTxt(a) + " · hoy " + AG.colones(p.actual) +
              (c ? "" : " · falta " + (a.cond === "sube" ? "subir " : "bajar ") + AG.colones(falta)) + "</span></div>" +
            '<span class="est ' + (c ? "" : "inactivo") + '">' + (c ? "Se cumple" : "En espera") + "</span>" +
            '<button class="btn peq vm-borrar" type="button" data-id="' + a.id + '" aria-label="Borrar alerta de ' + AG.h(a.producto) + '">Borrar</button></li>';
        }).join("");
      }
      function sugerirMonto(){ var p = precio($(".vm-aprod").value); $(".vm-monto").placeholder = "Hoy: " + AG.fmt(p.actual); }
      function error(txt){
        var m = $(".vm-monto"), e = $(".vm-err");
        e.textContent = txt || ""; m.classList.toggle("vm-mal", !!txt); m.setAttribute("aria-invalid", !!txt);
        if (txt) m.focus();
      }

      function elegir(nombre, desdeTabla){
        if (!precio(nombre)) return;
        estado.sel = nombre;
        if (estado.comp === nombre) estado.comp = "";
        [].forEach.call(tbody.querySelectorAll("tr.clic"), function(tr){ var on = tr.dataset.p === nombre; tr.classList.toggle("sel", on); if (on) tr.setAttribute("aria-current", "true"); else tr.removeAttribute("aria-current"); });
        pintarComp(); pintarHero(false);
        if (!raiz.classList.contains("vm-carga")) pintarDetalle();
        $(".vm-cprod").value = nombre; pintarCalc();
        $(".vm-aprod").value = nombre; sugerirMonto();
        if (desdeTabla) mover($(".vm-detalle"));
      }

      // ---------- Eventos ----------
      $(".vm-q").addEventListener("input", function(e){ estado.q = e.target.value; pintarTabla(); });
      $(".vm-orden").addEventListener("click", function(e){
        var b = e.target.closest(".chip"); if (!b) return;
        var o = ORDEN.filter(function(x){ return x.k === b.dataset.k; })[0];
        if (estado.orden === o.k) estado.dir = -estado.dir; else { estado.orden = o.k; estado.dir = o.dir; }
        pintarOrden(); pintarTabla();
      });
      tbody.addEventListener("click", function(e){
        if (e.target.closest(".vm-limpiar")){ estado.q = ""; $(".vm-q").value = ""; pintarTabla(); $(".vm-q").focus(); return; }
        var tr = e.target.closest("tr.clic"); if (tr) elegir(tr.dataset.p, true);
      });
      tbody.addEventListener("keydown", function(e){
        var tr = e.target.closest && e.target.closest("tr.clic"); if (!tr) return;
        if (e.key === "Enter" || e.key === " "){ e.preventDefault(); elegir(tr.dataset.p, true); }
        else if (e.key === "ArrowDown" || e.key === "ArrowUp"){
          var otra = e.key === "ArrowDown" ? tr.nextElementSibling : tr.previousElementSibling;
          if (otra && otra.matches("tr.clic")){ e.preventDefault(); otra.focus(); }
        }
      });
      $(".vm-hlista").addEventListener("click", function(e){ var b = e.target.closest(".vm-hfila"); if (b) elegir(b.dataset.p, true); });
      $(".vm-rango").addEventListener("click", function(e){
        var b = e.target.closest(".chip"); if (!b) return;
        estado.rango = +b.dataset.d; pintarDetalle();
      });
      $(".vm-csel").addEventListener("change", function(e){ estado.comp = e.target.value; pintarDetalle(); });
      raiz.addEventListener("click", function(e){
        var b = e.target.closest(".vm-csv"); if (!b) return;
        if (!AG.exportarCSV){ AG.toast("La descarga no está disponible en este momento"); return; }
        if (b.dataset.csv === "tabla"){
          if (!listaActual.length){ AG.toast("No hay productos para descargar con esa búsqueda"); return; }
          AG.exportarCSV("precios-" + fechaCSV(new Date()) + ".csv", [["Producto", "Región", "Unidad", "Precio actual (₡)", "Precio anterior (₡)", "Variación (%)"]].concat(listaActual.map(function(p){
            return [p.producto, p.region, p.unidad, p.actual, p.anterior, (Math.round(variacion(p) * 10) / 10).toFixed(1)];
          })));
        } else {
          var p = precio(estado.sel), d = hist(p.producto, estado.rango), q = estado.comp && precio(estado.comp), o = q ? hist(q.producto, estado.rango) : null;
          var cab = ["Fecha", p.producto + " (₡/" + p.unidad + ")"]; if (q) cab.push(q.producto + " (₡/" + q.unidad + ")");
          AG.exportarCSV("historial-" + archivo(p.producto) + (q ? "-vs-" + archivo(q.producto) : "") + "-" + estado.rango + "d.csv", [cab].concat(d.map(function(x, i){
            var f = [fechaCSV(x.t), x.v]; if (o) f.push(o[i].v); return f;
          })));
        }
      });
      $(".vm-cprod").addEventListener("change", pintarCalc);
      $(".vm-ccant").addEventListener("input", pintarCalc);
      $(".vm-rap").addEventListener("click", function(e){
        var b = e.target.closest(".chip"); if (!b) return;
        $(".vm-ccant").value = b.dataset.n; pintarCalc();
      });
      $(".vm-aprod").addEventListener("change", function(){ sugerirMonto(); error(""); });
      $(".vm-acond").addEventListener("change", function(){ error(""); });
      $(".vm-monto").addEventListener("input", function(){ if ($(".vm-err").textContent) error(""); });
      $(".vm-form").addEventListener("submit", function(e){
        e.preventDefault();
        var prod = $(".vm-aprod").value, cond = $(".vm-acond").value, raw = $(".vm-monto").value, monto = parseFloat(raw);
        if (raw === ""){ error("Escribí el monto en colones que querés vigilar."); return; }
        if (isNaN(monto) || monto <= 0){ error("El monto tiene que ser mayor a cero."); return; }
        if (monto > 10000000){ error("Ese monto es demasiado alto para este producto."); return; }
        monto = Math.round(monto);
        if (alertas.some(function(a){ return a.producto === prod && a.cond === cond && a.monto === monto; })){ error("Ya tenés esa misma alerta guardada."); return; }
        error("");
        var a = { id: sigId++, producto: prod, cond: cond, monto: monto };
        alertas.unshift(a);
        $(".vm-monto").value = "";
        pintarAlertas(); pintarMov(); pintarTabla(); actualizarMenu();
        AG.toast(cumple(a) ? "Alerta guardada: ya se cumple con el precio de hoy" : "Alerta guardada para " + prod + " " + condTxt(a));
      });
      $(".vm-alist").addEventListener("click", function(e){
        var b = e.target.closest(".vm-borrar"); if (!b) return;
        var id = +b.dataset.id, a = alertas.filter(function(x){ return x.id === id; })[0];
        alertas = alertas.filter(function(x){ return x.id !== id; });
        pintarAlertas(); pintarMov(); pintarTabla(); actualizarMenu();
        if (a) AG.toast("Borraste la alerta de " + a.producto);
        var sig = raiz.querySelector(".vm-borrar") || $(".vm-monto"); if (sig) sig.focus();
      });

      // ---------- Primera pintura: esqueleto breve y luego cifras y gráfica ----------
      $(".vm-ccant").value = estado.cant;
      pintarOrden(); pintarTabla(); pintarAlertas(); pintarMov(); pintarHero(false);
      elegir(estado.sel, false);
      var espera = setTimeout(function(){
        if (!raiz.isConnected) return;
        raiz.classList.remove("vm-carga");
        pintarHero(true); pintarDetalle();
      }, 320);
      return function(){ clearTimeout(espera); };
    }
  });
})();
