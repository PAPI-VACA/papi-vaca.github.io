# Gráficos realistas y velocidad de verdad

**Por qué:** el dueño pidió algo "bien realista y top" que corra bien, y una velocidad que se sienta como en la vida real. Vio una muestra, comparó motores y escogió seguir en la web y pasarlo a todo el juego.

- **Luz** (`carros/js/luz.js`): cielo y montes calculados en Blender (`texturas/cielo.webp`), sol con sombras, cinco faroles y tus faros de noche, reflejo del piso (la escena vista desde abajo), reflejo de la chapa (una cara del cubo por cuadro) y revelado (resplandor, barrido de velocidad, color AgX).
- **Ciudad** (`kit.js`): 14 casas, 2 palmas y 2 árboles modelados (`tools/kit.py`) que se estiran a cada solar; 13 materiales (`tools/texturas.py`). La gente, en `tools/gente.py`.
- **Carros** (`tools/coche.py NOMBRE`): cuatro diseños propios a tamaño real, con todas las piezas del taller.
- **Capas de three.js:** 0 se ve siempre; 1, solo de frente; 2, solo en reflejos.
- **Física** (`car.js`): 252 km/h de punta, empuje que baja con la velocidad y tope de agarre lateral. `velocidadSegura` (track.js) dice a cuánto llegar a cada curva; la usan los rivales y la ayuda.
- **Calidad sola** (`perf.js`): baja primero la nitidez y luego los reflejos y las sombras.
- **Límites nuevos:** 7 MB de descarga (iba por 3), 620 llamadas y 3,8 M de triángulos sumando las cuatro pasadas.

Sin comprobar: cómo va en el iPhone del dueño.

Aviso de pruebas: al sacar capturas seguidas con el juego corriendo, Chrome en este PC a veces se cierra solo (fallo interno c0000005). Jugando sin capturas, unos 5 minutos seguidos, no pasó.
