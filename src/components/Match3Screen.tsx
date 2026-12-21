import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Lightbulb,
  Lock,
  Move,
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
  MATCH3_LEVELS,
  Match3LevelDef,
  Match3LevelProgress,
  loadMatch3Progress,
  saveMatch3Progress,
} from '../engine/match3Levels';
import {
  MATCH3_SIZE,
  Match3Board,
  Match3Cell,
  Match3MatchResult,
  Match3Pos,
  applyClearAndGravity,
  areAdjacent,
  canSwapCell,
  createInitialMatch3Board,
  findHintMove,
  findMatches,
  resolveSpecialSwap,
  shuffleMatch3Board,
  swapCells,
} from '../engine/match3Logic';
import { soundEngine } from '../engine/sound';
import { voiceEngine } from '../engine/voice';
import { submitLeaderboardEntry } from '../services/leaderboard';
import { CandyModal } from './CandyModal';
import { VictoryConfetti } from './VictoryConfetti';
import { FIGURINE_META, FigurineIcon } from './FigurineIcon';

const COLOR_TO_FIGURINE: Record<CandyColor, FigurineId> = {
  albastru: 'diamant',
  galben: 'stea',
  rosu: 'rubin',
  verde: 'smarald',
  mov: 'ametist',
};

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

/** Distinct Candy Crush-style glossy piece glyph + Ice/Caramel obstacles + target figurine badge */
const Match3CandyGlyph: React.FC<{ cell: Match3Cell; targetFigurine?: FigurineId | null }> = ({
  cell,
  targetFigurine,
}) => {
  if (cell.obstacle === 'caramel') {
    return (
      <div className="m3-caramel-block" aria-label="Obstacol Caramel">
        <span>🍯</span>
      </div>
    );
  }

  if (cell.special === 'color_bomb') {
    return (
      <div className="m3-color-bomb" aria-label="Bomboană Curcubeu">
        <span className="m3-cb-dot d1" />
        <span className="m3-cb-dot d2" />
        <span className="m3-cb-dot d3" />
        <span className="m3-cb-dot d4" />
        <span className="m3-cb-dot d5" />
        <span className="m3-cb-dot d6" />
        {cell.obstacle === 'ice' && <span className="m3-ice-overlay" aria-hidden="true">❄️</span>}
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
      {cell.obstacle === 'ice' && (
        <span
          className="m3-ice-overlay"
          style={{ transform: cell.color === 'galben' ? 'rotate(45deg)' : undefined }}
          aria-label="Înghețat"
        >
          ❄️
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
  const isDevLocalhost = import.meta.env.DEV;
  const [view, setView] = useState<'map' | 'play'>('map');
  const [progress, setProgress] = useState<Record<number, Match3LevelProgress>>(() =>
    loadMatch3Progress()
  );
  const [activeLevel, setActiveLevel] = useState<Match3LevelDef>(MATCH3_LEVELS[0]);

  const activeTargetFigurines = useMemo(
    () => FIGURINE_IDS.filter((f) => (activeLevel.targets[f] ?? 0) > 0),
    [activeLevel]
  );

  const [board, setBoard] = useState<Match3Board>(() =>
    createInitialMatch3Board(MATCH3_LEVELS[0].obstacles)
  );
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState<number>(MATCH3_LEVELS[0].movesLimit ?? 20);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(MATCH3_LEVELS[0].secondsLimit);
  const [selected, setSelected] = useState<Match3Pos | null>(null);
  const [hintPair, setHintPair] = useState<[Match3Pos, Match3Pos] | null>(null);
  const [busy, setBusy] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(new Set());
  const [invalidPair, setInvalidPair] = useState<Set<string>>(new Set());
  const [swapAnim, setSwapAnim] = useState<
    Record<string, { dx: number; dy: number; reject?: boolean }>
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
  const [endNote, setEndNote] = useState('');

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
  const secondsLeftRef = useRef<number | null>(secondsLeft);
  const mountedRef = useRef(true);

  useEffect(() => {
    secondsLeftRef.current = secondsLeft;
  }, [secondsLeft]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const isLevelUnlocked = useCallback(
    (lvlId: number): boolean => {
      if (isDevLocalhost) return true;
      if (lvlId === 1) return true;
      return (progress[lvlId]?.stars ?? 0) > 0 || (progress[lvlId - 1]?.stars ?? 0) > 0;
    },
    [isDevLocalhost, progress]
  );

  const startLevel = useCallback((lvl: Match3LevelDef) => {
    soundEngine.playClick();
    const emptyCounts = createEmptyFigurineCounts();
    figurineProgressRef.current = { ...emptyCounts };
    setActiveLevel(lvl);
    setBoard(createInitialMatch3Board(lvl.obstacles));
    setScore(0);
    setMovesLeft(lvl.movesLimit ?? 99);
    setSecondsLeft(lvl.secondsLimit);
    secondsLeftRef.current = lvl.secondsLimit;
    setFigurineProgress(emptyCounts);
    setDisplayedFigurineProgress(emptyCounts);
    setHudArrivalBurst(emptyCounts);
    setFlyingFigurines([]);
    setSelected(null);
    setHintPair(null);
    setClearingKeys(new Set());
    setSwapAnim({});
    setInvalidPair(new Set());
    setEndState('none');
    setEndNote('');
    setBusy(false);
    setView('play');
  }, []);

  // Countdown timer for timed Candy Swap levels
  useEffect(() => {
    if (view !== 'play' || endState !== 'none' || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      soundEngine.playGameOver();
      voiceEngine.speak('gameover', { force: true });
      setEndState('gameover');
      setEndNote('Timpul a expirat!');
      return;
    }
    if (secondsLeft === 15) {
      voiceEngine.speak('pressure');
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [view, endState, secondsLeft]);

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
        const tiltDeg = arcSign * 16;
        const durationMs = 1150;
        const delayMs = Math.min(idx * 95, 460);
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
        const clearedSet = new Set([
          ...match.cleared.map((p) => `${p.r},${p.c}`),
          ...match.shatteredCaramel.map((p) => `${p.r},${p.c}`),
        ]);
        setClearingKeys(clearedSet);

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
        let obstaclesBroken = match.shatteredCaramel.length;

        for (const p of match.cleared) {
          const cell = currentBoard[p.r][p.c];
          if (!cell) continue;
          if (cell.obstacle === 'ice') obstaclesBroken += 1;
          burstCoords.push({ r: p.r, c: p.c, color: cell.color });
          if (cell.obstacle !== 'caramel') {
            const fig = COLOR_TO_FIGURINE[cell.color];
            const targetNeeded = activeLevel.targets[fig] ?? 0;
            if (targetNeeded > 0 && figurineProgressRef.current[fig] < targetNeeded) {
              figurineProgressRef.current = {
                ...figurineProgressRef.current,
                [fig]: figurineProgressRef.current[fig] + 1,
              };
              collectedFigurines.push({ r: p.r, c: p.c, figurine: fig });
            }
          }
        }

        for (const cp of match.shatteredCaramel) {
          burstCoords.push({ r: cp.r, c: cp.c, color: 'galben' });
        }

        spawnBurst(burstCoords);
        if (obstaclesBroken > 0) {
          soundEngine.playObstacleBreak();
        }

        if (collectedFigurines.length > 0) {
          anyFlewThisTurn = true;
          setFigurineProgress({ ...figurineProgressRef.current });
          launchFlyingFigurines(collectedFigurines);
        }

        soundEngine.playLineClear(Math.min(4, cascade), cascade);

        const gained =
          match.cleared.length * 40 * cascade +
          obstaclesBroken * 55 +
          (match.hadBigSpecial ? 220 : 0);
        runningScore += gained;
        setScore(runningScore);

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

      const allTargetsDone = activeTargetFigurines.every(
        (f) => (figurineProgressRef.current[f] ?? 0) >= (activeLevel.targets[f] ?? 0)
      );

      if (allTargetsDone) {
        if (anyFlewThisTurn) {
          await sleep(1050);
        }
        if (!mountedRef.current) return;

        const effBonus = activeLevel.movesLimit
          ? Math.max(0, remainingMoves) * 110
          : Math.max(0, secondsLeftRef.current ?? 0) * 25;
        const finalScore = runningScore + effBonus;
        setScore(finalScore);

        const [, s2, s3] = activeLevel.starThresholds;
        const stars = finalScore >= s3 ? 3 : finalScore >= s2 ? 2 : 1;

        setProgress((prev) => {
          const existing = prev[activeLevel.id];
          const updated = {
            ...prev,
            [activeLevel.id]: {
              stars: Math.max(existing?.stars ?? 0, stars),
              bestScore: Math.max(existing?.bestScore ?? 0, finalScore),
            },
          };
          saveMatch3Progress(updated);
          submitLeaderboardEntry(profile).catch(() => {});
          return updated;
        });

        setEndNote(
          activeLevel.movesLimit
            ? `Ai colectat toate figurinele! (+${effBonus} pct bonus ${remainingMoves} mutări rămase)`
            : `Ai colectat toate figurinele! (+${effBonus} pct bonus ${secondsLeftRef.current ?? 0}s rămase)`
        );
        soundEngine.playVictory();
        voiceEngine.speak(stars >= 3 ? 'victory_perfect' : 'victory', { force: true });
        setEndState('victory');
        setBusy(false);
        return;
      }

      if (activeLevel.movesLimit !== null && remainingMoves <= 0) {
        soundEngine.playGameOver();
        voiceEngine.speak('gameover', { force: true });
        setEndNote('Ai rămas fără mutări! Mai încearcă o dată.');
        setEndState('gameover');
        setBusy(false);
        return;
      }

      if (activeLevel.movesLimit !== null && remainingMoves === 3) {
        voiceEngine.speak('pressure');
      }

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
      activeLevel,
      activeTargetFigurines,
      launchFlyingFigurines,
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
      if (!canSwapCell(board[a.r][a.c]) || !canSwapCell(board[b.r][b.c])) {
        soundEngine.playInvalid();
        setInvalidPair(new Set([`${a.r},${a.c}`, `${b.r},${b.c}`]));
        window.setTimeout(() => {
          if (mountedRef.current) setInvalidPair(new Set());
        }, 220);
        return;
      }

      setSelected(null);
      setHintPair(null);
      setBusy(true);
      soundEngine.playPlace();

      const dx = b.c - a.c;
      const dy = b.r - a.r;
      const specialMatch = resolveSpecialSwap(board, a, b);
      const swapped = swapCells(board, a, b);
      const match = specialMatch ?? findMatches(swapped, [a, b]);

      if (!match) {
        // Invalid swap: visibly glide toward each other then bounce smoothly back!
        soundEngine.playInvalid();
        setSwapAnim({
          [`${a.r},${a.c}`]: { dx, dy, reject: true },
          [`${b.r},${b.c}`]: { dx: -dx, dy: -dy, reject: true },
        });
        await sleep(390);
        if (mountedRef.current) {
          setSwapAnim({});
          setBusy(false);
        }
        return;
      }

      // Valid swap: visibly glide both candies smoothly into each other's slot (260ms)
      setSwapAnim({
        [`${a.r},${a.c}`]: { dx, dy },
        [`${b.r},${b.c}`]: { dx: -dx, dy: -dy },
      });
      await sleep(265);
      if (!mountedRef.current) return;

      setSwapAnim({});
      setBoard(swapped);
      const nextMoves = activeLevel.movesLimit !== null ? movesLeft - 1 : movesLeft;
      if (activeLevel.movesLimit !== null) setMovesLeft(nextMoves);
      await sleep(75);
      await runCascade(swapped, match, nextMoves, score);
    },
    [activeLevel.movesLimit, board, busy, endState, movesLeft, runCascade, score]
  );

  const handleCellPointerDown = (e: React.PointerEvent, r: number, c: number) => {
    if (busy || endState !== 'none') return;
    if (!canSwapCell(board[r][c])) return;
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

    if (target.r >= 0 && target.r < MATCH3_SIZE && target.c >= 0 && target.c < MATCH3_SIZE) {
      attemptSwap(pos, target);
    }
  };

  const handleCellClick = (r: number, c: number) => {
    if (busy || endState !== 'none') return;
    if (!canSwapCell(board[r][c])) {
      soundEngine.playInvalid();
      return;
    }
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

  const earnedStars = useMemo(() => {
    const [, s2, s3] = activeLevel.starThresholds;
    return score >= s3 ? 3 : score >= s2 ? 2 : 1;
  }, [activeLevel.starThresholds, score]);

  // Play ascending crystalline chime as each earned star lands into its top slot
  useEffect(() => {
    if (view !== 'play' || endState !== 'victory' || earnedStars <= 0) return;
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
  }, [view, endState, earnedStars]);

  const totalStarsAll = Object.values(progress).reduce((s, p) => s + p.stars, 0);
  const nextPlayableId =
    MATCH3_LEVELS.find((l) => isLevelUnlocked(l.id) && (progress[l.id]?.stars ?? 0) === 0)?.id ?? 20;
  const nextLevelDef = MATCH3_LEVELS.find((l) => l.id === activeLevel.id + 1) ?? null;

  /* =========================================================
     VIEW 1: 20-LEVEL CANDY SWAP MAP
     ========================================================= */
  if (view === 'map') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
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

          <div style={{ textAlign: 'center', flex: 1 }}>
            <h1 style={{ fontSize: '1.38rem' }}>🍬 Candy Swap</h1>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {isDevLocalhost
                ? '🧪 Mod Test Local — toate 20 nivele deschise'
                : '20 de nivele provocatoare • Gheață & Caramel'}
            </div>
          </div>

          <div
            className="candy-card"
            style={{
              padding: '6px 11px',
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontWeight: 900,
              fontSize: '0.88rem',
              color: '#FFE259',
            }}
          >
            <Star size={16} fill="#FFE259" aria-hidden="true" />
            {totalStarsAll}/60
          </div>
        </header>

        {/* Legend Card */}
        <div
          className="candy-card"
          style={{
            padding: '10px 12px',
            borderRadius: 16,
            fontSize: '0.78rem',
            color: 'var(--text-muted)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            justifyContent: 'space-between',
          }}
        >
          <span>❄️ <strong style={{ color: '#fff' }}>Gheață:</strong> sparge-o într-o linie de 3+</span>
          <span>🍯 <strong style={{ color: '#fff' }}>Caramel:</strong> sparge bomboane lângă el</span>
        </div>

        {/* 20 Levels Scrollable List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, paddingBottom: 18 }}>
          {MATCH3_LEVELS.map((lvl) => {
            const unlocked = isLevelUnlocked(lvl.id);
            const prog = progress[lvl.id];
            const stars = prog?.stars ?? 0;
            const isNext = unlocked && lvl.id === nextPlayableId;
            const iceCount = lvl.obstacles.filter((o) => o.type === 'ice').length;
            const caramelCount = lvl.obstacles.filter((o) => o.type === 'caramel').length;
            const targets = FIGURINE_IDS.filter((f) => (lvl.targets[f] ?? 0) > 0);

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => startLevel(lvl)}
                className="candy-card"
                style={{
                  width: '100%',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  opacity: unlocked ? 1 : 0.52,
                  borderColor: isNext ? 'rgba(255, 212, 59, 0.7)' : 'rgba(255, 255, 255, 0.16)',
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    background: unlocked
                      ? 'linear-gradient(155deg, #FFB84D 0%, #F97316 100%)'
                      : 'rgba(255, 255, 255, 0.1)',
                    boxShadow: unlocked ? '0 4px 12px rgba(249, 115, 22, 0.4)' : 'none',
                  }}
                >
                  {unlocked ? lvl.id : <Lock size={19} aria-hidden="true" />}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.96rem', marginBottom: 4 }}>
                    {lvl.title}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 7,
                      fontSize: '0.74rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {targets.map((f) => (
                      <span
                        key={f}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          padding: '2px 6px',
                          borderRadius: 999,
                          background: 'rgba(255,255,255,0.09)',
                          color: '#fff',
                          fontWeight: 800,
                        }}
                      >
                        <span style={{ width: 14, height: 14, display: 'inline-flex' }}>
                          <FigurineIcon id={f} />
                        </span>
                        {lvl.targets[f]}
                      </span>
                    ))}

                    {lvl.movesLimit ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Move size={12} aria-hidden="true" /> {lvl.movesLimit}m
                      </span>
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#7DD3FC' }}>
                        <Clock size={12} aria-hidden="true" /> {lvl.secondsLimit}s
                      </span>
                    )}

                    {iceCount > 0 && <span>❄️{iceCount}</span>}
                    {caramelCount > 0 && <span>🍯{caramelCount}</span>}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        size={15}
                        fill={s <= stars ? '#FFE259' : 'transparent'}
                        color={s <= stars ? '#FFE259' : 'rgba(255,255,255,0.28)'}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  {prog?.bestScore ? (
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                      {prog.bestScore} pct
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* =========================================================
     VIEW 2: ACTIVE CANDY SWAP GAMEPLAY
     ========================================================= */
  const totalTargetCount = activeTargetFigurines.reduce(
    (s, f) => s + (activeLevel.targets[f] ?? 0),
    0
  );
  const totalCollectedCount = activeTargetFigurines.reduce(
    (s, f) => s + Math.min(activeLevel.targets[f] ?? 0, figurineProgress[f] ?? 0),
    0
  );
  const progressPct =
    totalTargetCount > 0 ? Math.min(100, Math.round((totalCollectedCount / totalTargetCount) * 100)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, justifyContent: 'space-between' }}>
      {/* Top HUD */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <button
          type="button"
          className="icon-pill-btn"
          onClick={() => {
            soundEngine.playClick();
            setView('map');
          }}
          aria-label="Înapoi la harta Candy Swap"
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
              NIVEL {activeLevel.id}/20 • SCOR
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', color: '#FFE259', lineHeight: 1.05 }}>
              {score}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>
              {activeLevel.movesLimit !== null ? 'MUTĂRI' : 'TIMP'}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.3rem',
                color:
                  activeLevel.movesLimit !== null
                    ? movesLeft <= 4
                      ? '#FF6AA3'
                      : '#7DD3FC'
                    : (secondsLeft ?? 99) <= 15
                      ? '#FF6AA3'
                      : '#7DD3FC',
                lineHeight: 1.05,
              }}
            >
              {activeLevel.movesLimit !== null ? movesLeft : `${secondsLeft ?? 0}s`}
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

      {/* Figurine Collection HUD */}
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
              {activeLevel.title}
            </span>
          </div>

          {activeTargetFigurines.map((f) => {
            const target = activeLevel.targets[f] ?? 0;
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
              const cellFigurine = cell && cell.obstacle !== 'caramel' ? COLOR_TO_FIGURINE[cell.color] : null;
              const isTargetColor =
                cellFigurine !== null && (activeLevel.targets[cellFigurine] ?? 0) > 0;

              return (
                <button
                  key={cell ? cell.id : `empty-${r}-${c}`}
                  type="button"
                  className={`m3-cell ${isSelected ? 'selected' : ''} ${isHint ? 'hinted' : ''} ${
                    isClearing ? 'clearing' : ''
                  } ${isInvalid ? 'invalid' : ''} ${
                    cellSwap ? (cellSwap.reject ? 'swap-reject' : 'swapping') : ''
                  } ${!cellSwap && cell?.fallDistance && cell.fallDistance > 0 ? 'falling' : ''} ${
                    cell?.justCreatedSpecial ? 'special-spawn' : ''
                  }`}
                  style={
                    {
                      ...(cell?.fallDistance && cell.fallDistance > 0
                        ? { '--fall-rows': cell.fallDistance }
                        : {}),
                      ...(cellSwap
                        ? {
                            '--swap-x': `${cellSwap.dx * 108}%`,
                            '--swap-y': `${cellSwap.dy * 108}%`,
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

        {/* Energy beams */}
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

        {/* Floating score popups */}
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

        {/* Candy Crush-style golden praise banner */}
        {praise && (
          <div key={praise.id} className={`m3-praise-banner tier-${praise.tier}`}>
            {praise.label}
          </div>
        )}

        {shuffleToast && <div className="celebration-banner">🔀 Amestecare magică!</div>}
      </div>

      {/* Flying figurines arcing up to HUD counters */}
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

      {/* Bottom Legend */}
      <div
        className="candy-card"
        style={{
          padding: '8px 12px',
          borderRadius: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: '0.73rem',
          color: 'var(--text-muted)',
          fontWeight: 700,
        }}
      >
        <span>4 = Dungată • L/T = Bombă • 5 = Curcubeu</span>
        <span style={{ color: '#FFE259', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Trophy size={13} aria-hidden="true" /> {progress[activeLevel.id]?.bestScore ?? score}
        </span>
      </div>

      {/* Victory / Game Over Modal */}
      <CandyModal
        open={endState !== 'none'}
        title={endState === 'victory' ? `🎉 Victorie!` : '😢 Nivel Neterminat'}
        onClose={() => setView('map')}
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

          <p style={{ margin: 0, color: 'var(--text-muted)', fontWeight: 700 }}>{endNote}</p>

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
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>RECORD NIVEL</div>
              <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#7DD3FC' }}>
                {Math.max(score, progress[activeLevel.id]?.bestScore ?? 0)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {endState === 'victory' && nextLevelDef && (
              <button
                type="button"
                className="candy-btn candy-btn-green"
                style={{ width: '100%', fontSize: '1.06rem' }}
                onClick={() => startLevel(nextLevelDef)}
              >
                <Sparkles size={19} aria-hidden="true" />
                Nivelul Următor (Nivel {nextLevelDef.id})
              </button>
            )}
            <button
              type="button"
              className="candy-btn candy-btn-pink"
              style={{ width: '100%' }}
              onClick={() => startLevel(activeLevel)}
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
                setView('map');
              }}
            >
              Harta celor 20 Nivele
            </button>
          </div>
        </div>
      </CandyModal>
    </div>
  );
};
