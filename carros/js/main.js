// Arranque del juego: escena, parrilla, bucle y el estado que leen las pruebas.
import * as THREE from '../vendor/three.module.js';
import { createPerfMonitor } from './perf.js';
import { createCar, stepCar, DEFAULT_SPEC } from './car.js';
import { createInput } from './input.js';
import { buildCar, applyLook, CARS, PAINTS } from './carmesh.js';
import { BAHIA_NEON, pointAt, wallPush, nearest } from './track.js';
import { buildTrack } from './trackmesh.js';
import { chaseCamera } from './camera.js';
import { createRace, updateRace } from './race.js';
import { createDriver, driveAI, levelFor } from './ai.js';
import { drawHud } from './hud.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const GRID = 6;

const canvas = document.getElementById('canvas');
const loadBox = document.getElementById('load');
const hud = document.getElementById('hud');
const hudCtx = hud.getContext('2d');

const perf = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setClearColor(0x07090d, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x07090d, 45, 230);

const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 400);

// Suelo de la ciudad, bien oscuro: el asfalto del circuito va encima.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(600, 600),
  new THREE.MeshStandardMaterial({ color: 0x0c0f15, roughness: 0.9, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

const track = BAHIA_NEON;
scene.add(buildTrack(THREE, track, perf.effects));

// Luz de noche de ciudad: poca ambiente, una principal y dos neones que
// recortan los coches. Sin sombras: es lo que más castiga a un iPhone.
scene.add(new THREE.HemisphereLight(0x2b3760, 0x06080c, 1.25));
const key = new THREE.DirectionalLight(0xfff2e2, 1.9);
key.position.set(9, 16, 7);
scene.add(key);
const neonA = new THREE.DirectionalLight(0xff2e6b, 1.1);
neonA.position.set(-8, 4, -6);
scene.add(neonA);
const neonB = new THREE.DirectionalLight(0x24e0e0, 0.9);
neonB.position.set(7, 3, -8);
scene.add(neonB);

// La parrilla: cinco rivales y el jugador, que sale el último.
const RIVAL_LOOKS = [
  { base: 'vortice', paint: 'cian', wheels: 'turbina', spoiler: true, decal: 'rayos' },
  { base: 'relampago', paint: 'lima', wheels: 'radios', spoiler: true, decal: 'llamas' },
  { base: 'relampago', paint: 'violeta', wheels: 'calle', spoiler: false, decal: 'cuadros' },
  { base: 'vortice', paint: 'naranja', wheels: 'turbina', spoiler: true, decal: 'liso' },
  { base: 'relampago', paint: 'hueso', wheels: 'radios', spoiler: false, decal: 'rayos' },
];

function gridSpot(i) {
  // Escalonados detrás de la meta, como en una parrilla de verdad.
  const along = -6 - i * 7.5;
  const p = pointAt(track, along);
  const lat = (i % 2 ? 1 : -1) * 3.4;
  return { x: p.x + Math.cos(p.heading) * lat, z: p.z - Math.sin(p.heading) * lat, heading: p.heading };
}

function resetCar(car, spot) {
  Object.assign(car, {
    x: spot.x, z: spot.z, heading: spot.heading,
    vx: 0, vz: 0, speed: 0, forward: 0, lateral: 0,
    drifting: false, driftInput: false, driftCharge: 0, boost: 0, boostTime: 0,
  });
}

const racers = [];
for (let i = 0; i < GRID - 1; i++) {
  const look = RIVAL_LOOKS[i % RIVAL_LOOKS.length];
  const base = CARS[look.base];
  const spec = { ...DEFAULT_SPEC, ...base.spec };
  const car = createCar(spec);
  const mesh = buildCar(THREE, look);
  scene.add(mesh);
  racers.push({ id: 'rival' + (i + 1), isPlayer: false, car, spec, mesh, driver: createDriver(track, levelFor(0.45), { seed: i * 7 + 3 }) });
}

const chosen = CARS.relampago;
const playerSpec = { ...DEFAULT_SPEC, ...chosen.spec };
const car = createCar(playerSpec);
const playerMesh = buildCar(THREE, chosen.look);
scene.add(playerMesh);
const player = { id: 'yo', isPlayer: true, car, spec: playerSpec, mesh: playerMesh, driver: null };
racers.push(player);

for (const r of racers) r.driver && (r.driver.id = r.id);

const chase = chaseCamera(THREE);
const input = createInput(canvas, {});
input.attach();

let race;
function restart() {
  racers.forEach((r, i) => resetCar(r.car, gridSpot(i)));
  race = createRace(track, racers.map((r) => ({ id: r.id, car: r.car, isPlayer: r.isPlayer })));
}
restart();

function resize() {
  const { w, h } = window.stageSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.scale));
  renderer.setSize(w, h, false);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  hud.width = Math.round(w * dpr); hud.height = Math.round(h * dpr);
  hud.style.width = w + 'px'; hud.style.height = h + 'px';
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('mm-placed', resize);
resize();

const game = {
  state: 'carrera',
  perf, car, input, playerMesh, racers, track, chase, scene, camera, renderer, THREE,
  cars: CARS, paints: PAINTS,
  applyLook: (look) => applyLook(THREE, playerMesh, look),
  trackPointAt: (along) => pointAt(track, along),
  nearest: (x, z) => nearest(track, x, z),
  get race() { return race; },
  restart,
  frames: 0,
  timeScale: 1,
  debugInput: null,
  item: null,
  version: 1,
};
window.__game = game;

let last = performance.now();
let appliedScale = perf.scale;

function driveRacer(r, dt, read) {
  stepCar(r.car, read, r.spec, dt);
  // Los muros no rebotan: devuelven el coche al borde y le quitan velocidad.
  const push = wallPush(track, r.car.x, r.car.z);
  if (push.hit) {
    r.car.x = push.x; r.car.z = push.z;
    r.car.vx *= 0.55; r.car.vz *= 0.55;
    if (r.isPlayer) game.lastHit = game.frames;
  }
  const mesh = r.mesh;
  mesh.position.set(r.car.x, 0, r.car.z);
  mesh.rotation.y = r.car.heading;
  mesh.rotation.z = -clamp(r.car.lateral / 40, -0.12, 0.12);
  const parts = mesh.userData.parts;
  const spin = (r.car.forward / 0.46) * dt;
  for (let i = 0; i < parts.wheels.length; i++) {
    parts.wheels[i].userData.rim.rotation.x += spin;
    if (i >= 2) parts.wheels[i].rotation.y = read.steer * 0.42;
  }
}

function loop(now) {
  const dtMs = now - last;
  last = now;
  perf.frame(dtMs);
  if (perf.scale !== appliedScale) { appliedScale = perf.scale; resize(); }

  const dt = Math.min(0.1, (dtMs / 1000) * game.timeScale);
  const raw = game.debugInput || input.read();
  // Durante la cuenta atrás nadie se mueve, aunque se pise el gas.
  const quieto = { steer: 0, throttle: 0, brake: 0, handbrake: false, useItem: false };
  const read = race.locked ? { ...raw, ...quieto } : raw;

  for (const r of racers) {
    if (r.isPlayer) { driveRacer(r, dt, read); continue; }
    const ai = race.locked ? quieto : driveAI(r.driver, r.car, track, race, dt);
    driveRacer(r, dt, ai);
  }

  updateRace(race, track, dt);

  if (game.state !== 'foto') chase.update(camera, car, dt, playerSpec.maxSpeed);

  const { w: sw, h: sh } = window.stageSize();
  const pressed = {};
  for (const p of input.pointers.values()) pressed[p.zone] = true;
  drawHud(hudCtx, { race, car, item: game.item, w: sw, h: sh, pressed, spec: playerSpec });

  game.frames++;
  if (game.frames === 1) loadBox.style.display = 'none';

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
