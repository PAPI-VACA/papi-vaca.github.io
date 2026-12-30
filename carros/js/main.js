// Arranque del juego: escena, bucle y el estado que publican las pruebas.
import * as THREE from '../vendor/three.module.js';
import { createPerfMonitor } from './perf.js';
import { createCar, stepCar, DEFAULT_SPEC } from './car.js';
import { createInput } from './input.js';
import { buildCar, applyLook, CARS } from './carmesh.js';
import { BAHIA_NEON, pointAt, wallPush } from './track.js';
import { buildTrack } from './trackmesh.js';
import { chaseCamera } from './camera.js';
import { nearest } from './track.js';
import { createRace, updateRace } from './race.js';
import { drawHud } from './hud.js';

const canvas = document.getElementById('canvas');
const loadBox = document.getElementById('load');
const hud = document.getElementById('hud');
const hudCtx = hud.getContext('2d');

const perf = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setClearColor(0x07090d, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x07090d, 40, 220);

const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 400);
camera.position.set(0, 5.2, 11);
camera.lookAt(0, 1.2, -14);

// Suelo: asfalto mojado de noche, pintado, no reflejado.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x0c0f15, roughness: 0.9, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

// El circuito, construido a partir de la misma línea por la que se rueda.
const track = BAHIA_NEON;
const trackMesh = buildTrack(THREE, track, perf.effects);
scene.add(trackMesh);

// El coche del jugador, montado por piezas.
const chosen = CARS.relampago;
const playerMesh = buildCar(THREE, chosen.look);
scene.add(playerMesh);

// Luz de noche de ciudad: poca luz ambiente, una luz principal y dos de neón
// que recortan el coche por los lados. Sin sombras: es lo que más castiga.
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

function resize() {
  const { w, h } = window.stageSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.scale));
  renderer.setSize(w, h, false);
  {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    hud.width = Math.round(w * dpr); hud.height = Math.round(h * dpr);
    hud.style.width = w + 'px'; hud.style.height = h + 'px';
    hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('mm-placed', resize);
resize();

const SPEC = { ...DEFAULT_SPEC, ...chosen.spec };
const car = createCar(SPEC);
const salida = pointAt(track, 0);
car.x = salida.x; car.z = salida.z; car.heading = salida.heading;
const chase = chaseCamera(THREE);
let race = createRace(track, [{ id: 'yo', car, isPlayer: true }]);
const input = createInput(canvas, {});
input.attach();

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const game = {
  state: 'carrera',
  perf,
  car,
  input,
  playerMesh,
  applyLook: (look) => applyLook(THREE, playerMesh, look),
  cars: CARS,
  track,
  chase,
  trackPointAt: (along) => pointAt(track, along),
  nearest: (x, z) => nearest(track, x, z),
  get race() { return race; },
  restart: () => { race = createRace(track, [{ id: 'yo', car, isPlayer: true }]); const p = pointAt(track, 0); Object.assign(car, { x: p.x, z: p.z, heading: p.heading, vx: 0, vz: 0, speed: 0, driftCharge: 0, boostTime: 0, drifting: false, driftInput: false }); },
  frames: 0,
  timeScale: 1,
  debugInput: null,
  item: null,
  version: 1,
  THREE,
  scene,
  camera,
  renderer,
};
window.__game = game;

let last = performance.now();
let appliedScale = perf.scale;

function loop(now) {
  const dtMs = now - last;
  last = now;
  perf.frame(dtMs);
  if (perf.scale !== appliedScale) { appliedScale = perf.scale; resize(); }

  // El coche se mueve con lo que digan los dedos (o el teclado en el PC).
  const dt = Math.min(0.1, (dtMs / 1000) * game.timeScale);
  const raw = game.debugInput || input.read();
  // Durante la cuenta atrás el coche no se mueve, aunque se pise el gas.
  const read = race.locked ? { ...raw, throttle: 0, brake: 0, steer: 0, handbrake: false } : raw;
  stepCar(car, read, SPEC, dt);

  // Los muros no rebotan: devuelven el coche al borde y le quitan velocidad.
  updateRace(race, track, dt);

  const push = wallPush(track, car.x, car.z);
  if (push.hit) {
    car.x = push.x; car.z = push.z;
    car.vx *= 0.55; car.vz *= 0.55;
    game.lastHit = game.frames;
  }
  playerMesh.position.set(car.x, 0, car.z);
  playerMesh.rotation.y = car.heading;
  // Inclinación al derrapar y ruedas que giran: cuesta nada y se nota mucho.
  playerMesh.rotation.z = -clamp(car.lateral / 40, -0.12, 0.12);
  const parts = playerMesh.userData.parts;
  const spin = (car.forward / 0.44) * (dtMs / 1000);
  for (let i = 0; i < parts.wheels.length; i++) {
    const wheel = parts.wheels[i];
    wheel.userData.rim.rotation.x += spin;
    if (i >= 2) wheel.rotation.y = read.steer * 0.42;
  }

  // Cámara detrás y por encima, con retraso; la de verdad llega en la Tarea 5.
  // En modo foto la deja quieta quien esté haciendo las capturas.
  if (game.state !== 'foto') chase.update(camera, car, dt, SPEC.maxSpeed);

  // Marcador: vuelta, puesto, tiempo, nitro y los botones.
  const { w: sw, h: sh } = window.stageSize();
  const pressed = {};
  for (const p of input.pointers.values()) pressed[p.zone] = true;
  drawHud(hudCtx, { race, car, item: game.item, w: sw, h: sh, pressed, spec: SPEC });

  game.frames++;
  if (game.frames === 1) loadBox.style.display = 'none';

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
