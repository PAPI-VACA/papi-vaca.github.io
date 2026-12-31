// Los vinilos: plantillas de 512x256 dibujadas aquí, con el morro a la derecha.
// Solo guardan la forma (en el canal alfa); el color lo pone el taller.
import { rng } from './layout.js';

const DIBUJOS = {
  cuadros(g, W, H) { for (let x = 0; x < 16; x++) for (let y = 0; y < 5; y++) if ((x + y) % 2) { g.globalAlpha = Math.max(0, 1 - x / 13); g.fillRect(x * 32, H * 0.3 + y * 26, 32, 26); } },
  rayos(g, W, H) { for (const [y, k] of [[0.34, 1], [0.62, 0.7]]) { g.beginPath(); g.moveTo(W * 0.02, H * y); let x = W * 0.02; const p = [[0.2, -26], [0.19, 26], [0.42, -20], [0.40, 24], [0.68, -14], [0.66, 18], [0.97, 0]]; for (const [u, d] of p) g.lineTo(W * u, H * y + d * k); const q = [[0.62, 40], [0.64, 6], [0.36, 48], [0.38, 6], [0.14, 52], [0.16, 8]]; for (const [u, d] of q) g.lineTo(W * u, H * y + d * k); void x; g.closePath(); g.fill(); } },
  llamas(g, W, H) {
    g.beginPath(); g.moveTo(W, H * 0.12); g.lineTo(W, H * 0.95); const n = 5;
    for (let i = 0; i < n; i++) { const y0 = H * (0.95 - i * 0.166), y1 = y0 - H * 0.166, l = [0.16, 0.36, 0.05, 0.3, 0.14][i]; g.bezierCurveTo(W * 0.74, y0 - 4, W * (l + 0.3), y0 + 10, W * l, y0 - H * 0.05); g.bezierCurveTo(W * (l + 0.22), y0 - H * 0.07, W * (l + 0.34), y1 + 22, W * 0.7, y1 + 4); }
    g.closePath(); g.fill();
  },
  tribal(g, W, H) { for (const [x, y, s, r] of [[0.74, 0.5, 1.15, 0], [0.42, 0.44, 0.95, 0.1], [0.15, 0.56, 0.8, -0.1]]) { g.save(); g.translate(W * x, H * y); g.rotate(r); g.scale(s, s); for (const k of [1, -1]) { g.save(); g.scale(1, k); g.beginPath(); g.moveTo(92, 2); g.bezierCurveTo(30, -10, 10, -64, -52, -76); g.bezierCurveTo(-14, -52, -18, -30, -96, -36); g.bezierCurveTo(-40, -22, -44, -6, -120, 0); g.bezierCurveTo(-30, 10, 20, -16, 92, 2); g.fill(); g.restore(); } g.restore(); } },
  salpicado(g, W, H) { const r = rng(21); for (let i = 0; i < 150; i++) { const u = r() ** 1.6, x = W * (1 - u), y = H * (0.15 + r() * 0.75), s = (2 + r() * 20) * (1 - u * 0.7); g.beginPath(); g.ellipse(x, y, s * (1 + r()), s * 0.7, 0, 0, 7); g.fill(); } g.beginPath(); g.moveTo(W, H * 0.1); g.quadraticCurveTo(W * 0.72, H * 0.5, W, H * 0.98); g.fill(); },
  olas(g, W, H) { for (let k = 0; k < 3; k++) { g.globalAlpha = 1 - k * 0.27; g.beginPath(); const y0 = H * (0.76 - k * 0.2); g.moveTo(0, y0 + 26); for (let x = 0; x <= W; x += 8) g.lineTo(x, y0 + Math.sin(x / 42 + k * 1.7) * 15 - (x / W) * 16); for (let x = W; x >= 0; x -= 8) g.lineTo(x, y0 + 26 + Math.sin(x / 42 + k * 1.7 + 0.5) * 15 - (x / W) * 16); g.fill(); } },
  hortensias(g, W, H) { const r = rng(8); for (const [x, y, R] of [[0.86, 0.52, 62], [0.63, 0.66, 46], [0.44, 0.42, 54], [0.24, 0.64, 40], [0.09, 0.42, 32]]) for (let i = 0; i < 26; i++) { const a = i * 2.4, d = R * Math.sqrt(i / 26), px = W * x + Math.cos(a) * d, py = H * y + Math.sin(a) * d, s = R * 0.17; g.globalAlpha = 0.6 + r() * 0.4; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(px + Math.cos(k * 1.571 + i) * s * 0.7, py + Math.sin(k * 1.571 + i) * s * 0.7, s * 0.66, s * 0.5, k * 1.571 + i, 0, 7); g.fill(); } } },
  numero(g, W, H) { g.beginPath(); g.arc(W * 0.47, H * 0.54, 86, 0, 7); g.arc(W * 0.47, H * 0.54, 76, 0, 7, true); g.fill(); g.font = "italic 900 118px 'Avenir Next Condensed','DIN Condensed','Bahnschrift',Impact,sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('28', W * 0.46, H * 0.56); },
};
const cache = new Map();
export function vinylTexture(THREE, id) {
  if (typeof document === 'undefined') return null;
  if (!cache.has(id)) {
    const c = document.createElement('canvas'), pinta = DIBUJOS[id];
    c.width = pinta ? 512 : 4; c.height = pinta ? 256 : 4;
    const g = c.getContext('2d'); g.fillStyle = '#fff';
    if (pinta) pinta(g, 512, 256);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    cache.set(id, t);
  }
  return cache.get(id);
}
