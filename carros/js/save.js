// El progreso, guardado en el propio navegador. Lleva número de versión: un
// guardado estropeado se tira y se empieza de cero, y uno del juego anterior
// se convierte sin perder monedas, carros ni piezas.
import { FABRICA, limpiaPlaca, opcion } from './garage.js';

export const SAVE_VERSION = 2;
export const SAVE_KEY = 'carros.perfil';

export function emptyProfile() {
  const look = { ...FABRICA.relampago };
  return {
    version: SAVE_VERSION,
    coins: 0, races: 0, wins: 0, racha: 0,
    cars: ['relampago'], car: 'relampago',
    upgrades: { engine: 0, grip: 0, nitro: 0 },
    owned: [], look, looks: { relampago: look },
    best: {},
    copas: {}, barrio: 0, hechos: {}, mensajes: [],
    ajustes: { sonido: true, musica: true, graficos: 'auto', volante: 'normal', gas: 'auto', giro: 'botones', ayuda: true, dificultad: 'normal' },
    aprendido: false,
  };
}

// El guardado del primer juego: listas por tipo de pieza y un solo aspecto.
function deV1(raw) {
  const o = raw.owned || {}, owned = [];
  const lista = (l, f) => { if (Array.isArray(l)) for (const id of l) { const k = f(id); if (k) owned.push(k); } };
  lista(o.paints, (id) => `color:${id}`); lista(o.wheels, (id) => `wheels:${id}`); lista(o.decals, (id) => (id === 'liso' ? null : `vinyl:${id}`));
  const l = raw.look || {}, car = FABRICA[raw.car] ? raw.car : 'relampago';
  const look = { ...FABRICA[car], paint: l.paint, wheels: l.wheels, vinyl: l.decal === 'liso' ? 'ninguno' : l.decal, spoiler: l.spoiler === false ? 'ninguno' : 'alto' };
  if (look.vinyl !== 'rayas') look.vinylColor = 'negro';
  return { ...raw, version: SAVE_VERSION, owned, car, look, looks: { [car]: look } };
}

const limpio = (look, car) => { const base = FABRICA[car], out = { ...base }; for (const k of Object.keys(base)) if (look && (k === 'plate' ? typeof look[k] === 'string' : opcion(k, look[k]))) out[k] = k === 'plate' ? limpiaPlaca(look[k]) : look[k]; return out; };

// Se comprueba lo justo para no arrancar con un perfil imposible.
function sane(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.version === 1) raw = deV1(raw);
  if (raw.version !== SAVE_VERSION) return null;
  const base = emptyProfile(), p = { ...base, ...raw };
  for (const k of ['coins', 'races', 'wins', 'barrio', 'racha']) if (typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] < 0) return null;
  if (!Array.isArray(p.cars)) return null;
  p.cars = p.cars.filter((c) => FABRICA[c]);
  if (!p.cars.includes('relampago')) p.cars.unshift('relampago');
  if (!p.cars.includes(p.car)) p.car = 'relampago';
  p.upgrades = { ...base.upgrades, ...(raw.upgrades || {}) };
  for (const k of Object.keys(base.upgrades)) { if (typeof p.upgrades[k] !== 'number' || !(p.upgrades[k] >= 0)) return null; p.upgrades[k] = Math.min(3, Math.floor(p.upgrades[k])); }
  p.owned = Array.isArray(p.owned) ? p.owned.filter((k) => typeof k === 'string') : [];
  p.looks = Object.fromEntries(p.cars.map((c) => [c, limpio((raw.looks || {})[c], c)]));
  p.look = p.looks[p.car] = limpio(raw.look || (raw.looks || {})[p.car], p.car);
  for (const k of ['best', 'copas', 'hechos']) p[k] = { ...(raw[k] && typeof raw[k] === 'object' ? raw[k] : {}) };
  if (!Array.isArray(p.mensajes)) p.mensajes = [];
  const a = (p.ajustes = { ...base.ajustes, ...(raw.ajustes || {}) });
  for (const k of ['sonido', 'musica', 'ayuda']) a[k] = a[k] !== false;
  const entre = (k, vs) => { if (!vs.includes(a[k])) a[k] = base.ajustes[k]; };
  entre('dificultad', ['facil', 'normal', 'dificil']); entre('gas', ['auto', 'manual']); entre('giro', ['botones', 'arrastrar']); entre('graficos', ['ahorro', 'auto', 'maximo']); entre('volante', ['suave', 'normal', 'rapido']);
  return p;
}

export function loadProfile(storage) {
  try {
    const raw = storage && storage.getItem(SAVE_KEY);
    if (!raw) return emptyProfile();
    return sane(JSON.parse(raw)) || emptyProfile();
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(storage, profile) {
  try {
    storage && storage.setItem(SAVE_KEY, JSON.stringify({ ...profile, version: SAVE_VERSION }));
    return true;
  } catch {
    return false;    // sin sitio o en modo privado: el juego sigue jugándose
  }
}
