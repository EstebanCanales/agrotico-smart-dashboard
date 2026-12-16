# Render fotorrealista de colinas de pasto para el hero (Blender 4.0, Cycles, CPU).
# Uso: blender -b --python render_hills.py -- RES_X RES_Y SAMPLES OUT.png [FRAME]
import bpy, bmesh, math, random, sys
from mathutils import Vector, noise

argv = sys.argv[sys.argv.index("--") + 1:]
RX, RY, SAMPLES, OUT = int(argv[0]), int(argv[1]), int(argv[2]), argv[3]
FRAME = int(argv[4]) if len(argv) > 4 else 1
GRASS = float(argv[5]) if len(argv) > 5 else 1.0

random.seed(7)
SUN_EL, SUN_ROT = 12.5, 122.0
HOUSE = (-15.0, 47.0)
CROP = (20.0, 86.0, 138.0, 200.0)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def fbm(x, y, oct=5, s=1.0):
    return noise.fractal(Vector((x * s, y * s, 0.37)), 0.5, 2.0, oct, noise_basis="PERLIN_NEW")


def path_x(y):
    return 3.0 + 7.0 * math.sin(y * 0.045 - 0.4) + y * 0.12


_BR = []
def _branch_pts():
    if _BR:
        return _BR
    p0 = (path_x(7.0), 7.0)
    p1 = (-9.0, 10.0)
    p2 = (HOUSE[0] + 1.0, HOUSE[1] - 7.0)
    for i in range(61):
        t = i / 60
        a = (1 - t) ** 2; b = 2 * (1 - t) * t; c = t * t
        _BR.append((a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1], t))
    return _BR


def branch_mask(x, y):
    if y < 3 or y > 44 or x < HOUSE[0] - 6 or x > path_x(7.0) + 4:
        return 0.0
    best, bt = 1e9, 0.0
    for px_, py_, t in _branch_pts():
        d = (x - px_) ** 2 + (y - py_) ** 2
        if d < best:
            best, bt = d, t
    d = math.sqrt(best)
    w = 0.7 + 0.12 * math.sin(bt * 9.0)
    return max(0.0, min(1.0, (w + 0.4 - d) / 0.4)) * (0.85 + 0.15 * bt)


FAR_HOUSES = [(-62.0, 228.0, -12, (0.66, 0.62, 0.48, 1), (0.32, 0.08, 0.05, 1)),
              (-23.0, 253.0, 14, (0.42, 0.6, 0.55, 1), (0.36, 0.36, 0.36, 1)),
              (31.0, 287.0, -24, (0.7, 0.68, 0.62, 1), (0.3, 0.1, 0.06, 1))]
_TRACKS = []
def _tracks():
    if _TRACKS:
        return _TRACKS
    raw = [[(10.7, 118), (4, 140), (-12, 165), (-30, 190), (-48, 210), (-60, 222)],
           [(-30, 190), (-29, 212), (-25, 233), (-23, 247)],
           [(4, 140), (13, 172), (21, 208), (27, 245), (30, 281)]]
    for pts in raw:
        dense = []
        for i in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]
            for k in range(12):
                t = k / 12
                x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
                x += 2.2 * math.sin(y * 0.09 + x0) * math.sin(t * math.pi)
                dense.append((x, y))
        dense.append(pts[-1])
        _TRACKS.append(dense)
    return _TRACKS


def far_track(x, y):
    if y < 112 or y > 300 or x < -75 or x > 45:
        return 0.0
    best = 1e9
    for tr in _tracks():
        for i in range(len(tr) - 1):
            (ax, ay), (bx, by) = tr[i], tr[i + 1]
            dx, dy = bx - ax, by - ay
            t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
            d = (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2
            if d < best:
                best = d
    d = math.sqrt(best)
    m = max(0.0, min(1.0, (1.9 - d) / 1.1))
    for (hx, hy, *_r) in FAR_HOUSES:
        hd = math.hypot(x - hx, (y - hy) * 1.2)
        m = max(m, max(0.0, min(1.0, (8.5 - hd) / 3.0)) * 0.75)
    return m


def path_mask(x, y):
    return max(main_path(x, y), branch_mask(x, y))


def main_path(x, y):
    if y < 1 or y > 150:
        return 0.0
    d = abs(x - path_x(y))
    w = 0.55 + y * 0.003
    fade = min(1.0, (y - 1) / 3) * (1 - max(0.0, (y - 120) / 30))
    return max(0.0, min(1.0, (w + 0.5 - d) / 0.5)) * fade


def height_raw(x, y):
    # Colinas suaves cerca, capas de lomas en el medio y cordillera al fondo (y = adelante)
    near = 1.0 - min(1.0, max(0.0, (y - 5) / 60))
    broad = fbm(x + 13.1, y + 7.7, 3, 0.0045) * 15.0 * (1 - near * 0.85)
    rolling = broad + fbm(x + 51.3, y - 20.2, 4, 0.010) * 4.0 * (0.35 + 0.65 * (1 - near))
    swell = math.sin(y * 0.025 + math.sin(x * 0.01) * 1.8) * 4.0 * (1 - near)
    layers = max(0.0, min(1.0, (y - 60) / 200)) * (14 + 26 * (0.5 + 0.5 * math.sin(x * 0.006 + 1.1)) + 10 * fbm(x - 33.0, y + 12.0, 4, 0.006))
    rm = (noise.ridged_multi_fractal(Vector((x * 0.0028 + 3.1, y * 0.0028 + 1.7, 0.5)), 1.0, 2.1, 4, 1.0, 1.6, noise_basis="PERLIN_NEW") - 0.15) / 1.75
    lb = 0.55 + 0.45 * max(0.0, min(1.0, (250 - x) / 500))
    ridge = max(0.0, min(1.0, (y - 520) / 380)) * lb * (30 + 38 * max(rm, 0.0) ** 1.2 + 34 * (fbm(x + 7.0, y - 3.0, 3, 0.0025) + 0.5))
    fore = near * (1.0 + 1.3 * math.sin(x * 0.022 + 0.6) + 0.5 * fbm(x, y, 3, 0.06))
    valley = -6.0 * math.exp(-((x + 25) / 70) ** 2) * max(0.0, min(1.0, (y - 40) / 80)) * (1 - max(0.0, min(1.0, (y - 300) / 150)))
    # el campo cercano baja hacia una hondonada, para ver por encima las lomas del medio
    dip = -6.5 * min(1.0, max(0.0, (y - 4) / 40)) ** 1.4 * (1 - min(1.0, max(0.0, (y - 70) / 90)))
    # lomo natural que baja desde la izquierda y donde se asienta la casa
    sx = max(0.0, min(1.0, (4.0 - x) / 22.0))
    spur = 3.5 * math.exp(-((y - 46.0) / 15.0) ** 2) * sx * sx * (3 - 2 * sx) * (0.85 + 0.3 * fbm(x + 9.0, y, 3, 0.05))
    h = rolling + swell + layers + ridge + fore + valley + dip + spur
    return h - 0.12 * path_mask(x, y)


def height(x, y):
    h = height_raw(x, y)
    d = math.hypot((x - HOUSE[0]) / 1.0, (y - HOUSE[1]) / 1.0)
    if d < 13:
        k = max(0.0, min(1.0, (13 - d) / 6))
        k = k * k * (3 - 2 * k)
        h = h * (1 - k) + HOUSE_Z * k
    return h


def far_height(x, y):
    # fondo tranquilo: lomas lejanas bajas y redondeadas, sin volcán ni picos
    rise = max(0.0, min(1.0, (y - 1300) / 1800))
    soft = fbm(x + 41.0, y - 17.0, 4, 0.0006) + 0.5
    big = 0.5 + 0.5 * fbm(x + 300.0, y, 2, 0.0002)
    return rise * (120 + 320 * big * max(soft, 0.0) ** 1.5)


def grid(name, x0, x1, y0, y1, nx, ny, under=0.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = []
    for j in range(ny + 1):
        # mas filas cerca de la camara
        t = j / ny
        y = y0 + (y1 - y0) * (t ** 1.6)
        row = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx
            row.append(bm.verts.new((x, y, height(x, y) - (under if y < 145 and abs(x) < 82 else 0.0))))
        verts.append(row)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


# ---------- Materiales ----------
def ground_material():
    m = bpy.data.materials.new("Suelo")
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    bsdf = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")
    big = n.new("ShaderNodeTexNoise"); big.inputs["Scale"].default_value = 0.012; big.inputs["Detail"].default_value = 6
    mid = n.new("ShaderNodeTexNoise"); mid.inputs["Scale"].default_value = 0.18; mid.inputs["Detail"].default_value = 8
    fine = n.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 6.0; fine.inputs["Detail"].default_value = 10
    for t in (big, mid, fine):
        l.new(tc.outputs["Object"], t.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position = 0.3; e[0].color = (0.04, 0.06, 0.012, 1)
    e[1].position = 0.55; e[1].color = (0.12, 0.165, 0.028, 1)
    e3 = e.new(0.78); e3.color = (0.30, 0.31, 0.06, 1)
    mix = n.new("ShaderNodeMix"); mix.data_type = "FLOAT"
    l.new(big.outputs["Fac"], mix.inputs[2]); l.new(mid.outputs["Fac"], mix.inputs[3]); mix.inputs[0].default_value = 0.4
    l.new(mix.outputs[0], ramp.inputs["Fac"])
    ao = n.new("ShaderNodeAmbientOcclusion"); ao.inputs["Distance"].default_value = 10.0
    tone = n.new("ShaderNodeTexNoise"); tone.inputs["Scale"].default_value = 0.7; tone.inputs["Detail"].default_value = 3
    l.new(tc.outputs["Object"], tone.inputs["Vector"])
    tr0 = n.new("ShaderNodeValToRGB")
    t0 = tr0.color_ramp.elements
    t0[0].position = 0.3; t0[0].color = (0.62, 0.68, 0.58, 1)
    t0[1].position = 0.7; t0[1].color = (1.18, 1.12, 0.95, 1)
    l.new(tone.outputs["Fac"], tr0.inputs["Fac"])
    tmul = n.new("ShaderNodeMix"); tmul.data_type = "RGBA"; tmul.blend_type = "MULTIPLY"; tmul.inputs[0].default_value = 1.0
    l.new(ramp.outputs["Color"], tmul.inputs[6]); l.new(tr0.outputs["Color"], tmul.inputs[7])
    tuf = n.new("ShaderNodeTexVoronoi"); tuf.inputs["Scale"].default_value = 2.2; tuf.feature = "F1"
    l.new(tc.outputs["Object"], tuf.inputs["Vector"])
    tufr = n.new("ShaderNodeValToRGB")
    tufr.color_ramp.elements[0].position = 0.0; tufr.color_ramp.elements[0].color = (1.08, 1.08, 1.0, 1)
    tufr.color_ramp.elements[1].position = 0.6; tufr.color_ramp.elements[1].color = (0.7, 0.75, 0.68, 1)
    l.new(tuf.outputs["Distance"], tufr.inputs["Fac"])
    tmul2 = n.new("ShaderNodeMix"); tmul2.data_type = "RGBA"; tmul2.blend_type = "MULTIPLY"; tmul2.inputs[0].default_value = 1.0
    l.new(tmul.outputs[2], tmul2.inputs[6]); l.new(tufr.outputs["Color"], tmul2.inputs[7])
    pat = n.new("ShaderNodeTexNoise"); pat.inputs["Scale"].default_value = 0.03; pat.inputs["Detail"].default_value = 5; pat.inputs["Roughness"].default_value = 0.55
    l.new(tc.outputs["Object"], pat.inputs["Vector"])
    patr = n.new("ShaderNodeValToRGB")
    pq = patr.color_ramp.elements
    pq[0].position = 0.3; pq[0].color = (0.8, 0.95, 0.75, 1)
    pq[1].position = 0.55; pq[1].color = (1.05, 1.05, 0.85, 1)
    pq3 = pq.new(0.72); pq3.color = (1.35, 1.15, 0.62, 1)
    l.new(pat.outputs["Fac"], patr.inputs["Fac"])
    tmul3 = n.new("ShaderNodeMix"); tmul3.data_type = "RGBA"; tmul3.blend_type = "MULTIPLY"; tmul3.inputs[0].default_value = 1.0
    l.new(tmul2.outputs[2], tmul3.inputs[6]); l.new(patr.outputs["Color"], tmul3.inputs[7])
    tmul2 = tmul3
    l.new(tmul2.outputs[2], ao.inputs["Color"])
    aom = n.new("ShaderNodeMix"); aom.data_type = "RGBA"; aom.blend_type = "MULTIPLY"; aom.inputs[0].default_value = 0.55
    l.new(tmul2.outputs[2], aom.inputs[6])
    l.new(ao.outputs["AO"], aom.inputs[7])
    sep = n.new("ShaderNodeSeparateXYZ"); l.new(tc.outputs["Object"], sep.inputs[0])
    far = n.new("ShaderNodeMapRange"); far.inputs[1].default_value = 160; far.inputs[2].default_value = 420
    l.new(sep.outputs["Y"], far.inputs[0])
    fn = n.new("ShaderNodeTexNoise"); fn.inputs["Scale"].default_value = 0.018; fn.inputs["Detail"].default_value = 7; fn.inputs["Roughness"].default_value = 0.62
    l.new(tc.outputs["Object"], fn.inputs["Vector"])
    fr = n.new("ShaderNodeMapRange"); fr.inputs[1].default_value = 0.47; fr.inputs[2].default_value = 0.53
    l.new(fn.outputs["Fac"], fr.inputs[0])
    fm = n.new("ShaderNodeMath"); fm.operation = "MULTIPLY"
    l.new(far.outputs[0], fm.inputs[0]); l.new(fr.outputs[0], fm.inputs[1])
    tn = n.new("ShaderNodeTexNoise"); tn.inputs["Scale"].default_value = 0.15; tn.inputs["Detail"].default_value = 4
    l.new(tc.outputs["Object"], tn.inputs["Vector"])
    tr = n.new("ShaderNodeValToRGB")
    te = tr.color_ramp.elements
    te[0].position = 0.35; te[0].color = (0.008, 0.018, 0.006, 1)
    te[1].position = 0.65; te[1].color = (0.045, 0.075, 0.016, 1)
    l.new(tn.outputs["Fac"], tr.inputs["Fac"])
    fmix = n.new("ShaderNodeMix"); fmix.data_type = "RGBA"
    l.new(fm.outputs[0], fmix.inputs[0]); l.new(aom.outputs[2], fmix.inputs[6]); l.new(tr.outputs["Color"], fmix.inputs[7])
    att = n.new("ShaderNodeAttribute"); att.attribute_name = "camino"
    jn = n.new("ShaderNodeTexNoise"); jn.inputs["Scale"].default_value = 1.4; jn.inputs["Detail"].default_value = 6
    l.new(tc.outputs["Object"], jn.inputs["Vector"])
    pm = n.new("ShaderNodeMath"); pm.operation = "MULTIPLY_ADD"
    l.new(jn.outputs["Fac"], pm.inputs[0]); pm.inputs[1].default_value = 0.9
    l.new(att.outputs["Fac"], pm.inputs[2])
    pmr0 = n.new("ShaderNodeMapRange"); pmr0.inputs[1].default_value = 0.85; pmr0.inputs[2].default_value = 1.15
    l.new(pm.outputs[0], pmr0.inputs[0])
    # tierra entre las hileras del cafetal
    cx0 = n.new("ShaderNodeMapRange"); cx0.inputs[1].default_value = CROP[0] - 1; cx0.inputs[2].default_value = CROP[0] + 2
    cx1 = n.new("ShaderNodeMapRange"); cx1.inputs[1].default_value = CROP[1] + 1; cx1.inputs[2].default_value = CROP[1] - 2
    cy0 = n.new("ShaderNodeMapRange"); cy0.inputs[1].default_value = CROP[2] - 1; cy0.inputs[2].default_value = CROP[2] + 2
    cy1 = n.new("ShaderNodeMapRange"); cy1.inputs[1].default_value = CROP[3] + 1; cy1.inputs[2].default_value = CROP[3] - 2
    l.new(sep.outputs["X"], cx0.inputs[0]); l.new(sep.outputs["X"], cx1.inputs[0])
    l.new(sep.outputs["Y"], cy0.inputs[0]); l.new(sep.outputs["Y"], cy1.inputs[0])
    st = n.new("ShaderNodeMath"); st.operation = "MULTIPLY_ADD"; st.inputs[1].default_value = 2 * math.pi / 2.6; st.inputs[2].default_value = -(CROP[0] + 1.3) * 2 * math.pi / 2.6
    l.new(sep.outputs["X"], st.inputs[0])
    st2 = n.new("ShaderNodeMath"); st2.operation = "COSINE"; l.new(st.outputs[0], st2.inputs[0])
    st3 = n.new("ShaderNodeMapRange"); st3.inputs[1].default_value = 0.1; st3.inputs[2].default_value = 0.6
    l.new(st2.outputs[0], st3.inputs[0])
    cm = n.new("ShaderNodeMath"); cm.operation = "MULTIPLY"; l.new(cx0.outputs[0], cm.inputs[0]); l.new(cx1.outputs[0], cm.inputs[1])
    cm2 = n.new("ShaderNodeMath"); cm2.operation = "MULTIPLY"; l.new(cy0.outputs[0], cm2.inputs[0]); l.new(cy1.outputs[0], cm2.inputs[1])
    cm3 = n.new("ShaderNodeMath"); cm3.operation = "MULTIPLY"; l.new(cm.outputs[0], cm3.inputs[0]); l.new(cm2.outputs[0], cm3.inputs[1])
    cm4 = n.new("ShaderNodeMath"); cm4.operation = "MULTIPLY"; l.new(cm3.outputs[0], cm4.inputs[0]); l.new(st3.outputs[0], cm4.inputs[1])
    cm5 = n.new("ShaderNodeMath"); cm5.operation = "MULTIPLY"; cm5.inputs[1].default_value = 0.85
    l.new(cm4.outputs[0], cm5.inputs[0])
    pmr = n.new("ShaderNodeMath"); pmr.operation = "MAXIMUM"
    l.new(pmr0.outputs[0], pmr.inputs[0]); l.new(cm5.outputs[0], pmr.inputs[1])
    sn = n.new("ShaderNodeTexNoise"); sn.inputs["Scale"].default_value = 0.9; sn.inputs["Detail"].default_value = 7; sn.inputs["Roughness"].default_value = 0.6
    l.new(tc.outputs["Object"], sn.inputs["Vector"])
    soil = n.new("ShaderNodeValToRGB")
    se = soil.color_ramp.elements
    se[0].position = 0.36; se[0].color = (0.05, 0.033, 0.02, 1)
    se[1].position = 0.66; se[1].color = (0.17, 0.128, 0.085, 1)
    l.new(sn.outputs["Fac"], soil.inputs["Fac"])
    # gravilla: piedritas claras sueltas
    gv = n.new("ShaderNodeTexVoronoi"); gv.inputs["Scale"].default_value = 18.0
    l.new(tc.outputs["Object"], gv.inputs["Vector"])
    gd = n.new("ShaderNodeMapRange"); gd.inputs[1].default_value = 0.26; gd.inputs[2].default_value = 0.12
    l.new(gv.outputs["Distance"], gd.inputs[0])
    gs = n.new("ShaderNodeSeparateColor"); l.new(gv.outputs["Color"], gs.inputs[0])
    gg = n.new("ShaderNodeMapRange"); gg.inputs[1].default_value = 0.55; gg.inputs[2].default_value = 0.7
    l.new(gs.outputs[0], gg.inputs[0])
    gm = n.new("ShaderNodeMath"); gm.operation = "MULTIPLY"
    l.new(gd.outputs[0], gm.inputs[0]); l.new(gg.outputs[0], gm.inputs[1])
    gcol = n.new("ShaderNodeMix"); gcol.data_type = "RGBA"
    l.new(gm.outputs[0], gcol.inputs[0]); l.new(soil.outputs["Color"], gcol.inputs[6]); gcol.inputs[7].default_value = (0.3, 0.275, 0.235, 1)
    # huellas de las ruedas a 0,45 m del centro del camino principal
    def mm(op, a=None, b=None, va=None, vb=None):
        node = n.new("ShaderNodeMath"); node.operation = op
        if a is not None: l.new(a, node.inputs[0])
        elif va is not None: node.inputs[0].default_value = va
        if b is not None: l.new(b, node.inputs[1])
        elif vb is not None: node.inputs[1].default_value = vb
        return node.outputs[0]
    ang_ = mm("MULTIPLY_ADD", sep.outputs["Y"], None, vb=0.045); ang_.node.inputs[2].default_value = -0.4
    px_ = mm("MULTIPLY", mm("SINE", ang_), None, vb=7.0)
    px_ = mm("ADD", px_, mm("MULTIPLY", sep.outputs["Y"], None, vb=0.12))
    px_ = mm("ADD", px_, None, vb=3.0)
    dd = mm("ABSOLUTE", mm("SUBTRACT", sep.outputs["X"], px_))
    wob = mm("MULTIPLY", sn.outputs["Fac"], None, vb=0.12)
    rr_ = mm("DIVIDE", mm("ABSOLUTE", mm("SUBTRACT", mm("ADD", dd, wob), None, vb=0.51)), None, vb=0.14)
    rut = mm("EXPONENT", mm("MULTIPLY", mm("MULTIPLY", rr_, rr_), None, vb=-1.0))
    rfade = n.new("ShaderNodeMapRange"); rfade.inputs[1].default_value = 110; rfade.inputs[2].default_value = 60
    l.new(sep.outputs["Y"], rfade.inputs[0])
    rut = mm("MULTIPLY", mm("MULTIPLY", rut, rfade.outputs[0]), None, vb=0.75)
    rcol = n.new("ShaderNodeMix"); rcol.data_type = "RGBA"; rcol.blend_type = "MULTIPLY"
    l.new(rut, rcol.inputs[0]); l.new(gcol.outputs[2], rcol.inputs[6]); rcol.inputs[7].default_value = (0.42, 0.4, 0.4, 1)
    smix = n.new("ShaderNodeMix"); smix.data_type = "RGBA"
    l.new(pmr.outputs[0], smix.inputs[0]); l.new(fmix.outputs[2], smix.inputs[6]); l.new(rcol.outputs[2], smix.inputs[7])
    # terracetas: caminitos de ganado siguiendo las curvas de nivel en las laderas
    geo_ = n.new("ShaderNodeNewGeometry")
    sepn = n.new("ShaderNodeSeparateXYZ"); l.new(geo_.outputs["Normal"], sepn.inputs[0])
    slope = n.new("ShaderNodeMapRange"); slope.inputs[1].default_value = 0.97; slope.inputs[2].default_value = 0.86
    l.new(sepn.outputs["Z"], slope.inputs[0])
    wn2 = n.new("ShaderNodeTexNoise"); wn2.inputs["Scale"].default_value = 0.05; wn2.inputs["Detail"].default_value = 3
    l.new(tc.outputs["Object"], wn2.inputs["Vector"])
    zz = n.new("ShaderNodeMath"); zz.operation = "MULTIPLY_ADD"; zz.inputs[1].default_value = 3.0
    l.new(wn2.outputs["Fac"], zz.inputs[0]); l.new(sep.outputs["Z"], zz.inputs[2])
    zs = n.new("ShaderNodeMath"); zs.operation = "MULTIPLY"; zs.inputs[1].default_value = 2 * math.pi / 1.1
    l.new(zz.outputs[0], zs.inputs[0])
    zsin = n.new("ShaderNodeMath"); zsin.operation = "SINE"; l.new(zs.outputs[0], zsin.inputs[0])
    line = n.new("ShaderNodeMapRange"); line.inputs[1].default_value = 0.72; line.inputs[2].default_value = 0.97
    l.new(zsin.outputs[0], line.inputs[0])
    midd = n.new("ShaderNodeMapRange"); midd.inputs[1].default_value = 45; midd.inputs[2].default_value = 110
    l.new(sep.outputs["Y"], midd.inputs[0])
    midf = n.new("ShaderNodeMapRange"); midf.inputs[1].default_value = 700; midf.inputs[2].default_value = 450
    l.new(sep.outputs["Y"], midf.inputs[0])
    t1 = n.new("ShaderNodeMath"); t1.operation = "MULTIPLY"; l.new(line.outputs[0], t1.inputs[0]); l.new(slope.outputs[0], t1.inputs[1])
    t2 = n.new("ShaderNodeMath"); t2.operation = "MULTIPLY"; l.new(t1.outputs[0], t2.inputs[0]); l.new(midd.outputs[0], t2.inputs[1])
    t3 = n.new("ShaderNodeMath"); t3.operation = "MULTIPLY"; l.new(t2.outputs[0], t3.inputs[0]); l.new(midf.outputs[0], t3.inputs[1])
    # matas de monte y helecho: manchas oscuras pequeñas sueltas
    cl = n.new("ShaderNodeTexVoronoi"); cl.inputs["Scale"].default_value = 0.35
    l.new(tc.outputs["Object"], cl.inputs["Vector"])
    clr = n.new("ShaderNodeMapRange"); clr.inputs[1].default_value = 0.22; clr.inputs[2].default_value = 0.08
    l.new(cl.outputs["Distance"], clr.inputs[0])
    clg = n.new("ShaderNodeTexNoise"); clg.inputs["Scale"].default_value = 0.02; clg.inputs["Detail"].default_value = 2
    l.new(tc.outputs["Object"], clg.inputs["Vector"])
    clgr = n.new("ShaderNodeMapRange"); clgr.inputs[1].default_value = 0.5; clgr.inputs[2].default_value = 0.62
    l.new(clg.outputs["Fac"], clgr.inputs[0])
    c1 = n.new("ShaderNodeMath"); c1.operation = "MULTIPLY"; l.new(clr.outputs[0], c1.inputs[0]); l.new(clgr.outputs[0], c1.inputs[1])
    c2 = n.new("ShaderNodeMath"); c2.operation = "MULTIPLY"; l.new(c1.outputs[0], c2.inputs[0]); l.new(midd.outputs[0], c2.inputs[1])
    terr = n.new("ShaderNodeMix"); terr.data_type = "RGBA"; terr.blend_type = "MULTIPLY"
    l.new(t3.outputs[0], terr.inputs[0]); l.new(smix.outputs[2], terr.inputs[6]); terr.inputs[7].default_value = (0.62, 0.6, 0.5, 1)
    clm = n.new("ShaderNodeMix"); clm.data_type = "RGBA"
    l.new(c2.outputs[0], clm.inputs[0]); l.new(terr.outputs[2], clm.inputs[6]); clm.inputs[7].default_value = (0.012, 0.025, 0.006, 1)
    l.new(clm.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.92
    bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.4
    bh = n.new("ShaderNodeMath"); bh.operation = "MULTIPLY_ADD"; bh.inputs[2].default_value = 0.0
    l.new(tn.outputs["Fac"], bh.inputs[0]); l.new(fm.outputs[0], bh.inputs[1])
    ba = n.new("ShaderNodeMath"); ba.operation = "ADD"
    ba2 = n.new("ShaderNodeMath"); ba2.operation = "ADD"
    l.new(fine.outputs["Fac"], ba2.inputs[0]); l.new(tone.outputs["Fac"], ba2.inputs[1])
    l.new(ba2.outputs[0], ba.inputs[0]); l.new(bh.outputs[0], ba.inputs[1])
    l.new(ba.outputs[0], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def grass_material():
    m = bpy.data.materials.new("Pasto")
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    bsdf = n["Principled BSDF"]
    hi = n.new("ShaderNodeHairInfo")
    ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.028, 0.045, 0.01, 1)
    e[1].position = 1.0; e[1].color = (0.2, 0.25, 0.04, 1)
    l.new(hi.outputs["Intercept"], ramp.inputs["Fac"])
    var = n.new("ShaderNodeValToRGB")
    v = var.color_ramp.elements
    v[0].position = 0.0; v[0].color = (0.75, 0.95, 0.7, 1)
    v[1].position = 1.0; v[1].color = (1.25, 1.05, 0.65, 1)
    l.new(hi.outputs["Random"], var.inputs["Fac"])
    mul = n.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1.0
    l.new(ramp.outputs["Color"], mul.inputs[6]); l.new(var.outputs["Color"], mul.inputs[7])
    # manchas grandes: zonas más amarillas y zonas más verdes
    tc = n.new("ShaderNodeTexCoord")
    pn = n.new("ShaderNodeTexNoise"); pn.inputs["Scale"].default_value = 0.05; pn.inputs["Detail"].default_value = 3
    l.new(tc.outputs["Object"], pn.inputs["Vector"])
    pr = n.new("ShaderNodeValToRGB")
    pe = pr.color_ramp.elements
    pe[0].position = 0.35; pe[0].color = (0.8, 1.0, 0.85, 1)
    pe[1].position = 0.65; pe[1].color = (1.45, 1.18, 0.62, 1)
    l.new(pn.outputs["Fac"], pr.inputs["Fac"])
    mul2 = n.new("ShaderNodeMix"); mul2.data_type = "RGBA"; mul2.blend_type = "MULTIPLY"; mul2.inputs[0].default_value = 1.0
    l.new(mul.outputs[2], mul2.inputs[6]); l.new(pr.outputs["Color"], mul2.inputs[7])
    # hojas secas: color paja en una de cada ocho
    dry = n.new("ShaderNodeValToRGB")
    de = dry.color_ramp.elements
    de[0].position = 0.0; de[0].color = (0.12, 0.09, 0.04, 1)
    de[1].position = 1.0; de[1].color = (0.42, 0.35, 0.18, 1)
    l.new(hi.outputs["Intercept"], dry.inputs["Fac"])
    gt = n.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = 0.87
    l.new(hi.outputs["Random"], gt.inputs[0])
    mixd = n.new("ShaderNodeMix"); mixd.data_type = "RGBA"
    l.new(gt.outputs[0], mixd.inputs[0]); l.new(mul2.outputs[2], mixd.inputs[6]); l.new(dry.outputs["Color"], mixd.inputs[7])
    l.new(mixd.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.6
    bsdf.inputs["Subsurface Weight"].default_value = 0.25
    l.new(mul.outputs[2], bsdf.inputs["Subsurface Radius"]) if False else None
    bsdf.inputs["Transmission Weight"].default_value = 0.15
    return m


def leaf_material():
    m = bpy.data.materials.new("Hojas")
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    bsdf = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord")
    vor = n.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 3.5
    l.new(tc.outputs["Object"], vor.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].color = (0.012, 0.035, 0.008, 1)
    e[1].color = (0.06, 0.13, 0.02, 1)
    l.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.8
    bsdf.inputs["Subsurface Weight"].default_value = 0.15
    bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.8
    l.new(vor.outputs["Distance"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m


ground_mat = ground_material()


def leaf_material2(dark=False):
    m = bpy.data.materials.new("HojasOsc" if dark else "Hojas")
    m.use_nodes = True
    n = m.node_tree.nodes
    l = m.node_tree.links
    out = n["Material Output"]
    bsdf = n["Principled BSDF"]
    oi = n.new("ShaderNodeNewGeometry")
    ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    if dark:
        e[0].color = (0.006, 0.016, 0.004, 1); e[1].color = (0.018, 0.04, 0.008, 1)
    else:
        e[0].color = (0.014, 0.036, 0.008, 1); e[1].color = (0.07, 0.13, 0.024, 1)
        e3 = e.new(0.82); e3.color = (0.13, 0.17, 0.045, 1)
        e4 = e.new(0.95); e4.color = (0.19, 0.17, 0.06, 1)
    l.new(oi.outputs["Random Per Island"], ramp.inputs["Fac"])
    obi = n.new("ShaderNodeObjectInfo")
    tt = n.new("ShaderNodeValToRGB")
    tt.color_ramp.elements[0].color = (0.8, 0.9, 0.85, 1); tt.color_ramp.elements[1].color = (1.25, 1.15, 0.8, 1)
    l.new(obi.outputs["Random"], tt.inputs["Fac"])
    tm = n.new("ShaderNodeMix"); tm.data_type = "RGBA"; tm.blend_type = "MULTIPLY"; tm.inputs[0].default_value = 1.0
    l.new(ramp.outputs["Color"], tm.inputs[6]); l.new(tt.outputs["Color"], tm.inputs[7])
    dn = n.new("ShaderNodeAttribute"); dn.attribute_name = "dentro"
    dk = n.new("ShaderNodeMapRange"); dk.inputs[1].default_value = 0.0; dk.inputs[2].default_value = 1.0
    dk.inputs[3].default_value = 1.05; dk.inputs[4].default_value = 0.42
    l.new(dn.outputs["Fac"], dk.inputs[0])
    sh = n.new("ShaderNodeMix"); sh.data_type = "RGBA"; sh.blend_type = "MULTIPLY"; sh.inputs[0].default_value = 1.0
    l.new(tm.outputs[2], sh.inputs[6]); l.new(dk.outputs[0], sh.inputs[7])
    tm = sh
    l.new(tm.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.68 if not dark else 0.9
    bsdf.inputs["Specular IOR Level"].default_value = 0.3
    tl = n.new("ShaderNodeBsdfTranslucent")
    l.new(tm.outputs[2], tl.inputs["Color"])
    mx = n.new("ShaderNodeMixShader"); mx.inputs[0].default_value = 0.0 if dark else 0.3
    l.new(bsdf.outputs[0], mx.inputs[1]); l.new(tl.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], out.inputs["Surface"])
    return m

# ---------- Terreno ----------
HOUSE_Z = height_raw(*HOUSE) + 0.35
near = grid("Cerca", -80, 80, -1, 140, 240, 220)
far = grid("Lejos", -900, 900, -60, 1400, 720, 460, under=0.6)
_h = height
height = far_height
cord = grid("Cordillera", -7000, 7000, 1250, 7200, 1250, 520)
height = _h
for ob in (near, far, cord):
    ob.data.materials.append(ground_mat)

# ---------- Pasto con particulas ----------
near.data.materials.append(grass_material())
mod = near.modifiers.new("pasto", "PARTICLE_SYSTEM")
ps = mod.particle_system.settings
ps.type = "HAIR"
ps.count = int(64000 * GRASS)
ps.hair_length = 0.42
ps.material = 2
ps.use_advanced_hair = True
ps.emit_from = "FACE"
ps.distribution = "RAND"
ps.child_type = "INTERPOLATED"
ps.child_percent = 4
ps.rendered_child_count = int(60 * GRASS) or 1
ps.child_length = 0.9
ps.child_length_threshold = 0.4
ps.clump_factor = 0.25
ps.clump_shape = -0.3
ps.roughness_1 = 0.08
ps.roughness_1_size = 1.0
ps.roughness_endpoint = 0.12
ps.roughness_2 = 0.05
ps.kink = "NO"
ps.root_radius = 0.6
ps.tip_radius = 0.0
ps.radius_scale = 0.012
ps.use_rotations = True
ps.normal_factor = 0.08
ps.factor_random = 0.02
ps.brownian_factor = 0.002
ps.length_random = 0.55
ps.display_step = 3
ps.render_step = 3
ps.child_radius = 0.18
ps.child_roundness = 0.6
# viento: inclina con tangente
ps.tangent_factor = 0.12
ps.tangent_phase = 0.3 + 0.02 * FRAME

# densidad: menos pasto lejos (grupo de vertices)
far_attr = far.data.attributes.new("camino", "FLOAT", "POINT")
for v in far.data.vertices:
    far_attr.data[v.index].value = far_track(v.co.x, v.co.y)
cam_attr = near.data.attributes.new("camino", "FLOAT", "POINT")
for v in near.data.vertices:
    hd_ = math.hypot((v.co.x - HOUSE[0]) / 1.4, v.co.y - (HOUSE[1] - 6.5))
    yard = max(0.0, min(1.0, (5.0 - hd_) / 2.0)) * (0.6 + 0.4 * noise.noise(Vector((v.co.x * 0.5, v.co.y * 0.5, 9.1))))
    cam_attr.data[v.index].value = max(path_mask(v.co.x, v.co.y), yard)
vg = near.vertex_groups.new(name="densidad")
for v in near.data.vertices:
    y = v.co.y
    a = 1.0 - max(0.0, min(1.0, (y - 14) / 30))
    b = 0.5 * (1.0 - max(0.0, min(1.0, (y - 110) / 30)))
    w = max(a, b) * (1.0 - max(0.0, min(1.0, (abs(v.co.x) - 30 - y * 0.75) / 10)))
    bmk = max(branch_mask(v.co.x, y), branch_mask(v.co.x - 0.6, y), branch_mask(v.co.x + 0.6, y))
    w *= 1.0 - min(1.0, max(main_path(v.co.x * 0.96, y) * 1.3, bmk * 2.2))
    if CROP[0] - 1 < v.co.x < CROP[1] + 1 and CROP[2] - 1 < y < CROP[3] + 1:
        w *= 0.15
    hd = math.hypot(v.co.x - HOUSE[0], y - HOUSE[1])
    w *= max(0.0, min(1.0, (hd - 7.5) / 3.0))
    w = max(w, 0.55 * max(0.0, min(1.0, 1 - abs(hd - 12) / 4)) * (1.0 - max(0.0, min(1.0, (y - 110) / 30))))
    vg.add([v.index], w, "REPLACE")
mod.particle_system.vertex_group_density = "densidad"

# Tallos silvestres con espiga, más altos y escasos
def stalk_material():
    m = bpy.data.materials.new("Tallos")
    m.use_nodes = True
    n = m.node_tree.nodes; l = m.node_tree.links
    bsdf = n["Principled BSDF"]
    hi = n.new("ShaderNodeHairInfo")
    ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.05, 0.07, 0.02, 1)
    e[1].position = 0.75; e[1].color = (0.30, 0.30, 0.13, 1)
    e3 = e.new(1.0); e3.color = (0.55, 0.47, 0.30, 1)
    l.new(hi.outputs["Intercept"], ramp.inputs["Fac"])
    var = n.new("ShaderNodeValToRGB")
    v = var.color_ramp.elements
    v[0].color = (0.8, 0.85, 0.8, 1); v[1].color = (1.2, 1.1, 0.9, 1)
    l.new(hi.outputs["Random"], var.inputs["Fac"])
    mul = n.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1.0
    l.new(ramp.outputs["Color"], mul.inputs[6]); l.new(var.outputs["Color"], mul.inputs[7])
    l.new(mul.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.6
    bsdf.inputs["Transmission Weight"].default_value = 0.2
    return m

near.data.materials.append(stalk_material())
mod2 = near.modifiers.new("tallos", "PARTICLE_SYSTEM")
ps2 = mod2.particle_system.settings
ps2.type = "HAIR"
ps2.count = int(5000 * GRASS)
ps2.material = 3
ps2.use_advanced_hair = True
ps2.emit_from = "FACE"
ps2.distribution = "RAND"
ps2.child_type = "INTERPOLATED"
ps2.child_percent = 3
ps2.rendered_child_count = int(6 * GRASS) or 1
ps2.child_length = 0.95
ps2.clump_factor = 0.1
ps2.roughness_1 = 0.05
ps2.roughness_endpoint = 0.18
ps2.root_radius = 0.6
ps2.tip_radius = 0.25
ps2.radius_scale = 0.008
ps2.normal_factor = 0.15
ps2.factor_random = 0.03
ps2.length_random = 0.5
ps2.render_step = 4
ps2.tangent_factor = 0.22
ps2.tangent_phase = 0.3 + 0.02 * FRAME
vg2 = near.vertex_groups.new(name="tallos")
for v in near.data.vertices:
    y = v.co.y
    w = (1.0 - max(0.0, min(1.0, (y - 10) / 25))) * (0.5 + 0.5 * noise.noise(Vector((v.co.x * 0.08, y * 0.08, 3.3))))
    w *= 1.0 - path_mask(v.co.x, y)
    vg2.add([v.index], max(0.0, w), "REPLACE")
mod2.particle_system.vertex_group_density = "tallos"

mod3 = near.modifiers.new("marco", "PARTICLE_SYSTEM")
ps3 = mod3.particle_system.settings
ps3.type = "HAIR"
ps3.count = int(900 * GRASS) or 1
ps3.material = 2
ps3.use_advanced_hair = True
ps3.child_type = "INTERPOLATED"
ps3.child_percent = 3
ps3.rendered_child_count = 12
ps3.root_radius = 0.6
ps3.tip_radius = 0.1
ps3.radius_scale = 0.014
ps3.normal_factor = 0.22
ps3.length_random = 0.4
ps3.roughness_endpoint = 0.15
ps3.tangent_factor = 0.3
ps3.render_step = 5
vg3 = near.vertex_groups.new(name="marco")
for v in near.data.vertices:
    ax = abs(v.co.x - 0.4)
    w = 1.0 if (v.co.y < 2.5 and 1.6 < ax < 4.5) else 0.0
    vg3.add([v.index], w, "REPLACE")
mod3.particle_system.vertex_group_density = "marco"

# Flores pequeñas entre el pasto cercano, todas en una malla
def flower_material():
    m = bpy.data.materials.new("Flores")
    m.use_nodes = True
    n = m.node_tree.nodes; l = m.node_tree.links
    bsdf = n["Principled BSDF"]
    geo = n.new("ShaderNodeNewGeometry")
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    e = ramp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.85, 0.84, 0.78, 1)
    e[1].position = 0.62; e[1].color = (0.85, 0.62, 0.08, 1)
    e3 = e.new(0.86); e3.color = (0.45, 0.30, 0.62, 1)
    l.new(geo.outputs["Random Per Island"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.5
    bsdf.inputs["Subsurface Weight"].default_value = 0.3
    return m

frnd = random.Random(11)
fv, ff = [], []
for i in range(int(9000 * GRASS)):
    y = -1 + 40 * frnd.random() ** 1.7
    x = frnd.uniform(-14 - y * 0.75, 14 + y * 0.75)
    if path_mask(x, y) > 0.05:
        continue
    patch = 0.5 + 0.5 * noise.noise(Vector((x * 0.12, y * 0.12, 8.1)))
    if frnd.random() > patch ** 2:
        continue
    z = height(x, y) + frnd.uniform(0.12, 0.42)
    r0 = frnd.uniform(0.012, 0.028)
    tilt = Vector((frnd.uniform(-0.5, 0.5), frnd.uniform(-0.9, 0.1), 1.0)).normalized()
    a = tilt.cross(Vector((1, 0, 0))).normalized()
    b = tilt.cross(a).normalized()
    c = Vector((x, y, z))
    base = len(fv)
    fv.append(tuple(c + tilt * 0.004))
    for k in range(10):
        ang = k / 10 * 6.2832
        rr = r0 if k % 2 == 0 else r0 * 0.55
        fv.append(tuple(c + (a * math.cos(ang) + b * math.sin(ang)) * rr))
    for k in range(10):
        ff.append((base, base + 1 + k, base + 1 + (k + 1) % 10))
fm_ = bpy.data.meshes.new("flores")
fm_.from_pydata(fv, [], ff)
fob = bpy.data.objects.new("flores", fm_)
scene.collection.objects.link(fob)
fob.data.materials.append(flower_material())

# ---------- Piedras en los caminos ----------
def rock_material():
    mt = bpy.data.materials.new("Piedra")
    mt.use_nodes = True
    nn = mt.node_tree.nodes; ll = mt.node_tree.links
    bs = nn["Principled BSDF"]
    tx = nn.new("ShaderNodeTexNoise"); tx.inputs["Scale"].default_value = 9.0; tx.inputs["Detail"].default_value = 8
    rp = nn.new("ShaderNodeValToRGB")
    rp.color_ramp.elements[0].color = (0.05, 0.045, 0.038, 1); rp.color_ramp.elements[1].color = (0.19, 0.175, 0.15, 1)
    ll.new(tx.outputs["Fac"], rp.inputs["Fac"]); ll.new(rp.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = 0.88
    bp = nn.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.5
    ll.new(tx.outputs["Fac"], bp.inputs["Height"]); ll.new(bp.outputs["Normal"], bs.inputs["Normal"])
    return mt

rrnd = random.Random(23)
rbm = bmesh.new()
spots_r = []
for i in range(260):
    if rrnd.random() < 0.6:
        y = 2 + 70 * rrnd.random() ** 1.8
        cx = path_x(y)
    else:
        px_, py_, t_ = rrnd.choice(_branch_pts())
        cx, y = px_, py_
    side = rrnd.choice((-1, 1))
    edge = rrnd.random() < 0.7
    off = side * (rrnd.uniform(0.55, 1.05) if edge else rrnd.uniform(0.0, 0.5))
    spots_r.append((cx + off, y, rrnd.uniform(0.035, 0.12) if edge else rrnd.uniform(0.02, 0.055)))
for (x, y, sz) in spots_r:
    ret = bmesh.ops.create_icosphere(rbm, subdivisions=2, radius=1.0)
    vs = ret["verts"]
    seed_ = rrnd.uniform(0, 100)
    rot = rrnd.uniform(0, 6.28)
    sx, sy, sz_ = sz * rrnd.uniform(0.9, 1.5), sz * rrnd.uniform(0.8, 1.2), sz * rrnd.uniform(0.45, 0.75)
    z0 = height(x, y) - sz_ * 0.35
    for v in vs:
        d = 1.0 + 0.28 * noise.noise(Vector((v.co.x * 1.7 + seed_, v.co.y * 1.7, v.co.z * 1.7)))
        lx, ly, lz = v.co.x * d * sx, v.co.y * d * sy, v.co.z * d * sz_
        v.co = Vector((x + lx * math.cos(rot) - ly * math.sin(rot), y + lx * math.sin(rot) + ly * math.cos(rot), z0 + lz))
rme = bpy.data.meshes.new("piedras")
rbm.to_mesh(rme); rbm.free()
for pg in rme.polygons:
    pg.use_smooth = True
rob = bpy.data.objects.new("piedras", rme)
scene.collection.objects.link(rob)
rob.data.materials.append(rock_material())

# ---------- Arboles ----------
leaf_mat = leaf_material2()
leaf_dark = leaf_material2(True)
trunk_mat = bpy.data.materials.new("Tronco")
trunk_mat.diffuse_color = (0.08, 0.05, 0.03, 1)
trunk_mat.use_nodes = True
trunk_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.045, 0.036, 0.026, 1)
trunk_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
_tn = trunk_mat.node_tree.nodes; _tl = trunk_mat.node_tree.links
_tb = _tn["Principled BSDF"]
_tc = _tn.new("ShaderNodeTexCoord")
_mp = _tn.new("ShaderNodeMapping"); _mp.inputs["Scale"].default_value = (7.0, 7.0, 1.6)
_tl.new(_tc.outputs["Object"], _mp.inputs["Vector"])
_bk = _tn.new("ShaderNodeTexNoise"); _bk.inputs["Scale"].default_value = 6.0; _bk.inputs["Detail"].default_value = 10; _bk.inputs["Distortion"].default_value = 1.2
_tl.new(_mp.outputs[0], _bk.inputs["Vector"])
_lc = _tn.new("ShaderNodeTexNoise"); _lc.inputs["Scale"].default_value = 2.5; _lc.inputs["Detail"].default_value = 4
_tl.new(_tc.outputs["Object"], _lc.inputs["Vector"])
_br = _tn.new("ShaderNodeValToRGB")
_br.color_ramp.elements[0].position = 0.35; _br.color_ramp.elements[0].color = (0.022, 0.018, 0.013, 1)
_br.color_ramp.elements[1].position = 0.6; _br.color_ramp.elements[1].color = (0.075, 0.062, 0.045, 1)
_e3 = _br.color_ramp.elements.new(0.78); _e3.color = (0.16, 0.155, 0.13, 1)
_mx = _tn.new("ShaderNodeMath"); _mx.operation = "MULTIPLY_ADD"; _mx.inputs[1].default_value = 0.6
_tl.new(_bk.outputs["Fac"], _mx.inputs[0]); _tl.new(_lc.outputs["Fac"], _mx.inputs[2])
_mr = _tn.new("ShaderNodeMapRange"); _mr.inputs[1].default_value = 0.6; _mr.inputs[2].default_value = 1.3
_tl.new(_mx.outputs[0], _mr.inputs[0]); _tl.new(_mr.outputs[0], _br.inputs["Fac"])
_tl.new(_br.outputs["Color"], _tb.inputs["Base Color"])
_bp = _tn.new("ShaderNodeBump"); _bp.inputs["Strength"].default_value = 0.8
_tl.new(_bk.outputs["Fac"], _bp.inputs["Height"]); _tl.new(_bp.outputs["Normal"], _tb.inputs["Normal"])

clouds_tex = bpy.data.textures.new("copa", "CLOUDS")
clouds_tex.noise_scale = 0.38
clouds_tex.noise_depth = 4


def limb(p0, p1, r0, r1, sides=7):
    bm = bmesh.new()
    d = (p1 - p0).normalized()
    a = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((1, 0, 0))).normalized()
    b = d.cross(a).normalized()
    ring0, ring1 = [], []
    for k in range(sides):
        t = k / sides * 6.2832
        off = a * math.cos(t) + b * math.sin(t)
        ring0.append(bm.verts.new(p0 + off * r0))
        ring1.append(bm.verts.new(p1 + off * r1))
    for k in range(sides):
        bm.faces.new((ring0[k], ring0[(k + 1) % sides], ring1[(k + 1) % sides], ring1[k]))
    me = bpy.data.meshes.new("rama")
    bm.to_mesh(me)
    bm.free()
    for pg in me.polygons:
        pg.use_smooth = True
    ob = bpy.data.objects.new("rama", me)
    scene.collection.objects.link(ob)
    return ob


def make_tree(seed):
    # Árbol ramificado: tronco que se abre en ramas, y racimos de hojas en las puntas,
    # con huecos entre racimos para que se vea el cielo, como un guanacaste o un cas de potrero.
    rnd = random.Random(seed * 31 + 5)
    wide = seed % 2 == 0
    th = rnd.uniform(2.4, 3.2) if wide else rnd.uniform(3.2, 4.4)
    wood, tips = [], []
    lean = Vector((rnd.uniform(-0.35, 0.35), rnd.uniform(-0.35, 0.35), 0))
    p0 = Vector((0, 0, -0.4))
    p1 = Vector((lean.x * 0.4 + rnd.uniform(-0.15, 0.15), lean.y * 0.4 + rnd.uniform(-0.15, 0.15), th * 0.5))
    top = Vector((lean.x, lean.y, th))
    r0 = rnd.uniform(0.3, 0.42)
    wood.append(limb(p0, top, r0 * 1.15, r0 * 0.72, 10))
    reach = rnd.uniform(3.9, 4.8) if wide else rnd.uniform(2.6, 3.4)
    up = 0.62 if wide else 1.25

    def grow(p, d, length, r, depth):
        end = p + d * length
        wood.append(limb(p, end, r, r * 0.72, 7 if r > 0.1 else 5))
        if depth == 0:
            tips.append((end, d, 1.0))
            return
        if depth == 1 and rnd.random() < 0.5:
            tips.append((end, d, 0.85))
        for k in range(rnd.choice((2, 2, 3))):
            ang = rnd.uniform(0, 6.2832)
            sp = rnd.uniform(0.45, 0.85)
            nd = Vector((d.x + math.cos(ang) * sp, d.y + math.sin(ang) * sp, d.z + rnd.uniform(-0.1, 0.35) * up)).normalized()
            if nd.z < -0.15:
                nd.z = -0.15
                nd.normalize()
            grow(end, nd, length * rnd.uniform(0.62, 0.82), r * 0.66, depth - 1)

    nl = rnd.randint(3, 5)
    a0 = rnd.uniform(0, 6.2832)
    for k in range(nl):
        ang = a0 + k * 6.2832 / nl + rnd.uniform(-0.4, 0.4)
        d = Vector((math.cos(ang), math.sin(ang), up * rnd.uniform(0.8, 1.2))).normalized()
        grow(top, d, reach * rnd.uniform(0.42, 0.55), r0 * 0.62, 3)
    for w in wood:
        w.data.materials.append(trunk_mat)
    wood_n = len(wood)

    # Copa: lóbulos grandes que se traslapan sobre cada punta de rama, con muchas ramitas y
    # hojas pequeñas agrupadas en ramilletes al final de cada ramita. Las hojas de adentro y de
    # abajo se marcan con el atributo "dentro" para oscurecerlas, como la sombra real de una copa.
    verts, faces, inside = [], [], []
    sun_dir = Vector((0.45, -0.3, 0.84)).normalized()
    lobes = []
    for (c, d, kk) in tips:
        rc = rnd.uniform(1.35, 1.9) * (1.12 if wide else 0.95) * kk
        lobes.append((c + Vector((0, 0, rc * 0.12)), rc,
                      Vector((rnd.uniform(1.0, 1.3), rnd.uniform(1.0, 1.3), rnd.uniform(0.55, 0.75)))))
    zs = [lb[0].z for lb in lobes]
    zlo, zhi = min(zs) - 1.0, max(zs) + 1.2
    target = 105000 if wide else 85000
    per = max(600, target // len(lobes))
    sn = rnd.uniform(0, 100)
    for (c, rc, sc_) in lobes:
        ends = []
        for k in range(rnd.randint(10, 15)):
            while True:
                v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.45, 1)))
                if 0.35 < v.length <= 1:
                    break
            e = c + Vector((v.x * rc * sc_.x, v.y * rc * sc_.y, v.z * rc * sc_.z)) * rnd.uniform(0.75, 1.05)
            ends.append(e)
            if k < 6:
                wood.append(limb(c, e, 0.035, 0.009, 4))
                wood[-1].data.materials.append(trunk_mat)
        for i in range(per):
            e = ends[rnd.randrange(len(ends))]
            q = e + Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 0.7))) * rc * 0.2
            # huecos irregulares en la copa para que se vea el cielo entre ramilletes
            if noise.noise(Vector((q.x * 0.75 + sn, q.y * 0.75, q.z * 0.75))) < -0.32:
                continue
            dep = 1.0 - min(1.0, (q - c).length / (rc * 1.05))
            low = 1.0 - max(0.0, min(1.0, (q.z - zlo) / (zhi - zlo)))
            v = (q - c) / max(rc, 0.01)
            nrm = (Vector((v.x, v.y, v.z * 1.4 + 0.8)).normalized() * 0.6 + sun_dir * 0.25
                   + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * 0.55).normalized()
            side = nrm.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0.01))).normalized()
            fwd = side.cross(nrm).normalized()
            sz = rnd.uniform(0.075, 0.15)
            fold = nrm * sz * 0.12
            base = len(verts)
            verts += [q - fwd * sz * 0.5, q - fwd * sz * 0.12 - side * sz * 0.22 - fold, q + fwd * sz * 0.25 - side * sz * 0.17 - fold,
                      q + fwd * sz * 0.6, q + fwd * sz * 0.25 + side * sz * 0.17 - fold, q - fwd * sz * 0.12 + side * sz * 0.22 - fold]
            faces.append((base, base + 1, base + 2, base + 3, base + 4, base + 5))
            inside += [min(1.0, 0.6 * dep + 0.4 * low)] * 6
    lm = bpy.data.meshes.new(f"hojas{seed}")
    lm.from_pydata([tuple(v) for v in verts], [], faces)
    at_ = lm.attributes.new("dentro", "FLOAT", "POINT")
    at_.data.foreach_set("value", inside)
    lo = bpy.data.objects.new(f"hojas{seed}", lm)
    scene.collection.objects.link(lo)
    lo.data.materials.append(leaf_mat)
    bpy.ops.object.select_all(action="DESELECT")
    for o in wood + [lo]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = lo
    bpy.ops.object.join()
    tree = bpy.context.object
    tree.name = f"arbol{seed}"
    tree.location = (0, -5000, 0)
    return tree


crop = CROP
bases = [make_tree(s) for s in range(8)]
spots = []
# un árbol grande y solo en las lomas del medio, bosquecillos apretados y bordes de bosque al fondo
spots.append((-46, 128, 1.6))
spots.append((46, 120, 1.3))
for cx, cy, n, rad in [(-82, 140, 6, 13), (16, 160, 4, 10), (88, 200, 9, 17), (-125, 250, 11, 22), (60, 300, 12, 24), (-40, 330, 14, 28)]:
    for k in range(n):
        spots.append((cx + random.gauss(0, rad * 0.6), cy + random.gauss(0, rad * 0.4), random.uniform(0.8, 1.3)))
for (hx, hy, *_r) in FAR_HOUSES:
    spots += [(hx - 11, hy + 6, 1.15), (hx + 10, hy + 9, 0.95), (hx + 3, hy + 15, 1.05)]
spots = [sp for sp in spots if far_track(sp[0], sp[1]) < 0.05]
spots = [sp for sp in spots if not (crop[0] - 6 < sp[0] < crop[1] + 6 and crop[2] - 6 < sp[1] < crop[3] + 6)]
spots = [sp for sp in spots if math.hypot(sp[0] - HOUSE[0], sp[1] - HOUSE[1]) > 14]
# árboles de sombra (poró) sueltos dentro del cafetal
spots += [(33, 152, 0.9), (58, 166, 1.0), (77, 147, 0.85), (45, 189, 0.95), (71, 192, 0.9)]
# dos árboles de sombra junto a la casa
spots += [(HOUSE[0] - 13, HOUSE[1] + 7, 1.25), (HOUSE[0] + 12, HOUSE[1] + 10, 1.05)]
for (x, y, sc) in spots:
    src = random.choice(bases[0::2] if sc > 1.25 else bases)
    ob = src.copy()
    scene.collection.objects.link(ob)
    s = sc
    ob.scale = (s, s, s * random.uniform(0.9, 1.15))
    ob.rotation_euler.z = random.uniform(0, 6.28)
    ob.location = (x, y, height(x, y) - 0.3)

# ---------- Matorrales sueltos en las lomas del medio ----------
def make_bush(seed, n=900, rad=0.9):
    # mata irregular de varios lóbulos con hojas en ramilletes
    rnd = random.Random(seed)
    vs, fs = [], []
    lobs = [Vector((rnd.uniform(-0.6, 0.6) * rad, rnd.uniform(-0.6, 0.6) * rad, rnd.uniform(0.2, 0.7) * rad)) for _ in range(rnd.randint(3, 5))]
    for i in range(n):
        c0 = lobs[rnd.randrange(len(lobs))]
        while True:
            v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.5, 1)))
            if v.length <= 1: break
        c = c0 + Vector((v.x, v.y, v.z * 0.75)) * rad * rnd.uniform(0.55, 0.85)
        nrm = (Vector((v.x, v.y, v.z + 0.7)).normalized() + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * 0.5).normalized()
        sd = nrm.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0.01))).normalized(); fw = sd.cross(nrm)
        sz = rnd.uniform(0.09, 0.17)
        b0 = len(vs)
        vs += [tuple(c - fw * sz), tuple(c - sd * sz * 0.45), tuple(c + fw * sz), tuple(c + sd * sz * 0.45)]
        fs.append((b0, b0 + 1, b0 + 2, b0 + 3))
    me = bpy.data.meshes.new(f"mata{seed}"); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new(f"mata{seed}", me); scene.collection.objects.link(o)
    o.data.materials.append(leaf_dark if seed % 3 == 0 else leaf_mat)
    o.location = (0, -6000, 0)
    return o
matas = bpy.data.collections.new("matas")
scene.collection.children.link(matas)
for sd_ in range(5):
    o = make_bush(sd_ + 40, 700 + 140 * sd_, 0.75 + 0.18 * sd_)
    scene.collection.objects.unlink(o); matas.objects.link(o)
matas.hide_render = False
modb = far.modifiers.new("matas", "PARTICLE_SYSTEM")
pb = modb.particle_system.settings
pb.type = "HAIR"; pb.use_advanced_hair = True
pb.count = 5200
pb.render_type = "COLLECTION"; pb.instance_collection = matas; pb.use_collection_pick_random = True
pb.particle_size = 0.5; pb.size_random = 0.55
pb.use_rotations = True; pb.rotation_mode = "GLOB_Z"; pb.phase_factor_random = 2.0
pb.emit_from = "FACE"; pb.distribution = "RAND"
vgb = far.vertex_groups.new(name="matas")
for v in far.data.vertices:
    x, y = v.co.x, v.co.y
    if y < 145 and abs(x) < 85:
        w = 0.0
    elif 120 < y < 900 and abs(x) < 500:
        # manchones de monte: zonas grandes con muchas matas juntas y potrero limpio entre ellas
        pt = noise.noise(Vector((x * 0.011, y * 0.016, 5.5))) + 0.35 * noise.noise(Vector((x * 0.05, y * 0.05, 2.1)))
        w = max(0.0, min(1.0, (pt - 0.22) / 0.2))
        w *= 1.0 - min(1.0, far_track(x, y) * 2.5)
        w *= 1.0 - max(0.0, min(1.0, (y - 600) / 300))
        if CROP[0] - 4 < x < CROP[1] + 4 and CROP[2] - 4 < y < CROP[3] + 4:
            w = 0.0
    else:
        w = 0.0
    vgb.add([v.index], min(1.0, w), "REPLACE")
modb.particle_system.vertex_group_density = "matas"

# ---------- Cafetal en hileras ----------
bush_mat = bpy.data.materials.new("Cafe")
bush_mat.use_nodes = True
bn = bush_mat.node_tree.nodes; bl = bush_mat.node_tree.links
bb = bn["Principled BSDF"]
bgeo = bn.new("ShaderNodeObjectInfo")
br = bn.new("ShaderNodeValToRGB")
br.color_ramp.elements[0].color = (0.03, 0.06, 0.012, 1); br.color_ramp.elements[1].color = (0.085, 0.13, 0.02, 1)
bl.new(bgeo.outputs["Random"], br.inputs["Fac"])
bl.new(br.outputs["Color"], bb.inputs["Base Color"])
bb.inputs["Roughness"].default_value = 0.5
def make_bush(seed):
    rnd = random.Random(seed * 17 + 3)
    verts, faces = [], []
    R = (rnd.uniform(0.75, 0.95), rnd.uniform(0.7, 0.9), rnd.uniform(0.85, 1.05))
    for i in range(700):
        while True:
            v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
            if v.length <= 1:
                break
        v = v.normalized() * (v.length ** 0.3)
        q = Vector((v.x * R[0], v.y * R[1], v.z * R[2] * (0.85 if v.z < 0 else 1.0) + R[2]))
        dvec = (v + Vector((rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), rnd.uniform(0.0, 0.8)))).normalized()
        side = dvec.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))).normalized()
        fwd = side.cross(dvec).normalized()
        sz = rnd.uniform(0.09, 0.16)
        base = len(verts)
        verts += [q - fwd * sz * 0.5, q - fwd * sz * 0.15 - side * sz * 0.22, q + fwd * sz * 0.22 - side * sz * 0.18,
                  q + fwd * sz * 0.6, q + fwd * sz * 0.22 + side * sz * 0.18, q - fwd * sz * 0.15 + side * sz * 0.22]
        faces.append((base, base + 1, base + 2, base + 3, base + 4, base + 5))
    lm = bpy.data.meshes.new(f"mata{seed}")
    lm.from_pydata([tuple(vv) for vv in verts], [], faces)
    lo = bpy.data.objects.new(f"mata{seed}", lm)
    scene.collection.objects.link(lo)
    lo.data.materials.append(bush_mat)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(0, 0, R[2] * 0.95))
    core = bpy.context.object
    core.scale = (R[0] * 0.78, R[1] * 0.78, R[2] * 0.8)
    core.data.materials.append(leaf_dark)
    bpy.ops.object.select_all(action="DESELECT")
    core.select_set(True); lo.select_set(True)
    bpy.context.view_layer.objects.active = lo
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.location = (0, -6000 - seed * 10, 0)
    return ob


bb.inputs["Roughness"].default_value = 0.38
bb.inputs["Subsurface Weight"].default_value = 0.3
bb.inputs["Specular IOR Level"].default_value = 0.6
bush_meshes = [make_bush(k) for k in range(5)]
rows = 0
x = crop[0]
while x < crop[1]:
    y = crop[2] + random.uniform(0, 1.0)
    while y < crop[3]:
        # bordes del cafetal irregulares
        edge = noise.noise(Vector((x * 0.06, y * 0.06, 5.5)))
        if edge > -0.35:
            ob = random.choice(bush_meshes).copy()
            scene.collection.objects.link(ob)
            s = random.uniform(0.75, 1.1)
            ob.scale = (s, s, s * random.uniform(0.85, 1.2))
            ob.rotation_euler.z = random.uniform(0, 6.28)
            ob.location = (x + random.uniform(-0.15, 0.15), y, height(x, y) - 0.08)
        y += 1.25
    x += 2.6

# ---------- Casita de finca ----------
def box(name, loc, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    return o

def flat_mat(name, col, rough=0.8, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = col
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m

hx, hy = HOUSE
hz = HOUSE_Z - 0.15
pivot = bpy.data.objects.new("casa_pivote", None)
scene.collection.objects.link(pivot)
pivot.location = (hx, hy, hz)
pivot.rotation_euler.z = math.radians(-24)

# pared de repello con manchas y un zócalo más oscuro abajo
wall = bpy.data.materials.new("Pared"); wall.use_nodes = True
wn_ = wall.node_tree.nodes; wl_ = wall.node_tree.links
wb = wn_["Principled BSDF"]; wb.inputs["Roughness"].default_value = 0.9
wtc = wn_.new("ShaderNodeTexCoord")
wsep = wn_.new("ShaderNodeSeparateXYZ"); wl_.new(wtc.outputs["Object"], wsep.inputs[0])
wz = wn_.new("ShaderNodeMath"); wz.operation = "GREATER_THAN"; wz.inputs[1].default_value = -0.5
wl_.new(wsep.outputs["Z"], wz.inputs[0])
wno = wn_.new("ShaderNodeTexNoise"); wno.inputs["Scale"].default_value = 3.0; wno.inputs["Detail"].default_value = 8
wl_.new(wtc.outputs["Object"], wno.inputs["Vector"])
wr = wn_.new("ShaderNodeValToRGB")
wr.color_ramp.elements[0].position = 0.3; wr.color_ramp.elements[0].color = (0.56, 0.52, 0.43, 1); wr.color_ramp.elements[1].position = 0.75; wr.color_ramp.elements[1].color = (0.66, 0.62, 0.52, 1)
wl_.new(wno.outputs["Fac"], wr.inputs["Fac"])
sw = wn_.new("ShaderNodeMix"); sw.data_type = "RGBA"
wl_.new(wz.outputs[0], sw.inputs[0])
sw.inputs[6].default_value = (0.13, 0.22, 0.2, 1)
wl_.new(wr.outputs["Color"], sw.inputs[7])
wl_.new(sw.outputs[2], wb.inputs["Base Color"])

# zinc ondulado con óxido
roofm = bpy.data.materials.new("Zinc"); roofm.use_nodes = True
rn_ = roofm.node_tree.nodes; rl_ = roofm.node_tree.links
rb = rn_["Principled BSDF"]; rb.inputs["Metallic"].default_value = 0.55; rb.inputs["Roughness"].default_value = 0.5
rtc = rn_.new("ShaderNodeTexCoord")
rwave = rn_.new("ShaderNodeTexWave"); rwave.wave_profile = "SIN"; rwave.bands_direction = "X"
rwave.inputs["Scale"].default_value = 0.0; rwave.inputs["Distortion"].default_value = 0.0
rsep = rn_.new("ShaderNodeSeparateXYZ"); rl_.new(rtc.outputs["Object"], rsep.inputs[0])
rsin = rn_.new("ShaderNodeMath"); rsin.operation = "SINE"
rmul = rn_.new("ShaderNodeMath"); rmul.operation = "MULTIPLY"; rmul.inputs[1].default_value = 40.0
rl_.new(rsep.outputs["X"], rmul.inputs[0]); rl_.new(rmul.outputs[0], rsin.inputs[0])
rbump = rn_.new("ShaderNodeBump"); rbump.inputs["Strength"].default_value = 0.6
rl_.new(rsin.outputs[0], rbump.inputs["Height"]); rl_.new(rbump.outputs["Normal"], rb.inputs["Normal"])
rno = rn_.new("ShaderNodeTexNoise"); rno.inputs["Scale"].default_value = 1.6; rno.inputs["Detail"].default_value = 10
rl_.new(rtc.outputs["Object"], rno.inputs["Vector"])
rr = rn_.new("ShaderNodeValToRGB")
rr.color_ramp.elements[0].position = 0.42; rr.color_ramp.elements[0].color = (0.3, 0.07, 0.04, 1)
rr.color_ramp.elements[1].position = 0.7; rr.color_ramp.elements[1].color = (0.42, 0.2, 0.11, 1)
rl_.new(rno.outputs["Fac"], rr.inputs["Fac"]); rl_.new(rr.outputs["Color"], rb.inputs["Base Color"])

trim = flat_mat("Madera", (0.09, 0.055, 0.03, 1), 0.85)
glass = flat_mat("Vidrio", (0.02, 0.025, 0.03, 1), 0.15)

def hbox(name, loc, size, mat, rx=0.0):
    o = box(name, loc, size, mat)
    o.rotation_euler.x = rx
    o.parent = pivot
    return o

H0 = 0.0
hbox("casa", (0, 0, 1.6), (9, 6, 3.2), wall)
# hastiales triangulares
for sx in (-1, 1):
    top = 3.2 + 3.0 * math.tan(math.radians(21))
    vs = []
    for dx in (-0.1, 0.1):
        x = sx * 4.5 + dx
        vs += [(x, -3.0, 3.2), (x, 3.0, 3.2), (x, 0.0, top)]
    fs = [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
    me = bpy.data.meshes.new("hastial"); me.from_pydata(vs, [], fs); me.update()
    g = bpy.data.objects.new("hastial", me); scene.collection.objects.link(g)
    g.data.materials.append(wall); g.parent = pivot
# techo de dos aguas con alero amplio
for side in (-1, 1):
    r = hbox("techo", (0, side * 2.0, 3.85), (10.4, 4.9, 0.06), roofm, side * math.radians(-21))
# corredor al frente: techo más bajo, postes y piso
hbox("corredor_techo", (0, -4.6, 2.75), (10.4, 2.6, 0.05), roofm, math.radians(8))
hbox("corredor_piso", (0, -4.4, 0.12), (9.6, 2.6, 0.24), flat_mat("Piso", (0.32, 0.26, 0.2, 1), 0.9))
for px_ in (-4.5, -1.5, 1.5, 4.5):
    hbox("poste", (px_, -5.5, 1.35), (0.16, 0.16, 2.5), trim)
hbox("baranda", (-3.0, -5.5, 0.85), (3.0, 0.08, 0.08), trim)
hbox("baranda2", (3.0, -5.5, 0.85), (3.0, 0.08, 0.08), trim)
hbox("puerta", (0.6, -3.02, 1.05), (1.0, 0.06, 2.1), trim)
for wx in (-2.8, 3.0):
    hbox("marco", (wx, -3.03, 1.8), (1.4, 0.05, 1.1), trim)
    hbox("vidrio", (wx, -3.06, 1.8), (1.15, 0.03, 0.85), glass)
for wy in (-1.2, 1.4):
    hbox("marco_l", (-4.53, wy, 1.8), (0.05, 1.2, 1.0), trim)
# ---------- Alrededores de la casa ----------
_piv_rot = math.radians(-24)
def local_ground(lx, ly):
    wx = hx + lx * math.cos(_piv_rot) - ly * math.sin(_piv_rot)
    wy = hy + lx * math.sin(_piv_rot) + ly * math.cos(_piv_rot)
    return height(wx, wy) - hz

def wood_mat(name, base, dark):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nn = m.node_tree.nodes; ll = m.node_tree.links
    b = nn["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.85
    tc_ = nn.new("ShaderNodeTexCoord")
    mp = nn.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.0, 1.0, 14.0)
    ll.new(tc_.outputs["Object"], mp.inputs["Vector"])
    nz = nn.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 9.0; nz.inputs["Detail"].default_value = 9
    ll.new(mp.outputs[0], nz.inputs["Vector"])
    rp = nn.new("ShaderNodeValToRGB")
    rp.color_ramp.elements[0].color = dark; rp.color_ramp.elements[1].color = base
    ll.new(nz.outputs["Fac"], rp.inputs["Fac"]); ll.new(rp.outputs["Color"], b.inputs["Base Color"])
    bp = nn.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.4
    ll.new(nz.outputs["Fac"], bp.inputs["Height"]); ll.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

plank = wood_mat("Tabla", (0.3, 0.21, 0.13, 1), (0.1, 0.065, 0.04, 1))
logm = wood_mat("Lena", (0.2, 0.13, 0.08, 1), (0.06, 0.04, 0.025, 1))

# tanque negro de plástico con costillas y tapa
tvs, tfs = [], []
NS, NR = 48, 10
for j in range(NR + 1):
    z = 1.7 * j / NR
    for i in range(NS):
        a = i / NS * 6.2832
        r = 0.72 + (0.025 if (j % 2 == 1 and 0 < j < NR) else 0.0) - (0.04 * (1 - (1 - (j / NR - 1) ** 2)) if j == NR else 0)
        tvs.append((5.7 + r * math.cos(a), 1.6 + r * math.sin(a), z))
for j in range(NR):
    for i in range(NS):
        a_, b_ = j * NS + i, j * NS + (i + 1) % NS
        tfs.append((a_, b_, b_ + NS, a_ + NS))
top0 = len(tvs); tvs.append((5.7, 1.6, 1.82))
for i in range(NS):
    tfs.append((NR * NS + i, NR * NS + (i + 1) % NS, top0))
tme = bpy.data.meshes.new("tanque"); tme.from_pydata(tvs, [], tfs); tme.update()
for pg in tme.polygons: pg.use_smooth = True
tk = bpy.data.objects.new("tanque", tme); scene.collection.objects.link(tk)
tk.data.materials.append(flat_mat("Tanque", (0.018, 0.018, 0.02, 1), 0.38)); tk.parent = pivot

# leñera: troncos apilados bajo el alero
for row in range(5):
    for k in range(7 - row // 2):
        y0 = -0.4 + k * 0.17 + (0.085 if row % 2 else 0) + random.uniform(-0.02, 0.02)
        z0 = 0.09 + row * 0.15
        r_ = random.uniform(0.06, 0.085)
        o = limb(Vector((5.15 + random.uniform(-0.05, 0.05), y0 - 1.9, z0)), Vector((6.05 + random.uniform(-0.08, 0.08), y0 - 1.9, z0 + random.uniform(-0.02, 0.02))), r_, r_ * 0.95, 7)
        o.data.materials.append(logm); o.parent = pivot

# dos cajas de madera de tablas, una encima de otra, y un saco
def crate(cx, cy, cz, sz, rot):
    for side in range(4):
        for k in range(4):
            zz_ = cz + 0.04 + k * sz / 4
            a = rot + side * math.pi / 2
            ox, oy = math.cos(a) * sz / 2, math.sin(a) * sz / 2
            o = box("tabla", (cx + ox, cy + oy, zz_ + sz / 8), (0.025 if side % 2 == 0 else sz, sz if side % 2 == 0 else 0.025, sz / 4 - 0.025), plank)
            o.rotation_euler.z = rot; o.parent = pivot
    for k in (-1, 1):
        for j in (-1, 1):
            o = box("esquina", (cx + k * sz / 2 * math.cos(rot) - j * sz / 2 * math.sin(rot), cy + k * sz / 2 * math.sin(rot) + j * sz / 2 * math.cos(rot), cz + sz / 2), (0.05, 0.05, sz), plank)
            o.parent = pivot
crate(3.9, -6.4, local_ground(3.9, -6.4), 0.55, 0.3)
crate(3.95, -6.35, local_ground(3.9, -6.4) + 0.56, 0.5, 0.55)
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.32, location=(4.7, -6.6, local_ground(4.7, -6.6) + 0.22))
sk = bpy.context.object; sk.scale = (1.0, 0.8, 0.75); sk.data.materials.append(flat_mat("Saco", (0.42, 0.36, 0.25, 1), 0.95)); sk.parent = pivot
for pg in sk.data.polygons: pg.use_smooth = True

# matas de plátano junto a la casa
banana_leaf = bpy.data.materials.new("HojaPlatano"); banana_leaf.use_nodes = True
_bn = banana_leaf.node_tree.nodes; _bl = banana_leaf.node_tree.links
_bb = _bn["Principled BSDF"]
_bg = _bn.new("ShaderNodeNewGeometry")
_brp = _bn.new("ShaderNodeValToRGB")
_brp.color_ramp.elements[0].color = (0.05, 0.11, 0.015, 1); _brp.color_ramp.elements[1].color = (0.16, 0.26, 0.04, 1)
_bl.new(_bg.outputs["Random Per Island"], _brp.inputs["Fac"]); _bl.new(_brp.outputs["Color"], _bb.inputs["Base Color"])
_bb.inputs["Roughness"].default_value = 0.5; _bb.inputs["Subsurface Weight"].default_value = 0.2
_bb.inputs["Transmission Weight"].default_value = 0.25
_bb.inputs["Base Color"].default_value = (0.1, 0.18, 0.03, 1)
stem_m = flat_mat("TalloPlatano", (0.07, 0.09, 0.035, 1), 0.75)

dead_leaf = flat_mat("HojaSecaPlatano", (0.22, 0.14, 0.06, 1), 0.85)

def banana_leaf_mesh(base, a, L, W, e0, e1, rnd, torn=0.22, segs=14):
    # hoja de plátano: pecíolo sin lámina, luego la lámina sube y se arquea hacia abajo en la punta
    vs, fs = [], []
    dirh = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-math.sin(a), math.cos(a), 0))
    pos = base.copy(); step = L / segs
    twist = rnd.uniform(-0.35, 0.35)
    for i in range(segs + 1):
        t = i / segs
        e = e0 + (e1 - e0) * t ** 1.4
        if i > 0:
            pos = pos + (dirh * math.cos(e) + Vector((0, 0, math.sin(e)))) * step
        blade = max(0.0, (t - 0.16) / 0.84)
        w = W * (math.sin(math.pi * min(1.0, blade * 1.02)) ** 0.45 if blade > 0 else 0.012)
        sd = (side * math.cos(twist * t) + Vector((0, 0, math.sin(twist * t)))).normalized()
        sag = 0.18 * w
        vs += [tuple(pos - sd * w - Vector((0, 0, sag))), tuple(pos + Vector((0, 0, 0.01))), tuple(pos + sd * w - Vector((0, 0, sag)))]
    for i in range(segs):
        r0_ = i * 3; r1_ = r0_ + 3
        cut = rnd.random() < torn and i > 4
        if not (cut and rnd.random() < 0.5): fs.append((r0_, r0_ + 1, r1_ + 1, r1_))
        if not (cut and rnd.random() >= 0.5): fs.append((r0_ + 1, r0_ + 2, r1_ + 2, r1_ + 1))
    return vs, fs

def banana(lx, ly, seed, hgt=2.4):
    rnd = random.Random(seed)
    gz = local_ground(lx, ly)
    lean = Vector((rnd.uniform(-0.18, 0.18), rnd.uniform(-0.18, 0.18), 0))
    top = Vector((lx, ly, gz + hgt)) + lean
    st = limb(Vector((lx, ly, gz - 0.2)), top, 0.17, 0.11, 10)
    st.data.materials.append(stem_m); st.parent = pivot
    vs, fs = [], []
    n = rnd.randint(8, 10)
    for k in range(n):
        a = k * 2.39996 + rnd.uniform(-0.25, 0.25)
        young = k >= n - 2
        L = rnd.uniform(2.0, 2.7) * (0.8 if young else 1.0)
        W = rnd.uniform(0.34, 0.46)
        e0 = math.radians(rnd.uniform(62, 78) if young else rnd.uniform(38, 60))
        e1 = math.radians(rnd.uniform(-10, 15) if young else rnd.uniform(-70, -35))
        v1, f1 = banana_leaf_mesh(top - Vector((0, 0, 0.05)), a, L, W, e0, e1, rnd)
        b0 = len(vs); vs += v1; fs += [tuple(i + b0 for i in f) for f in f1]
    me = bpy.data.meshes.new("platano"); me.from_pydata(vs, [], fs); me.update()
    for pg in me.polygons: pg.use_smooth = True
    o = bpy.data.objects.new("platano", me); scene.collection.objects.link(o)
    o.data.materials.append(banana_leaf); o.parent = pivot
    # hojas viejas, secas, que cuelgan pegadas al tallo
    dv, dfc = [], []
    for k in range(rnd.randint(2, 4)):
        a = rnd.uniform(0, 6.283)
        h0 = gz + hgt * rnd.uniform(0.55, 0.85)
        base = Vector((lx, ly, h0)) + lean * (h0 - gz) / hgt + Vector((math.cos(a), math.sin(a), 0)) * 0.12
        v1, f1 = banana_leaf_mesh(base, a, rnd.uniform(0.9, 1.4), rnd.uniform(0.1, 0.16), math.radians(-60), math.radians(-88), rnd, torn=0.4, segs=8)
        b0 = len(dv); dv += v1; dfc += [tuple(i + b0 for i in f) for f in f1]
    me = bpy.data.meshes.new("platano_seco"); me.from_pydata(dv, [], dfc); me.update()
    o = bpy.data.objects.new("platano_seco", me); scene.collection.objects.link(o)
    o.data.materials.append(dead_leaf); o.parent = pivot
pass  # sin matas de plátano junto a la casa

# veranera (buganvilia) fucsia en la esquina del corredor
bvs, bfs = [], []
brnd = random.Random(8)
for i in range(2600):
    while True:
        v = Vector((brnd.uniform(-1, 1), brnd.uniform(-1, 1), brnd.uniform(-1, 1)))
        if v.length <= 1: break
    c = Vector((-5.35, -5.6, local_ground(-5.35, -5.6) + 0.95)) + Vector((v.x * 0.9, v.y * 0.75, v.z * 0.95))
    nrm = Vector((brnd.uniform(-1, 1), brnd.uniform(-1, 1), brnd.uniform(-0.2, 1))).normalized()
    sd = nrm.cross(Vector((0.3, 0.2, 1))).normalized(); fw = sd.cross(nrm)
    sz = brnd.uniform(0.05, 0.09)
    b0 = len(bvs)
    bvs += [tuple(c - fw * sz), tuple(c - sd * sz * 0.7), tuple(c + fw * sz), tuple(c + sd * sz * 0.7)]
    bfs.append((b0, b0 + 1, b0 + 2, b0 + 3))
bme = bpy.data.meshes.new("veranera"); bme.from_pydata(bvs, [], bfs); bme.update()
bo = bpy.data.objects.new("veranera", bme); scene.collection.objects.link(bo); bo.parent = pivot
vm = bpy.data.materials.new("Veranera"); vm.use_nodes = True
_vn = vm.node_tree.nodes; _vl = vm.node_tree.links
_vg = _vn.new("ShaderNodeNewGeometry"); _vr = _vn.new("ShaderNodeValToRGB")
_vr.color_ramp.elements[0].position = 0.55; _vr.color_ramp.elements[0].color = (0.03, 0.06, 0.012, 1)
_vr.color_ramp.elements[1].position = 0.6; _vr.color_ramp.elements[1].color = (0.55, 0.02, 0.18, 1)
_vl.new(_vg.outputs["Random Per Island"], _vr.inputs["Fac"]); _vl.new(_vr.outputs["Color"], _vn["Principled BSDF"].inputs["Base Color"])
bo.data.materials.append(vm)

# macetas en el corredor
pot = flat_mat("Maceta", (0.36, 0.12, 0.06, 1), 0.85)
for k, px_ in enumerate((-3.9, -2.2, 2.3, 4.0)):
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.17, radius2=0.22, depth=0.32, location=(px_, -5.25, 0.4))
    o = bpy.context.object; o.data.materials.append(pot); o.parent = pivot
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.26, location=(px_, -5.25, 0.72))
    o = bpy.context.object; o.scale = (1, 1, 0.8 + 0.3 * k % 2); o.data.materials.append(leaf_mat); o.parent = pivot
    for pg in o.data.polygons: pg.use_smooth = True

# ---------- Casitas a lo lejos ----------
def far_house(x, y, rot, wall_col, roof_col, w=7.5, d=5.5):
    z = min(height(x - 4, y), height(x + 4, y), height(x, y - 3), height(x, y + 3)) - 0.2
    pv = bpy.data.objects.new("casa_lejos", None); scene.collection.objects.link(pv)
    pv.location = (x, y, z); pv.rotation_euler.z = math.radians(rot)
    def b(loc, size, mat, rx=0.0):
        o = box("cl", loc, size, mat); o.rotation_euler.x = rx; o.parent = pv; return o
    wm = flat_mat("ParedL", wall_col, 0.9)
    rm_ = flat_mat("TechoL", roof_col, 0.5, 0.4)
    b((0, 0, 1.6), (w, d, 3.2 + 0.4), wm)
    for side in (-1, 1):
        b((0, side * d * 0.3, 3.75), (w + 1.0, d * 0.62, 0.08), rm_, side * math.radians(-20))
    b((0, -d / 2 - 0.02, 1.1), (1.0, 0.05, 2.0), trim)
    for wx in (-w * 0.3, w * 0.3):
        b((wx, -d / 2 - 0.03, 1.8), (1.1, 0.04, 0.9), glass)
    b((0, -d / 2 - 1.1, 2.55), (w + 1.0, 2.2, 0.06), rm_, math.radians(8))
    for px_ in (-w / 2, 0, w / 2):
        b((px_, -d / 2 - 2.1, 1.25), (0.16, 0.16, 2.5), trim)
for (hx, hy, hr, hw, hc) in FAR_HOUSES:
    far_house(hx, hy, hr, hw, hc)


# ---------- Cerca de madera junto al camino ----------
post_mat = flat_mat("Poste", (0.07, 0.055, 0.04, 1), 0.95)
yy = 3.0
prev = None
while yy < 34:
    px = path_x(yy) + 1.7 + yy * 0.004
    pz = height(px, yy)
    tilt = random.uniform(-0.05, 0.05)
    p0 = Vector((px, yy, pz - 0.3))
    p1 = Vector((px + tilt, yy, pz + 1.25))
    o = limb(p0, p1, 0.075, 0.065, 6)
    o.data.materials.append(post_mat)
    if prev is not None:
        for hgt in (0.55, 1.05):
            a = Vector((prev.x, prev.y, prev.z + hgt))
            b = Vector((px, yy, pz + hgt))
            r = limb(a, b, 0.035, 0.035, 5)
            r.data.materials.append(post_mat)
    prev = Vector((px, yy, pz))
    yy += 3.0 + random.uniform(-0.3, 0.3)

# ---------- Neblina en los valles del fondo ----------
mist_mat = bpy.data.materials.new("Neblina"); mist_mat.use_nodes = True
mn = mist_mat.node_tree.nodes; ml = mist_mat.node_tree.links
for nd in list(mn):
    if nd.type != "OUTPUT_MATERIAL":
        mn.remove(nd)
mout = [nd for nd in mn if nd.type == "OUTPUT_MATERIAL"][0]
mvol = mn.new("ShaderNodeVolumePrincipled")
mvol.inputs["Color"].default_value = (0.92, 0.95, 0.97, 1)
mvol.inputs["Anisotropy"].default_value = 0.5
mgeo = mn.new("ShaderNodeNewGeometry")
mno = mn.new("ShaderNodeTexNoise"); mno.inputs["Scale"].default_value = 0.0011; mno.inputs["Detail"].default_value = 6
ml.new(mgeo.outputs["Position"], mno.inputs["Vector"])
msep = mn.new("ShaderNodeSeparateXYZ"); ml.new(mgeo.outputs["Position"], msep.inputs[0])
mz = mn.new("ShaderNodeMapRange"); mz.inputs[1].default_value = 60.0; mz.inputs[2].default_value = 260.0
mz.inputs[3].default_value = 1.0; mz.inputs[4].default_value = 0.0
ml.new(msep.outputs["Z"], mz.inputs[0])
mnr = mn.new("ShaderNodeMapRange"); mnr.inputs[1].default_value = 0.42; mnr.inputs[2].default_value = 0.68
mnr.inputs[3].default_value = 0.0; mnr.inputs[4].default_value = 0.0016
ml.new(mno.outputs["Fac"], mnr.inputs[0])
mm = mn.new("ShaderNodeMath"); mm.operation = "MULTIPLY"
ml.new(mz.outputs[0], mm.inputs[0]); ml.new(mnr.outputs[0], mm.inputs[1])
ml.new(mm.outputs[0], mvol.inputs["Density"])
ml.new(mvol.outputs[0], mout.inputs["Volume"])
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 4300, 120))
mb = bpy.context.object; mb.scale = (12000, 5600, 300); mb.data.materials.append(mist_mat)

# ---------- Cielo y sol ----------
world = bpy.data.worlds.new("Cielo")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wl = world.node_tree.links
bg = wn["Background"]
sky = wn.new("ShaderNodeTexSky")
sky.sky_type = "NISHITA"
sky.sun_disc = False
sky.sun_elevation = math.radians(SUN_EL)
sky.sun_rotation = math.radians(SUN_ROT)
sky.altitude = 1200
sky.air_density = 1.1
sky.dust_density = 1.8
sky.ozone_density = 2.0
wl.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.3
# El cielo que ve la camara mas luminoso que la luz que da al paisaje
lp = wn.new("ShaderNodeLightPath")
bg2 = wn.new("ShaderNodeBackground"); bg2.inputs["Strength"].default_value = 0.62
wtc = wn.new("ShaderNodeTexCoord")
wsp = wn.new("ShaderNodeSeparateXYZ"); wl.new(wtc.outputs["Generated"], wsp.inputs[0])
wdz = wn.new("ShaderNodeMath"); wdz.operation = "MAXIMUM"; wdz.inputs[1].default_value = 0.02
wl.new(wsp.outputs["Z"], wdz.inputs[0])
wpx = wn.new("ShaderNodeMath"); wpx.operation = "DIVIDE"; wl.new(wsp.outputs["X"], wpx.inputs[0]); wl.new(wdz.outputs[0], wpx.inputs[1])
wpy = wn.new("ShaderNodeMath"); wpy.operation = "DIVIDE"; wl.new(wsp.outputs["Y"], wpy.inputs[0]); wl.new(wdz.outputs[0], wpy.inputs[1])
wcomb = wn.new("ShaderNodeCombineXYZ"); wl.new(wpx.outputs[0], wcomb.inputs[0]); wl.new(wpy.outputs[0], wcomb.inputs[1])
wsc = wn.new("ShaderNodeVectorMath"); wsc.operation = "MULTIPLY"; wsc.inputs[1].default_value = (0.25, 1.4, 1.0)
wl.new(wcomb.outputs[0], wsc.inputs[0])
wno = wn.new("ShaderNodeTexNoise"); wno.inputs["Scale"].default_value = 1.3; wno.inputs["Detail"].default_value = 12; wno.inputs["Roughness"].default_value = 0.62
wno.inputs["Distortion"].default_value = 0.6
wl.new(wsc.outputs[0], wno.inputs["Vector"])
wcr = wn.new("ShaderNodeMapRange"); wcr.inputs[1].default_value = 0.52; wcr.inputs[2].default_value = 0.78
wcr.inputs[3].default_value = 0.0; wcr.inputs[4].default_value = 0.55
wl.new(wno.outputs["Fac"], wcr.inputs[0])
whz = wn.new("ShaderNodeMapRange"); whz.inputs[1].default_value = 0.02; whz.inputs[2].default_value = 0.12
wl.new(wsp.outputs["Z"], whz.inputs[0])
wam = wn.new("ShaderNodeMath"); wam.operation = "MULTIPLY"; wl.new(wcr.outputs[0], wam.inputs[0]); wl.new(whz.outputs[0], wam.inputs[1])
wci = wn.new("ShaderNodeMix"); wci.data_type = "RGBA"
wci.inputs[7].default_value = (1.15, 1.12, 1.05, 1)
wl.new(wam.outputs[0], wci.inputs[0]); wl.new(sky.outputs["Color"], wci.inputs[6])
wl.new(wci.outputs[2], bg2.inputs["Color"])
wmix = wn.new("ShaderNodeMixShader")
wl.new(lp.outputs["Is Camera Ray"], wmix.inputs[0])
wl.new(bg.outputs[0], wmix.inputs[1]); wl.new(bg2.outputs[0], wmix.inputs[2])
wl.new(wmix.outputs[0], wn["World Output"].inputs["Surface"])
world.mist_settings.start = 60
world.mist_settings.depth = 8500
world.mist_settings.falloff = "LINEAR"

sun_data = bpy.data.lights.new("Sol", "SUN")
sun_data.energy = 4.6
sun_data.angle = math.radians(1.2)
sun_data.color = (1.0, 0.87, 0.7)
sun = bpy.data.objects.new("Sol", sun_data)
scene.collection.objects.link(sun)
# sol de lado y algo de frente, para contraluz en el pasto
sun.rotation_euler = (math.radians(90 - SUN_EL), 0, math.radians(180 - SUN_ROT))

# ---------- Camara ----------
cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 35
cam_data.shift_y = 0.1
cam_data.dof.use_dof = True
cam_data.dof.focus_distance = 70
cam_data.dof.aperture_fstop = 4.0
cam_data.clip_end = 20000
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
cx, cy = 0.0 + 0.04 * (FRAME - 1), -6.0
cam.location = (cx, cy, height(cx, cy) + 2.5)
cam.rotation_euler = (math.radians(87.2), 0, math.radians(3.0))
scene.camera = cam

# Casitas lejanas colocadas por su lugar en la foto: un rayo desde la cámara hasta el suelo
def ground_at(u, v):
    from mathutils import Matrix
    fr = cam_data.view_frame(scene=scene)  # arriba-der, abajo-der, abajo-izq, arriba-izq
    tr_, br_, bl_, tl_ = fr
    p = tl_ + (tr_ - tl_) * u + (bl_ - tl_) * v
    d = (cam.rotation_euler.to_matrix() @ p).normalized()
    o = Vector(cam.location)
    t = 3.0
    while t < 4000:
        q = o + d * t
        if q.z < height(q.x, q.y):
            return q
        t += max(0.5, t * 0.01)
    return None
if "--tree" in sys.argv:
    tx, ty, _ = spots[0]
    cam.location = (tx - 2, ty - 24, height(tx, ty) + 5)
    cam.rotation_euler = (math.radians(88), 0, 0)
    cam_data.dof.use_dof = False

# ---------- Render ----------
r = scene.render
r.engine = "CYCLES"
r.resolution_x, r.resolution_y = RX, RY
r.resolution_percentage = 100
r.filepath = OUT
r.image_settings.file_format = "PNG"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = False
scene.cycles.device = "CPU"
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 1
scene.cycles.transmission_bounces = 2
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.02
scene.cycles.sample_clamp_indirect = 4
scene.cycles.volume_step_rate = 3.0
scene.cycles.volume_max_steps = 256
scene.cycles.volume_bounces = 2
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Base Contrast"
scene.view_settings.exposure = 0.2
scene.frame_set(FRAME)

# Neblina por distancia con el pase de niebla
vl = scene.view_layers[0]
vl.use_pass_mist = True
vl.use_pass_z = True
scene.use_nodes = True
ct = scene.node_tree
for nd in list(ct.nodes):
    ct.nodes.remove(nd)
rl = ct.nodes.new("CompositorNodeRLayers")
comp = ct.nodes.new("CompositorNodeComposite")
mix = ct.nodes.new("CompositorNodeMixRGB")
mix.inputs[2].default_value = (0.6, 0.7, 0.7, 1)
curve = ct.nodes.new("CompositorNodeMath")
curve.operation = "MULTIPLY"
curve.inputs[1].default_value = 0.8
curve.use_clamp = True
ct.links.new(rl.outputs["Mist"], curve.inputs[0])
geo = ct.nodes.new("CompositorNodeMath")
geo.operation = "LESS_THAN"
geo.inputs[1].default_value = 0.999
ct.links.new(rl.outputs["Mist"], geo.inputs[0])
fac = ct.nodes.new("CompositorNodeMath")
fac.operation = "MULTIPLY"
ct.links.new(curve.outputs[0], fac.inputs[0])
ct.links.new(geo.outputs[0], fac.inputs[1])
ct.links.new(fac.outputs[0], mix.inputs[0])
ct.links.new(rl.outputs["Image"], mix.inputs[1])
glare = ct.nodes.new("CompositorNodeGlare")
glare.glare_type = "FOG_GLOW"
glare.quality = "MEDIUM"
glare.mix = -0.85
glare.threshold = 0.9
ct.links.new(mix.outputs[0], glare.inputs[0])
ct.links.new(glare.outputs[0], comp.inputs[0])

if "--debug" in sys.argv:
    dg = bpy.context.evaluated_depsgraph_get()
    ev = near.evaluated_get(dg)
    psys = ev.particle_systems[0]
    L = []
    for p in psys.particles[:4000]:
        k = p.hair_keys
        if len(k) > 1:
            L.append((k[-1].co - k[0].co).length)
    L.sort()
    print("LEN", L[:3], L[-5:], len(psys.particles))
    raise SystemExit
# Mapa de profundidad (cerca = blanco) para el efecto de parallax en la web
dv = ct.nodes.new("CompositorNodeMath"); dv.operation = "DIVIDE"; dv.inputs[0].default_value = 5.0; dv.use_clamp = True
ct.links.new(rl.outputs["Depth"], dv.inputs[1])
fo = ct.nodes.new("CompositorNodeOutputFile")
fo.base_path = OUT.rsplit("/", 1)[0]
fo.format.file_format = "PNG"; fo.format.color_mode = "BW"; fo.format.color_depth = "16"
fo.format.color_management = "OVERRIDE"
fo.format.view_settings.view_transform = "Standard"
fo.format.view_settings.look = "None"
fo.format.view_settings.exposure = 0.0
fo.file_slots[0].path = OUT.rsplit("/", 1)[1].replace(".png", "_depth_")
fo.file_slots.new(OUT.rsplit("/", 1)[1].replace(".png", "_mist_"))
ct.links.new(dv.outputs[0], fo.inputs[0])
ct.links.new(rl.outputs["Mist"], fo.inputs[1])
if "--fly" in sys.argv:
    # Vuelo de grúa: la cámara sube despacio y se inclina hacia el valle, para usarlo con el scroll
    NF = int(sys.argv[sys.argv.index("--fly") + 1])
    z0 = cam.location.z
    for f in range(1, NF + 1):
        t = (f - 1) / max(1, NF - 1)
        e = t * t * (3 - 2 * t)
        cam.location = (cx + 0.6 * e, cy + 3.0 * e, z0 + 6.5 * e)
        cam.rotation_euler = (math.radians(87.2 - 4.2 * e), 0, math.radians(3.0 - 1.0 * e))
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_euler", frame=f)
    scene.frame_start, scene.frame_end = 1, NF
    r.filepath = OUT.rsplit("/", 1)[0] + "/f_"
    bpy.ops.render.render(animation=True)
    print("LISTO", OUT)
else:
    bpy.ops.render.render(write_still=True)
    print("LISTO", OUT)
