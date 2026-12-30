// El coche, montado con piezas hechas por código: no hay archivos de modelo.
// Carrocería estirada de un perfil, ruedas gordas, llantas intercambiables,
// alerón que se pone y se quita, y un vinilo pegado en los laterales. Las
// coordenadas del vinilo están puestas desde el primer coche a propósito:
// añadirlas después obligaría a rehacer la carrocería.

export const PAINTS = [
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
  { id: 'rayos',   name: 'Rayos' },
  { id: 'llamas',  name: 'Llamas' },
  { id: 'cuadros', name: 'Cuadros' },
];

// Perfil lateral del coche: bajo, corto y con el morro largo. Las medidas van
// en metros, con el largo en X y la altura en Y; luego se gira para que el
// largo caiga sobre el eje en el que el coche avanza.
const PROFILE = [
  [-1.95, 0.34], [-1.98, 0.74], [-1.55, 0.86], [-1.10, 0.90],
  [-0.82, 1.28], [-0.02, 1.34], [0.66, 1.20], [1.16, 0.86],
  [1.84, 0.80], [2.00, 0.58], [1.66, 0.32],
];
const WIDTH = 1.68;          // estrecho a propósito: las ruedas asoman
const WHEEL_R = 0.46;

export function buildCar(THREE, look = {}) {
  const group = new THREE.Group();
  const parts = { wheels: [], decals: [] };

  const shape = new THREE.Shape();
  shape.moveTo(PROFILE[0][0], PROFILE[0][1]);
  for (const [x, y] of PROFILE.slice(1)) shape.lineTo(x, y);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: WIDTH, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
  bodyGeo.translate(0, 0, -WIDTH / 2);
  bodyGeo.rotateY(-Math.PI / 2);
  const paint = new THREE.MeshStandardMaterial({ color: 0xff2e6b, metalness: 0.55, roughness: 0.32 });
  const body = new THREE.Mesh(bodyGeo, paint);
  group.add(body);
  parts.body = body;
  parts.paint = paint;

  // Cristales: una pieza oscura metida dentro de la cabina.
  const glassGeo = new THREE.BoxGeometry(WIDTH + 0.06, 0.5, 1.58);
  const glass = new THREE.Mesh(glassGeo, new THREE.MeshStandardMaterial({ color: 0x0b1118, metalness: 0.2, roughness: 0.1 }));
  glass.position.set(0, 1.08, -0.16);
  group.add(glass);

  // Faldones, para que no parezca una caja.
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(WIDTH + 0.5, 0.2, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.85 })
  );
  skirt.position.set(0, 0.36, -0.1);
  group.add(skirt);

  // Pasos de rueda: ensanchan el coche justo donde van las ruedas.
  for (const sz of [1, -1]) {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(WIDTH + 0.62, 0.42, 1.16), paint);
    arch.position.set(0, 0.74, sz * 1.3);
    group.add(arch);
  }

  // Luces.
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3d0 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1d3d });
  for (const side of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), headMat);
    head.position.set(side * 0.5, 0.78, 1.97);
    group.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), tailMat);
    tail.position.set(side * 0.5, 0.8, -1.95);
    group.add(tail);
  }
  parts.tailMat = tailMat;

  // Ruedas: cuatro, gordas, con la llanta aparte para poder cambiarla.
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const wheel = new THREE.Group();
    const tyre = new THREE.Mesh(
      new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.36, 16),
      new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.95 })
    );
    tyre.rotation.z = Math.PI / 2;
    wheel.add(tyre);
    const rim = new THREE.Mesh(rimGeometry(THREE, look.wheels || 'calle'), new THREE.MeshStandardMaterial({ color: 0xc9d2dd, metalness: 0.9, roughness: 0.25 }));
    rim.rotation.z = Math.PI / 2;
    rim.position.x = sx * 0.19;
    wheel.add(rim);
    wheel.userData.rim = rim;
    wheel.position.set(sx * 1.0, WHEEL_R, sz * 1.3);
    group.add(wheel);
    parts.wheels.push(wheel);
  }

  // Alerón: se añade y se quita entero.
  const spoiler = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(WIDTH + 0.5, 0.09, 0.5), paint);
  blade.position.set(0, 1.26, -1.84);
  spoiler.add(blade);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.16), new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.7 }));
    leg.position.set(side * 0.62, 1.06, -1.82);
    spoiler.add(leg);
  }
  group.add(spoiler);
  parts.spoiler = spoiler;

  // Vinilo: un plano a cada lado, pegado a la carrocería.
  for (const side of [-1, 1]) {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.5),
      new THREE.MeshStandardMaterial({ transparent: true, opacity: 1, roughness: 0.4, metalness: 0.2, depthWrite: false })
    );
    // Entre los pasos de rueda y por fuera de ellos, o no se vería.
    decal.position.set(side * (WIDTH / 2 + 0.33), 0.86, -0.08);
    decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    decal.visible = false;
    group.add(decal);
    parts.decals.push(decal);
  }

  group.userData.parts = parts;
  applyLook(THREE, group, look);
  return group;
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
    rim.geometry = rimGeometry(THREE, wheelId);
  }

  parts.spoiler.visible = look.spoiler !== false && look.spoiler !== 'ninguno';

  const decalId = look.decal || 'liso';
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

function rimGeometry(THREE, id) {
  if (id === 'radios') return new THREE.CylinderGeometry(WHEEL_R * 0.62, WHEEL_R * 0.62, 0.1, 10);
  if (id === 'turbina') return new THREE.CylinderGeometry(WHEEL_R * 0.66, WHEEL_R * 0.5, 0.12, 18);
  return new THREE.CylinderGeometry(WHEEL_R * 0.58, WHEEL_R * 0.58, 0.1, 16);
}

// Los vinilos se dibujan aquí mismo: ni un archivo de imagen que descargar.
const textureCache = new Map();
function decalTexture(THREE, id, paintColor) {
  if (id === 'liso' || typeof document === 'undefined') return null;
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
    look: { paint: 'rosa', wheels: 'calle', spoiler: false, decal: 'liso' },
  },
  vortice: {
    id: 'vortice',
    name: 'Vórtice GT',
    blurb: 'Más punta y más nervioso: agarra menos y derrapa antes.',
    spec: { maxSpeed: 57, accel: 17.5, gripRear: 10, steerRate: 2.6 },
    look: { paint: 'cian', wheels: 'turbina', spoiler: true, decal: 'rayos' },
  },
};
