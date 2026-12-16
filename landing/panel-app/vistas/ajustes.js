// Vista "ajustes": perfil, robots, notificaciones, asistente, datos, seguridad y atajos. Todo en memoria.
(function(){
  var AG = window.AG;
  var h = AG.h;

  var SECCIONES = [
    { id: "perfil", nombre: "Perfil" },
    { id: "robots", nombre: "Robots vinculados" },
    { id: "notificaciones", nombre: "Notificaciones" },
    { id: "asistente", nombre: "Asistente" },
    { id: "datos", nombre: "Datos" },
    { id: "seguridad", nombre: "Seguridad" },
    { id: "atajos", nombre: "Atajos de teclado" }
  ];
  // Íconos de la navegación (trazo por atributo)
  var ICO = {
    perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    robots: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M3 13v3M21 13v3"/>',
    notificaciones: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    asistente: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    datos: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
    seguridad: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    atajos: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>'
  };
  function ico(id){ return '<svg class="aj-ico" viewBox="0 0 24 24" fill="none" stroke="#5f7f2b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICO[id] || "") + "</svg>"; }

  var PROVEEDORES = [
    { id: "DeepSeek", letra: "D", desc: "Económico y bueno para leer series de sensores.", nota: "Predeterminado" },
    { id: "OpenAI", letra: "O", desc: "Versátil y rápido para preguntas del día a día.", nota: "" },
    { id: "Anthropic", letra: "A", desc: "Respuestas cuidadosas y planes más detallados.", nota: "" }
  ];
  var NIVELES = [
    { id: "breve", nombre: "Breve" },
    { id: "equilibrado", nombre: "Equilibrado" },
    { id: "detallado", nombre: "Detallado" }
  ];
  var CANALES = [
    { id: "panel", nombre: "En el panel", desc: "La campana de avisos. Siempre activa.", fijo: true },
    { id: "correo", nombre: "Correo", desc: "A la dirección de tu perfil." },
    { id: "whatsapp", nombre: "WhatsApp", desc: "Mensajes cortos al teléfono que indiqués." }
  ];
  var TIPOS = [
    { id: "sensores", nombre: "Sensor fuera de rango", desc: "Cuando una lectura sale de su rango óptimo.", critico: true },
    { id: "bateria", nombre: "Batería baja", desc: "Cuando un robot baja del 20 % de batería.", critico: true },
    { id: "lluvia", nombre: "Lluvia fuerte", desc: "Pronóstico de más de 15 mm en un día." },
    { id: "semanal", nombre: "Resumen semanal", desc: "Cada lunes, lo más importante de tus fincas." }
  ];
  var RANGOS = {
    "24h": { nombre: "24 horas", horas: 24, paso: 30, det: "cada 30 min" },
    "7d": { nombre: "7 días", horas: 168, paso: 60, det: "cada hora" },
    "30d": { nombre: "30 días", horas: 720, paso: 180, det: "cada 3 horas" }
  };
  var ATAJOS_VISTAS = ["inicio", "robots", "clima", "asistente", "mercado", "noticias"];

  // Estado en memoria (dura mientras la página esté abierta)
  var prefs = {
    proveedor: (AG.usuario && AG.usuario.modeloIA) || "DeepSeek",
    idioma: (AG.usuario && AG.usuario.idioma) || "es-CR",
    nivel: "equilibrado",
    metrico: true
  };
  var notif = {
    silencio: true, desde: "21:00", hasta: "06:00", criticas: true,
    canal_panel: true, canal_correo: true, canal_whatsapp: false,
    tipo_sensores: true, tipo_bateria: true, tipo_lluvia: true, tipo_semanal: false
  };
  var exportar = { robots: null, sensores: AG.sensores.map(function(s){ return s.k; }), rango: "24h" };
  var historial = [];
  var vinculados = null, sueltos = [];
  var yaEntro = false;

  var CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var esMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || "");
  var MOD = esMac ? "⌘" : "Ctrl";
  var reducido = function(){ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); };

  function iniciales(nombre, finca){
    var p = String(nombre || "").trim().split(/\s+/).filter(Boolean);
    if (p.length >= 2) return (p[0][0] + p[1][0]).toUpperCase();
    var f = String(finca || "").trim().split(/\s+/).filter(Boolean);
    return ((p[0] ? p[0][0] : "") + (f.length ? f[f.length - 1][0] : "")).toUpperCase() || "AG";
  }
  function fuerza(p){
    if (!p) return 0;
    var s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return Math.max(1, Math.min(4, s - 1));
  }
  var NOMBRE_FUERZA = ["", "Débil", "Aceptable", "Fuerte", "Muy fuerte"];
  function fechaCorta(iso){ return AG.fecha(iso + "T12:00:00", { year: "numeric" }); }

  // Teléfono de Costa Rica: 8 dígitos, con o sin +506
  function telefonoNormal(t){
    var d = String(t || "").replace(/\D/g, "");
    if (d.length === 11 && d.indexOf("506") === 0) d = d.slice(3);
    return /^[2-8]\d{7}$/.test(d) ? d : null;
  }
  function telefonoBonito(d){ return d ? "+506 " + d.slice(0, 4) + "-" + d.slice(4) : ""; }

  function minutos(hhmm){ var m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ""); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function ahoraCR(){
    try { return minutos(new Date().toLocaleTimeString("en-GB", { timeZone: "America/Costa_Rica", hour: "2-digit", minute: "2-digit", hour12: false })); }
    catch (e){ var d = new Date(); return ((d.getUTCHours() - 6 + 24) % 24) * 60 + d.getUTCMinutes(); }
  }
  function enSilencio(n, m){
    if (!n.silencio) return false;
    var a = minutos(n.desde), b = minutos(n.hasta);
    if (a == null || b == null || a === b) return false;
    return a < b ? (m >= a && m < b) : (m >= a || m < b);
  }
  function duracionTxt(a, b){ var d = (b - a + 1440) % 1440, hh = Math.floor(d / 60), mm = d % 60; return hh + " h" + (mm ? " " + mm + " min" : ""); }
  function hora12(hhmm){ var m = minutos(hhmm); if (m == null) return hhmm; var hh = Math.floor(m / 60), mm = m % 60; return (hh % 12 || 12) + ":" + (mm < 10 ? "0" : "") + mm + (hh < 12 ? " a. m." : " p. m."); }

  function completitud(){
    var u = AG.usuario, campos = [u.nombre, u.correo, u.finca, u.ubicacion, u.telefono];
    var hechos = campos.filter(function(c){ return c && String(c).trim(); }).length;
    var falta = !u.telefono ? "Falta tu teléfono" : !u.ubicacion ? "Falta la ubicación" : "Todo al día";
    return { pct: Math.round(hechos / campos.length * 100), falta: falta };
  }

  // ---------- Plantillas ----------
  function campo(id, etiqueta, valor, tipo, extra, ayuda){
    return '<div class="campo"><label for="aj-' + id + '">' + etiqueta + '</label><input class="input" id="aj-' + id + '" name="' + id + '" type="' + (tipo || "text") + '" value="' + h(valor) + '" aria-describedby="aj-err-' + id + '"' + (extra || "") + ">" +
      (ayuda ? '<span class="aj-ayuda">' + ayuda + "</span>" : "") + '<span class="aj-err" id="aj-err-' + id + '" data-err="' + id + '" role="alert"></span></div>';
  }
  function clave(id, etiqueta, auto){
    return '<div class="campo"><label for="aj-' + id + '">' + etiqueta + '</label><div class="aj-clave"><input class="input" id="aj-' + id + '" name="' + id + '" type="password" autocomplete="' + auto + '" aria-describedby="aj-err-' + id + '"><button type="button" class="aj-ver" data-ver="aj-' + id + '" aria-label="Mostrar contraseña">Ver</button></div><span class="aj-err" id="aj-err-' + id + '" data-err="' + id + '" role="alert"></span></div>';
  }
  function sw(nombre, titulo, desc, on, extra){
    return '<div class="aj-fila"><div><b>' + titulo + "</b><span>" + desc + '</span></div><label class="aj-sw"><input type="checkbox" name="' + nombre + '"' + (on ? " checked" : "") + (extra || "") + ' aria-label="' + h(titulo) + '"><span></span></label></div>';
  }
  function pie(estado, boton, extra){
    return '<div class="aj-pie"><span class="aj-estado" ' + estado + '>Sin cambios</span>' + (extra || "") + '<button type="submit" class="btn prim">' + boton + '</button></div>';
  }
  function cabeza(titulo, nota){ return '<div class="ct"><h2>' + titulo + "</h2>" + (nota ? '<span class="tag">' + nota + "</span>" : "") + "</div>"; }

  function secPerfil(){
    var u = AG.usuario;
    return '<section class="aj-sec" data-sec="perfil" aria-label="Perfil">' +
      '<form class="caja" data-form="perfil" novalidate>' + cabeza("Perfil", "Tu cuenta") +
      '<div class="aj-quien"><div class="aj-avatar" data-avatar>' + h(iniciales(u.nombre, u.finca)) + '</div><div><b data-p-nombre>' + h(u.nombre) + '</b><span data-p-finca>' + h(u.finca) + " · " + h(u.ubicacion) + "</span></div></div>" +
      '<div class="grid g2">' +
      campo("nombre", "Nombre", u.nombre, "text", ' autocomplete="name"') +
      campo("correo", "Correo", u.correo, "email", ' autocomplete="email"') +
      campo("finca", "Finca", u.finca) +
      campo("ubicacion", "Ubicación", u.ubicacion, "text", ' placeholder="Distrito, provincia"') +
      campo("telefono", "Teléfono (opcional)", telefonoBonito(u.telefono), "tel", ' autocomplete="tel" placeholder="8888-8888" inputmode="tel"', "Lo usamos solo para avisos por WhatsApp.") +
      "</div>" + pie("data-estado-perfil", "Guardar cambios", '<button type="button" class="btn" data-descartar>Descartar</button>') + "</form></section>";
  }

  function filaRobot(r){
    var baja = r.bateria < 20;
    return '<li class="aj-robot" data-id="' + h(r.id) + '">' +
      '<div class="aj-rid">' + h(r.id) + "</div>" +
      '<div class="aj-rinfo"><b>' + h(r.nombre.replace(/^\w+\s·\s/, "")) + "</b><span>" + h(r.lugar) + " · " + h(r.cultivo) + " · desde " + h(fechaCorta(r.instalado)) + '</span><button type="button" class="aj-uuid" data-copiar="' + h(r.uuid) + '" title="Copiar el código del robot"><code>' + h(r.uuid) + '</code><span class="aj-copiar">Copiar</span></button></div>' +
      '<div class="aj-rbat"><span class="est ' + h(r.estado) + '">' + h(r.estado) + '</span><div class="aj-bat' + (baja ? " baja" : "") + '"><span class="tag">Batería ' + r.bateria + ' %</span><div class="barra"><i style="width:' + r.bateria + '%"></i></div></div></div>' +
      '<div class="aj-racc" data-acc><button type="button" class="btn peq" data-desvincular="' + h(r.id) + '">Desvincular</button></div>' +
      "</li>";
  }
  function esqueletoRobots(n){
    var f = ""; for (var i = 0; i < n; i++) f += '<li class="aj-robot aj-esq-fila" aria-hidden="true"><i class="aj-esq aj-esq-cuad"></i><div><i class="aj-esq" style="width:46%"></i><i class="aj-esq" style="width:72%;margin-top:8px"></i></div></li>';
    return f;
  }

  function secRobots(){
    return '<section class="aj-sec" data-sec="robots" aria-label="Robots vinculados">' +
      '<div class="caja">' + cabeza("Robots vinculados", "") +
      '<p class="aj-nota">Cada robot se identifica por el código que trae impreso en la tapa. Si lo desvinculás, deja de enviar lecturas a tu panel.</p>' +
      '<ul class="aj-robots" data-lista-robots aria-busy="true">' + esqueletoRobots(3) + "</ul>" +
      '<div class="aj-sueltos" data-sueltos></div></div></section>';
  }

  function secNotificaciones(){
    var canales = CANALES.map(function(c){
      var on = notif["canal_" + c.id];
      return '<label class="aj-canal' + (on ? " on" : "") + (c.fijo ? " fijo" : "") + '"><input type="checkbox" name="canal_' + c.id + '"' + (on ? " checked" : "") + (c.fijo ? " disabled" : "") + '><i class="aj-canal-check"></i><b>' + c.nombre + "</b><span>" + c.desc + "</span></label>";
    }).join("");
    var tipos = TIPOS.map(function(t){ return sw("tipo_" + t.id, t.nombre + (t.critico ? ' <span class="aj-crit">Crítico</span>' : ""), t.desc, notif["tipo_" + t.id]); }).join("");
    return '<section class="aj-sec" data-sec="notificaciones" aria-label="Notificaciones">' +
      '<form class="caja" data-form="notif" novalidate>' + cabeza("Notificaciones", "Cuándo y por dónde") +
      '<div class="aj-silencio"><div class="aj-silencio-cab"><div><p class="tag">Horario de silencio</p><p class="aj-silencio-dur serif" data-sil-dur></p><p class="aj-nota" data-sil-txt></p></div>' +
      '<label class="aj-sw"><input type="checkbox" name="silencio"' + (notif.silencio ? " checked" : "") + ' aria-label="Activar horario de silencio"><span></span></label></div>' +
      '<div class="aj-reloj" data-reloj aria-hidden="true"><div class="aj-reloj-pista"></div><span class="aj-reloj-ahora" data-ahora></span></div>' +
      '<div class="aj-reloj-ejes" aria-hidden="true"><span>0 h</span><span>6</span><span>12</span><span>18</span><span>24 h</span></div>' +
      '<div class="grid g2 aj-horas">' +
      '<div class="campo"><label for="aj-desde">Desde</label><input class="input" type="time" id="aj-desde" name="desde" value="' + notif.desde + '" step="900" aria-describedby="aj-err-desde"><span class="aj-err" id="aj-err-desde" data-err="desde" role="alert"></span></div>' +
      '<div class="campo"><label for="aj-hasta">Hasta</label><input class="input" type="time" id="aj-hasta" name="hasta" value="' + notif.hasta + '" step="900" aria-describedby="aj-err-hasta"><span class="aj-err" id="aj-err-hasta" data-err="hasta" role="alert"></span></div></div>' +
      sw("criticas", "Dejar pasar lo crítico", "Las alertas marcadas como críticas te llegan aunque sea de noche.", notif.criticas) + "</div>" +
      '<p class="tag aj-sub">Canales</p><div class="aj-canales">' + canales + "</div>" +
      '<div class="campo aj-tel" data-tel' + (notif.canal_whatsapp ? "" : " hidden") + '><label for="aj-wa">Teléfono para WhatsApp</label><input class="input" id="aj-wa" name="wa" type="tel" inputmode="tel" placeholder="8888-8888" value="' + h(telefonoBonito(AG.usuario.telefono)) + '" aria-describedby="aj-err-wa"><span class="aj-err" id="aj-err-wa" data-err="wa" role="alert"></span></div>' +
      '<p class="tag aj-sub">Qué te avisamos</p>' + tipos +
      pie("data-estado-notif", "Guardar notificaciones", '<button type="button" class="btn" data-prueba>Enviar aviso de prueba</button>') + "</form></section>";
  }

  function secAsistente(){
    var cards = PROVEEDORES.map(function(p){
      var on = prefs.proveedor === p.id;
      return '<label class="aj-prov' + (on ? " on" : "") + '"><input type="radio" name="proveedor" value="' + p.id + '"' + (on ? " checked" : "") + '><span class="aj-prov-marca">' + p.letra + "</span><b>" + p.id + "</b><span>" + h(p.desc) + "</span>" + (p.nota ? '<span class="tag">' + p.nota + "</span>" : "") + '<i class="aj-prov-check"></i></label>';
    }).join("");
    var niveles = NIVELES.map(function(n){ return '<button type="button" class="chip' + (prefs.nivel === n.id ? " on" : "") + '" data-nivel="' + n.id + '" aria-pressed="' + (prefs.nivel === n.id) + '">' + n.nombre + "</button>"; }).join("");
    return '<section class="aj-sec" data-sec="asistente" aria-label="Asistente">' +
      '<form class="caja" data-form="asistente" novalidate>' + cabeza("Preferencias del asistente", "Cómo te responde") +
      '<div class="aj-muestra"><span class="tag" data-muestra-tag></span><p data-muestra></p></div>' +
      '<p class="tag aj-sub">Proveedor de IA</p><div class="aj-provs">' + cards + "</div>" +
      '<div class="grid g2 aj-dos"><div class="campo"><label for="aj-idioma">Idioma de las respuestas</label><select class="input" id="aj-idioma" name="idioma"><option value="es-CR"' + (prefs.idioma === "es-CR" ? " selected" : "") + '>Español (Costa Rica)</option><option value="en"' + (prefs.idioma === "en" ? " selected" : "") + ">English</option></select></div>" +
      '<div class="campo"><label>Nivel de detalle</label><div class="chips">' + niveles + "</div></div></div>" +
      sw("metrico", "Unidades métricas", "Grados Celsius, milímetros y kilómetros por hora.", prefs.metrico) +
      pie("data-estado-pref", "Guardar preferencias") + "</form></section>";
  }

  function secDatos(){
    var sens = AG.sensores.map(function(s){ return '<button type="button" class="chip" data-sensor="' + s.k + '" aria-pressed="false">' + h(s.corto) + "</button>"; }).join("");
    var rangos = Object.keys(RANGOS).map(function(k){ return '<button type="button" class="chip" data-rango="' + k + '" aria-pressed="false">' + RANGOS[k].nombre + "</button>"; }).join("");
    return '<section class="aj-sec" data-sec="datos" aria-label="Datos">' +
      '<div class="caja">' + cabeza("Exportar lecturas", "CSV") +
      '<div class="aj-estim" data-estim><div><p class="tag">Filas en el archivo</p><p class="aj-estim-n serif"><span data-estim-n>0</span></p><p class="aj-nota" data-estim-det></p></div>' +
      '<button type="button" class="btn prim" data-exportar>Descargar CSV</button></div>' +
      '<p class="tag aj-sub">Robots</p><div class="chips" data-exp-robots></div>' +
      '<p class="tag aj-sub">Período</p><div class="chips">' + rangos + "</div>" +
      '<div class="aj-sub aj-sub-fila"><span class="tag">Sensores</span><span class="aj-mini"><button type="button" class="aj-link" data-sens-todos>Todos</button><button type="button" class="aj-link" data-sens-ninguno>Ninguno</button></span></div>' +
      '<div class="chips">' + sens + "</div>" +
      '<p class="aj-err aj-err-bloque" data-err-exp role="alert"></p></div>' +
      '<div class="caja plana">' + cabeza("Descargas de esta sesión", "") + '<div data-historial></div></div>' +
      '<div class="caja plana">' + cabeza("Otros archivos", "") +
      '<div class="aj-fila"><div><b>Inventario de robots</b><span>Código, lugar, cultivo, batería y estado de cada robot.</span></div><button type="button" class="btn peq" data-exp-inv>Descargar</button></div>' +
      '<div class="aj-fila"><div><b>Historial de alertas</b><span>Las alertas recientes con su robot y su nivel.</span></div><button type="button" class="btn peq" data-exp-alertas>Descargar</button></div></div>' +
      "</section>";
  }

  function kbd(t){ return t.split("+").map(function(x){ return "<kbd>" + h(x) + "</kbd>"; }).join('<span class="aj-mas">+</span>'); }
  function secAtajos(){
    var filas = function(l){ return l.map(function(a){ return '<li><span class="aj-teclas">' + a[0] + "</span><span>" + a[1] + "</span></li>"; }).join(""); };
    var vistas = ATAJOS_VISTAS.filter(function(id){ return AG.vistas[id]; }).map(function(id, i){ return [kbd(String(i + 1)), "Ir a " + h(AG.vistas[id].titulo.toLowerCase())]; });
    return '<section class="aj-sec" data-sec="atajos" aria-label="Atajos de teclado">' +
      '<div class="caja">' + cabeza("Atajos de teclado", "En todo el panel") +
      '<ul class="aj-atajos">' + filas([[kbd(MOD + "+K") + '<span class="aj-o">o</span>' + kbd("/"), "Abrir el buscador rápido"], [kbd("Esc"), "Cerrar el buscador o los avisos"]]) + "</ul>" +
      '<ul class="aj-atajos aj-atajos-vistas">' + filas(vistas) + "</ul>" +
      '<p class="aj-nota">Los números no hacen nada mientras estás escribiendo en un campo.</p>' +
      '<div class="aj-pie"><span class="aj-estado">Probalos ahora.</span><button type="button" class="btn" data-buscar>Abrir el buscador</button></div></div>' +
      '<div class="caja plana">' + cabeza("En Ajustes", "") +
      '<ul class="aj-atajos">' + filas([[kbd(MOD + "+S"), "Guardar la sección que tenés abierta"], [kbd("Esc"), "Cancelar cuando estás por desvincular un robot"]]) + "</ul></div></section>";
  }

  function secSeguridad(){
    return '<section class="aj-sec" data-sec="seguridad" aria-label="Seguridad">' +
      '<form class="caja" data-form="clave" novalidate autocomplete="off">' + cabeza("Cambiar contraseña", "Seguridad") +
      '<div class="aj-claves">' + clave("actual", "Contraseña actual", "current-password") + clave("nueva", "Contraseña nueva", "new-password") +
      '<div class="aj-fuerza" data-fuerza><div class="aj-medidor"><i></i><i></i><i></i><i></i></div><span class="tag" data-fuerza-txt>Escribí una contraseña nueva</span>' +
      '<ul class="aj-reglas"><li data-regla="largo">Al menos 8 caracteres</li><li data-regla="caso">Mayúsculas y minúsculas</li><li data-regla="num">Un número</li><li data-regla="sim">Un símbolo</li></ul></div>' +
      clave("repetir", "Repetí la contraseña nueva", "new-password") + "</div>" +
      '<div class="aj-pie"><span class="aj-estado">Esta demo no guarda contraseñas en ningún lado.</span><button type="submit" class="btn prim">Actualizar contraseña</button></div></form>' +
      '<div class="caja plana aj-sesion"><div><b>Sesión</b><span>Estás dentro como <span data-correo-sesion>' + h(AG.usuario.correo) + "</span>.</span></div>" +
      '<button type="button" class="btn" data-salir>Cerrar sesión</button></div></section>';
  }

  function resumenHtml(){
    var it = function(tab, tag){ return '<button type="button" class="aj-res-it" data-ir-tab="' + tab + '"><span class="tag">' + tag + '</span><b class="serif" data-res-n="' + tab + '"><i class="aj-esq aj-esq-num"></i></b><span class="aj-res-bar"><i data-res-bar="' + tab + '"></i></span><span class="aj-res-nota" data-res-nota="' + tab + '"></span></button>'; };
    return '<div class="aj-resumen" data-resumen>' + it("perfil", "Perfil completo") + it("robots", "Robots vinculados") + it("notificaciones", "Avisos activos") + "</div>";
  }

  // ---------- Vista ----------
  AG.registrar("ajustes", {
    titulo: "Ajustes", tag: "Cuenta", icono: "ajustes",
    sub: "Tu perfil, tus robots, tus avisos y cómo te habla el asistente.",
    render: function(el, params){
      if (!vinculados) vinculados = AG.robots.slice();
      if (!exportar.robots) exportar.robots = vinculados.map(function(r){ return r.id; });
      var inicial = SECCIONES.some(function(s){ return s.id === params[0]; }) ? params[0] : "perfil";
      var raiz = AG.el('<div class="v-ajustes"><div class="aj-wrap">' +
        '<nav class="aj-nav" role="tablist" aria-label="Secciones de ajustes">' +
        SECCIONES.map(function(s, i){ return '<button type="button" role="tab" data-tab="' + s.id + '" aria-controls="aj-p-' + s.id + '">' + ico(s.id) + "<span>" + s.nombre + '</span><i class="aj-punto" data-punto="' + s.id + '"></i></button>'; }).join("") +
        '</nav><div class="aj-cuerpo">' + resumenHtml() + secPerfil() + secRobots() + secNotificaciones() + secAsistente() + secDatos() + secSeguridad() + secAtajos() + "</div></div></div>");
      el.appendChild(raiz);
      var $ = function(s){ return raiz.querySelector(s); }, $$ = function(s){ return [].slice.call(raiz.querySelectorAll(s)); };
      var timers = [], actual = inicial;
      var espera = function(fn, ms){ timers.push(setTimeout(fn, ms)); };
      $$(".aj-sec").forEach(function(s){ s.id = "aj-p-" + s.dataset.sec; s.setAttribute("role", "tabpanel"); });

      // ---- Pestañas ----
      function abrir(id, cambiarHash, foco){
        actual = id;
        $$(".aj-nav [data-tab]").forEach(function(b){ var on = b.dataset.tab === id; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; if (on && foco) b.focus(); });
        $$(".aj-sec").forEach(function(s){ s.hidden = s.dataset.sec !== id; });
        if (cambiarHash && history.replaceState) history.replaceState(null, "", "#/ajustes/" + id);
        if (id === "datos") estimar(false);
      }
      var nav = $(".aj-nav");
      nav.addEventListener("click", function(e){ var b = e.target.closest("[data-tab]"); if (b) abrir(b.dataset.tab, true); });
      nav.addEventListener("keydown", function(e){
        var i = SECCIONES.map(function(s){ return s.id; }).indexOf(actual), n = SECCIONES.length, j = null;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") j = (i + 1) % n;
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") j = (i - 1 + n) % n;
        else if (e.key === "Home") j = 0; else if (e.key === "End") j = n - 1;
        if (j != null){ e.preventDefault(); abrir(SECCIONES[j].id, true, true); }
      });
      $("[data-resumen]").addEventListener("click", function(e){ var b = e.target.closest("[data-ir-tab]"); if (b) abrir(b.dataset.irTab, true, true); });

      // ---- Resumen ----
      function pintarResumen(animar){
        var c = completitud(), activos = TIPOS.filter(function(t){ return notif["tipo_" + t.id]; }).length;
        var mant = vinculados.filter(function(r){ return r.estado !== "activo"; }).length;
        var datos = {
          perfil: { n: c.pct, suf: " %", nota: c.falta, p: c.pct },
          robots: { n: vinculados.length, suf: "", nota: vinculados.length ? (mant ? mant + " en mantenimiento" : "Todos activos") : "Ninguno vinculado", p: AG.robots.length ? vinculados.length / AG.robots.length * 100 : 0 },
          notificaciones: { n: activos, suf: " de " + TIPOS.length, nota: notif.silencio ? "Silencio de " + hora12(notif.desde) + " a " + hora12(notif.hasta) : "Sin horario de silencio", p: TIPOS.length ? activos / TIPOS.length * 100 : 0 }
        };
        Object.keys(datos).forEach(function(k){
          var d = datos[k], b = $('[data-res-n="' + k + '"]');
          b.innerHTML = '<span class="aj-cuenta">' + d.n + "</span>" + (d.suf ? "<small>" + h(d.suf) + "</small>" : "");
          if (animar && !reducido()) AG.contar(b.querySelector(".aj-cuenta"), d.n, 0, 900);
          $('[data-res-nota="' + k + '"]').textContent = d.nota;
          var br = $('[data-res-bar="' + k + '"]'); if (br) br.style.width = Math.max(0, Math.min(100, Math.round(d.p))) + "%";
        });
        $('[data-punto="perfil"]').classList.toggle("ver", c.pct < 100);
      }

      // ---- Utilidades de formulario ----
      raiz.addEventListener("click", function(e){
        var b = e.target.closest("[data-ver]"); if (!b) return;
        var inp = raiz.querySelector("#" + b.dataset.ver), ver = inp.type === "password";
        inp.type = ver ? "text" : "password"; b.textContent = ver ? "Ocultar" : "Ver";
        b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
      });
      function error(form, nombre, msg){
        var s = form.querySelector('[data-err="' + nombre + '"]'), inp = form.querySelector('[name="' + nombre + '"]');
        if (s) s.textContent = msg || "";
        if (inp){ inp.classList.toggle("mal", !!msg); if (msg) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid"); }
        return !msg;
      }
      function marcar(sel, cambios){ var s = $(sel); s.textContent = cambios ? "Tenés cambios sin guardar" : "Sin cambios"; s.classList.toggle("pend", cambios); }
      function enfocarError(form){ var m = form.querySelector(".mal"); if (m) m.focus(); }
      function guardado(form){ var b = form.querySelector('button[type="submit"]'); if (!b) return; b.classList.remove("ok"); void b.offsetWidth; b.classList.add("ok"); espera(function(){ b.classList.remove("ok"); }, 1200); }

      // ---- Perfil ----
      var fP = $('[data-form="perfil"]');
      function valoresPerfil(){ return { nombre: fP.elements.nombre.value.trim(), correo: fP.elements.correo.value.trim(), finca: fP.elements.finca.value.trim(), ubicacion: fP.elements.ubicacion.value.trim(), telefono: fP.elements.telefono.value.trim() }; }
      function hayCambiosPerfil(){ var v = valoresPerfil(), u = AG.usuario; return v.nombre !== u.nombre || v.correo !== u.correo || v.finca !== u.finca || v.ubicacion !== (u.ubicacion || "") || (telefonoNormal(v.telefono) || v.telefono) !== (u.telefono || ""); }
      function estadoPerfil(){ marcar("[data-estado-perfil]", hayCambiosPerfil()); var v = valoresPerfil(); $("[data-avatar]").textContent = iniciales(v.nombre, v.finca); }
      fP.addEventListener("input", function(e){ if (e.target.name) error(fP, e.target.name, ""); estadoPerfil(); });
      fP.elements.telefono.addEventListener("blur", function(){ var d = telefonoNormal(this.value); if (d) this.value = telefonoBonito(d); });
      $("[data-descartar]").addEventListener("click", function(){
        var u = AG.usuario; fP.elements.nombre.value = u.nombre; fP.elements.correo.value = u.correo; fP.elements.finca.value = u.finca; fP.elements.ubicacion.value = u.ubicacion || ""; fP.elements.telefono.value = telefonoBonito(u.telefono);
        ["nombre", "correo", "finca", "ubicacion", "telefono"].forEach(function(n){ error(fP, n, ""); }); estadoPerfil();
      });
      fP.addEventListener("submit", function(e){
        e.preventDefault();
        var v = valoresPerfil(), ok = true, tel = v.telefono ? telefonoNormal(v.telefono) : "";
        ok = error(fP, "nombre", v.nombre ? "" : "Escribí tu nombre.") && ok;
        ok = error(fP, "correo", !v.correo ? "Escribí tu correo." : CORREO_RE.test(v.correo) ? "" : "Revisá el correo, parece que le falta algo.") && ok;
        ok = error(fP, "finca", v.finca ? "" : "Poné el nombre de tu finca.") && ok;
        ok = error(fP, "telefono", tel === null ? "Usá un número de 8 dígitos, por ejemplo 8888-8888." : "") && ok;
        if (!ok){ enfocarError(fP); return; }
        if (!hayCambiosPerfil()){ AG.toast("No hay cambios que guardar"); return; }
        var u = AG.usuario;
        u.nombre = v.nombre; u.correo = v.correo; u.finca = v.finca; u.ubicacion = v.ubicacion; u.telefono = tel || ""; u.iniciales = iniciales(v.nombre, v.finca);
        fP.elements.telefono.value = telefonoBonito(u.telefono);
        $("[data-p-nombre]").textContent = u.nombre;
        $("[data-p-finca]").textContent = u.finca + (u.ubicacion ? " · " + u.ubicacion : "");
        $("[data-correo-sesion]").textContent = u.correo;
        if (!fN.elements.wa.value.trim()) fN.elements.wa.value = telefonoBonito(u.telefono);
        var fn = document.getElementById("fincaNom"), fu = document.getElementById("fincaUb");
        if (fn) fn.textContent = u.finca; if (fu) fu.textContent = u.ubicacion;
        estadoPerfil(); pintarResumen(false); guardado(fP);
        AG.toast("Perfil guardado");
      });

      // ---- Robots ----
      var lista = $("[data-lista-robots]");
      function pintarRobots(){
        lista.removeAttribute("aria-busy");
        lista.innerHTML = vinculados.length ? vinculados.map(filaRobot).join("") : '<li class="aj-vacio"><b>Sin robots vinculados</b><span>Cuando vincules uno, sus lecturas empiezan a llegar a tu panel. Podés volver a vincular los de abajo.</span></li>';
        $("[data-sueltos]").innerHTML = sueltos.length ? '<p class="tag aj-sub">Desvinculados en esta sesión</p>' + sueltos.map(function(r){
          return '<div class="aj-suelto"><span><b>' + h(r.id) + "</b> · " + h(r.lugar) + '</span><button type="button" class="btn peq" data-revincular="' + h(r.id) + '">Volver a vincular</button></div>';
        }).join("") : "";
        pintarRobotsExp();
      }
      function quitar(arr, id){ for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr.splice(i, 1)[0]; }
      function restaurarAcc(fila){
        fila.classList.remove("confirma");
        fila.querySelector("[data-acc]").innerHTML = '<button type="button" class="btn peq" data-desvincular="' + h(fila.dataset.id) + '">Desvincular</button>';
      }
      function copiar(txt, ok){
        try { if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(ok, ok); return; } } catch (e){}
        ok();
      }
      $('[data-sec="robots"]').addEventListener("click", function(e){
        var b = e.target.closest("button"); if (!b) return;
        var fila = b.closest(".aj-robot");
        if (b.dataset.copiar){
          copiar(b.dataset.copiar, function(){ var s = b.querySelector(".aj-copiar"); if (s){ s.textContent = "Copiado"; espera(function(){ s.textContent = "Copiar"; }, 1400); } AG.toast("Código de " + fila.dataset.id + " copiado"); });
        } else if (b.dataset.desvincular){
          $$(".aj-robot.confirma").forEach(function(f){ if (f !== fila) restaurarAcc(f); });
          fila.classList.add("confirma");
          fila.querySelector("[data-acc]").innerHTML = '<span class="aj-pregunta">¿Desvincular ' + h(fila.dataset.id) + '? Dejará de enviar lecturas.</span><button type="button" class="btn peq" data-cancelar>Cancelar</button><button type="button" class="btn peq aj-peligro" data-confirmar="' + h(fila.dataset.id) + '">Sí, desvincular</button>';
          var c = fila.querySelector("[data-cancelar]"); if (c) c.focus();
        } else if (b.hasAttribute("data-cancelar")){
          restaurarAcc(fila);
          var d = fila.querySelector("[data-desvincular]"); if (d) d.focus();
        } else if (b.dataset.confirmar){
          var id = b.dataset.confirmar;
          fila.classList.add("sale");
          espera(function(){
            var r = quitar(vinculados, id); if (r) sueltos.push(r);
            exportar.robots = exportar.robots.filter(function(x){ return x !== id; });
            pintarRobots(); pintarResumen(false);
          }, 280);
          AG.toast(id + " quedó desvinculado");
        } else if (b.dataset.revincular){
          var r2 = quitar(sueltos, b.dataset.revincular);
          if (r2){
            vinculados.push(r2);
            vinculados.sort(function(a, z){ return a.id < z.id ? -1 : 1; });
            pintarRobots(); pintarResumen(false);
            var nueva = lista.querySelector('[data-id="' + r2.id + '"]'); if (nueva) nueva.classList.add("entra");
            AG.toast(r2.id + " volvió a tu panel");
          }
        }
      });

      // ---- Notificaciones ----
      var fN = $('[data-form="notif"]');
      var bN = Object.assign({}, notif);
      function pintarReloj(){
        var a = minutos(bN.desde), b = minutos(bN.hasta), reloj = $("[data-reloj]"), pista = reloj.querySelector(".aj-reloj-pista");
        var tramos = [];
        if (a != null && b != null && a !== b){ if (a < b) tramos.push([a, b]); else { tramos.push([a, 1440]); tramos.push([0, b]); } }
        pista.innerHTML = tramos.map(function(t){ return '<i style="left:' + (t[0] / 14.4) + "%;width:" + ((t[1] - t[0]) / 14.4) + '%"></i>'; }).join("");
        reloj.classList.toggle("apagado", !bN.silencio);
        var m = ahoraCR(); $("[data-ahora]").style.left = (m / 14.4) + "%";
        var dur = $("[data-sil-dur]"), txt = $("[data-sil-txt]");
        if (!bN.silencio){ dur.textContent = "Apagado"; txt.textContent = "Te avisamos a cualquier hora."; }
        else if (a == null || b == null || a === b){ dur.textContent = "Revisá las horas"; txt.textContent = "El inicio y el final no pueden ser iguales."; }
        else { dur.textContent = duracionTxt(a, b) + " de silencio"; txt.textContent = "De " + hora12(bN.desde) + " a " + hora12(bN.hasta) + (enSilencio(bN, m) ? " · ahora mismo estás en silencio" : "") + "."; }
        fN.elements.desde.disabled = fN.elements.hasta.disabled = fN.elements.criticas.disabled = !bN.silencio;
      }
      function hayCambiosNotif(){ return Object.keys(notif).some(function(k){ return notif[k] !== bN[k]; }) || (bN.canal_whatsapp && (telefonoNormal(fN.elements.wa.value) || "") !== (AG.usuario.telefono || "")); }
      function estadoNotif(){ marcar("[data-estado-notif]", hayCambiosNotif()); }
      fN.addEventListener("input", function(e){
        var t = e.target; if (t.name) error(fN, t.name, "");
        if (t.name === "desde" || t.name === "hasta"){ bN[t.name] = t.value; error(fN, "hasta", ""); pintarReloj(); }
        estadoNotif();
      });
      fN.addEventListener("change", function(e){
        var t = e.target;
        if (t.type === "checkbox"){
          bN[t.name] = t.checked;
          var l = t.closest(".aj-canal"); if (l) l.classList.toggle("on", t.checked);
          if (t.name === "canal_whatsapp"){ $("[data-tel]").hidden = !t.checked; if (t.checked && !fN.elements.wa.value) fN.elements.wa.focus(); else error(fN, "wa", ""); }
          if (t.name === "silencio") pintarReloj();
        }
        estadoNotif();
      });
      function validarNotif(){
        var ok = true;
        if (bN.silencio){
          ok = error(fN, "desde", minutos(bN.desde) == null ? "Elegí una hora de inicio." : "") && ok;
          ok = error(fN, "hasta", minutos(bN.hasta) == null ? "Elegí una hora de final." : bN.desde === bN.hasta ? "Tiene que ser distinta de la hora de inicio." : "") && ok;
        }
        if (bN.canal_whatsapp){ var v = fN.elements.wa.value.trim(); ok = error(fN, "wa", !v ? "Escribí el teléfono donde querés los mensajes." : telefonoNormal(v) ? "" : "Usá un número de 8 dígitos, por ejemplo 8888-8888.") && ok; }
        if (!ok) enfocarError(fN);
        return ok;
      }
      fN.addEventListener("submit", function(e){
        e.preventDefault();
        if (!validarNotif()) return;
        if (!hayCambiosNotif()){ AG.toast("No hay cambios que guardar"); return; }
        if (bN.canal_whatsapp){ AG.usuario.telefono = telefonoNormal(fN.elements.wa.value); fN.elements.wa.value = telefonoBonito(AG.usuario.telefono); fP.elements.telefono.value = telefonoBonito(AG.usuario.telefono); }
        Object.assign(notif, bN);
        estadoNotif(); pintarResumen(false); guardado(fN);
        var n = TIPOS.filter(function(t){ return notif["tipo_" + t.id]; }).length;
        AG.toast("Notificaciones guardadas: " + (n === 1 ? "1 tipo de aviso" : n + " tipos de aviso") + (notif.silencio ? ", silencio de " + hora12(notif.desde) + " a " + hora12(notif.hasta) : ""));
        if (AG.actualizarAvisos) AG.actualizarAvisos();
      });
      $("[data-prueba]").addEventListener("click", function(){
        if (!validarNotif()) return;
        var canales = CANALES.filter(function(c){ return bN["canal_" + c.id]; }).map(function(c){ return c.nombre.toLowerCase(); });
        if (enSilencio(bN, ahoraCR()) && !bN.criticas) AG.toast("Estás en horario de silencio. El aviso de prueba te llegaría a las " + hora12(bN.hasta));
        else AG.toast("Aviso de prueba enviado: " + canales.join(", ").replace(/, ([^,]*)$/, " y $1"));
      });

      // ---- Asistente ----
      var fA = $('[data-form="asistente"]');
      var borrador = Object.assign({}, prefs);
      function muestra(){
        var r = AG.robot("AS01") || AG.robots[0], s = r.ahora.suelo, t = r.ahora.temp, lluvia = AG.pronostico[1];
        var cult = AG.cultivos.filter(function(c){ return c.nombre === r.cultivo; })[0], minS = cult ? cult.suelo[0] : 40;
        var en = borrador.idioma === "en";
        var temp = borrador.metrico ? AG.fmt(t, 1) + " °C" : AG.fmt(t * 9 / 5 + 32, 1) + " °F";
        var mm = borrador.metrico ? lluvia.mm + " mm" : AG.fmt(lluvia.mm / 25.4, 1) + " in";
        var txt;
        if (en){
          txt = { breve: "Soil at " + s + "%. Water today.",
            equilibrado: "Soil moisture at " + r.id + " is " + s + "%, below the " + minS + "% coffee needs. Water this afternoon; it is " + temp + " right now.",
            detallado: "Soil moisture at " + r.id + " is " + s + "%, below the " + minS + "% coffee needs, and it has been dropping for five days. It is " + temp + " right now. Thursday brings " + lluvia.lluvia + "% chance of rain (about " + mm + "), so a short 15-minute watering today is enough. Keep an eye on night humidity: it favors coffee rust." }[borrador.nivel];
        } else {
          txt = { breve: "Suelo al " + s + " %. Regá hoy.",
            equilibrado: "El suelo de " + r.id + " está en " + s + " %, debajo del " + minS + " % que necesita el café. Conviene regar hoy en la tarde; ahora hay " + temp + ".",
            detallado: "El suelo de " + r.id + " está en " + s + " %, debajo del " + minS + " % que necesita el café, y viene bajando desde hace cinco días. Ahora hay " + temp + ". El jueves hay " + lluvia.lluvia + " % de probabilidad de lluvia (unos " + mm + "), así que basta un riego corto de 15 minutos hoy. Ojo con la humedad de la noche: favorece la roya." }[borrador.nivel];
        }
        $("[data-muestra-tag]").textContent = (en ? "Sample answer" : "Así te respondería") + " · " + borrador.proveedor;
        var p = $("[data-muestra]"); p.textContent = txt; p.classList.remove("anima"); void p.offsetWidth; p.classList.add("anima");
      }
      function estadoPref(){ marcar("[data-estado-pref]", Object.keys(prefs).some(function(k){ return prefs[k] !== borrador[k]; })); }
      fA.addEventListener("change", function(e){
        var t = e.target;
        if (t.name === "proveedor"){ borrador.proveedor = t.value; $$(".aj-prov").forEach(function(l){ l.classList.toggle("on", l.querySelector("input").checked); }); }
        else if (t.name === "idioma") borrador.idioma = t.value;
        else if (t.type === "checkbox") borrador[t.name] = t.checked;
        muestra(); estadoPref();
      });
      fA.addEventListener("click", function(e){
        var b = e.target.closest("[data-nivel]"); if (!b) return;
        borrador.nivel = b.dataset.nivel;
        $$("[data-nivel]").forEach(function(x){ x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        muestra(); estadoPref();
      });
      fA.addEventListener("submit", function(e){
        e.preventDefault();
        if (!Object.keys(prefs).some(function(k){ return prefs[k] !== borrador[k]; })){ AG.toast("No hay cambios que guardar"); return; }
        Object.assign(prefs, borrador);
        AG.usuario.modeloIA = prefs.proveedor; AG.usuario.idioma = prefs.idioma;
        estadoPref(); guardado(fA);
        AG.toast("Preferencias guardadas: " + prefs.proveedor + ", respuestas " + NIVELES.filter(function(n){ return n.id === prefs.nivel; })[0].nombre.toLowerCase());
      });

      // ---- Datos ----
      var secD = $('[data-sec="datos"]');
      function pintarRobotsExp(){
        var cont = $("[data-exp-robots]");
        cont.innerHTML = vinculados.length ? vinculados.map(function(r){ var on = exportar.robots.indexOf(r.id) >= 0; return '<button type="button" class="chip' + (on ? " on" : "") + '" data-exp-robot="' + h(r.id) + '" aria-pressed="' + on + '">' + h(r.id) + " · " + h(r.lugar.split(",")[0]) + "</button>"; }).join("") : '<span class="aj-nota">Vinculá un robot para exportar sus lecturas.</span>';
      }
      function pintarChipsDatos(){
        $$("[data-sensor]").forEach(function(c){ var on = exportar.sensores.indexOf(c.dataset.sensor) >= 0; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
        $$("[data-rango]").forEach(function(c){ var on = exportar.rango === c.dataset.rango; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); });
      }
      function problemaExp(){ return !exportar.robots.length ? "Elegí al menos un robot." : !exportar.sensores.length ? "Elegí al menos un sensor." : ""; }
      var tEst = null;
      function estimar(conCarga){
        pintarChipsDatos();
        var R = RANGOS[exportar.rango], porRobot = Math.round(R.horas * 60 / R.paso) + 1, filas = exportar.robots.length * porRobot;
        var kb = Math.max(1, Math.round(filas * (34 + exportar.sensores.length * 6) / 1024));
        var caja = $("[data-estim]"), n = $("[data-estim-n]"), det = $("[data-estim-det]"), prob = problemaExp();
        $("[data-err-exp]").textContent = "";
        clearTimeout(tEst);
        var pinta = function(){
          caja.classList.remove("carga");
          if (reducido()) n.textContent = AG.fmt(filas); else AG.contar(n, filas, 0, 600);
          det.textContent = prob ? prob : exportar.sensores.length + (exportar.sensores.length === 1 ? " sensor" : " sensores") + " · " + R.nombre + ", " + R.det + " · unos " + AG.fmt(kb) + " KB";
          caja.classList.toggle("mal", !!prob);
        };
        if (conCarga){ caja.classList.add("carga"); tEst = setTimeout(pinta, 260); timers.push(tEst); } else pinta();
      }
      function filasCSV(ids, ks, rango){
        var R = RANGOS[rango], filas = [["Robot", "Lugar", "Fecha y hora (UTC)", "Hora en Costa Rica"].concat(ks.map(function(k){ var s = AG.sensor(k); return s.corto + (s.unidad ? " (" + s.unidad + ")" : ""); }))];
        ids.forEach(function(id){
          var r = AG.robot(id), series = ks.map(function(k){ return AG.serie(id, k, R.horas, R.paso); });
          for (var i = 0; i < series[0].length; i++){
            var t = series[0][i].t;
            filas.push([id, r.lugar, t, AG.fecha(t, { year: "numeric" }) + " " + AG.hora(t)].concat(series.map(function(s){ return s[i] ? s[i].v : ""; })));
          }
        });
        return filas;
      }
      function hoyTxt(){ var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
      function pintarHistorial(){
        var c = $("[data-historial]");
        c.innerHTML = historial.length ? '<ul class="aj-hist">' + historial.map(function(x, i){
          return '<li><div><b>' + h(x.nombre) + "</b><span>" + AG.fmt(x.filas) + " filas · " + h(x.ids.join(", ")) + " · " + h(AG.hora(x.cuando)) + '</span></div><button type="button" class="btn peq" data-redescargar="' + i + '">Otra vez</button></li>';
        }).join("") + "</ul>" : '<div class="aj-vacio"><b>Todavía no descargaste nada</b><span>Los archivos que bajés en esta sesión aparecen acá para volver a descargarlos.</span></div>';
      }
      secD.addEventListener("click", function(e){
        var b = e.target.closest("button"); if (!b) return;
        if (b.dataset.expRobot){
          var id = b.dataset.expRobot, i = exportar.robots.indexOf(id);
          if (i >= 0) exportar.robots.splice(i, 1); else exportar.robots.push(id);
          exportar.robots.sort(); pintarRobotsExp(); estimar(true);
        } else if (b.dataset.sensor){
          var k = b.dataset.sensor, j = exportar.sensores.indexOf(k);
          if (j >= 0) exportar.sensores.splice(j, 1); else exportar.sensores = AG.sensores.map(function(s){ return s.k; }).filter(function(x){ return x === k || exportar.sensores.indexOf(x) >= 0; });
          estimar(true);
        } else if (b.dataset.rango){ exportar.rango = b.dataset.rango; estimar(true); }
        else if (b.hasAttribute("data-sens-todos")){ exportar.sensores = AG.sensores.map(function(s){ return s.k; }); estimar(true); }
        else if (b.hasAttribute("data-sens-ninguno")){ exportar.sensores = []; estimar(true); }
        else if (b.hasAttribute("data-exportar")){
          var prob = problemaExp();
          if (prob){ $("[data-err-exp]").textContent = prob + " Así sabemos qué meter en el archivo."; return; }
          if (b.classList.contains("carga")) return;
          b.classList.add("carga"); b.disabled = true; var txt = b.textContent; b.textContent = "Preparando…";
          var ids = exportar.robots.slice(), ks = exportar.sensores.slice(), rango = exportar.rango;
          espera(function(){
            var filas = filasCSV(ids, ks, rango), nombre = "agrotico-lecturas-" + rango + "-" + hoyTxt() + ".csv";
            AG.exportarCSV(nombre, filas);
            historial.unshift({ nombre: nombre, filas: filas.length - 1, ids: ids, ks: ks, rango: rango, cuando: new Date() });
            historial = historial.slice(0, 5);
            pintarHistorial();
            b.classList.remove("carga"); b.disabled = false; b.textContent = txt;
          }, 450);
        } else if (b.dataset.redescargar){
          var x = historial[+b.dataset.redescargar]; if (x) AG.exportarCSV(x.nombre, filasCSV(x.ids, x.ks, x.rango));
        } else if (b.hasAttribute("data-exp-inv")){
          AG.exportarCSV("agrotico-robots-" + hoyTxt() + ".csv", [["Robot", "Nombre", "Código", "Estado", "Lugar", "Altitud (m)", "Cultivo", "Batería (%)", "Lecturas", "Instalado", "Vinculado"]].concat(AG.robots.map(function(r){
            return [r.id, r.nombre, r.uuid, r.estado, r.lugar, r.altitud, r.cultivo, r.bateria, r.lecturas, r.instalado, vinculados.indexOf(r) >= 0 ? "sí" : "no"];
          })));
        } else if (b.hasAttribute("data-exp-alertas")){
          var al = AG.alertas || [];
          if (!al.length){ AG.toast("No hay alertas para exportar"); return; }
          AG.exportarCSV("agrotico-alertas-" + hoyTxt() + ".csv", [["Robot", "Nivel", "Título", "Detalle", "Cuándo", "Estado"]].concat(al.map(function(a){ return [a.robot, a.nivel, a.titulo, a.texto, a.hace, a.resuelta ? "resuelta" : "abierta"]; })));
        }
      });

      // ---- Seguridad ----
      var fC = $('[data-form="clave"]');
      function reglas(p){ return { largo: p.length >= 8, caso: /[a-z]/.test(p) && /[A-Z]/.test(p), num: /\d/.test(p), sim: /[^A-Za-z0-9]/.test(p) }; }
      function medir(){
        var p = fC.elements.nueva.value, n = fuerza(p), rg = reglas(p);
        $("[data-fuerza]").className = "aj-fuerza n" + n;
        $("[data-fuerza-txt]").textContent = n ? "Fuerza: " + NOMBRE_FUERZA[n].toLowerCase() : "Escribí una contraseña nueva";
        Object.keys(rg).forEach(function(k){ raiz.querySelector('[data-regla="' + k + '"]').classList.toggle("ok", rg[k]); });
      }
      fC.addEventListener("input", function(e){
        if (e.target.name) error(fC, e.target.name, "");
        if (e.target.name === "nueva") medir();
        if (e.target.name === "repetir" || e.target.name === "nueva"){
          var r = fC.elements.repetir.value;
          if (r && r.length >= fC.elements.nueva.value.length && r !== fC.elements.nueva.value) error(fC, "repetir", "No coincide con la contraseña nueva.");
          else error(fC, "repetir", "");
        }
      });
      fC.addEventListener("submit", function(e){
        e.preventDefault();
        var a = fC.elements.actual.value, n = fC.elements.nueva.value, r = fC.elements.repetir.value, ok = true;
        ok = error(fC, "actual", a ? "" : "Escribí tu contraseña actual.") && ok;
        var msgN = !n ? "Escribí una contraseña nueva." : n.length < 8 ? "Necesita al menos 8 caracteres." : fuerza(n) < 2 ? "Es muy débil. Agregá números, símbolos o mayúsculas." : n === a ? "Tiene que ser distinta de la actual." : "";
        ok = error(fC, "nueva", msgN) && ok;
        ok = error(fC, "repetir", !r ? "Repetí la contraseña nueva." : r !== n ? "No coincide con la contraseña nueva." : "") && ok;
        if (!ok){ enfocarError(fC); return; }
        // No se guarda en ningún lado: solo se limpian los campos.
        fC.elements.actual.value = ""; fC.elements.nueva.value = ""; fC.elements.repetir.value = "";
        $$('[data-form="clave"] input').forEach(function(i){ i.type = "password"; });
        $$('[data-form="clave"] [data-ver]').forEach(function(b){ b.textContent = "Ver"; });
        medir(); guardado(fC);
        AG.toast("Contraseña actualizada");
      });
      $("[data-salir]").addEventListener("click", function(){ AG.toast("Cerraste la sesión"); AG.ir("acceso"); });

      // ---- Atajos ----
      $("[data-buscar]").addEventListener("click", function(){ if (AG.buscar) AG.buscar(); else AG.toast("El buscador todavía está cargando"); });
      function teclas(e){
        if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")){
          var f = $('.aj-sec[data-sec="' + actual + '"] form');
          if (!f) return;
          e.preventDefault();
          if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event("submit", { cancelable: true }));
        } else if (e.key === "Escape"){
          var c = $(".aj-robot.confirma [data-cancelar]"); if (c) c.click();
        }
      }
      document.addEventListener("keydown", teclas);

      // ---- Arranque: esqueleto breve la primera vez, luego datos ----
      abrir(inicial, false);
      muestra(); estadoPref(); estadoPerfil(); estadoNotif(); pintarReloj(); medir(); pintarHistorial(); pintarRobotsExp();
      var demora = yaEntro || reducido() ? 0 : 380; yaEntro = true;
      espera(function(){ pintarRobots(); pintarResumen(true); }, demora);
      AG.cada(pintarReloj, 60000);

      return function(){ timers.forEach(clearTimeout); document.removeEventListener("keydown", teclas); };
    }
  });
})();
