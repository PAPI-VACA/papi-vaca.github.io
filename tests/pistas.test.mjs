import { test } from 'node:test'; import assert from 'node:assert/strict';
import { PISTAS } from '../carros/js/pistas.js';
import { pistaLarga, nearest, pointAt, onTrack, hitWall, BONAO } from '../carros/js/track.js';
import { unpackLayout, footprint, rectPoints, rectsTouch, RIO } from '../carros/js/layout.js';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { createDriver, driveAI } from '../carros/js/ai.js';
import { createRace, updateRace } from '../carros/js/race.js';
import { createRescate } from '../carros/js/pilot.js';
import { COPAS, PRUEBAS } from '../carros/js/copas.js';

const LARGAS = PISTAS.filter((p) => p.id !== 'centro');
const datos = Object.fromEntries(await Promise.all(LARGAS.map(async (p) => [p.id, (await import(`../carros/pistas/${p.id}.js`)).default])));

test('hay siete pistas largas de verdad, con circuitos y de punto a punto', () => {
  assert.equal(LARGAS.length, 7);
  assert.ok(LARGAS.some((p) => p.abierta) && LARGAS.some((p) => !p.abierta));
  for (const p of LARGAS) { const t = pistaLarga(datos[p.id]); assert.ok(t.largo > 8500, `${p.nombre} mide ${t.largo.toFixed(0)} m`); assert.ok(Math.abs(t.largo / 1000 - p.km) < 0.1, 'el menú dice otra medida'); }
});

test('la búsqueda rápida del punto más cercano da lo mismo que mirar tramo por tramo', () => {
  const lenta = (t, x, z) => Math.min(...t.segs.map((s) => { const k = Math.max(0, Math.min(1, ((x - s.a.x) * s.dx + (z - s.a.z) * s.dz) / (s.len * s.len))); return Math.hypot(x - s.a.x - s.dx * k, z - s.a.z - s.dz * k); }));
  for (const t of [BONAO, pistaLarga(datos.duarte)]) for (let i = 0; i < 400; i++) {
    const p = pointAt(t, (i * 977) % t.total), x = p.x + ((i * 53) % 200) - 100, z = p.z + ((i * 91) % 200) - 100;
    assert.ok(Math.abs(nearest(t, x, z).dist - lenta(t, x, z)) < 1e-6);
  }
});

for (const p of LARGAS) {
  const d = datos[p.id], track = pistaLarga(d);
  test(`${p.nombre}: no se pisa a sí misma ni tiene curvas imposibles`, () => {
    for (let a = 0; a < track.total; a += 20) for (let b = a + 160; b < track.total - (track.abierta ? 0 : 160) + (track.abierta ? 0 : a) && b < track.total; b += 20) {
      const u = pointAt(track, a), v = pointAt(track, b); assert.ok(Math.hypot(u.x - v.x, u.z - v.z) > (u.w + v.w) / 2 + 3, `se cruza en ${a} y ${b}`);
    }
    for (let a = 0; a < track.total - 30; a += 7) { const g = Math.abs(((pointAt(track, a + 28).heading - pointAt(track, a).heading + 9.42478) % 6.28319) - 3.14159); assert.ok(g < 1.25, `curva de ${g.toFixed(2)} en ${a}`); }
  });
  test(`${p.nombre}: nada pisa la pista, ni las casas entre ellas, ni nadie vive en el río`, () => {
    const c = unpackLayout(d.ciudad);
    assert.ok(c.houses.length > 500 && c.trees.length > 100);
    const fuera = (x, z, m) => { const n = nearest(track, x, z); return n.dist > n.w / 2 + m; };
    for (const h of c.houses) { for (const [x, z] of rectPoints(h, 2)) assert.ok(fuera(x, z, 1.2), `casa en ${h.x},${h.z}`); for (const r of d.rios) assert.ok(r.every(([x, z]) => Math.hypot(x - h.x, z - h.z) > RIO / 2), 'casa en el agua'); }
    for (const k of ['palms', 'trees', 'people', 'motos', 'stands', 'cars']) for (const o of c[k]) assert.ok(fuera(o.x, o.z, 1.2), `${k} en medio`);
    const suelos = d.places.map(footprint);
    suelos.forEach((f, i) => { for (const [x, z] of rectPoints(f, 2)) assert.ok(fuera(x, z, 1), `${d.places[i].label} pisa la pista`); for (const h of c.houses) assert.ok(!rectsTouch(f, h), `casa encima de ${d.places[i].label}`); });
  });
  for (const reves of [false, true]) test(`${p.nombre}${reves ? ' al revés' : ''}: un rival llega a la meta sin salirse`, () => {
    const t = pistaLarga(d, reves), car = createCar(DEFAULT_SPEC), s = pointAt(t, t.salida - 6), rescate = createRescate(); let rescates = 0, fuera = 0;
    Object.assign(car, { x: s.x, z: s.z, heading: s.heading });
    const driver = createDriver(t, 0.7, { seed: 3 }), race = createRace(t, [{ id: 'ia', car, isPlayer: true }], { countdown: 0.01, laps: 1 });
    let i = 0;
    for (; i < 60 * 700 && race.state !== 'final'; i++) { stepCar(car, driveAI(driver, car, t, null, 1 / 60), DEFAULT_SPEC, 1 / 60); hitWall(t, car, 1 / 60); if (rescate(car, t, true, 1 / 60)) rescates++; if (!onTrack(t, car.x, car.z)) fuera++; updateRace(race, t, 1 / 60); }
    assert.equal(race.state, 'final', `se quedó en ${race.racers[0].along.toFixed(0)} m`);
    assert.ok(rescates <= 1 && fuera === 0, `${rescates} rescates, ${fuera} fuera`);
    assert.ok(race.time > t.largo / 78 && race.time < t.largo / 48, `${race.time.toFixed(0)} s`);
  });
}

test('de punto a punto: nadie gana saltándose el camino, y al final de la calle hay pared', () => {
  const t = pistaLarga(datos.yuna), car = createCar(DEFAULT_SPEC), pon = (a) => { const p = pointAt(t, a); car.x = p.x; car.z = p.z; };
  pon(t.salida); const race = createRace(t, [{ id: 'yo', car, isPlayer: true }], { countdown: 0.01 });
  updateRace(race, t, 0.1); pon(t.meta + 5); updateRace(race, t, 0.1);
  assert.equal(race.state, 'corriendo');
  const f = pointAt(t, t.total); assert.ok(!onTrack(t, f.x + Math.sin(f.heading) * 30, f.z + Math.cos(f.heading) * 30));
});

test('las copas y los barrios corren en pistas que existen', () => {
  for (const p of [...COPAS.flatMap((c) => c.pruebas), ...PRUEBAS]) assert.ok(!p.pista || PISTAS.some((x) => x.id === p.pista), p.pista);
  assert.ok(COPAS.every((c) => c.pruebas.every((p) => p.pista !== 'centro')));
});
