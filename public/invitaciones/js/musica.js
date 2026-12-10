// Música de la invitación.
// - "builtin:caja" | "builtin:fiesta" | "builtin:neon": melodías generadas en el navegador (Web Audio), sin archivos ni derechos.
// - Cualquier otra URL: un mp3/m4a del cliente.
// Nunca suena sola: se inicia desde un toque (abrir la invitación o el botón ▶).

let ctx = null;
export function contexto() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  if (!ctx) ctx = new C();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function cadena(c) {
  const master = c.createGain(); master.gain.value = 0;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
  master.connect(comp); comp.connect(c.destination);
  const send = c.createGain();
  const delay = c.createDelay(1); delay.delayTime.value = 0.33;
  const fb = c.createGain(); fb.gain.value = 0.3;
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2800;
  const wet = c.createGain(); wet.gain.value = 0.24;
  send.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(wet); wet.connect(master);
  return { master, send };
}

// ---- voces ----
function campana(c, out, send, t, f, vel = 0.18, dur = 1.6) {
  const g = c.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [m, a] of [[1, 1], [2, 0.1], [4.02, 0.16]]) {
    const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f * m;
    const og = c.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.05);
  }
  g.connect(out);
  if (send) { const s = c.createGain(); s.gain.value = 0.7; g.connect(s); s.connect(send); }
}
function pulsar(c, out, send, t, f, vel = 0.12, dur = 0.35, tipo = "triangle", brillo = 2400) {
  const o = c.createOscillator(); o.type = tipo; o.frequency.value = f;
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2;
  lp.frequency.setValueAtTime(brillo, t); lp.frequency.exponentialRampToValueAtTime(400, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(out);
  if (send) { const s = c.createGain(); s.gain.value = 0.35; g.connect(s); s.connect(send); }
  o.start(t); o.stop(t + dur + 0.05);
}
function bajo(c, out, t, f, vel = 0.22, dur = 0.5) {
  const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f;
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}
let ruidoBuf = null;
function platillo(c, out, t, vel = 0.05) {
  if (!ruidoBuf) { ruidoBuf = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = ruidoBuf;
  const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 7500;
  const g = c.createGain(); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  s.connect(hp); hp.connect(g); g.connect(out); s.start(t); s.stop(t + 0.08);
}
function bombo(c, out, t, vel = 0.5) {
  const o = c.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  const g = c.createGain(); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35);
}

// ---- canciones (pasos de corchea) ----
const N = null;
const CANCIONES = {
  // Caja musical: arpegios suaves, para bodas, quinces y baby showers
  caja: { bpm: 76, vol: 0.55, acordes: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]],
    paso(c, o, s, t, i) {
      const ac = this.acordes[Math.floor(i / 8) % 4], k = i % 8;
      const patron = [0, 1, 2, 3, 2, 1, 2, 3];
      campana(c, o, s, t, mtof(ac[patron[k]] + 12), k === 0 ? 0.17 : 0.11, 1.8);
      if (k === 0) bajo(c, o, t, mtof(ac[0] - 12), 0.16, 2.6);
      const mel = [[79, N, 77, N, 76, N, N, N], [76, N, 74, N, 72, N, N, N], [72, N, 74, N, 76, N, 77, N], [79, N, N, N, 74, N, N, N]][Math.floor(i / 8) % 4][k];
      if (mel && Math.floor(i / 32) % 2 === 1) campana(c, o, s, t, mtof(mel + 12), 0.08, 2.2);
    } },
  // Fiesta: alegre y saltarina, para cumpleaños infantiles
  fiesta: { bpm: 118, vol: 0.5, acordes: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]],
    paso(c, o, s, t, i) {
      const ac = this.acordes[Math.floor(i / 8) % 4], k = i % 8;
      if (k % 4 === 0) bajo(c, o, t, mtof(ac[0] - 12), 0.26, 0.3);
      if (k % 4 === 2) bajo(c, o, t, mtof(ac[2] - 24), 0.18, 0.22);
      if (k % 2 === 1) { platillo(c, o, t, 0.035); ac.forEach((n) => pulsar(c, o, s, t, mtof(n), 0.05, 0.18, "triangle", 3000)); }
      const mel = [[72, N, 76, 79, N, 76, 79, N], [74, N, 71, 74, N, 79, N, N], [76, N, 72, 76, N, 81, 79, N], [77, 76, 74, N, 72, N, N, N]][Math.floor(i / 8) % 4][k];
      if (mel) campana(c, o, s, t, mtof(mel), 0.1, 0.6);
    } },
  // Neón: pop electrónico tranquilo, para adolescentes y fiestas de noche
  neon: { bpm: 108, vol: 0.5, acordes: [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 67]],
    paso(c, o, s, t, i) {
      const ac = this.acordes[Math.floor(i / 8) % 4], k = i % 8;
      if (k % 4 === 0) bombo(c, o, t, 0.42);
      if (k % 2 === 1) platillo(c, o, t, 0.03);
      bajo(c, o, t, mtof(ac[0] - 24), k % 2 ? 0.08 : 0.16, 0.2);
      pulsar(c, o, s, t, mtof(ac[(k * 3) % 4] + 12), 0.06, 0.28, "sawtooth", 1800 + (k % 4) * 300);
    } },
};
export const MUSICAS_INCLUIDAS = [
  { id: "builtin:caja", nombre: "Caja musical", desc: "Elegante y suave" },
  { id: "builtin:fiesta", nombre: "Fiesta", desc: "Alegre, para peques" },
  { id: "builtin:neon", nombre: "Neón", desc: "Pop para adolescentes" },
];

class Generada {
  constructor(tipo) { this.def = CANCIONES[tipo] || CANCIONES.caja; this.sonando = false; }
  play() {
    const c = contexto(); if (!c) return Promise.reject(new Error("Sin audio"));
    if (!this.cad) this.cad = cadena(c);
    clearTimeout(this.tParar);
    const g = this.cad.master.gain; g.cancelScheduledValues(c.currentTime); g.setValueAtTime(g.value, c.currentTime);
    g.linearRampToValueAtTime(this.def.vol, c.currentTime + 1.8);
    if (!this.timer) {
      this.t = c.currentTime + 0.08; this.i = this.i || 0;
      const dur = 60 / this.def.bpm / 2;
      this.timer = setInterval(() => {
        while (this.t < c.currentTime + 0.2) { this.def.paso(c, this.cad.master, this.cad.send, this.t, this.i++); this.t += dur; }
      }, 30);
    }
    this.sonando = true;
    return Promise.resolve();
  }
  pause() {
    const c = contexto(); if (!c || !this.cad) return;
    const g = this.cad.master.gain; g.cancelScheduledValues(c.currentTime); g.setValueAtTime(g.value, c.currentTime);
    g.linearRampToValueAtTime(0, c.currentTime + 0.35);
    this.tParar = setTimeout(() => { clearInterval(this.timer); this.timer = 0; }, 400);
    this.sonando = false;
  }
}
class Archivo {
  constructor(src) { this.a = new Audio(src); this.a.loop = true; this.a.preload = "none"; this.sonando = false; }
  play() {
    this.a.volume = 0;
    const p = this.a.play();
    let v = 0; clearInterval(this.f);
    this.f = setInterval(() => { v = Math.min(0.85, v + 0.05); try { this.a.volume = v; } catch {} if (v >= 0.85) clearInterval(this.f); }, 80);
    this.sonando = true;
    return p.catch((e) => { this.sonando = false; throw e; });
  }
  pause() { clearInterval(this.f); this.a.pause(); this.sonando = false; }
}
export function crearMusica(src) {
  if (!src) return null;
  if (src.startsWith("builtin:")) return new Generada(src.slice(8));
  return new Archivo(src);
}

// Destello sonoro al abrir: arpegio de caja musical ascendente.
export function campanita() {
  const c = contexto(); if (!c) return;
  const { master, send } = cadena(c);
  master.gain.value = 0.6;
  const t = c.currentTime + 0.02;
  [72, 76, 79, 84, 88, 91].forEach((n, k) => campana(c, master, send, t + k * 0.075, mtof(n), 0.14 - k * 0.012, 2));
}
