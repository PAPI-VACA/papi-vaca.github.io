// Mide los fps de verdad y decide con qué resolución y con qué efectos se
// dibuja. En iOS no hay forma fiable de saber si el móvil es de gama baja, así
// que no se pregunta: se mira cómo va y se baja lo que haga falta.

const LEVELS = ['bajo', 'medio', 'alto'];

export function effectsFor(level) {
  if (level === 'alto') return { shadows: true, neon: true, lamps: 1, particles: 1 };
  if (level === 'medio') return { shadows: false, neon: true, lamps: 0.6, particles: 0.6 };
  return { shadows: false, neon: false, lamps: 0.3, particles: 0.3 };
}

const round1 = (n) => Math.round(n * 10) / 10;

export function createPerfMonitor({ target = 60, floor = 30, maxScale = 1.5, minScale = 0.5, window: windowSize = 60, cooldown = 1000 } = {}) {
  const times = [];
  let sinceChange = 0;
  let slow = 0, steady = 0, patience = 5, raised = false;
  let levelIndex = LEVELS.indexOf('alto');

  const api = {
    scale: 1,
    level: 'alto',
    effects: effectsFor('alto'),
    fps: target,
    floor,
    frame,
  };

  function setLevel(index) {
    levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    api.level = LEVELS[levelIndex];
    api.effects = effectsFor(api.level);
  }

  function subir() {
    // Se recupera en el orden inverso: antes los efectos que la resolución.
    if (levelIndex < LEVELS.length - 1) setLevel(levelIndex + 1);
    else if (api.scale < maxScale) api.scale = round1(Math.min(maxScale, api.scale + 0.1));
  }

  function frame(dtMs) {
    // Un tirón suelto (volver de otra app) no es el ritmo del juego: fuera.
    const dt = Math.max(Number(dtMs) || 0, 1);
    if (dt > 120) { times.length = 0; sinceChange = 0; slow = 0; return api; }
    times.push(dt);
    if (times.length > windowSize) times.shift();

    let sum = 0;
    for (const t of times) sum += t;
    api.fps = 1000 / (sum / times.length);

    sinceChange += dt;
    if (times.length < 10 || sinceChange < cooldown) return api;
    sinceChange = 0;

    if (api.fps < target * 0.9) {
      steady = 0;
      if (raised) { patience *= 2; raised = false; }   // subir no salió bien
      // Primero la resolución, que es lo que más pesa; los efectos, después.
      // Un solo segundo malo no basta.
      if (++slow < 2) return api;
      if (api.scale > minScale) api.scale = round1(Math.max(minScale, api.scale - 0.1));
      else setLevel(levelIndex - 1);
    } else {
      slow = 0;
      if (api.fps > target * 1.1) subir();
      // En una pantalla de 60 Hz nunca se pasa de 60: con ir clavado basta.
      else if (api.fps >= target * 0.95 && ++steady >= patience) { steady = 0; raised = true; subir(); }
    }
    return api;
  }

  return api;
}
