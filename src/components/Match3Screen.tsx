import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CandyColor, FigurineId, FloatingPopup, PlayerProfile } from '../types/game';
import { COLOR_HEX, FIGURINE_IDS, createEmptyFigurineCounts } from '../engine/gameLogic';
import {
  MATCH3_SIZE,
  Match3Board,
  Match3Cell,
  Match3MatchResult,
  Match3Pos,
  applyClearAndGravity,
  areAdjacent,
  createInitialMatch3Board,
  findHintMove,
  findMatches,
  resolveSpecialSwap,
  shuffleMatch3Board,
  swapCells,
} from '../engine/match3Logic';
import { soundEngine } from '../engine/sound';
import { voiceEngine } from '../engine/voice';
import { CandyModal } from './CandyModal';
import { VictoryConfetti } from './VictoryConfetti';
import { FIGURINE_META, FigurineIcon } from './FigurineIcon';

const MATCH3_BEST_KEY = 'bomboane_bloc_match3_best_v1';

const COLOR_TO_FIGURINE: Record<CandyColor, FigurineId> = {
  albastru: 'diamant',
  galben: 'stea',
  rosu: 'rubin',
  verde: 'smarald',
  mov: 'ametist',
};

function loadMatch3Best(): number {
  try {
    const raw = localStorage.getItem(MATCH3_BEST_KEY);
    return raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function saveMatch3Best(score: number) {
  try {
    localStorage.setItem(MATCH3_BEST_KEY, String(score));
  } catch {
    // ignore
  }
}

interface Match3ScreenProps {
  profile: PlayerProfile;
  onExit: () => void;
  onToggleSound: () => void;
}

type PraiseTier = 'dulce' | 'delicios' | 'divin' | 'fantastic';

const PRAISE_LABELS: Record<PraiseTier, string> = {
  dulce: 'DULCE!',
  delicios: 'DELICIOS!',
  divin: 'DIVIN!',
  fantastic: 'FANTASTIC!',
};

interface FlyingMatch3Figurine {
  id: string;
  figurine: FigurineId;
  startX: number;
  startY: number;
  popX: number;
  popY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  tiltDeg: number;
  durationMs: number;
  delayMs: number;
}

interface Match3LevelConfig {
  moves: number;
  targets: Partial<Record<FigurineId, number>>;
  starThresholds: [number, number, number];
}

const LEVEL_FIGURINE_SETS: FigurineId[][] = [
  ['diamant', 'rubin'],
  ['stea', 'smarald'],
  ['diamant', 'stea', 'ametist'],
  ['rubin', 'smarald', 'ametist'],
  ['diamant', 'stea', 'rubin', 'smarald'],
];

function getLevelConfig(level: number): Match3LevelConfig {
  const set = LEVEL_FIGURINE_SETS[(level - 1) % LEVEL_FIGURINE_SETS.length];
  const baseQty = 10 + Math.min(14, (level - 1) * 2);
  const targets: Partial<Record<FigurineId, number>> = {};
  set.forEach((f, idx) => {
    targets[f] = baseQty + (idx % 2 === 0 ? 0 : 2);
  });
  const totalNeeded = Object.values(targets).reduce((s, n) => s + (n ?? 0), 0);
  const moves = Math.max(16, Math.min(28, Math.round(16 + totalNeeded * 0.25)));
  const s1 = totalNeeded * 50;
  return {
    moves,
    targets,
    starThresholds: [s1, Math.round(s1 * 1.45), Math.round(s1 * 1.95)],
  };
}

/** Distinct Candy Crush-style glossy piece glyph + optional target figurine badge */
const Match3CandyGlyph: React.FC<{ cell: Match3Cell; targetFigurine?: FigurineId | null }> = ({
  cell,
  targetFigurine,
}) => {
  if (cell.special === 'color_bomb') {
    return (
      <div className="m3-color-bomb" aria-label="Bomboană Curcubeu">
        <span className="m3-cb-dot d1" />
        <span className="m3-cb-dot d2" />
        <span className="m3-cb-dot d3" />
        <span className="m3-cb-dot d4" />
        <span className="m3-cb-dot d5" />
        <span className="m3-cb-dot d6" />
      </div>
    );
  }

  const shapeClass = `m3-candy m3-color-${cell.color} ${
    cell.special === 'striped_h'
      ? 'm3-striped-h'
      : cell.special === 'striped_v'
        ? 'm3-striped-v'
        : cell.special === 'wrapped'
          ? 'm3-wrapped'
          : ''
  }`;

  return (
    <div className={shapeClass}>
      <span className="m3-candy-shine" />
      {cell.special === 'wrapped' && <span className="m3-wrapped-ring" />}
      {cell.special === 'striped_h' && <span className="m3-stripe-arrow">↔</span>}
      {cell.special === 'striped_v' && <span className="m3-stripe-arrow">↕</span>}
      {cell.special === 'none' && targetFigurine && (
        <span
          className="figurine-cell-badge"
          style={{
            width: '72%',
            height: '72%',
            transform: cell.color === 'galben' ? 'rotate(45deg)' : undefined,
          }}
        >
          <FigurineIcon id={targetFigurine} />
        </span>
      )}
    </div>
  );
};

export const Match3Screen: React.FC<Match3ScreenProps> = ({
  profile,
  onExit,
  onToggleSound,
}) => {
  const [level, setLevel] = useState(1);
  const levelCfg = useMemo(() => getLevelConfig(level), [level]);
  const activeTargetFigurines = useMemo(
    () => FIGURINE_IDS.filter((f) => (levelCfg.targets[f] ?? 0) > 0),
    [levelCfg]
  );

  const [board, setBoard] = useState<Match3Board>(() => createInitialMatch3Board());
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => loadMatch3Best());
  const [movesLeft, setMovesLeft] = useState(levelCfg.moves);
  const [selected, setSelected] = useState<Match3Pos | null>(null);
  const [hintPair, setHintPair] = useState<[Match3Pos, Match3Pos] | null>(null);
  const [busy, setBusy] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(new Set());
  const [invalidPair, setInvalidPair] = useState<Set<string>>(new Set());
  const [swapAnim, setSwapAnim] = useState<
    Record<string, { dx: number; dy: number }>
  >({});
  const [beams, setBeams] = useState<
    Array<{ id: string; axis: 'row' | 'col'; index: number; hex: string }>
  >([]);
  const [particles, setParticles] = useState<
    Array<{ id: string; x: number; y: number; vx: number; vy: number; color: string; rot: number }>
  >([]);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [praise, setPraise] = useState<{ id: string; label: string; tier: PraiseTier } | null>(null);
  const [shuffleToast, setShuffleToast] = useState(false);
  const [endState, setEndState] = useState<'none' | 'victory' | 'gameover'>('none');

  // Figurine collection progress + flying arc animations (identical mechanic to Levels 21-40)
  const [figurineProgress, setFigurineProgress] = useState<Record<FigurineId, number>>(() =>
    createEmptyFigurineCounts()
  );
  const [displayedFigurineProgress, setDisplayedFigurineProgress] = useState<
    Record<FigurineId, number>
  >(() => createEmptyFigurineCounts());
  const [flyingFigurines, setFlyingFigurines] = useState<FlyingMatch3Figurine[]>([]);
  const [hudArrivalBurst, setHudArrivalBurst] = useState<Record<FigurineId, number>>(() =>
    createEmptyFigurineCounts()
  );

  const boardRef = useRef<HTMLDivElement | null>(null);
  const figurineHudRefs = useRef<Partial<Record<FigurineId, HTMLDivElement | null>>>({});
  const figurineProgressRef = useRef<Record<FigurineId, number>>(createEmptyFigurineCounts());
  const swipeStartRef = useRef<{ pos: Match3Pos; x: number; y: number } | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const triggerShake = useCallback(() => {
    setShaking(false);
    requestAnimationFrame(() => {
      if (mountedRef.current) {
        setShaking(true);
        window.setTimeout(() => {
          if (mountedRef.current) setShaking(false);
        }, 320);
      }
    });
  }, []);

  const spawnPopup = useCallback(
    (text: string, accent: FloatingPopup['accent'], x = 50, y = 46, subtext?: string) => {
      const id = `m3pop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setPopups((prev) => [...prev, { id, text, subtext, x, y, accent }]);
      window.setTimeout(() => {
        if (mountedRef.current) {
          setPopups((prev) => prev.filter((p) => p.id !== id));
        }
      }, 1450);
    },
    []
  );

  const spawnBurst = useCallback((positions: Array<{ r: number; c: number; color: CandyColor }>) => {
    const now = Date.now();
    const created: Array<{
      id: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      color: string;
      rot: number;
    }> = [];
    for (const pos of positions) {
      const cx = ((pos.c + 0.5) / MATCH3_SIZE) * 100;
      const cy = ((pos.r + 0.5) / MATCH3_SIZE) * 100;
      const hex = COLOR_HEX[pos.color];
      for (let i = 0; i < 5; i++) {
        const angle = (Math.PI * 2 * i) / 5 + Math.random() * 0.5;
        const speed = 30 + Math.random() * 48;
        created.push({
          id: `mp_${now}_${pos.r}_${pos.c}_${i}`,
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: hex,
          rot: (Math.random() - 0.5) * 340,
        });
      }
    }
    setParticles((prev) => [...prev, ...created]);
    window.setTimeout(() => {
      const ids = new Set(created.map((p) => p.id));
      if (mountedRef.current) {
        setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
      }
    }, 780);
  }, []);

  const launchFlyingFigurines = useCallback(
    (items: Array<{ r: number; c: number; figurine: FigurineId }>) => {
      if (items.length === 0) return;
      const boardRect = boardRef.current?.getBoundingClientRect();
      if (!boardRect) {
        // Fallback: increment displayed progress immediately
        setDisplayedFigurineProgress((prev) => {
          const next = { ...prev };
          for (const it of items) next[it.figurine] = (next[it.figurine] ?? 0) + 1;
          return next;
        });
        return;
      }

      const now = Date.now();
      const cellW = (boardRect.width - 12) / MATCH3_SIZE;
      const cellH = (boardRect.height - 12) / MATCH3_SIZE;
      const created: FlyingMatch3Figurine[] = [];

      items.forEach((it, idx) => {
        const targetEl = figurineHudRefs.current[it.figurine];
        const targetRect = targetEl?.getBoundingClientRect();
        if (!targetRect) {
          setDisplayedFigurineProgress((prev) => ({
            ...prev,
            [it.figurine]: (prev[it.figurine] ?? 0) + 1,
          }));
          return;
        }

        const startX = boardRect.left + 6 + (it.c + 0.5) * cellW;
        const startY = boardRect.top + 6 + (it.r + 0.5) * cellH;
        const targetX = targetRect.left + targetRect.width / 2;
        const targetY = targetRect.top + targetRect.height / 2;
        const dx = targetX - startX;
        const dy = targetY - startY;
        const arcSign = idx % 2 === 0 ? -1 : 1;
        const popX = arcSign * (14 + (idx % 3) * 7);
        const popY = -22 - (idx % 2) * 10;
        const midX = dx * 0.48 + arcSign * (28 + (idx % 3) * 12);
        const midY = dy * 0.45 - 38;
        const tiltDeg = arcSign * 14;
        const durationMs = 680;
        const delayMs = Math.min(idx * 55, 320);
        const fid = `m3fly_${now}_${idx}_${it.r}_${it.c}`;

        created.push({
          id: fid,
          figurine: it.figurine,
          startX,
          startY,
          popX,
          popY,
          midX,
          midY,
          endX: dx,
          endY: dy,
          tiltDeg,
          durationMs,
          delayMs,
        });

        window.setTimeout(() => {
          if (!mountedRef.current) return;
          setDisplayedFigurineProgress((prev) => ({
            ...prev,
            [it.figurine]: (prev[it.figurine] ?? 0) + 1,
          }));
          setHudArrivalBurst((prev) => ({
            ...prev,
            [it.figurine]: (prev[it.figurine] ?? 0) + 1,
          }));
          soundEngine.playFigurineCollect(idx);
        }, delayMs + Math.round(durationMs * 0.88));

        window.setTimeout(() => {
          if (!mountedRef.current) return;
          setFlyingFigurines((prev) => prev.filter((f) => f.id !== fid));
        }, delayMs + durationMs + 60);
      });

      if (created.length > 0) {
        setFlyingFigurines((prev) => [...prev, ...created]);
      }
    },
    []
  );

  const triggerPraise = useCallback((tier: PraiseTier) => {
    const id = `m3p_${Date.now()}`;
    setPraise({ id, label: PRAISE_LABELS[tier], tier });
    if (tier === 'fantastic' || tier === 'divin') {
      soundEngine.playColorExplosion();
    }
    voiceEngine.speak(tier);
    window.setTimeout(() => {
      if (mountedRef.current) {
        setPraise((curr) => (curr?.id === id ? null : curr));
      }
    }, 1150);
  }, []);

  const runCascade = useCallback(
    async (
      startBoard: Match3Board,
      initialMatch: Match3MatchResult,
      remainingMoves: number,
      startingScore: number
    ) => {
      let currentBoard = startBoard;
      let match: Match3MatchResult | null = initialMatch;
      let cascade = 1;
      let runningScore = startingScore;
      let anyFlewThisTurn = false;

      while (match && mountedRef.current) {
        const clearedSet = new Set(match.cleared.map((p) => `${p.r},${p.c}`));
        setClearingKeys(clearedSet);

        // Energy sweep beams for striped / special blasts + bright sweep on 4+ matches
        const bNow = Date.now();
        const beamList: Array<{ id: string; axis: 'row' | 'col'; index: number; hex: string }> =
          match.beams.map((b, idx) => ({
            id: `m3b_${bNow}_${idx}`,
            axis: b.axis,
            index: b.index,
            hex: COLOR_HEX[b.color],
          }));

        if (beamList.length === 0 && match.cleared.length >= 3) {
          const firstCell = currentBoard[match.cleared[0].r][match.cleared[0].c];
          const beamHex = firstCell ? COLOR_HEX[firstCell.color] : '#FFE259';
          const uniqueRows = new Set(match.cleared.map((p) => p.r));
          const uniqueCols = new Set(match.cleared.map((p) => p.c));
          if (uniqueRows.size === 1) {
            beamList.push({ id: `m3b_${bNow}_r`, axis: 'row', index: match.cleared[0].r, hex: beamHex });
          } else if (uniqueCols.size === 1) {
            beamList.push({ id: `m3b_${bNow}_c`, axis: 'col', index: match.cleared[0].c, hex: beamHex });
          } else {
            beamList.push({ id: `m3b_${bNow}_r`, axis: 'row', index: match.cleared[0].r, hex: beamHex });
            beamList.push({ id: `m3b_${bNow}_c`, axis: 'col', index: match.cleared[0].c, hex: beamHex });
          }
        }

        if (beamList.length > 0) {
          setBeams((prev) => [...prev, ...beamList]);
          window.setTimeout(() => {
            const ids = new Set(beamList.map((b) => b.id));
            if (mountedRef.current) setBeams((prev) => prev.filter((b) => !ids.has(b.id)));
          }, 720);
        }

        const burstCoords: Array<{ r: number; c: number; color: CandyColor }> = [];
        const collectedFigurines: Array<{ r: number; c: number; figurine: FigurineId }> = [];

        for (const p of match.cleared) {
          const cell = currentBoard[p.r][p.c];
          if (!cell) continue;
          burstCoords.push({ r: p.r, c: p.c, color: cell.color });
          const fig = COLOR_TO_FIGURINE[cell.color];
          const targetNeeded = levelCfg.targets[fig] ?? 0;
          if (targetNeeded > 0 && figurineProgressRef.current[fig] < targetNeeded) {
            figurineProgressRef.current = {
              ...figurineProgressRef.current,
              [fig]: figurineProgressRef.current[fig] + 1,
            };
            collectedFigurines.push({ r: p.r, c: p.c, figurine: fig });
          }
        }

        spawnBurst(burstCoords);

        if (collectedFigurines.length > 0) {
          anyFlewThisTurn = true;
          setFigurineProgress({ ...figurineProgressRef.current });
          launchFlyingFigurines(collectedFigurines);
        }

        soundEngine.playLineClear(Math.min(4, cascade), cascade);

        const gained = match.cleared.length * 40 * cascade + (match.hadBigSpecial ? 220 : 0);
        runningScore += gained;
        setScore(runningScore);
        if (runningScore > bestScore) {
          setBestScore(runningScore);
          saveMatch3Best(runningScore);
        }

        // Compute match center for floating score popup
        const avgC =
          match.cleared.reduce((s, p) => s + p.c, 0) / Math.max(1, match.cleared.length);
        const avgR =
          match.cleared.reduce((s, p) => s + p.r, 0) / Math.max(1, match.cleared.length);
        const popX = Math.min(82, Math.max(18, ((avgC + 0.5) / MATCH3_SIZE) * 100));
        const popY = Math.min(78, Math.max(22, ((avgR + 0.5) / MATCH3_SIZE) * 100));

        if (match.hadBigSpecial) {
          triggerShake();
          spawnPopup(`+${gained}`, 'rainbow', popX, popY, '✨ Explozie Specială!');
        } else if (cascade >= 2 || match.cleared.length >= 4) {
          triggerShake();
          spawnPopup(
            `+${gained}`,
            'gold',
            popX,
            popY,
            cascade >= 2 ? `Cascadă ×${cascade}!` : `${match.cleared.length} Bomboane!`
          );
        } else {
          spawnPopup(`+${gained}`, 'gold', popX, popY);
        }

        // Candy Crush-style golden praise banner
        if (match.hadBigSpecial || match.cleared.length >= 8 || cascade >= 4) {
          triggerPraise('fantastic');
        } else if (match.cleared.length >= 6 || cascade === 3) {
          triggerPraise('divin');
        } else if (match.cleared.length >= 5 || cascade === 2) {
          triggerPraise('delicios');
        } else if (match.cleared.length >= 4) {
          triggerPraise('dulce');
        }

        await sleep(235);
        if (!mountedRef.current) return;

        setClearingKeys(new Set());
        currentBoard = applyClearAndGravity(currentBoard, match);
        setBoard(currentBoard);

        await sleep(275);
        if (!mountedRef.current) return;

        match = findMatches(currentBoard);
        cascade += 1;
      }

      if (!mountedRef.current) return;

      // Check victory: all target figurines collected!
      const allTargetsDone = activeTargetFigurines.every(
        (f) => (figurineProgressRef.current[f] ?? 0) >= (levelCfg.targets[f] ?? 0)
      );

      if (allTargetsDone) {
        // Wait for the final flying figurines to land into the HUD before opening Victory modal
        if (anyFlewThisTurn) {
          await sleep(560);
        }
        if (!mountedRef.current) return;

        const moveBonus = remainingMoves * 90;
        const finalScore = runningScore + moveBonus;
        setScore(finalScore);
        if (finalScore > bestScore) {
          setBestScore(finalScore);
          saveMatch3Best(finalScore);
        }
        soundEngine.playVictory();
        const isPerfect = finalScore >= levelCfg.starThresholds[2] || remainingMoves >= 8;
        voiceEngine.speak(isPerfect ? 'victory_perfect' : 'victory', { force: true });
        setEndState('victory');
        setBusy(false);
        return;
      }

      if (remainingMoves <= 0) {
        soundEngine.playGameOver();
        voiceEngine.speak('gameover', { force: true });
        setEndState('gameover');
        setBusy(false);
        return;
      }

      // Deadlock guard: auto-shuffle if no valid swap exists
      if (!findHintMove(currentBoard)) {
        setShuffleToast(true);
        soundEngine.playRotate();
        voiceEngine.speak('shuffle');
        await sleep(550);
        if (mountedRef.current) {
          setBoard(shuffleMatch3Board(currentBoard));
          setShuffleToast(false);
        }
      }

      setBusy(false);
    },
    [
      activeTargetFigurines,
      bestScore,
      launchFlyingFigurines,
      levelCfg.targets,
      spawnBurst,
      spawnPopup,
      triggerPraise,
      triggerShake,
    ]
  );

  const attemptSwap = useCallback(
    async (a: Match3Pos, b: Match3Pos) => {
      if (busy || endState !== 'none') return;
      if (!areAdjacent(a, b)) return;

      setSelected(null);
      setHintPair(null);
      setBusy(true);
      soundEngine.playPlace();

      // Animate both candies sliding smoothly toward each other before committing the swap
      const dx = b.c - a.c;
      const dy = b.r - a.r;
      setSwapAnim({
        [`${a.r},${a.c}`]: { dx, dy },
        [`${b.r},${b.c}`]: { dx: -dx, dy: -dy },
      });
      await sleep(170);
      if (!mountedRef.current) return;

      const specialMatch = resolveSpecialSwap(board, a, b);
      const swapped = swapCells(board, a, b);

      if (specialMatch) {
        setSwapAnim({});
        setBoard(swapped);
        const nextMoves = movesLeft - 1;
        setMovesLeft(nextMoves);
        await sleep(80);
        await runCascade(swapped, specialMatch, nextMoves, score);
        return;
      }

      const match = findMatches(swapped, [a, b]);
      if (!match) {
        // Invalid swap -> smoothly slide both candies back to their original spots!
        soundEngine.playInvalid();
        setInvalidPair(new Set([`${a.r},${a.c}`, `${b.r},${b.c}`]));
        setSwapAnim({});
        await sleep(200);
        if (mountedRef.current) {
          setInvalidPair(new Set());
          setBusy(false);
        }
        return;
      }

      setSwapAnim({});
      setBoard(swapped);
      const nextMoves = movesLeft - 1;
      setMovesLeft(nextMoves);
      await sleep(70);
      await runCascade(swapped, match, nextMoves, score);
    },
    [board, busy, endState, movesLeft, runCascade, score]
  );

  const handleCellPointerDown = (e: React.PointerEvent, r: number, c: number) => {
    if (busy || endState !== 'none') return;
    swipeStartRef.current = { pos: { r, c }, x: e.clientX, y: e.clientY };
  };

  const handleCellPointerMove = (e: React.PointerEvent) => {
    if (!swipeStartRef.current || busy || endState !== 'none') return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    const threshold = 22;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    const { pos } = swipeStartRef.current;
    swipeStartRef.current = null;

    let target: Match3Pos;
    if (Math.abs(dx) > Math.abs(dy)) {
      target = { r: pos.r, c: pos.c + (dx > 0 ? 1 : -1) };
    } else {
      target = { r: pos.r + (dy > 0 ? 1 : -1), c: pos.c };
    }

    if (
      target.r >= 0 &&
      target.r < MATCH3_SIZE &&
      target.c >= 0 &&
      target.c < MATCH3_SIZE
    ) {
      attemptSwap(pos, target);
    }
  };

  const handleCellClick = (r: number, c: number) => {
    if (busy || endState !== 'none') return;
    if (!selected) {
      soundEngine.playClick();
      setSelected({ r, c });
      return;
    }
    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }
    if (areAdjacent(selected, { r, c })) {
      attemptSwap(selected, { r, c });
    } else {
      soundEngine.playClick();
      setSelected({ r, c });
    }
  };

  const handleShowHint = () => {
    if (busy || endState !== 'none') return;
    soundEngine.playClick();
    const move = findHintMove(board);
    if (move) {
      setHintPair(move);
      window.setTimeout(() => {
        if (mountedRef.current) setHintPair(null);
      }, 2200);
    }
  };

  const startLevel = (nextLvl: number) => {
    soundEngine.playClick();
    const cfg = getLevelConfig(nextLvl);
    const emptyCounts = createEmptyFigurineCounts();
    figurineProgressRef.current = { ...emptyCounts };
    setLevel(nextLvl);
    setBoard(createInitialMatch3Board());
    setScore(0);
    setMovesLeft(cfg.moves);
    setFigurineProgress(emptyCounts);
    setDisplayedFigurineProgress(emptyCounts);
    setHudArrivalBurst(emptyCounts);
    setFlyingFigurines([]);
    setSelected(null);
    setHintPair(null);
    setClearingKeys(new Set());
    setEndState('none');
    setBusy(false);
  };

  const totalTargetCount = activeTargetFigurines.reduce(
    (s, f) => s + (levelCfg.targets[f] ?? 0),
    0
  );
  const totalCollectedCount = activeTargetFigurines.reduce(
    (s, f) => s + Math.min(levelCfg.targets[f] ?? 0, figurineProgress[f] ?? 0),
    0
  );
  const progressPct =
    totalTargetCount > 0 ? Math.min(100, Math.round((totalCollectedCount / totalTargetCount) * 100)) : 0;

  const earnedStars =
    score >= levelCfg.starThresholds[2] || movesLeft >= 8
      ? 3
      : score >= levelCfg.starThresholds[1] || movesLeft >= 4
        ? 2
        : 1;

  // Play ascending crystalline chime as each earned star lands into its top slot
  useEffect(() => {
    if (endState !== 'victory' || earnedStars <= 0) return;
    const timers: number[] = [];
    for (let s = 1; s <= earnedStars; s++) {
      timers.push(
        window.setTimeout(() => {
          soundEngine.playFigurineCollect(s);
        }, 660 + (s - 1) * 340)
      );
    }
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [endState, earnedStars]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, justifyContent: 'space-between' }}>
      {/* Top HUD */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <button
          type="button"
          className="icon-pill-btn"
          onClick={() => {
            soundEngine.playClick();
            onExit();
          }}
          aria-label="Înapoi la meniu"
        >
          <ArrowLeft size={21} aria-hidden="true" />
        </button>

        <div
          className="candy-card"
          style={{
            flex: 1,
            padding: '7px 14px',
            borderRadius: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>
              NIVEL {level} • SCOR
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', color: '#FFE259', lineHeight: 1.05 }}>
              {score}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>
              MUTĂRI
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.3rem',
                color: movesLeft <= 4 ? '#FF6AA3' : '#7DD3FC',
                lineHeight: 1.05,
              }}
            >
              {movesLeft}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="icon-pill-btn"
          onClick={handleShowHint}
          aria-label="Arată un indiciu"
          title="Indiciu mutare"
        >
          <Lightbulb size={20} color="#FFE259" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="icon-pill-btn"
          onClick={onToggleSound}
          aria-label={profile.soundEnabled ? 'Sunet activ' : 'Sunet oprit'}
        >
          {profile.soundEnabled ? (
            <Volume2 size={20} aria-hidden="true" />
          ) : (
            <VolumeX size={20} aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Figurine Collection HUD (same mechanic & flying arrival animation as Levels 21-40) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div className="candy-card figurine-hud-bar" aria-label="Obiective figurine Candy Swap">
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'flex-start',
              marginRight: 4,
              lineHeight: 1.15,
            }}
          >
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 900,
                letterSpacing: '0.06em',
                color: '#FFE259',
                textTransform: 'uppercase',
              }}
            >
              🎯 Colectează
            </span>
            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              Nivel {level}
            </span>
          </div>

          {activeTargetFigurines.map((f) => {
            const target = levelCfg.targets[f] ?? 0;
            const collected = displayedFigurineProgress[f] ?? 0;
            const remaining = Math.max(0, target - collected);
            const done = remaining === 0;
            const burstSeq = hudArrivalBurst[f] ?? 0;

            return (
              <div
                key={f}
                className={`figurine-hud-item ${done ? 'done' : ''}`}
                title={`${FIGURINE_META[f].labelRo}: ${collected}/${target}`}
              >
                <div
                  ref={(el) => {
                    figurineHudRefs.current[f] = el;
                  }}
                  className="figurine-hud-icon-wrap"
                >
                  {burstSeq > 0 && <span key={`burst-${burstSeq}`} className="figurine-hud-burst" />}
                  <div
                    key={`icon-${burstSeq}`}
                    className={burstSeq > 0 ? 'figurine-hud-icon-bounce' : undefined}
                    style={{ width: '100%', height: '100%', position: 'relative', zIndex: 1 }}
                  >
                    <FigurineIcon id={f} />
                  </div>
                </div>
                <div key={remaining} className="figurine-hud-count figurine-count-pop">
                  {done ? '✓' : remaining}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sleek Overall Collection Bar */}
        <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.12)', overflow: 'hidden', marginInline: 4 }}>
          <div
            style={{
              width: `${progressPct}%`,
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #FF6AA3, #FFE259, #4ADE80)',
              transition: 'width 0.3s ease',
            }}
          />
        </div>
      </div>

      {/* 8x8 Match-3 Candy Board */}
      <div
        ref={boardRef}
        className={`board-wrapper ${shaking ? 'board-shake' : ''}`}
        style={{ position: 'relative', touchAction: 'none' }}
        onPointerMove={handleCellPointerMove}
        onPointerUp={() => {
          swipeStartRef.current = null;
        }}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
      >
        <div className="match3-grid" role="grid" aria-label="Tablă Candy Swap 8 pe 8">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isSelected = selected?.r === r && selected?.c === c;
              const isHint =
                hintPair !== null &&
                ((hintPair[0].r === r && hintPair[0].c === c) ||
                  (hintPair[1].r === r && hintPair[1].c === c));
              const isClearing = clearingKeys.has(key);
              const isInvalid = invalidPair.has(key);
              const cellSwap = swapAnim[key];
              const cellFigurine = cell ? COLOR_TO_FIGURINE[cell.color] : null;
              const isTargetColor =
                cellFigurine !== null && (levelCfg.targets[cellFigurine] ?? 0) > 0;

              return (
                <button
                  key={cell ? cell.id : `empty-${r}-${c}`}
                  type="button"
                  className={`m3-cell ${isSelected ? 'selected' : ''} ${isHint ? 'hinted' : ''} ${
                    isClearing ? 'clearing' : ''
                  } ${isInvalid ? 'invalid' : ''} ${cellSwap ? 'swapping' : ''} ${
                    cell?.justCreatedSpecial ? 'special-spawn' : ''
                  }`}
                  style={
                    {
                      ...(cell?.fallDistance && cell.fallDistance > 0
                        ? { '--fall-rows': cell.fallDistance }
                        : {}),
                      ...(cellSwap
                        ? {
                            transform: `translate3d(${cellSwap.dx * 108}%, ${cellSwap.dy * 108}%, 0) scale(1.06)`,
                            zIndex: 8,
                          }
                        : {}),
                    } as React.CSSProperties
                  }
                  onPointerDown={(e) => handleCellPointerDown(e, r, c)}
                  onClick={() => handleCellClick(r, c)}
                >
                  {cell && (
                    <Match3CandyGlyph
                      cell={cell}
                      targetFigurine={isTargetColor ? cellFigurine : null}
                    />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Energy beams for striped / special blasts */}
        {beams.map((b) => (
          <div
            key={b.id}
            className={`clear-beam ${b.axis === 'row' ? 'row-beam' : 'col-beam'}`}
            style={{
              ...(b.axis === 'row'
                ? { top: `calc(${((b.index + 0.5) / MATCH3_SIZE) * 100}% - 12px)` }
                : { left: `calc(${((b.index + 0.5) / MATCH3_SIZE) * 100}% - 12px)` }),
              background: `linear-gradient(${b.axis === 'row' ? '90deg' : '180deg'}, transparent, ${b.hex}, #fff, ${b.hex}, transparent)`,
            }}
          />
        ))}

        {/* Candy burst particles */}
        {particles.map((pt) => (
          <span
            key={pt.id}
            className="particle-shard"
            style={
              {
                left: `${pt.x}%`,
                top: `${pt.y}%`,
                background: pt.color,
                boxShadow: `0 0 10px ${pt.color}`,
                '--dx': `${pt.vx}px`,
                '--dy': `${pt.vy}px`,
                '--rot': `${pt.rot}deg`,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Floating score popups (identical to Levels 1-20) */}
        {popups.map((pop) => (
          <div
            key={pop.id}
            className={`floating-popup ${pop.accent}`}
            style={{ left: `${pop.x}%`, top: `${pop.y}%` }}
          >
            <div>{pop.text}</div>
            {pop.subtext && (
              <div style={{ fontSize: '0.78rem', color: '#FFF', marginTop: 2 }}>{pop.subtext}</div>
            )}
          </div>
        ))}

        {/* Candy Crush-style golden praise banner (DULCE! / DELICIOS! / DIVIN! / FANTASTIC!) */}
        {praise && (
          <div key={praise.id} className={`m3-praise-banner tier-${praise.tier}`}>
            {praise.label}
          </div>
        )}

        {shuffleToast && <div className="celebration-banner">🔀 Amestecare magică!</div>}
      </div>

      {/* Flying figurines arcing from cleared cells up to the HUD counters (exact Levels 21-40 animation) */}
      {flyingFigurines.length > 0 && (
        <div className="flying-figurines-layer" aria-hidden="true">
          {flyingFigurines.map((fly) => (
            <div
              key={fly.id}
              className="flying-figurine"
              style={
                {
                  left: `${fly.startX}px`,
                  top: `${fly.startY}px`,
                  width: 36,
                  height: 36,
                  animationDuration: `${fly.durationMs}ms`,
                  animationDelay: `${fly.delayMs}ms`,
                  '--pop-x': `${fly.popX}px`,
                  '--pop-y': `${fly.popY}px`,
                  '--mid-x': `${fly.midX}px`,
                  '--mid-y': `${fly.midY}px`,
                  '--end-x': `${fly.endX}px`,
                  '--end-y': `${fly.endY}px`,
                  '--tilt': `${fly.tiltDeg}deg`,
                } as React.CSSProperties
              }
            >
              <FigurineIcon id={fly.figurine} />
            </div>
          ))}
        </div>
      )}

      {/* Bottom Legend / Tips */}
      <div
        className="candy-card"
        style={{
          padding: '9px 12px',
          borderRadius: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: '0.74rem',
          color: 'var(--text-muted)',
          fontWeight: 700,
        }}
      >
        <span>Glisează 2 bomboane • 4 = Dungată • 5 = Curcubeu</span>
        <span style={{ color: '#FFE259', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Trophy size={13} aria-hidden="true" /> {bestScore}
        </span>
      </div>

      {/* Victory / Game Over Modal with full-screen Confetti & Flying Stars (Levels 1-20 style) */}
      <CandyModal
        open={endState !== 'none'}
        title={endState === 'victory' ? `🎉 Victorie!` : '😢 Mutări Epuizate'}
        onClose={onExit}
        closeable={false}
        overlay={<VictoryConfetti active={endState === 'victory'} />}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'center' }}>
          {endState === 'victory' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, padding: '6px 0' }}>
                {[1, 2, 3].map((s) => {
                  const isEarned = s <= earnedStars;
                  const isCenter = s === 2;
                  return (
                    <div
                      key={s}
                      className="victory-star-slot"
                      style={{ transform: isCenter ? 'translateY(-8px) scale(1.12)' : undefined }}
                    >
                      <Star
                        size={40}
                        fill="rgba(255,255,255,0.06)"
                        color="rgba(255,255,255,0.28)"
                        aria-hidden="true"
                      />
                      {isEarned && (
                        <>
                          <span
                            className="victory-star-burst"
                            style={{ animationDelay: `${660 + (s - 1) * 340}ms` }}
                            aria-hidden="true"
                          />
                          <span
                            className="victory-star-earned"
                            style={{ animationDelay: `${160 + (s - 1) * 340}ms` }}
                          >
                            <Star size={42} fill="#FFE259" color="#FFF8D6" aria-hidden="true" />
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.35rem',
                  fontWeight: 800,
                  color: '#FFE259',
                  letterSpacing: '0.02em',
                  textShadow: '0 2px 10px rgba(255, 226, 89, 0.45)',
                  marginTop: -4,
                }}
              >
                {earnedStars === 3
                  ? 'Performanță Perfectă!'
                  : earnedStars === 2
                    ? 'Foarte Bine!'
                    : 'Nivel Completat!'}
              </div>
            </>
          )}

          <p style={{ margin: 0, color: 'var(--text-muted)', fontWeight: 700 }}>
            {endState === 'victory'
              ? `Ai colectat toate figurinele Nivelului ${level}! (+${movesLeft * 90} pct bonus mutări)`
              : `Ai colectat ${totalCollectedCount} din ${totalTargetCount} figurine. Mai încearcă o dată!`}
          </p>

          <div
            style={{
              padding: 14,
              borderRadius: 18,
              background: 'rgba(255,255,255,0.08)',
              display: 'flex',
              justifyContent: 'space-around',
            }}
          >
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>SCOR FINAL</div>
              <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#FFE259' }}>{score}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>RECORD</div>
              <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#7DD3FC' }}>{bestScore}</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {endState === 'victory' && (
              <button
                type="button"
                className="candy-btn candy-btn-green"
                style={{ width: '100%', fontSize: '1.06rem' }}
                onClick={() => startLevel(level + 1)}
              >
                <Sparkles size={19} aria-hidden="true" />
                Nivelul Următor (Nivel {level + 1})
              </button>
            )}
            <button
              type="button"
              className="candy-btn candy-btn-pink"
              style={{ width: '100%' }}
              onClick={() => startLevel(level)}
            >
              <RotateCcw size={18} aria-hidden="true" />
              Reîncearcă Nivelul
            </button>
            <button
              type="button"
              className="candy-btn candy-btn-ghost"
              style={{ width: '100%' }}
              onClick={() => {
                soundEngine.playClick();
                onExit();
              }}
            >
              Înapoi la Meniu
            </button>
          </div>
        </div>
      </CandyModal>
    </div>
  );
};
