"""Modela en Blender los lugares de Bonao y los deja en carros/models/bonao.bin

Uso:  python tools/edificios.py          (necesita el paquete `bpy`)

Cada lugar está en metros, centrado en su sitio, con la fachada hacia +z,
y arriba, x a la derecha de quien la mira. El color y la sombra de los rincones
van pintados en los vértices: en el juego no cuestan nada.

Las fotos de los sitios solo sirvieron para mirar proporciones y colores; aquí
no hay ninguna. Los murales se dibujan en el juego y son inventados.
"""
import json, math, os, random, struct
from contextlib import contextmanager
import bpy, bmesh
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'carros', 'models', 'bonao.bin')
SCALE = 500            # 2 mm por paso: caben lugares de hasta 65 m de lado a lado
CREMA, BLANCO, GRIS = 0xefe6d2, 0xf4f1ea, 0xb9b6ae
TEJA, MADERA, VIDRIO = 0x9a5a44, 0x6a3428, 0x5b7a92
MENTA, LADRILLO, PASTO = 0x62b893, 0xa8513c, 0x5d8b43
LUZ, ORO = 0xffd28a, 0xb98a3a


class Lugar:
    def __init__(self, name):
        self.name, self.bm, self.palette = name, bmesh.new(), []
        self.tint = self.bm.faces.layers.int.new('tint')
        self.m = Matrix.Identity(4)
        self.panels, self.shadows = [], []
        self.sharp, self.motas = 38, 0

    @contextmanager
    def at(self, x=0, y=0, z=0, rot=0):
        old = self.m
        self.m = old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Y')
        yield
        self.m = old

    def face(self, pts, color, luz=False):
        key = (color, luz)
        if key not in self.palette:
            self.palette.append(key)
        f = self.bm.faces.new([self.bm.verts.new(self.m @ Vector(p)) for p in pts])
        f[self.tint] = self.palette.index(key)
        return f

    def mesh(self, verts, faces, color, luz=False):
        key = (color, luz)
        if key not in self.palette:
            self.palette.append(key)
        vs = [self.bm.verts.new(self.m @ Vector(v)) for v in verts]
        for f in faces:
            if len(set(f)) > 2:
                self.bm.faces.new([vs[i] for i in f])[self.tint] = self.palette.index(key)

    # ---- piezas: `y` es siempre la base
    def box(self, x, y, z, w, h, d, color, luz=False, bottom=False):
        X, Z = w / 2, d / 2
        v = [(x - X, y, z - Z), (x + X, y, z - Z), (x + X, y, z + Z), (x - X, y, z + Z)]
        v += [(a, y + h, c) for a, _, c in v]
        f = [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (4, 7, 6, 5)]
        self.mesh(v, f + ([(0, 1, 2, 3)] if bottom or y > .3 else []), color, luz)

    def lathe(self, x, y, z, profile, segs, color, luz=False, phase=0):
        """Gira un perfil (radio, altura) alrededor del eje vertical."""
        verts, faces, n = [], [], len(profile)
        for i in range(segs):
            a = phase + i / segs * 2 * math.pi
            verts += [(x + r * math.sin(a), y + h, z + r * math.cos(a)) for r, h in profile]
        for i in range(segs):
            for k in range(n - 1):
                a, b = i * n + k, ((i + 1) % segs) * n + k
                if profile[k][0] < 1e-4:
                    faces.append((a, b + 1, a + 1))
                elif profile[k + 1][0] < 1e-4:
                    faces.append((a, b, a + 1))
                else:
                    faces.append((a, b, b + 1, a + 1))
        self.mesh(verts, faces, color, luz)

    def cyl(self, x, y, z, r, h, color, segs=10, top=None, luz=False):
        t = r if top is None else top
        self.lathe(x, y, z, [(r, 0), (t, h), (0, h)], segs, color, luz)

    def dome(self, x, y, z, r, h, color, segs=20, rings=6, luz=False):
        self.lathe(x, y, z, [(r * math.cos(i / rings * math.pi / 2), h * math.sin(i / rings * math.pi / 2)) for i in range(rings)] + [(0, h)], segs, color, luz)

    def ball(self, x, y, z, r, color, segs=14, rings=8, luz=False, flat=1):
        self.lathe(x, y, z, [(0, -r * flat)] + [(r * math.sin(i / rings * math.pi), -r * flat * math.cos(i / rings * math.pi)) for i in range(1, rings)] + [(0, r * flat)], segs, color, luz)

    def extrude(self, shape, z0, z1, color, back=False):
        """Un contorno (x, y), en sentido antihorario visto de frente, con grosor."""
        n = len(shape)
        v = [(x, y, z1) for x, y in shape] + [(x, y, z0) for x, y in shape]
        self.mesh(v, [tuple(range(n))] + ([tuple(range(2 * n - 1, n - 1, -1))] if back else []) + [((i + 1) % n, i, i + n, (i + 1) % n + n) for i in range(n)], color)

    def gable(self, x, y, z, w, h, d, color, eave=.5, thick=.25):
        """Techo a dos aguas con la cumbrera de frente a fondo."""
        W, Z = w / 2 + eave, d / 2 + eave
        drop = h * eave / (w / 2)
        for s in (-1, 1):
            a, b, c, e = (x + s * W, y - drop, z + Z), (x + s * W, y - drop, z - Z), (x, y + h, z - Z), (x, y + h, z + Z)
            top = [(p[0], p[1] + thick, p[2]) for p in (a, b, c, e)]
            q = [a, b, c, e] + top
            f = [(4, 5, 6, 7), (3, 2, 1, 0), (0, 1, 5, 4), (0, 4, 7, 3), (1, 2, 6, 5)]
            self.mesh(q, f if s > 0 else [t[::-1] for t in f], color)

    def window(self, x, y, w, h, frame=BLANCO, glass=VIDRIO, nx=2, ny=2, luz=False, f=.12, out=.1):
        """Ventana en el plano z=0 local, con marco y palillería."""
        self.face([(x - w / 2, y, .03), (x + w / 2, y, .03), (x + w / 2, y + h, .03), (x - w / 2, y + h, .03)], glass, luz)
        for s in (-1, 1):
            self.box(x + s * (w / 2 + f / 2), y - f, out / 2, f, h + 2 * f, out, frame)
        for yy in (y - f, y + h):
            self.box(x, yy, out / 2, w, f, out, frame, bottom=True)
        for i in range(1, nx):
            self.box(x - w / 2 + w * i / nx, y, out / 3, .06, h, out * .6, frame)
        for i in range(1, ny):
            self.box(x, y + h * i / ny - .03, out / 3, w, .06, out * .6, frame, bottom=True)

    def cross(self, x, y, z, h, color=0xe9e4d8):
        self.box(x, y, z, h * .1, h, h * .1, color)
        self.box(x, y + h * .6, z, h * .6, h * .1, h * .1, color, bottom=True)

    def blob(self, x, y, z, r, color, squash=.8, detail=2, rough=.28, seed=0):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=detail, radius=1)
        v = []
        for p in tmp.verts:
            q = p.co * (1 + rough * noise.noise(p.co * 1.7 + Vector((seed * 7.3, seed, 0))))
            v.append((x + q.x * r, y + q.y * r * squash, z + q.z * r))
        self.mesh(v, [tuple(w.index for w in f.verts) for f in tmp.faces], color)
        tmp.free()

    def lamp(self, x, z, h=3.6, color=0x2b3330):
        self.cyl(x, 0, z, .09, h, color, 6, .06)
        self.cyl(x, 0, z, .2, .5, color, 6, .1)
        self.ball(x, h + .22, z, .26, 0xfff0cc, 8, 5, luz=True)

    def letters(self, text, x, y, z, size, color, depth=.5, side=None):
        """Letras macizas con la fuente que trae Blender."""
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.size, cu.extrude, cu.align_x, cu.resolution_u, cu.offset = text, size, depth / 2, 'CENTER', 2, size * .02
        ob = bpy.data.objects.new('t', cu)
        bpy.context.collection.objects.link(ob)
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        v = [(p.co.x + x, p.co.y + y, p.co.z + z) for p in me.vertices]
        flat = [tuple(p.vertices) for p in me.polygons if abs(p.normal.z) > .5]
        rim = [tuple(p.vertices) for p in me.polygons if abs(p.normal.z) <= .5]
        self.mesh(v, flat, color)
        self.mesh(v, rim, side or color)
        bpy.data.objects.remove(ob)

    def panel(self, kind, x, y, z, w, h, rot=0, **more):
        """Un rótulo o mural que el juego dibuja: aquí solo se dice dónde."""
        m = self.m @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Y')
        f = m.to_3x3() @ Vector((0, 0, 1))
        self.panels.append({'id': self.name, 'kind': kind, 'at': [round(c, 2) for c in m.translation], 'rot': round(math.atan2(f.x, f.z), 3), 'w': w, 'h': h, **more})

    def shade(self, x, z, w, d, h):
        """Un bulto que da sombra en el suelo (centro, medidas y altura)."""
        p = self.m @ Vector((x, 0, z))
        f = self.m.to_3x3() @ Vector((0, 0, 1))
        self.shadows.append([round(p.x, 2), round(p.z, 2), w, d, h, round(math.atan2(f.x, f.z), 3)])


# ---------------------------------------------------------------- los sitios
def parque():
    L = Lugar('parque')
    # Suelo: acera, césped y la explanada ovalada en diagonal.
    L.box(-4, 0, 0, 57, .12, 75, 0xc9c1b2)
    L.box(-4, .12, 0, 52, .06, 70, PASTO)

    def oval(cx, cz, rx, rz, turn, y, color, n=40):
        c, s = math.cos(turn), math.sin(turn)
        L.face([(cx + rx * math.sin(a) * c + rz * math.cos(a) * s, y, cz - rx * math.sin(a) * s + rz * math.cos(a) * c) for a in (i / n * 2 * math.pi for i in range(n))], color)
    oval(-1, -3, 14.5, 29, .55, .20, 0xb7ab98)
    oval(-1, -3, 13.9, 28.4, .55, .215, 0xe2d9c8)
    for x, z, w, d in ((-4, 0, 3, 70), (-4, 8, 52, 3)):
        L.face([(x - w / 2, .19, z + d / 2), (x + w / 2, .19, z + d / 2), (x + w / 2, .19, z - d / 2), (x - w / 2, .19, z - d / 2)], 0xd6ccba)

    # La glorieta: gradas, columnas blancas con base azul, anillo y cúpula.
    with L.at(9, .2, 5):
        for r, y in ((7.6, 0), (7.1, .17), (6.6, .34)):
            L.lathe(0, 0, 0, [(r, y), (r, y + .17), (r - .6, y + .17)], 32, 0xe9e5dc)
        L.lathe(0, 0, 0, [(6.05, .51), (0, .515)], 32, 0xeef0ea)
        for k, (big, small, color) in enumerate(((5.2, 1.9, 0x2f7a5b), (4.0, 1.5, 0xb5473a))):
            pts = [((big if i % 2 == 0 else small) * math.sin(a), .53 + k * .012, (big if i % 2 == 0 else small) * math.cos(a)) for i, a in ((i, (i + k) / 16 * 2 * math.pi) for i in range(16))]
            L.face(pts, color)
        for i in range(10):
            a = (i + .5) / 10 * 2 * math.pi
            x, z = 5.6 * math.sin(a), 5.6 * math.cos(a)
            L.lathe(x, .5, z, [(.52, 0), (.52, .3), (.4, .42)], 12, 0x27489b)
            L.lathe(x, .5, z, [(.38, .42), (.35, 2.3), (.32, 4.1)], 12, 0xf6f5f0)
            L.lathe(x, .5, z, [(.32, 4.1), (.5, 4.35), (.5, 4.5)], 12, 0x27489b)
        L.lathe(0, 0, 0, [(5.0, 5.0), (6.25, 5.0), (6.25, 5.3)], 40, 0xf6f5f0)
        L.lathe(0, 0, 0, [(6.27, 5.3), (6.27, 5.85)], 40, 0x27489b)
        L.lathe(0, 0, 0, [(6.25, 5.85), (6.6, 6.0), (6.6, 6.25), (5.9, 6.3)], 40, 0xf6f5f0)
        L.dome(0, 6.3, 0, 5.9, 2.9, 0xf3f3ef, 32, 8)
        L.lathe(0, 0, 0, [(0, 6.6), (5.0, 5.02)], 32, 0x7fa4c4)
        L.cyl(0, 9.15, 0, .3, .7, 0xf6f5f0, 10, .12)
    L.shade(9, 5, 11, 11, 8)

    # Duarte entre dos astas, sobre la cuña de mármol oscuro.
    with L.at(-8, .2, -15, 2.75):
        L.cyl(0, 0, 0, 5.4, .06, 0x6d675d, 32)
        L.extrude([(-1.2, 0), (1.2, 0), (1.0, 2.1), (-1.0, 2.1)], -1, 1, 0x24262b, True)
        L.mesh([(-1.1, 0, 4), (1.1, 0, 4), (1.1, 1.9, 1), (-1.1, 1.9, 1), (-1.1, 0, 1), (1.1, 0, 1)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2)], 0x33363d)
        bronce = 0x6b4a2c
        with L.at(0, 2.1, 0):
            for s in (-1, 1):
                L.cyl(s * .2, 0, s * .08, .19, 1.5, bronce, 8, .23)
                L.cyl(s * .55, 1.35, .05, .12, 1.25, bronce, 7, .17)
            L.lathe(0, 0, 0, [(.52, 1.0), (.46, 1.6), (.56, 2.4), (.5, 2.68), (.17, 2.82), (.17, 2.95)], 12, bronce)
            L.ball(0, 3.16, .02, .25, bronce, 10, 7)
        for s, flag in ((-1, 'do'), (1, 'bonao')):
            L.cyl(s * 3.4, 0, 0, .07, 9.5, 0xd8dade, 6, .05)
            L.ball(s * 3.4, 9.55, 0, .13, ORO, 6, 4)
            cell = lambda u, v: (0xf4f4f4 if .4 < u < .6 or .38 < v < .62 else (0x1c3f94 if (u < .5) == (v > .5) else 0xc8202f)) if flag == 'do' else (0xf4f4f4 if .25 < v < .75 else 0x2f9e5b)
            n = 10
            for i in range(n):
                for j in range(8):
                    p = lambda a, b: (s * 3.4 + .06 + a / n * 2.7, 9.3 - 1.8 * (1 - b / 8) - a / n * .5, .22 * math.sin(a * .8))
                    q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]
                    c = cell((i + .5) / n, (j + .5) / 8)
                    L.face(q, c)
                    L.face(q[::-1], c)
    L.shade(-8, -15, 2, 2, 5)

    # BONAO en grande, de cara a los carros que salen.
    with L.at(18.5, .2, 23, math.pi - .35):
        L.box(0, 0, 0, 11.4, .5, 1.8, 0xe9e5dc)
        for i, (c, color) in enumerate(zip('BONAO', (0xd8342f, 0x1f5fb4, 0xf2b01e, 0x2f9e5b, 0xd8342f))):
            L.letters(c, (i - 2) * 2.15, .5, 0, 3.0, color, .7, 0xf7f5ef)
    L.shade(18.5, 23, 11, 1, 2.6)

    # Bancos, faroles y canteros de hortensias: Bonao es su villa.
    random.seed(4)
    for x, z, r in ((-1, 14, .5), (-7, 5, 1.2), (3, -8, 2.2), (-15, -9, 1.6), (0, -21, 2.6), (12, -6, .4)):
        with L.at(x, .2, z, r):
            L.box(0, .38, 0, 2.2, .1, .6, 0x8a5b38, bottom=True)
            L.box(0, .6, -.3, 2.2, .45, .08, 0x8a5b38, bottom=True)
            for s in (-1, 1):
                L.box(s * .85, 0, 0, .12, .4, .55, 0x33383a)
    for x, z in ((-13, 18), (-20, -5), (-17, -28), (4, -30), (15, -14), (-2, 24), (20, 12), (20, -4)):
        L.lamp(x, z)
    for cx, cz, n in ((20, 14, 7), (20.5, 4, 7), (18, -20, 8), (-18, 6, 8), (-6, 27, 8), (-24, -20, 7)):
        for i in range(n):
            a = i / n * 2 * math.pi
            r = 1.9 if i else 0
            L.blob(cx + r * math.cos(a), .5, cz + r * math.sin(a) * .8, .62 + random.random() * .22, 0x3e7436, .75, 1, .2, i)
            for _ in range(3):
                b, t = random.random() * 6.28, .3 + random.random() * .35
                L.blob(cx + r * math.cos(a) + t * math.cos(b), .95 + random.random() * .12, cz + r * math.sin(a) * .8 + t * math.sin(b), .25, random.choice((0x7f93ee, 0xb98be0, 0xf09ac0, 0x9fb2f5)), .75, 1, .15, i)
    return L


def iglesia():
    L = Lugar('iglesia')
    muro, borde = CREMA, 0xdccfb4
    # Jardín con muro bajo y faroles.
    L.box(-1, 0, -1, 31, .1, 39, PASTO)
    L.box(0, 0, 16.6, 27, .12, 3.6, LADRILLO)
    for x0, z0, x1, z1 in ((-16, -20, 14, -20), (-16, -20, -16, 14), (14, -20, 14, 14)):
        n = round(math.hypot(x1 - x0, z1 - z0) / 5)
        L.box((x0 + x1) / 2, 0, (z0 + z1) / 2, abs(x1 - x0) or .3, .55, abs(z1 - z0) or .3, 0xe9e2d0)
        for i in range(n + 1):
            x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
            L.box(x, 0, z, .5, 1.7, .5, 0xf1ebdc)
            L.box(x, 1.7, z, .62, .1, .62, borde)
            L.ball(x, 1.98, z, .2, LUZ, 6, 4, luz=True)

    # Naves: laterales bajas, central con ventanas altas y techo curvo.
    L.box(0, 0, 1, 15.4, 5.6, 27, muro)
    L.box(0, 5.6, 1, 15.9, .3, 27.4, borde)
    L.box(0, 5.9, 1, 11.4, 2.6, 27, muro)
    L.box(0, 8.4, 1, 12.2, .3, 27.4, borde)
    arc = [(6.1 * math.cos(a), 8.7 + 2.5 * math.sin(a)) for a in (i / 12 * math.pi for i in range(13))]
    L.extrude(arc, -12.6, 14.6, TEJA, True)
    for s in (-1, 1):
        with L.at(s * 7.7, 0, 1, s * math.pi / 2):
            for i in range(7):
                x = -11.4 + i * 3.8
                if i == 3:
                    L.box(x, 0, .15, 2.6, 4.3, .5, 0xd9b26a)
                    L.box(x, 0, .3, 1.7, 3.4, .4, MADERA)
                else:
                    for k in (-.85, .85):
                        L.window(x + k, 1.8, 1.2, 2.3, 0xfaf6ea, VIDRIO, 2, 3)
                if i < 6:
                    L.box(x + 1.9, 0, .25, .45, 5.6, .55, borde)
        with L.at(s * 5.7, 0, 1, s * math.pi / 2):
            for i in range(13):
                L.window(-12 + i * 2, 6.6, 1.3, 1.1, borde, LUZ, 2, 1, luz=True, f=.08)

    # Fachada escalonada con remate curvo, vitral y puerta.
    L.box(-6.0, 0, 15.6, 3.6, 8.6, 3.4, muro)
    L.box(-6.0, 8.6, 15.6, 3.9, .3, 3.7, borde)
    curva = [(-4.8, 0), (4.8, 0), (4.8, 10.6), (3.7, 10.6), (3.7, 11.4)] + [(3.0 * math.cos(a), 11.4 + 1.3 * math.sin(a)) for a in (i / 8 * math.pi for i in range(9))] + [(-3.7, 11.4), (-3.7, 10.6), (-4.8, 10.6)]
    L.extrude(curva, 14, 18, muro, True)
    with L.at(0, 0, 18):
        for x in (-2.6, 2.6):
            L.box(x, 0, .12, .5, 10.2, .25, borde)
        L.box(0, 0, .1, 3.4, 4.2, .3, borde)
        L.box(0, 0, .22, 2.6, 3.6, .3, MADERA)
        L.box(0, 0, .3, .1, 3.6, .3, 0x3d1a14)
        for x, c in ((-1.15, 0x3f8fa8), (0, 0x2f6f9e), (1.15, 0x3f8fa8)):
            L.window(x, 5.1, .72, 4.6, borde, c, 1, 8, f=.14)
        L.box(0, 0, 1.2, 6, .16, 2.2, 0xd9d2c2)
    L.cross(0, 12.7, 16, 2.6)

    # Torre a la derecha: celosía, reloj, campanario y cúpula.
    with L.at(7.3, 0, 14.9):
        L.box(0, 0, 0, 4.8, 15.6, 4.8, muro)
        L.box(0, 15.6, 0, 5.3, .35, 5.3, borde)
        for i in range(4):
            with L.at(0, 0, 0, i * math.pi / 2):
                with L.at(0, 0, 2.4):
                    L.box(0, 3.2, .08, 1.5, 8.6, .16, borde, bottom=True)
                    for k in range(10):
                        for x in (-.36, .36):
                            L.face([(x - .25, 3.45 + k * .84, .175), (x + .25, 3.45 + k * .84, .175), (x + .25, 4.1 + k * .84, .175), (x - .25, 4.1 + k * .84, .175)], 0x4b4a48)
                    disc = lambda r, z: [(r * math.sin(a), 13.7 + r * math.cos(a), z) for a in (-j / 20 * 2 * math.pi for j in range(20))]
                    L.face(disc(1.15, .05), 0x3b3733)
                    L.face(disc(1.0, .08), 0xfdfaf0)
                    L.box(0, 13.66, .1, .08, .82, .05, 0x222222)
                    L.box(.3, 13.66, .1, .62, .08, .05, 0x222222)
                with L.at(0, 0, 1.95):
                    L.box(0, 16.6, .03, 1.5, 2.3, .06, 0x2e2c2b, bottom=True)
                    L.box(0, 17.1, .08, 1.5, .1, .1, borde, bottom=True)
        L.box(0, 15.95, 0, 3.9, 3.6, 3.9, muro)
        L.box(0, 19.55, 0, 4.5, .35, 4.5, borde)
        L.cyl(0, 19.9, 0, 1.5, .6, muro, 16)
        L.ball(0, 21.7, 0, 1.75, 0xb0664c, 20, 10)
        L.cross(0, 23.4, 0, 1.6)
    # Cúpula baja a la izquierda.
    L.cyl(-7.4, 0, 12.6, 2.6, 8.9, muro, 20)
    L.cyl(-7.4, 8.9, 12.6, 2.8, .3, borde, 20)
    L.ball(-7.4, 10.9, 12.6, 2.1, 0xb0664c, 20, 10)

    # El ábside, que es lo que se ve desde la pista: cuerpos escalonados,
    # vitrales de suelo a techo y la linterna con luz.
    L.box(0, 0, -14.6, 17.6, 7.6, 8.2, muro)
    L.box(0, 7.6, -14.6, 18.2, .35, 8.8, borde)
    L.box(0, 7.95, -14.2, 12.6, 1.9, 6.8, muro)
    L.box(0, 9.85, -14.2, 13.2, .3, 7.4, borde)
    L.box(0, 10.15, -14.2, 6.4, .5, 5.6, muro)
    L.box(0, 10.65, -14.2, 6.0, 1.0, 5.2, LUZ, luz=True)
    for i in range(8):
        for z in (-16.85, -11.55):
            L.box(-3.0 + i * .857, 10.65, z, .16, 1.0, .16, muro)
    L.box(0, 11.65, -14.2, 7.8, .35, 7.0, borde, bottom=True)
    L.cyl(0, 12, -14.2, 1.1, .5, muro, 14)
    L.dome(0, 12.5, -14.2, 1.15, 1.1, 0xb0664c, 14, 5)
    L.cross(0, 13.5, -14.2, 1.5)
    with L.at(0, 0, -18.7, math.pi):
        for x in (-6.4, 6.4):
            L.box(x, 0, .3, 3.0, 8.6, .8, muro)
            L.box(x, 8.6, .3, 3.3, .25, 1.0, borde)
            for k in (-.65, .65):
                with L.at(0, 0, .7):
                    L.window(x + k, 1.6, .6, 5.8, borde, 0xf0b45c, 1, 9, luz=True, f=.1)
        for x in (-3.1, -1.05, 1.05, 3.1):
            L.window(x, 1.9, 1.3, 2.4, 0xfaf6ea, VIDRIO, 2, 3)
        L.box(0, 5.2, .1, 9.4, .5, .3, borde, bottom=True)
        L.box(0, 6.2, .1, 9.4, .25, .3, borde, bottom=True)
    for x, z, w, d, h in ((0, 0, 15.4, 36, 8.7), (7.3, 14.9, 4.8, 4.8, 21), (0, 16, 9.6, 4, 12), (0, -14.2, 12, 6.8, 10)):
        L.shade(x, z, w, d, h)
    return L


def plaza():
    L = Lugar('plaza')
    # Ladrillo rojo con las ondas de mosaico claro.
    L.box(0, 0, -1, 46, .14, 32, LADRILLO)
    for k in range(5):
        for i in range(23):
            x0, x1 = -23 + i * 2, -21 + i * 2
            f = lambda x: -9 + k * 5.4 + 1.1 * math.sin(x * .33 + k)
            L.face([(x0, .155, f(x0) + .45), (x1, .155, f(x1) + .45), (x1, .155, f(x1) - .45), (x0, .155, f(x0) - .45)], 0xe6dccb)

    def casa(x, z, w, h, d, turn, wall, roof, floors, side=0x3a4a5a):
        with L.at(x, .1, z, turn):
            rise = w * .2
            L.extrude([(-w / 2, 0), (w / 2, 0), (w / 2, h), (0, h + rise), (-w / 2, h)], -d, 0, wall, True)
            L.gable(0, h, -d / 2, w, rise, d, roof, .7)
            for s in (-1, 1):
                with L.at(s * w / 2, 0, -d / 2, s * math.pi / 2):
                    for f in range(floors):
                        for i in range(3):
                            L.window(-d * .31 + i * d * .31, 1.3 + f * 3.3, 1.5, 1.5, BLANCO, side, 2, 2)
            L.box(0, h * .02, .06, w * .94, .25, .12, BLANCO)
            L.shade(0, -d / 2, w, d, h + rise * .6)

    casa(-13.5, -4, 12, 11.2, 13, .22, 0xf3f1ec, 0x8c3f33, 3)
    casa(2.5, -7, 9.4, 8.6, 9, 0, 0xf3f1ec, 0x8c3f33, 2)
    casa(12.6, -7.6, 8.6, 7.6, 9, -.12, 0xc9543a, 0x8c3f33, 2)
    casa(20, -6.4, 6.6, 7.2, 9, -.28, 0x3f79b5, 0x8c3f33, 2)
    with L.at(-13.5, .1, -4, .22):
        L.panel('mural', 0, 6.3, .1, 10.2, 9.6, id2=0)
    with L.at(2.5, .1, -7):
        L.panel('mural', 0, 4.9, .1, 7.8, 6.6, id2=1)
    with L.at(12.6, .1, -7.6, -.12):
        L.panel('mural', 0, 4.3, .1, 7.4, 6.0, id2=2)
    with L.at(20, .1, -6.4, -.28):
        L.panel('mural', 0, 4.1, .1, 5.4, 5.8, id2=3)
    # Muro de bienvenida, tótems pintados, macetas y faroles.
    with L.at(-14.5, .1, 0, .22):
        L.box(0, 0, 0, 9, 1.5, .5, BLANCO)
        L.panel('text', 0, .82, .27, 8.2, 1.1, text='PLAZA DE LA CULTURA', sub='BONAO', fg='#2a3a7a')
    for x, z, h in ((9, 3, 4.6), (-3, 5, 1.6), (-9, 8, 1.6), (4, 9, 1.6), (15, 8, 1.6)):
        for i in range(max(2, round(h / .8))):
            L.lathe(x, .1 + i * .8, z, [(.42, 0), (.5, .4), (.42, .8), (0, .8)], 10, (0x5b48b0, 0xf0b429, 0xd8432f, 0x2f8f9e, 0xf3f1ec)[i % 5])
    for x, z in ((-20, 10), (-6, 0), (6.6, -3), (17, 2), (0, 13)):
        L.lamp(x, z, 4.4)
    for x, z in ((-19, 0), (-8, -2), (7.4, -5)):
        L.blob(x, .6, z, 1.0, 0x3f7d38, .6, 1, .25, int(x * 3))
    return L


def ayuntamiento():
    L = Lugar('ayuntamiento')
    L.box(0, 0, 4, 46, .1, 26, 0xbab4a6)
    for x in (-13, 15):
        L.box(x, .1, 11.8, 14, .06, 6, PASTO)

    def fajas(w, z, floors=2):
        """Franjas menta bajo y sobre cada hilera de ventanas."""
        for f in range(floors):
            for y in (.85 + f * 3.9, 3.05 + f * 3.9):
                L.box(0, y, z + .08, w, .38, .3, MENTA, bottom=True)

    # Ala izquierda de dos plantas.
    with L.at(-10.5, .1, 0):
        L.box(0, 0, 0, 19, 8.3, 13, BLANCO)
        L.box(0, 8.3, 0, 19.5, .4, 13.5, 0xe2ded3)
        for z, turn, n, w in ((6.5, 0, 6, 19), (-6.5, math.pi, 6, 19)):
            with L.at(0, 0, z, turn):
                fajas(w, 0)
                for f in range(2):
                    for i in range(n):
                        L.window(-w / 2 + (i + .5) * w / n, 1.4 + f * 3.9, 2.35, 1.5, 0xdfe6e2, VIDRIO, 4, 1, f=.07)
        with L.at(-9.5, 0, 0, -math.pi / 2):
            fajas(13, 0)
            for f in range(2):
                for i in range(4):
                    L.window(-4.8 + i * 3.2, 1.4 + f * 3.9, 2.3, 1.5, 0xdfe6e2, VIDRIO, 4, 1, f=.07)
    # Centro: entrada retirada, balcón acristalado y el rótulo.
    with L.at(4.2, .1, 0):
        L.box(0, 0, -1.6, 10.6, 8.3, 9.8, BLANCO)
        L.box(0, 8.3, -.6, 10.8, .4, 12.4, 0xe2ded3, bottom=True)
        L.box(0, 3.3, 5.2, 10.6, 1.7, .5, MENTA, bottom=True)
        L.box(0, 3.3, 4.2, 10.6, .3, 2.4, 0xe2ded3, bottom=True)
        L.panel('text', 0, 4.15, 5.48, 8.6, 1.1, text='PALACIO MUNICIPAL', fg='#1d4636')
        with L.at(0, 0, 3.35):
            for i in range(5):
                L.window(-4.1 + i * 2.05, 4.9, 1.85, 2.9, 0x33403c, 0x6d94a8, 1, 2, f=.07)
            L.box(0, 0, .05, 5.6, 2.9, .1, 0x23282b)
            for x in (-1.4, 0, 1.4):
                L.window(x, .1, 1.2, 2.5, 0xc9ced0, LUZ, 1, 1, luz=True, f=.08)
        for x in (-5, 5):
            L.box(x, 0, 5.1, .55, 8.3, .7, BLANCO)
        for i in range(3):
            L.box(0, 0, 5.6 + i * .5, 7, .45 - i * .15, 1.4, 0xcfc9bb)
    # Bloque derecho, liso, con el escudo.
    with L.at(14.6, .1, 0):
        L.box(0, 0, 0, 10.2, 9.6, 13.6, 0xeae5d9)
        L.box(0, 9.6, 0, 10.6, .35, 14, 0xd8d2c4)
        with L.at(0, 0, 6.8):
            for y in (2.4, 4.8, 7.2):
                L.box(0, y, .01, 10.2, .06, .05, 0xc4bdad)
            for x in (-1.7, 1.7):
                L.box(x, 0, .01, .06, 9.6, .05, 0xc4bdad)
            shield = [(-.95, 7.9), (-.95, 6.6), (-.6, 5.8), (0, 5.4), (.6, 5.8), (.95, 6.6), (.95, 7.9)]
            L.extrude(shield, 0, .16, 0x2f7f4f)
            L.extrude([(x * .74, 6.75 + (y - 6.75) * .74) for x, y in shield], .1, .22, 0xf0c63c)
            L.extrude([(x * .4, 6.75 + (y - 6.75) * .4) for x, y in shield], .1, .27, 0x2a62a8)
    # Verja, seto y bandera.
    for x0, x1 in ((-22, -1.5), (9.5, 22)):
        L.box((x0 + x1) / 2, .1, 16, x1 - x0, .7, .35, MENTA)
        n = round((x1 - x0) / .55)
        for i in range(n + 1):
            L.box(x0 + (x1 - x0) * i / n, .8, 16, .06, 1.1, .06, 0x262b2c)
        L.box((x0 + x1) / 2, 1.75, 16, x1 - x0, .07, .08, 0x262b2c, bottom=True)
        for i in range(int((x1 - x0) / 1.7)):
            L.blob(x0 + 1 + i * 1.7, .6, 14.6, .95, 0x3b7434, .7, 1, .22, i)
    L.cyl(11, .1, 10.5, .08, 9, 0xd8dade, 6, .05)
    for i in range(6):
        q = lambda a, y: (11.05 + a * .42, y - a * .06, 10.5 + .16 * math.sin(a * 1.1))
        for y0, y1, c in ((8.1, 8.8, 0xc8202f if i > 2 else 0x1c3f94), (7.8, 8.1, 0xf4f4f4), (7.1, 7.8, 0x1c3f94 if i > 2 else 0xc8202f)):
            f = [q(i, y0), q(i + 1, y0), q(i + 1, y1), q(i, y1)]
            L.face(f, c)
            L.face(f[::-1], c)
    L.shade(-10.5, 0, 19, 13, 8.3)
    L.shade(4.2, 0, 10.6, 12, 8.3)
    L.shade(14.6, 0, 10.2, 13.6, 9.6)
    return L


def hospital():
    L = Lugar('hospital')
    beige, azul = 0xded5c4, 0x2fb0e2
    L.box(0, 0, 4, 50, .1, 26, 0xa9a59b)
    L.box(12, .1, 12.5, 24, .08, 6, PASTO)
    # Pabellón de tres plantas a la derecha.
    with L.at(11, .1, -2):
        L.box(0, 0, 0, 25, 11.6, 13, beige)
        L.box(0, 11.6, 0, 25.4, .5, 13.4, 0xc4bbab)
        for z, turn in ((6.5, 0), (-6.5, math.pi)):
            with L.at(0, 0, z, turn):
                for f in range(3):
                    for i in range(8):
                        L.window(-10.6 + i * 3.03, 1.3 + f * 3.6, 1.7, 1.6, 0xeae4d8, VIDRIO, 2, 1, luz=False, f=.1)
                for f in range(1, 3):
                    L.box(0, f * 3.6 + .25, .03, 25, .12, .1, 0xb8af9f, bottom=True)
        with L.at(12.5, 0, 0, math.pi / 2):
            for f in range(3):
                for i in range(4):
                    L.window(-4.6 + i * 3.07, 1.3 + f * 3.6, 1.7, 1.6, 0xeae4d8, VIDRIO, 2, 1, f=.1)
    # La lámina azul con el nombre, y el segundo volumen azul.
    L.box(-5.5, .1, 0, 9.5, 15.6, 11, azul)
    L.box(-5.5, 15.7, 0, 9.7, .25, 11.2, 0x2596c4)
    L.box(24, .1, -5, 4, 9, 9, azul)
    L.panel('text', -5.5, 13.4, 5.56, 8.6, 2.1, text='HOSPITAL PROVINCIAL', sub='DR. PEDRO E. DE MARCHENA', fg='#ffffff')
    # Aletas grises a la izquierda.
    L.box(-16.5, .1, -2, 12.5, 9.6, 11, 0xc9cbca)
    with L.at(-16.5, .1, 3.5):
        for i in range(6):
            L.box(-5.4 + i * 2.15, 0, .5, .45, 10.6, 1.5, 0xe6e8e7)
            if i < 5:
                L.window(-4.3 + i * 2.15, 3.8, 1.4, 5.0, 0xb4b8b8, 0x5b7a92, 1, 4, f=.06)
    # Marquesina de urgencias y puerta con luz.
    L.box(-11, 3.7, 9, 14, .7, 7, 0xf4f4f2, bottom=True)
    for x in (-17, -5):
        L.cyl(x, .1, 11.4, .22, 3.6, 0xe0e2e1, 8)
    with L.at(-9, .1, 5.55):
        for x in (-3.2, -1.05, 1.05, 3.2):
            L.window(x, .1, 1.9, 2.9, 0xdfe3e4, LUZ, 1, 1, luz=True, f=.08)
    L.box(-11, 3.95, 12.53, 3.6, .35, .06, 0xd62828, bottom=True)
    for x in (-19, 0, 6, 18):
        L.lamp(x, 15.5, 5)
    L.shade(11, -2, 25, 13, 11.6)
    L.shade(-5.5, 0, 9.5, 11, 15.6)
    L.shade(-16.5, -2, 12.5, 11, 9.6)
    return L


def oasis():
    L = Lugar('oasis')
    L.box(0, 0, 1, 27, .12, 25, 0xb0aca2)
    gris, claro = 0x9fa5a9, 0xc6cacb
    L.box(0, .1, -1, 22, 4.2, 18, 0x8d9396)
    L.box(0, 4.3, -1, 23, .4, 19, claro, bottom=True)
    L.box(0, 4.7, -1, 22, 12, 18, gris)
    L.box(0, 16.7, -1, 22.4, .6, 18.4, claro)
    L.box(-5, 17.3, -4, 7, 2.2, 6, 0x8d9396)
    for z, x, w, turn in ((8, 0, 22, 0), (-1, 11, 18, math.pi / 2), (-1, -11, 18, -math.pi / 2)):
        with L.at(x, 0, z, turn):
            n = round(w / 3.6)
            for i in range(n):
                X = -w / 2 + (i + .5) * w / n
                L.window(X, .3, w / n - .7, 3.2, 0x3a4046, LUZ if i % 3 != 1 else VIDRIO, 2, 1, luz=i % 3 != 1, f=.1)
            for f in range(3):
                y = 5.4 + f * 3.9
                for k in range(5):
                    L.box(0, y + k * .42, .1, w - 1, .1, .22, claro, bottom=True)
                for i in range(n):
                    L.window(-w / 2 + (i + .5) * w / n, y + 2.15, w / n - .5, 1.1, 0x737a7f, 0x64879e, 2, 1, f=.06)
    # Esquina de cristal y rótulo.
    L.box(8.2, 4.7, 7.6, 5.8, 13.2, 2, 0x4a7d95)
    with L.at(8.2, 0, 8.6):
        for i in range(7):
            L.box(0, 4.9 + i * 2.1, .05, 5.8, .1, .12, claro, bottom=True)
        for x in (-2.85, -.95, .95, 2.85):
            L.box(x, 4.7, .05, .1, 13.2, .12, claro)
    L.panel('text', -3, 14.6, 8.36, 11.5, 2.4, text='OASIS MALL', fg='#ffffff', bg='#b3322b')
    L.shade(0, -1, 22, 18, 16.7)
    return L


def fatima():
    L = Lugar('fatima')
    L.box(0, 0, 0, 20, .1, 28, PASTO)
    L.extrude([(-5.5, 0), (5.5, 0), (5.5, 5.6), (0, 8.8), (-5.5, 5.6)], -10, 9, 0xf3e8cf, True)
    L.gable(0, 5.6, -.5, 11, 3.2, 19, 0xb0482f, .7)
    with L.at(0, 0, 9):
        L.box(0, 0, .1, 2.6, 3.4, .25, MADERA)
        L.window(0, 4.4, 1.6, 2.2, BLANCO, 0x3f8fa8, 2, 3)
    for s in (-1, 1):
        with L.at(s * 5.5, 0, 0, s * math.pi / 2):
            for i in range(5):
                L.window(-7 + i * 3.4, 1.5, 1.2, 2.6, BLANCO, VIDRIO, 2, 3)
    L.box(-7.4, 0, 7, 3, 10.5, 3, 0xf3e8cf)
    L.box(-7.4, 10.5, 7, 3.4, .3, 3.4, 0xb0482f)
    L.cross(-7.4, 10.8, 7, 2.2)
    L.shade(0, -.5, 11, 19, 7)
    return L


def fuente():
    L = Lugar('fuente')
    L.cyl(0, 0, 0, 12.5, .1, PASTO, 32)
    L.cyl(0, .1, 0, 7.5, .06, 0xd9cfbd, 32)
    L.lathe(0, .1, 0, [(4.4, 0), (4.4, .9), (3.9, .9), (3.9, .5), (0, .5)], 28, 0xe6e0d3)
    L.face([(3.9 * math.sin(a), .85, 3.9 * math.cos(a)) for a in (i / 28 * 2 * math.pi for i in range(28))], 0x4aa3bd)
    L.cyl(0, .5, 0, .5, 1.9, 0xe6e0d3, 12, .35)
    L.lathe(0, 2.3, 0, [(.3, 0), (1.7, .5), (1.6, .6), (0, .45)], 20, 0xe6e0d3)
    L.cyl(0, 2.7, 0, .22, 1.3, 0xcfeaf2, 8, .05)
    for i in range(14):
        a = i / 14 * 2 * math.pi
        L.blob(9.6 * math.cos(a), .5, 9.6 * math.sin(a), .85, (0x7f93ee, 0xb98be0, 0xf09ac0)[i % 3], .7, 1, .2, i)
    return L


# --------------------------------------------------------------- vegetación
def arbol():
    """Laurel de copa ancha, como los del parque."""
    L = Lugar('arbol')
    L.sharp, L.motas = 180, .55
    L.lathe(0, 0, 0, [(.5, 0), (.3, .8), (.26, 3.2), (.16, 4.8)], 7, 0x6a5440)
    for a in (.4, 2.5, 4.6):
        x, z = math.sin(a), math.cos(a)
        L.mesh([(-.1 * z, 2.7, .1 * x), (.1 * z, 2.7, -.1 * x), (x * 1.7, 5, z * 1.7)], [(0, 1, 2)], 0x5d4a38)
    for i, (x, y, z, r) in enumerate(((0, 6.3, 0, 2.6), (2.3, 5.4, .8, 1.9), (-2.1, 5.6, 1.2, 2.0), (.6, 5.3, -2.3, 2.0), (-.5, 7.6, -.3, 2.1))):
        L.blob(x, y, z, r, (0x5a9a45, 0x4f8d3e, 0x66a54e, 0x4a8539, 0x74b257, 0x62a04a, 0x579544)[i], .8, 2, .75, i)
    return L


def palma():
    """Palma real: tronco gris, cuello verde y penacho."""
    L = Lugar('palma')
    L.motas = .3
    L.lathe(0, 0, 0, [(.3, 0), (.2, .7), (.24, 3.2), (.17, 5.6)], 8, 0xbdb4a5)
    L.lathe(0, 5.6, 0, [(.2, 0), (.17, .9), (.06, 1.4)], 7, 0x7fb552)
    n, m = 13, 4
    for i in range(n):
        up = (1.15, .72, .3)[i % 3]
        with L.at(0, 6.75, 0, i / n * 2 * math.pi):
            mid = lambda t: (.12 * math.sin(i * 2.1) * t * t, up * 2.3 * t - (2.2 + .5 * (i % 2)) * t * t, 3.0 * t * (1 - .13 * t))
            wid = lambda t: .44 * math.sin(math.pi * min(1, .10 + .88 * t)) ** .6
            for k in range(m):
                a, b = mid(k / m), mid((k + 1) / m)
                wa, wb = wid(k / m), wid((k + 1) / m)
                for s in (-1, 1):
                    q = [a, b, (b[0] + s * wb, b[1] - wb * .8, b[2] - .12), (a[0] + s * wa, a[1] - wa * .8, a[2] - .12)]
                    L.face(q if s < 0 else q[::-1], (0x6db047, 0x5b9f3d, 0x7dbb52)[(i + k) % 3])
    return L


# ----------------------------------------------------------- vida en la calle
def redondel(r, n):
    return [(r * math.cos(i / n * 2 * math.pi), r * math.sin(i / n * 2 * math.pi)) for i in range(n)]


def auto():
    """Un sedán cualquiera, sin marca. Lo blanco se tiñe en el juego."""
    L = Lugar('auto')
    with L.at(0, 0, 0, math.pi / 2):              # de perfil: x es el largo
        L.extrude([(-2.1, .32), (2.05, .32), (2.15, .62), (2.0, .82), (1.0, .95), (-1.35, .98), (-2.12, .92), (-2.18, .55)], -.84, .84, 0xffffff, True)
        L.extrude([(-1.45, .96), (.95, .93), (.28, 1.42), (-.95, 1.44)], -.70, .70, 0x26313c, True)
        L.extrude([(-1.02, 1.42), (.34, 1.40), (.26, 1.48), (-.92, 1.50)], -.68, .68, 0xffffff, True)
        for x in (-.28,):
            for z in (-.71, .71):
                L.box(x, .95, z, .07, .5, .03, 0xffffff)
        for x in (-1.32, 1.32):
            for z0, z1 in ((-.88, -.66), (.66, .88)):
                with L.at(x, .33, 0):
                    L.extrude(redondel(.33, 10), z0, z1, 0x15161a, True)
                    L.extrude(redondel(.19, 8), z0 - .01, z1 + .01, 0xb8bdc2, True)
    for s in (-1, 1):
        L.box(s * .58, .62, 2.08, .36, .14, .12, 0xf6f1dc)
        L.box(s * .60, .68, -2.13, .32, .14, .08, 0xb01826)
    L.box(0, .34, 2.12, 1.5, .2, .1, 0x1b1d22)
    L.box(0, .45, -2.17, .42, .14, .05, 0xe8e8e0)
    L.shade(0, 0, 1.7, 4.2, 1.2)
    return L


def moto():
    """El motor de toda la vida."""
    L = Lugar('moto')
    with L.at(0, 0, 0, math.pi / 2):
        for x in (-.62, .64):
            with L.at(x, .3, 0):
                L.extrude(redondel(.3, 10), -.05, .05, 0x15161a, True)
                L.extrude(redondel(.17, 8), -.06, .06, 0xaab0b5, True)
        L.extrude([(-.35, .32), (.3, .32), (.42, .62), (.1, .78), (-.3, .7)], -.12, .12, 0x3a3d42, True)
        L.extrude([(-.05, .68), (.42, .62), (.46, .82), (.1, .9)], -.15, .15, 0xffffff, True)
        L.extrude([(-.85, .72), (.02, .70), (.02, .80), (-.8, .84)], -.13, .13, 0x1c1d21, True)
        L.extrude([(-.95, .5), (-.55, .5), (-.6, .7), (-.98, .66)], -.09, .09, 0xffffff, True)
        L.extrude([(.60, .34), (.68, .34), (.46, 1.05), (.38, 1.05)], -.05, .05, 0xaab0b5, True)
    L.box(0, 1.02, .42, .72, .05, .05, 0x1c1d21)
    L.box(0, .84, .56, .18, .18, .1, 0xf6f1dc)
    return L


def persona(name, camisa, pantalon, piel, brazos, falda=False, gorra=None):
    L = Lugar(name)
    if falda:
        L.lathe(0, .42, 0, [(.24, 0), (.13, .5), (0, .5)], 7, pantalon)
        for s in (-1, 1):
            L.box(s * .08, 0, 0, .09, .45, .1, piel)
    else:
        for s in (-1, 1):
            L.box(s * .095, 0, .01, .14, .85, .17, pantalon)
            L.box(s * .095, 0, .06, .13, .08, .27, 0x26211f)
    L.lathe(0, .82, 0, [(.17, 0), (.2, .38), (.21, .52), (.09, .62), (0, .62)], 7, camisa)
    L.cyl(0, 1.42, 0, .06, .1, piel, 6)
    L.ball(0, 1.62, 0, .135, piel, 8, 6)
    if gorra:
        L.dome(0, 1.63, 0, .15, .13, gorra, 8, 3)
        L.box(0, 1.64, .15, .2, .03, .16, gorra)
    else:
        L.dome(0, 1.60, -.02, .152, .17, 0x1e1613, 8, 3)
    for s, up in zip((-1, 1), brazos):
        a = (s * .2, 1.38, 0)
        b = (s * (.34 if up else .27), 1.95 if up else .86, .05 if up else .08)
        for (p, q, w, c) in ((a, tuple((x + y) / 2 for x, y in zip(a, b)), .06, camisa), (tuple((x + y) / 2 for x, y in zip(a, b)), b, .045, piel)):
            v = [(p[0] + dx * w, p[1], p[2] + dz * w) for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(q[0] + dx * w, q[1], q[2] + dz * w) for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            f = [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (4, 7, 6, 5), (0, 1, 2, 3)]
            L.mesh(v, f if q[1] > p[1] else [t[::-1] for t in f], c)
    return L


def puesto():
    """Puesto de frutas con su sombrilla."""
    L = Lugar('puesto')
    L.box(0, 0, 0, 2.1, .72, .9, 0x8a5b38)
    L.box(0, .72, 0, 2.3, .06, 1.05, 0x2f7f4f)
    random.seed(8)
    for i, c in enumerate((0xf2c21e, 0xe0592a, 0x5aa03c, 0xd8342f)):
        x = -.84 + i * .56
        L.box(x, .78, 0, .5, .1, .8, 0xb98a5a)
        for k in range(6):
            L.ball(x + (-.13 if k % 2 else .13), .95, -.26 + (k // 2) * .26, .12, c, 5, 3)
    L.cyl(0, 0, -.5, .04, 2.5, 0xd8dade, 6)
    n = 8
    for i in range(n):
        a, b = i / n * 2 * math.pi, (i + 1) / n * 2 * math.pi
        c = (0xd8342f, 0xf7f5ef)[i % 2]
        L.mesh([(0, 2.75, -.3), (1.5 * math.sin(a), 2.15, -.3 + 1.5 * math.cos(a)), (1.5 * math.sin(b), 2.15, -.3 + 1.5 * math.cos(b))], [(0, 1, 2)], c)
    return L


# ---------------------------------------------------------------- exportar
def linear(c):
    c /= 255
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4


def srgb(c):
    c = max(0, min(1, c))
    return round(255 * (c * 12.92 if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055))


RAYS = []
for i in range(40):
    r, a = math.sqrt((i + .5) / 40), i * 2.399963
    RAYS.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))


def bake(L, longest, ground=True, reach=7.0):
    """Malla final: triángulos, normales, color y sombra de los rincones."""
    bm = L.bm
    # Trozos más cortos en las piezas grandes, para que la sombra tenga dónde ir.
    for _ in range(5):
        big = [e for e in bm.edges if e.calc_length() > longest]
        if not big:
            break
        bmesh.ops.subdivide_edges(bm, edges=big, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-4)
    me = bpy.data.meshes.new(L.name)
    bm.to_mesh(me)
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(L.sharp))
    me.calc_loop_triangles()

    verts = [v.co.copy() for v in me.vertices]
    tris = [tuple(t.vertices) for t in me.loop_triangles]
    if ground:
        k = len(verts)
        verts += [Vector(p) for p in ((-99, -.02, -99), (99, -.02, -99), (99, -.02, 99), (-99, -.02, 99))]
        tris += [(k, k + 2, k + 1), (k, k + 3, k + 2)]
    tree = BVHTree.FromPolygons(verts, tris)
    tint = me.attributes['tint'].data
    normals, cache, groups = me.corner_normals, {}, {}
    for t in me.loop_triangles:
        color, luz = L.palette[tint[t.polygon_index].value]
        g = groups.setdefault('luz' if luz else 'solid', ({}, [], [], [], []))
        for li, vi in zip(t.loops, t.vertices):
            p, n = me.vertices[vi].co, Vector(normals[li].vector)
            kp, kn = tuple(round(c * SCALE) for c in p), tuple(round(c * 127) for c in n)
            if luz:
                shade = 1
            elif (kp, kn) in cache:
                shade = cache[kp, kn]
            else:
                side = n.orthogonal().normalized()
                up = n.cross(side)
                o, hits = p + n * .04, 0
                for x, y, z in RAYS:
                    d = tree.ray_cast(o, side * x + up * y + n * z, reach)[3]
                    if d is not None:
                        hits += 1 - (d / reach) ** .6
                shade = cache[kp, kn] = max(.38, 1 - .95 * hits / len(RAYS))
            if L.motas:      # hojas: manchas claras y oscuras, y más luz arriba
                shade *= 1 + L.motas * noise.noise(p * 2.3) + .5 * L.motas * n.y
            rgb = tuple(srgb(linear(color >> s & 255) * shade) for s in (16, 8, 0))
            key = (kp, kn, rgb)
            seen, P, N, C, I = g
            if key not in seen:
                seen[key] = len(seen)
                P += kp
                N += kn
                C += rgb
            I.append(seen[key])
    return groups


def write(places):
    header, panels, shadows, blob = [], [], {}, bytearray()

    def pad():
        while len(blob) % 4:
            blob.append(0)
    for L, longest, ground in places:
        total = 0
        for mat, (seen, P, N, C, I) in bake(L, longest, ground).items():
            assert len(seen) < 65536, f'{L.name} tiene demasiados vértices'
            part = {'group': L.name, 'mat': mat, 'verts': len(seen), 'tris': len(I) // 3}
            for key, fmt, data in (('pos', 'h', P), ('nor', 'b', N), ('col', 'B', C), ('idx', 'H', I)):
                pad()
                part[key] = len(blob)
                blob += struct.pack(f'<{len(data)}{fmt}', *data)
            header.append(part)
            total += part['tris']
        panels += L.panels
        shadows[L.name] = L.shadows
        print(f'{L.name}: {total} triángulos')
    pad()
    head = json.dumps({'scale': SCALE, 'parts': header, 'panels': panels, 'shadows': shadows}, separators=(',', ':'), ensure_ascii=False).encode()
    head += b' ' * (-len(head) % 4)
    with open(OUT, 'wb') as f:
        f.write(struct.pack('<I', len(head)) + head + blob)
    print('bonao.bin', sum(p['tris'] for p in header), 'triángulos,', os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    write([(parque(), 5, True), (iglesia(), 4, True), (plaza(), 4.5, True), (ayuntamiento(), 4, True), (hospital(), 4.5, True),
           (oasis(), 4.5, True), (fatima(), 4, True), (fuente(), 5, True), (arbol(), 9, True), (palma(), 9, False),
           (auto(), 9, True), (moto(), 9, True), (puesto(), 9, True),
           (persona('gente1', 0xd8342f, 0x2c3a5a, 0x7a4e34, (1, 1), gorra=0x1f5fb4), 9, True),
           (persona('gente2', 0xf2c21e, 0x5b3f9e, 0x9c6a48, (1, 0), falda=True), 9, True),
           (persona('gente3', 0xf4f1ea, 0x3a3d42, 0x5e3b28, (0, 0)), 9, True),
           (persona('gente4', 0x2f9e5b, 0x23262b, 0xb98560, (1, 1), falda=True), 9, True)])
