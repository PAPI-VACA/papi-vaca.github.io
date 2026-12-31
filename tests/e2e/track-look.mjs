// Mira el circuito desde tres sitios y comprueba que se puede dar una vuelta
// entera a gas fijo sin acabar fuera de la pista.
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

  // Capturas desde la salida, desde la horquilla y desde el atajo.
  const sitios = [['salida', 0], ['horquilla', 0.42], ['atajo', 0.33], ['sur', 0.72]];
  for (const [name, frac] of sitios) {
    await page.evaluate((f) => {
      const g = window.__game;
      g.state = 'foto';
      const total = g.track.total;
      const p = g.trackPointAt(total * f);
      g.car.x = p.x; g.car.z = p.z; g.car.heading = p.heading; g.car.vx = 0; g.car.vz = 0; g.car.speed = 0;
      g.playerMesh.position.set(p.x, 0, p.z);
      g.playerMesh.rotation.y = p.heading;
      g.chase.reset();
      g.chase.update(g.camera, g.car, 1, 52);
    }, frac);
    await page.waitForTimeout(260);
    await page.screenshot({ path: `tmp/track-${name}.png` });
    // Delante del coche, a los dos lados, lo primero que se ve en el suelo tiene
    // que ser asfalto (o pintura encima), no la tierra de debajo.
    const verdes = await page.evaluate(() => {
      const g = window.__game, T = g.THREE, ray = new T.Raycaster(); ray.layers.enableAll(); ray.camera = g.camera;
      g.scene.updateMatrixWorld(true);
      return [[-0.28, -0.72], [0.24, -0.72], [-0.2, -0.52], [0.2, -0.52]].filter(([x, y]) => {
        ray.setFromCamera(new T.Vector2(x, y), g.camera);
        const h = ray.intersectObjects(g.scene.children, true).find((q) => q.object.isMesh && q.point.y < 0.2 && !q.object.userData.luz);
        return !h || h.point.y < 0;
      }).length;
    });
    assert.equal(verdes, 0, `en ${name} el suelo tapa la pista en ${verdes} puntos`);
  }

  // La meta cruza la pista de lado a lado, el atajo tiene asfalto por donde se
  // rueda y ninguna barrera le tapa las bocas.
  const pintado = await page.evaluate(async () => {
    const g = window.__game, T = g.THREE;
    const { inShortcut } = await import('./js/track.js');
    g.scene.updateMatrixWorld(true);
    const ray = new T.Raycaster(); ray.camera = g.camera; ray.layers.enableAll();
    const hay = (x, z, y) => { ray.set(new T.Vector3(x, 40, z), new T.Vector3(0, -1, 0)); return ray.intersectObjects(g.scene.children, true).some((h) => Math.abs(h.point.y - y) < 0.004); };
    const p = g.trackPointAt(0);
    const meta = [-6, -3, 0, 3, 6].filter((l) => !hay(p.x + Math.cos(p.heading) * l, p.z - Math.sin(p.heading) * l, 0.06));
    const s = g.track.shortcuts[0];
    const atajo = [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => !hay(s.a.x + (s.b.x - s.a.x) * t, s.a.z + (s.b.z - s.a.z) * t, 0.025));
    let tapado = 0;
    g.scene.traverse((o) => {
      if (!o.userData.barrier) return;
      const pos = o.geometry.attributes.position, idx = o.geometry.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        let x = 0, z = 0;
        for (let k = 0; k < 3; k++) { x += pos.getX(idx[i + k]) / 3; z += pos.getZ(idx[i + k]) / 3; }
        if (inShortcut(g.track, x, z)) tapado++;
      }
    });
    return { meta, atajo, tapado, barreras: g.scene.children.length };
  });
  assert.deepEqual(pintado.meta, [], `la meta no llega a ${pintado.meta} m del centro`);
  assert.deepEqual(pintado.atajo, [], `el atajo no tiene asfalto en ${pintado.atajo}`);
  assert.equal(pintado.tapado, 0, `${pintado.tapado} trozos de barrera dentro del atajo`);

  // Una vuelta a gas fijo con el volante quieto: el coche puede rozar los
  // muros, pero nunca debe quedarse fuera de la pista.
  const vuelta = await page.evaluate(async () => {
    const g = window.__game;
    const { stepCar } = await import('./js/car.js');
    const { onTrack, wallPush, nearest } = await import('./js/track.js');
    const car = { ...g.car };
    const p = g.trackPointAt(0);
    Object.assign(car, { x: p.x, z: p.z, heading: p.heading, vx: 0, vz: 0, speed: 0, driftCharge: 0, boostTime: 0, drifting: false, driftInput: false });
    let fuera = 0, golpes = 0, antes = 0, vueltas = 0;
    for (let i = 0; i < 60 * 180; i++) {
      // Piloto tonto: mira unos metros por delante y corrige hacia el centro.
      const n = nearest(g.track, car.x, car.z);
      const objetivo = g.trackPointAt(n.along + 14);
      let giro = Math.atan2(objetivo.x - car.x, objetivo.z - car.z) - car.heading;
      while (giro > Math.PI) giro -= Math.PI * 2;
      while (giro < -Math.PI) giro += Math.PI * 2;
      stepCar(car, { steer: Math.max(-1, Math.min(1, -giro * 2.4)), throttle: 0.72, brake: 0, handbrake: false }, car.spec, 1 / 60);
      const push = wallPush(g.track, car.x, car.z);
      if (push.hit) { golpes++; car.x = push.x; car.z = push.z; car.vx *= 0.55; car.vz *= 0.55; }
      if (!onTrack(g.track, car.x, car.z)) fuera++;
      const ahora = nearest(g.track, car.x, car.z).along;
      if (antes > g.track.total * 0.8 && ahora < g.track.total * 0.2) vueltas++;
      antes = ahora;
    }
    return { fuera, golpes, vueltas };
  });
  assert.equal(vuelta.fuera, 0, `acabó fuera de la pista ${vuelta.fuera} veces`);
  assert.ok(vuelta.vueltas >= 1, `no completó ni una vuelta en 3 min (${vuelta.vueltas})`);
  assert.deepEqual(problems, [], 'la consola se quejó');
  console.log(`vuelta completa: ${vuelta.vueltas} vueltas, ${vuelta.golpes} roces de muro`);
} catch (e) { failure = e; }

await browser.close();
await server.close();
if (failure) { console.error('FALLO:', failure.message); if (problems.length) console.error('consola:', problems.slice(0, 5)); process.exit(1); }
console.log('track-look.mjs OK — capturas en tmp/track-*.png');
