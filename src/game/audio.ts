/** Mini-synthétiseur WebAudio pour les effets du jeu. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;

  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol = 1, slide = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol = 0.6, hp = 400) {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  play(name: string) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case "click": this.tone(660, 0.06, "square", 0.25); break;
      case "place": this.tone(220, 0.1, "triangle", 0.5, 60); this.noise(0.08, 0.2, 900); break;
      case "error": this.tone(140, 0.16, "sawtooth", 0.4, -40); break;
      case "chop": this.noise(0.12, 0.55, 700); this.tone(180, 0.09, "triangle", 0.35, -60); break;
      case "mine": this.noise(0.09, 0.5, 1400); this.tone(900, 0.05, "square", 0.2, -300); break;
      case "build": this.tone(300, 0.08, "square", 0.3, 120); this.noise(0.06, 0.2, 1200); break;
      case "harvest": this.tone(520, 0.09, "triangle", 0.4, 160); break;
      case "eat": this.tone(340, 0.07, "sine", 0.4, -80); break;
      case "heal": this.tone(480, 0.22, "sine", 0.35, 180); break;
      case "trap": this.noise(0.18, 0.6, 300); this.tone(120, 0.2, "sawtooth", 0.4, -50); break;
      case "shot": this.noise(0.07, 0.4, 2000); this.tone(1200, 0.05, "square", 0.2, -700); break;
      case "hit": this.noise(0.08, 0.45, 500); break;
      case "death": this.tone(160, 0.4, "sawtooth", 0.4, -110); break;
      case "alarm":
        this.tone(680, 0.18, "square", 0.35);
        setTimeout(() => this.tone(520, 0.18, "square", 0.35), 200);
        setTimeout(() => this.tone(680, 0.24, "square", 0.35), 400);
        break;
      case "join": this.tone(392, 0.12, "triangle", 0.4); setTimeout(() => this.tone(523, 0.16, "triangle", 0.4), 130); break;
      case "levelup": this.tone(440, 0.1, "triangle", 0.4); setTimeout(() => this.tone(660, 0.18, "triangle", 0.4), 110); break;
      case "demolish": this.noise(0.2, 0.5, 250); this.tone(100, 0.18, "triangle", 0.4, -40); break;
      case "shoot": this.noise(0.07, 0.4, 2000); this.tone(1200, 0.05, "square", 0.2, -700); break;
      case "die": this.tone(160, 0.4, "sawtooth", 0.4, -110); break;
      case "ui": this.tone(392, 0.12, "triangle", 0.4); setTimeout(() => this.tone(523, 0.16, "triangle", 0.4), 130); break;
    }
  }
}

export const sfx = new Sfx();
