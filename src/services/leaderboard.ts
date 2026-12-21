import { PlayerProfile } from '../types/game';
import { loadMatch3Progress } from '../engine/match3Levels';
import { isCloudConfigured } from './storage';

const FIREBASE_DB_URL = (import.meta.env.VITE_FIREBASE_DB_URL as string | undefined)?.replace(/\/$/, '');

export interface LeaderboardEntry {
  recoveryCode: string;
  name: string;
  highScoreClassic: number;
  multiplayerWins: number;
  dailyDate: string;
  dailyScore: number;
  dailyStreak: number;
  totalStars: number;
  match3Score?: number;
  match3Stars?: number;
  updatedAt: number;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatRomanianDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const months = [
    'Ian', 'Feb', 'Mar', 'Apr', 'Mai', 'Iun',
    'Iul', 'Aug', 'Sep', 'Oct', 'Noi', 'Dec',
  ];
  return `${d} ${months[(m || 1) - 1]} ${y}`;
}

export function profileToLeaderboardEntry(profile: PlayerProfile): LeaderboardEntry {
  const today = getTodayDateKey();
  const totalStars = Object.values(profile.campaignProgress).reduce((s, p) => s + p.stars, 0);
  const m3Prog = loadMatch3Progress();
  const match3Score = Object.values(m3Prog).reduce((s, p) => s + (p.bestScore ?? 0), 0);
  const match3Stars = Object.values(m3Prog).reduce((s, p) => s + (p.stars ?? 0), 0);
  return {
    recoveryCode: profile.recoveryCode,
    name: profile.name.slice(0, 20),
    highScoreClassic: profile.highScoreClassic,
    multiplayerWins: profile.multiplayerWins,
    dailyDate: today,
    dailyScore: profile.dailyBestScores[today] ?? 0,
    dailyStreak: profile.dailyStreak ?? 0,
    totalStars,
    match3Score,
    match3Stars,
    updatedAt: Date.now(),
  };
}

export async function submitLeaderboardEntry(profile: PlayerProfile): Promise<boolean> {
  if (!isCloudConfigured()) return false;
  try {
    const entry = profileToLeaderboardEntry(profile);
    const res = await fetch(
      `${FIREBASE_DB_URL}/leaderboard/${encodeURIComponent(entry.recoveryCode)}.json`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchLeaderboard(
  fallbackProfile: PlayerProfile
): Promise<{ entries: LeaderboardEntry[]; online: boolean; needsRulesUpdate?: boolean }> {
  const selfEntry = profileToLeaderboardEntry(fallbackProfile);
  if (!isCloudConfigured()) {
    return { entries: [selfEntry], online: false };
  }

  try {
    const res = await fetch(`${FIREBASE_DB_URL}/leaderboard.json`);
    if (res.status === 401 || res.status === 403) {
      return { entries: [selfEntry], online: false, needsRulesUpdate: true };
    }
    if (!res.ok) {
      return { entries: [selfEntry], online: false };
    }
    const raw = (await res.json()) as Record<string, LeaderboardEntry> | null;
    const list = raw ? Object.values(raw).filter((e) => e && e.recoveryCode) : [];
    const hasSelf = list.some((e) => e.recoveryCode === selfEntry.recoveryCode);
    if (!hasSelf) list.push(selfEntry);
    return { entries: list, online: true };
  } catch {
    return { entries: [selfEntry], online: false };
  }
}
