// Los rivales. Siguen la línea ideal mirando unos metros por delante, frenan
// si lo que viene es cerrado, y cada uno lleva su manía para que no vayan
// clavados. La goma elástica les aprieta un poco si se quedan atrás, pero
// nunca por encima de su tope: el diseño pide carrera viva, no trampas.
import { nearest, pointAt, trackLength, velocidadSegura } from './track.js';
import { topeLateral } from './car.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Cuánto puede crecer la punta del jugador con el taller al completo, y cuánto
// la del rival. El rival sube menos: mejorar tiene que notarse.
export const PLAYER_MAX_GAIN = 0.18;

export const levelFor = (playerFraction) => clamp(playerFraction, 0, 1);
export const aiTopSpeed = (spec, level) => spec.maxSpeed * (0.92 + 0.12 * clamp(level, 0, 1));

// La dificultad que elige el jugador: cuánto sube o baja a los rivales y
// cuánto le ayuda el volante cuando él no gira.
export const DIFICULTAD = { facil: { nivel: -0.3, ayuda: 0.72 }, normal: { nivel: 0, ayuda: 0.4 }, dificil: { nivel: 0.3, ayuda: 0.12 } };
// El carro del rival también viene preparado, según lo duro que sea. Nunca
// tanto como puede llegar a estar el del jugador.
// `tuyo`: en las pistas largas manda el motor, así que miran el tuyo y se acercan
// más cuanto más duros son, sin llegar a igualarlo.
export function rivalSpec(base, nivel, tuyo = 0) {
  const n = clamp(nivel, 0, 1.3), suyo = base.maxSpeed * (0.96 + 0.13 * n);
  return { ...base, maxSpeed: suyo + Math.max(0, tuyo - suyo) * Math.min(0.95, 0.34 + 0.45 * n), accel: base.accel * (1 + 0.2 * n), gripRear: base.gripRear * (1 + 0.2 * n), steerRate: base.steerRate * (1 + 0.08 * n) };
}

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
    driftUse: lvl > 0.2,
    curva: 0.715 + 0.225 * lvl + r() * 0.03,     // cuánto se arrima al límite en las curvas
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
  const ahead = pointAt(track, n.along + driver.lookahead * (0.62 + Math.min(1.3, (car.speed || 0) / 58)));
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
  let objetivo = aiTopSpeed(spec, driver.level) * rubber(driver, race, total);
  // Y lo que deje la curva que viene, frenando a tiempo.
  objetivo = Math.min(objetivo, velocidadSegura(track, n.along, topeLateral(spec) * driver.curva * driver.curva, (spec.brakeForce || 24) * 0.7, car.speed || 0));
  objetivo = Math.min(objetivo, (spec.maxSpeed || 70) * 1.08);
  driver.target = objetivo;

  const speed = Math.abs(car.forward || car.speed || 0);
  const throttle = speed < objetivo ? 1 : 0;
  const brake = speed > objetivo * 1.02 ? clamp((speed / objetivo - 1) * 9, 0.25, 1) : 0;
  // Derrapar solo si sabe: en las curvas muy cerradas y con velocidad.
  const handbrake = driver.driftUse && cierre > 0.72 - 0.25 * driver.level && speed > (spec.minDriftSpeed || 8) * 2 && brake < 0.6 && (Math.abs(steer) > 0.45 || car.driftInput);

  // En las rectas gasta el nitro que haya ganado derrapando.
  // Y con el tiempo va juntando más, tanto como sepa.
  if (car.nitro !== undefined) car.nitro = Math.min(1, car.nitro + dt * 0.045 * driver.level);
  const nitro = cierre < 0.16 && (car.nitroOn ? car.nitro > 0 : car.nitro > 0.5 + (driver.seed % 5) * 0.06);
  return { steer, throttle, brake, handbrake, nitro, useItem: true };
}

// Si se queda muy atrás aprieta un poco; si va muy por delante, afloja.
function rubber(driver, race, total) {
  if (!race || !race.racers) return 1;
  const me = race.racers.find((r) => r.id === driver.id) || null;
  const player = race.racers.find((r) => r.isPlayer);
  if (!player || !me) return 1;
  const gap = (player.distance || 0) - (me.distance || 0);
  // Al que va detrás de ti se le ve venir; al que va delante no lo pierdes.
  const k = clamp(gap / (Math.min(total, 2200) * 0.12), -1, 1);
  return 1 + k * (k > 0 ? 0.05 + 0.03 * driver.level : 0.09 - 0.05 * driver.level);
}
