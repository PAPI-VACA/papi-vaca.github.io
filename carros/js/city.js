// Bonao alrededor del circuito: junta las calles, los edificios, los lugares
// conocidos y las plantas. Dónde va cada cosa lo decide layout.js y viene ya
// calculado en ciudad.js.
import { pointAt, nearest } from './track.js';
import { ANCHA } from './trackmesh.js';
import { buildHouses, buildPlants } from './kit.js';
import { letrero, prepara, DE_FRENTE } from './luz.js';
import { applyTrackEffects } from './trackmesh.js';
import { unpackLayout, CANCHA } from './layout.js';
import { buildLandmark, buildCopies } from './landmarks.js';
import { streetMesh, buildCourt, buildCables, buildBunting } from './scenery.js';

function canvasTexture(THREE, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sign(THREE, lines, width, { bg = '#0b5d3b', fg = '#ffffff' } = {}) {
  const tex = canvasTexture(THREE, 512, 128, (ctx, w, h) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg; ctx.lineWidth = 5; ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((t, i) => {
      let size = i ? 30 : lines.length > 1 ? 54 : 58;
      do { ctx.font = `800 ${size}px system-ui, sans-serif`; size -= 2; } while (ctx.measureText(t).width > w - 36);
      ctx.fillText(t, w / 2, lines.length > 1 ? (i ? h * 0.76 : h * 0.38) : h / 2);
    });
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), letrero(THREE, tex, { side: THREE.DoubleSide }));
}

function welcomeArch(THREE, track, along) {
  const p = pointAt(track, along);
  const g = new THREE.Group();
  const half = p.w / 2 + 1.6;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8, 0.8), prepara(new THREE.MeshStandardMaterial({ color: 0xbdb9b0, roughness: 0.8 }), 'liso'));
    post.position.set(s * half, 4, 0); g.add(post);
  }
  const banner = sign(THREE, ['BIENVENIDOS A BONAO', 'Villa de las Hortensias · Monseñor Nouel'], half * 2, { bg: '#10408f' });
  banner.position.set(0, 8.6, 0); banner.rotation.y = Math.PI;
  g.add(banner);
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.heading;
  return g;
}

// Letreros verdes por encima de la vía, con el nombre de verdad de cada calle.
function portico(THREE, track, along, lineas, ancho) {
  const p = pointAt(track, along), g = new THREE.Group(), half = p.w / 2 + 1.7;
  poste ||= prepara(new THREE.MeshStandardMaterial({ color: 0x6b7076, roughness: 0.5, metalness: 0.6 }), 'liso');
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.2, 0.35), poste); m.position.set(s * half, 3.6, 0); g.add(m); }
  const viga = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.3, 0.3), poste); viga.position.y = 7.1; g.add(viga);
  const w = Math.min(ancho, p.w * 0.72), cartel = sign(THREE, lineas, w, { bg: '#0b5d3b' });
  cartel.position.set(0, 6.9 + w / 8, -0.25); cartel.rotation.y = Math.PI; g.add(cartel);
  g.position.set(p.x, 0, p.z); g.rotation.y = p.heading;
  return g;
}
let poste;

// Lo que dicen: la calle en la que se entra y, en la autopista, adónde lleva.
function rotulos(track, vias, reves) {
  const n = track.points.length, out = [], N = vias.length ? Math.round(track.total / 14) : 0;
  vias.forEach(([i, nombre], k) => {
    const sig = vias[k + 1] ? vias[k + 1][0] : N, desde = reves ? N - sig : i, hasta = reves ? N - i : sig;
    const largo = (hasta - desde) * 14, texto = nombre.split(' / ').pop();
    out.push({ along: desde * 14, texto });
    const auto = /Autopista/.test(nombre);
    for (let s = 60; s < largo - 40; s += auto ? 1100 : 1500) {
      const a = desde * 14 + s, p = pointAt(track, a), alSur = Math.cos(p.heading) < 0;
      out.push({ along: a, cartel: auto ? ['AUTOPISTA DUARTE', alSur ? 'Santo Domingo' : 'La Vega · Santiago'] : [texto], ancho: auto ? 14 : 10 });
    }
  });
  return out;
}

const ZONA = 120, VISTA = 310;
const TODO = ['houses', 'palms', 'trees', 'people', 'motos', 'stands', 'cars'];
const vacio = () => Object.fromEntries(TODO.map((k) => [k, []]));

// `mundo`: { id, streets, places, ciudad, rios, vias }. La ciudad se levanta por
// zonas según se acerca la cámara y se suelta al alejarse: así una pista de 8 km
// ocupa en el teléfono lo mismo que una de 2.
export function buildCity(THREE, track, { id, streets, places, ciudad, rios = [], vias = [] }, reves = false) {
  const group = new THREE.Group(), centro = id === 'centro';
  const layout = unpackLayout(ciudad), propios = [];
  const calles = streetMesh(THREE, streets, track, rios), cables = buildCables(THREE, track);
  group.add(calles, cables);
  if (centro) group.add(buildCourt(THREE, CANCHA));
  // En las largas, cables y árboles se dejan de dibujar un poco antes.
  const lejos = [...calles.userData.tramos, ...cables.userData.tramos.map((t) => (centro ? t : { ...t, vista: 150 }))];

  const zonas = [], porClave = new Map();
  const reparte = (mapa, lado, it, kind) => {
    const k = `${Math.floor(it.x / lado)},${Math.floor(it.z / lado)}`;
    if (!mapa.has(k)) mapa.set(k, vacio());
    mapa.get(k)[kind].push(it);
  };
  for (const kind of TODO) for (const it of layout[kind]) {
    // Lo que está en la acera va subido al contén.
    if (kind !== 'houses' && kind !== 'cars' && kind !== 'trees') { const n = nearest(track, it.x, it.z); if (n.w < ANCHA && n.dist < n.w / 2 + 4.4) it.y = 0.12; }
    reparte(porClave, ZONA, it, kind);
  }
  // Cada trabajo es una zona por levantar: qué se ve de lejos, qué solo de cerca.
  const trabajo = (k, lado, vista, hacer) => {
    const [i, j] = k.split(',').map(Number);
    zonas.push({ x: (i + 0.5) * lado, z: (j + 0.5) * lado, r: lado * 0.72, vista, hacer, zona: null });
  };
  for (const [k, z] of porClave) {
    if (z.houses.length) trabajo(k, ZONA, VISTA, (g) => g.add(buildHouses(THREE, z.houses)));
    if (z.trees.length || z.palms.length) trabajo(k, ZONA, 260, (g) => {
      if (z.trees.length) g.add(buildPlants(THREE, 'arbol', z.trees));
      if (z.palms.length) g.add(buildPlants(THREE, 'palma', z.palms));
    });
    // La gente y los motores, de cerca: a 120 m ya no se distinguen.
    if (z.cars.length + z.motos.length + z.stands.length + z.people.length) trabajo(k, ZONA, 70, (g) => {
      const copias = (kind, list, efecto) => { if (!list.length) return; const m = buildCopies(THREE, kind, list); if (efecto) m.userData.effect = efecto; g.add(m); };
      copias('auto', z.cars); copias('moto', z.motos); copias('puesto', z.stands);
      for (let t = 0; t < 4; t++) copias(`gente${t + 1}`, z.people.filter((p) => Math.floor(Math.abs(p.x * 5.3 + p.z * 2.9)) % 4 === t), 'gente');
    });
  }
  for (const p of places) {
    const zona = buildLandmark(THREE, p);
    group.add(zona);
    lejos.push({ zona, x: p.x, z: p.z, r: 40 });
  }
  const fiesta = (a) => [24, 40, 56].map((d) => a + d);
  group.add(buildBunting(THREE, track, centro ? [58, 74, 90, 128, 236, 300, 322, 344, 700, 1010, 1326, 1348, 1370, 1600, 1760] : [...fiesta(track.salida + 30), ...places.flatMap((p) => { const n = nearest(track, p.x, p.z); return n.dist < 70 ? [n.along - 12, n.along + 12] : []; }), ...fiesta(track.abierta ? track.meta - 90 : track.total - 110)]));
  const arco = welcomeArch(THREE, track, track.salida + 34);
  group.add(arco); propios.push(arco);
  group.userData.arco = arco;
  const carteles = rotulos(track, vias, reves);
  if (track.abierta) carteles.push({ along: track.meta, cartel: ['META'], ancho: 14 });
  for (const c of carteles) if (c.cartel && c.along > track.salida + 120) { const g = portico(THREE, track, c.along, c.cartel, c.ancho); group.add(g); propios.push(g); lejos.push({ zona: g, x: g.position.x, z: g.position.z, r: 0 }); }
  group.userData.vias = carteles.filter((c) => c.texto);

  const suelta = (g) => g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) { if (o.geometry.userData.comun) o.geometry.setIndex(null); o.geometry.dispose(); } });   // el índice es de todas
  let efectos = {}, alcance = 1;
  // Lo muy lejano mide unos píxeles y casi siempre lo tapa otra casa. `todo`:
  // levantar de una vez lo que falte; si no, una zona cada vez, la más cercana.
  group.userData.recortar = (camera, todo = false) => {
    const { x, z } = camera.position, faltan = [];
    for (const o of lejos) o.zona.visible = Math.hypot(x - o.x, z - o.z) < (o.vista || VISTA) + o.r;
    for (const o of zonas) {
      const d = Math.hypot(x - o.x, z - o.z) - o.r;
      if (o.zona) {
        o.zona.visible = d < o.vista * alcance;
        for (const g of o.zona.children) { if (g.userData.cerca) g.userData.cerca(d < 62); for (const m of g.children) { if (m.userData.menudo) m.visible = d < 70 * alcance; else if (m.userData.casa) m.layers.set(d < 120 ? 0 : DE_FRENTE); } }
        if (d > o.vista + 260) { group.remove(o.zona); suelta(o.zona); o.zona = null; }
      } else if (d < o.vista + 70) faltan.push([d - o.vista, o]);
    }
    faltan.sort((a, b) => a[0] - b[0]);
    for (const [, o] of todo ? faltan : faltan.slice(0, 1)) {
      o.zona = new THREE.Group(); o.hacer(o.zona);
      const d = Math.hypot(x - o.x, z - o.z) - o.r; o.zona.visible = d < o.vista * alcance;
      for (const g of o.zona.children) { if (g.userData.cerca) g.userData.cerca(d < 62); for (const m of g.children) { if (m.userData.menudo) m.visible = d < 70 * alcance; else if (m.userData.casa) m.layers.set(d < 120 ? 0 : DE_FRENTE); } }
      applyTrackEffects(o.zona, efectos);
      group.add(o.zona);
    }
    return faltan.length;
  };
  group.userData.efectos = (e) => { efectos = e; alcance = e.vista ?? 1; applyTrackEffects(group, e); };
  group.userData.soltar = () => {
    for (const p of places) group.remove(buildLandmark(THREE, p));      // los lugares se reutilizan
    for (const o of zonas) if (o.zona) { group.remove(o.zona); suelta(o.zona); }
    for (const g of propios) g.traverse((o) => { if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } });
    suelta(group); cables.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  };
  return group;
}
