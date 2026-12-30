// Se instala en la pantalla de inicio del iPhone y abre sin conexión.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'] });
const page = await context.newPage();
let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  const info = await page.evaluate(async () => {
    const link = (rel) => document.querySelector(`link[rel="${rel}"]`);
    const man = link('manifest') ? await (await fetch(link('manifest').href)).json() : null;
    const icon = link('apple-touch-icon');
    const ok = icon ? (await fetch(icon.href)).ok : false;
    const icons = man ? await Promise.all(man.icons.map(async (i) => (await fetch(new URL(i.src, link('manifest').href))).ok)) : [];
    return { man, ok, icons };
  });
  assert.ok(info.man, 'no hay manifest');
  assert.equal(info.man.display, 'fullscreen');
  assert.equal(info.man.orientation, 'landscape');
  assert.ok(info.ok, 'no hay icono para el iPhone');
  assert.ok(info.icons.length >= 2 && info.icons.every(Boolean), 'faltan iconos');

  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 20000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => caches.keys().then((k) => k.length > 0));
  await page.waitForTimeout(1500);
  await server.close();                 // sin servidor: como sin internet
  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 20000 });
} catch (e) { failure = e; }
await browser.close();
await server.close().catch(() => {});
if (failure) { console.error('FALLO:', failure.message); process.exit(1); }
console.log('app.mjs OK — instalable y abre sin conexión');
