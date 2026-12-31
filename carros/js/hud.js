// Marcador y botones, dibujados en un lienzo 2D encima del 3D. Letras grandes:
// esto se lee en un móvil, en marcha y con el pulgar encima.
import { zoneRects } from './input.js';
import { NIVELES, driftLevel, marcha } from './car.js';
import { FONT, ROSA, ORO, MENTA, ROJO, NIVEL, NOCHE, HUESO } from './theme.js';

export const tiempo = (s) => {
  if (!s && s !== 0) return '--:--';
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}`;
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Lo que queda para llegar, en las que no tienen vueltas.
export const falta = (race, yo) => { const m = Math.max(0, race.largo * race.laps - yo.distance); return m > 950 ? `Faltan ${(m / 1000).toFixed(1)} km` : `Faltan ${Math.round(m / 50) * 50} m`; };

// El recorrido visto desde arriba, norte arriba, con cada carro como un punto.
let mapa;
function drawMap(ctx, track, race, x0, y0, W, H, unit) {
  if (!mapa || mapa.track !== track) {
    const xs = track.points.map((p) => p.x), zs = track.points.map((p) => p.z);
    mapa = { track, maxX: Math.max(...xs), maxZ: Math.max(...zs), dx: Math.max(...xs) - Math.min(...xs), dz: Math.max(...zs) - Math.min(...zs) };
  }
  const k = Math.min(W / mapa.dx, H / mapa.dz);
  // x va al oeste, así que se dibuja al revés: el este queda a la derecha.
  const at = (x, z) => [x0 + (mapa.maxX - x) * k, y0 + (mapa.maxZ - z) * k];
  ctx.beginPath();
  track.points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p.x, p.z)));
  if (!track.abierta) ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(${NOCHE},0.6)`; ctx.lineWidth = unit * 0.022; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = unit * 0.009; ctx.stroke();
  if (track.abierta) { const p = track.points[track.points.length - 1]; ctx.fillStyle = MENTA; ctx.beginPath(); ctx.arc(...at(p.x, p.z), unit * 0.014, 0, 7); ctx.fill(); }
  for (const r of [...race.racers].sort((a) => (a.isPlayer ? 1 : -1))) {
    ctx.beginPath();
    ctx.arc(...at(r.car.x, r.car.z), unit * (r.isPlayer ? 0.018 : 0.011), 0, Math.PI * 2);
    ctx.fillStyle = r.isPlayer ? ROSA : ORO; ctx.fill();
    if (r.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = unit * 0.005; ctx.stroke(); }
  }
}

function boton(ctx, r, unit, { on, color, texto, lleno = 0 }) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = Math.min(r.w, r.h) / 2 - unit * 0.02;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7);
  ctx.fillStyle = on ? color : `rgba(${NOCHE},0.42)`; ctx.globalAlpha = on ? 0.82 : 1; ctx.fill(); ctx.globalAlpha = 1;
  ctx.lineWidth = unit * 0.009; ctx.strokeStyle = on ? '#fff' : color; ctx.stroke();
  if (lleno > 0) { ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lleno); ctx.lineWidth = unit * 0.024; ctx.strokeStyle = MENTA; ctx.stroke(); }
  ctx.fillStyle = on ? '#120a1e' : HUESO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const flecha = texto === '‹' || texto === '›';
  ctx.font = `800 ${flecha ? unit * 0.17 : Math.min(unit * 0.056, R * 0.42)}px ${FONT}`;
  ctx.fillText(texto, cx, cy - (flecha ? unit * 0.012 : 0));
}

export function drawHud(ctx, { race, car, items = [], w, h, pressed = {}, spec, track, modo, avisos = [], puntos = 0, pista = '', now = 0, rebufo = 0, mojado = 0, globos = null, via = null }) {
  ctx.clearRect(0, 0, w, h);
  const unit = Math.min(w, h), margen = w * 0.06;
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = unit * 0.005;
  const player = race ? race.racers.find((r) => r.isPlayer) : null;

  // Rayas de velocidad en los bordes, solo cuando se va muy rápido.
  const empuja = car && (car.boostTime > 0 || car.nitroOn);
  const prisa = car && spec ? Math.max(0, Math.abs(car.speed) / spec.maxSpeed - 0.9) * 3 + (empuja ? 0.8 : 0) + rebufo * 0.5 : 0;
  if (prisa > 0.05 && race && !race.locked) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.42, prisa * 0.34)})`;
    ctx.lineWidth = Math.max(1, unit * 0.005);
    ctx.beginPath();
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + Math.random() * 0.2, r0 = 0.46 + Math.random() * 0.24, r1 = r0 + 0.06 + Math.random() * 0.2 * Math.min(1.3, prisa * 1.5);
      ctx.moveTo(w / 2 + Math.cos(a) * w * r0, h * 0.46 + Math.sin(a) * h * r0 * 1.15); ctx.lineTo(w / 2 + Math.cos(a) * w * r1, h * 0.46 + Math.sin(a) * h * r1 * 1.15);
    }
    ctx.stroke();
  }

  // Una funda de agua en toda la cara: gotas por la pantalla.
  if (mojado > 0) {
    ctx.fillStyle = `rgba(120,200,255,${0.16 * Math.min(1, mojado)})`; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const r = unit * (0.03 + ((i * 37) % 10) / 90), x = ((i * 0.6180339) % 1) * w, y = ((i * 0.7548777) % 1) * h + (2 - mojado) * h * (0.05 + ((i * 13) % 7) / 60); ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r * 1.25, 0, 0, 7); ctx.fillStyle = `rgba(170,220,255,${0.42 * Math.min(1, mojado)})`; ctx.fill(); ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.4, r * 0.2, 0, 7); ctx.fillStyle = `rgba(255,255,255,${0.8 * Math.min(1, mojado)})`; ctx.fill(); }
  }

  // Botones.
  const rects = zoneRects(w, h, modo);
  for (const [name, r] of Object.entries(rects)) {
    if (name === 'item') continue;
    if (name === 'wheel') {
      ctx.fillStyle = pressed.wheel ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.45)';
      ctx.font = `700 ${unit * 0.05}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('‹  arrastra  ›', r.x + r.w * 0.45, r.y + r.h * 0.72);
      continue;
    }
    const color = name === 'drift' ? (car && car.driftInput ? NIVEL[Math.max(1, driftLevel(car.driftCharge))] : ROSA) : name === 'nitro' ? MENTA : name === 'brake' ? 'rgba(255,255,255,0.55)' : HUESO;
    boton(ctx, r, unit, { on: !!pressed[name] || (name === 'nitro' && car && car.nitroOn), color, texto: r.label, lleno: name === 'nitro' && car ? car.nitro || 0 : 0 });
  }

  // El objeto que llevas y el que guardas.
  const it = rects.item, lado = Math.min(it.h * 0.74, it.w * 0.5);
  [0, 1].forEach((i) => {
    const s = i ? lado * 0.64 : lado, x = i ? it.x + it.w - margen * 0.55 - s : it.x + it.w - margen * 0.55 - lado * 0.64 - unit * 0.02 - s, y = unit * 0.035;
    ctx.fillStyle = `rgba(${NOCHE},0.6)`; roundRect(ctx, x, y, s, s, s * 0.16); ctx.fill();
    ctx.strokeStyle = items[i] ? (i ? HUESO : ORO) : 'rgba(255,255,255,0.4)'; ctx.lineWidth = unit * 0.008; ctx.stroke();
    if (items[i]) dibujarObjeto(ctx, items[i], x + s / 2, y + s / 2, s * 0.8);
  });

  if (race && player) {
    // Puesto, vuelta y mapa.
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = player.position === 1 ? ORO : HUESO;
    ctx.font = `italic 800 ${unit * 0.19}px ${FONT}`;
    const n = String(player.position); ctx.fillText(n, margen, h * 0.185);
    const an = ctx.measureText(n).width;
    ctx.font = `italic 800 ${unit * 0.08}px ${FONT}`; ctx.fillText('º', margen + an, h * 0.11);
    ctx.fillStyle = HUESO; ctx.font = `700 ${unit * 0.048}px ${FONT}`;
    ctx.fillText(race.modo && race.modo.linea ? race.modo.linea : race.laps === 1 ? falta(race, player) : `Vuelta ${Math.min(player.laps + 1, race.laps)} de ${race.laps}`, margen, h * 0.255);
    if (globos !== null) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(w * 0.25 + i * unit * 0.1, h * 0.11, unit * 0.036, unit * 0.045, 0, 0, 7); ctx.fillStyle = i < globos ? ROSA : 'rgba(255,255,255,0.18)'; ctx.fill(); }
    else if (track) drawMap(ctx, track, race, w * 0.225, h * 0.05, w * 0.115, h * 0.23, unit);
    ctx.textAlign = 'center'; ctx.fillStyle = HUESO;
    ctx.font = `800 ${unit * 0.068}px ${FONT}`;
    ctx.fillText(tiempo(race.state === 'cuenta' ? 0 : race.time), w * 0.5, h * 0.095);
    ctx.fillStyle = ORO; ctx.font = `800 ${unit * 0.052}px ${FONT}`;
    ctx.fillText(`${puntos} puntos`, w * 0.5, h * 0.16);
    // El nombre de la calle en la que se entra, en su letrero verde.
    const tv = via ? (now - via.t0) / 1000 : 9;
    if (tv < 3.2 && race.state !== 'final') {
      ctx.globalAlpha = Math.min(1, tv * 5, (3.2 - tv) * 2);
      ctx.font = `700 ${unit * 0.046}px ${FONT}`;
      const tw = ctx.measureText(via.texto).width + unit * 0.07;
      ctx.fillStyle = '#0b5d3b'; roundRect(ctx, w * 0.5 - tw / 2, h * 0.19, tw, unit * 0.078, unit * 0.014); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = unit * 0.005; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(via.texto, w * 0.5, h * 0.19 + unit * 0.041); ctx.textBaseline = 'alphabetic';
      ctx.globalAlpha = 1;
    }
  }

  // Derrape y velocidad.
  if (car && spec) {
    const cx = w * 0.515, bw = unit * 0.15, y = h * 0.8, nivel = driftLevel(car.driftCharge);
    if (car.driftInput || car.driftCharge > 0.1) for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1.5) * (bw + unit * 0.012), desde = i ? NIVELES[i - 1] : 0, lleno = Math.max(0, Math.min(1, (car.driftCharge - desde) / (NIVELES[i] - desde)));
      const barra = (a, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + unit * 0.012, y); ctx.lineTo(x + unit * 0.012 + bw * a, y); ctx.lineTo(x + bw * a, y + unit * 0.028); ctx.lineTo(x, y + unit * 0.028); ctx.fill(); };
      barra(1, 'rgba(255,255,255,0.22)'); if (lleno > 0) barra(lleno, NIVEL[nivel > i ? i + 1 : Math.max(1, nivel)]);
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = empuja ? MENTA : HUESO;
    ctx.font = `italic 800 ${unit * 0.125}px ${FONT}`;
    ctx.fillText(String(Math.round(Math.abs(car.speed) * 3.6)), cx + unit * 0.05, h * 0.955);
    ctx.textAlign = 'left'; ctx.fillStyle = HUESO; ctx.font = `700 ${unit * 0.046}px ${FONT}`;
    ctx.fillText('km/h', cx + unit * 0.07, h * 0.955);
    // La marcha y las vueltas del motor.
    const { marcha: m, rpm } = marcha(Math.abs(car.speed) / spec.maxSpeed), bx = cx - unit * 0.23, bw2 = unit * 0.42, by = h * 0.832;
    ctx.font = `italic 800 ${unit * 0.066}px ${FONT}`; ctx.fillStyle = rpm > 0.93 ? ROSA : HUESO; ctx.fillText(`${m}ª`, cx + unit * 0.075, h * 0.905);
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(bx, by, bw2, unit * 0.013);
    ctx.fillStyle = rpm > 0.93 ? ROSA : rpm > 0.8 ? ORO : HUESO; ctx.fillRect(bx, by, bw2 * Math.min(1, rpm), unit * 0.013);
  }

  // Los avisos de estilo: entran de golpe y se van subiendo.
  avisos.forEach((a, i) => {
    const t = (now - a.t0) / 1000;
    const dura = a.dice ? 2.2 : 1.5;
    if (t > dura) return;
    const salto = t < 0.12 ? 1.5 - (t / 0.12) * 0.5 : 1, y = h * (0.33 + i * 0.1) - Math.max(0, t - dura + 0.6) * h * 0.08;
    ctx.globalAlpha = t > dura - 0.5 ? (dura - t) / 0.5 : 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const base = unit * (i ? 0.062 : 0.09) * salto, extra = a.puntos ? `  ${a.puntos > 0 ? '+' : '−'}${Math.abs(a.puntos)}` : '';
    ctx.font = `italic 800 ${base}px ${FONT}`;
    const wt = ctx.measureText(a.texto).width, we = extra ? ctx.measureText(extra).width : 0, x0 = w / 2 - (wt + we) / 2;
    ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineWidth = base * 0.18; ctx.strokeStyle = a.tono === 'malo' ? '#3a0612' : '#3a0a3a';
    ctx.strokeText(a.texto + extra, x0, y);
    ctx.fillStyle = a.tono === 'malo' ? ROJO : HUESO; ctx.fillText(a.texto, x0, y);
    ctx.fillStyle = a.tono === 'malo' ? ROJO : ORO; ctx.fillText(extra, x0 + wt, y);
    if (a.dice) { ctx.textAlign = 'center'; ctx.font = `700 ${unit * 0.052}px ${FONT}`; ctx.lineWidth = unit * 0.012; ctx.strokeText(a.dice, w / 2, y + unit * 0.085); ctx.fillStyle = HUESO; ctx.fillText(a.dice, w / 2, y + unit * 0.085); }
    ctx.globalAlpha = 1;
  });

  // La lección de la primera carrera.
  if (pista) {
    ctx.font = `800 ${unit * 0.062}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const an = ctx.measureText(pista).width + unit * 0.1;
    ctx.fillStyle = `rgba(${NOCHE},0.82)`; roundRect(ctx, w / 2 - an / 2, h * 0.62, an, unit * 0.125, unit * 0.02); ctx.fill();
    ctx.strokeStyle = ROSA; ctx.lineWidth = unit * 0.007; ctx.stroke();
    ctx.fillStyle = HUESO; ctx.fillText(pista, w / 2, h * 0.62 + unit * 0.065);
  }

  // La cuenta atrás, bien grande.
  if (race && race.state === 'cuenta') {
    const n = Math.ceil(race.countdown), k = n - race.countdown;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `italic 800 ${unit * (0.42 - k * 0.12)}px ${FONT}`;
    ctx.lineJoin = 'round'; ctx.lineWidth = unit * 0.035; ctx.strokeStyle = '#1a0a2a'; ctx.fillStyle = n <= 1 ? MENTA : ROSA;
    ctx.strokeText(String(n), w / 2, h * 0.44); ctx.fillText(String(n), w / 2, h * 0.44);
  }
}

// Los objetos, dibujados aquí: ni emojis ni archivos.
export function dibujarObjeto(ctx, id, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s / 100, s / 100); ctx.shadowColor = 'transparent';
  ctx.lineJoin = ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#1a0f22';
  const f = (c, d) => { ctx.fillStyle = c; const p = new Path2D(d); ctx.fill(p); ctx.stroke(p); };
  if (id === 'misil') { f('#4ab8ff', 'M0 -14 C34 -8 40 40 0 44 C-40 40 -34 -8 0 -14 Z'); f('#e8f6ff', 'M-13 -14 L13 -14 L20 -40 L0 -30 L-20 -40 Z'); f('#ffffff', 'M-16 6 a7 10 0 1 0 0.1 0'); }
  else if (id === 'aceite') { f('#ffd020', 'M-6 -44 L8 -44 L12 -14 Q44 0 42 34 Q18 34 8 10 Q6 30 -4 44 Q-16 28 -10 10 Q-24 32 -44 28 Q-40 -4 -10 -14 Z'); f('#fff0b0', 'M-4 -12 L6 -12 L6 8 L-6 8 Z'); }
  else if (id === 'escudo') { f('#ff4fc0', 'M-44 2 Q-38 -42 0 -42 Q38 -42 44 2 Q32 -8 22 2 Q11 -8 0 2 Q-11 -8 -22 2 Q-32 -8 -44 2 Z'); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 32); ctx.quadraticCurveTo(0, 44, 12, 40); ctx.stroke(); }
  else if (id === 'turbo') { f('#ffffff', 'M-32 -8 L24 -8 L18 34 Q-4 44 -26 34 Z'); f('#6b3f22', 'M-29 -4 L21 -4 L20 6 L-28 6 Z'); ctx.beginPath(); ctx.arc(28, 8, 11, -1.4, 1.6); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); for (const x of [-16, 0, 14]) { ctx.moveTo(x, -18); ctx.quadraticCurveTo(x + 9, -28, x, -40); } ctx.stroke(); }
  else if (id === 'rayo') { f('#ffc52e', 'M-42 -10 L-20 -10 L24 -36 L24 36 L-20 12 L-42 12 Z'); ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(24, 0, 14, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(24, 0, 24, -0.8, 0.8); ctx.stroke(); }
  else if (id === 'bache') { f('#7a7c84', 'M-44 6 Q-40 -26 0 -26 Q42 -24 44 6 Q40 34 0 34 Q-42 34 -44 6 Z'); f('#0a0a10', 'M-28 6 Q-26 -12 0 -12 Q28 -10 28 8 Q22 22 0 22 Q-28 20 -28 6 Z'); }
  else if (id === 'moto') { f('#5dffb4', 'M-28 10 L-4 -8 L20 -8 L30 10 Z'); for (const x of [-27, 27]) { ctx.beginPath(); ctx.arc(x, 22, 15, 0, 7); ctx.fillStyle = '#2a2436'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, 22, 5, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); } ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(12, -32); ctx.lineTo(28, -36); ctx.stroke(); }
  ctx.restore();
}
