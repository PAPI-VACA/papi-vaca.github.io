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
import { rollItem, useItem, tickEffects, hasShield } from './items.js';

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

// Cajas de objetos: giran, desaparecen al cogerlas y vuelven a los pocos
// segundos. Están donde dice el circuito.
const boxGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const boxMat = new THREE.MeshStandardMaterial({ color: 0x24e0e0, emissive: 0x0a3a3a, metalness: 0.4, roughness: 0.3 });
const boxes = track.itemSpots.map((spot) => {
  const mesh = new THREE.Mesh(boxGeo, boxMat);
  mesh.position.set(spot.x, 1.1, spot.z);
  scene.add(mesh);
  return { x: spot.x, z: spot.z, mesh, back: 0 };
});

const effects = [];
const effectMeshes = new Map();
const shieldGeo = new THREE.SphereGeometry(2.4, 12, 8);
const shieldMat = new THREE.MeshBasicMaterial({ color: 0x24e0e0, wireframe: true, transparent: true, opacity: 0.55 });
const missileGeo = new THREE.ConeGeometry(0.35, 1.4, 8);
const missileMat = new THREE.MeshBasicMaterial({ color: 0xff2e6b });
const oilGeo = new THREE.CircleGeometry(2.6, 16);
const oilMat = new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.85 });

const chase = chaseCamera(THREE);
const input = createInput(canvas, {});
input.attach();

let race;
const carsById = {};
for (const r of racers) carsById[r.id] = r.car;

function restart() {
  racers.forEach((r, i) => { resetCar(r.car, gridSpot(i)); r.item = null; r.itemWait = 0; });
  effects.length = 0;
  for (const [, mesh] of effectMeshes) scene.remove(mesh);
  effectMeshes.clear();
  for (const b of boxes) { b.back = 0; b.mesh.visible = true; }
  game.item = null;
  race = createRace(track, racers.map((r) => ({ id: r.id, car: r.car, isPlayer: r.isPlayer })));
}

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
  effects,
  boxes,
  version: 1,
};
window.__game = game;
restart();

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

// Cada efecto con pinta propia: misil, mancha de aceite y escudo.
function syncEffects() {
  for (const e of effects) {
    let mesh = effectMeshes.get(e);
    if (!mesh) {
      if (e.kind === 'misil') mesh = new THREE.Mesh(missileGeo, missileMat);
      else if (e.kind === 'aceite') { mesh = new THREE.Mesh(oilGeo, oilMat); mesh.rotation.x = -Math.PI / 2; }
      else if (e.kind === 'escudo') mesh = new THREE.Mesh(shieldGeo, shieldMat);
      else continue;
      scene.add(mesh);
      effectMeshes.set(e, mesh);
    }
    if (e.kind === 'misil') { mesh.position.set(e.x, 0.8, e.z); mesh.rotation.z = game.frames * 0.4; }
    else if (e.kind === 'aceite') mesh.position.set(e.x, 0.06, e.z);
    else if (e.kind === 'escudo') { const c = carsById[e.on]; if (c) mesh.position.set(c.x, 1, c.z); }
  }
  for (const [e, mesh] of effectMeshes) {
    if (!effects.includes(e)) { scene.remove(mesh); effectMeshes.delete(e); }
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

  // Cajas: cogerlas y que vuelvan solas.
  for (const b of boxes) {
    if (b.back > 0) {
      b.back -= dt;
      if (b.back <= 0) b.mesh.visible = true;
      continue;
    }
    b.mesh.rotation.y += dt * 2.2;
    b.mesh.position.y = 1.1 + Math.sin(game.frames * 0.05) * 0.12;
    for (const r of racers) {
      if (r.item) continue;
      if (Math.hypot(r.car.x - b.x, r.car.z - b.z) > 2.6) continue;
      const puesto = race.racers.find((x) => x.id === r.id);
      r.item = rollItem(puesto ? puesto.position : racers.length, racers.length, Math.random);
      if (r.isPlayer) game.item = r.item;
      b.back = 5; b.mesh.visible = false;
      break;
    }
  }

  // Usar el objeto: el jugador con su botón, los rivales cuando les apetece.
  for (const r of racers) {
    if (!r.item || race.locked) continue;
    const quiere = r.isPlayer ? read.useItem : (r.itemWait -= dt) <= 0;
    if (!quiere) continue;
    effects.push(...useItem(r.item, r.id, race, carsById, track));
    r.item = null;
    r.itemWait = 1.2 + Math.random() * 2.5;
    if (r.isPlayer) game.item = null;
  }

  tickEffects(effects, carsById, dt, { race, track });
  syncEffects();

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
