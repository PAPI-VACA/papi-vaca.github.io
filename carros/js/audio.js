// El sonido se genera aquí mismo: ni un archivo que descargar. Nada existe
// hasta que el jugador toca la pantalla, porque Safari no deja sonar antes, y
// el juego entero funciona igual aunque el sonido no arranque nunca.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null;
  let ready = false;
  let muted = false;

  const api = {
    get ready() { return ready; },
    get muted() { return muted; },
    unlock, engineSound, play, setMuted,
  };

  function unlock() {
    if (ready) return true;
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
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    } catch {
      ctx = null; master = null; engine = null; ready = false;
      return false;     // sin sonido, pero el juego sigue
    }
  }

  function crearMotor() {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(master);
    const a = ctx.createOscillator(); a.type = 'sawtooth'; a.frequency.value = 60;
    const b = ctx.createOscillator(); b.type = 'square'; b.frequency.value = 90;
    const bGain = ctx.createGain(); bGain.gain.value = 0.35;
    a.connect(gain); b.connect(bGain); bGain.connect(gain);
    a.start(); b.start();
    return { gain, a, b };
  }

  // El motor sigue a la velocidad: nada de grabaciones, dos osciladores.
  function engineSound(fraction = 0, load = 0) {
    if (!ready || muted) return;
    const f = Math.max(0, Math.min(1.3, fraction));
    const base = 58 + f * 220;
    const t = ctx.currentTime;
    engine.a.frequency.setTargetAtTime(base, t, 0.08);
    engine.b.frequency.setTargetAtTime(base * 1.5, t, 0.08);
    engine.gain.gain.setTargetAtTime(0.03 + f * 0.09 + load * 0.04, t, 0.12);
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

  function setMuted(v) {
    muted = !!v;
    if (ready) master.gain.value = muted ? 0 : 0.55;
  }

  return api;
}
