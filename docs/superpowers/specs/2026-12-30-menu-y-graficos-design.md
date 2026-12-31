# Menú y gráficos — diseño

Fecha: 2026-12-30 · Aprobado por el dueño sobre una muestra ("Menú y gráficos").

## Para qué
Que se sienta un juego terminado: con su portada, su pausa y sus ajustes, y con más vida y más detalle.
Se sigue en web: en su iPhone va a 60 fps con la calidad al máximo, así que lo que falta son detalles, no otro motor.

## Menú
- **Inicio** sobre la escena real (iglesia, plaza y el carro del jugador): Correr, Taller, Récords, Ajustes, monedas y mejor vuelta. Tocar el carro lo cambia.
- **Pausa**: botón arriba en carrera; Seguir, Empezar de nuevo, Sonido, Al menú. También se pausa sola al cambiar de app.
- **Resultados** al terminar: puesto, tiempos, monedas ganadas; Otra carrera, Taller, Menú.
- **Récords**: mejor vuelta, mejor carrera, carreras y victorias. **Ajustes**: sonido, gráficos, volante.
- Estilo de letrero de colmado: bloques de color plano con borde blanco, letra condensada y gruesa.

## Gráficos, en este orden
1. Carros: la calle reflejada en la pintura, sombra con su forma, se oscurecen al pasar por la sombra, luces de freno.
2. Efectos: humo, marcas de goma, fuego de nitro, chispas, líneas de velocidad, cajas con "?".
3. Calle: carros y motores estacionados, gente, puestos de frutas, banderitas.
4. Pista: grietas, parches, alcantarillas, flechas, parrilla pintada.
5. Luz y plantas: resplandor del sol, hojas recortadas en árboles y palmas.

## Límites
Los de siempre: < 3 MB comprimidos, ≤ 260 llamadas y ≤ 250.000 triángulos en el peor punto, suelo 30 fps.
Tras cada grupo se mide; lo que baje la fluidez se aligera o se quita. El modo ligero apaga efectos y gente.
Sin marcas ni caras reconocibles. Nada va a main sin su visto bueno.

## Caminos considerados
- Menú en HTML encima del 3D (elegido): letra nítida, botones de verdad y se prueba fácil. En el lienzo 2D, como el taller: habría que programar cada botón a mano.
- Reflejos calculados con una "calle infinita" en el propio material (elegido): una lectura de textura. Volver a dibujar la ciudad en un cubo por cuadro: hasta seis veces más trabajo para el teléfono.

## Cómo quedó (medido en el PC, falta el iPhone)
- Descarga: 1,69 MB. Peor punto con los seis carros juntos: 187 llamadas y 249.000 triángulos.
- Abrir con el procesador frenado 4 veces: 4,5 s. Los materiales se preparan durante la carga para que no haya tirones al correr.
- De lejos, cada rival va en cinco piezas; a más de 13 m se usa el modelo ligero, y la gente se dibuja hasta unos 90-170 m.
- Pruebas nuevas: `tests/e2e/menu.mjs` y `tests/e2e/efectos.mjs`.
