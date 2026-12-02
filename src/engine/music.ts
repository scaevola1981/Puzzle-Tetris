/**
 * Background Music Engine (public/audio/muzica.mp3)
 * - Routes through a Web Audio GainNode so background volume works reliably on iOS Safari
 *   (iOS ignores HTMLAudioElement.volume and always plays it at 100% unless routed via GainNode!)
 * - Auto-pauses when iPhone screen locks or tab goes to background (visibilitychange)
 */

const BASE = import.meta.env.BASE_URL || '/';
const MUSIC_URL = `${BASE}audio/muzica.mp3`;

class CandyMusicEngine {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private sourceConnected = false;
  private enabled = true;
  private unlocked = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pause();
        } else if (this.enabled && this.unlocked) {
          this.play();
        }
      });
    }
  }

  private getAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio(MUSIC_URL);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0.22; // Desktop fallback; iOS volume is controlled by GainNode below
      el.crossOrigin = 'anonymous';
      this.audio = el;
    }
    return this.audio;
  }

  private ensureWebAudioGain() {
    const el = this.getAudio();
    if (!el || this.sourceConnected || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      const source = this.ctx.createMediaElementSource(el);
      const gain = this.ctx.createGain();
      // Soft background level (~18%) so SFX and voice commentary stand out clearly on iPhone
      gain.gain.value = 0.18;
      source.connect(gain);
      gain.connect(this.ctx.destination);
      this.gainNode = gain;
      this.sourceConnected = true;
    } catch {
      // Keep direct HTMLAudioElement playback if MediaElementSource is unavailable
    }
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.pause();
    } else if (this.unlocked) {
      this.play();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /** Must be called inside a user gesture (pointerdown / touchstart / click) on iOS Safari */
  public unlockAndStart(): void {
    this.unlocked = true;
    this.ensureWebAudioGain();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.enabled) {
      this.play();
    }
  }

  private play() {
    const el = this.getAudio();
    if (!el || !this.enabled) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.gainNode) {
      this.gainNode.gain.value = 0.18;
    }
    if (!el.paused) return;
    const p = el.play();
    if (p) {
      p.catch(() => {
        // Will retry on next user gesture if autoplay policy blocked it
      });
    }
  }

  private pause() {
    if (this.audio && !this.audio.paused) {
      try {
        this.audio.pause();
      } catch {
        // ignore
      }
    }
  }
}

export const musicEngine = new CandyMusicEngine();
