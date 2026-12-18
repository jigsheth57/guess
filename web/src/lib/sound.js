// Tiny synthesized sound kit (WebAudio) - no audio files needed, works offline.
export const Snd = (() => {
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
  // ---- robot vacuum loop: motor whine + suction rush + brush hiss, faded in/out ----
  let vac = null;
  const vacStart = () => {
    if (vac) return;
    const c = ensure(), out = c.createGain();
    out.gain.value = 0.0001; out.connect(master);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; d[i] = last * 9; } // brown-ish noise
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const rush = c.createGain(); rush.gain.value = 0.55;
    src.connect(lp); lp.connect(rush); rush.connect(out);
    const hs = c.createBufferSource(); hs.buffer = buf; hs.loop = true; hs.playbackRate.value = 3;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 0.7;
    const hiss = c.createGain(); hiss.gain.value = 0.10;
    hs.connect(bp); bp.connect(hiss); hiss.connect(out);
    const mf = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 900;
    const mg = c.createGain(); mg.gain.value = 0.05; mf.connect(mg); mg.connect(out);
    const oscs = [[118, 'sawtooth'], [177, 'square'], [236, 'sawtooth']].map(([f, t]) => {
      const o = c.createOscillator(); o.type = t; o.frequency.value = f; o.connect(mf); o.start(); return o;
    });
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.35; lg.gain.value = 5;
    lfo.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); lfo.start();
    src.start(); hs.start();
    out.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 0.6);
    vac = { out, nodes: [src, hs, lfo, ...oscs], oscs, lp };
  };
  const vacStop = () => {
    if (!vac) return;
    const v = vac, c = ctx; vac = null;
    v.out.gain.cancelScheduledValues(c.currentTime);
    v.out.gain.setValueAtTime(Math.max(0.0001, v.out.gain.value), c.currentTime);
    v.out.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.35);
    setTimeout(() => v.nodes.forEach(n => { try { n.stop(); } catch (e) {} }), 450);
  };
  const vacPitch = k => {           // k: 1 = cruising, >1 = hunting leftovers (motor spins up)
    if (!vac) return;
    vac.oscs.forEach((o, i) => o.detune.setTargetAtTime((k - 1) * 500 * (1 + i * 0.1), ctx.currentTime, 0.4));
    vac.lp.frequency.setTargetAtTime(700 * k, ctx.currentTime, 0.4);
  };
  const N = { C4: 261.6, E4: 329.6, G4: 392, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };
  return {
    unlock() { try { ensure(); tone(1, 0, 0.01, 'sine', 0.0002); } catch (e) {} },
    ready: () => !!ctx && ctx.state === 'running',
    vacStart, vacStop, vacPitch,
    bump() { if (ctx && vac) { tone(110, 0, 0.12, 'sine', 0.3, 55); noise(0, 0.08, 1500, 400, 0.12); } },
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
