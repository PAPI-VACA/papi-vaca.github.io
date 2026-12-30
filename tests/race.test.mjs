import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createRace, updateRace, standings } from '../carros/js/race.js';
import { BAHIA_NEON as T, pointAt, trackLength } from '../carros/js/track.js';

const put = (car, along) => { const p = pointAt(T, along); car.x = p.x; car.z = p.z; car.heading = p.heading; return car; };
const carAt = (along) => put({ x: 0, z: 0, heading: 0, speed: 0 }, along);
const arrancada = (racers) => { const r = createRace(T, racers); updateRace(r, T, 3.1); return r; };
// Da la vuelta pisando todos los sectores, en trozos cortos.
function vuelta(race, racer, vueltas = 1, paso = 12) {
  const total = trackLength(T);
  for (let v = 0; v < vueltas; v++) {
    for (let along = paso; along <= total; along += paso) { put(racer.car, along % total); updateRace(race, T, 0.2); }
    put(racer.car, 0.5); updateRace(race, T, 0.2);
  }
}

test('va primero el que más distancia lleva', () => {
  const race = arrancada([{ id: 'yo', car: carAt(0), isPlayer: true }, { id: 'otro', car: carAt(0) }]);
  put(race.racers[1].car, 180);
  put(race.racers[0].car, 40);
  updateRace(race, T, 0.2);
  const tabla = standings(race);
  assert.equal(tabla[0].id, 'otro');
  assert.equal(tabla[0].position, 1);
  assert.equal(tabla[1].id, 'yo');
});

test('la vuelta solo cuenta si se han pisado todos los sectores', () => {
  const race = arrancada([{ id: 'yo', car: carAt(0), isPlayer: true }]);
  const yo = race.racers[0];
  // Atajo imposible: de la salida a casi el final y cruzar la meta.
  put(yo.car, trackLength(T) * 0.92); updateRace(race, T, 0.2);
  put(yo.car, 3); updateRace(race, T, 0.2);
  assert.equal(yo.laps, 0, 'no debería contar la vuelta saltándose sectores');
  vuelta(race, yo);
  assert.equal(yo.laps, 1, 'la vuelta entera sí cuenta');
});

test('cruzar la meta hacia atrás no suma vuelta', () => {
  const race = arrancada([{ id: 'yo', car: carAt(0), isPlayer: true }]);
  const yo = race.racers[0];
  vuelta(race, yo);
  assert.equal(yo.laps, 1);
  put(yo.car, trackLength(T) - 4); updateRace(race, T, 0.2);
  put(yo.car, trackLength(T) - 40); updateRace(race, T, 0.2);
  assert.equal(yo.laps, 1, 'ir hacia atrás no suma');
});

test('a las tres vueltas la carrera termina y guarda la vuelta rápida', () => {
  const race = arrancada([{ id: 'yo', car: carAt(0), isPlayer: true }]);
  const yo = race.racers[0];
  vuelta(race, yo, T.laps);
  assert.equal(yo.laps, T.laps);
  assert.equal(race.state, 'final');
  assert.ok(yo.bestLap > 0, `no guardó la vuelta rápida: ${yo.bestLap}`);
  assert.equal(yo.lapTimes.length, T.laps);
});

test('la cuenta atrás dura tres segundos y hasta entonces nadie avanza', () => {
  const race = createRace(T, [{ id: 'yo', car: carAt(0), isPlayer: true }]);
  assert.equal(race.state, 'cuenta');
  assert.equal(race.locked, true);
  put(race.racers[0].car, 120);
  const antes = updateRace(race, T, 2.9);
  assert.equal(race.state, 'cuenta');
  assert.equal(race.racers[0].distance, 0, 'no debería contar avance antes de la salida');
  assert.equal(antes.length, 0);
  const eventos = updateRace(race, T, 0.2);
  assert.equal(race.state, 'corriendo');
  assert.equal(race.locked, false);
  assert.ok(eventos.some((e) => e.type === 'salida'), 'debería avisar de la salida');
});
