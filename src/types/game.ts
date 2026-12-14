export type CandyColor = 'rosu' | 'albastru' | 'galben' | 'verde' | 'mov';

export type FigurineId = 'diamant' | 'stea' | 'rubin' | 'smarald' | 'ametist';

export type CellObstacle = 'caramel' | 'gheata';

export interface BoardCell {
  color: CandyColor | null;
  figurine?: FigurineId;
  obstacle?: CellObstacle;
  /** Timestamp for bounce/snap animation */
  placedAt?: number;
  /** Newly spawned trap animation */
  trappedAt?: number;
}

export type Grid = BoardCell[][];

export interface Piece {
  id: string;
  shapeId: string;
  /** 2D matrix of 0/1 */
  matrix: number[][];
  color: CandyColor;
  figurine?: FigurineId;
  rotationCount: number;
}

export type ChallengeType =
  | 'colectare_culoare'
  | 'scor_tinta'
  | 'combo_linii'
  | 'explozie_culoare'
  | 'curata_obstacole'
  | 'colectare_figurine';

export interface ObstacleCoord {
  r: number;
  c: number;
  tip?: CellObstacle;
}

export interface InitialBoardCell {
  r: number;
  c: number;
  color: CandyColor;
  figurine?: FigurineId;
}

export interface CampaignLevel {
  nivel: number;
  capitol?: 1 | 2;
  titlu: string;
  ghicitoare: string;
  indiciu: string;
  tip_provocare: ChallengeType;
  culoare_tinta: CandyColor | null;
  cantitate_tinta: number;
  tinte_figurine?: Partial<Record<FigurineId, number>>;
  celule_initiale?: InitialBoardCell[];
  rata_figurine_tava?: number;
  fara_boostere?: boolean;
  limita_mutari: number | null;
  limita_secunde: number | null;
  obstacole_initiale: ObstacleCoord[];
  /** Number of random colored blocks pre-placed on the board for added difficulty */
  blocuri_initiale_random?: number;
  nume_artefact: string;
  prag_stele: [number, number, number];
}

export type GameMode =
  | 'classic'
  | 'campaign'
  | 'daily_challenge'
  | 'async_challenge'
  | 'multiplayer_1v1';

export type VisualThemeId = 'mov_regal' | 'cofetarie_roz' | 'ocean_tropical' | 'neon_nocturn';

export type BoosterType = 'hammer' | 'bomb' | 'shuffle';

export interface BoosterInventory {
  hammer: number;
  bomb: number;
  shuffle: number;
}

export type MatchType = 'survivor' | 'timed';

export type TrapType = 'gheata' | 'blocuri_surpriza' | 'ceata_dulce';

export interface TrapEvent {
  id: string;
  type: TrapType;
  senderName: string;
  timestamp: number;
}

export interface ClearResult {
  newGrid: Grid;
  clearedRows: number[];
  clearedCols: number[];
  totalLines: number;
  singleColorLines: CandyColor[];
  colorCounts: Record<CandyColor, number>;
  figurineCounts: Record<FigurineId, number>;
  clearedFigurines: Array<{ r: number; c: number; figurine: FigurineId }>;
  obstaclesCleared: number;
  pointsEarned: number;
  hadColorExplosion: boolean;
  clearedCellCoords: Array<{ r: number; c: number; color: CandyColor }>;
}

export interface FloatingPopup {
  id: string;
  text: string;
  subtext?: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  accent: 'gold' | 'rainbow' | 'pink' | 'cyan' | 'danger';
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
}

export interface LevelProgress {
  stars: number; // 0..3
  bestScore: number;
  artifactUnlocked: boolean;
}

export interface PlayerProfile {
  name: string;
  recoveryCode: string; // 6-char PIN/code for zero-auth cloud backup
  highScoreClassic: number;
  totalLinesCleared: number;
  totalColorExplosions: number;
  multiplayerWins: number;
  asyncBestScore: number;
  dailyStreak: number;
  lastDailyDate: string | null;
  dailyBestScores: Record<string, number>;
  boosters: BoosterInventory;
  theme: VisualThemeId;
  unlockedAchievements: string[];
  campaignProgress: Record<number, LevelProgress>;
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number; // 0..100
  musicVolume: number; // 0..100
  voiceEnabled: boolean;
  updatedAt: number;
}

export interface SavedClassicState {
  grid: Grid;
  tray: (Piece | null)[];
  score: number;
  moves: number;
  comboStreak: number;
}

export interface AsyncChallengeData {
  seed: string;
  creatorName: string;
  targetScore: number;
  createdAt: number;
}

export interface MultiplayerPlayerState {
  id: string;
  name: string;
  score: number;
  linesCleared: number;
  alive: boolean;
  ready: boolean;
  lastUpdated: number;
}

export interface MultiplayerRoomState {
  code: string;
  status: 'waiting' | 'playing' | 'finished';
  matchType: MatchType;
  durationSec: number;
  startedAt: number | null;
  round: number;
  seed: string;
  hostId: string;
  players: Record<string, MultiplayerPlayerState>;
  traps: Array<{
    id: string;
    fromId: string;
    fromName: string;
    toId: string;
    type: TrapType;
    timestamp: number;
  }>;
  createdAt: number;
}
