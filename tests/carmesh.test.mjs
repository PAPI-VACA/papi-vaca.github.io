import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../carros/vendor/three.module.js';
import './models.mjs';
import { buildCar, applyLook, setDetail, CARS, WHEEL } from '../carros/js/carmesh.js';
import { TALLER, HOJAS, FABRICA } from '../carros/js/garage.js';

const triangulos = (g) => { let n = 0; g.traverseVisible((o) => { if (o.isMesh && o.layers.isEnabled(1) && !o.userData.sombra) n += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; }); return n; };
const chapa = (model) => buildCar(THREE, { model }).userData.parts.body.geometry.attributes.position;

test('las dos ruedas delanteras están delante, que son las que giran', () => {
  const { wheels, front } = buildCar(THREE, {}).userData.parts;
  assert.equal(wheels.length, 4);
  assert.equal(front.length, 2);
  for (const w of front) assert.ok(w.position.z > 0);
});

test('la chapa deja libre el hueco de las ruedas', () => {
  for (const model of Object.keys(CARS)) {
    const p = chapa(model);
    let dentro = 0;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getX(i)) < 0.7) continue;
      for (const z of [WHEEL.frontZ, WHEEL.rearZ]) if (Math.hypot(p.getY(i) - WHEEL.radius, p.getZ(i) - z) < WHEEL.radius + 0.02) dentro++;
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
  const car = buildCar(THREE, { vinyl: 'rayas' });
  const vistas = () => car.userData.parts.stripes.filter((s) => s.visible).length;
  assert.ok(vistas() > 0);
  applyLook(THREE, car, { vinyl: 'ninguno' });
  assert.equal(vistas(), 0);
});

test('en los cuatro carros, cada pieza del taller cambia lo que se ve', () => {
  assert.deepEqual(Object.keys(CARS), HOJAS.car.opciones.map((o) => o.id));
  for (const model of Object.keys(CARS)) {
    const car = buildCar(THREE, { model });
    for (const campo of ['spoiler', 'kit', 'scoop', 'wheels']) {
      const vistos = new Set(HOJAS[campo].opciones.map((o) => { applyLook(THREE, car, { [campo]: o.id }); let k = ''; car.traverseVisible((m) => { if (m.isMesh) k += m.geometry.id + ','; }); return k; }));
      assert.equal(vistos.size, HOJAS[campo].opciones.length, `${model}: hay opciones de ${campo} que se ven iguales`);
    }
  }
});

test('las tomas y los alerones van pegados a la chapa, no flotando', () => {
  for (const model of Object.keys(CARS)) {
    const car = buildCar(THREE, { model }), cuerpo = car.userData.parts.body.geometry.attributes.position;
    for (const mesh of car.userData.parts.near.filter((m) => m.userData.pieza)) {
      const p = mesh.geometry.attributes.position; let cerca = Infinity;
      for (let i = 0; i < p.count; i += 2) for (let k = 0; k < cuerpo.count; k += 5) cerca = Math.min(cerca, Math.hypot(p.getX(i) - cuerpo.getX(k), p.getY(i) - cuerpo.getY(k), p.getZ(i) - cuerpo.getZ(k)));
      assert.ok(cerca < (mesh.material.name === 'paint' && mesh.userData.pieza.startsWith('spoiler') ? 0.6 : 0.3), `${model}: ${mesh.userData.pieza} queda a ${cerca.toFixed(2)} m`);
    }
  }
});

test('el alerón se quita y todo carro sale de fábrica con piezas que existen', () => {
  const car = buildCar(THREE, { spoiler: 'alto' });
  const con = triangulos(car);
  applyLook(THREE, car, { spoiler: 'ninguno' });
  assert.ok(triangulos(car) < con);
  for (const [id, look] of Object.entries(FABRICA)) for (const [campo, v] of Object.entries(look)) if (campo !== 'plate') assert.ok(HOJAS[campo].opciones.some((o) => o.id === v), `${id}: ${campo} ${v}`);
  assert.equal(new Set(TALLER.flatMap((g) => g.hojas.map((h) => h.campo))).size, Object.keys(HOJAS).length);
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
  const car = buildCar(THREE, { spoiler: 'alto' });
  const cerca = triangulos(car);
  assert.ok(cerca > 30000 && cerca < 60000, `${cerca} triángulos de cerca`);
  setDetail(car, false);
  assert.ok(triangulos(car) < cerca * 0.4, `${triangulos(car)} de lejos`);
  setDetail(car, true);
  assert.equal(triangulos(car), cerca);
});

test('cada coche se dibuja con pocas piezas, que seis en pista pesan', () => {
  let mallas = 0;
  buildCar(THREE, { vinyl: 'rayas', kit: 'ancho', scoop: 'dos', spoiler: 'alto' }).traverseVisible((o) => { if (o.isMesh && o.layers.isEnabled(1) && !o.userData.sombra) mallas++; });
  assert.ok(mallas <= 42, `${mallas} mallas`);
});

test('el capó y el maletero siguen enteros por encima de los ejes', () => {
  for (const model of Object.keys(CARS)) {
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
