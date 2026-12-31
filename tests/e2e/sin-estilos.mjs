// Si el archivo de estilos no llega, el menú se verá feo, pero se tiene que
// poder correr: la capa del menú no puede tragarse los toques. Pasó de verdad.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
let failure = null;
try {
  for (const roto of [true, false]) {
    const context = await browser.newContext({ ...devices['iPhone 13 landscape'], serviceWorkers: 'block' });
    const page = await context.newPage();
    if (roto) await page.route('**/ui.css', (r) => r.abort());
    await page.goto(server.url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game && window.__game.frames > 2, null, { timeout: 20000 });
    await page.tap('[data-act="correr"]'); await page.tap('[data-act="pista"]');                      // con el dedo, no con el ratón
    const cdp = await context.newCDPSession(page);
    const { w, h } = await page.evaluate(() => window.stageSize());
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w * 0.9, y: h * 0.75, id: 1 }] });
    await page.waitForFunction(() => window.__game.race.state === 'corriendo', null, { timeout: 20000 });
    await page.waitForTimeout(1200);
    const v = await page.evaluate(() => window.__game.car.speed);
    assert.ok(v > 5, `${roto ? 'sin' : 'con'} estilos el gas no hace nada (${v.toFixed(1)} m/s)`);
    await context.close();
  }
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message); process.exit(1); }
console.log('sin-estilos.mjs OK — se maneja con y sin la hoja de estilos');
