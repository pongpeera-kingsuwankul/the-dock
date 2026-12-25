// Procedural ambient sound + effects (no audio files needed).
export class Sound {
  constructor() { this.ok = false; }
  start() {
    if (this.ok) return;
    const ac = (this.ac = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ac.createGain(); this.master.gain.value = 0; this.master.connect(ac.destination);
    this.sfx = ac.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master); // gameplay sounds: splashes, bites, reel, jingles
    this.amb = ac.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master); // background nature: water, wind, birds, frogs…
    this.target = this.sfx;
    const len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown noise
    this.brown = buf;
    const wb = ac.createBuffer(1, len, ac.sampleRate), wd = wb.getChannelData(0); for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    this.white = wb;
    // water lapping
    this.water = this.loop(this.brown, 'lowpass', 500, 0.0);
    // wind
    this.wind = this.loop(this.brown, 'bandpass', 300, 0.0);
    // rain
    this.rain = this.loop(this.white, 'highpass', 1200, 0.0);
    this.rush = this.loop(this.white, 'bandpass', 900, 0.0); // river rapids
    this.rumble = this.loop(this.brown, 'lowpass', 220, 0.0); // waterfall
    this.ok = true;
    this.t = 0;
    this.apply();
  }
  loop(buf, type, freq, vol) {
    const src = this.ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = this.ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = this.ac.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.amb); src.start();
    return { g, f };
  }
  setMuted(on) { this.muted = on; this.apply(); }
  setVolume(master, nature) { if (master != null) this.vol = master; if (nature != null) this.natureVol = nature; this.apply(); }
  apply() {
    if (!this.ok) return;
    const v = this.muted ? 0 : (this.vol ?? 0.8) ** 1.6; // curved so the slider feels even
    this.master.gain.setTargetAtTime(v, this.ac.currentTime, 0.05);
    this.amb.gain.setTargetAtTime((this.natureVol ?? 0.6) ** 1.2, this.ac.currentTime, 0.05);
  }
  update(dt, env) {
    if (!this.ok) return;
    this.t += dt;
    const now = this.ac.currentTime;
    const place = env.scene || 'lake', day = 1 - env.night, dry = 1 - env.rain;
    const set = (node, v, tc = 0.6) => node.g.gain.setTargetAtTime(v, now, tc);
    set(this.rush, place === 'river' ? 0.06 + 0.012 * Math.sin(this.t * 0.9) : 0, 0.8);
    set(this.rumble, place === 'river' ? 0.16 : 0, 0.8);
    if (place === 'beach') { // slow rolling surf
      const swell = Math.max(0, Math.sin(this.t * 0.6));
      set(this.water, 0.07 + 0.17 * swell * swell, 0.4);
      this.water.f.frequency.setTargetAtTime(500 + 700 * swell, now, 0.4);
    } else {
      const v = place === 'marsh' ? 0.05 + 0.02 * Math.sin(this.t * 0.5) : place === 'river' ? 0.05 : 0.09 + 0.04 * Math.sin(this.t * 0.8) + 0.02 * Math.sin(this.t * 2.3);
      set(this.water, v, 0.3);
      this.water.f.frequency.setTargetAtTime(place === 'marsh' ? 300 : 500, now, 0.4);
    }
    set(this.wind, (place === 'marsh' ? 0.015 : 0.025) + env.wind * 0.07, 1);
    this.wind.f.frequency.setTargetAtTime(250 + 150 * Math.sin(this.t * 0.13), now, 1);
    set(this.rain, env.rain * 0.11, 1);
    const chance = (rate) => Math.random() < dt * rate;
    this.target = this.amb; // birds, frogs, crickets… are nature sounds
    if (place === 'beach') {
      if (chance(0.18 * day * dry)) this.gull();
    } else if (place === 'river') {
      if (chance(0.3 * day * dry)) this.dipper();
      if (chance(0.04 * env.night)) this.owl();
    } else if (place === 'marsh') {
      if (chance((0.5 + env.night * 1.6) * (1 - env.rain * 0.5))) this.croak();
      if (chance(0.15 * day * dry)) this.buzz();
      if (chance(1.5 * env.night * dry)) this.cricket();
      if (chance(0.2)) this.bloop();
    } else {
      if (chance(0.35 * day * dry)) this.bird();
      if (chance(2.5 * env.night * (1 - env.rain * 0.7))) this.cricket();
      if (chance(0.06 * env.night)) this.frog();
    }
    this.target = this.sfx;
  }
  env(freqs, type, vol, dur, at = 0) {
    const ac = this.ac, t0 = ac.currentTime + at;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    freqs.forEach(([f, t], i) => (i === 0 ? o.frequency.setValueAtTime(f, t0) : o.frequency.linearRampToValueAtTime(f, t0 + t)));
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.target); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  noise(type, freq, vol, dur, sweepTo, at = 0, buf) {
    const ac = this.ac, t0 = ac.currentTime + at;
    const s = ac.createBufferSource(); s.buffer = buf || this.white;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(this.target); s.start(t0, Math.random() * 2); s.stop(t0 + dur + 0.05);
  }
  bird() {
    if (!this.ok) return;
    const b = 2200 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.env([[b, 0], [b * 1.3, 0.05], [b * 0.9, 0.1]], 'sine', 0.035, 0.12, i * 0.14);
  }
  gull() { if (!this.ok) return; const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) this.env([[1500, 0], [1900, 0.06], [1100, 0.28]], 'sawtooth', 0.02, 0.32, i * 0.38); }
  dipper() { if (!this.ok) return; const b = 3200 + Math.random() * 800; for (let i = 0; i < 4 + Math.floor(Math.random() * 4); i++) this.env([[b, 0], [b * 0.8, 0.04]], 'sine', 0.03, 0.06, i * 0.09); }
  owl() { if (!this.ok) return; this.env([[420, 0], [380, 0.3]], 'sine', 0.06, 0.4); this.env([[400, 0], [360, 0.5]], 'sine', 0.06, 0.6, 0.55); }
  croak() { if (!this.ok) return; const f = 90 + Math.random() * 120; for (let i = 0; i < 2; i++) this.env([[f, 0], [f * 0.7, 0.1]], 'square', 0.025, 0.12, i * 0.14); }
  buzz() { if (!this.ok) return; this.env([[600, 0], [640, 0.4], [580, 0.8]], 'sawtooth', 0.006, 0.9); }
  bloop() { if (!this.ok) return; this.env([[180, 0], [420, 0.08]], 'sine', 0.05, 0.12); }
  cricket() { if (!this.ok) return; for (let i = 0; i < 3; i++) this.env([[4300, 0]], 'sine', 0.012, 0.03, i * 0.05); }
  frog() { if (!this.ok) return; this.env([[180, 0], [120, 0.15]], 'square', 0.03, 0.18); }
  whoosh(p = 1) { if (!this.ok) return; this.noise('bandpass', 400, 0.25 * p, 0.45, 2400); }
  splash(p = 1) { if (!this.ok) return; this.noise('lowpass', 1800, 0.35 * p, 0.35, 300); this.env([[500, 0], [160, 0.12]], 'sine', 0.12 * p, 0.15); }
  plop() { if (!this.ok) return; this.env([[700, 0], [220, 0.08]], 'sine', 0.2, 0.12); }
  tick() { if (!this.ok) return; this.noise('highpass', 3000, 0.08, 0.03); }
  snap() { if (!this.ok) return; this.noise('highpass', 2000, 0.4, 0.12); this.env([[900, 0], [200, 0.2]], 'sawtooth', 0.08, 0.25); }
  jingle(rare) {
    if (!this.ok) return;
    const notes = rare ? [523, 659, 784, 1047, 1319] : [523, 659, 784];
    notes.forEach((f, i) => this.env([[f, 0]], 'triangle', 0.12, 0.3, i * 0.11));
  }
  sad() { if (!this.ok) return; [392, 330, 262].forEach((f, i) => this.env([[f, 0]], 'triangle', 0.08, 0.3, i * 0.16)); }
}
