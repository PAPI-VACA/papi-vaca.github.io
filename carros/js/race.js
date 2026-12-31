// La carrera: cuenta atrás, sectores, vueltas, puestos y final. Módulo puro:
// recibe los coches ya movidos por car.js y mira por dónde van.
import { nearest, trackLength } from './track.js';

const COUNTDOWN = 3;

export function createRace(track, racers, opts = {}) {
  const total = trackLength(track);
  return {
    time: 0,
    countdown: opts.countdown ?? COUNTDOWN,
    state: 'cuenta',
    locked: true,
    laps: opts.laps ?? track.laps,
    total,
    largo: track.largo,
    abierta: !!track.abierta,
    finishers: 0,
    racers: racers.map((r, i) => ({
      id: r.id,
      car: r.car,
      isPlayer: !!r.isPlayer,
      index: i,
      laps: 0,
      along: 0,
      lastAlong: 0,
      distance: 0,
      // El primer sector es la propia meta, y ahí se está ya al salir.
      sectors: track.sectors.map((_, i) => i === 0),
      lapStart: 0,
      lapTimes: [],
      bestLap: 0,
      finished: false,
      finishTime: 0,
      position: i + 1,
    })),
  };
}

export function updateRace(race, track, dt) {
  const events = [];
  if (race.state === 'final') return events;
  if (track.abierta) return deUnPuntoAOtro(race, track, dt, events);

  if (race.state === 'cuenta') {
    race.countdown -= dt;
    if (race.countdown > 0) return events;
    race.state = 'corriendo';
    race.locked = false;
    race.time = 0;
    for (const r of race.racers) {
      r.lastAlong = nearest(track, r.car.x, r.car.z).along;
      // Detrás de la meta se empieza en negativo, no casi una vuelta por delante.
      r.distance = r.lastAlong > race.total / 2 ? r.lastAlong - race.total : r.lastAlong;
      r.lapStart = 0;
    }
    events.push({ type: 'salida' });
    return events;
  }

  race.time += dt;
  const total = race.total;

  for (const r of race.racers) {
    if (r.finished) continue;
    const n = nearest(track, r.car.x, r.car.z);
    const prev = r.lastAlong;
    r.along = n.along;

    // Sectores: hay que pisarlos en orden para que la vuelta cuente.
    for (let s = 0; s < track.sectors.length; s++) {
      const mark = track.sectors[s] * total;
      if (crossedForward(prev, n.along, mark, total) && (s === 0 || r.sectors[s - 1])) r.sectors[s] = true;
    }

    // Meta: solo cuenta cruzándola hacia delante y con todos los sectores.
    if (crossedForward(prev, n.along, 0, total)) {
      if (r.sectors.every(Boolean)) {
        r.laps++;
        const lap = race.time - r.lapStart;
        r.lapTimes.push(lap);
        if (!r.bestLap || lap < r.bestLap) r.bestLap = lap;
        r.lapStart = race.time;
        r.sectors.fill(false);
        r.sectors[0] = true;
        events.push({ type: 'vuelta', id: r.id, lap: r.laps, time: lap });
        if (r.laps >= race.laps) {
          r.finished = true;
          r.finishTime = race.time;
          race.finishers++;
          events.push({ type: 'meta', id: r.id, position: race.finishers, time: race.time });
        }
      }
    }

    r.lastAlong = n.along;
    let paso = ((n.along - prev) % total + total) % total;
    if (paso > total / 2) paso -= total;       // marcha atrás
    r.distance += paso;
  }

  return cierra(race, events);
}

function cierra(race, events) {
  order(race);
  const player = race.racers.find((r) => r.isPlayer);
  if ((player && player.finished) || race.racers.every((r) => r.finished)) {
    race.state = 'final';
    race.locked = true;
    events.push({ type: 'final' });
  }
  return events;
}

// Sin vueltas: gana quien antes llega a la meta. Los tramos solo sirven para
// que nadie la cruce sin haber hecho el camino.
function deUnPuntoAOtro(race, track, dt, events) {
  if (race.state === 'cuenta') {
    race.countdown -= dt;
    if (race.countdown > 0) return events;
    race.state = 'corriendo'; race.locked = false; race.time = 0;
    events.push({ type: 'salida' });
  } else race.time += dt;
  for (const r of race.racers) {
    if (r.finished) continue;
    r.along = r.lastAlong = nearest(track, r.car.x, r.car.z).along;
    r.distance = r.along - track.salida;
    r.sectors.forEach((ok, i) => { if (!ok && r.sectors[i - 1] && r.distance > track.sectors[i] * track.largo && r.distance < (track.sectors[i] + 0.25) * track.largo) r.sectors[i] = true; });
    if (r.distance < track.largo || !r.sectors.every(Boolean)) continue;
    r.laps = 1; r.finished = true; r.finishTime = r.bestLap = race.time; r.lapTimes.push(race.time);
    race.finishers++;
    events.push({ type: 'vuelta', id: r.id, lap: 1, time: race.time }, { type: 'meta', id: r.id, position: race.finishers, time: race.time });
  }
  return cierra(race, events);
}

// ¿Ha cruzado la marca yendo hacia delante? Se mira el trozo recorrido, que en
// una vuelta cerrada puede dar la vuelta al contador.
function crossedForward(prev, now, mark, total) {
  const step = ((now - prev) % total + total) % total;
  if (step === 0 || step > total * 0.5) return false;  // parado o marcha atrás
  const d = ((mark - prev) % total + total) % total;
  return d > 0 && d <= step;
}

function order(race) {
  const sorted = [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
  sorted.forEach((r, i) => { r.position = i + 1; });
  return sorted;
}

export function standings(race) {
  return order(race).map((r) => ({ id: r.id, position: r.position, laps: r.laps, along: r.along, distance: r.distance, finished: r.finished, isPlayer: r.isPlayer }));
}
