import { test } from 'node:test'; import assert from 'node:assert/strict';
import { CATALOG, coinsFor, buy, carSpec, upgradeFraction } from '../carros/js/garage.js';
import { emptyProfile } from '../carros/js/save.js';
import { DEFAULT_SPEC } from '../carros/js/car.js';
import { PLAYER_MAX_GAIN } from '../carros/js/ai.js';

test('ganar da más monedas que llegar el último', () => {
  assert.ok(coinsFor(1) > coinsFor(6), `${coinsFor(1)} vs ${coinsFor(6)}`);
  for (let p = 1; p < 6; p++) assert.ok(coinsFor(p) > coinsFor(p + 1), `el puesto ${p} no paga más que el ${p + 1}`);
  assert.ok(coinsFor(6) > 0, 'llegar último también paga algo');
});

test('comprar sin monedas falla y no toca el perfil', () => {
  const perfil = emptyProfile();
  perfil.coins = 0;
  const antes = JSON.stringify(perfil);
  const r = buy(perfil, 'car', 'vortice');
  assert.equal(r.ok, false);
  assert.ok(r.reason.includes('monedas'), `razón rara: ${r.reason}`);
  assert.equal(JSON.stringify(perfil), antes, 'no debería tocar el perfil');
});

test('el segundo coche se puede comprar a la cuarta carrera ganada y no a la tercera', () => {
  const tras = (victorias) => {
    let perfil = emptyProfile();
    perfil.coins = 0;
    for (let i = 0; i < victorias; i++) perfil.coins += coinsFor(1);
    return perfil;
  };
  assert.equal(buy(tras(3), 'car', 'vortice').ok, false, 'con tres victorias todavía no');
  assert.equal(buy(tras(4), 'car', 'vortice').ok, true, 'con cuatro victorias sí');
});

test('subir el motor sube la velocidad punta del coche', () => {
  const base = DEFAULT_SPEC;
  const nada = carSpec(base, { engine: 0, grip: 0, nitro: 0 });
  const medio = carSpec(base, { engine: 1, grip: 0, nitro: 0 });
  const tope = carSpec(base, { engine: CATALOG.engine.length, grip: 0, nitro: 0 });
  assert.equal(nada.maxSpeed, base.maxSpeed);
  assert.ok(medio.maxSpeed > nada.maxSpeed);
  assert.ok(tope.maxSpeed > medio.maxSpeed);
  // Lo que sube con el taller al completo es lo que la IA tiene prometido.
  assert.ok(Math.abs(tope.maxSpeed / base.maxSpeed - 1 - PLAYER_MAX_GAIN) < 1e-9, `sube ${tope.maxSpeed / base.maxSpeed - 1}`);
  assert.equal(carSpec(base, { engine: 0, grip: 0, nitro: 0 }).maxSpeed, base.maxSpeed, 'no debería tocar el spec base');
});

test('no se puede comprar dos veces la misma mejora', () => {
  let perfil = emptyProfile();
  perfil.coins = 5000;
  const uno = buy(perfil, 'paint', 'cian');
  assert.equal(uno.ok, true);
  const dos = buy(uno.profile, 'paint', 'cian');
  assert.equal(dos.ok, false);
  assert.ok(dos.reason.includes('ya'), `razón rara: ${dos.reason}`);

  // Y el motor no pasa de su último nivel.
  let p = { ...uno.profile, coins: 99999 };
  for (let i = 0; i < CATALOG.engine.length; i++) {
    const r = buy(p, 'engine');
    assert.equal(r.ok, true, `el nivel ${i + 1} debería poder comprarse`);
    p = r.profile;
  }
  assert.equal(buy(p, 'engine').ok, false, 'no hay más niveles de motor');
  assert.equal(upgradeFraction(p) > 0, true);
});
