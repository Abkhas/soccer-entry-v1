// audio.js — original synthesised sounds only: whistle, kick thump, crowd swell.
// One job: WebAudio, no files, never blocking load. Silent until first input.
export function createAudio() {
  let ctx = null;
  const ensure = () => {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  return {
    unlock() { ensure(); },
    whistle(long = false) {
      const c = ensure(); if (!c) return;
      const t = c.currentTime;
      const o = c.createOscillator(); const g = c.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(2200, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.setValueAtTime(0.12, t + (long ? 0.7 : 0.18));
      g.gain.exponentialRampToValueAtTime(0.001, t + (long ? 0.9 : 0.3));
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + (long ? 0.9 : 0.3));
    },
    kick(hard = false) {
      const c = ensure(); if (!c) return;
      const t = c.currentTime;
      const o = c.createOscillator(); const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hard ? 160 : 120, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(hard ? 0.5 : 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + 0.16);
    },
    cheer() {
      const c = ensure(); if (!c) return;
      const t = c.currentTime;
      const len = 1.6;
      const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) * 0.5;
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6;
      const g = c.createGain(); g.gain.setValueAtTime(0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      src.connect(f).connect(g).connect(c.destination);
      src.start(t);
    },
  };
}
