class ArcadeAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(freq: number, endFreq: number, duration: number, type: OscillatorType, gainVal = 0.08) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  shoot() {
    this.playTone(680, 340, 0.06, 'triangle', 0.045);
  }

  hit() {
    this.playTone(460, 720, 0.09, 'sine', 0.07);
  }

  fever() {
    this.playTone(523, 1046, 0.25, 'triangle', 0.09);
  }

  damage() {
    this.playTone(220, 90, 0.22, 'sawtooth', 0.08);
  }

  powerUp() {
    this.playTone(660, 990, 0.14, 'sine', 0.07);
  }

  bonk(isBomb = false) {
    if (isBomb) {
      this.playTone(170, 65, 0.24, 'sawtooth', 0.09);
    } else {
      this.playTone(520, 260, 0.08, 'triangle', 0.085);
    }
  }

  pop(combo = 0) {
    const semitone = combo % 8;
    const freq = 440 * Math.pow(2, semitone / 12);
    this.playTone(freq, freq * 1.45, 0.08, 'sine', 0.075);
  }
}

export const arcadeAudio = new ArcadeAudio();
