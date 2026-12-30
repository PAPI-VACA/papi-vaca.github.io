// Arranque del juego: escena, parrilla, bucle y el estado que leen las pruebas.
import * as THREE from '../vendor/three.module.js';
import { createPerfMonitor } from './perf.js';
import { createCar, stepCar, DEFAULT_SPEC } from './car.js';
import { createInput, defaultMap } from './input.js';
import { buildCar, applyLook, setDetail, loadModels, CARS, PAINTS } from './carmesh.js';
import { BONAO, pointAt, hitWall, nearest } from './track.js';
import { BONAO_STREETS, BONAO_PLACES } from './bonao.js';
import { buildCity, buildSky } from './city.js';
import { buildTrack, applyTrackEffects } from './trackmesh.js';
import { chaseCamera } from './camera.js';
import { createRace, updateRace } from './race.js';
import { createDriver, driveAI, levelFor } from './ai.js';
import { drawHud } from './hud.js';
import { rollItem, useItem, tickEffects } from './items.js';
import { loadProfile, saveProfile } from './save.js';
import { carSpec, coinsFor, buy, upgradeFraction } from './garage.js';
import { drawMenu, hit as menuHit } from './menu.js';
import { createAudio } from './audio.js';
import { collideCars } from './collide.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const GRID = 6;

const canvas = document.getElementById('canvas');
const loadBox = document.getElementById('load');
const hud = document.getElementById('hud');
const hudCtx = hud.getContext('2d');

const perf = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5, minScale: 0.8 });

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0xf4c99a, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe9bf9c, 140, 1300);

const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 3200);

// El cielo va siempre centrado en la cámara.
const sky = buildSky(THREE);
scene.add(sky);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 48, 48), new THREE.MeshLambertMaterial({ color: 0x7d8a62 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.14;
scene.add(ground);

const track = BONAO;
const trackMesh = buildTrack(THREE, track, perf.effects);
scene.add(trackMesh);
const city = buildCity(THREE, track, BONAO_STREETS, BONAO_PLACES);
scene.add(city);

// Atardecer: cielo claro y un sol bajo y cálido. Sin sombras calculadas, que
// es lo que más castiga a un iPhone.
scene.add(new THREE.HemisphereLight(0xbcd6ff, 0x6b5a48, 1.7));
const sun = new THREE.DirectionalLight(0xffdcb0, 2.3);
sun.position.set(-60, 45, 25);
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9fc4ff, 0.6);
fill.position.set(40, 20, -50);
scene.add(fill);

// Los coches vienen modelados: hay que tenerlos antes de montar la parrilla.
await loadModels().catch((e) => {
  document.getElementById('msg').textContent = 'No se pudieron cargar los coches. Revisa la conexión y vuelve a abrir.';
  throw e;
});

// La parrilla: cinco rivales y el jugador, que sale el último.
const RIVAL_LOOKS = [
  { base: 'vortice', paint: 'cian', wheels: 'turbina', spoiler: true, decal: 'rayos' },
  { base: 'relampago', paint: 'lima', wheels: 'radios', spoiler: true, decal: 'llamas' },
  { base: 'relampago', paint: 'violeta', wheels: 'calle', spoiler: false, decal: 'cuadros' },
  { base: 'vortice', paint: 'naranja', wheels: 'turbina', spoiler: true, decal: 'liso' },
  { base: 'relampago', paint: 'hueso', wheels: 'radios', spoiler: false, decal: 'rayos' },
];

function gridSpot(i) {
  // Escalonados detrás de la meta, como en una parrilla de verdad.
  const along = -6 - i * 7.5;
  const p = pointAt(track, along);
  const lat = (i % 2 ? 1 : -1) * 3.4;
  return { x: p.x + Math.cos(p.heading) * lat, z: p.z - Math.sin(p.heading) * lat, heading: p.heading };
}

function resetCar(car, spot) {
  Object.assign(car, {
    x: spot.x, z: spot.z, heading: spot.heading,
    vx: 0, vz: 0, speed: 0, forward: 0, lateral: 0,
    drifting: false, driftInput: false, driftCharge: 0, boost: 0, boostTime: 0,
  });
}

const racers = [];
for (let i = 0; i < GRID - 1; i++) {
  const look = RIVAL_LOOKS[i % RIVAL_LOOKS.length];
  const base = CARS[look.base];
  const spec = { ...DEFAULT_SPEC, ...base.spec };
  const car = createCar(spec);
  const mesh = buildCar(THREE, { ...look, model: look.base });
  scene.add(mesh);
  racers.push({ id: 'rival' + (i + 1), isPlayer: false, car, spec, mesh, driver: createDriver(track, levelFor(0.45), { seed: i * 7 + 3 }) });
}

// El perfil del jugador: monedas, coches, mejoras y cómo lleva el coche.
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
let profile = loadProfile(storage);

let playerMesh = buildCar(THREE, { ...profile.look, model: profile.car });
scene.add(playerMesh);
const car = createCar(DEFAULT_SPEC);
const player = { id: 'yo', isPlayer: true, car, spec: DEFAULT_SPEC, mesh: playerMesh, driver: null };
racers.push(player);

function applyProfile() {
  const base = { ...DEFAULT_SPEC, ...(CARS[profile.car] ? CARS[profile.car].spec : {}) };
  player.spec = carSpec(base, profile.upgrades);
  car.spec = player.spec;
  const look = { ...profile.look, spoiler: !!profile.look.spoiler };
  applyLook(THREE, playerMesh, look);
  // Los rivales suben con el jugador, pero menos que él.
  for (const r of racers) if (r.driver) r.driver.level = levelFor(0.3 + upgradeFraction(profile) * 0.7);
}

function setPlayerCar(id) {
  if (!CARS[id]) return;
  profile.car = id;
  scene.remove(playerMesh);
  playerMesh = buildCar(THREE, { ...profile.look, model: id });
  scene.add(playerMesh);
  player.mesh = playerMesh;
  game.playerMesh = playerMesh;
  applyProfile();
}

for (const r of racers) r.driver && (r.driver.id = r.id);

// Cajas de objetos: giran, desaparecen al cogerlas y vuelven a los pocos
// segundos. Están donde dice el circuito.
const boxGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const boxMat = new THREE.MeshStandardMaterial({ color: 0x24e0e0, emissive: 0x0a3a3a, metalness: 0.4, roughness: 0.3 });
const boxes = track.itemSpots.map((spot) => {
  const mesh = new THREE.Mesh(boxGeo, boxMat);
  mesh.position.set(spot.x, 1.1, spot.z);
  scene.add(mesh);
  return { x: spot.x, z: spot.z, mesh, back: 0 };
});

const effects = [];
const effectMeshes = new Map();
const shieldGeo = new THREE.SphereGeometry(2.4, 12, 8);
const shieldMat = new THREE.MeshBasicMaterial({ color: 0x24e0e0, wireframe: true, transparent: true, opacity: 0.55 });
const missileGeo = new THREE.ConeGeometry(0.35, 1.4, 8);
const missileMat = new THREE.MeshBasicMaterial({ color: 0xff2e6b });
const oilGeo = new THREE.CircleGeometry(2.6, 16);
const oilMat = new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.85 });

const chase = chaseCamera(THREE);
const input = createInput(canvas, {});
input.attach();

// El sonido no existe hasta que el jugador toca: Safari no deja sonar antes.
const audio = createAudio();
const despertarSonido = () => audio.unlock();
for (const tipo of ['touchend', 'pointerup', 'click', 'keydown', 'touchstart']) {
  document.addEventListener(tipo, despertarSonido, { passive: true, capture: true });
}

let race;
let tab = 'paint';
let aviso = '';
let avisoHasta = 0;
let finEn = 0;
const carsById = {};
for (const r of racers) carsById[r.id] = r.car;

function restart() {
  racers.forEach((r, i) => { resetCar(r.car, gridSpot(i)); r.item = null; r.itemWait = 0; });
  effects.length = 0;
  for (const [, mesh] of effectMeshes) scene.remove(mesh);
  effectMeshes.clear();
  for (const b of boxes) { b.back = 0; b.mesh.visible = true; }
  game.item = null;
  finEn = 0;
  chase.reset();
  race = createRace(track, racers.map((r) => ({ id: r.id, car: r.car, isPlayer: r.isPlayer })));
}

function resize() {
  const { w, h } = window.stageSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.scale));
  renderer.setSize(w, h, false);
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
  applyTrackEffects(city, effects);
  for (const r of racers) r.mesh.userData.parts.paint.clearcoat = effects.shadows && r.isPlayer ? 1 : 0;
}
let appliedLevel = '';

const game = {
  applyEffects,
  state: 'carrera',
  perf, car, input, playerMesh, racers, track, chase, scene, camera, renderer, THREE,
  cars: CARS, paints: PAINTS,
  applyLook: (look) => applyLook(THREE, playerMesh, look),
  trackPointAt: (along) => pointAt(track, along),
  nearest: (x, z) => nearest(track, x, z),
  get race() { return race; },
  restart,
  frames: 0,
  timeScale: 1,
  debugInput: null,
  item: null,
  audio,
  ultimoTic: 0,
  effects,
  boxes,
  get profile() { return profile; },
  setProfile: (p) => { profile = p; applyProfile(); guardar(); },
  get tab() { return tab; },
  tocarMenu,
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
});
addEventListener('pagehide', guardar);

// Toques del taller: el volante y el gas no mandan aquí.
let tallerListo = 0;       // desde cuándo vale tocar en el taller
function alTaller() {
  game.state = 'taller';
  finEn = 0;
  tallerListo = Infinity;   // hasta que no quede ningún dedo puesto
  audio.quiet();
}
canvas.addEventListener('touchend', (ev) => {
  if (game.state === 'taller' && tallerListo === Infinity && ev.touches.length === 0) tallerListo = performance.now() + 500;
});
canvas.addEventListener('touchcancel', () => { if (tallerListo === Infinity) tallerListo = performance.now() + 500; });
addEventListener('keydown', (e) => { if (e.key === 'Enter' && game.state === 'carrera' && race.state === 'final') { alTaller(); tallerListo = 0; } });

canvas.addEventListener('touchstart', (ev) => {
  if (game.state === 'carrera' && race.state === 'final') {
    // Medio segundo para ver el puesto antes de que un toque cuente.
    if (finEn && game.frames - finEn >= 0) alTaller();
    ev.preventDefault();
    return;
  }
  if (game.state !== 'taller' || performance.now() < tallerListo) return;
  const t = ev.changedTouches[0];
  const { x, y } = defaultMap(t.clientX, t.clientY);
  const { w, h } = window.stageSize();
  tocarMenu(x, y, w, h);
  ev.preventDefault();
}, { passive: false });

function tocarMenu(x, y, w, h) {
  const accion = menuHit(x, y, w, h, tab, profile);
  if (!accion) return;
  if (accion.type === 'correr') {
    game.state = 'carrera';
    for (const r of racers) r.mesh.visible = true;
    restart();
    return;
  }
  if (accion.type === 'pestaña') { tab = accion.id; return; }
  if (accion.type === 'comprar') {
    const r = buy(profile, accion.tab, accion.id);
    if (!r.ok) { aviso = r.reason; avisoHasta = game.frames + 120; return; }
    profile = r.profile;
    poner(accion.tab, accion.id);
    guardar();
    return;
  }
  if (accion.type === 'poner') poner(accion.tab, accion.id);
}

function poner(kind, id) {
  if (kind === 'car') { if (profile.cars.includes(id)) setPlayerCar(id); return; }
  if (kind === 'spoiler') profile.look.spoiler = id === 'alto';
  else if (kind === 'paint' || kind === 'wheels' || kind === 'decal') profile.look[kind] = id;
  else { applyProfile(); guardar(); return; }   // mejoras: se notan al volante
  applyProfile();
  guardar();
}

// Vitrina del taller: el coche girando en medio de la pantalla.
// La vitrina está apartada del circuito: fondo limpio y oscuro, sin muros ni
// carteles cruzando la pantalla.
const VITRINA = { x: 3000, z: 3000 };

function vitrina(dt) {
  const p = VITRINA;
  car.x = p.x; car.z = p.z; car.vx = 0; car.vz = 0; car.speed = 0;
  car.heading += dt * 0.5;
  playerMesh.position.set(p.x, 0, p.z);
  playerMesh.rotation.set(0, car.heading, 0);
  // Solo el coche del jugador: los rivales y las cajas estorban en la vitrina.
  for (const r of racers) if (!r.isPlayer) r.mesh.visible = false;
  for (const b of boxes) b.mesh.visible = false;
  const d = 8.2;
  camera.position.set(p.x + Math.sin(car.heading + 2.4) * d, 3.0, p.z + Math.cos(car.heading + 2.4) * d);
  // Se mira un poco por debajo del coche para que quede alto en la pantalla y
  // las fichas del taller no se le pongan encima.
  camera.lookAt(p.x, 0.0, p.z);
}

let last = performance.now();
let appliedScale = perf.scale;

function driveRacer(r, dt, read) {
  stepCar(r.car, read, r.spec, dt);
  // Los muros no rebotan: devuelven el coche al borde.
  if (hitWall(track, r.car, dt) && r.isPlayer) audio.play('golpe');
  const mesh = r.mesh;
  mesh.position.set(r.car.x, 0, r.car.z);
  mesh.rotation.y = r.car.heading;
  mesh.rotation.z = -clamp(r.car.lateral / 40, -0.12, 0.12);
  const parts = mesh.userData.parts;
  const spin = (r.car.forward / 0.46) * dt;
  for (let i = 0; i < parts.wheels.length; i++) {
    parts.wheels[i].userData.rim.rotation.x += spin;
  }
  for (const w of parts.front) w.rotation.y = -read.steer * 0.42;
}

// Cada efecto con pinta propia: misil, mancha de aceite y escudo.
function syncEffects() {
  for (const e of effects) {
    let mesh = effectMeshes.get(e);
    if (!mesh) {
      if (e.kind === 'misil') mesh = new THREE.Mesh(missileGeo, missileMat);
      else if (e.kind === 'aceite') { mesh = new THREE.Mesh(oilGeo, oilMat); mesh.rotation.x = -Math.PI / 2; }
      else if (e.kind === 'escudo') mesh = new THREE.Mesh(shieldGeo, shieldMat);
      else continue;
      scene.add(mesh);
      effectMeshes.set(e, mesh);
    }
    if (e.kind === 'misil') { mesh.position.set(e.x, 0.8, e.z); mesh.rotation.z = game.frames * 0.4; }
    else if (e.kind === 'aceite') mesh.position.set(e.x, 0.06, e.z);
    else if (e.kind === 'escudo') { const c = carsById[e.on]; if (c) mesh.position.set(c.x, 1, c.z); }
  }
  for (const [e, mesh] of effectMeshes) {
    if (!effects.includes(e)) { scene.remove(mesh); effectMeshes.delete(e); }
  }
}

function loop(now) {
  const dtMs = now - last;
  last = now;
  perf.frame(dtMs);
  if (perf.scale !== appliedScale) { appliedScale = perf.scale; resize(); }
  if (perf.level !== appliedLevel) { appliedLevel = perf.level; applyEffects(perf.effects); }

  const dt = Math.min(0.1, (dtMs / 1000) * game.timeScale);
  const raw = game.debugInput || input.read();
  // Durante la cuenta atrás nadie se mueve, aunque se pise el gas.
  const quieto = { steer: 0, throttle: 0, brake: 0, handbrake: false, useItem: false };
  const read = race.locked ? { ...raw, ...quieto } : raw;

  // En el taller no hay carrera que mover: solo la vitrina y el menú.
  // En modo foto no se mueve nada: coloca y encuadra quien hace las capturas.
  if (game.state === 'foto') { dibujar(); return; }
  if (game.state === 'taller') { vitrina(dt); if (aviso && game.frames > avisoHasta) aviso = ''; dibujar(); return; }

  for (const r of racers) {
    if (r.isPlayer) { driveRacer(r, dt, read); continue; }
    const ai = race.locked ? quieto : driveAI(r.driver, r.car, track, race, dt);
    driveRacer(r, dt, ai);
  }

  // Los coches chocan entre sí: nadie atraviesa a nadie.
  const yoIdx = racers.indexOf(player);
  for (const h of collideCars(racers.map((r) => r.car))) {
    if ((h.a === yoIdx || h.b === yoIdx) && h.force > 6) audio.play('golpe');
  }
  for (const r of racers) r.mesh.position.set(r.car.x, 0, r.car.z);

  const eventos = updateRace(race, track, dt);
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
    if (b.back > 0) {
      b.back -= dt;
      if (b.back <= 0) b.mesh.visible = true;
      continue;
    }
    b.mesh.rotation.y += dt * 2.2;
    b.mesh.position.y = 1.1 + Math.sin(game.frames * 0.05) * 0.12;
    for (const r of racers) {
      if (r.item) continue;
      if (Math.hypot(r.car.x - b.x, r.car.z - b.z) > 2.6) continue;
      const puesto = race.racers.find((x) => x.id === r.id);
      r.item = rollItem(puesto ? puesto.position : racers.length, racers.length, Math.random);
      if (r.isPlayer) { game.item = r.item; audio.play('caja'); }
      b.back = 5; b.mesh.visible = false;
      break;
    }
  }

  // Usar el objeto: el jugador con su botón, los rivales cuando les apetece.
  for (const r of racers) {
    if (!r.item || race.locked) continue;
    const quiere = r.isPlayer ? read.useItem : (r.itemWait -= dt) <= 0;
    if (!quiere) continue;
    const nuevos = useItem(r.item, r.id, race, carsById, track);
    effects.push(...nuevos);
    if (r.isPlayer) audio.play(nuevos.some((e) => e.kind === 'misil') ? 'misil' : nuevos.some((e) => e.kind === 'turbo') ? 'turbo' : 'caja');
    r.item = null;
    r.itemWait = 1.2 + Math.random() * 2.5;
    if (r.isPlayer) game.item = null;
  }

  tickEffects(effects, carsById, dt, { race, track });
  syncEffects();
  // El trompo de un golpe: una vuelta entera, solo en el dibujo.
  for (const e of effects) {
    if (e.kind !== 'golpe') continue;
    const r = racers.find((x) => x.id === e.on);
    if (r) r.mesh.rotation.y = r.car.heading + Math.PI * 2 * Math.max(0, Math.min(1, 1 - e.life / e.dur));
  }

  // Al terminar: monedas, récord y al taller un par de segundos después.
  if (race.state === 'final' && game.state === 'carrera') {
    if (!finEn) {
      finEn = game.frames;
      const yo = race.racers.find((r) => r.isPlayer);
      profile.coins += coinsFor(yo.position);
      profile.races++;
      if (yo.position === 1) profile.wins++;
      if (yo.bestLap && (!profile.best.bonao || yo.bestLap < profile.best.bonao)) profile.best.bonao = yo.bestLap;
      guardar();
    }
  }

  if (game.state !== 'foto') chase.update(camera, car, dt, player.spec.maxSpeed);

  // El motor sigue a la velocidad; derrapar suena por encima.
  audio.engineSound(Math.abs(car.speed) / player.spec.maxSpeed, read.throttle);
  if (car.drifting && game.frames % 9 === 0) audio.play('derrape');
  if (car.boostTime > 0 && !game.sonabaTurbo) { audio.play('turbo'); game.sonabaTurbo = true; }
  if (car.boostTime <= 0) game.sonabaTurbo = false;
  if (aviso && game.frames > avisoHasta) aviso = '';

  dibujar();
}

function dibujar() {
  const { w: sw, h: sh } = window.stageSize();
  const pressed = {};
  for (const p of input.pointers.values()) pressed[p.zone] = true;
  if (game.state === 'taller') drawMenu(hudCtx, { w: sw, h: sh, profile, tab, aviso });
  else drawHud(hudCtx, { race, car, item: game.item, w: sw, h: sh, pressed, spec: player.spec, track });

  game.frames++;
  if (game.frames === 1) loadBox.style.display = 'none';

  sky.position.set(camera.position.x, 0, camera.position.z);
  // El tuyo siempre bueno; un rival solo si lo tienes encima y sobra potencia.
  for (const r of racers) setDetail(r.mesh, r.isPlayer || (perf.level === 'alto' && r.mesh.position.distanceToSquared(camera.position) < 13 * 13));
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
