/**
 * Web Audio API candy synthesizer with iOS Safari touch-unlock handler.
 * Tuned to the chosen Candy Sound Palette:
 * - Place: Marimba Caldă
 * - Rotate: Picătură Dulce
 * - 1 Line: Clopoțel Vesel
 * - Combo (2+ lines): Explozie de Stele
 * - Color Explosion x2: Curcubeu Magic
 * - Obstacle Break: Gheață Spartă
 */

const BASE = import.meta.env.BASE_URL || '/';

const CUSTOM_SFX_URLS: Partial<Record<'line1' | 'line2' | 'victory' | 'gameover', string>> = {
  line1: `${BASE}audio/spargere-o-linie-V2.wav`,
  line2: `${BASE}audio/sunet-spargere-doua-linii.wav`,
  victory: `${BASE}audio/trecere-nivel-urmator.wav`,
  gameover: `${BASE}audio/ratare-cerinte-nivel.wav`,
};

class CandyAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxMaster: GainNode | null = null;
  private enabled = true;
  private volumePercent = 80; // 0..100
  private unlocked = false;
  private customBuffers: Map<string, AudioBuffer> = new Map();
  private loadingBuffers = false;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.applyGain();
  }

  public isEnabled(): boolean {
    return this.enabled && this.volumePercent > 0;
  }

  public setVolume(percent: number) {
    this.volumePercent = Math.max(0, Math.min(100, Math.round(percent)));
    this.enabled = this.volumePercent > 0;
    this.applyGain();
  }

  private applyGain() {
    if (!this.sfxMaster) return;
    // Scale 0..100% -> 0..3.2x gain (with DynamicsCompressorNode preventing clipping)
    const gain = this.enabled ? (this.volumePercent / 100) * 3.2 : 0;
    this.sfxMaster.gain.value = gain;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const master = this.ctx.createGain();
        master.gain.value = this.enabled ? (this.volumePercent / 100) * 3.2 : 0;
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -6;
        limiter.knee.value = 12;
        limiter.ratio.value = 8;
        master.connect(limiter);
        limiter.connect(this.ctx.destination);
        this.sfxMaster = master;
      }
    }
    return this.ctx;
  }

  /** Shared unlocked AudioContext for Voice Engine so iOS Safari never suspends a secondary context */
  public getSharedContext(): AudioContext | null {
    const ctx = this.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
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
    this.preloadCustomBuffers();
  }

  private preloadCustomBuffers() {
    if (this.loadingBuffers) return;
    const ctx = this.getContext();
    if (!ctx) return;
    this.loadingBuffers = true;

    for (const [key, url] of Object.entries(CUSTOM_SFX_URLS)) {
      if (!url || this.customBuffers.has(key)) continue;
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
        .then((decoded) => {
          if (decoded) {
            this.customBuffers.set(key, decoded);
          }
        })
        .catch(() => {
          // Keep synthesized fallback if decoding fails
        });
    }
  }

  private playCustomBuffer(key: keyof typeof CUSTOM_SFX_URLS, gainVal = 0.65, playbackRate = 1): boolean {
    if (!this.enabled) return true;
    const ctx = this.getContext();
    const buffer = this.customBuffers.get(key);
    if (!ctx || !buffer) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = playbackRate;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      src.connect(g);
      g.connect(this.sfxMaster ?? ctx.destination);
      src.start(0);
      return true;
    } catch {
      return false;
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
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(this.sfxMaster ?? ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume = 0.16, delay = 0) {
    if (!this.enabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const start = ctx.currentTime + delay;
    const bufSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxMaster ?? ctx.destination);

    src.start(start);
  }

  /** Picătură Dulce (90° rotation) */
  public playRotate() {
    this.playTone(420, 0.06, 'sine', 0.17, 0, 880);
    this.playTone(880, 0.045, 'sine', 0.1, 0.03, 1140);
  }

  /** Soft lift pop */
  public playPickup() {
    this.playTone(360, 0.055, 'sine', 0.12, 0, 560);
  }

  /** Marimba Caldă (piece snap onto grid) */
  public playPlace(streak = 0) {
    const pitchBoost = 1 + Math.min(streak, 6) * 0.035;
    this.playTone(392 * pitchBoost, 0.14, 'sine', 0.23, 0);
    this.playTone(784 * pitchBoost, 0.085, 'triangle', 0.08, 0);
  }

  public playInvalid() {
    this.playTone(170, 0.1, 'sawtooth', 0.07, 0, 130);
  }

  /**
   * 1 Line: Clopoțel Vesel
   * 2+ Lines (Combo): Explozie de Stele
   */
  public playLineClear(linesCount: number, streak = 0) {
    const pitchBoost = 1 + Math.min(streak, 5) * 0.04;

    if (linesCount <= 1) {
      // Custom recorded WAV for 1-line clear (routed through sfxMaster GainNode for iOS volume control)
      if (this.playCustomBuffer('line1', 0.72, 1 + Math.min(streak, 5) * 0.03)) {
        return;
      }
      // Fallback: Clopoțel Vesel
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const freq = f * pitchBoost;
        this.playTone(freq, 0.22, 'sine', 0.2, i * 0.055);
        this.playTone(freq * 2, 0.14, 'triangle', 0.06, i * 0.055);
      });
    } else {
      // Custom recorded WAV for 2+ lines cleared (slight pitch lift on 3+ lines / streak)
      const rate = (linesCount >= 3 ? 1.07 : 1) + Math.min(streak, 5) * 0.025;
      if (this.playCustomBuffer('line2', 0.8, rate)) {
        return;
      }
      // Fallback: Explozie de Stele (scales up for 3+ lines)
      this.playNoiseBurst(0.12, 1850, 0.16, 0);
      const baseNotes =
        linesCount >= 3
          ? [587.33, 739.99, 880, 1174.66, 1479.98, 1760]
          : [587.33, 739.99, 880, 1174.66, 1479.98];
      baseNotes.forEach((f, i) => {
        const freq = f * pitchBoost;
        this.playTone(freq, 0.24, 'sine', 0.17, 0.035 + i * 0.045);
        this.playTone(freq * 1.5, 0.14, 'triangle', 0.05, 0.05 + i * 0.045);
      });
    }
  }

  /** Curcubeu Magic (Color Explosion x2) */
  public playColorExplosion() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
    notes.forEach((f, i) => {
      this.playTone(f, 0.3, 'sine', 0.17, i * 0.04);
      this.playTone(f * 2, 0.18, 'triangle', 0.05, i * 0.04 + 0.015);
    });
  }

  /** Gheață Spartă (Caramel / Ice obstacle destroyed) */
  public playObstacleBreak() {
    this.playNoiseBurst(0.09, 4200, 0.22, 0);
    this.playTone(1850, 0.09, 'sine', 0.14, 0.01, 900);
    this.playTone(2400, 0.08, 'triangle', 0.1, 0.03, 1400);
  }

  /** Crystalline ascending chime when a flying figurine lands in the top HUD */
  public playFigurineCollect(stepIndex = 0) {
    const notes = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
    const freq = notes[stepIndex % notes.length];
    this.playTone(freq, 0.11, 'sine', 0.13, 0, freq * 1.06);
    this.playTone(freq * 1.5, 0.075, 'triangle', 0.045, 0.012);
  }

  public playTrapSent() {
    this.playTone(320, 0.12, 'triangle', 0.15, 0, 880);
    this.playTone(880, 0.12, 'sine', 0.12, 0.1, 1180);
  }

  public playTrapReceived() {
    this.playNoiseBurst(0.11, 2600, 0.18, 0);
    this.playTone(420, 0.16, 'sawtooth', 0.1, 0, 160);
    this.playTone(240, 0.18, 'square', 0.07, 0.08, 120);
  }

  public playVictory() {
    if (this.playCustomBuffer('victory', 0.85, 1)) {
      return;
    }
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const delays = [0, 0.09, 0.18, 0.28, 0.42, 0.52];
    fanfare.forEach((freq, i) => {
      this.playTone(freq, 0.28, 'triangle', 0.18, delays[i]);
      this.playTone(freq * 2, 0.16, 'sine', 0.05, delays[i] + 0.01);
    });
  }

  public playGameOver() {
    if (this.playCustomBuffer('gameover', 0.85, 1)) {
      return;
    }
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((freq, i) => {
      this.playTone(freq, 0.22, 'sine', 0.14, i * 0.12);
    });
  }

  public playClick() {
    this.playTone(620, 0.045, 'sine', 0.09, 0, 740);
  }
}

export const soundEngine = new CandyAudioEngine();
