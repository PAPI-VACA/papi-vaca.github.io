// Conduce con los dedos en un iPhone emulado: el gas mueve el coche y el
// volante lo gira, con los dos pulgares a la vez.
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

let failure = null;
try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.frames > 2, null, { timeout: 20000 });
  await page.evaluate(() => { const g = window.__game; g.act('gas', 'manual'); g.act('giro', 'arrastrar'); g.act('ayuda', 'no'); g.act('menu'); });
  await correr(page);
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });
  // La carrera empieza con cuenta atrás y el coche no se mueve hasta el '¡YA!'.
  await page.waitForFunction(() => window.__game.race.state === 'corriendo', null, { timeout: 15000 });
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  // Las medidas salen de la propia página: cada iPhone emulado trae la suya.
  const { w, h } = await page.evaluate(() => window.stageSize());
  const GAS = { x: Math.round(w * 0.92), y: Math.round(h * 0.80), id: 1 };
  const WHEEL = { x: Math.round(w * 0.20), y: Math.round(h * 0.75), id: 2 };
  const WHEEL_RIGHT = { ...WHEEL, x: Math.round(w * 0.35) };

  await touch('touchStart', [GAS]);
  await page.waitForTimeout(1200);
  const movido = await page.evaluate(() => ({ speed: window.__game.car.speed, heading: window.__game.car.heading }));
  assert.ok(movido.speed > 5, `el gas no movió el coche: ${movido.speed} m/s`);

  // Segundo pulgar en el volante, sin soltar el gas.
  await touch('touchStart', [GAS, WHEEL]);
  await touch('touchMove', [GAS, WHEEL_RIGHT]);
  await page.waitForTimeout(900);
  const girado = await page.evaluate(() => {
    const read = window.__game.input.read();
    return { heading: window.__game.car.heading, steer: read.steer, throttle: read.throttle };
  });
  // Lo que se comprueba es el control, no la velocidad: con el segundo dedo
  // puesto el coche puede estar rozando un muro y eso no es cosa del gas.
  assert.equal(girado.throttle, 1, 'el gas se soltó al poner el segundo dedo');
  assert.ok(Math.abs(girado.steer) > 0.2, `el volante no llegó al juego: ${girado.steer}`);
  assert.ok(Math.abs(girado.heading - movido.heading) > 0.2, `el volante no giró el coche: ${girado.heading - movido.heading}`);
  await page.screenshot({ path: 'tmp/touch.png' });

  // Levantar los dedos deja el coche sin gas.
  await touch('touchEnd', [GAS, WHEEL_RIGHT]);
  await page.waitForTimeout(100);
  const suelto = await page.evaluate(() => window.__game.input.read());
  assert.equal(suelto.throttle, 0, 'el gas se quedó pegado tras levantar el dedo');

  // Con el móvil en vertical la página va girada: el botón del gas sigue bajo
  // el pulgar aunque el dedo toque en otras coordenadas.  [Review Focus 3]
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const girada = await page.evaluate(() => {
    const { w, h } = window.stageSize();
    const sx = w * 0.92, sy = h * 0.80;           // el gas, en coordenadas del juego
    return { turned: window.turned(), clientX: innerWidth - sy, clientY: sx };
  });
  assert.equal(girada.turned, true, 'debería estar girada');
  await touch('touchStart', [{ x: Math.round(girada.clientX), y: Math.round(girada.clientY), id: 5 }]);
  await page.waitForTimeout(200);
  const enVertical = await page.evaluate(() => window.__game.input.read());
  assert.equal(enVertical.throttle, 1, 'el gas no está donde el pulgar con el móvil girado');
  await touch('touchEnd', [{ x: Math.round(girada.clientX), y: Math.round(girada.clientY), id: 5 }]);
  await page.screenshot({ path: 'tmp/touch-vertical.png' });

  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('touch.mjs OK — dos pulgares a la vez, gas y volante');
