/**
 * Background Music Engine (public/audio/muzica.mp3)
 * - Routes through a Web Audio GainNode so volume +/- works reliably on iOS Safari
 *   (iOS ignores HTMLAudioElement.volume unless routed via GainNode!)
 * - Auto-pauses when iPhone screen locks or tab goes to background (visibilitychange)
 */

const BASE = import.meta.env.BASE_URL || '/';
const TRACK_STORAGE_KEY = 'bomboane_bloc_music_track_v1';

export type MusicTrackId = 'original' | 'candy' | 'cristal' | 'chill';

export interface MusicTrackOption {
  id: MusicTrackId;
  label: string;
  emoji: string;
  url: string;
}

export const MUSIC_TRACKS: MusicTrackOption[] = [
  { id: 'original', label: 'Originală', emoji: '🎵', url: `${BASE}audio/muzica.mp3` },
  { id: 'candy', label: 'Cofetăria Veselă', emoji: '🍬', url: `${BASE}audio/muzica_candy.mp3` },
  { id: 'cristal', label: 'Palatul Cristalelor', emoji: '💎', url: `${BASE}audio/muzica_cristal.mp3` },
  { id: 'chill', label: 'Vacanță Dulce', emoji: '🌴', url: `${BASE}audio/muzica_chill.mp3` },
];

function loadSavedTrackId(): MusicTrackId {
  try {
    const raw = localStorage.getItem(TRACK_STORAGE_KEY) as MusicTrackId | null;
    if (raw && MUSIC_TRACKS.some((t) => t.id === raw)) return raw;
  } catch {
    // ignore
  }
  return 'original';
}

class CandyMusicEngine {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private sourceConnected = false;
  private enabled = true;
  private volumePercent = 25; // 0..100
  private unlocked = false;
  private currentTrackId: MusicTrackId = loadSavedTrackId();

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pause();
        } else if (this.enabled && this.volumePercent > 0 && this.unlocked) {
          this.play();
        }
      });
    }
  }

  private computeGain(): number {
    if (!this.enabled || this.volumePercent <= 0) return 0;
    // Map 0..100% -> 0..0.85 linear gain
    return (this.volumePercent / 100) * 0.85;
  }

  private getTrackUrl(id: MusicTrackId): string {
    return MUSIC_TRACKS.find((t) => t.id === id)?.url ?? MUSIC_TRACKS[0].url;
  }

  public getTrackId(): MusicTrackId {
    return this.currentTrackId;
  }

  public setTrack(id: MusicTrackId): void {
    this.currentTrackId = id;
    try {
      localStorage.setItem(TRACK_STORAGE_KEY, id);
    } catch {
      // ignore
    }
    const el = this.getAudio();
    if (!el) return;
    const wasPlaying = !el.paused || (this.enabled && this.volumePercent > 0);
    el.pause();
    el.src = this.getTrackUrl(id);
    el.load();
    this.unlocked = true;
    this.ensureWebAudioGain();
    if (wasPlaying && this.enabled && this.volumePercent > 0) {
      this.play();
    }
  }

  private getAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio(this.getTrackUrl(this.currentTrackId));
      el.loop = true;
      el.preload = 'auto';
      el.volume = Math.min(1, this.computeGain());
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
      gain.gain.value = this.computeGain();
      source.connect(gain);
      gain.connect(this.ctx.destination);
      this.gainNode = gain;
      this.sourceConnected = true;
    } catch {
      // Fallback to direct HTMLAudioElement playback
    }
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.applyVolume();
    if (!enabled || this.volumePercent <= 0) {
      this.pause();
    } else if (this.unlocked) {
      this.play();
    }
  }

  public setVolume(percent: number) {
    this.volumePercent = Math.max(0, Math.min(100, Math.round(percent)));
    this.enabled = this.volumePercent > 0;
    this.applyVolume();
    if (this.volumePercent <= 0) {
      this.pause();
    } else if (this.unlocked) {
      this.play();
    }
  }

  private applyVolume() {
    const val = this.computeGain();
    if (this.gainNode) {
      this.gainNode.gain.value = val;
    }
    if (this.audio && !this.sourceConnected) {
      this.audio.volume = Math.min(1, val);
    }
  }

  public isEnabled(): boolean {
    return this.enabled && this.volumePercent > 0;
  }

  /** Must be called inside a user gesture (pointerdown / touchstart / click) on iOS Safari */
  public unlockAndStart(): void {
    this.unlocked = true;
    this.ensureWebAudioGain();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.enabled && this.volumePercent > 0) {
      this.play();
    }
  }

  private play() {
    const el = this.getAudio();
    if (!el || !this.enabled || this.volumePercent <= 0) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.applyVolume();
    if (!el.paused) return;
    const p = el.play();
    if (p) {
      p.catch(() => {});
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
