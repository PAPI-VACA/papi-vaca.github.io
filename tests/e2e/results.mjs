// Al terminar, un pulgar que sigue en el gas no compra nada: se pasa al taller
// solo tocando, y lo primero que se toca allí no vale hasta levantar el dedo.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer, correr } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'] });
const page = await context.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(String(e)));
let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await correr(page);
  await page.waitForFunction(() => window.__game && window.__game.race.state === 'corriendo', null, { timeout: 20000 });
  const cdp = await context.newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const { w, h } = await page.evaluate(() => window.stageSize());
  const gas = { x: Math.round(w * 0.9), y: Math.round(h * 0.75), id: 1 };
  await page.evaluate(() => { const g = window.__game; g.setProfile({ ...g.profile, coins: 500 }); g.race.state = 'final'; });
  await touch('touchStart', [gas]);          // el pulgar sigue en el gas al cruzar
  await page.waitForSelector('#ui[data-screen="resultados"]');
  const cobro = await page.evaluate(() => window.__game.profile.coins);
  assert.ok(cobro > 500, 'la carrera no pagó');
  await page.evaluate(() => document.querySelector('[data-act="taller"]').click());   // toque nervioso, enseguida
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__game.state), 'carrera', 'un toque sin querer se salta los resultados');
  await page.waitForTimeout(3000);
  assert.equal(await page.evaluate(() => document.getElementById('ui').dataset.screen), 'resultados', 'los resultados no se van solos');
  await page.click('[data-act="taller"]');
  assert.equal(await page.evaluate(() => window.__game.state), 'taller');
  await touch('touchStart', [gas]); await touch('touchEnd', []);
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__game.profile.coins), cobro, 'se compró sin querer');
  assert.deepEqual(problems, []);
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message); process.exit(1); }
console.log('results.mjs OK — resultados con toque y sin compras accidentales');
