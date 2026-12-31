// Una persona que nunca ha jugado: abre, toca CORRER y usa solo los botones
// grandes. Tiene que avanzar, girar, derrapar, soltar turbo y terminar.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'], deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 2, null, { timeout: 20000 });
  await page.tap('[data-act="correr"]'); await page.tap('[data-act="pista"][data-value="centro"]');
  const cdp = await context.newCDPSession(page);
  const zonas = await page.evaluate(async () => { const { zoneRects } = await import('./js/input.js'); const { w, h } = window.stageSize(); return zoneRects(w, h, window.__game.profile.ajustes); });
  const dedos = new Map();
  const pon = async (z, id) => { const r = zonas[z]; dedos.set(id, { x: r.x + r.w / 2, y: r.y + r.h / 2, id }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...dedos.values()] }); };
  const quita = async () => { dedos.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const g = (f) => page.evaluate(f);
  // Salida turbo: el toque justo antes del ¡YA!
  await page.waitForFunction(() => window.__game.race.countdown < 0.7, null, { timeout: 20000 });
  await pon('drift', 1); await quita();
  await page.waitForFunction(() => window.__game.race.state === 'corriendo');
  await page.waitForFunction(() => window.__game.avisos.some((x) => x.texto === '¡SALIDA TURBO!'), null, { timeout: 4000, polling: 'raf' });
  await page.waitForFunction(() => window.__game.car.speed > 14, null, { timeout: 4000 });       // con el gas solo
  await page.screenshot({ path: 'tmp/facil-salida.png' });
  // Derrapar girando, soltar y gastar nitro.
  await page.waitForFunction(() => window.__game.car.speed > 30);
  await pon('der', 2); await pon('drift', 3);
  await page.waitForFunction(() => window.__game.car.driftCharge > 1.3, null, { timeout: 6000 });
  await page.screenshot({ path: 'tmp/facil-derrape.png' });
  await quita();
  await page.waitForFunction(() => window.__game.car.boostTime > 0, null, { timeout: 2000 });
  const antes = await g(() => window.__game.car.nitro);
  await pon('nitro', 4); await page.waitForTimeout(500);
  await page.screenshot({ path: 'tmp/facil-nitro.png' });
  assert.ok(await g(() => window.__game.car.nitro) < antes, 'el nitro no se gasta');
  await quita();
  assert.equal(await g(() => window.__game.profile.aprendido), true, 'la lección no terminó');
  assert.ok(await g(() => window.__game.score.total) >= 100, "sin puntos");
  // Clavado de frente contra el muro: el juego lo saca.
  await g(() => { const g = window.__game, w = g.trackPointAt(430), h = w.heading + Math.PI / 2; Object.assign(g.car, { x: w.x + Math.cos(w.heading) * 6.9, z: w.z - Math.sin(w.heading) * 6.9, heading: h, vx: 0, vz: 0, speed: 0 }); });
  await page.waitForTimeout(1900);
  assert.ok(await g(() => window.__game.car.speed) > 8, 'se quedó clavado contra el muro');
  // Sin tocar nada más, la ayuda lo lleva hasta la meta.
  await g(() => { window.__game.timeScale = 3; });
  await page.waitForFunction(() => window.__game.race.state === 'final', null, { timeout: 90000 });
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('facil.mjs OK — cualquiera sale, derrapa, usa el nitro y llega a la meta');
