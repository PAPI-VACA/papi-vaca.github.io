// Arranque del juego: escena, bucle y el estado que publican las pruebas.
import * as THREE from '../vendor/three.module.js';
import { createPerfMonitor } from './perf.js';
import { createCar, stepCar, DEFAULT_SPEC } from './car.js';
import { createInput } from './input.js';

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
  new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.75, metalness: 0.1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Coche de pega hasta que la Tarea 4 monte el de verdad.
const placeholder = new THREE.Mesh(
  new THREE.BoxGeometry(1.8, 0.9, 3.8),
  new THREE.MeshStandardMaterial({ color: 0xff2e6b, roughness: 0.4, metalness: 0.3 })
);
placeholder.position.y = 0.45;
scene.add(placeholder);

scene.add(new THREE.HemisphereLight(0x2a3550, 0x05070a, 1.1));
const key = new THREE.DirectionalLight(0xfff0e0, 1.0);
key.position.set(12, 22, 8);
scene.add(key);

function resize() {
  const { w, h } = window.stageSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.scale));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('mm-placed', resize);
resize();

const car = createCar(DEFAULT_SPEC);
const input = createInput(canvas, {});
input.attach();

const game = {
  state: 'carrera',
  perf,
  car,
  input,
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
  stepCar(car, input.read(), DEFAULT_SPEC, dtMs / 1000);
  placeholder.position.set(car.x, 0.45, car.z);
  placeholder.rotation.y = car.heading;

  // Cámara detrás y por encima, con retraso; la de verdad llega en la Tarea 5.
  const back = 11, up = 5.2;
  const tx = car.x - Math.sin(car.heading) * back;
  const tz = car.z - Math.cos(car.heading) * back;
  camera.position.x += (tx - camera.position.x) * Math.min(1, dtMs / 1000 * 6);
  camera.position.z += (tz - camera.position.z) * Math.min(1, dtMs / 1000 * 6);
  camera.position.y = up;
  camera.lookAt(car.x + Math.sin(car.heading) * 6, 1.2, car.z + Math.cos(car.heading) * 6);

  game.frames++;
  if (game.frames === 1) loadBox.style.display = 'none';

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
