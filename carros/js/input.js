// Controles. Cada dedo manda en un control y solo en ese, apuntado por su
// identificador: así dos pulgares a la vez no se pisan, y un dedo que se
// levanta lejos del botón (o que el sistema cancela) suelta lo que tenía.

// Los mismos rectángulos que dibuja el marcador: un solo sitio donde están
// los botones, para que lo que se ve y lo que se toca no se separen nunca.
export function zoneRects(w, h) {
  return {
    gas:   { x: w * 0.80, y: h * 0.50, w: w * 0.20, h: h * 0.50, label: 'GAS' },
    brake: { x: w * 0.62, y: h * 0.62, w: w * 0.18, h: h * 0.38, label: 'FRENO' },
    drift: { x: w * 0.62, y: h * 0.28, w: w * 0.18, h: h * 0.34, label: 'DERRAPE' },
    item:  { x: w * 0.84, y: h * 0.04, w: w * 0.16, h: h * 0.20, label: 'OBJETO' },
    wheel: { x: 0,        y: h * 0.35, w: w * 0.50, h: h * 0.65, label: 'VOLANTE' },
  };
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const WHEEL_TRAVEL = 0.12; // fracción del ancho para ir de recto a tope
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function zoneAt(x, y, w, h) {
  const rects = zoneRects(w, h);
  for (const name of ['gas', 'item', 'drift', 'brake', 'wheel']) {
    if (inside(rects[name], x, y)) return name;
  }
  return null;
}

export function createInput(element, opts = {}) {
  const size = opts.size || (() => (typeof window !== 'undefined' && window.stageSize ? window.stageSize() : { w: 1, h: 1 }));
  const map = opts.map || defaultMap;
  const pointers = new Map();
  const keys = new Set();
  let itemPending = false;
  let attached = false;

  function begin(ev) {
    const { w, h } = size();
    for (const t of ev.changedTouches) {
      const { x, y } = map(t.clientX, t.clientY);
      const zone = zoneAt(x, y, w, h);
      if (!zone) continue;
      pointers.set(t.identifier, { zone, startX: x, startY: y, x, y });
      if (zone === 'item') itemPending = true;
    }
    ev.preventDefault && ev.preventDefault();
  }

  function move(ev) {
    for (const t of ev.changedTouches) {
      const p = pointers.get(t.identifier);
      if (!p) continue;
      const { x, y } = map(t.clientX, t.clientY);
      p.x = x; p.y = y;
    }
    ev.preventDefault && ev.preventDefault();
  }

  // Vale igual para touchend y para touchcancel: el dedo que se va suelta lo
  // suyo esté donde esté, que es lo que evita que el gas se quede pegado.
  function end(ev) {
    for (const t of ev.changedTouches) pointers.delete(t.identifier);
    ev.preventDefault && ev.preventDefault();
  }

  const listeners = [['touchstart', begin], ['touchmove', move], ['touchend', end], ['touchcancel', end]];

  function attach() {
    if (attached) return;
    attached = true;
    for (const [type, fn] of listeners) element.addEventListener(type, fn, { passive: false });
    if (opts.keys !== false && typeof document !== 'undefined') {
      document.addEventListener('keydown', onKeyDown);
      document.addEventListener('keyup', onKeyUp);
    }
  }

  function detach() {
    if (!attached) return;
    attached = false;
    for (const [type, fn] of listeners) element.removeEventListener(type, fn);
    if (opts.keys !== false && typeof document !== 'undefined') {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    }
    pointers.clear();
    keys.clear();
  }

  // Teclado, solo para poder probar en el ordenador.
  function onKeyDown(e) { keys.add(e.key); if (e.key === 'e' || e.key === 'E') itemPending = true; }
  function onKeyUp(e) { keys.delete(e.key); }

  function read() {
    const { w } = size();
    let steer = 0, throttle = 0, brake = 0, handbrake = false;
    for (const p of pointers.values()) {
      if (p.zone === 'wheel') steer = clamp((p.x - p.startX) / (w * WHEEL_TRAVEL), -1, 1);
      else if (p.zone === 'gas') throttle = 1;
      else if (p.zone === 'brake') brake = 1;
      else if (p.zone === 'drift') handbrake = true;
    }
    if (keys.has('ArrowLeft')) steer = -1;
    if (keys.has('ArrowRight')) steer = 1;
    if (keys.has('ArrowUp')) throttle = 1;
    if (keys.has('ArrowDown')) brake = 1;
    if (keys.has(' ')) handbrake = true;
    const useItem = itemPending;
    itemPending = false;
    return { steer, throttle, brake, handbrake, useItem };
  }

  return { read, attach, detach, pointers };
}

// La página entera se gira cuando el móvil está en vertical, así que el punto
// que toca el dedo hay que devolverlo al sistema de coordenadas del juego.
export function defaultMap(clientX, clientY) {
  if (typeof window !== 'undefined' && window.turned && window.turned()) {
    return { x: clientY, y: window.innerWidth - clientX };
  }
  return { x: clientX, y: clientY };
}
