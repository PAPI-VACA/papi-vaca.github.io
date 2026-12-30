// Física arcade del coche. Nada de motor de física: el coche es una posición,
// una orientación y una velocidad. El agarre se come la velocidad que va de
// lado; cuando deja de comérsela, el coche derrapa. Módulo puro, sin three.js.

export const DEFAULT_SPEC = {
  maxSpeed: 52,        // m/s de punta
  accel: 16,           // m/s² con el gas a fondo
  brakeForce: 34,      // m/s² frenando
  reverseSpeed: 8,     // marcha atrás
  coastDecel: 6,       // m/s² al soltar el gas
  dragLinear: 0.08,    // y además, algo proporcional a la velocidad
  gripRear: 12,        // 1/s: lo rápido que se come el deslizamiento lateral
  driftGrip: 1.3,      // lo mismo, pero derrapando
  steerRate: 2.4,      // rad/s girando a fondo
  steerSpeedDrop: 0.35,// cuánto se cierra el giro a toda velocidad
  steerMinSpeed: 6,    // parado no se gira
  driftSteerBonus: 1.3,
  maxSlip: 0.8,        // rad: hasta dónde puede apuntar el morro fuera de la trayectoria
  slipTaper: 0.2,      // rad de margen en los que el giro se va cerrando
  driftEnter: 10,      // m/s de lado para que cuente como derrape
  driftExit: 4,
  minDriftSpeed: 8,
  driftMax: 2.2,       // s de carga máxima
  driftToBoost: 1.1,   // s de turbo por cada s de carga
  boostPower: 26,      // m/s² extra con turbo
  boostCap: 1.25,      // el turbo deja pasar del tope un 25 %
};

const SUBSTEP = 1 / 120;
const MAX_DT = 0.1;

export function createCar(spec = DEFAULT_SPEC) {
  return {
    x: 0, z: 0, heading: 0,
    vx: 0, vz: 0,
    speed: 0, forward: 0, lateral: 0,
    drifting: false, driftInput: false, driftCharge: 0,
    boost: 0, boostTime: 0,
    spec,
  };
}

export function stepCar(state, input, spec = state.spec || DEFAULT_SPEC, dt = SUBSTEP) {
  // Volver de otra app trae un dt enorme: se topa, o el coche cruza los muros
  // de un salto.
  const total = Math.min(Math.max(Number(dt) || 0, 0), MAX_DT);
  if (total <= 0) return state;
  const steps = Math.max(1, Math.ceil(total / SUBSTEP));
  const h = total / steps;
  for (let i = 0; i < steps; i++) sub(state, input, spec, h);
  return state;
}

function sub(state, input, spec, h) {
  const steer = clamp(input.steer || 0, -1, 1);
  const throttle = clamp(input.throttle || 0, 0, 1);
  const brake = clamp(input.brake || 0, 0, 1);
  const handbrake = !!input.handbrake;

  const speed = Math.hypot(state.vx, state.vz);

  // 1. Girar. Parado no se gira, y a toda velocidad se gira menos. El morro no
  //    puede apartarse de la trayectoria más de `maxSlip`: sin ese tope el
  //    coche gira sobre sí mismo como una peonza y se queda sin velocidad.
  const slow = Math.min(1, speed / spec.steerMinSpeed);
  const fast = 1 - spec.steerSpeedDrop * Math.min(1, speed / spec.maxSpeed);
  const bonus = state.drifting ? spec.driftSteerBonus : 1;
  // A la derecha del jugador es restar rumbo: la cámara mira hacia +z y su
  // derecha es -x.
  let turn = -steer * spec.steerRate * slow * fast * bonus * h;
  if (speed > 1) {
    const ax = Math.sin(state.heading), az = Math.cos(state.heading);
    const bx = Math.cos(state.heading), bz = -Math.sin(state.heading);
    const fwd0 = state.vx * ax + state.vz * az;
    const lat0 = state.vx * bx + state.vz * bz;
    const slip = Math.atan2(-lat0, Math.max(Math.abs(fwd0), 1e-3));
    const pushing = Math.sign(turn) === Math.sign(slip) || slip === 0;
    if (pushing) {
      const room = (spec.maxSlip - Math.abs(slip)) / spec.slipTaper;
      turn *= clamp(room, 0, 1);
    }
  }
  state.heading += turn;

  // 2. Partir la velocidad en lo que va hacia delante y lo que va de lado,
  //    con la orientación ya girada: ahí es donde nace el deslizamiento.
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  const rx = Math.cos(state.heading), rz = -Math.sin(state.heading);
  let forward = state.vx * fx + state.vz * fz;
  let lateral = state.vx * rx + state.vz * rz;

  // 3. Gas, freno y el frenado solo al soltar.
  const boosting = state.boostTime > 0;
  if (throttle > 0) forward += (spec.accel + (boosting ? spec.boostPower : 0)) * throttle * h;
  if (brake > 0) forward -= spec.brakeForce * brake * h;
  if (throttle === 0 && brake === 0) {
    const drop = (spec.coastDecel + spec.dragLinear * Math.abs(forward)) * h;
    forward -= Math.sign(forward) * Math.min(Math.abs(forward), drop);
  }
  const cap = spec.maxSpeed * (boosting ? spec.boostCap : 1);
  forward = clamp(forward, -spec.reverseSpeed, cap);

  // 4. El agarre se come lo que va de lado; mientras se aguanta el freno de
  //    mano, casi no, y por eso el coche sigue derrapando.
  const wantsDrift = handbrake && speed > spec.minDriftSpeed && Math.abs(steer) > 0.3;
  const grip = wantsDrift ? spec.driftGrip : spec.gripRear;
  lateral *= Math.exp(-grip * h);

  // 5. ¿Derrapa? Entra con el freno de mano o con bastante deslizamiento, y
  //    sale cuando el coche vuelve a ir derecho.
  const slide = Math.abs(lateral);
  if (!state.drifting && (wantsDrift || slide > spec.driftEnter) && speed > spec.minDriftSpeed) state.drifting = true;
  else if (state.drifting && !wantsDrift && slide < spec.driftExit) state.drifting = false;

  // 6. Derrapar carga el nitro. Soltar el freno de mano lo suelta en el acto,
  //    aunque el coche siga cruzado: es lo que se espera al salir de la curva.
  const releasing = state.driftInput && !wantsDrift;
  state.driftInput = wantsDrift;
  if (state.drifting) state.driftCharge = Math.min(spec.driftMax, state.driftCharge + h);
  if ((releasing || !state.drifting) && state.driftCharge > 0) {
    state.boostTime = Math.min(spec.driftMax * spec.driftToBoost, state.boostTime + state.driftCharge * spec.driftToBoost);
    state.driftCharge = 0;
  }
  state.boostTime = Math.max(0, state.boostTime - h);
  state.boost = state.boostTime > 0 ? spec.boostPower : 0;

  // 7. Recomponer y mover.
  state.vx = forward * fx + lateral * rx;
  state.vz = forward * fz + lateral * rz;
  state.x += state.vx * h;
  state.z += state.vz * h;
  state.forward = forward;
  state.lateral = lateral;
  state.speed = Math.hypot(state.vx, state.vz);
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
