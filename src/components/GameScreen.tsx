import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Copy,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  AsyncChallengeData,
  CampaignLevel,
  FigurineId,
  FloatingPopup,
  GameMode,
  Grid,
  MultiplayerRoomState,
  Particle,
  Piece,
  PlayerProfile,
  TrapType,
} from '../types/game';
import {
  BOARD_SIZE,
  COLOR_HEX,
  COLOR_LABELS_RO,
  FIGURINE_IDS,
  FigurineSpawnOptions,
  applyTrapToGrid,
  canPieceFitAnywhere,
  canPlacePiece,
  cloneGrid,
  countRemainingObstacles,
  createCampaignGrid,
  createEmptyFigurineCounts,
  createEmptyGrid,
  createSeededRng,
  generatePieceBatch,
  getCampaignRandomBlockCount,
  isGameOver,
  placePieceAndClear,
  rotatePieceCW,
} from '../engine/gameLogic';
import { soundEngine } from '../engine/sound';
import { voiceEngine } from '../engine/voice';
import { loadClassicSave, saveClassicSave } from '../services/storage';
import {
  formatRomanianDate,
  getTodayDateKey,
  getYesterdayDateKey,
  submitLeaderboardEntry,
} from '../services/leaderboard';
import {
  RoomConnection,
  TRAP_INFO_RO,
  publishAsyncChallengeCode,
} from '../services/multiplayer';
import { PiecePreview } from './PiecePreview';
import { CandyModal } from './CandyModal';
import { VictoryConfetti } from './VictoryConfetti';
import { FIGURINE_META, FigurineIcon } from './FigurineIcon';

function buildFigurineSpawnOpts(
  level: CampaignLevel | null | undefined,
  prog: Record<FigurineId, number>
): FigurineSpawnOptions | null {
  if (!level || level.tip_provocare !== 'colectare_figurine' || !level.tinte_figurine) {
    return null;
  }
  const allTargets = FIGURINE_IDS.filter((f) => (level.tinte_figurine?.[f] ?? 0) > 0);
  if (allTargets.length === 0) return null;
  const remaining = allTargets.filter((f) => (prog[f] ?? 0) < (level.tinte_figurine?.[f] ?? 0));
  return {
    activeFigurines: remaining.length > 0 ? remaining : allTargets,
    spawnRate: level.rata_figurine_tava ?? 0.75,
  };
}

interface GameScreenProps {
  mode: GameMode;
  profile: PlayerProfile;
  campaignLevel?: CampaignLevel | null;
  hasNextLevel?: boolean;
  resumeClassic?: boolean;
  asyncChallenge?: AsyncChallengeData | null;
  roomConnection?: RoomConnection | null;
  roomState?: MultiplayerRoomState | null;
  myPlayerId: string;
  onExit: () => void;
  onNextLevel?: () => void;
  onToggleSound: () => void;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
}

interface DragState {
  trayIndex: number;
  piece: Piece;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  isDragging: boolean;
  isTouch: boolean;
}

interface FlyingFigurine {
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
  sizePx: number;
  delayMs: number;
  durationMs: number;
}

const TOUCH_LIFT_OFFSET_Y = 82;
const MOUSE_LIFT_OFFSET_Y = 18;
const DRAG_THRESHOLD_PX = 7;

export const GameScreen: React.FC<GameScreenProps> = ({
  mode,
  profile,
  campaignLevel,
  hasNextLevel = false,
  resumeClassic = false,
  asyncChallenge,
  roomConnection,
  roomState,
  myPlayerId,
  onExit,
  onNextLevel,
  onToggleSound,
  onUpdateProfile,
}) => {
  // Deterministic RNG for async challenge or 1v1 room
  const rngRef = useRef<() => number>(Math.random);

  const todayKey = useMemo(() => getTodayDateKey(), []);

  const initRng = useCallback(() => {
    if (mode === 'daily_challenge') {
      rngRef.current = createSeededRng(`DAILY-${todayKey}-PIECES`);
    } else if (mode === 'async_challenge' && asyncChallenge?.seed) {
      rngRef.current = createSeededRng(asyncChallenge.seed);
    } else if (mode === 'multiplayer_1v1' && roomState?.seed) {
      rngRef.current = createSeededRng(roomState.seed);
    } else {
      rngRef.current = Math.random;
    }
  }, [mode, todayKey, asyncChallenge?.seed, roomState?.seed]);

  const [grid, setGrid] = useState<Grid>(() => {
    if (mode === 'classic' && resumeClassic) {
      const saved = loadClassicSave();
      if (saved) return saved.grid;
    }
    if (mode === 'daily_challenge') {
      return createCampaignGrid([], 8, createSeededRng(`DAILY-${todayKey}-BOARD`));
    }
    if (mode === 'campaign' && campaignLevel) {
      return createCampaignGrid(
        campaignLevel.obstacole_initiale,
        getCampaignRandomBlockCount(campaignLevel.nivel, campaignLevel.blocuri_initiale_random),
        Math.random,
        campaignLevel.celule_initiale ?? []
      );
    }
    return createEmptyGrid();
  });

  const [tray, setTray] = useState<(Piece | null)[]>(() => {
    initRng();
    if (mode === 'classic' && resumeClassic) {
      const saved = loadClassicSave();
      if (saved) return saved.tray;
    }
    return generatePieceBatch(
      rngRef.current,
      campaignLevel?.culoare_tinta ?? null,
      buildFigurineSpawnOpts(campaignLevel, createEmptyFigurineCounts())
    );
  });

  const [score, setScore] = useState<number>(() => {
    if (mode === 'classic' && resumeClassic) {
      return loadClassicSave()?.score ?? 0;
    }
    return 0;
  });
  const [displayScore, setDisplayScore] = useState<number>(score);

  // Smooth rolling score counter animation (like Block Blast)
  useEffect(() => {
    if (displayScore === score) return;
    if (score < displayScore) {
      setDisplayScore(score);
      return;
    }
    let rafId = 0;
    const step = () => {
      setDisplayScore((curr) => {
        if (curr >= score) return score;
        const diff = score - curr;
        const inc = Math.max(1, Math.ceil(diff * 0.18));
        const next = Math.min(score, curr + inc);
        if (next < score) {
          rafId = requestAnimationFrame(step);
        }
        return next;
      });
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [score, displayScore]);

  const [movesMade, setMovesMade] = useState<number>(() => {
    if (mode === 'classic' && resumeClassic) {
      return loadClassicSave()?.moves ?? 0;
    }
    return 0;
  });

  const [comboStreak, setComboStreak] = useState<number>(() => {
    if (mode === 'classic' && resumeClassic) {
      return loadClassicSave()?.comboStreak ?? 0;
    }
    return 0;
  });

  const [linesClearedSession, setLinesClearedSession] = useState(0);
  const [goalProgress, setGoalProgress] = useState(0);
  const [figurineProgress, setFigurineProgress] = useState<Record<FigurineId, number>>(() =>
    createEmptyFigurineCounts()
  );
  const [displayedFigurineProgress, setDisplayedFigurineProgress] = useState<
    Record<FigurineId, number>
  >(() => createEmptyFigurineCounts());
  const [flyingFigurines, setFlyingFigurines] = useState<FlyingFigurine[]>([]);
  const [hudArrivalBurst, setHudArrivalBurst] = useState<Partial<Record<FigurineId, number>>>({});
  const [pendingVictory, setPendingVictory] = useState(false);
  const figurineHudRefs = useRef<Partial<Record<FigurineId, HTMLDivElement | null>>>({});
  const flightTimersRef = useRef<number[]>([]);
  const clearFlightTimers = useCallback(() => {
    for (const id of flightTimersRef.current) {
      window.clearTimeout(id);
    }
    flightTimersRef.current = [];
  }, []);
  useEffect(() => () => clearFlightTimers(), [clearFlightTimers]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(
    mode === 'campaign' && campaignLevel?.limita_secunde ? campaignLevel.limita_secunde : null
  );

  // Visual Juice states
  const [shaking, setShaking] = useState(false);
  const [colorExplosionFx, setColorExplosionFx] = useState(false);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [classicPraise, setClassicPraise] = useState<{
    id: string;
    label: string;
    tier: 'bun' | 'superb' | 'fantastic';
  } | null>(null);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [particles, setParticles] = useState<Array<Particle & { rot: number }>>([]);
  const [clearBeams, setClearBeams] = useState<
    Array<{ id: string; axis: 'row' | 'col'; index: number; hex: string }>
  >([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Modals & status
  const [endState, setEndState] = useState<'none' | 'victory' | 'gameover'>('none');
  const [endReason, setEndReason] = useState<string>('');
  const [showRiddleModal, setShowRiddleModal] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [publishedAsyncCode, setPublishedAsyncCode] = useState<string | null>(null);
  const [activeBooster, setActiveBooster] = useState<'hammer' | 'bomb' | null>(null);
  const [victoryBoosterText, setVictoryBoosterText] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [pausesLeft, setPausesLeft] = useState(2);

  // Multiplayer traps & timed match state
  const [trapCharges, setTrapCharges] = useState(0);
  const [fogActive, setFogActive] = useState(false);
  const processedTrapIdsRef = useRef<Set<string>>(new Set());
  const lastRoundRef = useRef<number>(roomState?.round ?? 1);
  const [mpSecondsLeft, setMpSecondsLeft] = useState<number | null>(
    mode === 'multiplayer_1v1' && roomState?.matchType === 'timed'
      ? roomState.durationSec || 120
      : null
  );
  const mpPressureSpokenRef = useRef(false);
  const [rematchBusy, setRematchBusy] = useState(false);

  // Drag & Drop state
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [boardCellPx, setBoardCellPx] = useState(40);

  // Measure board cell size for crisp drag piece scaling
  useEffect(() => {
    const measure = () => {
      const el = boardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // 8 cells + 7 gaps (4px) + 10px padding
      const size = (rect.width - 10 - 28) / BOARD_SIZE;
      if (size > 16) setBoardCellPx(size);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Re-initialize when campaignLevel changes (e.g. Next Level)
  useEffect(() => {
    if (mode === 'campaign' && campaignLevel) {
      clearFlightTimers();
      initRng();
      const emptyFig = createEmptyFigurineCounts();
      setGrid(
        createCampaignGrid(
          campaignLevel.obstacole_initiale,
          getCampaignRandomBlockCount(campaignLevel.nivel, campaignLevel.blocuri_initiale_random),
          Math.random,
          campaignLevel.celule_initiale ?? []
        )
      );
      setTray(
        generatePieceBatch(
          rngRef.current,
          campaignLevel.culoare_tinta,
          buildFigurineSpawnOpts(campaignLevel, emptyFig)
        )
      );
      setScore(0);
      setMovesMade(0);
      setComboStreak(0);
      setLinesClearedSession(0);
      setGoalProgress(0);
      setFigurineProgress(emptyFig);
      setDisplayedFigurineProgress(emptyFig);
      setFlyingFigurines([]);
      setHudArrivalBurst({});
      setPendingVictory(false);
      setActiveBooster(null);
      setSecondsLeft(campaignLevel.limita_secunde ?? null);
      setIsPaused(false);
      setPausesLeft(2);
      setEndState('none');
      setEndReason('');
    }
  }, [mode, campaignLevel, initRng, clearFlightTimers]);

  // Countdown timer for timed campaign levels (freezes while paused or awaiting victory flights)
  useEffect(() => {
    if (
      mode !== 'campaign' ||
      secondsLeft === null ||
      endState !== 'none' ||
      isPaused ||
      pendingVictory
    ) {
      return;
    }
    if (secondsLeft === 15) {
      voiceEngine.speak('pressure');
    }
    if (secondsLeft <= 0) {
      soundEngine.playGameOver();
      voiceEngine.speak('gameover', { force: true });
      setEndState('gameover');
      setEndReason('Timpul a expirat!');
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, secondsLeft, endState, isPaused]);

  // Auto-save Classic mode mid-game
  useEffect(() => {
    if (mode !== 'classic') return;
    if (endState === 'gameover') {
      saveClassicSave(null);
      return;
    }
    saveClassicSave({
      grid,
      tray,
      score,
      moves: movesMade,
      comboStreak,
    });
  }, [mode, grid, tray, score, movesMade, comboStreak, endState]);

  const opponent = useMemo(() => {
    if (mode !== 'multiplayer_1v1' || !roomState) return null;
    const others = Object.values(roomState.players).filter((p) => p.id !== myPlayerId);
    return others[0] ?? null;
  }, [mode, roomState, myPlayerId]);

  const formatMmSs = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Detect Rematch (roomState.round incremented by either player)
  useEffect(() => {
    if (mode !== 'multiplayer_1v1' || !roomState) return;
    const currentRound = roomState.round ?? 1;
    if (currentRound > lastRoundRef.current) {
      lastRoundRef.current = currentRound;
      processedTrapIdsRef.current.clear();
      mpPressureSpokenRef.current = false;
      rngRef.current = createSeededRng(roomState.seed);
      setGrid(createEmptyGrid());
      setTray(generatePieceBatch(rngRef.current, null));
      setScore(0);
      setMovesMade(0);
      setComboStreak(0);
      setLinesClearedSession(0);
      setTrapCharges(0);
      setFogActive(false);
      setEndState('none');
      setEndReason('');
      setRematchBusy(false);
      if (roomState.matchType === 'timed') {
        setMpSecondsLeft(roomState.durationSec || 120);
      }
      soundEngine.playClick();
    }
  }, [mode, roomState]);

  // Synchronized countdown for 1v1 Contra-Cronometru
  useEffect(() => {
    if (
      mode !== 'multiplayer_1v1' ||
      !roomState ||
      roomState.matchType !== 'timed' ||
      !roomState.startedAt ||
      endState !== 'none'
    ) {
      return;
    }

    const duration = roomState.durationSec || 120;
    const tick = () => {
      const elapsedSec = Math.floor((Date.now() - (roomState.startedAt ?? Date.now())) / 1000);
      const remaining = Math.max(0, duration - elapsedSec);
      setMpSecondsLeft(remaining);

      if (remaining === 15 && !mpPressureSpokenRef.current) {
        mpPressureSpokenRef.current = true;
        voiceEngine.speak('pressure');
      }

      if (remaining <= 0) {
        roomConnection?.finishTimedMatch();
        const oppScore = opponent?.score ?? 0;
        if (score > oppScore) {
          soundEngine.playVictory();
          voiceEngine.speak('victory_1v1', { force: true });
          setEndState('victory');
          setEndReason('Timpul a expirat! Ai câștigat duelul la puncte!');
          onUpdateProfile((prev) => ({
            ...prev,
            multiplayerWins: prev.multiplayerWins + 1,
          }));
        } else if (score === oppScore) {
          soundEngine.playVictory();
          voiceEngine.speak('victory_1v1', { force: true });
          setEndState('victory');
          setEndReason('Timpul a expirat! Egalitate perfectă!');
        } else {
          soundEngine.playGameOver();
          voiceEngine.speak('gameover', { force: true });
          setEndState('gameover');
          setEndReason(`Timpul a expirat! ${opponent?.name ?? 'Adversarul'} a avut un scor mai mare.`);
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [mode, roomState, opponent, score, endState, roomConnection, onUpdateProfile]);

  const spawnPopup = useCallback(
    (text: string, accent: FloatingPopup['accent'], x = 50, y = 45, subtext?: string) => {
      const id = `pop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setPopups((prev) => [...prev.slice(-6), { id, text, subtext, x, y, accent }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 2420);
    },
    []
  );

  const triggerShake = useCallback(() => {
    setShaking(false);
    requestAnimationFrame(() => {
      setShaking(true);
      window.setTimeout(() => setShaking(false), 500);
    });
  }, []);

  const triggerBanner = useCallback((text: string) => {
    setBannerText(text);
    window.setTimeout(() => setBannerText((curr) => (curr === text ? null : curr)), 1620);
  }, []);

  // Process incoming Multiplayer traps
  useEffect(() => {
    if (mode !== 'multiplayer_1v1' || !roomState || endState !== 'none') return;

    // Check if opponent lost
    if (opponent && !opponent.alive && roomState.status === 'finished') {
      soundEngine.playVictory();
      voiceEngine.speak('victory_1v1', { force: true });
      setEndState('victory');
      setEndReason(`${opponent.name} a rămas fără mutări!`);
      onUpdateProfile((prev) => ({
        ...prev,
        multiplayerWins: prev.multiplayerWins + 1,
      }));
      return;
    }

    const incoming = (roomState.traps || []).filter(
      (t) => t.toId === myPlayerId && !processedTrapIdsRef.current.has(t.id)
    );
    if (incoming.length === 0) return;

    for (const trap of incoming) {
      processedTrapIdsRef.current.add(trap.id);
      soundEngine.playTrapReceived();
      voiceEngine.speak('trap_received');
      triggerShake();
      const info = TRAP_INFO_RO[trap.type];
      spawnPopup(`${info.emoji} ${info.name}!`, 'danger', 50, 35, `De la ${trap.fromName}`);

      if (trap.type === 'ceata_dulce') {
        setFogActive(true);
        window.setTimeout(() => setFogActive(false), 5000);
      } else {
        setGrid((prev) => applyTrapToGrid(prev, trap.type));
      }
    }
  }, [mode, roomState, opponent, myPlayerId, endState, onUpdateProfile, spawnPopup, triggerShake]);

  // Reactive Game Over guard: catches board lockouts caused by incoming Multiplayer traps (Ice / Surprise Blocks)
  useEffect(() => {
    if (endState !== 'none' || isPaused || pendingVictory) return;
    if (isGameOver(grid, tray)) {
      soundEngine.playGameOver();
      voiceEngine.speak('gameover', { force: true });
      setEndState('gameover');
      setEndReason(
        mode === 'multiplayer_1v1'
          ? 'Nu mai încape nicio piesă pe tablă!'
          : 'Nu mai încape nicio piesă pe tablă (nici rotită).'
      );
      if (mode === 'multiplayer_1v1' && roomConnection) {
        roomConnection.updateMyProgress(score, linesClearedSession, false);
      }
    }
  }, [grid, tray, endState, isPaused, mode, roomConnection, score, linesClearedSession]);

  // Bot sparring tick when playing against Botul Cofetar
  useEffect(() => {
    if (mode !== 'multiplayer_1v1' || !roomConnection || !opponent || opponent.id !== 'bot_cofetar') {
      return;
    }
    if (endState !== 'none') return;

    const timer = window.setInterval(() => {
      const gained = 60 + Math.floor(Math.random() * 140);
      const lines = Math.random() < 0.4 ? 1 : 0;
      let trapToSend: TrapType | undefined;
      if (Math.random() < 0.16) {
        const pool: TrapType[] = ['gheata', 'blocuri_surpriza', 'ceata_dulce'];
        trapToSend = pool[Math.floor(Math.random() * pool.length)];
      }
      roomConnection.updateBotTick(gained, lines, trapToSend);
    }, 3400);

    return () => window.clearInterval(timer);
  }, [mode, roomConnection, opponent, endState]);

  // Compute hovered grid anchor during drag
  const hoverTarget = useMemo(() => {
    if (!drag || !drag.isDragging || !boardRef.current) return null;
    const rect = boardRef.current.getBoundingClientRect();
    const liftY = drag.isTouch ? TOUCH_LIFT_OFFSET_Y : MOUSE_LIFT_OFFSET_Y;
    const centerX = drag.x;
    const centerY = drag.y - liftY;

    const innerLeft = rect.left + 5;
    const innerTop = rect.top + 5;
    const innerWidth = rect.width - 10;
    const innerHeight = rect.height - 10;
    const stepX = innerWidth / BOARD_SIZE;
    const stepY = innerHeight / BOARD_SIZE;

    const rows = drag.piece.matrix.length;
    const cols = drag.piece.matrix[0].length;

    const pieceTopLeftX = centerX - (cols * stepX) / 2;
    const pieceTopLeftY = centerY - (rows * stepY) / 2;

    const startCol = Math.round((pieceTopLeftX - innerLeft) / stepX);
    const startRow = Math.round((pieceTopLeftY - innerTop) / stepY);

    if (!canPlacePiece(grid, drag.piece.matrix, startRow, startCol)) {
      return null;
    }

    // Also compute which rows/cols WOULD clear if dropped here!
    const previewRows = new Set<number>();
    const previewCols = new Set<number>();
    const placedMap = new Set<string>();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (drag.piece.matrix[r][c]) {
          placedMap.add(`${startRow + r},${startCol + c}`);
        }
      }
    }
    for (let r = 0; r < BOARD_SIZE; r++) {
      let full = true;
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (grid[r][c].color === null && !grid[r][c].obstacle && !placedMap.has(`${r},${c}`)) {
          full = false;
          break;
        }
      }
      if (full) previewRows.add(r);
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
      let full = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (grid[r][c].color === null && !grid[r][c].obstacle && !placedMap.has(`${r},${c}`)) {
          full = false;
          break;
        }
      }
      if (full) previewCols.add(c);
    }

    return { startRow, startCol, placedMap, previewRows, previewCols };
  }, [drag, grid]);

  const spawnParticles = useCallback(
    (cells: Array<{ r: number; c: number; color: keyof typeof COLOR_HEX }>) => {
      const created: Array<Particle & { rot: number }> = [];
      const capped = cells.slice(0, 24);
      for (const cell of capped) {
        const cx = ((cell.c + 0.5) / BOARD_SIZE) * 100;
        const cy = ((cell.r + 0.5) / BOARD_SIZE) * 100;
        const hex = COLOR_HEX[cell.color];
        for (let i = 0; i < 4; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 28 + Math.random() * 56;
          created.push({
            id: `pt_${Date.now()}_${cell.r}_${cell.c}_${i}_${Math.random()}`,
            x: cx,
            y: cy,
            vx: Math.cos(angle) * dist,
            vy: Math.sin(angle) * dist + 18, // subtle gravity arc
            color: hex,
            size: 6 + Math.random() * 6,
            rot: Math.round((Math.random() - 0.5) * 320),
          });
        }
      }
      setParticles((prev) => [...prev.slice(-56), ...created]);
      window.setTimeout(() => {
        const ids = new Set(created.map((p) => p.id));
        setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 1520);
    },
    []
  );

  const commitPlacement = useCallback(
    (trayIndex: number, piece: Piece, startRow: number, startCol: number) => {
      const result = placePieceAndClear(grid, piece, startRow, startCol, comboStreak);
      const nextScore = score + result.pointsEarned;
      const nextMoves = movesMade + 1;
      const nextCombo = result.totalLines > 0 ? comboStreak + 1 : 0;
      const nextLinesSession = linesClearedSession + result.totalLines;

      soundEngine.playPlace(comboStreak);
      setGrid(result.newGrid);
      setScore(nextScore);
      setMovesMade(nextMoves);
      setComboStreak(nextCombo);
      setLinesClearedSession(nextLinesSession);

      // Visual & Audio Juice for line clears
      if (result.totalLines > 0) {
        spawnParticles(result.clearedCellCoords);

        // Luminous color-matched energy beam sweep across every cleared row & column
        const beamNow = Date.now();
        const beamHex = COLOR_HEX[piece.color];
        const newBeams: Array<{ id: string; axis: 'row' | 'col'; index: number; hex: string }> = [
          ...result.clearedRows.map((r) => ({
            id: `br_${beamNow}_${r}`,
            axis: 'row' as const,
            index: r,
            hex: beamHex,
          })),
          ...result.clearedCols.map((c) => ({
            id: `bc_${beamNow}_${c}`,
            axis: 'col' as const,
            index: c,
            hex: beamHex,
          })),
        ];
        setClearBeams((prev) => [...prev, ...newBeams]);
        window.setTimeout(() => {
          const ids = new Set(newBeams.map((b) => b.id));
          setClearBeams((prev) => prev.filter((b) => !ids.has(b.id)));
        }, 1050);

        if (result.obstaclesCleared > 0) {
          soundEngine.playObstacleBreak();
        }

        // Classic & Campaign (including Levels 21-40) 1-second praise flash for 1+ lines cleared
        if ((mode === 'classic' || mode === 'campaign') && result.totalLines >= 1) {
          const praiseId = `prs_${beamNow}`;
          const tier =
            result.totalLines >= 4 ? 'fantastic' : result.totalLines === 3 ? 'superb' : 'bun';
          const label =
            result.totalLines >= 4 ? 'FANTASTIC!' : result.totalLines === 3 ? 'SUPERB!' : 'BUN!';
          setClassicPraise({ id: praiseId, label, tier });
          window.setTimeout(() => {
            setClassicPraise((curr) => (curr?.id === praiseId ? null : curr));
          }, 1050);
        }

        if (result.hadColorExplosion) {
          soundEngine.playColorExplosion();
          voiceEngine.speak('color_explosion');
          triggerShake();
          setColorExplosionFx(true);
          window.setTimeout(() => setColorExplosionFx(false), 960);
          triggerBanner('🌈 Explozie de Culoare! x2');
          spawnPopup(`+${result.pointsEarned}`, 'rainbow', 50, 40, 'Culoare Perfectă! x2');
          setLiveAnnouncement(`Explozie de culoare! Ai câștigat ${result.pointsEarned} puncte.`);
        } else if (result.totalLines >= 2) {
          soundEngine.playLineClear(result.totalLines, comboStreak);
          voiceEngine.speak(
            result.totalLines >= 4 ? 'line4' : result.totalLines === 3 ? 'line3' : 'line2'
          );
          triggerShake();
          spawnPopup(`+${result.pointsEarned}`, 'gold', 50, 42, `${result.totalLines} Linii deodată!`);
          setLiveAnnouncement(`${result.totalLines} linii sparte! +${result.pointsEarned} puncte.`);
        } else {
          soundEngine.playLineClear(1, comboStreak);
          voiceEngine.speak('line1');
          spawnPopup(`+${result.pointsEarned}`, 'gold', 50, 46);
        }

        // Charge Multiplayer 1v1 trap on 2+ lines or Color Explosion
        if (mode === 'multiplayer_1v1' && (result.totalLines >= 2 || result.hadColorExplosion)) {
          setTrapCharges((c) => Math.min(3, c + 1));
          spawnPopup('⚡ Capcană Încărcată!', 'cyan', 50, 26);
        }
      }

      const isChapter2 =
        mode === 'campaign' &&
        Boolean(
          campaignLevel &&
            ((campaignLevel.capitol ?? (campaignLevel.nivel <= 20 ? 1 : 2)) === 2 ||
              campaignLevel.fara_boostere)
        );
      const canEarnBoosters =
        mode === 'classic' || mode === 'daily_challenge' || (mode === 'campaign' && !isChapter2);

      // Compute in-level skill & daily booster rewards
      let deltaHammer = 0;
      let deltaBomb = 0;
      let deltaShuffle = 0;

      if (result.totalLines > 0 && canEarnBoosters) {
        // Check All Clear (Tablă Curată!)
        let anyRemaining = false;
        for (let r = 0; r < BOARD_SIZE && !anyRemaining; r++) {
          for (let c = 0; c < BOARD_SIZE; c++) {
            if (result.newGrid[r][c].color !== null || result.newGrid[r][c].obstacle) {
              anyRemaining = true;
              break;
            }
          }
        }

        if (!anyRemaining) {
          deltaHammer += 1;
          deltaBomb += 1;
          deltaShuffle += 1;
          voiceEngine.speak('all_clear', { force: true });
          spawnPopup('🌟 TABLĂ CURATĂ!', 'rainbow', 50, 22, 'JACKPOT: +1 🔨 +1 💣 +1 🔀');
        } else {
          if (result.hadColorExplosion || result.totalLines >= 3) {
            deltaBomb += 1;
            spawnPopup('💣 +1 Bombă Câștigată!', 'pink', 50, 24);
          }
          if (result.obstaclesCleared >= 2) {
            deltaHammer += 1;
            spawnPopup('🔨 +1 Ciocan Câștigat!', 'gold', 50, 30);
          }
          if (nextCombo > 0 && nextCombo % 3 === 0) {
            deltaShuffle += 1;
            spawnPopup('🔀 +1 Tavă Câștigată!', 'cyan', 50, 20, `Streak ${nextCombo} mutări!`);
          }
        }
      }

      // Update cross-mode profile stats & live leaderboard
      onUpdateProfile((prev) => {
        const nextDailyBest =
          mode === 'daily_challenge'
            ? Math.max(prev.dailyBestScores[todayKey] ?? 0, nextScore)
            : prev.dailyBestScores[todayKey] ?? 0;

        let nextDailyStreak = prev.dailyStreak ?? 0;
        let nextLastDailyDate = prev.lastDailyDate;
        let dailyHammer = 0;
        let dailyShuffle = 0;
        let dailyBomb = 0;

        if (mode === 'daily_challenge' && nextScore >= 1200 && prev.lastDailyDate !== todayKey) {
          nextDailyStreak =
            prev.lastDailyDate === getYesterdayDateKey() ? nextDailyStreak + 1 : 1;
          nextLastDailyDate = todayKey;
          dailyHammer += 1;
          dailyShuffle += 1;
          if (nextDailyStreak > 0 && nextDailyStreak % 3 === 0) {
            dailyBomb += 1;
            spawnPopup('🎁 Pachet + Streak 3!', 'gold', 50, 18, '+1 🔨 +1 🔀 +1 💣');
          } else {
            spawnPopup('🎁 Pachetul Zilei!', 'gold', 50, 18, '+1 🔨 +1 🔀');
          }
        }

        const updated: PlayerProfile = {
          ...prev,
          highScoreClassic:
            mode === 'classic' ? Math.max(prev.highScoreClassic, nextScore) : prev.highScoreClassic,
          asyncBestScore:
            mode === 'async_challenge'
              ? Math.max(prev.asyncBestScore, nextScore)
              : prev.asyncBestScore,
          dailyStreak: nextDailyStreak,
          lastDailyDate: nextLastDailyDate,
          dailyBestScores:
            mode === 'daily_challenge'
              ? { ...prev.dailyBestScores, [todayKey]: nextDailyBest }
              : prev.dailyBestScores,
          boosters: {
            hammer: prev.boosters.hammer + deltaHammer + dailyHammer,
            bomb: prev.boosters.bomb + deltaBomb + dailyBomb,
            shuffle: prev.boosters.shuffle + deltaShuffle + dailyShuffle,
          },
          totalLinesCleared: prev.totalLinesCleared + result.totalLines,
          totalColorExplosions:
            prev.totalColorExplosions + (result.hadColorExplosion ? result.singleColorLines.length : 0),
        };

        if (
          updated.highScoreClassic > prev.highScoreClassic ||
          (mode === 'daily_challenge' && nextDailyBest > (prev.dailyBestScores[todayKey] ?? 0))
        ) {
          submitLeaderboardEntry(updated).catch(() => {});
        }
        return updated;
      });

      // Precompute updated figurine collection progress & launch flying transport to top HUD
      let nextFigurineProgress = figurineProgress;
      let maxArrivalMs = 0;
      if (
        mode === 'campaign' &&
        campaignLevel?.tip_provocare === 'colectare_figurine' &&
        campaignLevel.tinte_figurine
      ) {
        const updated = { ...figurineProgress };
        for (const f of FIGURINE_IDS) {
          const gained = result.figurineCounts[f] ?? 0;
          if (gained > 0) {
            updated[f] = (updated[f] ?? 0) + gained;
          }
        }
        nextFigurineProgress = updated;
        setFigurineProgress(updated);

        const targetGems = result.clearedFigurines.filter(
          (item) => (campaignLevel.tinte_figurine?.[item.figurine] ?? 0) > 0
        );

        if (targetGems.length > 0) {
          const boardRect = boardRef.current?.getBoundingClientRect();
          const immediateCounts = createEmptyFigurineCounts();
          const spawnedFlights: FlyingFigurine[] = [];
          const nowTs = Date.now();
          const durationMs = 580;

          targetGems.forEach((item, idx) => {
            const hudEl = figurineHudRefs.current[item.figurine];
            if (!boardRect || !hudEl) {
              immediateCounts[item.figurine] += 1;
              return;
            }

            const gap = 4;
            const innerLeft = boardRect.left + 5;
            const innerTop = boardRect.top + 5;
            const cellW = (boardRect.width - 10 - 7 * gap) / BOARD_SIZE;
            const cellH = (boardRect.height - 10 - 7 * gap) / BOARD_SIZE;
            const startX = innerLeft + item.c * (cellW + gap) + cellW / 2;
            const startY = innerTop + item.r * (cellH + gap) + cellH / 2;

            const hudRect = hudEl.getBoundingClientRect();
            const endX = hudRect.left + hudRect.width / 2 - startX;
            const endY = hudRect.top + hudRect.height / 2 - startY;

            const delayMs = Math.min(idx * 55, 440);
            const arrivalMs = delayMs + durationMs;
            if (arrivalMs > maxArrivalMs) maxArrivalMs = arrivalMs;

            const flightId = `fly_${nowTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
            spawnedFlights.push({
              id: flightId,
              figurine: item.figurine,
              startX,
              startY,
              popX: endX * 0.08 + (item.c - 3.5) * 7,
              popY: 18 + (item.r - 3.5) * 3,
              midX: endX * 0.56 + (item.c < 4 ? -18 : 18),
              midY: endY * 0.45 - 24,
              endX,
              endY,
              tiltDeg: (item.c - 3.5) * 4,
              sizePx: Math.max(26, Math.round(cellW * 0.88)),
              delayMs,
              durationMs,
            });

            const timerId = window.setTimeout(() => {
              soundEngine.playFigurineCollect(idx);
              setDisplayedFigurineProgress((prev) => ({
                ...prev,
                [item.figurine]: (prev[item.figurine] ?? 0) + 1,
              }));
              setHudArrivalBurst((prev) => ({
                ...prev,
                [item.figurine]: (prev[item.figurine] ?? 0) + 1,
              }));
              setFlyingFigurines((prev) => prev.filter((f) => f.id !== flightId));
            }, arrivalMs);
            flightTimersRef.current.push(timerId);
          });

          const hasImmediate = FIGURINE_IDS.some((f) => immediateCounts[f] > 0);
          if (hasImmediate) {
            setDisplayedFigurineProgress((prev) => {
              const nextDisp = { ...prev };
              for (const f of FIGURINE_IDS) {
                nextDisp[f] = (nextDisp[f] ?? 0) + immediateCounts[f];
              }
              return nextDisp;
            });
          }

          if (spawnedFlights.length > 0) {
            setFlyingFigurines((prev) => [...prev, ...spawnedFlights]);
          }
        }
      }

      // Update tray: spawn 3 new pieces only after all 3 current pieces are placed
      const nextTray = tray.map((p, idx) => (idx === trayIndex ? null : p));
      const allPlaced = nextTray.every((p) => p === null);
      const finalTray = allPlaced
        ? generatePieceBatch(
            rngRef.current,
            campaignLevel?.culoare_tinta ?? null,
            buildFigurineSpawnOpts(campaignLevel, nextFigurineProgress)
          )
        : nextTray;
      setTray(finalTray);

      // Sync 1v1 progress
      const noMovesLeft = isGameOver(result.newGrid, finalTray);
      if (mode === 'multiplayer_1v1' && roomConnection) {
        roomConnection.updateMyProgress(nextScore, nextLinesSession, !noMovesLeft);
      }

      // Check Campaign Victory / Loss
      if (mode === 'campaign' && campaignLevel) {
        let nextProgress = goalProgress;
        let wonLevel = false;

        if (campaignLevel.tip_provocare === 'colectare_figurine' && campaignLevel.tinte_figurine) {
          const targetKeys = FIGURINE_IDS.filter(
            (f) => (campaignLevel.tinte_figurine?.[f] ?? 0) > 0
          );
          nextProgress = targetKeys.reduce(
            (sum, f) =>
              sum + Math.min(nextFigurineProgress[f] ?? 0, campaignLevel.tinte_figurine?.[f] ?? 0),
            0
          );
          wonLevel =
            targetKeys.length > 0 &&
            targetKeys.every(
              (f) => (nextFigurineProgress[f] ?? 0) >= (campaignLevel.tinte_figurine?.[f] ?? 0)
            );
        } else {
          if (campaignLevel.tip_provocare === 'colectare_culoare' && campaignLevel.culoare_tinta) {
            nextProgress += result.colorCounts[campaignLevel.culoare_tinta];
          } else if (campaignLevel.tip_provocare === 'scor_tinta') {
            nextProgress = nextScore;
          } else if (campaignLevel.tip_provocare === 'combo_linii') {
            if (result.totalLines >= 2) nextProgress += 1;
          } else if (campaignLevel.tip_provocare === 'explozie_culoare') {
            if (result.hadColorExplosion) nextProgress += result.singleColorLines.length;
          } else if (campaignLevel.tip_provocare === 'curata_obstacole') {
            const initialObs = campaignLevel.obstacole_initiale.length;
            nextProgress = initialObs - countRemainingObstacles(result.newGrid);
          }
          wonLevel = nextProgress >= campaignLevel.cantitate_tinta;
        }
        setGoalProgress(nextProgress);

        if (wonLevel) {
          const [s1, s2, s3] = campaignLevel.prag_stele;
          const remainingMoves = campaignLevel.limita_mutari
            ? Math.max(0, campaignLevel.limita_mutari - nextMoves)
            : 0;
          const remainingSecs =
            campaignLevel.limita_secunde && secondsLeft !== null ? Math.max(0, secondsLeft) : 0;
          const efficiencyBonus =
            remainingMoves > 0
              ? remainingMoves * 120
              : remainingSecs > 0
                ? remainingSecs * 25
                : 0;
          const finalVictoryScore = nextScore + efficiencyBonus;
          if (efficiencyBonus > 0) {
            setScore(finalVictoryScore);
          }

          const starsEarned =
            finalVictoryScore >= s3 ? 3 : finalVictoryScore >= s2 ? 2 : finalVictoryScore >= s1 ? 1 : 1;
          const prevStars = profile.campaignProgress[campaignLevel.nivel]?.stars ?? 0;

          // Star-tier booster rewards (only in Chapter 1 where boosters are enabled)
          let winHammer = 0;
          let winBomb = 0;
          if (!isChapter2 && starsEarned >= 3 && prevStars < 3) {
            winBomb += 1;
            winHammer += 1;
            setVictoryBoosterText('🎁 Recompensă 3 Stele: +1 💣 Bombă +1 🔨 Ciocan!');
          } else if (!isChapter2 && starsEarned >= 2 && prevStars < 2) {
            winHammer += 1;
            setVictoryBoosterText('🎁 Recompensă 2 Stele: +1 🔨 Ciocan!');
          } else {
            setVictoryBoosterText(null);
          }

          onUpdateProfile((prev) => {
            const existing = prev.campaignProgress[campaignLevel.nivel];
            return {
              ...prev,
              boosters: {
                ...prev.boosters,
                hammer: prev.boosters.hammer + winHammer,
                bomb: prev.boosters.bomb + winBomb,
              },
              campaignProgress: {
                ...prev.campaignProgress,
                [campaignLevel.nivel]: {
                  stars: Math.max(existing?.stars ?? 0, starsEarned),
                  bestScore: Math.max(existing?.bestScore ?? 0, finalVictoryScore),
                  artifactUnlocked: true,
                },
              },
            };
          });

          const bonusNote =
            remainingMoves > 0
              ? ` (+${efficiencyBonus} pct bonus ${remainingMoves} mutări rămase)`
              : remainingSecs > 0
                ? ` (+${efficiencyBonus} pct bonus ${remainingSecs}s rămase)`
                : '';
          const artifactReason = `Ai deblocat artefactul „${campaignLevel.nume_artefact}”!${bonusNote}`;
          const victoryVoice = starsEarned >= 3 ? 'victory_perfect' : 'victory';
          if (maxArrivalMs > 0) {
            setPendingVictory(true);
            const winTimerId = window.setTimeout(() => {
              setPendingVictory(false);
              soundEngine.playVictory();
              voiceEngine.speak(victoryVoice, { force: true });
              setEndState('victory');
              setEndReason(artifactReason);
            }, maxArrivalMs + 220);
            flightTimersRef.current.push(winTimerId);
          } else {
            soundEngine.playVictory();
            voiceEngine.speak(victoryVoice, { force: true });
            setEndState('victory');
            setEndReason(artifactReason);
          }
          return;
        }

        if (campaignLevel.limita_mutari && nextMoves >= campaignLevel.limita_mutari) {
          soundEngine.playGameOver();
          voiceEngine.speak('gameover', { force: true });
          setEndState('gameover');
          setEndReason('Ai rămas fără mutări!');
          return;
        }

        if (
          campaignLevel.limita_mutari &&
          campaignLevel.limita_mutari - nextMoves <= 4 &&
          result.totalLines === 0
        ) {
          voiceEngine.speak('pressure');
        }
      }

      // Standard Game Over check (no remaining piece fits in any rotation)
      if (noMovesLeft) {
        soundEngine.playGameOver();
        voiceEngine.speak('gameover', { force: true });
        setEndState('gameover');
        setEndReason('Nu mai încape nicio piesă pe tablă (nici rotită).');
        return;
      }

      // Supportive encouragement if the board is getting tight (>= 72% occupied)
      if (result.totalLines === 0) {
        let filledCount = 0;
        for (let r = 0; r < BOARD_SIZE; r++) {
          for (let c = 0; c < BOARD_SIZE; c++) {
            if (result.newGrid[r][c].color !== null || result.newGrid[r][c].obstacle) {
              filledCount++;
            }
          }
        }
        if (filledCount >= 46) {
          voiceEngine.speak('pressure');
        }
      }
    },
    [
      grid,
      comboStreak,
      score,
      movesMade,
      linesClearedSession,
      tray,
      mode,
      campaignLevel,
      goalProgress,
      figurineProgress,
      roomConnection,
      onUpdateProfile,
      spawnParticles,
      spawnPopup,
      triggerShake,
      triggerBanner,
    ]
  );

  // Pointer handlers for Tray Slots (Tap to rotate 90° CW, Drag to place)
  const handleTrayPointerDown = (e: React.PointerEvent, index: number) => {
    soundEngine.unlock();
    voiceEngine.unlock();
    if (endState !== 'none' || isPaused || pendingVictory) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const piece = tray[index];
    if (!piece) return;

    e.preventDefault();
    setDrag({
      trayIndex: index,
      piece,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      isDragging: false,
      isTouch: e.pointerType === 'touch' || e.pointerType === 'pen',
    });
  };

  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      setDrag((prev) => {
        if (!prev) return null;
        if (!prev.isDragging && dist >= DRAG_THRESHOLD_PX) {
          soundEngine.playPickup();
          return { ...prev, x: e.clientX, y: e.clientY, isDragging: true };
        }
        return { ...prev, x: e.clientX, y: e.clientY };
      });
    };

    const handleUp = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;

      if (!drag.isDragging) {
        // TAP -> Rotate 90° clockwise
        soundEngine.playRotate();
        setTray((prev) =>
          prev.map((p, idx) => (idx === drag.trayIndex && p ? rotatePieceCW(p) : p))
        );
      } else if (hoverTarget) {
        commitPlacement(drag.trayIndex, drag.piece, hoverTarget.startRow, hoverTarget.startCol);
      } else {
        soundEngine.playInvalid();
      }
      setDrag(null);
    };

    const handleCancel = () => setDrag(null);

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
    };
  }, [drag, hoverTarget, commitPlacement]);

  const handleRestart = () => {
    soundEngine.playClick();
    clearFlightTimers();
    initRng();
    const emptyFig = createEmptyFigurineCounts();
    setGrid(
      mode === 'daily_challenge'
        ? createCampaignGrid([], 8, createSeededRng(`DAILY-${todayKey}-BOARD`))
        : mode === 'campaign' && campaignLevel
          ? createCampaignGrid(
              campaignLevel.obstacole_initiale,
              getCampaignRandomBlockCount(campaignLevel.nivel, campaignLevel.blocuri_initiale_random),
              Math.random,
              campaignLevel.celule_initiale ?? []
            )
          : createEmptyGrid()
    );
    setTray(
      generatePieceBatch(
        rngRef.current,
        campaignLevel?.culoare_tinta ?? null,
        buildFigurineSpawnOpts(campaignLevel, emptyFig)
      )
    );
    setScore(0);
    setMovesMade(0);
    setComboStreak(0);
    setLinesClearedSession(0);
    setGoalProgress(0);
    setFigurineProgress(emptyFig);
    setDisplayedFigurineProgress(emptyFig);
    setFlyingFigurines([]);
    setHudArrivalBurst({});
    setPendingVictory(false);
    setActiveBooster(null);
    setSecondsLeft(mode === 'campaign' && campaignLevel?.limita_secunde ? campaignLevel.limita_secunde : null);
    setIsPaused(false);
    setPausesLeft(2);
    setEndState('none');
    setEndReason('');
    setPublishedAsyncCode(null);
    setTrapCharges(0);
    setFogActive(false);
    if (mode === 'classic') saveClassicSave(null);
  };

  const handleRematch = async () => {
    if (!roomConnection || rematchBusy) return;
    soundEngine.playClick();
    setRematchBusy(true);
    await roomConnection.requestRematch();
  };

  const handleSendTrap = async (trapType: TrapType) => {
    if (!roomConnection || !opponent || trapCharges <= 0) return;
    soundEngine.playTrapSent();
    voiceEngine.speak('trap_sent');
    setTrapCharges((c) => Math.max(0, c - 1));
    await roomConnection.sendTrap(profile.name, opponent.id, trapType);
    const info = TRAP_INFO_RO[trapType];
    triggerBanner(`⚡ Capcană Trimisă!`);
    spawnPopup(`${info.emoji} Trimisă lui ${opponent.name}!`, 'pink', 50, 32);
  };

  const isChapter2Level =
    mode === 'campaign' &&
    Boolean(
      campaignLevel &&
        ((campaignLevel.capitol ?? (campaignLevel.nivel <= 20 ? 1 : 2)) === 2 ||
          campaignLevel.fara_boostere)
    );

  const boostersAllowed =
    mode === 'classic' ||
    mode === 'daily_challenge' ||
    (mode === 'campaign' && !isChapter2Level);

  const handleUseShuffle = () => {
    if (!boostersAllowed || endState !== 'none' || profile.boosters.shuffle <= 0) return;
    soundEngine.playColorExplosion();
    setActiveBooster(null);
    setTray(generatePieceBatch(rngRef.current, campaignLevel?.culoare_tinta ?? null));
    spawnPopup('🔀 Tavă Nouă!', 'cyan', 50, 42);
    onUpdateProfile((prev) => ({
      ...prev,
      boosters: { ...prev.boosters, shuffle: Math.max(0, prev.boosters.shuffle - 1) },
    }));
  };

  const handleBoardCellClickForBooster = (r: number, c: number) => {
    if (!activeBooster || endState !== 'none') return;

    if (activeBooster === 'hammer') {
      const target = grid[r][c];
      if (target.color === null && !target.obstacle) {
        soundEngine.playInvalid();
        return;
      }
      const next = cloneGrid(grid);
      const shardColor = target.color ?? 'albastru';
      next[r][c] = { color: null };
      setGrid(next);
      soundEngine.playObstacleBreak();
      triggerShake();
      spawnParticles([{ r, c, color: shardColor }]);
      spawnPopup('🔨 Spart!', 'gold', ((c + 0.5) / BOARD_SIZE) * 100, ((r + 0.5) / BOARD_SIZE) * 100);
      setActiveBooster(null);
      onUpdateProfile((prev) => ({
        ...prev,
        boosters: { ...prev.boosters, hammer: Math.max(0, prev.boosters.hammer - 1) },
      }));
      return;
    }

    if (activeBooster === 'bomb') {
      const next = cloneGrid(grid);
      const blasted: Array<{ r: number; c: number; color: keyof typeof COLOR_HEX }> = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
            const cell = next[nr][nc];
            if (cell.color !== null || cell.obstacle) {
              blasted.push({ r: nr, c: nc, color: cell.color ?? 'rosu' });
              next[nr][nc] = { color: null };
            }
          }
        }
      }
      if (blasted.length === 0) {
        soundEngine.playInvalid();
        return;
      }
      setGrid(next);
      soundEngine.playObstacleBreak();
      soundEngine.playLineClear(2, 1);
      triggerShake();
      spawnParticles(blasted);
      spawnPopup('💣 BOOM!', 'pink', ((c + 0.5) / BOARD_SIZE) * 100, ((r + 0.5) / BOARD_SIZE) * 100);
      setActiveBooster(null);
      onUpdateProfile((prev) => ({
        ...prev,
        boosters: { ...prev.boosters, bomb: Math.max(0, prev.boosters.bomb - 1) },
      }));
    }
  };

  const handleShareScore = async () => {
    soundEngine.playClick();
    const gameUrl = 'https://scaevola1981.github.io/Puzzle-Tetris/';
    const modeLabel =
      mode === 'campaign' && campaignLevel
        ? `Nivelul ${campaignLevel.nivel} (${campaignLevel.titlu})`
        : mode === 'daily_challenge'
          ? `Provocarea Zilei (${formatRomanianDate(todayKey)})`
          : mode === 'multiplayer_1v1'
            ? 'Duel 1v1 Live'
            : 'Joc Clasic';
    const text = `🍬 Bomboane Bloc — am obținut ${score} puncte (${linesClearedSession} linii sparte) în ${modeLabel}! Poți să mă bați? 🏆\n${gameUrl}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Bomboane Bloc — Scorul Meu!',
          text,
          url: gameUrl,
        });
        return;
      } catch {
        // User cancelled or share failed; fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareFeedback('Mesajul cu scorul tău a fost copiat! Lipește-l pe WhatsApp!');
    } catch {
      setShareFeedback('Copiază și trimite scorul tău prietenilor!');
    }
  };

  // Publish a short 4-digit Async Challenge code automatically when an async round finishes
  useEffect(() => {
    if (mode !== 'async_challenge' || endState === 'none' || !asyncChallenge || publishedAsyncCode) {
      return;
    }
    let cancelled = false;
    publishAsyncChallengeCode({
      seed: asyncChallenge.seed,
      creatorName: profile.name,
      targetScore: score,
      createdAt: Date.now(),
    }).then((code) => {
      if (!cancelled) setPublishedAsyncCode(code);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, endState, asyncChallenge, publishedAsyncCode, profile.name, score]);

  const asyncWhatsAppUrl = useMemo(() => {
    if (!asyncChallenge) return '';
    const codeLine = publishedAsyncCode
      ? `\n🔑 Cod provocare (aceleași piese): ${publishedAsyncCode}`
      : '';
    const message =
      score > asyncChallenge.targetScore
        ? `🏆 Bomboane Bloc — Provocare Asincronă!\n${profile.name}: ${score} puncte (${linesClearedSession} linii sparte) — am depășit scorul lui ${asyncChallenge.creatorName} (${asyncChallenge.targetScore} pct)! 🔥${codeLine}`
        : `🍬 Bomboane Bloc — Provocare Asincronă!\n${profile.name}: ${score} puncte (${linesClearedSession} linii sparte)! Poți să îmi depășești scorul? 🏆${codeLine}`;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }, [asyncChallenge, publishedAsyncCode, score, linesClearedSession, profile.name]);

  const movesLeft =
    mode === 'campaign' && campaignLevel?.limita_mutari
      ? Math.max(0, campaignLevel.limita_mutari - movesMade)
      : null;

  const campaignGoalLabel = useMemo(() => {
    if (!campaignLevel) return '';
    switch (campaignLevel.tip_provocare) {
      case 'colectare_culoare':
        return `Colectează ${campaignLevel.culoare_tinta ? COLOR_LABELS_RO[campaignLevel.culoare_tinta] : ''}`;
      case 'scor_tinta':
        return 'Țintă Scor';
      case 'combo_linii':
        return 'Combo-uri 2+ Linii';
      case 'explozie_culoare':
        return 'Explozii de Culoare x2';
      case 'curata_obstacole':
        return 'Obstacole Distruse';
      case 'colectare_figurine':
        return 'Colectează Figurine';
    }
  }, [campaignLevel]);

  const earnedStars = useMemo(() => {
    if (!campaignLevel) return 0;
    const [s1, s2, s3] = campaignLevel.prag_stele;
    if (score >= s3) return 3;
    if (score >= s2) return 2;
    if (score >= s1) return 1;
    return 1;
  }, [campaignLevel, score]);

  // Play ascending crystalline chime as each earned star lands into its top slot
  useEffect(() => {
    if (endState !== 'victory' || mode !== 'campaign' || earnedStars <= 0) return;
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
  }, [endState, mode, earnedStars]);

  const dragLiftY = drag?.isTouch ? TOUCH_LIFT_OFFSET_Y : MOUSE_LIFT_OFFSET_Y;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', gap: 8 }}>
      <div className="visually-hidden" aria-live="polite">
        {liveAnnouncement}
      </div>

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

        {/* Score Pill (hidden in 1v1 where we show the live VS Scoreboard instead) */}
        {mode === 'multiplayer_1v1' ? (
          <div
            className="candy-card"
            style={{
              flex: 1,
              padding: '8px 14px',
              borderRadius: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: '0.88rem' }}>
              <Swords size={17} color="#FF85B3" aria-hidden="true" />
              <span>
                {roomState?.matchType === 'timed' ? 'Contra-Cronometru' : 'Ultimul Supraviețuitor'}
              </span>
            </div>
            {roomState?.matchType === 'timed' && mpSecondsLeft !== null ? (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.18rem',
                  fontWeight: 700,
                  color: mpSecondsLeft <= 15 ? '#FF6B8A' : '#7DD3FC',
                }}
              >
                <Clock size={15} aria-hidden="true" />
                {formatMmSs(mpSecondsLeft)}
              </div>
            ) : (
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#FFE259',
                }}
              >
                Live 1v1
              </span>
            )}
          </div>
        ) : (
          <div
            className="candy-card"
            style={{
              flex: 1,
              padding: '6px 14px',
              borderRadius: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>SCOR</div>
              <div
                key={score}
                className={`${score > 0 ? 'score-pop' : ''} ${
                  comboStreak >= 2 || (mode === 'classic' && score > 0 && score >= profile.highScoreClassic)
                    ? 'score-rainbow'
                    : ''
                }`}
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.42rem',
                  fontWeight: 700,
                  color: '#FFE259',
                  lineHeight: 1.1,
                  transformOrigin: 'left center',
                }}
              >
                {displayScore}
              </div>
            </div>

            {mode === 'classic' && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>RECORD</div>
                <div style={{ fontSize: '0.98rem', fontWeight: 800, color: '#7DD3FC' }}>
                  {Math.max(profile.highScoreClassic, score)}
                </div>
              </div>
            )}

            {mode === 'daily_challenge' && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>
                  📅 {formatRomanianDate(todayKey)}
                </div>
                <div
                  style={{
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    color: score >= 1200 ? '#4ADE80' : '#FFE259',
                  }}
                >
                  {score >= 1200 ? '✅ Țintă atinsă!' : 'Țintă: 1200 pct'}
                </div>
              </div>
            )}

            {mode === 'campaign' && movesLeft !== null && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>
                  MUTĂRI RĂMASE
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    color: movesLeft <= 4 ? '#FF6B8A' : '#7DD3FC',
                  }}
                >
                  {movesLeft}
                </div>
              </div>
            )}

            {mode === 'campaign' && secondsLeft !== null && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>
                  TIMP RĂMAS
                </div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.2rem',
                    fontWeight: 700,
                    color: secondsLeft <= 15 ? '#FF6B8A' : '#7DD3FC',
                  }}
                >
                  <Clock size={15} aria-hidden="true" />
                  {secondsLeft}s
                </div>
              </div>
            )}

            {mode === 'async_challenge' && asyncChallenge && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800 }}>
                  ȚINTĂ ({asyncChallenge.creatorName})
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: score > asyncChallenge.targetScore ? '#4ADE80' : '#FF85B3',
                  }}
                >
                  {asyncChallenge.targetScore}
                </div>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: 6 }}>
          {mode === 'campaign' && secondsLeft !== null && (
            <button
              type="button"
              className="icon-pill-btn"
              disabled={pausesLeft <= 0 || isPaused || endState !== 'none'}
              onClick={() => {
                if (pausesLeft <= 0 || isPaused) return;
                soundEngine.playClick();
                setDrag(null);
                setPausesLeft((p) => Math.max(0, p - 1));
                setIsPaused(true);
              }}
              aria-label={`Pauză (${pausesLeft} din 2 rămase)`}
              title={`Pauză (${pausesLeft}/2 rămase)`}
              style={{ position: 'relative' }}
            >
              <Pause size={19} aria-hidden="true" />
              <span
                style={{
                  position: 'absolute',
                  bottom: -4,
                  right: -4,
                  minWidth: 18,
                  height: 18,
                  padding: '0 4px',
                  borderRadius: 999,
                  background: pausesLeft > 0 ? '#FFE259' : '#64748B',
                  color: '#210738',
                  fontSize: '0.68rem',
                  fontWeight: 900,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1.5px solid #210738',
                }}
              >
                {pausesLeft}
              </span>
            </button>
          )}
          {mode === 'campaign' && (
            <button
              type="button"
              className="icon-pill-btn"
              onClick={() => {
                soundEngine.playClick();
                setShowRiddleModal(true);
              }}
              aria-label="Vezi ghicitoarea și indiciul"
            >
              <HelpCircle size={20} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="icon-pill-btn"
            onClick={onToggleSound}
            aria-label={profile.soundEnabled ? 'Dezactivează sunetul' : 'Activează sunetul'}
          >
            {profile.soundEnabled ? (
              <Volume2 size={20} aria-hidden="true" />
            ) : (
              <VolumeX size={20} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Campaign Goal Progress Bar OR Figurine Collection HUD */}
      {mode === 'campaign' && campaignLevel && (
        campaignLevel.tip_provocare === 'colectare_figurine' && campaignLevel.tinte_figurine ? (
          <div className="candy-card figurine-hud-bar" aria-label="Obiective figurine">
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
              <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                închide pe culoare
              </span>
            </div>
            {FIGURINE_IDS.filter((f) => (campaignLevel.tinte_figurine?.[f] ?? 0) > 0).map((f) => {
              const target = campaignLevel.tinte_figurine?.[f] ?? 0;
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
        ) : (
          <div
            className="candy-card"
            style={{ padding: '8px 12px', borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 5 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', fontWeight: 800 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {campaignLevel.culoare_tinta && (
                  <span
                    className="color-dot"
                    style={{ background: COLOR_HEX[campaignLevel.culoare_tinta] }}
                  />
                )}
                Nivel {campaignLevel.nivel}: {campaignGoalLabel}
              </span>
              <span style={{ color: '#FFE259' }}>
                {Math.min(goalProgress, campaignLevel.cantitate_tinta)} / {campaignLevel.cantitate_tinta}
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.12)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, (goalProgress / campaignLevel.cantitate_tinta) * 100)}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, #FF6AA3, #FFE259, #4ADE80)',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>
        )
      )}

      {/* Multiplayer 1v1 Real-Time VS Scoreboard + Interactive Traps */}
      {mode === 'multiplayer_1v1' && opponent && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', maxWidth: 392, margin: '0 auto' }}>
          {/* Live "Nume Jucător VS Nume Jucător" Scoreboard */}
          <div
            className="candy-card"
            style={{
              padding: '9px 12px',
              borderRadius: 18,
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              gap: 8,
              borderColor: 'rgba(255, 212, 59, 0.45)',
            }}
          >
            {/* Player 1 (You) */}
            <div style={{ minWidth: 0, textAlign: 'left' }}>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  color: '#FFE259',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {score > opponent.score ? '👑 ' : ''}
                {profile.name}
              </div>
              <div
                key={score}
                className={score > 0 ? 'score-pop' : undefined}
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.22rem',
                  fontWeight: 800,
                  color: '#FFFFFF',
                  lineHeight: 1.1,
                }}
              >
                {displayScore} <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>pct</span>
              </div>
            </div>

            {/* Center VS Badge */}
            <div
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: 'linear-gradient(135deg, #FF4D8D, #9B36F5)',
                border: '1.5px solid rgba(255, 255, 255, 0.5)',
                fontFamily: 'var(--font-display)',
                fontWeight: 900,
                fontSize: '0.88rem',
                letterSpacing: '0.06em',
                color: '#FFE259',
                boxShadow: '0 4px 12px rgba(225, 29, 103, 0.4)',
              }}
            >
              VS
            </div>

            {/* Player 2 (Opponent) */}
            <div style={{ minWidth: 0, textAlign: 'right' }}>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  color: '#FF85B3',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {opponent.score > score ? '👑 ' : ''}
                {opponent.name}
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.22rem',
                  fontWeight: 800,
                  color: '#FFFFFF',
                  lineHeight: 1.1,
                }}
              >
                {opponent.score} <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>pct</span>
              </div>
            </div>
          </div>

          {/* Compact Traps Strip */}
          <div
            className="candy-card"
            style={{
              padding: '6px 12px',
              borderRadius: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 800,
                color: trapCharges > 0 ? '#FFE259' : 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Zap size={15} aria-hidden="true" />
              Capcane: {trapCharges}
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {(['gheata', 'blocuri_surpriza', 'ceata_dulce'] as TrapType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={trapCharges <= 0}
                  onClick={() => handleSendTrap(t)}
                  title={TRAP_INFO_RO[t].name}
                  aria-label={`Trimite ${TRAP_INFO_RO[t].name}`}
                  style={{
                    width: 36,
                    height: 36,
                    minWidth: 36,
                    minHeight: 36,
                    borderRadius: 11,
                    fontSize: '1.05rem',
                    background:
                      trapCharges > 0
                        ? 'linear-gradient(155deg, #FF6AA3, #9B36F5)'
                        : 'rgba(255,255,255,0.08)',
                    border: '1.5px solid rgba(255,255,255,0.22)',
                  }}
                >
                  {TRAP_INFO_RO[t].emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tactical Boosters Bar (Classic, Campaign & Daily) */}
      {boostersAllowed && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            maxWidth: 392,
            width: '100%',
            margin: '0 auto',
          }}
        >
          {activeBooster ? (
            <div
              className="candy-card"
              style={{
                flex: 1,
                padding: '6px 12px',
                borderRadius: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                borderColor: '#FFE259',
                fontSize: '0.8rem',
                fontWeight: 800,
                color: '#FFE259',
              }}
            >
              <span>
                {activeBooster === 'hammer'
                  ? '🔨 Atinge un bloc de pe tablă!'
                  : '💣 Atinge o celulă pentru explozie 3×3!'}
              </span>
              <button
                type="button"
                className="candy-btn candy-btn-ghost"
                style={{ padding: '4px 10px', fontSize: '0.76rem', minHeight: 30, minWidth: 30 }}
                onClick={() => setActiveBooster(null)}
              >
                Anulează
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={profile.boosters.hammer <= 0}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveBooster('hammer');
                }}
                className="candy-card"
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  borderRadius: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  fontSize: '0.8rem',
                  fontWeight: 800,
                }}
                title="Ciocanul Dulce: sparge 1 bloc"
              >
                <span>🔨 Ciocan</span>
                <span style={{ color: '#FFE259' }}>×{profile.boosters.hammer}</span>
              </button>

              <button
                type="button"
                disabled={profile.boosters.bomb <= 0}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveBooster('bomb');
                }}
                className="candy-card"
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  borderRadius: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  fontSize: '0.8rem',
                  fontWeight: 800,
                }}
                title="Bomba de Jeleu: curăță 3×3"
              >
                <span>💣 Bombă</span>
                <span style={{ color: '#FF85B3' }}>×{profile.boosters.bomb}</span>
              </button>

              <button
                type="button"
                disabled={profile.boosters.shuffle <= 0}
                onClick={handleUseShuffle}
                className="candy-card"
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  borderRadius: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  fontSize: '0.8rem',
                  fontWeight: 800,
                }}
                title="Schimbă Tava: 3 piese noi"
              >
                <span>🔀 Tavă</span>
                <span style={{ color: '#7DD3FC' }}>×{profile.boosters.shuffle}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* 8x8 Candy Board */}
      <div
        className={`board-frame ${shaking ? 'shake' : ''} ${colorExplosionFx ? 'color-explosion' : ''}`}
      >
        <div ref={boardRef} className="board-grid" role="grid" aria-label="Tabla de joc 8 pe 8">
          {grid.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isGhost = hoverTarget?.placedMap.has(key) ?? false;
              const isLinePreview =
                (hoverTarget?.previewRows.has(r) || hoverTarget?.previewCols.has(c)) ?? false;
              const isRecentSnap = cell.placedAt && Date.now() - cell.placedAt < 460;
              const isRecentTrap = cell.trappedAt && Date.now() - cell.trappedAt < 600;

              return (
                <div
                  key={key}
                  role="gridcell"
                  onClick={activeBooster ? () => handleBoardCellClickForBooster(r, c) : undefined}
                  className={`board-cell ${isGhost ? 'ghost-valid' : ''} ${
                    isLinePreview ? 'line-preview' : ''
                  }`}
                  style={activeBooster ? { cursor: 'crosshair' } : undefined}
                >
                  {cell.color && (
                    <div
                      className={`candy-block candy-${
                        isLinePreview && drag ? drag.piece.color : cell.color
                      } ${isLinePreview ? 'line-preview-tint' : ''} ${
                        isRecentSnap ? 'block-snap' : ''
                      } ${isRecentTrap ? 'block-trap-in' : ''}`}
                    >
                      {cell.figurine && (
                        <div className="block-figurine-wrap">
                          <FigurineIcon id={cell.figurine} />
                        </div>
                      )}
                    </div>
                  )}
                  {cell.obstacle === 'caramel' && (
                    <div className="candy-obstacle-caramel" aria-label="Obstacol caramel">
                      🔒
                    </div>
                  )}
                  {cell.obstacle === 'gheata' && (
                    <div
                      className={`candy-obstacle-gheata ${isRecentTrap ? 'block-trap-in' : ''}`}
                      aria-label="Bloc de gheață"
                    >
                      ❄️
                    </div>
                  )}
                  {isGhost && drag && (
                    <div className={`candy-block candy-${drag.piece.color} ghost-block`}>
                      {drag.piece.figurine && (
                        <div className="block-figurine-wrap">
                          <FigurineIcon id={drag.piece.figurine} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Sweet Fog Trap Overlay */}
        {fogActive && (
          <div className="fog-overlay">
            <span style={{ fontSize: '2.2rem' }}>☁️</span>
            <span>Ceață Dulce!</span>
          </div>
        )}

        {/* FX Layer: Line Beams, Particles, Popups & Celebratory Banners */}
        <div className="fx-layer">
          {clearBeams.map((beam) =>
            beam.axis === 'row' ? (
              <div
                key={beam.id}
                className="clear-beam-row"
                style={{
                  top: `${((beam.index + 0.08) / BOARD_SIZE) * 100}%`,
                  height: `${(0.84 / BOARD_SIZE) * 100}%`,
                  background: `linear-gradient(90deg, transparent 0%, ${beam.hex}ee 22%, #ffffff 50%, ${beam.hex}ee 78%, transparent 100%)`,
                  boxShadow: `0 0 24px ${beam.hex}, 0 0 42px ${beam.hex}aa`,
                }}
              />
            ) : (
              <div
                key={beam.id}
                className="clear-beam-col"
                style={{
                  left: `${((beam.index + 0.08) / BOARD_SIZE) * 100}%`,
                  width: `${(0.84 / BOARD_SIZE) * 100}%`,
                  background: `linear-gradient(180deg, transparent 0%, ${beam.hex}ee 22%, #ffffff 50%, ${beam.hex}ee 78%, transparent 100%)`,
                  boxShadow: `0 0 24px ${beam.hex}, 0 0 42px ${beam.hex}aa`,
                }}
              />
            )
          )}

          {particles.map((pt) => (
            <div
              key={pt.id}
              className="particle-dot"
              style={
                {
                  left: `${pt.x}%`,
                  top: `${pt.y}%`,
                  width: pt.size,
                  height: pt.size,
                  background: pt.color,
                  boxShadow: `0 0 10px ${pt.color}`,
                  '--dx': `${pt.vx}px`,
                  '--dy': `${pt.vy}px`,
                  '--rot': `${pt.rot}deg`,
                } as React.CSSProperties
              }
            />
          ))}

          {popups.map((pop) => (
            <div
              key={pop.id}
              className={`floating-popup ${pop.accent}`}
              style={{ left: `${pop.x}%`, top: `${pop.y}%` }}
            >
              <div>{pop.text}</div>
              {pop.subtext && (
                <div style={{ fontSize: '0.82rem', color: '#FFF', marginTop: 2 }}>{pop.subtext}</div>
              )}
            </div>
          ))}

          {classicPraise && (
            <div
              key={classicPraise.id}
              className={`classic-praise-flash tier-${classicPraise.tier}`}
            >
              {classicPraise.label}
            </div>
          )}

          {bannerText && !classicPraise && (
            <div className="celebration-banner">{bannerText}</div>
          )}
        </div>
      </div>

      {/* Bottom 3-Piece Tray */}
      <div>
        <div className="tray-container" aria-label="Tava cu piese">
          {tray.map((piece, idx) => {
            const isBeingDragged = drag?.trayIndex === idx && drag.isDragging;
            const playable = piece ? canPieceFitAnywhere(grid, piece) : true;
            const maxDim = piece
              ? Math.max(piece.matrix.length, piece.matrix[0].length)
              : 1;
            const previewCell = maxDim >= 4 ? 17 : maxDim === 3 ? 21 : 25;

            return (
              <div
                key={piece ? piece.id : `empty-${idx}`}
                className={`tray-slot ${isBeingDragged ? 'dragging-source' : ''} ${
                  piece && !playable ? 'unplayable' : ''
                }`}
                onPointerDown={(e) => handleTrayPointerDown(e, idx)}
                role={piece ? 'button' : undefined}
                tabIndex={piece ? 0 : -1}
                aria-label={
                  piece
                    ? `Piesă ${COLOR_LABELS_RO[piece.color]}. Atinge pentru a roti 90 de grade sau trage pe tablă.`
                    : 'Loc gol în tavă'
                }
                onKeyDown={(e) => {
                  if (piece && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    soundEngine.playRotate();
                    setTray((prev) =>
                      prev.map((p, i) => (i === idx && p ? rotatePieceCW(p) : p))
                    );
                  }
                }}
              >
                {piece && (
                  <>
                    <span className="tray-rotate-badge" aria-hidden="true">
                      ↻
                    </span>
                    <div
                      key={`${piece.id}-${piece.rotationCount}`}
                      className={piece.rotationCount > 0 ? 'piece-rotate-pop' : 'tray-spawn-in'}
                      style={{
                        animationDelay: piece.rotationCount === 0 ? `${idx * 66}ms` : '0ms',
                        pointerEvents: 'none',
                      }}
                    >
                      <PiecePreview piece={piece} cellSize={previewCell} gap={2} />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div
          style={{
            textAlign: 'center',
            fontSize: '0.74rem',
            color: 'var(--text-muted)',
            marginTop: 5,
            fontWeight: 700,
          }}
        >
          Atinge o piesă pentru rotire 90° • Trage pe tablă pentru plasare
        </div>
      </div>

      {/* Floating Dragged Piece (lifted above thumb) */}
      {drag && drag.isDragging && (
        <div
          className="drag-overlay-piece"
          style={{
            left: drag.x,
            top: drag.y - dragLiftY,
          }}
        >
          <PiecePreview piece={drag.piece} cellSize={boardCellPx} gap={4} />
        </div>
      )}

      {/* Flying Figurines Transport Layer (cleared line -> top HUD) */}
      {flyingFigurines.length > 0 && (
        <div className="flying-figurines-layer" aria-hidden="true">
          {flyingFigurines.map((fly) => (
            <div
              key={fly.id}
              className="flying-figurine"
              style={
                {
                  left: fly.startX,
                  top: fly.startY,
                  width: fly.sizePx,
                  height: fly.sizePx,
                  animationDelay: `${fly.delayMs}ms`,
                  animationDuration: `${fly.durationMs}ms`,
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

      {/* Timed Campaign Pause Modal */}
      <CandyModal
        open={isPaused}
        title="⏸️ Joc pe Pauză"
        onClose={() => {
          soundEngine.playClick();
          setIsPaused(false);
        }}
        closeable={false}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'center' }}>
          <div
            style={{
              padding: 14,
              borderRadius: 18,
              background: 'rgba(255, 255, 255, 0.08)',
              display: 'flex',
              justifyContent: 'space-around',
            }}
          >
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>TIMP RĂMAS</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#7DD3FC' }}>
                {secondsLeft ?? 0}s
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>PAUZE RĂMASE</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#FFE259' }}>
                {pausesLeft} / 2
              </div>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Cronometrul este oprit. Apasă <strong>Continuă Jocul</strong> când ești gata!
          </p>

          <button
            type="button"
            className="candy-btn candy-btn-green"
            style={{ width: '100%', fontSize: '1.08rem' }}
            onClick={() => {
              soundEngine.playClick();
              setIsPaused(false);
            }}
          >
            <Play size={19} fill="#fff" aria-hidden="true" />
            Continuă Jocul
          </button>

          <button
            type="button"
            className="candy-btn candy-btn-ghost"
            style={{ width: '100%' }}
            onClick={() => {
              soundEngine.playClick();
              setIsPaused(false);
              onExit();
            }}
          >
            Ieși la Hartă
          </button>
        </div>
      </CandyModal>

      {/* Campaign Riddle Quick Modal */}
      <CandyModal
        open={showRiddleModal && Boolean(campaignLevel)}
        title={campaignLevel ? `Ghicitoarea Nivelului ${campaignLevel.nivel}` : ''}
        onClose={() => setShowRiddleModal(false)}
      >
        {campaignLevel && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ margin: 0, fontStyle: 'italic', lineHeight: 1.45 }}>
              „{campaignLevel.ghicitoare}”
            </p>
            <div
              style={{
                padding: 12,
                borderRadius: 14,
                background: 'rgba(74, 222, 128, 0.14)',
                border: '1px solid rgba(74, 222, 128, 0.35)',
                fontSize: '0.9rem',
              }}
            >
              💡 <strong>Indiciu:</strong> {campaignLevel.indiciu}
            </div>
            <button
              type="button"
              className="candy-btn candy-btn-blue"
              onClick={() => setShowRiddleModal(false)}
            >
              Înapoi la Joc
            </button>
          </div>
        )}
      </CandyModal>

      {/* Victory / Game Over Modal */}
      <CandyModal
        open={endState !== 'none'}
        title={
          mode === 'multiplayer_1v1'
            ? '🎉 VICTORIE!'
            : endState === 'victory'
              ? '🎉 Victorie!'
              : '😢 Joc Încheiat'
        }
        onClose={onExit}
        closeable={false}
        overlay={
          <VictoryConfetti
            active={endState === 'victory' || (mode === 'multiplayer_1v1' && endState !== 'none')}
          />
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'center' }}>
          {endState === 'victory' && mode === 'campaign' && (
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
                      {/* Empty target slot */}
                      <Star
                        size={40}
                        fill="rgba(255,255,255,0.06)"
                        color="rgba(255,255,255,0.28)"
                        aria-hidden="true"
                      />
                      {/* Animated star flying up from bottom into place with golden impact burst */}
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
              {campaignLevel && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 14,
                    background: 'rgba(192, 107, 255, 0.22)',
                    border: '1.5px solid rgba(255, 212, 59, 0.5)',
                    fontSize: '0.86rem',
                    fontWeight: 800,
                    color: '#FFE259',
                  }}
                >
                  {isChapter2Level
                    ? `🧩 Piesa #${campaignLevel.nivel - 20} adăugată la Palatul Cristalelor!`
                    : `🧩 Piesa #${campaignLevel.nivel} adăugată la Castelul Bomboanelor!`}
                </div>
              )}
              {victoryBoosterText && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 14,
                    background: 'rgba(74, 222, 128, 0.2)',
                    border: '1.5px solid rgba(74, 222, 128, 0.5)',
                    fontSize: '0.86rem',
                    fontWeight: 800,
                    color: '#D1FAE5',
                  }}
                >
                  {victoryBoosterText}
                </div>
              )}
            </>
          )}

          <p style={{ margin: 0, color: 'var(--text-muted)', fontWeight: 700 }}>{endReason}</p>

          {mode === 'multiplayer_1v1' && opponent ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 18,
                  background: 'linear-gradient(135deg, rgba(255, 226, 89, 0.25), rgba(255, 106, 163, 0.25))',
                  border: '2px solid rgba(255, 226, 89, 0.75)',
                  boxShadow: '0 0 20px rgba(255, 226, 89, 0.25)',
                }}
              >
                <div style={{ fontSize: '0.76rem', color: '#FFE259', fontWeight: 800, letterSpacing: '0.06em' }}>
                  CÂȘTIGĂTORUL DUELULUI
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.55rem',
                    fontWeight: 900,
                    color: '#FFFFFF',
                    marginTop: 2,
                    textShadow: '0 2px 10px rgba(255, 226, 89, 0.5)',
                  }}
                >
                  {endState === 'victory'
                    ? score === opponent.score && roomState?.matchType === 'timed'
                      ? '🤝 Egalitate!'
                      : `🏆 ${profile.name}`
                    : `🏆 ${opponent.name}`}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div
                  style={{
                    padding: 12,
                    borderRadius: 16,
                    background: 'rgba(255, 255, 255, 0.09)',
                    border:
                      endState === 'victory'
                        ? '1.5px solid rgba(255, 212, 59, 0.7)'
                        : '1px solid rgba(255, 255, 255, 0.14)',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: '#FFE259', fontWeight: 800 }}>
                    Tu ({profile.name})
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, marginTop: 4 }}>{score}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {linesClearedSession} linii sparte
                  </div>
                </div>

                <div
                  style={{
                    padding: 12,
                    borderRadius: 16,
                    background: 'rgba(255, 255, 255, 0.09)',
                    border:
                      endState === 'gameover'
                        ? '1.5px solid rgba(255, 106, 163, 0.75)'
                        : '1px solid rgba(255, 255, 255, 0.14)',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: '#FF85B3', fontWeight: 800 }}>
                    {opponent.name}
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, marginTop: 4 }}>
                    {opponent.score}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {opponent.linesCleared} linii sparte
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: 14,
                borderRadius: 18,
                background: 'rgba(255, 255, 255, 0.08)',
                display: 'flex',
                justifyContent: 'space-around',
              }}
            >
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SCOR FINAL</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#FFE259' }}>{score}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>LINII SPARTE</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#7DD3FC' }}>
                  {linesClearedSession}
                </div>
              </div>
            </div>
          )}

          {mode === 'async_challenge' && asyncChallenge && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  padding: 10,
                  borderRadius: 14,
                  background:
                    score > asyncChallenge.targetScore
                      ? 'rgba(74, 222, 128, 0.18)'
                      : 'rgba(255, 106, 163, 0.18)',
                  fontWeight: 800,
                }}
              >
                {score > asyncChallenge.targetScore ? (
                  <span>
                    <Trophy size={16} style={{ verticalAlign: 'middle' }} /> Ai depășit scorul lui{' '}
                    {asyncChallenge.creatorName} ({asyncChallenge.targetScore} pct)!
                  </span>
                ) : (
                  <span>
                    Ținta lui {asyncChallenge.creatorName} era {asyncChallenge.targetScore} pct. Mai
                    încearcă o dată pe aceeași secvență!
                  </span>
                )}
              </div>
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 16,
                  background: 'rgba(255, 212, 59, 0.14)',
                  border: '1.5px solid rgba(255, 212, 59, 0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: '0.72rem', color: '#FFE259', fontWeight: 800 }}>
                    COD PROVOCARE (ACELEAȘI PIESE)
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Prietenul îl introduce la Acceptă Provocarea
                  </div>
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.55rem',
                    fontWeight: 900,
                    letterSpacing: '0.14em',
                    color: '#FFE259',
                  }}
                >
                  {publishedAsyncCode ?? '····'}
                </div>
              </div>
              <a
                href={asyncWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="candy-btn candy-btn-gold"
                style={{ textDecoration: 'none', opacity: publishedAsyncCode ? 1 : 0.7 }}
                onClick={() => soundEngine.playClick()}
              >
                <Share2 size={18} aria-hidden="true" />
                Trimite Scorul pe WhatsApp
              </a>
              {shareFeedback && (
                <div style={{ fontSize: '0.82rem', color: '#FFE259', fontWeight: 700 }}>
                  <Copy size={13} style={{ verticalAlign: 'middle' }} /> {shareFeedback}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {endState === 'victory' && mode === 'campaign' && hasNextLevel && onNextLevel && (
              <button
                type="button"
                className="candy-btn candy-btn-green"
                style={{ width: '100%', fontSize: '1.08rem' }}
                onClick={() => {
                  soundEngine.playClick();
                  onNextLevel();
                }}
              >
                <Sparkles size={19} aria-hidden="true" />
                Nivelul Următor
              </button>
            )}

            {mode === 'multiplayer_1v1' && roomConnection && (
              <button
                type="button"
                className="candy-btn candy-btn-green"
                style={{ width: '100%', fontSize: '1.08rem' }}
                disabled={rematchBusy}
                onClick={handleRematch}
              >
                <RotateCcw size={19} aria-hidden="true" />
                {rematchBusy ? 'Se pornește revanșa...' : 'Revanșă'}
              </button>
            )}

            {mode !== 'multiplayer_1v1' && (
              <button
                type="button"
                className="candy-btn candy-btn-pink"
                style={{ width: '100%', fontSize: '1.05rem' }}
                onClick={handleRestart}
              >
                <RotateCcw size={19} aria-hidden="true" />
                Încearcă din nou
              </button>
            )}

            {mode !== 'async_challenge' && (
              <button
                type="button"
                className="candy-btn candy-btn-blue"
                style={{ width: '100%' }}
                onClick={handleShareScore}
              >
                <Share2 size={18} aria-hidden="true" />
                Distribuie Scorul (WhatsApp)
              </button>
            )}

            {shareFeedback && mode !== 'async_challenge' && (
              <div style={{ fontSize: '0.8rem', color: '#FFE259', fontWeight: 700 }}>
                {shareFeedback}
              </div>
            )}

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
