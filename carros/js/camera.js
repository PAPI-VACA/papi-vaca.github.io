// Cámara baja y pegada al carro, como en las carreras callejeras: mira por delante del
// coche, girando con retraso y abriéndose con la velocidad. Nada de cámara
// pegada al parachoques: hay que ver la curva entera y a los rivales.
export function chaseCamera(THREE, opts = {}) {
  const back = opts.back ?? 5.9;
  const up = opts.up ?? 1.95;
  const ahead = opts.ahead ?? 9;
  const lag = opts.lag ?? 6.5;
  const baseFov = opts.fov ?? 57;
  const fovGain = opts.fovGain ?? 15;
  const look = new THREE.Vector3();
  let started = false, t = 0, rumbo = 0, lejos = back, golpe = 0, empuje = 0;

  function update(camera, car, dt, maxSpeed = 52) {
    const fast = Math.min(1, Math.abs(car.speed) / maxSpeed);
    // La cámara va amarrada al carro: lo que llega tarde es el giro, no la
    // distancia (a 250 km/h se quedaría a media cuadra). Con nitro se estira.
    const k = started ? 1 - Math.exp(-dt * lag) : 1;
    let d = car.heading - rumbo; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    rumbo += d * k; lejos += (back + fast * 0.5 + empuje * 0.075 - lejos) * (started ? 1 - Math.exp(-dt * 4) : 1); started = true;
    camera.position.set(car.x - Math.sin(rumbo) * lejos, up - fast * 0.35, car.z - Math.cos(rumbo) * lejos);
    look.set(car.x + Math.sin(car.heading) * ahead, 0.95, car.z + Math.cos(car.heading) * ahead);
    // Con el turbo se abre más; con un golpe, tiembla un momento.
    empuje += ((car.nitroOn ? 13 : car.boostTime > 0 ? 8 : 0) - empuje) * Math.min(1, dt * 5);
    // A fondo, la calle se siente en la cámara.
    const tiembla = fast ** 3 * 0.022; t += dt; camera.position.y += (Math.sin(t * 71) + Math.sin(t * 47)) * tiembla * 0.5; camera.position.x += Math.sin(t * 59) * tiembla * 0.5;
    if (golpe > 0.01) {
      camera.position.x += (Math.random() - 0.5) * golpe; camera.position.y += (Math.random() - 0.5) * golpe * 0.7;
      golpe *= Math.exp(-dt * 9);
    }
    camera.lookAt(look);
    const fov = baseFov + fast * fovGain + empuje;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  return { update, sacudir: (f) => { golpe = Math.max(golpe, Math.min(0.9, f)); }, reset: () => { started = false; golpe = 0; empuje = 0; } };
}
