// El coche, montado con piezas hechas por código: no hay archivos de modelo.
// Carrocería estirada de un perfil, ruedas gordas, llantas intercambiables,
// alerón que se pone y se quita, y un vinilo pegado en los laterales. Las
// coordenadas del vinilo están puestas desde el primer coche a propósito:
// añadirlas después obligaría a rehacer la carrocería.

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

// La carrocería no es un bloque: se levanta cortando el coche en rodajas a lo
// largo y uniendo una con otra, como el molde de un coche a escala. Medidas en
// metros; z es hacia delante. Coupé de morro largo y cabina echada atrás.
export const WHEEL = { radius: 0.46, width: 0.40, x: 0.87, frontZ: 1.38, rearZ: -1.30 };
const ARCH = 0.53;                 // radio del hueco de la rueda

//           z     ancho  lomo
const HULL = [
  [-2.20, 0.82, 0.98],
  [-2.05, 0.92, 1.08],
  [-1.60, 1.02, 1.14],
  [-1.30, 1.05, 1.15],
  [-0.80, 0.98, 1.08],
  [-0.20, 0.94, 1.00],
  [ 0.40, 0.95, 1.02],
  [ 0.90, 1.00, 1.05],
  [ 1.38, 1.03, 1.03],
  [ 1.80, 0.96, 0.92],
  [ 2.08, 0.86, 0.79],
  [ 2.22, 0.70, 0.66],
];
//           z     techo
const ROOF = [[-1.55, 1.10], [-1.15, 1.36], [-0.70, 1.53], [-0.30, 1.57], [0.05, 1.52], [0.45, 1.30], [0.85, 1.03]];

// El Vórtice: cuña más baja, cabina adelantada y cola alta.
const HULL_VORTICE = [
  [-2.20, 0.94, 1.14], [-2.05, 1.02, 1.22], [-1.60, 1.08, 1.24], [-1.30, 1.09, 1.18], [-0.80, 0.98, 1.04],
  [-0.20, 0.92, 0.98], [0.40, 0.95, 0.98], [0.90, 1.02, 1.02], [1.38, 1.04, 1.01], [1.80, 0.98, 0.82], [2.08, 0.90, 0.62], [2.22, 0.80, 0.48],
];
const ROOF_VORTICE = [[-1.55, 1.18], [-1.10, 1.28], [-0.55, 1.42], [-0.05, 1.44], [0.35, 1.38], [0.80, 1.20], [1.20, 0.97]];
const SHAPES = { relampago: [HULL, ROOF], vortice: [HULL_VORTICE, ROOF_VORTICE] };
let [hull, roofLine] = SHAPES.relampago;
let cabinZ = [ROOF[0][0], ROOF[ROOF.length - 1][0]];
// Las funciones de la carrocería miden el coche que se esté montando.
function useShape(model) {
  [hull, roofLine] = SHAPES[model] || SHAPES.relampago;
  cabinZ = [roofLine[0][0], roofLine[roofLine.length - 1][0]];
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Curva suave que pasa por los puntos de la tabla.
function curve(table, z, col) {
  const n = table.length;
  if (z <= table[0][0]) return table[0][col];
  if (z >= table[n - 1][0]) return table[n - 1][col];
  let i = 0;
  while (z > table[i + 1][0]) i++;
  const p1 = table[i], p2 = table[i + 1];
  const p0 = table[Math.max(0, i - 1)], p3 = table[Math.min(n - 1, i + 2)];
  const d = p2[0] - p1[0], t = (z - p1[0]) / d;
  const m1 = (p2[col] - p0[col]) / (p2[0] - p0[0]) * d;
  const m2 = (p3[col] - p1[col]) / (p3[0] - p1[0]) * d;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[col] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[col] + (t3 - t2) * m2;
}

export function sectionAt(z, model) {
  if (model) useShape(model);
  const halfW = curve(hull, z, 1);
  const deck = curve(hull, z, 2);
  let bottom = z > 1.9 || z < -1.9 ? 0.34 : 0.24;
  for (const wz of [WHEEL.frontZ, WHEEL.rearZ]) {
    const d = z - wz;
    if (Math.abs(d) < ARCH) bottom = Math.max(bottom, WHEEL.radius + Math.sqrt(ARCH * ARCH - d * d));
  }
  bottom = Math.min(bottom, deck - 0.07);
  const inCabin = z > cabinZ[0] && z < cabinZ[1];
  const roof = inCabin ? Math.max(deck, curve(roofLine, z, 1)) : deck;
  return { halfW, deck, bottom, roof, top: roof };
}

// Media rodaja de la chapa, de abajo al centro hasta el lomo.
function ringAt(z) {
  const { halfW: w, deck, bottom } = sectionAt(z);
  const h = deck - bottom;
  return [
    [0, bottom],
    [w * 0.84, bottom],
    [w * 0.965, bottom + h * 0.14],
    [w, bottom + h * 0.50],
    [w * 0.975, bottom + h * 0.76],
    [w * 0.90, deck - h * 0.04],
    [w * 0.62, deck + 0.025],
    [0, deck + 0.045],
  ];
}

// Por dónde va la chapa: el costado a una altura y el lomo a una distancia.
function sideX(z, y) {
  const r = ringAt(z);
  for (let i = 1; i < 6; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[i + 1];
    if (y >= y1 && y <= y2 && y2 > y1) return x1 + (x2 - x1) * (y - y1) / (y2 - y1);
  }
  return y > r[6][1] ? r[6][0] : r[2][0];
}
function deckY(z, x) {
  const r = ringAt(z), a = Math.abs(x);
  for (let i = 7; i > 4; i--) {
    const [x1, y1] = r[i], [x2, y2] = r[i - 1];
    if (a >= x1 && a <= x2) return y1 + (y2 - y1) * (a - x1) / (x2 - x1 || 1);
  }
  return r[5][1];
}

const range = (a, b, step) => {
  const n = Math.max(1, Math.round((b - a) / step));
  return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
};

// Une rodajas en una superficie. `pick` dice de qué material es cada paño.
function loft(THREE, zs, ring, materials = 1, pick = () => 0) {
  const pos = [], uv = [];
  const faces = Array.from({ length: materials }, () => []);
  const rings = zs.map((z) => ring(z).map(([x, y]) => [x, y, z]));
  const per = rings[0].length;
  rings.forEach((r, i) => r.forEach(([x, y, z], k) => { pos.push(x, y, z); uv.push(i / (zs.length - 1), k / (per - 1)); }));
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < per - 1; k++) {
      const a = i * per + k, b = a + per;
      faces[pick((zs[i] + zs[i + 1]) / 2, k)].push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const index = [];
  let start = 0;
  faces.forEach((f, m) => { index.push(...f); if (materials > 1) geo.addGroup(start, f.length, m); start += f.length; });
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

const full = (half) => [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])];

// Junta muchas piezas del mismo material en una sola: menos trabajo por coche.
function merge(THREE, list) {
  const pos = [], nor = [];
  for (const [geo, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]] of list) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...scale)
    );
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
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

export function buildCar(THREE, look = {}) {
  const group = new THREE.Group();
  const parts = { wheels: [], front: [], decals: [], stripes: [], detail: [] };
  const fine = (mesh) => { parts.detail.push(mesh); return mesh; };
  const envMap = environment(THREE);
  useShape(look.model);
  const V = (o) => ({ envMap, ...o });

  const paint = new THREE.MeshPhysicalMaterial(V({ color: 0x0f9d5c, metalness: 0.55, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25, side: THREE.DoubleSide }));
  const glassMat = new THREE.MeshPhysicalMaterial(V({ color: 0x0a111b, metalness: 0.9, roughness: 0.04, envMapIntensity: 1.6, side: THREE.DoubleSide }));
  const dark = new THREE.MeshStandardMaterial(V({ color: 0x101216, roughness: 0.6, metalness: 0.35 }));
  const chrome = new THREE.MeshStandardMaterial(V({ color: 0xd8dee8, metalness: 1, roughness: 0.18 }));
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.92 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1d3d });
  const white = new THREE.MeshStandardMaterial(V({ color: 0xf1f3f5, roughness: 0.3, metalness: 0.2 }));
  const caliper = new THREE.MeshStandardMaterial(V({ color: 0xd8232a, roughness: 0.4, metalness: 0.4 }));
  parts.paint = paint;
  parts.tailMat = tailMat;

  // Chapa: el casco y sus dos tapas.
  const zs = range(-2.2, 2.22, 0.11);
  const cap = (z) => new THREE.ShapeGeometry(new THREE.Shape(full(ringAt(z)).map(([x, y]) => new THREE.Vector2(x, y))));
  const body = new THREE.Mesh(merge(THREE, [[loft(THREE, zs, (z) => full(ringAt(z)))], [cap(-2.2), [0, 0, -2.2]], [cap(2.22), [0, 0, 2.22]]]), paint);
  group.add(body);
  parts.body = body;

  // Cabina: ventanillas, parabrisas y luneta de cristal; techo y pilares de
  // chapa.
  const cabinRing = (z) => {
    const s = sectionAt(z);
    const base = s.halfW * 0.86, top = base * 0.72, y0 = s.deck - 0.02, y1 = Math.max(y0 + 0.02, s.roof);
    return full([[base, y0], [top, y1 - 0.07], [top * 0.82, y1 - 0.01], [0, y1 + 0.035]]);
  };
  const cz = range(cabinZ[0], cabinZ[1], 0.08);
  const cabin = loft(THREE, cz, cabinRing, 3, (z, k) => {
    const panel = k < 3 ? k : 5 - k;
    if (panel === 0) return Math.abs(z + 0.42) < 0.07 ? 2 : 1;   // pilar central
    if (panel === 1) return 0;                                    // marco
    return z > -0.78 && z < 0.0 ? 0 : 1;                          // techo o cristal
  });
  group.add(new THREE.Mesh(cabin, [paint, glassMat, dark]));
  parts.glass = cabin;

  // Detalles oscuros: bajos, parrilla, labio, difusor, tomas de aire, puertas.
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const darkBits = [
    [box(0.96, 0.24, 0.06), [0, 0.50, 2.225]],
    [box(1.74, 0.05, 0.34), [0, 0.31, 2.08]],
    [box(1.5, 0.16, 0.24), [0, 0.38, -2.12]],
  ];
  for (const s of [-1, 1]) {
    darkBits.push([box(0.3, 0.12, 0.06), [s * 0.52, 0.42, 2.225]]);
    darkBits.push([box(0.1, 0.09, 1.55), [s * 0.99, 0.29, 0.02]]);            // faldón
    for (let i = 0; i < 3; i++) darkBits.push([box(0.02, 0.035, 0.22), [s * (sideX(0.72, 0.8 - i * 0.07) + 0.004), 0.8 - i * 0.07, 0.72]]);
    for (const z of [0.58, -0.66]) darkBits.push([box(0.012, 0.62, 0.014), [s * (sideX(z, 0.66) + 0.003), 0.64, z]]);
    darkBits.push([box(0.05, 0.04, 0.16), [s * (sideX(-0.45, 0.88) + 0.012), 0.88, -0.45]]);  // tirador
    darkBits.push([box(0.2, 0.04, 0.07), [s * 0.98, 1.06, 0.60]]);             // pie del espejo
  }
  group.add(fine(new THREE.Mesh(merge(THREE, [[box(1.2, 0.5, 4.0), [0, 0.52, 0]]]), dark)));
  group.add(fine(new THREE.Mesh(merge(THREE, darkBits), dark)));

  // Espejos, del color del coche.
  const cup = new THREE.SphereGeometry(1, 10, 6);
  group.add(fine(new THREE.Mesh(merge(THREE, [-1, 1].map((s) => [cup, [s * 1.1, 1.1, 0.58], [0, 0, 0], [0.13, 0.085, 0.1]])), paint)));

  // Cromados: parrilla de barras, escapes y marco de la matrícula.
  const tube = new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12, 1, true);
  const bars = [];
  for (let i = -5; i <= 5; i++) bars.push([box(0.018, 0.22, 0.03), [i * 0.085, 0.50, 2.262]]);
  for (const s of [-1, 1]) for (const dx of [0.0, 0.17]) bars.push([tube, [s * (0.44 + dx), 0.42, -2.25], [Math.PI / 2, 0, 0]]);
  group.add(fine(new THREE.Mesh(merge(THREE, bars), chrome)));

  // Faros afilados sobre el morro y pilotos de lado a lado.
  const lamp = new THREE.SphereGeometry(1, 12, 8);
  group.add(fine(new THREE.Mesh(merge(THREE, [-1, 1].map((s) => [lamp, [s * 0.60, deckY(1.98, 0.6) - 0.005, 1.98], [0.34, s * 0.42, 0], [0.19, 0.045, 0.13]])), headMat)));
  group.add(new THREE.Mesh(merge(THREE, [
    [box(0.42, 0.085, 0.03), [-0.54, 0.86, -2.215]],
    [box(0.42, 0.085, 0.03), [0.54, 0.86, -2.215]],
    [box(0.66, 0.025, 0.03), [0, 0.86, -2.215]],
  ]), tailMat));
  group.add(fine(new THREE.Mesh(merge(THREE, [[box(0.44, 0.13, 0.02), [0, 0.66, -2.215]]]), white)));

  // Ruedas: goma redondeada, llanta de radios que gira, disco y pinza.
  const R = WHEEL.radius, W = WHEEL.width / 2;
  const profile = [[R * 0.66, -W], [R * 0.90, -W], [R * 0.985, -W * 0.78], [R, -W * 0.4], [R, W * 0.4], [R * 0.985, W * 0.78], [R * 0.90, W], [R * 0.66, W]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const tyreGeo = new THREE.LatheGeometry(profile, 18);
  tyreGeo.rotateZ(Math.PI / 2);
  for (const [sx, wz] of [[-1, WHEEL.frontZ], [1, WHEEL.frontZ], [-1, WHEEL.rearZ], [1, WHEEL.rearZ]]) {
    const wheel = new THREE.Group();
    wheel.add(new THREE.Mesh(tyreGeo, rubber));
    const rim = new THREE.Mesh(rimGeometry(THREE, look.wheels || 'calle', sx), chrome);
    wheel.add(rim);
    wheel.add(fine(new THREE.Mesh(merge(THREE, [[new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.03, 20), [sx * 0.04, 0, 0], [0, 0, Math.PI / 2]]]), dark)));
    wheel.add(fine(new THREE.Mesh(merge(THREE, [[box(0.06, 0.2, 0.11), [sx * 0.08, 0.02, -R * 0.42]]]), caliper)));
    wheel.userData.rim = rim;
    wheel.userData.side = sx;
    wheel.position.set(sx * WHEEL.x, R, wz);
    group.add(wheel);
    parts.wheels.push(wheel);
    if (wz > 0) parts.front.push(wheel);
  }

  // Alerón: plano, orejas y dos patas. Se pone y se quita entero.
  const spoiler = new THREE.Group();
  spoiler.add(new THREE.Mesh(merge(THREE, [
    [box(look.model === 'vortice' ? 2.12 : 1.86, 0.05, look.model === 'vortice' ? 0.52 : 0.36), [0, 1.42, -2.0], [-0.1, 0, 0]],
    [box(0.04, 0.17, 0.42), [-0.94, 1.42, -2.0]],
    [box(0.04, 0.17, 0.42), [0.94, 1.42, -2.0]],
  ]), paint));
  spoiler.add(new THREE.Mesh(merge(THREE, [-1, 1].map((s) => [box(0.05, 0.34, 0.14), [s * 0.5, 1.26, -1.93], [-0.3, 0, 0]])), dark));
  group.add(spoiler);
  parts.spoiler = spoiler;

  // Rayas de carreras: cintas pegadas al capó, al techo y al maletero.
  const stripe = (z0, z1, x0, x1, yAt) => loft(THREE, range(z0, z1, 0.07), (z) => [[x1, yAt(z, x1)], [x0, yAt(z, x0)]]);
  const onDeck = (z, x) => deckY(z, x) + 0.012;
  const onRoof = (z, x) => sectionAt(z).roof + 0.05 - Math.abs(x) * 0.05;
  const stripeMat = new THREE.MeshStandardMaterial(V({ color: 0xf4f6f8, roughness: 0.3, metalness: 0.15, side: THREE.DoubleSide }));
  const cintas = [];
  for (const [x0, x1] of [[0.14, 0.36], [-0.36, -0.14]]) {
    for (const geo of [stripe(0.86, 2.2, x0, x1, onDeck), stripe(-0.76, -0.02, x0, x1, onRoof), stripe(-2.18, -1.56, x0, x1, onDeck)]) cintas.push([geo]);
  }
  const rayas = new THREE.Mesh(merge(THREE, cintas), stripeMat);
  group.add(rayas);
  parts.stripes.push(rayas);

  // Vinilo de los costados, siguiendo la curva de la puerta.
  for (const s of [-1, 1]) {
    const geo = loft(THREE, range(-0.74, 0.86, 0.1), (z) => [0.44, 0.60, 0.76, 0.92].map((y) => [s * (sideX(z, y) + 0.008), y]));
    const decal = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(V({ transparent: true, roughness: 0.3, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide })));
    decal.visible = false;
    group.add(decal);
    parts.decals.push(decal);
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
  applyLook(THREE, group, look);
  return group;
}

// De lejos, los detalles pequeños no se ven y sí cuestan.
export function setDetail(group, on) {
  for (const mesh of group.userData.parts.detail) mesh.visible = on;
}

export function applyLook(THREE, group, look = {}) {
  const parts = group.userData.parts;
  if (!parts) return group;

  const paint = PAINTS.find((p) => p.id === look.paint) || PAINTS[0];
  parts.paint.color.setHex(paint.color);

  const wheelId = look.wheels || 'calle';
  for (const wheel of parts.wheels) {
    const rim = wheel.userData.rim;
    rim.geometry.dispose();
    rim.geometry = rimGeometry(THREE, wheelId, wheel.userData.side);
  }

  parts.spoiler.visible = look.spoiler !== false && look.spoiler !== 'ninguno';

  const decalId = look.decal || 'liso';
  for (const s of parts.stripes) s.visible = decalId === 'rayas';
  const texture = decalTexture(THREE, decalId, paint.color);
  for (const decal of parts.decals) {
    decal.visible = !!texture;
    if (texture) {
      decal.material.map = texture;
      decal.material.needsUpdate = true;
    }
  }
  group.userData.look = { paint: paint.id, wheels: wheelId, spoiler: parts.spoiler.visible, decal: decalId };
  return group;
}

// La llanta, en una sola pieza: aro, buje y radios, en la cara de fuera.
function rimGeometry(THREE, id, side = 1) {
  const R = WHEEL.radius, out = side * (WHEEL.width / 2 - 0.02);
  const list = [
    [new THREE.TorusGeometry(R * 0.66, 0.028, 5, 20), [out, 0, 0], [0, Math.PI / 2, 0]],
    [new THREE.CylinderGeometry(R * 0.15, R * 0.17, 0.09, 14), [out, 0, 0], [0, 0, Math.PI / 2]],
  ];
  const spokes = (count, wide, twist = 0, pair = 0) => {
    for (let i = 0; i < count; i++) {
      for (const d of pair ? [-pair, pair] : [0]) {
        const a = (i / count) * Math.PI * 2 + d;
        const geo = new THREE.BoxGeometry(0.03, R * 0.55, wide);
        geo.translate(0, R * 0.39, 0);
        geo.rotateY(twist);
        list.push([geo, [out, 0, 0], [a, 0, 0]]);
      }
    }
  };
  if (id === 'radios') spokes(14, 0.024);
  else if (id === 'turbina') spokes(7, 0.085, 0.55);
  else spokes(5, 0.036, 0, 0.13);
  return merge(THREE, list);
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
    look: { paint: 'verde', wheels: 'calle', spoiler: true, decal: 'rayas' },
  },
  vortice: {
    id: 'vortice',
    name: 'Vórtice GT',
    blurb: 'Más punta y más nervioso: agarra menos y derrapa antes.',
    spec: { maxSpeed: 57, accel: 17.5, gripRear: 10, steerRate: 2.6 },
    look: { model: 'vortice', paint: 'cian', wheels: 'turbina', spoiler: true, decal: 'rayos' },
  },
};
