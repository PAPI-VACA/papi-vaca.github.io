import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createPerfMonitor } from '../carros/js/perf.js';

test('con frames lentos baja la escala de dibujado', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });
  for (let i = 0; i < 120; i++) p.frame(33);
  assert.ok(p.scale < 1, `scale=${p.scale}`);
  assert.ok(p.scale >= 0.5, 'nunca por debajo de 0.5');
});

test('con frames rápidos sube hasta el tope y no más', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });
  for (let i = 0; i < 600; i++) p.frame(10);
  assert.equal(p.scale, 1.5);
});

test('baja los efectos antes de bajar del suelo de fps', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });
  for (let i = 0; i < 300; i++) p.frame(40);
  assert.equal(p.level, 'bajo');
  assert.equal(p.effects.shadows, false);
});
