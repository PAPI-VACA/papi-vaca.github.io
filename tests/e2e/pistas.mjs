// Las pistas largas: se escogen con el dedo, cargan, se corren y no pesan más de
// lo prometido en ningún punto. Uso: node pistas.mjs [pista]
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer, correr } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const raiz = new URL('../../carros', import.meta.url).pathname, solo = process.argv[2];
const server = await startServer(raiz), browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'], serviceWorkers: 'block' }), page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  const ids = solo ? [solo] : ['hortensias', 'libertad', 'autopista', 'grande', 'yuna', 'duarte', 'recta'];
  for (const id of ids) {
    await correr(page, id);
    assert.equal(await page.evaluate(() => window.__game.track.id), id);
    // Lo que cuesta dibujar cada punto, y que lo de atrás se suelta.
    const r = await page.evaluate(() => {
      const g = window.__game, r = { llamadas: 0, triangulos: 0, zonas: 0 }; g.state = 'foto';
      for (let a = g.track.salida; a < g.track.total - 40; a += Math.max(40, g.track.total / 150)) {
        g.racers.forEach((q, i) => { const w = g.trackPointAt(a + (q.isPlayer ? 0 : 6 + i * 6)); q.mesh.position.set(w.x, 0, w.z); q.mesh.rotation.y = w.heading; });
        const w = g.trackPointAt(a); Object.assign(g.car, { x: w.x, z: w.z, heading: w.heading, speed: 0 });
        g.chase.reset(); g.chase.update(g.camera, g.car, 1, 52); g.camera.updateMatrixWorld(); g.detallar(); g.city.userData.recortar(g.camera, true);
        g.dibuja(false); const i = g.renderer.info;
        r.llamadas = Math.max(r.llamadas, i.render.calls); r.triangulos = Math.max(r.triangulos, i.render.triangles); r.zonas = Math.max(r.zonas, i.memory.geometries);
      }
      return r;
    });
    console.log(id, JSON.stringify(r));
    assert.ok(r.llamadas <= 620 && r.triangulos <= 3800000, `${id} pesa demasiado`);
    assert.ok(r.zonas < 1100, `${id}: la ciudad que queda atrás no se suelta (${r.zonas})`);
    // Vuelta a la salida y a correr un rato con el piloto de pruebas.
    await page.evaluate(() => { const g = window.__game; g.state = 'carrera'; g.act('reiniciar'); const pilota = () => { const n = g.nearest(g.car.x, g.car.z), o = g.trackPointAt(n.along + 18); let d = Math.atan2(o.x - g.car.x, o.z - g.car.z) - g.car.heading; while (d > Math.PI) d -= 6.28318; while (d < -Math.PI) d += 6.28318; g.debugInput = { steer: Math.max(-1, Math.min(1, -d * 2.4)), throttle: 1, brake: 0, handbrake: false }; g.t = requestAnimationFrame(pilota); }; pilota(); });
    await page.waitForFunction(() => window.__game.race.state === 'corriendo' && window.__game.race.time > 6, null, { timeout: 30000 });
    const m = await page.evaluate(() => ({ d: window.__game.race.racers.find((r) => r.isPlayer).distance, casas: window.__game.city.children.length }));
    assert.ok(m.d > 150, `en 6 s solo avanzó ${m.d.toFixed(0)} m`);
    // Casi en la meta: que acabe y salgan los resultados.
    await page.evaluate(() => { const g = window.__game, y = g.race.racers.find((r) => r.isPlayer), t = g.track, a = t.abierta ? t.meta - 60 : t.total - 60, p = g.trackPointAt(a); y.laps = g.race.laps - 1; y.sectors.fill(true); y.lastAlong = a; Object.assign(g.car, { x: p.x, z: p.z, heading: p.heading, vx: Math.sin(p.heading) * 40, vz: Math.cos(p.heading) * 40 }); });
    await page.waitForSelector('#ui[data-screen="resultados"]', { timeout: 15000 });
    assert.ok(await page.evaluate((id) => window.__game.profile.best.pistas[id] > 0, id), 'no guarda la marca de la pista');
    await page.waitForTimeout(700);
    await page.evaluate(() => { cancelAnimationFrame(window.__game.t); window.__game.debugInput = null; });
    await page.click('[data-act="menu"]');
  }
  // Sin internet y sin la pista bajada: se dice, y se vuelve al garaje.
  if (!solo || solo === 'hortensias') {
    await page.route('**/pistas/duarte.js', (r) => r.abort());
    if (solo) {
      await page.click('[data-act="correr"]'); await page.click('[data-act="pista"][data-value="duarte"]');
      await page.waitForSelector('#ui[data-screen="sinpista"]'); await page.click('[data-act="menu"]');
      assert.equal(await page.evaluate(() => window.__game.state), 'menu');
      problems.length = 0;      // el navegador se queja del corte que hemos hecho aposta
    }
  }
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 4)); process.exit(1); }
console.log(`pistas.mjs OK — ${solo || 'todas'}`);
