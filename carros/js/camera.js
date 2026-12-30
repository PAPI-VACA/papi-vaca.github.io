// Cámara de Mario Kart: detrás y por encima, mirando un poco por delante del
// coche, llegando con retraso y abriéndose con la velocidad. Nada de cámara
// pegada al parachoques: hay que ver la curva entera y a los rivales.
export function chaseCamera(THREE, opts = {}) {
  const back = opts.back ?? 8.4;
  const up = opts.up ?? 4.3;
  const ahead = opts.ahead ?? 8;
  const lag = opts.lag ?? 5.5;
  const baseFov = opts.fov ?? 62;
  const fovGain = opts.fovGain ?? 9;
  const look = new THREE.Vector3();
  let started = false;

  function update(camera, car, dt, maxSpeed = 52) {
    const fast = Math.min(1, Math.abs(car.speed) / maxSpeed);
    const dist = back + fast * 2.2;
    const tx = car.x - Math.sin(car.heading) * dist;
    const tz = car.z - Math.cos(car.heading) * dist;
    const ty = up + fast * 0.5;
    const k = started ? Math.min(1, dt * lag) : 1;
    started = true;
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (tz - camera.position.z) * k;
    look.set(car.x + Math.sin(car.heading) * ahead, 1.1, car.z + Math.cos(car.heading) * ahead);
    camera.lookAt(look);
    const fov = baseFov + fast * fovGain;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  return { update, reset: () => { started = false; } };
}
