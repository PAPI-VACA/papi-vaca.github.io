// Arranque del juego: escena, parrilla, bucle y el estado que leen las pruebas.
import * as THREE from '../vendor/three.module.js';
import { createPerfMonitor } from './perf.js';
import { createCar, stepCar, DEFAULT_SPEC } from './car.js';
import { createInput, defaultMap } from './input.js';
import { buildCar, applyLook, setDetail, loadModels, pulsarNeon, CARS, encender, WHEEL } from './carmesh.js';
import { BONAO, BONAO_REVES, pistaLarga, pointAt, hitWall, nearest } from './track.js';
import { PISTAS } from './pistas.js';
import { BONAO_STREETS, BONAO_PLACES } from './bonao.js';
import { buildCity } from './city.js';
import { buildGround } from './scenery.js';
import { loadBonao, reloj } from './landmarks.js';
import { buildTrack, applyTrackEffects, pintura } from './trackmesh.js';
import { createProps } from './props.js';
import { COPAS, BARRIOS, PRUEBAS, META, createCopa, copaAbierta, barrioAbierto, pruebaAbierta, superada, cobrar } from './copas.js';
import { createArena, createBatalla, pilotoBatalla } from './batalla.js';
import { CIUDAD } from './ciudad.js';
import { unpackLayout } from './layout.js';
import { chaseCamera } from './camera.js';
import { createRace, updateRace } from './race.js';
import { createDriver, driveAI, levelFor, rivalSpec, DIFICULTAD } from './ai.js';
import { drawHud, tiempo, falta } from './hud.js';
import { rollItem, useItem, tickEffects, NOMBRES, GOLPES, queja, burla } from './items.js';
import { loadProfile, saveProfile } from './save.js';
import { TALLER, HOJAS, FABRICA, carSpec, coinsFor, elegir, estado, notaVisual, ficha, limpiaPlaca, llave, opcion, upgradeFraction } from './garage.js';
import { createGaraje } from './garaje.js';
import { crearLuz } from './luz.js';
import { loadKit } from './kit.js';
import { createAudio } from './audio.js';
import { collideCars } from './collide.js';
import { createScreens } from './screens.js';
import { createFx } from './fx.js';
import { createPilot, createRescate } from './pilot.js';
import { createScore, MONEDAS_POR_PUNTO } from './score.js';
import { driftLevel } from './car.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const GRID = 6;

const canvas = document.getElementById('canvas');
const loadBox = document.getElementById('load');
const hud = document.getElementById('hud');
const hudCtx = hud.getContext('2d');

const perf = createPerfMonitor({ target: 60, floor: 30, maxScale: 2, minScale: 0.8 });

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setClearColor(0x000000, 1);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 3200);

// Los coches y los edificios vienen modelados: hay que tenerlos antes de
// montar nada.
const hito = (n) => performance.mark(n);     // para saber en qué se va el tiempo al abrir
let luz;
hito('empieza');
await Promise.all([loadModels(), loadBonao(), loadKit(THREE), crearLuz(THREE, renderer, scene, camera).then((l) => { luz = l; })]).catch((e) => {
  document.getElementById('msg').textContent = 'No se pudo cargar el juego. Revisa la conexión y vuelve a abrir.';
  throw e;
});

hito('cargado');
const suelo = buildGround(THREE);
scene.add(suelo);

// El mundo en el que se corre: una pista y la ciudad que la rodea. El centro
// viene con el juego; las pistas largas se bajan la primera vez que se eligen.
const datosDe = { centro: { id: 'centro', streets: BONAO_STREETS, places: BONAO_PLACES, ciudad: CIUDAD } };
let track = BONAO, trackMesh, city, mundo = '';
function montar(id, reves) {
  if (mundo === `${id}${reves}`) return;
  if (trackMesh) { scene.remove(trackMesh, city); city.userData.soltar(); trackMesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  const d = datosDe[id];
  mundo = `${id}${reves}`;
  track = id === 'centro' ? (reves ? BONAO_REVES : BONAO) : pistaLarga(d, reves);
  trackMesh = buildTrack(THREE, track, perf.effects);
  trackMesh.add(pintura(THREE, track));
  city = buildCity(THREE, track, id === 'centro' ? d : { ...d, streets: d.calles }, reves);
  city.userData.efectos(perf.effects);
  scene.add(trackMesh, city);
  luz.mundo(track, trackMesh);
}
montar('centro', false);
{ const p = pointAt(track, -12); camera.position.set(p.x, 3, p.z); city.userData.recortar(camera, true); }

const garaje = createGaraje(THREE);
garaje.scene.environment = luz.entorno(garaje.scene); garaje.scene.environmentIntensity = 0.9;

// La parrilla: cinco rivales y el jugador, que sale el último.
const RIVAL_LOOKS = [
  { nombre: 'Maimón', base: 'vortice', paint: 'cian', hood: 'negro', wheels: 'turbina', spoiler: 'gt', vinyl: 'rayos', vinylColor: 'blanco', neon: 'yuna' },
  { nombre: 'Yuna', base: 'cometa', paint: 'lima', roof: 'negro', wheels: 'malla', spoiler: 'cola', vinyl: 'olas', vinylColor: 'azul', neon: 'menta', kit: 'calle' },
  { nombre: 'Jima', base: 'relampago', paint: 'violeta', finish: 'perla', wheels: 'estrella', spoiler: 'ninguno', vinyl: 'hortensias', vinylColor: 'rosa', neon: 'violeta' },
  { nombre: 'Masipedro', base: 'trueno', paint: 'naranja', wheels: 'aspa', spoiler: 'doble', vinyl: 'llamas', vinylColor: 'amarillo', neon: 'sol', kit: 'ancho' },
  { nombre: 'Sonador', base: 'relampago', paint: 'hueso', finish: 'mate', wheels: 'radios', spoiler: 'alto', vinyl: 'tribal', vinylColor: 'negro', neon: 'hortensia', kit: 'calle' },
];

function gridSpot(i) {
  // Escalonados detrás de la meta, como en una parrilla de verdad.
  const along = track.salida - 6 - i * 7.5;
  const p = pointAt(track, along);
  const lat = (i % 2 ? 1 : -1) * 3.4;
  return { x: p.x + Math.cos(p.heading) * lat, z: p.z - Math.sin(p.heading) * lat, heading: p.heading };
}

function resetCar(car, spot) {
  Object.assign(car, {
    x: spot.x, z: spot.z, heading: spot.heading,
    vx: 0, vz: 0, speed: 0, forward: 0, lateral: 0,
    drifting: false, driftInput: false, driftCharge: 0, boost: 0, boostTime: 0, nitro: 0.25, nitroOn: false, soltado: 0, clear: 1,
  });
}

const racers = [];
for (let i = 0; i < GRID - 1; i++) {
  const look = RIVAL_LOOKS[i % RIVAL_LOOKS.length];
  const base = CARS[look.base];
  const spec = { ...DEFAULT_SPEC, ...base.spec };
  const car = createCar(spec);
  const mesh = buildCar(THREE, { ...FABRICA[look.base], ...look, model: look.base });
  scene.add(mesh);
  racers.push({ base: look.base, id: 'rival' + (i + 1), nombre: look.nombre, isPlayer: false, car, spec, mesh, driver: createDriver(track, levelFor(0.45), { seed: i * 7 + 3 }) });
}

// El perfil del jugador: monedas, coches, mejoras y cómo lleva el coche.
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
let profile = loadProfile(storage);

// Un carro por modelo, hecho la primera vez que se mira.
const misCarros = {};
const miCarro = (id) => (misCarros[id] ||= buildCar(THREE, { ...profile.looks[id] || FABRICA[id], model: id }));
let playerMesh = miCarro(profile.car);
scene.add(playerMesh);
const car = createCar(DEFAULT_SPEC);
const player = { id: 'yo', nombre: 'Tú', isPlayer: true, car, spec: DEFAULT_SPEC, mesh: playerMesh, driver: null };
racers.push(player);

function applyProfile() {
  const base = { ...DEFAULT_SPEC, ...(CARS[profile.car] ? CARS[profile.car].spec : {}) };
  player.spec0 = player.spec = carSpec(base, profile.upgrades);
  car.spec = player.spec;
  if (playerMesh !== miCarro(profile.car)) cambiarCarro(profile.car);
  applyLook(THREE, playerMesh, profile.look);
}

function cambiarCarro(id) {
  const antes = playerMesh, dentro = antes.parent === garaje.scene;
  if (dentro) garaje.quitar(scene);
  scene.remove(antes);
  playerMesh = miCarro(id);
  player.mesh = playerMesh;
  if (typeof game !== 'undefined') game.playerMesh = playerMesh;
  if (dentro) garaje.poner(playerMesh); else scene.add(playerMesh);
}

for (const r of racers) r.driver && (r.driver.id = r.id);

// Cajas de objetos: giran, desaparecen al cogerlas y vuelven a los pocos
// segundos. Están donde dice el circuito.
const boxGeo = new THREE.BoxGeometry(1.6, 1.6, 1.6);
const boxTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 128, 128);
  f.addColorStop(0, '#ffd75a'); f.addColorStop(1, '#f39a1e');
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#a34a0a'; g.lineWidth = 10; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 88px system-ui, sans-serif';
  g.strokeText('?', 64, 70); g.fillText('?', 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const boxMat = new THREE.MeshLambertMaterial({ map: boxTex, emissive: 0xffffff, emissiveMap: boxTex, emissiveIntensity: 0.45 });
const boxes = [];
function masCajas(n) {
  while (boxes.length < n) { const mesh = new THREE.Mesh(boxGeo, boxMat); scene.add(mesh); boxes.push({ x: 0, z: 0, mesh, back: 0, fuera: true }); }
}

const effects = [];
const effectMeshes = new Map();
const props = createProps(THREE);
scene.add(props.globos);

const fx = createFx(THREE);
scene.add(fx.group);

const chase = chaseCamera(THREE);
const input = createInput(canvas, { modo: () => profile.ajustes });
input.attach();

// El sonido no existe hasta que el jugador toca: Safari no deja sonar antes.
const audio = createAudio();
const despertarSonido = () => audio.unlock();
for (const tipo of ['touchend', 'pointerup', 'click', 'keydown', 'touchstart']) {
  document.addEventListener(tipo, despertarSonido, { passive: true, capture: true });
}

let race;
let pilot = createPilot(), score = createScore(), avisos = [], salida = null, tras = 0, leccion = 0, ultimoChoque = 0;
let finEn = 0;
const carsById = {};
for (const r of racers) carsById[r.id] = r.car;

// Qué se está corriendo: el modo, la hora, el sentido, cuántas vueltas y de
// dónde viene (carrera libre, copa o barrio).
let prueba = { modo: 'carrera', hora: 'noche', contexto: 'libre' };
let via = null;             // la calle por la que se va, para enseñar su nombre
let copa = null, activos = racers, batalla = null, arena = null, reloj2 = 0, mojado = 0;
const BATALLA_SPEC = { maxSpeed: 25, accel: 21, steerRate: 3.1, steerMinSpeed: 2.5, brakeForce: 40, reverseSpeed: 9, gripRear: 9, minDriftSpeed: 7, boostPower: 22, boostCap: 1.4 };

function restart() {
  const { modo } = prueba;
  montar(prueba.pista || 'centro', !!prueba.reves);
  via = null;
  const jefe = prueba.rival && racers.find((r) => r.nombre === prueba.rival);
  activos = modo === 'contrarreloj' || modo === 'derrape' ? [player] : modo === 'duelo' ? [jefe || racers[4], player] : racers;
  batalla = modo === 'batalla' ? createBatalla(racers.map((r) => r.id)) : null;
  if (batalla) arena ||= createArena(BONAO_PLACES.find((p) => p.kind === 'park'), unpackLayout(CIUDAD).trees);
  // Lo duro que son: la prueba, tu motor (menos de lo que tú ganas) y lo que
  // elegiste en Ajustes.
  const nivel = Math.max(0, (prueba.nivel ?? 0.35 + upgradeFraction(profile) * 0.55 + (profile.racha || 0) * 0.07) + DIFICULTAD[profile.ajustes.dificultad].nivel);
  game.nivel = nivel;
  activos.forEach((r, i) => {
    resetCar(r.car, batalla ? arena.salidas[i] : gridSpot(i));
    r.items = []; r.itemWait = 1 + Math.random() * 2; r.mente = {}; r.rescate = createRescate();
    const base = r.isPlayer ? player.spec0 : rivalSpec({ ...DEFAULT_SPEC, ...CARS[r.base].spec }, nivel, track.id === 'centro' ? 0 : player.spec0.maxSpeed);
    r.spec = batalla ? { ...base, ...BATALLA_SPEC } : base; r.car.spec = r.spec;
    if (r.driver) r.driver = Object.assign(createDriver(track, levelFor(nivel), { seed: i * 7 + 3 }), { id: r.id });
  });
  effects.length = 0;
  for (const [, mesh] of effectMeshes) scene.remove(mesh);
  effectMeshes.clear();
  // Las cajas van donde manda la prueba: en la pista o por el parque.
  const sitios = batalla ? arena.cajas : modo === 'derrape' || modo === 'contrarreloj' ? [] : track.itemSpots;
  masCajas(sitios.length);
  boxes.forEach((b, i) => { const p = sitios[i]; b.fuera = !p; b.back = 0; b.mesh.visible = !!p; if (p) { b.x = p.x; b.z = p.z; b.mesh.position.set(p.x, 1.1, p.z); } });
  finEn = 0; reloj2 = 0; mojado = 0;
  pilot = createPilot(); score = createScore(); avisos = []; salida = null; tras = 0; leccion = 0; ultimoChoque = 0;
  input.toque = false;
  chase.reset();
  fx.limpiar();
  props.globos.visible = !!batalla;
  race = createRace(track, activos.map((r) => ({ id: r.id, car: r.car, isPlayer: r.isPlayer })), { laps: modo === 'eliminacion' || modo === 'derrape' ? 99 : track.abierta ? 1 : prueba.vueltas || PISTAS.find((p) => p.id === track.id).vueltas });
  race.modo = { linea: '' };
  for (const r of racers) r.mesh.visible = activos.includes(r);
}

function resize() {
  const { w, h } = window.stageSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.scale));
  renderer.setSize(w, h, false);
  luz.talla(renderer.domElement.width, renderer.domElement.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  hud.width = Math.round(w * dpr); hud.height = Math.round(h * dpr);
  hud.style.width = w + 'px'; hud.style.height = h + 'px';
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('mm-placed', resize);
resize();

// El barniz es lo más caro de la pintura: se quita en el modo ligero.
function applyEffects(effects) {
  applyTrackEffects(trackMesh, effects);
  city.userData.efectos(effects);
  fx.cantidad = effects.particles;
  luz.efectos(effects);
  for (const r of racers) { const p = r.mesh.userData.parts; p.sinBarniz = !effects.shadows || !r.isPlayer; p.paint.clearcoat = p.sinBarniz ? 0 : p.barniz; }
}
let appliedLevel = '';

const game = {
  applyEffects, get city() { return city; }, detallar: () => detallar(),
  state: 'menu',
  perf, car, input, playerMesh, racers, get track() { return track; }, chase, scene, camera, renderer, THREE,
  cars: CARS, ambiente: luz, luz, garaje, dibuja: (quieto = true) => luz.render(camera, playerMesh, { quieto }),
  applyLook: (look) => applyLook(THREE, playerMesh, look),
  trackPointAt: (along) => pointAt(track, along),
  nearest: (x, z) => nearest(track, x, z),
  get race() { return race; },
  restart,
  frames: 0,
  timeScale: 1,
  debugInput: null,
  get item() { return player.items && player.items[0] ? player.items[0] : null; },
  get prueba() { return prueba; }, get copa() { return copa; }, get batalla() { return batalla; }, get activos() { return activos; }, empezar: (p) => empezar(p),
  audio, fx, get score() { return score; }, get avisos() { return avisos; },
  ultimoTic: 0,
  effects,
  boxes,
  get profile() { return profile; },
  setProfile: (p) => { profile = p; applyProfile(); guardar(); },
  act: (...a) => act(...a),
  guardar: () => guardar(),
  version: 1,
};
window.__game = game;

// Para que abra sin conexión una vez instalado.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
applyProfile();
restart();

// Guardar en cuanto el jugador se va: Safari descarta la pestaña al cambiar
// de aplicación y si no se pierden las monedas.
const guardar = () => saveProfile(storage, profile);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  guardar();
  input.pointers.clear();    // si el sistema no avisa del dedo, que no se quede el gas
  audio.quiet();
  if (game.state === 'carrera' && race.state !== 'final') pausar();   // al volver, tú decides cuándo seguir
});
addEventListener('pagehide', guardar);

// ------------------------------------------------------------ las pantallas
let fin = null;            // lo que se enseña en los resultados
let sel = 0;               // en qué icono del carrusel se está
const MENU = [
  { id: 'correr', nombre: 'Correr', icono: 'bandera', desc: 'Escoge pista: circuitos y carreras largas por todo Bonao' },
  { id: 'mapa', nombre: 'Carrera', icono: 'mapa', desc: 'Cinco barrios, cinco jefes y una sola corona' },
  { id: 'copas', nombre: 'Copas', icono: 'copa', desc: 'Cuatro carreras seguidas: el que más puntos junte, gana' },
  { id: 'batalla', nombre: 'Batalla', icono: 'rayo', desc: 'Globos en el Parque Duarte: revienta los de los demás' },
  { id: 'taller', nombre: 'Taller', icono: 'garaje', desc: 'Pintura, vinilos, rines, neón, motor y más' },
  { id: 'records', nombre: 'Récords', icono: 'libro', desc: 'Tus mejores vueltas y victorias' },
  { id: 'ajustes', nombre: 'Ajustes', icono: 'tuerca', desc: 'Sonido, controles y gráficos' },
];
let cual = null, tablaCopa = null, foto = '', trasFoto = null;     // barrio abierto, tabla de la copa y portada
const nombreDe = (id) => racers.find((r) => r.id === id).nombre;
function datosMapa() {
  const nota = notaVisual(profile.look);
  cual ??= Math.max(0, BARRIOS.findLastIndex((b, i) => barrioAbierto(profile, i)));
  const b = BARRIOS[cual];
  return { cual, barrios: BARRIOS.map((x, i) => ({ nombre: x.nombre, abierto: barrioAbierto(profile, i) })),
    barrio: { ...b, nombre: b.nombre[0].toUpperCase() + b.nombre.slice(1), mensaje: b.textos[profile.hechos[`${b.id}-jefe`] ? 1 : 0], pruebas: b.pruebas.map((p) => ({ ...p, meta: META[p.modo](p), hecha: !!profile.hechos[p.id], abierta: pruebaAbierta(profile, p.id, nota).ok, falta: pruebaAbierta(profile, p.id, nota).falta })) } };
}
// En el taller: el grupo y la hoja abiertos, y lo que se está probando.
const taller = { grupo: TALLER[0], hoja: TALLER[0].hojas[0], elegida: profile.car, aviso: '' };
const loPuesto = (campo) => (campo === 'car' ? profile.car : HOJAS[campo].nivel ? profile.upgrades[campo] || 0 : profile.look[campo]);
const baseDe = (id) => ({ ...DEFAULT_SPEC, ...CARS[id].spec });

function datosTaller() {
  const { hoja, grupo, elegida } = taller, campo = hoja.campo;
  const probando = campo === 'car' || hoja.nivel || hoja.texto ? profile.look : { ...profile.look, [campo]: elegida };
  const autoVisto = (campo === 'car' && elegida) || profile.car, up = hoja.nivel ? { ...profile.upgrades, [campo]: Math.max(elegida, profile.upgrades[campo] || 0) } : profile.upgrades;
  const ahora = ficha(baseDe(profile.car), profile.upgrades), luego = ficha(baseDe(autoVisto), up);
  return {
    grupos: TALLER, grupo, elegida, aviso: taller.aviso, placa: profile.look.plate, estado: hoja.texto ? '' : estado(profile, campo, elegida),
    hoja: { ...hoja, opciones: hoja.opciones.map((o) => ({ ...o, st: estado(profile, campo, o.id) })) },
    nota: notaVisual(probando), sube: Math.round((notaVisual(probando) - notaVisual(profile.look)) * 100) / 100,
    ficha: Object.fromEntries(Object.keys(ahora).map((k) => [k, [ahora[k], luego[k]]])), detalle: campo === 'car' && CARS[elegida] ? CARS[elegida].blurb : '',
  };
}
function abrirHoja(hoja) {
  probar(null);
  taller.hoja = hoja; taller.aviso = '';
  taller.elegida = hoja.nivel ? Math.min(3, (profile.upgrades[hoja.campo] || 0) + 1) : loPuesto(hoja.campo);
  garaje.mirar(hoja.camara);
}
// Ver una pieza puesta antes de comprarla; con null, vuelve lo de verdad.
function probar(id) {
  const campo = taller.hoja.campo;
  if (campo === 'car') { const c = id || profile.car; if (playerMesh !== miCarro(c)) cambiarCarro(c); } else applyLook(THREE, playerMesh, id === null || taller.hoja.nivel || taller.hoja.texto ? profile.look : { ...profile.look, [campo]: id });
  garaje.reflejar();
  if (campo === 'hydro' && id === 'si') garaje.brincar(4);
}

const screens = createScreens(document.getElementById('ui'), {
  act, click: () => audio.play('clic'),
  data: (que) => ({
    ...(que === 'mapa' ? datosMapa() : {}), foto, tabla: tablaCopa, copas: COPAS.map((c, i) => ({ ...c, abierta: copaAbierta(profile, i), mejor: profile.copas[c.id] })),
    menu: MENU, sel, destino, eleccion, pistas: PISTAS.map((p) => ({ ...p, record: (profile.best.pistas || {})[p.id] || (p.id === 'centro' ? profile.best.bonao : 0) })), nota: notaVisual(profile.look), taller: datosTaller(),
    monedas: profile.coins, carro: CARS[profile.car].name, ajustes: profile.ajustes, fin,
    mejorVuelta: profile.best.bonao, mejorCarrera: profile.best.carrera, masPuntos: profile.best.puntos, carreras: profile.races, victorias: profile.wins,
  }),
});

function irA(state, pantalla) {
  game.state = state;
  const carrera = state === 'carrera' || state === 'pausa';
  if (!carrera) audio.quiet();
  input.pointers.clear();
  const enGaraje = state === 'menu' || state === 'taller';
  if (enGaraje && playerMesh.parent !== garaje.scene) { scene.remove(playerMesh); applyLook(THREE, playerMesh, profile.look); garaje.poner(playerMesh); garaje.mirar(state === 'menu' ? 'menu' : 'entero', true); }
  else if (!enGaraje && playerMesh.parent === garaje.scene) garaje.quitar(scene);
  if (state === 'menu') garaje.mirar('menu');
  for (const b of boxes) b.mesh.visible = !b.fuera && b.back <= 0;
  screens.show(pantalla);
}
const alMenu = () => { pidiendo++; copa = null; prueba = { modo: 'carrera', contexto: 'libre' }; irA('menu', 'inicio'); };
let turno = 0;
let pidiendo = 0, destino = null;
function empezar(p) {
  const id = p.pista || 'centro', turno = ++pidiendo;
  destino = PISTAS.find((x) => x.id === id);
  if (mundo === `${id}${!!p.reves}`) { arrancar(p); return; }
  // Otra pista: se enseña cuál es mientras se baja y se levanta la ciudad.
  screens.show('cargando');
  const lista = datosDe[id] ? Promise.resolve() : import(`../pistas/${id}.js`).then((m) => { datosDe[id] = m.default; });
  lista.then(() => new Promise((ok) => setTimeout(ok, 60))).then(() => { if (turno === pidiendo) arrancar(p); }, () => { if (turno === pidiendo) { alMenu(); screens.show('sinpista'); } });
}
function arrancar(p) {
  prueba = p;
  luz.poner(p.hora || 'noche'); fx.noche = luz.noche;
  restart();
  chase.update(camera, car, 1, player.spec.maxSpeed);
  city.userData.recortar(camera, true);
  irA('carrera', 'carrera');
}
const eleccion = { hora: 'noche', reves: false };      // lo que se elige con la pista
const siguienteDeCopa = () => { const c = copa.copa; empezar({ modo: 'carrera', contexto: 'copa', nivel: c.nivel, ...c.pruebas[copa.carrera] }); };

// Después de los resultados: la tabla de la copa, el mapa, o la portada.
function sigue() {
  if (screens.current === 'foto') { foto = ''; const f = trasFoto; trasFoto = null; if (f) f(); return; }
  if (screens.current === 'tabla') { if (copa && !copa.terminada) siguienteDeCopa(); else alMenu(); return; }
  if (copa) { screens.show('tabla'); return; }
  if (prueba.contexto === 'barrio') {
    const jefe = prueba.jefe && fin.gano, i = BARRIOS.findIndex((b) => b.id === prueba.barrio);
    alMenu();
    const mapa = () => { if (jefe && i < BARRIOS.length - 1) cual = i + 1; screens.show('mapa'); };
    if (jefe && fin.primera) portada(BARRIOS[i], i, mapa); else mapa();
  }
}

// La portada de la revista: una foto de tu carro en el garaje, para guardarla.
function portada(barrio, i, luego) {
  trasFoto = luego;
  garaje.mirar('frente', true);
  setTimeout(() => {
    garaje.update(camera, 0.016, 2, 1); luz.renderGaraje(garaje.scene, camera);
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1200; c.height = 800;
    const src = renderer.domElement, k = Math.max(1200 / src.width, 800 / src.height), F = "'Avenir Next Condensed','DIN Condensed','Bahnschrift',Impact,sans-serif";
    g.drawImage(src, 600 - (src.width * k) / 2, 400 - (src.height * k) / 2, src.width * k, src.height * k);
    const s = g.createLinearGradient(0, 0, 0, 800); s.addColorStop(0, 'rgba(8,7,20,.86)'); s.addColorStop(0.34, 'rgba(8,7,20,0)'); s.addColorStop(0.62, 'rgba(8,7,20,0)'); s.addColorStop(1, 'rgba(8,7,20,.92)'); g.fillStyle = s; g.fillRect(0, 0, 1200, 800);
    g.textBaseline = 'alphabetic'; g.fillStyle = '#ff4fc0'; g.font = `italic 900 178px ${F}`; g.fillText('BONAO TUNING', 40, 178, 1120);
    g.fillStyle = '#fff'; g.font = `700 34px ${F}`; g.fillText(`Número ${i + 1} · Villa de las Hortensias`, 48, 224);
    g.font = `italic 900 84px ${F}`; g.fillText(`${profile.look.plate} TUMBÓ A ${barrio.jefe.toUpperCase()}`, 48, 684, 1100);
    g.font = `700 38px ${F}`; g.fillStyle = '#ffc52e'; g.fillText(`${CARS[profile.car].name} · nota visual ${notaVisual(profile.look).toFixed(2)}`, 48, 742);
    foto = c.toDataURL('image/jpeg', 0.88); screens.show('foto');
  }, 60);
}
const pausar = () => { audio.quiet(); irA('pausa', 'pausa'); };
function alTaller(id) { irA('taller', null); const g = TALLER.find((x) => x.id === id) || taller.grupo; taller.grupo = g; abrirHoja(g.hojas[0]); screens.show('taller'); }

function act(name, value) {
  if (name === 'elige') { const i = Number(value); if (i === sel) act(MENU[i].id); else { sel = i; screens.show('inicio'); } }
  else if (name === 'correr') { copa = null; screens.show('pistas'); }
  else if (name === 'hora') { eleccion.hora = value; screens.show('pistas'); }
  else if (name === 'sentido') { eleccion.reves = value === 'reves'; screens.show('pistas'); }
  else if (name === 'pista') { copa = null; empezar({ modo: 'carrera', contexto: 'libre', pista: value, ...eleccion }); }
  else if (name === 'reiniciar') empezar(prueba);
  else if (name === 'sigue') sigue();
  else if (name === 'copas') screens.show('copas');
  else if (name === 'copa') { copa = createCopa(COPAS.find((c) => c.id === value), racers.map((r) => r.id)); siguienteDeCopa(); }
  else if (name === 'mapa') { cual = null; screens.show('mapa'); }
  else if (name === 'barrio') { cual = Number(value); screens.show('mapa'); }
  else if (name === 'prueba') { const p = PRUEBAS.find((x) => x.id === value), b = BARRIOS.find((x) => x.id === p.barrio); if (pruebaAbierta(profile, value, notaVisual(profile.look)).ok) empezar({ ...p, contexto: 'barrio', nivel: p.nivel ?? b.nivel, rival: p.jefe ? b.jefe : undefined }); }
  else if (name === 'batalla') empezar({ modo: 'batalla', contexto: 'libre', hora: turno++ % 2 ? 'tarde' : 'noche' });
  else if (name === 'pausa') pausar();
  else if (name === 'seguir') irA('carrera', 'carrera');
  else if (name === 'taller') alTaller();
  else if (name === 'menu') { if (game.state === 'taller') { probar(null); irA('menu', 'inicio'); } else if (game.state === 'menu') screens.show('inicio'); else alMenu(); }
  else if (name === 'grupo') { probar(null); taller.grupo = TALLER.find((g) => g.id === value); abrirHoja(taller.grupo.hojas[0]); screens.show('taller'); }
  else if (name === 'hoja') { abrirHoja(HOJAS[value]); screens.show('taller'); }
  else if (name === 'opcion') { taller.elegida = taller.hoja.nivel ? Number(value) : value; taller.aviso = ''; probar(taller.elegida); screens.show('taller'); }
  else if (name === 'poner') comprar();
  else if (name === 'placa') { profile.look.plate = limpiaPlaca(document.getElementById('placa').value); probar(null); guardar(); audio.play('compra'); screens.show('taller'); }
  else if (name === 'records' || name === 'ajustes') screens.show(name);
  else if (name === 'sonido' || name === 'graficos' || name === 'volante' || name === 'gas' || name === 'giro' || name === 'ayuda' || name === 'musica' || name === 'dificultad') {
    profile.ajustes = { ...profile.ajustes, [name]: name === 'sonido' ? (value ? value === 'si' : !profile.ajustes.sonido) : name === 'ayuda' || name === 'musica' ? value === 'si' : value };
    ponerAjustes(); guardar(); screens.show(screens.current);
  }
}

function ponerAjustes() {
  const a = profile.ajustes;
  audio.setMuted(!a.sonido); audio.setMusica(a.musica);
  perf.fix(a.graficos);
  input.travel = { suave: 0.17, normal: 0.12, rapido: 0.085 }[a.volante];
}

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (game.state === 'carrera' && race.state !== 'final') pausar();
  else if (game.state === 'pausa') act('seguir');
});

function comprar() {
  const campo = taller.hoja.campo, r = elegir(profile, campo, taller.elegida);
  taller.aviso = r.ok ? '' : r.reason;
  audio.play(r.ok ? 'compra' : 'no');
  if (r.ok) {
    profile = r.profile;
    applyProfile(); garaje.reflejar(); guardar();
    if (r.comprado) garaje.brincar(1);
    if (taller.hoja.nivel) taller.elegida = Math.min(3, profile.upgrades[campo] + 1);
  }
  screens.show('taller');
}

// En el garaje, arrastrar el dedo le da vueltas al carro.
let arrastra = null;
canvas.addEventListener('touchstart', (ev) => { if (game.state === 'menu' || game.state === 'taller') { const t = ev.changedTouches[0]; arrastra = defaultMap(t.clientX, t.clientY).x; } }, { passive: true });
canvas.addEventListener('touchmove', (ev) => { if (arrastra === null) return; const t = ev.changedTouches[0], x = defaultMap(t.clientX, t.clientY).x; garaje.girar((x - arrastra) * 0.009); arrastra = x; }, { passive: true });
canvas.addEventListener('touchend', () => { arrastra = null; }, { passive: true });
canvas.addEventListener('mousemove', (ev) => { if (ev.buttons && (game.state === 'menu' || game.state === 'taller')) garaje.girar(ev.movementX * 0.009); });

// Lo que se celebra: salida turbo, rebufo, pasar por un pelo, derrapes… y el
// rescate de quien se queda clavado contra un muro.
function estilo(dt, read, eventos, now) {
  const yo = race.racers.find((r) => r.isPlayer);
  if (batalla || prueba.modo === 'derrape' || prueba.modo === 'contrarreloj') yo.sinPasar = true;
  // Pisar cualquier botón de la derecha cuando ya casi sale el "¡YA!".
  if (race.state === 'cuenta' && input.toque) { salida = race.countdown < 1.05 && race.countdown > 0.12 ? 'bien' : 'pronto'; input.toque = false; }
  const arranca = eventos.some((e) => e.type === 'salida') && salida === 'bien';
  if (arranca) car.boostTime = 1.1;

  // Rebufo: un segundo pegado detrás de otro y sales disparado.
  let detras = false, cerca = false;
  const fx0 = Math.sin(car.heading), fz0 = Math.cos(car.heading);
  for (const r of activos) {
    if (r.isPlayer || race.locked) continue;
    const dx = r.car.x - car.x, dz = r.car.z - car.z, d = dx * fx0 + dz * fz0, l = Math.abs(dx * fz0 - dz * fx0);
    if (d > 3.5 && d < 15 && l < 1.7 && car.speed > 25) detras = true;
    if (Math.abs(d) < 2.6 && l < 3.1 && l > 1.9 && Math.abs(r.car.speed - car.speed) > 3) cerca = true;
  }
  tras = detras ? tras + dt : Math.max(0, tras - dt * 2);
  const rebufo = tras > 1.1;
  if (rebufo) { tras = -1.5; car.boostTime = Math.max(car.boostTime, 0.9); car.nitro = Math.min(1, car.nitro + 0.1); }

  const vuelta = eventos.find((e) => e.type === 'vuelta' && e.id === 'yo');
  const nuevos = score.tick({ position: yo.sinPasar ? 1 : yo.position, speed: car.speed, corriendo: race.state === 'corriendo', cerca, golpe: ultimoChoque > 0, soltado: car.soltado, rebufo, salida: arranca, record: !!vuelta && vuelta.lap > 1 && vuelta.time <= yo.bestLap }, dt);
  ultimoChoque = 0;
  for (const e of nuevos) { avisos.unshift({ ...e, t0: now }); if (e.puntos > 0) { audio.play('punto'); car.nitro = Math.min(1, car.nitro + e.puntos / 2000); } }
  avisos = avisos.filter((a) => now - a.t0 < 1500).slice(0, 3);

  // La primera carrera enseña a jugar, un paso cada vez.
  if (!profile.aprendido && race.state === 'corriendo') {
    const hecho = [() => Math.abs(input.read().steer) > 0.1 || race.time > 9, () => car.driftInput, () => car.soltado > 0, () => car.nitroOn][leccion];
    if (hecho && hecho()) { leccion++; if (leccion === 4) { profile.aprendido = true; guardar(); } }
  }
}
const LECCIONES = () => [profile.ajustes.giro === 'botones' ? 'Gira con las flechas' : 'Arrastra el pulgar izquierdo para girar', 'En la curva: aguanta DERRAPE mientras giras', 'Aguanta… y suéltalo cuando cambie de color', '¡Ahora pulsa NITRO!'][leccion] || '';

let last = performance.now(), dtCuadro = 0;
let appliedScale = perf.scale;

function driveRacer(r, dt, read) {
  if (!effects.some((e) => e.kind === 'moto' && e.on === r.id)) stepCar(r.car, read, r.spec, dt);
  // Los muros no rebotan: devuelven el coche al borde.
  const antes = r.car.speed;
  if (batalla) {
    const fuerza = arena.choca(r.car);
    if (fuerza > 7) { fx.chispas(r.car.x, 0.6, r.car.z, fuerza, r.car.vx, r.car.vz); if (r.isPlayer) { audio.play('golpe'); chase.sacudir(fuerza * 0.02); } }
  } else if (hitWall(track, r.car, dt)) {
    const fuerza = antes - Math.hypot(r.car.vx, r.car.vz), n = nearest(track, r.car.x, r.car.z), lado = Math.sign(n.lateral) || 1;
    if (fuerza > 0.6) fx.chispas(r.car.x + Math.cos(n.heading) * lado, 0.6, r.car.z - Math.sin(n.heading) * lado, fuerza, r.car.vx, r.car.vz);
    if (r.isPlayer) { audio.play('golpe'); if (fuerza > 5) ultimoChoque = 1; if (fuerza > 2) chase.sacudir(fuerza * 0.05); }
  }
  r.frena = read.brake > 0 && r.car.forward > 1;
  if (!batalla && !race.locked && r.rescate(r.car, track, read.throttle > 0 && !read.brake, dt) && r.isPlayer) chase.reset();
  fx.carro(r.id, r.car, dt, { humo: r.mesh.userData.parts.humo, nivel: r.car.driftInput ? driftLevel(r.car.driftCharge) : 0, frena: r.frena, cerca: r.isPlayer || Math.hypot(r.car.x - car.x, r.car.z - car.z) < 70 });
  const mesh = r.mesh;
  mesh.position.set(r.car.x, 0, r.car.z);
  mesh.rotation.y = r.car.heading;
  // El peso: se agacha de atrás al acelerar, de adelante al frenar y se recuesta.
  const av = (r.car.forward - (r.fwd ?? r.car.forward)) / Math.max(dt, 1e-3); r.fwd = r.car.forward; r.cabeza = (r.cabeza || 0) + (clamp(-av * 0.0016, -0.03, 0.045) - (r.cabeza || 0)) * Math.min(1, dt * 7); r.ladea = (r.ladea || 0) + (clamp(read.steer * r.car.speed * 0.00075, -0.045, 0.045) - (r.ladea || 0)) * Math.min(1, dt * 6);
  mesh.rotation.order = 'YXZ'; mesh.rotation.x = r.cabeza; mesh.rotation.z = r.ladea;
  const parts = mesh.userData.parts;
  const spin = (r.car.forward / WHEEL.radius) * dt;
  for (let i = 0; i < parts.wheels.length; i++) {
    parts.wheels[i].userData.rim.rotation.x += spin;
  }
  for (const w of parts.front) w.rotation.y = -read.steer * 0.42;
}

// Cada objeto con su cuerpo en la calle.
function syncEffects() {
  const t = performance.now() / 1000;
  for (const e of effects) {
    let mesh = effectMeshes.get(e);
    if (!mesh) {
      mesh = props.hacer(e.kind);
      if (!mesh) continue;
      scene.add(mesh); effectMeshes.set(e, mesh);
    }
    if (e.kind === 'misil') { mesh.position.set(e.x, 1 + Math.sin(t * 9) * 0.15, e.z); mesh.rotation.y = t * 6; }
    else if (e.kind === 'aceite' || e.kind === 'bache') mesh.position.set(e.x, 0, e.z);
    else {
      const c = carsById[e.on || e.from]; if (!c) continue;
      mesh.position.set(c.x, 0, c.z);
      if (e.kind === 'escudo') mesh.userData.gira.rotation.y = t * 4;
      else if (e.kind === 'moto') mesh.rotation.y = c.heading;
      else if (e.kind === 'rayo') mesh.children.forEach((m, i) => m.scale.setScalar(2 + (0.5 - e.life) * (62 - i * 16)));
    }
  }
  for (const [e, mesh] of effectMeshes) if (!effects.includes(e)) { scene.remove(mesh); effectMeshes.delete(e); }
}

const avisa = (texto, puntos, tono, dice) => { if (puntos) score.total = Math.max(0, score.total + puntos); avisos.unshift({ texto, puntos, tono, dice, t0: performance.now() }); avisos = avisos.slice(0, 3); };

// Alguien le dio a alguien: salpica, se queja, se ríe y, en la batalla,
// revienta un globo.
function golpeA(e) {
  const c = carsById[e.on], [bien, mal] = GOLPES[e.con] || ['¡LE DISTE!', '¡TE DIERON!'], yo = e.on === 'yo', mio = e.from === 'yo' && !yo;
  fx.estallido(c.x, 0.9, c.z, e.con === 'misil' ? [0.35, 0.75, 1] : e.con === 'rayo' ? [1, 0.8, 0.2] : [1, 0.5, 0.15]);
  if (yo) { chase.sacudir(0.6); if (e.con === 'misil') mojado = 2; }
  if (yo || mio) audio.play(e.con === 'misil' ? 'agua' : 'golpe');
  if (mio) { audio.play('risa'); avisa(bien, 75, 'bueno', `${nombreDe(e.on)}: ${queja()}`); car.nitro = Math.min(1, car.nitro + 0.08); }
  else if (yo) avisa(mal, 0, 'malo', e.from ? `${nombreDe(e.from)}: ${burla()}` : '');
  if (batalla) revienta(e.on, e.from);
}
function revienta(a, de) {
  if (!batalla.revienta(a, de)) return;
  const c = carsById[a]; fx.confeti(c.x, c.z); if (a === 'yo' || de === 'yo') audio.play('globo');
  if (batalla.j[a].globos === 0) { const r = racers.find((x) => x.id === a); if (a === 'yo') avisa('¡SIN GLOBOS!', 0, 'malo'); else { r.mesh.visible = false; activos = activos.filter((x) => x !== r); r.car.x = 9999; if (de === 'yo') avisa(`¡SACASTE A ${r.nombre.toUpperCase()}!`, 200, 'bueno'); } }
}

// En el parque los objetos van derecho: no hay pista que seguir.
function objetoEnParque(r, id) {
  const c = r.car, otros = activos.filter((x) => x !== r).map((x) => ({ x, d: Math.hypot(x.car.x - c.x, x.car.z - c.z), a: (x.car.x - c.x) * Math.sin(c.heading) + (x.car.z - c.z) * Math.cos(c.heading) })).sort((a, b) => a.d - b.d);
  if (id === 'misil') { const o = otros.find((k) => k.a > 0) || otros[0]; return o ? [{ kind: 'misil', libre: true, from: r.id, to: o.x.id, x: c.x + Math.sin(c.heading) * 3, z: c.z + Math.cos(c.heading) * 3, life: 3.2 }] : []; }
  if (id === 'rayo') return [{ kind: 'rayo', from: r.id, life: 0.5 }, ...otros.filter((k) => k.d < 15).map((k) => ({ kind: 'rayazo', on: k.x.id, life: 0.5, from: r.id }))];
  return useItem(id === 'moto' ? 'turbo' : id, r.id, race, carsById, track);
}
function misilesLibres(dt) {
  for (const e of [...effects]) {
    if (!e.libre) continue;
    const o = carsById[e.to], d = Math.hypot(o.x - e.x, o.z - e.z) || 1;
    e.life -= dt; e.x += ((o.x - e.x) / d) * 33 * dt; e.z += ((o.z - e.z) / d) * 33 * dt;
    if (d < 2.6) { effects.splice(effects.indexOf(e), 1); effects.push({ kind: 'rayazo', con: 'misil', on: e.to, from: e.from, life: 0.5 }); } else if (e.life <= 0) effects.splice(effects.indexOf(e), 1);
  }
}

// Lo que cambia según el modo: el reloj de los derrapes, el que se va en la
// eliminación y el final de la batalla.
function reglas(dt) {
  if (race.state !== 'corriendo') return;
  const { modo } = prueba, yo = race.racers.find((r) => r.isPlayer), acaba = (gano) => { race.gano = gano; race.state = 'final'; race.locked = true; };
  if (modo === 'derrape') {
    const queda = Math.max(0, prueba.segundos - race.time); race.modo.linea = `Quedan ${Math.ceil(queda)} s · meta ${prueba.puntos}`;
    if (queda <= 0) acaba(score.total >= prueba.puntos);
  } else if (modo === 'contrarreloj') race.modo.linea = `${race.laps > 1 ? `Vuelta ${Math.min(yo.laps + 1, race.laps)} de ${race.laps}` : falta(race, yo)} · meta ${tiempo(prueba.tiempo).slice(0, -3)}`;
  else if (modo === 'eliminacion') {
    reloj2 += dt; const queda = 18 - reloj2; race.modo.linea = `Quedan ${race.racers.length} · se va uno en ${Math.ceil(queda)} s`;
    if (queda <= 3 && Math.ceil(queda) !== Math.ceil(queda + dt)) audio.play('cuenta');
    if (queda <= 0) {
      reloj2 = 0; const ultimo = [...race.racers].sort((a, b) => b.position - a.position)[0];
      if (ultimo.isPlayer) { race.puestoFinal = race.racers.length; acaba(false); return; }
      const r = racers.find((x) => x.id === ultimo.id); fx.estallido(r.car.x, 1, r.car.z, [1, 0.3, 0.1]);
      r.mesh.visible = false; activos = activos.filter((x) => x !== r); race.racers = race.racers.filter((x) => x !== ultimo); r.car.x = 9999;
      race.racers.sort((a, b) => a.position - b.position).forEach((x, i) => { x.position = i + 1; });
      avisa(`¡SE FUE ${r.nombre.toUpperCase()}!`, 50, 'bueno', `${r.nombre}: ${queja()}`);
      if (race.racers.length === 1) acaba(true);
    }
  } else if (batalla) {
    race.time += dt; const fin = batalla.tick(dt), orden = batalla.orden();
    race.racers.forEach((r) => { r.position = orden.indexOf(r.id) + 1; });
    race.modo.linea = `Quedan ${Math.ceil(batalla.tiempo)} s · ${batalla.vivos().length} en pie`;
    if (fin || batalla.j.yo.globos === 0) acaba(orden[0] === 'yo' && batalla.j.yo.globos > 0);
  }
}

// El premio, los récords y lo que se enseña al acabar.
function terminar() {
  const yo = race.racers.find((r) => r.isPlayer), { modo, contexto } = prueba, puesto = race.puestoFinal || yo.position, solo = modo === 'derrape' || modo === 'contrarreloj';
  const gano = contexto === 'barrio' ? superada(prueba, { puesto, tiempo: yo.finishTime, puntos: score.total, gano: race.gano }) : puesto === 1;
  let monedas = (solo ? 0 : coinsFor(puesto)) + Math.round(score.total * MONEDAS_POR_PUNTO), nota = '', regalo = null, primera = false;
  profile.races++;
  if (gano) profile.wins++;
  // En las carreras libres, ganar seguido trae rivales más duros; perder, los afloja.
  if (contexto === 'libre' && modo === 'carrera') profile.racha = clamp((profile.racha || 0) + (puesto === 1 ? 1 : puesto > 3 ? -1 : 0), 0, 6);
  const vueltas = modo === 'carrera' || modo === 'duelo' || modo === 'contrarreloj', marcas = { ...profile.best.pistas }, antes = marcas[track.id] || (track.id === 'centro' ? profile.best.bonao : 0), record = vueltas && !!yo.bestLap && (!antes || yo.bestLap < antes);
  if (record) { marcas[track.id] = yo.bestLap; profile.best.pistas = marcas; if (track.id === 'centro') profile.best.bonao = yo.bestLap; }
  if (contexto === 'libre' && modo === 'carrera' && yo.finishTime && (!profile.best.carrera || yo.finishTime < profile.best.carrera)) profile.best.carrera = yo.finishTime;
  if (score.total > (profile.best.puntos || 0)) profile.best.puntos = score.total;
  if (contexto === 'barrio') {
    if (gano) { const c = cobrar(profile, prueba.id, llave); profile = c.profile; monedas += c.monedas; regalo = c.regalo; primera = c.nueva; }
    nota = gano ? (regalo ? `Te ganaste: ${opcion(...regalo).nombre} (${HOJAS[regalo[0]].nombre.toLowerCase()})` : 'Prueba superada') : META[modo](prueba);
  }
  profile.coins += monedas - (contexto === 'barrio' && gano ? monedas - (solo ? 0 : coinsFor(puesto)) - Math.round(score.total * MONEDAS_POR_PUNTO) : 0);
  const orden = batalla ? batalla.orden() : [...race.racers].sort((a, b) => a.position - b.position).map((r) => r.id).concat(racers.filter((r) => !race.racers.some((x) => x.id === r.id)).map((r) => r.id));
  if (copa && contexto === 'copa') {
    const filas = copa.anota(orden).map((r) => ({ ...r, nombre: nombreDe(r.id), yo: r.id === 'yo' })), mio = filas.findIndex((r) => r.yo) + 1;
    tablaCopa = { titulo: copa.copa.nombre, filas, nota: '', boton: `CARRERA ${copa.carrera + 1} DE ${copa.copa.pruebas.length}` };
    if (copa.terminada) {
      const premio = copa.copa.premio[mio - 1] || 0; profile.coins += premio;
      if (mio <= 3) profile.copas[copa.copa.id] = Math.min(profile.copas[copa.copa.id] || 9, mio);
      tablaCopa = { titulo: mio === 1 ? '🏆 ¡LA COPA ES TUYA!' : mio <= 3 ? `¡AL PODIO! ${mio}º` : `Quedaste ${mio}º`, filas, nota: premio ? `Premio de la copa: +${premio} monedas` : 'Entre los tres primeros hay premio. ¡Otra vez!', boton: 'AL GARAJE' };
    }
  }
  fin = { gano, primera, contexto, nota, puntos: score.total, tiempo: vueltas ? yo.finishTime : race.time, vuelta: vueltas && race.laps > 1 ? yo.bestLap : 0, record, monedas,
    titulo: contexto === 'barrio' ? (gano ? '¡LO LOGRASTE!' : 'CASI…') : puesto === 1 ? '¡GANASTE!' : `${puesto}º LUGAR`, sigue: contexto === 'copa' ? 'VER LA TABLA' : contexto === 'barrio' ? 'SEGUIR' : '',
    tabla: (solo ? ['yo'] : modo === 'duelo' ? orden.slice(0, 2) : orden).map((id) => ({ nombre: nombreDe(id), yo: id === 'yo' })) };
  guardar();
  input.pointers.clear();
  if (gano || puesto <= 3) fx.confeti(car.x + Math.sin(car.heading) * 6, car.z + Math.cos(car.heading) * 6);
}

function loop(now) {
  const dtMs = now - last;
  last = now;
  perf.frame(dtMs);
  if (perf.scale !== appliedScale) { appliedScale = perf.scale; resize(); }
  if (perf.level !== appliedLevel) { appliedLevel = perf.level; applyEffects(perf.effects); }

  const dt = Math.min(0.1, (dtMs / 1000) * game.timeScale);
  dtCuadro = dt;
  const raw = game.debugInput || input.read();
  // Durante la cuenta atrás nadie se mueve, aunque se pise el gas.
  const quieto = { steer: 0, throttle: 0, brake: 0, handbrake: false, nitro: false, useItem: false };
  const aj = profile.ajustes;
  if (!game.debugInput && aj.gas === 'auto') raw.throttle = raw.brake ? 0 : 1;
  const guiado = game.debugInput ? raw : pilot(raw, car, track, dt, { ayuda: aj.ayuda && !batalla, sola: DIFICULTAD[aj.dificultad].ayuda, rapidez: { suave: 6, normal: 9, rapido: 14 }[aj.volante] });
  const read = race.locked ? { ...raw, ...quieto } : guiado;

  // En modo foto no se mueve nada: coloca y encuadra quien hace las capturas.
  if (game.state === 'foto') { dibujar(); return; }
  if (game.state === 'pausa') { dibujar(); return; }
  if (game.state === 'menu' || game.state === 'taller') { dibujar(); return; }

  mojado = Math.max(0, mojado - dt);
  for (const r of activos) {
    if (r.isPlayer) { driveRacer(r, dt, read); continue; }
    if (race.locked) r.mando = quieto;
    else if (batalla) r.mando = pilotoBatalla(r.mente, r.car, arena, { cajas: boxes.filter((b) => !b.fuera && b.back <= 0), rivales: activos.filter((x) => x !== r).map((x) => x.car), armado: r.items.length > 0 }, dt);
    else if (track.abierta && race.racers.find((x) => x.id === r.id)?.finished) r.mando = { ...quieto, brake: r.car.forward > 4 ? 0.7 : 0 };
    else r.mando = driveAI(r.driver, r.car, track, race, dt);
    driveRacer(r, dt, r.mando);
  }

  // Los coches chocan entre sí: nadie atraviesa a nadie.
  const yoIdx = activos.indexOf(player);
  for (const h of collideCars(activos.map((r) => r.car))) {
    const a = activos[h.a].car, b = activos[h.b].car;
    // En la batalla, embestir con turbo también revienta.
    if (batalla && h.force > 7 && !race.locked) for (const [x, y] of [[h.a, h.b], [h.b, h.a]]) if (activos[x] && activos[y] && (activos[x].car.boostTime > 0 || activos[x].car.nitroOn)) { revienta(activos[y].id, activos[x].id); if (activos[x] === player) avisa('¡EMBESTIDA!', 75, 'bueno', `${activos[y] ? activos[y].nombre : ''}: ${queja()}`); break; }
    if (h.force > 4) fx.chispas((a.x + b.x) / 2, 0.7, (a.z + b.z) / 2, h.force * 0.5, a.vx, a.vz);
    if ((h.a === yoIdx || h.b === yoIdx) && h.force > 6) { audio.play('golpe'); if (h.force > 9) ultimoChoque = 1; chase.sacudir(h.force * 0.02); }
  }
  for (const r of activos) r.mesh.position.set(r.car.x, 0, r.car.z);

  const eventos = batalla && race.state !== 'cuenta' ? [] : updateRace(race, track, dt);
  estilo(dt, read, eventos, now);
  reglas(dt);
  if (game.frames % 12 === 0 && !batalla && city.userData.vias.length) {
    const a = nearest(track, car.x, car.z).along, v = city.userData.vias.findLast((x) => x.along <= a + 1);
    if (v && (!via || via.texto !== v.texto)) via = { texto: v.texto, t0: now };
  }
  for (const e of eventos) {
    if (e.type === 'salida') audio.play('salida');
    else if (e.type === 'vuelta' && e.id === 'yo') audio.play('vuelta');
    else if (e.type === 'meta' && e.id === 'yo') audio.play('meta');
  }
  // La cuenta atrás hace tic cada segundo entero.
  if (race.state === 'cuenta') {
    const n = Math.ceil(race.countdown);
    if (n !== game.ultimoTic) { game.ultimoTic = n; audio.play('cuenta'); }
  }

  // Cajas: cogerlas y que vuelvan solas.
  for (const b of boxes) {
    if (b.fuera) continue;
    if (b.back > 0) {
      b.back -= dt;
      if (b.back <= 0) b.mesh.visible = true;
      continue;
    }
    b.mesh.visible = Math.hypot(b.x - car.x, b.z - car.z) < 190;
    b.mesh.rotation.y += dt * 2.2;
    b.mesh.position.y = 1.1 + Math.sin(game.frames * 0.05) * 0.12;
    for (const r of activos) {
      if (r.items.length > 1) continue;
      if (Math.hypot(r.car.x - b.x, r.car.z - b.z) > 2.6) continue;
      const puesto = race.racers.find((x) => x.id === r.id);
      const id = rollItem(batalla ? 3 + Math.floor(Math.random() * 3) : puesto ? puesto.position : racers.length, racers.length, Math.random);
      r.items.push(id);
      if (r.isPlayer) { audio.play('caja'); avisos.unshift({ texto: `¡${NOMBRES[id].toUpperCase()}!`, puntos: 0, tono: 'bueno', t0: now }); avisos = avisos.slice(0, 3); }
      b.back = 5; b.mesh.visible = false;
      fx.estallido(b.x, 1.2, b.z, [1, 0.72, 0.2]);
      break;
    }
  }

  // Usar el objeto: el jugador con su botón, los rivales cuando les apetece.
  for (const r of activos) {
    if (!r.items.length || race.locked) continue;
    const quiere = r.isPlayer ? read.useItem : (r.itemWait -= dt) <= 0 && (!batalla || r.mando.useItem || r.itemWait < -5);
    if (!quiere) continue;
    const id = r.items.shift(), nuevos = batalla ? objetoEnParque(r, id) : useItem(id, r.id, race, carsById, track);
    effects.push(...nuevos);
    if (r.isPlayer) audio.play(nuevos.some((e) => e.kind === 'misil') ? 'misil' : nuevos.some((e) => e.kind === 'rayo') ? 'bocina' : nuevos.some((e) => e.kind === 'turbo' || e.kind === 'moto') ? 'turbo' : 'caja');
    else if (nuevos.some((e) => e.kind === 'rayo') && Math.hypot(r.car.x - car.x, r.car.z - car.z) < 80) audio.play('bocina');
    r.itemWait = (1.2 + Math.random() * 2.5) * (1.25 - 0.6 * Math.min(1, game.nivel));     // los duros no se los guardan
  }

  if (batalla) misilesLibres(dt);
  const golpeados = new Set(effects.filter((e) => e.kind === 'golpe'));
  tickEffects(effects, carsById, dt, { race, track });
  for (const e of [...effects]) if (e.kind === 'golpe' && !golpeados.has(e)) golpeA(e);
  syncEffects();
  // El trompo de un golpe: una vuelta entera, solo en el dibujo.
  for (const e of effects) {
    if (e.kind !== 'golpe') continue;
    const r = racers.find((x) => x.id === e.on);
    if (r) r.mesh.rotation.y = r.car.heading + Math.PI * 2 * Math.max(0, Math.min(1, 1 - e.life / e.dur));
  }

  // Al terminar: el premio y, un segundo después, los resultados.
  if (race.state === 'final') {
    if (!finEn) { finEn = now; terminar(); }
    if (now - finEn > 1100 && screens.current === 'carrera') { audio.quiet(); screens.show('resultados'); }
  }
  if (batalla) props.ponGlobos(activos.map((r) => ({ mesh: r.mesh, cuantos: batalla.j[r.id].globos, yo: r.isPlayer })), now / 1000);

  if (game.state !== 'foto') chase.update(camera, car, dt, player.spec.maxSpeed);

  // El motor sigue a la velocidad; derrapar suena por encima.
  if (!finEn) audio.engineSound(Math.abs(car.speed) / player.spec.maxSpeed, read.throttle);
  if (car.drifting && game.frames % 9 === 0) audio.play('derrape');
  if ((car.boostTime > 0 || car.nitroOn) && !game.sonabaTurbo) { audio.play('turbo'); game.sonabaTurbo = true; }
  if (car.boostTime <= 0 && !car.nitroOn) game.sonabaTurbo = false;

  dibujar();
}

// El carro del jugador, siempre con todo; los rivales, solo de cerca y si al
// teléfono le sobra potencia.
function detallar() {
  for (const r of racers) setDetail(r.mesh, r.isPlayer || (perf.level === 'alto' && r.mesh.position.distanceToSquared(camera.position) < 13 * 13));
}

// Cuánto se barren los lados: nada despacio, mucho a fondo y más con nitro.
function barrido() {
  if (game.state !== 'carrera' || race.locked) return 0;
  const k = clamp((car.speed - 18) / 56, 0, 1.3);
  return k * k * 0.085 + (car.nitroOn ? 0.05 : car.boostTime > 0 ? 0.03 : 0);
}

function dibujar() {
  const { w: sw, h: sh } = window.stageSize();
  const pressed = {};
  for (const p of input.pointers.values()) pressed[p.zone] = true;
  if (game.state === 'menu' || game.state === 'taller' || game.state === 'pausa' || (game.state === 'carrera' && screens.current !== 'carrera')) hudCtx.clearRect(0, 0, sw, sh);
  else drawHud(hudCtx, { race, car, items: player.items || [], mojado, globos: batalla ? batalla.j.yo.globos : null, w: sw, h: sh, pressed, spec: player.spec, track, modo: profile.ajustes, avisos, puntos: score.total, via, now: performance.now(), rebufo: Math.max(0, tras), pista: race.state === 'cuenta' ? 'Pulsa DERRAPE justo antes del ¡YA! para salir disparado' : !profile.aprendido && race.state === 'corriendo' ? LECCIONES() : '' });

  audio.musica(game.state === 'pausa' ? null : game.state === 'menu' || game.state === 'taller' ? 'garaje' : prueba.modo === 'duelo' ? 'jefe' : 'carrera');

  game.frames++;
  const t = performance.now() / 1000, golpe = audio.golpe ? audio.golpe() : Math.max(0, 1 - ((t * 1.65) % 1) * 3);
  if (playerMesh.parent === garaje.scene && game.state !== 'foto') {
    garaje.update(camera, dtCuadro, t, golpe);
    luz.renderGaraje(garaje.scene, camera);
    if (game.frames === 1) loadBox.style.display = 'none';
    requestAnimationFrame(loop);
    return;
  }
  if (game.frames === 1) loadBox.style.display = 'none';

  // Cada carro con lo que le rodea: reflejo, sombra y luces de freno.
  const luces = [], paso = game.state === 'pausa' ? 0 : dtCuadro;
  for (const r of racers) {
    const m = r.mesh;
    if (!m.visible) continue;
    const giro = m.rotation.y, frena = game.state === 'carrera' && (r.frena || race.locked), { faro, calle } = m.userData.parts;
    calle.uMio.value = r.isPlayer && perf.effects.cubo ? 1 : 0;
    pulsarNeon(m, t + m.position.x * 0.01, luz.noche ? 0.5 : 0.10, golpe);
    encender(m, { noche: luz.noche, frena });
    const donde = { x: m.position.x, z: m.position.z, heading: giro };
    if (luz.noche && !m.userData.detail) for (const s of [-0.68, 0.68]) { const [x, z] = fx.punto(donde, s, 2.0); luces.push([x, 0.60, z, 0.8, 0.10, faro]); }
    if ((frena || luz.noche) && !m.userData.detail) for (const s of [-0.6, 0.6]) { const [x, z] = fx.punto(donde, s, -2.24); luces.push([x, 0.84, z, frena ? 1.1 : 0.7, frena ? 0.13 : 0.05]); }
  }
  if (game.state !== 'pausa') reloj.value += dtCuadro;
  luz.faros(racers.filter((r) => !r.isPlayer).map((r) => r.mesh));
  fx.update(paso, luces, renderer.domElement.height);

  suelo.position.x = Math.round(camera.position.x / 50) * 50; suelo.position.z = Math.round(camera.position.z / 50) * 50;
  detallar();
  if (game.frames % 3 === 0) city.userData.recortar(camera);
  luz.render(camera, playerMesh, { vel: barrido(), quieto: game.state === 'foto' });
  requestAnimationFrame(loop);
}

ponerAjustes();
// Preparar todos los materiales de una vez, en paralelo y con la pantalla de
// carga puesta: ni tirón al salir a correr ni al soltar el primer humo.
const recalentar = [];
{ const g = new THREE.Mesh(boxGeo, trackMesh.userData.materiales.barrera); g.position.y = -50; scene.add(g); recalentar.push(g); }
hito('montado');
luz.poner('noche');                     // con el cielo puesto, o habría que preparar todo otra vez
renderer.setRenderTarget(luz.rt);      // se dibuja ahí, no en la pantalla: el programa no es el mismo
await renderer.compileAsync(scene, camera).catch(() => {});
for (const k of ['aceite', 'misil', 'bache', 'escudo', 'rayo', 'moto']) { const g = props.hacer(k); g.position.y = -50; scene.add(g); recalentar.push(g); }
hito('calle lista');
await renderer.compileAsync(garaje.scene, camera).catch(() => {});
hito('garaje listo');
// Y un dibujo de la parrilla entera, para que todo esté ya en la tarjeta.
for (const r of racers) { r.mesh.position.set(r.car.x, 0, r.car.z); r.mesh.rotation.y = r.car.heading; }
chase.reset(); chase.update(camera, car, 1, player.spec.maxSpeed);
const recortables = [];
scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; recortables.push(o); } });
for (const cerca of [true, false]) { for (const r of racers) setDetail(r.mesh, cerca); luz.render(camera, playerMesh, { quieto: false }); }
luz.renderGaraje(garaje.scene, camera);
hito('dibujado');
for (const o of recortables) o.frustumCulled = true;
for (const g of recalentar) scene.remove(g);
irA('menu', 'inicio');
last = performance.now();
requestAnimationFrame(loop);
