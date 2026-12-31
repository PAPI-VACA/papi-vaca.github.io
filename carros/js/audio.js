// El sonido se genera aquí mismo: ni un archivo que descargar. Nada existe
// hasta que el jugador toca la pantalla, porque Safari no deja sonar antes, y
// el juego entero funciona igual aunque el sonido no arranque nunca.

// La caja de cambios que se oye: las vueltas suben dentro de cada marcha y
// caen al meter la siguiente. `f` es la velocidad sobre la punta, de 0 a 1.
import { marcha } from './car.js';
export const GEARS = 6;
export const gearFor = (f) => { const { marcha: gear, rpm } = marcha(Math.max(0, Math.min(1, f))); return { gear, rpm: Math.min(1, rpm) }; };

export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null;
  let ready = false;
  let muted = false;
  let ultimaOrden = -1;

  const api = {
    get ready() { return ready; },
    get muted() { return muted; },
    unlock, engineSound, play, setMuted, quiet, musica, golpe, setMusica,
  };

  // Safari deja el audio parado si el primer intento no cuenta como toque, o
  // después de una llamada o de cambiar de app: se reintenta en cada toque.
  const reanudar = () => { if (ctx && ctx.state !== 'running' && ctx.resume) ctx.resume().catch(() => {}); };

  function unlock() {
    if (ready) { reanudar(); return true; }
    try {
      // En iPhone, esto hace que suene aunque el interruptor esté en silencio.
      if (typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch { /* da igual: es un extra */ }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      engine = crearMotor();
      ready = true;
      reanudar();
      return true;
    } catch {
      ctx = null; master = null; engine = null; ready = false;
      return false;     // sin sonido, pero el juego sigue
    }
  }

  // Motor de explosiones: tres osciladores (el grave del cilindraje, su doble y
  // un temblor) pasados por un filtro que se abre al pisar el gas.
  function crearMotor() {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass'; filtro.frequency.value = 500; filtro.Q.value = 6;
    filtro.connect(gain); gain.connect(master);
    const voz = (type, vol) => {
      const o = ctx.createOscillator(); o.type = type;
      const g = ctx.createGain(); g.gain.value = vol;
      o.connect(g); g.connect(filtro); o.start();
      return o;
    };
    const { vf, viento } = crearViento();
    return { gain, filtro, vf, viento, a: voz('sawtooth', 0.7), b: voz('square', 0.3), c: voz('sawtooth', 0.45) };
  }

  // El viento: soplido que sube con el cuadrado de la velocidad.
  function crearViento() {
    if (!ctx.createBuffer) return {};
    const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * 0.96 + (Math.random() * 2 - 1) * 0.28; d[i] = v; }
    const src = ctx.createBufferSource(), vf = ctx.createBiquadFilter(), viento = ctx.createGain(); src.buffer = buf; src.loop = true; vf.type = 'bandpass'; vf.frequency.value = 500; vf.Q.value = 0.5; viento.gain.value = 0; src.connect(vf); vf.connect(viento); viento.connect(master); src.start();
    return { vf, viento };
  }

  function engineSound(fraction = 0, load = 0) {
    if (!ready || muted) return;
    // Con veinte órdenes por segundo basta: cada cuadro serían miles en cola.
    if (ctx.currentTime - ultimaOrden < 0.05 && ctx.currentTime >= ultimaOrden) return;
    ultimaOrden = ctx.currentTime;
    const { rpm } = gearFor(fraction);
    const base = 30 + rpm * 150;
    const t = ctx.currentTime;
    engine.a.frequency.setTargetAtTime(base, t, 0.04);
    engine.b.frequency.setTargetAtTime(base * 2.01, t, 0.04);
    engine.c.frequency.setTargetAtTime(base * 0.5, t, 0.04);
    engine.filtro.frequency.setTargetAtTime(300 + rpm * 1500 + load * 900, t, 0.06);
    engine.gain.gain.setTargetAtTime(0.05 + rpm * 0.07 + load * 0.05, t, 0.08);
    const f = Math.min(1.2, fraction); if (engine.viento) { engine.viento.gain.setTargetAtTime(f * f * 0.22, t, 0.15); engine.vf.frequency.setTargetAtTime(350 + f * 1100, t, 0.15); }
  }

  const RECETAS = {
    punto:   { tipo: 'tono', freq: 990, fin: 1480, dur: 0.12, vol: 0.32 },
    agua:    { tipo: 'ruido', dur: 0.3, vol: 0.5, filtro: 2200 },
    bocina:  { tipo: 'tono', freq: 330, fin: 318, dur: 0.7, vol: 0.6 },
    globo:   { tipo: 'ruido', dur: 0.09, vol: 0.8, filtro: 5200 },
    risa:    { tipo: 'tono', freq: 700, fin: 1250, dur: 0.14, vol: 0.35 },
    clic:    { tipo: 'tono', freq: 620, fin: 880, dur: 0.07, vol: 0.28 },
    compra:  { tipo: 'tono', freq: 520, fin: 1560, dur: 0.32, vol: 0.45 },
    no:      { tipo: 'tono', freq: 240, fin: 150, dur: 0.22, vol: 0.4 },
    caja:    { tipo: 'tono', freq: 880, fin: 1320, dur: 0.16, vol: 0.5 },
    turbo:   { tipo: 'tono', freq: 220, fin: 980, dur: 0.45, vol: 0.5 },
    golpe:   { tipo: 'ruido', dur: 0.38, vol: 0.6, filtro: 900 },
    derrape: { tipo: 'ruido', dur: 0.22, vol: 0.25, filtro: 2600 },
    misil:   { tipo: 'tono', freq: 1200, fin: 300, dur: 0.5, vol: 0.4 },
    cuenta:  { tipo: 'tono', freq: 440, fin: 440, dur: 0.18, vol: 0.5 },
    salida:  { tipo: 'tono', freq: 880, fin: 880, dur: 0.4, vol: 0.6 },
    vuelta:  { tipo: 'tono', freq: 660, fin: 990, dur: 0.25, vol: 0.45 },
    meta:    { tipo: 'tono', freq: 523, fin: 1046, dur: 0.8, vol: 0.6 },
  };

  function play(name) {
    if (!ready || muted) return false;
    const r = RECETAS[name];
    if (!r) return false;
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(r.vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + r.dur);
    gain.connect(master);
    if (r.tipo === 'tono') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(r.freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, r.fin), t + r.dur);
      osc.connect(gain);
      osc.start(t); osc.stop(t + r.dur + 0.02);
    } else {
      const n = Math.floor(ctx.sampleRate * r.dur);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = r.filtro || 1200;
      src.connect(filtro); filtro.connect(gain);
      src.start(t);
    }
    return true;
  }

  // ---- La música, generada: dembow, bajo y un arpegio de sintetizador. Se
  // programa medio segundo por delante para que no dependa de los cuadros.
  const TEMAS = {
    garaje: { bpm: 94, tono: 45, acordes: [0, -4, -7, -5], vol: 0.5, arpa: 0.5, filtro: 1500 },
    carrera: { bpm: 118, tono: 43, acordes: [0, 0, -4, -2], vol: 0.62, arpa: 1, filtro: 3000 },
    jefe: { bpm: 128, tono: 41, acordes: [0, 1, 0, -2], vol: 0.68, arpa: 1, filtro: 3600 },
  };
  let tema = null, paso = 0, cuando = 0, conMusica = true, busMusica = null, ultimoBombo = -9;
  const bombos = [];
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function nota(tipo, f, t, dur, vol, filtro) {
    const o = ctx.createOscillator(), g = ctx.createGain(), q = ctx.createBiquadFilter();
    o.type = tipo; o.frequency.setValueAtTime(f, t); q.type = 'lowpass'; q.frequency.setValueAtTime(filtro, t); q.frequency.exponentialRampToValueAtTime(Math.max(120, filtro * 0.35), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(q); q.connect(g); g.connect(busMusica); o.start(t); o.stop(t + dur + 0.03);
  }
  let ruidoBuf = null;
  function ruido(t, dur, vol, corte, tipo = 'highpass') {
    if (!ruidoBuf) { ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruidoBuf; q.type = tipo; q.frequency.value = corte; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(q); q.connect(g); g.connect(busMusica); s.start(t); s.stop(t + dur);
  }
  function bombo(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11); g.gain.setValueAtTime(0.95, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24); o.connect(g); g.connect(busMusica); o.start(t); o.stop(t + 0.26); bombos.push(t); }
  const ARPA = [0, 7, 12, 15, 12, 7, 19, 12, 0, 7, 15, 12, 22, 19, 15, 7];
  function musica(cual) {                       // se llama en cada cuadro
    if (!ready || muted || !conMusica || !cual) { if (tema) { tema = null; if (busMusica) busMusica.gain.setTargetAtTime(0, ctx.currentTime, 0.12); } return; }
    if (!busMusica) { busMusica = ctx.createGain(); busMusica.gain.value = 0; busMusica.connect(master); }
    const T = TEMAS[cual] || TEMAS.carrera;
    if (tema !== cual) { tema = cual; paso = 0; cuando = ctx.currentTime + 0.08; busMusica.gain.setTargetAtTime(T.vol * 0.62, ctx.currentTime, 0.2); }
    if (cuando < ctx.currentTime - 0.3) cuando = ctx.currentTime + 0.05;
    const s16 = 60 / T.bpm / 4;
    while (cuando < ctx.currentTime + 0.45) {
      const k = paso % 16, compas = Math.floor(paso / 16), raiz = T.tono + T.acordes[compas % 4], t = cuando, relleno = compas % 8 === 7;
      if (k % 4 === 0) bombo(t);
      if (k === 3 || k === 6 || k === 11 || k === 14) { ruido(t, 0.13, 0.42, 1500, 'bandpass'); nota('triangle', 210, t, 0.09, 0.3, 1800); }
      if (k % 2 === 0) ruido(t, 0.035, k % 4 === 2 ? 0.13 : 0.06, 7500);
      if (relleno && k >= 12) ruido(t, 0.07, 0.3, 1200, 'bandpass');
      if ([0, 3, 6, 8, 11, 14].includes(k)) nota('sawtooth', hz(raiz - 12), t, s16 * 1.9, 0.42, 520);
      if (compas % 8 >= (cual === 'garaje' ? 2 : 0)) nota('square', hz(raiz + 12 + ARPA[(k + compas * 3) % 16]), t, s16 * 1.4, 0.075 * T.arpa * (k % 2 ? 0.7 : 1), T.filtro);
      if (k === 0 && compas % 2 === 0) for (const d of [0, 3, 7]) nota('sawtooth', hz(raiz + 12 + d), t, s16 * 14, 0.05, T.filtro * 0.6);
      paso++; cuando += s16;
    }
  }
  // Cuánto suena el bombo ahora mismo, de 0 a 1: con eso late el neón.
  function golpe() {
    if (!tema) { const t = performance.now() / 1000; return Math.max(0, 1 - ((t * 1.65) % 1) * 3); }
    while (bombos.length && bombos[0] <= ctx.currentTime) ultimoBombo = bombos.shift();
    return Math.max(0, 1 - (ctx.currentTime - ultimoBombo) * 4.5);
  }
  function setMusica(v) { conMusica = !!v; }

  // Calla el motor (en el taller y con la app escondida).
  function quiet() {
    if (ready) { engine.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); if (engine.viento) engine.viento.gain.setTargetAtTime(0, ctx.currentTime, 0.05); }
  }

  function setMuted(v) {
    muted = !!v;
    if (ready) master.gain.value = muted ? 0 : 0.55;
  }

  return api;
}
