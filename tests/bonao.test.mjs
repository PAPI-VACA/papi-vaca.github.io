import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BONAO, nearest, pointAt, onTrack, inShortcut, hitWall, trackLength, shortcutLengths } from '../carros/js/track.js';
import { BONAO_PLACES, BONAO_STREETS, BONAO_BUILDINGS } from '../carros/js/bonao.js';
import { CIUDAD } from '../carros/js/ciudad.js';
import { cityLayout, packLayout, unpackLayout, footprint, rectPoints, rectsTouch } from '../carros/js/layout.js';
import { parseModel } from '../carros/js/carmesh.js';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { createDriver, driveAI } from '../carros/js/ai.js';
import { createRace, updateRace } from '../carros/js/race.js';

const L = trackLength(BONAO);

test('la vuelta mide como una carrera de verdad', () => {
  assert.equal(BONAO.name, 'Bonao');
  assert.ok(L > 1400 && L < 2400, `${L.toFixed(0)} m`);
});

test('el recorrido pasa por los sitios del centro de Bonao', () => {
  for (const id of ['parque', 'ayuntamiento', 'hospital', 'oasis']) {
    const p = BONAO_PLACES.find((s) => s.id === id);
    const d = nearest(BONAO, p.x, p.z).dist;
    assert.ok(d < 100, `${p.label} queda a ${d.toFixed(0)} m`);
  }
});

test('el circuito no se pisa a sí mismo', () => {
  for (let a = 0; a < L; a += 12) {
    for (let b = a + 90; b < L - 90 + a && b < L; b += 12) {
      const p = pointAt(BONAO, a), q = pointAt(BONAO, b);
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 17, `se cruza en ${a} m y ${b} m`);
    }
  }
});

test('el atajo ahorra camino y va entero por pista', () => {
  const [s] = shortcutLengths(BONAO);
  assert.ok(s && s.shortcut < s.main - 30, JSON.stringify(s));
  for (let t = 0.05; t < 1; t += 0.05) assert.ok(onTrack(BONAO, s.from.x + (s.to.x - s.from.x) * t, s.from.z + (s.to.z - s.from.z) * t));
});

test('un rival completa las tres vueltas sin salirse', () => {
  const car = createCar(DEFAULT_SPEC);
  const p = pointAt(BONAO, -6);
  Object.assign(car, { x: p.x, z: p.z, heading: p.heading });
  const driver = createDriver(BONAO, 0.7, { seed: 3 });
  const race = createRace(BONAO, [{ id: 'ia', car, isPlayer: true }], { countdown: 0 });
  let fuera = 0, golpes = 0;
  for (let i = 0; i < 60 * 300 && race.state !== 'final'; i++) {
    stepCar(car, driveAI(driver, car, BONAO, null, 1 / 60), DEFAULT_SPEC, 1 / 60);
    if (hitWall(BONAO, car, 1 / 60)) golpes++;
    if (!onTrack(BONAO, car.x, car.z)) fuera++;
    updateRace(race, BONAO, 1 / 60);
  }
  assert.equal(race.state, 'final', `solo ${race.racers[0].laps} vueltas`);
  assert.equal(fuera, 0);
  assert.ok(golpes < 200, `${golpes} golpes contra el muro`);
});

// Se prueba lo que de verdad usa el juego, ya calculado.
const city = unpackLayout(CIUDAD);

test('la ciudad guardada es la que sale de calcularla ahora', () => {
  assert.deepEqual(CIUDAD, packLayout(cityLayout(BONAO, BONAO_STREETS, BONAO_PLACES, BONAO_BUILDINGS)), 'corre node tools/ciudad.mjs');
});

test('hay edificios reales de sobra junto a la pista', () => {
  assert.ok(BONAO_BUILDINGS.filter(([x, z]) => nearest(BONAO, x, z).dist < 80).length > 100);
  assert.ok(city.houses.length > 250, `${city.houses.length} edificios`);
  assert.ok(city.houses.filter((h) => h.real).length > 100, 'casi todos se han quedado fuera');
});

test('ningún edificio, árbol ni palma se mete en la pista ni en el atajo', () => {
  for (const h of city.houses) {
    for (const [x, z] of rectPoints(h, 1)) {
      const n = nearest(BONAO, x, z);
      assert.ok(n.dist > n.w / 2 + 1.2 && !onTrack(BONAO, x, z) && !inShortcut(BONAO, x, z), `edificio en (${h.x.toFixed(0)}, ${h.z.toFixed(0)}) invade la pista`);
    }
  }
  assert.ok(city.palms.length > 40 && city.trees.length > 10, `${city.palms.length} palmas y ${city.trees.length} árboles`);
  assert.ok(city.people.length > 60 && city.motos.length > 15 && city.stands.length > 3 && city.cars.length > 25, `${city.people.length} personas, ${city.motos.length} motores, ${city.stands.length} puestos, ${city.cars.length} carros`);
  for (const p of [...city.palms, ...city.trees, ...city.people, ...city.motos, ...city.stands, ...city.cars]) {
    const n = nearest(BONAO, p.x, p.z);
    assert.ok(n.dist > n.w / 2 + 1.2 && !inShortcut(BONAO, p.x, p.z), `planta en (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) en medio`);
  }
});

test('ningún lugar conocido pisa la pista ni otro lugar, y nadie le construye encima', () => {
  const suelos = BONAO_PLACES.map((p) => footprint(p));
  suelos.forEach((f, i) => {
    for (const [x, z] of rectPoints(f, 1)) {
      const n = nearest(BONAO, x, z);
      assert.ok(n.dist > n.w / 2 + 1.1 && !inShortcut(BONAO, x, z), `${BONAO_PLACES[i].label} pisa la pista en (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
    suelos.forEach((g, k) => assert.ok(k <= i || !rectsTouch(f, g), `${BONAO_PLACES[i].label} choca con ${BONAO_PLACES[k].label}`));
    for (const h of city.houses) assert.ok(!rectsTouch(f, h), `hay un edificio encima de ${BONAO_PLACES[i].label}`);
  });
});

test('los edificios no se atraviesan entre ellos', () => {
  const hs = city.houses;
  let mal = 0;
  for (let i = 0; i < hs.length; i++) for (let k = i + 1; k < hs.length; k++) if (Math.hypot(hs[i].x - hs[k].x, hs[i].z - hs[k].z) < 60 && rectsTouch({ ...hs[i], w: hs[i].w - 0.2, d: hs[i].d - 0.2 }, hs[k])) mal++;
  assert.equal(mal, 0);
});

test('el modelo de Bonao trae todos los lugares, pintados y sin pasarse de peso', () => {
  const b = readFileSync(new URL('../carros/models/bonao.bin', import.meta.url));
  const model = parseModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  for (const id of [...BONAO_PLACES.map((p) => p.id), 'arbol', 'palma', 'auto', 'moto', 'puesto', 'gente1', 'gente4']) {
    const part = model.parts.find((p) => p.group === id && p.mat === 'solid');
    assert.ok(part, `falta ${id}`);
    assert.equal(part.color.length, part.position.length);
    assert.ok(part.index.every((i) => i < part.position.length / 3));
  }
  assert.ok(model.parts.reduce((n, p) => n + p.index.length / 3, 0) < 60000);
  assert.ok(model.panels.some((p) => p.id === 'ayuntamiento' && p.text === 'PALACIO MUNICIPAL'));
});

test('la app guarda todos los archivos del juego para abrir sin conexión', () => {
  const sw = readFileSync(new URL('../carros/sw.js', import.meta.url), 'utf8');
  const lista = new Function(`const self = { addEventListener() {} }; ${sw}; return FILES;`)();
  for (const [dir, ext] of [['js', '.js'], ['models', '.bin'], ['vendor', '.js']]) {
    for (const f of readdirSync(new URL(`../carros/${dir}/`, import.meta.url)).filter((f) => f.endsWith(ext))) assert.ok(lista.includes(`./${dir}/${f}`), `falta ${dir}/${f} en sw.js`);
  }
});
