// La pista en 3D, a partir de la misma línea central por la que se rueda.
// Todo sale de geometría y de texturas dibujadas aquí: ni un archivo.
import { pointAt, trackLength, inShortcut } from './track.js';

const KERB = 0.95;

export function ribbon(THREE, track, fromLat, toLat, y, { step = 7, uRepeat = 1, vScale = 0.06 } = {}) {
  const total = trackLength(track);
  const cuts = Math.max(8, Math.round(total / step));
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= cuts; i++) {
    const along = (i / cuts) * total;
    const p = pointAt(track, along);
    const rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
    let a = typeof fromLat === 'function' ? fromLat(p) : fromLat;
    let b = typeof toLat === 'function' ? toLat(p) : toLat;
    if (a > b) [a, b] = [b, a];       // siempre en el mismo sentido: cara arriba
    pos.push(p.x + rx * a, y, p.z + rz * a);
    pos.push(p.x + rx * b, y, p.z + rz * b);
    uv.push(0, along * vScale, uRepeat, along * vScale);
    if (i < cuts) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function wall(THREE, track, lat, height, y = 0) {
  const total = trackLength(track);
  const cuts = Math.max(8, Math.round(total / 7));
  const pos = [], uv = [], idx = [], pts = [];
  for (let i = 0; i <= cuts; i++) {
    const along = (i / cuts) * total;
    const p = pointAt(track, along);
    const rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
    const l = typeof lat === 'function' ? lat(p) : lat;
    pos.push(p.x + rx * l, y, p.z + rz * l);
    pos.push(p.x + rx * l, y + height, p.z + rz * l);
    uv.push(along * 0.08, 0, along * 0.08, 1);
    pts.push([p.x + rx * l, p.z + rz * l]);
  }
  // Donde sale o entra un atajo no hay barrera.
  for (let i = 0; i < cuts; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const abierto = [0, 0.25, 0.5, 0.75, 1].some((t) => inShortcut(track, ax + (bx - ax) * t, az + (bz - az) * t));
    if (!abierto) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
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

export function buildTrack(THREE, track, effects = {}) {
  const group = new THREE.Group();
  const total = trackLength(track);

  // Asfalto: gris muy oscuro, con brillo de mojado pintado y la raya central.
  const asphalt = paintTexture(THREE, (ctx, w, h) => {
    ctx.fillStyle = '#4a4d54';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = `rgba(${120 + Math.random() * 60 | 0},${130 + Math.random() * 60 | 0},${150 + Math.random() * 60 | 0},${Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    const shine = ctx.createLinearGradient(0, 0, w, 0);
    shine.addColorStop(0, 'rgba(90,140,200,0)');
    shine.addColorStop(0.5, 'rgba(120,170,230,0.10)');
    shine.addColorStop(1, 'rgba(90,140,200,0)');
    ctx.fillStyle = shine; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(235,235,225,0.55)';
    ctx.fillRect(w / 2 - 3, 0, 6, h * 0.45);
  });
  const road = new THREE.Mesh(
    ribbon(THREE, track, (p) => -p.w / 2, (p) => p.w / 2, 0.02, { vScale: 0.07 }),
    new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.55, metalness: 0.22 })
  );
  group.add(road);

  // Bordillos a los dos lados.
  const kerbTex = paintTexture(THREE, (ctx, w, h) => {
    for (let y = 0; y < h; y += h / 8) {
      ctx.fillStyle = (Math.round(y / (h / 8)) % 2) ? '#e8e2d6' : '#d02040';
      ctx.fillRect(0, y, w, h / 8);
    }
  }, 32, 128);
  for (const side of [-1, 1]) {
    const kerb = new THREE.Mesh(
      ribbon(THREE, track, (p) => side * p.w / 2, (p) => side * (p.w / 2 + KERB), 0.04, { vScale: 0.5 }),
      new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.7 })
    );
    group.add(kerb);
  }

  // Barreras bajas de hormigón con franja azul: el límite se ve y la ciudad
  // también.
  const wallTex = paintTexture(THREE, (ctx, w, h) => {
    ctx.fillStyle = '#d9d6cf'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1f57b5'; ctx.fillRect(0, 10, w, 18);
    ctx.fillStyle = '#8d8a84'; ctx.fillRect(0, 0, 3, h);
  }, 64, 64, [3, 1]);
  for (const side of [-1, 1]) {
    const barrier = new THREE.Mesh(
      wall(THREE, track, (p) => side * (p.w / 2 + KERB + 0.1), 0.75, 0),
      new THREE.MeshLambertMaterial({ map: wallTex, side: THREE.DoubleSide })
    );
    barrier.userData.barrier = true;
    group.add(barrier);
  }

  // Atajos: mismo asfalto, con la raya amarilla de "por aquí se puede".
  for (const s of track.shortcuts) {
    const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
    const len = Math.hypot(dx, dz);
    const geo = new THREE.PlaneGeometry(s.w, len);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.6, metalness: 0.2, color: 0xb9c2d0 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.atan2(dx, dz);
    mesh.position.set((s.a.x + s.b.x) / 2, 0.025, (s.a.z + s.b.z) / 2);
    group.add(mesh);
    for (const side of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.25, len), new THREE.MeshBasicMaterial({ color: 0xffd21e }));
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = Math.atan2(dx, dz);
      const nx = dz / len, nz = -dx / len;
      line.position.set((s.a.x + s.b.x) / 2 + nx * side * s.w / 2, 0.035, (s.a.z + s.b.z) / 2 + nz * side * s.w / 2);
      group.add(line);
    }
  }

  // Meta.
  const start = pointAt(track, 0);
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(start.w, 2.4),
    new THREE.MeshBasicMaterial({ map: paintTexture(THREE, (ctx, w, h) => {
      for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { ctx.fillStyle = ((x / 16 + y / 16) % 2) ? '#0d0f14' : '#f2f4f8'; ctx.fillRect(x, y, 16, 16); }
    }, 128, 32, [6, 1]) })
  );
  grid.rotation.x = -Math.PI / 2;
  grid.rotation.z = start.heading;
  grid.position.set(start.x, 0.06, start.z);
  group.add(grid);

  // Farolas y carteles: lo primero que se apaga cuando el móvil no da más.
  const lamps = Math.round(total / 38);
  if (lamps > 0) {
    const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 5.4, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1d2430, roughness: 0.8 });
    const posts = new THREE.InstancedMesh(postGeo, postMat, lamps);
    const headGeo = new THREE.BoxGeometry(0.5, 0.18, 1.1);
    const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xffeccc }), lamps);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion(), scale = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    for (let i = 0; i < lamps; i++) {
      const p = pointAt(track, (i / lamps) * total);
      const side = i % 2 ? 1 : -1;
      const rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
      v.set(p.x + rx * side * (p.w / 2 + 2.2), 2.7, p.z + rz * side * (p.w / 2 + 2.2));
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.heading);
      m.compose(v, q, scale); posts.setMatrixAt(i, m);
      v.y = 5.3; m.compose(v, q, scale); heads.setMatrixAt(i, m);
    }
    posts.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
    posts.userData.effect = heads.userData.effect = 'lamps';
    group.add(posts); group.add(heads);
  }

  applyTrackEffects(group, effects);
  return group;
}

// Enciende o apaga lo que sobra, con la carrera en marcha.
export function applyTrackEffects(group, effects = {}) {
  group.traverse((o) => {
    if (o.userData.effect === 'neon') o.visible = effects.neon !== false;
    else if (o.userData.effect === 'lamps') o.visible = (effects.lamps ?? 1) > 0.5;
  });
}
