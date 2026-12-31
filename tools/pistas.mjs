// Reparte casas, plantas y gente a lo largo de cada pista larga y la guarda en
// carros/pistas, y deja en carros/js/pistas.js el índice para el menú.
//
// Uso, después de tools/pistas.py o de tocar layout.js:  node tools/pistas.mjs [id]
import { readFileSync, writeFileSync } from 'node:fs';
import { cityLayout, packLayout, footprint, rectPoints, rectsTouch } from '../carros/js/layout.js';
import { pistaLarga, nearest, pointAt } from '../carros/js/track.js';
import { BONAO_PLACES, BONAO_POINTS } from '../carros/js/bonao.js';

const crudo = JSON.parse(readFileSync(new URL('../tmp/pistas.json', import.meta.url), 'utf8'));
const AVISO = '// Generado por tools/pistas.py y tools/pistas.mjs; no editar a mano.\n// Datos © colaboradores de OpenStreetMap (ODbL).\n';

// Los lugares conocidos que caen cerca, corridos lo justo para no pisar la pista.
export function lugares(track) {
  const out = [];
  for (const p of BONAO_PLACES) {
    const n = nearest(track, p.x, p.z);
    if (n.dist > 200) continue;
    const q = pointAt(track, n.along), l = n.dist || 1, ux = (p.x - q.x) / l, uz = (p.z - q.z) / l;
    for (let s = 0; s <= 24; s += 2) {
      const o = { ...p, x: Math.round((p.x + ux * s) * 10) / 10, z: Math.round((p.z + uz * s) * 10) / 10 }, f = footprint(o);
      if (rectPoints(f, 2).some(([x, z]) => { const m = nearest(track, x, z); return m.dist < m.w / 2 + 2; }) || out.some((r) => rectsTouch(footprint(r), f))) continue;
      out.push(o); break;
    }
  }
  return out;
}

const solo = process.argv[2];
for (const d of crudo) {
  if (solo && solo !== d.id) continue;
  const track = pistaLarga(d), places = lugares(track), t0 = Date.now();
  const all = cityLayout(track, d.calles, places, d.edificios, { campo: true, rios: d.rios });
  const { edificios, ...resto } = d;
  writeFileSync(new URL(`../carros/pistas/${d.id}.js`, import.meta.url), `${AVISO}export default ${JSON.stringify({ ...resto, places, ciudad: packLayout(all, 10) })};\n`);
  console.log(d.id, Object.entries(all).map(([k, v]) => `${k} ${v.length}`).join(', '), '|', places.map((p) => p.id).join(' '), `${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
// El dibujo de cada una para las tarjetas del menú: unos pocos puntos.
const dibujo = (ps, abierta) => { const k = Math.max(1, Math.round(ps.length / 70)); return ps.filter((_, i) => i % k === 0 || (abierta && i === ps.length - 1)).map(([x, z]) => [Math.round(-x), Math.round(z)]); };
const indice = [...crudo.map((d) => ({ id: d.id, nombre: d.nombre, desc: d.desc, abierta: d.abierta, vueltas: pistaLarga(d).largo < 7000 && !d.abierta ? 2 : 1, km: Math.round(pistaLarga(d).largo / 100) / 10, dibujo: dibujo(d.puntos, d.abierta) })),
  { id: 'centro', nombre: 'Centro de Bonao', desc: 'La corta: pura esquina', abierta: false, vueltas: 3, km: 1.9, dibujo: dibujo(BONAO_POINTS.map((p) => [p.x, p.z]), false) }];
writeFileSync(new URL('../carros/js/pistas.js', import.meta.url), `${AVISO}export const PISTAS = ${JSON.stringify(indice)};\n`);
