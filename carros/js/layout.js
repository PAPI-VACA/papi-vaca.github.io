// Dónde va cada cosa en Bonao: los edificios en su contorno real, casas que
// rellenan los huecos, árboles y palmas. Sin three.js, para poder probarlo.
import { nearest, pointAt, onTrack, inShortcut, trackLength } from './track.js';

export const RIO = 26;          // lo ancho del Yuna y los suyos, en metros

export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const segDist = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

// ------------------------------------------------------------ rectángulos --
// {x, z, w, d, rot}: `w` a lo largo de la fachada, `d` de fondo, `rot` hacia
// dónde mira. Igual que rotation.y de three.js.
export const toWorld = (o, lx, lz) => {
  const c = Math.cos(o.rot), s = Math.sin(o.rot);
  return [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
};

export function rectPoints(o, step = 2) {
  const nx = Math.max(1, Math.ceil(o.w / step)), nz = Math.max(1, Math.ceil(o.d / step)), out = [];
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
    if (i && i < nx && k && k < nz && (i % 3 || k % 3)) continue;   // por dentro, menos
    out.push(toWorld(o, (i / nx - 0.5) * o.w, (k / nz - 0.5) * o.d));
  }
  return out;
}

export function rectsTouch(a, b) {
  const corners = (o) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => toWorld(o, i * o.w / 2, k * o.d / 2));
  const A = corners(a), B = corners(b);
  for (const r of [a.rot, a.rot + Math.PI / 2, b.rot, b.rot + Math.PI / 2]) {
    const ux = Math.sin(r), uz = Math.cos(r);
    const range = (ps) => { let lo = Infinity, hi = -Infinity; for (const [x, z] of ps) { const v = x * ux + z * uz; if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };
    const [a0, a1] = range(A), [b0, b1] = range(B);
    if (a1 <= b0 || b1 <= a0) return false;
  }
  return true;
}

// Lo que ocupa cada lugar en el suelo, en sus propias medidas: x0, x1, z0, z1.
const SUELOS = {
  park: [-32.5, 24.5, -37.5, 37.5], church: [-16.5, 14.5, -20.5, 18.4], plaza: [-23, 23, -17.6, 15],
  townhall: [-23, 23, -9, 17], hospital: [-25, 26, -9.5, 17], mall: [-13.5, 13.5, -11.5, 13.5],
  chapel: [-10, 10, -14, 14], fountain: [-12.5, 12.5, -12.5, 12.5],
};
export function footprint(place) {
  const [x0, x1, z0, z1] = SUELOS[place.kind];
  const [x, z] = toWorld(place, (x0 + x1) / 2, (z0 + z1) / 2);
  return { x, z, w: x1 - x0, d: z1 - z0, rot: place.rot };
}

// Entre la salida y la iglesia no se construye: ahí está la cancha y es por
// donde se ven la iglesia y la plaza.
export const CANCHA = { x: 60, z: 39, w: 17, d: 26, rot: -0.33 };
const DESPEJADO = [{ x: 61, z: 60, w: 32, d: 62, rot: -0.33 }];

// Sitios de los árboles del parque, en las medidas del parque.
const PARQUE = [[-27, 31], [-16, 32], [-4, 34], [8, 32], [-28, 18], [-29, 5], [-28, -9], [-27, -23], [-15, 10], [-21, -33], [-8, -34], [6, -35], [13, -27], [3, 19], [-12, 23], [18, 34], [10, -16]];

const PAREDES = [0xf6e3b4, 0xf0c9a0, 0xcfe3ea, 0xd5e6cb, 0xf7f2e6, 0xf3cfd2, 0xe9e2d2, 0xf4d58a, 0xbfdcd2, 0xf7f2e6, 0xe2b39a, 0xe9e2d2];
const VIVOS = [0xcf5b4a, 0x4b8dc2, 0xecb950, 0x5aa981, 0xf3ece0, 0xf6f0e2, 0xe7d9bd, 0xd3dde2, 0xe39a63, 0xf0dfc0];
const TECHOS = [0xa8513f, 0x9aa5ab, 0xb9c0c2, 0x8a4436, 0x5f7f72, 0x7f8f98];

// `campo`: para las pistas largas, que salen del pueblo. Fuera hay menos casas
// y más monte, y los ríos y la autopista se respetan.
export function cityLayout(track, streets, places, buildings = [], { campo = false, rios = [] } = {}) {
  const random = rng(1844);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const segs = [];
  for (const [main, pts] of streets) for (let i = 1; i < pts.length; i++) segs.push([...pts[i - 1], ...pts[i], main]);
  const aguas = rios.flatMap((r) => r.slice(1).map((q, i) => [...r[i], ...q]));
  const alAgua = (x, z, m) => aguas.some((s) => segDist(x, z, ...s) < RIO / 2 + m);
  // Cuánto pueblo hay en cada punto: los metros de calle a menos de 130 m.
  const pueblos = new Map();
  const pueblo = (along) => {
    if (!campo) return 1;
    const k = Math.round(along / 40);
    if (!pueblos.has(k)) {
      const p = pointAt(track, k * 40); let m = 0;
      for (const [ax, az, bx, bz, main] of segs) if (main !== 2 && Math.min(Math.hypot(ax - p.x, az - p.z), Math.hypot(bx - p.x, bz - p.z)) < 130) m += Math.min(150, Math.hypot(bx - ax, bz - az));
      pueblos.set(k, Math.max(0.07, Math.min(1, (m - 260) / 900)));
    }
    return pueblos.get(k);
  };
  // Delante de cada lugar no se construye: lo que hay que ver, se ve.
  const delante = places.filter((p) => ['townhall', 'hospital', 'mall'].includes(p.kind)).map((p) => {
    const [x0, x1, , z1] = SUELOS[p.kind], [x, z] = toWorld(p, (x0 + x1) / 2, z1 + 10);
    return { x, z, w: x1 - x0, d: 20, rot: p.rot };
  });
  const ocupado = [...places.map(footprint), ...delante, ...(campo ? [] : DESPEJADO)];
  const centro = places.find((p) => p.kind === 'park') || { x: 0, z: 0 };

  const houses = [];
  const grid = new Map();
  const near = (o) => {
    const out = new Set();
    const R = 48;
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const h of grid.get(`${Math.floor(o.x / R) + i},${Math.floor(o.z / R) + k}`) || []) out.add(h);
    return out;
  };
  const cabe = (o, calle) => {
    if (alAgua(o.x, o.z, Math.hypot(o.w, o.d) / 2)) return false;
    const n = nearest(track, o.x, o.z), radio = Math.hypot(o.w, o.d) / 2;
    if (n.dist < n.w / 2 + radio + 5 || track.shortcuts.length) {
      for (const [x, z] of rectPoints(o, 2)) {
        const m = nearest(track, x, z);
        if (m.dist < m.w / 2 + 3.6 || onTrack(track, x, z)) return false;
        for (const [dx, dz] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) if (inShortcut(track, x + dx, z + dz)) return false;
      }
    }
    if (ocupado.some((f) => Math.hypot(f.x - o.x, f.z - o.z) < radio + Math.hypot(f.w, f.d) / 2 && rectsTouch(f, o))) return false;
    for (const h of near(o)) if (rectsTouch(h, o)) return false;
    if (calle) {
      const cerca = segs.filter((s) => segDist(o.x, o.z, ...s) < radio + (s[4] === 2 ? 10 : 4));
      if (cerca.length && rectPoints(o, 2.5).some(([x, z]) => cerca.some((s) => segDist(x, z, ...s) < (s[4] === 2 ? 10 : 4)))) return false;
    }
    return true;
  };
  const poner = (o) => {
    const alCentro = Math.hypot(o.x - centro.x, o.z - centro.z);
    const n = nearest(track, o.x, o.z);
    // En el centro, comercios; hacia fuera, casas.
    o.shop = o.w > 5 && (o.w > 15 || random() < (alCentro < 260 ? 0.72 : n.dist < 30 ? 0.42 : 0.12));
    o.floors = o.shop ? 1 + (random() < 0.62) + (random() < 0.16) : 1 + (random() < 0.3);
    const vecinos = [...near(o)].filter((h) => Math.hypot(h.x - o.x, h.z - o.z) < 24).map((h) => h.color);
    for (let i = 0; i < 6; i++) { o.color = pick(o.shop ? VIVOS : PAREDES); if (!vecinos.includes(o.color)) break; }
    o.roof = pick(TECHOS);
    o.seed = Math.floor(random() * 1e6);
    houses.push(o);
    const k = `${Math.floor(o.x / 48)},${Math.floor(o.z / 48)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(o);
  };

  // 1. Los edificios de verdad. La pista es más ancha que la calle: al que la
  // pisa se le corre hacia atrás, y si no cabe se le recorta el fondo.
  for (const [x, z, w, d, rot] of buildings) {
    const n = nearest(track, x, z), p = pointAt(track, n.along);
    const l = Math.hypot(x - p.x, z - p.z) || 1, ux = (x - p.x) / l, uz = (z - p.z) / l;
    let listo = null;
    for (const k of [1, 0.8, 0.62]) {
      for (let s = 0; s <= 9 && !listo; s += 1.5) {
        const o = { x: x + ux * s, z: z + uz * s, w: Math.max(4, w * k), d: Math.max(4, d * k), rot, real: true };
        if (cabe(o, false)) listo = o;
      }
      if (listo) break;
    }
    if (listo) poner(listo);
  }

  // 2. Frentes a lo largo de la pista, donde el mapa no trae nada.
  const total = trackLength(track);
  for (const side of [-1, 1]) {
    for (let along = 4; along < total; along += 4) {
      const p = pointAt(track, along);
      const w = 7.5 + random() * 5, d = 8 + random() * 4, off = side * (p.w / 2 + 4.4 + (p.w > 19 ? 9 : 0) + d / 2);
      const o = { x: p.x + Math.cos(p.heading) * off, z: p.z - Math.sin(p.heading) * off, w, d, rot: p.heading - side * Math.PI / 2 };
      if (random() < 0.86 * pueblo(along) && cabe(o, true)) { poner(o); along += w - 4 + random() * 1.5; }
    }
  }

  // 3. El resto de las calles que se ven desde la pista.
  for (const [ax, az, bx, bz, main] of segs) {
    if (main === 2) continue;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 8) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len, rumbo = Math.atan2(ux, uz);
    for (let s = 5; s < len - 4; s += 11.5) {
      for (const side of [-1, 1]) {
        const w = 8 + random() * 3, d = 7.5 + random() * 3, off = side * (5.4 + d / 2);
        const o = { x: ax + ux * s + uz * off, z: az + uz * s - ux * off, w, d, rot: rumbo - side * Math.PI / 2 };
        if (nearest(track, o.x, o.z).dist < (campo ? 90 : 125) && cabe(o, true)) poner(o);
      }
    }
  }

  const palms = [], trees = [];
  const libre = (x, z, r, margen = 1.6) => {
    if (alAgua(x, z, 1)) return false;
    const n = nearest(track, x, z);
    if (n.dist < n.w / 2 + margen) return false;
    for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (inShortcut(track, x + dx, z + dz)) return false;
    const o = { x, z, w: r * 2, d: r * 2, rot: 0 };
    for (const h of near(o)) if (rectsTouch(h, o)) return false;
    return true;
  };
  const enLugar = (x, z, r) => ocupado.some((f) => rectsTouch(f, { x, z, w: r * 2, d: r * 2, rot: 0 }));

  for (const place of places) {
    if (place.kind === 'park') {
      for (const [lx, lz] of PARQUE) {
        const [x, z] = toWorld(place, lx, lz);
        if (libre(x, z, 0.6, 3)) trees.push({ x, z, s: 0.85 + random() * 0.4, rot: random() * 6 });
      }
      for (const [lx, lz] of [[-3, -2], [1.5, -8], [-3, 12], [21, -10], [21, 30]]) {
        const [x, z] = toWorld(place, lx, lz);
        if (libre(x, z, 0.5)) palms.push({ x, z, s: 0.95 + random() * 0.25, rot: random() * 6 });
      }
    } else if (place.kind === 'church' || place.kind === 'hospital') {
      for (const [lx, lz] of place.kind === 'church' ? [[-12.5, -10], [-12, 6], [11.5, -9], [11.8, 2], [-13, -17]] : [[4, 14], [10, 13], [16, 14], [22, 13]]) {
        const [x, z] = toWorld(place, lx, lz);
        if (libre(x, z, 0.4)) palms.push({ x, z, s: 0.7 + random() * 0.2, rot: random() * 6 });
      }
    }
  }
  // Palmas en la acera, alternando lados; ninguna delante de la iglesia.
  for (let along = 8; along < total; along += 21) {
    const p = pointAt(track, along), side = Math.round(along / 21) % 2 ? 1 : -1, off = side * (p.w / 2 + 2.6);
    const x = p.x + Math.cos(p.heading) * off, z = p.z - Math.sin(p.heading) * off;
    if (libre(x, z, 0.4) && !enLugar(x, z, 0.4) && !(along < 90 && side > 0)) palms.push({ x, z, s: 0.85 + random() * 0.4, rot: random() * 6 });
  }
  // Árboles en los solares que quedan libres.
  for (let along = 0; along < total; along += 9) {
    const p = pointAt(track, along), side = random() < 0.5 ? 1 : -1, off = side * (p.w / 2 + 9 + random() * 26);
    const x = p.x + Math.cos(p.heading) * off, z = p.z - Math.sin(p.heading) * off;
    if (random() < 0.7 && libre(x, z, 2.6, 6) && !enLugar(x, z, 3) && !segs.some((s) => segDist(x, z, ...s) < (s[4] === 2 ? 11 : 5))) trees.push({ x, z, s: 0.6 + random() * 0.45, rot: random() * 6 });
  }
  // Monte a los lados donde se acaba el pueblo: árboles y palmas revueltos.
  if (campo) for (let along = 0; along < total; along += 11) {
    if (random() > 1.05 - pueblo(along) * 1.5) continue;
    const p = pointAt(track, along);
    for (const side of [-1, 1]) {
      const off = side * (p.w / 2 + 6 + random() ** 1.6 * 48), x = p.x + Math.cos(p.heading) * off, z = p.z - Math.sin(p.heading) * off;
      if (!libre(x, z, 2, 5) || enLugar(x, z, 3) || segs.some((s) => segDist(x, z, ...s) < (s[4] === 2 ? 11 : 5)) || trees.some((t) => Math.abs(t.x - x) < 5 && Math.abs(t.z - z) < 5)) continue;
      (random() < 0.7 ? trees : palms).push({ x, z, s: 0.75 + random() * 0.6, rot: random() * 6 });
    }
  }
  // Vida en la calle: gente en la acera, motores delante de los comercios,
  // puestos de frutas y carros parqueados en las calles que cruzan.
  const people = [], motos = [], stands = [], cars = [];
  const acera = (along, side, lat, rumbo) => { const p = pointAt(track, along), off = side * (p.w / 2 + lat); return { x: p.x + Math.cos(p.heading) * off, z: p.z - Math.sin(p.heading) * off, rot: p.heading - (side * Math.PI) / 2 + rumbo, s: 1 }; };
  const estorba = (o, r) => [...palms, ...stands, ...motos].some((p) => Math.hypot(p.x - o.x, p.z - o.z) < r) || !libre(o.x, o.z, 0.4, 1.7);
  const lugares = places.filter((p) => ['park', 'church', 'townhall', 'mall', 'hospital'].includes(p.kind));
  for (let along = 6; along < total; along += 13) {
    if (campo && random() > pueblo(along) * 0.8) continue;
    const p = pointAt(track, along), centro = lugares.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 75) || along < 150;
    for (const side of [-1, 1]) {
      const dado = random();
      if (dado < 0.055) { const o = acera(along, side, 3.1, 0); if (!estorba(o, 2)) stands.push(o); }
      else if (dado < 0.2) for (let i = 0; i < 1 + random() * 2.6; i++) { const o = acera(along + i * 1.1, side, 2.6, 0.5 + random() * 0.3); if (!estorba(o, 0.9)) motos.push(o); }
      else if (dado < (centro ? 0.86 : 0.42)) for (let i = 0; i < 1 + random() * (centro ? 4 : 2); i++) {
        const o = acera(along + 3 + i * (0.8 + random() * 0.5), side, 1.75 + random() * 1.5, (random() - 0.5) * 0.9);
        if (!estorba(o, 0.7)) people.push({ ...o, s: 0.92 + random() * 0.16 });
      }
    }
  }
  for (const [main, pts] of streets) if (main !== 2) for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, lat = (main ? 4.5 : 3.4) - 1.05;
    for (let s = 9; s < len - 9; s += 6.4) {
      const side = random() < 0.5 ? 1 : -1, o = { x: ax + ux * s + uz * lat * side, z: az + uz * s - ux * lat * side, w: 1.9, d: 4.6, rot: Math.atan2(ux, uz) + (side > 0 ? 0 : Math.PI), s: 1 };
      const n = nearest(track, o.x, o.z);
      if (random() > 0.34 || n.dist > 95) continue;
      const pisa = rectPoints(o, 1.5).some(([x, z]) => { const q = nearest(track, x, z); return q.dist < q.w / 2 + 5 || [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dz]) => inShortcut(track, x + dx, z + dz)); });
      const cruce = segs.some((g) => (g[0] !== ax || g[1] !== az || g[2] !== bx || g[3] !== bz) && segDist(o.x, o.z, ...g) < 7);
      if (pisa || cruce || ocupado.some((f) => rectsTouch(f, o)) || cars.some((c) => rectsTouch({ ...c, w: 1.9, d: 5 }, o))) continue;
      cars.push(o);
    }
  }
  return { houses, palms, trees, people, motos, stands, cars };
}

// El reparto en números sueltos, para guardarlo ya calculado (tools/ciudad.mjs).
const corto = (v, n = 100) => Math.round(v * n) / n;
const SUELTOS = ['palms', 'trees', 'people', 'motos', 'stands', 'cars'];
// `n`: con cuántas partes de metro. A las largas les basta con el decímetro, y
// ordenadas por sitio se comprimen mejor.
const vecinos = (l, n) => (n === 100 ? l : [...l].sort((a, b) => Math.floor(a.z / 60) - Math.floor(b.z / 60) || a.x - b.x));
export const packLayout = (all, n = 100) => ({
  houses: vecinos(all.houses, n).map((h) => [corto(h.x, n), corto(h.z, n), corto(h.w, n), corto(h.d, n), corto(h.rot, n * 10), h.shop ? 1 : 0, h.floors, h.color, h.roof, n === 100 ? h.seed : h.seed % 1000, h.real ? 1 : 0]),
  ...Object.fromEntries(SUELTOS.map((k) => [k, vecinos(all[k], n).map((p) => [corto(p.x, n), corto(p.z, n), corto(p.s, n), corto(p.rot, n)])])),
});
export const unpackLayout = (all) => ({
  houses: all.houses.map(([x, z, w, d, rot, shop, floors, color, roof, seed, real]) => ({ x, z, w, d, rot, shop: !!shop, floors, color, roof, seed, real: !!real })),
  ...Object.fromEntries(SUELTOS.map((k) => [k, all[k].map(([x, z, s, rot]) => ({ x, z, s, rot }))])),
});
