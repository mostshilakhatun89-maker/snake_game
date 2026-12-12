import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

type GameMode = 'chill' | 'classic' | 'turbo';
type GridSize = 12 | 14 | 18;

interface LeaderboardEntry {
  id: string;
  playerName: string;
  score: number;
  mode: GameMode;
  gridSize: GridSize;
  length: number;
  createdAt: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');
const MAX_STORED_ENTRIES = 200;

const VALID_MODES: readonly GameMode[] = ['chill', 'classic', 'turbo'];
const VALID_GRIDS: readonly GridSize[] = [12, 14, 18];

let entriesCache: LeaderboardEntry[] = [];
let writeQueue: Promise<void> = Promise.resolve();

function sortEntries(list: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...list].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.createdAt - b.createdAt;
  });
}

async function loadEntries(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, {recursive: true});
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      entriesCache = sortEntries(
        parsed.filter((item): item is LeaderboardEntry => {
          return (
            typeof item === 'object' &&
            item !== null &&
            typeof (item as LeaderboardEntry).id === 'string' &&
            typeof (item as LeaderboardEntry).playerName === 'string' &&
            typeof (item as LeaderboardEntry).score === 'number' &&
            VALID_MODES.includes((item as LeaderboardEntry).mode) &&
            VALID_GRIDS.includes((item as LeaderboardEntry).gridSize) &&
            typeof (item as LeaderboardEntry).length === 'number' &&
            typeof (item as LeaderboardEntry).createdAt === 'number'
          );
        })
      ).slice(0, MAX_STORED_ENTRIES);
    }
  } catch {
    entriesCache = [];
  }
}

function persistEntries(snapshot: LeaderboardEntry[]): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, {recursive: true});
    const tmpFile = `${DATA_FILE}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(snapshot, null, 2), 'utf8');
    await fs.rename(tmpFile, DATA_FILE);
  });
  return writeQueue;
}

function sanitizePlayerName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9 _-]/g, '').replace(/\s+/g, ' ');
  if (cleaned.length < 2 || cleaned.length > 14) return null;
  return cleaned;
}

async function startServer(): Promise<void> {
  await loadEntries();

  const app = express();
  app.use(express.json({limit: '16kb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.get('/api/leaderboard', (req, res) => {
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : 'all';
    const gridParam = typeof req.query.grid === 'string' ? req.query.grid : 'all';
    const rawLimit = Number(req.query.limit ?? 25);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50) : 25;

    const filtered = entriesCache.filter((entry) => {
      if (modeParam !== 'all' && entry.mode !== modeParam) return false;
      if (gridParam !== 'all' && String(entry.gridSize) !== gridParam) return false;
      return true;
    });

    res.json({
      entries: filtered.slice(0, limit),
      totalCount: filtered.length,
    });
  });

  app.post('/api/leaderboard', async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({error: 'Invalid request payload.'});
      return;
    }

    const playerName = sanitizePlayerName(body.playerName);
    if (!playerName) {
      res.status(400).json({error: 'Callsign must be 2 to 14 characters (letters, numbers, spaces, _ or -).'});
      return;
    }

    const mode = body.mode as GameMode;
    if (!VALID_MODES.includes(mode)) {
      res.status(400).json({error: 'Invalid game mode.'});
      return;
    }

    const gridSize = Number(body.gridSize) as GridSize;
    if (!VALID_GRIDS.includes(gridSize)) {
      res.status(400).json({error: 'Invalid grid size.'});
      return;
    }

    const score = Number(body.score);
    const length = Number(body.length);
    const maxCells = gridSize * gridSize;
    const maxPlausibleScore = maxCells * 45;

    if (!Number.isInteger(score) || score < 1 || score > maxPlausibleScore) {
      res.status(400).json({error: 'Score out of valid arcade bounds.'});
      return;
    }

    if (!Number.isInteger(length) || length < 3 || length > maxCells) {
      res.status(400).json({error: 'Snake length out of valid bounds.'});
      return;
    }

    const entry: LeaderboardEntry = {
      id: crypto.randomUUID(),
      playerName,
      score,
      mode,
      gridSize,
      length,
      createdAt: Date.now(),
    };

    const next = sortEntries([...entriesCache, entry]).slice(0, MAX_STORED_ENTRIES);
    entriesCache = next;

    try {
      await persistEntries(next);
    } catch {
      res.status(500).json({error: 'Could not save score to leaderboard.'});
      return;
    }

    const globalRank = next.findIndex((item) => item.id === entry.id) + 1;
    res.status(201).json({
      entry,
      rank: globalRank > 0 ? globalRank : null,
      entries: next.slice(0, 25),
      totalCount: next.length,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Pocket Snake server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
