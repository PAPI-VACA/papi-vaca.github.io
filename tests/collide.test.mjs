import { test } from 'node:test'; import assert from 'node:assert/strict';
import { collideCars, CAR_RADIUS } from '../carros/js/collide.js';
import { createCar, DEFAULT_SPEC } from '../carros/js/car.js';

const car = (x, z, vx = 0, vz = 0) => Object.assign(createCar(DEFAULT_SPEC), { x, z, vx, vz, speed: Math.hypot(vx, vz) });

test('dos coches no se atraviesan: se separan', () => {
  const a = car(0, 0), b = car(0.5, 0.5);
  assert.equal(collideCars([a, b]).length, 1);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= CAR_RADIUS * 2 - 1e-6);
});

test('el de atrás empuja al de delante y pierde velocidad', () => {
  const atras = car(0, 0, 0, 30), delante = car(0, 2, 0, 10);
  collideCars([atras, delante]);
  assert.ok(atras.vz < 30, `el de atrás sigue a ${atras.vz}`);
  assert.ok(delante.vz > 10, `el de delante sigue a ${delante.vz}`);
  assert.ok(Math.abs(atras.vz + delante.vz - 40) < 1e-6, 'el impulso se reparte, no se inventa');
});

test('coches lejos no se tocan', () => {
  const a = car(0, 0, 0, 20), b = car(20, 0);
  assert.equal(collideCars([a, b]).length, 0);
  assert.equal(a.vz, 20);
});

test('dos coches en el mismo punto se separan sin romper los números', () => {
  const a = car(3, 3), b = car(3, 3);
  collideCars([a, b]);
  for (const n of [a.x, a.z, b.x, b.z, a.vx, b.vz]) assert.ok(Number.isFinite(n));
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1);
});
