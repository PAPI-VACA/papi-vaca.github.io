// El taller: qué hay, cuánto cuesta, cuánto suma a la nota visual y cómo se
// notan las piezas de motor al volante. Módulo puro.
import { PLAYER_MAX_GAIN } from './ai.js';

const COLORES = [
  ['verde', 'Verde carrera', 0x0f9d5c, 0], ['blanco', 'Blanco', 0xf4f4f2, 0], ['negro', 'Negro', 0x14151c, 40], ['rojo', 'Rojo', 0xd3222f, 40], ['azul', 'Azul', 0x1f5fd0, 40],
  ['naranja', 'Naranja', 0xff7a1e, 50], ['amarillo', 'Amarillo', 0xffc81e, 50], ['lima', 'Lima', 0xa6f02c, 60], ['cian', 'Cian', 0x24d8f0, 60], ['rosa', 'Hortensia', 0xff4fb0, 60],
  ['violeta', 'Violeta', 0x8b5cff, 80], ['hueso', 'Hueso', 0xe8e0cc, 60], ['vino', 'Vino', 0x7a1030, 80], ['oro', 'Oro', 0xd9a520, 140],
].map(([id, nombre, color, precio]) => ({ id, nombre, color, precio }));
const colores = (nota) => COLORES.map((c) => ({ ...c, nota }));
const comoCarro = (nombre = 'Como el carro') => ({ id: 'igual', nombre, precio: 0, nota: 0 });
const lista = (...f) => f.map(([id, nombre, precio, nota, extra]) => ({ id, nombre, precio, nota, ...extra }));

// Cada grupo es un icono del carrusel; cada hoja, una lista de opciones.
// `campo` es lo que cambia en el carro y `camara`, desde dónde se mira.
export const TALLER = [
  { id: 'carro', nombre: 'Carro', icono: 'carro', hojas: [{ campo: 'car', nombre: 'Carro', camara: 'entero', opciones: lista(['relampago', 'Relámpago 22', 0, 0], ['cometa', 'Cometa', 350, 0], ['vortice', 'Vórtice GT', 600, 0], ['trueno', 'Trueno V8', 1100, 0]) }] },
  { id: 'pintura', nombre: 'Pintura', icono: 'spray', hojas: [
    { campo: 'paint', nombre: 'Color', camara: 'entero', opciones: colores(0.2) },
    { campo: 'finish', nombre: 'Acabado', camara: 'frente', opciones: lista(['brillante', 'Brillante', 0, 0], ['metal', 'Metalizado', 90, 0.3], ['mate', 'Mate', 120, 0.4], ['perla', 'Perlado', 220, 0.7], ['cromo', 'Cromado', 400, 1]) },
    { campo: 'hood', nombre: 'Capó', camara: 'alto', opciones: [comoCarro(), ...colores(0.3)] },
    { campo: 'roof', nombre: 'Techo', camara: 'alto', opciones: [comoCarro(), ...colores(0.3)] }] },
  { id: 'vinilos', nombre: 'Vinilos', icono: 'llama', hojas: [
    { campo: 'vinyl', nombre: 'Dibujo 1', camara: 'lado', opciones: lista(['ninguno', 'Ninguno', 0, 0], ['rayas', 'Rayas', 0, 0.2], ['cuadros', 'Cuadros', 70, 0.4], ['rayos', 'Rayos', 80, 0.5], ['llamas', 'Llamas', 100, 0.6], ['tribal', 'Tribal', 140, 0.7], ['salpicado', 'Salpicado', 120, 0.6], ['olas', 'Olas del Yuna', 160, 0.8], ['hortensias', 'Hortensias', 200, 1], ['numero', 'Número 28', 90, 0.4]) },
    { campo: 'vinylColor', nombre: 'Tinta 1', camara: 'lado', opciones: colores(0.1) },
    { campo: 'vinyl2', nombre: 'Dibujo 2', camara: 'lado', opciones: lista(['ninguno', 'Ninguno', 0, 0], ['cuadros', 'Cuadros', 70, 0.3], ['rayos', 'Rayos', 80, 0.4], ['llamas', 'Llamas', 100, 0.5], ['tribal', 'Tribal', 140, 0.6], ['salpicado', 'Salpicado', 120, 0.5], ['olas', 'Olas del Yuna', 160, 0.6], ['hortensias', 'Hortensias', 200, 0.8], ['numero', 'Número 28', 90, 0.3]) },
    { campo: 'vinyl2Color', nombre: 'Tinta 2', camara: 'lado', opciones: colores(0.1) }] },
  { id: 'rines', nombre: 'Rines', icono: 'rin', hojas: [
    { campo: 'wheels', nombre: 'Rines', camara: 'rueda', opciones: lista(['calle', 'De calle', 0, 0], ['radios', 'De radios', 90, 0.3], ['estrella', 'Estrella', 130, 0.5], ['turbina', 'Turbina', 170, 0.6], ['malla', 'Malla', 220, 0.8], ['aspa', 'Aspa', 280, 1]) },
    { campo: 'rim', nombre: 'Color', camara: 'rueda', opciones: [{ id: 'igual', nombre: 'Cromo', color: 0xd8dee8, precio: 0, nota: 0 }, ...colores(0.3)] }] },
  { id: 'carroceria', nombre: 'Carrocería', icono: 'ala', hojas: [
    { campo: 'spoiler', nombre: 'Alerón', camara: 'atras', opciones: lista(['ninguno', 'Sin alerón', 0, 0], ['alto', 'Alto', 0, 0.2], ['cola', 'Cola de pato', 110, 0.5], ['doble', 'Doble', 190, 0.7], ['gt', 'De competición', 320, 1]) },
    { campo: 'kit', nombre: 'Parachoques', camara: 'frente', opciones: lista(['serie', 'De serie', 0, 0], ['calle', 'De calle', 240, 0.8], ['ancho', 'Ancho', 520, 1.4]) },
    { campo: 'scoop', nombre: 'Tomas de aire', camara: 'alto', opciones: lista(['ninguna', 'Ninguna', 0, 0], ['capo', 'En el capó', 140, 0.5], ['techo', 'En el techo', 140, 0.5], ['dos', 'Las dos', 240, 0.8]) }] },
  { id: 'neon', nombre: 'Neón', icono: 'neon', hojas: [
    { campo: 'neon', nombre: 'Color', camara: 'bajo', opciones: lista(['ninguno', 'Apagado', 0, 0], ['menta', 'Menta', 0, 0.5, { color: 0x18ff9a }], ['hortensia', 'Hortensia', 150, 0.7, { color: 0xff2ec4 }], ['yuna', 'Yuna', 150, 0.7, { color: 0x28a8ff }], ['violeta', 'Violeta', 150, 0.7, { color: 0x9a3cff }], ['sol', 'Sol', 180, 0.7, { color: 0xffa01e }], ['rojo', 'Rojo', 180, 0.7, { color: 0xff2438 }], ['arcoiris', 'Arcoíris', 420, 1.2, { color: 0xffffff }]) },
    { campo: 'neonMode', nombre: 'Efecto', camara: 'bajo', opciones: lista(['fijo', 'Fijo', 0, 0], ['late', 'Late', 90, 0.2], ['ritmo', 'Al ritmo', 200, 0.4]) }] },
  { id: 'luces', nombre: 'Luces', icono: 'faro', hojas: [
    { campo: 'lights', nombre: 'Faros', camara: 'frente', opciones: lista(['blanco', 'Blancos', 0, 0, { color: 0xfff6dc }], ['azul', 'Azules', 80, 0.3, { color: 0x7ab8ff }], ['amarillo', 'Amarillos', 80, 0.3, { color: 0xffd23c }], ['rosa', 'Hortensia', 120, 0.4, { color: 0xff7ad0 }], ['verde', 'Verdes', 120, 0.4, { color: 0x7affa0 }]) },
    { campo: 'tint', nombre: 'Cristales', camara: 'lado', opciones: lista(['humo', 'Oscuros', 0, 0, { color: 0x0a111b }], ['azul', 'Azules', 90, 0.3, { color: 0x0a3a8a }], ['rosa', 'Hortensia', 90, 0.3, { color: 0x8a0a5a }], ['oro', 'Dorados', 160, 0.5, { color: 0x8a5a0a }]) },
    { campo: 'smoke', nombre: 'Humo', camara: 'atras', opciones: lista(['blanco', 'Blanco', 0, 0, { color: 0xdcd6dc }], ['rosa', 'Hortensia', 120, 0.3, { color: 0xff5ab8 }], ['azul', 'Azul', 120, 0.3, { color: 0x4aa0ff }], ['verde', 'Verde', 120, 0.3, { color: 0x4aff9a }], ['amarillo', 'Amarillo', 120, 0.3, { color: 0xffd040 }]) }] },
  { id: 'extras', nombre: 'Extras', icono: 'estrella', hojas: [
    { campo: 'plate', nombre: 'Placa', camara: 'atras', texto: true, opciones: [] },
    { campo: 'hydro', nombre: 'Hidráulica', camara: 'lado', opciones: lista(['no', 'Sin hidráulica', 0, 0], ['si', 'Que brinque', 380, 0.8]) }] },
  { id: 'motor', nombre: 'Motor', icono: 'motor', hojas: [
    { campo: 'engine', nombre: 'Motor', camara: 'frente', nivel: true, opciones: lista([1, 'Paquete Calle', 150], [2, 'Paquete Pro', 320], [3, 'Paquete Extremo', 600]) },
    { campo: 'grip', nombre: 'Agarre', camara: 'rueda', nivel: true, opciones: lista([1, 'Paquete Calle', 120], [2, 'Paquete Pro', 280], [3, 'Paquete Extremo', 520]) },
    { campo: 'nitro', nombre: 'Nitro', camara: 'atras', nivel: true, opciones: lista([1, 'Paquete Calle', 100], [2, 'Paquete Pro', 240], [3, 'Paquete Extremo', 460]) }] },
];
export const HOJAS = Object.fromEntries(TALLER.flatMap((g) => g.hojas.map((h) => [h.campo, h])));
export const opcion = (campo, id) => HOJAS[campo] && HOJAS[campo].opciones.find((o) => o.id === id);
export const colorDe = (campo, id) => { const o = opcion(campo, id); return o ? o.color : undefined; };

// Los colores se compran una vez y sirven para todo.
const DE_COLOR = ['paint', 'hood', 'roof', 'vinylColor', 'vinyl2Color', 'rim'];
const DIBUJO = ['vinyl', 'vinyl2'];
export const llave = (campo, id) => `${DE_COLOR.includes(campo) ? 'color' : DIBUJO.includes(campo) ? 'vinyl' : campo}:${id}`;

const BASE = { finish: 'brillante', hood: 'igual', roof: 'igual', vinylColor: 'blanco', vinyl2: 'ninguno', vinyl2Color: 'blanco', wheels: 'calle', rim: 'igual', spoiler: 'alto', kit: 'serie', scoop: 'ninguna', neon: 'menta', neonMode: 'fijo', lights: 'blanco', tint: 'humo', smoke: 'blanco', plate: 'BONAO', hydro: 'no' };
// Como sale cada carro de la tienda.
export const FABRICA = {
  relampago: { ...BASE, paint: 'verde', vinyl: 'rayas' },
  cometa: { ...BASE, paint: 'amarillo', vinyl: 'ninguno', spoiler: 'cola', roof: 'negro' },
  vortice: { ...BASE, paint: 'cian', vinyl: 'rayos', vinylColor: 'negro', wheels: 'turbina' },
  trueno: { ...BASE, paint: 'rojo', vinyl: 'rayas', spoiler: 'ninguno', scoop: 'capo', wheels: 'estrella' },
};

// De 0 a 10: cada cosa bonita suma.
export function notaVisual(look) {
  let n = 0;
  for (const [campo, id] of Object.entries(look || {})) { const o = opcion(campo, id); if (o && o.nota && !(campo === 'vinylColor' && look.vinyl === 'ninguno') && !(campo === 'vinyl2Color' && look.vinyl2 === 'ninguno')) n += o.nota; }
  return Math.min(10, Math.round(n * 100) / 100);
}

export function estado(profile, campo, id) {
  const hoja = HOJAS[campo], o = opcion(campo, id);
  if (!o) return 'no existe';
  if (hoja.nivel) { const n = profile.upgrades[campo] || 0; return id <= n ? 'puesto' : id === n + 1 ? 'comprar' : 'bloqueado'; }
  if (campo === 'car') return profile.car === id ? 'puesto' : profile.cars.includes(id) ? 'tienes' : 'comprar';
  if (profile.look[campo] === id) return 'puesto';
  return !o.precio || profile.owned.includes(llave(campo, id)) ? 'tienes' : 'comprar';
}

// Elegir una opción: la pone, y si no es tuya la compra. Devuelve un perfil
// nuevo; si algo falla, el de antes se queda como estaba.
export function elegir(profile, campo, id) {
  const st = estado(profile, campo, id), o = opcion(campo, id);
  if (st === 'no existe') return { profile, ok: false, reason: 'eso no está a la venta' };
  if (st === 'puesto') return { profile, ok: true, reason: '' };
  if (st === 'bloqueado') return { profile, ok: false, reason: 'Primero compra el paquete anterior' };
  const p = { ...profile, cars: [...profile.cars], owned: [...profile.owned], upgrades: { ...profile.upgrades }, looks: { ...profile.looks }, look: { ...profile.look } };
  if (st === 'comprar') {
    if ((p.coins || 0) < o.precio) return { profile, ok: false, reason: `Te faltan ${o.precio - (p.coins || 0)} monedas` };
    p.coins -= o.precio;
    if (HOJAS[campo].nivel) { p.upgrades[campo] = id; return { profile: p, ok: true, comprado: true, reason: '' }; }
    if (campo === 'car') { p.cars.push(id); p.looks[id] = { ...FABRICA[id] }; } else p.owned.push(llave(campo, id));
  }
  if (campo === 'car') { p.looks[p.car] = profile.look; p.car = id; p.look = { ...FABRICA[id], ...(p.looks[id] || {}) }; } else p.look[campo] = id;
  p.looks[p.car] = p.look;
  return { profile: p, ok: true, comprado: st === 'comprar', reason: '' };
}

export const limpiaPlaca = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9ÁÉÍÓÚÑ ]/g, '').trim().slice(0, 7) || 'BONAO';

// Lo que paga una carrera.
const PAGA = [120, 95, 75, 60, 50, 40];
export const coinsFor = (position) => PAGA[Math.max(1, Math.min(PAGA.length, Math.round(position || PAGA.length))) - 1];

const NIVELES = ['engine', 'grip', 'nitro'];
// Cuánto llevas del motor, de 0 a 1: con esto sube el nivel de los rivales
// (menos que tú, que para eso mejoras).
export const upgradeFraction = (profile) => NIVELES.reduce((n, k) => n + (profile.upgrades[k] || 0), 0) / 9;

export function carSpec(base, upgrades = {}) {
  const nivel = (k) => Math.min(3, Math.max(0, upgrades[k] || 0)) / 3;
  const motor = nivel('engine'), agarre = nivel('grip'), nitro = nivel('nitro');
  return {
    ...base,
    maxSpeed: base.maxSpeed * (1 + PLAYER_MAX_GAIN * motor),
    accel: base.accel * (1 + 0.16 * motor),
    gripRear: base.gripRear * (1 + 0.22 * agarre),
    driftGrip: base.driftGrip * (1 + 0.10 * agarre),
    boostPower: base.boostPower * (1 + 0.25 * nitro),
    driftToBoost: base.driftToBoost * (1 + 0.20 * nitro),
  };
}
// Las tres barras del taller, de 0 a 1.
export function ficha(base, upgrades) {
  const s = carSpec(base, upgrades);
  return { velocidad: (s.maxSpeed - 52) / 42, aceleracion: (s.accel - 10) / 8, agarre: (s.gripRear - 8) / 8 };
}
