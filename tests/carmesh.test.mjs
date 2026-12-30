import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../carros/vendor/three.module.js';
import './models.mjs';
import { buildCar, applyLook, setDetail, DECALS, PAINTS, CARS, WHEEL } from '../carros/js/carmesh.js';

const triangulos = (g) => { let n = 0; g.traverseVisible((o) => { if (o.isMesh) n += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; }); return n; };
const chapa = (model) => buildCar(THREE, { model }).userData.parts.body.geometry.attributes.position;

test('las dos ruedas delanteras están delante, que son las que giran', () => {
  const { wheels, front } = buildCar(THREE, {}).userData.parts;
  assert.equal(wheels.length, 4);
  assert.equal(front.length, 2);
  for (const w of front) assert.ok(w.position.z > 0);
});

test('la chapa deja libre el hueco de las ruedas', () => {
  for (const model of ['relampago', 'vortice']) {
    const p = chapa(model);
    let dentro = 0;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getX(i)) < 0.7) continue;
      for (const z of [WHEEL.frontZ, WHEEL.rearZ]) if (Math.hypot(p.getY(i) - WHEEL.radius, p.getZ(i) - z) < WHEEL.radius + 0.03) dentro++;
    }
    assert.equal(dentro, 0, `${model}: ${dentro} puntos de chapa dentro de la rueda`);
  }
});

test('es un coupé: el techo va por detrás del centro y el morro es bajo', () => {
  const p = chapa('relampago');
  let alto = [0, 0], morro = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > alto[1]) alto = [p.getZ(i), p.getY(i)];
    if (p.getZ(i) > 1.9) morro = Math.max(morro, p.getY(i));
  }
  assert.ok(alto[0] < 0.1, `el punto más alto está en z=${alto[0]}`);
  assert.ok(morro < alto[1] * 0.7);
});

test('tiene ventanas, faros, pilotos y cromados', () => {
  const car = buildCar(THREE, {});
  const mats = new Set();
  car.traverse((o) => { if (o.isMesh) mats.add(o.material.name); });
  for (const m of ['paint', 'glass', 'head', 'tail', 'chrome', 'rubber', 'dark']) assert.ok(mats.has(m), `falta ${m}`);
  assert.ok(car.userData.parts.glass.attributes.position.count > 100);
});

test('las rayas de carreras se ponen y se quitan', () => {
  assert.ok(DECALS.some((d) => d.id === 'rayas'));
  const car = buildCar(THREE, { decal: 'rayas' });
  const vistas = () => car.userData.parts.stripes.filter((s) => s.visible).length;
  assert.ok(vistas() > 0);
  applyLook(THREE, car, { decal: 'liso' });
  assert.equal(vistas(), 0);
});

test('el alerón se quita y el verde de la foto es el de salida', () => {
  const car = buildCar(THREE, { spoiler: true });
  const con = triangulos(car);
  applyLook(THREE, car, { spoiler: false });
  assert.ok(triangulos(car) < con);
  assert.ok(PAINTS.some((p) => p.id === 'verde'));
  assert.equal(CARS.relampago.look.paint, 'verde');
});

test('cambiar de llantas no rehace el coche', () => {
  const car = buildCar(THREE, { wheels: 'calle' });
  const rim = car.userData.parts.wheels[0].userData.rim;
  const forma = () => rim.children.filter((m) => m.visible).map((m) => m.geometry.attributes.position.count).join();
  const antes = forma();
  applyLook(THREE, car, { wheels: 'turbina' });
  assert.equal(car.userData.parts.wheels[0].userData.rim, rim);
  assert.notEqual(forma(), antes);
});

test('de lejos se dibuja un modelo ligero y de cerca el bueno', () => {
  const car = buildCar(THREE, { spoiler: true });
  const cerca = triangulos(car);
  assert.ok(cerca > 20000 && cerca < 45000, `${cerca} triángulos de cerca`);
  setDetail(car, false);
  assert.ok(triangulos(car) < cerca * 0.4, `${triangulos(car)} de lejos`);
  setDetail(car, true);
  assert.equal(triangulos(car), cerca);
});

test('cada coche se dibuja con pocas piezas, que seis en pista pesan', () => {
  let mallas = 0;
  buildCar(THREE, { decal: 'rayas', spoiler: true }).traverseVisible((o) => { if (o.isMesh) mallas++; });
  assert.ok(mallas <= 36, `${mallas} mallas`);
});

test('el capó y el maletero siguen enteros por encima de los ejes', () => {
  for (const model of ['relampago', 'vortice']) {
    const { body, glass } = buildCar(THREE, { model }).userData.parts;
    for (const z of [WHEEL.frontZ, WHEEL.rearZ]) {
      let centro = 0;
      for (const p of [body.geometry.attributes.position, glass.attributes.position]) {
        for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.35 && Math.abs(p.getZ(i) - z) < 0.2 && p.getY(i) > 0.8) centro++;
      }
      assert.ok(centro > 8, `${model}: la chapa está partida en z=${z} (${centro} puntos)`);
    }
  }
});
