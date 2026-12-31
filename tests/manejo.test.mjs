import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createCar, stepCar, DEFAULT_SPEC, driftLevel } from '../carros/js/car.js';
import { zoneRects, zoneAt, createInput } from '../carros/js/input.js';
import { createPilot, createRescate } from '../carros/js/pilot.js';
import { DIFICULTAD, rivalSpec } from '../carros/js/ai.js';
import { BONAO_REVES } from '../carros/js/track.js';
import { carSpec } from '../carros/js/garage.js';
import { createScore } from '../carros/js/score.js';
import { BONAO, pointAt, nearest, hitWall } from '../carros/js/track.js';

const GAS = { steer: 0, throttle: 1, brake: 0, handbrake: false };
const run = (car, input, s) => { for (let t = 0; t < s; t += 1 / 60) stepCar(car, input, DEFAULT_SPEC, 1 / 60); return car; };
const FACIL = { gas: 'auto', giro: 'botones' };

test('el derrape sube de nivel aguantando, y soltarlo da turbo y nitro según el nivel', () => {
  const sueltas = [0.3, 0.8, 1.5, 2.3].map((s) => {
    const car = run(createCar(DEFAULT_SPEC), GAS, 5); car.nitro = 0;
    run(car, { ...GAS, steer: 1, handbrake: true }, s);
    const nivel = driftLevel(car.driftCharge);
    stepCar(car, GAS, DEFAULT_SPEC, 1 / 60);
    return { nivel, turbo: car.boostTime, nitro: car.nitro, soltado: car.soltado };
  });
  assert.deepEqual(sueltas.map((s) => s.nivel), [0, 1, 2, 3]);
  assert.deepEqual(sueltas.map((s) => s.soltado), [0, 1, 2, 3]);
  assert.equal(sueltas[0].turbo, 0, 'un toquecito no regala turbo');
  for (let i = 1; i < 4; i++) assert.ok(sueltas[i].turbo > sueltas[i - 1].turbo && sueltas[i].nitro > sueltas[i - 1].nitro);
});

test('el derrape aguanta aunque se enderece el volante, hasta soltar el botón', () => {
  const car = run(createCar(DEFAULT_SPEC), GAS, 5);
  run(car, { ...GAS, steer: 1, handbrake: true }, 0.8);
  run(car, { ...GAS, steer: 0, handbrake: true }, 0.4);
  assert.ok(car.driftCharge > 1, `perdió la carga: ${car.driftCharge}`);
});

test('derrapar no frena: es la forma rápida de tomar la curva', () => {
  const car = run(createCar(DEFAULT_SPEC), GAS, 8), antes = car.speed;
  run(car, { ...GAS, steer: 1, handbrake: true }, 1.4);
  assert.ok(car.speed > antes * 0.82, `de ${antes.toFixed(0)} a ${car.speed.toFixed(0)}`);
});

test('el nitro empuja mientras hay y se gasta', () => {
  const car = run(createCar(DEFAULT_SPEC), GAS, 8); car.nitro = 1;
  run(car, { ...GAS, nitro: true }, 1);
  assert.ok(car.speed > DEFAULT_SPEC.maxSpeed * 1.05 && car.nitro < 0.75 && car.nitro > 0.2, `${car.speed} ${car.nitro}`);
  run(car, { ...GAS, nitro: true }, 4);
  assert.equal(car.nitro, 0);
  run(car, { ...GAS, nitro: true }, 3);
  assert.ok(car.speed <= DEFAULT_SPEC.maxSpeed + 0.01, 'sin nitro no hay empuje');
});

test('los botones fáciles no se pisan y son grandes para el pulgar', () => {
  for (const [w, h] of [[568, 320], [750, 292], [874, 402]]) for (const modo of [FACIL, { gas: 'manual', giro: 'botones' }, { gas: 'manual', giro: 'arrastrar' }]) {
    const zs = Object.entries(zoneRects(w, h, modo));
    for (const [a, r] of zs) {
      assert.ok(Math.min(r.w, r.h) >= 56, `${a} mide ${r.w.toFixed(0)}x${r.h.toFixed(0)} en ${w}x${h}`);
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= w + 0.01 && r.y + r.h <= h + 0.01, `${a} se sale`);
      for (const [b, q] of zs) if (a < b) assert.ok(r.x + r.w <= q.x + 0.01 || q.x + q.w <= r.x + 0.01 || r.y + r.h <= q.y + 0.01 || q.y + q.h <= r.y + 0.01, `${a} pisa ${b} (${JSON.stringify(modo)})`);
    }
  }
});

test('con botones: se gira, el dedo puede resbalar de uno a otro, y todo se suelta', () => {
  const hs = {}; const el = { addEventListener: (t, f) => { hs[t] = f; }, removeEventListener() {} };
  const input = createInput(el, { size: () => ({ w: 800, h: 400 }), modo: () => FACIL });
  input.attach();
  const ev = (type, id, z, dx = 0) => { const r = zoneRects(800, 400, FACIL)[z]; hs[type]({ changedTouches: [{ identifier: id, clientX: r.x + r.w / 2 + dx, clientY: r.y + r.h / 2 }], preventDefault() {} }); };
  ev('touchstart', 1, 'izq'); assert.equal(input.read().steer, -1);
  ev('touchmove', 1, 'der'); assert.equal(input.read().steer, 1);
  ev('touchstart', 2, 'drift'); ev('touchstart', 3, 'nitro');
  const r = input.read(); assert.ok(r.handbrake && r.nitro && r.steer === 1);
  for (const id of [1, 2, 3]) ev('touchend', id, 'der');
  assert.deepEqual([input.read().steer, input.read().handbrake, input.read().nitro], [0, false, false]);
  assert.equal(zoneAt(400, 40, 800, 400, FACIL), null);
});

test('con la ayuda puesta se da la vuelta sin tocar el volante, y sin ella no', () => {
  const vuelta = (ayuda) => {
    const car = createCar(DEFAULT_SPEC), p = pointAt(BONAO, 0), pilot = createPilot();
    Object.assign(car, { x: p.x, z: p.z, heading: p.heading });
    let golpes = 0, lejos = 0;
    for (let i = 0; i < 60 * 30; i++) {
      stepCar(car, pilot({ ...GAS }, car, BONAO, 1 / 60, { ayuda }), DEFAULT_SPEC, 1 / 60);
      if (hitWall(BONAO, car, 1 / 60)) golpes++;
      lejos = Math.max(lejos, nearest(BONAO, car.x, car.z).along);
    }
    return { golpes, lejos };
  };
  const con = vuelta(true), sin = vuelta(false);
  assert.ok(con.lejos > 900 && con.golpes < 200, JSON.stringify(con));
  assert.ok(sin.lejos < con.lejos / 2, `${JSON.stringify(sin)} frente a ${JSON.stringify(con)}`);
});

test('la ayuda no le quita el mando a quien gira', () => {
  const car = createCar(DEFAULT_SPEC), p = pointAt(BONAO, 330), pilot = createPilot();
  Object.assign(car, { x: p.x, z: p.z, heading: p.heading, speed: 30, forward: 30 });
  for (const s of [-1, 1]) { let r; for (let i = 0; i < 30; i++) r = pilot({ ...GAS, steer: s }, car, BONAO, 1 / 60, { ayuda: true }); assert.ok(r.steer * s > 0.8, `pidió ${s} y salió ${r.steer}`); }
});

test('los puntos premian pasar, derrapar y arriesgar, y castigan el choque', () => {
  const s = createScore();
  const base = { position: 6, speed: 40, corriendo: true, cerca: false, golpe: false, soltado: 0 };
  s.tick(base, 4);
  assert.deepEqual(s.tick({ ...base, position: 4 }, 0.016).map((e) => e.puntos), [200], 'dos puestos, doble premio');
  assert.equal(s.tick({ ...base, position: 4, soltado: 3 }, 0.016)[0].puntos, 200);
  assert.equal(s.tick({ ...base, position: 4, golpe: true }, 0.016)[0].puntos, -50);
  assert.equal(s.tick({ ...base, position: 4, golpe: true }, 0.016).length, 0, 'rozar un muro no resta en cada cuadro');
  assert.equal(s.total, 350);
  const pobre = createScore(); pobre.tick({ ...base, golpe: true }, 4); assert.equal(pobre.total, 0, 'nunca por debajo de cero');
});

test('nadie se queda encajado para siempre, en ningún sentido ni con ningún motor', () => {
  for (const track of [BONAO, BONAO_REVES]) for (const up of [0, 1, 2, 3]) for (const ayuda of [0, 0.12, 0.4, 0.72]) {
    const spec = carSpec(DEFAULT_SPEC, { engine: up, grip: up, nitro: up }), p = pointAt(track, 0), car = Object.assign(createCar(spec), { x: p.x, z: p.z, heading: p.heading }), pilot = createPilot(), rescate = createRescate();
    let quieto = 0, peor = 0;
    for (let i = 0; i < 60 * 60; i++) { stepCar(car, pilot({ ...GAS }, car, track, 1 / 60, { ayuda: ayuda > 0, sola: ayuda }), spec, 1 / 60); hitWall(track, car, 1 / 60); rescate(car, track, true, 1 / 60); quieto = car.speed < 7 && i > 60 ? quieto + 1 / 60 : 0; peor = Math.max(peor, quieto); }
    assert.ok(peor < 1.6, `${track.name}, motor ${up}, ayuda ${ayuda}: ${peor.toFixed(1)} s trabado`);
  }
});

test('con los rivales normales no basta con no tocar nada', () => {
  assert.ok(DIFICULTAD.facil.nivel < 0 && DIFICULTAD.dificil.nivel > 0 && DIFICULTAD.facil.ayuda > DIFICULTAD.normal.ayuda && DIFICULTAD.normal.ayuda > DIFICULTAD.dificil.ayuda);
  const tope = carSpec(DEFAULT_SPEC, { engine: 3, grip: 3, nitro: 3 }).maxSpeed;
  for (const n of [0, 0.5, 1, 1.3]) assert.ok(rivalSpec(DEFAULT_SPEC, n).maxSpeed < tope, 'el rival no puede tener más motor que tú con todo comprado');
});
