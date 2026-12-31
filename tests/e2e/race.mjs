// Una carrera entera: cuenta atrás, tres vueltas con un piloto automático de
// pruebas, y el marcador al final.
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
  await correr(page);
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });

  // Durante la cuenta atrás el coche no se mueve ni pisando el gas.
  await page.evaluate(() => {
    window.__game.restart();
    window.__game.debugInput = { steer: 0, throttle: 1, brake: 0, handbrake: false, useItem: false };
  });
  await page.waitForTimeout(900);
  const enCuenta = await page.evaluate(() => ({ state: window.__game.race.state, speed: window.__game.car.speed }));
  assert.equal(enCuenta.state, 'cuenta');
  assert.ok(enCuenta.speed < 0.01, `se movió en la cuenta atrás: ${enCuenta.speed}`);
  await page.screenshot({ path: 'tmp/race-cuenta.png' });

  // Piloto automático de pruebas, con el tiempo acelerado.
  await page.evaluate(() => {
    const g = window.__game;
    g.timeScale = 5;
    const tick = () => {
      const n = g.nearest(g.car.x, g.car.z);
      const objetivo = g.trackPointAt(n.along + 16);
      let giro = Math.atan2(objetivo.x - g.car.x, objetivo.z - g.car.z) - g.car.heading;
      while (giro > Math.PI) giro -= Math.PI * 2;
      while (giro < -Math.PI) giro += Math.PI * 2;
      g.debugInput = { steer: Math.max(-1, Math.min(1, -giro * 2.4)), throttle: 0.75, brake: 0, handbrake: false, useItem: false };
      if (g.race.state !== 'final') requestAnimationFrame(tick);
    };
    tick();
  });

  await page.waitForFunction(() => window.__game.race.racers.find((r) => r.isPlayer).laps >= 1, null, { timeout: 90000 });
  await page.screenshot({ path: 'tmp/race-vuelta.png' });
  await page.waitForFunction(() => window.__game.race.state === 'final', null, { timeout: 180000 });

  const final = await page.evaluate(() => {
    const r = window.__game.race;
    const yo = r.racers.find((x) => x.isPlayer);
    return { state: r.state, laps: yo.laps, best: yo.bestLap, tiempos: yo.lapTimes.length, puesto: yo.position, corredores: r.racers.length };
  });
  assert.equal(final.state, 'final');
  assert.equal(final.laps, 3);
  assert.equal(final.tiempos, 3);
  assert.ok(final.best > 0, 'no guardó la vuelta rápida');
  // El puesto depende de cómo le vaya al piloto de pruebas contra los rivales:
  // lo que se comprueba es que haya carrera y que el puesto sea de los seis.
  assert.equal(final.corredores, 6);
  assert.ok(final.puesto >= 1 && final.puesto <= 6, `puesto raro: ${final.puesto}`);
  await page.screenshot({ path: 'tmp/race-final.png' });
  assert.deepEqual(problems, [], 'la consola se quejó');
  console.log(`carrera completa: 3 vueltas, mejor ${final.best.toFixed(2)} s`);
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('race.mjs OK — cuenta atrás, tres vueltas y marcador');
