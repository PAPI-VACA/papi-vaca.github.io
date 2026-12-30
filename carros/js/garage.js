// El taller: qué se puede comprar, cuánto cuesta, cuánto paga una carrera y
// cómo se notan las mejoras al volante. Módulo puro.
import { PLAYER_MAX_GAIN } from './ai.js';
import { CARS } from './carmesh.js';

// Los precios de las mejoras van por niveles: cada uno se compra una vez.
export const CATALOG = {
  engine: [150, 300, 500],
  grip: [120, 260, 450],
  nitro: [100, 220, 400],
  cars: { vortice: 450 },
  tracks: {},
  paints: { rosa: 60, cian: 60, lima: 60, naranja: 60, violeta: 80, hueso: 80 },
  wheels: { radios: 90, turbina: 140 },
  decals: { rayos: 70, llamas: 90, cuadros: 70 },
  spoilers: { alto: 120 },
};

// Lo que paga una carrera. Ganar cuatro veces da justo para el segundo coche.
const PAGA = [120, 95, 75, 60, 50, 40];
export function coinsFor(position, bestLap, race) {
  const i = Math.max(1, Math.min(PAGA.length, Math.round(position || PAGA.length))) - 1;
  return PAGA[i];
}

const LISTAS = { paint: 'paints', wheels: 'wheels', decal: 'decals', spoiler: 'spoilers' };
const NIVELES = ['engine', 'grip', 'nitro'];

export function priceOf(profile, kind, id) {
  if (NIVELES.includes(kind)) {
    const nivel = profile.upgrades[kind] || 0;
    return nivel < CATALOG[kind].length ? CATALOG[kind][nivel] : null;
  }
  if (kind === 'car') return CATALOG.cars[id] ?? null;
  const lista = LISTAS[kind];
  return lista ? (CATALOG[lista][id] ?? null) : null;
}

export function buy(profile, kind, id) {
  const precio = priceOf(profile, kind, id);
  if (precio === null || precio === undefined) {
    return { profile, ok: false, reason: NIVELES.includes(kind) ? 'ya está al máximo' : 'eso no está a la venta' };
  }
  if (kind === 'car' && profile.cars.includes(id)) return { profile, ok: false, reason: 'ya lo tienes' };
  const lista = LISTAS[kind];
  if (lista && (profile.owned[lista] || []).includes(id)) return { profile, ok: false, reason: 'ya lo tienes' };
  if ((profile.coins || 0) < precio) return { profile, ok: false, reason: `te faltan monedas (${precio})` };

  // Copia: si algo falla, el perfil de antes se queda como estaba.
  const p = {
    ...profile,
    coins: profile.coins - precio,
    cars: [...profile.cars],
    upgrades: { ...profile.upgrades },
    owned: { paints: [...profile.owned.paints], wheels: [...profile.owned.wheels], decals: [...profile.owned.decals], spoilers: [...profile.owned.spoilers] },
    look: { ...profile.look },
  };
  if (NIVELES.includes(kind)) p.upgrades[kind] = (p.upgrades[kind] || 0) + 1;
  else if (kind === 'car') {
    p.cars.push(id);
    // El coche nuevo llega con su pintura, sus llantas y su vinilo.
    const l = CARS[id].look;
    for (const [lista2, v] of [['paints', l.paint], ['wheels', l.wheels], ['decals', l.decal]]) if (!p.owned[lista2].includes(v)) p.owned[lista2].push(v);
    p.look = { paint: l.paint, wheels: l.wheels, decal: l.decal, spoiler: l.spoiler };
  }
  else p.owned[lista].push(id);
  return { profile: p, ok: true, reason: '' };
}

// Cuánto llevas comprado del taller, de 0 a 1: con esto sube el nivel de los
// rivales (menos que tú, que para eso mejoras).
export function upgradeFraction(profile) {
  let tiene = 0, todo = 0;
  for (const k of NIVELES) { tiene += profile.upgrades[k] || 0; todo += CATALOG[k].length; }
  return todo ? tiene / todo : 0;
}

// Las mejoras se notan al volante: punta, agarre y nitro.
export function carSpec(base, upgrades = {}) {
  const nivel = (k) => Math.min(CATALOG[k].length, Math.max(0, upgrades[k] || 0)) / CATALOG[k].length;
  const motor = nivel('engine'), agarre = nivel('grip'), nitro = nivel('nitro');
  return {
    ...base,
    maxSpeed: base.maxSpeed * (1 + PLAYER_MAX_GAIN * motor),
    accel: base.accel * (1 + 0.16 * motor),
    gripRear: base.gripRear * (1 + 0.22 * agarre),
    driftGrip: base.driftGrip * (1 + 0.10 * agarre),
    boostPower: base.boostPower * (1 + 0.25 * nitro),
    driftToBoost: base.driftToBoost * (1 + 0.20 * nitro),
  };
}

export const carBase = (id) => (CARS[id] ? CARS[id].spec : {});
