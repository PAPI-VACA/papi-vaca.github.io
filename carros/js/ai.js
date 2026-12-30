// Los rivales. Siguen la línea ideal mirando unos metros por delante, frenan
// si lo que viene es cerrado, y cada uno lleva su manía para que no vayan
// clavados. La goma elástica les aprieta un poco si se quedan atrás, pero
// nunca por encima de su tope: el diseño pide carrera viva, no trampas.
import { nearest, pointAt, trackLength } from './track.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Cuánto puede crecer la punta del jugador con el taller al completo, y cuánto
// la del rival. El rival sube menos: mejorar tiene que notarse.
export const PLAYER_MAX_GAIN = 0.18;

export const levelFor = (playerFraction) => clamp(playerFraction, 0, 1);
export const aiTopSpeed = (spec, level) => spec.maxSpeed * (0.88 + 0.12 * clamp(level, 0, 1));

// Azar repetible: dos rivales del mismo nivel salen distintos, pero siempre
// los mismos para la misma semilla.
function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function createDriver(track, level = 0.7, opts = {}) {
  const r = rng(opts.seed ?? 1);
  const lvl = clamp(level, 0, 1);
  return {
    level: lvl,
    seed: opts.seed ?? 1,
    // Cada uno traza por su sitio y mira más o menos lejos.
    offset: (r() * 2 - 1) * 3.2,
    lookahead: 13 + r() * 5 + lvl * 3,
    gain: 2.0 + r() * 0.5,
    brakeSkill: 0.78 + lvl * 0.2 + r() * 0.04,
    wobble: (1 - lvl) * 1.8 + r() * 0.4,
    phase: r() * 10,
    time: 0,
    target: 0,
    driftUse: lvl > 0.55,
  };
}

export function driveAI(driver, car, track, race = null, dt = 1 / 60) {
  driver.time += dt;
  const spec = car.spec || {};
  const total = trackLength(track);
  const n = nearest(track, car.x, car.z);

  // A dónde voy: un punto de la línea ideal, un poco a mi aire.
  const serpenteo = Math.sin(driver.time * 0.6 + driver.phase) * driver.wobble;
  const lat = driver.offset + serpenteo;
  const ahead = pointAt(track, n.along + driver.lookahead);
  const tx = ahead.x + Math.cos(ahead.heading) * lat;
  const tz = ahead.z - Math.sin(ahead.heading) * lat;
  let giro = Math.atan2(tx - car.x, tz - car.z) - car.heading;
  while (giro > Math.PI) giro -= Math.PI * 2;
  while (giro < -Math.PI) giro += Math.PI * 2;
  const steer = clamp(-giro * driver.gain, -1, 1);

  // Lo cerrado que viene: se mide girando la vista entre dos puntos.
  const a = pointAt(track, n.along + 8);
  const b = pointAt(track, n.along + 30);
  let curva = b.heading - a.heading;
  while (curva > Math.PI) curva -= Math.PI * 2;
  while (curva < -Math.PI) curva += Math.PI * 2;
  const cierre = Math.min(1, Math.abs(curva) / 1.1);

  // Velocidad a la que quiere ir, y la goma elástica, que nunca pasa del tope.
  let objetivo = aiTopSpeed(spec, driver.level) * (1 - cierre * 0.55 * (2 - driver.brakeSkill));
  objetivo *= rubber(driver, race, total);
  objetivo = Math.min(objetivo, (spec.maxSpeed || 52) * 1.08);
  driver.target = objetivo;

  const speed = Math.abs(car.forward || car.speed || 0);
  const throttle = speed < objetivo ? 1 : 0;
  const brake = speed > objetivo * 1.12 ? 1 : 0;
  // Derrapar solo si sabe: en las curvas muy cerradas y con velocidad.
  const handbrake = driver.driftUse && cierre > 0.72 && speed > (spec.minDriftSpeed || 8) * 2 && Math.abs(steer) > 0.45;

  return { steer, throttle, brake, handbrake, useItem: true };
}

// Si se queda muy atrás aprieta un poco; si va muy por delante, afloja.
function rubber(driver, race, total) {
  if (!race || !race.racers) return 1;
  const me = race.racers.find((r) => r.id === driver.id) || null;
  const player = race.racers.find((r) => r.isPlayer);
  if (!player || !me) return 1;
  const gap = (player.distance || 0) - (me.distance || 0);
  const k = clamp(gap / (total * 0.35), -1, 1);
  return 1 + k * 0.08;
}
