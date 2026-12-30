import { test } from 'node:test'; import assert from 'node:assert/strict';
import { gearFor, GEARS } from '../carros/js/audio.js';

test('el motor cambia de marcha al subir la velocidad', () => {
  assert.equal(gearFor(0).gear, 1);
  assert.equal(gearFor(1).gear, GEARS);
  let antes = 1;
  for (let f = 0; f <= 1.001; f += 0.01) { const g = gearFor(f).gear; assert.ok(g >= antes); antes = g; }
});

test('las vueltas suben dentro de cada marcha y caen al cambiar', () => {
  let caidas = 0, prev = gearFor(0);
  for (let f = 0.005; f <= 1; f += 0.005) {
    const now = gearFor(f);
    if (now.gear !== prev.gear) { assert.ok(now.rpm < prev.rpm); caidas++; }
    else assert.ok(now.rpm >= prev.rpm - 1e-9);
    prev = now;
  }
  assert.equal(caidas, GEARS - 1);
});
