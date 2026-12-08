export type AmbiencePreset = 'cafe' | 'rain' | 'library';

/**
 * Maps UI volume percentage [0..100] to a gentle Web Audio gain [0..0.32]
 * so background white noise stays comfortable and never harsh.
 */
export function computeAmbientGain(volumePercent: number): number {
  if (!Number.isFinite(volumePercent)) return 0;
  const clamped = Math.max(0, Math.min(100, volumePercent));
  return Number(((clamped / 100) * 0.32).toFixed(4));
}

class StudyAmbienceEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private running = false;
  private preset: AmbiencePreset = 'cafe';
  private volume = 45;

  private applyPresetFilter() {
    if (!this.filter || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.preset === 'rain') {
      this.filter.type = 'bandpass';
      this.filter.frequency.setValueAtTime(950, now);
      this.filter.Q.setValueAtTime(0.65, now);
    } else if (this.preset === 'library') {
      this.filter.type = 'lowpass';
      this.filter.frequency.setValueAtTime(340, now);
      this.filter.Q.setValueAtTime(0.5, now);
    } else {
      // Warm cozy cafe hum (soft pink/brown filtered noise)
      this.filter.type = 'lowpass';
      this.filter.frequency.setValueAtTime(620, now);
      this.filter.Q.setValueAtTime(0.7, now);
    }
  }

  start(preset: AmbiencePreset = this.preset, volume = this.volume) {
    this.preset = preset;
    this.volume = volume;
    if (typeof window === 'undefined') return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (this.running) {
      this.applyPresetFilter();
      this.setVolume(volume);
      return;
    }

    // Generate 3-second seamless pink-tinted noise buffer
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(computeAmbientGain(this.volume), this.ctx.currentTime);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    this.source = source;
    this.filter = filter;
    this.masterGain = gain;
    this.applyPresetFilter();

    source.start();
    this.running = true;
  }

  setPreset(preset: AmbiencePreset) {
    this.preset = preset;
    if (this.running) {
      this.applyPresetFilter();
    }
  }

  setVolume(volumePercent: number) {
    this.volume = volumePercent;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        computeAmbientGain(volumePercent),
        this.ctx.currentTime,
        0.08
      );
    }
  }

  stop() {
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
        // ignore if already stopped
      }
      this.source = null;
    }
    this.filter?.disconnect();
    this.masterGain?.disconnect();
    this.filter = null;
    this.masterGain = null;
    this.running = false;
  }
}

export const studyAmbience = new StudyAmbienceEngine();
