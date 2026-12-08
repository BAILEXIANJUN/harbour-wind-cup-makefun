// Tiny WebAudio sound effects, synthesised — no audio files, no network.
// Everything is wrapped so a browser that refuses audio simply stays silent.

let actx = null;

function ensureContext() {
  try {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch {
    return null;
  }
}

function tone(freq, dur, { type = 'sine', gain = 0.07, slide = 0, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    /* stay silent */
  }
}

export const sfx = {
  kick() {
    tone(150, 0.07, { type: 'triangle', gain: 0.09, slide: -70 });
  },
  pass() {
    tone(210, 0.05, { type: 'triangle', gain: 0.05, slide: -60 });
  },
  save() {
    tone(320, 0.09, { type: 'square', gain: 0.04, slide: 120 });
  },
  goal() {
    tone(2350, 0.16, { type: 'square', gain: 0.05 });
    tone(2350, 0.22, { type: 'square', gain: 0.05, delay: 0.2 });
    tone(523, 0.3, { type: 'triangle', gain: 0.07, delay: 0.42 });
    tone(659, 0.3, { type: 'triangle', gain: 0.07, delay: 0.55 });
    tone(784, 0.44, { type: 'triangle', gain: 0.08, delay: 0.68 });
  },
  whistle() {
    tone(2350, 0.3, { type: 'square', gain: 0.05 });
  },
};
