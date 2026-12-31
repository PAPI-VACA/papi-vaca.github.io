import { test } from 'node:test'; import assert from 'node:assert/strict';
import { TALLER, HOJAS, coinsFor, elegir, estado, carSpec, upgradeFraction, notaVisual, FABRICA, limpiaPlaca } from '../carros/js/garage.js';
import { emptyProfile, loadProfile, saveProfile, SAVE_KEY } from '../carros/js/save.js';
import { DEFAULT_SPEC } from '../carros/js/car.js';
import { PLAYER_MAX_GAIN } from '../carros/js/ai.js';

const rico = (coins = 99999) => ({ ...emptyProfile(), coins });

test('ganar da más monedas que llegar el último', () => {
  for (let p = 1; p < 6; p++) assert.ok(coinsFor(p) > coinsFor(p + 1), `el puesto ${p} no paga más que el ${p + 1}`);
  assert.ok(coinsFor(6) > 0, 'llegar último también paga algo');
});

test('comprar sin monedas falla, dice cuánto falta y no toca el perfil', () => {
  const perfil = rico(100), antes = JSON.stringify(perfil), r = elegir(perfil, 'car', 'cometa');
  assert.equal(r.ok, false);
  assert.match(r.reason, /250 monedas/);
  assert.equal(JSON.stringify(perfil), antes);
});

test('comprar pone la pieza, cobra una vez y luego se cambia gratis', () => {
  let r = elegir(rico(1000), 'wheels', 'turbina');
  assert.deepEqual([r.ok, r.comprado, r.profile.look.wheels, r.profile.coins], [true, true, 'turbina', 830]);
  r = elegir(r.profile, 'wheels', 'calle');
  r = elegir(r.profile, 'wheels', 'turbina');
  assert.equal(r.profile.coins, 830);
});

test('un color comprado sirve para toda la carrocería', () => {
  const { profile } = elegir(rico(1000), 'paint', 'rosa');
  for (const campo of ['hood', 'roof', 'vinylColor', 'rim']) assert.equal(estado(profile, campo, 'rosa'), 'tienes', campo);
});

test('cada carro guarda su propio aspecto', () => {
  let p = elegir(rico(), 'paint', 'rojo').profile;
  p = elegir(p, 'car', 'trueno').profile;
  assert.equal(p.look.paint, FABRICA.trueno.paint);
  p = elegir(p, 'paint', 'lima').profile;
  p = elegir(p, 'car', 'relampago').profile;
  assert.equal(p.look.paint, 'rojo');
  assert.equal(elegir(p, 'car', 'trueno').profile.look.paint, 'lima');
});

test('el motor se compra por orden y se nota', () => {
  let p = rico();
  assert.equal(elegir(p, 'engine', 3).ok, false, 'no se salta paquetes');
  let antes = carSpec(DEFAULT_SPEC, p.upgrades).maxSpeed;
  for (const n of [1, 2, 3]) { p = elegir(p, 'engine', n).profile; const v = carSpec(DEFAULT_SPEC, p.upgrades).maxSpeed; assert.ok(v > antes); antes = v; }
  assert.ok(Math.abs(antes / DEFAULT_SPEC.maxSpeed - 1 - PLAYER_MAX_GAIN) < 1e-9);
  assert.ok(upgradeFraction(p) > 0 && upgradeFraction(p) < 1);
});

test('la nota visual sube con cada compra bonita y puede llegar a diez', () => {
  let p = rico(), nota = notaVisual(p.look);
  assert.ok(nota < 2, `de fábrica sale con ${nota}`);
  for (const g of TALLER) for (const h of g.hojas) { if (h.nivel || h.campo === 'car' || !h.opciones.length) continue; const mejor = [...h.opciones].sort((a, b) => b.nota - a.nota)[0]; const r = elegir(p, h.campo, mejor.id); assert.ok(r.ok, h.campo); p = r.profile; assert.ok(notaVisual(p.look) >= nota - 1e-9, h.campo); nota = notaVisual(p.look); }
  assert.equal(nota, 10);
});

test('la placa solo lleva letras y números, y nunca queda vacía', () => {
  assert.equal(limpiaPlaca(' el<b>vaca!! '), 'ELBVACA');
  assert.equal(limpiaPlaca('🔥'), 'BONAO');
});

test('quien ya jugaba la versión anterior no pierde nada', () => {
  const viejo = { version: 1, coins: 640, races: 9, wins: 4, cars: ['relampago', 'vortice'], car: 'vortice', tracks: ['bonao'], upgrades: { engine: 2, grip: 1, nitro: 0 },
    owned: { paints: ['verde', 'cian', 'rosa'], wheels: ['calle', 'turbina'], decals: ['liso', 'rayas', 'llamas'], spoilers: ['ninguno', 'alto'] }, look: { paint: 'rosa', wheels: 'turbina', spoiler: false, decal: 'llamas' }, best: { bonao: 41.2 } };
  const datos = { [SAVE_KEY]: JSON.stringify(viejo) }, st = { getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = v; } };
  const p = loadProfile(st);
  assert.deepEqual([p.coins, p.races, p.wins, p.car, p.upgrades.engine, p.best.bonao], [640, 9, 4, 'vortice', 2, 41.2]);
  assert.deepEqual([p.look.paint, p.look.wheels, p.look.vinyl, p.look.spoiler], ['rosa', 'turbina', 'llamas', 'ninguno']);
  for (const [campo, id] of [['paint', 'cian'], ['vinyl', 'llamas'], ['car', 'relampago']]) assert.notEqual(estado(p, campo, id), 'comprar', id);
  saveProfile(st, p);
  assert.deepEqual(loadProfile(st), p, 'guardar y volver a leer lo cambia');
});
