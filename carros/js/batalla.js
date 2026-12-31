// La batalla de globos en el Parque Duarte: tres globos cada uno, noventa
// segundos, y a reventar los de los demás. Módulo puro: dónde se puede estar,
// contra qué se choca y qué hace la máquina.
import { toWorld } from './layout.js';

const R = 1.15;                         // medio ancho del carro
export const ARENA = { x0: -30, x1: 22, z0: -35, z1: 35 };
// En las medidas del parque: la glorieta, Duarte y su cuña, las letras.
const FIJOS = [[9, 5, 7.7], [-8, -15, 2.4], [-9.6, -18, 2.2], [15.6, 24, 1.4], [18.5, 23, 1.6], [21, 21.6, 1.4]];

export function createArena(parque, arboles = []) {
  const c = Math.cos(parque.rot), s = Math.sin(parque.rot);
  const local = (x, z) => { const dx = x - parque.x, dz = z - parque.z; return [dx * c - dz * s, dx * s + dz * c]; };
  const obst = [...FIJOS.map(([x, z, r]) => ({ x, z, r })), ...arboles.map((a) => { const [x, z] = local(a.x, a.z); return { x, z, r: 0.55 }; }).filter((o) => o.x > ARENA.x0 - 2 && o.x < ARENA.x1 + 2 && o.z > ARENA.z0 - 2 && o.z < ARENA.z1 + 2)];
  const mundo = (x, z) => toWorld({ ...parque }, x, z);
  // Devuelve el carro adentro y le quita la velocidad que iba contra lo que tocó.
  function choca(car) {
    let [x, z] = local(car.x, car.z), golpe = 0;
    const empuja = (nx, nz, d) => { x += nx * d; z += nz * d; const [wx, wz] = [nx * c + nz * s, -nx * s + nz * c], v = car.vx * wx + car.vz * wz; if (v < 0) { golpe = Math.max(golpe, -v); car.vx -= wx * v * 1.35; car.vz -= wz * v * 1.35; } };
    if (x < ARENA.x0 + R) empuja(1, 0, ARENA.x0 + R - x); if (x > ARENA.x1 - R) empuja(-1, 0, x - ARENA.x1 + R);
    if (z < ARENA.z0 + R) empuja(0, 1, ARENA.z0 + R - z); if (z > ARENA.z1 - R) empuja(0, -1, z - ARENA.z1 + R);
    for (const o of obst) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 0.01; if (d < o.r + R) empuja(dx / d, dz / d, o.r + R - d); }
    [car.x, car.z] = mundo(x, z); car.speed = Math.hypot(car.vx, car.vz);
    return golpe;
  }
  const salidas = [[-24, -28, 0.7], [16, -28, -0.7], [-26, 28, 2.4], [2, 29, 3.0], [-26, 0, 1.57], [17, -10, -1.9]].map(([x, z, h]) => { const [wx, wz] = mundo(x, z); return { x: wx, z: wz, heading: h + parque.rot }; });
  const cajas = [[-18, -14], [2, -20], [-18, 14], [-3, 20], [14, -18], [-4, -4], [-27, -12], [19, 9]].map(([x, z]) => { const [wx, wz] = mundo(x, z); return { x: wx, z: wz }; });
  return { local, mundo, choca, obst, salidas, cajas };
}

export const GLOBOS = 3, DURA = 90;
export function createBatalla(ids) {
  const j = Object.fromEntries(ids.map((id) => [id, { globos: GLOBOS, reventados: 0, inmune: 0 }]));
  const vivos = () => ids.filter((id) => j[id].globos > 0);
  const orden = () => [...ids].sort((a, b) => (j[b].globos > 0) - (j[a].globos > 0) || j[b].reventados + j[b].globos - j[a].reventados - j[a].globos || j[b].reventados - j[a].reventados);
  return {
    j, vivos, orden, tiempo: DURA,
    revienta(a, de) { const v = j[a]; if (!v || v.globos <= 0 || v.inmune > 0) return false; v.globos--; v.inmune = 2; if (j[de] && de !== a) j[de].reventados++; return true; },
    tick(dt) { this.tiempo = Math.max(0, this.tiempo - dt); for (const id of ids) j[id].inmune = Math.max(0, j[id].inmune - dt); return this.tiempo <= 0 || vivos().length <= 1; },
  };
}

// La máquina: a por una caja si va vacía, a por alguien si lleva algo, y
// siempre rodeando lo que tenga delante.
export function pilotoBatalla(mente, car, arena, { cajas, rivales, armado }, dt) {
  mente.t = (mente.t || 0) - dt; mente.atasco = car.speed < 2 ? (mente.atasco || 0) + dt : 0;
  if (mente.t <= 0 || !mente.meta) {
    const lista = (armado ? rivales : cajas).map((o) => ({ o, d: Math.hypot(o.x - car.x, o.z - car.z) + Math.random() * 16 })).sort((a, b) => a.d - b.d);
    mente.meta = (lista[0] || { o: arena.salidas[0] }).o; mente.t = 1.2 + Math.random() * 1.6;
  }
  if (mente.atasco > 0.6) mente.reversa = 0.7;
  mente.reversa = Math.max(0, (mente.reversa || 0) - dt);
  const [x, z] = arena.local(car.x, car.z), [mx, mz] = arena.local(mente.meta.x, mente.meta.z);
  let dx = mx - x, dz = mz - z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  for (const o of arena.obst) { const ox = o.x - x, oz = o.z - z, f = ox * dx + oz * dz, l = ox * dz - oz * dx; if (f > 0 && f < 12 && Math.abs(l) < o.r + 2.2) { const k = (1 - f / 12) * 1.5 * (l > 0 ? 1 : -1), nx = dx - dz * k, nz = dz + dx * k; dx = nx; dz = nz; } }
  const rumbo = arenaRumbo(arena, dx, dz); let e = rumbo - car.heading; while (e > Math.PI) e -= Math.PI * 2; while (e < -Math.PI) e += Math.PI * 2;
  const cerca = armado && d < 13 && Math.abs(e) < 0.35;
  if (mente.reversa > 0) return { steer: e > 0 ? 1 : -1, throttle: 0, brake: 1, handbrake: false, useItem: false };
  return { steer: Math.max(-1, Math.min(1, -e * 2.2)), throttle: Math.abs(e) > 1.4 && car.speed > 12 ? 0 : 0.85, brake: Math.abs(e) > 1.7 && car.speed > 14 ? 1 : 0, handbrake: false, useItem: cerca };
}
const arenaRumbo = (arena, dx, dz) => { const [ax, az] = arena.mundo(0, 0), [bx, bz] = arena.mundo(dx, dz); return Math.atan2(bx - ax, bz - az); };
