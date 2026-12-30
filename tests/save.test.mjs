import { test } from 'node:test'; import assert from 'node:assert/strict';
import { SAVE_VERSION, SAVE_KEY, emptyProfile, loadProfile, saveProfile } from '../carros/js/save.js';

// Almacenamiento de mentira, como el del navegador.
const fakeStorage = (inicial = {}) => {
  const data = { ...inicial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; }, data };
};

test('un guardado de otra versión se tira y se empieza de cero', () => {
  const viejo = JSON.stringify({ version: SAVE_VERSION + 7, coins: 99999, cars: ['vortice'] });
  const perfil = loadProfile(fakeStorage({ [SAVE_KEY]: viejo }));
  assert.equal(perfil.version, SAVE_VERSION);
  assert.equal(perfil.coins, emptyProfile().coins);
  assert.deepEqual(perfil.cars, emptyProfile().cars);
});

test('un guardado roto no revienta el juego', () => {
  for (const basura of ['{no es json', '', 'null', '[]', '{"coins":"muchas"}']) {
    const perfil = loadProfile(fakeStorage({ [SAVE_KEY]: basura }));
    assert.equal(perfil.version, SAVE_VERSION);
    assert.equal(typeof perfil.coins, 'number');
    assert.ok(Array.isArray(perfil.cars));
  }
});

test('lo guardado se vuelve a leer igual', () => {
  const storage = fakeStorage();
  const perfil = emptyProfile();
  perfil.coins = 640;
  perfil.cars.push('vortice');
  perfil.upgrades.engine = 2;
  perfil.look.paint = 'lima';
  saveProfile(storage, perfil);
  const leido = loadProfile(storage);
  assert.equal(leido.coins, 640);
  assert.deepEqual(leido.cars, perfil.cars);
  assert.equal(leido.upgrades.engine, 2);
  assert.equal(leido.look.paint, 'lima');
});
