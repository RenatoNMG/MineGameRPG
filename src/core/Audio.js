/* ÁUDIO — efeitos e trilha sintetizados; nenhum arquivo externo. A trilha muda de tom e timbre a cada era. */
const FX = {
  chop: [["noise", 700, 200, 0.07, 0.2], ["square", 130, 80, 0.06, 0.1]], mine: [["square", 900, 500, 0.05, 0.07], ["noise", 2500, 900, 0.05, 0.12]],
  breaks: [["noise", 800, 120, 0.25, 0.2]], pickup: [["sine", 620, 930, 0.08, 0.09]], build: [["square", 160, 220, 0.08, 0.12], ["noise", 600, 300, 0.06, 0.12]],
  craft: [["triangle", 440, 440, 0.08, 0.12], ["triangle", 660, 660, 0.12, 0.12, 0.09]], deny: [["square", 160, 120, 0.12, 0.07]], ui: [["triangle", 520, 560, 0.04, 0.06]],
  eat: [["noise", 500, 300, 0.06, 0.14], ["noise", 450, 250, 0.06, 0.14, 0.1]], drink: [["sine", 300, 520, 0.09, 0.12], ["sine", 340, 600, 0.09, 0.12, 0.12]], coin: [["square", 990, 990, 0.05, 0.05], ["square", 1320, 1320, 0.12, 0.05, 0.05]],
  level: [["triangle", 392, 392, 0.12, 0.15], ["triangle", 523, 523, 0.12, 0.15, 0.1], ["triangle", 659, 659, 0.12, 0.15, 0.2], ["triangle", 784, 784, 0.35, 0.15, 0.3]],
  bark: [["square", 420, 180, 0.07, 0.07], ["noise", 900, 400, 0.06, 0.1], ["square", 460, 190, 0.07, 0.07, 0.17], ["noise", 950, 400, 0.06, 0.1, 0.17]], fall: [["sine", 1400, 120, 1.9, 0.1], ["noise", 600, 60, 1.1, 0.4, 1.95], ["sine", 90, 36, 1, 0.34, 1.95]],
  quest: [["triangle", 587, 587, 0.12, 0.12], ["triangle", 880, 880, 0.3, 0.12, 0.12]], era: [["triangle", 262, 262, 0.5, 0.14], ["triangle", 392, 392, 0.5, 0.14, 0.18], ["triangle", 523, 523, 0.5, 0.14, 0.36], ["triangle", 784, 784, 1.2, 0.16, 0.56], ["sine", 131, 131, 1.8, 0.16]],
};
const MUSIC = [
  { root: 196, scale: [0, 3, 5, 7, 10, 12], gap: 1.7, wave: "sine" },
  { root: 220, scale: [0, 3, 5, 7, 10, 12, 15], gap: 1.3, wave: "triangle" },
  { root: 196, scale: [0, 2, 4, 7, 9, 12, 14], gap: 1, wave: "triangle" },
  { root: 174.6, scale: [0, 2, 3, 5, 7, 9, 10, 12], gap: 0.9, wave: "triangle" },
  { root: 146.8, scale: [0, 2, 3, 7, 8, 12, 14], gap: 0.75, wave: "sawtooth" },
  { root: 164.8, scale: [0, 2, 4, 7, 11, 12, 14, 16], gap: 0.7, wave: "sine" }
];

export class Audio {
  constructor() { this.ctx = null; this.muted = localStorage.getItem("minegame-mute") === "1"; this.next = 0; this.last = {}; }

  /** Navegadores só liberam som depois de um gesto do usuário. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.out = this.ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.8;
    this.out.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, len);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  toggle() {
    this.muted = !this.muted;
    localStorage.setItem("minegame-mute", this.muted ? "1" : "0");
    if (this.out) this.out.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }

  play(name) {
    if (!this.ctx || this.muted || !FX[name]) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] || -1) < 0.04) return;
    this.last[name] = now;
    for (const [type, a, b, dur, vol, delay = 0] of FX[name]) this.voice(type, a, b, dur, vol, now + delay);
  }

  voice(type, a, b, dur, vol, at, attack = 0.005) {
    const { ctx } = this;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let src;
    if (type === "noise") {
      src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.8;
      f.frequency.setValueAtTime(a, at); f.frequency.exponentialRampToValueAtTime(b, at + dur);
      src.connect(f); f.connect(g);
    } else {
      src = ctx.createOscillator(); src.type = type;
      src.frequency.setValueAtTime(a, at); src.frequency.exponentialRampToValueAtTime(b, at + dur);
      src.connect(g);
    }
    g.connect(this.out);
    src.start(at); src.stop(at + dur + 0.02);
  }

  /** Trilha generativa: poucas notas longas, mais espaçadas à noite. */
  update(era, night) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now < this.next) return;
    const m = MUSIC[era - 1];
    const f = m.root * 2 ** (m.scale[Math.floor(Math.random() * m.scale.length)] / 12);
    this.voice(m.wave, f, f, 2.4, m.wave === "sawtooth" ? 0.014 : 0.042, now, 0.03);
    if (Math.random() < 0.35) this.voice("sine", m.root / 2, m.root / 2, 4, 0.055, now, 0.6);
    this.next = now + m.gap * (0.7 + Math.random() * 0.9) * (night ? 1.7 : 1);
  }
}
