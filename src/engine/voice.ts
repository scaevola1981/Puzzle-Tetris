/**
 * Romanian Voice Commentary & Encouragement System (ElevenLabs Brian + Lily Duo)
 * - Uses Web Audio API (AudioContext + AudioBuffer) so clips play reliably on
 *   iOS Safari, macOS Safari, and Chrome even inside async cascades & setTimeout
 * - Zero robotic Web Speech API / TTS fallback
 * - Smart cooldown so lines never spam or overlap
 */

export type VoiceCategory =
  | 'line1'
  | 'line2'
  | 'line3'
  | 'line4'
  | 'combo'
  | 'color_explosion'
  | 'all_clear'
  | 'dulce'
  | 'delicios'
  | 'divin'
  | 'fantastic'
  | 'shuffle'
  | 'victory'
  | 'victory_perfect'
  | 'victory_1v1'
  | 'pressure'
  | 'gameover'
  | 'trap_sent'
  | 'trap_received';

const BASE = import.meta.env.BASE_URL || '/';

const CUSTOM_CLIPS: Record<VoiceCategory, string[]> = {
  // Lily (Velvety Actress) + Funny interjections
  line1: [`${BASE}audio/voce/linie_1.mp3`],
  line2: [
    `${BASE}audio/voce/linie_2.mp3`,
    `${BASE}audio/voce/linie_2.mp3`,
    `${BASE}audio/voce/funny_1.mp3`,
    `${BASE}audio/voce/funny_3.mp3`,
  ],
  dulce: [
    `${BASE}audio/voce/dulce.mp3`,
    `${BASE}audio/voce/dulce.mp3`,
    `${BASE}audio/voce/funny_1.mp3`,
  ],
  delicios: [
    `${BASE}audio/voce/delicios.mp3`,
    `${BASE}audio/voce/delicios.mp3`,
    `${BASE}audio/voce/funny_3.mp3`,
  ],
  shuffle: [`${BASE}audio/voce/amestecare.mp3`, `${BASE}audio/voce/funny_shuffle.mp3`],
  victory: [
    `${BASE}audio/voce/victorie_normal.mp3`,
    `${BASE}audio/voce/victorie_normal.mp3`,
    `${BASE}audio/voce/funny_victorie.mp3`,
  ],
  pressure: [`${BASE}audio/voce/presiune_mutari.mp3`, `${BASE}audio/voce/funny_presiune.mp3`],
  gameover: [`${BASE}audio/voce/final_mutari.mp3`, `${BASE}audio/voce/funny_gameover.mp3`],
  trap_sent: [`${BASE}audio/voce/capcana_trimisa.mp3`],
  trap_received: [`${BASE}audio/voce/capcana_primita.mp3`],

  // Brian (Deep Velvet Announcer) + Funny interjections
  line3: [
    `${BASE}audio/voce/linie_3.mp3`,
    `${BASE}audio/voce/linie_3.mp3`,
    `${BASE}audio/voce/funny_2.mp3`,
    `${BASE}audio/voce/funny_4.mp3`,
  ],
  line4: [
    `${BASE}audio/voce/linie_4.mp3`,
    `${BASE}audio/voce/funny_4.mp3`,
  ],
  combo: [
    `${BASE}audio/voce/linie_2.mp3`,
    `${BASE}audio/voce/linie_3.mp3`,
    `${BASE}audio/voce/funny_2.mp3`,
  ],
  color_explosion: [`${BASE}audio/voce/explozie_culoare.mp3`],
  all_clear: [`${BASE}audio/voce/tabla_curata.mp3`],
  divin: [
    `${BASE}audio/voce/divin.mp3`,
    `${BASE}audio/voce/divin.mp3`,
    `${BASE}audio/voce/funny_2.mp3`,
  ],
  fantastic: [
    `${BASE}audio/voce/fantastic.mp3`,
    `${BASE}audio/voce/fantastic.mp3`,
    `${BASE}audio/voce/funny_4.mp3`,
  ],
  victory_perfect: [
    `${BASE}audio/voce/victorie_perfect.mp3`,
    `${BASE}audio/voce/funny_victorie.mp3`,
  ],
  victory_1v1: [`${BASE}audio/voce/victorie_1v1.mp3`],
};

class RomanianVoiceEngine {
  private enabled = true;
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private bufferCache: Map<string, AudioBuffer> = new Map();
  private loadingPromises: Map<string, Promise<AudioBuffer | null>> = new Map();
  private currentSource: AudioBufferSourceNode | null = null;
  private isPlaying = false;
  private lastSpokenAt = 0;
  private lastUrlPlayed = '';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = 1.05;
      this.gainNode.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined';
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
    if (this.currentSource) {
      try {
        this.currentSource.onended = null;
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch {
        // ignore
      }
      this.currentSource = null;
    }
    this.isPlaying = false;
  }

  /** Must be called inside a user gesture (pointerdown / touchstart) on iOS/macOS Safari */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Silent 1-sample unlock buffer for iOS Safari
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }

    // Preload the most common voice clips right away
    const priorityUrls = [
      `${BASE}audio/voce/linie_1.mp3`,
      `${BASE}audio/voce/linie_2.mp3`,
      `${BASE}audio/voce/linie_3.mp3`,
      `${BASE}audio/voce/dulce.mp3`,
      `${BASE}audio/voce/delicios.mp3`,
      `${BASE}audio/voce/divin.mp3`,
      `${BASE}audio/voce/fantastic.mp3`,
      `${BASE}audio/voce/victorie_normal.mp3`,
      `${BASE}audio/voce/victorie_perfect.mp3`,
    ];
    priorityUrls.forEach((u) => {
      this.loadBuffer(u);
    });
  }

  private loadBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(url);
    if (cached) return Promise.resolve(cached);

    const pending = this.loadingPromises.get(url);
    if (pending) return pending;

    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(null);

    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.bufferCache.set(url, decoded);
        this.loadingPromises.delete(url);
        return decoded;
      })
      .catch(() => {
        this.loadingPromises.delete(url);
        return null;
      });

    this.loadingPromises.set(url, promise);
    return promise;
  }

  private playUrl(url: string) {
    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode) return;

    const startPlayback = (buffer: AudioBuffer | null) => {
      if (!buffer || !this.enabled || !this.ctx || !this.gainNode) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.stopAll();
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.gainNode);
        this.currentSource = src;
        this.isPlaying = true;
        src.onended = () => {
          if (this.currentSource === src) {
            this.currentSource = null;
            this.isPlaying = false;
          }
        };
        src.start(0);
      } catch {
        this.isPlaying = false;
      }
    };

    const cached = this.bufferCache.get(url);
    if (cached) {
      startPlayback(cached);
    } else {
      this.loadBuffer(url).then(startPlayback);
    }
  }

  public speak(category: VoiceCategory, options?: { force?: boolean }): void {
    if (!this.enabled || !this.isSupported()) return;

    const clips = CUSTOM_CLIPS[category];
    if (!clips || clips.length === 0) return;

    const now = Date.now();
    const force =
      options?.force ??
      (category === 'victory' ||
        category === 'victory_perfect' ||
        category === 'victory_1v1' ||
        category === 'gameover' ||
        category === 'all_clear');
    const cooldownMs =
      category === 'pressure'
        ? 12000
        : category === 'line1'
          ? 7000
          : category === 'dulce' || category === 'delicios' || category === 'divin' || category === 'fantastic'
            ? 2800
            : 3800;

    if (!force) {
      if (now - this.lastSpokenAt < cooldownMs) return;
      if (this.isPlaying) return;
    } else {
      this.stopAll();
    }

    this.lastSpokenAt = now;
    const pool = clips.filter((u) => u !== this.lastUrlPlayed);
    const candidates = pool.length > 0 ? pool : clips;
    const url = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastUrlPlayed = url;
    this.playUrl(url);
  }

  public testVoice(): void {
    if (!this.isSupported()) return;
    this.unlock();
    this.stopAll();
    this.lastSpokenAt = Date.now();
    this.playUrl(`${BASE}audio/voce/divin.mp3`);
  }
}

export const voiceEngine = new RomanianVoiceEngine();
