// Lo que hace que el carro parezca pintado de verdad: barniz que refleja la calle
// que tiene alrededor, capó y techo de otro color, vinilos y neón.
import { prepara } from './luz.js';

// El color de la chapa: capó y techo aparte, y dos vinilos que envuelven el
// carro entero (por los lados se miran de perfil; por arriba, desde el cielo).
const CHAPA = `
#include <color_fragment>
{
  vec3 nc = normalize( vObjN );
  if ( uZonas.x > 0.5 && vObj.z > uMedidas.x && nc.y > 0.42 && vObj.y > 0.6 && abs( vObj.x ) < 0.80 ) diffuseColor.rgb = uCapo;
  if ( uZonas.y > 0.5 && vObj.y > uMedidas.y && vObj.z < uMedidas.x ) diffuseColor.rgb = uTecho;
  bool lado = abs( nc.x ) > 0.62;
  vec2 uvV = vec2( vObj.z / 4.7 + 0.5, lado ? ( vObj.y - 0.20 ) / 0.92 : vObj.x / 2.0 + 0.5 );
  vec2 espejo = vec2( vObj.x > 0.0 ? 0.94 - uvV.x : uvV.x, uvV.y );
  float cabe = step( 0.0, uvV.y ) * step( uvV.y, 1.0 );
  float a1 = texture2D( uVin1, uTexto.x > 0.5 ? espejo : uvV ).a * cabe * ( uTexto.x > 0.5 && ! lado ? 0.0 : 1.0 );
  float a2 = texture2D( uVin2, uTexto.y > 0.5 ? espejo : uvV ).a * cabe * ( uTexto.y > 0.5 && ! lado ? 0.0 : 1.0 );
  diffuseColor.rgb = mix( diffuseColor.rgb, uVin1C, a1 );
  diffuseColor.rgb = mix( diffuseColor.rgb, uVin2C, a2 );
}`;
const FINAL = `
{
  float filo = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 2.0 );
  outgoingLight = mix( outgoingLight, outgoingLight.gbr * 1.25, uPerla * smoothstep( 0.05, 0.7, filo ) );
  outgoingLight += ( diffuseColor.rgb * 1.6 + 0.12 ) * uNeon * smoothstep( 0.95, 0.1, vObj.y );
}
#include <opaque_fragment>`;
const REFLEJO = `#include <lights_fragment_maps>
#ifdef USE_CLEARCOAT
if ( uMio > 0.5 ) { vec3 R = inverseTransformDirection( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix ); clearcoatRadiance = textureLod( uCubo, R, 0.6 ).rgb * 1.1; }
#endif`;

export function vestirMateriales(THREE, mats, medidas = [0.8, 1.16]) {
  const u = { uMio: { value: 0 }, uMedidas: { value: new THREE.Vector2(...medidas) },
    uNeon: { value: new THREE.Color(0) }, uPerla: { value: 0 }, uZonas: { value: new THREE.Vector2() }, uTexto: { value: new THREE.Vector2() }, uCapo: { value: new THREE.Color() }, uTecho: { value: new THREE.Color() }, uVin1: { value: null }, uVin2: { value: null }, uVin1C: { value: new THREE.Color() }, uVin2C: { value: new THREE.Color() } };
  for (const [name, m] of Object.entries(mats)) {
    if (!m.isMeshStandardMaterial) continue;
    const chapa = name === 'paint', brilla = m.isMeshPhysicalMaterial;
    prepara(m, 'carro-' + (chapa ? 'chapa' : brilla ? 'barniz' : m.vertexColors ? 'lejos' : 'liso'), (s) => {
      Object.assign(s.uniforms, u);
      if (brilla) s.fragmentShader = 'uniform samplerCube uCubo; uniform float uMio;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', REFLEJO);
      if (!chapa) return;
      s.vertexShader = 'varying vec3 vObj; varying vec3 vObjN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;');
      s.fragmentShader = 'varying vec3 vObj; varying vec3 vObjN; uniform vec3 uNeon; uniform float uPerla; uniform vec2 uZonas, uTexto, uMedidas; uniform vec3 uCapo, uTecho, uVin1C, uVin2C; uniform sampler2D uVin1, uVin2;\n' + s.fragmentShader.replace('#include <color_fragment>', CHAPA).replace('#include <opaque_fragment>', FINAL);
    });
  }
  return u;
}
