// Procedural Web Audio API stadium & football sound synthesizer — zero external MP3s.

export class StadiumAudioEngine {
  private ctx: AudioContext | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;

  unlock(): void {
    if (this.unlocked) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.startCrowdBed();
      this.unlocked = true;
    } catch {
      // Ignore blocked audio gracefully
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(muted ? 0 : 0.045, this.ctx.currentTime, 0.12);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private startCrowdBed(): void {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-ish noise for natural stadium roar ambience
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 2.2;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.045;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.crowdFilter = filter;
    this.crowdGain = gain;
  }

  setCrowdExcitement(level: number): void {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter || this.muted) return;
    const targetGain = 0.04 + Math.min(1, level) * 0.16;
    const targetFreq = 480 + Math.min(1, level) * 620;
    this.crowdGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.25);
    this.crowdFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.25);
  }

  playKick(power = 0.6): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135 + power * 45, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.18 + power * 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playPostClang(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    for (const freq of [420, 635, 980]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  }

  playWhistle(kind: 'short' | 'double' | 'fulltime' = 'short'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const pulses = kind === 'fulltime' ? [0, 0.35, 0.7] : kind === 'double' ? [0, 0.28] : [0];
    pulses.forEach((offset, idx) => {
      if (!this.ctx) return;
      const start = now + offset;
      const dur = kind === 'fulltime' && idx === 2 ? 0.52 : 0.2;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2880, start);
      lfo.frequency.value = 34;
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.02);
      gain.gain.setValueAtTime(0.08, start + dur - 0.03);
      gain.gain.linearRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      lfo.start(start);
      osc.stop(start + dur + 0.02);
      lfo.stop(start + dur + 0.02);
    });
  }

  playGoalRoar(): void {
    this.setCrowdExcitement(1.0);
    window.setTimeout(() => this.setCrowdExcitement(0.25), 3200);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
