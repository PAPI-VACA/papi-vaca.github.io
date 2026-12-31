// Los materiales de la ciudad (estuco, zinc, asfalto…) y las casas de verdad:
// modelos con relieve hechos en tools/kit.py que se estiran a cada solar.
import { prepara, DE_FRENTE, EN_REFLEJO } from './luz.js';

const CAPAS = ['estuco', 'concreto', 'cortina', 'zinc', 'persiana', 'ventana', 'loseta', 'madera', 'acera', 'tierra', 'vitrina', 'metal', 'asfalto'], NT = 512;
const LETRAS = [['COLMADO LA ESQUINA', '#b3201c', '#fff3d8'], ['FARMACIA BONAO', '#f2f0e6', '#0b7a45'], ['BARBERÍA EL FLOW', '#14161c', '#f1b51f'], ['PICA POLLO', '#e9b820', '#a5160f'], ['REPUESTOS', '#0f3f86', '#ffffff'], ['FERRETERÍA', '#e8e4da', '#c23a12'], ['SALÓN YUNA', '#6b1650', '#ffd9ef'], ['CAFETERÍA', '#1d4a32', '#f4e7c6'], ['PANADERÍA', '#8a4a16', '#fff1d0'], ['HELADOS', '#1c8fae', '#ffffff'], ['LIBRERÍA', '#5a1a1a', '#f6e6c0'], ['COMEDOR DOÑA FE', '#f4efe2', '#9c1f1f'], ['MUEBLES', '#2a2d33', '#f3c14b'], ['CELULARES', '#e2532a', '#ffffff'], ['GOMAS Y RINES', '#111111', '#f2f2f2'], ['ROPA Y MODA', '#d9d2c4', '#4a1e52']];
export const T = { tC: { value: null }, tN: { value: null }, tL: { value: null } };
export const KIT = {};
const TBN = `mat3 marco(vec3 p,vec3 n,vec2 uv){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(uv),d=dFdy(uv); vec3 e=cross(b,n),f=cross(n,a); vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return mat3(T*k,B*k,n); }\n`;

async function pixeles(f, partes) {
  const b = await createImageBitmap(await (await fetch(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = c.height = NT;
  const x = c.getContext('2d', { willReadFrequently: true }); x.translate(0, NT); x.scale(1, -1);
  return Array.from({ length: partes }, (_, i) => { x.drawImage(b, 0, i * NT, NT, NT, 0, 0, NT, NT); return x.getImageData(0, 0, NT, NT).data; });
}
export function parseKit(buf) {
  const n = new DataView(buf).getUint32(0, true), base = 4 + n;
  for (const k of JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))) { const v = k.quads * 4; KIT[k.n] = { ...k, v, pos: Float32Array.from(new Int16Array(buf, base + k.pos, v * 3), (a) => a / 1000), nor: new Int8Array(buf, base + k.nor, v * 3), uv: new Int16Array(buf, base + k.uv, v * 2), dat: new Uint8Array(buf, base + k.dat, v * 4) }; }
}
export async function loadKit(THREE) {
  const n = CAPAS.length, C = new Uint8Array(NT * NT * 4 * n), N = new Uint8Array(NT * NT * 4 * n), trae = async (f) => { const r = await fetch(f); if (!r.ok) throw new Error(`no llegó ${f}`); return r.arrayBuffer(); };
  await Promise.all([
    ...CAPAS.map(async (k, i) => { const [[c], [b, m]] = await Promise.all([pixeles(`./texturas/${k}c.webp`, 1), pixeles(`./texturas/${k}n.webp`, 2)]), o = i * NT * NT * 4; C.set(c, o); N.set(b, o); for (let p = 0; p < NT * NT * 4; p += 4) { C[o + p + 3] = m[p]; N[o + p + 3] = m[p + 2]; } }),
    ...[0, 1, 2, 3, 4, 5].map(async (i) => parseKit(await trae(`./models/kit-${i}.bin`))),
  ]);
  const hace = (d, srgb) => { const t = new THREE.DataArrayTexture(d, NT, NT, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; return t; };
  T.tC.value = hace(C, true); T.tN.value = hace(N);
  const c = document.createElement('canvas'), H = 82; c.width = 512; c.height = H * LETRAS.length; const x = c.getContext('2d');
  LETRAS.forEach(([t, f, l], i) => { const y = i * H; x.fillStyle = f; x.fillRect(0, y, 512, H); x.strokeStyle = l; x.lineWidth = 3.5; x.strokeRect(6, y + 6, 500, H - 12); x.fillStyle = l; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 58; do { x.font = `900 ${s}px Bahnschrift,"Avenir Next Condensed","Arial Narrow",sans-serif`; s -= 2; } while (x.measureText(t).width > 465); x.fillText(t, 256, y + H / 2 + 3); for (let k = 0; k < 300; k++) { x.fillStyle = `rgba(40,34,28,${((k * 37) % 10) / 100})`; x.fillRect((k * 97) % 512, y + ((k * 53) % 40), 1.5, 10 + ((k * 29) % 34)); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; T.tL.value = t;
}
const conCapas = (s) => { Object.assign(s.uniforms, T); };

let elKit;
export function matKit(THREE) {
  return (elKit ||= prepara(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide }), 'kit', (s) => {
    conCapas(s);
    s.vertexShader = 'attribute vec4 dat; attribute vec4 tono; varying vec4 vDat; varying vec3 vTono; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvDat=dat; vTono=tono.rgb; vU=uv/1500.; if(dat.x==13.) vU.y=1.-(floor(tono.a*255.+.5)+1.-vU.y)/${LETRAS.length}.;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `precision highp sampler2DArray; uniform sampler2DArray tC,tN; uniform sampler2D tL; varying vec4 vDat; varying vec3 vTono; varying vec2 vU;\n${TBN}\nvec4 kn; float kAO; vec3 kLuz; void main() {`)
    .replace('#include <map_fragment>', `float capa=floor(vDat.x+.5); kAO=vDat.z/255.; kLuz=vec3(0.); vec4 kc;
     if(capa>14.5){ kc=vec4(mix(vec3(.035,.075,.012),vec3(.13,.19,.035),vU.x),0.); kn=vec4(.5,.5,.42,0.); if(vU.x<.02) kc.rgb=vec3(.2,.16,.07); }
     else if(capa>12.5){ kc=vec4(texture2D(tL,vU).rgb,0.); kn=vec4(.5,.5,.38,0.); kLuz=kc.rgb*uNoche*1.1; }
     else if(capa>11.5){ kc=vec4(vec3(.022,.020,.019),0.); kn=vec4(.5,.5,.55,0.); }
     else { kc=texture(tC,vec3(vU,capa)); kn=texture(tN,vec3(vU,capa)); kc.rgb*=mix(vec3(1.),vTono,kc.a*step(.5,vDat.y)); if(capa<1.5||capa==3.) kc.rgb*=.80+.42*nubes(vMundo.xz*.21+vMundo.y*.33);
       if(capa<.5) kc.rgb=mix(kc.rgb,kc.rgb*vec3(.42,.38,.33),smoothstep(.9,.0,vMundo.y+.8*(nubes(vMundo.xz*1.7)-.5))*.75);
       if(vDat.w>.5) kLuz=(capa==10.?kc.rgb*vec3(1.,.84,.60)*4.2*(.55+.6*smoothstep(0.,1.,fract(vU.y))):vec3(1.,.55,.20)*(kn.a<.6?.10+.12*azar(floor(vMundo.xz*.7)):0.)*(.4+3.*kc.g))*uNoche; if(capa==5.&&vDat.w<.5) kLuz=vec3(0.); }
     diffuseColor.rgb=kc.rgb;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=kn.b;')
    .replace('#include <normal_fragment_maps>', `if(uBarato<.5&&floor(vDat.x+.5)<12.5){ vec3 t=vec3(kn.xy*2.-1.,0.); t.z=sqrt(max(0.,1.-dot(t.xy,t.xy))); normal=normalize(marco(-vViewPosition,normal,vU)*t); }`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=kLuz;')
    .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=kAO; reflectedLight.indirectSpecular*=kAO*kAO; reflectedLight.directSpecular*=mix(1.,kAO,.5);
     if(capa>14.5){ vec3 v=normalize(vMundo-cameraPosition); reflectedLight.directDiffuse+=directionalLights[0].color*vec3(.10,.16,.02)*pow(max(dot(v,uSol),0.),3.)*.22; }`);
  }));
}
// Cualquier superficie sin dibujo propio (aceras, calles de al lado, tierra,
// lugares): el material se proyecta según hacia dónde mire.
const mundos = {};
export function matMundo(THREE, capa, { escala = 2.2, tinte = 0xffffff, moja = 0, vertices = false, aspero = 1, relieve = 1 } = {}) {
  const clave = `${capa}|${escala}|${tinte}|${moja}|${vertices}|${aspero}|${relieve}`;
  return (mundos[clave] ||= prepara(new THREE.MeshStandardMaterial({ color: tinte, vertexColors: vertices, side: THREE.DoubleSide }), `mundo-${clave}`, (s) => {
    conCapas(s);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `precision highp sampler2DArray; uniform sampler2DArray tC,tN; ${TBN}\nvec4 kn; vec2 kuv; void main() {`)
      .replace('#include <map_fragment>', `vec3 an=abs(normalize(cross(dFdx(vMundo),dFdy(vMundo)))); kuv=(an.y>.55?vMundo.xz:an.x>an.z?vMundo.zy:vMundo.xy)/${escala.toFixed(2)}; vec4 kc=texture(tC,vec3(kuv,${CAPAS.indexOf(capa)}.)); kn=texture(tN,vec3(kuv,${CAPAS.indexOf(capa)}.)); diffuseColor.rgb*=kc.rgb*(.76+.48*nubes(vMundo.xz*.24+vMundo.y*.3))*mix(1.,.62,uMoja*${moja.toFixed(2)});`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(kn.b*${aspero.toFixed(2)}*mix(1.,.55,uMoja*${moja.toFixed(2)}),.05,1.);`)
      .replace('#include <normal_fragment_maps>', `if(uBarato<.5){ vec3 t=vec3((kn.xy*2.-1.)*${relieve.toFixed(2)},0.); t.z=sqrt(max(0.,1.-dot(t.xy,t.xy))); normal=normalize(marco(-vViewPosition,normal,kuv)*t); }`);
  }));
}
// El asfalto por el que se corre: carriles pintados y gastados, remiendos, rodadas
// y charcos que reflejan lo que tienen delante.
let laCalle;
export function matCalle(THREE) {
  return (laCalle ||= prepara(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), 'calle', (s) => {
    conCapas(s);
    s.vertexShader = 'attribute vec3 cal; varying vec3 vCal;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCal=cal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `precision highp sampler2DArray; uniform sampler2DArray tC,tN; uniform sampler2D tEsp; uniform vec2 uRes; uniform float uHayEsp; varying vec3 vCal; vec4 kn; float charco,humedo; vec2 kinc;
   void main() {`)
      .replace('#include <map_fragment>', `vec2 w=vMundo.xz; float macro=nubes(w*.07); vec4 a=texture(tC,vec3(w/2.3,12.)), b=texture(tC,vec3(w.yx/3.3+.37,12.)); float mz=smoothstep(.40,.60,nubes(w*.23+5.)); vec3 c=mix(a.rgb,b.rgb,mz); kn=mix(texture(tN,vec3(w/2.3,12.)),texture(tN,vec3(w.yx/3.3+.37,12.)).yxzw,mz);
     float l=vCal.x, z=vCal.y, me=vCal.z, an=step(9.6,me)*step(me,40.), calle_=step(me,40.); c*=.86+.5*macro; float cc=mix(me*.47,abs(abs(l)-me*.333)<me*.333?me*.667:0.,an); float rod=exp(-pow((abs(abs(l)-cc)-.82)/.30,2.)); c*=1.-.20*rod;
     vec2 lz=vec2((l+30.)/3.1,z/9.3); float rem=step(.66,azar(floor(lz))); vec2 rr=abs(fract(lz)-.5); float parche=rem*smoothstep(.40,.392,max(rr.x,rr.y)); c=mix(c,c*vec3(.60,.60,.63),parche); c*=1.-.6*rem*smoothstep(.012,.0,abs(max(rr.x,rr.y)-.396));
     float g=kn.a, des=smoothstep(.30,.62,nubes(w*1.9)*.6+g*.45); float px=fwidth(l)*.7; float cen=mix(abs(l),abs(abs(l)-me*.333),an); float ry=smoothstep(.065+px,.065-px,cen)*step(fract(z/9.),.42); float rb=smoothstep(.07+px,.07-px,abs(abs(l)-me+.45)); float pin=max(ry,rb)*(.35+.60*des)*calle_; vec3 cp=mix(mix(vec3(.62,.61,.57),vec3(.70,.47,.05),step(abs(l),.5)),vec3(.62,.61,.57),an); c=mix(c,cp,pin);
     c*=mix(1.,.72,smoothstep(me-1.3,me,abs(l))*.8*calle_);
     float h=nubes(w*.155+2.)+.10*min(1.,abs(l)/me); humedo=smoothstep(.42,.58,h+uMoja*.34-.12)*step(.01,uMoja); charco=smoothstep(.545,.60,h+uMoja*.115-.05+(.5-g)*.05)*step(.01,uMoja); c*=mix(1.,.48,humedo); diffuseColor.rgb=c; kinc=(kn.xy*2.-1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(kn.b,.42,humedo),.045,charco);')
      .replace('#include <normal_fragment_maps>', `{ vec2 t=kinc*mix(mix(.7,.45,humedo),.02,charco); normal=normalize((viewMatrix*vec4(normalize(vec3(t.x,1.,-t.y)),0.)).xyz); }`)
      .replace('#include <aomap_fragment>', `if(uHayEsp>.5){ vec3 v=normalize(cameraPosition-vMundo); float f=.02+.98*pow(1.-max(v.y,0.),5.); float r=mix(mix(.75,.30,humedo),.02,charco); vec2 q=gl_FragCoord.xy/uRes; q.x=1.-q.x; q+=kinc*vec2(.012,.05)*(1.-charco*.93); float lod=r*6.5; vec3 e=textureLod(tEsp,q,lod).rgb*.5+textureLod(tEsp,q+vec2(0.,.016)*r*8.,lod+.5).rgb*.25+textureLod(tEsp,q-vec2(0.,.016)*r*8.,lod+.5).rgb*.25; float k=f*mix(mix(.22,.62,humedo),1.,charco); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular*(1.-humedo*.8),e,clamp(k,0.,1.)); }`);
  }));
}

// ------------------------------------------------------------------ casas
// Las caras van de cuatro en cuatro: todas las mallas usan el mismo índice.
let indice = null;
function indiceDe(THREE, caras) {
  if (!indice || indice.count < caras * 6) { const n = Math.max(caras, 40000), I = new Uint32Array(n * 6); for (let i = 0, k = 0; k < n * 6; i += 4) { I[k++] = i; I[k++] = i + 1; I[k++] = i + 2; I[k++] = i; I[k++] = i + 2; I[k++] = i + 3; } indice = new THREE.BufferAttribute(I, 1); }
  return indice;
}
const GRUPO = { tienda: { 1: ['col1', 'col0', 'com1'], 2: ['com2', 'com0', 'col2'], 3: ['com3', 'mod3'] }, casa: { 1: ['zin0', 'zin1', 'viv1'], 2: ['viv2', 'viv3', 'mod2'], 3: ['com3', 'mod3'] } };
const lineal = (h) => [16, 8, 0].map((b) => (((h >> b) & 255) / 255) ** 2.2);
const TONOS = { 4: [0.03, 0.03, 0.035], 5: [0.03, 0.12, 0.24], 6: [0.58, 0.52, 0.42], 7: [0.20, 0.15, 0.10] };
// Reparte una casa del plano en modelos: los solares anchos llevan varios.
export function piezas(h) {
  const n = h.w > 13.2 ? Math.round(h.w / 9.6) : 1, w = h.w / n, op = GRUPO[h.shop ? 'tienda' : 'casa'][Math.min(3, h.floors)], out = [], c = Math.cos(h.rot), s = Math.sin(h.rot);
  for (let i = 0; i < n; i++) {
    const cerca = [...op].sort((a, b) => Math.abs(Math.log(KIT[a].w / w)) - Math.abs(Math.log(KIT[b].w / w))), k = cerca[(h.seed + i * 3) % 7 < 4 || cerca.length < 2 || Math.abs(Math.log(KIT[cerca[1]].w / w)) > 0.3 ? 0 : 1], l = (i + 0.5) * w - h.w / 2;
    out.push({ k, x: h.x + c * l + (s * h.d) / 2, z: h.z - s * l + (c * h.d) / 2, rot: h.rot, w, d: h.d, seed: h.seed + i * 31, color: h.color, roof: h.roof });
  }
  return out;
}
const PALETA = [0xf6e3b4, 0xf0c9a0, 0xcfe3ea, 0xd5e6cb, 0xf7f2e6, 0xf3cfd2, 0xe9e2d2, 0xf4d58a, 0xbfdcd2, 0x7f4a3a, 0x3f5f7a, 0x4d6a4a, 0xb9b4a8, 0x8a8f94];
export function buildHouses(THREE, list) {
  const todas = list.flatMap(piezas), grupo = new THREE.Group();
  for (const menudo of [false, true]) {
    const caras = todas.reduce((t, p) => t + (menudo ? KIT[p.k].quads - KIT[p.k].base : KIT[p.k].base), 0); if (!caras) continue;
    const n = caras * 4, P = new Float32Array(n * 3), N = new Int8Array(n * 4), V = new Int16Array(n * 2), D = new Uint8Array(n * 4), C = new Uint8Array(n * 4); let o = 0;
    for (const p of todas) {
      const K = KIT[p.k], a = (menudo ? K.base : 0) * 4, b = (menudo ? K.quads : K.base) * 4, c = Math.cos(p.rot), s = Math.sin(p.rot), kx = p.w / K.w, kz = (p.d - 1) / (K.d - 1), t = p.seed % 97, tonos = [0, lineal(p.color), lineal(PALETA[t % PALETA.length]), lineal(t % 3 ? p.roof : PALETA[(t * 7) % PALETA.length]), TONOS[4], TONOS[5]], letra = p.seed % LETRAS.length;
      V.set(K.uv.subarray(a * 2, b * 2), o * 2); D.set(K.dat.subarray(a * 4, b * 4), o * 4);
      for (let i = a; i < b; i++, o++) {
        const x = K.pos[i * 3] * kx, z0 = K.pos[i * 3 + 2], z = z0 > -1 ? z0 : -1 + (z0 + 1) * kz, nx = K.nor[i * 3], nz = K.nor[i * 3 + 2], q = tonos[K.dat[i * 4 + 1]] || 0;
        P[o * 3] = p.x + x * c + z * s; P[o * 3 + 1] = K.pos[i * 3 + 1]; P[o * 3 + 2] = p.z - x * s + z * c; N[o * 4] = nx * c + nz * s; N[o * 4 + 1] = K.nor[i * 3 + 1]; N[o * 4 + 2] = nz * c - nx * s;
        C[o * 4] = q ? q[0] * 255 : 255; C[o * 4 + 1] = q ? q[1] * 255 : 255; C[o * 4 + 2] = q ? q[2] * 255 : 255; C[o * 4 + 3] = letra;
      }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(indiceDe(THREE, caras)); g.setDrawRange(0, caras * 6); g.userData.comun = true;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(V, 2)); g.setAttribute('dat', new THREE.BufferAttribute(D, 4)); g.setAttribute('tono', new THREE.BufferAttribute(C, 4, true));
    const m = new THREE.Mesh(g, matKit(THREE)); m.receiveShadow = true; m.castShadow = !menudo; if (menudo) { m.layers.set(DE_FRENTE); m.userData.menudo = true; } else m.userData.casa = true; grupo.add(m);
  }
  return grupo;
}

// Palmas y árboles: de cerca con todas sus hojas; de lejos, una de cada tres y
// más grande. En los reflejos salen los de lejos.
const formas = {};
function planta(THREE, nombre, lejos) {
  const id = nombre + lejos; if (formas[id]) return formas[id];
  const K = KIT[nombre], hojas = K.quads - K.base, paso = lejos ? 4 : 1, caras = K.base + Math.ceil(hojas / paso), n = caras * 4, P = new Float32Array(n * 3), N = new Int8Array(n * 4), V = new Int16Array(n * 2), D = new Uint8Array(n * 4), C = new Uint8Array(n * 4); let o = 0;
  for (let q = 0; q < K.quads; q += q < K.base ? 1 : paso) {
    const i0 = q * 4, m = [0, 0, 0]; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) m[j] += K.pos[(i0 + i) * 3 + j] / 4;
    for (let i = i0; i < i0 + 4; i++, o++) { const e = q >= K.base && lejos ? 1.95 : 1, t = TONOS[K.dat[i * 4 + 1]]; for (let j = 0; j < 3; j++) { P[o * 3 + j] = m[j] + (K.pos[i * 3 + j] - m[j]) * e; N[o * 4 + j] = K.nor[i * 3 + j]; C[o * 4 + j] = t ? t[j] * 255 : 255; } V.set(K.uv.subarray(i * 2, i * 2 + 2), o * 2); D.set(K.dat.subarray(i * 4, i * 4 + 4), o * 4); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(indiceDe(THREE, caras)); g.setDrawRange(0, caras * 6);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(V, 2)); g.setAttribute('dat', new THREE.BufferAttribute(D, 4)); g.setAttribute('tono', new THREE.BufferAttribute(C, 4, true));
  return (formas[id] = g);
}
export function buildPlants(THREE, tipo, list) {
  const g = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const k of [1, 2]) {
    const mias = list.filter((t) => (Math.floor(Math.abs(t.x * 3.1 + t.z * 1.7)) % 2) + 1 === k); if (!mias.length) continue;
    for (const lejos of [false, true]) {
      const m = new THREE.InstancedMesh(planta(THREE, `${tipo}${k}`, lejos), matKit(THREE), mias.length);
      mias.forEach((t, i) => { q.setFromAxisAngle(up, t.rot); m.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, t.y || 0, t.z), q, new THREE.Vector3(t.s, t.s, t.s))); });
      m.receiveShadow = true; m.castShadow = true; m.computeBoundingSphere(); m.layers.set(lejos ? EN_REFLEJO : DE_FRENTE); m.userData.planta = lejos ? 'lejos' : 'cerca'; g.add(m);
    }
  }
  // De cerca se ve la buena; de lejos, la ligera.
  g.userData.cerca = (si) => { for (const m of g.children) { if (m.userData.planta === 'cerca') m.visible = si; else if (si) m.layers.disable(DE_FRENTE); else m.layers.enable(DE_FRENTE); } };
  return g;
}
