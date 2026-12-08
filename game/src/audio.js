// audio.js — tiny synthesized sound effects (WebAudio, no audio files).
// Every sound is generated, so the game ships no assets and makes no requests.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol = 0.25, lowpass = 1200) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  kick(power = 1) {
    tone(160 + power * 60, 0.09, 'triangle', 0.16, 70);
    noiseBurst(0.05, 0.08, 900);
  },
  bounce() {
    tone(220, 0.06, 'sine', 0.07, 140);
  },
  whistle(long = false) {
    tone(2350, long ? 0.7 : 0.22, 'square', 0.05);
    setTimeout(() => tone(2350, long ? 0.5 : 0.18, 'square', 0.05), long ? 750 : 240);
  },
  goal() {
    tone(523, 0.16, 'sine', 0.2);
    setTimeout(() => tone(659, 0.16, 'sine', 0.2), 140);
    setTimeout(() => tone(784, 0.34, 'sine', 0.22), 280);
    noiseBurst(0.9, 0.22, 2400); // crowd cheer
  },
  click() {
    tone(660, 0.05, 'sine', 0.1);
  },
  countdown() {
    tone(880, 0.1, 'sine', 0.12);
  },
};
