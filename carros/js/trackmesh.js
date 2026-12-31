// La pista en 3D, a partir de la misma línea central por la que se rueda.
// Todo sale de geometría y de texturas dibujadas aquí: ni un archivo.
import { pointAt, trackLength, inShortcut } from './track.js';
import { matCalle, matMundo } from './kit.js';
import { prepara, DE_FRENTE } from './luz.js';

// `desde` y `hasta` recortan el trozo: las pistas largas se dibujan por tramos,
// para que solo cueste lo que se tiene cerca. `lados` junta varias cintas.
export function ribbon(THREE, track, fromLat, toLat, y, { step = 7, uRepeat = 1, vScale = 0.06, desde = 0, hasta = trackLength(track), lados = [1], cal = false } = {}) {
  const cuts = Math.max(desde || hasta < trackLength(track) ? 1 : 8, Math.round((hasta - desde) / step));
  const pos = [], uv = [], idx = [], dato = [];
  for (const lado of lados) for (let i = 0; i <= cuts; i++) {
    const along = desde + (i / cuts) * (hasta - desde);
    const p = pointAt(track, along);
    const rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
    let a = lado * (typeof fromLat === 'function' ? fromLat(p) : fromLat);
    let b = lado * (typeof toLat === 'function' ? toLat(p) : toLat);
    if (a > b) [a, b] = [b, a];       // siempre en el mismo sentido: cara arriba
    const k = pos.length / 3;
    pos.push(p.x + rx * a, y, p.z + rz * a);
    pos.push(p.x + rx * b, y, p.z + rz * b);
    uv.push(0, along * vScale, uRepeat, along * vScale);
    if (cal) dato.push(a, along, p.w / 2, b, along, p.w / 2);
    if (i < cuts) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (cal) geo.setAttribute('cal', new THREE.Float32BufferAttribute(dato, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// La barrera de la autopista: el perfil de siempre en hormigón, extendido.
const PERFIL = [[0, 0], [0, 0.08], [0.17, 0.32], [0.21, 0.86], [0.37, 0.86], [0.41, 0.32], [0.58, 0.08], [0.58, 0]];
export const ANCHA = 19.5;       // desde aquí es autopista
function barrera(THREE, track, desde, hasta) {
  const cuts = Math.max(1, Math.round((hasta - desde) / 7)), pos = [], idx = [], K = PERFIL.length;
  for (const lado of [-1, 1]) {
    const k0 = pos.length / 3, abre = [];
    for (let i = 0; i <= cuts; i++) {
      const p = pointAt(track, desde + (i / cuts) * (hasta - desde)), rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
      for (const [o, y] of PERFIL) { const l = lado * (p.w / 2 + 0.45 + o); pos.push(p.x + rx * l, y, p.z + rz * l); }
      const l = lado * (p.w / 2 + 0.6); abre.push(p.w < ANCHA || !!inShortcut(track, p.x + rx * l, p.z + rz * l));
    }
    for (let i = 0; i < cuts; i++) if (!abre[i] && !abre[i + 1]) for (let j = 0; j < K - 1; j++) { const a = k0 + i * K + j, b = a + K; if (lado > 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const plano = g.toNonIndexed(); plano.computeVertexNormals(); g.dispose();
  return plano;
}

// Los tramos de una pista: de dónde a dónde, y dónde está su centro.
const TRAMO = 480;
export function tramos(track) {
  const total = trackLength(track), n = Math.max(1, Math.round(total / TRAMO));
  return Array.from({ length: n }, (_, i) => {
    const desde = (i / n) * total, hasta = ((i + 1) / n) * total, p = pointAt(track, (desde + hasta) / 2);
    return { desde, hasta, x: p.x, z: p.z, r: (hasta - desde) / 2 + 20 };
  });
}

function paintTexture(THREE, draw, w = 256, h = 256, repeat = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// El asfalto, los bordillos y la barrera se pintan una vez y sirven para todas
// las pistas.
let comunes;
function materialesPista(THREE) {
  if (comunes) return comunes;
  return (comunes = {
    calle: matCalle(THREE), barrera: matMundo(THREE, 'concreto', { escala: 2.6, moja: 0.6 }), raya: prepara(new THREE.MeshStandardMaterial({ color: 0xc78a06, roughness: 0.7 }), 'liso'),
    poste: prepara(new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.9 }), 'liso'), fierro: prepara(new THREE.MeshStandardMaterial({ color: 0x33363a, roughness: 0.5, metalness: 0.6 }), 'liso'),
    foco: prepara(new THREE.MeshStandardMaterial({ color: 0x9a9a92, roughness: 0.4 }), 'foco', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(26.,15.,6.5)*uNoche;'); }),
    meta: prepara(new THREE.MeshStandardMaterial({ roughness: 0.75, map: paintTexture(THREE, (ctx, w, h) => {
      for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { ctx.fillStyle = ((x / 16 + y / 16) % 2) ? '#15171c' : '#d8d8d2'; ctx.fillRect(x, y, 16, 16); }
    }, 128, 32, [6, 1]) }), 'liso-m'),
  });
}

export function buildTrack(THREE, track, effects = {}) {
  const group = new THREE.Group();
  const total = trackLength(track), M = materialesPista(THREE);
  const faroles = (group.userData.faroles = []);
  group.userData.materiales = M;
  group.userData.tramos = [];

  // Farolas: una cada 38 m, a un lado y a otro.
  const farolas = Math.round(total / 38);
  for (const t of tramos(track)) {
    const g = new THREE.Group();
    group.add(g);
    group.userData.tramos.push({ zona: g, ...t });
    const calle = new THREE.Mesh(ribbon(THREE, track, (p) => -p.w / 2 - (p.w > ANCHA ? 0.5 : 0.02), (p) => p.w / 2 + (p.w > ANCHA ? 0.5 : 0.02), 0.02, { desde: t.desde, hasta: t.hasta, cal: true }), M.calle);
    calle.userData.asfalto = true; calle.receiveShadow = true; calle.renderOrder = 20; g.add(calle);
    const b = barrera(THREE, track, t.desde, t.hasta);
    if (b) { const m = new THREE.Mesh(b, M.barrera); m.userData.barrier = true; m.castShadow = m.receiveShadow = true; g.add(m); }

    // Postes de concreto con su brazo hacia la calle y el foco en la punta.
    const mias = Array.from({ length: farolas }, (_, i) => i).filter((i) => { const a = (i / farolas) * total; return a >= t.desde && a < t.hasta; });
    if (!mias.length) continue;
    const palo = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.16, 8, 10), M.poste, mias.length), brazo = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), M.fierro, mias.length), caja = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.12, 0.75), M.fierro, mias.length), foco = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.55), M.foco, mias.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    mias.forEach((i, n) => {
      const p = pointAt(track, (i / farolas) * total), side = i % 2 ? 1 : -1, rx = Math.cos(p.heading), rz = -Math.sin(p.heading), l0 = p.w / 2 + 1.25, l1 = p.w / 2 - 1.1, en = (l, y) => v.set(p.x + rx * side * l, y, p.z + rz * side * l);
      palo.setMatrixAt(n, m.compose(en(l0, 4), q.identity(), s));
      brazo.setMatrixAt(n, m.compose(en((l0 + l1) / 2, 7.95), q.setFromEuler(e.set(0, p.heading, Math.PI / 2 + side * 0.09, 'YXZ')), new THREE.Vector3(1, l0 - l1, 1)));
      q.setFromEuler(e.set(0, p.heading + Math.PI / 2, 0, 'YXZ')); caja.setMatrixAt(n, m.compose(en(l1, 8.1), q, s));
      foco.setMatrixAt(n, m.compose(en(l1, 8.03), q.setFromEuler(e.set(Math.PI / 2, p.heading + Math.PI / 2, 0, 'YXZ')), s)); faroles.push([v.x, 8.0, v.z]);
    });
    palo.castShadow = brazo.castShadow = true;
    for (const o of [palo, brazo, caja, foco]) { o.computeBoundingSphere(); g.add(o); }
  }

  // Atajos: mismo asfalto, con la raya amarilla de "por aquí se puede".
  for (const s of track.shortcuts) {
    const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
    const len = Math.hypot(dx, dz);
    const geo = new THREE.PlaneGeometry(s.w, len), pp = geo.attributes.position; geo.setAttribute('cal', new THREE.Float32BufferAttribute(Array.from({ length: pp.count }, (_, i) => [pp.getX(i), pp.getY(i), 99]).flat(), 3));
    const mesh = new THREE.Mesh(geo, M.calle); mesh.receiveShadow = true; mesh.renderOrder = 20;
    mesh.userData.asfalto = true;
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.atan2(dx, dz);
    mesh.position.set((s.a.x + s.b.x) / 2, 0.025, (s.a.z + s.b.z) / 2);
    group.add(mesh);
    for (const side of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.25, len), M.raya);
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = Math.atan2(dx, dz);
      const nx = dz / len, nz = -dx / len;
      line.position.set((s.a.x + s.b.x) / 2 + nx * side * s.w / 2, 0.035, (s.a.z + s.b.z) / 2 + nz * side * s.w / 2);
      group.add(line);
    }
  }

  // Meta. En las que van de un punto a otro, la salida también se pinta.
  for (const along of track.abierta ? [track.salida, track.meta] : [0]) {
    const start = pointAt(track, along);
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(start.w, 2.4), M.meta); grid.receiveShadow = true; grid.renderOrder = 21; grid.layers.set(DE_FRENTE);
    grid.rotation.x = -Math.PI / 2;
    grid.rotation.z = start.heading;
    grid.position.set(start.x, 0.06, start.z);
    group.add(grid);
  }

  applyTrackEffects(group, effects);
  return group;
}

// Lo pintado y lo atornillado en el asfalto: parrilla, flechas, pasos de cebra,
// tapas de alcantarilla y BONAO en grande antes de la meta. Una sola malla.
function laminaPintada(THREE) {
  const tex = paintTexture(THREE, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const blanco = 'rgba(196,193,180,0.62)';
    ctx.fillStyle = blanco; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "900 200px 'Avenir Next Condensed','DIN Condensed','Bahnschrift','Arial Narrow',sans-serif"; ctx.fillText('BONAO', 256, 140, 490);
    // flecha
    ctx.beginPath(); ctx.moveTo(64, 268); ctx.lineTo(112, 350); ctx.lineTo(80, 350); ctx.lineTo(80, 500); ctx.lineTo(48, 500); ctx.lineTo(48, 350); ctx.lineTo(16, 350); ctx.fill();
    // cajón de salida
    ctx.fillRect(140, 268, 104, 12); ctx.fillRect(140, 268, 12, 70); ctx.fillRect(232, 268, 12, 70);
    // tapa
    ctx.fillStyle = '#34363c'; ctx.beginPath(); ctx.arc(320, 320, 50, 0, 7); ctx.fill(); ctx.strokeStyle = '#6d7078'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(320, 320, 44, 0, 7); ctx.stroke();
    ctx.lineWidth = 4; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(320 - 32, 320 + i * 13); ctx.lineTo(320 + 32, 320 + i * 13); ctx.stroke(); }
    // cebra
    ctx.fillStyle = blanco; for (let i = 0; i < 4; i++) ctx.fillRect(384 + i * 32 + 6, 268, 19, 236);
    // desgaste
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 5200; i++) { ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.75})`; ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 4); }
  }, 512, 512);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 8;
  return tex;
}

let pintado;
export function pintura(THREE, track) {
  pintado ||= prepara(new THREE.MeshStandardMaterial({ map: laminaPintada(THREE), roughness: 0.7, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'liso-m');
  const largo = track.id !== 'centro' && track.total > 2500;
  const cada = (desde, paso) => Array.from({ length: Math.max(0, Math.ceil((track.total - desde - 60) / paso)) }, (_, i) => desde + i * paso);
  const pos = [], uv = [], total = trackLength(track);
  const CELDA = { bonao: [0, 0, 512, 256], flecha: [0, 256, 128, 512], cajon: [132, 260, 252, 346], tapa: [264, 264, 376, 376], cebra: [384, 262, 512, 508] };
  const pon = (que, along, lat, ancho, largo) => {
    const [x0, y0, x1, y1] = CELDA[que], p = pointAt(track, along), f = [Math.sin(p.heading), Math.cos(p.heading)], l = [Math.cos(p.heading), -Math.sin(p.heading)];
    // Quien viene conduciendo lo lee derecho: su derecha es -lat.
    const q = [[1, -1], [-1, -1], [-1, 1], [1, 1]].map(([s, t]) => [p.x + l[0] * (lat + (s * ancho) / 2) + f[0] * (t * largo) / 2, 0, p.z + l[1] * (lat + (s * ancho) / 2) + f[1] * (t * largo) / 2]);
    const t = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]].map(([x, y]) => [x / 512, 1 - y / 512]);
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); uv.push(...t[i]); }
  };
  for (let i = 0; i < 6; i++) pon('cajon', track.salida - 3.4 - i * 7.5, (i % 2 ? 1 : -1) * 3.4, 2.9, 2.4);
  pon('bonao', track.salida + 14, 0, 7.4, 5);
  for (const a of largo ? cada(260, 240) : [150, 470, 610, 830, 1090, 1240, 1520, 1700]) for (const s of [-1, 1]) pon('flecha', a, s * 3.5, 1.5, 4.6);
  for (const a of largo ? cada(340, 610).filter((x) => pointAt(track, x).w < 19) : [96, 345, 1385]) for (let i = 0; i < 3; i++) pon('cebra', a, (i - 1) * 4.4, 4.4, 3.4);
  for (let a = 40, i = 0; a < total; a += 67 + ((i * 37) % 41), i++) pon('tapa', a, ((i * 53) % 90) / 10 - 4.5, 1.1, 1.1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, pintado); mesh.receiveShadow = true; mesh.renderOrder = 21; mesh.layers.set(DE_FRENTE);
  mesh.position.y = 0.034;
  return mesh;
}

// Enciende o apaga lo que sobra, con la carrera en marcha.
export function applyTrackEffects(group, effects = {}) {
  group.traverse((o) => {
    if (o.userData.effect === 'neon') o.visible = effects.neon !== false;
    else if (o.userData.effect === 'gente') o.visible = (effects.particles ?? 1) > 0.4;
    else if (o.userData.effect === 'lamps') o.visible = (effects.lamps ?? 1) > 0.5;
  });
}
