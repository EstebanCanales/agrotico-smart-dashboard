// Vista "acceso": inicio de sesión y registro. Oculta el menú mientras está activa. Nunca guarda contraseñas.
(function(){
  var AG = window.AG;
  var h = AG.h;
  var CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var recordado = ""; // solo el correo, en memoria, si marcaste "Recordarme"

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
  var NOMBRE_FUERZA = ["", "débil", "aceptable", "fuerte", "muy fuerte"];

  // Curvas de nivel: anillos irregulares alrededor de una cima
  function curvas(){
    var ga = [], gb = [], cx = 390, cy = 470;
    for (var i = 0; i < 7; i++){
      var R = 70 + i * 46, pts = [];
      for (var k = 0; k <= 96; k++){
        var a = k / 96 * Math.PI * 2;
        var r = R * (1 + .07 * Math.sin(3 * a + i * .7) + .045 * Math.sin(5 * a + i * 1.3) + .02 * Math.sin(9 * a));
        pts.push((cx + r * Math.cos(a) * 1.55).toFixed(1) + " " + (cy + r * Math.sin(a) * .62).toFixed(1));
      }
      (i % 2 ? gb : ga).push('<path class="ac-curva" fill="none" stroke="#d3ea6a" pathLength="1" style="--d:' + (i * .16).toFixed(2) + 's" d="M' + pts.join(" L") + 'Z"/>');
    }
    return '<g class="ac-curvas ac-curvas-a">' + ga.join("") + '</g><g class="ac-curvas ac-curvas-b">' + gb.join("") + "</g>";
  }

  function arte(){
    return '<svg class="ac-svg" viewBox="0 0 600 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<circle class="ac-sol" cx="470" cy="150" r="34" fill="#d3ea6a"/>' +
      '<path class="ac-loma1" fill="#f1ede2" fill-opacity=".06" d="M0 330 C 90 280 170 262 262 292 S 440 238 600 276 V560 H0Z"/>' +
      curvas() +
      '<path class="ac-loma2" fill="#17200f" fill-opacity=".45" d="M0 470 C 110 430 210 446 318 470 S 500 500 600 452 V560 H0Z"/>' +
      '<path class="ac-surcos" fill="none" stroke="#f1ede2" stroke-opacity=".18" stroke-dasharray="3 5" d="M40 520 Q 160 492 290 512 M70 540 Q 200 514 330 534 M330 520 Q 450 500 580 488"/>' +
      [[286, 318, "AS01"], [214, 396, "AS02"], [452, 360, "AS03"]].map(function(p, i){
        return '<g class="ac-pt" data-pt="' + p[2] + '" style="--d:' + (1.2 + i * .25) + 's"><circle class="ac-ping" fill="none" stroke="#d3ea6a" cx="' + p[0] + '" cy="' + p[1] + '" r="5"/><circle fill="#d3ea6a" cx="' + p[0] + '" cy="' + p[1] + '" r="4"/><text fill="#f1ede2" fill-opacity=".6" font-size="9" x="' + (p[0] + 10) + '" y="' + (p[1] + 3) + '">' + p[2] + "</text></g>";
      }).join("") +
      "</svg>";
  }

  // Línea de datos de ejemplo que rota en el arte: "AS01 · suelo 38 %"
  function datosRotan(){
    var ks = ["suelo", "temp", "hum", "co2", "uv", "lluvia"], out = [];
    ks.forEach(function(k){
      var s = AG.sensor(k); if (!s) return;
      AG.robots.forEach(function(r){
        if (r.ahora[k] == null) return;
        var nom = /co2|uv/.test(k) ? s.corto : s.corto.toLowerCase();
        out.push({ id: r.id, txt: r.id + " · " + nom + " " + AG.fmt(r.ahora[k], s.dec) + (s.unidad ? " " + s.unidad : "") });
      });
    });
    return out;
  }

  // Lecturas de ejemplo en tarjetas de vidrio sobre el arte
  function lecturas(){
    var r = AG.robot("AS01"); if (!r) return "";
    var items = [
      { k: "suelo", t: "Humedad del suelo", v: AG.fmt(r.ahora.suelo, 0), u: "%", p: r.ahora.suelo, c: "#d3ea6a" },
      { k: "temp", t: "Temperatura", v: AG.fmt(r.ahora.temp, 1), u: "°C", p: r.ahora.temp / 40 * 100, c: "#d3ea6a" },
      { k: "hum", t: "Humedad del aire", v: AG.fmt(r.ahora.hum, 0), u: "%", p: r.ahora.hum, c: "#5b7f95" }
    ];
    return '<div class="ac-lect" aria-hidden="true"><div class="ac-lect-g">' + items.map(function(it){
      return '<div class="ac-lc"><span class="ac-lc-t">' + it.t + '</span><b>' + it.v + "<small>" + it.u + '</small></b><span class="ac-lc-b"><i style="width:' + Math.round(Math.max(4, Math.min(100, it.p))) + "%;background:" + it.c + '"></i></span></div>';
    }).join("") + '</div><span class="ac-lc-pie">' + h(r.id) + " · " + h(r.lugar.split(",")[0]) + "</span></div>";
  }
  var HOJA = '<svg class="ac-hoja" viewBox="0 0 24 24" fill="none" stroke="#d3ea6a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>';

  function clave(id, etiqueta, auto){
    return '<div class="campo"><label for="ac-' + id + '">' + etiqueta + '</label><div class="ac-clave"><input class="input" id="ac-' + id + '" name="clave" type="password" autocomplete="' + auto + '" aria-describedby="ac-err-' + id + '"><button type="button" class="ac-ver" data-ver="ac-' + id + '" aria-label="Mostrar contraseña">Mostrar</button></div><span class="ac-mayus" data-mayus hidden>Bloq Mayús está activado</span><span class="ac-err" id="ac-err-' + id + '" data-err="clave" role="alert"></span></div>';
  }
  function campo(id, name, etiqueta, tipo, extra){
    return '<div class="campo"><label for="ac-' + id + '">' + etiqueta + '</label><input class="input" id="ac-' + id + '" name="' + name + '" type="' + (tipo || "text") + '" aria-describedby="ac-err-' + id + '"' + (extra || "") + '><span class="ac-err" id="ac-err-' + id + '" data-err="' + name + '" role="alert"></span></div>';
  }

  AG.registrar("acceso", {
    titulo: "Entrar", tag: "Cuenta", menu: false,
    render: function(el, params){
      document.body.classList.add("sin-menu");
      var timers = [];
      var raiz = AG.el('<div class="v-acceso">' +
        '<aside class="ac-arte"><a class="ac-logo" href="#/inicio">' + HOJA + 'Agrótico<span>Smart</span></a>' +
        '<div class="ac-frase"><p class="tag">Para fincas de altura</p><h2 class="serif">Tu finca, <em>leída</em> de cerca.</h2><p>Once sensores, el clima de la semana y un asistente que entiende tu cultivo.</p></div>' + lecturas() +
        arte() + '<div class="ac-pie-arte"><p class="ac-dato" aria-hidden="true"><i class="ac-vivo"></i><span class="tag">Ahora</span><span class="ac-dato-txt" data-dato></span></p><p class="tag ac-coord">9°48′ N · 83°51′ O · 1.390 m</p></div></aside>' +
        '<section class="ac-lado"><a class="ac-volver" href="index.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Volver a la landing</a><div class="ac-caja">' +
        '<div class="ac-tabs" role="tablist" data-on="entrar"><button type="button" role="tab" data-tab="entrar" class="on" aria-selected="true">Entrar</button><button type="button" role="tab" data-tab="registro" aria-selected="false">Crear cuenta</button><i class="ac-ind"></i></div>' +
        // Entrar
        '<form class="ac-form" data-form="entrar" novalidate><div class="ac-tit"><h1 class="serif">Qué bueno <em>verte</em></h1><p>Entrá para ver cómo amanecieron tus parcelas.</p></div>' +
        campo("correo", "correo", "Correo", "email", ' autocomplete="email" placeholder="tu@correo.com"') +
        clave("clave", "Contraseña", "current-password") +
        '<div class="ac-fila"><label class="ac-check"><input type="checkbox" name="recordar"><span></span>Recordarme</label><button type="button" class="ac-link" data-olvide>¿Olvidaste tu contraseña?</button></div>' +
        '<div class="ac-msg" data-msg-olvide hidden></div>' +
        '<button type="submit" class="btn prim ac-enviar"><span>Entrar al panel</span></button>' +
        '<p class="ac-cambio">¿Todavía no tenés cuenta? <button type="button" class="ac-link" data-ir-tab="registro">Creá una</button></p></form>' +
        // Registro
        '<form class="ac-form" data-form="registro" novalidate hidden><div class="ac-tit"><h1 class="serif">Sembrá tu <em>cuenta</em></h1><p>En dos minutos vinculás tu primer robot.</p></div>' +
        '<div class="ac-dos">' + campo("nombre", "nombre", "Nombre", "text", ' autocomplete="name"') + campo("finca", "finca", "Finca", "text", ' placeholder="El Mirador"') + "</div>" +
        campo("rcorreo", "correo", "Correo", "email", ' autocomplete="email" placeholder="tu@correo.com"') +
        clave("rclave", "Contraseña", "new-password") +
        '<div class="ac-fuerza" data-fuerza><div class="ac-medidor"><i></i><i></i><i></i><i></i></div><span data-fuerza-txt>Mínimo 8 caracteres, con números o símbolos.</span></div>' +
        '<label class="ac-check ac-terminos"><input type="checkbox" name="terminos" aria-describedby="ac-err-terminos"><span></span>Acepto los términos de uso y el aviso de privacidad.</label><span class="ac-err" id="ac-err-terminos" data-err="terminos" role="alert"></span>' +
        '<button type="submit" class="btn prim ac-enviar"><span>Crear cuenta</span></button>' +
        '<p class="ac-cambio">¿Ya tenés cuenta? <button type="button" class="ac-link" data-ir-tab="entrar">Entrá</button></p></form>' +
        '<p class="ac-pie">Datos de ejemplo. Las contraseñas no se guardan en ningún lado.</p>' +
        "</div></section></div>");
      el.appendChild(raiz);
      var $ = function(s){ return raiz.querySelector(s); };
      var fE = $('[data-form="entrar"]'), fR = $('[data-form="registro"]');
      if (recordado){ fE.elements.correo.value = recordado; fE.elements.recordar.checked = true; }

      function pestana(id){
        var tabs = $(".ac-tabs"); tabs.dataset.on = id;
        [].forEach.call(tabs.querySelectorAll("[data-tab]"), function(b){ var on = b.dataset.tab === id; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
        fE.hidden = id !== "entrar"; fR.hidden = id !== "registro";
        document.title = (id === "entrar" ? "Entrar" : "Crear cuenta") + " · Agrótico Smart";
      }
      $(".ac-tabs").addEventListener("click", function(e){ var b = e.target.closest("[data-tab]"); if (b) pestana(b.dataset.tab); });
      if (params[0] === "registro") pestana("registro");

      raiz.addEventListener("click", function(e){
        var v = e.target.closest("[data-ver]");
        if (v){
          var inp = raiz.querySelector("#" + v.dataset.ver), ver = inp.type === "password";
          inp.type = ver ? "text" : "password"; v.textContent = ver ? "Ocultar" : "Mostrar";
          v.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
          return;
        }
        var t = e.target.closest("[data-ir-tab]");
        if (t) pestana(t.dataset.irTab);
      });

      function error(form, nombre, msg){
        var s = form.querySelector('[data-err="' + nombre + '"]'), inp = form.querySelector('[name="' + nombre + '"]');
        if (s) s.textContent = msg || "";
        if (inp){ inp.classList.toggle("mal", !!msg); if (msg) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid"); }
        return !msg;
      }
      [fE, fR].forEach(function(f){
        f.addEventListener("input", function(e){ if (e.target.name) error(f, e.target.name, ""); });
        f.addEventListener("change", function(e){ if (e.target.type === "checkbox") error(f, e.target.name, ""); });
      });

      function cargando(form, txt){
        var b = form.querySelector(".ac-enviar"); b.disabled = true; b.classList.add("carga"); b.querySelector("span").textContent = txt;
      }
      function primerError(form){ var m = form.querySelector(".mal"); if (m) m.focus(); }

      // ¿Olvidaste tu contraseña?
      $("[data-olvide]").addEventListener("click", function(){
        var c = fE.elements.correo.value.trim(), m = $("[data-msg-olvide]");
        m.hidden = false; m.classList.remove("anima"); void m.offsetWidth; m.classList.add("anima");
        if (CORREO_RE.test(c)){
          m.className = "ac-msg ok anima";
          m.textContent = "Listo. Si " + c + " tiene una cuenta, te llega un enlace para crear una contraseña nueva. Revisá también la carpeta de correo no deseado.";
        } else {
          m.className = "ac-msg anima";
          m.textContent = "Escribí tu correo arriba y te mandamos un enlace para restablecer la contraseña.";
          error(fE, "correo", c ? "Revisá el correo, parece que le falta algo." : "");
          fE.elements.correo.focus();
        }
      });

      fE.addEventListener("submit", function(e){
        e.preventDefault();
        if (fE.querySelector(".carga")) return;
        var c = fE.elements.correo.value.trim(), k = fE.elements.clave.value, ok = true;
        ok = error(fE, "correo", !c ? "Escribí tu correo." : CORREO_RE.test(c) ? "" : "Revisá el correo, parece que le falta algo.") && ok;
        ok = error(fE, "clave", k ? "" : "Escribí tu contraseña.") && ok;
        if (!ok) return primerError(fE);
        recordado = fE.elements.recordar.checked ? c : "";
        fE.elements.clave.value = "";
        cargando(fE, "Entrando…");
        timers.push(setTimeout(function(){
          AG.toast("Bienvenido de vuelta, " + AG.usuario.nombre);
          AG.ir("inicio");
        }, 650));
      });

      // Registro
      function medir(){
        var p = fR.elements.clave.value, n = fuerza(p), caja = $("[data-fuerza]");
        caja.className = "ac-fuerza n" + n;
        $("[data-fuerza-txt]").textContent = n ? "Contraseña " + NOMBRE_FUERZA[n] + (p.length < 8 ? " · faltan " + (8 - p.length) + " caracteres" : "") : "Mínimo 8 caracteres, con números o símbolos.";
      }
      fR.elements.clave.addEventListener("input", medir);
      fR.addEventListener("submit", function(e){
        e.preventDefault();
        if (fR.querySelector(".carga")) return;
        var v = { nombre: fR.elements.nombre.value.trim(), finca: fR.elements.finca.value.trim(), correo: fR.elements.correo.value.trim() }, k = fR.elements.clave.value, ok = true;
        ok = error(fR, "nombre", v.nombre ? "" : "Escribí tu nombre.") && ok;
        ok = error(fR, "finca", v.finca ? "" : "Poné el nombre de tu finca.") && ok;
        ok = error(fR, "correo", !v.correo ? "Escribí tu correo." : CORREO_RE.test(v.correo) ? "" : "Revisá el correo, parece que le falta algo.") && ok;
        ok = error(fR, "clave", !k ? "Creá una contraseña." : k.length < 8 ? "Necesita al menos 8 caracteres." : fuerza(k) < 2 ? "Es muy débil. Agregá números, símbolos o mayúsculas." : "") && ok;
        ok = error(fR, "terminos", fR.elements.terminos.checked ? "" : "Para crear la cuenta tenés que aceptar los términos.") && ok;
        if (!ok) return primerError(fR);
        var u = AG.usuario;
        u.nombre = v.nombre; u.finca = v.finca; u.correo = v.correo;
        var p = v.nombre.split(/\s+/), f = v.finca.split(/\s+/);
        u.iniciales = ((p[1] ? p[0][0] + p[1][0] : p[0][0] + f[f.length - 1][0]) || "AG").toUpperCase();
        var fn = document.getElementById("fincaNom"); if (fn) fn.textContent = u.finca;
        fR.elements.clave.value = ""; medir();
        cargando(fR, "Creando cuenta…");
        timers.push(setTimeout(function(){
          AG.toast("Cuenta creada. Bienvenido, " + u.nombre);
          AG.ir("inicio");
        }, 750));
      });

      // Bloq Mayús en los campos de contraseña
      function mayus(e){
        var inp = e.target; if (inp.type !== "password" && !inp.closest(".ac-clave")) return;
        var aviso = inp.closest(".campo").querySelector("[data-mayus]");
        if (aviso && e.getModifierState) aviso.hidden = !e.getModifierState("CapsLock");
      }
      [].forEach.call(raiz.querySelectorAll(".ac-clave .input"), function(inp){
        inp.addEventListener("keydown", mayus); inp.addEventListener("keyup", mayus);
        inp.addEventListener("blur", function(){ var a = inp.closest(".campo").querySelector("[data-mayus]"); if (a) a.hidden = true; });
      });

      // Datos de ejemplo que rotan en el arte y encienden su robot en el mapa
      var datos = datosRotan(), iDato = 0, linea = $("[data-dato]");
      var quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      function mostrarDato(){
        var d = datos[iDato % datos.length]; if (!d) return;
        linea.textContent = d.txt;
        [].forEach.call(raiz.querySelectorAll(".ac-pt"), function(g){ g.classList.toggle("on", g.dataset.pt === d.id); });
      }
      function rotar(){
        iDato++;
        if (quieto){ mostrarDato(); return; }
        linea.classList.add("sale");
        timers.push(setTimeout(function(){ mostrarDato(); linea.classList.remove("sale"); linea.classList.add("entra"); void linea.offsetWidth; linea.classList.remove("entra"); }, 280));
      }
      mostrarDato();
      AG.cada(rotar, 3200);

      return function(){
        document.body.classList.remove("sin-menu");
        timers.forEach(clearTimeout);
      };
    }
  });
})();
