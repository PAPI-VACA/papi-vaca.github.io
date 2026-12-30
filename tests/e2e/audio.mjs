// El sonido: no existe hasta el primer toque, y si no se puede crear el juego
// se sigue jugando igual.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
let failure = null;

try {
  // 1) Sin tocar nada: nada de audio, y ni una queja.
  const ctx1 = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const page = await ctx1.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(String(e)));
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.__game.audio.ready), false, 'no debería haber audio antes de tocar');
  assert.deepEqual(problems, [], 'la consola se quejó');

  // 2) Tocar la pantalla lo enciende.
  const cdp = await ctx1.newCDPSession(page);
  const { w, h } = await page.evaluate(() => window.stageSize());
  const dedo = { x: Math.round(w * 0.92), y: Math.round(h * 0.8), id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dedo] });
  await page.waitForTimeout(300);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.equal(await page.evaluate(() => window.__game.audio.ready), true, 'el toque debería encender el sonido');
  assert.deepEqual(problems, [], 'la consola se quejó al encender el sonido');
  await ctx1.close();

  // 3) Sin WebAudio (o con el audio bloqueado), el juego sigue jugándose.
  const ctx2 = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const page2 = await ctx2.newPage();
  const problems2 = [];
  page2.on('console', (m) => { if (m.type() === 'error') problems2.push(m.text()); });
  page2.on('pageerror', (e) => problems2.push(String(e)));
  await page2.addInitScript(() => {
    const romper = function () { throw new Error('audio bloqueado'); };
    Object.defineProperty(window, 'AudioContext', { value: romper, configurable: true });
    Object.defineProperty(window, 'webkitAudioContext', { value: romper, configurable: true });
  });
  await page2.goto(server.url, { waitUntil: 'load' });
  await page2.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });
  const cdp2 = await ctx2.newCDPSession(page2);
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [dedo] });
  await page2.waitForTimeout(400);
  const mudo = await page2.evaluate(() => ({ ready: window.__game.audio.ready, frames: window.__game.frames }));
  assert.equal(mudo.ready, false, 'sin WebAudio no debería decir que hay sonido');
  await page2.waitForFunction((antes) => window.__game.frames > antes + 20, mudo.frames, { timeout: 8000 });
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.deepEqual(problems2, [], 'la consola se quejó sin WebAudio');
  await ctx2.close();
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); process.exit(1); }
console.log('audio.mjs OK — mudo hasta el primer toque, y jugable sin sonido');
