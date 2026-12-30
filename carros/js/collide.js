// Choques entre coches: cada uno es un círculo. Si se pisan se separan a partes
// iguales y se reparten la velocidad con la que se acercaban. Módulo puro.
export const CAR_RADIUS = 1.45;
const BOUNCE = 0.35;

export function collideCars(cars) {
  const hits = [];
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      let dx = b.x - a.x, dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      if (d >= CAR_RADIUS * 2) continue;
      if (d < 1e-6) { dx = 1; dz = 0; d = 1; a.x -= 0.5; b.x += 0.5; }
      const nx = dx / d, nz = dz / d;
      const push = (CAR_RADIUS * 2 - Math.hypot(b.x - a.x, b.z - a.z)) / 2;
      if (push > 0) { a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push; }
      const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (closing > 0) {
        const k = closing * (1 + BOUNCE) / 2;
        a.vx -= nx * k; a.vz -= nz * k; b.vx += nx * k; b.vz += nz * k;
        a.speed = Math.hypot(a.vx, a.vz); b.speed = Math.hypot(b.vx, b.vz);
      }
      hits.push({ a: i, b: j, force: Math.max(0, closing) });
    }
  }
  return hits;
}
