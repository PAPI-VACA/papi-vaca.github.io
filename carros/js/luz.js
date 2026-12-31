// La luz del juego: cielo con sus montes, sol con sombras de verdad, faroles y
// faros, lo que se refleja en el piso y en la chapa, y el revelado de la imagen
// (resplandor, barrido de velocidad y color). Todo se dibuja con más rango del
// que cabe en la pantalla y al final se revela, como una foto.
const NL = 5;                    // faroles que alumbran de verdad a la vez
const ELEV = (17 * Math.PI) / 180, GIRO = 0.977, AZ = (118 * Math.PI) / 180 - GIRO;
export const SOL = { x: Math.sin(AZ) * Math.cos(ELEV), y: Math.sin(ELEV), z: -Math.cos(AZ) * Math.cos(ELEV) };

// Capas: 0 se ve siempre; 1, solo de frente; 2, solo en los reflejos.
export const DE_FRENTE = 1, EN_REFLEJO = 2;

const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
// Lo que comparten todos los materiales. Los valores los rellena crearLuz.
export const U = {
  uNoche: { value: 0 }, uSol: { value: null }, uNiebla: { value: null }, uSolN: { value: null }, uDens: { value: 0.0012 }, uFar: { value: null }, uFarC: { value: null }, uFarI: { value: 0 },
  uCar: { value: null }, uDir: { value: null }, uHaz: { value: 0 }, uMoja: { value: 0 }, uT: { value: 0 }, uBarato: { value: 0 }, tRuido: { value: null }, uCubo: { value: null },
};
void v3;

const COMUN = `
uniform float uNoche,uDens,uFarI,uHaz,uMoja,uT; uniform vec3 uSol,uNiebla,uSolN,uFarC,uCar,uDir; uniform vec3 uFar[${NL}]; varying vec3 vMundo;
float azar(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
uniform sampler2D tRuido; uniform float uBarato;
float nubes(vec2 p){ return texture2D(tRuido,p/64.).r; }
`;
const LUCES = `
if(uFarI>0.){ vec3 Vw=normalize(cameraPosition-vMundo), Nw=normalize((vec4(normal,0.)*viewMatrix).xyz);
 float a2=max(roughnessFactor*roughnessFactor,.02); a2*=a2;
 for(int i=0;i<${NL};i++){ vec3 L=uFar[i]-vMundo; float d2=dot(L,L); L/=sqrt(d2); float cono=smoothstep(.12,.70,L.y); float E=uFarI*cono/(d2+3.); float nl=max(dot(Nw,L),0.); vec3 H=normalize(L+Vw); float nh=max(dot(Nw,H),0.); float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
  E*=smoothstep(105.,70.,sqrt(d2)); reflectedLight.directDiffuse+=uFarC*E*nl*material.diffuseColor*.3183; reflectedLight.directSpecular+=uFarC*E*nl*min(D,60.)*.06; }
 vec3 L=uCar+vec3(0.,.62,0.)+uDir*2.0-vMundo; float dl=length(L); L/=dl; float haz=0.; vec3 dl2=-L; float frente=dot(dl2,uDir); vec3 lat=vec3(uDir.z,0.,-uDir.x); float s=dot(dl2,lat)/max(frente,.01); float up=dl2.y/max(frente,.01);
 for(int k=-1;k<2;k+=2) haz+=exp(-pow((s-float(k)*.10)/.17,2.))*exp(-pow((up+.035)/.07,2.)); haz*=step(0.,frente)*uHaz/(dl*dl*.05+2.);
 reflectedLight.directDiffuse+=vec3(.92,.96,1.)*haz*max(dot(Nw,L)*.65+.35,0.)*material.diffuseColor*.3183; }
`;
const NIEBLA = `
{ vec3 r=vMundo-cameraPosition; float d=length(r); r/=d; float f=1.-exp(-d*uDens*mix(1.,.65,clamp(r.y*4.,0.,1.))); float s=pow(max(dot(r,uSol),0.),6.); gl_FragColor.rgb=mix(gl_FragColor.rgb,uNiebla+uSolN*s,f); }
`;

// Enchufa un material normal a esta luz. `clave` distingue los que cambian el
// sombreador; los iguales lo comparten.
export function prepara(m, clave, mas = () => {}) {
  const basico = m.isMeshBasicMaterial || m.isLineBasicMaterial || m.isPointsMaterial;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vMundo;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvMundo=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvMundo=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
    s.fragmentShader = COMUN + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (basico ? '' : LUCES)).replace('#include <fog_fragment>', m.fog === false ? '' : NIEBLA);
    mas(s);
  };
  m.customProgramCacheKey = () => `luz-${clave}-${m.fog}`;
  return m;
}

// Un letrero: de noche se enciende.
export const letrero = (THREE, map, o = {}) => prepara(new THREE.MeshStandardMaterial({ map, roughness: 0.55, ...o }), 'letrero', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(uNoche*.95);'); });

// El ruido se calcula una vez y se guarda: en cada punto basta con mirarlo.
function texturaRuido(THREE) {
  const n = 512, per = 64, A = Array.from({ length: 4 }, (_, k) => { let s = 77 + k; return Float32Array.from({ length: (per << k) ** 2 }, () => (s = (s * 16807) % 2147483647) / 2147483647); }), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (let k = 0; k < 4; k++) { const P = per << k, fx = (x / n) * P, fy = (y / n) * P, i = Math.floor(fx), j = Math.floor(fy); let a = fx - i, b = fy - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const g = (u, w) => A[k][(w % P) * P + (u % P)]; v += ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b) * [0.5, 0.27, 0.15, 0.08][k]; }
    d.fill(v * 255, (y * n + x) * 4, (y * n + x) * 4 + 4);
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export async function crearLuz(THREE, renderer, scene, camera) {
  const V3 = THREE.Vector3, col = (...c) => new THREE.Color(...c);
  U.uSol.value = new V3(SOL.x, SOL.y, SOL.z); U.uNiebla.value = col(); U.uSolN.value = col(); U.uFar.value = Array.from({ length: NL }, () => new V3(0, -99, 0)); U.uFarC.value = col(1, 0.62, 0.28); U.uCar.value = new V3(0, -99, 0); U.uDir.value = new V3(0, 0, 1);
  U.tRuido.value = texturaRuido(THREE);
  camera.layers.enable(DE_FRENTE);
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;

  // ------------------------------------------------------------- el cielo
  const foto = await createImageBitmap(await (await fetch('./texturas/cielo.webp')).blob(), { colorSpaceConversion: 'none' });
  const tCielo = new THREE.Texture(foto); Object.assign(tCielo, { wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, flipY: false, needsUpdate: true });
  const cieloMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, tCielo: { value: tCielo }, uGiro: { value: GIRO }, uDisco: { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; varying vec3 vMundo_; uniform sampler2D tCielo; uniform float uGiro,uDisco;` + COMUN.replace('varying vec3 vMundo;', '') + `
  void main(){ vec3 d=normalize(vD); float az=atan(d.x,-d.z)+uGiro; float u=fract(.5+az/6.28318); float e=asin(clamp(d.y,-1.,1.)); vec3 q=textureGrad(tCielo,vec2(u,.5-max(e,.004)/3.14159),vec2(dFdx(vD.x)*.16,0.),vec2(0.,dFdy(e)/3.14159)).rgb; vec3 c=q*q*q*4.;
   if(uNoche>.5){ float l=dot(c,vec3(.3,.5,.2)); float nub=clamp(1.-c.b/max(c.r,.001)*.62,0.,1.); vec3 n=vec3(.0055,.0085,.020)*(.5+1.6*l)+vec3(.020,.012,.009)*nub*(1.-d.y); n+=vec3(.11,.055,.022)*exp(-max(d.y,0.)*13.); 
     vec2 g=vec2(az*90.,e*110.); float s=azar(floor(g)); vec2 f=fract(g)-.5; n+=step(.988,s)*exp(-dot(f,f)*190.)*.8*fract(s*917.)*smoothstep(.12,.5,d.y)*(1.-nub); c=n; }
   else { float s=max(dot(d,uSol),0.); c+=uDisco*(vec3(1.,.78,.5)*(pow(s,900.)*7.+pow(s,60.)*.45)+vec3(1.,.9,.75)*smoothstep(.99990,.99996,s)*120.); }
   if(d.y<0.) c=mix(c,(uNoche>.5?vec3(.010,.008,.007):vec3(.16,.14,.115)),smoothstep(0.,-.03,d.y));
   gl_FragColor=vec4(c,1.); }` });
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), cieloMat); cielo.frustumCulled = false; cielo.renderOrder = 50; scene.add(cielo);
  scene.fog = new THREE.FogExp2(0, 0.001);

  // ---------------------------------------------------------------- el sol
  const sol = new THREE.DirectionalLight(0xffc78c, 5.6), MITAD = 74; sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -MITAD, right: MITAD, top: MITAD, bottom: -MITAD, near: 1, far: 330 }); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.05; scene.add(sol, sol.target);
  const pm = new THREE.PMREMGenerator(renderer), envs = {};

  // El haz de los faros de los demás y el halo de los faroles.
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [t, a] of [[0, 1], [0.25, 0.4], [0.6, 0.09], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const aditivo = { map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
  const conoGeo = new THREE.PlaneGeometry(7.5, 17); conoGeo.rotateX(-Math.PI / 2); conoGeo.translate(0, 0.06, 10);
  const haces = new THREE.InstancedMesh(conoGeo, new THREE.MeshBasicMaterial({ ...aditivo, color: col(0.16, 0.17, 0.18) }), 8); haces.frustumCulled = false; haces.renderOrder = 22; haces.count = 0; scene.add(haces);
  const halos = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ ...aditivo, color: col(0.5, 0.3, 0.13), size: 4.2 })); halos.frustumCulled = false; halos.renderOrder = 60; halos.visible = false; scene.add(halos);

  // -------------------------------------------------------------- reflejos
  const cubo = new THREE.WebGLCubeRenderTarget(192, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), camCubo = new THREE.CubeCamera(0.6, 700, cubo);
  for (const c of [camCubo, ...camCubo.children]) { c.layers.set(0); c.layers.enable(EN_REFLEJO); }
  const vacio = new THREE.WebGLCubeRenderTarget(1).texture;
  U.uCubo.value = cubo.texture;
  const espejo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  Object.assign(U, { tEsp: { value: espejo.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uHayEsp: { value: 0 } });
  const camR = new THREE.PerspectiveCamera(), o = new V3(), arr = new V3();

  // ----------------------------------------------------------- el revelado
  const cuadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), camP = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), escP = new THREE.Scene(); escP.add(cuadro); cuadro.frustumCulled = false;
  const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', pasa = (m, a) => { cuadro.material = m; renderer.setRenderTarget(a); renderer.render(escP, camP); }, plano = { vertexShader: VS, depthTest: false, depthWrite: false };
  const baja = new THREE.ShaderMaterial({ ...plano, uniforms: { t: { value: null }, p: { value: new THREE.Vector2() }, pri: { value: 0 } }, fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 p; uniform float pri; vec3 s(vec2 o){ vec3 c=min(texture2D(t,u+o*p).rgb,vec3(40.)); if(pri>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.9,2.6,l)/(1.+l*.10);} return c; } void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(-1.))+s(vec2(1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625,1.); }' });
  const sube = new THREE.ShaderMaterial({ ...plano, blending: THREE.AdditiveBlending, transparent: true, uniforms: { t: { value: null }, p: { value: new THREE.Vector2() } }, fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=texture2D(t,u+vec2(i,j)*p*1.2).rgb*(i==0?2.:1.)*(j==0?2.:1.); gl_FragColor=vec4(c/16.*.95,1.); }' });
  const post = new THREE.ShaderMaterial({ ...plano, uniforms: { t: { value: null }, b: { value: null }, uExpo: { value: 1 }, uVel: { value: 0 }, uBri: { value: 0.075 }, uFuga: { value: new THREE.Vector2(0.5, 0.5) }, uMio: { value: new THREE.Vector4(0.5, 0.3, 0.1, 0.1) }, uAsp: { value: 2 } }, fragmentShader: `varying vec2 u; uniform sampler2D t,b; uniform float uExpo,uVel,uAsp,uBri; uniform vec2 uFuga; uniform vec4 uMio;
 vec3 agx(vec3 v){ const mat3 a=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); v=a*v; v=clamp((log2(max(v,1e-6))+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.22)); l=dot(v,vec3(.2126,.7152,.0722)); v=l+1.30*(v-l); const mat3 i=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return i*v; }
 // Lo que pasa rápido se barre hacia los lados; tu carro, no.
 void main(){ vec2 d=u-uFuga; float r=length(d*vec2(uAsp,1.)); vec2 m=(u-uMio.xy)/uMio.zw; float fuera=smoothstep(.85,1.5,length(m)); float fu=uVel*smoothstep(.14,.95,r)*fuera; vec3 c=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
  if(fu>.0015){ float n=0.; for(int i=0;i<6;i++){ vec2 q=u-d*fu*(float(i)+j)/6.; vec2 k=(q-uMio.xy)/uMio.zw; float w=i==0?1.:step(1.,length(k)); c+=min(texture2D(t,q).rgb,vec3(30.))*w; n+=w; } c/=n; } else c=texture2D(t,u).rgb;
  c+=texture2D(b,u).rgb*uBri; c*=uExpo; c*=1.-.32*smoothstep(.35,1.25,length((u-.5)*vec2(1.5,1.2))); c=agx(c); c+=(j-.5)*.014; gl_FragColor=vec4(clamp(c,0.,1.),1.); }` });
  let rt = null, br = [], W = 4, H = 4, ef = {}, fr = 0, msaa = 4;
  function talla(w, h) {
    if (w === W && h === H && rt && rt.samples === msaa) return;
    W = w; H = h; rt?.dispose(); for (const r of br) r.dispose();
    rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: msaa }); br = [];
    for (let i = 0, a = w >> 1, b = h >> 1; i < 6; i++, a >>= 1, b >>= 1) br.push(new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), { type: THREE.HalfFloatType }));
    const k = ef.espejo || 0.4; espejo.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); U.uRes.value.set(w, h); post.uniforms.uAsp.value = w / h;
  }
  function revela(vel, expo) {
    let e = rt.texture;
    br.forEach((r, i) => { baja.uniforms.t.value = e; baja.uniforms.pri.value = i ? 0 : 1; baja.uniforms.p.value.set(0.5 / r.width, 0.5 / r.height); pasa(baja, r); e = r.texture; });
    renderer.autoClear = false;
    for (let i = br.length - 1; i > 0; i--) { sube.uniforms.t.value = br[i].texture; sube.uniforms.p.value.set(1 / br[i].width, 1 / br[i].height); pasa(sube, br[i - 1]); }
    renderer.autoClear = true;
    Object.assign(post.uniforms.uVel, { value: vel }); post.uniforms.uExpo.value = expo; post.uniforms.t.value = rt.texture; post.uniforms.b.value = br[0].texture; pasa(post, null);
  }

  let faroles = [], expo = 1.4;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), uno = new V3(1, 1, 1), c = new V3();
  const api = {
    noche: false, sol, cielo, U,
    // La hora: la tarde después de llover, o la noche mojada y encendida.
    poner(hora) {
      const n = api.noche = hora === 'noche';
      U.uNoche.value = n ? 1 : 0; sol.color.set(n ? 0x8fa8ff : 0xffc78c); sol.intensity = n ? 0.07 : 5.6; sol.shadow.intensity = n ? 0 : 1; U.uFarI.value = n ? 260 : 0; U.uHaz.value = n ? 95 : 0; U.uMoja.value = n ? 0.92 : 0.26;
      U.uNiebla.value.setRGB(...(n ? [0.022, 0.016, 0.018] : [0.36, 0.42, 0.52])); U.uSolN.value.setRGB(...(n ? [0, 0, 0] : [0.62, 0.4, 0.2])); U.uDens.value = n ? 0.0026 : 0.0011; scene.fog.color.copy(U.uNiebla.value); scene.fog.density = U.uDens.value;
      if (!envs[hora]) { const s = new THREE.Scene(); cieloMat.uniforms.uDisco.value = 0; s.add(cielo); envs[hora] = pm.fromScene(s, 0, 0.1, 100).texture; cieloMat.uniforms.uDisco.value = 1; scene.add(cielo); }
      scene.environment = envs[hora]; scene.environmentIntensity = n ? 2.4 : 1.1; expo = n ? 2.0 : 1.4; halos.visible = n; haces.count = 0; fr = 0;
    },
    // Los faroles de la pista que toque: [x, y, z] de cada foco.
    mundo(track, trackMesh) { faroles = (trackMesh.userData.faroles || []).map((f) => new V3(...f)); halos.geometry.dispose(); halos.geometry = new THREE.BufferGeometry().setFromPoints(faroles); },
    faros(meshes) { let n = 0; if (api.noche) for (const m of meshes) { if (!m.visible || n >= 8) continue; q.setFromAxisAngle(up, m.rotation.y); haces.setMatrixAt(n++, m4.compose(m.position, q, uno)); } haces.count = n; if (n) haces.instanceMatrix.needsUpdate = true; },
    // Qué se puede permitir el teléfono.
    efectos(e) { const antes = ef.espejo; ef = e; msaa = e.msaa ?? 4; const s = e.sombra ?? 2048; if (sol.shadow.mapSize.x !== s && s) { sol.shadow.mapSize.set(s, s); sol.shadow.map?.dispose(); sol.shadow.map = null; } if (rt) { const w = W, h = H; if (antes !== e.espejo || rt.samples !== msaa) { W = 0; talla(w, h); } } },
    talla,
    // La carrera. `mio`: tu carro; `vel`: de 0 a 1, cuánto se barre.
    render(cam, mio, { vel = 0, quieto = false } = {}) {
      renderer.info.reset(); U.uT.value = performance.now() / 1000;
      const h = mio.rotation.y, dx = Math.sin(h), dz = Math.cos(h), p = mio.position, hay = mio.parent === scene;
      U.uCar.value.set(p.x, hay ? 0 : -99, p.z); U.uDir.value.set(dx, 0, dz);
      cam.updateMatrixWorld();
      // Las sombras siguen al carro a saltos de un punto, para que no tiemblen.
      cam.getWorldDirection(o); o.y = 0; o.normalize(); c.set(cam.position.x + o.x * 46, 0, cam.position.z + o.z * 46); const g = (2 * MITAD) / sol.shadow.mapSize.x; c.x = Math.round(c.x / g) * g; c.z = Math.round(c.z / g) * g; sol.target.position.copy(c); sol.position.set(c.x + SOL.x * 170, SOL.y * 170, c.z + SOL.z * 170); 
      if (api.noche && faroles.length) { const F = faroles.map((f) => [f.distanceToSquared(c), f]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < NL; i++) U.uFar.value[i].copy(F[Math.min(i, F.length - 1)][1]); }
      // De noche no se recalculan: la luna no llega a marcarlas.
      const sombras = (v) => { renderer.shadowMap.autoUpdate = v && !(api.noche && fr > 0); };
      sombras(false); U.uHayEsp.value = 0; U.uBarato.value = 1;
      // Lo que se refleja en la chapa: una cara del cubo en cada cuadro.
      if (ef.cubo !== false && hay) {
        // Mientras se pinta el reflejo, nadie puede estar mirándolo.
        U.uCubo.value = vacio; const v = mio.visible; mio.visible = false; camCubo.position.set(p.x, 0.95, p.z); camCubo.updateMatrixWorld();
        if (fr < 1 || quieto) { camCubo.update(renderer, scene); } else { const k = fr % 6; cubo.texture.generateMipmaps = k === 5; renderer.setRenderTarget(cubo, k); renderer.clear(); renderer.render(scene, camCubo.children[k]); }
        mio.visible = v; U.uCubo.value = cubo.texture;
      }
      // Lo que se refleja en el piso: la escena vista desde debajo del asfalto.
      if (ef.espejo && U.uMoja.value > 0.01) {
        camR.fov = cam.fov; camR.aspect = cam.aspect; camR.near = cam.near; camR.far = 900; camR.updateProjectionMatrix(); camR.projectionMatrix.elements[0] = cam.projectionMatrix.elements[0]; camR.projectionMatrixInverse.copy(camR.projectionMatrix).invert(); camR.layers.set(0); camR.layers.enable(EN_REFLEJO);
        camR.position.set(cam.position.x, -cam.position.y, cam.position.z); cam.getWorldDirection(o); arr.set(0, 1, 0).applyQuaternion(cam.quaternion); camR.up.set(arr.x, -arr.y, arr.z); camR.lookAt(camR.position.x + o.x, camR.position.y - o.y, camR.position.z + o.z); camR.updateMatrixWorld();
        const tapan = []; scene.traverse((x) => { if (x.userData.asfalto && x.visible) { x.visible = false; tapan.push(x); } });
        renderer.setRenderTarget(espejo); renderer.clear(); renderer.render(scene, camR); for (const x of tapan) x.visible = true; U.uHayEsp.value = 1;
      }
      sombras(true); U.uBarato.value = 0; fr++;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
      o.set(p.x + dx * 200, 1.5, p.z + dz * 200).project(cam); post.uniforms.uFuga.value.set(o.x * 0.5 + 0.5, o.y * 0.5 + 0.5);
      const lejos = Math.max(2, cam.position.distanceTo(p)), alto = 1.05 / (lejos * Math.tan((cam.fov * Math.PI) / 360)) / 1.15; o.set(p.x, 0.68, p.z).project(cam); post.uniforms.uMio.value.set(o.x * 0.5 + 0.5, o.y * 0.5 + 0.5, (alto * 1.65) / cam.aspect, alto);
      revela(vel, expo);
    },
    // El garaje tiene sus propias luces: ni niebla, ni faroles, ni piso mojado.
    renderGaraje(esc, cam, exp = 1.25) {
      renderer.info.reset(); const a = { d: U.uDens.value, f: U.uFarI.value, h: U.uHaz.value, n: U.uNoche.value, m: U.uMoja.value }; U.uDens.value = U.uFarI.value = U.uHaz.value = U.uNoche.value = U.uHayEsp.value = U.uMoja.value = 0;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(esc, cam); revela(0, exp);
      U.uDens.value = a.d; U.uFarI.value = a.f; U.uHaz.value = a.h; U.uNoche.value = a.n; U.uMoja.value = a.m;
    },
    entorno: (esc) => pm.fromScene(esc, 0.02, 0.1, 100).texture,
    get rt() { return rt; },
  };
  return api;
}
