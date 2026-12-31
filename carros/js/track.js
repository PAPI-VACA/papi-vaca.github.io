// El circuito: una línea central cerrada con anchura, más los atajos, los
// sitios de las cajas y los sectores que hay que pisar para que la vuelta
// cuente. Módulo puro, sin three.js: de aquí comen la pista en 3D, la IA, la
// carrera y los objetos.

import { BONAO_POINTS } from './bonao.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Bahía Neón: recta larga de meta, curva rápida al este, horquilla, chicane y
// una vuelta ancha por el sur. Medidas en metros.
const BAHIA_POINTS = [
  { x: 0, z: 0, w: 17, tag: 'meta' },
  { x: 0, z: 35, w: 17 },
  { x: 0, z: 70, w: 17 },
  { x: 0, z: 105, w: 16 },
  { x: 6, z: 140, w: 15 },
  { x: 18, z: 152, w: 15 },
  { x: 36, z: 160, w: 15 },
  { x: 60, z: 163, w: 15 },
  { x: 95, z: 163, w: 15 },
  { x: 130, z: 160, w: 15, tag: 'atajo-in' },
  { x: 158, z: 152, w: 14 },
  { x: 172, z: 134, w: 13 },
  { x: 166, z: 116, w: 13 },
  { x: 146, z: 110, w: 14 },
  { x: 124, z: 112, w: 15 },
  { x: 100, z: 118, w: 15, tag: 'atajo-out' },
  { x: 78, z: 112, w: 14, tag: 'rampa-in' },
  { x: 66, z: 96, w: 11 },
  { x: 74, z: 80, w: 11 },
  { x: 56, z: 68, w: 12 },
  { x: 28, z: 52, w: 15, tag: 'rampa-out' },
  { x: 2, z: 36, w: 15 },
  { x: -16, z: 14, w: 15 },
  { x: -24, z: -12, w: 15 },
  { x: -16, z: -40, w: 15 },
  { x: 8, z: -52, w: 15 },
  { x: 34, z: -44, w: 15 },
  { x: 44, z: -20, w: 15 },
  { x: 34, z: -6, w: 16 },
  { x: 16, z: -6, w: 16 },
  { x: 4, z: -10, w: 17 },
];

const BAHIA_SHORTCUTS = [
  { from: 'atajo-in', to: 'atajo-out', w: 8, kind: 'callejon' },
  { from: 'rampa-in', to: 'rampa-out', w: 9, kind: 'rampa' },
];

// Filas de cajas: a qué altura de la vuelta y a qué lado de la línea central.
const BAHIA_BOXES = [0.10, 0.27, 0.44, 0.61, 0.82];
const BOX_LATERAL = [-4.5, 0, 4.5];

// La línea central se dibuja a mano con pocos puntos, pero se suaviza antes de
// usarla: así no hay esquinas en pico ni para dibujar la pista ni para rodar
// sobre ella, que es la misma línea para las dos cosas.
function smooth(points, abierta = false, step = 7) {
  const n = points.length;
  const at = abierta ? (i) => points[clamp(i, 0, n - 1)] : (i) => points[((i % n) + n) % n];
  const out = [];
  for (let i = 0; i < (abierta ? n - 1 : n); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const len = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const cuts = Math.max(1, Math.round(len / step));
    for (let k = 0; k < cuts; k++) {
      const t = k / cuts, t2 = t * t, t3 = t2 * t;
      const h = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({
        x: h(p0.x, p1.x, p2.x, p3.x),
        z: h(p0.z, p1.z, p2.z, p3.z),
        w: p1.w + (p2.w - p1.w) * t,
        tag: k === 0 ? p1.tag : undefined,
      });
    }
  }
  if (abierta) out.push({ ...points[n - 1] });
  return out;
}

// `abierta`: de un punto a otro, sin vuelta. Se sale en `salida` y se llega en
// `meta`; lo que sobra detrás y delante es para la parrilla y para frenar.
export function buildTrackData({ name, points: raw, shortcuts = [], boxRows = [], laps = 3, abierta = false, salida = 0, frenada = 0, id = 'centro' }) {
  const points = smooth(raw, abierta);
  const segs = [];
  let total = 0;
  for (let i = 0; i < points.length - (abierta ? 1 : 0); i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    segs.push({ a, b, dx, dz, len, start: total, heading: Math.atan2(dx, dz) });
    total += len;
  }
  const index = (tag) => points.findIndex((p) => p.tag === tag);
  const track = { id, name, points, segs, total, laps, abierta, salida, meta: abierta ? total - frenada : 0, shortcuts: [], itemSpots: [], sectors: [0, 0.25, 0.5, 0.75], celdas: new Map() };
  // Lo que se corre de verdad: la vuelta, o de la salida a la meta.
  track.largo = abierta ? track.meta - salida : total;

  for (const s of shortcuts) {
    const i = index(s.from), j = index(s.to);
    if (i < 0 || j < 0) continue;
    const a = points[i], b = points[j];
    track.shortcuts.push({ ...s, i, j, a, b, len: Math.hypot(b.x - a.x, b.z - a.z), main: (segs[j].start - segs[i].start + total) % total });
  }

  for (const row of boxRows) {
    const p = pointAt(track, salida + row * track.largo);
    for (const lat of BOX_LATERAL) {
      track.itemSpots.push({ x: p.x + Math.cos(p.heading) * lat, z: p.z - Math.sin(p.heading) * lat });
    }
  }
  return track;
}

export const trackLength = (track) => track.total;

export function pointAt(track, along) {
  const d = track.abierta ? clamp(along, 0, track.total) : ((along % track.total) + track.total) % track.total;
  let lo = 0, hi = track.segs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (track.segs[m].start <= d) lo = m; else hi = m - 1; }
  const seg = track.segs[lo];
  const t = seg.len > 0 ? (d - seg.start) / seg.len : 0;
  return {
    x: seg.a.x + seg.dx * t,
    z: seg.a.z + seg.dz * t,
    w: seg.a.w + (seg.b.w - seg.a.w) * t,
    heading: seg.heading,
  };
}

// En una pista de 8 km no se puede mirar cada tramo en cada consulta. Cada
// casilla de 40 m guarda los únicos que pueden ser el más cercano desde ella.
const CASILLA = 40, DIAGONAL = CASILLA * Math.SQRT2;
function candidatos(track, x, z) {
  const i = Math.floor(x / CASILLA), k = Math.floor(z / CASILLA), clave = i * 100003 + k;
  let lista = track.celdas.get(clave);
  if (lista) return lista;
  const cx = (i + 0.5) * CASILLA, cz = (k + 0.5) * CASILLA;
  let min = Infinity;
  const ds = track.segs.map((s) => {
    const t = clamp(((cx - s.a.x) * s.dx + (cz - s.a.z) * s.dz) / (s.len * s.len || 1), 0, 1), d = Math.hypot(cx - s.a.x - s.dx * t, cz - s.a.z - s.dz * t);
    if (d < min) min = d;
    return d;
  });
  lista = [];
  ds.forEach((d, n) => { if (d <= min + DIAGONAL) lista.push(n); });
  if (track.celdas.size > 20000) track.celdas.clear();
  track.celdas.set(clave, lista);
  return lista;
}

export function nearest(track, x, z) {
  let best = null;
  for (const i of candidatos(track, x, z)) {
    const s = track.segs[i];
    if (s.len === 0) continue;
    const t = clamp(((x - s.a.x) * s.dx + (z - s.a.z) * s.dz) / (s.len * s.len), 0, 1);
    const px = s.a.x + s.dx * t, pz = s.a.z + s.dz * t;
    const dist = Math.hypot(x - px, z - pz);
    if (!best || dist < best.dist) {
      // A la derecha de la marcha es positivo, igual que en el coche.
      const rx = s.dz / s.len, rz = -s.dx / s.len;
      best = {
        index: i, t, dist,
        along: s.start + s.len * t,
        lateral: (x - px) * rx + (z - pz) * rz,
        w: s.a.w + (s.b.w - s.a.w) * t,
        heading: s.heading,
      };
    }
  }
  return best;
}

// Dentro de un atajo también se está en pista.
export function inShortcut(track, x, z) {
  for (const s of track.shortcuts) {
    const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
    const len2 = dx * dx + dz * dz;
    if (len2 === 0) continue;
    const t = clamp(((x - s.a.x) * dx + (z - s.a.z) * dz) / len2, 0, 1);
    const px = s.a.x + dx * t, pz = s.a.z + dz * t;
    if (Math.hypot(x - px, z - pz) <= s.w / 2) return s;
  }
  return null;
}

export function onTrack(track, x, z) {
  const n = nearest(track, x, z);
  if (Math.abs(n.lateral) <= n.w / 2 && (!track.abierta || n.dist <= n.w / 2)) return true;       // en los extremos no se puede seguir
  return !!inShortcut(track, x, z);
}

// Los muros no rebotan: devuelven el coche al borde y avisan del golpe, que es
// lo que luego le quita velocidad.
export function wallPush(track, x, z, margin = 0.05) {
  if (onTrack(track, x, z)) return { x, z, hit: false };
  // Se vuelve al borde más cercano: el de la pista o el de un atajo.
  const n = nearest(track, x, z);
  const limit = Math.max(0, n.w / 2 - margin);
  const p = pointAt(track, n.along);
  const side = Math.sign(n.lateral) || 1;
  let best = { x: p.x + Math.cos(p.heading) * limit * side, z: p.z - Math.sin(p.heading) * limit * side };
  let dist = Math.hypot(best.x - x, best.z - z);
  for (const s of track.shortcuts) {
    const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
    const t = clamp(((x - s.a.x) * dx + (z - s.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const cx = s.a.x + dx * t, cz = s.a.z + dz * t;
    const d = Math.hypot(x - cx, z - cz) || 1;
    const r = Math.min(d, s.w / 2 - margin);
    const q = { x: cx + (x - cx) / d * r, z: cz + (z - cz) / d * r };
    const dq = Math.hypot(q.x - x, q.z - z);
    if (dq < dist) { best = q; dist = dq; }
  }
  return { ...best, hit: true };
}

// Chocar contra el muro: se pierde la velocidad que va hacia él, no la que va a
// lo largo. Un golpecito al tocar y algo de roce mientras se arrastra.
export function hitWall(track, car, dt) {
  const push = wallPush(track, car.x, car.z);
  if (!push.hit) { car.clear = (car.clear ?? 1) + dt; return false; }
  const ox = car.x - push.x, oz = car.z - push.z;
  const len = Math.hypot(ox, oz);
  car.x = push.x; car.z = push.z;
  if (len > 1e-6) {
    const nx = ox / len, nz = oz / len;
    const hacia = car.vx * nx + car.vz * nz;
    if (hacia > 0) { car.vx -= nx * hacia; car.vz -= nz * hacia; }
  }
  // Contra el muro el morro se va enderezando: nadie se queda clavado de punta.
  let desvio = nearest(track, car.x, car.z).heading - car.heading; while (desvio > Math.PI) desvio -= Math.PI * 2; while (desvio < -Math.PI) desvio += Math.PI * 2;
  if (Math.abs(desvio) < 1.5) car.heading += desvio * Math.min(1, dt * 3.2);
  const nuevo = (car.clear ?? 1) > 0.25;       // venía suelto: es un golpe
  const f = (nuevo ? 0.9 : 1) * Math.exp(-0.5 * dt);
  car.vx *= f; car.vz *= f;
  car.speed = Math.hypot(car.vx, car.vz);
  car.clear = 0;
  return nuevo;
}

export const shortcutLengths = (track) => track.shortcuts.map((s) => ({ from: s.a, to: s.b, shortcut: s.len, main: s.main }));

export const BAHIA_NEON = buildTrackData({
  name: 'Bahía Neón',
  points: BAHIA_POINTS,
  shortcuts: BAHIA_SHORTCUTS,
  boxRows: BAHIA_BOXES,
  laps: 3,
});

// El circuito del juego: las calles del centro de Bonao. El atajo cruza por un
// solar en la esquina de la Avenida Libertad.
export const BONAO = buildTrackData({
  name: 'Bonao',
  points: BONAO_POINTS,
  shortcuts: [{ from: 'atajo-in', to: 'atajo-out', w: 9, kind: 'solar' }],
  boxRows: [0.07, 0.24, 0.45, 0.66, 0.86],
  laps: 3,
});

// El mismo recorrido al revés: otra carrera, con otras curvas.
const alReves = [BONAO_POINTS[0], ...BONAO_POINTS.slice(1).reverse()].map((p) => ({ ...p, ...(p.tag === 'atajo-in' ? { tag: 'atajo-out' } : p.tag === 'atajo-out' ? { tag: 'atajo-in' } : {}) }));
export const BONAO_REVES = buildTrackData({
  name: 'Bonao al revés',
  points: alReves,
  shortcuts: [{ from: 'atajo-in', to: 'atajo-out', w: 9, kind: 'solar' }],
  boxRows: [0.14, 0.34, 0.55, 0.76, 0.93],
  laps: 3,
});

// Las pistas largas vienen aparte y se cargan al elegirlas (carros/pistas).
const filas = (n) => Array.from({ length: n }, (_, i) => (i + 0.45) / n);
export function pistaLarga(datos, reves = false) {
  let ps = datos.puntos.map(([x, z, w]) => ({ x, z, w }));
  if (reves) ps = datos.abierta ? ps.reverse() : [ps[0], ...ps.slice(1).reverse()];
  const km = ps.length * 14 / 1000;
  return buildTrackData({ id: datos.id, name: datos.nombre + (reves ? ' al revés' : ''), points: ps, abierta: datos.abierta, salida: datos.abierta ? 70 : 0, frenada: datos.abierta ? 260 : 0, laps: 1, boxRows: filas(Math.round(km * 2.1)) });
}

// Lo cerrada que es la pista en cada punto (1 / radio), cada 5 m, y a cuánto se
// puede llegar ahora para pasar la curva que venga frenando a tiempo.
const PASO_K = 5;
export function curvatura(track) {
  if (track.kappa) return track.kappa;
  const n = Math.ceil(track.total / PASO_K), k = new Float32Array(n);
  for (let i = 0; i < n; i++) { let d = pointAt(track, i * PASO_K + 14).heading - pointAt(track, i * PASO_K - 14).heading; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; k[i] = Math.abs(d) / 28; }
  return (track.kappa = k);
}
export function velocidadSegura(track, along, lateral, freno, ahora) {
  const k = curvatura(track), n = k.length, i0 = Math.floor((((along % track.total) + track.total) % track.total) / PASO_K), lejos = Math.min(60, Math.ceil(((ahora * ahora) / (2 * freno) + 30) / PASO_K));
  let v = Infinity;
  for (let j = 0; j <= lejos; j++) {
    const i = track.abierta ? Math.min(n - 1, i0 + j) : (i0 + j) % n, c = k[i];
    if (c < 0.002) continue;
    const r = 1 / c + 5;                       // se corta por dentro: la curva se abre
    v = Math.min(v, Math.sqrt(lateral * r + 2 * freno * j * PASO_K));
  }
  return v;
}
