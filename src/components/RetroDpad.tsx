import React from 'react';
import {ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pause, Play, RotateCcw} from 'lucide-react';
import type {Direction, GameState} from '../types/game';

interface RetroDpadProps {
  gameState: GameState;
  onDirectionInput: (dir: Direction) => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export const RetroDpad: React.FC<RetroDpadProps> = ({
  gameState,
  onDirectionInput,
  onTogglePause,
  onRestart,
}) => {
  const handlePress = (dir: Direction) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onDirectionInput(dir);
  };

  const dpadBtnClass =
    'flex items-center justify-center min-h-[50px] min-w-[50px] sm:min-h-[52px] sm:min-w-[52px] rounded-xl bg-[#2a2e39] hover:bg-[#343946] active:bg-emerald-500/20 active:text-emerald-300 active:scale-95 border border-white/10 text-zinc-200 shadow-sm transition-transform duration-100 touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400';

  return (
    <div className="flex items-center justify-between gap-4 pt-1">
      {/* Tactile Cross D-Pad */}
      <div
        className="grid grid-cols-3 grid-rows-3 gap-1.5 select-none"
        role="group"
        aria-label="Directional controls"
      >
        <div />
        <button
          type="button"
          onPointerDown={handlePress('UP')}
          aria-label="Move Up"
          className={dpadBtnClass}
        >
          <ChevronUp className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <div />

        <button
          type="button"
          onPointerDown={handlePress('LEFT')}
          aria-label="Move Left"
          className={dpadBtnClass}
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <div
          className="flex items-center justify-center rounded-lg bg-[#1c1f27] border border-white/5"
          aria-hidden="true"
        >
          <div className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
        </div>
        <button
          type="button"
          onPointerDown={handlePress('RIGHT')}
          aria-label="Move Right"
          className={dpadBtnClass}
        >
          <ChevronRight className="h-6 w-6" strokeWidth={2.5} />
        </button>

        <div />
        <button
          type="button"
          onPointerDown={handlePress('DOWN')}
          aria-label="Move Down"
          className={dpadBtnClass}
        >
          <ChevronDown className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <div />
      </div>

      {/* Tactile Hardware Action Buttons (Right Thumb) */}
      <div className="flex flex-col items-end gap-2.5">
        <button
          type="button"
          onClick={onTogglePause}
          disabled={gameState === 'TITLE_MENU' || gameState === 'GAME_OVER'}
          className="flex min-h-[44px] min-w-[108px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#2a2e39] px-4 py-2 text-xs font-medium text-zinc-100 transition-transform duration-100 hover:bg-[#343946] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          {gameState === 'PAUSED' ? (
            <>
              <Play className="h-3.5 w-3.5 text-emerald-400" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="h-3.5 w-3.5 text-amber-400" />
              <span>Pause</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="flex min-h-[44px] min-w-[108px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#232630] px-4 py-2 text-xs font-medium text-zinc-300 transition-transform duration-100 hover:bg-[#2d313d] hover:text-white active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restart</span>
        </button>

        <p className="text-[11px] text-zinc-500 text-right leading-tight max-w-[125px]">
          Swipe screen or tap pad
        </p>
      </div>
    </div>
  );
};
