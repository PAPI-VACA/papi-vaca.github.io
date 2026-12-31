// El garaje: un local con luces de neón y piso pulido donde se ve y se arma el
// carro. Es una escena aparte: mientras se está aquí, la ciudad no se dibuja.
import { haloTexture, pulsarNeon, encender, setDetail } from './carmesh.js';
import { matMundo } from './kit.js';
import { prepara, DE_FRENTE } from './luz.js';

// Desde dónde se mira cada cosa: giro del carro, cámara (lado, alto, fondo),
// altura a la que apunta, cuánto se corre el carro a la derecha y apertura.
const VISTAS = {
  menu: [0.66, 0, 1.25, 7.6, 0.48, 0, 38], entero: [0.66, 0, 1.2, 7.4, 0.62, 1.15, 39], frente: [0.36, 0, 0.95, 6.0, 0.55, 0.95, 39], atras: [Math.PI - 0.55, 0, 1.2, 6.1, 0.62, 0.95, 39],
  lado: [-Math.PI / 2 + 0.22, 0, 1.0, 6.6, 0.58, 1.1, 40], rueda: [-1.12, 0, 0.7, 4.9, 0.42, 1.2, 38], alto: [0.5, 0, 3.4, 5.3, 0.5, 0.95, 42], bajo: [-0.95, 0, 0.5, 6.4, 0.5, 1.05, 40],
};

export function createGaraje(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07070c);
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const lam = (color, o = {}) => prepara(new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }), `taller-${!!o.map}-${!!o.emissiveMap}`), pared = (tinte) => matMundo(THREE, 'concreto', { escala: 2.6, tinte });
  const box = (x, y, z, w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m); return m; };
  const brillo = (color, opacity, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: haloTexture(THREE), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));

  box(0, 3, -7, 26, 6, 0.3, pared(0x9aa0b4)); box(-11, 3, 0, 0.3, 6, 16, pared(0x8a90a8)); box(11, 3, 0, 0.3, 6, 16, pared(0x8a90a8)); box(0, 6.1, 0, 26, 0.2, 18, lam(0x15161d));
  const puerta = tex(512, 256, (x, w, h) => {
    x.fillStyle = '#6b7180'; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) { x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(0, y, w, 4); x.fillStyle = 'rgba(0,0,0,.32)'; x.fillRect(0, y + 9, w, 5); }
    x.save(); x.translate(w / 2, h / 2); x.rotate(-0.05); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = "900 128px 'Avenir Next Condensed','Bahnschrift',Impact,sans-serif"; x.lineJoin = 'round';
    x.lineWidth = 30; x.strokeStyle = '#120a2a'; x.strokeText('BONAO', 0, 6, 470); x.lineWidth = 14; x.strokeStyle = '#fff'; x.strokeText('BONAO', 0, 6, 470);
    const q = x.createLinearGradient(0, -60, 0, 60); q.addColorStop(0, '#18ffb0'); q.addColorStop(1, '#7a2cff'); x.fillStyle = q; x.fillText('BONAO', 0, 6, 470); x.restore();
  });
  box(0, 2.35, -6.8, 8.6, 4.5, 0.1, lam(0xffffff, { map: puerta, emissive: 0xffffff, emissiveMap: puerta, emissiveIntensity: 0.32 }));
  const tubos = [[-5.4, 0x18ff9a], [5.4, 0x9a3cff]].map(([x, c]) => {
    box(x, 2.4, -6.7, 0.12, 4.6, 0.12, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4) }));
    const h = brillo(c, 0.2, 6, 9); h.position.set(x, 2.4, -6.55); scene.add(h);
    const luz = new THREE.PointLight(c, 20, 14, 1.6); luz.position.set(x, 2.6, -5.4); scene.add(luz);
    return { h, luz };
  });
  for (const x of [-3.2, 3.2]) box(x, 5.9, 1, 0.22, 0.08, 7, new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9.6, 10.5) }));
  const foco = new THREE.SpotLight(0xfff4e2, 330, 18, 0.95, 0.8, 1.4); foco.position.set(1.5, 5.7, 4); scene.add(foco, foco.target);
  const relleno = new THREE.PointLight(0xdfe8ff, 60, 18, 1.4); relleno.position.set(-3, 5, 5); scene.add(relleno);
  scene.add(new THREE.HemisphereLight(0x8a90c0, 0x2a2438, 0.7));

  // Lo que hay en un taller: gavetero, gomas, bocinas, banco y un gato.
  const rojo = lam(0xa81f2a, { metalness: 0.4, roughness: 0.4 }), negro = lam(0x14151a), gris = lam(0x7c8494, { metalness: 0.6, roughness: 0.4 });
  box(-8.4, 1, -5.8, 2.6, 2, 1.1, rojo); for (let i = 0; i < 5; i++) box(-8.4, 0.35 + i * 0.36, -5.22, 2.4, 0.04, 0.05, gris); box(-8.4, 2.06, -5.8, 2.8, 0.12, 1.2, negro);
  for (let i = 0; i < 4; i++) box(-9.3 + i * 0.6, 2.3, -5.8, 0.3, 0.36, 0.3, lam([0x2f79b8, 0xe9a62c, 0x3f9d6a, 0xff4fb0][i]));
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.17, 10, 20), negro); t.rotation.x = Math.PI / 2; t.position.set(7.6 + k * 1.15, 0.2 + i * 0.34, -5.6); scene.add(t); }
  const conos = [];
  box(8.6, 1.2, -2.4, 1.2, 2.4, 1.3, negro);
  for (const y of [0.65, 1.7]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.12, 24), gris); w.rotation.z = Math.PI / 2; w.position.set(7.98, y, -2.4); scene.add(w); conos.push(w); }

  // Piso pulido: el carro repetido boca abajo, y encima un cristal oscuro.
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), prepara(new THREE.MeshStandardMaterial({ color: 0x15161c, roughness: 0.22, metalness: 0.2, transparent: true, opacity: 0.8 }), 'liso'));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = 0.005; suelo.receiveShadow = true; scene.add(suelo);
  const neonLuz = new THREE.PointLight(0xffffff, 0, 6, 1.6); neonLuz.position.set(0, 0.3, 0); scene.add(neonLuz);
  const faros = [-1, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(THREE), color: 0xfff2d0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.7 })); s.scale.setScalar(0.8); scene.add(s); return s; });

  foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); foco.shadow.bias = -0.0006; foco.shadow.normalBias = 0.03;
  let car = null, reflejo = null, vista = [...VISTAS.menu], meta = VISTAS.menu, giroMano = 0, brinco = 0, brincos = 0;
  const inversa = new THREE.Matrix4();
  function reflejar() {
    if (reflejo) scene.remove(reflejo);
    if (!car) return;
    car.updateMatrixWorld(true); inversa.copy(car.matrixWorld).invert();
    reflejo = new THREE.Group();
    car.traverseVisible((o) => {
      if (!o.isMesh || !o.layers.isEnabled(DE_FRENTE) || o.userData.luz || o.userData.sombra || o.material.blending === THREE.AdditiveBlending || o.geometry.type === 'PlaneGeometry') return;
      const m = new THREE.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.matrix.multiplyMatrices(inversa, o.matrixWorld); reflejo.add(m);
    });
    scene.add(reflejo);
  }
  return {
    scene,
    get vista() { return Object.keys(VISTAS).find((k) => VISTAS[k] === meta); },
    poner(mesh) { car = mesh; setDetail(mesh, true); scene.add(mesh); mesh.visible = true; for (const w of mesh.userData.parts.front) w.rotation.y = 0; reflejar(); },
    quitar(devuelta) { if (car) { scene.remove(car); devuelta.add(car); } car = null; if (reflejo) scene.remove(reflejo); reflejo = null; },
    reflejar,
    mirar(nombre, yaMismo) { meta = VISTAS[nombre] || VISTAS.entero; giroMano = 0; if (yaMismo) vista = [...meta]; },
    girar(d) { giroMano += d; },
    brincar(n = 2) { brincos = n; },
    update(camera, dt, t, golpe) {
      const k = 1 - Math.exp(-dt * 6);
      for (let i = 0; i < 7; i++) { let d = meta[i] - vista[i]; if (i === 0) d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; vista[i] += d * k; }
      const [giro, x, y, z, mira, lado, fov] = vista;
      if (!car) return;
      if (brincos > 0 || brinco > 0) { brinco += dt * 5.5; if (brinco > Math.PI) { brinco = 0; brincos--; } }
      const alto = brincos > 0 ? Math.sin(brinco) * 0.34 : 0;
      car.position.set(lado, alto, 0);
      car.rotation.set(brincos % 2 ? alto * 0.28 : -alto * 0.28, giro + giroMano + (meta === VISTAS.menu ? Math.sin(t * 0.35) * 0.16 : 0), 0);
      car.updateMatrixWorld();
      if (reflejo) { reflejo.position.set(lado, -alto, 0); reflejo.rotation.set(-car.rotation.x, car.rotation.y, 0); reflejo.scale.y = -1; }
      pulsarNeon(car, t, 1, golpe);
      encender(car, { noche: false, frena: false }); car.userData.parts.calle.uMio.value = 0;
      neonLuz.color.copy(car.userData.parts.neonColor || neonLuz.color); neonLuz.position.x = lado; neonLuz.intensity = car.userData.parts.neonColor ? 14 : 0;
      faros.forEach((s, i) => { s.position.set(i ? 0.66 : -0.66, 0.60, 2.0).applyMatrix4(car.matrixWorld); s.material.color.copy(car.userData.parts.faro); s.material.opacity = 0.35 * Math.max(0, Math.cos(car.rotation.y)); });
      for (const { h, luz } of tubos) { h.material.opacity = 0.16 + golpe * 0.1; luz.intensity = 15 + golpe * 9; }
      for (const c of conos) c.scale.set(1, 1 + golpe * 0.6, 1);
      camera.position.set(x + Math.sin(t * 0.4) * 0.06, y, z);
      if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.lookAt(0, mira, 0);
    },
  };
}
