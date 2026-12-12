import React from 'react';
import {RefreshCw, Trophy} from 'lucide-react';
import type {GameMode, LeaderboardEntry} from '../types/game';

interface LeaderboardPanelProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  error: string | null;
  filterMode: GameMode | 'all';
  onFilterModeChange: (mode: GameMode | 'all') => void;
  onRefresh: () => void;
  highlightedEntryId: string | null;
}

const MODE_FILTERS: {id: GameMode | 'all'; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'classic', label: 'Classic'},
  {id: 'turbo', label: 'Turbo'},
  {id: 'chill', label: 'Chill'},
];

function formatRelativeDate(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  entries,
  loading,
  error,
  filterMode,
  onFilterModeChange,
  onRefresh,
  highlightedEntryId,
}) => {
  return (
    <section
      aria-label="Global Leaderboard"
      className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#1d2027] p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/8">
        <div className="flex items-center gap-2.5 min-w-0">
          <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
          <h2 className="font-pixel text-sm tracking-tight text-zinc-100 truncate">
            Global Leaderboard
          </h2>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh leaderboard"
          className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-white/10 bg-[#252932] text-zinc-300 transition-colors hover:bg-[#2f3440] hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Mode Filter Segmented Tabs */}
      <div
        className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-[#14161b] p-1"
        role="tablist"
        aria-label="Filter scores by speed mode"
      >
        {MODE_FILTERS.map((tab) => {
          const active = filterMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onFilterModeChange(tab.id)}
              className={`min-h-[34px] rounded-lg px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                active
                  ? 'bg-[#2a2f3a] text-emerald-300 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scores Table / List */}
      <div className="mt-3 flex-1 overflow-y-auto pr-0.5 max-h-[400px] lg:max-h-[460px]">
        {error ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <p className="text-sm text-rose-400">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-3 rounded-lg border border-white/10 bg-[#252932] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#2f3440]"
            >
              Try Again
            </button>
          </div>
        ) : loading && entries.length === 0 ? (
          <div className="space-y-2 py-4">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-11 rounded-lg bg-[#232730]/60 animate-pulse"
              />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-4">
            <p className="font-pixel text-xs text-zinc-300">No records yet</p>
            <p className="mt-1.5 text-xs text-zinc-500 max-w-[24ch]">
              Play a round and submit your callsign to claim #1 on the global board.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/6">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isHighlighted = entry.id === highlightedEntryId;
              const rankColor =
                rank === 1
                  ? 'text-amber-300'
                  : rank === 2
                    ? 'text-zinc-200'
                    : rank === 3
                      ? 'text-amber-600'
                      : 'text-zinc-500';

              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-3 py-2.5 px-2 rounded-lg transition-colors ${
                    isHighlighted ? 'bg-emerald-500/12' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono tabular-nums text-xs font-bold w-6 text-right shrink-0 ${rankColor}`}
                    >
                      #{rank}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-100 truncate">
                        {entry.playerName}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        <span className="capitalize">{entry.mode}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{entry.gridSize}×{entry.gridSize}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatRelativeDate(entry.createdAt)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono tabular-nums text-sm font-bold text-emerald-300">
                      {entry.score}
                    </span>
                    <p className="font-mono tabular-nums text-[10px] text-zinc-500">
                      len {entry.length}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
