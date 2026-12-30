// Marcador y botones, dibujados en un lienzo 2D encima del 3D. Letras grandes:
// esto se lee en un móvil, en marcha y con el pulgar encima.
import { zoneRects } from './input.js';

const PINK = '#ff2e6b';
const CYAN = '#24e0e0';
const BONE = '#edebde';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const tiempo = (s) => {
  if (!s && s !== 0) return '--:--';
  const m = Math.floor(s / 60);
  const r = (s - m * 60).toFixed(2).padStart(5, '0');
  return `${m}:${r}`;
};

// El recorrido visto desde arriba, norte arriba, con cada coche como un punto.
function drawMap(ctx, track, race, w, h, unit) {
  const xs = track.points.map((p) => p.x), zs = track.points.map((p) => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const k = Math.min(w * 0.17 / (maxX - minX), h * 0.30 / (maxZ - minZ));
  // x va al oeste, así que se dibuja al revés: el este queda a la derecha.
  const at = (x, z) => [w * 0.035 + (maxX - x) * k, h * 0.23 + (maxZ - z) * k];
  ctx.beginPath();
  track.points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p.x, p.z)));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = Math.max(2, unit * 0.008);
  ctx.stroke();
  for (const r of [...race.racers].sort((a) => (a.isPlayer ? 1 : -1))) {
    ctx.beginPath();
    ctx.arc(...at(r.car.x, r.car.z), unit * (r.isPlayer ? 0.014 : 0.009), 0, Math.PI * 2);
    ctx.fillStyle = r.isPlayer ? PINK : CYAN;
    ctx.fill();
  }
  ctx.fillStyle = BONE;
  ctx.textAlign = 'left';
  ctx.font = `800 ${unit * 0.03}px system-ui, sans-serif`;
  ctx.fillText(track.name.toUpperCase(), w * 0.035, h * 0.57);
}

export function drawHud(ctx, { race, car, item, w, h, pressed = {}, spec, track }) {
  ctx.clearRect(0, 0, w, h);
  const unit = Math.min(w, h);
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 0;            // el difuminado cuesta mucho cada cuadro
  ctx.shadowOffsetX = ctx.shadowOffsetY = 1.5;
  const player = race ? race.racers.find((r) => r.isPlayer) : null;

  // Botones: lo primero, para que el jugador sepa dónde poner los dedos.
  const rects = zoneRects(w, h);
  ctx.lineWidth = Math.max(2, unit * 0.006);
  for (const [name, r] of Object.entries(rects)) {
    const on = pressed[name];
    if (name === 'wheel') {
      ctx.strokeStyle = on ? 'rgba(237,235,222,0.35)' : 'rgba(237,235,222,0.14)';
      ctx.beginPath();
      ctx.moveTo(r.x + r.w * 0.08, r.y + r.h * 0.72);
      ctx.lineTo(r.x + r.w * 0.92, r.y + r.h * 0.72);
      ctx.stroke();
      ctx.fillStyle = on ? 'rgba(237,235,222,0.5)' : 'rgba(237,235,222,0.22)';
      ctx.font = `600 ${unit * 0.035}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('◀  arrastra  ▶', r.x + r.w / 2, r.y + r.h * 0.62);
      continue;
    }
    // El dibujo va metido dentro de la zona que se toca: el botón que se ve es
    // algo menor que el sitio donde vale pulsar, que en un móvil se agradece.
    const pad = unit * 0.055;
    const color = name === 'gas' ? PINK : name === 'item' ? CYAN : BONE;
    ctx.globalAlpha = on ? 0.85 : 0.3;
    ctx.strokeStyle = color;
    roundRect(ctx, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, unit * 0.04);
    ctx.stroke();
    if (on) { ctx.globalAlpha = 0.18; ctx.fillStyle = color; ctx.fill(); }
    ctx.globalAlpha = on ? 1 : 0.45;
    ctx.fillStyle = color;
    ctx.font = `800 ${unit * 0.028}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.label, r.x + r.w / 2, r.y + r.h / 2);
    ctx.globalAlpha = 1;
  }

  ctx.textBaseline = 'alphabetic';

  // Vuelta y puesto.
  if (race && player) {
    ctx.textAlign = 'left';
    ctx.fillStyle = BONE;
    ctx.font = `800 ${unit * 0.075}px system-ui, sans-serif`;
    ctx.fillText(`${Math.min(player.laps + 1, race.laps)}/${race.laps}`, w * 0.035, h * 0.13);
    ctx.font = `600 ${unit * 0.032}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(237,235,222,0.6)';
    ctx.fillText('VUELTA', w * 0.035, h * 0.175);

    ctx.textAlign = 'center';
    ctx.fillStyle = BONE;
    ctx.font = `800 ${unit * 0.075}px system-ui, sans-serif`;
    ctx.fillText(`${player.position}º`, w * 0.19, h * 0.13);
    ctx.font = `600 ${unit * 0.032}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(237,235,222,0.6)';
    ctx.fillText(`de ${race.racers.length}`, w * 0.19, h * 0.175);

    ctx.textAlign = 'center';
    ctx.fillStyle = CYAN;
    ctx.font = `700 ${unit * 0.05}px system-ui, sans-serif`;
    ctx.fillText(tiempo(race.state === 'cuenta' ? 0 : race.time), w * 0.5, h * 0.1);
  }

  if (track && race) drawMap(ctx, track, race, w, h, unit);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `600 ${unit * 0.022}px system-ui, sans-serif`;
  ctx.fillText('Mapa © colaboradores de OpenStreetMap', w * 0.5, h * 0.985);

  // Nitro.
  if (car && spec) {
    const bw = w * 0.2, bh = h * 0.035, bx = w * 0.035, by = h * 0.86;
    ctx.fillStyle = 'rgba(237,235,222,0.15)';
    roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
    const carga = Math.min(1, (car.driftCharge || 0) / spec.driftMax);
    const turbo = Math.min(1, (car.boostTime || 0) / (spec.driftMax * spec.driftToBoost));
    const f = turbo > 0 ? turbo : carga;
    ctx.fillStyle = turbo > 0 ? CYAN : PINK;
    roundRect(ctx, bx, by, Math.max(bh, bw * f), bh, bh / 2); ctx.fill();
    ctx.fillStyle = 'rgba(237,235,222,0.6)';
    ctx.font = `700 ${unit * 0.028}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(turbo > 0 ? 'TURBO' : 'NITRO', bx, by - h * 0.012);

    ctx.textAlign = 'right';
    ctx.fillStyle = BONE;
    ctx.font = `800 ${unit * 0.055}px system-ui, sans-serif`;
    ctx.fillText(`${Math.round(Math.abs(car.speed) * 3.6)}`, w * 0.52, h * 0.93);
    ctx.font = `600 ${unit * 0.026}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(237,235,222,0.55)';
    ctx.fillText('km/h', w * 0.545, h * 0.93);
  }

  // Objeto que llevas.
  if (item) {
    const r = rects.item;
    ctx.fillStyle = CYAN;
    ctx.font = `800 ${unit * 0.05}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(item.toUpperCase(), r.x + r.w / 2, r.y + r.h * 0.85);
  }

  // Cuenta atrás y final, en el centro y bien grandes.
  if (race && race.state === 'cuenta') {
    const n = Math.ceil(race.countdown);
    ctx.textAlign = 'center';
    ctx.fillStyle = n <= 1 ? CYAN : PINK;
    ctx.font = `900 ${unit * 0.34}px system-ui, sans-serif`;
    ctx.fillText(n > 0 ? String(n) : '¡YA!', w / 2, h * 0.62);
  } else if (race && race.state === 'final' && player) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PINK;
    ctx.font = `900 ${unit * 0.14}px system-ui, sans-serif`;
    ctx.fillText(`${player.position}º`, w / 2, h * 0.45);
    ctx.fillStyle = BONE;
    ctx.font = `700 ${unit * 0.05}px system-ui, sans-serif`;
    ctx.fillText(`vuelta rápida ${tiempo(player.bestLap)}`, w / 2, h * 0.58);
    ctx.fillStyle = CYAN;
    ctx.fillText('toca para seguir', w / 2, h * 0.70);
  }
}
