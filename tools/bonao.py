"""Genera carros/js/bonao.js a partir de los datos de OpenStreetMap.

Uso: descarga el centro de Bonao y pasa el archivo:
  curl "https://www.openstreetmap.org/api/0.6/map.json?bbox=-70.4200,18.9300,-70.3990,18.9520" -o map.json
  python3 tools/bonao.py map.json > carros/js/bonao.js

Datos © colaboradores de OpenStreetMap (ODbL).
"""
import json, math, sys

d = json.load(open(sys.argv[1], encoding='utf-8'))
nodes = {e['id']: e for e in d['elements'] if e['type'] == 'node'}
ways = [e for e in d['elements'] if e['type'] == 'way']
LAT0, LON0 = 18.9418, -70.4113
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110540


def world(x_east, z_north):
    # x va al oeste: así, mirando al norte, el este queda a la derecha.
    return (-x_east, z_north)


def xz(n):
    return world((n['lon'] - LON0) * KX, (n['lat'] - LAT0) * KZ)


# El recorrido, por calles reales, en metros (este, norte) desde el centro.
# Sale junto al Parque Duarte hacia el norte, va al este hacia Oasis Mall,
# baja por la Avenida Libertad, toma la Avenida Columna hasta el Ayuntamiento
# y vuelve al parque.
ROUTE = [
    (-35, 32, 'meta'), (-22, 71, None), (-7, 114, None), (58, 84, None), (135, 49, None), (212, 5, None),
    (290, -39, None), (364, -81, 'atajo-in'), (413, -89, None), (467, -91, None), (432, -179, None),
    (398, -253, 'atajo-out'), (341, -282, None), (319, -295, None), (222, -356, None), (166, -395, None),
    (107, -428, None), (41, -466, None), (-23, -505, None), (-57, -483, None), (-136, -433, None),
    (-192, -398, None), (-144, -274, None), (-108, -177, None), (-78, -95, None), (-48, -6, None),
]
WIDTH, RADIUS = 14, 22


def fillet(pts):
    """Redondea las esquinas: a velocidad de carrera no hay ángulos rectos."""
    out = []
    n = len(pts)
    for i, (x, z, tag) in enumerate(pts):
        ax, az, _ = pts[i - 1]
        bx, bz, _ = pts[(i + 1) % n]
        la, lb = math.hypot(ax - x, az - z), math.hypot(bx - x, bz - z)
        ux, uz = (ax - x) / la, (az - z) / la
        vx, vz = (bx - x) / lb, (bz - z) / lb
        turn = math.pi - math.acos(max(-1, min(1, ux * vx + uz * vz)))
        if turn < math.radians(30):
            out.append((x, z, tag))
            continue
        cut = min(RADIUS * math.tan(turn / 2), la * 0.45, lb * 0.45)
        p0 = (x + ux * cut, z + uz * cut)
        p2 = (x + vx * cut, z + vz * cut)
        for k in range(5):
            t = k / 4
            px = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * x + t * t * p2[0]
            pz = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * z + t * t * p2[1]
            out.append((px, pz, tag if k == 2 else None))
    return out


route = fillet([(*world(x, z), tag) for x, z, tag in ROUTE])

streets = []
for w in ways:
    t = w.get('tags', {})
    h = t.get('highway')
    if h not in ('secondary', 'tertiary', 'residential', 'unclassified', 'living_street'):
        continue
    pts = [xz(nodes[i]) for i in w['nodes']]
    if not any(-650 < x < 380 and -680 < z < 290 for x, z in pts):
        continue
    streets.append([0 if h == 'residential' else 1, [[round(x, 1), round(z, 1)] for x, z in pts]])


def place(name, x, z, kind, label=None, rot=None):
    """`x, z` en metros este/norte. `rot`: hacia dónde mira la fachada; si no
    se dice, mira a la pista."""
    wx, wz = world(x, z)
    if rot is None:
        px, pz = nearest_on_route(wx, wz)
        rot = math.atan2(px - wx, pz - wz)
    return {'id': name, 'x': wx, 'z': wz, 'rot': round(rot, 3), 'kind': kind, 'label': label or name}


def on_segment(x, z, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az
    t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz or 1)))
    return ax + dx * t, az + dz * t


def nearest_on_route(x, z):
    best = None
    for i, (ax, az, _) in enumerate(route):
        bx, bz, _ = route[(i + 1) % len(route)]
        q = on_segment(x, z, ax, az, bx, bz)
        d = math.hypot(q[0] - x, q[1] - z)
        if best is None or d < best[0]:
            best = (d, *q)
    return best[1:]


# Posiciones reales. El hospital nuevo está lejos de la pista: aquí ocupa el
# solar del viejo.
places = [
    place('parque', -1.5, 19, 'park', 'Parque Duarte', rot=-0.33),
    place('iglesia', -47, 105, 'church', 'Iglesia San Antonio de Padua', rot=1.219),
    place('plaza', -78.5, 116.6, 'plaza', 'Plaza de la Cultura', rot=-1.923),
    place('ayuntamiento', -186, -435, 'townhall', 'Ayuntamiento de Bonao', rot=-0.571),
    place('hospital', -46.5, -526, 'hospital', 'Hospital Pedro E. de Marchena'),
    place('fatima', 14, -607, 'chapel', 'Iglesia de Fátima'),
    place('oasis', 262, 8, 'mall', 'Oasis Mall'),
    place('fuente', 283, -179, 'fountain', 'La Fuente'),
]


# Los edificios, por su contorno real: el rectángulo más ajustado, con el
# frente hacia la calle más cercana.
def rectangle(q):
    best = None
    for (ax, az), (bx, bz) in zip(q, q[1:]):
        l = math.hypot(bx - ax, bz - az)
        if l < 0.5:
            continue
        ux, uz = (bx - ax) / l, (bz - az) / l
        u = [x * ux + z * uz for x, z in q]
        v = [-x * uz + z * ux for x, z in q]
        w, d = max(u) - min(u), max(v) - min(v)
        if best is None or w * d < best[0]:
            cu, cv = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
            best = (w * d, cu * ux - cv * uz, cu * uz + cv * ux, w, d, ux, uz)
    return best


walls = [(*p, *q) for _, pts in streets for p, q in zip(pts, pts[1:])]
buildings = []
for w in ways:
    if 'building' not in w.get('tags', {}):
        continue
    r = rectangle([xz(nodes[i]) for i in w['nodes']])
    if not r or r[0] < 25 or max(r[3], r[4]) > 60:
        continue
    _, x, z, along, deep, ux, uz = r
    px, pz = nearest_on_route(x, z)
    if math.hypot(px - x, pz - z) > 150:
        continue
    sx, sz = min((on_segment(x, z, *s) for s in walls), key=lambda q: math.hypot(q[0] - x, q[1] - z))
    # De los cuatro lados, el que mira a la calle.
    sides = [(ux, uz, deep, along), (-ux, -uz, deep, along), (-uz, ux, along, deep), (uz, -ux, along, deep)]
    fx, fz, width, depth = max(sides, key=lambda s: s[0] * (sx - x) + s[1] * (sz - z))
    buildings.append([round(x, 1), round(z, 1), round(width, 1), round(depth, 1), round(math.atan2(fx, fz), 2)])

pts = [{'x': round(x, 1), 'z': round(z, 1), 'w': WIDTH, **({'tag': t} if t else {})} for x, z, t in route]
j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
print('// Bonao, Monseñor Nouel. Generado por tools/bonao.py; no editar a mano.')
print('// Datos © colaboradores de OpenStreetMap (ODbL).')
print(f'export const BONAO_POINTS = {j(pts)};')
print(f'export const BONAO_PLACES = {j(places)};')
print(f'export const BONAO_STREETS = {j(streets)};')
print('// [x, z, frente, fondo, giro] de cada edificio cercano a la pista.')
print(f'export const BONAO_BUILDINGS = {j(buildings)};')
