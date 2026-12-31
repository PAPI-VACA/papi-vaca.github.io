// Lo que hay entre los dedos y el carro: el giro entra suave aunque el botón
// sea de todo o nada, y la ayuda endereza a quien se va contra el muro sin
// quitarle el mando.
import { nearest, pointAt, velocidadSegura } from './track.js';
import { topeLateral } from './car.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createPilot() {
  let giro = 0;
  return function pilot(read, car, track, dt, { ayuda = true, rapidez = 9, sola = 0.72 } = {}) {
    const vuelve = Math.abs(read.steer) < Math.abs(giro) || read.steer * giro < 0;
    giro += clamp(read.steer - giro, -1, 1) * Math.min(1, dt * rapidez * (vuelve ? 1.6 : 1));
    if (Math.abs(giro) < 0.01) giro = 0;
    let steer = giro;
    if (ayuda && car.speed > 4) {
      const n = nearest(track, car.x, car.z), p = pointAt(track, n.along + 9 + car.speed * 0.28);
      // Se apunta a la pista por donde ya se va, no al centro: cada quien traza.
      const lat = clamp(n.lateral, -(n.w / 2 - 3), n.w / 2 - 3) * 0.7;
      let error = Math.atan2(p.x + Math.cos(p.heading) * lat - car.x, p.z - Math.sin(p.heading) * lat - car.z) - car.heading;
      while (error > Math.PI) error -= Math.PI * 2;
      while (error < -Math.PI) error += Math.PI * 2;
      const quiere = clamp(-error * 2.2, -1, 1), activo = Math.abs(read.steer) > 0.1;
      const fuerza = car.driftInput ? 0.12 : activo ? (quiere * read.steer < 0 ? 0.12 : 0.3 * (sola / 0.72)) : sola;
      steer = clamp(steer + quiere * fuerza, -1, 1);
    }
    // Y si vas a entrar pasado en la curva, suelta el gas por ti y frena un poco:
    // lo justo para no estrellarte. Quien frena a tiempo o derrapa, va más rápido.
    let { throttle, brake } = read;
    if (ayuda && car.spec && car.speed > 20 && !read.handbrake && !brake) {
      const v = velocidadSegura(track, nearest(track, car.x, car.z).along, topeLateral(car.spec), (car.spec.brakeForce || 24) * 0.75, car.speed);
      if (car.speed > v * 1.05) throttle = 0;
      if (car.speed > v * 1.13) brake = Math.min(1, (car.speed / v - 1.1) * 4 * (0.5 + sola));
    }
    return { ...read, steer, throttle, brake };
  };
}

// Quien se queda encajado contra un muro (parado o temblando sin avanzar)
// vuelve al centro mirando hacia delante. Vale para el jugador y los rivales.
export function createRescate() {
  let t = 0;
  return function rescate(car, track, quiere, dt) {
    t = quiere && car.speed < 7 ? t + dt : Math.max(0, t - dt * 2);
    if (t < 1.1) return false;
    t = 0;
    const n = nearest(track, car.x, car.z), p = pointAt(track, n.along + 2), l = clamp(n.lateral, -3, 3);
    Object.assign(car, { x: p.x + Math.cos(p.heading) * l, z: p.z - Math.sin(p.heading) * l, heading: p.heading, vx: Math.sin(p.heading) * 15, vz: Math.cos(p.heading) * 15, speed: 15, drifting: false, driftInput: false, driftCharge: 0 });
    return true;
  };
}
