// El progreso, guardado en el propio navegador. Lleva número de versión: un
// guardado viejo o estropeado se tira y se empieza de cero, que es mejor que
// un juego que no arranca.

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'carros.perfil';

export function emptyProfile() {
  return {
    version: SAVE_VERSION,
    coins: 0,
    races: 0,
    wins: 0,
    cars: ['relampago'],
    car: 'relampago',
    tracks: ['bonao'],
    upgrades: { engine: 0, grip: 0, nitro: 0 },
    owned: { paints: ['verde'], wheels: ['calle'], decals: ['liso', 'rayas'], spoilers: ['ninguno', 'alto'] },
    look: { paint: 'verde', wheels: 'calle', spoiler: true, decal: 'rayas' },
    best: {},
  };
}

// Se comprueba lo justo para no arrancar con un perfil imposible.
function sane(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.version !== SAVE_VERSION) return null;
  const base = emptyProfile();
  const p = { ...base, ...raw };
  if (typeof p.coins !== 'number' || !Number.isFinite(p.coins) || p.coins < 0) return null;
  if (!Array.isArray(p.cars) || p.cars.length === 0) return null;
  p.upgrades = { ...base.upgrades, ...(raw.upgrades || {}) };
  p.owned = { ...base.owned, ...(raw.owned || {}) };
  for (const k of Object.keys(base.owned)) if (!Array.isArray(p.owned[k])) p.owned[k] = base.owned[k];
  p.look = { ...base.look, ...(raw.look || {}) };
  p.best = { ...(raw.best || {}) };
  for (const k of Object.keys(base.upgrades)) {
    if (typeof p.upgrades[k] !== 'number' || p.upgrades[k] < 0) return null;
  }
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
