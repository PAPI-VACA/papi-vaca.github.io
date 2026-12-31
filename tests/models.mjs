// Carga los modelos desde disco, como hace el juego por la red.
import { readFileSync } from 'node:fs';
import { setModels, parseModel } from '../carros/js/carmesh.js';

const read = (n) => { const b = readFileSync(new URL(`../carros/models/${n}.bin`, import.meta.url)); return parseModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
setModels(Object.fromEntries(['relampago', 'relampago-lejos', 'vortice', 'vortice-lejos', 'cometa', 'cometa-lejos', 'trueno', 'trueno-lejos'].map((n) => [n, read(n)])));
