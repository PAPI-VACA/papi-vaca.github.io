// Los puntos de estilo: lo que haces bien se celebra en el momento. Módulo
// puro: recibe qué pasó en el cuadro y devuelve los avisos.
export const MONEDAS_POR_PUNTO = 1 / 25;
const DERRAPE = [null, ['¡BIEN!', 50], ['¡QUÉ DERRAPE!', 100], ['¡DERRAPE BRUTAL!', 200]];

export function createScore() {
  let puesto = 0, tiempo = 0, esperaGolpe = 0, esperaRoce = 0, esperaPasar = 0;
  const api = { total: 0, tick, da };

  function da(texto, puntos, tono = 'bueno') {
    api.total = Math.max(0, api.total + puntos);
    return { texto, puntos, tono };
  }

  function tick({ position, speed, corriendo, cerca, golpe, soltado, rebufo, salida, record }, dt) {
    const out = [];
    if (!corriendo) { puesto = position; return out; }
    tiempo += dt; esperaGolpe -= dt; esperaRoce -= dt; esperaPasar -= dt;
    if (salida) out.push(da('¡SALIDA TURBO!', 100));
    if (record) out.push(da('¡VUELTA RÁPIDA!', 150));
    // Los primeros segundos la parrilla se revuelve sola: eso no cuenta.
    if (tiempo > 2.5 && puesto && position < puesto) out.push(da(position === 1 ? '¡VAS PRIMERO!' : '¡LE PASASTE!', 100 * (puesto - position)));
    else if (tiempo > 2.5 && puesto && position > puesto && esperaPasar <= 0) { esperaPasar = 3; out.push(da('¡TE PASARON!', 0, 'malo')); }
    puesto = position;
    if (soltado) out.push(da(...DERRAPE[soltado]));
    if (golpe && tiempo > 2.5 && esperaGolpe <= 0) { esperaGolpe = 1.5; esperaRoce = 1.5; out.push(da('¡CHOQUE!', -50, 'malo')); }
    else if (cerca && speed > 26 && esperaRoce <= 0) { esperaRoce = 3; out.push(da('¡POR UN PELO!', 50)); }
    if (rebufo) out.push(da('¡REBUFO!', 30));
    return out;
  }
  return api;
}
