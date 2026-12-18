// Tiny WebAudio synth: card whooshes, hits, chimes and a low drone.
// No audio files, no network. Starts on the first user gesture.

let ctx = null;
let muted = false;
let drone = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; return; }
  // Ambient drone: two detuned sines through a slow filter sweep.
  const g = ctx.createGain(); g.gain.value = 0.035;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
  for (const freq of [55, 82.5, 110.3]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    o.connect(f); o.start();
  }
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoG = ctx.createGain(); lfoG.gain.value = 140;
  lfo.connect(lfoG); lfoG.connect(f.frequency); lfo.start();
  f.connect(g); g.connect(ctx.destination);
  drone = g;
}

export function toggleMute() {
  muted = !muted;
  if (drone) drone.gain.value = muted ? 0 : 0.035;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, vol, freqFrom, freqTo, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
  f.frequency.setValueAtTime(freqFrom, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, freqTo), t + dur);
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  draw: () => noise(0.14, 0.10, 900, 2400),
  play: () => { noise(0.22, 0.16, 500, 2600); tone(330, 0.18, 'triangle', 0.08, 520); },
  hit: (big = false) => { tone(big ? 90 : 130, 0.28, 'sine', 0.30, 42); noise(0.18, 0.20, 1400, 300); },
  block: () => { tone(210, 0.16, 'square', 0.05, 160); noise(0.10, 0.08, 2600, 1800); },
  heal: () => { tone(523, 0.35, 'sine', 0.10); tone(784, 0.45, 'sine', 0.09, null, 0.09); tone(1046, 0.5, 'sine', 0.06, null, 0.18); },
  resonance: () => { tone(880, 0.3, 'triangle', 0.12, 1320); tone(1760, 0.4, 'sine', 0.06, null, 0.05); },
  turn: () => tone(392, 0.2, 'triangle', 0.08, 523),
  hurt: () => tone(180, 0.25, 'sawtooth', 0.07, 90),
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.7, 'triangle', 0.12, null, i * 0.14)),
  loss: () => [330, 262, 196, 131].forEach((f, i) => tone(f, 0.9, 'sine', 0.14, f * 0.94, i * 0.22)),
  denied: () => tone(140, 0.15, 'square', 0.06, 110),
};
