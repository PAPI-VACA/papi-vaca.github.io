# Juego de carros — plan de construcción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un juego de carreras 3D en web, jugable desde un enlace en un iPhone, con cámara tipo Mario Kart, coches deportivos pequeños y tuneables, objetos durante la carrera y rivales controlados por el juego.

**Architecture:** Todo vive en `carros/`, sin paso de compilación: el navegador carga módulos ES tal cual. La lógica que decide el juego (física, pista, carrera, IA, objetos, economía, guardado, rendimiento) son módulos puros sin three.js, probados con el runner de pruebas de Node. Lo que se ve (mallas, cámara, marcador, controles táctiles, sonido) se prueba con Playwright sobre Chromium emulando un iPhone, leyendo el estado que el juego publica en `window.__game`.

**Tech Stack:** JavaScript (módulos ES, sin framework), three.js 0.188.0 servido desde el propio repo, `node:test` para las pruebas de lógica, Playwright + Chromium (ya instalados) para las de navegador, WebAudio sintetizado, `localStorage` para el progreso.

**Spec:** `docs/superpowers/specs/2026-12-30-juego-carros-design.md`

## Global Constraints

- **Nada se carga desde fuera del repo.** three.js 0.188.0 se copia a `carros/vendor/three.module.js` (`npm pack three`, de `registry.npmjs.org`). Ningún CDN, ninguna fuente web, ningún asset remoto.
- **Sin paso de compilación.** Los archivos que están en el repo son los que corren en el navegador.
- **Sin marcas ni nombres reales de coches.** Nombres inventados, siluetas no calcadas.
- **Objetivo iPhone + Safari.** Se dibuja como mucho a 1,5 píxeles por punto, nunca a los 3 reales de la pantalla.
- **Sin hilos ni `SharedArrayBuffer`.**
- **La orientación no se bloquea:** si el teléfono está en vertical, se gira la página entera por software (`transform: rotate(90deg)`), copiando lo que ya hace `memoria-muerta/index.html` en este mismo repo.
- **El audio no existe hasta el primer toque** del jugador, y se pide `navigator.audioSession = 'playback'` para que suene con el teléfono en silencio.
- **El progreso se guarda en cada `visibilitychange` y `pagehide`**, no al terminar la carrera: Safari descarta la pestaña al cambiar de app.
- **Peso de la primera visita por debajo de 3 MB** ya comprimido, contando three.js.
- **60 fps de objetivo, 30 de suelo**, bajando sola la resolución de dibujado y después los efectos, midiendo los fps reales en marcha. Nunca por los datos del aparato: iOS no los da.
- **Alcance de esta entrega:** un circuito, dos coches (uno de salida y uno desbloqueable), los cinco objetos y el taller entero.
- **Pruebas:** `node --test tests/` para la lógica; `node tests/e2e/<archivo>.mjs` para las de navegador. Los identificadores del código van en inglés, los comentarios y los textos de pantalla en español.

## Review Focus

Cinco cosas que el diseño da por supuestas, que ningún apartado suyo detalla y que le van a pasar al jugador. Cada una tiene su prueba en la tarea indicada:

1. **Volver al juego después de un rato fuera** (Safari descartó o congeló la pestaña): el primer `dt` llega enorme y el coche se cruza los muros de un salto. `dt` topado en la física — Tarea 2.
2. **Dos dedos a la vez, o soltar el dedo fuera del botón**: el gas se queda pegado y el coche acelera solo. Los controles siguen cada dedo por su identificador y sueltan en `touchcancel` — Tarea 3.
3. **Girar el teléfono en plena carrera**: el lienzo cambia de tamaño y los controles quedan descolocados respecto a lo que se dibuja. Recolocar al `resize` sin perder la partida — Tarea 1.
4. **Un guardado viejo o estropeado en el móvil**: el juego ni arranca. Guardado con número de versión que se descarta y se empieza de cero si no cuadra — Tarea 9.
5. **El audio bloqueado o el teléfono en silencio**: crear el `AudioContext` antes del primer toque revienta o deja el juego mudo para siempre. El juego funciona entero sin sonido y lo engancha al primer toque — Tarea 10.

---

## Estructura de archivos

| Archivo | De qué responde |
|---|---|
| `carros/index.html` | Página, pantalla de carga, giro por software, lienzo |
| `carros/vendor/three.module.js` | three.js 0.188.0, copiado del paquete npm |
| `carros/js/main.js` | Arranque, bucle, estados (menú, carrera, resultado), `window.__game` |
| `carros/js/perf.js` | Mide fps, decide resolución y efectos |
| `carros/js/car.js` | Física arcade: puro, sin three.js |
| `carros/js/input.js` | Un dedo por control, teclado para probar en PC |
| `carros/js/track.js` | Trazado, anchura, meta, sectores, línea ideal, sitios de las cajas |
| `carros/js/trackmesh.js` | La pista en 3D a partir de `track.js` |
| `carros/js/carmesh.js` | El coche por piezas: carrocería, ruedas, llantas, alerón, pintura, vinilo |
| `carros/js/camera.js` | Cámara detrás y por encima, con retraso |
| `carros/js/race.js` | Cuenta atrás, vueltas, sectores, puestos, final |
| `carros/js/ai.js` | Rivales: línea ideal, ruido, goma elástica, uso de objetos |
| `carros/js/items.js` | Qué objeto toca según el puesto, y qué hace cada uno |
| `carros/js/garage.js` | Catálogo, precios, monedas por carrera, mejoras aplicadas al coche |
| `carros/js/save.js` | Leer y escribir el progreso, con versión |
| `carros/js/hud.js` | Marcador: vuelta, puesto, tiempo, nitro, objeto |
| `carros/js/audio.js` | Sonidos generados, enganchados al primer toque |
| `tests/*.test.mjs` | Pruebas de la lógica pura |
| `tests/e2e/*.mjs` | Pruebas de navegador con Playwright |

---

### Tarea 1: Esqueleto que se abre en el móvil y va fluido

**Files:**
- Create: `carros/index.html`, `carros/vendor/three.module.js`, `carros/js/main.js`, `carros/js/perf.js`
- Test: `tests/perf.test.mjs`, `tests/e2e/boots.mjs`

**Interfaces:**
- Consumes: nada.
- Produces: `createPerfMonitor({target, floor, maxScale}) -> {frame(dtMs), scale, effects, level}` donde `level` es `'alto'|'medio'|'bajo'`; `window.__game` con al menos `{state, perf, frames}`.

- [ ] **Step 1: Escribe la prueba que falla de `perf.js`**

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createPerfMonitor } from '../carros/js/perf.js';

test('con frames lentos baja la escala de dibujado', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });
  for (let i = 0; i < 120; i++) p.frame(33);
  assert.ok(p.scale < 1, `scale=${p.scale}`);
  assert.ok(p.scale >= 0.5, 'nunca por debajo de 0.5');
});

test('con frames rápidos sube hasta el tope y no más', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });
  for (let i = 0; i < 600; i++) p.frame(10);
  assert.equal(p.scale, 1.5);
});

test('baja los efectos antes de bajar del suelo de fps', () => {
  const p = createPerfMonitor({ target: 60, floor: 30, maxScale: 1.5 });
  for (let i = 0; i < 300; i++) p.frame(40);
  assert.equal(p.level, 'bajo');
  assert.equal(p.effects.shadows, false);
});
```

- [ ] **Step 2: Corre la prueba y comprueba que falla**

Run: `node --test tests/perf.test.mjs`
Expected: FAIL, `Cannot find module '../carros/js/perf.js'`

- [ ] **Step 3: Trae three.js y escribe `createPerfMonitor` en `carros/js/perf.js`**

`npm pack three@0.188.0` en un directorio aparte, y copia `package/build/three.module.js` a `carros/vendor/three.module.js`. No añadas `node_modules` al repo.
La media de fps se calcula sobre una ventana móvil de 60 frames; la escala se mueve de 0.1 en 0.1 como mucho una vez por segundo, para que no oscile.

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/perf.test.mjs`
Expected: PASS (3 pruebas)

- [ ] **Step 5: Escribe `carros/index.html` y `carros/js/main.js`**

`index.html`: lienzo a pantalla completa, pantalla de carga con el nombre del juego, y el giro por software copiado de `memoria-muerta/index.html` (la función `place()` y `turned()`). Fondo `#07090d`.
`main.js`: escena de three.js con suelo, niebla y una luz; bucle con `requestAnimationFrame` que pasa el `dt` a `perf.js` y aplica `renderer.setPixelRatio(Math.min(devicePixelRatio, perf.scale))`; publica `window.__game = {state:'menu', perf, frames}`.
Al `resize`, recolocar lienzo y controles sin reiniciar la partida (Review Focus 3).

- [ ] **Step 6: Escribe la prueba de navegador y córrela**

```js
// tests/e2e/boots.mjs — abre la página en un iPhone emulado y comprueba que dibuja
const { chromium, devices } = require('playwright');
// usa devices['iPhone 13']; sirve carros/ con un server estático del propio script
// assert: sin errores de consola, window.__game.frames > 30 tras 2s, screenshot guardada
// assert: tras girar a vertical (setViewportSize) el lienzo cubre la pantalla girada
//         y los controles siguen bajo los pulgares   [Review Focus 3]
```

Run: `node tests/e2e/boots.mjs`
Expected: PASS, y deja `tmp/boots.png` y `tmp/boots-vertical.png`

- [ ] **Step 7: Commit**

```bash
git add carros tests/perf.test.mjs tests/e2e/boots.mjs
git commit -m "carros: esqueleto 3D con resolución adaptativa"
```

---

### Tarea 2: Física arcade del coche, con derrape y nitro

**Files:**
- Create: `carros/js/car.js`
- Test: `tests/car.test.mjs`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `createCar(spec) -> state` con `{x, z, heading, vx, vz, speed, drifting, driftCharge, boost, boostTime}`
  - `stepCar(state, input, spec, dt) -> void` (muta `state`); `input` es `{steer:-1..1, throttle:0..1, brake:0..1, handbrake:boolean}`
  - `DEFAULT_SPEC = {maxSpeed, accel, brakeForce, gripFront, gripRear, driftGrip, steerRate, boostPower, driftToBoost}`

- [ ] **Step 1: Escribe las pruebas que fallan**

```js
test('acelerando sube la velocidad y se queda en el tope', ...)
  // 10 s de throttle 1 → speed ≈ maxSpeed, nunca mayor
test('sin gas el coche se para solo', ...)
  // desde maxSpeed, 10 s sin gas → speed < 1
test('girar con freno de mano hace derrapar y carga el nitro', ...)
  // a media velocidad, steer 1 + handbrake → state.drifting === true y driftCharge sube
test('al salir del derrape con la carga llena sale turbo', ...)
  // driftCharge al máximo, soltar handbrake → boost > 0 y speed pasa de maxSpeed un instante
test('un dt enorme no teletransporta el coche', ...)
  // stepCar(state, input, spec, 5) mueve como mucho lo que movería 0.1 s  [Review Focus 1]
test('los mismos pasos dan el mismo estado', ...)
  // dos coches con los mismos inputs terminan con x, z y heading idénticos
```

- [ ] **Step 2: Córrelas y comprueba que fallan**

Run: `node --test tests/car.test.mjs`
Expected: FAIL, módulo no encontrado

- [ ] **Step 3: Escribe `car.js`**

Modelo: el coche tiene orientación y vector de velocidad; se separa la velocidad en la parte que va hacia delante y la que va de lado; el agarre come la de lado. Derrapa cuando la de lado pasa de un umbral; mientras derrapa, el agarre baja a `driftGrip` y `driftCharge` sube con el tiempo. `dt` se topa a 0,1 s por paso y los pasos grandes se parten en trozos de 1/120 s, que es lo que hace determinista la prueba 6 y segura la 5.

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/car.test.mjs`
Expected: PASS (6 pruebas)

- [ ] **Step 5: Commit**

```bash
git add carros/js/car.js tests/car.test.mjs
git commit -m "carros: fisica arcade con derrape y nitro"
```

---

### Tarea 3: Controles táctiles

**Files:**
- Create: `carros/js/input.js`
- Modify: `carros/js/main.js`, `carros/index.html`
- Test: `tests/input.test.mjs`, `tests/e2e/touch.mjs`

**Interfaces:**
- Consumes: `stepCar` y el `input` de la Tarea 2.
- Produces: `createInput(element) -> {read() -> {steer, throttle, brake, handbrake, useItem}, attach(), detach()}`

- [ ] **Step 1: Escribe las pruebas que fallan**

```js
// input.test.mjs, con eventos de toque falsos
test('cada dedo manda solo en su control', ...)
  // dedo 1 en el gas + dedo 2 en el volante → throttle 1 y steer != 0 a la vez
test('touchcancel suelta el control', ...)
  // gas pulsado y llega touchcancel de ese identificador → throttle 0   [Review Focus 2]
test('soltar el dedo fuera del botón también suelta', ...)
  // touchend lejos del botón pero con el mismo identificador → throttle 0  [Review Focus 2]
test('el volante da -1 a la izquierda del todo y 1 a la derecha del todo', ...)
```

- [ ] **Step 2: Córrelas y comprueba que fallan**

Run: `node --test tests/input.test.mjs`
Expected: FAIL

- [ ] **Step 3: Escribe `input.js`**

Un mapa de identificador de dedo → control, para que nunca se mezclen. El volante es una banda a la izquierda, no un joystick: el valor sale de dónde está el dedo respecto a donde lo posó, topado a ±1. Gas y freno a la derecha. Botón de objeto arriba a la derecha. Teclado (flechas, espacio) para poder probar en el ordenador.

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/input.test.mjs`
Expected: PASS (4 pruebas)

- [ ] **Step 5: Engánchalo al juego y pruébalo en el iPhone emulado**

`main.js` pasa `input.read()` a `stepCar` cada frame. `tests/e2e/touch.mjs`: toca el gas 1 s y comprueba que `window.__game.car.speed > 5`; arrastra por la banda del volante y comprueba que `heading` cambia; guarda captura.

Run: `node tests/e2e/touch.mjs`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add carros/js/input.js carros/js/main.js carros/index.html tests/input.test.mjs tests/e2e/touch.mjs
git commit -m "carros: controles tactiles, un dedo por control"
```

---

### Tarea 4: El coche en 3D, por piezas

**Files:**
- Create: `carros/js/carmesh.js`
- Modify: `carros/js/main.js`
- Test: `tests/e2e/car-look.mjs`

**Interfaces:**
- Consumes: el estado de `car.js`.
- Produces: `buildCar(THREE, look) -> THREE.Group` con `look = {paint, wheels, spoiler, decal}`; `applyLook(group, look) -> void`; `CARS = {<id>: {name, spec, look}}` con dos coches.

- [ ] **Step 1: Escribe `carmesh.js`**

El coche se monta con piezas: carrocería baja y corta (perfil estirado), capó, techo, cuatro ruedas gordas, llantas intercambiables y alerón opcional. Proporciones exageradas: ancho respecto al largo mayor que en un coche real, ruedas grandes. La carrocería lleva sus coordenadas de textura puestas desde ya, aunque el vinilo de salida sea liso, porque añadirlas después obliga a rehacerla.
`applyLook` cambia pintura (color del material), llantas (geometría), alerón (añadir o quitar) y vinilo (textura) sin reconstruir el coche.

- [ ] **Step 2: Mete el coche en la escena y mírala**

`main.js` crea el coche del jugador con `buildCar` y lo coloca en el estado de `car.js` cada frame (posición y orientación, más inclinación al derrapar).

- [ ] **Step 3: Haz la prueba visual y córrela**

`tests/e2e/car-look.mjs`: tres capturas del mismo coche con tres pinturas, dos juegos de llantas y con y sin alerón, a 2 píxeles por punto, desde la cámara de carrera.

Run: `node tests/e2e/car-look.mjs`
Expected: PASS, deja `tmp/car-*.png`

- [ ] **Step 4: Enséñale las capturas al dueño antes de seguir**

El diseño asume el riesgo de que un coche hecho con código no se lea como un deportivo. Este es el punto de comprobarlo: si no cuela, se decide aquí y no después de hacer los dos coches.

- [ ] **Step 5: Commit**

```bash
git add carros/js/carmesh.js carros/js/main.js tests/e2e/car-look.mjs
git commit -m "carros: coche 3D por piezas, con pintura, llantas, aleron y vinilo"
```

---

### Tarea 5: El circuito y la cámara

**Files:**
- Create: `carros/js/track.js`, `carros/js/trackmesh.js`, `carros/js/camera.js`
- Modify: `carros/js/main.js`
- Test: `tests/track.test.mjs`, `tests/e2e/track-look.mjs`

**Interfaces:**
- Consumes: nada de otras tareas.
- Produces:
  - `BAHIA_NEON = {name, points:[{x,z,w}], laps:3, sectors:[i...], itemSpots:[{x,z}], shortcuts:[{from,to,w}]}`
  - `nearest(track, x, z) -> {index, t, along, lateral}`
  - `onTrack(track, x, z) -> boolean`
  - `wallPush(track, x, z) -> {x, z, hit}` (devuelve la posición corregida si se sale)
  - `buildTrack(THREE, track, effects) -> THREE.Group`
  - `chaseCamera(THREE) -> {update(camera, carState, dt)}`

- [ ] **Step 1: Escribe las pruebas que fallan**

```js
test('en el centro de la pista el desvío es casi cero', ...)
test('fuera de la pista el desvío pasa de la anchura', ...)
test('el avance crece al recorrer la pista hacia delante', ...)
test('los muros devuelven al coche a la pista y avisan del golpe', ...)
  // wallPush de un punto fuera → hit true y el punto queda dentro
test('la pista cierra: el último punto empalma con el primero', ...)
test('el atajo es más corto que el camino largo y se puede pasar', ...)
  // onTrack cierto a lo largo del atajo, y su longitud menor que la del tramo que salta
```

- [ ] **Step 2: Córrelas y comprueba que fallan**

Run: `node --test tests/track.test.mjs`
Expected: FAIL

- [ ] **Step 3: Escribe `track.js`**

El trazado es una lista de puntos con anchura, cerrada. Un circuito urbano de noche con rectas, dos horquillas, una curva rápida, un túnel y una rampa; dos atajos (un callejón estrecho y una rampa por un aparcamiento) y entre seis y diez sitios de cajas. Los sectores son los índices que hay que pisar en orden para que una vuelta cuente.

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/track.test.mjs`
Expected: PASS (6 pruebas)

- [ ] **Step 5: Escribe `trackmesh.js` y `camera.js`, y engánchalos**

La pista en 3D: asfalto con el brillo de mojado pintado en la textura (no reflejo calculado), bordillos, vallas, farolas y carteles de neón como planos con color propio, túnel. Lo que se apaga en modo ligero sale de `effects` (Tarea 1).
La cámara va detrás y por encima, mirando un poco por delante del coche, llegando con retraso y abriéndose con la velocidad: la vista de Mario Kart, no la del parachoques.

- [ ] **Step 6: Prueba visual**

`tests/e2e/track-look.mjs`: capturas desde la salida, en la horquilla y en el túnel, y una vuelta entera a gas fijo comprobando que el coche no se sale (`onTrack` siempre cierto con la corrección de muros puesta).

Run: `node tests/e2e/track-look.mjs`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add carros/js/track.js carros/js/trackmesh.js carros/js/camera.js carros/js/main.js tests/track.test.mjs tests/e2e/track-look.mjs
git commit -m "carros: circuito Bahia Neon, muros y camara de persecucion"
```

---

### Tarea 6: La carrera y el marcador

**Files:**
- Create: `carros/js/race.js`, `carros/js/hud.js`
- Modify: `carros/js/main.js`
- Test: `tests/race.test.mjs`, `tests/e2e/race.mjs`

**Interfaces:**
- Consumes: `nearest`, `onTrack` (Tarea 5), estado de `car.js`.
- Produces:
  - `createRace(track, racers) -> race` con `{time, state:'cuenta'|'corriendo'|'final', racers:[{id, laps, sector, along, lapTimes}]}`
  - `updateRace(race, track, dt) -> events[]` (`{type:'vuelta'|'final'|'puesto', id, ...}`)
  - `standings(race) -> [{id, position, laps, along}]`
  - `drawHud(ctx, race, carState, item)`

- [ ] **Step 1: Escribe las pruebas que fallan**

```js
test('va primero el que más distancia lleva', ...)
test('la vuelta solo cuenta si se han pisado todos los sectores', ...)
  // cruzar la meta sin pasar por el sector 2 no suma vuelta
test('cruzar la meta hacia atrás no suma vuelta', ...)
test('a las tres vueltas la carrera termina y guarda la vuelta rápida', ...)
test('la cuenta atrás dura tres segundos y hasta entonces nadie avanza', ...)
```

- [ ] **Step 2: Córrelas y comprueba que fallan**

Run: `node --test tests/race.test.mjs`
Expected: FAIL

- [ ] **Step 3: Escribe `race.js`**

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/race.test.mjs`
Expected: PASS (5 pruebas)

- [ ] **Step 5: Escribe `hud.js` sobre un lienzo 2D encima del 3D**

Vuelta, puesto, tiempo, barra de nitro y hueco del objeto, con letras grandes: se lee en un móvil en marcha y cuesta poco de dibujar.

- [ ] **Step 6: Prueba de navegador de una carrera entera**

`tests/e2e/race.mjs`: con el gas pegado, tres vueltas; comprueba que `window.__game.race.state` acaba en `'final'` y que el tiempo de vuelta aparece; captura del marcador.

Run: `node tests/e2e/race.mjs`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add carros/js/race.js carros/js/hud.js carros/js/main.js tests/race.test.mjs tests/e2e/race.mjs
git commit -m "carros: vueltas, puestos, cuenta atras y marcador"
```

---

### Tarea 7: Los rivales

**Files:**
- Create: `carros/js/ai.js`
- Modify: `carros/js/main.js`
- Test: `tests/ai.test.mjs`

**Interfaces:**
- Consumes: `car.js`, `track.js`, `race.js`.
- Produces: `createDriver(track, level) -> driver`; `driveAI(driver, carState, track, race, dt) -> input` (el mismo `input` que consume `stepCar`).

- [ ] **Step 1: Escribe las pruebas que fallan**

```js
test('el rival da una vuelta entera sin salirse', ...)
  // 2 min simulados: onTrack siempre cierto, laps >= 1
test('un nivel más alto da vueltas más rápidas', ...)
test('la goma elástica no lo hace más rápido que su tope', ...)
  // muy por detrás: speed <= maxSpeed * 1.08
test('dos rivales del mismo nivel no van clavados', ...)
  // sus tiempos de vuelta se diferencian
test('cuando el jugador mejora, el rival sube menos que él', ...)
  // con el jugador al máximo de mejoras, el tope del rival sube menos que el del jugador
```

- [ ] **Step 2: Córrelas y comprueba que fallan**

Run: `node --test tests/ai.test.mjs`
Expected: FAIL

- [ ] **Step 3: Escribe `ai.js`**

Persigue un punto de la línea ideal unos metros por delante, frena si la curva que viene es cerrada, y lleva un desvío propio para que cada rival trace distinto. La goma elástica toca el tope de velocidad como mucho un 8 % arriba o abajo según la distancia al jugador, y sube con el nivel de mejoras del jugador pero menos que él, como dice el diseño.

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/ai.test.mjs`
Expected: PASS (5 pruebas)

- [ ] **Step 5: Mete cinco rivales en la carrera y mira una vuelta**

- [ ] **Step 6: Commit**

```bash
git add carros/js/ai.js carros/js/main.js tests/ai.test.mjs
git commit -m "carros: cinco rivales con linea ideal y goma elastica"
```

---

### Tarea 8: Los objetos

**Files:**
- Create: `carros/js/items.js`
- Modify: `carros/js/main.js`, `carros/js/ai.js`, `carros/js/hud.js`
- Test: `tests/items.test.mjs`, `tests/e2e/items.mjs`

**Interfaces:**
- Consumes: `race.js`, `car.js`, `track.js`.
- Produces:
  - `ITEMS = ['misil','aceite','escudo','turbo','rayo']`
  - `rollItem(position, total, rng) -> string`
  - `useItem(kind, userId, race, cars, track) -> effects[]`
  - `tickEffects(effects, cars, dt) -> void`

- [ ] **Step 1: Escribe las pruebas que fallan**

```js
test('al primero nunca le sale el rayo ni el misil', ...)
  // 2000 tiradas en posición 1: ningún 'rayo' ni 'misil'
test('al último el rayo es lo más probable', ...)
test('con el mismo azar sale el mismo objeto', ...)
  // rng fijo → resultado repetible
test('las probabilidades de cada puesto suman 1', ...)
test('el escudo para el misil y los dos desaparecen', ...)
test('el aceite hace derrapar al que lo pisa y no al que lo soltó', ...)
```

- [ ] **Step 2: Córrelas y comprueba que fallan**

Run: `node --test tests/items.test.mjs`
Expected: FAIL

- [ ] **Step 3: Escribe `items.js`**

Tabla de probabilidades por puesto, de la que salen las dos primeras pruebas. El misil persigue al de delante siguiendo el avance en la pista, no en línea recta. El rayo encoge y ralentiza a todos los que van por delante del que lo usa.

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/items.test.mjs`
Expected: PASS (6 pruebas)

- [ ] **Step 5: Pon las cajas en la pista, el objeto en el marcador y que los rivales los usen**

Las cajas van en los `itemSpots` de la Tarea 5, giran, desaparecen al cogerlas y vuelven a los pocos segundos.

- [ ] **Step 6: Prueba de navegador**

`tests/e2e/items.mjs`: conduce hasta una caja, comprueba que `window.__game.item` deja de estar vacío, úsalo y comprueba que aparece un efecto.

Run: `node tests/e2e/items.mjs`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add carros/js/items.js carros/js/main.js carros/js/ai.js carros/js/hud.js tests/items.test.mjs tests/e2e/items.mjs
git commit -m "carros: cajas y cinco objetos, con reparto por puesto"
```

---

### Tarea 9: Taller, monedas y guardado

**Files:**
- Create: `carros/js/garage.js`, `carros/js/save.js`
- Modify: `carros/js/main.js`, `carros/js/carmesh.js`
- Test: `tests/garage.test.mjs`, `tests/save.test.mjs`, `tests/e2e/garage.mjs`

**Interfaces:**
- Consumes: `CARS` (Tarea 4), `DEFAULT_SPEC` (Tarea 2), el resultado de `race.js`.
- Produces:
  - `SAVE_VERSION = 1`; `emptyProfile() -> profile`; `loadProfile(storage) -> profile`; `saveProfile(storage, profile) -> void`
  - `CATALOG = {engine:[precios], grip:[], nitro:[], cars:{}, tracks:{}, paints:[], wheels:[], decals:[]}`
  - `coinsFor(position, bestLap, race) -> number`
  - `buy(profile, kind, id) -> {profile, ok, reason}`
  - `carSpec(baseSpec, upgrades) -> spec`

- [ ] **Step 1: Escribe las pruebas que fallan**

```js
// save.test.mjs
test('un guardado de otra versión se tira y se empieza de cero', ...)   [Review Focus 4]
test('un guardado roto no revienta el juego', ...)                      // JSON inválido  [Review Focus 4]
test('lo guardado se vuelve a leer igual', ...)
// garage.test.mjs
test('ganar da más monedas que llegar el último', ...)
test('comprar sin monedas falla y no toca el perfil', ...)
test('el segundo coche se puede comprar a la cuarta carrera ganada y no a la tercera', ...)
test('subir el motor sube la velocidad punta del coche', ...)
test('no se puede comprar dos veces la misma mejora', ...)
```

- [ ] **Step 2: Córrelas y comprueba que fallan**

Run: `node --test tests/save.test.mjs tests/garage.test.mjs`
Expected: FAIL

- [ ] **Step 3: Escribe `save.js` y `garage.js`**

Los precios salen de la prueba del primer desbloqueo: cuatro carreras ganadas tienen que bastar, tres no. `carSpec` suma las mejoras al `spec` base del coche sin tocar el original.

- [ ] **Step 4: Corre las pruebas y comprueba que pasan**

Run: `node --test tests/save.test.mjs tests/garage.test.mjs`
Expected: PASS (8 pruebas)

- [ ] **Step 5: Pantalla de taller y guardado en cada salida**

Menú entre carreras: coche en el centro girando, pestañas de pintura, llantas, vinilos, alerón y mejoras, monedas arriba. `main.js` guarda en `visibilitychange` y `pagehide`.
**La primera visita no ve este menú:** con el perfil recién creado se entra directo a la parrilla, que es el objetivo 1 del diseño ("entrar y estar corriendo en segundos"). El taller aparece al terminar esa primera carrera, cuando ya hay monedas.

- [ ] **Step 6: Prueba de navegador**

`tests/e2e/garage.mjs`: con el almacenamiento vacío, comprueba que la página entra en la cuenta atrás sin pasar por ningún menú; compra una pintura, recarga la página y comprueba que sigue puesta; simula `visibilitychange` a mitad y comprueba que no se pierden monedas.

Run: `node tests/e2e/garage.mjs`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add carros/js/garage.js carros/js/save.js carros/js/main.js carros/js/carmesh.js tests/garage.test.mjs tests/save.test.mjs tests/e2e/garage.mjs
git commit -m "carros: taller, monedas y progreso guardado"
```

---

### Tarea 10: Sonido

**Files:**
- Create: `carros/js/audio.js`
- Modify: `carros/js/main.js`
- Test: `tests/e2e/audio.mjs`

**Interfaces:**
- Consumes: estado de `car.js` y eventos de `race.js` e `items.js`.
- Produces: `createAudio() -> {unlock(), engine(rpm, load), play(name), setMuted(bool), ready}`

- [ ] **Step 1: Escribe `audio.js`**

Nada de archivos de sonido: el motor es un par de osciladores cuya frecuencia sigue la velocidad, y los golpes, el turbo, las cajas y el misil son ruido con envolvente. `unlock()` crea el `AudioContext` en el primer toque y pide `navigator.audioSession = 'playback'`. Antes de eso el juego funciona entero y mudo.

- [ ] **Step 2: Prueba de navegador**

`tests/e2e/audio.mjs`: carga la página sin tocar nada y comprueba que `window.__game.audio.ready === false` y que no hay errores; toca, y comprueba que pasa a `true`; fuerza un fallo al crear el contexto y comprueba que el juego sigue jugándose (Review Focus 5).

Run: `node tests/e2e/audio.mjs`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add carros/js/audio.js carros/js/main.js tests/e2e/audio.mjs
git commit -m "carros: sonido generado, enganchado al primer toque"
```

---

### Tarea 11: Afinado para el iPhone y publicación

**Files:**
- Modify: `carros/index.html`, `carros/js/perf.js`, `carros/js/main.js`
- Create: `tests/e2e/budget.mjs`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: la carpeta `carros/` lista para servir.

- [ ] **Step 1: Mide el peso y los fps**

`tests/e2e/budget.mjs`: suma los bytes comprimidos de todo lo que pide la página en la primera visita y falla si pasa de 3 MB; corre una carrera entera con seis coches en un iPhone emulado y falla si los fps medios caen por debajo de 30.

Run: `node tests/e2e/budget.mjs`
Expected: PASS

- [ ] **Step 2: Arregla lo que la medida saque**

Primero resolución de dibujado, después sombras, después densidad de farolas y carteles, en ese orden.

- [ ] **Step 3: Corre todo**

Run: `node --test tests/ && for f in tests/e2e/*.mjs; do node "$f"; done`
Expected: todo PASS

- [ ] **Step 4: Commit y publica en el sitio**

```bash
git add carros tests
git commit -m "carros: afinado para iPhone y listo para publicar"
git push origin HEAD:main
```

La dirección queda en `https://papi-vaca.github.io/carros/`. La portada del sitio no se toca.

- [ ] **Step 5: Publica el artifact**

Mismo contenido, varios archivos, como Memoria Muerta. Avisa al dueño antes, y dale las dos direcciones: la del sitio, que es la oficial y donde se guarda su progreso, y la del artifact, para enseñarlo.
