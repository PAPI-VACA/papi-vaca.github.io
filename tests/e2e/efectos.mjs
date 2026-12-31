// Los efectos salen cuando toca, no se quedan pegados y el modo ligero los
// recorta: humo y goma al derrapar, fuego con el turbo, chispas en el muro.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer, correr } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const server = await startServer(new URL('../../carros', import.meta.url).pathname);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'] });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
// Lanza el carro en un punto de la pista y espera a que haga lo suyo.
const lanza = async (mando, extra = {}, ms = 500) => {
  await page.evaluate(([m, e]) => {
    const g = window.__game, w = g.trackPointAt(330), v = 34;
    g.act('pista', 'centro'); g.ambiente.poner('tarde'); g.race.countdown = 0.01;
    for (const r of g.racers) if (!r.isPlayer) { r.car.x = 0; r.car.z = -260; }
    Object.assign(g.car, { x: w.x, z: w.z, heading: w.heading, vx: Math.sin(w.heading) * v, vz: Math.cos(w.heading) * v, speed: v, ...e });
    g.debugInput = { steer: 0, throttle: 1, brake: 0, handbrake: false, useItem: false, ...m };
  }, [mando, extra]);
  await page.waitForTimeout(ms);
  return page.evaluate(() => { const g = window.__game, [goma, humo, brillo] = g.fx.group.children; return { humo: humo.geometry.drawRange.count, brillo: brillo.geometry.drawRange.count, goma: goma.geometry.attributes.position.array.some((v) => v !== 0) }; });
};

let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await correr(page);
  const recto = await lanza({});
  assert.deepEqual(recto, { humo: 0, brillo: 0, goma: false }, 'yendo recto no debería salir nada');
  const derrape = await lanza({ handbrake: true, steer: 0.7 });
  assert.ok(derrape.humo > 5 && derrape.goma, `derrapando: ${JSON.stringify(derrape)}`);
  const turbo = await lanza({}, { boostTime: 2 });
  assert.ok(turbo.brillo > 3, `con turbo: ${JSON.stringify(turbo)}`);
  assert.equal(turbo.goma, false, 'las marcas de la carrera anterior siguen en el suelo');
  // Contra el muro saltan chispas.
  const chispas = await page.evaluate(() => { const g = window.__game, w = g.trackPointAt(330), h = w.heading + 0.9; g.act('pista', 'centro'); g.ambiente.poner('tarde'); g.race.countdown = 0.01; Object.assign(g.car, { x: w.x, z: w.z, heading: h, vx: Math.sin(h) * 38, vz: Math.cos(h) * 38, speed: 38 }); return new Promise((ok) => { let peor = 0; const t = performance.now(); const mira = () => { peor = Math.max(peor, g.fx.group.children[2].geometry.drawRange.count); if (performance.now() - t < 900) requestAnimationFrame(mira); else ok(peor); }; mira(); }); });
  assert.ok(chispas > 4, `solo ${chispas} chispas`);
  // El modo ligero esconde a la gente y suelta menos humo.
  const gente = await page.evaluate(async () => {
    const { effectsFor } = await import('./js/perf.js');
    const g = window.__game, contar = () => { let n = 0; g.city.traverse((o) => { if (o.userData.effect === 'gente' && o.visible) n++; }); return n; };
    g.applyEffects(effectsFor('alto')); const alto = contar(); g.applyEffects(effectsFor('bajo')); const bajo = contar(); g.applyEffects(effectsFor('alto'));
    return { alto, bajo };
  });
  assert.ok(gente.alto > 0 && gente.bajo === 0, JSON.stringify(gente));
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }
await browser.close(); await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('efectos.mjs OK — humo, goma, turbo, chispas y modo ligero');
