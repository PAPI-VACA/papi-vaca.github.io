import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createDriver, driveAI, aiTopSpeed, levelFor, PLAYER_MAX_GAIN } from '../carros/js/ai.js';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { BAHIA_NEON as T, pointAt, onTrack, wallPush, nearest, trackLength } from '../carros/js/track.js';

// Pone un coche en la salida y lo deja rodar con la IA al volante.
function rodar(level, { seed = 1, segundos = 120, race = null } = {}) {
  const car = createCar(DEFAULT_SPEC);
  const p = pointAt(T, 0);
  Object.assign(car, { x: p.x, z: p.z, heading: p.heading });
  const driver = createDriver(T, level, { seed });
  let fuera = 0, vueltas = 0, antes = 0, maxTarget = 0, maxSpeed = 0;
  const tiempos = [];
  let inicio = 0;
  for (let t = 0; t < segundos; t += 1 / 60) {
    const input = driveAI(driver, car, T, race, 1 / 60);
    stepCar(car, input, DEFAULT_SPEC, 1 / 60);
    const push = wallPush(T, car.x, car.z);
    if (push.hit) { car.x = push.x; car.z = push.z; car.vx *= 0.55; car.vz *= 0.55; }
    if (!onTrack(T, car.x, car.z)) fuera++;
    maxTarget = Math.max(maxTarget, driver.target || 0);
    maxSpeed = Math.max(maxSpeed, car.speed);
    const ahora = nearest(T, car.x, car.z).along;
    if (antes > trackLength(T) * 0.8 && ahora < trackLength(T) * 0.2) { vueltas++; tiempos.push(t - inicio); inicio = t; }
    antes = ahora;
  }
  return { fuera, vueltas, tiempos, maxTarget, maxSpeed, car };
}

test('el rival da una vuelta entera sin salirse', () => {
  const r = rodar(0.7);
  assert.equal(r.fuera, 0, `acabó fuera ${r.fuera} veces`);
  assert.ok(r.vueltas >= 1, `solo dio ${r.vueltas} vueltas en 2 min`);
});

test('un nivel más alto da vueltas más rápidas', () => {
  const lento = rodar(0.1), rapido = rodar(1);
  assert.ok(lento.vueltas >= 1 && rapido.vueltas >= 1, 'los dos deberían dar al menos una vuelta');
  const mejor = (r) => Math.min(...r.tiempos);
  assert.ok(mejor(rapido) < mejor(lento), `rápido ${mejor(rapido).toFixed(1)} s, lento ${mejor(lento).toFixed(1)} s`);
});

test('la goma elástica no lo hace más rápido que su tope', () => {
  // Muy por detrás del jugador: es cuando la goma tira más.
  const race = { state: 'corriendo', racers: [{ id: 'yo', isPlayer: true, distance: 4000 }, { id: 'ia', distance: 100 }], total: trackLength(T) };
  const r = rodar(0.7, { race, segundos: 60 });
  assert.ok(r.maxTarget <= DEFAULT_SPEC.maxSpeed * 1.08, `apuntó a ${r.maxTarget} m/s`);
  assert.ok(r.maxSpeed <= DEFAULT_SPEC.maxSpeed * DEFAULT_SPEC.boostCap + 1e-6, `corrió a ${r.maxSpeed} m/s`);       // con turbo de derrape
});

test('dos rivales del mismo nivel no van clavados', () => {
  const a = rodar(0.7, { seed: 2 }), b = rodar(0.7, { seed: 9 });
  assert.ok(a.tiempos.length && b.tiempos.length, 'los dos deberían dar vueltas');
  assert.notEqual(a.tiempos[0].toFixed(2), b.tiempos[0].toFixed(2));
});

test('cuando el jugador mejora, el rival sube menos que él', () => {
  const flojo = aiTopSpeed(DEFAULT_SPEC, levelFor(0));
  const fuerte = aiTopSpeed(DEFAULT_SPEC, levelFor(1));
  const subidaIA = fuerte / flojo - 1;
  assert.ok(subidaIA > 0, 'el rival debería subir algo');
  assert.ok(subidaIA < PLAYER_MAX_GAIN, `el rival sube ${(subidaIA * 100).toFixed(1)} % y el jugador ${(PLAYER_MAX_GAIN * 100).toFixed(1)} %`);
});
