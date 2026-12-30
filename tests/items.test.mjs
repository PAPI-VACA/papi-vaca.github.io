import { test } from 'node:test'; import assert from 'node:assert/strict';
import { ITEMS, weightsFor, rollItem, useItem, tickEffects } from '../carros/js/items.js';
import { createCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { BAHIA_NEON as T, pointAt } from '../carros/js/track.js';

// Azar repetible para las pruebas.
const fixedRng = (valores) => { let i = 0; return () => valores[i++ % valores.length]; };

function escena() {
  const cars = {};
  const racers = [];
  for (let i = 0; i < 4; i++) {
    const car = createCar(DEFAULT_SPEC);
    const p = pointAt(T, 300 - i * 25);
    Object.assign(car, { x: p.x, z: p.z, heading: p.heading, vx: Math.sin(p.heading) * 30, vz: Math.cos(p.heading) * 30, speed: 30, forward: 30 });
    cars['c' + i] = car;
    racers.push({ id: 'c' + i, isPlayer: i === 3, distance: 300 - i * 25, position: i + 1, car });
  }
  return { cars, race: { racers, total: T.total, state: 'corriendo' } };
}

test('al primero nunca le sale el rayo ni el misil', () => {
  const rng = () => Math.random();
  for (let i = 0; i < 2000; i++) {
    const item = rollItem(1, 6, rng);
    assert.ok(item !== 'rayo' && item !== 'misil', `al líder le salió ${item}`);
  }
});

test('al último el rayo es lo más probable', () => {
  const w = weightsFor(6, 6);
  const mejor = Object.entries(w).sort((a, b) => b[1] - a[1])[0][0];
  assert.equal(mejor, 'rayo');
});

test('con el mismo azar sale el mismo objeto', () => {
  const a = rollItem(4, 6, fixedRng([0.42]));
  const b = rollItem(4, 6, fixedRng([0.42]));
  assert.equal(a, b);
  assert.ok(ITEMS.includes(a));
});

test('las probabilidades de cada puesto suman 1', () => {
  for (let pos = 1; pos <= 6; pos++) {
    const w = weightsFor(pos, 6);
    const suma = Object.values(w).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(suma - 1) < 1e-9, `el puesto ${pos} suma ${suma}`);
    for (const k of ITEMS) assert.ok(w[k] >= 0, `${k} con peso negativo`);
  }
});

test('el escudo para el misil y los dos desaparecen', () => {
  const { cars, race } = escena();
  const efectos = [];
  efectos.push(...useItem('escudo', 'c1', race, cars, T));
  efectos.push(...useItem('misil', 'c2', race, cars, T));
  assert.ok(efectos.some((e) => e.kind === 'misil'), 'debería haber un misil');
  for (let t = 0; t < 8; t += 1 / 60) tickEffects(efectos, cars, 1 / 60, { race, track: T });
  assert.equal(efectos.some((e) => e.kind === 'misil'), false, 'el misil debería haberse gastado');
  assert.equal(efectos.some((e) => e.kind === 'escudo'), false, 'el escudo debería haberse gastado');
  assert.equal(efectos.some((e) => e.kind === 'golpe' && e.on === 'c1'), false, 'el escudo tenía que parar el golpe');
});

test('el aceite hace derrapar al que lo pisa y no al que lo soltó', () => {
  const { cars, race } = escena();
  // c1 suelta aceite donde está; c2 viene justo detrás y lo pisa.
  const efectos = useItem('aceite', 'c1', race, cars, T);
  const mancha = efectos.find((e) => e.kind === 'aceite');
  cars.c2.x = mancha.x; cars.c2.z = mancha.z;
  tickEffects(efectos, cars, 1 / 60, { race, track: T });
  assert.equal(cars.c2.drifting, true, 'el que lo pisa debería derrapar');
  assert.equal(cars.c1.drifting, false, 'el que lo soltó no debería derrapar');
});
