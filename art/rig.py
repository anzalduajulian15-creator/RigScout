# Renders the PC picture on the Overview page. Run: pip install bpy && python art/rig.py [draft]
# Everything is modelled here from simple shapes. Coordinates match the 720 x 540 layout in src/ui/app.js.
import bpy, math, random, sys, os
from mathutils import Vector
DRAFT = 'draft' in sys.argv
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'ui', 'art')
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
X = lambda px: px / 10
Y = lambda py: 54 - py / 10

def mat(name, color, metal=0.0, rough=.5, emit=None, power=0, coat=0, trans=0, ior=1.45, alpha=1, bump=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior; b.inputs['Alpha'].default_value = alpha
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = power
    if bump:
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bump[0]; bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump[1]
        c = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = bump[2] if len(bump) > 2 else (1, 1, 1)
        t.links.new(c.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
BLACK = mat('black', (.012, .013, .018), rough=.42, bump=(9, .06)); GLOSS = mat('gloss', (.006, .006, .01), rough=.08, coat=1)
PCB = mat('pcb', (.008, .010, .018), rough=.5, coat=.35); PLATE = mat('plate', (.02, .02, .03), metal=.6, rough=.55, bump=(3, .04))
ALU = mat('alu', (.32, .33, .37), metal=1, rough=.3, bump=(6, .12, (.3, 14, 1))); DARKALU = mat('darkalu', (.05, .052, .062), metal=1, rough=.34, bump=(6, .1, (14, .3, 1)))
FIN = mat('fin', (.10, .105, .12), metal=1, rough=.42); GOLD = mat('gold', (.9, .55, .16), metal=1, rough=.28); STEEL = mat('steel', (.55, .56, .6), metal=1, rough=.2)
GUN = mat('gun', (.13, .135, .16), metal=1, rough=.28); CHIP = mat('chip', (.012, .012, .014), rough=.35); RUB = mat('rubber', (.015, .015, .018), rough=.8); WHITE = mat('print', (.5, .53, .6), rough=.6)
def glow(n, c, p, seen=1.25):
    # Lights the parts around it strongly, but looks its true colour to the camera instead of burning out to white.
    m = mat(n, c, rough=.4, emit=c, power=p); t = m.node_tree; b = t.nodes['Principled BSDF']; lp = t.nodes.new('ShaderNodeLightPath'); mx = t.nodes.new('ShaderNodeMix')
    mx.inputs['A'].default_value = p; mx.inputs['B'].default_value = seen; t.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Factor']); t.links.new(mx.outputs['Result'], b.inputs['Emission Strength']); return m
CYAN, PINK, VIO, LIME, ORG = (.0, .55, 1), (1, .015, .22), (.22, .03, 1), (.16, 1, .04), (1, .22, .01)

def fin(o, m, bevel=0, seg=3, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
        try: o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = True
        except Exception: pass
    return o
def box(x0, y0, x1, y1, z0, z1, m, bevel=.12, rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, (z0 + z1) / 2), rotation=(0, 0, rot)); o = bpy.context.object
    o.scale = (abs(X(x1) - X(x0)), abs(Y(y1) - Y(y0)), z1 - z0); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fin(o, m, bevel)
def cyl(cx, cy, r, z0, z1, m, bevel=.08, v=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r / 10, depth=z1 - z0, location=(X(cx), Y(cy), (z0 + z1) / 2)); return fin(bpy.context.object, m, bevel)
def ring(cx, cy, r, t, z, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=r / 10, minor_radius=t / 10, major_segments=128, minor_segments=16, location=(X(cx), Y(cy), z)); return fin(bpy.context.object, m)
def poly(points, z0, z1, m, bevel=.12):
    n = len(points); v = [(X(x), Y(y), z) for z in (z0, z1) for x, y in points]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new('p'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('p', me); sc.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return fin(o, m, bevel)
def cut(o, cx, cy, r):
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r / 10, depth=40, location=(X(cx), Y(cy), 0)); k = bpy.context.object
    b = o.modifiers.new('cut', 'BOOLEAN'); b.object = k; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; o.modifiers.move(len(o.modifiers) - 1, 0); k.hide_render = True; k.hide_viewport = True; k.display_type = 'WIRE'
def tube(pts, r, m, z=None, order=4):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r / 10; c.bevel_resolution = 10; c.resolution_u = 24; c.use_fill_caps = True
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for p, (co, l, rr) in zip(s.bezier_points, pts):
        p.co = Vector((X(co[0]), Y(co[1]), co[2])); p.handle_left = Vector((X(l[0]), Y(l[1]), l[2])); p.handle_right = Vector((X(rr[0]), Y(rr[1]), rr[2]))
    o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); c.materials.append(m); return o
def text(s, x, y, size, z, m):
    c = bpy.data.curves.new('x', 'FONT'); c.body = s; c.size = size / 10; c.extrude = .01; o = bpy.data.objects.new('x', c); o.location = (X(x), Y(y), z); sc.collection.objects.link(o); c.materials.append(m); return o

def rotor(cx, cy, r, hub, n, m, hubm, sweep=.95, z=0, rim=None):
    """Curved, pitched blades with real thickness, like a moulded fan."""
    objs = []; NR, NC = 22, 10
    for k in range(n):
        base = 2 * math.pi * k / n; v = []; f = []
        for i in range(NR + 1):
            t = i / NR; rad = (hub * .92 + (r - hub * .92) * t) / 10; chord = (2 * math.pi / n) * (.92 - .16 * t) * (1 + .15 * math.sin(math.pi * t)); a0 = base - sweep * t ** 1.25
            for j in range(NC + 1):
                u = j / NC; tip = .10 * chord * max(0, (t - .86) / .14) ** 2 * (1 if u > .5 else -1) * abs(u - .5) * -2
                a = a0 + chord * (u - .5) + tip; h = (u - .5) * -(1.5 - .75 * t) + .28 * math.sin(math.pi * u); v.append((rad * math.cos(a), rad * math.sin(a), h))
        for i in range(NR):
            for j in range(NC): q = i * (NC + 1) + j; f.append((q, q + 1, q + NC + 2, q + NC + 1))
        me = bpy.data.meshes.new('bl'); me.from_pydata(v, [], f); o = bpy.data.objects.new('bl', me); o.location = (X(cx), Y(cy), z); sc.collection.objects.link(o)
        s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .16; s.offset = 0; o.data.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        b = o.modifiers.new('b', 'BEVEL'); b.width = .05; b.segments = 2; objs.append(o)
    objs += [cyl(cx, cy, hub, z - 1.0, z + .95, hubm, .16), cyl(cx, cy, hub * .78, z + .9, z + 1.0, GUN, .04), ring(cx, cy, hub * .86, .5, z + .98, STEEL)]
    if rim: objs.append(ring(cx, cy, r - .6, 1.1, z, rim))
    return objs
def frame(cx, cy, half, color, z0=1.2, z1=4.2):
    o = box(cx - half, cy - half, cx + half, cy + half, z0, z1, BLACK, .35); cut(o, cx, cy, half - 7)
    ring(cx, cy, half - 7.2, 1.7, z1 - .25, glow('rg' + str(cy), color, 16)); ring(cx, cy, half - 3.2, .5, z1 + .02, GUN)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(cx + sx * (half - 8), cy + sy * (half - 8), 5.4, z1 - .2, z1 + .14, RUB, .06); cyl(cx + sx * (half - 8), cy + sy * (half - 8), 3, z1, z1 + .3, STEEL, .06); box(cx + sx * (half - 8) - 2, cy + sy * (half - 8) - .4, cx + sx * (half - 8) + 2, cy + sy * (half - 8) + .4, z1 + .28, z1 + .32, BLACK, 0)
    cyl(cx, cy, 19, z0, z0 + .7, BLACK, .1)
    for a in range(4):
        t = a * math.pi / 2 + .5; L = half - 6; mx, my = cx + math.cos(t) * L / 2, cy + math.sin(t) * L / 2; box(mx - L / 2, my - 2.4, mx + L / 2, my + 2.4, z0, z0 + .5, BLACK, .08, -t)

# ---------------- scene
box(-40, -40, 760, 580, -2.2, -1.6, PLATE, 0)
for i in range(9): box(516, 30 + i * 60, 522, 66 + i * 60, -1.6, -1.45, RUB, .05)
box(10, 12, 508, 530, -1.2, -.5, PCB, .15)
for (x, y) in ((22, 24), (22, 516), (496, 24), (496, 516), (268, 516), (268, 282)): cyl(x, y, 6.5, -.55, -.42, GOLD, .02); cyl(x, y, 4.4, -.45, -.1, STEEL, .08)
TR = mat('trace', (.03, .045, .085), rough=.35, coat=.4)
for i in range(46):  # copper traces: a straight run, a 45 degree jog, then straight again
    x, y = random.uniform(30, 420), random.uniform(230, 500); L = random.uniform(30, 90); w = .55; box(x, y, x + L, y + w, -.5, -.485, TR, 0)
    j = random.choice((-1, 1)) * random.uniform(6, 16); box(x + L + j / 2 - abs(j) * .7, y + j / 2, x + L + j / 2 + abs(j) * .7, y + j / 2 + w, -.5, -.485, TR, 0, -math.copysign(math.pi / 4, j)) if j else 0
    box(x + L + abs(j), y + j, x + L + abs(j) + random.uniform(15, 60), y + j + w, -.5, -.485, TR, 0)
for i in range(230):
    x, y = random.uniform(24, 496), random.uniform(24, 520)
    if 60 < x < 246 and 66 < y < 250: continue
    s = random.choice((1.6, 2.2, 3)); box(x, y, x + s * 1.9, y + s, -.5, -.3, random.choice((CHIP, STEEL, GOLD, CHIP)), .02)
for i in range(16): box(*(lambda x, y: (x, y, x + random.uniform(8, 17), y + random.uniform(8, 14)))(random.uniform(250, 470), random.uniform(440, 505)), -.5, -.2, CHIP, .04)
# power stage heatsinks and I/O cover, with fins
poly([(14, 60), (56, 60), (66, 74), (66, 222), (54, 238), (14, 238)], -.5, 2.6, DARKALU, .2)
for i in range(11): box(24, 82 + i * 13, 60, 88 + i * 13, 2.55, 3.0, GUN, .08)
box(15, 64, 18, 232, 2.5, 2.75, glow('io', VIO, 7), .05)
poly([(72, 22), (252, 22), (252, 44), (240, 56), (84, 56), (72, 46)], -.5, 2.1, DARKALU, .2)
for i in range(16): box(86 + i * 10, 28, 91 + i * 10, 51, 2.05, 2.5, GUN, .06)
for i in range(7): cyl(74 + i * 9, 238, 3.6, -.5, .9, GUN, .08); cyl(262, 72 + i * 15, 4.2, -.5, 1.0, GUN, .08); cyl(262, 72 + i * 15, 3.4, .98, 1.02, STEEL, .02)
for i in range(8): box(272, 70 + i * 14, 286, 81 + i * 14, -.5, .5, CHIP, .06)
# processor socket bracket and pump
box(82, 78, 222, 244, -.5, .25, GUN, .3)
for sx, sy in ((92, 88), (212, 88), (92, 234), (212, 234)): cyl(sx, sy, 7, .2, 1.6, STEEL, .12); box(sx - 5, sy - .7, sx + 5, sy + .7, 1.55, 1.63, BLACK, 0)
cyl(152, 160, 66, .2, 3.6, BLACK, .3, 128); cyl(152, 160, 62, 3.5, 5.0, GUN, .28, 128); cyl(152, 160, 57, 4.9, 5.15, GLOSS, .1, 128)
ring(152, 160, 59.6, 1.5, 5.08, glow('pr', CYAN, 11)); ring(152, 160, 66.2, 1.0, 2.2, glow('pr2', PINK, 7))
# memory slots (empty; sticks are a separate picture so the count can match the real PC)
for i in range(4):
    x = 322 + i * 34; box(x - 5, 56, x + 5, 262, -.5, .7, RUB, .1); box(x - 1.2, 62, x + 1.2, 256, .6, .75, GOLD, 0); box(x - 1.8, 62, x + 1.8, 256, .74, .78, BLACK, 0)
    for yy in (52, 258): box(x - 6.5, yy, x + 6.5, yy + 9, -.5, 1.4, WHITE if i % 2 else GUN, .12)
box(456, 60, 478, 190, -.5, 1.4, RUB, .1)
for i in range(12):
    for j in (0, 1): box(459 + j * 9, 65 + i * 10, 466 + j * 9, 72 + i * 10, 1.35, 1.7, CHIP, .05)
for i in range(12):  # sleeved power cable
    for j in (0, 1): cx = 462.5 + j * 9; tube([((cx, 68.5 + i * 10, 1.6), (cx, 68.5 + i * 10, 0), (cx, 68.5 + i * 10, 4.2)), ((520, 74 + i * 9.4, 1.2 + j * .8), (492, 74 + i * 9.4, 3.4 + j * .8), (540, 74 + i * 9.4, 0))], 3.4, mat('sl', (.02, .02, .03), rough=.75, bump=(60, .4)) if i == 0 and j == 0 else bpy.data.materials['sl'] if 'sl' in bpy.data.materials else BLACK)
# solid state drive with heatsink
box(70, 262, 300, 284, -.5, -.1, PCB, .04); box(78, 260, 290, 286, -.1, 1.0, DARKALU, .16)
for i in range(3): box(86, 264 + i * 7, 282, 267 + i * 7, .95, 1.15, GUN, .05)
box(286, 260, 290, 286, .98, 1.12, glow('sd', ORG, 8), .03); cyl(66, 273, 4, -.5, .1, STEEL, .06)
# chipset cover
poly([(300, 452), (486, 452), (496, 462), (496, 512), (486, 522), (318, 522), (300, 504)], -.5, 1.5, DARKALU, .2); poly([(330, 464), (478, 464), (484, 470), (470, 510), (322, 510), (316, 500)], 1.45, 1.75, GUN, .1); box(312, 455, 480, 457, 1.48, 1.65, glow('ch', LIME, 7), .03)
# graphics card, mounted facing out
G = poly([(20, 306), (34, 294), (196, 294), (206, 300), (300, 300), (310, 294), (478, 294), (500, 312), (500, 420), (482, 440), (330, 440), (320, 434), (206, 434), (196, 440), (36, 440), (20, 424)], 2.6, 6.2, BLACK, .3)
for cx in (96, 260, 424): cut(G, cx, 367, 63.5)
box(26, 300, 494, 434, 1.8, 2.7, CHIP, .1)
for i in range(116): box(30 + i * 4, 302, 31.1 + i * 4, 432, 2.6, 4.0, FIN, 0)
for i in range(4): box(28, 322 + i * 28, 492, 328 + i * 28, 2.7, 4.05, mat('hp%d' % i, (.75, .32, .16), metal=1, rough=.25), .1)
for cx in (96, 260, 424):
    ring(cx, 367, 64, 1.0, 6.2, GUN); cyl(cx, 367, 21, 3.0, 4.2, BLACK, .1)
    for a in range(3): t = a * 2.094 + .4; mx, my = cx + math.cos(t) * 32, 367 + math.sin(t) * 32; box(mx - 32, my - 2.2, mx + 32, my + 2.2, 3.6, 4.2, BLACK, .06, -t)
for a, b in ((178, 342 - 164), (342, 342)):
    poly([(a - 17, 296), (a + 17, 296), (a + 6, 322), (a - 6, 322)], 6.1, 6.6, DARKALU, .1); poly([(a - 17, 438), (a + 17, 438), (a + 6, 412), (a - 6, 412)], 6.1, 6.6, DARKALU, .1)
    box(a - 1, 300, a + 1, 316, 6.55, 6.7, glow('gl%d' % a, CYAN, 9), .02); box(a - 1, 418, a + 1, 434, 6.55, 6.7, glow('gm%d' % a, CYAN, 9), .02)
for x, y in ((30, 304), (490, 310), (30, 430), (488, 424)): cyl(x, y, 3, 6.1, 6.4, STEEL, .06)
box(40, 440.5, 480, 443, 4.6, 5.4, glow('gb', CYAN, 10), .05)
# radiator and its three fans
box(528, 4, 716, 536, -1.6, 1.0, BLACK, .3)
for i in range(130): box(538, 12 + i * 4, 706, 13.2 + i * 4, .9, 1.3, FIN, 0)
FANS = [(622, 96, PINK), (622, 270, VIO), (622, 444, CYAN)]
for cx, cy, c in FANS: frame(cx, cy, 86, c)
# loop: clear tubes with coolant, metal compression fittings
def cool(name, c):
    return mat(name, c, rough=.12, emit=c, power=1.5, coat=1)
COOL = glow('coolant', (.0, .30, .85), 5, .42); cb = COOL.node_tree.nodes['Principled BSDF']; cb.inputs['Base Color'].default_value = (.0, .22, .7, 1); cb.inputs['Roughness'].default_value = .16; cb.inputs['Coat Weight'].default_value = 1; cb.inputs['Coat Roughness'].default_value = .02
def loop(p):
    tube(p, 9, COOL)
z = 7.4
A = [((196, 112, 4.2), (170, 138, 4.2), (214, 94, 5.6)), ((262, 40, z), (232, 48, z), (300, 30, z)), ((440, 30, z), (400, 30, z), (480, 30, z)), ((534, 30, 3), (500, 30, 3), (550, 30, 3))]
B = [((206, 190, 4.2), (180, 176, 4.2), (232, 204, 6)), ((300, 275, z + .2), (262, 262, z + .2), (330, 285, z + .2)), ((440, 285, z + .2), (400, 285, z + .2), (480, 285, z + .2)), ((534, 270, 3), (500, 270, 3), (550, 270, 3))]
loop(A); loop(B)
def fitting(x, y, z0, z1, r=13): cyl(x, y, r, z0, z1, STEEL, .14); cyl(x, y, r + 2, z0, z0 + .9, GUN, .12, 6); ring(x, y, r - .5, .8, z1 - .1, GUN)
def collar(x, y, zc, ang, m=STEEL):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.28, depth=1.7, location=(X(x), Y(y), zc), rotation=(math.pi / 2, 0, ang)); fin(bpy.context.object, m, .12)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.4, depth=.5, location=(X(x), Y(y), zc), rotation=(math.pi / 2, 0, ang)); fin(bpy.context.object, GUN, .08)
collar(209, 99, 5.0, math.radians(-45)); collar(222, 199, 5.2, math.radians(-118)); collar(521, 30, 3.05, math.radians(90)); collar(521, 270, 3.05, math.radians(90)); box(526, 14, 540, 46, .6, 4.4, GUN, .2); box(526, 254, 540, 286, .6, 4.4, GUN, .2)

# ---------------- lights and camera
def area(loc, size, power, color, target=(36, 27, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = color; l.shape = 'RECTANGLE'; l.size, l.size_y = size; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
area((14, 66, 48), (46, 12), 34000, (.92, .95, 1)); area((-16, 20, 26), (8, 50), 19000, (1, .12, .45)); area((90, 34, 26), (8, 50), 17000, (.10, .5, 1)); area((40, -18, 34), (60, 10), 13000, (.42, .22, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .05, .10, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24 if DRAFT else 80; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 7; sc.cycles.transparent_max_bounces = 12; sc.cycles.sample_clamp_indirect = 6
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print(e)
sc.view_settings.exposure = .45
def shoot(name, cx, cy, wpx, hpx, scale, transparent):
    cam.location = (X(cx), Y(cy), 80); cam.data.ortho_scale = max(wpx, hpx) / 10; cam.data.clip_end = 200
    sc.render.resolution_x = round(wpx * scale); sc.render.resolution_y = round(hpx * scale); sc.render.film_transparent = transparent; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
os.makedirs(OUT, exist_ok=True)
S = 1 if DRAFT else 2
shoot('rig', 360, 270, 720, 540, S, False)
for o in list(sc.objects):
    if o.type in ('MESH', 'CURVE', 'FONT'): o.hide_render = True
def sprite(name, make, cx, cy, wpx, hpx):
    objs = make(); shoot(name, cx, cy, wpx, hpx, S, True)
    for o in objs: o.hide_render = True
GBL = mat('gbl', (.04, .042, .055), rough=.26, coat=.8)
def blade(n, c):
    # Frosted blades carrying the ring's light: dim at the hub, bright at the tips.
    m = mat(n, tuple(.16 + .5 * v for v in c), rough=.32, coat=.6, emit=c, power=1); t = m.node_tree; co = t.nodes.new('ShaderNodeTexCoord'); ln = t.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; mr = t.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 2.2; mr.inputs['From Max'].default_value = 7.6; mr.inputs['To Min'].default_value = .05; mr.inputs['To Max'].default_value = .85
    t.links.new(co.outputs['Object'], ln.inputs[0]); t.links.new(ln.outputs['Value'], mr.inputs['Value']); t.links.new(mr.outputs['Result'], t.nodes['Principled BSDF'].inputs['Emission Strength']); return m
for n, c in (('pink', PINK), ('violet', VIO), ('cyan', CYAN)): sprite('fan-' + n, lambda: rotor(622, 270, 76, 23, 9, blade('bl' + n, c), BLACK, z=3), 622, 270, 156, 156)
sprite('gpufan', lambda: rotor(260, 367, 60, 19, 11, GBL, BLACK, sweep=.8, z=5, rim=GBL), 260, 367, 124, 124)
def stick():
    a = box(314, 58, 330, 260, .7, 4.6, GUN, .16); b = box(317.5, 62, 326.5, 256, 4.5, 5.2, mat('bar', (.4, .25, 1), rough=.25, emit=(.24, .05, 1), power=1.15, coat=1), .2)
    return [a, b] + [box(314, 100 + i * 52, 330, 103 + i * 52, 4.55, 5.3, DARKALU, .05) for i in range(3)]
sprite('ram', stick, 322, 159, 26, 212)

# Soft glow around the lights, and small files the app can load quickly.
from PIL import Image, ImageFilter, ImageChops, ImageEnhance
import glob
b = Image.open(os.path.join(OUT, 'rig.png')).convert('RGB'); h, sa, v = b.convert('HSV').split()
mask = ImageChops.multiply(v.point(lambda p: 255 if p > 200 else 0), sa.point(lambda p: 255 if p > 110 else 0)).filter(ImageFilter.GaussianBlur(1)); src = Image.composite(b, Image.new('RGB', b.size), mask); k = b.width / 720
for rad, amt in ((3, .55), (11, .6), (30, .5)): b = ImageChops.screen(b, ImageEnhance.Brightness(src.filter(ImageFilter.GaussianBlur(rad * k))).enhance(amt * (1 + rad / 14)))
rich = lambda i, a: ImageEnhance.Contrast(ImageEnhance.Color(i).enhance(a)).enhance(1.06)
b = rich(b, 1.5); b.save(os.path.join(OUT, 'rig.webp'), quality=88, method=6)
for f in glob.glob(os.path.join(OUT, '*.png')):
    if not f.endswith('rig.png'):
        i = Image.open(f); a = i.getchannel('A'); i = ImageEnhance.Color(i.convert('RGB')).enhance(1.65); i.putalpha(a); i.save(f[:-3] + 'webp', quality=88, method=6)
    os.remove(f)
