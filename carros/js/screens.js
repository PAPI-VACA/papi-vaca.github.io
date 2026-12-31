// Las pantallas que van encima del juego: el menú del garaje, el taller, la
// pausa, los resultados y los ajustes. Son HTML de verdad. No saben nada del
// 3D: avisan de lo que se toca con `act` y piden los datos con `data`.
import { icono } from './icons.js';
import { tiempo } from './hud.js';
export { tiempo };

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const boton = (act, texto, clase = '', extra = '') => `<button type="button" data-act="${act}" class="${clase}" ${extra}>${texto}</button>`;
const opciones = (act, actual, lista) => `<div class="grupo" role="group">${lista.map(([v, t]) => boton(act, t, v === actual ? 'on' : 'off', `data-value="${v}" aria-pressed="${v === actual}"`)).join('')}</div>`;
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
const datos = (d) => `<div class="datos"><span>Nota <i>${d.nota.toFixed(2)}</i></span><span><i>${miles(d.monedas)}</i> monedas</span></div>`;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// El recorrido en pequeño, con el norte arriba y un punto en la salida.
function croquis(p) {
  const xs = p.dibujo.map((q) => q[0]), ys = p.dibujo.map((q) => -q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), k = 88 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0);
  const ancho = (Math.max(...xs) - x0) * k + 12, alto = (Math.max(...ys) - y0) * k + 12, pt = p.dibujo.map((q, i) => `${((xs[i] - x0) * k + 6).toFixed(1)},${((ys[i] - y0) * k + 6).toFixed(1)}`);
  return `<svg class="croquis" width="60" height="60" viewBox="0 0 ${ancho.toFixed(0)} ${alto.toFixed(0)}" aria-hidden="true"><path d="M${pt.join('L')}${p.abierta ? '' : 'Z'}"/><circle cx="${pt[0].split(',')[0]}" cy="${pt[0].split(',')[1]}" r="5"/></svg>`;
}

const PANTALLAS = {
  inicio: (d) => {
    const sel = d.menu[d.sel];
    return `<div class="sup"></div><div class="inf"></div><h1>NEÓN DRIFT <b>BONAO</b></h1>${datos(d)}
    <div class="carrusel"><div class="riel"><i style="left:${(d.sel / d.menu.length) * 100}%;width:${100 / d.menu.length}%"></i></div>
      ${d.menu.map((m, i) => boton('elige', `${icono(m.icono)}<em>${m.nombre}</em>`, i === d.sel ? 'ico on' : 'ico', `data-value="${i}" aria-label="${m.nombre}"`)).join('')}</div>
    <div class="abajo">${boton(sel.id, `${sel.boton || sel.nombre} <span>›</span>`, 'entrar')}<p>${sel.desc}</p></div>
    <small class="pie">Mapa © colaboradores de OpenStreetMap</small>`;
  },
  taller: (d) => {
    const t = d.taller, h = t.hoja, act = h.opciones.find((o) => o.id === t.elegida);
    const deColor = h.opciones.length > 11, st = t.estado;
    return `<div class="sup"></div><div class="inf"></div>
    <div class="carrusel arriba">${t.grupos.map((g) => boton('grupo', icono(g.icono), g.id === t.grupo.id ? 'ico on' : 'ico', `data-value="${g.id}" aria-label="${g.nombre}"`)).join('')}</div>
    <h2 class="titulo">${t.grupo.nombre}</h2>
    ${t.grupo.hojas.length > 1 ? `<div class="hojas">${t.grupo.hojas.map((x) => boton('hoja', x.nombre, x.campo === h.campo ? 'on' : '', `data-value="${x.campo}"`)).join('')}</div>` : ''}
    <div class="panel">${h.texto ? `<label>Escribe tu placa<input id="placa" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(t.placa)}"></label>`
    : `<div class="${deColor ? 'colores' : h.opciones.length > 8 ? 'tres' : h.opciones.length > 4 ? 'pares' : 'lista'}">${h.opciones.map((o) => boton('opcion', `${o.color !== undefined ? `<s style="background:${o.id === 'arcoiris' ? 'linear-gradient(90deg,#ff2ec4,#28a8ff,#18ff9a)' : hex(o.color)}"></s>` : deColor ? '<s class="igual"></s>' : ''}${deColor ? '' : `<span>${o.nombre}</span>`}${o.st === 'puesto' ? '<b>✓</b>' : ''}`, `${o.id === t.elegida ? 'on' : ''} ${o.st}`, `data-value="${o.id}" aria-label="${o.nombre}"`)).join('')}</div>`}</div>
    ${h.nivel || h.campo === 'car' ? `<div class="nota barras">${Object.entries(t.ficha).map(([k, [ahora, luego]]) => `<small>${{ velocidad: 'Velocidad', aceleracion: 'Aceleración', agarre: 'Agarre' }[k]}</small><u><i class="nuevo" style="width:${Math.min(1, luego) * 100}%"></i><i style="width:${Math.min(1, ahora) * 100}%"></i></u>`).join('')}</div>`
    : `<div class="nota"><small>Nota visual</small><strong>${t.nota.toFixed(2)}</strong>${t.sube ? `<em class="${t.sube < 0 ? 'baja' : ''}">${t.sube > 0 ? '+' : '−'}${Math.abs(t.sube).toFixed(2)}</em>` : '<em>de 10</em>'}<u><i style="width:${t.nota * 10}%"></i></u></div>`}
    <div class="datos"><span><i>${miles(d.monedas)}</i> monedas</span></div>
    ${boton('menu', '‹ Garaje', 'volver')}
    ${t.aviso ? `<p class="aviso">${t.aviso}</p>` : `<p class="que">${h.texto ? 'Hasta 7 letras o números' : act ? `${act.nombre}${t.detalle ? ` · ${t.detalle}` : ''}` : ''}</p>`}
    ${h.texto ? boton('placa', 'PONER', 'entrar poner') : st === 'puesto' ? boton('nada', 'PUESTO', 'entrar poner quieto') : boton('poner', st === 'comprar' ? `COMPRAR <span>${miles(act.precio)}</span>` : st === 'bloqueado' ? 'BLOQUEADO' : 'PONER', `entrar poner ${st === 'bloqueado' || (st === 'comprar' && act.precio > d.monedas) ? 'caro' : ''}`)}`;
  },
  // Escoger pista: su recorrido dibujado, lo que mide y tu mejor tiempo.
  pistas: (d) => `<div class="oscuro"></div><div class="caja mapa pistas"><header><h2>PISTAS</h2>
      ${opciones('hora', d.eleccion.hora, [['noche', 'Noche'], ['tarde', 'Tarde']])}${opciones('sentido', d.eleccion.reves ? 'reves' : 'normal', [['normal', 'Normal'], ['reves', 'Al revés']])}${boton('menu', 'VOLVER', 'gris')}</header>
      <div class="pruebas">${d.pistas.map((p) => boton('pista', `${croquis(p)}<strong>${p.nombre}</strong><small>${p.desc}</small><em>${p.km} km · ${p.abierta ? 'de ida' : p.vueltas > 1 ? `${p.vueltas} vueltas` : '1 vuelta'}${p.record ? ` · ${tiempo(p.record)}` : ''}</em>`, 'carta', `data-value="${p.id}"`)).join('')}</div></div>`,
  cargando: (d) => `<div class="oscuro lleno"></div><div class="caja ancha cargando">${croquis(d.destino)}<h2>${d.destino.nombre.toUpperCase()}</h2><p class="centro">${d.destino.km} km · ${d.destino.desc}</p><div class="barra"><i></i></div></div>`,
  sinpista: () => `<div class="oscuro"></div><div class="caja ancha"><h2>SIN CONEXIÓN</h2><p class="centro">No se pudo bajar esa pista. Revisa el internet y prueba otra vez.</p>${boton('menu', 'VOLVER', 'azul')}</div>`,
  carrera: () => boton('pausa', '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h4v14H5zM11 3h4v14h-4z"/></svg>', 'pausa', 'aria-label="Pausa"'),
  pausa: (d) => `<div class="oscuro"></div><div class="caja"><h2>PAUSA</h2>
      ${boton('seguir', 'SEGUIR', 'rojo grande')}
      ${boton('reiniciar', 'EMPEZAR DE NUEVO', 'azul')}
      <div class="fila">${boton('sonido', `SONIDO: ${d.ajustes.sonido ? 'SÍ' : 'NO'}`, 'gris')}${boton('menu', 'AL GARAJE', 'gris')}</div></div>`,
  copas: (d) => `<div class="oscuro"></div><div class="caja ancha"><header><h2>COPAS</h2>${boton('menu', 'VOLVER', 'gris')}</header>
      <div class="tres-cartas">${d.copas.map((c) => boton('copa', `${icono('copa')}<strong>${c.nombre}</strong><small>${c.abierta ? c.desc : 'Queda en el podio de la anterior'}</small><em>${c.mejor ? `Tu mejor puesto: ${c.mejor}º` : c.abierta ? '4 carreras' : 'Cerrada'}</em>`, `carta p${c.mejor || 0}`, `data-value="${c.id}" ${c.abierta ? '' : 'disabled'}`)).join('')}</div></div>`,
  mapa: (d) => `<div class="oscuro"></div><div class="caja mapa"><header><h2>${d.barrio.nombre}</h2>${boton('menu', 'VOLVER', 'gris')}</header>
      <div class="hojas barrios">${d.barrios.map((b, i) => boton('barrio', String(i + 1), i === d.cual ? 'on' : '', `data-value="${i}" ${b.abierto ? '' : 'disabled'} aria-label="${b.nombre}"`)).join('')}</div>
      <blockquote><b>${d.barrio.jefe}</b> ${d.barrio.mensaje}</blockquote>
      <div class="pruebas">${d.barrio.pruebas.map((p) => boton('prueba', `<strong>${p.hecha ? '✓ ' : ''}${p.nombre}</strong><small>${p.abierta ? p.meta : p.falta}</small><em>${p.premio} monedas</em>`, `carta ${p.hecha ? 'hecha' : ''} ${p.jefe ? 'jefe' : ''}`, `data-value="${p.id}" ${p.abierta ? '' : 'disabled'}`)).join('')}</div></div>`,
  tabla: (d) => `<div class="oscuro"></div><div class="caja ancha"><h2>${d.tabla.titulo}</h2><ol class="tabla">${d.tabla.filas.map((r, i) => `<li class="${r.yo ? 'yo' : ''}" style="animation-delay:${i * 70}ms"><span>${r.nombre}</span><u>${r.mueve > 0 ? '▲' : r.mueve < 0 ? '▼' : '·'}</u><small>+${r.gana}</small><b>${r.puntos}</b></li>`).join('')}</ol>${d.tabla.nota ? `<p class="centro">${d.tabla.nota}</p>` : ''}
      ${boton('sigue', d.tabla.boton, 'rojo grande')}</div>`,
  foto: (d) => `<div class="oscuro"></div><div class="caja ancha foto"><img alt="La portada con tu carro" src="${d.foto}"><p class="centro">Mantén pulsada la foto para guardarla</p>${boton('sigue', 'SEGUIR', 'rojo grande')}</div>`,
  resultados: (d) => `<div class="oscuro"></div><div class="caja ancha"><h2>${d.fin.titulo}</h2>${d.fin.nota ? `<p class="centro">${d.fin.nota}</p>` : ''}
      <div class="dos"><ol>${d.fin.tabla.map((r) => `<li class="${r.yo ? 'yo' : ''}">${r.nombre}</li>`).join('')}</ol>
      <dl><dt>Tiempo</dt><dd>${tiempo(d.fin.tiempo)}</dd>${d.fin.vuelta ? `<dt>Vuelta rápida</dt><dd>${tiempo(d.fin.vuelta)}${d.fin.record ? ' <i>¡récord!</i>' : ''}</dd>` : ''}<dt>Puntos de estilo</dt><dd>${miles(d.fin.puntos)}</dd><dt>Monedas</dt><dd><i>+${d.fin.monedas}</i> (tienes ${miles(d.monedas)})</dd></dl></div>
      ${d.fin.sigue ? boton('sigue', d.fin.sigue, 'rojo grande') : boton('reiniciar', 'OTRA CARRERA', 'rojo grande')}
      ${d.fin.contexto === 'copa' ? '' : `<div class="fila">${d.fin.sigue ? boton('reiniciar', 'OTRA VEZ', 'azul') : boton('taller', 'TALLER', 'azul')}${boton('menu', 'AL GARAJE', 'gris')}</div>`}</div>`,
  records: (d) => `<div class="oscuro"></div><div class="caja ancha"><h2>RÉCORDS</h2>
      <dl class="suelto"><dt>Mejor vuelta</dt><dd><i>${tiempo(d.mejorVuelta)}</i></dd><dt>Mejor carrera</dt><dd><i>${tiempo(d.mejorCarrera)}</i></dd><dt>Más puntos de estilo</dt><dd><i>${miles(d.masPuntos || 0)}</i></dd><dt>Carreras corridas</dt><dd>${d.carreras}</dd><dt>Victorias</dt><dd>${d.victorias}</dd></dl>
      ${boton('menu', 'VOLVER', 'azul')}</div>`,
  ajustes: (d) => `<div class="oscuro"></div><div class="caja ancha densa"><header><h2>AJUSTES</h2>${boton('menu', 'VOLVER', 'azul')}</header>
      <div class="linea"><span>Rivales</span>${opciones('dificultad', d.ajustes.dificultad, [['facil', 'Suave'], ['normal', 'Normal'], ['dificil', 'Duro']])}</div>
      <div class="linea"><span>Sonido</span>${opciones('sonido', d.ajustes.sonido ? 'si' : 'no', [['si', 'Sí'], ['no', 'No']])}</div>
      <div class="linea"><span>Música</span>${opciones('musica', d.ajustes.musica ? 'si' : 'no', [['si', 'Sí'], ['no', 'No']])}</div>
      <div class="linea"><span>Acelerar</span>${opciones('gas', d.ajustes.gas, [['auto', 'Solo'], ['manual', 'Con botón']])}</div>
      <div class="linea"><span>Girar</span>${opciones('giro', d.ajustes.giro, [['botones', 'Flechas'], ['arrastrar', 'Arrastrar']])}</div>
      <div class="linea"><span>Ayuda</span>${opciones('ayuda', d.ajustes.ayuda ? 'si' : 'no', [['si', 'Sí'], ['no', 'No']])}</div>
      <div class="linea"><span>Volante</span>${opciones('volante', d.ajustes.volante, [['suave', 'Suave'], ['normal', 'Normal'], ['rapido', 'Rápido']])}</div>
      <div class="linea"><span>Gráficos</span>${opciones('graficos', d.ajustes.graficos, [['ahorro', 'Ahorro'], ['auto', 'Auto'], ['maximo', 'Máximo']])}</div></div>`,
};

export function createScreens(root, { act, data, click = () => {} }) {
  let current = null, desde = 0;
  root.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-act]');
    if (!b) return;
    // A los resultados se llega con los pulgares puestos: medio segundo de
    // margen antes de que un toque cuente.
    if (['resultados', 'tabla'].includes(current) && performance.now() - desde < 600) return;
    click(b.dataset.act);
    act(b.dataset.act, b.dataset.value);
  });
  return {
    get current() { return current; },
    show(name) {
      const nueva = current !== name;
      if (nueva) desde = performance.now();
      current = name;
      root.innerHTML = name ? PANTALLAS[name](data(name)) : '';
      root.dataset.screen = name || '';
      root.classList.toggle('entra', nueva);
    },
  };
}
