// El sonido se genera aquí mismo: ni un archivo que descargar. Nada existe
// hasta que el jugador toca la pantalla, porque Safari no deja sonar antes, y
// el juego entero funciona igual aunque el sonido no arranque nunca.

// La caja de cambios que se oye: las vueltas suben dentro de cada marcha y
// caen al meter la siguiente. `f` es la velocidad sobre la punta, de 0 a 1.
export const GEARS = 5;
export function gearFor(f) {
  const x = Math.max(0, Math.min(1, f)) * GEARS;
  const gear = Math.min(GEARS, Math.floor(x) + 1);
  const dentro = Math.min(1, x - (gear - 1));
  const base = gear === 1 ? 0.2 : 0.55;
  return { gear, rpm: base + (1 - base) * dentro };
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null;
  let ready = false;
  let muted = false;

  const api = {
    get ready() { return ready; },
    get muted() { return muted; },
    unlock, engineSound, play, setMuted, quiet,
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
    return { gain, filtro, a: voz('sawtooth', 0.7), b: voz('square', 0.3), c: voz('sawtooth', 0.45) };
  }

  function engineSound(fraction = 0, load = 0) {
    if (!ready || muted) return;
    const { rpm } = gearFor(fraction);
    const base = 38 + rpm * 122;
    const t = ctx.currentTime;
    engine.a.frequency.setTargetAtTime(base, t, 0.04);
    engine.b.frequency.setTargetAtTime(base * 2.01, t, 0.04);
    engine.c.frequency.setTargetAtTime(base * 0.5, t, 0.04);
    engine.filtro.frequency.setTargetAtTime(300 + rpm * 1500 + load * 900, t, 0.06);
    engine.gain.gain.setTargetAtTime(0.05 + rpm * 0.07 + load * 0.05, t, 0.08);
  }

  const RECETAS = {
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

  // Calla el motor (en el taller y con la app escondida).
  function quiet() {
    if (ready) engine.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  }

  function setMuted(v) {
    muted = !!v;
    if (ready) master.gain.value = muted ? 0 : 0.55;
  }

  return api;
}
