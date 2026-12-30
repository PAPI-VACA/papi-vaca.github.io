import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../carros/vendor/three.module.js';
import { createCar, stepCar, DEFAULT_SPEC } from '../carros/js/car.js';
import { chaseCamera } from '../carros/js/camera.js';

test('volante a la derecha: el coche se va a la derecha de la pantalla', () => {
  const car = createCar(DEFAULT_SPEC);
  const step = (steer, s) => { for (let t = 0; t < s; t += 1 / 60) stepCar(car, { steer, throttle: 1, brake: 0, handbrake: false }, DEFAULT_SPEC, 1 / 60); };
  step(0, 2);
  const camera = new THREE.PerspectiveCamera(62, 2, 0.3, 1000);
  chaseCamera(THREE).update(camera, car, 1, DEFAULT_SPEC.maxSpeed);
  camera.updateMatrixWorld();
  step(1, 0.6);
  const enPantalla = new THREE.Vector3(car.x, 0, car.z).project(camera);
  assert.ok(enPantalla.x > 0.02, `el coche se fue a la izquierda (x=${enPantalla.x.toFixed(2)})`);
});
