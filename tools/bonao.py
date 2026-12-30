"""Genera carros/js/bonao.js a partir de los datos de OpenStreetMap.

Uso: descarga el centro de Bonao y pasa el archivo:
  curl "https://www.openstreetmap.org/api/0.6/map.json?bbox=-70.4200,18.9300,-70.3990,18.9520" -o map.json
  python3 tools/bonao.py map.json > carros/js/bonao.js

Datos © colaboradores de OpenStreetMap (ODbL).
"""
import json, math, sys

d = json.load(open(sys.argv[1]))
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


def place(name, x, z, kind, label=None):
    wx, wz = world(x, z)
    return {'id': name, 'x': wx, 'z': wz, 'kind': kind, 'label': label or name}


places = [
    place('parque', -5, 29, 'park', 'Parque Duarte'),
    place('ayuntamiento', -186, -435, 'townhall', 'Ayuntamiento de Bonao'),
    place('hospital', -51, -535, 'hospital', 'Hospital Pedro E. de Marchena'),
    place('fatima', 14, -607, 'church', 'Iglesia de Fátima'),
    place('oasis', 262, 8, 'mall', 'Oasis Mall'),
    place('fuente', 283, -179, 'fountain', 'La Fuente'),
]

pts = [{'x': round(x, 1), 'z': round(z, 1), 'w': WIDTH, **({'tag': t} if t else {})} for x, z, t in route]
j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
print('// Bonao, Monseñor Nouel. Generado por tools/bonao.py; no editar a mano.')
print('// Datos © colaboradores de OpenStreetMap (ODbL).')
print(f'export const BONAO_POINTS = {j(pts)};')
print(f'export const BONAO_PLACES = {j(places)};')
print(f'export const BONAO_STREETS = {j(streets)};')
