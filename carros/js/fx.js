// Humo, chispas, fuego de nitro, luces de freno y marcas de goma. Dos nubes de
// puntos y una cinta: tres pasadas de dibujo para todos los carros.
const MAX = 420;

function nube(THREE, additive) {
  const geo = new THREE.BufferGeometry(), arr = (n) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const at = { position: arr(3), tinte: arr(3), dato: arr(2) };
  for (const [k, a] of Object.entries(at)) geo.setAttribute(k, a);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { alto: { value: 400 }, luz: { value: additive ? 2.6 : 0.9 } },
    vertexShader: 'attribute vec3 tinte; attribute vec2 dato; uniform float alto; varying vec3 vT; varying float vA; void main(){ vT = tinte; vA = dato.y; vec4 p = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * p; gl_PointSize = min( 300.0, dato.x * alto * projectionMatrix[1][1] * 0.5 / max( 0.5, -p.z ) ); }',
    fragmentShader: 'uniform float luz; varying vec3 vT; varying float vA; void main(){ float d = length( gl_PointCoord - 0.5 ) * 2.0; float a = vA * smoothstep( 1.0, ' + (additive ? '0.0' : '0.15') + ', d ); if ( a < 0.004 ) discard; gl_FragColor = vec4( vT * luz, a ); }',
  });
  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 70;
  return { mesh, at, geo, mat };
}

export function createFx(THREE) {
  const group = new THREE.Group(), humo = nube(THREE, false), brillo = nube(THREE, true);
  const vivas = [];                 // partículas: tipo, posición, velocidad, vida
  let cantidad = 1;

  // ---- marcas de goma: un anillo de tramos que se va reescribiendo
  const TRAMOS = 1100, goma = new THREE.BufferGeometry(), gp = new THREE.BufferAttribute(new Float32Array(TRAMOS * 12), 3), idx = [];
  for (let i = 0; i < TRAMOS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  goma.setAttribute('position', gp); goma.setIndex(idx);
  const marcas = new THREE.Mesh(goma, new THREE.MeshBasicMaterial({ color: 0x030303, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  marcas.frustumCulled = false; marcas.renderOrder = 21; marcas.position.y = 0.036;
  let tramo = 0;
  const ultimo = new Map();
  group.add(marcas, humo.mesh, brillo.mesh);

  const rand = (a, b) => a + Math.random() * (b - a);
  const suelta = (p) => { if (vivas.length < MAX - 30) vivas.push(p); };
  const punto = (car, lado, atras) => [car.x + Math.cos(car.heading) * lado + Math.sin(car.heading) * atras, car.z - Math.sin(car.heading) * lado + Math.cos(car.heading) * atras];

  function rastro(id, x, z, ux, uz) {
    const a = ultimo.get(id);
    if (!a) { ultimo.set(id, [x, z]); return; }
    const d = Math.hypot(x - a[0], z - a[1]);
    if (d < 0.4) return;
    ultimo.set(id, [x, z]);
    if (d > 6) return;                                       // un salto (salida nueva) no pinta raya
    const nx = uz * 0.15, nz = -ux * 0.15, o = tramo * 12;
    gp.array.set([a[0] + nx, 0, a[1] + nz, a[0] - nx, 0, a[1] - nz, x - nx, 0, z - nz, x + nx, 0, z + nz], o);
    gp.addUpdateRange(o, 12); gp.needsUpdate = true;
    tramo = (tramo + 1) % TRAMOS;
  }

  // Lo que suelta un carro en este cuadro.
  const CHISPA = [null, [0.22, 0.7, 1], [1, 0.55, 0.12], [1, 0.28, 0.75]];
  function carro(id, car, dt, { frena = false, cerca = true, nivel = 0, humo: tono = null } = {}) {
    const quema = (car.drifting && car.speed > 9) || (frena && car.speed > 16);
    const v = Math.hypot(car.vx, car.vz) || 1;
    for (const s of [-1, 1]) {
      const [x, z] = punto(car, s * 0.80, -1.34), key = id + s;
      if (quema && cerca) {
        rastro(key, x, z, car.vx / v, car.vz / v);
        if (Math.random() < dt * 38 * cantidad) suelta({ k: humo, x, y: 0.25, z, vx: car.vx * 0.18 + rand(-1, 1), vy: rand(0.6, 1.7), vz: car.vz * 0.18 + rand(-1, 1), t: 0, dur: rand(0.55, 1.05), s0: 0.5, s1: rand(2, 3.4), a: 0.34, c: tono ? [tono.r, tono.g, tono.b] : [0.72, 0.68, 0.72] });
      } else ultimo.delete(key);
      // Las chispas del derrape dicen el nivel por el color.
      if (nivel && cerca) for (let i = 0; i < 2; i++) if (Math.random() < cantidad) suelta({ k: brillo, x: x + rand(-0.1, 0.1), y: 0.16, z: z + rand(-0.1, 0.1), vx: car.vx * 0.72 + rand(-3, 3), vy: rand(1.5, 5), vz: car.vz * 0.72 + rand(-3, 3), g: 16, t: 0, dur: rand(0.15, 0.4), s0: 0.16 + nivel * 0.07, s1: 0.05, a: 1, c: CHISPA[nivel] });
      if ((car.boostTime > 0 || car.nitroOn) && cerca) {
        for (let i = 0; i < (cantidad > 0.5 ? 2 : 1); i++) {
          const [ex, ez] = punto(car, s * 0.46, -2.25 - rand(0, 0.35));
          suelta({ k: brillo, x: ex, y: 0.33, z: ez, vx: car.vx * 0.78, vy: rand(-0.1, 0.3), vz: car.vz * 0.78, t: 0, dur: rand(0.07, 0.16), s0: 0.5, s1: 0.12, a: 0.6, c: car.nitroOn ? (i ? [0.25, 0.75, 1] : [0.75, 0.4, 1]) : i ? [1, 0.42, 0.08] : [0.3, 0.62, 1] });
        }
      }
    }
  }

  function chispas(x, y, z, fuerza, vx = 0, vz = 0) {
    const n = Math.round(Math.min(18, 5 + fuerza) * cantidad);
    for (let i = 0; i < n; i++) suelta({ k: brillo, x, y, z, vx: vx * 0.5 + rand(-5, 5), vy: rand(1, 6), vz: vz * 0.5 + rand(-5, 5), g: 15, t: 0, dur: rand(0.2, 0.55), s0: rand(0.12, 0.24), s1: 0.04, a: 1, c: [1, rand(0.55, 0.85), 0.25] });
  }
  function estallido(x, y, z, c) {
    for (let i = 0; i < 22 * cantidad; i++) suelta({ k: brillo, x, y, z, vx: rand(-6, 6), vy: rand(0, 6), vz: rand(-6, 6), g: 4, t: 0, dur: rand(0.25, 0.6), s0: rand(0.4, 1.1), s1: 0.1, a: 0.8, c });
  }
  function confeti(x, z) {
    for (let i = 0; i < 150 * cantidad; i++) suelta({ k: humo, x: x + rand(-7, 7), y: rand(5, 10), z: z + rand(-7, 7), vx: rand(-1.5, 1.5), vy: rand(-1.2, 1), vz: rand(-1.5, 1.5), g: 1.3, t: 0, dur: rand(1.8, 3.4), s0: 0.22, s1: 0.22, a: 1, c: [[0.83, 0.13, 0.18], [1, 0.77, 0.18], [0.1, 0.35, 0.75], [0.1, 0.6, 0.35], [1, 1, 1]][i % 5] });
  }

  // `luces`: focos quietos de este cuadro (los de freno): x, y, z, tamaño, fuerza.
  function update(dt, luces = [], alto = 400) {
    for (let i = vivas.length - 1; i >= 0; i--) {
      const p = vivas[i];
      if ((p.t += dt) >= p.dur) { vivas[i] = vivas[vivas.length - 1]; vivas.pop(); continue; }
      p.vy -= (p.g || 0) * dt;
      p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
      if (!p.g) { const f = Math.exp(-dt * 2.2); p.vx *= f; p.vz *= f; }
    }
    for (const n of [humo, brillo]) {
      const { position: P, tinte: T, dato: D } = n.at;
      let i = 0;
      for (const p of vivas) {
        if (p.k !== n) continue;
        const u = p.t / p.dur;
        P.setXYZ(i, p.x, p.y, p.z); T.setXYZ(i, ...p.c); D.setXY(i, p.s0 + (p.s1 - p.s0) * Math.sqrt(u), p.a * (1 - u)); i++;
      }
      if (n === brillo) for (const [x, y, z, s, a, tono] of luces) { if (i >= MAX) break; P.setXYZ(i, x, y, z); if (tono) T.setXYZ(i, tono.r, tono.g, tono.b); else T.setXYZ(i, 1, 0.09, 0.07); D.setXY(i, s, a); i++; }
      n.geo.setDrawRange(0, i); n.mesh.visible = i > 0;
      n.mat.uniforms.alto.value = alto;
      P.needsUpdate = T.needsUpdate = D.needsUpdate = true;
    }
  }
  function limpiar() { vivas.length = 0; ultimo.clear(); gp.array.fill(0); gp.clearUpdateRanges(); gp.needsUpdate = true; update(0); }

  return { group, carro, chispas, estallido, confeti, update, limpiar, punto, set cantidad(v) { cantidad = v; }, set noche(v) { humo.mat.uniforms.luz.value = v ? 0.16 : 0.9; }, get vivas() { return vivas.length; } };
}
