// Pasto en vivo: miles de hojas dibujadas una por una encima del primer plano de la foto.
// Cada hoja toma su color de la foto donde nace, se mece con ráfagas de viento y se aparta del cursor.
window.makeGrass = function (opt) {
  var cv = opt.canvas, img = opt.img, dat = opt.dat;
  var gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true }) || cv.getContext("experimental-webgl");
  if (!gl) return null;
  // muestras de color y de máscara a baja resolución
  var SW = 640, SH = 360;
  function px(im) { var c = document.createElement("canvas"); c.width = SW; c.height = SH; var g = c.getContext("2d"); g.drawImage(im, 0, 0, SW, SH); return g.getImageData(0, 0, SW, SH).data; }
  var P = px(img), M = px(dat);
  function at(a, u, v) { var x = Math.max(0, Math.min(SW - 1, Math.round(u * (SW - 1)))), y = Math.max(0, Math.min(SH - 1, Math.round(v * (SH - 1)))), i = (y * SW + x) * 4; return [a[i] / 255, a[i + 1] / 255, a[i + 2] / 255]; }
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var blades = [], N = opt.count || 9000, tries = 0;
  while (blades.length < N && tries < N * 30) {
    tries++;
    var u = rnd() * 1.04 - 0.02, v = 0.56 + Math.pow(rnd(), 0.55) * 0.5;
    var m = at(M, u, Math.min(v, 1)), fg = m[1], dep = m[0];
    if (fg < 0.45 || rnd() > fg) continue;
    var c = at(P, u, Math.min(v - 0.004, 1));
    if (c[0] > c[1] * 0.95 && rnd() < 0.85) continue; // tierra del camino: casi sin pasto
    var k = Math.max(0, Math.min(1, (v - 0.6) / 0.42));
    var h = (0.012 + 0.095 * k * k) * (0.55 + rnd() * 0.9);
    var dry = rnd() < 0.08;
    if (dry) { var q = 0.3 + rnd() * 0.25; c = [c[0] * (1 - q) + 0.6 * q, c[1] * (1 - q) + 0.56 * q, c[2] * (1 - q) + 0.36 * q]; }
    blades.push({ u: u, v: v, h: h * (dry ? 1.15 : 1), w: h * (0.028 + rnd() * 0.03), lean: (rnd() - 0.5) * 1.1, ph: rnd() * 6.28, c: c, d: dep, tone: rnd() });
  }
  blades.sort(function (a, b) { return a.v - b.v; });
  // cada hoja: 4 tramos que se afinan hacia la punta (7 triángulos)
  var SEG = 4, per = (SEG - 1) * 6 + 3, F = 12, buf = new Float32Array(blades.length * per * F), o = 0;
  function vert(b, t, side) {
    buf[o++] = b.u; buf[o++] = b.v; buf[o++] = t; buf[o++] = side;
    buf[o++] = b.h; buf[o++] = b.w; buf[o++] = b.lean; buf[o++] = b.ph;
    buf[o++] = b.c[0]; buf[o++] = b.c[1]; buf[o++] = b.c[2]; buf[o++] = b.tone;
  }
  blades.forEach(function (b) {
    for (var s = 0; s < SEG - 1; s++) {
      var t0 = s / SEG, t1 = (s + 1) / SEG;
      vert(b, t0, -1); vert(b, t0, 1); vert(b, t1, -1);
      vert(b, t0, 1); vert(b, t1, 1); vert(b, t1, -1);
    }
    var tl = (SEG - 1) / SEG; vert(b, tl, -1); vert(b, tl, 1); vert(b, 1, 0);
  });
  var VS = [
    "attribute vec4 a0,a1,a2;uniform float uTime,uCA,uIA,uZoom,uP;uniform vec2 uMouse,uPtr;varying vec3 vC;varying float vT,vS,vA,vY;",
    "float wn(float x){return sin(x)*.6+sin(x*2.13+1.7)*.3+sin(x*4.7+.3)*.1;}",
    "vec2 toClip(vec2 s){s.y=1.-s.y;s-=.5;s*=uZoom;if(uCA>uIA)s.y/=uIA/uCA;else s.x/=uCA/uIA;return s*2.;}",
    "void main(){",
    " vec2 base=a0.xy;float t=a0.z,side=a0.w,h=a1.x,w=a1.y,lean=a1.z,ph=a1.w;",
    " base.y+=uP*.45;",
    " vec2 drift=vec2(sin(uTime*.13),cos(uTime*.09))*.35;vec2 m=uMouse+drift*(1.-length(uMouse)*.6);",
    " vec2 sb=base-m*(.95-.22)*vec2(.04,.022);",
    " vec2 cb=toClip(sb);",
    " float gust=wn(base.x*3.1-uTime*.75)*.5+.5;gust=smoothstep(.25,.95,gust);",
    " float sway=sin(uTime*2.2+ph+base.x*14.)*(.10+.25*gust)+gust*.55+lean;",
    " vec2 dp=cb-uPtr;dp.x*=uCA;float pd=length(dp);float push=(1.-smoothstep(0.,.55,pd))*step(-1.5,uPtr.x);",
    " sway+=sign(dp.x)*push*1.1;float fl=1.-push*.35;",
    " float bend=sway*pow(t,1.6);",
    " vec2 tip=vec2(bend*h*.55,-h*t*fl*(1.-.25*abs(bend)));",
    " vec2 p=sb+tip;p.x+=side*(1.-t)*w*(9./16.)*.5;",
    " gl_Position=vec4(toClip(p),0.,1.);",
    " vC=a2.rgb;vT=t;vS=side;vA=(1.-smoothstep(.05,.7,uP))*smoothstep(-.02,.0,1.-base.y+.06);vY=1.-(gl_Position.y*.5+.5);",
    " vC*=mix(.8,1.2,a2.a);",
    "}"].join("\n");
  var FS = [
    "precision mediump float;varying vec3 vC;varying float vT,vS,vA,vY;",
    "void main(){",
    " vec3 c=vC*mix(.6,1.,smoothstep(0.,.55,vT));",
    " c=mix(c,c*vec3(1.12,1.14,.95)+vec3(.02,.025,0.),smoothstep(.45,1.,vT)*.65);",
    " c*=1.-abs(vS)*.12;",
    " c=mix(c,vec3(.039,.094,.02),.32*clamp(1.-(1.-vY)/.22,0.,1.));",
    " float a=vA;gl_FragColor=vec4(c*a,a);",
    "}"].join("\n");
  function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }
  var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
  ["a0", "a1", "a2"].forEach(function (n, i) { var l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, F * 4, i * 16); });
  var U = {}; ["uTime", "uCA", "uIA", "uZoom", "uP", "uMouse", "uPtr"].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
  gl.uniform1f(U.uIA, 16 / 9);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  var count = blades.length * per, ptr = [-9, -9], ptrT = [-9, -9];
  opt.frame.addEventListener("pointermove", function (e) { var r = cv.getBoundingClientRect(); ptrT = [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; if (ptr[0] < -2) ptr = ptrT.slice(); });
  opt.frame.addEventListener("pointerleave", function () { ptrT = [-9, -9]; ptr = [-9, -9]; });
  return {
    count: blades.length,
    draw: function (t, mouse, zoom, p) {
      if (ptrT[0] > -2) { ptr[0] += (ptrT[0] - ptr[0]) * .15; ptr[1] += (ptrT[1] - ptr[1]) * .15; }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform1f(U.uTime, t); gl.uniform1f(U.uCA, cv.width / cv.height); gl.uniform1f(U.uZoom, zoom); gl.uniform1f(U.uP, p);
      gl.uniform2f(U.uMouse, mouse[0], mouse[1]); gl.uniform2f(U.uPtr, ptr[0], ptr[1]);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, count);
    }
  };
};
