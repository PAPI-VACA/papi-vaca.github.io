# Bonao de verdad — diseño

Fecha: 2026-12-30 · Aprobado por el dueño ("Instala y hazlo todo").
Amplía `2026-12-30-juego-carros-design.md`; lo que no se nombra aquí no cambia.

## Para qué
Que quien es de Bonao reconozca su ciudad al correr. Hoy las calles son reales
pero los edificios son cajas genéricas y la iglesia del parque ni siquiera está.

## Qué se hace
1. **Parque Duarte**: glorieta redonda blanca y azul con cúpula, estatua entre dos astas, letras BONAO, árboles grandes.
2. **Iglesia San Antonio de Padua** (47,105): crema, torre con reloj, cúpulas; la fachada mira a la plaza (oeste).
3. **Plaza de la Cultura** (al oeste de la iglesia): tres edificios a dos aguas con murales y piso de ladrillo.
4. **Palacio Municipal**: dos plantas, blanco con franjas verde menta, rótulo y escudo.
5. **Hospital**: el azul nuevo, en el solar del viejo junto a la pista (licencia; el dueño puede quitarlo).
6. **Oasis Mall**: aproximado, casi no hay fotos.
7. **Calles**: edificios en su contorno real de OpenStreetMap, casas y comercios dominicanos, aceras, postes con cables.
8. **Ambiente**: cordillera con forma natural, sol bajo del suroeste, sombras pintadas.

## No objetivos
Interiores, tráfico, peatones, el recorrido, la física, los coches y el marcador.

## Límites
- Ninguna foto ni video de Instagram o de internet dentro del juego: solo referencia.
- Murales dibujados aquí, no copias de los de Cándido Bidó. Sin marcas en los comercios.
- Descarga < 3 MB comprimida. Sin sombras calculadas en marcha. Suelo 30 fps, objetivo 60.
- Nada tapa la pista ni el atajo. Nada se publica en main sin el visto bueno del dueño.

## Caminos considerados
- **Blender para los lugares y código para las casas (elegido)**: los lugares únicos necesitan detalle y sombra
  horneada; las casas son cientos, y por código salen variadas sin pesar nada en la descarga.
- Todo por código: sin instalar nada, pero los lugares quedan en cajas con adornos.
- Fotos en las fachadas: lo más parecido, pero usa imágenes ajenas y pesa mucho.

## Decisiones de quien construye
- Las letras BONAO se ponen junto a la salida, de cara a los coches; en la realidad están en la otra esquina del parque.
- La pista es más ancha que las calles: los edificios que la pisan se corren hacia atrás, y los que no caben se quitan.
- Entre la salida y la iglesia se deja despejado, con la cancha de colores, para que la iglesia se vea.

## Cómo quedó (medido en el PC, falta el iPhone)
- Descarga de la primera visita: 1,65 MB comprimidos (antes 1,04).
- Peor punto de la vuelta: 241 llamadas de dibujo (antes 277) y 237.000 triángulos (antes 149.000).
- Abrir con el procesador frenado 4 veces: 5,0 s (antes 3,8). Por eso la ciudad viaja ya calculada en `ciudad.js`.
- Lo que está a más de 380 m no se dibuja.

## Cómo se regenera
1. `python tools/bonao.py map.json > carros/js/bonao.js` (calles, lugares y contornos)
2. `node tools/ciudad.mjs` (reparto de casas y plantas)
3. `python tools/edificios.py` (lugares, necesita `bpy`)
