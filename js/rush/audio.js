// Lavender Rush · original music and sound effects, all synthesised with WebAudio.
// Music: a soft lofi / music box loop that adds layers with speed, a minor key boss theme
// and a Spotlight swell. Nothing plays until the first tap or key press.
import { store } from './util.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

// chords as midi notes (C major lofi: Fmaj7, Em7, Dm9, Cmaj7) and the boss key (A minor)
const RUN_CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60, 64], [48, 52, 55, 59]];
const RUN_BASS = [41, 40, 38, 36];
const BOSS_CHORDS = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]];
const BOSS_BASS = [45, 41, 43, 40];
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
// music box melodies (indexes into the chord, -1 = rest), one per bar
const MELODIES = [
  [3, -1, 2, -1, 1, -1, 2, 3, -1, -1, 4, -1, 3, -1, 2, -1],
  [2, -1, 3, -1, 4, -1, 3, -1, 2, -1, 1, -1, 0, -1, -1, -1],
  [4, -1, 3, -1, 2, 3, 4, -1, 5, -1, 4, -1, 3, -1, 2, -1],
  [1, -1, 2, -1, 3, -1, -1, 2, 1, -1, 0, -1, 1, -1, -1, -1],
];

export class Audio {
  constructor() {
    this.ctx = null;
    this.music = store.get('rush-music', '1') !== '0';
    this.fx = store.get('rush-sfx', '1') !== '0';
    this.mode = 'menu';
    this.intensity = 0;
    this.step = 0; this.bar = 0;
    this.nextTime = 0;
    this.swell = 0;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.music ? 0.55 : 0;
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.fx ? 0.8 : 0;
    // lofi tone: gentle lowpass on the music, opened up by the Spotlight swell
    this.musicTone = ctx.createBiquadFilter(); this.musicTone.type = 'lowpass'; this.musicTone.frequency.value = 5200; this.musicTone.Q.value = 0.3;
    this.musicBus.connect(this.musicTone); this.musicTone.connect(this.master);
    this.sfxBus.connect(this.master);
    // echo for the music box
    this.echo = ctx.createDelay(1); this.echo.delayTime.value = 0.36;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const eTone = ctx.createBiquadFilter(); eTone.type = 'lowpass'; eTone.frequency.value = 2600;
    this.echoIn = ctx.createGain(); this.echoIn.gain.value = 0.35;
    this.echoIn.connect(this.echo); this.echo.connect(eTone); eTone.connect(fb); fb.connect(this.echo); eTone.connect(this.musicBus);
    // noise buffer
    const len = ctx.sampleRate * 1.5;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this._schedule(), 25);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else if (this.music || this.fx) this.ctx.resume();
    });
  }
  setMusic(on) {
    this.music = on; store.set('rush-music', on ? '1' : '0');
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.1);
  }
  setFx(on) {
    this.fx = on; store.set('rush-sfx', on ? '1' : '0');
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }
  setMode(mode) { if (mode !== this.mode) { this.mode = mode; if (mode === 'boss' || mode === 'run') this.bar = 0; } }
  setIntensity(i) { this.intensity = i; }

  // ------------------------------------------------ music scheduler
  _schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.nextTime < ctx.currentTime - 0.3) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.14) {
      this._playStep(this.step, this.nextTime);
      const bpm = this.mode === 'boss' ? 112 : this.mode === 'menu' || this.mode === 'over' ? 76 : 82 + this.intensity * 4.5;
      this.nextTime += 60 / bpm / 4;
      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar++;
    }
  }
  _playStep(s, t) {
    if (!this.music) return;
    const boss = this.mode === 'boss';
    const calm = this.mode === 'menu' || this.mode === 'over' || this.mode === 'pause';
    const ci = this.bar % 4;
    const chord = boss ? BOSS_CHORDS[ci] : RUN_CHORDS[ci];
    const I = boss ? 3 : calm ? 0 : this.intensity;
    // pad chord on the downbeat
    if (s === 0) chord.forEach((n) => this.keys(midi(n), t, calm ? 0.05 : 0.06, 60 / 82 * 3.8));
    if (s === 8 && !calm && I >= 1 && !boss) chord.slice(1).forEach((n) => this.keys(midi(n + 12), t, 0.025, 1.2));
    // music box
    if (boss) {
      const arp = [0, 1, 2, 1, 2, 0, 1, 2];
      if (s % 2 === 0) this.musicBox(midi(chord[arp[(s / 2) % 8]] + 24), t, 0.08);
    } else {
      const mel = MELODIES[ci];
      const idx = mel[s];
      if (idx >= 0) {
        const tones = chord.concat(chord.map((n) => n + 12));
        this.musicBox(midi(tones[idx % tones.length] + 24), t, calm ? 0.085 : 0.1);
      }
      if (I >= 3 && s % 4 === 2) this.musicBox(midi(PENTA[(this.bar * 3 + s) % PENTA.length] + 12), t, 0.035);
    }
    if (calm) { if (s === 0 || s === 8) this.bass(midi((RUN_BASS[ci]) + 12), t, 0.05, 0.9); return; }
    // drums + bass build with intensity
    const kickPat = boss ? [0, 4, 8, 12] : [0, 7, 10];
    if ((I >= 1 || boss) && kickPat.includes(s)) this.kick(t, boss ? 0.5 : 0.38);
    if ((I >= 2 || boss) && (s === 4 || s === 12)) this.snare(t, boss ? 0.24 : 0.18);
    if (I >= 1 && (boss ? s % 2 === 1 : s % 4 === 2)) this.hat(t, boss ? 0.05 : 0.045);
    if (I >= 2 || boss) {
      const b = boss ? BOSS_BASS[ci] : RUN_BASS[ci];
      if (boss ? s % 2 === 0 : (s === 0 || s === 6 || s === 10)) this.bass(midi(b), t, boss ? 0.16 : 0.15, boss ? 0.22 : 0.4);
    }
    // vinyl crackle
    if (I >= 0 && Math.random() < 0.25) this.crackle(t + Math.random() * 0.05);
  }

  // ------------------------------------------------ instruments
  _env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  musicBox(f, t, v) {
    const c = this.ctx, g = c.createGain();
    for (const [mul, amp, type] of [[1, 1, 'sine'], [2, 0.28, 'sine'], [4.01, 0.08, 'triangle']]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f * mul;
      const og = c.createGain(); og.gain.value = amp;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.6);
    }
    this._env(g, t, 0.004, v, 1.3);
    g.connect(this.musicBus); g.connect(this.echoIn);
  }
  keys(f, t, v, dur) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1300;
    for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.3); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.06); g.gain.setTargetAtTime(0.0001, t + dur * 0.6, dur * 0.25);
    lp.connect(g); g.connect(this.musicBus);
  }
  bass(f, t, v, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 320;
    const s = c.createOscillator(); s.type = 'sine'; s.frequency.value = f;
    o.connect(lp); s.connect(g); lp.connect(g);
    this._env(g, t, 0.01, v, dur);
    g.connect(this.musicBus); o.start(t); s.start(t); o.stop(t + dur + 0.1); s.stop(t + dur + 0.1);
  }
  kick(t, v) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    this._env(g, t, 0.003, v, 0.28);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.35);
  }
  _noise(t, dur, type, freq, v, bus, q = 0.8) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(g); g.connect(bus || this.musicBus);
    this._env(g, t, 0.003, v, dur);
    s.start(t, Math.random() * 1.2); s.stop(t + dur + 0.05);
    return f;
  }
  snare(t, v) { this._noise(t, 0.16, 'bandpass', 1900, v); const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 190; this._env(g, t, 0.002, v * 0.5, 0.08); o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.12); }
  hat(t, v) { this._noise(t, 0.035, 'highpass', 7500, v); }
  crackle(t) { this._noise(t, 0.012, 'highpass', 3000, 0.02 + Math.random() * 0.02); }

  // spotlight: open the filter and play a shimmering chord
  spotlightSwell(on) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicTone.frequency.cancelScheduledValues(t);
    this.musicTone.frequency.setTargetAtTime(on ? 12000 : 5200, t, on ? 0.1 : 0.6);
    if (on && this.music) [60, 64, 67, 71, 74, 79].forEach((n, i) => this.musicBox(midi(n + 12), t + i * 0.06, 0.07));
  }

  // ------------------------------------------------ sound effects
  _tone(type, f0, f1, dur, v, t, bus) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this._env(g, t, 0.005, v, dur);
    o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  bell(f, t, v, dur = 0.5) {
    const c = this.ctx, g = c.createGain();
    for (const [m, a] of [[1, 1], [2.76, 0.25], [5.4, 0.08]]) { const o = c.createOscillator(); o.frequency.value = f * m; const og = c.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.1); }
    this._env(g, t, 0.003, v, dur);
    g.connect(this.sfxBus);
  }
  sfx(name, arg = 0) {
    if (!this.ctx || !this.fx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'jump': this._tone('sine', 380, 760, 0.16, 0.22, t); this._tone('triangle', 760, 1100, 0.1, 0.06, t + 0.02); break;
      case 'jump2': this._tone('sine', 560, 1200, 0.18, 0.2, t); this.bell(1568, t + 0.05, 0.06, 0.3); break;
      case 'slide': this._noise(t, 0.3, 'bandpass', 900, 0.18, this.sfxBus, 0.6).frequency.exponentialRampToValueAtTime(300, t + 0.3); break;
      case 'slam': this._tone('sine', 220, 50, 0.25, 0.4, t); this._noise(t, 0.18, 'lowpass', 600, 0.25, this.sfxBus); break;
      case 'land': this._tone('sine', 140, 70, 0.08, 0.12, t); break;
      case 'lane': this._noise(t, 0.09, 'bandpass', 2400, 0.06, this.sfxBus, 1.2); break;
      case 'shoot': this._tone('triangle', 1400, 520, 0.14, 0.13, t); this._tone('sine', 2100, 1500, 0.06, 0.05, t); break;
      case 'wallhit': this._tone('square', 160, 90, 0.08, 0.08, t); this._noise(t, 0.08, 'bandpass', 1200, 0.15, this.sfxBus); break;
      case 'wallbreak': this._noise(t, 0.45, 'lowpass', 1400, 0.35, this.sfxBus); this._tone('sine', 120, 40, 0.35, 0.35, t); this.bell(1046, t + 0.08, 0.06); break;
      case 'pop': this._tone('sine', 900, 300, 0.12, 0.2, t); this._noise(t, 0.06, 'highpass', 3000, 0.1, this.sfxBus); break;
      case 'blocked': this._tone('square', 300, 280, 0.05, 0.05, t); break;
      case 'heart': { const n = PENTA[Math.min(PENTA.length - 1, arg)]; this.bell(midi(n), t, 0.12, 0.35); break; }
      case 'mochi': this.bell(midi(84), t, 0.14); this.bell(midi(91), t + 0.08, 0.12); break;
      case 'golden': [84, 88, 91, 96].forEach((n, i) => this.bell(midi(n), t + i * 0.06, 0.13, 0.6)); break;
      case 'extra': this.bell(midi(79), t, 0.12, 0.3); this.bell(midi(86), t + 0.05, 0.08, 0.3); break;
      case 'power': [72, 76, 79, 84].forEach((n, i) => this._tone('triangle', midi(n), 0, 0.14, 0.12, t + i * 0.05)); break;
      case 'skill': this.bell(midi(88 + Math.min(arg, 4) * 2), t, 0.08, 0.25); break;
      case 'close': this._noise(t, 0.22, 'bandpass', 1800, 0.14, this.sfxBus, 2).frequency.exponentialRampToValueAtTime(600, t + 0.22); break;
      case 'chain': [79, 84, 88].forEach((n, i) => this.bell(midi(n + arg), t + i * 0.05, 0.08, 0.3)); break;
      case 'hit': this._tone('sawtooth', 220, 60, 0.4, 0.28, t); this._noise(t, 0.3, 'lowpass', 900, 0.35, this.sfxBus); break;
      case 'shield': this.bell(midi(96), t, 0.12, 0.4); this._noise(t, 0.3, 'highpass', 4000, 0.15, this.sfxBus); break;
      case 'puddle': this._noise(t, 0.3, 'bandpass', 700, 0.25, this.sfxBus, 1.5); this._tone('sine', 600, 200, 0.2, 0.08, t); break;
      case 'spotlight': [60, 67, 72, 76, 79, 84].forEach((n, i) => this._tone('triangle', midi(n), 0, 0.5, 0.08, t + i * 0.04)); this._noise(t, 1.0, 'highpass', 5000, 0.12, this.sfxBus); break;
      case 'ready': this.bell(midi(88), t, 0.1); this.bell(midi(93), t + 0.1, 0.1); break;
      case 'level': [72, 76, 79, 84, 88].forEach((n, i) => this.bell(midi(n), t + i * 0.07, 0.1, 0.5)); break;
      case 'ring': for (let i = 0; i < 6; i++) this._tone('square', i % 2 ? 1320 : 1180, 0, 0.04, 0.025, t + i * 0.05); break;
      case 'bosshit': this._tone('square', 520, 380, 0.07, 0.07, t); this.bell(midi(76), t, 0.06, 0.2); break;
      case 'bossblock': this._tone('square', 900, 850, 0.04, 0.05, t); break;
      case 'bossintro': this._tone('sawtooth', 110, 55, 1.2, 0.18, t); [57, 60, 64].forEach((n, i) => this._tone('triangle', midi(n), 0, 0.8, 0.08, t + 0.2 + i * 0.15)); break;
      case 'bossdie': this._noise(t, 1.2, 'lowpass', 2000, 0.4, this.sfxBus); this._tone('sine', 300, 40, 1.0, 0.3, t); break;
      case 'victory': [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => this.bell(midi(n), t + i * 0.11, 0.14, 0.7)); break;
      case 'tick': this._tone('square', 1800, 0, 0.02, 0.05, t); this._tone('square', 1500, 0, 0.02, 0.05, t + 0.12); break;
      case 'bell': this.bell(midi(81), t, 0.16, 0.8); this.bell(midi(82), t + 0.02, 0.1, 0.8); break;
      case 'swoosh': case 'whoosh': this._noise(t, 0.4, 'bandpass', 600, 0.2, this.sfxBus, 0.8).frequency.exponentialRampToValueAtTime(2200, t + 0.35); break;
      case 'zap': this._tone('sawtooth', 1200, 200, 0.18, 0.08, t); break;
      case 'thunder': this._noise(t, 0.8, 'lowpass', 500, 0.45, this.sfxBus); break;
      case 'thunk': this._tone('sine', 160, 60, 0.15, 0.3, t); break;
      case 'charge': this._tone('sine', 300, 1400, 0.95, 0.08, t); break;
      case 'laser': this._tone('sawtooth', 900, 700, 0.35, 0.1, t); this._noise(t, 0.35, 'highpass', 3000, 0.1, this.sfxBus); break;
      case 'portal': [64, 67, 71, 74, 76, 79, 83].forEach((n, i) => this.bell(midi(n + 12), t + i * 0.09, 0.09, 0.9)); break;
      case 'borahae': [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.bell(midi(n + 12), t + i * 0.08, 0.1, 1.0)); break;
      case 'click': this._tone('sine', 900, 700, 0.05, 0.08, t); break;
      case 'over': [67, 64, 60, 55].forEach((n, i) => this._tone('triangle', midi(n), 0, 0.4, 0.1, t + i * 0.16)); break;
      case 'yawn': this._tone('sine', 400, 200, 0.8, 0.08, t); break;
    }
  }
}
