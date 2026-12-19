// 효과음: 파일 없이 WebAudio 로 만든다. 첫 터치 때 켜지고, 막히면 조용히 넘어간다.
const SFX = {
  ctx: null, on: true,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
  },
  tone(type, f0, f1, dur, vol, delay) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol, f0, f1, delay, type) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, t = c.currentTime + (delay || 0), n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = type || 'bandpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(t);
  },
  vib(ms) { try { if (this.on && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} },
  play(name) {
    if (!this.on) return; this.init(); if (!this.ctx) return;
    const T = this.tone.bind(this), N = this.noise.bind(this);
    switch (name) {
      case 'tap': T('triangle', 700, 900, .06, .12); break;
      case 'card': T('triangle', 500, 800, .1, .15); N(.08, .1, 3000, 1500); break;
      case 'whoosh': N(.18, .18, 800, 3500, 0, 'bandpass'); break;
      case 'slash': N(.16, .35, 6000, 1200, 0, 'highpass'); T('sawtooth', 900, 200, .12, .12); break;
      case 'hit': T('square', 220, 60, .14, .3); N(.12, .35, 1800, 300); this.vib(25); break;
      case 'bighit': T('square', 160, 40, .28, .4); N(.3, .5, 1500, 120); T('sine', 90, 40, .35, .4); this.vib(60); break;
      case 'shoot': T('sawtooth', 1400, 300, .16, .12); N(.1, .15, 4000, 1000); break;
      case 'magic': [660, 880, 1100, 1320].forEach((f, i) => T('sine', f, f * 1.5, .16, .13, i * .05)); break;
      case 'boom': N(.5, .55, 900, 60, 0, 'lowpass'); T('sine', 120, 35, .45, .5); this.vib([40, 30, 80]); break;
      case 'heal': [523, 659, 784, 1047].forEach((f, i) => T('sine', f, f, .18, .14, i * .08)); break;
      case 'shield': T('triangle', 1200, 1800, .14, .18); T('sine', 2400, 2400, .22, .08, .03); break;
      case 'freeze': [2000, 2600, 3200].forEach((f, i) => T('sine', f, f * .8, .2, .08, i * .04)); N(.2, .1, 6000, 3000, 0, 'highpass'); break;
      case 'burn': N(.4, .25, 2500, 600, 0, 'bandpass'); N(.3, .2, 3500, 900, .1, 'bandpass'); break;
      case 'hurt': T('sawtooth', 300, 90, .25, .3); N(.18, .3, 1200, 200); this.vib([40, 30, 40]); break;
      case 'block': T('triangle', 1000, 1500, .12, .2); T('square', 400, 300, .08, .1); break;
      case 'pop': T('sine', 800, 200, .18, .25); N(.15, .2, 2500, 400); break;
      case 'good': T('sine', 784, 784, .12, .18); T('sine', 1047, 1047, .22, .18, .1); break;
      case 'bad': T('square', 220, 150, .3, .15); break;
      case 'combo': [523, 659, 784, 1047, 1319].forEach((f, i) => T('triangle', f, f, .2, .16, i * .07)); break;
      case 'summon': T('sine', 200, 600, .3, .2); N(.3, .15, 500, 2000); break;
      case 'curse': T('sawtooth', 200, 80, .5, .18); T('sawtooth', 210, 85, .5, .12); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => T('triangle', f, f, .22, .18, i * .12)); break;
      case 'lose': [392, 349, 311, 262].forEach((f, i) => T('triangle', f, f * .97, .35, .18, i * .22)); break;
      case 'turn': T('triangle', 600, 600, .1, .15); T('triangle', 800, 800, .14, .15, .1); break;
    }
  }
};
