// audio.js — tiny WebAudio bleeps, all synthesised, no sound files to load.

let audioCtx = null;
function ensure() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  plant()   { tone(220, 0.12, 'triangle', 0.14, 140); },
  water()   { tone(620, 0.22, 'sine', 0.07, 300); tone(840, 0.18, 'sine', 0.05, 420, 0.06); },
  harvest() { tone(660, 0.1, 'triangle', 0.13); tone(880, 0.12, 'triangle', 0.13, null, 0.08);
              tone(1320, 0.16, 'sine', 0.1, null, 0.16); },
  coin()    { tone(1180, 0.08, 'square', 0.05); tone(1560, 0.14, 'square', 0.05, null, 0.07); },
  error()   { tone(180, 0.16, 'sawtooth', 0.06, 130); },
  dawn()    { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sine', 0.08, null, i * 0.12)); },
  ripe()    { tone(1046, 0.14, 'sine', 0.07); },
};
