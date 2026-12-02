/**
 * Background Music Engine (HTML5 Audio — public/audio/muzica.mp3)
 * - Loops seamlessly at a balanced background volume so SFX & voice commentary stay crisp
 * - Auto-pauses when iPhone screen locks or tab goes to background (visibilitychange)
 * - Unlocks cleanly on first user gesture for iOS Safari
 */

const BASE = import.meta.env.BASE_URL || '/';
const MUSIC_URL = `${BASE}audio/muzica.mp3`;

class CandyMusicEngine {
  private audio: HTMLAudioElement | null = null;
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
      el.volume = 0.26;
      this.audio = el;
    }
    return this.audio;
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
    const el = this.getAudio();
    if (!el) return;
    if (this.enabled) {
      this.play();
    }
  }

  private play() {
    const el = this.getAudio();
    if (!el || !this.enabled) return;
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
