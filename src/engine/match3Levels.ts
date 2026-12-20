import { FigurineId } from '../types/game';

export type Match3ObstacleType = 'ice' | 'caramel';

export interface Match3ObstaclePlacement {
  r: number;
  c: number;
  type: Match3ObstacleType;
}

export interface Match3LevelDef {
  id: number;
  title: string;
  targets: Partial<Record<FigurineId, number>>;
  movesLimit: number | null;
  secondsLimit: number | null;
  obstacles: Match3ObstaclePlacement[];
  starThresholds: [number, number, number];
}

export interface Match3LevelProgress {
  stars: number;
  bestScore: number;
}

const MATCH3_PROGRESS_KEY = 'bomboane_bloc_match3_progress_v1';

export function loadMatch3Progress(): Record<number, Match3LevelProgress> {
  try {
    const raw = localStorage.getItem(MATCH3_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<number, Match3LevelProgress>) : {};
  } catch {
    return {};
  }
}

export function saveMatch3Progress(progress: Record<number, Match3LevelProgress>): void {
  try {
    localStorage.setItem(MATCH3_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
}

const obs = (coords: Array<[number, number]>, type: Match3ObstacleType): Match3ObstaclePlacement[] =>
  coords.map(([r, c]) => ({ r, c, type }));

/**
 * 20 Challenging Candy Swap (Match-3) Levels
 * - Escalating difficulty: 2 -> 5 target figurines, Ice & Caramel obstacles,
 *   tight move limits, and timed pressure levels.
 */
export const MATCH3_LEVELS: Match3LevelDef[] = [
  {
    id: 1,
    title: 'Poarta Jeleurilor',
    targets: { diamant: 14, rubin: 14 },
    movesLimit: 20,
    secondsLimit: null,
    obstacles: obs([[3, 3], [3, 4], [4, 3], [4, 4]], 'ice'),
    starThresholds: [1400, 2300, 3200],
  },
  {
    id: 2,
    title: 'Stropi de Gheață',
    targets: { stea: 16, smarald: 16 },
    movesLimit: 20,
    secondsLimit: null,
    obstacles: obs([[2, 2], [2, 5], [5, 2], [5, 5], [3, 3], [4, 4]], 'ice'),
    starThresholds: [1600, 2600, 3600],
  },
  {
    id: 3,
    title: 'Zidul de Caramel',
    targets: { diamant: 16, ametist: 16 },
    movesLimit: 21,
    secondsLimit: null,
    obstacles: obs([[3, 2], [3, 3], [3, 4], [3, 5]], 'caramel'),
    starThresholds: [1700, 2800, 3900],
  },
  {
    id: 4,
    title: 'Colțuri Înghețate',
    targets: { rubin: 18, stea: 18 },
    movesLimit: 21,
    secondsLimit: null,
    obstacles: [
      ...obs([[1, 1], [1, 6], [6, 1], [6, 6]], 'caramel'),
      ...obs([[3, 3], [3, 4], [4, 3], [4, 4]], 'ice'),
    ],
    starThresholds: [1900, 3000, 4200],
  },
  {
    id: 5,
    title: 'Triada Dulce',
    targets: { diamant: 14, stea: 14, rubin: 14 },
    movesLimit: 22,
    secondsLimit: null,
    obstacles: [
      ...obs([[2, 3], [2, 4], [5, 3], [5, 4]], 'caramel'),
      ...obs([[3, 2], [4, 2], [3, 5], [4, 5]], 'ice'),
    ],
    starThresholds: [2200, 3400, 4700],
  },
  {
    id: 6,
    title: 'Furtuna de Cronometru',
    targets: { smarald: 16, ametist: 16, diamant: 14 },
    movesLimit: null,
    secondsLimit: 85,
    obstacles: obs([[3, 1], [3, 6], [4, 1], [4, 6], [3, 3], [4, 4]], 'ice'),
    starThresholds: [2300, 3600, 5000],
  },
  {
    id: 7,
    title: 'Crucea de Caramel',
    targets: { rubin: 16, smarald: 16, stea: 16 },
    movesLimit: 22,
    secondsLimit: null,
    obstacles: [
      ...obs([[3, 3], [3, 4], [4, 3], [4, 4], [2, 3], [5, 4]], 'caramel'),
      ...obs([[1, 2], [1, 5], [6, 2], [6, 5]], 'ice'),
    ],
    starThresholds: [2500, 3800, 5200],
  },
  {
    id: 8,
    title: 'Coridorul Cristalelor',
    targets: { diamant: 18, ametist: 18, rubin: 15 },
    movesLimit: 22,
    secondsLimit: null,
    obstacles: [
      ...obs([[2, 1], [2, 2], [2, 5], [2, 6], [5, 1], [5, 6]], 'caramel'),
      ...obs([[3, 3], [3, 4], [4, 3], [4, 4]], 'ice'),
    ],
    starThresholds: [2600, 4000, 5500],
  },
  {
    id: 9,
    title: 'Gheață Subțire',
    targets: { stea: 18, smarald: 18, ametist: 16 },
    movesLimit: 21,
    secondsLimit: null,
    obstacles: obs(
      [[1, 1], [1, 3], [1, 4], [1, 6], [3, 2], [3, 5], [4, 2], [4, 5], [6, 1], [6, 6]],
      'ice'
    ),
    starThresholds: [2800, 4200, 5800],
  },
  {
    id: 10,
    title: 'Fortăreața Cofetarului',
    targets: { diamant: 18, stea: 18, rubin: 18 },
    movesLimit: 22,
    secondsLimit: null,
    obstacles: [
      ...obs([[2, 2], [2, 5], [5, 2], [5, 5], [3, 3], [4, 4]], 'caramel'),
      ...obs([[2, 3], [2, 4], [5, 3], [5, 4], [3, 2], [4, 5]], 'ice'),
    ],
    starThresholds: [3000, 4500, 6200],
  },
  {
    id: 11,
    title: 'Sprintul Rubinelor',
    targets: { rubin: 18, diamant: 16, smarald: 16, stea: 14 },
    movesLimit: null,
    secondsLimit: 90,
    obstacles: [
      ...obs([[3, 2], [3, 5], [4, 2], [4, 5]], 'caramel'),
      ...obs([[1, 3], [1, 4], [6, 3], [6, 4]], 'ice'),
    ],
    starThresholds: [3200, 4800, 6500],
  },
  {
    id: 12,
    title: 'Cvadrupla Provocare',
    targets: { diamant: 16, stea: 16, rubin: 16, ametist: 16 },
    movesLimit: 23,
    secondsLimit: null,
    obstacles: [
      ...obs([[1, 2], [1, 5], [3, 3], [3, 4], [4, 3], [4, 4], [6, 2], [6, 5]], 'caramel'),
      ...obs([[2, 1], [2, 6], [5, 1], [5, 6]], 'ice'),
    ],
    starThresholds: [3400, 5100, 6900],
  },
  {
    id: 13,
    title: 'Labirintul de Zahăr',
    targets: { smarald: 18, ametist: 18, diamant: 16, rubin: 16 },
    movesLimit: 23,
    secondsLimit: null,
    obstacles: [
      ...obs([[2, 1], [2, 3], [2, 4], [2, 6], [5, 1], [5, 3], [5, 4], [5, 6]], 'caramel'),
      ...obs([[3, 2], [3, 5], [4, 2], [4, 5]], 'ice'),
    ],
    starThresholds: [3600, 5400, 7300],
  },
  {
    id: 14,
    title: 'Clepsidra de Smarald',
    targets: { smarald: 20, stea: 18, rubin: 16, ametist: 16 },
    movesLimit: null,
    secondsLimit: 85,
    obstacles: [
      ...obs([[2, 2], [2, 5], [3, 3], [4, 4], [5, 2], [5, 5]], 'caramel'),
      ...obs([[0, 3], [0, 4], [7, 3], [7, 4], [3, 0], [4, 7]], 'ice'),
    ],
    starThresholds: [3800, 5700, 7700],
  },
  {
    id: 15,
    title: 'Turnul Ametistului',
    targets: { ametist: 20, diamant: 18, stea: 18, smarald: 16 },
    movesLimit: 23,
    secondsLimit: null,
    obstacles: [
      ...obs([[1, 1], [1, 6], [3, 2], [3, 3], [4, 4], [4, 5], [6, 1], [6, 6]], 'caramel'),
      ...obs([[2, 3], [2, 4], [5, 3], [5, 4], [3, 5], [4, 2]], 'ice'),
    ],
    starThresholds: [4000, 6000, 8100],
  },
  {
    id: 16,
    title: 'Toate Cele 5 Nestemate',
    targets: { diamant: 15, stea: 15, rubin: 15, smarald: 15, ametist: 15 },
    movesLimit: 24,
    secondsLimit: null,
    obstacles: [
      ...obs([[2, 2], [2, 5], [3, 3], [3, 4], [4, 3], [4, 4], [5, 2], [5, 5]], 'caramel'),
      ...obs([[1, 3], [1, 4], [6, 3], [6, 4]], 'ice'),
    ],
    starThresholds: [4200, 6300, 8500],
  },
  {
    id: 17,
    title: 'Avalanșa Contra-Timp',
    targets: { diamant: 16, stea: 16, rubin: 16, smarald: 16, ametist: 16 },
    movesLimit: null,
    secondsLimit: 90,
    obstacles: [
      ...obs([[1, 2], [1, 5], [3, 1], [3, 6], [4, 1], [4, 6], [6, 2], [6, 5]], 'caramel'),
      ...obs([[2, 3], [2, 4], [3, 3], [4, 4], [5, 3], [5, 4]], 'ice'),
    ],
    starThresholds: [4500, 6700, 9000],
  },
  {
    id: 18,
    title: 'Camera Comorii',
    targets: { diamant: 18, stea: 18, rubin: 18, smarald: 16, ametist: 16 },
    movesLimit: 24,
    secondsLimit: null,
    obstacles: [
      ...obs([[1, 1], [1, 2], [1, 5], [1, 6], [6, 1], [6, 2], [6, 5], [6, 6], [3, 3], [4, 4]], 'caramel'),
      ...obs([[2, 3], [2, 4], [3, 4], [4, 3], [5, 3], [5, 4]], 'ice'),
    ],
    starThresholds: [4800, 7100, 9500],
  },
  {
    id: 19,
    title: 'Furtuna Curcubeului',
    targets: { diamant: 18, stea: 18, rubin: 18, smarald: 18, ametist: 18 },
    movesLimit: null,
    secondsLimit: 95,
    obstacles: [
      ...obs([[2, 1], [2, 2], [2, 5], [2, 6], [5, 1], [5, 2], [5, 5], [5, 6], [3, 3], [4, 4]], 'caramel'),
      ...obs([[1, 3], [1, 4], [3, 4], [4, 3], [6, 3], [6, 4]], 'ice'),
    ],
    starThresholds: [5100, 7600, 10200],
  },
  {
    id: 20,
    title: 'Coroana Supremă Candy Swap',
    targets: { diamant: 20, stea: 20, rubin: 20, smarald: 20, ametist: 20 },
    movesLimit: 25,
    secondsLimit: null,
    obstacles: [
      ...obs([[1, 1], [1, 6], [2, 2], [2, 5], [3, 3], [3, 4], [4, 3], [4, 4], [5, 2], [5, 5], [6, 1], [6, 6]], 'caramel'),
      ...obs([[1, 3], [1, 4], [3, 1], [4, 1], [3, 6], [4, 6], [6, 3], [6, 4]], 'ice'),
    ],
    starThresholds: [5600, 8200, 11000],
  },
];
