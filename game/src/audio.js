// EMBERFALL sound: WebAudio synthesis only. No audio files, no network.
// All calls are safe before init (headless / no gesture): they no-op.
let ctx = null;

export function initAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slide) {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio is cosmetic; never break the game.
  }
}

function noise(dur, vol) {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
  } catch {
    // Cosmetic only.
  }
}

export const sfx = {
  chop() { tone(180, 0.08, 'square', 0.1, -60); noise(0.05, 0.06); },
  pickup() { tone(660, 0.07, 'sine', 0.1, 220); },
  cook() { tone(440, 0.15, 'sine', 0.1, 220); },
  craft() { tone(520, 0.1, 'triangle', 0.12, 260); },
  hit() { noise(0.08, 0.14); },
  hurt() { tone(110, 0.2, 'sawtooth', 0.14, -40); },
  roar() { noise(0.5, 0.18); tone(70, 0.5, 'sawtooth', 0.12, -20); },
  eat() { tone(330, 0.12, 'sine', 0.1, 110); },
  click() { tone(880, 0.04, 'sine', 0.07); },
};
