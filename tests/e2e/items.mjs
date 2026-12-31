// Coge una caja, mira que el objeto aparezca en el marcador, úsalo y comprueba
// que pasa algo en la pista.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer, correr } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'], deviceScaleFactor: 2 });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));

let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await correr(page);
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });
  await page.waitForFunction(() => window.__game.race.state === 'corriendo', null, { timeout: 15000 });

  // Llevar al jugador justo encima de una caja.
  await page.evaluate(() => {
    const g = window.__game;
    g.debugInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, useItem: false };
    const idx = g.boxes.findIndex((b) => b.back <= 0);
    window.__cajaIdx = idx;
    const caja = g.boxes[idx];
    g.car.x = caja.x; g.car.z = caja.z; g.car.vx = 0; g.car.vz = 0;
  });
  await page.waitForFunction(() => window.__game.item !== null, null, { timeout: 8000 });
  const cogido = await page.evaluate(() => window.__game.item);
  assert.ok(['misil', 'aceite', 'escudo', 'turbo', 'rayo'].includes(cogido), `objeto raro: ${cogido}`);
  await page.screenshot({ path: 'tmp/items-cogido.png' });

  // Usarlo: el marcador se vacía y aparece algún efecto en la pista.
  await page.evaluate(() => { window.__game.debugInput = { steer: 0, throttle: 0.4, brake: 0, handbrake: false, useItem: true }; });
  await page.waitForFunction(() => window.__game.item === null, null, { timeout: 8000 });
  const efectos = await page.evaluate(() => window.__game.effects.map((e) => e.kind));
  assert.ok(efectos.length > 0, `el objeto ${cogido} no dejó ningún efecto`);
  await page.screenshot({ path: 'tmp/items-usado.png' });

  // La caja que cogimos vuelve sola a los pocos segundos.
  await page.evaluate(() => { window.__game.debugInput = { steer: 0, throttle: 0, brake: 1, handbrake: false, useItem: false }; });
  const estabaFuera = await page.evaluate(() => window.__game.boxes[window.__cajaIdx].back > 0);
  assert.equal(estabaFuera, true, 'la caja cogida debería desaparecer un rato');
  await page.waitForFunction(() => window.__game.boxes[window.__cajaIdx].mesh.visible, null, { timeout: 20000 });
  assert.deepEqual(problems, [], 'la consola se quejó');
  console.log(`objeto cogido: ${cogido}; efectos: ${efectos.join(', ')}`);
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('items.mjs OK — caja cogida, objeto usado y caja de vuelta');
