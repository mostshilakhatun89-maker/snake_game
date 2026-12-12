export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'chill' | 'classic' | 'turbo';

export type GridSize = 12 | 14 | 18;

export type ScreenTheme = 'phosphor' | 'pocket' | 'amber';

export interface Point {
  x: number;
  y: number;
}

export interface BonusFood extends Point {
  expiresAt: number;
  durationMs: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  score: number;
  mode: GameMode;
  gridSize: GridSize;
  length: number;
  createdAt: number;
}

export interface ModeConfig {
  id: GameMode;
  label: string;
  baseTickMs: number;
  minTickMs: number;
  speedStepMs: number;
  foodPoints: number;
  bonusPoints: number;
}

export const MODE_CONFIGS: Record<GameMode, ModeConfig> = {
  chill: {
    id: 'chill',
    label: 'Chill',
    baseTickMs: 175,
    minTickMs: 115,
    speedStepMs: 1.5,
    foodPoints: 10,
    bonusPoints: 30,
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    baseTickMs: 135,
    minTickMs: 78,
    speedStepMs: 2.0,
    foodPoints: 10,
    bonusPoints: 35,
  },
  turbo: {
    id: 'turbo',
    label: 'Turbo',
    baseTickMs: 98,
    minTickMs: 56,
    speedStepMs: 2.2,
    foodPoints: 15,
    bonusPoints: 45,
  },
};

export interface GridConfig {
  size: GridSize;
  label: string;
}

export const GRID_OPTIONS: GridConfig[] = [
  {size: 12, label: '12×12 Micro'},
  {size: 14, label: '14×14 Compact'},
  {size: 18, label: '18×18 Arcade'},
];

export interface ScreenPalette {
  id: ScreenTheme;
  label: string;
  bg: string;
  gridLine: string;
  snakeHead: string;
  snakeBody: string;
  snakeBodyAlt: string;
  snakeEye: string;
  food: string;
  foodHighlight: string;
  bonus: string;
  bonusHighlight: string;
  particle: string;
  hudText: string;
  hudMuted: string;
}

export const SCREEN_PALETTES: Record<ScreenTheme, ScreenPalette> = {
  phosphor: {
    id: 'phosphor',
    label: 'Phosphor',
    bg: '#0c1810',
    gridLine: 'rgba(74, 222, 128, 0.08)',
    snakeHead: '#86efac',
    snakeBody: '#22c55e',
    snakeBodyAlt: '#16a34a',
    snakeEye: '#052e16',
    food: '#ef4444',
    foodHighlight: '#fca5a5',
    bonus: '#f59e0b',
    bonusHighlight: '#fde68a',
    particle: '#4ade80',
    hudText: '#bbf7d0',
    hudMuted: '#4ade80',
  },
  pocket: {
    id: 'pocket',
    label: 'Pocket LCD',
    bg: '#9bbc0f',
    gridLine: 'rgba(15, 56, 15, 0.12)',
    snakeHead: '#0f380f',
    snakeBody: '#1e4620',
    snakeBodyAlt: '#306230',
    snakeEye: '#9bbc0f',
    food: '#0f380f',
    foodHighlight: '#8bac0f',
    bonus: '#306230',
    bonusHighlight: '#0f380f',
    particle: '#0f380f',
    hudText: '#0f380f',
    hudMuted: '#306230',
  },
  amber: {
    id: 'amber',
    label: 'Amber CRT',
    bg: '#1a1207',
    gridLine: 'rgba(245, 158, 11, 0.09)',
    snakeHead: '#fde68a',
    snakeBody: '#f59e0b',
    snakeBodyAlt: '#d97706',
    snakeEye: '#451a03',
    food: '#fb7185',
    foodHighlight: '#fecdd3',
    bonus: '#38bdf8',
    bonusHighlight: '#bae6fd',
    particle: '#fbbf24',
    hudText: '#fef3c7',
    hudMuted: '#f59e0b',
  },
};
