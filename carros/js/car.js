// Física arcade del coche. Nada de motor de física: el coche es una posición,
// una orientación y una velocidad. El agarre se come la velocidad que va de
// lado; cuando deja de comérsela, el coche derrapa. Módulo puro, sin three.js.

export const DEFAULT_SPEC = {
  maxSpeed: 70,        // m/s de punta: 252 km/h
  accel: 13,           // m/s² con el gas a fondo, mientras agarra
  plena: 24,           // m/s hasta donde empuja con todo; de ahí en adelante, cada vez menos
  brakeForce: 24,      // m/s² frenando
  agarre: 30,          // m/s² de lado antes de irse de largo: cuanto más rápido, menos se dobla
  agarreDerrape: 46,   // derrapando se dobla más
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
  boostPower: 15,      // m/s² extra con turbo
  boostCap: 1.17,      // el turbo deja pasar del tope un 17 %
};

// Los tres niveles del derrape: cuánto hay que aguantar, y lo que da soltarlo.
export const NIVELES = [0.55, 1.2, 2.0];
const PREMIO_TURBO = [0, 0.55, 1.0, 1.6], PREMIO_NITRO = [0, 0.14, 0.28, 0.5];
export const driftLevel = (carga) => NIVELES.filter((n) => carga >= n).length;
const GASTO_NITRO = 0.34;     // por segundo: un depósito lleno dura 3 s

const SUBSTEP = 1 / 120;
const MAX_DT = 0.1;

export function createCar(spec = DEFAULT_SPEC) {
  return {
    x: 0, z: 0, heading: 0,
    vx: 0, vz: 0,
    speed: 0, forward: 0, lateral: 0,
    drifting: false, driftInput: false, driftCharge: 0,
    boost: 0, boostTime: 0,
    nitro: 0.25, nitroOn: false, soltado: 0,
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
  state.soltado = 0;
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
  // Las gomas mandan: lo que se puede doblar baja con la velocidad.
  const tope = topeLateral(spec, state.driftInput || handbrake) / Math.max(speed, 1) * h;
  turn = clamp(turn, -tope, tope);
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
  state.nitroOn = !!input.nitro && (state.nitro || 0) > 0 && brake === 0;
  if (state.nitroOn) state.nitro = Math.max(0, state.nitro - GASTO_NITRO * h);
  const boosting = state.boostTime > 0 || state.nitroOn;
  const cap = spec.maxSpeed * (boosting ? spec.boostCap : 1);
  if (throttle > 0 || state.nitroOn) forward += (empuje(spec, forward, cap) + (boosting ? spec.boostPower : 0)) * Math.max(throttle, state.nitroOn ? 1 : 0) * h;
  if (brake > 0) forward -= spec.brakeForce * brake * h;
  if (throttle === 0 && brake === 0) {
    const drop = (spec.coastDecel + spec.dragLinear * Math.abs(forward)) * h;
    forward -= Math.sign(forward) * Math.min(Math.abs(forward), drop);
  }
  // Al acabarse el turbo no se frena en seco: se baja hasta el tope poco a poco.
  forward = clamp(forward, -spec.reverseSpeed, Math.max(cap, Math.min(spec.maxSpeed * spec.boostCap, Math.hypot(state.vx, state.vz) - 9 * h)));

  // 4. El agarre se come lo que va de lado; mientras se aguanta el freno de
  //    mano, casi no, y por eso el coche sigue derrapando.
  const wantsDrift = handbrake && speed > spec.minDriftSpeed && (Math.abs(steer) > 0.3 || state.driftInput);
  const grip = wantsDrift ? spec.driftGrip : spec.gripRear;
  lateral *= Math.exp(-grip * h);

  // Derrapar no frena: el carro va de lado, pero casi con la misma prisa.
  if (wantsDrift && brake === 0) {
    const queda = Math.min(speed, cap) * (1 - 0.09 * h), lleva = Math.hypot(forward, lateral);
    if (lleva > 1 && lleva < queda) { forward *= queda / lleva; lateral *= queda / lleva; }
  }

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
    const nivel = driftLevel(state.driftCharge);
    state.boostTime = Math.max(state.boostTime, PREMIO_TURBO[nivel] * (spec.driftToBoost / 1.1));
    state.nitro = Math.min(1, (state.nitro || 0) + PREMIO_NITRO[nivel]);
    state.soltado = nivel;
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

// Cuánto empuja el motor a esta velocidad: todo abajo y casi nada en la punta.
export const empuje = (spec, v, cap = spec.maxSpeed) => spec.accel * Math.min(1, (spec.plena || 24) / Math.max(1, Math.abs(v))) * Math.max(0, 1 - (Math.max(0, v) / cap) ** 5) + 0.9;
// Cuánto aguantan las gomas de lado; con mejor agarre, más.
export const topeLateral = (spec, derrapa = false) => (derrapa ? spec.agarreDerrape || 46 : spec.agarre || 30) * Math.sqrt((spec.gripRear || 12) / 12);
// La caja: en qué marcha va y cuánto gira el motor, de 0 a 1.
const CAJA = [0, 0.17, 0.32, 0.48, 0.65, 0.82];
export function marcha(fraccion) { const f = Math.max(0, fraccion); let m = CAJA.length; while (m > 1 && f < CAJA[m - 1]) m--; const a = CAJA[m - 1], b = CAJA[m] ?? 1.02; return { marcha: m, rpm: Math.min(1.08, 0.34 + 0.66 * (f - a * 0.62) / (b - a * 0.62)) }; }

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
