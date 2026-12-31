# Pistas largas (formato de carreras callejeras)

**Por qué:** el dueño dijo que el mapa era chico y pidió pistas largas, como las de los juegos de carreras callejeras.

- Primero fueron cinco de 5 a 8 km; pidió más largas y con más autopista. Ahora son siete, por calles reales de OpenStreetMap: Las Hortensias (10,6 km), Vuelta a La Libertad (9), Circuito Autopista (15,2), La Vuelta Grande (23,3), De Punta a Punta (12), Autopista al Pueblo (12,7) y La Duarte Entera (18,7). Las tres últimas van de un punto a otro. Se corren a una vuelta y también al revés. La del centro (1,9 km) queda como corta y para la batalla.
- `tools/pistas.py CARPETA > tmp/pistas.json` traza el camino; `node tools/pistas.mjs` reparte casas y guarda `carros/pistas/*.js` y el índice `carros/js/pistas.js`.
- Cada pista se baja al elegirla (unos 100 KB). La ciudad se levanta por zonas de 120 m delante de la cámara y se suelta detrás (`city.js`, `recortar`).
- `nearest` usa casillas de 40 m con candidatos exactos; el resultado es el mismo que mirar todos los tramos.
- En las pistas largas los rivales miran tu motor (`rivalSpec(..., tuyo)`), porque en las rectas manda la velocidad punta.
- Límites por punto: 260 llamadas, 250.000 triángulos (`tests/e2e/pistas.mjs`).
