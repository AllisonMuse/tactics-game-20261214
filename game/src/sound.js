// sound.js — tiny procedural WebAudio: shoves thump, splashes hiss, misses
// whoosh. No audio files, nothing loaded over the network.

let ctx = null;
let muted = false;

export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start(); o.stop(a.currentTime + dur);
}

function noise(dur, gain = 0.1, lowpass = 1200) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass;
  const g = a.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => noise(0.12, 0.05, 700),
  bow: () => { tone(900, 0.16, 'sawtooth', 0.05, 300); },
  swing: () => noise(0.14, 0.09, 2400),
  hit: () => { tone(140, 0.16, 'square', 0.1, 70); noise(0.1, 0.08, 900); },
  shove: () => { tone(90, 0.22, 'sine', 0.16, 55); noise(0.18, 0.07, 500); },
  splash: () => noise(0.45, 0.14, 1600),
  ember: () => { noise(0.4, 0.12, 3000); tone(220, 0.3, 'sawtooth', 0.05, 90); },
  miss: () => noise(0.2, 0.06, 3200),
  heal: () => { tone(523, 0.18, 'sine', 0.08); setTimeout(() => tone(784, 0.24, 'sine', 0.08), 110); },
  death: () => tone(300, 0.5, 'triangle', 0.12, 60),
  turn: () => tone(440, 0.09, 'triangle', 0.05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.1), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.36, 'triangle', 0.1), i * 170)),
};
