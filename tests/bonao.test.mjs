import { test } from 'node:test'; import assert from 'node:assert/strict';
import { BONAO, nearest, pointAt, onTrack, wallPush, trackLength, shortcutLengths } from '../carros/js/track.js';
import { BONAO_PLACES, BONAO_STREETS } from '../carros/js/bonao.js';
import { cityLayout } from '../carros/js/city.js';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { createDriver, driveAI } from '../carros/js/ai.js';
import { createRace, updateRace } from '../carros/js/race.js';

const L = trackLength(BONAO);

test('la vuelta mide como una carrera de verdad', () => {
  assert.equal(BONAO.name, 'Bonao');
  assert.ok(L > 1400 && L < 2400, `${L.toFixed(0)} m`);
});

test('el recorrido pasa por los sitios del centro de Bonao', () => {
  for (const id of ['parque', 'ayuntamiento', 'hospital', 'oasis']) {
    const p = BONAO_PLACES.find((s) => s.id === id);
    const d = nearest(BONAO, p.x, p.z).dist;
    assert.ok(d < 100, `${p.label} queda a ${d.toFixed(0)} m`);
  }
});

test('el circuito no se pisa a sí mismo', () => {
  for (let a = 0; a < L; a += 12) {
    for (let b = a + 90; b < L - 90 + a && b < L; b += 12) {
      const p = pointAt(BONAO, a), q = pointAt(BONAO, b);
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 17, `se cruza en ${a} m y ${b} m`);
    }
  }
});

test('el atajo ahorra camino y va entero por pista', () => {
  const [s] = shortcutLengths(BONAO);
  assert.ok(s && s.shortcut < s.main - 30, JSON.stringify(s));
  for (let t = 0.05; t < 1; t += 0.05) assert.ok(onTrack(BONAO, s.from.x + (s.to.x - s.from.x) * t, s.from.z + (s.to.z - s.from.z) * t));
});

test('un rival completa las tres vueltas sin salirse', () => {
  const car = createCar(DEFAULT_SPEC);
  const p = pointAt(BONAO, -6);
  Object.assign(car, { x: p.x, z: p.z, heading: p.heading });
  const driver = createDriver(BONAO, 0.7, { seed: 3 });
  const race = createRace(BONAO, [{ id: 'ia', car, isPlayer: true }], { countdown: 0 });
  let fuera = 0, golpes = 0;
  for (let i = 0; i < 60 * 300 && race.state !== 'final'; i++) {
    stepCar(car, driveAI(driver, car, BONAO, null, 1 / 60), DEFAULT_SPEC, 1 / 60);
    const push = wallPush(BONAO, car.x, car.z);
    if (push.hit) { golpes++; car.x = push.x; car.z = push.z; car.vx *= 0.55; car.vz *= 0.55; }
    if (!onTrack(BONAO, car.x, car.z)) fuera++;
    updateRace(race, BONAO, 1 / 60);
  }
  assert.equal(race.state, 'final', `solo ${race.racers[0].laps} vueltas`);
  assert.equal(fuera, 0);
  assert.ok(golpes < 200, `${golpes} golpes contra el muro`);
});

test('las casas y las palmas no se meten en la pista ni en el atajo', () => {
  const city = cityLayout(BONAO, BONAO_STREETS, BONAO_PLACES);
  assert.ok(city.houses.length > 250, `${city.houses.length} casas`);
  assert.ok(city.palms.length > 40, `${city.palms.length} palmas`);
  for (const h of [...city.houses.map((c) => ({ ...c, r: Math.hypot(c.w, c.d) / 2 })), ...city.palms.map((c) => ({ ...c, r: 0.5 }))]) {
    const n = nearest(BONAO, h.x, h.z);
    assert.ok(n.dist > n.w / 2 + h.r, `algo en (${h.x.toFixed(0)}, ${h.z.toFixed(0)}) invade la pista`);
    for (const [dx, dz] of [[0, 0], [h.r, 0], [-h.r, 0], [0, h.r], [0, -h.r]]) assert.ok(!onTrack(BONAO, h.x + dx, h.z + dz));
  }
});
