// Bonao alrededor del circuito: las calles reales, casas de colores, palmas,
// las montañas y los sitios del centro. `cityLayout` decide dónde va cada cosa
// (sin three.js, para poder probarlo) y `buildCity` lo levanta en 3D.
import { nearest, pointAt, onTrack, inShortcut, trackLength } from './track.js';

function rng(seed = 7) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const segDist = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

const PAREDES = [0xf2c14e, 0xe8735a, 0x5bb8d4, 0x8fc98a, 0xf4ece0, 0xf2a0b5, 0x9d8ad6, 0xf7d9a3, 0x4fa890];
const TECHOS = [0xb5452f, 0x8b9aa5, 0x6f7d88, 0xc9603f, 0x3f6f52];
export const PLACE_RADIUS = { park: 32, mall: 30, hospital: 24, townhall: 20, church: 18, fountain: 14 };

// ¿Cabe algo de radio r sin tocar la pista, el atajo ni los sitios?
function libre(track, places, x, z, r, margen) {
  const n = nearest(track, x, z);
  if (n.dist < n.w / 2 + r + margen) return false;
  for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (inShortcut(track, x + dx, z + dz) || onTrack(track, x + dx, z + dz)) return false;
  return !places.some((p) => Math.hypot(x - p.x, z - p.z) < (PLACE_RADIUS[p.kind] || 15) + r);
}

export function cityLayout(track, streets, places) {
  const random = rng(1844);
  const segs = [];
  for (const [, pts] of streets) for (let i = 1; i < pts.length; i++) segs.push([...pts[i - 1], ...pts[i]]);

  const houses = [];
  const grid = new Map();
  const cell = (x, z) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;
  const choca = (x, z, r) => {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const h of grid.get(cell(x + dx * 16, z + dz * 16)) || []) if (Math.hypot(x - h.x, z - h.z) < (r + h.r) * 0.86) return true;
    }
    return false;
  };

  for (const [ax, az, bx, bz] of segs) {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 6) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    for (let d = 5; d < len - 3; d += 10) {
      for (const side of [-1, 1]) {
        const w = 6.5 + random() * 3, depth = 5.5 + random() * 2.5;
        const h = random() < 0.62 ? 3.4 + random() * 0.8 : 6.2 + random() * 1.6;
        const off = 4.4 + depth / 2;
        const x = ax + ux * d - uz * side * off, z = az + uz * d + ux * side * off;
        const color = PAREDES[Math.floor(random() * PAREDES.length)], roof = TECHOS[Math.floor(random() * TECHOS.length)];
        const r = Math.hypot(w, depth) / 2;
        if (nearest(track, x, z).dist > 80 || choca(x, z, r)) continue;
        if (!libre(track, places, x, z, r, 1.5)) continue;
        if (segs.some((s) => segDist(x, z, ...s) < depth / 2 + 2.6)) continue;
        const house = { x, z, w, d: depth, h, rot: Math.atan2(ux, uz), color, roof, r };
        houses.push(house);
        const k = cell(x, z);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(house);
      }
    }
  }

  const palms = [];
  const plantar = (x, z, s) => { if (!choca(x, z, 1) && nearest(track, x, z).dist > 8 && !onTrack(track, x, z) && !inShortcut(track, x + 0.6, z) && !inShortcut(track, x - 0.6, z)) palms.push({ x, z, s }); };
  const total = trackLength(track);
  for (let along = 8; along < total; along += 21) {
    const p = pointAt(track, along);
    const side = Math.round(along / 21) % 2 ? 1 : -1;
    const off = p.w / 2 + 2.6;
    plantar(p.x + Math.cos(p.heading) * side * off, p.z - Math.sin(p.heading) * side * off, 0.85 + random() * 0.4);
  }
  for (const park of places.filter((p) => p.kind === 'park' || p.kind === 'fountain')) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, rad = (PLACE_RADIUS[park.kind] - 4) * (i % 2 ? 0.62 : 0.95);
      plantar(park.x + Math.cos(a) * rad, park.z + Math.sin(a) * rad, 0.8 + random() * 0.4);
    }
  }
  return { houses, palms };
}

// ---------------------------------------------------------------- en 3D ----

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
  return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
}

export function buildSky(THREE) {
  const tex = canvasTexture(THREE, 16, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#2f6fc0'); g.addColorStop(0.30, '#73a9dc'); g.addColorStop(0.44, '#f4c99a'); g.addColorStop(0.50, '#f7b27c'); g.addColorStop(1, '#c58d6a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 256);
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  dome.renderOrder = -1;
  return dome;
}

// La cordillera que rodea Bonao, en dos filas: la de delante más verde.
function mountains(THREE, random) {
  const group = new THREE.Group();
  for (const [radius, height, color, n] of [[760, 120, 0x3f6b4a, 30], [1080, 210, 0x5c7ea0, 26]]) {
    const geo = new THREE.ConeGeometry(1, 1, 9, 1, true);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, fog: false }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + random() * 0.15;
      const h = height * (0.55 + random() * 0.75), w = radius * (0.17 + random() * 0.12);
      m.compose(new THREE.Vector3(Math.cos(a) * radius, h / 2 - 6, Math.sin(a) * radius), q, new THREE.Vector3(w, h, w));
      mesh.setMatrixAt(i, m);
    }
    group.add(mesh);
  }
  return group;
}

function streetMesh(THREE, streets) {
  const pos = [];
  for (const [main, pts] of streets) {
    const half = main ? 4.5 : 3.4;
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
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x55585e, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
  mesh.position.y = 0.004;
  return mesh;
}

function houses(THREE, list) {
  const group = new THREE.Group();
  const facade = canvasTexture(THREE, 128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3d4a5c';
    for (const x of [14, 92]) ctx.fillRect(x, 16, 22, 20);
    ctx.fillStyle = '#7a5138'; ctx.fillRect(54, 24, 20, 40);
    ctx.strokeStyle = '#e6e6e6'; ctx.lineWidth = 3;
    for (const x of [14, 92]) ctx.strokeRect(x, 16, 22, 20);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, h - 6, w, 6);
  });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const walls = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ map: facade }), list.length);
  const roofs = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach((h, i) => {
    q.setFromAxisAngle(up, h.rot);
    m.compose(new THREE.Vector3(h.x, h.h / 2, h.z), q, new THREE.Vector3(h.d, h.h, h.w));
    walls.setMatrixAt(i, m); walls.setColorAt(i, c.setHex(h.color));
    m.compose(new THREE.Vector3(h.x, h.h + 0.18, h.z), q, new THREE.Vector3(h.d + 0.7, 0.36, h.w + 0.7));
    roofs.setMatrixAt(i, m); roofs.setColorAt(i, c.setHex(h.roof));
  });
  group.add(walls, roofs);
  return group;
}

function palms(THREE, list) {
  const group = new THREE.Group();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.3, 6, 7), new THREE.MeshLambertMaterial({ color: 0x8a6b4a }), list.length);
  const leaf = new THREE.PlaneGeometry(0.9, 3.4, 1, 4);
  const p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) {                       // hoja que se arquea y afina
    const t = (p.getY(i) + 1.7) / 3.4;
    p.setXYZ(i, p.getX(i) * (1 - t * 0.85), Math.sin(t * 2.3) * 0.9 - t * 0.5, t * 3.2);
  }
  leaf.computeVertexNormals();
  const HOJAS = 7;
  const leaves = new THREE.InstancedMesh(leaf, new THREE.MeshLambertMaterial({ color: 0x3fae4a, emissive: 0x123d16, side: THREE.DoubleSide }), list.length * HOJAS);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((t, i) => {
    q.identity();
    m.compose(new THREE.Vector3(t.x, 3 * t.s, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
    trunk.setMatrixAt(i, m);
    for (let k = 0; k < HOJAS; k++) {
      q.setFromAxisAngle(up, (k / HOJAS) * Math.PI * 2 + i);
      m.compose(new THREE.Vector3(t.x, 6 * t.s, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
      leaves.setMatrixAt(i * HOJAS + k, m);
    }
  });
  group.add(trunk, leaves);
  return group;
}

function landmark(THREE, place, track) {
  const g = new THREE.Group();
  const lambert = (color) => new THREE.MeshLambertMaterial({ color });
  const box = (w, h, d, color, x = 0, y = h / 2, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color)); m.position.set(x, y, z); g.add(m); return m; };
  let top = 9;
  if (place.kind === 'park' || place.kind === 'fountain') {
    const r = PLACE_RADIUS[place.kind] - 2;
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(r, 32), lambert(0x4f9a46));
    lawn.rotation.x = -Math.PI / 2; lawn.position.y = 0.012; g.add(lawn);
    box(3, 1.2, 3, 0xcfc8b8); box(1, 3.2, 1, 0x8f8a80, 0, 2.8, 0);
    // Hortensias: Bonao es la Villa de las Hortensias.
    const bush = new THREE.SphereGeometry(0.7, 8, 6);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const m = new THREE.Mesh(bush, lambert([0x6f86e8, 0xb07ad8, 0xe884b4][i % 3]));
      m.position.set(Math.cos(a) * r * 0.45, 0.5, Math.sin(a) * r * 0.45); g.add(m);
    }
    top = 8;
  } else if (place.kind === 'townhall') {
    box(20, 8, 11, 0xf1e3c2); box(22, 1, 13, 0xa8452f, 0, 8.5);
    for (let i = -4; i <= 4; i += 2) box(0.7, 7, 0.7, 0xffffff, i * 1.9, 3.5, 6.4);
    box(21, 0.8, 2.6, 0xffffff, 0, 7.4, 6.2); top = 11.5;
  } else if (place.kind === 'hospital') {
    box(26, 10, 13, 0xf4f7f8); box(27, 0.8, 14, 0x3f8fc4, 0, 10.4);
    box(1.2, 4, 0.3, 0xd62828, 0, 6.5, 6.7); box(4, 1.2, 0.3, 0xd62828, 0, 6.5, 6.7); top = 13;
  } else if (place.kind === 'church') {
    box(11, 8, 18, 0xf6e7c8); box(12, 1, 19, 0xa8452f, 0, 8.5);
    box(5, 17, 5, 0xf6e7c8, 0, 8.5, 9.5); box(0.45, 3.2, 0.45, 0x6b4a2f, 0, 18.6, 9.5); box(1.8, 0.45, 0.45, 0x6b4a2f, 0, 19.1, 9.5);
    top = 22;
  } else if (place.kind === 'mall') {
    box(32, 11, 24, 0xd9d4ca); box(33, 2, 25, 0x243a5e, 0, 12);
    box(20, 5, 0.3, 0x6fb7d6, 0, 2.5, 12.2); top = 15.5;
  }
  const s = sign(THREE, [place.label, 'Bonao'], place.kind === 'park' ? 14 : 16);
  s.position.set(0, top, 0); g.add(s);
  g.position.set(place.x, 0, place.z);
  // Mirando hacia la pista.
  const n = nearest(track, place.x, place.z), near = pointAt(track, n.along);
  g.rotation.y = Math.atan2(near.x - place.x, near.z - place.z);
  return g;
}

function welcomeArch(THREE, track, along) {
  const p = pointAt(track, along);
  const g = new THREE.Group();
  const half = p.w / 2 + 1.6;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8, 0.8), new THREE.MeshLambertMaterial({ color: 0xf4f1ea }));
    post.position.set(s * half, 4, 0); g.add(post);
  }
  const banner = sign(THREE, ['BIENVENIDOS A BONAO', 'Villa de las Hortensias · Monseñor Nouel'], half * 2, { bg: '#10408f' });
  banner.position.set(0, 8.6, 0); banner.rotation.y = Math.PI;
  g.add(banner);
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.heading;
  return g;
}

export function buildCity(THREE, track, streets, places) {
  const group = new THREE.Group();
  const layout = cityLayout(track, streets, places);
  group.add(mountains(THREE, rng(5)));
  group.add(streetMesh(THREE, streets));
  // Por manzanas de 260 m: lo que la cámara no mira no se dibuja.
  const porZona = (list) => {
    const zones = new Map();
    for (const it of list) {
      const k = `${Math.floor(it.x / 260)},${Math.floor(it.z / 260)}`;
      if (!zones.has(k)) zones.set(k, []);
      zones.get(k).push(it);
    }
    return [...zones.values()];
  };
  for (const zone of porZona(layout.houses)) group.add(houses(THREE, zone));
  for (const zone of porZona(layout.palms)) {
    const trees = palms(THREE, zone);
    trees.userData.effect = 'lamps';
    group.add(trees);
  }
  for (const p of places) group.add(landmark(THREE, p, track));
  group.add(welcomeArch(THREE, track, 34));
  return group;
}
