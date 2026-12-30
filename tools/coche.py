"""Modela los coches en Blender y los deja en carros/models/<nombre>.bin

Uso:  python tools/coche.py            (necesita el paquete `bpy`)
      python tools/coche.py --foto DIR (además saca una foto de estudio)

Coordenadas de este archivo: las del juego (x lado, y arriba, z adelante).
"""
import json, math, os, struct, sys
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'carros', 'models')
MATS = ['paint', 'glass', 'dark', 'chrome', 'head', 'tail', 'white', 'stripe', 'decal', 'rubber', 'caliper']
WHEEL_R, WHEEL_W, WHEEL_X, FRONT_Z, REAR_Z, ARCH = 0.47, 0.42, 0.88, 1.38, -1.32, 0.53

# Estaciones a lo largo del coche:
#  z, fondo, ancho, altura del ancho máximo, ancho hombro, alto hombro,
#  ancho base ventana, alto base, ancho borde techo, alto borde, alto centro
GT = [
    (-2.24, .46, .74, .72, .70, .92, .52, 1.00, .34, 1.02, 1.03),
    (-2.12, .34, .90, .72, .86, 1.00, .66, 1.09, .40, 1.11, 1.12),
    (-1.80, .26, 1.01, .70, .97, 1.04, .75, 1.13, .46, 1.16, 1.17),
    (-1.45, .24, 1.07, .68, 1.01, 1.04, .80, 1.13, .52, 1.17, 1.19),
    (-1.05, .24, 1.04, .66, .96, 1.00, .80, 1.07, .60, 1.33, 1.37),
    (-0.66, .24, .98, .64, .91, .94, .80, 1.01, .60, 1.46, 1.51),
    (-0.30, .24, .95, .62, .89, .91, .80, .98, .60, 1.50, 1.56),
    (-0.22, .24, .95, .62, .89, .91, .80, .98, .60, 1.50, 1.56),
    (0.06, .24, .95, .62, .89, .91, .80, .98, .59, 1.46, 1.52),
    (0.45, .24, .96, .62, .90, .92, .80, .98, .66, 1.25, 1.29),
    (0.82, .24, .98, .62, .92, .93, .78, 1.01, .60, 1.04, 1.07),
    (1.20, .24, 1.03, .66, .97, .97, .70, 1.04, .40, 1.04, 1.05),
    (1.62, .24, 1.02, .66, .95, .93, .66, .97, .38, .97, .98),
    (2.00, .26, .94, .56, .86, .80, .60, .85, .34, .86, .87),
    (2.20, .32, .82, .52, .74, .68, .50, .72, .28, .73, .74),
    (2.27, .42, .66, .52, .60, .62, .40, .65, .22, .66, .66),
]
# El Vórtice: cuña más baja, cabina adelantada y cola alta.
CUNA = [
    (-2.24, .46, .86, .80, .82, 1.05, .62, 1.14, .40, 1.16, 1.17),
    (-2.12, .34, 1.00, .78, .96, 1.12, .74, 1.20, .46, 1.22, 1.23),
    (-1.80, .26, 1.08, .74, 1.03, 1.12, .80, 1.21, .50, 1.23, 1.24),
    (-1.45, .24, 1.10, .72, 1.04, 1.08, .82, 1.17, .52, 1.20, 1.22),
    (-1.05, .24, 1.04, .66, .96, .98, .80, 1.05, .60, 1.27, 1.30),
    (-0.55, .24, .95, .60, .88, .88, .80, .95, .60, 1.39, 1.43),
    (-0.22, .24, .93, .58, .87, .86, .80, .93, .60, 1.42, 1.47),
    (-0.14, .24, .93, .58, .87, .86, .80, .93, .60, 1.42, 1.47),
    (0.20, .24, .94, .58, .88, .87, .80, .93, .59, 1.40, 1.45),
    (0.70, .24, .97, .60, .91, .90, .80, .95, .66, 1.19, 1.22),
    (1.14, .24, 1.01, .62, .95, .93, .78, .99, .60, 1.00, 1.02),
    (1.50, .24, 1.05, .66, .98, .94, .70, .98, .40, .97, .98),
    (1.82, .24, 1.01, .62, .93, .84, .64, .87, .36, .87, .87),
    (2.08, .26, .94, .50, .86, .68, .58, .72, .32, .72, .72),
    (2.22, .30, .84, .44, .76, .56, .50, .59, .28, .59, .59),
    (2.28, .36, .72, .44, .64, .52, .40, .54, .22, .54, .54),
]


def to_bl(p):            # juego -> Blender (z arriba, frente hacia -y)
    return Vector((p[0], -p[2], p[1]))


def to_game(v):
    return (v.x, v.z, -v.y)


def material(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
    return m


def new_object(name, verts, faces, mats, face_mats=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([to_bl(v) for v in verts], [], faces)
    for n in mats:
        me.materials.append(material(n))
    for i, p in enumerate(me.polygons):
        p.material_index = face_mats[i] if face_mats else 0
        p.use_smooth = smooth
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return ob


def apply(ob, mod):
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)


def bevel(ob, width, segments=2):
    m = ob.modifiers.new('bevel', 'BEVEL')
    m.width, m.segments, m.limit_method = width, segments, 'ANGLE'
    apply(ob, m)
    return ob


# --------------------------------------------------------------- carrocería
def shell(table, level):
    """La chapa: anillos unidos, subdivididos, con los cristales en la misma
    superficie. Materiales: 0 pintura, 1 cristal, 2 negro."""
    rings = []
    for z, fondo, w, my, sw, sy, bw, by, rw, ry, cy in table:
        half = [(0, fondo), (w * .72, fondo), (w * .95, fondo + .13), (w, my), (sw, sy),
                (bw, by), (min(bw, rw + .055), max(by, ry - .045)), (rw, ry), (0, cy)]
        ring = [(x, y, z) for x, y in half] + [(-x, y, z) for x, y in reversed(half[1:-1])]
        rings.append(ring)
    n = len(rings[0])
    verts = [v for r in rings for v in r]
    faces, mats = [], []
    cab_from, cab_to = table[3][0], table[10][0]
    roof_from, roof_to = table[5][0], table[8][0]
    pillar = (table[6][0], table[7][0])
    for i in range(len(rings) - 1):
        zm = (table[i][0] + table[i + 1][0]) / 2
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            faces.append((a, b, b + n, a + n))
            j = k if k < 8 else n - 1 - k            # el mismo paño en los dos lados
            m = 0
            if j in (0, 1):
                m = 2
            elif j == 5 and table[4][0] < zm < cab_to:
                m = 2 if pillar[0] < zm < pillar[1] else 1
            elif j == 7 and (cab_from < zm < roof_from or roof_to < zm < cab_to):
                m = 1
            mats.append(m)
    faces.append(tuple(range(n - 1, -1, -1)))
    mats.append(0)
    faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    mats.append(0)
    ob = new_object('shell', verts, faces, ['paint', 'glass', 'dark'], mats)

    bm = bmesh.new()
    bm.from_mesh(ob.data)
    crease = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
    bm.verts.ensure_lookup_table()
    for e in bm.edges:
        i0, k0 = divmod(e.verts[0].index, n)
        i1, k1 = divmod(e.verts[1].index, n)
        j0, j1 = (k0 if k0 <= 8 else n - k0), (k1 if k1 <= 8 else n - k1)
        if j0 == j1 and i0 != i1:                    # líneas a lo largo
            e[crease] = {1: .8, 2: .45, 4: .35, 5: .7, 6: .65, 7: .5}.get(j0, 0)
        elif i0 == i1 and i0 in (0, len(rings) - 1):  # las dos puntas
            e[crease] = .55
    bm.to_mesh(ob.data)
    bm.free()

    sub = ob.modifiers.new('suave', 'SUBSURF')
    sub.levels = sub.render_levels = level
    apply(ob, sub)

    # Huecos de las ruedas: solo por los costados, o partirían el capó. Antes
    # se sube la chapa sobre cada eje para que quede aleta por encima del hueco.
    for v in ob.data.vertices:
        x, y, z = to_game(v.co)
        for wz in (FRONT_Z, REAR_Z):
            d = abs(z - wz)
            if d < .75 and y > .55 and abs(x) > .45:
                k = (1 - (d / .75) ** 2) ** 2 * min(1, (abs(x) - .45) / .35) * min(1, (y - .55) / .3)
                v.co = to_bl((x, y + .11 * k, z))
    ob.data.update()
    for z in (FRONT_Z, REAR_Z):
        for side in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=40 if level > 1 else 20, radius=ARCH, depth=1.0,
                                                location=to_bl((side * 1.12, WHEEL_R, z)), rotation=(0, math.pi / 2, 0))
            cut = bpy.context.active_object
            cut.data.materials.append(material('dark'))
            boo = ob.modifiers.new('hueco', 'BOOLEAN')
            boo.operation, boo.object, boo.solver = 'DIFFERENCE', cut, 'EXACT'
            boo.material_mode = 'TRANSFER'
            apply(ob, boo)
            bpy.data.objects.remove(cut)
    return ob


class Skin:
    """Pega formas planas sobre la chapa, para faros, rejillas y rayas."""

    def __init__(self, ob):
        me = ob.data
        self.tree = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [list(p.vertices) for p in me.polygons])

    def hit(self, origin, direction):
        loc, nor, _, _ = self.tree.ray_cast(to_bl(origin), to_bl(direction).normalized())
        return (loc, nor) if loc else (None, None)

    def patch(self, name, mat, outline, plane, start, lift=.012, cuts=5, uv=False):
        """`outline` es un cuadrilátero en el plano de proyección: 'front' y
        'back' usan (x, y), 'top' usa (x, z), 'left' y 'right' usan (z, y)."""
        a, b, c, d = [Vector((p[0], p[1])) for p in outline]
        verts, faces, uvs, ok = [], [], [], []
        for i in range(cuts + 1):
            for j in range(cuts + 1):
                u, v = i / cuts, j / cuts
                q = (a.lerp(b, u)).lerp(d.lerp(c, u), v)
                origin, direction = {
                    'front': ((q.x, q.y, start), (0, 0, -1)), 'back': ((q.x, q.y, start), (0, 0, 1)),
                    'top': ((q.x, start, q.y), (0, -1, 0)), 'right': ((start, q.y, q.x), (-1, 0, 0)),
                    'left': ((start, q.y, q.x), (1, 0, 0)),
                }[plane]
                loc, nor = self.hit(origin, direction)
                ok.append(loc is not None)
                verts.append(to_game(loc + nor * lift) if loc else (0, 0, 0))
                uvs.append((u, v))
        for i in range(cuts):
            for j in range(cuts):
                q = (i * (cuts + 1) + j, (i + 1) * (cuts + 1) + j, (i + 1) * (cuts + 1) + j + 1, i * (cuts + 1) + j + 1)
                if all(ok[k] for k in q):
                    faces.append(q)
        ob = new_object(name, verts, faces, [mat])
        # La cara hacia fuera, miremos desde donde miremos.
        out = to_bl({'front': (0, 0, 1), 'back': (0, 0, -1), 'top': (0, 1, 0), 'right': (1, 0, 0), 'left': (-1, 0, 0)}[plane])
        if sum((p.normal.dot(out) for p in ob.data.polygons), 0) < 0:
            ob.data.flip_normals()
        if uv:
            layer = ob.data.uv_layers.new()
            for poly in ob.data.polygons:
                for li in poly.loop_indices:
                    layer.data[li].uv = uvs[ob.data.loops[li].vertex_index]
        return ob


def box(name, mat, size, at, rot=(0, 0, 0), round_=.0):
    sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
    R = Matrix.Rotation(rot[2], 3, 'Z') @ Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X')
    pts = [(x * sx, y * sy, z * sz) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    verts = [tuple(R @ Vector(p) + Vector(at)) for p in pts]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = new_object(name, verts, faces, [mat], smooth=False)
    return bevel(ob, round_) if round_ else ob


def revolve(name, mat, profile, segs, center=(0, 0, 0)):
    """Gira un perfil (x a lo ancho, radio) alrededor del eje x."""
    verts, faces = [], []
    for i in range(segs):
        a = i / segs * 2 * math.pi
        for x, r in profile:
            verts.append((center[0] + x, center[1] + r * math.cos(a), center[2] + r * math.sin(a)))
    n = len(profile)
    for i in range(segs):
        for k in range(n - 1):
            a, b = i * n + k, ((i + 1) % segs) * n + k
            faces.append((a, a + 1, b + 1, b))
    return new_object(name, verts, faces, [mat])


# ------------------------------------------------------------------- ruedas
def wheel_parts(fine):
    """Una rueda mirando a +x, centrada en el origen."""
    R, W = WHEEL_R, WHEEL_W / 2
    segs = 36 if fine else 14
    tyre = [(-W, R * .68), (-W, R * .88), (-W * .86, R * .97), (-W * .62, R)]
    if fine:                                                    # surcos
        for x in (-.3, .02, .34):
            tyre += [(W * (x - .06), R), (W * (x - .04), R * .965), (W * (x + .04), R * .965), (W * (x + .06), R)]
    tyre += [(W * .62, R), (W * .86, R * .97), (W, R * .88), (W, R * .68), (W * .86, R * .66)]
    parts = {'tyre': [revolve('tyre', 'rubber', tyre, segs)]}
    parts['disc'] = [revolve('disc', 'dark', [(-.02, .001), (-.02, R * .50), (.03, R * .50), (.03, R * .2), (.05, .001)], segs)]
    parts['caliper'] = [box('caliper', 'caliper', (.07, .24, .11), (.075, .02, -R * .40), round_=.02)] if fine else []

    def rim(style):
        obs = [revolve('barrel', 'chrome', [(-.10, R * .66), (W * .80, R * .66), (W * .96, R * .69), (W * 1.0, R * .65), (W * .90, R * .61), (W * .6, R * .60)], segs),
               revolve('hub', 'chrome', [(W * .55, R * .20), (W * .94, R * .16), (W * 1.02, R * .09), (W * 1.04, .001)], segs // 2)]
        count, width, twist, pair = {'calle': (5, .048, 0, .17), 'radios': (14, .030, 0, 0), 'turbina': (7, .095, .5, 0)}[style]
        for i in range(count):
            for off in ([-pair, pair] if pair else [0]):
                a = i / count * 2 * math.pi + off * .8
                inner, outer = R * .14, R * .63
                lean = off * .55
                pts = []
                for t, x in ((0, W * .90), (.5, W * .72), (1, W * .86)):
                    r = inner + (outer - inner) * t
                    ang = a + lean * t + twist * t
                    pts.append((x, r * math.cos(ang), r * math.sin(ang), ang))
                verts, faces = [], []
                for x, y, z, ang in pts:
                    ty, tz = -math.sin(ang) * width / 2, math.cos(ang) * width / 2
                    verts += [(x, y - ty, z - tz), (x, y + ty, z + tz), (x - .045, y + ty, z + tz), (x - .045, y - ty, z - tz)]
                for s in range(2):
                    for k in range(4):
                        p, q = s * 4 + k, s * 4 + (k + 1) % 4
                        faces.append((p, q, q + 4, p + 4))
                sp = new_object('spoke', verts, faces, ['chrome'], smooth=False)
                obs.append(bevel(sp, .008, 1) if fine else sp)
        return obs

    for style in ('calle', 'radios', 'turbina'):
        parts['rim_' + style] = rim(style)
    return parts


# ------------------------------------------------------------------- coche
def car(name, table, fine):
    level = 2 if fine else 1
    body = shell(table, level)
    skin = Skin(body)
    G = {'body': [body], 'detail': [], 'stripe': [], 'decal': [], 'spoiler': []}
    add = lambda group, ob: G[group].append(ob)
    cuts = 6 if fine else 2
    nose = table[-1][0]
    low = name == 'vortice'

    # Faros afilados, con su aro oscuro, y la parrilla de barras.
    hy = .60 if low else .70
    for s in (-1, 1):
        q = [(s * .34, hy - .02), (s * .72, hy + .03), (s * .70, hy + .13), (s * .42, hy + .07)]
        add('body', skin.patch('faro_borde', 'dark', [(q[0][0] - s * .03, q[0][1] - .03), (q[1][0] + s * .04, q[1][1] - .02), (q[2][0] + s * .03, q[2][1] + .03), (q[3][0] - s * .03, q[3][1] + .03)], 'front', 4, .008, cuts))
        add('body', skin.patch('faro', 'head', q, 'front', 4, .016, cuts))
    gy0, gy1 = (.36, .50) if low else (.40, .66)
    add('body', skin.patch('boca', 'dark', [(-.40, gy0), (.40, gy0), (.30, gy1), (-.30, gy1)], 'front', 4, .01, cuts))
    if fine:
        for i in range(-5, 6):
            x = i * .058
            add('detail', skin.patch('barra', 'chrome', [(x - .007, gy0 + .02), (x + .007, gy0 + .02), (x + .006, gy1 - .02), (x - .006, gy1 - .02)], 'front', 4, .022, 6))
    for s in (-1, 1):
        add('body', skin.patch('toma', 'dark', [(s * .46, .36), (s * .72, .37), (s * .66, .52), (s * .50, .49)], 'front', 4, .01, cuts))
    # Labio delantero y difusor.
    add('body', box('labio', 'dark', (1.66, .05, .36), (0, .30, nose - .12), round_=.02))
    add('body', box('difusor', 'dark', (1.44, .17, .30), (0, .36, -2.08), round_=.03))
    for i in (-2, -1, 1, 2):
        add('detail', box('aleta', 'dark', (.035, .12, .30), (i * .17, .30, -2.14)))
    # Pilotos de lado a lado, matrícula y escapes.
    ty = .98 if low else .90
    add('body', skin.patch('piloto', 'tail', [(-.62, ty - .02), (.62, ty - .02), (.60, ty + .07), (-.60, ty + .07)], 'back', -4, .016, cuts * 2))
    add('detail', skin.patch('placa', 'white', [(-.24, ty - .24), (.24, ty - .24), (.24, ty - .10), (-.24, ty - .10)], 'back', -4, .016, cuts))
    for s in (-1, 1):
        for dx in (0, .19):
            x = s * (.42 + dx)
            tube = revolve('escape', 'chrome', [(0, .05), (0, .078), (.14, .085), (.14, .06)], 14 if fine else 8)
            tube.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))
            tube.data.transform(Matrix.Translation(to_bl((x, .44, -2.16))))
            add('detail', tube)
    # Costados: faldón, salidas de aire, puertas, tiradores y espejos.
    for s in (-1, 1):
        side = 'right' if s > 0 else 'left'
        add('body', box('faldon', 'dark', (.12, .10, 1.70), (s * .97, .30, .03), round_=.03))
        for i in range(3):
            y = .80 - i * .085
            add('detail', skin.patch('branquia', 'dark', [(.70, y), (.90, y - .01), (.88, y + .032), (.70, y + .04)], side, s * 4, .012, 3))
        for z in (.60, -.62):
            add('detail', skin.patch('junta', 'dark', [(z, .40), (z + .016, .40), (z + .016, .94), (z, .94)], side, s * 4, .006, 8))
        add('detail', skin.patch('tirador', 'chrome', [(-.50, .84), (-.30, .84), (-.30, .875), (-.50, .875)], side, s * 4, .018, 3))
        sill = table[10][7]
        add('body', box('pie', 'dark', (.20, .035, .07), (s * .92, sill + .02, .64)))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18 if fine else 8, ring_count=10 if fine else 5, location=to_bl((s * 1.06, sill + .08, .62)))
        cup = bpy.context.active_object
        cup.scale = (.14, .10, .08)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        cup.data.materials.append(material('paint'))
        bpy.ops.object.shade_smooth()
        add('body', cup)
        add('decal', skin.patch('vinilo', 'decal', [(-.62, .50), (.56, .50), (.56, .84), (-.62, .84)], side, s * 4, .012, 10, uv=True))
    # Salidas de aire del capó.
    for s in (-1, 1):
        add('detail', skin.patch('capo', 'dark', [(s * .46, 1.30), (s * .60, 1.28), (s * .54, 1.66), (s * .46, 1.66)], 'top', 4, .01, cuts))
    # Rayas: capó, techo y maletero.
    for x0, x1 in ((.10, .30), (-.30, -.10)):
        for z0, z1 in ((table[10][0] + .06, nose - .10), (table[5][0] + .02, table[8][0] - .02), (-2.14, table[3][0] - .04)):
            add('stripe', skin.patch('raya', 'stripe', [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], 'top', 4, .014, 14 if fine else 5))
    # Alerón: plano con perfil, orejas y dos patas curvadas.
    y = table[1][10] + .30
    wide = 2.14 if low else 1.94
    prof = [(-.20, 0), (-.12, .045), (.02, .055), (.20, .01), (.02, -.005)]
    verts = [(sx * wide / 2, y + py - px * .10, -1.98 + px) for sx in (-1, 1) for px, py in prof]
    k = len(prof)
    faces = [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)] + [tuple(range(k - 1, -1, -1)), tuple(range(k, 2 * k))]
    add('spoiler', new_object('ala', verts, faces, ['dark' if not low else 'paint'], smooth=False))
    for s in (-1, 1):
        add('spoiler', box('oreja', 'paint', (.045, .20, .46), (s * wide / 2, y + .01, -1.98), round_=.015))
        add('spoiler', box('pata', 'dark', (.06, .36, .13), (s * .52, y - .17, -1.90), rot=(-.35, 0, 0), round_=.015))
    return G


# ---------------------------------------------------------------- exportar
def triangles(obs):
    """Junta objetos por material: {material: (posiciones, normales, uvs)}."""
    out = {}
    for ob in obs:
        me = ob.data
        me.calc_loop_triangles()
        normals = me.corner_normals
        uv = me.uv_layers.active
        for t in me.loop_triangles:
            mat = me.materials[me.polygons[t.polygon_index].material_index].name
            bucket = out.setdefault(mat, ([], [], []))
            for li, vi in zip(t.loops, t.vertices):
                bucket[0].append(to_game(ob.matrix_world @ me.vertices[vi].co))
                bucket[1].append(to_game(Vector(normals[li].vector)))
                bucket[2].append(tuple(uv.data[li].uv) if uv else (0, 0))
    return out


def pack(groups, path):
    header, blob = [], bytearray()

    def pad():
        while len(blob) % 4:
            blob.append(0)

    for group, obs in groups.items():
        for mat, (pos, nor, uvs) in triangles(obs).items():
            seen, index, P, N, U = {}, [], [], [], []
            for p, n, t in zip(pos, nor, uvs):
                key = (tuple(round(c * 1000) for c in p), tuple(round(c * 127) for c in n),
                       tuple(round(c * 1000) for c in t) if mat == 'decal' else (0, 0))
                if key not in seen:
                    seen[key] = len(seen)
                    P += key[0]
                    N += key[1]
                    U += key[2]
                index.append(seen[key])
            assert len(seen) < 65536, f'{group}/{mat} tiene demasiados vértices'
            part = {'group': group, 'mat': mat, 'verts': len(seen), 'tris': len(index) // 3}
            pad(); part['pos'] = len(blob); blob += struct.pack(f'<{len(P)}h', *P)
            pad(); part['nor'] = len(blob); blob += struct.pack(f'<{len(N)}b', *N)
            if mat == 'decal':
                pad(); part['uv'] = len(blob); blob += struct.pack(f'<{len(U)}h', *U)
            pad(); part['idx'] = len(blob); blob += struct.pack(f'<{len(index)}H', *index)
            header.append(part)
    pad()
    head = json.dumps({'parts': header, 'wheel': {'radius': WHEEL_R, 'x': WHEEL_X, 'frontZ': FRONT_Z, 'rearZ': REAR_Z}}, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<I', len(head)) + head + blob)
    print(os.path.basename(path), sum(p['tris'] for p in header), 'triángulos,', os.path.getsize(path), 'bytes')


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)


if __name__ == '__main__':
    os.makedirs(ROOT, exist_ok=True)
    for name, table in (('relampago', GT), ('vortice', CUNA)):
        for suffix, fine in (('', True), ('-lejos', False)):
            clean()
            groups = car(name, table, fine)
            if not fine:
                # De lejos no se ven ni los detalles ni los bajos, las bocas o
                # el aro de los faros: una pieza menos que dibujar cada una.
                groups.pop('detail')
                groups['body'] = [o for o in groups['body'] if not o.name.startswith(('faro_borde', 'toma', 'labio', 'difusor', 'faldon', 'pie'))]
            # La rueda va una sola vez, en su propio grupo.
            for key, obs in wheel_parts(fine).items():
                if fine or key in ('tyre', 'rim_calle', 'rim_radios', 'rim_turbina'):
                    groups[key] = obs
            pack(groups, os.path.join(ROOT, name + suffix + '.bin'))
