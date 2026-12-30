# Decisiones tomadas y cosas pendientes

## Decisiones que tomé por ti

- trabajo en una rama dentro del clon, no en un worktree — el tool nativo EnterWorktree solo se usa cuando el usuario pide un worktree expresamente, y nadie más usa este clon — si me equivoco, main queda igual de protegido pero el clon no permite tener main y la rama a la vez.
- `effects` de T1 lleva `{shadows, lamps, neon, particles}`, booleanos salvo `lamps` y `particles` que son un factor 0..1 — `buildTrack` y los efectos de T8 necesitan más de una palanca para el modo ligero — si me equivoco, sobra alguna clave sin usar.
- T5 añade `pointAt(track, along) -> {x, z, w, heading}` — la IA de T7 y el misil de T8 persiguen un punto de la línea ideal y el plan no decía cómo pedirlo — si me equivoco, es una función de más en track.js.
- el catálogo de T9 lleva también `spoilers`, para que las cuatro piezas de `look` se puedan comprar — el diseño nombra el alerón entre lo tuneable — si me equivoco, sobra una pestaña en el taller.
- `level` de T7 es un número 0..1 que `main.js` saca del perfil (mejoras compradas / mejoras totales) — el diseño pide que el rival suba menos que el jugador, y para eso la IA necesita saber por dónde va el jugador — si me equivoco, los rivales no escalan y hay que tocar solo esa cuenta.
- Task 1: `three.module.js` por sí solo no vale, importa `./three.core.js` — el plan solo nombraba un archivo — si me equivoco, sobra un archivo de 1,5 MB en vendor (432 KB comprimidos entre los dos, dentro del presupuesto).
- Task 1: playwright se carga con `createRequire`, no con `import` — está instalado fuera del repo y los módulos ES no miran NODE_PATH — si me equivoco, habría que instalar playwright dentro del repo y engordarlo.
- Task 1: la prueba del giro comprueba el lienzo, no los controles — en la Tarea 1 todavía no hay controles — el resto de Review Focus 3 se comprueba en la Tarea 3; si se olvida allí, el fallo se escapa.
- Task 1: el juego se llama Neón Drift y el circuito Bahía Neón — el plan deja los nombres a quien construye — si no le gusta al dueño, es un cambio de textos.
- Task 2: `DEFAULT_SPEC` lleva además `driftMax`, `maxSlip` y `slipTaper` — el plan nombraba la lista sin los topes que hacen falta — si me equivoco, son tres números de más en el spec.
- Task 2: el morro no puede apartarse de la trayectoria más de 0,8 rad — sin ese tope el coche giraba como una peonza y perdía toda la velocidad en el derrape (lo descubrió la prueba del turbo, que no encontraba carga) — si me equivoco, los derrapes se sienten cortos y hay que subir ese número.
- Task 2: el turbo sale al soltar el freno de mano, no cuando el coche se endereza — es lo que se espera al salir de la curva, y es lo que pide la prueba — si me equivoco, se puede soltar turbo yendo aún cruzado.
- Task 3: hay un botón de derrape (freno de mano) además de volante, gas, freno y objeto — el plan no lo nombraba y sin él no se puede cargar el nitro con los dedos — si me equivoco, sobra un botón en la pantalla.
- Task 3: cuando la página va girada, las coordenadas del dedo se devuelven al sistema del juego (x=clientY, y=innerWidth-clientX) — si no, los botones quedan en otro sitio con el móvil en vertical — comprobado en la prueba, cierra lo que faltaba de Review Focus 3.
- Task 3: las pruebas de navegador sacan las medidas de la propia página, no del nombre del aparato — el iPhone 13 emulado mide 750x342, no 844x390, y los toques caían fuera de la pantalla — si me equivoco, la prueba pasaría tocando donde no hay botón.
- Task 4: el vinilo va en un plano por fuera de los pasos de rueda, no pegado a la chapa — pegado a la chapa quedaba enterrado y no se veía en las capturas — si me equivoco, el vinilo se ve algo despegado de cerca.
- Task 4: nada de sombras dinámicas; el volumen lo dan dos luces de neón de color que recortan el coche por detrás — las sombras son lo que más castiga a un iPhone y el diseño las pone al final de la lista — si me equivoco, el coche se ve plano sobre el asfalto.
- Task 4: los vinilos se dibujan con canvas en el navegador, no son archivos de imagen — mantiene la descarga pequeña y permite recolorearlos — si me equivoco, los dibujos son más pobres que una textura hecha a mano.
- Task 5: la línea central se suaviza con una curva (de 31 puntos a 112) y la suavizada es la que vale para todo — si la pista que se dibuja y la que se rueda no son la misma, el coche se sale donde se ve asfalto — si me equivoco, la vuelta mide algo distinto de lo dibujado a mano (786 m).
- Task 5: los muros no rebotan: devuelven el coche al borde y le dejan el 55 % de la velocidad — un rebote de verdad manda el coche al otro muro y se hace injugable — si me equivoco, rozar sale demasiado barato.
- Task 5: `pointAt` y `shortcutLengths` entran en track.js, como anticipó el pre-flight — la IA, el misil y las pruebas necesitan pedir un punto de la línea ideal.
- Task 5: la prueba del táctil comprueba que el gas siga pulsado, no que el coche siga rápido — con el circuito puesto, girar a tope mete el coche en el muro y la velocidad baja por el golpe, no porque se suelte el gas — si me equivoco, un fallo real del gas podría pasar desapercibido si el coche va rozando.
- Task 6: el primer sector es la propia meta y se da por pisado al salir y tras cada vuelta — con los sectores en fracciones 0/0,25/0,5/0,75, exigir pisar el de la meta antes de cruzarla hacía que ninguna vuelta contara nunca (lo encontraron las pruebas 3 y 4) — si me equivoco, se podría cortar justo el trozo entre la meta y el primer cuarto.
- Task 6: el juego expone `timeScale` y `debugInput` — sin ellos una prueba de tres vueltas tarda minutos de reloj y no hay forma de conducir sin dedos — si me equivoco, son dos palancas que alguien podría tocar desde la consola del navegador.
- Task 6: la zona que se puede tocar es algo mayor que el botón que se dibuja — en un móvil el pulgar no es preciso — si me equivoco, se puede acelerar tocando un pelo fuera del botón.
- Task 7: el jugador sale el último de seis, en parrilla escalonada detrás de la meta — remontar es lo que da gracia a la carrera y a los objetos — si me equivoco, la primera carrera puede frustrar.
- Task 7: `PLAYER_MAX_GAIN = 0.18` vive en ai.js y es el tope de lo que el taller puede subirle la punta al jugador; la IA sube como mucho un 13,6 % — el taller de la Tarea 9 tiene que usar esa misma constante o la promesa de "el rival sube menos que tú" se rompe — si me equivoco, mejorar el motor se nota de más o de menos.
- Task 7: los rivales arrancan a nivel 0,45 con el jugador sin mejoras — es el número que hace que la carrera se pueda ganar sin ser un paseo — si me equivoco, se ajusta con el afinado de la Tarea 11.
- Task 8: el aceite y el misil pegan en el acto, no al frame siguiente — el golpe se encolaba como efecto nuevo y no se aplicaba hasta la vuelta siguiente del bucle (lo encontró la prueba del aceite) — si me equivoco, el golpe se aplica dos veces en el primer instante.
- Task 8: el aceite se suelta 4,5 m por detrás del que lo usa — soltarlo encima es pisárselo uno mismo — si me equivoco, se puede esquivar demasiado fácil.
- Task 8: los rivales esperan entre 1,2 y 3,7 s al azar antes de usar lo que llevan — usarlo al instante hace que nunca se vea venir — si me equivoco, los objetos de la IA se sienten aleatorios.
- Task 8: una caja cogida vuelve a los 5 s — con seis coches, menos tiempo las deja siempre llenas y más las deja vacías — si me equivoco, se ajusta en el afinado.
- Task 9: la pantalla del taller vive en un archivo nuevo, menu.js, que el plan no listaba — dibujarla y detectar los toques dentro de main.js lo dejaba ilegible — si me equivoco, es un archivo más del que acordarse.
- Task 9: la vitrina del taller está apartada del circuito, en (-150,-150) — sobre la parrilla, los muros y los carteles cruzaban la pantalla por detrás de las fichas — si me equivoco, el fondo del taller es más soso.
- Task 9: `carSpec` sube la punta exactamente `PLAYER_MAX_GAIN` (18 %) con el motor al máximo, usando la constante de ai.js — es la promesa de la Tarea 7, y hay una prueba que la ata — si se cambia en un sitio y no en el otro, salta la prueba.
- Task 9: un guardado que no cuadra (versión distinta, JSON roto, monedas que no son número) se tira entero — arrancar con medio perfil es peor que empezar de cero — si me equivoco, un fallo tonto borra el progreso de alguien.
- Task 9: ganar paga 120 monedas y el segundo coche cuesta 450, así que cae a la cuarta victoria, como pide el diseño — si me equivoco, se ajustan los precios sin tocar nada más.
- Task 10: el sonido se enciende con el primer toque, tecla o clic, y si crear el AudioContext falla se sigue jugando mudo sin avisar — es lo que pide Review Focus 5 y lo que hace Safari con el audio — si me equivoco, alguien puede pensar que el juego está roto cuando solo está mudo.
- Task 10: no hay ajuste de volumen todavía, solo `setMuted` — el diseño no lo pedía y la pantalla del taller ya está llena — si me equivoco, hace falta un botón de silencio.
- Task 11: no se recorta nada — la medida da 0,47 MB comprimidos de 3 y 60 fps con seis coches, así que los pasos de "arreglar lo que la medida saque" no tenían nada que arreglar — si me equivoco, un iPhone de verdad dirá otra cosa y se ajusta con lo ya preparado (resolución y después efectos).
- Task 11: los pasos 4 y 5 (publicar en main y publicar el artifact) quedan a la espera del visto bueno del dueño — publicar es un efecto hacia fuera y el propio plan manda avisar antes — si me equivoco, el juego tarda más en estar en su móvil.
- coche inspirado en la foto (GT coupé verde con rayas), sin nombre ni logo — el diseño prohíbe marcas — si me equivoco, el coche se parece menos de lo que quería.
- "app" = web instalable en la pantalla de inicio (manifest + service worker), no App Store — la tienda exige Mac, Xcode y cuenta de pago — si me equivoco, falta empaquetar para la tienda.
- "motor bien hecho" = choques entre coches, sonido con marchas y modo ligero que de verdad apaga cosas — es ambiguo — si me equivoco, hay que preguntar qué falla al jugar.
- resolución mínima 0,8; por debajo se quitan efectos — a 0,5 se veía borroso — si me equivoco, un iPhone flojo va a menos fps.
- atardecer en vez de noche — de noche Bonao no se reconoce — si me equivoco, se vuelve a la noche cambiando luces y cielo.
- el recorrido es un bucle de ~1,8 km por el centro; el Monumento a los Héroes queda fuera — incluirlo doblaba la vuelta — si me equivoco, se alarga el recorrido en tools/bonao.py.
- casas genéricas, solo calles y sitios reales — OSM no trae fachadas — si me equivoco, hacen falta fotos del dueño.
- el volante iba invertido desde la Tarea 2; corregido con prueba — ninguno.
- fluidez medida en render por software (31-32 fps, resolución 0,8); falta medir en el iPhone real.
- Final: una compra sigue siendo de un solo toque; el taller solo ignora toques hasta levantar el dedo y medio segundo — pedir dos toques frena a quien sí quiere comprar — si me equivoco, se gasta alguna moneda sin querer.
- Final: los 11 puntos que el revisor no juzgó (fps, calor y batería reales, sonido en Safari, muesca, tacto del volante, dificultad, exactitud de Bonao, parecido del coche, progreso separado entre Safari y la app, sin pausa al volver, salir el último, palancas de prueba en consola) quedan como están: los seis primeros solo se ven en un iPhone de verdad; el resto es como se diseñó — si me equivoco, sale al probarlo.

## Detalles menores sin arreglar

- el botón DERRAPE comparte pulgar con GAS; derrapar sin gas frena.
- solo se llega al taller al terminar una carrera.
- la mejor vuelta se guarda y no se enseña.
- las pestañas apagadas del taller se leen mal.
- si WebGL falla se queda en "Cargando Bonao…".
- con conexión muy lenta la app espera a la red aunque tenga copia guardada.
