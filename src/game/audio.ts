/* Petits effets sonores synthétisés en WebAudio — aucune ressource externe. */

export type SfxName =
  | "click" | "ui" | "build" | "demolish" | "hit" | "shoot"
  | "alarm" | "die" | "error" | "eat" | "level";

class Sfx {
  private ctx: AudioContext | null = null;
  muted = false;

  init() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  play(name: SfxName) {
    if (this.muted) return;
    this.init();
    switch (name) {
      case "click": this.tone(660, 0.05, "square", 0.06); break;
      case "ui": this.tone(520, 0.08, "triangle", 0.1); this.tone(780, 0.1, "triangle", 0.08, undefined, 0.06); break;
      case "build": this.tone(200, 0.09, "square", 0.12, 140); this.noise(0.06, 0.08); break;
      case "demolish": this.noise(0.18, 0.14); this.tone(120, 0.16, "sawtooth", 0.08, 60); break;
      case "hit": this.noise(0.07, 0.12); this.tone(240, 0.06, "square", 0.08, 120); break;
      case "shoot": this.tone(900, 0.08, "sawtooth", 0.08, 200); this.noise(0.05, 0.06); break;
      case "alarm":
        this.tone(440, 0.22, "sawtooth", 0.1, 330);
        this.tone(440, 0.22, "sawtooth", 0.1, 330, 0.28);
        break;
      case "die": this.tone(180, 0.3, "triangle", 0.12, 50); break;
      case "error": this.tone(140, 0.16, "sawtooth", 0.09, 90); break;
      case "eat": this.tone(340, 0.06, "triangle", 0.08, 280); break;
      case "level": this.tone(520, 0.1, "triangle", 0.1); this.tone(660, 0.1, "triangle", 0.1, undefined, 0.09); this.tone(880, 0.16, "triangle", 0.1, undefined, 0.18); break;
    }
  }
}

export const sfx = new Sfx();
