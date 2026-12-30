import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../carros/vendor/three.module.js';
import { buildCar, applyLook, DECALS, PAINTS, CARS, sectionAt, WHEEL, setDetail } from '../carros/js/carmesh.js';

test('las dos ruedas delanteras están delante, que son las que giran', () => {
  const { wheels, front } = buildCar(THREE, {}).userData.parts;
  assert.equal(wheels.length, 4);
  assert.equal(front.length, 2);
  for (const w of front) assert.ok(w.position.z > 0, `rueda "delantera" en z=${w.position.z}`);
});

test('la carrocería tiene paso de rueda: no tapa las ruedas', () => {
  for (const z of [WHEEL.frontZ, WHEEL.rearZ]) {
    assert.ok(sectionAt(z).bottom >= WHEEL.radius * 2 - 0.12, `en z=${z} la chapa baja hasta ${sectionAt(z).bottom}`);
  }
  assert.ok(sectionAt(0).bottom < WHEEL.radius, 'entre las ruedas la chapa sí baja');
});

test('es un coupé: el techo va por detrás del centro y el morro es bajo', () => {
  let alto = { z: 0, y: 0 };
  for (let z = -2.1; z <= 2.1; z += 0.05) if (sectionAt(z).top > alto.y) alto = { z, y: sectionAt(z).top };
  assert.ok(alto.z < 0, `el punto más alto está en z=${alto.z.toFixed(2)}`);
  assert.ok(sectionAt(1.8).top < alto.y * 0.7, 'el morro debería ser mucho más bajo que el techo');
});

test('las rayas de carreras se ponen y se quitan', () => {
  assert.ok(DECALS.some((d) => d.id === 'rayas'));
  const car = buildCar(THREE, { decal: 'rayas' });
  assert.ok(car.userData.parts.stripes.every((s) => s.visible));
  applyLook(THREE, car, { decal: 'liso' });
  assert.ok(car.userData.parts.stripes.every((s) => !s.visible));
});

test('el verde de la foto está entre las pinturas y lo lleva el coche de salida', () => {
  assert.ok(PAINTS.some((p) => p.id === 'verde'));
  assert.equal(CARS.relampago.look.paint, 'verde');
});

test('cambiar de llantas cambia los radios sin rehacer el coche', () => {
  const car = buildCar(THREE, { wheels: 'calle' });
  const rim = car.userData.parts.wheels[0].userData.rim;
  const antes = rim.geometry.attributes.position.count;
  applyLook(THREE, car, { wheels: 'turbina' });
  assert.equal(car.userData.parts.wheels[0].userData.rim, rim);
  assert.notEqual(rim.geometry.attributes.position.count, antes);
});

test('tiene ventanas: hay piezas de cristal', () => {
  const car = buildCar(THREE, {});
  assert.ok(car.userData.parts.glass.attributes.position.count > 100);
});

test('cada coche se dibuja con pocas piezas, que seis en pista pesan', () => {
  let mallas = 0;
  buildCar(THREE, { decal: 'rayas', spoiler: true }).traverse((o) => { if (o.isMesh) mallas++; });
  assert.ok(mallas <= 40, `${mallas} mallas por coche`);
});

test('de lejos el coche se dibuja con la mitad de piezas, y de cerca vuelven', () => {
  const car = buildCar(THREE, { spoiler: true });
  const visibles = () => { let n = 0; car.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };
  const cerca = visibles();
  setDetail(car, false);
  assert.ok(visibles() <= cerca * 0.55, `${visibles()} de ${cerca}`);
  setDetail(car, true);
  assert.equal(visibles(), cerca);
});
