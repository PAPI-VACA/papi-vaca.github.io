// El taller: la primera visita entra directa a correr, lo comprado se queda
// puesto después de recargar, y al cambiar de app no se pierden las monedas.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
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
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });

  // Primera visita: ni un menú, directo a la parrilla.
  const primera = await page.evaluate(() => ({ estado: window.__game.state, carrera: window.__game.race.state, carreras: window.__game.profile.races }));
  assert.equal(primera.carreras, 0);
  assert.equal(primera.estado, 'carrera');
  assert.ok(['cuenta', 'corriendo'].includes(primera.carrera), `estado raro: ${primera.carrera}`);

  // Al taller, con monedas, y comprar una pintura tocándola.
  const compra = await page.evaluate(async () => {
    const g = window.__game;
    const { layout, options } = await import('./js/menu.js');
    const p = { ...g.profile, coins: 500 };
    g.setProfile(p);
    g.state = 'taller';
    g.tocarMenu(10, 10, 100, 100);           // toque en el vacío: no debe romper
    const { w, h } = window.stageSize();
    const L = layout(w, h);
    const opts = options('paint', g.profile);
    const i = opts.findIndex((o) => o.id === 'cian');
    const cols = Math.min(4, Math.max(2, opts.length));
    const cw = L.grid.w / cols, ch = L.grid.h / Math.ceil(opts.length / cols);
    const x = L.grid.x + (i % cols) * cw + cw / 2;
    const y = L.grid.y + Math.floor(i / cols) * ch + ch / 2;
    g.tocarMenu(x, y, w, h);
    return { pintura: g.profile.look.paint, monedas: g.profile.coins };
  });
  assert.equal(compra.pintura, 'cian', 'la pintura comprada debería quedar puesta');
  assert.ok(compra.monedas < 500, `no cobró la pintura: ${compra.monedas}`);
  await page.screenshot({ path: 'tmp/garage.png' });

  // Recargar: sigue puesta.
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });
  const tras = await page.evaluate(() => ({ pintura: window.__game.profile.look.paint, monedas: window.__game.profile.coins }));
  assert.equal(tras.pintura, 'cian', 'la pintura no sobrevivió a la recarga');
  assert.equal(tras.monedas, compra.monedas);

  // Cambiar de app a mitad: lo que había se guarda.
  await page.evaluate(() => {
    const g = window.__game;
    g.setProfile({ ...g.profile, coins: 777 });
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });
  const guardado = await page.evaluate(() => window.__game.profile.coins);
  assert.equal(guardado, 777, 'se perdieron las monedas al cambiar de app');
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('garage.mjs OK — primera visita directa, compra guardada y monedas a salvo');
