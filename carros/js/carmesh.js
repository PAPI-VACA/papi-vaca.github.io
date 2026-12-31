// El coche. La forma viene modelada en Blender (tools/coche.py) en dos
// versiones, de cerca y de lejos; aquí se monta, se pinta y se le cambian las
// llantas, el alerón, las rayas y el vinilo.

import { vestirMateriales } from './carfx.js';
import { vinylTexture } from './vinyls.js';
import { FABRICA, colorDe } from './garage.js';
import { DE_FRENTE, EN_REFLEJO, prepara } from './luz.js';

export const WHEEL = { radius: 0.345, x: 0.80, frontZ: 1.34, rearZ: -1.34 };

// ------------------------------------------------------------- los modelos --
const models = {};
export function setModels(all) { Object.assign(models, all); }

export function parseModel(buffer) {
  const len = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len)));
  const base = 4 + len;
  const size = head.scale || 1000;
  const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const scaled = (Type, offset, n, k) => Float32Array.from(new Type(buffer, base + offset, n), (v) => v / k);
  return {
    panels: head.panels || [],
    shadows: head.shadows || {},
    parts: head.parts.map((p) => ({
      group: p.group,
      mat: p.mat,
      position: scaled(Int16Array, p.pos, p.verts * 3, size),
      normal: scaled(Int8Array, p.nor, p.verts * 3, 127),
      uv: p.uv === undefined ? null : scaled(Int16Array, p.uv, p.verts * 2, 1000),
      color: p.col === undefined ? null : Float32Array.from(new Uint8Array(buffer, base + p.col, p.verts * 3), linear),
      index: new Uint16Array(buffer.slice(base + p.idx, base + p.idx + p.tris * 6)),
    })),
  };
}

export async function loadModels(base = './models/') {
  const names = Object.keys(CARS).flatMap((id) => [id, id + '-lejos']);
  setModels(Object.fromEntries(await Promise.all(names.map(async (n) => {
    const res = await fetch(base + n + '.bin');
    if (!res.ok) throw new Error(`no llegó el modelo ${n} (${res.status})`);
    return [n, parseModel(await res.arrayBuffer())];
  }))));
}

// De lejos, todo lo que no es pintura va en una sola pieza con el color en los
// vértices: ruedas, cristales, faros y chapa negra. De veinte pasadas a cinco.
const TINTES = { dark: 0x101216, glass: 0x090d12, chrome: 0x8d9098, head: 0xfff6dc, tail: 0x8a0a14, gloss: 0x070708, steel: 0x8f8b86, lupa: 0xaab4c0, rubber: 0x0b0c0e, white: 0xf1f3f5, caliper: 0xd8232a };
const DE_SERIE = /^(body|detail|tyre|disc|caliper|rim_)/;      // lo que lleva todo carro
const lejanos = new WeakMap();
function resto(THREE, model) {
  if (lejanos.has(model)) return lejanos.get(model);
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  const junta = (p, side, wx, wy, wz) => {
    const base = pos.length / 3;
    c.setHex(TINTES[p.mat]);
    for (let i = 0; i < p.position.length; i += 3) {
      pos.push(p.position[i] * side + wx, p.position[i + 1] + wy, p.position[i + 2] * side + wz);
      nor.push(p.normal[i] * side, p.normal[i + 1], p.normal[i + 2] * side);
      col.push(c.r, c.g, c.b);
    }
    for (const i of p.index) idx.push(base + i);
  };
  for (const p of model.parts) {
    if (!TINTES[p.mat] || !DE_SERIE.test(p.group)) continue;
    const rueda = p.group === 'tyre' || p.group === 'disc' || p.group.startsWith('rim_');
    if (!rueda) junta(p, 1, 0, 0, 0);
    else if (!p.group.startsWith('rim_') || p.group === 'rim_calle') for (const s of [-1, 1]) for (const z of [WHEEL.frontZ, WHEEL.rearZ]) junta(p, s, s * WHEEL.x, WHEEL.radius, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  lejanos.set(model, g);
  return g;
}

// La geometría se comparte entre todos los coches iguales.
const geometries = new WeakMap();
export function geometry(THREE, part) {
  let g = geometries.get(part);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(part.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(part.normal, 3));
    if (part.color) g.setAttribute('color', new THREE.BufferAttribute(part.color, 3));
    if (part.uv) g.setAttribute('uv', new THREE.BufferAttribute(part.uv, 2));
    g.setIndex(new THREE.BufferAttribute(part.index, 1));
    geometries.set(part, g);
  }
  return g;
}

function materials(THREE) {
  const std = (o) => new THREE.MeshStandardMaterial(o), fis = (o) => new THREE.MeshPhysicalMaterial(o);
  const list = {
    paint: fis({ color: 0x0f9d5c, metalness: 0.5, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.02 }),
    glass: fis({ color: 0x05070a, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0 }),
    gloss: fis({ color: 0x070708, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide }),
    lens: fis({ color: 0x0a0c10, roughness: 0.02, transparent: true, opacity: 0.2, clearcoat: 1 }),
    dark: std({ color: 0x0a0a0b, roughness: 0.75, side: THREE.DoubleSide }),
    rim: std({ color: 0xd8dee8, metalness: 1, roughness: 0.2, side: THREE.DoubleSide }),
    chrome: std({ color: 0xc8c8cc, metalness: 1, roughness: 0.12, side: THREE.DoubleSide }),
    steel: std({ color: 0xa09c98, metalness: 1, roughness: 0.32 }),
    lupa: std({ color: 0xaab4c0, metalness: 0.5, roughness: 0.08 }),
    head: new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false }),
    tail: new THREE.MeshBasicMaterial({ color: 0x9c1023, fog: false }),
    white: std({ color: 0xd8d6cc, roughness: 0.5, side: THREE.DoubleSide }),
    stripe: std({ color: 0xf4f6f8, roughness: 0.22, metalness: 0.1 }),
    rubber: std({ color: 0x0c0c0d, roughness: 0.85 }),
    lejos: std({ vertexColors: true, roughness: 0.32, metalness: 0.1, side: THREE.DoubleSide }),
    caliper: std({ color: 0xa00d06, roughness: 0.3 }),
  };
  for (const [name, m] of Object.entries(list)) m.name = name;
  return list;
}
let shadowCache;
function shadowTexture(THREE) {
  if (shadowCache !== undefined) return shadowCache;
  if (typeof document === 'undefined') return (shadowCache = null);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
  for (const [t, a] of [[0, 0.85], [0.55, 0.7], [0.8, 0.25], [1, 0]]) g.addColorStop(t, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return (shadowCache = new THREE.CanvasTexture(c));
}
// Proyecta la sombra sin verse.
let sombraMat;

// Dónde acaba el capó y dónde empieza el techo de cada carro, para pintarlos.
const MEDIDAS = { relampago: [0.8, 1.12], cometa: [0.9, 1.24], vortice: [1.02, 1.03], trueno: [0.56, 1.18] };
export function buildCar(THREE, look = {}) {
  const id = models[look.model] ? look.model : 'relampago';
  if (!models[id]) throw new Error('los modelos de los coches no están cargados');
  const mats = materials(THREE);
  const calle = vestirMateriales(THREE, mats, MEDIDAS[id]);
  const group = new THREE.Group();
  const parts = { calle, mats, wheels: [], front: [], stripes: [], near: [], far: [], paint: mats.paint, tailMat: mats.tail };
  group.userData.model = id;
  const wheels = [[-1, WHEEL.frontZ], [1, WHEEL.frontZ], [-1, WHEEL.rearZ], [1, WHEEL.rearZ]].map(([side, z]) => {
    const wheel = new THREE.Group();
    const rim = new THREE.Group();
    wheel.add(rim);
    wheel.userData = { rim, side };
    wheel.position.set(side * WHEEL.x, WHEEL.radius, z);
    group.add(wheel);
    parts.wheels.push(wheel);
    if (z > 0) parts.front.push(wheel);
    return wheel;
  });

  for (const [level, name] of [['near', id], ['far', id + '-lejos']]) {
    const add = (parent, part) => {
      const mesh = new THREE.Mesh(geometry(THREE, part), part.group.startsWith('rim_') ? mats.rim : mats[part.mat]);
      parent.add(mesh);
      parts[level].push(mesh);
      mesh.layers.set(level === 'far' ? EN_REFLEJO : DE_FRENTE); mesh.receiveShadow = !mesh.material.transparent;
      return mesh;
    };
    if (level === 'far') {
      const mesh = new THREE.Mesh(resto(THREE, models[name]), mats.lejos);
      mesh.layers.set(EN_REFLEJO); mesh.receiveShadow = true;
      group.add(mesh);
      parts.far.push(mesh);
      parts.resto = mesh.geometry;
    }
    for (const part of models[name].parts) {
      if (part.group === 'decal' || (level === 'far' && part.mat === 'lens') || (level === 'far' && ((DE_SERIE.test(part.group) && TINTES[part.mat]) || /^(kit|toma)_/.test(part.group)))) continue;
      if (part.group === 'tyre' || part.group === 'disc' || part.group === 'caliper' || part.group.startsWith('rim_')) {
        for (const wheel of wheels) {
          // La rueda está modelada mirando a la derecha; a la izquierda se gira.
          const mesh = add(part.group.startsWith('rim_') ? wheel.userData.rim : wheel, part);
          if (wheel.userData.side < 0) mesh.rotation.y = Math.PI;
          if (part.group.startsWith('rim_')) mesh.userData.rimStyle = part.group.slice(4);
        }
        continue;
      }
      const mesh = add(group, part);
      if (part.group === 'stripe') parts.stripes.push(mesh);
      else if (!DE_SERIE.test(part.group)) mesh.userData.pieza = part.group;
      if (level === 'near' && part.mat === 'white') parts.placa = mesh;
      if (level === 'near' && part.group === 'body' && part.mat === 'paint' && (!parts.body || part.position.length > parts.body.geometry.attributes.position.array.length)) parts.body = mesh;
      if (level === 'near' && part.group === 'body' && part.mat === 'glass') parts.glass = mesh.geometry;
    }
  }

  // La sombra la hace la versión ligera, que de lejos es la misma silueta.
  sombraMat ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (const g of [parts.resto, ...parts.far.filter((m) => !m.userData.pieza && m.material === mats.paint).map((m) => m.geometry)]) { const s = new THREE.Mesh(g, sombraMat); s.castShadow = true; s.layers.set(DE_FRENTE); s.userData.sombra = true; group.add(s); }
  // Y el oscuro de debajo, que lo pega al suelo aunque no haya sol.
  const shadowMap = shadowTexture(THREE);
  if (shadowMap) {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 5.1), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, fog: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.05; shadow.renderOrder = 21; shadow.userData.luz = true; shadow.layers.set(DE_FRENTE);
    group.add(shadow);
  }

  // El neón de debajo: dos manchas de luz en el suelo.
  if (typeof document !== 'undefined') {
    const mat = new THREE.MeshBasicMaterial({ map: neonTexture(THREE), color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const pos = [], uv = [];
    for (const [w, d] of [[4.4, 7.4]]) for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) { pos.push((x * w) / 2, 0, (z * d) / 2); uv.push((x + 1) / 2, (z + 1) / 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    parts.neon = new THREE.Mesh(g, mat); parts.neon.position.y = 0.075; parts.neon.renderOrder = 22; parts.neon.userData.luz = true; parts.neon.layers.set(DE_FRENTE);
    group.add(parts.neon);
    // La placa, con lo que escriba el dueño.
    if (parts.placa) {
      parts.placa.geometry.computeBoundingBox(); const b = parts.placa.geometry.boundingBox;
      const letra = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.118), new THREE.MeshStandardMaterial({ roughness: 0.5 }));
      letra.position.set(0, (b.min.y + b.max.y) / 2, b.min.z - 0.004); letra.rotation.set(0, Math.PI, 0); letra.layers.set(DE_FRENTE); prepara(letra.material, 'placa');
      group.add(letra); parts.near.push(letra); parts.letra = letra;
    }
  }

  group.userData.parts = parts;
  group.userData.detail = true;
  applyLook(THREE, group, look);
  return group;
}

// La luz del neón en el piso: un rectángulo que se difumina, no un disco.
let neonT;
function neonTexture(THREE) {
  if (neonT) return neonT;
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = Math.abs(x / (n - 1) - 0.5) * 2, v = Math.abs(y / (n - 1) - 0.5) * 2, r = Math.hypot(Math.max(0, u - 0.30) / 0.70, Math.max(0, v - 0.52) / 0.48), a = Math.max(0, 1 - r) ** 2.4; d.fill(255 * a, (y * n + x) * 4, (y * n + x) * 4 + 4); }
  neonT = new THREE.DataTexture(d, n, n); neonT.magFilter = neonT.minFilter = THREE.LinearFilter; neonT.needsUpdate = true;
  return neonT;
}
let halo;
export function haloTexture(THREE) {
  if (halo) return halo;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [[0, 1], [0.3, 0.45], [0.65, 0.12], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return (halo = new THREE.CanvasTexture(c));
}
const placas = new Map();
function placaTexture(THREE, texto) {
  if (!placas.has(texto)) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 72;
    const g = c.getContext('2d'); g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, 256, 72); g.strokeStyle = '#1c3f94'; g.lineWidth = 7; g.strokeRect(4, 4, 248, 64);
    g.fillStyle = '#16181f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "800 56px 'DIN Condensed','Avenir Next Condensed','Bahnschrift',sans-serif"; g.fillText(texto, 128, 39, 228);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (placas.size > 12) placas.clear();
    placas.set(texto, t);
  }
  return placas.get(texto);
}

// Qué se ve: el modelo de cerca o el de lejos, con las piezas elegidas.
function refresh(group) {
  const parts = group.userData.parts, look = group.userData.look || {}, near = group.userData.detail;
  const lleva = (p) => p === { alto: 'spoiler', cola: 'spoiler_cola', doble: 'spoiler_doble', gt: 'spoiler_gt' }[look.spoiler]
    || p === `kit_${look.kit}` || (p === 'toma_capo' && ['capo', 'dos'].includes(look.scoop)) || (p === 'toma_techo' && ['techo', 'dos'].includes(look.scoop));
  // La ligera siempre está puesta para los reflejos; de frente sale solo de lejos.
  for (const [list, on] of [[parts.near, near], [parts.far, true]]) for (const mesh of list) {
    let visible = on;
    if (mesh.userData.rimStyle) visible &&= mesh.userData.rimStyle === look.wheels;
    if (mesh.userData.pieza) visible &&= lleva(mesh.userData.pieza);
    if (parts.stripes.includes(mesh)) visible &&= look.vinyl === 'rayas';
    mesh.visible = visible;
    if (list === parts.far) { if (near) mesh.layers.disable(DE_FRENTE); else mesh.layers.enable(DE_FRENTE); }
  }
}

// De lejos, los detalles pequeños no se ven y sí cuestan.
export function setDetail(group, on) {
  if (group.userData.detail === on) return;
  group.userData.detail = on;
  refresh(group);
}

const ACABADOS = { brillante: [0.4, 0.36, 1, 1], metal: [0.85, 0.34, 1, 1.15], mate: [0.05, 0.74, 0, 0.8], perla: [0.6, 0.26, 1, 1.15], cromo: [1, 0.04, 1, 1.25] };

export function applyLook(THREE, group, nuevo = {}) {
  const parts = group.userData.parts;
  if (!parts) return group;
  const id = group.userData.model, look = { ...FABRICA[id], ...(group.userData.look || {}), ...nuevo };
  delete look.model;
  const u = parts.calle, pinta = colorDe('paint', look.paint) ?? 0x0f9d5c;
  parts.paint.color.setHex(pinta);
  const [metalness, roughness, clearcoat, env] = ACABADOS[look.finish] || ACABADOS.brillante;
  Object.assign(parts.paint, { metalness, roughness, envMapIntensity: env });
  parts.barniz = clearcoat;
  parts.paint.clearcoat = parts.sinBarniz ? 0 : clearcoat;
  u.uPerla.value = look.finish === 'perla' ? 1 : 0;
  const zona = (campo, eje, color) => { const c = colorDe(campo, look[campo]); u.uZonas.value[eje] = c === undefined ? 0 : 1; if (c !== undefined) color.value.setHex(c); };
  zona('hood', 'x', u.uCapo); zona('roof', 'y', u.uTecho);
  u.uVin1.value = vinylTexture(THREE, look.vinyl); u.uVin2.value = vinylTexture(THREE, look.vinyl2);
  u.uTexto.value.set(look.vinyl === 'numero' ? 1 : 0, look.vinyl2 === 'numero' ? 1 : 0);
  u.uVin1C.value.setHex(colorDe('vinylColor', look.vinylColor) ?? 0xffffff); u.uVin2C.value.setHex(colorDe('vinyl2Color', look.vinyl2Color) ?? 0xffffff);
  const m = parts.mats;
  m.stripe.color.setHex(colorDe('vinylColor', look.vinylColor) ?? 0xffffff);
  m.rim.color.setHex(look.rim === 'igual' ? 0x9a9ea6 : colorDe('rim', look.rim) ?? 0x9a9ea6); m.rim.metalness = look.rim === 'igual' ? 1 : 0.45; m.rim.roughness = look.rim === 'igual' ? 0.2 : 0.35;
  m.glass.color.setHex(colorDe('tint', look.tint) ?? 0x0a111b);
  parts.faro = new THREE.Color(colorDe('lights', look.lights) ?? 0xfff6dc); m.head.color.copy(parts.faro).multiplyScalar(4);
  parts.humo = new THREE.Color(colorDe('smoke', look.smoke) ?? 0xdcd6dc);
  parts.neonColor = look.neon === 'ninguno' ? null : new THREE.Color(colorDe('neon', look.neon) ?? 0);
  if (parts.letra) { parts.letra.material.map = placaTexture(THREE, look.plate); parts.letra.material.needsUpdate = true; }
  group.userData.look = look;
  refresh(group);
  return group;
}

// El neón de cada cuadro: fijo, latiendo, al ritmo o cambiando de color.
// `fuerza` baja de día; `golpe` es el bombo de la música, de 0 a 1.
export function pulsarNeon(group, t, fuerza, golpe = 0) {
  const { parts, look } = group.userData;
  if (!parts.neon) return;
  const c = parts.neon.material.color;
  parts.neon.visible = !!parts.neonColor && fuerza > 0.02;
  if (!parts.neonColor) { parts.calle.uNeon.value.setScalar(0); return; }
  if (look.neon === 'arcoiris') c.setHSL((t * 0.12 + (parts.fase ||= Math.random())) % 1, 1, 0.55); else c.copy(parts.neonColor);
  const k = fuerza * (look.neonMode === 'late' ? 0.55 + 0.45 * Math.sin(t * 5) : look.neonMode === 'ritmo' ? 0.35 + 0.65 * golpe : 1);
  parts.calle.uNeon.value.copy(c).multiplyScalar(k * 0.5);
  c.multiplyScalar(k * 0.8);
}

// Los carros. Nombres inventados: nada de marcas reales.
export const CARS = {
  relampago: { id: 'relampago', name: 'Relámpago 22', blurb: 'Equilibrado. Con este se empieza.', spec: {} },
  cometa: { id: 'cometa', name: 'Cometa', blurb: 'Cortito y ágil: agarra como un chicle.', spec: { maxSpeed: 65, accel: 13.4, gripRear: 14.5, steerRate: 2.65 } },
  vortice: { id: 'vortice', name: 'Vórtice GT', blurb: 'Más punta y más nervioso: derrapa con mirarlo.', spec: { maxSpeed: 78, accel: 14, gripRear: 11, steerRate: 2.55 } },
  trueno: { id: 'trueno', name: 'Trueno V8', blurb: 'Pura fuerza en línea recta.', spec: { maxSpeed: 76, accel: 15, gripRear: 10.5, steerRate: 2.25 } },
};

// Luces de este cuadro: faros y pilotos, que con el revelado de verdad deslumbran.
export function encender(group, { noche, frena }) {
  const { mats, faro } = group.userData.parts, k = frena ? (noche ? 11 : 7) : noche ? 3.2 : 0.7;
  mats.tail.color.setRGB(k, k * 0.022, k * 0.012); mats.head.color.copy(faro).multiplyScalar(noche ? 13 : 4);
}

// Los parqueados: la versión ligera de los cuatro carros, muchos de una vez.
const matParqueado = {};
export function buildParked(THREE, list, pinta) {
  const g = new THREE.Group(), ids = Object.keys(CARS), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  matParqueado.resto ||= prepara(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.1, side: THREE.DoubleSide }), 'parqueado');
  matParqueado.pintura ||= prepara(new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.35 }), 'parqueado-p');
  ids.forEach((id, k) => {
    const mios = list.filter((t) => Math.floor(Math.abs(t.x * 1.9 + t.z * 2.7)) % ids.length === k), model = models[id + '-lejos']; if (!mios.length || !model) return;
    for (const [geo, mat] of [[resto(THREE, model), matParqueado.resto], ...model.parts.filter((p) => p.group === 'body' && p.mat === 'paint').map((p) => [geometry(THREE, p), matParqueado.pintura])]) {
      const m = new THREE.InstancedMesh(geo, mat, mios.length);
      mios.forEach((t, i) => { m.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, 0.005, t.z), q.setFromAxisAngle(up, t.rot), uno)); if (mat === matParqueado.pintura) m.setColorAt(i, pinta(t, c)); });
      m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; g.add(m);
    }
  });
  return g;
}
