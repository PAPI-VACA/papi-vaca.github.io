// La pantalla del taller: pestañas a la izquierda, lo que se puede comprar a
// la derecha y el coche girando en medio. Se dibuja en el mismo lienzo 2D que
// el marcador y se toca con el dedo.
import { CATALOG, priceOf } from './garage.js';
import { PAINTS, WHEELS, DECALS } from './carmesh.js';

const PINK = '#ff2e6b';
const CYAN = '#24e0e0';
const BONE = '#edebde';

export const TABS = [
  { id: 'paint', name: 'Pintura' },
  { id: 'wheels', name: 'Llantas' },
  { id: 'decal', name: 'Vinilo' },
  { id: 'spoiler', name: 'Alerón' },
  { id: 'engine', name: 'Motor' },
  { id: 'grip', name: 'Agarre' },
  { id: 'nitro', name: 'Nitro' },
  { id: 'car', name: 'Coche' },
];

const SPOILERS = [{ id: 'ninguno', name: 'Sin alerón' }, { id: 'alto', name: 'Alerón alto' }];
const CARS_LIST = [{ id: 'relampago', name: 'Relámpago 22' }, { id: 'vortice', name: 'Vórtice GT' }];

function options(tab, profile) {
  if (tab === 'paint') return PAINTS.map((p) => ({ id: p.id, name: p.name, color: p.color }));
  if (tab === 'wheels') return WHEELS.map((w) => ({ id: w.id, name: w.name }));
  if (tab === 'decal') return DECALS.map((d) => ({ id: d.id, name: d.name }));
  if (tab === 'spoiler') return SPOILERS;
  if (tab === 'car') return CARS_LIST;
  // Mejoras por niveles: se enseñan como barritas.
  const total = CATALOG[tab].length;
  const nivel = profile.upgrades[tab] || 0;
  return Array.from({ length: total }, (_, i) => ({ id: String(i + 1), name: `Nivel ${i + 1}`, level: i + 1, owned: i < nivel }));
}

const LISTAS = { paint: 'paints', wheels: 'wheels', decal: 'decals', spoiler: 'spoilers' };

function state(tab, opt, profile) {
  if (tab === 'car') {
    if (profile.car === opt.id) return 'puesto';
    return profile.cars.includes(opt.id) ? 'tienes' : 'comprar';
  }
  if (LISTAS[tab]) {
    const tengo = (profile.owned[LISTAS[tab]] || []).includes(opt.id);
    const puesto = tab === 'spoiler' ? (profile.look.spoiler ? 'alto' : 'ninguno') === opt.id : profile.look[tab] === opt.id;
    if (puesto) return 'puesto';
    return tengo ? 'tienes' : 'comprar';
  }
  return opt.owned ? 'tienes' : (opt.level === (profile.upgrades[tab] || 0) + 1 ? 'comprar' : 'bloqueado');
}

export function layout(w, h) {
  return {
    tabs: { x: 0, y: h * 0.16, w: w * 0.24, h: h * 0.72 },
    grid: { x: w * 0.26, y: h * 0.56, w: w * 0.72, h: h * 0.4 },
    race: { x: w * 0.74, y: h * 0.05, w: w * 0.24, h: h * 0.14 },
  };
}

export function hit(x, y, w, h, tab, profile) {
  const L = layout(w, h);
  if (x >= L.race.x && x <= L.race.x + L.race.w && y >= L.race.y && y <= L.race.y + L.race.h) return { type: 'correr' };
  if (x >= L.tabs.x && x <= L.tabs.x + L.tabs.w && y >= L.tabs.y && y <= L.tabs.y + L.tabs.h) {
    const i = Math.floor((y - L.tabs.y) / (L.tabs.h / TABS.length));
    if (i >= 0 && i < TABS.length) return { type: 'pestaña', id: TABS[i].id };
  }
  if (x >= L.grid.x && x <= L.grid.x + L.grid.w && y >= L.grid.y && y <= L.grid.y + L.grid.h) {
    const opts = options(tab, profile);
    const cols = Math.min(4, Math.max(2, opts.length));
    const cw = L.grid.w / cols, ch = L.grid.h / Math.ceil(opts.length / cols);
    const c = Math.floor((x - L.grid.x) / cw), r = Math.floor((y - L.grid.y) / ch);
    const i = r * cols + c;
    if (i >= 0 && i < opts.length) return { type: state(tab, opts[i], profile) === 'comprar' ? 'comprar' : 'poner', tab, id: opts[i].id };
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawMenu(ctx, { w, h, profile, tab, aviso }) {
  const unit = Math.min(w, h);
  const L = layout(w, h);
  ctx.clearRect(0, 0, w, h);

  // Cabecera.
  ctx.fillStyle = BONE;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${unit * 0.07}px system-ui, sans-serif`;
  ctx.fillText('TALLER', w * 0.03, h * 0.11);
  ctx.textAlign = 'right';
  ctx.fillStyle = CYAN;
  ctx.font = `800 ${unit * 0.06}px system-ui, sans-serif`;
  ctx.fillText(`${profile.coins} ◉`, w * 0.70, h * 0.11);

  // Botón de correr.
  ctx.fillStyle = PINK;
  roundRect(ctx, L.race.x, L.race.y, L.race.w, L.race.h, unit * 0.03);
  ctx.fill();
  ctx.fillStyle = '#0a0d12';
  ctx.font = `900 ${unit * 0.055}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CORRER', L.race.x + L.race.w / 2, L.race.y + L.race.h / 2);

  // Pestañas.
  const th = L.tabs.h / TABS.length;
  TABS.forEach((t, i) => {
    const y = L.tabs.y + i * th;
    const on = t.id === tab;
    ctx.globalAlpha = on ? 1 : 0.45;
    ctx.fillStyle = on ? 'rgba(255,46,107,0.18)' : 'rgba(237,235,222,0.06)';
    roundRect(ctx, L.tabs.x + w * 0.02, y + th * 0.08, L.tabs.w - w * 0.03, th * 0.84, unit * 0.02);
    ctx.fill();
    ctx.fillStyle = on ? PINK : BONE;
    ctx.font = `700 ${unit * 0.038}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(t.name, L.tabs.x + w * 0.045, y + th / 2);
    ctx.globalAlpha = 1;
  });

  // Lo que se puede comprar o poner.
  const opts = options(tab, profile);
  const cols = Math.min(4, Math.max(2, opts.length));
  const cw = L.grid.w / cols, ch = L.grid.h / Math.ceil(opts.length / cols);
  opts.forEach((o, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const x = L.grid.x + c * cw, y = L.grid.y + r * ch;
    const st = state(tab, o, profile);
    const precio = st === 'comprar' ? priceOf({ ...profile, upgrades: { ...profile.upgrades, [tab]: (o.level || 1) - 1 } }, tab, o.id) : null;
    ctx.globalAlpha = st === 'bloqueado' ? 0.3 : 1;
    ctx.fillStyle = st === 'puesto' ? 'rgba(36,224,224,0.16)' : 'rgba(237,235,222,0.07)';
    roundRect(ctx, x + cw * 0.05, y + ch * 0.08, cw * 0.9, ch * 0.84, unit * 0.02);
    ctx.fill();
    ctx.strokeStyle = st === 'puesto' ? CYAN : 'rgba(237,235,222,0.18)';
    ctx.lineWidth = Math.max(1.5, unit * 0.004);
    ctx.stroke();
    if (o.color !== undefined) {
      ctx.fillStyle = '#' + o.color.toString(16).padStart(6, '0');
      roundRect(ctx, x + cw * 0.12, y + ch * 0.18, cw * 0.24, ch * 0.3, unit * 0.012);
      ctx.fill();
    }
    ctx.fillStyle = BONE;
    ctx.textAlign = 'center';
    ctx.font = `700 ${unit * 0.034}px system-ui, sans-serif`;
    ctx.fillText(o.name, x + cw * 0.5, y + ch * 0.46);
    ctx.font = `800 ${unit * 0.032}px system-ui, sans-serif`;
    ctx.fillStyle = st === 'puesto' ? CYAN : st === 'tienes' ? 'rgba(237,235,222,0.6)' : PINK;
    const texto = st === 'puesto' ? 'PUESTO' : st === 'tienes' ? 'TOCA PARA PONER' : st === 'bloqueado' ? '—' : `${precio} ◉`;
    ctx.fillText(texto, x + cw * 0.5, y + ch * 0.74);
    ctx.globalAlpha = 1;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = `600 ${unit * 0.022}px system-ui, sans-serif`;
  ctx.fillText('Mapa © colaboradores de OpenStreetMap', w * 0.5, h * 0.99);

  if (aviso) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PINK;
    ctx.font = `700 ${unit * 0.04}px system-ui, sans-serif`;
    ctx.fillText(aviso, w * 0.5, h * 0.52);
  }
}

export { options, state };
