// Capturas del coche con distintas pinturas, llantas, alerón y vinilo, para
// mirarlas con ojos humanos antes de montar el segundo coche.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const LOOKS = [
  ['rosa-calle',      { paint: 'rosa',    wheels: 'calle',   spoiler: false, decal: 'liso' }],
  ['cian-turbina',    { paint: 'cian',    wheels: 'turbina', spoiler: true,  decal: 'rayos' }],
  ['lima-radios',     { paint: 'lima',    wheels: 'radios',  spoiler: true,  decal: 'llamas' }],
  ['naranja-cuadros', { paint: 'naranja', wheels: 'turbina', spoiler: false, decal: 'cuadros' }],
];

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
  await page.waitForFunction(() => window.__game && window.__game.frames > 5, null, { timeout: 15000 });

  // Modo foto: el coche quieto y la cámara en tres cuartos, como se le mira.
  await page.evaluate(() => {
    const g = window.__game;
    g.state = 'foto';
    g.car.x = 0; g.car.z = 0; g.car.vx = 0; g.car.vz = 0; g.car.heading = 2.3;
    g.camera.position.set(3.9, 1.85, 4.6);
    g.camera.lookAt(0, 0.72, 0);
  });

  for (const [name, look] of LOOKS) {
    await page.evaluate((l) => window.__game.applyLook(l), look);
    await page.waitForTimeout(220);
    await page.screenshot({ path: `tmp/car-${name}.png` });
  }

  const aplicado = await page.evaluate(() => window.__game.playerMesh.userData.look);
  assert.equal(aplicado.paint, 'naranja');
  assert.equal(aplicado.wheels, 'turbina');
  assert.equal(aplicado.spoiler, false, 'el alerón debería poder quitarse');
  assert.equal(aplicado.decal, 'cuadros');
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('car-look.mjs OK — cuatro aspectos del coche, capturas en tmp/car-*.png');
