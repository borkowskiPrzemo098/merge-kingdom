// Dźwięk w całości syntezowany (Web Audio), bez plików do pobrania.
let ctx: AudioContext | null = null, sfxG: GainNode, musG: GainNode, verb: ConvolverNode;
let vol = { music: 0.5, sfx: 0.8 }, timer = 0, bar = 0, nextT = 0;
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export function setVolume(v: { music: number; sfx: number }) {
  vol = v;
  if (ctx) { sfxG.gain.setTargetAtTime(v.sfx, ctx.currentTime, 0.05); musG.gain.setTargetAtTime(v.music * 0.55, ctx.currentTime, 0.2); }
}
/** Przeglądarki pozwalają grać dopiero po geście gracza. */
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  const c = ctx, comp = c.createDynamicsCompressor(); comp.connect(c.destination);
  sfxG = c.createGain(); musG = c.createGain(); sfxG.connect(comp); musG.connect(comp);
  const len = c.sampleRate * 1.8, buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  verb = c.createConvolver(); verb.buffer = buf; const w = c.createGain(); w.gain.value = 0.32; verb.connect(w); w.connect(musG);
  const w2 = c.createGain(); w2.gain.value = 0.18; verb.connect(w2); w2.connect(sfxG);
  setVolume(vol); nextT = c.currentTime + 0.4; timer = window.setInterval(music, 500);
}
export function pause(p: boolean) { if (!ctx) return; if (p) void ctx.suspend(); else void ctx.resume(); }

function tone(f: number, t: number, d: number, g: number, type: OscillatorType, out: AudioNode, slide = 1, wet = false) {
  const c = ctx!, o = c.createOscillator(), a = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
  a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(a); a.connect(out); if (wet) a.connect(verb); o.start(t); o.stop(t + d + 0.02);
}
const mallet = (m: number, t: number, g: number, out: AudioNode, wet = true) => { tone(hz(m), t, 0.55, g, 'sine', out, 1, wet); tone(hz(m) * 4, t, 0.09, g * 0.3, 'sine', out); };
function puff(t: number, d: number, g: number, f: number) {
  const c = ctx!, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(); fl.type = 'bandpass'; fl.frequency.value = f; a.gain.value = g; s.buffer = b; s.connect(fl); fl.connect(a); a.connect(sfxG); s.start(t);
}
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
type Sfx = 'pick' | 'drop' | 'pop' | 'no' | 'coin' | 'merge' | 'discover' | 'level' | 'order' | 'build' | 'reveal' | 'click';
export function sfx(k: Sfx, lvl = 1) {
  if (!ctx || ctx.state !== 'running' || vol.sfx <= 0) return;
  const t = ctx.currentTime, o = sfxG;
  switch (k) {
    case 'click': tone(620, t, 0.05, 0.12, 'triangle', o, 1.2); break;
    case 'pick': tone(420, t, 0.08, 0.2, 'sine', o, 1.5); break;
    case 'drop': tone(300, t, 0.1, 0.22, 'sine', o, 0.7); puff(t, 0.05, 0.12, 900); break;
    case 'pop': tone(380 + Math.random() * 80, t, 0.11, 0.26, 'sine', o, 1.9); break;
    case 'no': tone(210, t, 0.12, 0.16, 'triangle', o, 0.85); tone(180, t + 0.09, 0.13, 0.14, 'triangle', o, 0.85); break;
    case 'coin': mallet(88, t, 0.1, o); mallet(93, t + 0.06, 0.1, o); break;
    case 'merge': puff(t, 0.18, 0.2, 1500); for (let i = 0; i < 3; i++) mallet(64 + PENTA[Math.min(10, lvl - 2 + i)], t + 0.05 + i * 0.06, 0.24, o); break;
    case 'order': [67, 72, 76].forEach((m, i) => mallet(m, t + i * 0.07, 0.22, o)); mallet(88, t + 0.24, 0.12, o); break;
    case 'build': puff(t, 0.12, 0.35, 260); puff(t + 0.13, 0.1, 0.25, 420); mallet(60, t + 0.16, 0.2, o); break;
    case 'discover': [60, 64, 67, 72, 79].forEach((m, i) => mallet(m, t + i * 0.08, 0.24, o)); break;
    case 'reveal': puff(t, 0.9, 0.22, 700); [60, 65, 69, 72, 77, 81].forEach((m, i) => mallet(m, t + 0.2 + i * 0.09, 0.2, o)); break;
    case 'level': [60, 64, 67, 72].forEach((m, i) => { mallet(m, t + i * 0.1, 0.26, o); mallet(m + 12, t + 0.42, 0.1, o); }); break;
  }
}
// Spokojna pozytywka: cztery akordy, melodia losowana z pentatoniki, czasem ptak.
const CH = [[48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59], [48, 55, 64], [40, 52, 59], [41, 48, 57], [43, 55, 62]];
let mel = 5;
function music() {
  if (!ctx || ctx.state !== 'running' || vol.music <= 0) { if (ctx) nextT = Math.max(nextT, ctx.currentTime + 0.1); return; }
  while (nextT < ctx.currentTime + 1.2) {
    const b = 0.42, c = CH[bar % CH.length];
    c.forEach((m, i) => tone(hz(m), nextT + i * 0.03, b * 8.5, 0.05, 'triangle', musG, 1, true));
    for (let i = 0; i < 8; i++) {
      if (i % 2 === 0) mallet(c[(i / 2) % 3] + 12, nextT + i * b, 0.05, musG);
      if (Math.random() < (i % 2 ? 0.28 : 0.55)) { mel = Math.max(2, Math.min(10, mel + Math.floor(Math.random() * 5) - 2)); mallet(60 + PENTA[mel], nextT + i * b, 0.09, musG); }
    }
    if (Math.random() < 0.45) { const t = nextT + Math.random() * 2.5, f = 2600 + Math.random() * 1200; for (let i = 0; i < 3; i++) tone(f * (1 + i * 0.06), t + i * 0.11, 0.08, 0.018, 'sine', musG, 1.25, true); }
    nextT += b * 8; bar++;
  }
}
export const stopMusic = () => clearInterval(timer);
