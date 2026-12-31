// Lo que rodea a los edificios: calles de al lado, aceras con su contén, ríos,
// la cancha, los postes con sus cables y las banderitas.
import { RIO } from './layout.js';
import { pointAt, inShortcut, trackLength } from './track.js';
import { tramos, ANCHA } from './trackmesh.js';
import { matMundo } from './kit.js';
import { prepara, DE_FRENTE } from './luz.js';

function canvasTexture(THREE, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let suelos;
export function streetMesh(THREE, streets, track, rios = []) {
  const group = new THREE.Group();
  suelos ||= {};
  const cinta = (extra, y, mat, lineas = streets) => {
    if (!lineas.length) return;
    const pos = [];
    for (const [main, pts] of lineas) {
      const half = (main === 2 ? 5.6 : main ? 4.5 : 3.4) + extra;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const len = Math.hypot(bx - ax, bz - az) || 1;
        const ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz * half, nz = ux * half;
        const x0 = ax - ux * half * 0.6, z0 = az - uz * half * 0.6, x1 = bx + ux * half * 0.6, z1 = bz + uz * half * 0.6;
        pos.push(x0 + nx, 0, z0 + nz, x1 + nx, 0, z1 + nz, x1 - nx, 0, z1 - nz, x0 + nx, 0, z0 + nz, x1 - nx, 0, z1 - nz, x0 - nx, 0, z0 - nz);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = y; mesh.receiveShadow = true; mesh.layers.set(DE_FRENTE);       // lo plano no se refleja: taparía lo demás
    group.add(mesh);
  };
  // Los ríos: la orilla de arena y el agua por encima.
  const agua = rios.map((r) => [1, r]);
  suelos.agua ||= prepara(new THREE.MeshStandardMaterial({ color: 0x1d3a38, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide }), 'liso');
  cinta(RIO / 2 + 2, -0.115, matMundo(THREE, 'tierra', { escala: 3, tinte: 0xffe9c8 }), agua); cinta(RIO / 2 - 4.5, -0.09, suelos.agua, agua);
  cinta(1.7, -0.07, matMundo(THREE, 'acera', { escala: 2, moja: 0.7 }));
  cinta(0, 0.004, matMundo(THREE, 'asfalto', { escala: 2.6, tinte: 0xd8d4cc, moja: 0.8, relieve: 0.7 }));
  // La acera de la pista, con su contén de 12 cm. Donde entra una calle, baja.
  // En la autopista no hay: llega el monte.
  const rejas = new Map(), R = 24;
  for (const [main, pts] of streets) for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 12); for (let k = 0; k <= n; k++) { const key = `${Math.floor((ax + (bx - ax) * k / n) / R)},${Math.floor((az + (bz - az) * k / n) / R)}`; if (!rejas.has(key)) rejas.set(key, new Set()); rejas.get(key).add([ax, az, bx, bz, main ? 5 : 4]); } }
  const enCalle = (x, z, rumbo) => { for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const [ax, az, bx, bz, m] of rejas.get(`${Math.floor(x / R) + i},${Math.floor(z / R) + k}`) || []) { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1; if (Math.abs((dx * Math.sin(rumbo) + dz * Math.cos(rumbo)) / l) > 0.75) continue; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < m) return true; } return false; };
  const mat = matMundo(THREE, 'acera', { escala: 2, moja: 0.7 });
  group.userData.tramos = tramos(track).map((t) => {
    const pos = [], idx = [], n = Math.max(1, Math.round((t.hasta - t.desde) / 3.5));
    for (const lado of [-1, 1]) {
      const k0 = pos.length / 3; let hay = false;
      for (let i = 0; i <= n; i++) {
        const p = pointAt(track, t.desde + (i / n) * (t.hasta - t.desde)), rx = Math.cos(p.heading), rz = -Math.sin(p.heading), en = (l) => [p.x + rx * lado * l, p.z + rz * lado * l], l = p.w / 2, [mx, mz] = en(l + 2), y = enCalle(mx, mz, p.heading) || inShortcut(track, ...en(l + 0.6)) ? 0.012 : 0.12, va = p.w < ANCHA;
        for (const [o, h] of [[0.02, 0], [0.05, y], [4.4, y], [4.42, -0.2]]) { const [x, z] = en(l + o); pos.push(x, h, z); }
        if (i && va && hay) for (let j = 0; j < 3; j++) { const a = k0 + (i - 1) * 4 + j, b = a + 4; if (lado > 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
        hay = va;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const plano = g.toNonIndexed(); plano.computeVertexNormals(); g.dispose();
    const zona = new THREE.Mesh(plano, mat); zona.receiveShadow = true; zona.layers.set(DE_FRENTE); group.add(zona);
    return { zona, ...t };
  });
  return group;
}

// La cancha de colores junto al parque.
export function buildCourt(THREE, place) {
  const tex = canvasTexture(THREE, 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#2f7fb8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d9572f'; ctx.fillRect(78, 0, 100, 120); ctx.fillRect(78, h - 120, 100, 120);
    ctx.fillStyle = '#efb334'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 46, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.beginPath(); ctx.moveTo(8, h / 2); ctx.lineTo(w - 8, h / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 46, 0, 7); ctx.stroke();
    for (const [y, a] of [[24, 0], [h - 24, Math.PI]]) { ctx.beginPath(); ctx.arc(w / 2, y, 104, a, a + Math.PI); ctx.stroke(); }
  });
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(place.w, place.d), prepara(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), 'liso-m'));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.03;
  g.add(floor);
  const mat = prepara(new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.6 }), 'liso');
  for (const s of [-1, 1]) {
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 6), mat); poste.position.set(0, 1.7, s * (place.d / 2 - 0.6));
    const tabla = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.08), mat); tabla.position.set(0, 3.3, s * (place.d / 2 - 1.1));
    g.add(poste, tabla);
  }
  g.position.set(place.x, 0, place.z);
  g.rotation.y = place.rot;
  return g;
}

// Postes de luz con sus cables, por la acera izquierda. Delante del parque y
// de la iglesia no hay: taparían lo que se viene a ver.
let palos;
export function buildCables(THREE, track) {
  const total = trackLength(track), todo = new THREE.Group();
  palos ||= { palo: prepara(new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.9 }), 'liso'), cable: prepara(new THREE.LineBasicMaterial({ color: 0x050505 }), 'cable') };
  const n = Math.max(0, Math.ceil((total - 210) / 32));
  const poste = (i) => {
    const p = pointAt(track, 140 + i * 32), off = p.w / 2 + 3.7;
    const x = p.x + Math.cos(p.heading) * off, z = p.z - Math.sin(p.heading) * off;
    return i >= n || inShortcut(track, x, z) ? null : { x, z, h: p.heading };
  };
  todo.userData.tramos = [];
  for (const t of tramos(track)) {
    const mios = Array.from({ length: n }, (_, i) => i).filter((i) => 140 + i * 32 >= t.desde && 140 + i * 32 < t.hasta), buenos = mios.map(poste).filter(Boolean);
    if (!buenos.length) continue;
    const group = new THREE.Group();
    const palo = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.2, 9.4, 6), palos.palo, buenos.length);
    const cruz = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), palos.palo, buenos.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1);
    buenos.forEach((p, i) => {
      q.setFromAxisAngle(up, p.h);
      palo.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, 4.55, p.z), q, uno));
      cruz.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, 8.7, p.z), q, uno));
    });
    const pos = [];
    for (const i of mios) {
      const a = poste(i), b = poste(i + 1);
      if (!a || !b) continue;
      for (const [lat, y, comba] of [[-0.95, 8.8, 0.7], [0, 8.8, 0.85], [0.95, 8.8, 0.7], [0.1, 7.6, 1.05], [0.14, 7.4, 1.3], [0.05, 7.2, 0.85], [0.2, 6.9, 1.2]]) {
        const punto = (t) => [a.x + Math.cos(a.h) * lat + (b.x + Math.cos(b.h) * lat - a.x - Math.cos(a.h) * lat) * t, y - comba * 4 * t * (1 - t), a.z - Math.sin(a.h) * lat + (b.z - Math.sin(b.h) * lat - a.z + Math.sin(a.h) * lat) * t];
        for (let k = 0; k < 7; k++) pos.push(...punto(k / 7), ...punto((k + 1) / 7));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    palo.castShadow = cruz.castShadow = true; const hilos = new THREE.LineSegments(geo, palos.cable); hilos.layers.set(DE_FRENTE); group.add(palo, cruz, hilos);
    for (const o of group.children) o.userData.effect = 'lamps';
    todo.add(group); todo.userData.tramos.push({ zona: group, ...t });
  }
  return todo;
}

// Banderitas de fiesta de lado a lado de la calle.
let banderas;
export function buildBunting(THREE, track, sitios) {
  const pos = [], col = [], colores = [[0.80, 0.03, 0.05], [0.95, 0.95, 0.95], [0.02, 0.10, 0.45], [1, 0.55, 0.02], [0.03, 0.42, 0.14]];
  const linea = [];
  sitios.forEach((along, k) => {
    const p = pointAt(track, along), half = p.w / 2 + 3.4, cx = Math.cos(p.heading), cz = -Math.sin(p.heading), sesgo = (k % 2 ? 1 : -1) * 2.5;
    const punto = (t) => { const l = -half + 2 * half * t; return [p.x + cx * l + Math.sin(p.heading) * sesgo * (t - 0.5) * 2, 7.6 - 1.5 * 4 * t * (1 - t), p.z + cz * l + Math.cos(p.heading) * sesgo * (t - 0.5) * 2]; };
    const n = 30;
    for (let i = 0; i < n; i++) {
      const a = punto(i / n), b = punto((i + 0.72) / n), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.62, (a[2] + b[2]) / 2], c = colores[(i + k) % 5];
      pos.push(...a, ...b, ...m); col.push(...c, ...c, ...c);
      linea.push(...punto(i / n), ...punto((i + 1) / n));
    }
    for (const t of [0, 1]) linea.push(...punto(t), punto(t)[0], -0.1, punto(t)[2]);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const cuerda = new THREE.BufferGeometry(); cuerda.setAttribute('position', new THREE.Float32BufferAttribute(linea, 3));
  const g = new THREE.Group();
  banderas ||= [prepara(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 'liso-v'), prepara(new THREE.LineBasicMaterial({ color: 0x080706 }), 'cable')];
  g.add(new THREE.Mesh(geo, banderas[0]), new THREE.LineSegments(cuerda, banderas[1]));
  for (const o of g.children) o.userData.effect = 'gente';
  return g;
}

// Tierra y yerba.
export function buildGround(THREE) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), matMundo(THREE, 'tierra', { escala: 3.4 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.14; ground.receiveShadow = true; ground.layers.set(DE_FRENTE);
  return ground;
}
