import { BoosterType, PlayerProfile, VisualThemeId } from '../types/game';

export const BOOSTER_EMOJI: Record<BoosterType, string> = {
  hammer: '🔨',
  bomb: '💣',
  shuffle: '🔀',
};

export interface ThemeDef {
  id: VisualThemeId;
  name: string;
  emoji: string;
  requiredStars: number;
  previewGrad: string;
}

export const VISUAL_THEMES: ThemeDef[] = [
  {
    id: 'mov_regal',
    name: 'Mov Regal',
    emoji: '👑',
    requiredStars: 0,
    previewGrad: 'linear-gradient(135deg, #6B21A8, #1D0633)',
  },
  {
    id: 'cofetarie_roz',
    name: 'Cofetărie Roz',
    emoji: '🍓',
    requiredStars: 3,
    previewGrad: 'linear-gradient(135deg, #DB2777, #4A044E)',
  },
  {
    id: 'ocean_tropical',
    name: 'Ocean Tropical',
    emoji: '🌊',
    requiredStars: 9,
    previewGrad: 'linear-gradient(135deg, #0284C7, #0F172A)',
  },
  {
    id: 'neon_nocturn',
    name: 'Neon Nocturn',
    emoji: '🌌',
    requiredStars: 15,
    previewGrad: 'linear-gradient(135deg, #312E81, #09090B)',
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  emoji: string;
  rewardBooster: BoosterType;
  check: (p: PlayerProfile) => boolean;
}

const countStars = (p: PlayerProfile) =>
  Object.values(p.campaignProgress).reduce((s, lvl) => s + lvl.stars, 0);

const countCastlePieces = (p: PlayerProfile) =>
  Object.entries(p.campaignProgress).filter(([lvl, prog]) => {
    const n = Number(lvl);
    return n >= 1 && n <= 20 && prog.stars > 0;
  }).length;

const countPalacePieces = (p: PlayerProfile) =>
  Object.entries(p.campaignProgress).filter(([lvl, prog]) => {
    const n = Number(lvl);
    return n >= 21 && n <= 40 && prog.stars > 0;
  }).length;

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_level',
    title: 'Primul Pas Dulce',
    desc: 'Finalizează Nivelul 1 din Campanie',
    emoji: '🍬',
    rewardBooster: 'hammer',
    check: (p) => countCastlePieces(p) >= 1,
  },
  {
    id: 'first_color_explosion',
    title: 'Explozie Pură',
    desc: 'Declanșează prima Explozie de Culoare ×2',
    emoji: '🌈',
    rewardBooster: 'bomb',
    check: (p) => p.totalColorExplosions >= 1,
  },
  {
    id: 'lines_50',
    title: 'Regele Liniilor',
    desc: 'Sparge 50 de linii în total',
    emoji: '🔥',
    rewardBooster: 'shuffle',
    check: (p) => p.totalLinesCleared >= 50,
  },
  {
    id: 'classic_2000',
    title: 'Scor de Campion',
    desc: 'Atinge 2.000 de puncte la Joc Clasic',
    emoji: '👑',
    rewardBooster: 'bomb',
    check: (p) => p.highScoreClassic >= 2000,
  },
  {
    id: 'first_1v1_win',
    title: 'Maestru 1v1',
    desc: 'Câștigă primul duel Multiplayer 1v1',
    emoji: '⚔️',
    rewardBooster: 'hammer',
    check: (p) => p.multiplayerWins >= 1,
  },
  {
    id: 'castle_5',
    title: 'Constructor de Castel',
    desc: 'Deblochează 5 piese din Castelul Bomboanelor',
    emoji: '🧩',
    rewardBooster: 'shuffle',
    check: (p) => countCastlePieces(p) >= 5,
  },
  {
    id: 'castle_10',
    title: 'Arhitect Regal',
    desc: 'Deblochează 10 piese din Castelul Bomboanelor',
    emoji: '🏰',
    rewardBooster: 'bomb',
    check: (p) => countCastlePieces(p) >= 10,
  },
  {
    id: 'daily_3',
    title: 'Foc Zilnic',
    desc: 'Obține un Streak de 3 zile la Provocarea Zilei',
    emoji: '📅',
    rewardBooster: 'bomb',
    check: (p) => p.dailyStreak >= 3,
  },
  {
    id: 'stars_15',
    title: 'Vânător de Stele',
    desc: 'Strânge 15 stele în Campanie',
    emoji: '⭐',
    rewardBooster: 'hammer',
    check: (p) => countStars(p) >= 15,
  },
  {
    id: 'castle_20',
    title: 'Legenda Bomboanelor',
    desc: 'Reconstruiește toate 20 de piese ale Castelului!',
    emoji: '🏆',
    rewardBooster: 'bomb',
    check: (p) => countCastlePieces(p) >= 20,
  },
  {
    id: 'palace_10',
    title: 'Căutător de Cristale',
    desc: 'Deblochează 10 piese din Palatul Cristalelor (Etapa 2)',
    emoji: '💎',
    rewardBooster: 'shuffle',
    check: (p) => countPalacePieces(p) >= 10,
  },
  {
    id: 'palace_20',
    title: 'Stăpânul Palatului Cristalelor',
    desc: 'Finalizează toate 20 de nivele din Etapa 2 cu figurine!',
    emoji: '👑',
    rewardBooster: 'bomb',
    check: (p) => countPalacePieces(p) >= 20,
  },
];

export function evaluateNewAchievements(profile: PlayerProfile): {
  nextUnlocked: string[];
  newlyEarned: AchievementDef[];
} {
  const existing = new Set(profile.unlockedAchievements ?? []);
  const newlyEarned: AchievementDef[] = [];
  for (const ach of ACHIEVEMENTS) {
    if (!existing.has(ach.id) && ach.check(profile)) {
      existing.add(ach.id);
      newlyEarned.push(ach);
    }
  }
  return {
    nextUnlocked: Array.from(existing),
    newlyEarned,
  };
}
