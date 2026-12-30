# Juego de carros — diseño

Fecha: 2026-12-30
Autor: Claude, a partir de la conversación con PAPI-VACA
Estado: pendiente de aprobación

## Qué es y por qué

Un juego de carreras para jugar en el móvil, abierto desde un enlace, sin
instalar nada y sin cuentas. La mezcla que pidió el dueño del proyecto:
**la cámara, el ritmo y la pelea de Mario Kart, con coches deportivos de calle
tipo Need for Speed en versión pequeñita, y que se puedan tunear.**

Por qué ahora: el otro juego del dueño (Memoria Muerta, hecho en Godot) solo
se puede tocar desde su propio ordenador, porque el proyecto vive allí. Este
se hace en web, así que cualquier sesión puede construirlo, probarlo y
publicarlo, y él lo abre en el móvil al instante.

Cómo se ve el éxito, en sus términos: que lo abra en el móvil, entienda los
controles sin que nadie se los explique, y le apetezca echar otra carrera para
ganar monedas y seguir tuneando el coche.

## Objetivos

1. **Entrar y estar corriendo en segundos.** Sin menús largos, sin registro,
   sin internet más allá de abrir la página.
2. **Carrera estilo Mario Kart.** Tres vueltas, seis coches, cámara detrás y
   un poco por encima, derrape que carga el nitro, atajos en la pista.
3. **Objetos.** Cajas repartidas por el circuito que dan un objeto; al que va
   último le tocan los mejores, al primero las migajas. Esto es lo que impide
   que la carrera se decida en la primera curva.
4. **Rivales controlados por el juego.** Cinco. Nada de multijugador.
5. **Taller.** Con las monedas de cada carrera: pintura, llantas, vinilos y
   alerón (estética), y motor, agarre y nitro (se notan al conducir).
6. **El progreso se guarda en el propio móvil.** Monedas, coches
   desbloqueados, mejoras y mejores tiempos.
7. **Que vaya suave.** Fluido en un móvil razonable, y con un modo ligero
   automático para los de gama baja, como ya se hizo en Memoria Muerta.
8. **Siempre en horizontal**, con los controles bajo los pulgares.

## No objetivos

- Multijugador de cualquier clase: ni por internet ni pantalla partida.
- Cuentas, inicio de sesión, rankings en línea.
- Mundo abierto o conducción libre: esto son carreras en circuito.
- Tráfico civil y policía. Son del repertorio de Need for Speed y pueden
  venir después, pero no entran en esta primera versión.
- Marcas, nombres y logos reales de coches. Los coches están *inspirados* en
  deportivos conocidos y llevan nombre propio inventado.
- Daños, chatarra o reparaciones. Chocar frena y cuesta puestos, nada más.

## Anti objetivos (esto sería un fracaso aunque todo funcione)

- Que la carrera se decida en la primera curva y las dos vueltas siguientes
  sobren.
- Que el móvil se caliente, vaya a tirones o se quede sin batería enseguida.
- Que haga falta leer un tutorial para saber conducir.
- Que el taller sea pintura y nada más: las mejoras tienen que notarse al
  volante.
- Que los rivales vayan en fila india sin pelear, o que sea imposible
  ganarles.
- Que la descarga sea tan pesada que con datos móviles no se abra.

## Restricciones

- **Se abre desde un enlace en el móvil.** Se publica en el repo del propio
  dueño, `PAPI-VACA/papi-vaca.github.io`, en una carpeta nueva `carros/`, que
  queda servida en `https://papi-vaca.github.io/carros/`. También se publica
  como artifact de Claude, como se hizo con Memoria Muerta.
- **Sin marcas registradas**: ni nombres, ni logos, ni siluetas calcadas.
- **Sin depender de terceros en tiempo de ejecución.** La librería 3D se sirve
  desde el propio repo, no desde un CDN ajeno: así funciona también dentro del
  artifact y no se rompe si alguien cambia algo fuera.
- **Peso de descarga:** objetivo por debajo de 3 MB. Si pasa de ahí, se parte
  en trozos con el mismo sistema de `manifest.json` que ya usa Memoria Muerta.
- **Quién prueba qué:** el constructor prueba en la nube con Chromium (ya
  instalado, con Playwright) y adjunta capturas; conducir de verdad en un
  móvil lo prueba el dueño, porque el tacto no se juzga por capturas.

## Caminos considerados

1. **3D de verdad, cámara detrás del coche (elegido).** Es lo que pidió el
   dueño al decir "visión tipo Mario Kart". Ves la curva entera y a los
   rivales, caben atajos reales, rampas y callejones, y los coches se pueden
   tunear de forma visible. Precio: es el más trabajo de los tres y hay que
   vigilar que no se atasque en móviles viejos.
2. **Visto desde arriba, en 2D.** Más rápido de construir y fluido en
   cualquier teléfono, y para pelear con objetos es lo más claro. Descartado:
   no se parece a lo que pidió, se parece a Micro Machines, y los coches
   pequeños y tuneados casi no se verían.
3. **Carretera "falsa 3D" tipo recreativa antigua.** Sensación de velocidad
   enorme por muy poco esfuerzo. Descartado: la pista queda en un pasillo, sin
   atajos ni callejones, y los objetos pierden la gracia.
4. **Hacerlo en Godot, como Memoria Muerta.** Descartado: el flujo de Godot
   depende del ordenador del dueño, que es justo lo que ha bloqueado al otro
   juego, y cada versión pesa decenas de MB que hay que partir en trozos.

El dueño eligió el camino 1.

## Cómo se construye (decisiones ya tomadas)

- **Web, con three.js** para el 3D, servido desde el propio repo. Un solo
  juego en `carros/`, sin framework ni paso de compilación: archivos que el
  navegador abre tal cual.
- **Física arcade escrita a mano**, no un motor de física. El coche es un
  punto con velocidad y orientación; derrapar es dejar que la rueda resbale de
  lado. Es lo que hace que se sienta a Mario Kart y no a un simulador.
- **El derrape carga el nitro**, como en Mario Kart: cuanto más aguantas el
  derrape, más turbo sueltas al salir.
- **Objetos**: cinco. Misil que persigue al de delante, mancha de aceite que
  sueltas atrás, escudo, turbo, y uno fuerte reservado a los últimos puestos.
  El reparto depende del puesto en carrera.
- **Rivales**: siguen una línea ideal marcada en el circuito, con algo de
  ruido para que no vayan clavados, y una goma elástica suave para que la
  carrera siga viva. Usan objetos.
- **Guardado** en el propio navegador del móvil.
- **Tres circuitos**, de los cuales **uno** entra en la primera versión
  jugable; los otros dos se abren ganando.
- **Cuatro coches**, uno disponible de salida y tres desbloqueables, cada uno
  con su carácter: uno rápido y torpe, uno pegado al suelo y lento, etc.
- **Controles táctiles**: volante a la izquierda, gas y freno a la derecha,
  botón de objeto. Es el punto donde más falló Memoria Muerta ("táctil
  arreglado" aparece en su historial), así que se construye y se prueba
  primero, antes que nada más.
- **Se construye por partes jugables**: primero un coche que se conduce en una
  pista vacía y se siente bien; luego rivales y vueltas; luego objetos; luego
  el taller; luego los circuitos que faltan. Cada parte se prueba antes de
  seguir.

## Lo que queda a criterio de quien lo construya

- El trazado exacto del primer circuito, dónde van los atajos y las cajas.
- Los números: velocidades, aceleración, agarre, cuánto dura el nitro, cuánto
  corrige la goma elástica. Se ajustan probando.
- Los nombres de los coches, de los circuitos y del propio juego.
- La estética concreta del marcador: tipos de letra, colores, dónde va cada
  cosa.
- Cómo se dibuja el modo ligero: qué se apaga primero cuando el móvil no da
  más.
- Qué suena y cómo se generan los sonidos.

## Decisiones tomadas tras la revisión del diseño

Son decisiones de quien construye, no cosas que el dueño haya pedido. Están
aquí para que pueda corregirlas.

- **Aparato objetivo y fluidez.** El dueño juega en **iPhone con Safari**, el
  mismo donde prueba Memoria Muerta (un juego 3D pesado, así que el teléfono da
  de sí). No dijo el modelo: se apunta a iPhone de gama media y el juego se
  ajusta solo. Objetivo 60 fps, con la resolución de dibujado bajando sola si no
  se llega, y suelo en 30. El modo ligero **no** se decide mirando los datos del
  aparato, porque iOS no los da: se miden los fps reales en marcha y se baja lo
  que haga falta, primero la resolución y después los efectos.

### Lo que impone el iPhone

- **Nunca dibujar a la resolución real de la pantalla.** En iPhone hay 3
  píxeles por punto; dibujar a 3x es la causa habitual de que estos juegos vayan
  a tirones. Se dibuja a 1x, como mucho 1,5x, y solo se sube si sobra potencia.
  Es la primera cosa que se vigila al probar.
- **El audio de Safari hay que desbloquearlo con el primer toque del jugador**,
  y hace falta `navigator.audioSession = 'playback'` para que suene con el
  teléfono en silencio. Las dos cosas ya están resueltas así en Memoria Muerta y
  se copian de ahí.
- **Safari descarga la pestaña al cambiar de aplicación.** El progreso se
  guarda en cada cambio de app o de pestaña, no al terminar la carrera, o se
  pierden las monedas.
- **No se bloquea la orientación**, porque en iPhone no se puede: si el
  teléfono está en vertical se gira la página entera por software.
- **Sombras baratas:** una sola luz, y el brillo del asfalto mojado pintado en
  la textura del suelo en vez de calculado. Las sombras y los reflejos de verdad
  son lo que más castiga a un iPhone.
- **Nada de hilos ni memoria compartida** (`SharedArrayBuffer`): no hacen falta
  y en el artifact no están garantizados.
- **Alcance de la primera entrega.** Un circuito, dos coches (uno de salida y
  uno desbloqueable), los cinco objetos y el taller entero. Los otros dos
  circuitos y los otros dos coches van en una segunda entrega. Razón: el taller
  y el desbloqueo necesitan algo que comprar desde el primer día, pero trazar
  tres circuitos y afinar la línea de la IA en los tres multiplica el trabajo y
  el peso.
- **De qué están hechos los coches.** Geometría generada por código, sin
  archivos de modelo 3D: la carrocería sale de estirar un perfil, las ruedas
  van aparte. Pesa casi nada, no se parece a ninguna marca y permite cambiar
  piezas al vuelo. El tuneo visual llega a: pintura (color del material),
  llantas (geometría intercambiable), alerón (pieza que se añade) y vinilos
  (textura pegada sobre los laterales, con las coordenadas previstas desde el
  primer coche, porque añadirlas después obliga a rehacerlo). Riesgo asumido:
  que un coche hecho con código se lea de verdad como un deportivo pequeñito.
  Se comprueba con el primer coche, antes de hacer los otros.
- **El artifact se publica con varios archivos**, misma estructura que
  `carros/`, igual que Memoria Muerta. Aviso: el progreso guardado no viaja
  entre `papi-vaca.github.io` y el artifact, son sitios distintos para el
  navegador. El oficial es `papi-vaca.github.io/carros/`; el artifact sirve
  para enseñarlo.
- **Móvil en vertical.** No se le pide a nadie que gire el teléfono: si está
  en vertical se gira la página entera por software, el mismo truco que ya usa
  Memoria Muerta. Nada de forzar pantalla completa ni de bloquear la
  orientación, que en iPhone no funciona.
- **Dificultad frente a las mejoras.** Los rivales suben algo cuando tú subes
  de mejoras, pero menos que tú: así mejorar se nota y ganar sigue costando.
  Sin menú de dificultad.
- **Peso.** 3 MB es de lo que se descarga en la primera visita, ya comprimido,
  contando la librería 3D. El contenido bloqueado no cuenta: se baja al
  desbloquearlo. El sonido se genera, no se graba.
- **Economía.** El primer desbloqueo cae alrededor de la cuarta carrera. Los
  números exactos se ajustan probando.
- **Publicación.** Se empuja directo a `main`, como todo el historial del
  repo, y se avisa al dueño antes de la primera publicación. La portada del
  sitio (hoy Sky Stack) no se toca: se entra por la dirección directa.

## Cambios pedidos por el dueño durante la construcción

- **El escenario es Bonao** (provincia Monseñor Nouel), con sus calles reales
  tomadas de OpenStreetMap (con su crédito en pantalla). Sustituye al circuito
  inventado. Se corre de atardecer y no de noche (decisión de quien construye:
  de noche la ciudad no se reconoce). Los edificios son genéricos: solo las
  calles y la posición de los sitios del centro son reales.
- **Coches realistas**, del tamaño de juguete tipo Hot Wheels, tomando como
  referencia un GT coupé verde de juguete. Sin marcas ni logos.
- **Es una app**: web que se instala en la pantalla de inicio del iPhone y abre
  sin conexión. No se publica en la App Store.
