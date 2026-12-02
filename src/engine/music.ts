/**
 * Cozy Candy Background Music Engine (Web Audio API)
 * - Soft, cheerful 8-bar marimba & warm pad loop (~104 BPM)
 * - Low, balanced volume so SFX and Romanian voice commentary shine clearly
 * - Auto-pauses when iPhone screen locks or tab goes to background (visibilitychange)
 * - iOS Safari touch-unlock safe
 */

// Frequencies (Hz) in C major pentatonic / warm pop progression (C - G - Am - F)
const MELODY_SEQ: Array<number | null> = [
  // Bar 1 (C)
  523.25, null, 659.25, 783.99, null, 659.25, 587.33, null,
  // Bar 2 (G)
  587.33, null, 783.99, 659.25, null, 587.33, 493.88, null,
  // Bar 3 (Am)
  440.0, null, 523.25, 659.25, null, 783.99, 659.25, null,
  // Bar 4 (F)
  698.46, null, 659.25, 523.25, null, 587.33, 523.25, null,
  // Bar 5 (C - playful lift)
  783.99, null, 880.0, 1046.5, null, 880.0, 783.99, null,
  // Bar 6 (G)
  659.25, null, 783.99, 587.33, null, 659.25, 587.33, null,
  // Bar 7 (Am)
  523.25, null, 659.25, 880.0, null, 783.99, 659.25, null,
  // Bar 8 (F -> G resolve)
  523.25, 587.33, 659.25, null, 587.33, null, 523.25, null,
];

const BASS_CHORDS: number[] = [
  130.81, // C3
  196.0,  // G3
  220.0,  // A3
  174.61, // F3
  130.81, // C3
  196.0,  // G3
  220.0,  // A3
  174.61, // F3
];

class CandyMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private started = false;
  private step = 0;
  private timerId: number | null = null;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pauseLoop();
        } else if (this.enabled && this.started) {
          this.startLoop();
        }
      });
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.075;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    return this.ctx;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.pauseLoop();
    } else if (this.started) {
      this.startLoop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /** Must be called on first user touch/click on iOS Safari */
  public unlockAndStart(): void {
    this.started = true;
    const ctx = this.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.enabled) {
      this.startLoop();
    }
  }

  private playMarimbaNote(freq: number, dur: number, vol: number) {
    const ctx = this.getContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    harm.type = 'triangle';
    harm.frequency.setValueAtTime(freq * 2, now);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    harm.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + dur + 0.03);
    harm.stop(now + dur + 0.03);
  }

  private playWarmPad(freq: number, dur: number) {
    const ctx = this.getContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  private tick = () => {
    if (!this.enabled || (typeof document !== 'undefined' && document.hidden)) return;
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
      return;
    }

    const note = MELODY_SEQ[this.step % MELODY_SEQ.length];
    if (note) {
      this.playMarimbaNote(note, 0.34, 0.55);
    }

    // Play a soft warm bass pad at the start of every 8-step bar
    if (this.step % 8 === 0) {
      const barIdx = Math.floor((this.step % MELODY_SEQ.length) / 8);
      const bassFreq = BASS_CHORDS[barIdx % BASS_CHORDS.length];
      this.playWarmPad(bassFreq, 2.0);
    }

    this.step = (this.step + 1) % MELODY_SEQ.length;
  };

  private startLoop() {
    if (this.timerId !== null) return;
    const ctx = this.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    // ~285ms per 8th note (~105 BPM cozy puzzle tempo)
    this.tick();
    this.timerId = window.setInterval(this.tick, 285);
  }

  private pauseLoop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}

export const musicEngine = new CandyMusicEngine();
