// Las copas y el modo carrera: qué pruebas hay, qué piden, qué dan y qué se
// abre después. Módulo puro.
export const PUNTOS = [15, 12, 10, 8, 6, 4];

export const COPAS = [
  { id: 'hortensia', nombre: 'Copa Hortensia', desc: 'Para calentar motores', nivel: 0.35, premio: [300, 180, 100], pruebas: [{ pista: 'hortensias', hora: 'tarde' }, { pista: 'yuna', hora: 'noche' }, { pista: 'libertad', hora: 'tarde', reves: true }, { pista: 'duarte', hora: 'noche' }] },
  { id: 'yuna', nombre: 'Copa del Yuna', desc: 'Aquí ya empujan', nivel: 0.6, premio: [550, 320, 180], pruebas: [{ pista: 'autopista', hora: 'noche' }, { pista: 'yuna', hora: 'noche', reves: true }, { pista: 'recta', hora: 'tarde' }, { pista: 'libertad', hora: 'noche' }] },
  { id: 'cordillera', nombre: 'Copa Cordillera', desc: 'Solo para los duros', nivel: 0.9, premio: [1000, 600, 300], pruebas: [{ pista: 'duarte', hora: 'noche', reves: true }, { pista: 'autopista', hora: 'tarde', reves: true }, { pista: 'hortensias', hora: 'noche', reves: true }, { pista: 'grande', hora: 'noche' }] },
];
export const copaAbierta = (profile, i) => i === 0 || (profile.copas[COPAS[i - 1].id] || 9) <= 3;

export function createCopa(copa, ids) {
  const api = { copa, carrera: 0, puntos: Object.fromEntries(ids.map((id) => [id, 0])), ultima: [], anota, tabla, get terminada() { return api.carrera >= copa.pruebas.length; } };
  function tabla() { return ids.map((id) => ({ id, puntos: api.puntos[id] })).sort((a, b) => b.puntos - a.puntos || api.ultima.indexOf(a.id) - api.ultima.indexOf(b.id)); }
  function anota(orden) {
    const antes = tabla().map((r) => r.id);
    orden.forEach((id, i) => { api.puntos[id] += PUNTOS[i] || 0; });
    api.ultima = orden; api.carrera++;
    return tabla().map((r, i) => ({ ...r, gana: PUNTOS[orden.indexOf(r.id)] || 0, mueve: antes.indexOf(r.id) - i }));
  }
  return api;
}

// ------------------------------------------------------------ modo carrera --
const pr = (id, modo, extra) => ({ id, modo, ...extra });
const barrio = (id, nombre, jefe, [nivel, duelo], nota, regalo, [pDerrape, tVuelta], premio, [pCarrera, pReloj, pElim, pDuelo], textos) => ({
  id, nombre, jefe, nivel, nota, regalo, textos,
  pruebas: [
    pr(`${id}-1`, 'carrera', { nombre: `Vuelta por ${nombre}`, hora: 'tarde', pista: pCarrera, vueltas: 1, puesto: 3, premio }),
    pr(`${id}-2`, 'derrape', { nombre: 'Noche de derrapes', hora: 'noche', segundos: 60, puntos: pDerrape, premio }),
    pr(`${id}-3`, 'contrarreloj', { nombre: 'Contra el reloj', hora: 'tarde', pista: pReloj, vueltas: 1, reves: nivel > 0.5, tiempo: tVuelta, premio }),
    pr(`${id}-4`, 'eliminacion', { nombre: 'El último se va', hora: 'noche', pista: pElim, reves: nivel > 0.6, premio: Math.round(premio * 1.2) }),
    pr(`${id}-5`, 'batalla', { nombre: 'Globos en el parque', hora: nivel > 0.5 ? 'noche' : 'tarde', premio: Math.round(premio * 1.2) }),
    pr(`${id}-jefe`, 'duelo', { nombre: `Duelo con ${jefe}`, hora: 'noche', pista: pDuelo, vueltas: 1, reves: nivel > 0.6 && nivel < 0.8, puesto: 1, jefe: true, nivel: duelo, premio: premio * 3 }),
  ],
});
export const BARRIOS = [
  barrio('duarte', 'la Calle Duarte', 'Jima', [0.28, 0.5], 0, ['vinyl', 'olas'], [300, 180], 90, ['hortensias', 'hortensias', 'hortensias', 'hortensias'], ['¿Tú eres el nuevo? Aquí en la Duarte se aprende chocando. Gana tres pruebas y hablamos.', 'Bueno… me ganaste. Pero espérate a ver a Yuna, esa no perdona.']),
  barrio('agosto', 'la 16 de Agosto', 'Yuna', [0.42, 0.7], 1.5, ['neon', 'yuna'], [420, 176], 130, ['libertad', 'yuna', 'libertad', 'yuna'], ['Me dijeron que le ganaste a Jima. A Jima le gana mi abuela. Ponle estilo a ese carro y ven.', 'Está bien, corres. Toma mi neón, que a ti te hace más falta.']),
  barrio('libertad', 'la Avenida Libertad', 'Maimón', [0.55, 0.42], 3, ['wheels', 'malla'], [540, 147], 180, ['yuna', 'libertad', 'hortensias', 'libertad'], ['En la Libertad mando yo. Y ese carrito tuyo parece de juguete.', 'No puede ser… ¡Me distraje con una gallina! Llévate mis rines.']),
  barrio('columna', 'la Columna', 'Masipedro', [0.66, 0.5], 4.5, ['kit', 'ancho'], [660, 220], 240, ['autopista', 'autopista', 'libertad', 'autopista'], ['Yo no hablo mucho. Yo paso por encima.', 'Respeto. Ese kit te lo ganaste tú solito.']),
  barrio('rey', 'todo Bonao', 'Sonador', [0.85, 1.05], 6, ['finish', 'cromo'], [780, 172], 320, ['recta', 'duarte', 'autopista', 'grande'], ['Llegaste hasta aquí. Nadie me ha ganado de noche en mi ciudad.', 'Bonao tiene rey nuevo. Cuídame la corona… por ahora.']),
];
export const PRUEBAS = BARRIOS.flatMap((b) => b.pruebas.map((p) => ({ ...p, barrio: b.id })));
// Medido con simulaciones en estas mismas pistas: jugando bien se gana más o
// menos la mitad de las veces y sin girar, casi nunca. El número del jefe
// parece bajo en algunos porque sus carros ya corren más de fábrica.
const PARA_EL_JEFE = 3;

export const barrioAbierto = (profile, i) => i === 0 || !!profile.hechos[`${BARRIOS[i - 1].id}-jefe`];
export function pruebaAbierta(profile, id, nota) {
  const i = BARRIOS.findIndex((b) => b.pruebas.some((p) => p.id === id));
  if (i < 0 || !barrioAbierto(profile, i)) return { ok: false, falta: 'Primero gánale al jefe anterior' };
  const b = BARRIOS[i], p = b.pruebas.find((x) => x.id === id);
  if (!p.jefe) return { ok: true, falta: '' };
  const hechas = b.pruebas.filter((x) => !x.jefe && profile.hechos[x.id]).length;
  if (hechas < PARA_EL_JEFE) return { ok: false, falta: `Gana ${PARA_EL_JEFE - hechas} prueba${PARA_EL_JEFE - hechas > 1 ? 's' : ''} más` };
  if (nota < b.nota) return { ok: false, falta: `Tu carro necesita nota ${b.nota.toFixed(1)}` };
  return { ok: true, falta: '' };
}
export const META = {
  carrera: (p) => `Queda entre los ${p.puesto} primeros`, duelo: () => 'Llega primero', derrape: (p) => `Junta ${p.puntos} puntos en ${p.segundos} segundos`,
  contrarreloj: (p) => `${p.vueltas > 1 ? `${p.vueltas} vueltas` : 'Haz el recorrido'} en menos de ${Math.floor(p.tiempo / 60)}:${String(p.tiempo % 60).padStart(2, '0')}`, eliminacion: () => 'Cada 18 segundos se va el último', batalla: () => 'Revienta globos y cuida los tuyos',
};
// ¿Pasó la prueba? `r`: { puesto, tiempo, puntos, gano }.
export function superada(p, r) {
  if (p.modo === 'derrape') return r.puntos >= p.puntos;
  if (p.modo === 'contrarreloj') return !!r.tiempo && r.tiempo <= p.tiempo;
  if (p.modo === 'carrera' || p.modo === 'duelo') return r.puesto <= (p.puesto || 1);
  return !!r.gano;
}
// Apunta una prueba ganada y da el premio; el regalo del jefe, solo una vez.
export function cobrar(profile, id, llave) {
  const p = PRUEBAS.find((x) => x.id === id), b = BARRIOS.find((x) => x.id === p.barrio), nueva = !profile.hechos[id];
  const monedas = nueva ? p.premio : Math.round(p.premio * 0.4), q = { ...profile, coins: profile.coins + monedas, hechos: { ...profile.hechos, [id]: (profile.hechos[id] || 0) + 1 }, owned: [...profile.owned] };
  let regalo = null;
  if (nueva && p.jefe) { regalo = b.regalo; const k = llave(...regalo); if (!q.owned.includes(k)) q.owned.push(k); }
  return { profile: q, monedas, regalo, nueva };
}
