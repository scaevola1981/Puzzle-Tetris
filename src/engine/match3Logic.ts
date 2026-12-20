import { CandyColor } from '../types/game';
import { CANDY_COLORS } from './gameLogic';

export const MATCH3_SIZE = 8;

export type Match3Special = 'none' | 'striped_h' | 'striped_v' | 'wrapped' | 'color_bomb';

export interface Match3Cell {
  id: string;
  color: CandyColor;
  special: Match3Special;
  /** Number of rows dropped in the latest gravity step (for smooth fall animation) */
  fallDistance?: number;
  /** Newly spawned special candy highlight */
  justCreatedSpecial?: boolean;
}

export type Match3Board = (Match3Cell | null)[][];

export interface Match3Pos {
  r: number;
  c: number;
}

export interface Match3MatchResult {
  /** All coordinates cleared by matches + triggered specials */
  cleared: Match3Pos[];
  /** New special candies to spawn at anchor positions */
  spawnedSpecials: Array<{ r: number; c: number; color: CandyColor; special: Match3Special }>;
  /** Striped row/col beams triggered for visual VFX */
  beams: Array<{ axis: 'row' | 'col'; index: number; color: CandyColor }>;
  /** Number of distinct match groups found */
  matchGroups: number;
  /** Whether a color bomb or special combo triggered */
  hadBigSpecial: boolean;
}

let m3Uid = 0;
function nextCellId(): string {
  m3Uid += 1;
  return `m3_${Date.now()}_${m3Uid}`;
}

export function randomCandyColor(): CandyColor {
  return CANDY_COLORS[Math.floor(Math.random() * CANDY_COLORS.length)];
}

export function cloneMatch3Board(board: Match3Board): Match3Board {
  return board.map((row) => row.map((cell) => (cell ? { ...cell, fallDistance: 0, justCreatedSpecial: false } : null)));
}

/** Creates an 8x8 Match-3 board with ZERO initial 3-in-a-row matches and at least 1 valid move */
export function createInitialMatch3Board(): Match3Board {
  for (let attempt = 0; attempt < 25; attempt++) {
    const board: Match3Board = Array.from({ length: MATCH3_SIZE }, () =>
      Array.from({ length: MATCH3_SIZE }, () => null)
    );

    for (let r = 0; r < MATCH3_SIZE; r++) {
      for (let c = 0; c < MATCH3_SIZE; c++) {
        const forbidden = new Set<CandyColor>();
        if (
          c >= 2 &&
          board[r][c - 1]?.color &&
          board[r][c - 1]?.color === board[r][c - 2]?.color
        ) {
          forbidden.add(board[r][c - 1]!.color);
        }
        if (
          r >= 2 &&
          board[r - 1][c]?.color &&
          board[r - 1][c]?.color === board[r - 2][c]?.color
        ) {
          forbidden.add(board[r - 1][c]!.color);
        }
        const choices = CANDY_COLORS.filter((col) => !forbidden.has(col));
        const color = choices[Math.floor(Math.random() * choices.length)];
        board[r][c] = { id: nextCellId(), color, special: 'none' };
      }
    }

    if (findHintMove(board)) {
      return board;
    }
  }

  // Fallback
  const fallback: Match3Board = Array.from({ length: MATCH3_SIZE }, () =>
    Array.from({ length: MATCH3_SIZE }, () => ({
      id: nextCellId(),
      color: randomCandyColor(),
      special: 'none',
    }))
  );
  return fallback;
}

export function areAdjacent(a: Match3Pos, b: Match3Pos): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

export function swapCells(board: Match3Board, a: Match3Pos, b: Match3Pos): Match3Board {
  const next = cloneMatch3Board(board);
  const tmp = next[a.r][a.c];
  next[a.r][a.c] = next[b.r][b.c];
  next[b.r][b.c] = tmp;
  return next;
}

/** Handles swapping two special candies or a Color Bomb + any candy directly */
export function resolveSpecialSwap(
  board: Match3Board,
  a: Match3Pos,
  b: Match3Pos
): Match3MatchResult | null {
  const cellA = board[a.r][a.c];
  const cellB = board[b.r][b.c];
  if (!cellA || !cellB) return null;

  const isColorBombA = cellA.special === 'color_bomb';
  const isColorBombB = cellB.special === 'color_bomb';
  const isSpecialA = cellA.special !== 'none';
  const isSpecialB = cellB.special !== 'none';

  // Color Bomb + Color Bomb -> clear ENTIRE board!
  if (isColorBombA && isColorBombB) {
    const cleared: Match3Pos[] = [];
    for (let r = 0; r < MATCH3_SIZE; r++) {
      for (let c = 0; c < MATCH3_SIZE; c++) {
        if (board[r][c]) cleared.push({ r, c });
      }
    }
    return {
      cleared,
      spawnedSpecials: [],
      beams: [
        { axis: 'row', index: a.r, color: 'galben' },
        { axis: 'col', index: a.c, color: 'rosu' },
      ],
      matchGroups: 3,
      hadBigSpecial: true,
    };
  }

  // Color Bomb + any candy -> clear ALL candies of that color
  if (isColorBombA || isColorBombB) {
    const bombPos = isColorBombA ? a : b;
    const targetCell = isColorBombA ? cellB : cellA;
    const targetColor = targetCell.color;
    const clearedMap = new Map<string, Match3Pos>();
    clearedMap.set(`${bombPos.r},${bombPos.c}`, bombPos);
    const beams: Match3MatchResult['beams'] = [];

    for (let r = 0; r < MATCH3_SIZE; r++) {
      for (let c = 0; c < MATCH3_SIZE; c++) {
        const cell = board[r][c];
        if (cell && cell.color === targetColor) {
          clearedMap.set(`${r},${c}`, { r, c });
          if (targetCell.special === 'striped_h' || targetCell.special === 'striped_v') {
            beams.push({ axis: r % 2 === 0 ? 'row' : 'col', index: r % 2 === 0 ? r : c, color: targetColor });
          }
        }
      }
    }

    // Trigger any specials caught in the blast
    const expanded = expandTriggeredSpecials(board, clearedMap, beams);
    return {
      cleared: Array.from(expanded.values()),
      spawnedSpecials: [],
      beams,
      matchGroups: 2,
      hadBigSpecial: true,
    };
  }

  // Two non-color-bomb specials swapped together (Striped + Striped, Striped + Wrapped, Wrapped + Wrapped)
  if (isSpecialA && isSpecialB) {
    const clearedMap = new Map<string, Match3Pos>();
    const beams: Match3MatchResult['beams'] = [];
    const hasWrapped = cellA.special === 'wrapped' || cellB.special === 'wrapped';

    if (hasWrapped) {
      // Big 3-row + 3-col cross or 5x5 blast!
      for (let dr = -1; dr <= 1; dr++) {
        const rr = b.r + dr;
        if (rr >= 0 && rr < MATCH3_SIZE) {
          beams.push({ axis: 'row', index: rr, color: cellB.color });
          for (let c = 0; c < MATCH3_SIZE; c++) clearedMap.set(`${rr},${c}`, { r: rr, c });
        }
      }
      for (let dc = -1; dc <= 1; dc++) {
        const cc = b.c + dc;
        if (cc >= 0 && cc < MATCH3_SIZE) {
          beams.push({ axis: 'col', index: cc, color: cellA.color });
          for (let r = 0; r < MATCH3_SIZE; r++) clearedMap.set(`${r},${cc}`, { r, c: cc });
        }
      }
    } else {
      // Striped + Striped -> full cross (row + col)
      beams.push({ axis: 'row', index: b.r, color: cellB.color });
      beams.push({ axis: 'col', index: b.c, color: cellA.color });
      for (let c = 0; c < MATCH3_SIZE; c++) clearedMap.set(`${b.r},${c}`, { r: b.r, c });
      for (let r = 0; r < MATCH3_SIZE; r++) clearedMap.set(`${r},${b.c}`, { r, c: b.c });
    }

    const expanded = expandTriggeredSpecials(board, clearedMap, beams);
    return {
      cleared: Array.from(expanded.values()),
      spawnedSpecials: [],
      beams,
      matchGroups: 2,
      hadBigSpecial: true,
    };
  }

  return null;
}

/** Chain-triggers any striped/wrapped/color_bomb cells inside the cleared set */
function expandTriggeredSpecials(
  board: Match3Board,
  clearedMap: Map<string, Match3Pos>,
  beams: Match3MatchResult['beams']
): Map<string, Match3Pos> {
  const visitedSpecials = new Set<string>();
  const queue = Array.from(clearedMap.values());

  while (queue.length > 0) {
    const pos = queue.shift()!;
    const key = `${pos.r},${pos.c}`;
    if (visitedSpecials.has(key)) continue;

    const cell = board[pos.r][pos.c];
    if (!cell || cell.special === 'none') continue;
    visitedSpecials.add(key);

    const addCell = (r: number, c: number) => {
      if (r < 0 || r >= MATCH3_SIZE || c < 0 || c >= MATCH3_SIZE) return;
      if (!board[r][c]) return;
      const k = `${r},${c}`;
      if (!clearedMap.has(k)) {
        clearedMap.set(k, { r, c });
        queue.push({ r, c });
      }
    };

    if (cell.special === 'striped_h') {
      beams.push({ axis: 'row', index: pos.r, color: cell.color });
      for (let c = 0; c < MATCH3_SIZE; c++) addCell(pos.r, c);
    } else if (cell.special === 'striped_v') {
      beams.push({ axis: 'col', index: pos.c, color: cell.color });
      for (let r = 0; r < MATCH3_SIZE; r++) addCell(r, pos.c);
    } else if (cell.special === 'wrapped') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          addCell(pos.r + dr, pos.c + dc);
        }
      }
    } else if (cell.special === 'color_bomb') {
      const targetColor = randomCandyColor();
      for (let r = 0; r < MATCH3_SIZE; r++) {
        for (let c = 0; c < MATCH3_SIZE; c++) {
          if (board[r][c]?.color === targetColor) addCell(r, c);
        }
      }
    }
  }

  return clearedMap;
}

/** Finds all 3+, 4, L/T, and 5+ matches on the board and computes special candy spawns */
export function findMatches(
  board: Match3Board,
  preferredAnchor?: Match3Pos[]
): Match3MatchResult | null {
  interface Run {
    axis: 'h' | 'v';
    color: CandyColor;
    cells: Match3Pos[];
  }

  const runs: Run[] = [];

  // Horizontal runs
  for (let r = 0; r < MATCH3_SIZE; r++) {
    let c = 0;
    while (c < MATCH3_SIZE) {
      const cell = board[r][c];
      if (!cell || cell.special === 'color_bomb') {
        c++;
        continue;
      }
      const color = cell.color;
      let end = c + 1;
      while (
        end < MATCH3_SIZE &&
        board[r][end] &&
        board[r][end]!.special !== 'color_bomb' &&
        board[r][end]!.color === color
      ) {
        end++;
      }
      if (end - c >= 3) {
        const cells: Match3Pos[] = [];
        for (let k = c; k < end; k++) cells.push({ r, c: k });
        runs.push({ axis: 'h', color, cells });
      }
      c = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < MATCH3_SIZE; c++) {
    let r = 0;
    while (r < MATCH3_SIZE) {
      const cell = board[r][c];
      if (!cell || cell.special === 'color_bomb') {
        r++;
        continue;
      }
      const color = cell.color;
      let end = r + 1;
      while (
        end < MATCH3_SIZE &&
        board[end][c] &&
        board[end][c]!.special !== 'color_bomb' &&
        board[end][c]!.color === color
      ) {
        end++;
      }
      if (end - r >= 3) {
        const cells: Match3Pos[] = [];
        for (let k = r; k < end; k++) cells.push({ r: k, c });
        runs.push({ axis: 'v', color, cells });
      }
      r = end;
    }
  }

  if (runs.length === 0) return null;

  // Group intersecting runs of the same color (to detect L / T shapes cleanly)
  const visited = new Array(runs.length).fill(false);
  const clearedMap = new Map<string, Match3Pos>();
  const spawnedSpecials: Match3MatchResult['spawnedSpecials'] = [];
  const beams: Match3MatchResult['beams'] = [];
  let hadBigSpecial = false;
  let matchGroups = 0;

  const anchorKeys = new Set((preferredAnchor ?? []).map((p) => `${p.r},${p.c}`));

  for (let i = 0; i < runs.length; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    matchGroups++;

    const groupRuns: Run[] = [runs[i]];
    const groupCells = new Map<string, Match3Pos>();
    runs[i].cells.forEach((p) => groupCells.set(`${p.r},${p.c}`, p));

    // BFS merge overlapping runs of same color
    let changed = true;
    while (changed) {
      changed = false;
      for (let j = 0; j < runs.length; j++) {
        if (visited[j] || runs[j].color !== runs[i].color) continue;
        if (runs[j].cells.some((p) => groupCells.has(`${p.r},${p.c}`))) {
          visited[j] = true;
          groupRuns.push(runs[j]);
          runs[j].cells.forEach((p) => groupCells.set(`${p.r},${p.c}`, p));
          changed = true;
        }
      }
    }

    const allPositions = Array.from(groupCells.values());
    allPositions.forEach((p) => clearedMap.set(`${p.r},${p.c}`, p));

    const maxRunLen = Math.max(...groupRuns.map((r) => r.cells.length));
    const hasH = groupRuns.some((r) => r.axis === 'h');
    const hasV = groupRuns.some((r) => r.axis === 'v');

    let specialToSpawn: Match3Special = 'none';
    if (maxRunLen >= 5) {
      specialToSpawn = 'color_bomb';
      hadBigSpecial = true;
    } else if (hasH && hasV && allPositions.length >= 5) {
      specialToSpawn = 'wrapped';
      hadBigSpecial = true;
    } else if (maxRunLen === 4) {
      specialToSpawn = groupRuns[0].axis === 'h' ? 'striped_v' : 'striped_h';
    }

    if (specialToSpawn !== 'none') {
      const preferred = allPositions.find((p) => anchorKeys.has(`${p.r},${p.c}`));
      const anchor = preferred ?? allPositions[Math.floor(allPositions.length / 2)];
      spawnedSpecials.push({
        r: anchor.r,
        c: anchor.c,
        color: runs[i].color,
        special: specialToSpawn,
      });
    }
  }

  // Trigger any existing specials that were inside the matched cells
  expandTriggeredSpecials(board, clearedMap, beams);

  return {
    cleared: Array.from(clearedMap.values()),
    spawnedSpecials,
    beams,
    matchGroups,
    hadBigSpecial,
  };
}

/** Clears matched cells, spawns newly created specials, applies gravity and refills from top */
export function applyClearAndGravity(
  board: Match3Board,
  match: Match3MatchResult
): Match3Board {
  const next = cloneMatch3Board(board);

  for (const pos of match.cleared) {
    next[pos.r][pos.c] = null;
  }

  for (const sp of match.spawnedSpecials) {
    next[sp.r][sp.c] = {
      id: nextCellId(),
      color: sp.color,
      special: sp.special,
      fallDistance: 0,
      justCreatedSpecial: true,
    };
  }

  // Gravity per column + refill new candies from top
  for (let c = 0; c < MATCH3_SIZE; c++) {
    let writeRow = MATCH3_SIZE - 1;
    for (let r = MATCH3_SIZE - 1; r >= 0; r--) {
      const cell = next[r][c];
      if (cell) {
        if (writeRow !== r) {
          next[writeRow][c] = { ...cell, fallDistance: writeRow - r };
          next[r][c] = null;
        }
        writeRow--;
      }
    }

    const missingCount = writeRow + 1;
    for (let r = writeRow; r >= 0; r--) {
      next[r][c] = {
        id: nextCellId(),
        color: randomCandyColor(),
        special: 'none',
        fallDistance: missingCount,
      };
    }
  }

  return next;
}

/** Finds any valid swap on the board (for Hints and deadlock detection) */
export function findHintMove(board: Match3Board): [Match3Pos, Match3Pos] | null {
  for (let r = 0; r < MATCH3_SIZE; r++) {
    for (let c = 0; c < MATCH3_SIZE; c++) {
      const curr = board[r][c];
      if (!curr) continue;
      const neighbors: Match3Pos[] = [
        { r, c: c + 1 },
        { r: r + 1, c },
      ];
      for (const nb of neighbors) {
        if (nb.r >= MATCH3_SIZE || nb.c >= MATCH3_SIZE) continue;
        const other = board[nb.r][nb.c];
        if (!other) continue;
        if (
          curr.special === 'color_bomb' ||
          other.special === 'color_bomb' ||
          (curr.special !== 'none' && other.special !== 'none')
        ) {
          return [{ r, c }, nb];
        }
        if (curr.color === other.color) continue;
        const swapped = swapCells(board, { r, c }, nb);
        if (findMatches(swapped)) {
          return [{ r, c }, nb];
        }
      }
    }
  }
  return null;
}

/** Shuffles regular candies when no valid move remains */
export function shuffleMatch3Board(board: Match3Board): Match3Board {
  const flatColors: CandyColor[] = [];
  for (let r = 0; r < MATCH3_SIZE; r++) {
    for (let c = 0; c < MATCH3_SIZE; c++) {
      if (board[r][c] && board[r][c]!.special === 'none') {
        flatColors.push(board[r][c]!.color);
      }
    }
  }

  for (let attempt = 0; attempt < 20; attempt++) {
    for (let i = flatColors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [flatColors[i], flatColors[j]] = [flatColors[j], flatColors[i]];
    }
    const next = cloneMatch3Board(board);
    let idx = 0;
    for (let r = 0; r < MATCH3_SIZE; r++) {
      for (let c = 0; c < MATCH3_SIZE; c++) {
        if (next[r][c] && next[r][c]!.special === 'none') {
          next[r][c] = {
            ...next[r][c]!,
            color: flatColors[idx++],
            fallDistance: 1,
          };
        }
      }
    }
    if (!findMatches(next) && findHintMove(next)) {
      return next;
    }
  }

  return createInitialMatch3Board();
}
