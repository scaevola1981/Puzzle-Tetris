/**
 * Romanian Voice Commentary & Encouragement System (ro-RO Web Speech API)
 * - Randomized warm phrases without immediate repeats
 * - Smart cooldown so lines never spam or overlap
 * - iOS Safari speechSynthesis unlock on first user touch
 */

export type VoiceCategory = 'victory' | 'combo' | 'color_explosion' | 'pressure' | 'gameover';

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

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.pickRomanianVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.pickRomanianVoice();
      });
    }
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled && this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private pickRomanianVoice(): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return this.cachedRoVoice;

    // Prefer native ro-RO voices (e.g. Ioana on iOS Safari)
    const exact = voices.find((v) => v.lang.toLowerCase() === 'ro-ro');
    const partial = voices.find((v) => v.lang.toLowerCase().startsWith('ro'));
    this.cachedRoVoice = exact || partial || null;
    return this.cachedRoVoice;
  }

  /** Must be called inside a user gesture (pointerdown / touchstart) on iOS Safari */
  public unlock(): void {
    if (this.unlocked || !this.isSupported()) return;
    this.unlocked = true;
    this.pickRomanianVoice();
    try {
      const utter = new SpeechSynthesisUtterance('');
      utter.lang = 'ro-RO';
      utter.volume = 0;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore if browser blocks silent warmup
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

  public speak(category: VoiceCategory, options?: { force?: boolean }): void {
    if (!this.enabled || !this.isSupported()) return;

    const now = Date.now();
    const force = options?.force ?? (category === 'victory' || category === 'gameover');
    const cooldownMs = category === 'pressure' ? 9000 : 5200;

    if (!force) {
      if (now - this.lastSpokenAt < cooldownMs) return;
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) return;
    } else {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    const text = this.pickPhrase(category);
    this.speakRaw(text, category === 'pressure' ? 1.02 : 1.08);
    this.lastSpokenAt = now;
  }

  public testVoice(): void {
    if (!this.isSupported()) return;
    this.unlock();
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    this.speakRaw('Salut! Sunt vocea ta încurajatoare. Hai să spargem niște bomboane!', 1.05);
    this.lastSpokenAt = Date.now();
  }

  private speakRaw(text: string, pitch: number): void {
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
      // Ignore synthesis errors on restricted browsers
    }
  }
}

export const voiceEngine = new RomanianVoiceEngine();
