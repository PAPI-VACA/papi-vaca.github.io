// El taller: la primera visita entra directa a correr, lo comprado se queda
// puesto después de recargar, y al cambiar de app no se pierden las monedas.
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
  await page.waitForFunction(() => window.__game && window.__game.frames > 2, null, { timeout: 20000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });

  // Primera visita: la portada, y con un solo toque se está corriendo.
  assert.equal(await page.evaluate(() => window.__game.state), 'menu');
  await correr(page);
  const primera = await page.evaluate(() => ({ estado: window.__game.state, carrera: window.__game.race.state, carreras: window.__game.profile.races }));
  assert.equal(primera.carreras, 0);
  assert.equal(primera.estado, 'carrera');
  assert.ok(['cuenta', 'corriendo'].includes(primera.carrera), `estado raro: ${primera.carrera}`);

  // Al taller, con monedas: se prueba un color, se ve puesto, y se compra.
  await page.evaluate(() => { const g = window.__game; g.setProfile({ ...g.profile, coins: 500 }); g.act('menu'); });
  await page.tap('[data-act="elige"][data-value="' + await page.evaluate(() => [...document.querySelectorAll('#ui .carrusel button')].findIndex((b) => b.getAttribute('aria-label') === 'Taller')) + '"]');
  await page.tap('.entrar');
  await page.tap('[data-act="grupo"][data-value="pintura"]');
  await page.tap('[data-act="opcion"][data-value="cian"]');
  const viendo = await page.evaluate(() => ({ se_ve: window.__game.playerMesh.userData.look.paint, mia: window.__game.profile.look.paint, monedas: window.__game.profile.coins }));
  assert.deepEqual(viendo, { se_ve: 'cian', mia: 'verde', monedas: 500 }, 'probar no es comprar');
  await page.tap('[data-act="hoja"][data-value="hood"]');
  assert.equal(await page.evaluate(() => window.__game.playerMesh.userData.look.paint), 'verde', 'lo que solo se probó se quedó puesto');
  await page.tap('[data-act="hoja"][data-value="paint"]');
  await page.tap('[data-act="opcion"][data-value="cian"]');
  await page.tap('[data-act="poner"]');
  const compra = await page.evaluate(() => ({ pintura: window.__game.profile.look.paint, monedas: window.__game.profile.coins }));
  assert.deepEqual(compra, { pintura: 'cian', monedas: 440 });
  // Lo que no alcanza lo dice y no cobra.
  await page.tap('[data-act="grupo"][data-value="carro"]'); await page.tap('[data-act="opcion"][data-value="trueno"]'); await page.tap('[data-act="poner"]');
  assert.match(await page.textContent('.aviso'), /Te faltan 660 monedas/);
  assert.equal(await page.evaluate(() => window.__game.profile.coins), 440);
  // La placa, escrita por el dueño.
  await page.tap('[data-act="grupo"][data-value="extras"]'); await page.fill('#placa', 'el papá'); await page.tap('[data-act="placa"]');
  assert.equal(await page.evaluate(() => window.__game.profile.look.plate), 'EL PAPÁ');
  await page.screenshot({ path: 'tmp/garage.png' });

  // Recargar: sigue puesta.
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });
  const tras = await page.evaluate(() => ({ pintura: window.__game.profile.look.paint, monedas: window.__game.profile.coins }));
  assert.equal(tras.pintura, 'cian', 'la pintura no sobrevivió a la recarga');
  assert.equal(await page.evaluate(() => window.__game.playerMesh.userData.look.paint), 'cian');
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
