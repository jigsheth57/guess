// Tiny synthesized sound kit (WebAudio) - no audio files needed, works offline.
const Snd = (() => {
  let ctx, master;
  const ensure = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  };
  const tone = (f, t, d, type = 'sine', v = 0.25, glide = 0) => {
    const c = ensure(), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, c.currentTime + t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, c.currentTime + t + d);
    g.gain.setValueAtTime(0.0001, c.currentTime + t);
    g.gain.exponentialRampToValueAtTime(v, c.currentTime + t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + d);
    o.connect(g); g.connect(master);
    o.start(c.currentTime + t); o.stop(c.currentTime + t + d + 0.05);
  };
  const noise = (t, d, from, to, v = 0.25) => {
    const c = ensure(), len = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, c.currentTime + t);
    f.frequency.exponentialRampToValueAtTime(to, c.currentTime + t + d);
    const g = c.createGain();
    g.gain.setValueAtTime(v, c.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + d);
    s.connect(f); f.connect(g); g.connect(master); s.start(c.currentTime + t);
  };
  const N = { C4: 261.6, E4: 329.6, G4: 392, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };
  return {
    unlock() { try { ensure(); tone(1, 0, 0.01, 'sine', 0.0002); } catch (e) {} },
    ready: () => !!ctx && ctx.state === 'running',
    beep(high) { tone(high ? 1046 : 660, 0, high ? 0.5 : 0.22, 'square', 0.18); },
    // "game starting" fanfare
    fanfare() {
      [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => { tone(f, i * 0.11, 0.25, 'sawtooth', 0.14); tone(f * 2, i * 0.11, 0.2, 'square', 0.05); });
      [N.C5, N.E5, N.G5, N.C6].forEach(f => tone(f, 0.5, 1.1, 'sawtooth', 0.12));
      tone(N.C4, 0.5, 1.1, 'triangle', 0.3);
      noise(0.5, 0.9, 3000, 9000, 0.12);
    },
    correct() { [N.E5, N.G5, N.C6, N.E6].forEach((f, i) => tone(f, i * 0.08, 0.4, 'triangle', 0.25)); tone(N.G6, 0.35, 0.7, 'sine', 0.18); },
    skip() { noise(0, 0.4, 600, 3200, 0.3); tone(400, 0, 0.3, 'triangle', 0.12, 150); },
    reveal() { tone(300, 0, 0.35, 'triangle', 0.2, 180); },
    tick() { tone(1200, 0, 0.06, 'square', 0.12); },
    buzzer() { tone(150, 0, 1.2, 'sawtooth', 0.35); tone(155, 0, 1.2, 'square', 0.18); },
    win() { [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6, N.E6, N.G6].forEach((f, i) => tone(f, i * 0.14, 0.4, 'triangle', 0.25)); },
  };
})();
