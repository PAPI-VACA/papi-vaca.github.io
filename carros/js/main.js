// Arranque del juego: escena, bucle y el estado que publican las pruebas.
import * as THREE from '../vendor/three.module.js';
import { createPerfMonitor } from './perf.js';
import { createCar, stepCar, DEFAULT_SPEC } from './car.js';
import { createInput } from './input.js';
import { buildCar, applyLook, CARS } from './carmesh.js';

const canvas = document.getElementById('canvas');
const loadBox = document.getElementById('load');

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
  new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.62, metalness: 0.15 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// El coche del jugador, montado por piezas.
const chosen = CARS.relampago;
const playerMesh = buildCar(THREE, chosen.look);
scene.add(playerMesh);

// Luz de noche de ciudad: poca luz ambiente, una luz principal y dos de neón
// que recortan el coche por los lados. Sin sombras: es lo que más castiga.
scene.add(new THREE.HemisphereLight(0x33406b, 0x0a0d12, 1.5));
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
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('mm-placed', resize);
resize();

const SPEC = { ...DEFAULT_SPEC, ...chosen.spec };
const car = createCar(SPEC);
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
  frames: 0,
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
  const read = input.read();
  stepCar(car, read, SPEC, dtMs / 1000);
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
  if (game.state !== 'foto') updateCamera(dtMs);

  game.frames++;
  if (game.frames === 1) loadBox.style.display = 'none';

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

function updateCamera(dtMs) {
  const back = 11, up = 5.2;
  const tx = car.x - Math.sin(car.heading) * back;
  const tz = car.z - Math.cos(car.heading) * back;
  camera.position.x += (tx - camera.position.x) * Math.min(1, dtMs / 1000 * 6);
  camera.position.z += (tz - camera.position.z) * Math.min(1, dtMs / 1000 * 6);
  camera.position.y = up;
  camera.lookAt(car.x + Math.sin(car.heading) * 6, 1.2, car.z + Math.cos(car.heading) * 6);
}
requestAnimationFrame(loop);
