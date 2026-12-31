// Los lugares de Bonao, modelados en Blender (tools/edificios.py): aquí se
// cargan, se ponen en su sitio y se les pintan los rótulos y los murales.
import { parseModel, geometry, buildParked } from './carmesh.js';
import { matMundo } from './kit.js';
import { prepara, letrero, DE_FRENTE } from './luz.js';

let bonao = null;
export async function loadBonao(base = './models/') {
  const [lugares, gente] = await Promise.all(['bonao', 'gente'].map(async (n) => {
    const res = await fetch(`${base}${n}.bin`);
    if (!res.ok) throw new Error(`no llegó el modelo ${n} (${res.status})`);
    return parseModel(await res.arrayBuffer());
  }));
  bonao = { ...lugares, parts: [...lugares.parts.filter((p) => !p.group.startsWith('gente') && !['auto', 'arbol', 'palma'].includes(p.group)), ...gente.parts] };
}

// Cuánto se hunde cada lugar para que su piso quede a ras de calle.
export const HUNDIR = { parque: 0.17, iglesia: 0.08, plaza: 0.11, ayuntamiento: 0.12, hospital: 0.14, oasis: 0.1, fatima: 0.08, fuente: 0.12 };

let mats;
function materials(THREE) {
  mats ||= {
    solid: matMundo(THREE, 'estuco', { vertices: true, tinte: 0xffffff }),
    liso: prepara(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), 'liso-v'),
    luz: prepara(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }), 'ventana-v', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNoche*.7;'); }),
  };
  return mats;
}

function texture(THREE, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rotulo(THREE, p) {
  const W = 1024, H = Math.max(64, Math.round((W * p.h) / p.w));
  return texture(THREE, W, H, (ctx) => {
    if (p.bg) { ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = p.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const linea = (t, y, max) => { let s = max; do { ctx.font = `800 ${s}px system-ui, sans-serif`; s -= 3; } while (ctx.measureText(t).width > W * 0.94); ctx.fillText(t, W / 2, y); };
    if (p.sub) { linea(p.text, H * 0.33, H * 0.5); linea(p.sub, H * 0.76, H * 0.36); } else linea(p.text, H * 0.53, H * 0.82);
  });
}

// Cuatro murales inventados para la plaza, en mosaico: el sol sobre la
// cordillera, las hortensias, el río Yuna y las palmas.
function mural(THREE, id, ratio) {
  const W = 512, H = Math.round(W / ratio);
  return texture(THREE, W, H, (ctx) => {
    const fondos = [['#3b2a8c', '#6a4fc0'], ['#7cc4e4', '#d8eef6'], ['#d8482e', '#f29a3a'], ['#f3b53a', '#f7dc8a']][id];
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, fondos[0]); g.addColorStop(1, fondos[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const flor = (x, y, r, colores) => { for (let i = 0; i < 30; i++) { const a = i * 2.4, d = r * Math.sqrt(i / 30); ctx.fillStyle = colores[i % colores.length]; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.24, 0, 7); ctx.fill(); } };
    const sol = (x, y, r) => { ctx.fillStyle = '#ffd23c'; for (let i = 0; i < 16; i++) { ctx.save(); ctx.translate(x, y); ctx.rotate((i / 16) * 6.283); ctx.beginPath(); ctx.moveTo(-r * 0.16, r); ctx.lineTo(0, r * 1.7); ctx.lineTo(r * 0.16, r); ctx.fill(); ctx.restore(); } ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, 7); ctx.fill(); };
    const cerro = (y, alto, color, fase) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y - alto * Math.abs(Math.sin(x / 90 + fase)) - alto * 0.4 * Math.sin(x / 37 + fase)); ctx.lineTo(W, H); ctx.fill(); };
    if (id === 0) { sol(W * 0.5, H * 0.36, W * 0.16); cerro(H * 0.72, 90, '#1f7a5a', 0.4); cerro(H * 0.84, 60, '#2fae6b', 2); flor(W * 0.2, H * 0.88, 44, ['#8fa2ff', '#c79bf0']); flor(W * 0.5, H * 0.92, 50, ['#ff9ac4', '#ffd0e2']); flor(W * 0.8, H * 0.88, 44, ['#8fa2ff', '#dfe5ff']); }
    else if (id === 1) { cerro(H * 0.62, 70, '#3f8f6a', 1); for (const [x, y, r, k] of [[0.22, 0.42, 66, 0], [0.62, 0.34, 78, 1], [0.42, 0.72, 74, 2], [0.82, 0.72, 58, 0]]) { ctx.strokeStyle = '#256b3a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(W * x, H * y); ctx.lineTo(W * x + 14, H); ctx.stroke(); flor(W * x, H * y, r, [['#5f78e0', '#93a7ff'], ['#d25fa4', '#ffa3cf'], ['#8a5ad0', '#c4a2f4']][k]); } }
    else if (id === 2) { sol(W * 0.76, H * 0.26, 46); cerro(H * 0.55, 60, '#7a2c5a', 0); ctx.strokeStyle = '#2f9ed0'; ctx.lineWidth = 74; ctx.beginPath(); ctx.moveTo(W * 0.45, H * 0.5); ctx.bezierCurveTo(W * 0.9, H * 0.66, W * 0.05, H * 0.8, W * 0.55, H * 1.05); ctx.stroke(); ctx.strokeStyle = '#a9e2f5'; ctx.lineWidth = 8; ctx.stroke(); }
    else { cerro(H * 0.8, 40, '#2f8f5a', 1); for (const x of [0.26, 0.62, 0.86]) { ctx.strokeStyle = '#5a3a24'; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(W * x, H * 0.95); ctx.quadraticCurveTo(W * x + 16, H * 0.6, W * x, H * 0.36); ctx.stroke(); ctx.strokeStyle = '#1f7a45'; ctx.lineWidth = 12; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; ctx.beginPath(); ctx.moveTo(W * x, H * 0.36); ctx.quadraticCurveTo(W * x + Math.cos(a) * 52, H * 0.36 + Math.sin(a) * 40 - 26, W * x + Math.cos(a) * 88, H * 0.36 + Math.sin(a) * 60 + 10); ctx.stroke(); } } }
    // Juntas del mosaico.
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5;
    for (let y = 0; y < H; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < W; x += 14) ctx.strokeRect(x, y, 14, 14);
    ctx.strokeStyle = '#f6f1e4'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, W - 12, H - 12);
  });
}

// Cada lugar se arma una vez y se lleva de una pista a otra.
const armados = {};
export function buildLandmark(THREE, place) {
  const g = armados[place.id] || new THREE.Group();
  g.position.set(place.x, -(HUNDIR[place.id] || 0), place.z);
  g.rotation.y = place.rot;
  if (!bonao || armados[place.id]) return g;
  armados[place.id] = g;
  const m = materials(THREE);
  for (const part of bonao.parts.filter((p) => p.group === place.id)) { const o = new THREE.Mesh(geometry(THREE, part), m[part.mat]); o.castShadow = o.receiveShadow = true; g.add(o); }
  for (const p of bonao.panels.filter((q) => q.id === place.id)) {
    const map = p.kind === 'mural' ? mural(THREE, p.id2, p.w / p.h) : rotulo(THREE, p);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), letrero(THREE, map, { transparent: !p.bg && p.kind === 'text' }));
    mesh.position.set(...p.at);
    mesh.rotation.y = p.rot;
    g.add(mesh);
  }
  return g;
}

// Lo que se repite por la calle: el mismo modelo muchas veces, una pasada por
// zona. `tinte` da el color de cada copia; la gente además brinca.
export const reloj = { value: 0 };
let brinca;
function materialGente(THREE) {
  if (!brinca) {
    brinca = prepara(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 'gente', (s) => {
      s.uniforms.uReloj = reloj;
      s.vertexShader = 'uniform float uReloj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;\ntransformed.y += max( 0.0, sin( uReloj * 7.0 + fase ) ) * 0.09 * step( 0.0, sin( fase * 3.0 + uReloj * 0.4 ) );\ntransformed.x += sin( uReloj * 2.0 + fase ) * 0.02 * transformed.y;');
    });
  }
  return brinca;
}
const PINTURAS = [0xf4f4f2, 0xc9ced2, 0x8d959c, 0x2a2d33, 0xb02a2a, 0x23508f, 0x7a8f6a, 0xd8c9a4];
const pintura = (t, c) => c.setHex(PINTURAS[Math.floor(Math.abs(t.x * 3.7 + t.z * 1.3)) % PINTURAS.length]);

// Un modelo suelto de los de la calle, para llevarlo de un lado a otro.
export function pieza(THREE, kind) {
  const part = bonao && bonao.parts.find((p) => p.group === kind);
  return part ? new THREE.Mesh(geometry(THREE, part), materials(THREE).liso) : null;
}

export function buildCopies(THREE, kind, list) {
  if (!list.length) return new THREE.Group();
  if (kind === 'auto') return buildParked(THREE, list, pintura);
  const part = bonao && bonao.parts.find((p) => p.group === kind);
  if (!part) return new THREE.Group();
  const gente = kind.startsWith('gente'), tinte = kind === 'moto' ? pintura : null;
  const mesh = new THREE.InstancedMesh(geometry(THREE, part), gente ? materialGente(THREE) : materials(THREE).liso, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach((t, i) => {
    q.setFromAxisAngle(up, t.rot);
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, (t.y || 0) - 0.03, t.z), q, new THREE.Vector3(t.s, t.s, t.s)));
    if (tinte) mesh.setColorAt(i, tinte(t, c));
  });
  mesh.computeBoundingSphere(); mesh.castShadow = mesh.receiveShadow = true; mesh.layers.set(DE_FRENTE);
  return mesh;
}
