"""Traza las pistas largas por calles reales de Bonao y su autopista.

Uso:  python tools/pistas.py CARPETA_CON_EL_MAPA > tmp/pistas.json
      node tools/pistas.mjs            (reparte casas y plantas, y las guarda)

La carpeta lleva los trozos t_*.json bajados de la API de OpenStreetMap
(bbox de 0.015 grados cada uno, a lo largo de la autopista: de -70.465,19.02
en el norte a -70.345,18.855 en el sur).
Datos © colaboradores de OpenStreetMap (ODbL).
"""
import heapq, json, math, sys
from collections import defaultdict
from pistas_mapa import CALLES, junta, en

nodes, ways = junta(sys.argv[1])
CLASE = lambda h: h.replace('_link', '')
COSTE = {'motorway': 0.8, 'trunk': 0.8, 'primary': 0.9, 'secondary': 0.9, 'tertiary': 1.0, 'unclassified': 1.5, 'residential': 1.7, 'living_street': 3}
ANCHO = {'motorway': 21, 'trunk': 21, 'primary': 18, 'secondary': 18, 'tertiary': 16, 'unclassified': 15, 'residential': 15, 'living_street': 15}

# Por dónde pasa cada una, en metros (este, norte) desde el Parque Duarte.
PISTAS = [
    dict(id='hortensias', nombre='Las Hortensias', desc='El centro, la autopista y la avenida', abierta=False,
         via=[(170, 420), (900, 930), (1230, 1130), (2300, -850), (3150, -2200), (2900, -2080), (1700, -70), (1100, -240), (400, -255), (0, -480), (-192, -398), (-78, -95), (-22, 71)]),
    dict(id='libertad', nombre='Vuelta a La Libertad', desc='Todo el sur y un buen trozo de autopista', abierta=False,
         via=[(400, -255), (1100, -240), (2080, -150), (2300, -850), (3150, -2200), (2900, -2080), (2192, -803), (1500, -1180), (700, -1280), (240, -950), (60, -520)]),
    dict(id='autopista', nombre='Circuito Autopista', desc='La Duarte a fondo y vuelta por el pueblo', abierta=False,
         via=[(-60, 2450), (-700, 2850), (-930, 3333), (0, 2720), (450, 2350), (1000, 1500), (2300, -850), (3150, -2200), (2900, -2080), (1700, -70), (1000, 1000), (170, 420), (230, 1200)]),
    dict(id='grande', nombre='La Vuelta Grande', desc='Baja la autopista, sube la carretera vieja', abierta=False,
         via=[(-60, 2450), (-700, 2850), (-930, 3333), (0, 2720), (1000, 1500), (2300, -850), (3230, -2700), (4000, -4250), (4660, -6246), (3500, -4420), (2370, -4230), (1250, -3200), (500, -1900), (240, -950), (0, -400), (150, 600)]),
    dict(id='yuna', nombre='De Punta a Punta', desc='La carretera vieja entera, de sur a norte', abierta=True,
         via=[(4660, -6246), (3500, -4420), (2370, -4230), (1250, -3200), (500, -1900), (240, -950), (0, -400), (150, 600), (260, 1700), (-60, 2450), (-700, 2850), (-930, 3333)]),
    dict(id='duarte', nombre='Autopista al Pueblo', desc='De la autopista al corazón de Bonao', abierta=True,
         via=[(5600, -8600), (4683, -6466), (4000, -4250), (3230, -2700), (2300, -850), (1230, 1130), (900, 930), (170, 420), (-22, 71), (-78, -95), (-192, -398)]),
    dict(id='recta', nombre='La Duarte Entera', desc='Pura autopista, de punta a punta', abierta=True,
         via=[(-3480, 7700), (-3148, 7073), (-930, 3333), (450, 2350), (1230, 1130), (2300, -850), (3230, -2700), (4000, -4250), (4683, -6466), (5600, -8600)]),
]

graph = defaultdict(list)
pos = {}
nombre = {}
for w in ways:
    h = w.get('tags', {}).get('highway')
    if h not in CALLES:
        continue
    k = CLASE(h)
    ids = [i for i in w['nodes'] if i in nodes]
    for i in ids:
        pos[i] = en(nodes[i])
    for a, b in zip(ids, ids[1:]):
        L = math.dist(pos[a], pos[b])
        graph[a].append((b, L * COSTE[k], k))
        graph[b].append((a, L * COSTE[k], k))
        nombre[a, b] = nombre[b, a] = w['tags'].get('name', '')


def cerca(p):
    return min(pos, key=lambda i: math.dist(pos[i], p) * (1 if any(e[2] not in ('residential', 'unclassified', 'living_street') for e in graph[i]) else 3) + (0 if len(graph[i]) else 1e9))


def camino(a, b):
    best, prev, q = {a: 0}, {}, [(0, a)]
    while q:
        d, i = heapq.heappop(q)
        if i == b:
            break
        if d > best[i]:
            continue
        for j, c, k in graph[i]:
            if d + c < best.get(j, 1e18):
                best[j] = d + c; prev[j] = (i, k); heapq.heappush(q, (d + c, j))
    out = []
    while b != a:
        i, k = prev[b]; out.append((pos[b], k, nombre[i, b])); b = i
    return out[::-1]


def rdp(p, tol):
    if len(p) < 3:
        return p
    (ax, az), (bx, bz) = p[0][:2], p[-1][:2]
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz or 1
    def d(q):
        t = max(0, min(1, ((q[0] - ax) * dx + (q[1] - az) * dz) / l2))
        return math.hypot(q[0] - ax - dx * t, q[1] - az - dz * t)
    i = max(range(1, len(p) - 1), key=lambda k: d(p[k]))
    if d(p[i]) < tol:
        return [p[0], p[-1]]
    return rdp(p[:i + 1], tol)[:-1] + rdp(p[i:], tol)


def pule(p, abierta, paso=14):
    """Muestreo parejo, esquinas redondas y anchos que cambian poco a poco."""
    def parejo(p, paso):
        q = p if abierta else p + [p[0]]
        out, falta = [], 0.0
        for a, b in zip(q, q[1:]):
            l = math.hypot(b[0] - a[0], b[1] - a[1])
            s = falta
            while s < l:
                t = s / l
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] if t < 0.5 else b[2]))
                s += paso
            falta = s - l
        return out
    q = parejo(p, 4)
    n = len(q)
    for _ in range(86):          # suaviza: ninguna curva más cerrada de lo que da el carro
        r = []
        for i in range(n):
            if abierta and i in (0, n - 1):
                r.append(q[i]); continue
            a, b, c = q[i - 1], q[i], q[(i + 1) % n]
            r.append(tuple(b[k] * 0.5 + (a[k] + c[k]) * 0.25 for k in range(3)))
        q = r
    # Donde aún queda una esquina cerrada, se redondea más y solo allí.
    for _ in range(140):
        malos = [i for i in range(n) if (not abierta or 5 < i < n - 6) and radio(q[i - 5][:2], q[i][:2], q[(i + 5) % n][:2]) < 30]
        if not malos:
            break
        if _ % 6 == 5:              # los puntos se amontonan al encoger: se reparten otra vez
            q = parejo(q, 4); n = len(q); continue
        zona = {(i + k) % n for i in malos for k in range(-14, 15)}
        for _k in range(8):
            q = [q[i] if i not in zona or (abierta and i in (0, n - 1)) else tuple(q[i][k] * 0.5 + (q[i - 1][k] + q[(i + 1) % n][k]) * 0.25 for k in range(3)) for i in range(n)]
    q = parejo(q, paso)
    if abierta:
        return q
    # La salida, en la recta más limpia: 70 m de parrilla y 210 por delante.
    n = len(q)
    giro = [abs((math.atan2(q[(i + 1) % n][0] - q[i][0], q[(i + 1) % n][1] - q[i][1]) - math.atan2(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) + math.pi) % (2 * math.pi) - math.pi) for i in range(n)]
    s = min(range(n), key=lambda i: round(max(giro[(i + k) % n] for k in range(-5, 15)) / 0.02) * 1000 + min(i, n - i))
    return q[s:] + q[:s]


def radio(a, b, c):
    A, B, C = math.dist(b, c), math.dist(a, c), math.dist(a, b)
    s = abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
    return A * B * C / (4 * s) if s > 1e-6 else 1e9


def seg(x, z, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az
    t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz or 1)))
    return ax + dx * t, az + dz * t


def rectangulo(q):
    best = None
    for (ax, az), (bx, bz) in zip(q, q[1:]):
        l = math.hypot(bx - ax, bz - az)
        if l < 0.5:
            continue
        ux, uz = (bx - ax) / l, (bz - az) / l
        u = [x * ux + z * uz for x, z in q]; v = [-x * uz + z * ux for x, z in q]
        w, d = max(u) - min(u), max(v) - min(v)
        if best is None or w * d < best[0]:
            cu, cv = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
            best = (w * d, cu * ux - cv * uz, cu * uz + cv * ux, w, d, ux, uz)
    return best


MUNDO = lambda p: (-p[0], p[1])       # el juego mira al norte con el oeste en +x
calles, rios, casas = [], [], []
for w in ways:
    t = w.get('tags', {})
    pts = [MUNDO(en(nodes[i])) for i in w['nodes'] if i in nodes]
    if t.get('highway') in CALLES:
        k = CLASE(t['highway'])
        calles.append([2 if k in ('motorway', 'trunk') else 0 if k in ('residential', 'living_street') else 1, pts])
    elif t.get('waterway') == 'river':
        rios.append(pts)
    elif 'building' in t:
        r = rectangulo(pts)
        if r and r[0] >= 25 and max(r[3], r[4]) <= 60:
            casas.append(r)


def rejilla(linea, r):
    g = set()
    for x, z in linea:
        for i in range(int((x - r) // 50), int((x + r) // 50) + 1):
            for k in range(int((z - r) // 50), int((z + r) // 50) + 1):
                g.add((i, k))
    return g


salida = []
for P in PISTAS:
    ids = [cerca(v) for v in P['via']]
    if not P['abierta']:
        ids.append(ids[0])
    ruta = [(pos[ids[0]], None, '')]
    for a, b in zip(ids, ids[1:]):
        ruta += camino(a, b)
    ruta[0] = (ruta[0][0], *ruta[1][1:])
    rotulos = [(MUNDO(((a[0][0] + b[0][0]) / 2, (a[0][1] + b[0][1]) / 2)), b[2]) for a, b in zip(ruta, ruta[1:]) if b[2]]
    # En el centro las calles son las de siempre: 14 m, para que quepa el parque.
    p = [(*MUNDO(q), 14 if math.hypot(q[0], q[1] + 60) < 400 else ANCHO[k]) for q, k, _n in ruta]
    # Idas y vueltas por la misma calle (un punto fuera de camino): se quitan.
    i = 1
    while i < len(p) - 1:
        if math.dist(p[i - 1][:2], p[i + 1][:2]) < 1:
            del p[i:i + 2]; i = max(1, i - 1)
        else:
            i += 1
    if not P['abierta']:
        p = p[:-1]
        mejor = rdp(p + [p[0]], 3)[:-1]
    else:
        mejor = rdp(p, 3)
    q = pule(mejor, P['abierta'])
    # El nombre de cada calle, donde se entra en ella (si dura lo suyo).
    vias = []
    for i, x in enumerate(q):
        d, v = min((math.dist(x[:2], c), v) for c, v in rotulos)
        if d < 60 and (not vias or vias[-1][1] != v):
            vias.append([i, v])
    vias = [v for v, sig in zip(vias, vias[1:] + [[len(q), '']]) if sig[0] - v[0] > 12]
    vias = [v for i, v in enumerate(vias) if not i or vias[i - 1][1] != v[1]]
    n = len(q)
    largo = sum(math.dist(a[:2], b[:2]) for a, b in zip(q, q[1:] + ([] if P['abierta'] else [q[0]])))
    rmin = min((radio(q[i - 1][:2], q[i][:2], q[(i + 1) % n][:2]), i) for i in range(1, n - 1))
    pisa = [(round(math.dist(q[i][:2], q[k][:2])), i * 14, k * 14) for i in range(n) for k in range(i + 12, n) if (P['abierta'] or n - k + i > 12) and math.dist(q[i][:2], q[k][:2]) < 40]
    cl = defaultdict(int)
    for x in q: cl[round(x[2])] += 14
    print(P['id'], f'{largo/1000:.2f} km', 'curva más cerrada', round(rmin[0]), 'en', rmin[1] * 14, 'se acerca:', min(pisa) if pisa else 'no', dict(cl), file=sys.stderr)
    linea = [x[:2] for x in q]
    vista, cercano = rejilla(linea, 260), rejilla(linea, 150)
    toca = lambda pts, g: any((int(x // 50), int(z // 50)) in g for x, z in pts)
    st = []
    for m, pts in calles:
        trozo = []
        for a, b in zip(pts, pts[1:]):          # las calles largas, solo por donde se ven
            c = [(a[0] + (b[0] - a[0]) * t / 8, a[1] + (b[1] - a[1]) * t / 8) for t in range(9)]
            if toca(c, vista):
                if not trozo: trozo = [a]
                trozo.append(b)
            elif trozo: st.append([m, trozo]); trozo = []
        if trozo: st.append([m, trozo])
    ed = []
    muros = [(*a, *b) for _, pts in st for a, b in zip(pts, pts[1:])]
    for _, x, z, along, deep, ux, uz in casas:
        if (int(x // 50), int(z // 50)) not in cercano:
            continue
        sx, sz = min((seg(x, z, *s) for s in muros), key=lambda o: math.hypot(o[0] - x, o[1] - z))
        lados = [(ux, uz, deep, along), (-ux, -uz, deep, along), (-uz, ux, along, deep), (uz, -ux, along, deep)]
        fx, fz, ancho, fondo = max(lados, key=lambda s: s[0] * (sx - x) + s[1] * (sz - z))
        ed.append([round(x, 1), round(z, 1), round(ancho, 1), round(fondo, 1), round(math.atan2(fx, fz), 2)])
    rr = lambda pts: [[round(o[0], 1), round(o[1], 1)] for o in rdp(pts, 0.6)]
    salida.append({**{k: P[k] for k in ('id', 'nombre', 'desc', 'abierta')}, 'puntos': [[round(x, 1), round(z, 1), round(w, 1)] for x, z, w in q],
                   'vias': vias, 'calles': [[m, rr(pts)] for m, pts in st if len(pts) > 1], 'rios': [rr(r) for r in rios if toca(r, rejilla(linea, 400))], 'edificios': ed})
    print('   ', ' > '.join(v[1] for v in vias), '|', len(st), 'calles', len(ed), 'edificios', len(salida[-1]['rios']), 'ríos', file=sys.stderr)
json.dump(salida, sys.stdout, separators=(',', ':'), ensure_ascii=False)
