# Bonao de noche: garaje, copas y batallas — diseño

Fecha: 2026-12-30 · Aprobado por el dueño sobre una muestra ("Hazlo todo en orden").

## Lo que pidió
"Así quisiera el menú y las modificaciones de los carros" (Need for Speed Underground 2) "pero en flow de Mario Kart:
los carros pequeños, las batallas, las risas, la adrenalina… más interactivo, más largo, entretenido".

## Fases, cada una jugable y probada en su iPhone
1. **Manejo y adrenalina**: gas automático (se puede quitar en ajustes), botones grandes de izquierda y derecha, ayuda de dirección,
   derrape de 3 niveles que llena el nitro, nitro a voluntad, salida turbo, rebufo, avisos de puntos (+100 al pasar, −50 al chocar).
2. **Noche, garaje y menú**: calle nocturna mojada con neón, garaje con luces y piso que refleja, menú de carrusel sobre el carro.
   Atardecer y noche se alternan según la prueba.
3. **Taller a fondo**: pintura por zonas y acabado, vinilos por capas con color, rines, alerones, parachoques y faldones, capó, neón (también
   al ritmo), luces, cristales, humo de color, placa con tu nombre, hidráulica; piezas de rendimiento con tres paquetes.
   Cámara que va a la pieza, vista previa antes de comprar y nota visual de 0 a 10. Dos carros nuevos.
4. **Objetos y copas**: dos objetos en reserva, humor de aquí (cáscara de plátano, funda de agua, bocina de guagua, bache, motoconcho
   que te remolca), copas de 4 carreras con puntos, tabla animada, trofeo, repetición corta y burlas de los rivales.
5. **Modo carrera**: 5 barrios con 5-6 pruebas y un jefe cada uno (unas 2-3 horas), mensajes de los rivales, portada de revista, pruebas
   distintas (circuito, sentido contrario, derrape por puntos, eliminación, duelo) y batalla de globos en el parque.
   Música propia generada por el juego.

## Límites
Los de siempre (< 3 MB, ≤ 260 llamadas, ≤ 250.000 triángulos, suelo 30 fps, nada en main sin permiso). Nada copiado: ni nombres,
marcas, logos, música, iconos ni objetos de otros juegos. Las cajas con "?" actuales se cambian por unas propias.

## Referencia
Investigación con enlaces: video del [menú](https://www.youtube.com/watch?v=Wy711AoUkfk), [personalización](https://www.youtube.com/watch?v=WV-W_Yc_-o4),
[puntos y derrape](https://www.youtube.com/watch?v=3gmwPtepFl4). Rasgos a traducir: carrusel de iconos, elegido con marco que late, selector
vertical de la pieza, nota con decimales, cámara a la pieza, avisos inmediatos de puntos, remontada para el que va atrás.

## Cómo quedó
- Las cinco fases están hechas y se juegan de principio a fin en las pruebas (`tests/e2e/facil.mjs`, `modos.mjs`, `garage.mjs`, `menu.mjs`).
- Descarga 2,2 MB; peor punto 194 llamadas y 248.000 triángulos. En el iPhone del dueño: 60 fps (mínimo 58,9) con calidad x1,5 durante dos carreras y una batalla.
- El guardado pasa a la versión 2 y convierte el de la versión publicada sin perder monedas, carros ni piezas.
- Quedó fuera la repetición corta tras cada carrera. La hidráulica brinca en el taller, no en carrera.
- Sin comprobar por una persona: cómo suena la música, la dificultad de los jefes y las 2-3 horas estimadas.
