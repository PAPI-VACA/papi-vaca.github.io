// Arranque del juego: escena, bucle y el estado que publican las pruebas.
import * as THREE from '../vendor/three.module.js';
import { createPerfMonitor } from './perf.js';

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

const game = {
  state: 'menu',
  perf,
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

  game.frames++;
  if (game.frames === 1) loadBox.style.display = 'none';

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
