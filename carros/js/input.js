// Controles. Cada dedo manda en un control y solo en ese, apuntado por su
// identificador: así dos pulgares a la vez no se pisan, y un dedo que se
// levanta lejos del botón (o que el sistema cancela) suelta lo que tenía.

// Los mismos rectángulos que dibuja el marcador: un solo sitio donde están
// los botones, para que lo que se ve y lo que se toca no se separen nunca.
// `gas`: 'auto' acelera solo y deja el pulgar para derrapar; 'manual' pone el
// pedal. `giro`: 'botones' o 'arrastrar'.
export function zoneRects(w, h, { gas = 'manual', giro = 'arrastrar' } = {}) {
  const grande = { x: w * 0.82, y: h * 0.52, w: w * 0.18, h: h * 0.48 }, segundo = { x: w * 0.66, y: h * 0.56, w: w * 0.16, h: h * 0.44 };
  const arriba = { x: w * 0.66, y: h * 0.28, w: w * 0.16, h: h * 0.28 }, arribaDer = { x: w * 0.82, y: h * 0.27, w: w * 0.18, h: h * 0.25 };
  const botones = gas === 'auto'
    ? { drift: { ...grande, label: 'DERRAPE' }, nitro: { ...segundo, label: 'NITRO' }, brake: { ...arriba, label: 'FRENO' } }
    : { gas: { ...grande, label: 'GAS' }, drift: { ...segundo, label: 'DERRAPE' }, brake: { ...arriba, label: 'FRENO' }, nitro: { ...arribaDer, label: 'NITRO' } };
  const volante = giro === 'botones'
    ? { izq: { x: 0, y: h * 0.42, w: w * 0.175, h: h * 0.58, label: '‹' }, der: { x: w * 0.175, y: h * 0.42, w: w * 0.195, h: h * 0.58, label: '›' } }
    : { wheel: { x: 0, y: h * 0.35, w: w * 0.5, h: h * 0.65, label: 'VOLANTE' } };
  return { ...botones, item: { x: w * 0.82, y: 0, w: w * 0.18, h: h * 0.27, label: 'OBJETO' }, ...volante };
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const WHEEL_TRAVEL = 0.12; // fracción del ancho para ir de recto a tope
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function zoneAt(x, y, w, h, modo) {
  for (const [name, r] of Object.entries(zoneRects(w, h, modo))) if (inside(r, x, y)) return name;
  return null;
}

export function createInput(element, opts = {}) {
  const size = opts.size || (() => (typeof window !== 'undefined' && window.stageSize ? window.stageSize() : { w: 1, h: 1 }));
  const map = opts.map || defaultMap;
  const modo = opts.modo || (() => undefined);
  const pointers = new Map();
  const keys = new Set();
  let itemPending = false;
  let attached = false;

  function begin(ev) {
    const { w, h } = size();
    for (const t of ev.changedTouches) {
      const { x, y } = map(t.clientX, t.clientY);
      const zone = zoneAt(x, y, w, h, modo());
      if (!zone) continue;
      pointers.set(t.identifier, { zone, startX: x, startY: y, x, y });
      if (zone === 'item') itemPending = true;
      if (zone === 'drift' || zone === 'nitro' || zone === 'gas') api.toque = true;
    }
    ev.preventDefault && ev.preventDefault();
  }

  function move(ev) {
    const { w, h } = size();
    for (const t of ev.changedTouches) {
      const p = pointers.get(t.identifier);
      if (!p) continue;
      const { x, y } = map(t.clientX, t.clientY);
      p.x = x; p.y = y;
      // El pulgar resbala de una flecha a la otra sin levantarse.
      if (p.zone === 'izq' || p.zone === 'der') p.zone = x < zoneRects(w, h, modo()).der.x ? 'izq' : 'der';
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
  function onKeyDown(e) { if (!e.repeat && e.key === ' ') api.toque = true; keys.add(e.key); if (e.key === 'e' || e.key === 'E') itemPending = true; }
  function onKeyUp(e) { keys.delete(e.key); }

  function read() {
    const { w } = size();
    let steer = 0, throttle = 0, brake = 0, handbrake = false, nitro = false;
    for (const p of pointers.values()) {
      if (p.zone === 'wheel') steer = clamp((p.x - p.startX) / (w * api.travel), -1, 1);
      else if (p.zone === 'gas') throttle = 1;
      else if (p.zone === 'brake') brake = 1;
      else if (p.zone === 'drift') handbrake = true;
      else if (p.zone === 'nitro') nitro = true;
      else if (p.zone === 'izq') steer -= 1;
      else if (p.zone === 'der') steer += 1;
    }
    if (keys.has('ArrowLeft')) steer = -1;
    if (keys.has('ArrowRight')) steer = 1;
    if (keys.has('ArrowUp')) throttle = 1;
    if (keys.has('ArrowDown')) brake = 1;
    if (keys.has(' ')) handbrake = true;
    if (keys.has('Shift') || keys.has('n')) nitro = true;
    const useItem = itemPending;
    itemPending = false;
    return { steer, throttle, brake, handbrake, nitro, useItem };
  }

  const api = { read, attach, detach, pointers, travel: WHEEL_TRAVEL, toque: false };
  return api;
}

// La página entera se gira cuando el móvil está en vertical, así que el punto
// que toca el dedo hay que devolverlo al sistema de coordenadas del juego.
export function defaultMap(clientX, clientY) {
  if (typeof window !== 'undefined' && window.turned && window.turned()) {
    return { x: clientY, y: window.innerWidth - clientX };
  }
  return { x: clientX, y: clientY };
}
