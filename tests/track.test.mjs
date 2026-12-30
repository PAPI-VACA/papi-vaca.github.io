import { test } from 'node:test'; import assert from 'node:assert/strict';
import { BAHIA_NEON, nearest, pointAt, onTrack, wallPush, trackLength, shortcutLengths } from '../carros/js/track.js';

const T = BAHIA_NEON;
const sideways = (p, metres) => ({ x: p.x + Math.cos(p.heading) * metres, z: p.z - Math.sin(p.heading) * metres });

test('en el centro de la pista el desvío es casi cero', () => {
  for (const along of [0, 60, 150, 320, trackLength(T) - 20]) {
    const p = pointAt(T, along);
    const n = nearest(T, p.x, p.z);
    assert.ok(Math.abs(n.lateral) < 0.05, `en ${along} m el desvío era ${n.lateral}`);
  }
});

test('fuera de la pista el desvío pasa de la anchura', () => {
  const p = pointAt(T, 120);
  const fuera = sideways(p, p.w);
  const n = nearest(T, fuera.x, fuera.z);
  assert.ok(Math.abs(n.lateral) > p.w / 2, `desvío ${n.lateral} con media anchura ${p.w / 2}`);
  assert.equal(onTrack(T, fuera.x, fuera.z), false);
  assert.equal(onTrack(T, p.x, p.z), true);
});

test('el avance crece al recorrer la pista hacia delante', () => {
  let previo = -1;
  for (let along = 0; along < trackLength(T) - 5; along += 25) {
    const p = pointAt(T, along);
    const n = nearest(T, p.x, p.z);
    assert.ok(n.along > previo, `en ${along} m el avance fue ${n.along} tras ${previo}`);
    previo = n.along;
  }
});

test('los muros devuelven al coche a la pista y avisan del golpe', () => {
  const p = pointAt(T, 200);
  const fuera = sideways(p, p.w);
  const empujado = wallPush(T, fuera.x, fuera.z);
  assert.equal(empujado.hit, true, 'debería avisar del golpe');
  assert.equal(onTrack(T, empujado.x, empujado.z), true, 'debería dejarlo dentro');
  const dentro = wallPush(T, p.x, p.z);
  assert.equal(dentro.hit, false, 'en el centro no hay golpe');
});

test('la pista cierra: el último punto empalma con el primero', () => {
  const vuelta = trackLength(T);
  const a = pointAt(T, 5);
  const b = pointAt(T, vuelta + 5);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01, 'dar una vuelta entera debería volver al mismo sitio');
  assert.ok(vuelta > 400 && vuelta < 1600, `una vuelta mide ${vuelta} m`);
});

test('el atajo es más corto que el camino largo y se puede pasar', () => {
  assert.ok(T.shortcuts.length > 0, 'debería haber al menos un atajo');
  for (const corto of shortcutLengths(T)) {
    assert.ok(corto.shortcut < corto.main, `el atajo mide ${corto.shortcut} y el camino largo ${corto.main}`);
    for (let t = 0.1; t < 0.95; t += 0.1) {
      const x = corto.from.x + (corto.to.x - corto.from.x) * t;
      const z = corto.from.z + (corto.to.z - corto.from.z) * t;
      assert.equal(onTrack(T, x, z), true, `el atajo se corta en t=${t.toFixed(1)}`);
    }
  }
});
