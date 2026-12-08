// Every sound is made here with the Web Audio API, nothing recorded: the crowd's bed of noise
// that swells as the ball nears a goal, the roar for a goal, the "ooh" for a save or the post,
// the referee's whistle, and the thump of a boot that grows with the strike.

export function createSound() {
  let ctx = null;
  let crowdGain = null;
  let crowdFilter = null;
  let master = null;
  let noise = null;

  /** Browsers start audio only after a key or click: call this from one. */
  function start() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = brown * 3.5 + (Math.random() * 2 - 1) * 0.15;
    }
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.value = 700;
    crowdFilter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.18;
    src.connect(crowdFilter).connect(crowdGain).connect(master);
    src.start();
  }

  /** A burst of filtered noise: roars, oohs and net swishes. */
  function burst(freq, q, gain, attack, hold, release) {
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.001, t + attack + hold + release);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + attack + hold + release + 0.1);
  }

  function tone(type, freq, gain, dur, slide = 1) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function whistle(long) {
    if (!ctx) return;
    const blasts = long ? 3 : 1;
    for (let i = 0; i < blasts; i++) {
      const o = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.42;
      o.frequency.value = 2650;
      lfo.frequency.value = 38;
      lg.gain.value = 140;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.setValueAtTime(0.12, t + (i === blasts - 1 && long ? 0.7 : 0.26));
      g.gain.linearRampToValueAtTime(0, t + (i === blasts - 1 && long ? 0.8 : 0.32));
      o.connect(g).connect(master);
      o.start(t);
      lfo.start(t);
      o.stop(t + 0.9);
      lfo.stop(t + 0.9);
    }
  }

  /** Play what this step's events sound like and set the crowd's level from the mood. */
  function react(world) {
    if (!ctx) return;
    for (const ev of world.events) {
      if (ev.kind === 'kick') tone('sine', 120 + ev.strength * 3, Math.min(0.5, 0.12 + ev.strength / 60), 0.12, 0.4);
      if (ev.kind === 'goal') {
        burst(600, 0.5, 0.9, 0.15, 2.2, 2.5);
        burst(1400, 0.8, 0.35, 0.1, 1.5, 2);
        burst(250, 2, 0.5, 0.01, 0.05, 0.4);
      }
      if (ev.kind === 'save' || ev.kind === 'frame') burst(420, 1.2, 0.45, 0.08, 0.4, 0.9);
      if (ev.kind === 'frame') tone('triangle', 900, 0.25, 0.5, 0.98);
      if (ev.kind === 'tackle') tone('square', 90, 0.12, 0.08, 0.6);
      if (ev.kind === 'whistle') whistle(!ev.short);
    }
    const level = 0.14 + world.excitement * 0.35;
    crowdGain.gain.setTargetAtTime(level, ctx.currentTime, 0.3);
    crowdFilter.frequency.setTargetAtTime(600 + world.excitement * 500, ctx.currentTime, 0.3);
  }

  return { start, react, whistle };
}
