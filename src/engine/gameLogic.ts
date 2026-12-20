import {
  BoardCell,
  CandyColor,
  ClearResult,
  FigurineId,
  Grid,
  InitialBoardCell,
  ObstacleCoord,
  Piece,
  TrapType,
} from '../types/game';

export const BOARD_SIZE = 8;

export const CANDY_COLORS: CandyColor[] = ['rosu', 'albastru', 'galben', 'verde', 'mov'];

export const FIGURINE_IDS: FigurineId[] = ['diamant', 'stea', 'rubin', 'smarald', 'ametist'];

/** Strict 1-to-1 color pairing so each figurine always sits on its matching Candy color */
export const FIGURINE_COLOR_MAP: Record<FigurineId, CandyColor> = {
  diamant: 'albastru',
  stea: 'galben',
  rubin: 'rosu',
  smarald: 'verde',
  ametist: 'mov',
};

export function createEmptyFigurineCounts(): Record<FigurineId, number> {
  return {
    diamant: 0,
    stea: 0,
    rubin: 0,
    smarald: 0,
    ametist: 0,
  };
}

export const COLOR_LABELS_RO: Record<CandyColor, string> = {
  rosu: 'Roșu-Zmeură',
  albastru: 'Albastru-Afină',
  galben: 'Galben-Lămâie',
  verde: 'Verde-Măr',
  mov: 'Mov-Prună',
};

export const COLOR_HEX: Record<CandyColor, string> = {
  rosu: '#FF3B7B',
  albastru: '#24B4FF',
  galben: '#FFD426',
  verde: '#2EE573',
  mov: '#B252FF',
};

export interface ShapeDef {
  id: string;
  matrix: number[][];
  weight: number;
}

export const POLYOMINO_SHAPES: ShapeDef[] = [
  { id: 'dot', matrix: [[1]], weight: 7 },
  { id: 'line2', matrix: [[1, 1]], weight: 10 },
  { id: 'line3', matrix: [[1, 1, 1]], weight: 10 },
  { id: 'line4', matrix: [[1, 1, 1, 1]], weight: 6 },
  { id: 'square2', matrix: [[1, 1], [1, 1]], weight: 9 },
  { id: 'square3', matrix: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], weight: 3 },
  { id: 'corner2', matrix: [[1, 0], [1, 1]], weight: 10 },
  { id: 'l3', matrix: [[1, 0], [1, 0], [1, 1]], weight: 8 },
  { id: 'j3', matrix: [[0, 1], [0, 1], [1, 1]], weight: 8 },
  { id: 't3', matrix: [[1, 1, 1], [0, 1, 0]], weight: 8 },
  { id: 's3', matrix: [[0, 1, 1], [1, 1, 0]], weight: 5 },
  { id: 'z3', matrix: [[1, 1, 0], [0, 1, 1]], weight: 5 },
  { id: 'rect2x3', matrix: [[1, 1, 1], [1, 1, 1]], weight: 4 },
  { id: 'bigL', matrix: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], weight: 4 },
];

/** Seeded PRNG (mulberry32) for deterministic Async Challenges and 1v1 rooms */
export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEmptyGrid(obstacles: ObstacleCoord[] = []): Grid {
  const grid: Grid = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, (): BoardCell => ({ color: null }))
  );
  for (const obs of obstacles) {
    if (obs.r >= 0 && obs.r < BOARD_SIZE && obs.c >= 0 && obs.c < BOARD_SIZE) {
      grid[obs.r][obs.c] = {
        color: null,
        obstacle: obs.tip ?? 'caramel',
      };
    }
  }
  return grid;
}

/**
 * Creates a Campaign board with initial obstacles + progressive random candy blocks
 * while ensuring no row or column starts already full.
 */
export function createCampaignGrid(
  obstacles: ObstacleCoord[] = [],
  randomBlocksCount = 0,
  rng: () => number = Math.random,
  initialCells: InitialBoardCell[] = []
): Grid {
  const grid = createEmptyGrid(obstacles);

  for (const cell of initialCells) {
    if (
      cell.r >= 0 &&
      cell.r < BOARD_SIZE &&
      cell.c >= 0 &&
      cell.c < BOARD_SIZE &&
      grid[cell.r][cell.c].color === null &&
      !grid[cell.r][cell.c].obstacle
    ) {
      grid[cell.r][cell.c] = {
        color: cell.color,
        ...(cell.figurine ? { figurine: cell.figurine } : {}),
      };
    }
  }

  if (randomBlocksCount <= 0) return grid;

  const candidates: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (grid[r][c].color === null && !grid[r][c].obstacle) {
        candidates.push({ r, c });
      }
    }
  }

  // Fisher-Yates shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  let placed = 0;
  for (const { r, c } of candidates) {
    if (placed >= randomBlocksCount) break;

    // Keep every row and column at most 6 filled cells so no line starts full or trivially blocked
    let rowFilled = 0;
    let colFilled = 0;
    for (let k = 0; k < BOARD_SIZE; k++) {
      if (grid[r][k].color !== null || grid[r][k].obstacle) rowFilled++;
      if (grid[k][c].color !== null || grid[k][c].obstacle) colFilled++;
    }
    if (rowFilled >= 6 || colFilled >= 6) continue;

    const color = CANDY_COLORS[Math.floor(rng() * CANDY_COLORS.length)];
    grid[r][c] = { color };
    placed++;
  }

  return grid;
}

export function getCampaignRandomBlockCount(nivel: number, configured?: number): number {
  if (typeof configured === 'number' && configured >= 0) return configured;
  if (nivel <= 1) return 0;
  return Math.min(24, (nivel - 1) * 2 + 2);
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

/** Rotates a 2D matrix 90 degrees clockwise */
export function rotateMatrixCW(matrix: number[][]): number[][] {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const result: number[][] = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      result[c][rows - 1 - r] = matrix[r][c];
    }
  }
  return result;
}

export function rotatePieceCW(piece: Piece): Piece {
  return {
    ...piece,
    matrix: rotateMatrixCW(piece.matrix),
    rotationCount: piece.rotationCount + 1,
  };
}

export function countPieceCells(matrix: number[][]): number {
  let count = 0;
  for (const row of matrix) {
    for (const val of row) {
      if (val) count++;
    }
  }
  return count;
}

let pieceUidCounter = 0;

export interface FigurineSpawnOptions {
  activeFigurines: FigurineId[];
  spawnRate: number;
}

export function generatePieceBatch(
  rng: () => number = Math.random,
  preferredColor?: CandyColor | null,
  figurineOptions?: FigurineSpawnOptions | null
): Piece[] {
  const totalWeight = POLYOMINO_SHAPES.reduce((acc, s) => acc + s.weight, 0);
  const batch: Piece[] = [];

  for (let i = 0; i < 3; i++) {
    let pick = rng() * totalWeight;
    let chosen = POLYOMINO_SHAPES[0];
    for (const shape of POLYOMINO_SHAPES) {
      pick -= shape.weight;
      if (pick <= 0) {
        chosen = shape;
        break;
      }
    }

    let matrix = chosen.matrix.map((row) => [...row]);
    const initialRotations = Math.floor(rng() * 4);
    for (let r = 0; r < initialRotations; r++) {
      matrix = rotateMatrixCW(matrix);
    }

    // Slight boost for campaign target color so color riddles feel fair and rewarding
    let color: CandyColor;
    if (preferredColor && rng() < 0.34) {
      color = preferredColor;
    } else {
      color = CANDY_COLORS[Math.floor(rng() * CANDY_COLORS.length)];
    }

    let figurine: FigurineId | undefined;
    const currentFigurinePieces = batch.filter((p) => Boolean(p.figurine)).length;
    // Cap at max 2 figurine pieces per 3-piece tray so plain pieces stay clean & targets stand out
    if (
      figurineOptions &&
      figurineOptions.activeFigurines.length > 0 &&
      figurineOptions.spawnRate > 0 &&
      currentFigurinePieces < 2 &&
      rng() < Math.min(figurineOptions.spawnRate, 0.55)
    ) {
      const idx = Math.floor(rng() * figurineOptions.activeFigurines.length);
      figurine = figurineOptions.activeFigurines[idx];
      // Always match block color to the figurine's natural color (zero visual confusion!)
      color = FIGURINE_COLOR_MAP[figurine];
    }

    pieceUidCounter += 1;
    batch.push({
      id: `p_${Date.now()}_${pieceUidCounter}_${i}`,
      shapeId: chosen.id,
      matrix,
      color,
      ...(figurine ? { figurine } : {}),
      rotationCount: 0,
    });
  }

  // Guarantee at least one piece in the batch carries an active figurine when figurines are enabled
  if (
    figurineOptions &&
    figurineOptions.activeFigurines.length > 0 &&
    figurineOptions.spawnRate > 0 &&
    batch.every((p) => !p.figurine)
  ) {
    const slotIdx = Math.floor(rng() * batch.length);
    const figIdx = Math.floor(rng() * figurineOptions.activeFigurines.length);
    const chosenFig = figurineOptions.activeFigurines[figIdx];
    batch[slotIdx] = {
      ...batch[slotIdx],
      color: FIGURINE_COLOR_MAP[chosenFig],
      figurine: chosenFig,
    };
  }

  return batch;
}

export function canPlacePiece(
  grid: Grid,
  matrix: number[][],
  startRow: number,
  startCol: number
): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const gr = startRow + r;
      const gc = startCol + c;
      if (gr < 0 || gr >= BOARD_SIZE || gc < 0 || gc >= BOARD_SIZE) {
        return false;
      }
      const cell = grid[gr][gc];
      if (cell.color !== null || cell.obstacle) {
        return false;
      }
    }
  }
  return true;
}

/** Checks if a piece can fit anywhere on the grid in ANY of its 4 rotations */
export function canPieceFitAnywhere(grid: Grid, piece: Piece): boolean {
  let mat = piece.matrix;
  for (let rot = 0; rot < 4; rot++) {
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (canPlacePiece(grid, mat, r, c)) {
          return true;
        }
      }
    }
    mat = rotateMatrixCW(mat);
  }
  return false;
}

export function isGameOver(grid: Grid, tray: (Piece | null)[]): boolean {
  const remaining = tray.filter((p): p is Piece => p !== null);
  if (remaining.length === 0) return false;
  return remaining.every((piece) => !canPieceFitAnywhere(grid, piece));
}

/** Places piece onto grid, resolves full rows/cols, exponential multipliers & 2x single-color bonus */
export function placePieceAndClear(
  grid: Grid,
  piece: Piece,
  startRow: number,
  startCol: number,
  comboStreak: number
): ClearResult {
  const next = cloneGrid(grid);
  const now = Date.now();
  let placedCells = 0;

  for (let r = 0; r < piece.matrix.length; r++) {
    for (let c = 0; c < piece.matrix[r].length; c++) {
      if (!piece.matrix[r][c]) continue;
      next[startRow + r][startCol + c] = {
        color: piece.color,
        ...(piece.figurine ? { figurine: piece.figurine } : {}),
        placedAt: now,
      };
      placedCells++;
    }
  }

  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    const full = next[r].every((cell) => cell.color !== null || cell.obstacle !== undefined);
    if (full) clearedRows.push(r);
  }

  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      const cell = next[r][c];
      if (cell.color === null && cell.obstacle === undefined) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  const singleColorLines: CandyColor[] = [];

  for (const r of clearedRows) {
    const firstColor = next[r][0].color;
    if (
      firstColor !== null &&
      next[r].every((cell) => cell.color === firstColor && !cell.obstacle)
    ) {
      singleColorLines.push(firstColor);
    }
  }

  for (const c of clearedCols) {
    const firstColor = next[0][c].color;
    if (firstColor !== null) {
      let allSame = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (next[r][c].color !== firstColor || next[r][c].obstacle) {
          allSame = false;
          break;
        }
      }
      if (allSame) singleColorLines.push(firstColor);
    }
  }

  const colorCounts: Record<CandyColor, number> = {
    rosu: 0,
    albastru: 0,
    galben: 0,
    verde: 0,
    mov: 0,
  };
  const figurineCounts = createEmptyFigurineCounts();

  let obstaclesCleared = 0;
  const clearedSet = new Set<string>();
  const clearedCellCoords: Array<{ r: number; c: number; color: CandyColor }> = [];
  const clearedFigurines: Array<{ r: number; c: number; figurine: FigurineId }> = [];

  const markCell = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (clearedSet.has(key)) return;
    clearedSet.add(key);
    const cell = next[r][c];
    if (cell.color) {
      colorCounts[cell.color] += 1;
      clearedCellCoords.push({ r, c, color: cell.color });
    }
    if (cell.figurine) {
      // Collect figurine ONLY when the line is closed with the matching figurine or its color
      const matchesClosingPiece =
        Boolean(piece.figurine && piece.figurine === cell.figurine) ||
        FIGURINE_COLOR_MAP[cell.figurine] === piece.color;
      if (matchesClosingPiece) {
        figurineCounts[cell.figurine] += 1;
        clearedFigurines.push({ r, c, figurine: cell.figurine });
      }
    }
    if (cell.obstacle) {
      obstaclesCleared += 1;
    }
  };

  for (const r of clearedRows) {
    for (let c = 0; c < BOARD_SIZE; c++) markCell(r, c);
  }
  for (const c of clearedCols) {
    for (let r = 0; r < BOARD_SIZE; r++) markCell(r, c);
  }

  // Clear marked cells
  for (const key of clearedSet) {
    const [r, c] = key.split(',').map(Number);
    next[r][c] = { color: null };
  }

  const totalLines = clearedRows.length + clearedCols.length;
  const hadColorExplosion = singleColorLines.length > 0;

  // Exponential scoring for multi-line combos + 2x Color Match Bonus
  let linePoints = 0;
  if (totalLines > 0) {
    const exponentialMultiplier = Math.pow(2, totalLines - 1); // 1x, 2x, 4x, 8x...
    const streakBonus = 1 + Math.min(comboStreak, 5) * 0.15;
    linePoints = Math.round(100 * totalLines * exponentialMultiplier * streakBonus);
    if (hadColorExplosion) {
      linePoints *= 2;
    }
  }

  const pointsEarned = placedCells * 10 + linePoints + obstaclesCleared * 35;

  return {
    newGrid: next,
    clearedRows,
    clearedCols,
    totalLines,
    singleColorLines,
    colorCounts,
    figurineCounts,
    clearedFigurines,
    obstaclesCleared,
    pointsEarned,
    hadColorExplosion,
    clearedCellCoords,
  };
}

/** Applies a multiplayer trap to a player's board */
export function applyTrapToGrid(grid: Grid, trapType: TrapType): Grid {
  const next = cloneGrid(grid);
  const emptyCells: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (next[r][c].color === null && !next[r][c].obstacle) {
        emptyCells.push({ r, c });
      }
    }
  }

  if (emptyCells.length === 0) return next;
  const now = Date.now();

  if (trapType === 'gheata') {
    const count = Math.min(2, emptyCells.length);
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * emptyCells.length);
      const { r, c } = emptyCells.splice(idx, 1)[0];
      next[r][c] = { color: null, obstacle: 'gheata', trappedAt: now };
    }
  } else if (trapType === 'blocuri_surpriza') {
    const count = Math.min(3, emptyCells.length);
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * emptyCells.length);
      const { r, c } = emptyCells.splice(idx, 1)[0];
      const randomColor = CANDY_COLORS[Math.floor(Math.random() * CANDY_COLORS.length)];
      next[r][c] = { color: randomColor, trappedAt: now };
    }
  }

  return next;
}

export function countRemainingObstacles(grid: Grid): number {
  let count = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (grid[r][c].obstacle) count++;
    }
  }
  return count;
}
