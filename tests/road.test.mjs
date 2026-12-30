import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../carros/vendor/three.module.js';
import { ribbon } from '../carros/js/trackmesh.js';
import { BONAO } from '../carros/js/track.js';

test('el asfalto y los dos bordillos miran hacia arriba', () => {
  const bandas = [[(p) => -p.w / 2, (p) => p.w / 2], [(p) => p.w / 2, (p) => p.w / 2 + 1], [(p) => -p.w / 2, (p) => -p.w / 2 - 1]];
  for (const [a, b] of bandas) {
    const n = ribbon(THREE, BONAO, a, b, 0).attributes.normal;
    let abajo = 0;
    for (let i = 0; i < n.count; i++) if (n.getY(i) < 0.9) abajo++;
    assert.equal(abajo, 0, `${abajo} de ${n.count} vértices no miran arriba`);
  }
});
