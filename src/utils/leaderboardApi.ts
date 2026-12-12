import type {GameMode, GridSize, LeaderboardEntry, ScreenTheme} from '../types/game';

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  totalCount: number;
}

export interface SubmitScorePayload {
  playerName: string;
  score: number;
  mode: GameMode;
  gridSize: GridSize;
  length: number;
}

export interface SubmitScoreResponse {
  entry: LeaderboardEntry;
  rank: number | null;
  entries: LeaderboardEntry[];
  totalCount: number;
}

export async function fetchLeaderboard(
  mode: GameMode | 'all' = 'all',
  grid: GridSize | 'all' = 'all',
  limit = 25
): Promise<LeaderboardResponse> {
  const params = new URLSearchParams({
    mode,
    grid: String(grid),
    limit: String(limit),
  });
  const res = await fetch(`/api/leaderboard?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Failed to load leaderboard');
  }
  return (await res.json()) as LeaderboardResponse;
}

export async function submitLeaderboardScore(
  payload: SubmitScorePayload
): Promise<SubmitScoreResponse> {
  const res = await fetch('/api/leaderboard', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as SubmitScoreResponse & {error?: string};
  if (!res.ok) {
    throw new Error(data.error || 'Could not submit score');
  }
  return data;
}

const STORAGE_KEYS = {
  bestScore: 'pocket_snake_best_v1',
  callsign: 'pocket_snake_callsign_v1',
  muted: 'pocket_snake_muted_v1',
  theme: 'pocket_snake_theme_v1',
  mode: 'pocket_snake_mode_v1',
  gridSize: 'pocket_snake_grid_v1',
} as const;

export function getSavedBestScore(): number {
  try {
    const val = Number(localStorage.getItem(STORAGE_KEYS.bestScore) || '0');
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS.bestScore, String(score));
  } catch {
    // Ignore storage errors
  }
}

export function getSavedCallsign(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.callsign) || '';
  } catch {
    return '';
  }
}

export function saveCallsign(name: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.callsign, name);
  } catch {
    // Ignore storage errors
  }
}

export function getSavedMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.muted) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.muted, String(muted));
  } catch {
    // Ignore storage errors
  }
}

export function getSavedTheme(): ScreenTheme {
  try {
    const t = localStorage.getItem(STORAGE_KEYS.theme);
    if (t === 'phosphor' || t === 'pocket' || t === 'amber') return t;
  } catch {
    // Ignore
  }
  return 'phosphor';
}

export function saveTheme(theme: ScreenTheme): void {
  try {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // Ignore
  }
}

export function getSavedMode(): GameMode {
  try {
    const m = localStorage.getItem(STORAGE_KEYS.mode);
    if (m === 'chill' || m === 'classic' || m === 'turbo') return m;
  } catch {
    // Ignore
  }
  return 'classic';
}

export function saveMode(mode: GameMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.mode, mode);
  } catch {
    // Ignore
  }
}

export function getSavedGridSize(): GridSize {
  try {
    const g = Number(localStorage.getItem(STORAGE_KEYS.gridSize));
    if (g === 12 || g === 14 || g === 18) return g;
  } catch {
    // Ignore
  }
  return 14;
}

export function saveGridSize(size: GridSize): void {
  try {
    localStorage.setItem(STORAGE_KEYS.gridSize, String(size));
  } catch {
    // Ignore
  }
}
