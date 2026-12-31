import { test } from 'node:test'; import assert from 'node:assert/strict';
import { COPAS, BARRIOS, PRUEBAS, META, createCopa, copaAbierta, barrioAbierto, pruebaAbierta, superada, cobrar } from '../carros/js/copas.js';
import { opcion, llave, estado } from '../carros/js/garage.js';
import { emptyProfile } from '../carros/js/save.js';
import { createArena, createBatalla, pilotoBatalla, ARENA } from '../carros/js/batalla.js';
import { BONAO, BONAO_REVES, nearest, trackLength, hitWall, pointAt } from '../carros/js/track.js';
import { BONAO_PLACES } from '../carros/js/bonao.js';
import { CIUDAD } from '../carros/js/ciudad.js';
import { unpackLayout } from '../carros/js/layout.js';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { createDriver, driveAI } from '../carros/js/ai.js';
import { useItem, tickEffects } from '../carros/js/items.js';

test('la copa suma puntos y la tabla dice quién sube', () => {
  const c = createCopa(COPAS[0], ['a', 'b', 'c']);
  c.anota(['a', 'b', 'c']);
  const t = c.anota(['c', 'b', 'a']);
  assert.deepEqual(t.map((r) => [r.id, r.puntos]), [['c', 25], ['a', 25], ['b', 24]].sort((x, y) => y[1] - x[1]));
  assert.ok(t[0].mueve > 0, 'el que sube debería marcar subida');
  c.anota(['a', 'b', 'c']); c.anota(['a', 'b', 'c']);
  assert.equal(c.terminada, true);
});

test('las copas y los barrios se abren ganando', () => {
  const p = emptyProfile();
  assert.deepEqual(COPAS.map((_, i) => copaAbierta(p, i)), [true, false, false]);
  p.copas.hortensia = 2; assert.equal(copaAbierta(p, 1), true);
  assert.equal(barrioAbierto(p, 1), false);
  const jefe = 'duarte-jefe';
  assert.match(pruebaAbierta(p, jefe, 10).falta, /3 pruebas/);
  for (const k of [1, 2, 3]) p.hechos[`duarte-${k}`] = 1;
  assert.equal(pruebaAbierta(p, jefe, 0).ok, true);
  p.hechos[jefe] = 1; assert.equal(barrioAbierto(p, 1), true);
  for (const k of [1, 2, 3]) p.hechos[`agosto-${k}`] = 1;
  assert.match(pruebaAbierta(p, 'agosto-jefe', 0.4).falta, /nota 1.5/);
});

test('hay modo carrera para rato, todo con meta y con regalo que existe', () => {
  assert.equal(PRUEBAS.length, 30);
  assert.equal(new Set(PRUEBAS.map((p) => p.id)).size, 30);
  for (const p of PRUEBAS) assert.ok(META[p.modo](p) && p.premio > 0, p.id);
  for (const b of BARRIOS) assert.ok(opcion(...b.regalo), b.id);
  assert.equal(superada({ modo: 'derrape', puntos: 400 }, { puntos: 399 }), false);
  assert.equal(superada({ modo: 'contrarreloj', tiempo: 100 }, { tiempo: 0 }), false);
  assert.equal(superada({ modo: 'carrera', puesto: 3 }, { puesto: 3 }), true);
  assert.equal(superada({ modo: 'eliminacion' }, { gano: true }), true);
});

test('el jefe regala su pieza una sola vez, y repetir paga menos', () => {
  const uno = cobrar(emptyProfile(), 'agosto-jefe', llave);
  assert.deepEqual(uno.regalo, ['neon', 'yuna']);
  assert.equal(estado(uno.profile, 'neon', 'yuna'), 'tienes');
  const dos = cobrar(uno.profile, 'agosto-jefe', llave);
  assert.equal(dos.regalo, null); assert.ok(dos.monedas < uno.monedas);
});

test('Bonao al revés es la misma calle en sentido contrario', () => {
  assert.ok(Math.abs(trackLength(BONAO) - trackLength(BONAO_REVES)) < 3);
  for (const p of BONAO_REVES.points) assert.ok(nearest(BONAO, p.x, p.z).dist < 0.6, `(${p.x}, ${p.z}) se sale`);
  assert.ok(Math.cos(BONAO.segs[0].heading - BONAO_REVES.segs[0].heading) < -0.8);
  assert.equal(BONAO_REVES.shortcuts.length, 1);
  const car = createCar(DEFAULT_SPEC), p = pointAt(BONAO_REVES, 0), d = createDriver(BONAO_REVES, 0.7, { seed: 3 }); Object.assign(car, { x: p.x, z: p.z, heading: p.heading });
  let vueltas = 0, antes = 0;
  for (let i = 0; i < 60 * 70; i++) { stepCar(car, driveAI(d, car, BONAO_REVES), DEFAULT_SPEC, 1 / 60); hitWall(BONAO_REVES, car, 1 / 60); const a = nearest(BONAO_REVES, car.x, car.z).along; if (antes > 1500 && a < 300) vueltas++; antes = a; }
  assert.ok(vueltas >= 1, 'un rival no da ni una vuelta al revés');
});

test('el motoconcho lleva por la pista, tumba y no lo tumban', () => {
  const cars = {}, racers = [];
  for (let i = 0; i < 3; i++) { const p = pointAt(BONAO, 300 - i * 22); cars['c' + i] = Object.assign(createCar(DEFAULT_SPEC), { x: p.x, z: p.z, heading: p.heading }); racers.push({ id: 'c' + i, distance: 300 - i * 22 }); }
  const race = { racers }, fx = useItem('moto', 'c2', race, cars, BONAO); let tumbados = 0;
  for (let i = 0; i < 60 * 3; i++) { tickEffects(fx, cars, 1 / 60, { race, track: BONAO }); if (i === 30) fx.push({ kind: 'rayazo', on: 'c2', life: 1, from: 'c0' }); tumbados = Math.max(tumbados, fx.filter((e) => e.kind === 'golpe').length); }
  const n = nearest(BONAO, cars.c2.x, cars.c2.z);
  assert.ok(n.along > 400 && n.dist < 4, `quedó en ${n.along.toFixed(0)}, a ${n.dist.toFixed(1)} m`);
  assert.ok(tumbados > 0 && !fx.some((e) => e.kind === 'golpe' && e.on === 'c2'));
});

test('en la batalla nadie se sale del parque ni atraviesa la glorieta, y hay pelea', () => {
  const parque = BONAO_PLACES.find((p) => p.kind === 'park'), arena = createArena(parque, unpackLayout(CIUDAD).trees), spec = { ...DEFAULT_SPEC, maxSpeed: 24 };
  const cars = arena.salidas.map((s) => Object.assign(createCar(spec), s)), mentes = cars.map(() => ({}));
  let recorrido = 0, llega = 0;
  for (let i = 0; i < 60 * 40; i++) cars.forEach((car, k) => {
    const ox = car.x, oz = car.z;
    stepCar(car, pilotoBatalla(mentes[k], car, arena, { cajas: arena.cajas, rivales: cars.filter((c) => c !== car), armado: k % 2 === 0 }, 1 / 60), spec, 1 / 60); arena.choca(car);
    recorrido += Math.hypot(car.x - ox, car.z - oz);
    const [x, z] = arena.local(car.x, car.z);
    assert.ok(x > ARENA.x0 && x < ARENA.x1 && z > ARENA.z0 && z < ARENA.z1, `carro ${k} fuera en ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(Math.hypot(x - 9, z - 5) > 7.5, 'dentro de la glorieta');
    if (arena.cajas.some((b) => Math.hypot(b.x - car.x, b.z - car.z) < 2.6)) llega++;
  });
  assert.ok(recorrido / 6 / 40 > 5, `van a ${(recorrido / 240).toFixed(1)} m/s de media`);
  assert.ok(llega > 20, 'la máquina no llega a las cajas');
  const b = createBatalla(['a', 'b', 'c']);
  assert.equal(b.revienta('b', 'a'), true); assert.equal(b.revienta('b', 'a'), false, 'recién golpeado no cuenta');
  for (let i = 0; i < 2; i++) { b.tick(2.1); b.revienta('b', 'a'); }
  assert.deepEqual(b.vivos(), ['a', 'c']); assert.equal(b.orden()[0], 'a'); assert.equal(b.tick(100), true);
});
