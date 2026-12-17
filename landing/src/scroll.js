// Scroll de la landing: el scroll es el normal del navegador. Solo la primera pantalla (el hero) responde al scroll.
// El scroll queda quieto mientras corre la intro del vuelo y se suelta cuando la cámara se posa.
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);
  var gsap = window.gsap, ST = window.ScrollTrigger;

  // bloqueo durante la intro: se suelta al llegar, si el 3D falla o a los 14 segundos
  var locked = false;
  function lock() { locked = true; root.classList.add("bloq"); }
  function unlock() { if (!locked) return; locked = false; root.classList.remove("bloq"); if (ST) ST.refresh(); }
  if (root.classList.contains("prep")) {
    lock();
    // los 14 segundos de respaldo cuentan desde que se va la pantalla de carga
    var reloj = null;
    function revisa() {
      if (root.classList.contains("llego") || !root.classList.contains("prep")) { unlock(); mo.disconnect(); return; }
      if (!reloj && !root.classList.contains("cargando")) reloj = setTimeout(function () { unlock(); mo.disconnect(); }, 14000);
    }
    var mo = new MutationObserver(revisa);
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    revisa();
  }

  // palabras del manifiesto para que se enciendan con el scroll
  var manif = document.getElementById("manif");
  if (manif) {
    var parts = [];
    manif.childNodes.forEach(function (n) {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(function (w) { parts.push(/^\s+$/.test(w) || !w ? document.createTextNode(w) : mk(w)); });
      else { var s = mk(""); s.appendChild(n.cloneNode(true)); parts.push(s); }
    });
    manif.textContent = "";
    parts.forEach(function (p) { manif.appendChild(p); });
  }
  function mk(t) { var s = document.createElement("span"); s.textContent = t; return s; }

  // cuando termina la entrada de cada pieza se le quita la animación, para que el scroll la pueda mover
  document.querySelectorAll(".entra").forEach(function (el) { el.addEventListener("animationend", function () { el.classList.remove("entra", "d1", "d2", "d3", "d4"); }); });
  if (!gsap || !ST) { root.classList.remove("gs"); return; }
  root.classList.add("gs");
  gsap.registerPlugin(ST);
  var frame = document.getElementById("frame");
  window.HERO_T = 0;
  if (reduce) { gsap.set(frame, { "--k": 1 }); return; }

  // hero: primero se abren los bordes, después el texto se retira y el título se va detrás de las lomas
  var fuera = ["#pie", "#navtop", "#bajar"];
  var tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: "#hero", start: "top top", end: "bottom bottom", scrub: 0.6,
      onUpdate: function (self) { var p = self.progress; window.HERO_T = Math.min(1, Math.max(0, (p - 0.5) / 0.38)); }
    }
  });
  tl.to(frame, { "--k": 1, duration: 0.45, ease: "power2.inOut" }, 0)
    .to(fuera, { autoAlpha: 0, y: -28, duration: 0.3, stagger: 0.02 }, 0.5)
    .to("#titulo", { autoAlpha: 0, duration: 0.35 }, 0.5)
    .to({}, { duration: 0.15 });

  // nav fija: aparece cuando el hero se va
  ST.create({ trigger: "#contenido", start: "top 70%", onEnter: function () { document.getElementById("fija").classList.add("ver"); }, onLeaveBack: function () { document.getElementById("fija").classList.remove("ver"); } });

  // entradas suaves de cada bloque
  gsap.utils.toArray("[data-r]").forEach(function (el) {
    gsap.from(el, { y: 14, autoAlpha: 0, duration: 0.7, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 88%" } });
  });
  if (manif) {
    gsap.to(manif.querySelectorAll("span"), { opacity: 1, stagger: 0.05, ease: "none", scrollTrigger: { trigger: manif, start: "top 78%", end: "bottom 45%", scrub: 0.5 } });
  }
  // cifras que cuentan al entrar
  gsap.utils.toArray("[data-n]").forEach(function (el) {
    var fin = +el.getAttribute("data-n"), o = { v: 0 };
    el.textContent = "0";
    gsap.to(o, { v: fin, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 90%" }, onUpdate: function () { el.textContent = Math.round(o.v); } });
  });
  // barras de lluvia y anillo de humedad se llenan al aparecer
  ["#barrasLl", "#anillo"].forEach(function (sel) {
    var el = document.querySelector(sel);
    if (el) ST.create({ trigger: el, start: "top 85%", once: true, onEnter: function () { el.classList.add("ver"); } });
  });
  addEventListener("load", function () { ST.refresh(); });
})();
