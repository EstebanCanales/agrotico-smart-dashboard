// Paisaje en 3D a partir del vuelo renderizado en Blender: cada cuadro trae su foto y un mapa con
// la distancia (R), el primer plano (G) y el cielo (B). El shader mueve cada punto según su distancia,
// mece el pasto cercano y pone el título detrás de las lomas. Si algo falla, queda la foto por capas.
(function () {
  var F = window.FLY;
  function avisa() { try { window.dispatchEvent(new Event("hero-listo")); } catch (e) {} }
  if (!F || !F.intro || !F.intro.length) { avisa(); return; }
  var NI = F.intro.length, INTRO = F.dur || 5.2;
  try { var tc = document.createElement("canvas"); if (tc.getContext("webgl") || tc.getContext("experimental-webgl")) document.documentElement.classList.add("prep"); } catch (e) {}
  var frame = document.getElementById("frame");
  var c0 = document.getElementById("gl0"), c1 = document.getElementById("gl1");
  var h1 = document.querySelector(".titulo h1"), casa = document.getElementById("casa");
  function fail(m) { document.documentElement.classList.remove("vivo", "intro", "prep"); if (m) console.warn("3D:", m); avisa(); }
  function fase(t, v) { try { window.__carga && window.__carga.fase(t, v); } catch (e) {} }

  var VS = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH","precision highp float;","#else","precision mediump float;","#endif",
    "uniform sampler2D uA,uB,uDA,uDB,uT,uMA,uMB;uniform float uHasM;uniform float uZoom;uniform float uTA;uniform vec2 uTx;uniform vec2 uSw;uniform float uFade,uW,uMix,uLayer,uTime,uIntro,uCA,uIA,uP;uniform vec2 uMouse,uRes;varying vec2 v;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}",
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}",
    "vec4 D(vec2 u){return mix(texture2D(uDA,u),texture2D(uDB,u),uMix);}",
    "vec3 Mk(vec2 u){return mix(texture2D(uMA,u).rgb,texture2D(uMB,u).rgb,uMix)*uHasM*uIntro;}",
    "vec3 C0(vec2 u){return mix(texture2D(uA,u).rgb,texture2D(uB,u).rgb,uMix);}",
    "vec3 C(vec2 u){vec3 c=C0(u);vec3 b=(C0(u+vec2(uTx.x,0.))+C0(u-vec2(uTx.x,0.))+C0(u+vec2(0.,uTx.y))+C0(u-vec2(0.,uTx.y)))*.25;return max(c+(c-b)*.45,0.);}",
    "void main(){",
    " vec2 uv=v-.5; if(uCA>uIA) uv.y*=uIA/uCA; else uv.x*=uCA/uIA;",
    " uv/=uZoom; uv+=.5; uv.y=1.-uv.y;",
    " vec2 drift=vec2(sin(uTime*.13),cos(uTime*.09))*.35; vec2 m=uMouse+drift*(1.-length(uMouse)*.6);",
    " vec2 amt=vec2(.026,.014)*uIntro; vec2 q=uv;",
    " for(int i=0;i<5;i++){float di=D(q).r; q=uv+m*(di-.22)*amt;}",
    " uv=q; vec4 d4=D(uv); float d=d4.r; float ground=step(.02,d);",
    " float near=smoothstep(.45,.9,d)*uIntro; vec2 wp=vec2(uv.x*2.2-uTime*.22,uv.y*3.5+uTime*.03);",
    " float gust=fbm(wp); float wave=smoothstep(.45,.8,gust); float sway=sin(uv.y*160.+uv.x*30.+uTime*2.6+gust*6.);",
    " uv.x+=near*(wave*.004+sway*.0007*(.4+wave)); uv.y+=near*wave*.0012;",
    " vec3 mk=Mk(uv);",
    // copas: se mecen y las hojas brillan con el viento
    " float tg=fbm(vec2(uv.x*1.7-uTime*.32,uv.y*2.))*1.4-.2;",
    " vec2 off=vec2(sin(uTime*1.25+uv.x*23.+uv.y*7.)*.55+tg*.9,sin(uTime*1.9+uv.y*41.)*.3)*mix(.0018,.0075,d)*(1.-.6*uW);",
    " vec2 uvL=uv-off; float lf=mk.r*Mk(uvL).r;",
    " vec3 col=C(uv); col=mix(col,C(uvL),lf);",
    " float fl=n(vec2(uv.x*520.,uv.y*300.)+uTime*vec2(2.6,1.3))*.6+n(vec2(uv.x*180.,uv.y*110.)-uTime*vec2(1.1,.7))*.4;",
    " col*=1.+(fl-.5)*.38*mk.r*(.5+tg);",
    // cafetal: hojas que tiemblan
    " col*=1.+(n(vec2(uv.x*400.,uv.y*260.)+uTime*vec2(1.8,.9))-.5)*.3*mk.b;",
    // pasto de todas las lomas: olas de viento que lo aclaran al pasar
    " float zf=1./(.18+d*1.2);",
    " float wv=fbm(vec2(uv.x*3.2*zf*.35-uTime*.75,uv.y*9.*zf*.35+uTime*.08));",
    " float rip=sin((uv.x*40.+uv.y*12.)*zf*.5-uTime*2.4+wv*7.)*.5+.5;",
    " float sheen=smoothstep(.42,.78,wv)*(.55+.45*rip);",
    " float gm=smoothstep(.1,.55,mk.g);",
    " col*=1.+(sheen-.4)*.12*gm;",
    " col=mix(col,col*vec3(1.26,1.28,1.06)+vec3(.04,.045,.01),sheen*gm);",
    " col*=1.-(1.-sheen)*gm*.12;",
    " float gnd=ground*(1.-smoothstep(.35,.85,d4.b))*smoothstep(.12,.55,d)*uIntro;",
    " float st=n(vec2(uv.x*1500.+sin(uv.y*90.+uTime*.8)*near*2.,uv.y*240.))*.6+n(vec2(uv.x*620.,uv.y*120.))*.4;",
    " col*=1.+(st-.5)*.16*gnd;",
    " col=mix(col,col*vec3(1.1,1.12,1.)+vec3(.03,.035,.01),near*wave*.5);",
    " vec2 cp=vec2(uv.x*1.6-uTime*.018,uv.y*4./(.35+d)); float cl=smoothstep(.5,.68,fbm(cp+3.7));",
    " col*=1.-cl*ground*smoothstep(.08,.35,d)*.2*uIntro*vec3(1.,.92,.78);",
    " float skyM=smoothstep(.35,.85,d4.b); float sw=exp(-pow((d-uSw.x)/.06,2.))*uSw.y*ground*(1.-skyM)*smoothstep(.08,.2,d);",
    " col+=vec3(1.,.83,.52)*sw*.16; col*=1.+sw*.18;",
    " col=mix(vec3(.945,.929,.886),col,uFade);",
    " vec2 sp=vec2(v.x,1.-v.y)*uRes;",
    " vec2 sd=(sp-vec2(uRes.x,.18*uRes.y))/(vec2(.55,.7)*uRes); float sa=.1*clamp(1.-length(sd)/.7,0.,1.);",
    " col=1.-(1.-col)*(1.-vec3(1.,.925,.769)*sa);",
    " float ty=sp.y/uRes.y;",
    " vec2 rd=(sp-vec2(.5,.4)*uRes)/(vec2(1.2,.9)*uRes); col=mix(col,vec3(.047,.118,.031),.12*clamp((length(rd)-.62)/.38,0.,1.));",
    " col=mix(col,vec3(.039,.094,.02),.42*clamp(1.-(1.-ty)/.3,0.,1.));",
    " float sky=smoothstep(.35,.85,d4.b);",
    " vec4 t=texture2D(uT,vec2(v.x,1.-v.y)); col=mix(col,t.rgb/max(t.a,.001),t.a*sky*uIntro*uTA);",
    " float a=1.; if(uLayer>.5) a=smoothstep(.25,.75,d4.g)*uIntro;",
    " a=clamp(a,0.,1.); gl_FragColor=vec4(col*a,a);",
    "}"].join("\n");

  function setup(cv, layer) {
    var gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false }) || cv.getContext("experimental-webgl");
    if (!gl) throw new Error("WebGL no disponible");
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var lp = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ["uZoom", "uTA", "uTx", "uSw", "uFade", "uW", "uMA", "uMB", "uHasM", "uA", "uB", "uDA", "uDB", "uT", "uMix", "uLayer", "uTime", "uIntro", "uCA", "uIA", "uP", "uMouse", "uRes"].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    var tex = [];
    for (var i = 0; i < 7; i++) {
      var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      tex.push(t);
    }
    gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1); gl.uniform1i(U.uDA, 2); gl.uniform1i(U.uDB, 3); gl.uniform1i(U.uT, 4); gl.uniform1i(U.uMA, 5); gl.uniform1i(U.uMB, 6); gl.uniform1f(U.uHasM, F.masc0 ? 1 : 0);
    gl.uniform1f(U.uLayer, layer);
    gl.uniform1f(U.uIA, 16 / 9);
    return { gl: gl, U: U, tex: tex, cv: cv, slot: [-1, -1], ms: [-1, -1] };
  }
  function put(G, unit, img) {
    var gl = G.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, G.tex[unit]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  }

  function load(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error("imagen")); }; i.src = src; }); }

  var title = document.createElement("canvas"), words = [], tdpr = 1;
  function layoutTitle(dpr) {
    tdpr = dpr; words = [];
    var r = frame.getBoundingClientRect(); title.width = Math.round(r.width * dpr); title.height = Math.round(r.height * dpr);
    var walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT), node, g = title.getContext("2d");
    while ((node = walker.nextNode())) {
      var cs = getComputedStyle(node.parentNode), txt = node.textContent;
      var font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      g.font = font; try { g.letterSpacing = cs.letterSpacing; } catch (e) {}
      var re = /\S+/g, mm;
      while ((mm = re.exec(txt))) {
        var rg = document.createRange(); rg.setStart(node, mm.index); rg.setEnd(node, mm.index + mm[0].length);
        var rc = rg.getBoundingClientRect(), mt = g.measureText(mm[0]);
        var asc = mt.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.9;
        words.push({ w: mm[0], font: font, col: node.parentNode.tagName === "EM" ? "#b5512d" : "#17200f", x: rc.left - r.left, y: rc.top - r.top + asc, h: parseFloat(cs.fontSize), ls: cs.letterSpacing });
      }
    }
  }
  // p: avance de la subida (0 escondido, 1 en su sitio); cada palabra sale un poco después de la anterior
  function drawTitle(p) {
    var g = title.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, title.width, title.height); g.setTransform(tdpr, 0, 0, tdpr, 0, 0);
    for (var i = 0; i < words.length; i++) {
      var W = words[i], q = Math.min(1, Math.max(0, p * (1 + words.length * .16) - i * .16));
      q = 1 - Math.pow(1 - q, 3);
      if (q <= 0) continue;
      g.font = W.font; try { g.letterSpacing = W.ls; } catch (e) {} g.fillStyle = W.col; g.globalAlpha = Math.min(1, q * 1.6);
      g.fillText(W.w, W.x, W.y + (1 - q) * W.h * .9);
    }
    g.globalAlpha = 1;
  }

  var G0, G1, intro = [], winds = [], dat0 = null, masc0 = null;
  // bucle de viento renderizado en Blender: cuadros de la misma toma final, mezclados en un lienzo 2D
  var wc = null, wx = null, WN = F.wind ? F.wind.length : 0, WPER = 5.2;
  var root = document.documentElement, altv = document.getElementById("altv"), regla = document.getElementById("regla");
  var saltar = document.getElementById("saltar"), viento = document.getElementById("viento");
  function all(list) { return Promise.all(list.map(load)); }
  // Video: la intro y el bucle de viento a 24 cuadros por segundo. Si el navegador no lo deja, quedan los cuadros sueltos.
  function mkVideo(uri, loop) {
    return new Promise(function (ok, no) {
      var v = document.createElement("video"), done = false;
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = !!loop; v.preload = "auto";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
      var src = uri;
      try {
        var b = atob(uri.slice(uri.indexOf(",") + 1)), a = new Uint8Array(b.length);
        for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
        src = URL.createObjectURL(new Blob([a], { type: "video/mp4" }));
      } catch (e) {}
      function fin(f, x) { if (!done) { done = true; f(x); } }
      v.addEventListener("canplaythrough", function () { fin(ok, v); });
      v.addEventListener("error", function () { fin(no, new Error("video")); });
      setTimeout(function () { if (v.readyState >= 3) fin(ok, v); else fin(no, new Error("video lento")); }, 9000);
      v.src = src; v.load();
    });
  }
  function tryVideo() {
    if (!F.vIntro || !F.vWind) return Promise.reject(new Error("sin video"));
    return Promise.all([mkVideo(F.vIntro, false), mkVideo(F.vWind, true)]).then(function (V) {
      return V[0].play().then(function () { V[0].pause(); V[0].currentTime = 0; return V; });
    });
  }
  var VI = null, VW = null;
  fase("Preparando el vuelo", 90);
  Promise.all([document.fonts ? document.fonts.ready : Promise.resolve()]).then(function () {
    G0 = setup(c0, 0); G1 = setup(c1, 1);
    return tryVideo().then(function (V) { VI = V[0]; VW = V[1]; }, function () { VI = VW = null; });
  }).then(function () {
    fase("Bajando al valle", 95);
    var base = [load(F.datos0), F.masc0 ? load(F.masc0) : Promise.resolve(null)];
    // sin video: el vuelo completo y el primer cuadro del viento antes de arrancar, para que no se trabe
    if (!VI) base.push(all(F.intro), WN ? load(F.wind[0]) : Promise.resolve(null));
    return Promise.all(base);
  }).then(function (r) {
    dat0 = r[0]; masc0 = r[1];
    if (!VI) {
      intro = r[2]; if (r[3]) winds[0] = r[3];
      for (var w = 1; w < WN; w++) (function (k) { load(F.wind[k]).then(function (im) { winds[k] = im; }); })(w);
    }
    start();
  }).catch(function (e) { fail(e && e.message); });

  function start() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), t0 = performance.now();
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (VI) { INTRO = VI.duration || INTRO; }
    if (reduce) t0 -= INTRO * 1000;
    var vland = false;
    // el vuelo espera a que se vaya la pantalla de carga, para que se vea desde el primer cuadro
    var esperando = !reduce && !!document.getElementById("carga") && !window.__cargaFuera;
    function arranca() {
      if (!esperando) return; esperando = false; t0 = performance.now();
      if (VI && !vland) { try { VI.currentTime = 0; } catch (e) {} VI.play().catch(function () {}); }
    }
    if (esperando) { window.addEventListener("carga-fuera", arranca); setTimeout(arranca, 60000); }
    if (VI) {
      if (reduce) { vland = true; VI.currentTime = Math.max(0, INTRO - .05); VW.play().catch(function () {}); }
      else if (!esperando) VI.play().catch(function () {});
      VI.addEventListener("ended", function () { if (!vland) { vland = true; t0 = performance.now() - INTRO * 1000; VW.currentTime = 0; VW.play().catch(function () {}); } });
    }
    var mx = 0, my = 0, tx = 0, ty = 0;
    frame.addEventListener("pointermove", function (e) { var r = frame.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * 2; ty = ((e.clientY - r.top) / r.height - .5) * 2; });
    frame.addEventListener("pointerleave", function () { tx = 0; ty = 0; });
    if (saltar) saltar.addEventListener("click", function () {
      var now = performance.now();
      esperando = false;
      if (VI) { if (!vland) { vland = true; VI.pause(); VI.currentTime = Math.max(0, INTRO - .05); t0 = now - INTRO * 1000; VW.currentTime = 0; VW.play().catch(function () {}); } return; }
      if ((now - t0) / 1000 < INTRO) t0 = now - INTRO * 1000;
    });
    function resize() {
      [c0, c1].forEach(function (c) { c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr); });
      layoutTitle(dpr); tp = -1;
    }
    resize(); addEventListener("resize", resize);
    if (document.fonts) document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", resize);
    var shown = false, landedSet = false, tp = -1;
    var aves = document.getElementById("aves"), ag = aves && aves.getContext ? aves.getContext("2d") : null;
    function sizeAves() { if (aves) { aves.width = Math.round(aves.clientWidth * dpr); aves.height = Math.round(aves.clientHeight * dpr); } }
    sizeAves(); addEventListener("resize", sizeAves);
    // bandadas que cruzan el cielo de vez en cuando
    var flocks = [];
    function newFlock(t, k) {
      var n = 4 + (k % 3) * 2, b = [], dir = k % 2 ? -1 : 1;
      for (var i = 0; i < n; i++) b.push({ dx: -i * (.018 + Math.random() * .01) * dir, dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .012 + (Math.random() - .5) * .01, ph: Math.random() * 6.28, sp: 7 + Math.random() * 3, s: .8 + Math.random() * .4 });
      return { t0: t, y: .1 + Math.random() * .14, v: (.035 + Math.random() * .02) * dir, x0: dir > 0 ? -.08 : 1.08, sz: 5 + Math.random() * 3, b: b };
    }
    function drawBirds(t, landed) {
      if (!ag) return;
      ag.clearRect(0, 0, aves.width, aves.height);
      if (landed <= 0 || reduce) return;
      var k = Math.floor((t - INTRO - 1) / 13);
      if (t > INTRO + 1 && (!flocks.length || flocks[flocks.length - 1].k !== k)) { var f = newFlock(t, k); f.k = k; flocks.push(f); if (flocks.length > 2) flocks.shift(); }
      var W = aves.width, H = aves.height;
      ag.strokeStyle = "rgba(26,32,20,.78)"; ag.lineCap = "round"; ag.lineJoin = "round";
      flocks.forEach(function (F2) {
        var e = t - F2.t0;
        F2.b.forEach(function (B) {
          var x = (F2.x0 + F2.v * e + B.dx) * W, y = (F2.y + B.dy + Math.sin(e * .9 + B.ph) * .006) * H;
          if (x < -40 || x > W + 40) return;
          var s = F2.sz * B.s * dpr, fl = Math.sin(e * B.sp + B.ph);
          ag.lineWidth = Math.max(1, s * .22);
          ag.beginPath(); ag.moveTo(x - s, y - fl * s * .55); ag.quadraticCurveTo(x - s * .45, y - s * .15 - fl * s * .1, x, y + s * .12);
          ag.quadraticCurveTo(x + s * .45, y - s * .15 - fl * s * .1, x + s, y - fl * s * .55); ag.stroke();
        });
      });
    }
    function windReady() { if (!WN) return false; for (var k = 0; k < WN; k++) if (!winds[k]) return false; return true; }
    function windFrame(t) {
      var w = winds[0].naturalWidth || winds[0].width, h = winds[0].naturalHeight || winds[0].height;
      if (!wc) { wc = document.createElement("canvas"); wc.width = w; wc.height = h; wx = wc.getContext("2d"); }
      var x = (t / WPER) * WN % WN, i = Math.floor(x), j = (i + 1) % WN, f = x - i;
      f = f * f * (3 - 2 * f);
      wx.globalAlpha = 1; wx.drawImage(winds[i], 0, 0, w, h);
      wx.globalAlpha = f; wx.drawImage(winds[j], 0, 0, w, h);
      return wc;
    }
    function sm(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
    var visible = true;
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(frame);
    function loop(now) {
      try {
        if (!visible && landedSet) { requestAnimationFrame(loop); return; }
        if (esperando) t0 = now;
        var t = (now - t0) / 1000;
        if (VI && !vland) { t = Math.min(INTRO - .001, VI.currentTime); t0 = now - t * 1000; }
        var s = Math.min(1, t / INTRO);
        var fade = sm(0, .8, t), landed = sm(INTRO - .3, INTRO + 1.1, t);
        mx += (tx - mx) * .06; my += (ty - my) * .06;
        // después de llegar la toma se acerca y se aleja muy despacio, como si la cámara respirara
        var after = Math.max(0, t - INTRO), zoom = 1.035 + .012 * (.5 - .5 * Math.cos(Math.min(after, 60) * .16)) * sm(0, 2, after);
        // una franja de luz recorre el valle al llegar y vuelve a pasar cada 15 segundos, más suave
        var cyc = after < 3.4 ? after / 2.6 : ((after - 3.4) % 15) / 3.2, swp = .08 + cyc * 1.05, swi = after < 3.4 ? .95 : .5;
        if (cyc > 1.05) swi = 0;
        // el título sube desde detrás de las lomas
        var tq = Math.round(sm(INTRO - .4, INTRO + 1.9, t) * 120) / 120, tp2 = tq;
        if (tq !== tp) { drawTitle(tq); }
        var srcA, srcB = null, mix = 0, slotA, slotB = -1, wnd = 0;
        if (VI) {
          if (!vland) { srcA = VI; slotA = "v"; }
          else if (VW.readyState >= 2 && VW.currentTime > 0) { srcA = VW; slotA = "v"; wnd = 1; }
          else { srcA = VI; slotA = "v"; }
        } else if (s < 1) {
          var f = s * (NI - 1), i = Math.floor(f);
          srcA = intro[i]; slotA = i;
          if (i + 1 < NI) { srcB = intro[i + 1]; slotB = i + 1; mix = f - i; }
        } else if (windReady()) { srcA = windFrame(t - INTRO); slotA = "w"; wnd = 1; }
        else if (winds[0]) { srcA = winds[0]; slotA = "w0"; }
        else { srcA = intro[NI - 1]; slotA = NI - 1; }
        [G0, G1].forEach(function (G) {
          var gl = G.gl;
          if (slotA === "w" || slotA === "v" || G.slot[0] !== slotA) { put(G, 0, srcA); G.slot[0] = slotA; }
          if (srcB && G.slot[1] !== slotB) { put(G, 1, srcB); G.slot[1] = slotB; }
          if (!G.dat) { put(G, 2, dat0); put(G, 3, dat0); if (masc0) { put(G, 5, masc0); put(G, 6, masc0); } G.dat = true; }
          gl.viewport(0, 0, G.cv.width, G.cv.height);
          gl.uniform1f(G.U.uZoom, zoom); gl.uniform1f(G.U.uTA, 1 - (window.HERO_T || 0));
          var sw0 = srcA.videoWidth || srcA.naturalWidth || srcA.width || 1280, sh0 = srcA.videoHeight || srcA.naturalHeight || srcA.height || 720; gl.uniform2f(G.U.uTx, 1 / sw0, 1 / sh0); gl.uniform2f(G.U.uSw, swp, swi);
          if (tq !== tp || G.tp !== tp2) { put(G, 4, title); G.tp = tp2; }
          gl.uniform1f(G.U.uFade, fade); gl.uniform1f(G.U.uW, wnd); gl.uniform1f(G.U.uMix, srcB ? mix : 0); gl.uniform1f(G.U.uTime, t); gl.uniform1f(G.U.uIntro, landed); gl.uniform1f(G.U.uP, 0);
          gl.uniform1f(G.U.uCA, G.cv.width / G.cv.height); gl.uniform2f(G.U.uMouse, mx, -my); gl.uniform2f(G.U.uRes, G.cv.width, G.cv.height);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
        // altímetro: baja con la cámara y se posa en la altura de la casa
        if (altv) {
          var fi = s * (NI - 1) / Math.max(1, NI - 1), u = Math.pow(1 - fi, 3), alt = 1412 + 1480 * u * (.85 + .15 * u);
          var av = String(Math.round(alt)); altv.textContent = av.length > 3 ? av.slice(0, -3) + "." + av.slice(-3) : av;
          if (regla) regla.style.transform = "translateY(" + (-((alt - 1412) * .9) % 1000) + "px)";
        }
        if (viento && landed >= 1) viento.textContent = String(Math.round(11 + Math.sin(t * .7) * 2 + Math.sin(t * 1.9) * 1));
        tp = tq; drawBirds(t, landed);
        if (!shown) { shown = true; root.classList.add("vivo"); root.classList.add("intro"); }
        if (!landedSet && t >= INTRO - .2) { landedSet = true; root.classList.remove("intro"); root.classList.add("llego"); }
        requestAnimationFrame(loop);
      } catch (e) { fail(e.message); }
    }
    requestAnimationFrame(loop);
    [c0, c1].forEach(function (c) { c.addEventListener("webglcontextlost", function () { fail("contexto perdido"); }); });
  }
})();
