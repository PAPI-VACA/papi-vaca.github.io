// Fallos que encontró la revisión final.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../carros/vendor/three.module.js';
import { BONAO as T, pointAt, onTrack, wallPush, hitWall, trackLength } from '../carros/js/track.js';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { createRace, updateRace, standings } from '../carros/js/race.js';
import { useItem, tickEffects } from '../carros/js/items.js';
import { createAudio } from '../carros/js/audio.js';
import { createPerfMonitor } from '../carros/js/perf.js';
import './models.mjs';
import { buildCar, CARS } from '../carros/js/carmesh.js';
import { buy } from '../carros/js/garage.js';
import { emptyProfile, loadProfile, SAVE_KEY } from '../carros/js/save.js';

const at = (along, lat = 0) => { const p = pointAt(T, along); return { x: p.x + Math.cos(p.heading) * lat, z: p.z - Math.sin(p.heading) * lat, heading: p.heading }; };
const carAt = (along, lat = 0, speed = 0, angle = 0) => {
  const p = at(along, lat), c = createCar(DEFAULT_SPEC), h = p.heading + angle;
  return Object.assign(c, { x: p.x, z: p.z, heading: h, vx: Math.sin(h) * speed, vz: Math.cos(h) * speed, speed, forward: speed });
};

test('salirse un poco del atajo no te lanza a otra calle', () => {
  const s = T.shortcuts[0];
  const dx = (s.b.x - s.a.x) / s.len, dz = (s.b.z - s.a.z) / s.len;
  let peor = 0;
  for (let t = 0.02; t < 1; t += 0.02) {
    for (const lado of [-1, 1]) for (const fuera of [0.2, 1, 2]) {
      const lat = lado * (s.w / 2 + fuera);
      const x = s.a.x + dx * s.len * t - dz * lat, z = s.a.z + dz * s.len * t + dx * lat;
      if (onTrack(T, x, z)) continue;
      const p = wallPush(T, x, z);
      assert.ok(onTrack(T, p.x, p.z));
      peor = Math.max(peor, Math.hypot(p.x - x, p.z - z));
    }
  }
  assert.ok(peor <= 2.6, `empujón de ${peor.toFixed(1)} m`);
});

test('rozar el muro de refilón no te deja parado', () => {
  // 6° hacia el muro, empezando pegado a él.
  const car = carAt(4, pointAt(T, 4).w / 2 - 0.3, 45, 0.1);   // la recta llega hasta el metro 66
  let golpes = 0;
  for (let i = 0; i < 60; i++) {
    stepCar(car, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_SPEC, 1 / 60);
    if (hitWall(T, car, 1 / 60)) golpes++;
  }
  assert.ok(golpes >= 1, 'debería tocar el muro');
  assert.ok(car.speed > 28, `se quedó a ${car.speed.toFixed(1)} m/s`);
});

test('de frente contra el muro sí se pierde casi toda la velocidad', () => {
  const car = carAt(30, pointAt(T, 30).w / 2 - 0.5, 40, 0);
  const h = pointAt(T, 30).heading + Math.PI / 2;
  Object.assign(car, { heading: h, vx: Math.sin(h) * 40, vz: Math.cos(h) * 40 });
  for (let i = 0; i < 20; i++) { stepCar(car, { steer: 0, throttle: 0, brake: 0, handbrake: false }, DEFAULT_SPEC, 1 / 60); hitWall(T, car, 1 / 60); }
  assert.ok(car.speed < 14, `sigue a ${car.speed.toFixed(1)} m/s`);
});

test('el último de la parrilla sale último y sigue último si no se mueve', () => {
  const racers = [-6, -13.5, -21].map((a, i) => ({ id: 'r' + i, car: carAt(a), isPlayer: i === 2 }));
  const race = createRace(T, racers, { countdown: 0 });
  updateRace(race, T, 0.01);
  for (let paso = 1; paso <= 60; paso++) {
    for (const [i, a] of [[0, -6], [1, -13.5]]) Object.assign(racers[i].car, at(a + paso * 0.5));
    updateRace(race, T, 1 / 60);
    assert.equal(standings(race).find((r) => r.isPlayer).position, 3, `en el paso ${paso}`);
  }
});

function duelo() {
  const cars = { yo: carAt(100, 0, 30), otro: carAt(140, 0, 30) };
  const race = { total: trackLength(T), state: 'corriendo', racers: [{ id: 'otro', distance: 140, car: cars.otro }, { id: 'yo', distance: 100, car: cars.yo }] };
  return { cars, race };
}

test('un golpe no te deja mirando hacia atrás', () => {
  for (const item of ['rayo', 'aceite']) {
    const { cars, race } = duelo();
    const fx = useItem(item, 'yo', race, cars, T);
    if (item === 'aceite') Object.assign(cars.otro, { x: fx[0].x, z: fx[0].z });
    const antes = cars.otro.heading;
    for (let i = 0; i < 120; i++) tickEffects(fx, cars, 1 / 60, { race, track: T });
    assert.ok(Math.abs(cars.otro.heading - antes) < 0.3, `${item}: giró ${(cars.otro.heading - antes).toFixed(2)} rad`);
    assert.ok(cars.otro.speed < 25, `${item}: no frenó`);
  }
});

test('el escudo para también el aceite y el rayo', () => {
  for (const item of ['rayo', 'aceite']) {
    const { cars, race } = duelo();
    const fx = [...useItem('escudo', 'otro', race, cars, T), ...useItem(item, 'yo', race, cars, T)];
    if (item === 'aceite') { const m = fx.find((e) => e.kind === 'aceite'); Object.assign(cars.otro, { x: m.x, z: m.z }); }
    for (let i = 0; i < 90; i++) tickEffects(fx, cars, 1 / 60, { race, track: T });
    assert.equal(cars.otro.speed, 30, `${item} atravesó el escudo`);
    assert.equal(fx.some((e) => e.kind === 'escudo'), false, 'el escudo debería gastarse');
  }
});

test('el sonido se reanuda en el siguiente toque si el sistema lo paró', () => {
  const nodo = () => new Proxy({ gain: {}, frequency: {}, Q: {} }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  let ctx;
  class FakeCtx {
    constructor() { ctx = this; this.state = 'suspended'; this.destination = {}; this.currentTime = 0; this.resumes = 0; }
    resume() { this.resumes++; return Promise.resolve(); }
    createGain() { return nodo(); } createOscillator() { return nodo(); } createBiquadFilter() { return nodo(); }
  }
  globalThis.window = { AudioContext: FakeCtx };
  try {
    const a = createAudio();
    a.unlock(); const n = ctx.resumes;
    ctx.state = 'interrupted'; a.unlock();
    assert.ok(ctx.resumes > n, 'no volvió a intentarlo');
  } finally { delete globalThis.window; }
});

test('un tirón suelto al volver de otra app no baja la calidad', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5, minScale: 0.8 });
  for (let v = 0; v < 6; v++) { p.frame(200); for (let i = 0; i < 180; i++) p.frame(16.7); }
  assert.ok(p.scale >= 1, `escala ${p.scale}`);
  assert.equal(p.level, 'alto');
});

test('a 60 fps sostenidos la calidad se recupera', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5, minScale: 0.8 });
  for (let i = 0; i < 400; i++) p.frame(40);
  const hundida = { s: p.scale, l: p.level };
  for (let i = 0; i < 60 * 90; i++) p.frame(16.7);
  assert.equal(p.level, 'alto', `seguía en ${p.level} (venía de ${hundida.l})`);
  assert.ok(p.scale > hundida.s);
});

test('el Vórtice es otro coche, no el mismo con otro nombre', () => {
  const forma = (id) => { const g = buildCar(THREE, { ...CARS.relampago.look, model: id }).userData.parts.body.geometry; g.computeBoundingBox(); return [g.attributes.position.count, g.boundingBox.max.y.toFixed(2), Array.from(g.attributes.position.array.slice(0, 600)).reduce((a, b) => a + b, 0).toFixed(1)].join(); };
  assert.equal(CARS.vortice.look.model, 'vortice');
  assert.notEqual(forma('vortice'), forma('relampago'));
});

test('al comprar el Vórtice se llevan su pintura, llantas y vinilo', () => {
  const r = buy({ ...emptyProfile(), coins: 500 }, 'car', 'vortice');
  const l = CARS.vortice.look;
  assert.ok(r.profile.owned.paints.includes(l.paint) && r.profile.owned.wheels.includes(l.wheels) && r.profile.owned.decals.includes(l.decal));
});

test('un guardado con listas estropeadas no rompe el taller', () => {
  for (const owned of [{ paints: {} }, { wheels: null }, { decals: 5 }]) {
    const raw = JSON.stringify({ ...emptyProfile(), owned: { ...emptyProfile().owned, ...owned } });
    const p = loadProfile({ getItem: (k) => (k === SAVE_KEY ? raw : null) });
    for (const k of ['paints', 'wheels', 'decals', 'spoilers']) assert.ok(Array.isArray(p.owned[k]), k);
  }
});
