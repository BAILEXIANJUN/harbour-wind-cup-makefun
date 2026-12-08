// Tiny synthesized sounds (Web Audio, no files): a kick thump, a goal swell and a
// whistle. Created lazily on the first user gesture, as browsers require; the
// screenshot scenes never start it.

let ctx = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur);
}

export function playKick() { tone(120, 0.08, 'sine', 0.25, 55); }
export function playGoal() { tone(392, 0.16, 'triangle', 0.22); setTimeout(() => tone(523, 0.2, 'triangle', 0.22), 110); setTimeout(() => tone(659, 0.3, 'triangle', 0.24), 230); }
export function playWhistle() { tone(2350, 0.22, 'square', 0.06); }
export function playSave() { tone(300, 0.1, 'sine', 0.18, 180); }
