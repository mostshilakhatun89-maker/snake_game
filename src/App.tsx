import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Play, RotateCcw, Trophy, Volume2, VolumeX} from 'lucide-react';
import {LeaderboardPanel} from './components/LeaderboardPanel';
import {RetroDpad} from './components/RetroDpad';
import {SnakeCanvas} from './components/SnakeCanvas';
import {
  type BonusFood,
  type Direction,
  type GameMode,
  type GameState,
  type GridSize,
  GRID_OPTIONS,
  type LeaderboardEntry,
  MODE_CONFIGS,
  type Particle,
  type Point,
  SCREEN_PALETTES,
  type ScreenTheme,
} from './types/game';
import {
  fetchLeaderboard,
  getSavedBestScore,
  getSavedCallsign,
  getSavedGridSize,
  getSavedMode,
  getSavedMuted,
  getSavedTheme,
  saveBestScore,
  saveCallsign,
  saveGridSize,
  saveMode,
  saveMuted,
  saveTheme,
  submitLeaderboardScore,
} from './utils/leaderboardApi';
import {retroAudio, triggerHaptic} from './utils/retroAudio';

function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

function createInitialSnake(gridSize: GridSize): Point[] {
  const cy = Math.floor(gridSize / 2);
  const cx = Math.floor(gridSize / 2);
  return [
    {x: cx, y: cy},
    {x: cx - 1, y: cy},
    {x: cx - 2, y: cy},
  ];
}

function getFreeCell(gridSize: GridSize, occupied: Point[]): Point {
  const occupiedSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const freeCells: Point[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (!occupiedSet.has(`${x},${y}`)) {
        freeCells.push({x, y});
      }
    }
  }
  if (freeCells.length === 0) {
    return {x: 0, y: 0};
  }
  return freeCells[Math.floor(Math.random() * freeCells.length)];
}

export default function App() {
  // Preferences & persistent local state
  const [mode, setMode] = useState<GameMode>(() => getSavedMode());
  const [gridSize, setGridSize] = useState<GridSize>(() => getSavedGridSize());
  const [theme, setTheme] = useState<ScreenTheme>(() => getSavedTheme());
  const [muted, setMuted] = useState<boolean>(() => {
    const initial = getSavedMuted();
    retroAudio.setMuted(initial);
    return initial;
  });
  const [bestScore, setBestScore] = useState<number>(() => getSavedBestScore());
  const [callsign, setCallsign] = useState<string>(() => getSavedCallsign());

  // Mobile tab view ('play' | 'leaderboard')
  const [mobileView, setMobileView] = useState<'play' | 'leaderboard'>('play');

  // Core game state
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [snake, setSnake] = useState<Point[]>(() => createInitialSnake(getSavedGridSize()));
  const [direction, setDirection] = useState<Direction>('RIGHT');
  const [food, setFood] = useState<Point>(() =>
    getFreeCell(getSavedGridSize(), createInitialSnake(getSavedGridSize()))
  );
  const [bonusFood, setBonusFood] = useState<BonusFood | null>(null);
  const [bonusProgress, setBonusProgress] = useState<number>(0);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [score, setScore] = useState<number>(0);
  const [applesEaten, setApplesEaten] = useState<number>(0);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [isShaking, setIsShaking] = useState<boolean>(false);

  // Leaderboard state
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState<boolean>(true);
  const [lbError, setLbError] = useState<string | null>(null);
  const [lbFilterMode, setLbFilterMode] = useState<GameMode | 'all'>('all');
  const [submittingScore, setSubmittingScore] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRank, setSubmittedRank] = useState<number | null>(null);
  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(null);

  // Refs for synchronous game-tick accuracy & zero-lag input buffering
  const snakeRef = useRef<Point[]>(snake);
  const directionRef = useRef<Direction>(direction);
  const dirQueueRef = useRef<Direction[]>([]);
  const foodRef = useRef<Point>(food);
  const bonusRef = useRef<BonusFood | null>(bonusFood);
  const scoreRef = useRef<number>(score);
  const applesRef = useRef<number>(applesEaten);
  const bestScoreRef = useRef<number>(bestScore);
  const gameStateRef = useRef<GameState>(gameState);
  const modeRef = useRef<GameMode>(mode);
  const gridSizeRef = useRef<GridSize>(gridSize);
  const themeRef = useRef<ScreenTheme>(theme);

  snakeRef.current = snake;
  directionRef.current = direction;
  foodRef.current = food;
  bonusRef.current = bonusFood;
  scoreRef.current = score;
  applesRef.current = applesEaten;
  bestScoreRef.current = bestScore;
  gameStateRef.current = gameState;
  modeRef.current = mode;
  gridSizeRef.current = gridSize;
  themeRef.current = theme;

  const loadLeaderboard = useCallback(async (filter: GameMode | 'all') => {
    setLbLoading(true);
    setLbError(null);
    try {
      const data = await fetchLeaderboard(filter, 'all', 25);
      setLeaderboardEntries(data.entries);
    } catch {
      setLbError('Unable to reach the global leaderboard.');
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaderboard(lbFilterMode);
  }, [lbFilterMode, loadLeaderboard]);

  const spawnBurst = useCallback((cell: Point, color: string) => {
    const newParticles: Particle[] = Array.from({length: 8}, (_, i) => {
      const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
      const speed = 0.06 + Math.random() * 0.08;
      return {
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 16,
        maxLife: 16,
        color,
      };
    });
    setParticles((prev) => [...prev.slice(-24), ...newParticles]);
  }, []);

  // Particle animation loop
  useEffect(() => {
    if (particles.length === 0) return;
    const timer = window.setInterval(() => {
      setParticles((prev) =>
        prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            life: p.life - 1,
          }))
          .filter((p) => p.life > 0)
      );
    }, 16);
    return () => window.clearInterval(timer);
  }, [particles.length]);

  const resetBoardState = useCallback((targetGrid: GridSize) => {
    const initialSnake = createInitialSnake(targetGrid);
    const initialFood = getFreeCell(targetGrid, initialSnake);
    snakeRef.current = initialSnake;
    directionRef.current = 'RIGHT';
    dirQueueRef.current = [];
    foodRef.current = initialFood;
    bonusRef.current = null;
    scoreRef.current = 0;
    applesRef.current = 0;

    setSnake(initialSnake);
    setDirection('RIGHT');
    setFood(initialFood);
    setBonusFood(null);
    setBonusProgress(0);
    setParticles([]);
    setScore(0);
    setApplesEaten(0);
    setIsNewBest(false);
    setSubmittedRank(null);
    setSubmitError(null);
  }, []);

  const startGame = useCallback(
    (overrideGrid?: GridSize) => {
      const activeGrid = overrideGrid ?? gridSizeRef.current;
      resetBoardState(activeGrid);
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      retroAudio.playStart();
      triggerHaptic(10);
    },
    [resetBoardState]
  );

  const triggerGameOver = useCallback(() => {
    gameStateRef.current = 'GAME_OVER';
    setGameState('GAME_OVER');
    setIsShaking(true);
    window.setTimeout(() => setIsShaking(false), 200);
    retroAudio.playGameOver();
    triggerHaptic(35);
  }, []);

  const queueDirection = useCallback((nextDir: Direction) => {
    if (gameStateRef.current !== 'PLAYING') return;

    const queue = dirQueueRef.current;
    const referenceDir = queue.length > 0 ? queue[queue.length - 1] : directionRef.current;
    if (nextDir === referenceDir || isOppositeDirection(nextDir, referenceDir)) {
      return;
    }

    if (queue.length < 2) {
      queue.push(nextDir);
      retroAudio.playTurn();
      triggerHaptic(6);
    }
  }, []);

  const togglePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (gameStateRef.current === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  // Main deterministic game tick
  const currentTickMs = useMemo(() => {
    const cfg = MODE_CONFIGS[mode];
    const reduction = applesEaten * cfg.speedStepMs;
    return Math.max(cfg.minTickMs, Math.round(cfg.baseTickMs - reduction));
  }, [mode, applesEaten]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const tick = window.setInterval(() => {
      const activeGrid = gridSizeRef.current;
      const activeMode = MODE_CONFIGS[modeRef.current];
      const palette = SCREEN_PALETTES[themeRef.current];
      const curSnake = snakeRef.current;

      // Consume next buffered turn if available
      let nextDir = directionRef.current;
      if (dirQueueRef.current.length > 0) {
        const popped = dirQueueRef.current.shift()!;
        if (!isOppositeDirection(popped, nextDir)) {
          nextDir = popped;
        }
      }
      directionRef.current = nextDir;
      setDirection(nextDir);

      const head = curSnake[0];
      const nextHead: Point = {
        x: head.x + (nextDir === 'RIGHT' ? 1 : nextDir === 'LEFT' ? -1 : 0),
        y: head.y + (nextDir === 'DOWN' ? 1 : nextDir === 'UP' ? -1 : 0),
      };

      // Wall collision
      if (
        nextHead.x < 0 ||
        nextHead.x >= activeGrid ||
        nextHead.y < 0 ||
        nextHead.y >= activeGrid
      ) {
        triggerGameOver();
        return;
      }

      const curFood = foodRef.current;
      const curBonus = bonusRef.current;
      const ateApple = nextHead.x === curFood.x && nextHead.y === curFood.y;
      const ateBonus = Boolean(curBonus && nextHead.x === curBonus.x && nextHead.y === curBonus.y);
      const grows = ateApple || ateBonus;

      // Self collision (tail tip vacates if snake is not growing this tick)
      const bodyToCheck = grows ? curSnake : curSnake.slice(0, curSnake.length - 1);
      if (bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y)) {
        triggerGameOver();
        return;
      }

      const nextSnake = grows ? [nextHead, ...curSnake] : [nextHead, ...curSnake.slice(0, -1)];
      snakeRef.current = nextSnake;
      setSnake(nextSnake);

      // Handle bonus expiration
      const now = Date.now();
      if (curBonus && !ateBonus) {
        if (now >= curBonus.expiresAt) {
          bonusRef.current = null;
          setBonusFood(null);
          setBonusProgress(0);
        } else {
          setBonusProgress(Math.max(0, (curBonus.expiresAt - now) / curBonus.durationMs));
        }
      }

      // Score & food respawning
      if (ateApple || ateBonus) {
        let earned = 0;
        let nextApples = applesRef.current;

        if (ateApple) {
          earned += activeMode.foodPoints;
          nextApples += 1;
          applesRef.current = nextApples;
          setApplesEaten(nextApples);
          spawnBurst(nextHead, palette.food);
          retroAudio.playEat();
          triggerHaptic(12);

          // Check if board is completely filled (rare arcade win!)
          if (nextSnake.length >= activeGrid * activeGrid) {
            const winScore = scoreRef.current + earned + 100;
            scoreRef.current = winScore;
            setScore(winScore);
            if (winScore > bestScoreRef.current) {
              bestScoreRef.current = winScore;
              setBestScore(winScore);
              saveBestScore(winScore);
              setIsNewBest(true);
            }
            triggerGameOver();
            return;
          }

          const occupied = curBonus && !ateBonus ? [...nextSnake, curBonus] : nextSnake;
          const nextApple = getFreeCell(activeGrid, occupied);
          foodRef.current = nextApple;
          setFood(nextApple);

          // Spawn a timed golden bonus berry every 5 apples if none active
          if (nextApples % 5 === 0 && !curBonus && nextSnake.length < activeGrid * activeGrid - 2) {
            const durationMs = 6500;
            const bonusPos = getFreeCell(activeGrid, [...nextSnake, nextApple]);
            const nextBonus: BonusFood = {
              ...bonusPos,
              expiresAt: now + durationMs,
              durationMs,
            };
            bonusRef.current = nextBonus;
            setBonusFood(nextBonus);
            setBonusProgress(1);
          }
        }

        if (ateBonus) {
          earned += activeMode.bonusPoints;
          bonusRef.current = null;
          setBonusFood(null);
          setBonusProgress(0);
          spawnBurst(nextHead, palette.bonus);
          retroAudio.playBonus();
          triggerHaptic(18);
        }

        const nextScore = scoreRef.current + earned;
        scoreRef.current = nextScore;
        setScore(nextScore);

        if (nextScore > bestScoreRef.current) {
          bestScoreRef.current = nextScore;
          setBestScore(nextScore);
          saveBestScore(nextScore);
          setIsNewBest(true);
        }
      }
    }, currentTickMs);

    return () => window.clearInterval(tick);
  }, [gameState, currentTickMs, spawnBurst, triggerGameOver]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isTyping) return;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          if (gameStateRef.current === 'TITLE_MENU') startGame();
          queueDirection('UP');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          if (gameStateRef.current === 'TITLE_MENU') startGame();
          queueDirection('DOWN');
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          if (gameStateRef.current === 'TITLE_MENU') startGame();
          queueDirection('LEFT');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          if (gameStateRef.current === 'TITLE_MENU') startGame();
          queueDirection('RIGHT');
          break;
        case ' ':
          e.preventDefault();
          if (gameStateRef.current === 'TITLE_MENU' || gameStateRef.current === 'GAME_OVER') {
            startGame();
          } else {
            togglePause();
          }
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          startGame();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [queueDirection, startGame, togglePause]);

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    saveMode(nextMode);
  };

  const handleGridChange = (nextGrid: GridSize) => {
    setGridSize(nextGrid);
    saveGridSize(nextGrid);
    if (gameState !== 'PLAYING') {
      resetBoardState(nextGrid);
      setGameState('TITLE_MENU');
    } else {
      startGame(nextGrid);
    }
  };

  const handleThemeChange = (nextTheme: ScreenTheme) => {
    setTheme(nextTheme);
    saveTheme(nextTheme);
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    retroAudio.setMuted(nextMuted);
    saveMuted(nextMuted);
  };

  const handleScoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = callsign.trim().replace(/[^a-zA-Z0-9 _-]/g, '').replace(/\s+/g, ' ');
    if (cleaned.length < 2 || cleaned.length > 14) {
      setSubmitError('Use 2 to 14 characters (letters, numbers, spaces, _ or -).');
      return;
    }

    setSubmittingScore(true);
    setSubmitError(null);
    saveCallsign(cleaned);
    setCallsign(cleaned);

    try {
      const result = await submitLeaderboardScore({
        playerName: cleaned,
        score,
        mode,
        gridSize,
        length: snake.length,
      });
      setSubmittedRank(result.rank);
      setHighlightedEntryId(result.entry.id);
      retroAudio.playRecord();
      if (lbFilterMode === 'all' || lbFilterMode === mode) {
        await loadLeaderboard(lbFilterMode);
      } else {
        setLbFilterMode('all');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save score.');
    } finally {
      setSubmittingScore(false);
    }
  };

  const palette = SCREEN_PALETTES[theme];
  const speedMultiplier = (MODE_CONFIGS[mode].baseTickMs / currentTickMs).toFixed(1);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#15171c] text-zinc-100">
      {/* Compact 3-Zone Top Bar */}
      <header className="border-b border-white/8 bg-[#181b21]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 sm:py-3">
          <span className="font-pixel text-base sm:text-lg tracking-tight text-emerald-300 whitespace-nowrap shrink-0">
            Pocket Snake
          </span>

          {/* Mobile View Switcher (Play vs Global Leaderboard) */}
          <div
            className="flex lg:hidden items-center gap-1 rounded-xl bg-[#101216] p-1 border border-white/8"
            role="tablist"
            aria-label="Switch between game and leaderboard"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'play'}
              onClick={() => setMobileView('play')}
              className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mobileView === 'play'
                  ? 'bg-[#262b35] text-emerald-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Play
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'leaderboard'}
              onClick={() => setMobileView('leaderboard')}
              className={`flex items-center gap-1.5 min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mobileView === 'leaderboard'
                  ? 'bg-[#262b35] text-amber-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Trophy className="h-3 w-3" />
              <span>Ranks</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute retro sound' : 'Mute retro sound'}
            className="flex min-h-[38px] items-center gap-2 rounded-xl border border-white/10 bg-[#22262f] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-[#2b303b] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-zinc-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-3 py-3 sm:px-6 sm:py-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* Left / Primary Column: Compact Pocket Console */}
          <div
            className={`lg:col-span-7 flex flex-col items-center justify-center ${
              mobileView === 'play' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div
              className={`w-full max-w-[376px] sm:max-w-[400px] rounded-[26px] border border-white/12 bg-[#20242c] p-3.5 sm:p-4 shadow-2xl ${
                isShaking ? 'animate-shake' : ''
              }`}
            >
              {/* Screen Bezel */}
              <div className="rounded-2xl border border-white/8 bg-[#121419] p-2.5 sm:p-3">
                {/* Compact LCD Telemetry Strip */}
                <div className="mb-2 flex items-center justify-between gap-2 px-1 text-xs">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[10px] font-medium text-zinc-400">SCORE</span>
                    <span className="font-mono tabular-nums text-base font-bold text-emerald-300">
                      {score}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono tabular-nums">
                    <span>{speedMultiplier}x</span>
                    <span aria-hidden="true">·</span>
                    <span>{gridSize}×{gridSize}</span>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[10px] font-medium text-zinc-400">BEST</span>
                    <span className="font-mono tabular-nums text-base font-bold text-amber-300">
                      {bestScore}
                    </span>
                  </div>
                </div>

                {/* Bonus Berry Countdown Bar (zero layout shift) */}
                <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-100"
                    style={{width: bonusFood ? `${Math.round(bonusProgress * 100)}%` : '0%'}}
                  />
                </div>

                {/* Compact Pixel Screen */}
                <div className="relative mx-auto w-full max-w-[308px] sm:max-w-[336px] overflow-hidden rounded-lg border border-white/10">
                  <SnakeCanvas
                    gridSize={gridSize}
                    snake={snake}
                    direction={direction}
                    food={food}
                    bonusFood={bonusFood}
                    particles={particles}
                    theme={theme}
                    gameState={gameState}
                    onDirectionInput={queueDirection}
                    onSwipeStartGame={() => startGame()}
                  />

                  {/* Title Menu Overlay */}
                  {gameState === 'TITLE_MENU' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center backdrop-blur-[2px]"
                      style={{backgroundColor: `${palette.bg}dd`, color: palette.hudText}}
                    >
                      <h1 className="font-pixel text-lg sm:text-xl tracking-tight">
                        Pocket Snake
                      </h1>
                      <p className="mt-1.5 text-xs opacity-85 max-w-[24ch]">
                        Compact arcade grid. Swipe anywhere or tap the D-pad.
                      </p>

                      {/* Speed Mode Picker */}
                      <div className="mt-4 flex items-center gap-1 rounded-lg bg-black/35 p-1">
                        {(['chill', 'classic', 'turbo'] as GameMode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleModeChange(m)}
                            className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              mode === m
                                ? 'bg-white/20 text-white'
                                : 'text-white/65 hover:text-white'
                            }`}
                          >
                            {MODE_CONFIGS[m].label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => startGame()}
                        className="mt-4 flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 font-pixel text-xs font-bold text-zinc-950 shadow-lg transition-transform hover:bg-emerald-400 active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Start Game</span>
                      </button>
                    </div>
                  )}

                  {/* Paused Overlay */}
                  {gameState === 'PAUSED' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center backdrop-blur-[2px]"
                      style={{backgroundColor: `${palette.bg}dc`, color: palette.hudText}}
                    >
                      <h2 className="font-pixel text-lg tracking-tight">Paused</h2>
                      <p className="mt-1 text-xs opacity-80">
                        Score {score} · Length {snake.length}
                      </p>
                      <div className="mt-4 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={togglePause}
                          className="flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-95 whitespace-nowrap shrink-0"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Resume</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startGame()}
                          className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-black/40 px-4 py-2 text-xs font-medium text-white border border-white/15 hover:bg-black/55 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Restart</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Game Over + Global Leaderboard Submission Overlay */}
                  {gameState === 'GAME_OVER' && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center p-3.5 text-center backdrop-blur-[3px]"
                      style={{backgroundColor: `${palette.bg}e8`, color: palette.hudText}}
                    >
                      <h2 className="font-pixel text-base sm:text-lg tracking-tight">
                        Game Over
                      </h2>

                      <div className="mt-1 flex items-center gap-2 text-xs font-mono tabular-nums">
                        <span className="font-bold text-sm">Score {score}</span>
                        <span aria-hidden="true">·</span>
                        <span>Len {snake.length}</span>
                        {isNewBest && score > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300 font-sans font-semibold">New Best</span>
                          </>
                        )}
                      </div>

                      {score > 0 && submittedRank === null && (
                        <form onSubmit={handleScoreSubmit} className="mt-3 w-full max-w-[240px]">
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={callsign}
                              onChange={(e) => setCallsign(e.target.value)}
                              maxLength={14}
                              placeholder="Callsign"
                              aria-label="Player callsign for global leaderboard"
                              className="min-h-[40px] w-full rounded-lg border border-white/20 bg-black/45 px-2.5 text-xs text-white placeholder:text-white/45 focus:border-emerald-400 focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={submittingScore}
                              className="min-h-[40px] rounded-lg bg-amber-400 px-3 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              {submittingScore ? 'Saving' : 'Save'}
                            </button>
                          </div>
                          {submitError && (
                            <p className="mt-1 text-[11px] text-rose-300">{submitError}</p>
                          )}
                        </form>
                      )}

                      {submittedRank !== null && (
                        <p className="mt-2.5 text-xs font-medium text-emerald-300">
                          Ranked #{submittedRank} on Global Leaderboard
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => startGame()}
                        className="mt-3.5 flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 font-pixel text-xs font-bold text-zinc-950 transition-transform hover:bg-emerald-400 active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Play Again</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Ergonomic Mobile Touch Controls */}
              <div className="mt-3 px-1">
                <RetroDpad
                  gameState={gameState}
                  onDirectionInput={queueDirection}
                  onTogglePause={togglePause}
                  onRestart={() => startGame()}
                />
              </div>
            </div>

            {/* Compact Console Hardware Settings Strip */}
            <div className="mt-3 flex w-full max-w-[376px] sm:max-w-[400px] flex-wrap items-center justify-between gap-2 px-1">
              {/* Screen Palette Switcher */}
              <div
                className="flex items-center gap-1 rounded-xl border border-white/8 bg-[#1b1e25] p-1"
                role="group"
                aria-label="Screen color palette"
              >
                {(['phosphor', 'pocket', 'amber'] as ScreenTheme[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleThemeChange(t)}
                    className={`min-h-[30px] rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      theme === t
                        ? 'bg-[#2a2f3a] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {SCREEN_PALETTES[t].label}
                  </button>
                ))}
              </div>

              {/* Compact Grid Selector */}
              <div
                className="flex items-center gap-1 rounded-xl border border-white/8 bg-[#1b1e25] p-1"
                role="group"
                aria-label="Grid size"
              >
                {GRID_OPTIONS.map((opt) => (
                  <button
                    key={opt.size}
                    type="button"
                    onClick={() => handleGridChange(opt.size)}
                    className={`min-h-[30px] rounded-lg px-2 py-1 font-mono tabular-nums text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      gridSize === opt.size
                        ? 'bg-[#2a2f3a] text-emerald-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.size}×{opt.size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Global Leaderboard */}
          <div
            className={`lg:col-span-5 ${
              mobileView === 'leaderboard' ? 'block' : 'hidden lg:block'
            }`}
          >
            <LeaderboardPanel
              entries={leaderboardEntries}
              loading={lbLoading}
              error={lbError}
              filterMode={lbFilterMode}
              onFilterModeChange={setLbFilterMode}
              onRefresh={() => void loadLeaderboard(lbFilterMode)}
              highlightedEntryId={highlightedEntryId}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
