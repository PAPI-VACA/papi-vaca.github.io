// El coche. La forma viene modelada en Blender (tools/coche.py) en dos
// versiones, de cerca y de lejos; aquí se monta, se pinta y se le cambian las
// llantas, el alerón, las rayas y el vinilo.

export const PAINTS = [
  { id: 'verde',   name: 'Verde carrera', color: 0x0f9d5c },
  { id: 'rosa',    name: 'Rosa neón',   color: 0xff2e6b },
  { id: 'cian',    name: 'Cian',        color: 0x24e0e0 },
  { id: 'lima',    name: 'Lima',        color: 0xb6ff3c },
  { id: 'naranja', name: 'Naranja',     color: 0xff8a1e },
  { id: 'violeta', name: 'Violeta',     color: 0x8b5cff },
  { id: 'hueso',   name: 'Hueso',       color: 0xe8e4d8 },
];

export const WHEELS = [
  { id: 'calle',   name: 'De calle' },
  { id: 'radios',  name: 'De radios' },
  { id: 'turbina', name: 'Turbina' },
];

export const DECALS = [
  { id: 'liso',    name: 'Liso' },
  { id: 'rayas',   name: 'Rayas de carreras' },
  { id: 'rayos',   name: 'Rayos' },
  { id: 'llamas',  name: 'Llamas' },
  { id: 'cuadros', name: 'Cuadros' },
];

export const WHEEL = { radius: 0.47, x: 0.88, frontZ: 1.38, rearZ: -1.32 };

// ------------------------------------------------------------- los modelos --
const models = {};
export function setModels(all) { Object.assign(models, all); }

export function parseModel(buffer) {
  const len = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len)));
  const base = 4 + len;
  const scaled = (Type, offset, n, k) => Float32Array.from(new Type(buffer, base + offset, n), (v) => v / k);
  return {
    parts: head.parts.map((p) => ({
      group: p.group,
      mat: p.mat,
      position: scaled(Int16Array, p.pos, p.verts * 3, 1000),
      normal: scaled(Int8Array, p.nor, p.verts * 3, 127),
      uv: p.uv === undefined ? null : scaled(Int16Array, p.uv, p.verts * 2, 1000),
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

// La geometría se comparte entre todos los coches iguales.
const geometries = new WeakMap();
function geometry(THREE, part) {
  let g = geometries.get(part);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(part.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(part.normal, 3));
    if (part.uv) g.setAttribute('uv', new THREE.BufferAttribute(part.uv, 2));
    g.setIndex(new THREE.BufferAttribute(part.index, 1));
    geometries.set(part, g);
  }
  return g;
}

// El reflejo que hace que la pintura parezca pintura: un cielo de ciudad de
// noche con sus focos, dibujado aquí mismo.
let envCache;
function environment(THREE) {
  if (envCache !== undefined) return envCache;
  if (typeof document === 'undefined') return (envCache = null);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#3f7fd0'); sky.addColorStop(0.40, '#cfe0f2'); sky.addColorStop(0.50, '#f7c394'); sky.addColorStop(0.56, '#5c5348'); sky.addColorStop(1, '#35302a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 256);
  const luces = [['#ffffff', 40, 34, 120, 16], ['#ffffff', 300, 22, 90, 22], ['#fff1d6', 190, 70, 46, 20], ['#d8ecff', 430, 80, 56, 24], ['#ffd9a0', 8, 108, 30, 14], ['#ffd9a0', 250, 112, 26, 10]];
  for (const [color, x, y, w, h] of luces) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
  envCache = new THREE.CanvasTexture(c);
  envCache.mapping = THREE.EquirectangularReflectionMapping;
  envCache.colorSpace = THREE.SRGBColorSpace;
  return envCache;
}

let shadowCache;
function shadowTexture(THREE) {
  if (shadowCache !== undefined) return shadowCache;
  if (typeof document === 'undefined') return (shadowCache = null);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.7, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return (shadowCache = new THREE.CanvasTexture(c));
}

function materials(THREE) {
  const envMap = environment(THREE);
  const V = (o) => ({ envMap, ...o });
  const std = (o) => new THREE.MeshStandardMaterial(V(o));
  const list = {
    paint: new THREE.MeshPhysicalMaterial(V({ color: 0x0f9d5c, metalness: 0.55, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25 })),
    glass: new THREE.MeshPhysicalMaterial(V({ color: 0x0a111b, metalness: 0.9, roughness: 0.04, envMapIntensity: 1.6, side: THREE.DoubleSide })),
    dark: std({ color: 0x101216, roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide }),
    chrome: std({ color: 0xd8dee8, metalness: 1, roughness: 0.18, side: THREE.DoubleSide }),
    head: new THREE.MeshBasicMaterial({ color: 0xfff6dc }),
    tail: new THREE.MeshBasicMaterial({ color: 0xff1d3d }),
    white: std({ color: 0xf1f3f5, roughness: 0.3, metalness: 0.2 }),
    stripe: std({ color: 0xf4f6f8, roughness: 0.3, metalness: 0.15 }),
    decal: std({ transparent: true, roughness: 0.3, metalness: 0.2, depthWrite: false }),
    rubber: std({ color: 0x0b0c0e, roughness: 0.92, envMapIntensity: 0.3 }),
    caliper: std({ color: 0xd8232a, roughness: 0.4, metalness: 0.4 }),
  };
  for (const [name, m] of Object.entries(list)) m.name = name;
  return list;
}

export function buildCar(THREE, look = {}) {
  const id = models[look.model] ? look.model : 'relampago';
  if (!models[id]) throw new Error('los modelos de los coches no están cargados');
  const mats = materials(THREE);
  const group = new THREE.Group();
  const parts = { wheels: [], front: [], decals: [], stripes: [], near: [], far: [], paint: mats.paint, tailMat: mats.tail };
  const spoiler = new THREE.Group();
  group.add(spoiler);
  parts.spoiler = spoiler;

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
      const mesh = new THREE.Mesh(geometry(THREE, part), mats[part.mat]);
      parent.add(mesh);
      parts[level].push(mesh);
      return mesh;
    };
    for (const part of models[name].parts) {
      if (part.group === 'tyre' || part.group === 'disc' || part.group === 'caliper' || part.group.startsWith('rim_')) {
        for (const wheel of wheels) {
          // La rueda está modelada mirando a la derecha; a la izquierda se gira.
          const mesh = add(part.group.startsWith('rim_') ? wheel.userData.rim : wheel, part);
          if (wheel.userData.side < 0) mesh.rotation.y = Math.PI;
          if (part.group.startsWith('rim_')) mesh.userData.rimStyle = part.group.slice(4);
        }
        continue;
      }
      const mesh = add(part.group === 'spoiler' ? spoiler : group, part);
      if (part.group === 'stripe') parts.stripes.push(mesh);
      if (part.group === 'decal') parts.decals.push(mesh);
      if (level === 'near' && part.group === 'body' && part.mat === 'paint' && (!parts.body || part.position.length > parts.body.geometry.attributes.position.array.length)) parts.body = mesh;
      if (level === 'near' && part.group === 'body' && part.mat === 'glass') parts.glass = mesh.geometry;
    }
  }

  // Sombra de contacto: pega el coche al suelo sin calcular sombras.
  const shadowMap = shadowTexture(THREE);
  if (shadowMap) {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 5.2), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.05;
    group.add(shadow);
  }

  group.userData.parts = parts;
  group.userData.detail = true;
  applyLook(THREE, group, look);
  return group;
}

// Qué se ve: el modelo de cerca o el de lejos, con las llantas y rayas puestas.
function refresh(group) {
  const parts = group.userData.parts;
  const { wheels = 'calle', decal = 'liso' } = group.userData.look || {};
  const near = group.userData.detail;
  for (const [list, on] of [[parts.near, near], [parts.far, !near]]) {
    for (const mesh of list) {
      let visible = on;
      if (mesh.userData.rimStyle) visible &&= mesh.userData.rimStyle === wheels;
      if (parts.stripes.includes(mesh)) visible &&= decal === 'rayas';
      if (parts.decals.includes(mesh)) visible &&= !!mesh.material.map;
      mesh.visible = visible;
    }
  }
}

// De lejos, los detalles pequeños no se ven y sí cuestan.
export function setDetail(group, on) {
  if (group.userData.detail === on) return;
  group.userData.detail = on;
  refresh(group);
}

export function applyLook(THREE, group, look = {}) {
  const parts = group.userData.parts;
  if (!parts) return group;

  const paint = PAINTS.find((p) => p.id === look.paint) || PAINTS[0];
  parts.paint.color.setHex(paint.color);
  parts.spoiler.visible = look.spoiler !== false && look.spoiler !== 'ninguno';

  const decalId = look.decal || 'liso';
  const texture = decalTexture(THREE, decalId, paint.color);
  for (const decal of parts.decals) {
    decal.material.map = texture;
    decal.material.needsUpdate = true;
  }
  const wheels = WHEELS.some((w) => w.id === look.wheels) ? look.wheels : 'calle';
  group.userData.look = { paint: paint.id, wheels, spoiler: parts.spoiler.visible, decal: decalId };
  refresh(group);
  return group;
}

// Los vinilos se dibujan aquí mismo: ni un archivo de imagen que descargar.
const textureCache = new Map();
function decalTexture(THREE, id, paintColor) {
  if (id === 'liso' || id === 'rayas' || typeof document === 'undefined') return null;
  const key = id + ':' + paintColor;
  if (textureCache.has(key)) return textureCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  if (id === 'rayos') {
    ctx.fillStyle = '#0d0f14';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const x = 40 + i * 120;
      ctx.moveTo(x, 10); ctx.lineTo(x + 54, 10); ctx.lineTo(x + 20, 62); ctx.lineTo(x + 50, 62);
      ctx.lineTo(x - 6, 120); ctx.lineTo(x + 18, 66); ctx.lineTo(x - 10, 66);
      ctx.closePath(); ctx.fill();
    }
  } else if (id === 'llamas') {
    const grad = ctx.createLinearGradient(0, 0, 420, 0);
    grad.addColorStop(0, '#ffd21e'); grad.addColorStop(0.55, '#ff6a00'); grad.addColorStop(1, 'rgba(255,40,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    for (let i = 0; i < 6; i++) ctx.quadraticCurveTo(60 + i * 70, 4 + (i % 2) * 40, 90 + i * 70, 64);
    ctx.lineTo(420, 118); ctx.lineTo(0, 118); ctx.closePath(); ctx.fill();
  } else if (id === 'cuadros') {
    ctx.fillStyle = '#f2f4f8';
    for (let x = 0; x < 512; x += 32) for (let y = 0; y < 128; y += 32) if (((x / 32) + (y / 32)) % 2 === 0) ctx.fillRect(x, y, 32, 32);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, texture);
  return texture;
}

// Los dos coches de esta entrega. Nombres inventados: nada de marcas reales.
export const CARS = {
  relampago: {
    id: 'relampago',
    name: 'Relámpago 22',
    blurb: 'Equilibrado. El que te dan al empezar.',
    spec: {},
    look: { model: 'relampago', paint: 'verde', wheels: 'calle', spoiler: true, decal: 'rayas' },
  },
  vortice: {
    id: 'vortice',
    name: 'Vórtice GT',
    blurb: 'Más punta y más nervioso: agarra menos y derrapa antes.',
    spec: { maxSpeed: 57, accel: 17.5, gripRear: 10, steerRate: 2.6 },
    look: { model: 'vortice', paint: 'cian', wheels: 'turbina', spoiler: true, decal: 'rayos' },
  },
};
