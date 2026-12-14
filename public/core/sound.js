/* Töne, im Browser erzeugt (aus Inselreich übernommen) */
import { store } from './util.js';

export const Snd = {
  on: store.get('sound', true), ctx: null,
  toggle() { this.on = !this.on; store.set('sound', this.on); if (this.on) this.turn(); return this.on; },
  ensure() { if (!this.ctx) { try { this.ctx = new AudioContext(); } catch (e) { /* kein Ton verfügbar */ } } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; },
  /* Browser erlauben Ton erst nach der ersten Eingabe */
  ready() { return this.on && (!navigator.userActivation || navigator.userActivation.hasBeenActive) && this.ensure(); },
  tone(f, d, type, vol, delay) {
    const c = this.ready(); if (!c) return;
    const t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.05);
  },
  noise(d, vol, delay, hp) {
    const c = this.ready(); if (!c) return;
    const t = c.currentTime + (delay || 0), len = Math.floor(c.sampleRate * d), b = c.createBuffer(1, len, c.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter();
    fl.type = 'highpass'; fl.frequency.value = hp || 800; src.buffer = b; g.gain.value = vol || 0.2;
    src.connect(fl).connect(g).connect(c.destination); src.start(t);
  },
  dice() { for (let i = 0; i < 4; i++) this.noise(0.05, 0.25, i * 0.11 + Math.random() * 0.04, 1500); },
  place() { this.tone(180, 0.18, 'triangle', 0.25); this.noise(0.08, 0.15, 0, 300); },
  card() { this.noise(0.12, 0.12, 0, 3000); },
  splash() { this.noise(0.3, 0.12, 0, 500); },
  hit() { this.tone(110, 0.3, 'sawtooth', 0.12); this.noise(0.25, 0.25, 0, 200); },
  turn() { this.tone(660, 0.18, 'sine', 0.12); this.tone(880, 0.25, 'sine', 0.12, 0.12); },
  good() { this.tone(660, 0.14, 'triangle', 0.18); this.tone(990, 0.3, 'triangle', 0.18, 0.1); },
  bad() { this.tone(220, 0.3, 'sawtooth', 0.06); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.15, i * 0.14)); }
};
