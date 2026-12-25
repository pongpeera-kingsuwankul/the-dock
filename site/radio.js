// The dock radio. Every song is composed live in the browser (no audio files, no copyright worries).
// Stations: Lo-fi Waves (beats), Night Owl (slow dreamy pads), Dock FM (lo-fi + a chatty host), Off.
export const STATIONS = [
  { id: 'off', name: 'Off (nature only)', short: 'Off' },
  { id: 'lofi', name: 'Lo-fi Waves', short: 'Lo-fi Waves' },
  { id: 'night', name: 'Night Owl', short: 'Night Owl' },
  { id: 'fm', name: 'Dock FM (music + host)', short: 'Dock FM' },
];

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// chord progressions as MIDI voicings (root position-ish, around middle C)
const LOFI_PROGS = [
  [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], // Fmaj7 Em7 Dm7 Cmaj7
  [[57, 60, 64, 67], [50, 54, 57, 60], [55, 59, 62, 66], [48, 52, 55, 59]], // Am7 D7 Gmaj7 Cmaj7
  [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [57, 60, 64, 67]], // Dm7 G7 Cmaj7 Am7
  [[52, 55, 59, 62], [57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65]], // Em7 Am7 Dm7 G7
];
const NIGHT_PROGS = [
  [[45, 52, 55, 59, 60], [41, 48, 52, 55, 57], [43, 50, 54, 57, 59], [40, 47, 50, 55, 57]],
  [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 48, 52, 57, 60], [43, 50, 55, 59, 62]],
];
const PENTA = [0, 2, 4, 7, 9];

export class Radio {
  constructor() { this.station = 'off'; this.vol = 0.55; this.ok = false; this.duckers = 0; }
  attach(sound) {
    if (this.ok || !sound.ok) return;
    const ac = (this.ac = sound.ac);
    this.sound = sound;
    // radio bus: volume -> duck -> small-speaker tone -> master (so Mute silences it too)
    this.out = ac.createGain(); this.out.gain.value = 0;
    this.duck = ac.createGain(); this.duck.gain.value = 1;
    this.hp = ac.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 90;
    this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 6500;
    this.out.connect(this.duck).connect(this.hp).connect(this.lp).connect(sound.master);
    this.bus = ac.createGain(); this.bus.gain.value = 1; this.bus.connect(this.out);
    // a soft room echo for warmth
    this.dly = ac.createDelay(1); this.dly.delayTime.value = 0.32; this.fb = ac.createGain(); this.fb.gain.value = 0.25;
    this.wet = ac.createGain(); this.wet.gain.value = 0.18;
    this.bus.connect(this.dly); this.dly.connect(this.fb).connect(this.dly); this.dly.connect(this.wet).connect(this.out);
    // vinyl hiss
    const hiss = ac.createBufferSource(); hiss.buffer = sound.white; hiss.loop = true;
    const hf = ac.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 4000; hf.Q.value = 0.5;
    this.hissG = ac.createGain(); this.hissG.gain.value = 0;
    hiss.connect(hf).connect(this.hissG).connect(this.out); hiss.start();
    this.ok = true;
    this.timer = setInterval(() => this.schedule(), 25);
    this.setStation(this.station, true);
    this.setVolume(this.vol);
  }
  setVolume(v) { this.vol = Math.max(0, Math.min(1, v)); if (this.ok) this.out.gain.setTargetAtTime(this.station === 'off' ? 0 : this.vol * 0.9, this.ac.currentTime, 0.1); }
  setStation(id, quiet) {
    if (!STATIONS.find((s) => s.id === id)) id = 'lofi';
    const changed = id !== this.station;
    this.station = id;
    if (!this.ok) return;
    if (changed && !quiet) this.static();
    this.setVolume(this.vol);
    this.hissG.gain.setTargetAtTime(id === 'off' ? 0 : 0.012, this.ac.currentTime, 0.3);
    this.newSong(this.ac.currentTime + (quiet ? 0.1 : 0.6));
  }
  // a short burst of tuning static between stations
  static() {
    const ac = this.ac, t = ac.currentTime, s = ac.createBufferSource(); s.buffer = this.sound.white;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2600, t + 0.5);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.05); g.gain.linearRampToValueAtTime(0.0001, t + 0.55);
    s.connect(f).connect(g).connect(this.sound.master); s.start(t, Math.random()); s.stop(t + 0.6);
  }
  // lower the music: during a bite, or while the host is talking
  setDuck(on, amount = 0.35) {
    if (!this.ok) return;
    this.duckers = Math.max(0, this.duckers + (on ? 1 : -1));
    this.duck.gain.setTargetAtTime(this.duckers ? amount : 1, this.ac.currentTime, 0.25);
  }
  // world mood: rain muffles it, night softens it
  mood(env) {
    if (!this.ok) return;
    this.lp.frequency.setTargetAtTime(6500 - env.rain * 3500 - env.fog * 1500, this.ac.currentTime, 1);
  }
  newSong(at) {
    this.song = {
      start: at, step: 0, next: at,
      prog: (this.station === 'night' ? NIGHT_PROGS : LOFI_PROGS)[Math.floor(Math.random() * (this.station === 'night' ? NIGHT_PROGS : LOFI_PROGS).length)],
      key: [-2, -1, 0, 1, 2, 3][Math.floor(Math.random() * 6)],
      bpm: this.station === 'night' ? 54 + Math.random() * 6 : 70 + Math.random() * 10,
      bars: 16,
    };
    this.onSongStart && this.onSongStart(this.station);
  }
  schedule() {
    if (!this.ok || this.station === 'off' || !this.song) return;
    const ac = this.ac, s = this.song, stepDur = 60 / s.bpm / 4;
    if (this.paused) { s.next = Math.max(s.next, ac.currentTime + 0.05); return; } // host is talking between songs
    while (s.next < ac.currentTime + 0.12) {
      const bar = Math.floor(s.step / 16), st = s.step % 16;
      if (bar >= s.bars) { // song over
        if (this.station === 'fm' && this.onBreak) { this.paused = true; this.onBreak(() => { this.paused = false; this.newSong(ac.currentTime + 0.2); }); return; }
        this.newSong(s.next + stepDur * 2); return;
      }
      const chord = s.prog[Math.floor(bar / 2) % s.prog.length].map((n) => n + s.key);
      const swing = st % 2 ? stepDur * 0.18 : 0;
      if (this.station === 'night') this.nightStep(s.next, st, bar, chord, stepDur);
      else this.lofiStep(s.next + swing, st, bar, chord, stepDur);
      s.step++; s.next += stepDur;
    }
  }
  lofiStep(t, st, bar, chord, sd) {
    const fill = bar % 4 === 3 && st >= 12;
    if (st === 0 || st === 10 || (st === 7 && Math.random() < 0.3)) this.kick(t);
    if (st === 4 || st === 12) this.snare(t);
    if (st % 2 === 0 || (fill && Math.random() < 0.5)) this.hat(t, st % 4 === 2 ? 0.05 : 0.03);
    if (st === 0 && bar % 2 === 0) this.keys(t, chord, sd * 30);
    if (st === 6 && Math.random() < 0.6) this.keys(t, chord.slice(1), sd * 8, 0.5);
    if (st === 0 || st === 10) this.bass(t, chord[0] - 24, sd * (st === 0 ? 8 : 5));
    if (bar >= 2 && Math.random() < 0.16 && st % 2 === 0) this.lead(t, chord[0] + 12 + PENTA[Math.floor(Math.random() * 5)], sd * 3);
    if (Math.random() < 0.08) this.crackle(t);
    if (st === 0 && this.onBeat) this.onBeat(t);
  }
  nightStep(t, st, bar, chord, sd) {
    if (st === 0 && bar % 2 === 0) { this.pad(t, chord, sd * 32); this.bass(t, chord[0] - 12, sd * 30, 0.1); }
    if (st % 4 === 0 && Math.random() < 0.22) this.bell(t, chord[0] + 24 + PENTA[Math.floor(Math.random() * 5)]);
    if (Math.random() < 0.05) this.crackle(t);
  }
  // ---- instruments ----
  env(t, a, d, peak, node) { const g = this.ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); node.connect(g); g.connect(this.bus); return g; }
  osc(type, f, t, end) { const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(end); return o; }
  kick(t) { const o = this.osc('sine', 120, t, t + 0.4); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); this.env(t, 0.003, 0.3, 0.5, o); }
  snare(t) { const s = this.ac.createBufferSource(); s.buffer = this.sound.white; const f = this.ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; s.connect(f); this.env(t, 0.002, 0.18, 0.16, f); s.start(t, Math.random()); s.stop(t + 0.25); }
  hat(t, v) { const s = this.ac.createBufferSource(); s.buffer = this.sound.white; const f = this.ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; s.connect(f); this.env(t, 0.001, 0.05, v, f); s.start(t, Math.random()); s.stop(t + 0.08); }
  crackle(t) { const s = this.ac.createBufferSource(); s.buffer = this.sound.white; const f = this.ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000; s.connect(f); this.env(t, 0.0005, 0.008, 0.08 * Math.random(), f); s.start(t, Math.random()); s.stop(t + 0.02); }
  keys(t, chord, dur, vel = 1) { // soft electric piano: triangle + sine, through a warm filter
    for (const n of chord) {
      const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(700, t + dur);
      const a = this.osc('triangle', mtof(n), t, t + dur + 0.1), b = this.osc('sine', mtof(n) * 2.001, t, t + dur + 0.1);
      const bg = this.ac.createGain(); bg.gain.value = 0.25; b.connect(bg).connect(f); a.connect(f);
      this.env(t, 0.012, dur, 0.055 * vel, f);
    }
  }
  bass(t, n, dur, vol = 0.16) { const o = this.osc('sine', mtof(n), t, t + dur + 0.1); const o2 = this.osc('triangle', mtof(n), t, t + dur + 0.1); const g = this.ac.createGain(); g.gain.value = 0.4; o2.connect(g); const m = this.ac.createGain(); o.connect(m); g.connect(m); this.env(t, 0.01, dur, vol, m); }
  lead(t, n, dur) { const o = this.osc('triangle', mtof(n), t, t + dur + 0.2); const lfo = this.osc('sine', 5, t, t + dur + 0.2); const lg = this.ac.createGain(); lg.gain.value = 4; lfo.connect(lg).connect(o.frequency); this.env(t, 0.02, dur, 0.05, o); }
  pad(t, chord, dur) {
    for (const n of chord) for (const det of [-7, 7]) {
      const o = this.osc('sawtooth', mtof(n), t, t + dur + 2); o.detune.value = det;
      const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; o.connect(f);
      const g = this.ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.012, t + 1.8); g.gain.setValueAtTime(0.012, t + dur - 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.8);
      f.connect(g).connect(this.bus);
    }
  }
  bell(t, n) { const c = this.osc('sine', mtof(n), t, t + 3), m = this.osc('sine', mtof(n) * 3.5, t, t + 3); const mg = this.ac.createGain(); mg.gain.setValueAtTime(mtof(n) * 1.2, t); mg.gain.exponentialRampToValueAtTime(1, t + 2); m.connect(mg).connect(c.frequency); this.env(t, 0.005, 2.6, 0.05, c); }
  // Animal-Crossing-style babble: each letter becomes a little musical blip, so the host sounds
  // chatty and warm without a robotic text-to-speech voice. Returns the time of each character.
  babble(text, base = 230) {
    const ac = this.ac, t0 = ac.currentTime + 0.15, times = [];
    const steps = [0, 2, 4, 7, 9, 12];
    let t = t0, i = 0, sentence = 0;
    for (const ch of text) {
      times.push(t - ac.currentTime);
      const c = ch.toLowerCase();
      if (/[a-z0-9]/.test(c)) {
        if (i++ % 2 === 0) { // one blip every other letter keeps it brisk
          const vowel = 'aeiou'.includes(c);
          const code = c.charCodeAt(0);
          let semis = steps[code % steps.length] - 4 + Math.sin(sentence * 0.35) * 2; // gentle up-and-down melody
          const f = base * Math.pow(2, semis / 12) * (1 + (Math.random() - 0.5) * 0.03);
          this.blip(t, f, vowel ? 0.07 : 0.045, vowel ? 950 : 1600);
        }
        sentence++;
        t += 0.042;
      } else if (c === ' ') t += 0.045;
      else if (c === ',') t += 0.16;
      else if ('.!?'.includes(c)) { if (c === '?') this.blip(t - 0.04, base * 1.35, 0.08, 1100); t += 0.34; sentence = 0; }
      else t += 0.03;
    }
    return { times, dur: t - ac.currentTime + 0.2 };
  }
  blip(t, f, dur, formant) {
    const ac = this.ac;
    const a = this.osc('triangle', f, t, t + dur + 0.05), b = this.osc('sine', f * 2, t, t + dur + 0.05);
    a.frequency.exponentialRampToValueAtTime(f * 0.94, t + dur);
    const bg = ac.createGain(); bg.gain.value = 0.3; b.connect(bg);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = formant; bp.Q.value = 1.2;
    const mix = ac.createGain(); a.connect(mix); bg.connect(mix); mix.connect(bp);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    bp.connect(g).connect(this.bus);
  }
  chime(t = this.ac.currentTime) { [72, 76, 79].forEach((n, i) => { const o = this.osc('sine', mtof(n), t + i * 0.16, t + i * 0.16 + 1); this.env(t + i * 0.16, 0.005, 0.8, 0.08, o); }); }
}
