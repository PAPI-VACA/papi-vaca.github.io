// Los menús como los usa una persona: portada, ajustes que se guardan, pausa
// que para de verdad la carrera, y todo a la vista en móviles chicos y girados.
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
const estado = () => page.evaluate(() => ({ s: window.__game.state, u: document.getElementById('ui').dataset.screen }));
const toca = (act, value) => page.click(`[data-act="${act}"]${value ? `[data-value="${value}"]` : ''}`);
// Ningún botón se sale de la pantalla, se corta el texto ni se monta en otro.
const cabe = async (donde) => {
  const mal = await page.evaluate(() => {
    const { w, h } = window.stageSize(), t = window.turned(), out = [];
    const bs = [...document.querySelectorAll('#ui button:not(.zona)')].map((b) => ({ b, r: b.getBoundingClientRect() }));
    const [W, H] = t ? [h, w] : [w, h];
    for (const { b, r } of bs) {
      if (r.left < 0 || r.top < 0 || r.right > W + 1 || r.bottom > H + 1) out.push(`${b.textContent} se sale`);
      if (b.scrollWidth > b.clientWidth + 1) out.push(`${b.textContent} no cabe en su botón`);
      if (Math.min(r.width, r.height) < 34) out.push(`${b.textContent} es muy chico para el dedo`);
      for (const o of bs) if (o.b !== b && r.left < o.r.right - 1 && o.r.left < r.right - 1 && r.top < o.r.bottom - 1 && o.r.top < r.bottom - 1) out.push(`${b.textContent} pisa ${o.b.textContent}`);
    }
    return out;
  });
  assert.deepEqual(mal, [], donde);
};

let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 20000 });
  assert.deepEqual(await estado(), { s: 'menu', u: 'inicio' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'tmp/menu-inicio.png' });

  // Récords y ajustes; lo que se ajusta sigue puesto al volver a abrir.
  const va = async (nombre) => { const i = await page.evaluate((n) => [...document.querySelectorAll('#ui .carrusel button')].findIndex((b) => b.getAttribute('aria-label') === n), nombre); await toca('elige', String(i)); await page.click('.entrar'); };
  await cabe('inicio');
  await va('Récords'); await cabe('récords'); await page.screenshot({ path: 'tmp/menu-records.png' }); await toca('menu');
  await va('Copas'); await cabe('copas'); await toca('menu');
  await va('Carrera'); await cabe('mapa'); await toca('menu');
  await va('Ajustes'); await cabe('ajustes');
  await toca('dificultad', 'dificil'); assert.equal(await page.evaluate(() => window.__game.profile.ajustes.dificultad), 'dificil');
  await toca('sonido', 'no'); await toca('graficos', 'ahorro'); await toca('volante', 'rapido');
  await page.screenshot({ path: 'tmp/menu-ajustes.png' });
  assert.equal(await page.evaluate(() => window.__game.audio.muted), true, 'el sonido sigue puesto');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 20000 });
  const g = await page.evaluate(() => ({ a: (({ sonido, graficos, volante }) => ({ sonido, graficos, volante }))(window.__game.profile.ajustes), nivel: window.__game.perf.level, giro: window.__game.input.travel, mudo: window.__game.audio.muted }));
  assert.deepEqual(g, { a: { sonido: false, graficos: 'ahorro', volante: 'rapido' }, nivel: 'medio', giro: 0.085, mudo: true });

  // La pausa para el reloj y los carros, y seguir los suelta.
  await correr(page);
  await page.waitForFunction(() => window.__game.race.state === 'corriendo', null, { timeout: 20000 });
  await page.waitForTimeout(800);
  await toca('pausa'); await cabe('pausa'); await page.screenshot({ path: 'tmp/menu-pausa.png' });
  const foto = () => page.evaluate(() => [window.__game.race.time, ...window.__game.racers.map((r) => r.car.x)]);
  const a = await foto(); await page.waitForTimeout(700); assert.deepEqual(await foto(), a, 'en pausa algo se mueve');
  await toca('seguir'); await page.waitForTimeout(400); assert.notDeepEqual(await foto(), a, 'no siguió');

  // Contestar una llamada pausa la carrera.
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.deepEqual(await estado(), { s: 'pausa', u: 'pausa' });
  await toca('menu'); assert.deepEqual(await estado(), { s: 'menu', u: 'inicio' });

  // El taller entero: todas las hojas caben, en grande y en chico.
  await va('Taller'); assert.equal((await estado()).s, 'taller');
  const hojas = await page.evaluate(async () => { const { TALLER } = await import('./js/garage.js'); return TALLER.flatMap((g) => g.hojas.map((h) => [g.id, h.campo])); });
  for (const [width, height] of [[750, 342], [568, 320], [932, 430]]) {
    await page.setViewportSize({ width, height }); await page.waitForFunction(() => Math.abs(parseFloat(document.getElementById('ui').style.getPropertyValue('--u')) * 100 - Math.min(innerWidth, innerHeight)) < 2 && document.getElementById('ui').offsetHeight === Math.min(innerWidth, innerHeight)); await page.waitForTimeout(120);
    for (const [g, h] of hojas) { await page.evaluate(([a, b]) => { window.__game.act('grupo', a); window.__game.act('hoja', b); }, [g, h]); await cabe(`taller ${g}/${h} a ${width}x${height}`); }
  }
  await page.screenshot({ path: 'tmp/menu-taller.png' });
  await toca('menu'); assert.deepEqual(await estado(), { s: 'menu', u: 'inicio' });

  // Resultados con la tabla entera, en un iPhone chico, en uno grande y girado.
  await page.evaluate(() => { const g = window.__game; g.act('pista', 'centro'); g.race.state = 'final'; });
  await page.waitForSelector('#ui[data-screen="resultados"]');
  assert.equal(await page.locator('#ui li').count(), 6);
  await page.screenshot({ path: 'tmp/menu-resultados.png' });
  for (const [width, height] of [[568, 320], [932, 430], [390, 664]]) {
    await page.setViewportSize({ width, height }); await page.waitForFunction(() => Math.abs(parseFloat(document.getElementById('ui').style.getPropertyValue('--u')) * 100 - Math.min(innerWidth, innerHeight)) < 2 && document.getElementById('ui').offsetHeight === Math.min(innerWidth, innerHeight)); await page.waitForTimeout(150);
    for (const [act, nombre] of [['ver', 'resultados'], ['menu', 'inicio'], ['ajustes', 'ajustes'], ['copas', 'copas'], ['mapa', 'mapa']]) {
      if (act !== 'ver') { await page.evaluate((x) => window.__game.act(x), act); }
      await cabe(`${nombre} a ${width}x${height}`);
    }
    await page.evaluate(() => { const g = window.__game; g.act('pista', 'centro'); g.race.state = 'final'; });
    await page.waitForSelector('#ui[data-screen="resultados"]');
  }
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('menu.mjs OK — portada, ajustes guardados, pausa y resultados');
