import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';

const NONE = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const GAS = { ...NONE, throttle: 1 };
const run = (state, input, spec, seconds, step = 1 / 60) => {
  for (let t = 0; t < seconds; t += step) stepCar(state, input, spec, step);
  return state;
};

test('acelerando sube la velocidad y se queda en el tope', () => {
  const spec = DEFAULT_SPEC;
  const car = run(createCar(spec), GAS, spec, 24);
  assert.ok(car.speed > spec.maxSpeed * 0.98, `se quedó en ${car.speed}`);
  assert.ok(car.speed <= spec.maxSpeed + 1e-6, `se pasó del tope: ${car.speed}`);
});

test('sin gas el coche se para solo', () => {
  const spec = DEFAULT_SPEC;
  const car = run(createCar(spec), GAS, spec, 10);
  run(car, NONE, spec, 10);
  assert.ok(car.speed < 1, `sigue a ${car.speed} m/s`);
});

test('girar con freno de mano hace derrapar y carga el nitro', () => {
  const spec = DEFAULT_SPEC;
  const car = run(createCar(spec), GAS, spec, 4);
  const before = car.driftCharge;
  run(car, { steer: 1, throttle: 1, brake: 0, handbrake: true }, spec, 1.5);
  assert.equal(car.drifting, true, 'debería estar derrapando');
  assert.ok(car.driftCharge > before, `la carga no subió: ${car.driftCharge}`);
});

test('al salir del derrape con la carga llena sale turbo', () => {
  const spec = DEFAULT_SPEC;
  const car = run(createCar(spec), GAS, spec, 8);
  run(car, { steer: 1, throttle: 1, brake: 0, handbrake: true }, spec, spec.driftMax + 0.5);
  assert.ok(car.driftCharge >= spec.driftMax - 1e-6, 'la carga debería estar llena');
  stepCar(car, GAS, spec, 1 / 60);
  assert.ok(car.boostTime > 0, 'debería haber soltado turbo');
  let peak = 0;
  for (let t = 0; t < 4; t += 1 / 60) { stepCar(car, GAS, spec, 1 / 60); peak = Math.max(peak, car.speed); }
  assert.ok(peak > spec.maxSpeed, `el turbo no pasó del tope: ${peak}`);
});

test('un dt enorme no teletransporta el coche', () => {
  const spec = DEFAULT_SPEC;
  const huge = run(createCar(spec), GAS, spec, 3);
  const limit = run(createCar(spec), GAS, spec, 3);
  stepCar(huge, GAS, spec, 5);
  stepCar(limit, GAS, spec, 0.1);
  const moved = Math.hypot(huge.x - limit.x, huge.z - limit.z);
  assert.ok(moved < 1e-6, `el salto movió ${moved} m de más`);
});

test('los mismos pasos dan el mismo estado', () => {
  const spec = DEFAULT_SPEC;
  const inputs = [GAS, { steer: 0.7, throttle: 1, brake: 0, handbrake: false }, { steer: -1, throttle: 1, brake: 0, handbrake: true }, { steer: 0, throttle: 0, brake: 1, handbrake: false }];
  const drive = () => {
    const car = createCar(spec);
    for (const input of inputs) run(car, input, spec, 2);
    return car;
  };
  const a = drive(), b = drive();
  assert.equal(a.x, b.x); assert.equal(a.z, b.z); assert.equal(a.heading, b.heading); assert.equal(a.speed, b.speed);
});

test('acelera como un deportivo de verdad y frena en distancias de verdad', () => {
  const spec = DEFAULT_SPEC, car = createCar(spec); let t100 = 0, t200 = 0, t = 0;
  for (; t < 30; t += 1 / 60) { stepCar(car, GAS, spec, 1 / 60); if (!t100 && car.speed * 3.6 >= 100) t100 = t; if (!t200 && car.speed * 3.6 >= 200) t200 = t; }
  assert.ok(t100 > 1.8 && t100 < 3.5, `0 a 100 en ${t100.toFixed(1)} s`); assert.ok(t200 > 5.5 && t200 < 10, `0 a 200 en ${t200.toFixed(1)} s`);
  assert.ok(car.speed * 3.6 > 240 && car.speed * 3.6 < 260, `${(car.speed * 3.6).toFixed(0)} km/h de punta`);
  const x0 = Math.hypot(car.x, car.z); while (car.speed > 1) stepCar(car, { ...NONE, brake: 1 }, spec, 1 / 60);
  const d = Math.hypot(car.x, car.z) - x0; assert.ok(d > 80 && d < 150, `frena en ${d.toFixed(0)} m desde 250`);
});
test('a fondo no se dobla una esquina: hay que frenar', () => {
  const spec = DEFAULT_SPEC, giro = (v) => { const car = Object.assign(createCar(spec), { vz: v, speed: v }); stepCar(car, { ...GAS, steer: 1 }, spec, 1 / 60); const w = Math.abs(car.heading) * 60; return v / w; };
  assert.ok(giro(68) > 120, `radio de ${giro(68).toFixed(0)} m a 245 km/h`); assert.ok(giro(25) < 32, `radio de ${giro(25).toFixed(0)} m a 90 km/h`);
});
