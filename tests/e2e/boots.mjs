// Abre el juego en un iPhone emulado y comprueba que dibuja, que no se queja
// la consola y que al girar el teléfono el lienzo sigue cubriendo la pantalla.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'] });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));

let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 0, null, { timeout: 15000 });
  await page.waitForTimeout(2000);

  const frames = await page.evaluate(() => window.__game.frames);
  assert.ok(frames > 30, `solo ${frames} frames en 2 s`);
  assert.deepEqual(problems, [], 'la consola se quejó');

  const landscape = await page.evaluate(() => {
    const c = document.getElementById('canvas');
    return { turned: window.turned(), w: c.clientWidth, h: c.clientHeight, vw: innerWidth, vh: innerHeight };
  });
  assert.equal(landscape.turned, false, 'el iPhone 13 emulado arranca en horizontal');
  assert.equal(landscape.w, landscape.vw);
  await page.screenshot({ path: 'tmp/boots.png' });

  // Girado a vertical: la página entera se rota, así que el lienzo mide lo que
  // mide la pantalla girada.  [Review Focus 3]
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const portrait = await page.evaluate(() => {
    const c = document.getElementById('canvas');
    return { turned: window.turned(), w: c.clientWidth, h: c.clientHeight, vw: innerWidth, vh: innerHeight, frames: window.__game.frames, transform: getComputedStyle(c).transform };
  });
  assert.equal(portrait.turned, true, 'en vertical el juego se gira por software');
  assert.equal(portrait.w, portrait.vh, 'el lienzo cubre el alto de la pantalla');
  assert.equal(portrait.h, portrait.vw, 'el lienzo cubre el ancho de la pantalla');
  assert.notEqual(portrait.transform, 'none', 'la página está rotada');
  assert.ok(portrait.frames > frames, 'la partida sigue corriendo tras girar');
  await page.screenshot({ path: 'tmp/boots-vertical.png' });
} catch (e) {
  failure = e;
}

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('boots.mjs OK — frames y giro comprobados, capturas en tmp/');
