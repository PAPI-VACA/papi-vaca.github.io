// Los objetos. Lo que te toca depende del puesto: al que va último le caen los
// buenos y al líder, migajas. Es lo que mantiene viva la carrera hasta la
// última curva. Módulo puro: recibe los coches y los cambia, sin saber nada
// de cómo se dibujan.
import { nearest, pointAt } from './track.js';

export const ITEMS = ['misil', 'aceite', 'escudo', 'turbo', 'rayo'];

// Dos repartos: el del que va primero y el del que va último. Lo de en medio
// se interpola, así que cuanto peor vas, mejor te cae.
const LIDER = { misil: 0, aceite: 0.50, escudo: 0.35, turbo: 0.15, rayo: 0 };
const COLISTA = { misil: 0.30, aceite: 0, escudo: 0.10, turbo: 0.25, rayo: 0.35 };

export function weightsFor(position, total) {
  const rank = total > 1 ? Math.min(1, Math.max(0, (position - 1) / (total - 1))) : 0;
  const w = {};
  for (const k of ITEMS) w[k] = LIDER[k] + (COLISTA[k] - LIDER[k]) * rank;
  return w;
}

export function rollItem(position, total, rng = Math.random) {
  const w = weightsFor(position, total);
  let r = rng();
  for (const k of ITEMS) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return 'turbo';
}

const SHIELD_LIFE = 7;
const OIL_LIFE = 14;
const MISSILE_LIFE = 7;
const OIL_RADIUS = 2.6;
const MISSILE_HIT = 3.2;

export function useItem(kind, userId, race, cars, track) {
  const car = cars[userId];
  if (!car) return [];
  const me = race.racers.find((r) => r.id === userId);

  if (kind === 'turbo') {
    const spec = car.spec || {};
    car.boostTime = Math.max(car.boostTime || 0, (spec.driftMax || 2.2) * (spec.driftToBoost || 1.1) * 0.8);
    return [{ kind: 'turbo', on: userId, life: 0.6 }];
  }

  if (kind === 'escudo') return [{ kind: 'escudo', on: userId, life: SHIELD_LIFE }];

  if (kind === 'aceite') {
    // Se suelta justo detrás, para que no te la pises tú mismo.
    const bx = car.x - Math.sin(car.heading) * 4.5;
    const bz = car.z - Math.cos(car.heading) * 4.5;
    return [{ kind: 'aceite', from: userId, x: bx, z: bz, life: OIL_LIFE }];
  }

  if (kind === 'misil') {
    const objetivo = delante(race, me);
    if (!objetivo) return useItem('turbo', userId, race, cars, track);
    const n = nearest(track, car.x, car.z);
    return [{ kind: 'misil', from: userId, to: objetivo.id, along: n.along, lateral: 0, life: MISSILE_LIFE, x: car.x, z: car.z }];
  }

  if (kind === 'rayo') {
    const golpes = race.racers
      .filter((r) => r.id !== userId && (r.distance || 0) > (me ? me.distance || 0 : 0))
      .map((r) => ({ kind: 'rayazo', on: r.id, life: 0.5, from: userId }));
    return [{ kind: 'rayo', from: userId, life: 0.5 }, ...golpes];
  }

  return [];
}

function delante(race, me) {
  if (!me) return null;
  const mejores = race.racers
    .filter((r) => r.id !== me.id && (r.distance || 0) > (me.distance || 0))
    .sort((a, b) => (a.distance || 0) - (b.distance || 0));
  return mejores[0] || null;
}

export function tickEffects(effects, cars, dt, ctx = {}) {
  const { race, track } = ctx;
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life -= dt;

    if (e.kind === 'rayazo') {
      effects.splice(i, 1);
      golpear(effects, e.on, cars[e.on], dt, 0.65, e.from);
      continue;
    } else if (e.kind === 'golpe') {
      aplicarGolpe(cars[e.on], dt);
    } else if (e.kind === 'aceite') {
      for (const [id, car] of Object.entries(cars)) {
        if (id === e.from) continue;
        if (Math.hypot(car.x - e.x, car.z - e.z) < OIL_RADIUS) {
          // Se nota en el acto, no al frame siguiente.
          golpear(effects, id, car, dt, 0.8, e.from);
          e.life = 0;
        }
      }
    } else if (e.kind === 'misil') {
      const objetivo = cars[e.to];
      if (!objetivo || !track) { effects.splice(i, 1); continue; }
      // Persigue por la pista, no en línea recta: así no se come los muros.
      const n = nearest(track, objetivo.x, objetivo.z);
      const mio = nearest(track, e.x, e.z);
      let avance = ((n.along - mio.along) % track.total + track.total) % track.total;
      if (avance > track.total * 0.5) avance = 0;
      const paso = 42 * dt;
      const p = pointAt(track, mio.along + Math.min(paso, Math.max(paso * 0.3, avance)));
      const haciaLado = (n.lateral - mio.lateral) * Math.min(1, dt * 3);
      e.x = p.x + Math.cos(p.heading) * (mio.lateral + haciaLado);
      e.z = p.z - Math.sin(p.heading) * (mio.lateral + haciaLado);
      if (Math.hypot(e.x - objetivo.x, e.z - objetivo.z) < MISSILE_HIT) {
        effects.splice(i, 1);
        golpear(effects, e.to, objetivo, dt, 0.9, e.from);
        continue;
      }
    }

    if (e.life <= 0) effects.splice(i, 1);
  }
  return effects;
}

// El único sitio donde se pega: si hay escudo, se gasta y no pasa nada.
function golpear(effects, id, car, dt, life, from) {
  const escudo = effects.findIndex((s) => s.kind === 'escudo' && s.on === id && s.life > 0);
  if (escudo >= 0) { effects[escudo].life = 0; return; }
  aplicarGolpe(car, dt);
  effects.push({ kind: 'golpe', on: id, life, dur: life, from });
}

// Un golpe quita velocidad sin pararte. La vuelta de campana es solo dibujo:
// el rumbo no cambia, así nadie acaba mirando hacia atrás.
function aplicarGolpe(car, dt) {
  if (!car) return;
  const f = Math.pow(0.12, dt);
  car.vx *= f; car.vz *= f;
  car.speed = Math.hypot(car.vx, car.vz);
  car.drifting = true;
  car.driftCharge = 0;
}

export const hasShield = (effects, id) => effects.some((e) => e.kind === 'escudo' && e.on === id);
