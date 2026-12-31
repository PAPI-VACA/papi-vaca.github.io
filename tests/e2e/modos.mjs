// Juega de verdad cada modo, con el piloto de ayuda y el reloj acelerado: una
// copa entera, un barrio hasta tumbar al jefe y una batalla de globos.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const cual = process.argv[2] || 'todo';
const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'], serviceWorkers: 'block', deviceScaleFactor: 2 });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e.stack || e)));
const pantalla = (n, ms = 60000) => page.waitForSelector(`#ui[data-screen="${n}"]`, { timeout: ms });
const foto = (n) => page.screenshot({ path: `tmp/modo-${n}.png` });
const ir = async (nombre) => { const i = await page.evaluate((n) => [...document.querySelectorAll('#ui .carrusel button')].findIndex((b) => b.getAttribute('aria-label') === n), nombre); await page.click(`[data-act="elige"][data-value="${i}"]`); await page.click('.entrar'); };
const rapido = (v = 6) => page.evaluate((x) => { const g = window.__game; g.timeScale = x; g.race.countdown = Math.min(g.race.countdown, 0.2); }, v);

// Las pistas son largas: se deja a todos a 250 m de la meta, en el orden en que
// iban (o con el jugador delante), y que la carrera acabe de verdad.
const casiMeta = (primero = false) => page.evaluate((primero) => {
  const g = window.__game, t = g.track, orden = [...g.race.racers].sort((a, b) => (primero ? b.isPlayer - a.isPlayer : 0) || a.position - b.position);
  orden.forEach((r, i) => {
    const a = (t.abierta ? t.meta : t.total) - 250 - i * (primero ? 60 : 9), p = g.trackPointAt(a);
    r.laps = g.race.laps - 1; r.sectors.fill(true); r.lastAlong = r.along = a; r.distance = t.abierta ? a - t.salida : (r.laps * t.total) + a;
    Object.assign(r.car, { x: p.x, z: p.z, heading: p.heading, vx: Math.sin(p.heading) * 40, vz: Math.cos(p.heading) * 40 });
  });
}, primero);
let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 20000 });
  await page.evaluate(() => { const g = window.__game; g.setProfile({ ...g.profile, aprendido: true, ajustes: { ...g.profile.ajustes, graficos: 'ahorro' } }); });

  if (cual !== 'barrio' && cual !== 'batalla') {
    await ir('Copas'); await pantalla('copas'); await foto('copas');
    await page.click('[data-act="copa"][data-value="hortensia"]');
    const antes = await page.evaluate(() => window.__game.profile.coins), sentidos = [];
    for (let i = 0; i < 4; i++) {
      await page.waitForFunction(() => window.__game.state === 'carrera' && window.__game.race.state !== 'final');
      sentidos.push(await page.evaluate(() => `${window.__game.prueba.hora}${window.__game.prueba.reves ? '-reves' : ''}`));
      await rapido(8);
      // Un trozo de carrera de verdad y luego el final.
      await page.waitForFunction(() => window.__game.race.time > 6, null, { timeout: 30000 });
      await casiMeta();
      await pantalla('resultados'); await page.waitForTimeout(700); if (!i) await foto('resultados'); await page.click('[data-act="sigue"]');
      await pantalla('tabla'); if (i === 1) { await page.waitForTimeout(600); await foto('tabla'); }
      const total = await page.evaluate(() => Object.values(window.__game.copa.puntos).reduce((a, b) => a + b, 0));
      assert.equal(total, 55 * (i + 1), 'los puntos no cuadran');
      if (i === 3) await foto('copa-final');
      await page.waitForTimeout(700); await page.click('[data-act="sigue"]');
    }
    assert.deepEqual(sentidos, ['tarde', 'noche', 'tarde-reves', 'noche']);
    await pantalla('inicio');
    assert.ok(await page.evaluate(() => window.__game.profile.coins) > antes);
  }

  if (cual !== 'copa' && cual !== 'batalla') {
    await ir('Carrera'); await pantalla('mapa'); await foto('mapa');
    assert.equal(await page.locator('.pruebas button:not([disabled])').count(), 5, 'el jefe debería estar cerrado');
    const juega = async (id, extra) => {
      await page.click(`[data-act="prueba"][data-value="${id}"]`);
      await page.waitForFunction((x) => window.__game.prueba.id === x && window.__game.state === 'carrera', id);
      await rapido(6);
      if (extra) await extra();
      await pantalla('resultados', 70000); await page.waitForTimeout(700); await foto(id);
      const r = await page.evaluate((x) => ({ hecha: !!window.__game.profile.hechos[x], t: document.querySelector('#ui h2').textContent }), id);
      await page.click('[data-act="sigue"]');
      return r;
    };
    // Perder no abre nada; ganar, sí.
    const perdio = await juega('duarte-2'); assert.deepEqual(perdio, { hecha: false, t: 'CASI…' }); await pantalla('mapa');
    const derrape = await juega('duarte-2', () => page.evaluate(() => { window.__game.score.total = 900; }));
    assert.deepEqual(derrape, { hecha: true, t: '¡LO LOGRASTE!' }); await pantalla('mapa');
    const reloj = await juega('duarte-3', async () => { await page.waitForFunction(() => window.__game.race.time > 8); await casiMeta(); }); assert.equal(typeof reloj.hecha, 'boolean'); await pantalla('mapa');
    const elimina = await juega('duarte-4', () => page.evaluate(() => { const g = window.__game; g.timeScale = 4; const t = setInterval(() => { if (g.race.state === 'final') return clearInterval(t); const yo = g.race.racers.find((r) => r.isPlayer); yo.distance = 1e6 + g.race.time; }, 4); }));
    assert.equal(elimina.hecha, true, 'yendo primero todo el rato no ganó la eliminación'); await pantalla('mapa');
    await page.evaluate(() => { const g = window.__game; g.setProfile({ ...g.profile, hechos: { ...g.profile.hechos, 'duarte-1': 1 } }); g.act('mapa'); });
    const jefe = await juega('duarte-jefe', async () => { assert.equal(await page.evaluate(() => window.__game.activos.map((r) => r.nombre).join()), 'Jima,Tú'); await page.waitForFunction(() => window.__game.race.time > 3); await casiMeta(true); });
    assert.equal(jefe.hecha, true);
    await pantalla('foto'); await page.waitForTimeout(300); await foto('portada');
    assert.ok((await page.getAttribute('.foto img', 'src')).length > 60000, 'la portada salió vacía');
    await page.click('[data-act="sigue"]'); await pantalla('mapa');
    const tras = await page.evaluate(() => ({ owned: window.__game.profile.owned, barrio: document.querySelector('#ui h2').textContent }));
    assert.ok(tras.owned.includes('vinyl:olas'), 'no dio el regalo del jefe');
    assert.equal(tras.barrio, 'La 16 de Agosto', 'no abrió el barrio siguiente');
    await page.click('[data-act="menu"]');
  }

  if (cual !== 'copa' && cual !== 'barrio') {
    await pantalla('inicio'); await ir('Batalla');
    await page.waitForFunction(() => window.__game.batalla && window.__game.state === 'carrera');
    await page.evaluate(() => { window.__game.race.countdown = 0.1; }); await page.waitForTimeout(2600); await foto('batalla');
    await page.evaluate(() => { const g = window.__game, d = () => { if (g.race.state === 'final') return; g.debugInput = { steer: Math.sin(g.race.time * 0.9), throttle: 1, brake: 0, handbrake: false, nitro: false, useItem: true }; requestAnimationFrame(d); }; d(); g.timeScale = 4; });
    await page.waitForFunction(() => window.__game.race.time > 30 || window.__game.race.state === 'final', null, { timeout: 40000 });
    const pelea = await page.evaluate(() => Object.values(window.__game.batalla.j).reduce((n, j) => n + (3 - j.globos), 0));
    assert.ok(pelea > 0, 'en 30 segundos nadie reventó ni un globo');
    await pantalla('resultados', 60000); await foto('batalla-fin');
  }
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message.slice(0, 700)); if (problems.length) console.error('consola:', problems.slice(0, 3).join('\n').slice(0, 1500)); process.exit(1); }
console.log(`modos.mjs OK — ${cual}: copas, barrios con jefe y batalla de globos`);
