import { PlayerProfile, SavedClassicState } from '../types/game';

const PROFILE_KEY = 'bomboane_bloc_profile_v1';
const CLASSIC_SAVE_KEY = 'bomboane_bloc_classic_save_v1';
const CHAPTER2_RESET_KEY = 'bomboane_bloc_ch2_reset_v133';

const FIREBASE_DB_URL = (import.meta.env.VITE_FIREBASE_DB_URL as string | undefined)?.replace(/\/$/, '');

export function isCloudConfigured(): boolean {
  return Boolean(FIREBASE_DB_URL && FIREBASE_DB_URL.startsWith('https://'));
}

export function generateRecoveryCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function createDefaultProfile(): PlayerProfile {
  return {
    name: 'Jucător Dulce',
    recoveryCode: generateRecoveryCode(),
    highScoreClassic: 0,
    totalLinesCleared: 0,
    totalColorExplosions: 0,
    multiplayerWins: 0,
    asyncBestScore: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    dailyBestScores: {},
    boosters: { hammer: 2, bomb: 1, shuffle: 2 },
    theme: 'mov_regal',
    unlockedAchievements: [],
    campaignProgress: {},
    soundEnabled: true,
    musicEnabled: true,
    sfxVolume: 80,
    musicVolume: 25,
    voiceEnabled: true,
    updatedAt: Date.now(),
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      const def = createDefaultProfile();
      saveProfile(def);
      return def;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    let campaignProgress = parsed.campaignProgress ?? {};

    // One-time migration for v1.33.0: reset Chapter 2 (levels 21-40) back to level 21
    // while keeping Chapter 1 (1-20) and all other stats 100% intact
    let didResetCh2 = false;
    if (localStorage.getItem(CHAPTER2_RESET_KEY) !== '1') {
      const cleaned: PlayerProfile['campaignProgress'] = {};
      for (const [k, v] of Object.entries(campaignProgress)) {
        const lvlNum = Number(k);
        if (!Number.isNaN(lvlNum) && lvlNum <= 20) {
          cleaned[lvlNum] = v;
        }
      }
      campaignProgress = cleaned;
      localStorage.setItem(CHAPTER2_RESET_KEY, '1');
      didResetCh2 = true;
    }

    const hydrated: PlayerProfile = {
      ...createDefaultProfile(),
      ...parsed,
      boosters: {
        hammer: parsed.boosters?.hammer ?? 2,
        bomb: parsed.boosters?.bomb ?? 1,
        shuffle: parsed.boosters?.shuffle ?? 2,
      },
      theme: parsed.theme ?? 'mov_regal',
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      campaignProgress,
      dailyBestScores: parsed.dailyBestScores ?? {},
    };

    if (didResetCh2) {
      saveProfile(hydrated);
    }

    return hydrated;
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  const updated: PlayerProfile = { ...profile, updatedAt: Date.now() };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadClassicSave(): SavedClassicState | null {
  try {
    const raw = localStorage.getItem(CLASSIC_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedClassicState;
    if (!Array.isArray(parsed.grid) || !Array.isArray(parsed.tray)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveClassicSave(state: SavedClassicState | null): void {
  try {
    if (!state) {
      localStorage.removeItem(CLASSIC_SAVE_KEY);
    } else {
      localStorage.setItem(CLASSIC_SAVE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Cloud backup & restore via Firebase Realtime Database Free Spark Plan (REST API).
 * Uses Player Recovery Code / PIN so no paid auth or Apple ID is required.
 */
export async function syncProfileToCloud(profile: PlayerProfile): Promise<{ ok: boolean; message: string }> {
  if (!isCloudConfigured()) {
    return {
      ok: false,
      message: 'Salvat local. Pentru backup în cloud, adaugă VITE_FIREBASE_DB_URL în .env (plan gratuit Spark).',
    };
  }
  try {
    const code = profile.recoveryCode.trim().toUpperCase();
    const res = await fetch(`${FIREBASE_DB_URL}/profiles/${encodeURIComponent(code)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...profile, updatedAt: Date.now() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, message: 'Profil salvat în cloud cu succes!' };
  } catch {
    return { ok: false, message: 'Nu s-a putut conecta la cloud. Progresul rămâne salvat local.' };
  }
}

export async function restoreProfileFromCloud(
  recoveryCode: string
): Promise<{ ok: boolean; profile?: PlayerProfile; message: string }> {
  const cleanCode = recoveryCode.trim().toUpperCase();
  if (cleanCode.length < 4) {
    return { ok: false, message: 'Introdu un cod de recuperare valid (minim 4 caractere).' };
  }
  if (!isCloudConfigured()) {
    return {
      ok: false,
      message: 'Cloud-ul nu este configurat încă. Poți folosi codul de export/import local de mai jos.',
    };
  }
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/profiles/${encodeURIComponent(cleanCode)}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as PlayerProfile | null;
    if (!data || !data.recoveryCode) {
      return { ok: false, message: 'Nu a fost găsit niciun profil cu acest cod.' };
    }
    const merged: PlayerProfile = {
      ...createDefaultProfile(),
      ...data,
      campaignProgress: data.campaignProgress ?? {},
    };
    saveProfile(merged);
    return { ok: true, profile: merged, message: `Bine ai revenit, ${merged.name}!` };
  } catch {
    return { ok: false, message: 'Eroare de conexiune la restaurarea profilului.' };
  }
}

export function exportProfileBackupString(profile: PlayerProfile): string {
  const json = JSON.stringify(profile);
  return btoa(unescape(encodeURIComponent(json)));
}

export function importProfileBackupString(code: string): PlayerProfile | null {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    const parsed = JSON.parse(json) as Partial<PlayerProfile>;
    if (!parsed.recoveryCode) return null;
    const merged: PlayerProfile = {
      ...createDefaultProfile(),
      ...parsed,
      campaignProgress: parsed.campaignProgress ?? {},
    };
    saveProfile(merged);
    return merged;
  } catch {
    return null;
  }
}
