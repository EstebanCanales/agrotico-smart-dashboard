# Render fotorrealista de colinas de pasto para el hero (Blender 4.0, Cycles, CPU).
# Uso: blender -b --python render_hills.py -- RES_X RES_Y SAMPLES OUT.png [FRAME]
import bpy, bmesh, math, random, sys
from mathutils import Vector, noise

argv = sys.argv[sys.argv.index("--") + 1:]
RX, RY, SAMPLES, OUT = int(argv[0]), int(argv[1]), int(argv[2]), argv[3]
FRAME = int(argv[4]) if len(argv) > 4 else 1
GRASS = float(argv[5]) if len(argv) > 5 else 1.0

random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def fbm(x, y, oct=5, s=1.0):
    return noise.fractal(Vector((x * s, y * s, 0.37)), 0.5, 2.0, oct, noise_basis="PERLIN_NEW")


def height(x, y):
    # Colinas suaves cerca, capas de lomas en el medio y cordillera al fondo (y = adelante)
    near = 1.0 - min(1.0, max(0.0, (y - 5) / 60))
    rolling = fbm(x + 13.1, y + 7.7, 4, 0.012) * 9.0
    swell = math.sin(y * 0.025 + math.sin(x * 0.01) * 1.8) * 4.0 * (1 - near)
    layers = max(0.0, min(1.0, (y - 60) / 200)) * (10 + 14 * (0.5 + 0.5 * math.sin(x * 0.006 + 1.1)))
    r = fbm(x + 91.0, y + 3.0, 3, 0.0022)
    ridge = max(0.0, min(1.0, (y - 560) / 380)) * (35 + 95 * (1 - abs(r)) ** 1.5)
    fore = near * (1.2 + 1.6 * math.sin(x * 0.05 + 0.6)) - near * 0.004 * x * x * 0.0
    valley = -6.0 * math.exp(-((x + 25) / 70) ** 2) * max(0.0, min(1.0, (y - 40) / 80)) * (1 - max(0.0, min(1.0, (y - 300) / 150)))
    return rolling + swell + layers + ridge + fore + valley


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
    e[0].position = 0.3; e[0].color = (0.03, 0.075, 0.012, 1)
    e[1].position = 0.55; e[1].color = (0.09, 0.19, 0.025, 1)
    e3 = e.new(0.78); e3.color = (0.24, 0.32, 0.06, 1)
    mix = n.new("ShaderNodeMix"); mix.data_type = "FLOAT"
    l.new(big.outputs["Fac"], mix.inputs[2]); l.new(mid.outputs["Fac"], mix.inputs[3]); mix.inputs[0].default_value = 0.4
    l.new(mix.outputs[0], ramp.inputs["Fac"])
    ao = n.new("ShaderNodeAmbientOcclusion"); ao.inputs["Distance"].default_value = 10.0
    l.new(ramp.outputs["Color"], ao.inputs["Color"])
    aom = n.new("ShaderNodeMix"); aom.data_type = "RGBA"; aom.blend_type = "MULTIPLY"; aom.inputs[0].default_value = 0.55
    l.new(ramp.outputs["Color"], aom.inputs[6])
    l.new(ao.outputs["AO"], aom.inputs[7])
    l.new(aom.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.92
    bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.2
    l.new(fine.outputs["Fac"], bump.inputs["Height"])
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
    e[0].position = 0.0; e[0].color = (0.025, 0.06, 0.01, 1)
    e[1].position = 1.0; e[1].color = (0.16, 0.30, 0.03, 1)
    l.new(hi.outputs["Intercept"], ramp.inputs["Fac"])
    var = n.new("ShaderNodeValToRGB")
    v = var.color_ramp.elements
    v[0].position = 0.0; v[0].color = (0.75, 0.95, 0.7, 1)
    v[1].position = 1.0; v[1].color = (1.25, 1.05, 0.65, 1)
    l.new(hi.outputs["Random"], var.inputs["Fac"])
    mul = n.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1.0
    l.new(ramp.outputs["Color"], mul.inputs[6]); l.new(var.outputs["Color"], mul.inputs[7])
    l.new(mul.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.55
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
        e[0].color = (0.02, 0.05, 0.01, 1); e[1].color = (0.11, 0.19, 0.03, 1)
        e3 = e.new(0.85); e3.color = (0.2, 0.24, 0.05, 1)
    l.new(oi.outputs["Random Per Island"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.45 if not dark else 0.9
    tl = n.new("ShaderNodeBsdfTranslucent")
    l.new(ramp.outputs["Color"], tl.inputs["Color"])
    mx = n.new("ShaderNodeMixShader"); mx.inputs[0].default_value = 0.0 if dark else 0.3
    l.new(bsdf.outputs[0], mx.inputs[1]); l.new(tl.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], out.inputs["Surface"])
    return m

# ---------- Terreno ----------
near = grid("Cerca", -80, 80, -1, 140, 240, 220)
far = grid("Lejos", -900, 900, -60, 1400, 300, 230, under=0.6)
for ob in (near, far):
    ob.data.materials.append(ground_mat)

# ---------- Pasto con particulas ----------
near.data.materials.append(grass_material())
mod = near.modifiers.new("pasto", "PARTICLE_SYSTEM")
ps = mod.particle_system.settings
ps.type = "HAIR"
ps.count = int(48000 * GRASS)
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
ps.render_step = 4
ps.child_radius = 0.18
ps.child_roundness = 0.6
# viento: inclina con tangente
ps.tangent_factor = 0.12
ps.tangent_phase = 0.3 + 0.02 * FRAME

# densidad: menos pasto lejos (grupo de vertices)
vg = near.vertex_groups.new(name="densidad")
for v in near.data.vertices:
    y = v.co.y
    a = 1.0 - max(0.0, min(1.0, (y - 14) / 30))
    b = 0.22 * (1.0 - max(0.0, min(1.0, (y - 60) / 70)))
    w = max(a, b) * (1.0 - max(0.0, min(1.0, (abs(v.co.x) - 18 - y * 0.6) / 12)))
    vg.add([v.index], w, "REPLACE")
mod.particle_system.vertex_group_density = "densidad"

# ---------- Arboles ----------
leaf_mat = leaf_material2()
leaf_dark = leaf_material2(True)
trunk_mat = bpy.data.materials.new("Tronco")
trunk_mat.diffuse_color = (0.08, 0.05, 0.03, 1)
trunk_mat.use_nodes = True
trunk_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.045, 0.032, 0.022, 1)
trunk_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9

clouds_tex = bpy.data.textures.new("copa", "CLOUDS")
clouds_tex.noise_scale = 0.38
clouds_tex.noise_depth = 4


def make_tree(seed):
    rnd = random.Random(seed)
    # tronco y ramas cortas que quedan dentro de la copa
    wood = []
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.4, radius2=0.18, depth=6.0, location=(0, 0, 3.0))
    wood.append(bpy.context.object)
    for k in range(rnd.randint(3, 5)):
        ang = rnd.uniform(0, 6.28)
        tilt = rnd.uniform(0.6, 1.0)
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.14, radius2=0.04, depth=3.2,
                                        location=(math.cos(ang) * 1.0, math.sin(ang) * 1.0, 5.2 + rnd.uniform(0, 0.8)),
                                        rotation=(-tilt * math.sin(ang), tilt * math.cos(ang), 0))
        wood.append(bpy.context.object)
    for w in wood:
        w.data.materials.append(trunk_mat)
    # copa: bolas deformadas
    blobs = []
    wide = seed % 2 == 0  # copas anchas como de guanacaste, o redondeadas
    for k in range(rnd.randint(7, 9) if wide else rnd.randint(4, 6)):
        r = rnd.uniform(1.4, 2.4)
        spread = 3.6 if wide else 1.7
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r,
                                              location=(rnd.uniform(-spread, spread), rnd.uniform(-spread, spread),
                                                        (6.0 + rnd.uniform(0, 1.2)) if wide else (5.2 + rnd.uniform(0, 2.6))))
        bo = bpy.context.object
        if wide:
            bo.scale = (1.15, 1.15, 0.62)
        d = bo.modifiers.new("d", "DISPLACE")
        d.texture = clouds_tex
        d.strength = 1.3
        bpy.ops.object.modifier_apply(modifier="d")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        blobs.append(bo)
    # hojas: cuadritos sobre la superficie de la copa, en una sola malla
    verts, faces = [], []
    for bo in blobs:
        me = bo.data
        me.calc_loop_triangles()
        tris = list(me.loop_triangles)
        areas = [t.area for t in tris]
        tot = sum(areas)
        nleaf = int(tot * 95)
        cum = []
        acc = 0.0
        for ar in areas:
            acc += ar
            cum.append(acc)
        import bisect
        for i in range(nleaf):
            t = tris[min(len(tris) - 1, bisect.bisect_left(cum, rnd.random() * tot))]
            a, b2, c = (me.vertices[v].co for v in t.vertices)
            u, v = rnd.random(), rnd.random()
            if u + v > 1:
                u, v = 1 - u, 1 - v
            p = a + (b2 - a) * u + (c - a) * v
            nrm = t.normal
            p = p + nrm * rnd.uniform(-0.35, 0.25)
            # orientacion: mezcla de la normal y algo al azar
            dvec = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 1))) + nrm * 0.8
            dvec.normalize()
            side = dvec.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))).normalized()
            fwd = side.cross(dvec).normalized()
            sz = rnd.uniform(0.13, 0.26)
            base = len(verts)
            verts += [p - side * sz * 0.45, p + fwd * sz * 0.5, p + side * sz * 0.45, p - fwd * sz * 0.5]
            faces.append((base, base + 1, base + 2, base + 3))
        cen = sum((vv.co for vv in me.vertices), Vector()) / len(me.vertices)
        for vv in me.vertices:
            vv.co = cen + (vv.co - cen) * 0.86
    lm = bpy.data.meshes.new(f"hojas{seed}")
    lm.from_pydata([tuple(v) for v in verts], [], faces)
    lo = bpy.data.objects.new(f"hojas{seed}", lm)
    scene.collection.objects.link(lo)
    lo.data.materials.append(leaf_mat)
    for bo in blobs:
        bo.data.materials.append(leaf_dark)
        for pg in bo.data.polygons:
            pg.use_smooth = True
    bpy.ops.object.select_all(action="DESELECT")
    for o in wood + blobs + [lo]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = lo
    bpy.ops.object.join()
    tree = bpy.context.object
    tree.name = f"arbol{seed}"
    tree.location = (0, -5000, 0)
    return tree


bases = [make_tree(s) for s in range(5)]
spots = []
# bosquecillos en las lomas del medio y una hilera
for cx, cy, n in [(-48, 95, 6), (30, 130, 8), (-10, 170, 5), (70, 210, 10), (-90, 230, 9), (15, 260, 7)]:
    for k in range(n):
        spots.append((cx + random.uniform(-12, 12), cy + random.uniform(-8, 8)))
for k in range(26):
    spots.append((-130 + k * 11 + random.uniform(-2, 2), 300 + random.uniform(-4, 4)))
for (x, y) in spots:
    src = random.choice(bases)
    ob = src.copy()
    scene.collection.objects.link(ob)
    s = random.uniform(0.8, 1.35)
    ob.scale = (s, s, s * random.uniform(0.9, 1.15))
    ob.rotation_euler.z = random.uniform(0, 6.28)
    ob.location = (x, y, height(x, y) - 0.3)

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
sky.sun_elevation = math.radians(23)
sky.sun_rotation = math.radians(72)
sky.altitude = 1200
sky.air_density = 1.1
sky.dust_density = 0.6
sky.ozone_density = 2.0
wl.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.42
# El cielo que ve la camara mas luminoso que la luz que da al paisaje
lp = wn.new("ShaderNodeLightPath")
bg2 = wn.new("ShaderNodeBackground"); bg2.inputs["Strength"].default_value = 0.62
wl.new(sky.outputs["Color"], bg2.inputs["Color"])
wmix = wn.new("ShaderNodeMixShader")
wl.new(lp.outputs["Is Camera Ray"], wmix.inputs[0])
wl.new(bg.outputs[0], wmix.inputs[1]); wl.new(bg2.outputs[0], wmix.inputs[2])
wl.new(wmix.outputs[0], wn["World Output"].inputs["Surface"])
world.mist_settings.start = 15
world.mist_settings.depth = 1500
world.mist_settings.falloff = "QUADRATIC"

sun_data = bpy.data.lights.new("Sol", "SUN")
sun_data.energy = 3.6
sun_data.angle = math.radians(1.2)
sun_data.color = (1.0, 0.93, 0.82)
sun = bpy.data.objects.new("Sol", sun_data)
scene.collection.objects.link(sun)
# sol de lado y algo de frente, para contraluz en el pasto
sun.rotation_euler = (math.radians(90 - 23), 0, math.radians(180 - 72))

# ---------- Camara ----------
cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 32
cam_data.shift_y = 0.1
cam_data.dof.use_dof = True
cam_data.dof.focus_distance = 45
cam_data.dof.aperture_fstop = 5.6
cam_data.clip_end = 5000
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
cx, cy = 0.0 + 0.04 * (FRAME - 1), -6.0
cam.location = (cx, cy, height(cx, cy) + 2.8)
cam.rotation_euler = (math.radians(89.2), 0, 0)
scene.camera = cam
if "--tree" in sys.argv:
    tx, ty = spots[0]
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
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Punchy"
scene.view_settings.exposure = 0.3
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
mix.inputs[2].default_value = (0.74, 0.82, 0.90, 1)
curve = ct.nodes.new("CompositorNodeMath")
curve.operation = "MULTIPLY"
curve.inputs[1].default_value = 1.6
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
bpy.ops.render.render(write_still=True)
print("LISTO", OUT)
