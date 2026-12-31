// Calcula dónde va cada casa, árbol y palma y lo guarda en carros/js/ciudad.js,
// para que el móvil no tenga que calcularlo cada vez que abre el juego.
//
// Uso, después de tocar layout.js, bonao.js o la pista:  node tools/ciudad.mjs
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { cityLayout, packLayout } from '../carros/js/layout.js';
import { BONAO } from '../carros/js/track.js';
import { BONAO_STREETS, BONAO_PLACES, BONAO_BUILDINGS } from '../carros/js/bonao.js';

export const ciudad = () => '// Dónde va cada edificio y cada planta. Generado por tools/ciudad.mjs; no\n// editar a mano. Contornos © colaboradores de OpenStreetMap (ODbL).\nexport const CIUDAD = ' + JSON.stringify(packLayout(cityLayout(BONAO, BONAO_STREETS, BONAO_PLACES, BONAO_BUILDINGS))) + ';\n';

if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(new URL('../carros/js/ciudad.js', import.meta.url), ciudad());
