// Los objetos en la calle: la cáscara, la funda de agua, el hoyo, la
// sombrilla, el bocinazo, el motoconcho y los globos de la batalla.
import { pieza } from './landmarks.js';

export function createProps(THREE) {
  const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const amarillo = lam(0xffd020, { side: THREE.DoubleSide, emissive: 0x6a5000 }), crema = lam(0xfff0b0), agua = new THREE.MeshLambertMaterial({ color: 0x4ab8ff, transparent: true, opacity: 0.8, emissive: 0x0a3a6a }), blanco = lam(0xf4f4f4), negro = lam(0x101014), gris = lam(0x5a5c62), rosa = lam(0xff4fc0, { side: THREE.DoubleSide, emissive: 0x4a0a36 }), claro = lam(0xffffff, { side: THREE.DoubleSide, emissive: 0x333333 });
  const pon = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const petalo = new THREE.ConeGeometry(0.2, 1.05, 5), tallo = new THREE.CylinderGeometry(0.12, 0.2, 0.5, 6), bola = new THREE.SphereGeometry(0.62, 14, 10), nudo = new THREE.ConeGeometry(0.28, 0.42, 8), disco = new THREE.CircleGeometry(1.75, 18), piedra = new THREE.DodecahedronGeometry(0.34), gajo = new THREE.SphereGeometry(2.1, 3, 5, 0, Math.PI / 4, 0, Math.PI * 0.36), palo = new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), burbuja = new THREE.SphereGeometry(2.7, 18, 12), anillo = new THREE.RingGeometry(0.86, 1, 40), cuerda = new THREE.CylinderGeometry(0.035, 0.035, 3.4, 5);
  const HACE = {
    aceite(g) { pon(g, tallo, amarillo, 0, 0.42, 0); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283; pon(g, petalo, i % 2 ? amarillo : crema, Math.sin(a) * 0.45, 0.24, Math.cos(a) * 0.45, Math.cos(a) * 1.9, 0, -Math.sin(a) * 1.9); } g.scale.setScalar(1.35); },
    misil(g) { pon(g, bola, agua); pon(g, nudo, blanco, 0, 0.7, 0, Math.PI); },
    bache(g) { const d = pon(g, disco, negro, 0, 0.07, 0, -Math.PI / 2); d.material = new THREE.MeshBasicMaterial({ color: 0x050507, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); for (let i = 0; i < 10; i++) { const a = i * 0.63; pon(g, piedra, gris, Math.sin(a) * 1.75, 0.08, Math.cos(a) * 1.75, a, a * 2).scale.setScalar(0.6 + (i % 3) * 0.3); } },
    escudo(g) { const s = new THREE.Group(); for (let i = 0; i < 8; i++) pon(s, gajo, i % 2 ? rosa : claro, 0, 0, 0, 0, (i / 8) * 6.283); s.position.y = 0.9; pon(s, palo, blanco, 0, 1.2); g.add(s); g.userData.gira = s; pon(g, burbuja, new THREE.MeshBasicMaterial({ color: 0xff9ae0, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.6); },
    rayo(g) { for (const c of [0xffc52e, 0xff4fc0]) pon(g, anillo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 0.5, 0, -Math.PI / 2); },
    moto(g) { const m = pieza(THREE, 'moto'), p = pieza(THREE, 'gente1'); if (m) { m.position.z = 5.6; m.scale.setScalar(1.25); g.add(m); } if (p) { p.position.set(0, 0.45, 5.35); p.scale.set(1.1, 0.95, 1.1); g.add(p); } pon(g, cuerda, blanco, 0, 0.62, 3.6, Math.PI / 2); },
  };
  const GLOBO = [0x5dffb4, 0x28a8ff, 0xb6ff3c, 0x9a5cff, 0xff8a1e, 0xf0e8d0];
  const globos = new THREE.InstancedMesh(new THREE.SphereGeometry(0.52, 12, 9), new THREE.MeshLambertMaterial({ emissive: 0x333333 }), 18);
  globos.frustumCulled = false; globos.visible = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  return {
    globos,
    hacer(kind) { if (!HACE[kind]) return null; const g = new THREE.Group(); HACE[kind](g); return g; },
    // Los globos que le quedan a cada quien, bailando sobre el techo.
    ponGlobos(lista, t) {
      let n = 0;
      lista.forEach(({ mesh, cuantos, yo }, i) => { for (let k = 0; k < cuantos; k++) { const a = (k / 3) * 6.283 + t * 0.6; v.set(mesh.position.x + Math.sin(a) * 0.62, 2.6 + Math.sin(t * 3 + k * 2 + i) * 0.13 + (k % 2) * 0.22, mesh.position.z + Math.cos(a) * 0.62); globos.setMatrixAt(n, m4.compose(v, q, s.set(1, 1.18, 1))); globos.setColorAt(n++, col.setHex(yo ? 0xff4fc0 : GLOBO[i % 6])); } });
      globos.count = n; globos.instanceMatrix.needsUpdate = true; if (globos.instanceColor) globos.instanceColor.needsUpdate = true;
    },
  };
}
