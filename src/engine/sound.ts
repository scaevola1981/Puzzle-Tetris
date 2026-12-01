/**
 * Web Audio API candy synthesizer with iOS Safari touch-unlock handler.
 * Zero external MP3 downloads required, instant tactile latency.
 */

class CandyAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private unlocked = false;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    return this.ctx;
  }

  /** Must be called inside a user gesture (pointerdown / touchstart / click) on iOS Safari */
  public unlock(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!this.unlocked) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        this.unlocked = true;
      } catch {
        // Ignore if not yet allowed
      }
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.16,
    delay = 0,
    slideToFreq?: number
  ) {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, start + duration);
    }

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public playRotate() {
    this.playTone(540, 0.065, 'triangle', 0.13, 0, 740);
  }

  public playPickup() {
    this.playTone(380, 0.055, 'sine', 0.11, 0, 520);
  }

  public playPlace() {
    this.playTone(230, 0.09, 'sine', 0.19, 0, 150);
    this.playTone(460, 0.06, 'triangle', 0.1, 0.02, 580);
  }

  public playInvalid() {
    this.playTone(170, 0.1, 'sawtooth', 0.07, 0, 130);
  }

  public playLineClear(linesCount: number) {
    const baseNotes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    const count = Math.min(baseNotes.length, Math.max(2, linesCount + 1));
    for (let i = 0; i < count; i++) {
      this.playTone(baseNotes[i], 0.18, 'triangle', 0.16, i * 0.055);
    }
  }

  public playColorExplosion() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'sine', 0.17, idx * 0.045);
      this.playTone(n * 1.5, 0.16, 'triangle', 0.07, idx * 0.045 + 0.02);
    });
  }

  public playTrapSent() {
    this.playTone(320, 0.12, 'triangle', 0.15, 0, 880);
    this.playTone(880, 0.12, 'sine', 0.12, 0.1, 1180);
  }

  public playTrapReceived() {
    this.playTone(420, 0.16, 'sawtooth', 0.1, 0, 160);
    this.playTone(240, 0.18, 'square', 0.07, 0.08, 120);
  }

  public playVictory() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const delays = [0, 0.09, 0.18, 0.28, 0.42, 0.52];
    fanfare.forEach((freq, i) => {
      this.playTone(freq, 0.28, 'triangle', 0.18, delays[i]);
    });
  }

  public playGameOver() {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((freq, i) => {
      this.playTone(freq, 0.22, 'sine', 0.14, i * 0.12);
    });
  }

  public playClick() {
    this.playTone(620, 0.045, 'sine', 0.09, 0, 720);
  }
}

export const soundEngine = new CandyAudioEngine();
