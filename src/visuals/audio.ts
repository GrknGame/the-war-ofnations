class SoundEngine {
  private ctx: AudioContext | null = null;
  public volume = 0.5;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || this.volume <= 0) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gainMult = 0.15, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, this.volume * gainMult), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  click() {
    this.tone(540, 0.05, 'triangle', 0.08);
  }

  coin() {
    this.tone(987, 0.08, 'sine', 0.12, 0);
    this.tone(1318, 0.14, 'sine', 0.12, 0.07);
  }

  warHorn() {
    this.tone(146.8, 0.45, 'sawtooth', 0.14, 0);
    this.tone(196.0, 0.55, 'sawtooth', 0.12, 0.18);
  }

  alarm() {
    this.tone(440, 0.16, 'square', 0.12, 0);
    this.tone(330, 0.16, 'square', 0.12, 0.18);
    this.tone(440, 0.18, 'square', 0.12, 0.36);
  }

  peace() {
    this.tone(523.25, 0.25, 'sine', 0.12, 0);
    this.tone(659.25, 0.25, 'sine', 0.12, 0.12);
    this.tone(783.99, 0.4, 'sine', 0.14, 0.24);
  }
}

export const gameAudio = new SoundEngine();
