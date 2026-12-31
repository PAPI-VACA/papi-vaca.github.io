// Capturas del coche con distintas pinturas, llantas, alerón y vinilo, para
// mirarlas con ojos humanos antes de montar el segundo coche.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { startServer } from './serve.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const LOOKS = [
  ['verde-rayas', { paint: 'verde', wheels: 'calle', spoiler: 'alto', vinyl: 'rayas' }],
  ['cian-doble', { paint: 'cian', hood: 'negro', wheels: 'turbina', spoiler: 'doble', vinyl: 'rayos', vinylColor: 'blanco', kit: 'calle', scoop: 'capo' }],
  ['lima-gt', { paint: 'lima', finish: 'perla', wheels: 'malla', rim: 'oro', spoiler: 'gt', vinyl: 'tribal', vinylColor: 'negro', kit: 'ancho', scoop: 'dos', hood: 'igual' }],
  ['mate-flores', { paint: 'negro', finish: 'mate', roof: 'rosa', wheels: 'aspa', spoiler: 'cola', vinyl: 'hortensias', vinylColor: 'rosa', vinyl2: 'numero', vinyl2Color: 'blanco', kit: 'serie', scoop: 'ninguna' }],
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

  // Modo foto: el coche apartado del circuito y la cámara en tres cuartos.
  await page.evaluate(() => {
    const g = window.__game;
    g.act('pista', 'centro'); g.ambiente.poner('tarde');
    g.state = 'foto';
    g.playerMesh.position.set(-150, 0, -150);
    g.playerMesh.rotation.set(0, 0.75, 0);
    g.camera.fov = 38; g.camera.updateProjectionMatrix();
    g.camera.position.set(-150 + 0.2, 2.5, -150 + 8.2);
    g.camera.lookAt(-150, 0.7, -150);
    document.getElementById('hud').style.display = 'none'; document.getElementById('ui').style.display = 'none';
  });

  for (const [name, look] of LOOKS) {
    await page.evaluate((l) => window.__game.applyLook(l), look);
    await page.waitForTimeout(220);
    await page.screenshot({ path: `tmp/car-${name}.png` });
  }

  const aplicado = await page.evaluate(() => window.__game.playerMesh.userData.look);
  assert.deepEqual([aplicado.paint, aplicado.wheels, aplicado.spoiler, aplicado.vinyl], ['negro', 'aspa', 'cola', 'hortensias']);
  assert.deepEqual(problems, [], 'la consola se quejó');
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('car-look.mjs OK — cuatro aspectos del coche, capturas en tmp/car-*.png');
