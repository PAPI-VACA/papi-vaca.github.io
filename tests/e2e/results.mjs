// Al terminar, un pulgar que sigue en el gas no compra nada: se pasa al taller
// solo tocando, y lo primero que se toca allí no vale hasta levantar el dedo.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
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
  await page.waitForFunction(() => window.__game && window.__game.race.state === 'corriendo', null, { timeout: 20000 });
  const cdp = await context.newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const { w, h } = await page.evaluate(() => window.stageSize());
  const gas = { x: Math.round(w * 0.9), y: Math.round(h * 0.75), id: 1 };
  await page.evaluate(() => { const g = window.__game; g.setProfile({ ...g.profile, coins: 500 }); g.race.state = 'final'; });
  await page.waitForTimeout(3500);
  assert.equal(await page.evaluate(() => window.__game.state), 'carrera', 'los resultados no se van solos');
  const antes = await page.evaluate(() => window.__game.profile.coins);
  await touch('touchStart', [gas]);
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.__game.state), 'taller', 'un toque lleva al taller');
  await touch('touchEnd', []);
  await touch('touchStart', [gas]); await touch('touchEnd', []);   // toque nervioso, enseguida
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__game.profile.coins), antes, 'se compró sin querer');
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__game.restart());
  assert.deepEqual(problems, []);
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message); process.exit(1); }
console.log('results.mjs OK — resultados con toque y sin compras accidentales');
