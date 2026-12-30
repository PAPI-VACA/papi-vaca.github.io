// Lo que pesa la primera visita y lo que corre con seis coches en pista.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const LIMITE_MB = 3;
const FPS_SUELO = 30;
const raiz = new URL('../../carros', import.meta.url).pathname;

const server = await startServer(raiz);
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['iPhone 13 landscape'] });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));

let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 20000 });
  await page.waitForFunction(() => window.__game.race.state === 'corriendo', null, { timeout: 20000 });

  // Peso: lo que pidió la página, ya comprimido, que es lo que viaja.
  const vistos = new Map();
  for (const f of server.served) {
    if (vistos.has(f.url)) continue;
    const bytes = await readFile(path.join(raiz, f.url));
    vistos.set(f.url, { crudo: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length });
  }
  let crudo = 0, gzip = 0;
  for (const [, v] of vistos) { crudo += v.crudo; gzip += v.gzip; }
  const mb = gzip / 1e6;
  const mayores = [...vistos.entries()].sort((a, b) => b[1].gzip - a[1].gzip).slice(0, 4);
  console.log(`primera visita: ${vistos.size} archivos, ${(crudo / 1e6).toFixed(2)} MB en crudo, ${mb.toFixed(2)} MB comprimidos`);
  for (const [url, v] of mayores) console.log(`   ${url}: ${(v.gzip / 1000).toFixed(0)} KB`);
  assert.ok(mb < LIMITE_MB, `la primera visita pesa ${mb.toFixed(2)} MB, pasa de ${LIMITE_MB}`);

  // Fluidez: una carrera de verdad, con los seis coches y el piloto de pruebas.
  await page.evaluate(() => {
    const g = window.__game;
    const tick = () => {
      const n = g.nearest(g.car.x, g.car.z);
      const objetivo = g.trackPointAt(n.along + 16);
      let giro = Math.atan2(objetivo.x - g.car.x, objetivo.z - g.car.z) - g.car.heading;
      while (giro > Math.PI) giro -= Math.PI * 2;
      while (giro < -Math.PI) giro += Math.PI * 2;
      g.debugInput = { steer: Math.max(-1, Math.min(1, -giro * 2.4)), throttle: 0.9, brake: 0, handbrake: false, useItem: true };
      requestAnimationFrame(tick);
    };
    tick();
  });
  await page.waitForTimeout(1500);
  const medida = await page.evaluate(() => new Promise((ok) => {
    const g = window.__game;
    const f0 = g.frames, t0 = performance.now();
    setTimeout(() => ok({ fps: (g.frames - f0) / ((performance.now() - t0) / 1000), escala: g.perf.scale, nivel: g.perf.level }), 8000);
  }));
  console.log(`fluidez: ${medida.fps.toFixed(1)} fps, resolución x${medida.escala}, efectos ${medida.nivel}`);
  assert.ok(medida.fps >= FPS_SUELO, `se queda en ${medida.fps.toFixed(1)} fps, por debajo de ${FPS_SUELO}`);
  assert.ok(medida.escala >= 0.75, `la resolución cae a x${medida.escala}: se ve borroso`);

  // El modo ligero apaga cosas de verdad, con la carrera en marcha.
  const ligero = await page.evaluate(async () => {
    const { effectsFor } = await import('./js/perf.js');
    const g = window.__game;
    const contar = () => { let n = 0; g.scene.traverse((o) => { if (o.userData.effect && o.visible) n++; }); return n; };
    g.applyEffects(effectsFor('alto')); const antes = contar();
    g.applyEffects(effectsFor('bajo')); const despues = contar();
    return { antes, despues };
  });
  assert.ok(ligero.antes > 0 && ligero.despues < ligero.antes, `el modo ligero no apaga nada: ${ligero.antes} -> ${ligero.despues}`);
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('budget.mjs OK — peso y fluidez dentro de lo prometido');
