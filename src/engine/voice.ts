/**
 * Romanian Voice Commentary & Encouragement System
 * - Plays custom recorded audio clips from public/audio/voce/ when available
 * - Falls back seamlessly to Romanian Web Speech API (ro-RO) for other categories
 * - Smart cooldown so lines never spam or overlap
 * - iOS Safari audio & speech unlock on first user touch
 */

export type VoiceCategory = 'victory' | 'combo' | 'color_explosion' | 'pressure' | 'gameover';

const BASE = import.meta.env.BASE_URL || '/';

const CUSTOM_CLIPS: Partial<Record<VoiceCategory, string[]>> = {
  victory: [`${BASE}audio/voce/nivel_nou.mp3.m4a`],
  combo: [`${BASE}audio/voce/Combo_mutare.mp3.m4a`],
  color_explosion: [`${BASE}audio/voce/Combo_mutare.mp3.m4a`],
};

const PHRASES_RO: Record<VoiceCategory, string[]> = {
  victory: [
    'Bravo!',
    'Superb, ai trecut mai departe!',
    'Foarte tare!',
    'Excelent, ai reușit!',
    'Felicitări, nivel completat!',
    'Ești de neoprit!',
  ],
  combo: [
    'Ești un geniu!',
    'Ești cel mai tare!',
    'Ce mutare!',
    'Combo fantastic!',
    'Asta da lovitură!',
    'Superbă combinație!',
  ],
  color_explosion: [
    'Explozie de culoare! Ești un geniu!',
    'Incredibil! Culoare perfectă!',
    'Ești cel mai tare! Ce explozie!',
    'Uau, ce mutare genială!',
  ],
  pressure: [
    'Hai că poți!',
    'Nu te opri, găsești tu locul!',
    'Concentrare, mai ai o șansă!',
    'Hai, nu renunța!',
    'Găsești tu combinația perfectă!',
  ],
  gameover: [
    'Aproape! Mai încearcă o dată!',
    'Data viitoare reușești sigur!',
    'Nu te da bătut, ești din ce în ce mai bun!',
  ],
};

class RomanianVoiceEngine {
  private enabled = true;
  private unlocked = false;
  private lastSpokenAt = 0;
  private lastPhraseByCategory: Partial<Record<VoiceCategory, string>> = {};
  private cachedRoVoice: SpeechSynthesisVoice | null = null;
  private audioCache: Map<string, HTMLAudioElement> = new Map();
  private currentAudio: HTMLAudioElement | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('speechSynthesis' in window) {
        this.pickRomanianVoice();
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.pickRomanianVoice();
        });
      }
      this.preloadCustomClips();
    }
  }

  private preloadCustomClips() {
    if (typeof Audio === 'undefined') return;
    const uniqueUrls = new Set<string>();
    Object.values(CUSTOM_CLIPS).forEach((list) => list?.forEach((u) => uniqueUrls.add(u)));

    uniqueUrls.forEach((url) => {
      const audio = new Audio(url);
      audio.preload = 'auto';
      audio.volume = 1.0;
      this.audioCache.set(url, audio);
    });
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined';
  }

  private isTtsSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopAll();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private stopAll() {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (this.isTtsSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private pickRomanianVoice(): SpeechSynthesisVoice | null {
    if (!this.isTtsSupported()) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return this.cachedRoVoice;

    const exact = voices.find((v) => v.lang.toLowerCase() === 'ro-ro');
    const partial = voices.find((v) => v.lang.toLowerCase().startsWith('ro'));
    this.cachedRoVoice = exact || partial || null;
    return this.cachedRoVoice;
  }

  /** Must be called inside a user gesture (pointerdown / touchstart) on iOS Safari */
  public unlock(): void {
    if (this.unlocked || typeof window === 'undefined') return;
    this.unlocked = true;

    // Warm up HTMLAudio elements for iOS Safari
    this.audioCache.forEach((audio) => {
      try {
        audio.load();
      } catch {
        // ignore
      }
    });

    // Warm up Web Speech Synthesis for iOS Safari
    if (this.isTtsSupported()) {
      this.pickRomanianVoice();
      try {
        const utter = new SpeechSynthesisUtterance('');
        utter.lang = 'ro-RO';
        utter.volume = 0;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore
      }
    }
  }

  private pickPhrase(category: VoiceCategory): string {
    const list = PHRASES_RO[category];
    const last = this.lastPhraseByCategory[category];
    const candidates = list.length > 1 && last ? list.filter((p) => p !== last) : list;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastPhraseByCategory[category] = chosen;
    return chosen;
  }

  private isCurrentlySpeaking(): boolean {
    const audioPlaying =
      this.currentAudio !== null && !this.currentAudio.paused && !this.currentAudio.ended;
    const ttsPlaying =
      this.isTtsSupported() &&
      (window.speechSynthesis.speaking || window.speechSynthesis.pending);
    return audioPlaying || ttsPlaying;
  }

  private playCustomClip(category: VoiceCategory): boolean {
    const clips = CUSTOM_CLIPS[category];
    if (!clips || clips.length === 0) return false;

    const url = clips[Math.floor(Math.random() * clips.length)];
    const audio = this.audioCache.get(url) ?? new Audio(url);
    this.audioCache.set(url, audio);

    try {
      audio.currentTime = 0;
      audio.volume = 1.0;
      this.currentAudio = audio;
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => {
          // Fallback to Romanian TTS if audio playback is blocked
          const text = this.pickPhrase(category);
          this.speakRaw(text, 1.06);
        });
      }
      return true;
    } catch {
      return false;
    }
  }

  public speak(category: VoiceCategory, options?: { force?: boolean }): void {
    if (!this.enabled || !this.isSupported()) return;

    const now = Date.now();
    const force = options?.force ?? (category === 'victory' || category === 'gameover');
    const cooldownMs = category === 'pressure' ? 9000 : 4800;

    if (!force) {
      if (now - this.lastSpokenAt < cooldownMs) return;
      if (this.isCurrentlySpeaking()) return;
    } else {
      this.stopAll();
    }

    this.lastSpokenAt = now;

    // Prefer custom user recordings when available for this category
    if (this.playCustomClip(category)) {
      return;
    }

    // Fallback to Romanian Web Speech API
    if (this.isTtsSupported()) {
      const text = this.pickPhrase(category);
      this.speakRaw(text, category === 'pressure' ? 1.02 : 1.08);
    }
  }

  public testVoice(): void {
    if (!this.isSupported()) return;
    this.unlock();
    this.stopAll();
    this.lastSpokenAt = Date.now();
    if (!this.playCustomClip('combo')) {
      this.speakRaw('Salut! Sunt vocea ta încurajatoare. Hai să spargem niște bomboane!', 1.05);
    }
  }

  private speakRaw(text: string, pitch: number): void {
    if (!this.isTtsSupported()) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ro-RO';
      utter.rate = 1.04;
      utter.pitch = pitch;
      utter.volume = 0.95;

      const roVoice = this.pickRomanianVoice();
      if (roVoice) {
        utter.voice = roVoice;
      }

      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  }
}

export const voiceEngine = new RomanianVoiceEngine();
