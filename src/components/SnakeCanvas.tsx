import React, {useEffect, useRef} from 'react';
import {
  type BonusFood,
  type Direction,
  type GameState,
  type GridSize,
  type Particle,
  type Point,
  SCREEN_PALETTES,
  type ScreenTheme,
} from '../types/game';

interface SnakeCanvasProps {
  gridSize: GridSize;
  snake: Point[];
  direction: Direction;
  food: Point;
  bonusFood: BonusFood | null;
  particles: Particle[];
  theme: ScreenTheme;
  gameState: GameState;
  onDirectionInput: (dir: Direction) => void;
  onSwipeStartGame?: () => void;
}

const SWIPE_THRESHOLD_PX = 18;

export const SnakeCanvas: React.FC<SnakeCanvasProps> = ({
  gridSize,
  snake,
  direction,
  food,
  bonusFood,
  particles,
  theme,
  gameState,
  onDirectionInput,
  onSwipeStartGame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const swipeOriginRef = useRef<{x: number; y: number; active: boolean}>({
    x: 0,
    y: 0,
    active: false,
  });

  // Render crisp retro pixel graphics onto the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let animFrameId = 0;

    const renderFrame = (now: number) => {
      const rect = container.getBoundingClientRect();
      const size = Math.floor(Math.min(rect.width, rect.height));
      if (size <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = size * dpr;
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const palette = SCREEN_PALETTES[theme];
      const cell = size / gridSize;

      // Screen background
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, size, size);

      // Subtle retro pixel grid lines
      ctx.strokeStyle = palette.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < gridSize; i++) {
        const pos = Math.round(i * cell) + 0.5;
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, size);
        ctx.moveTo(0, pos);
        ctx.lineTo(size, pos);
      }
      ctx.stroke();

      // Standard Pixel Apple (pulsing pixel highlight)
      const pulse = Math.sin(now / 180) * 0.08 + 1;
      const foodPad = Math.max(2, cell * 0.14);
      const foodSize = (cell - foodPad * 2) * (gameState === 'PLAYING' ? pulse : 1);
      const fx = food.x * cell + (cell - foodSize) / 2;
      const fy = food.y * cell + (cell - foodSize) / 2;

      ctx.fillStyle = palette.food;
      ctx.fillRect(Math.round(fx), Math.round(fy), Math.round(foodSize), Math.round(foodSize));

      // Pixel specular glint + tiny stem
      const pixelUnit = Math.max(2, Math.floor(cell * 0.16));
      ctx.fillStyle = palette.foodHighlight;
      ctx.fillRect(Math.round(fx + pixelUnit * 0.8), Math.round(fy + pixelUnit * 0.8), pixelUnit, pixelUnit);
      ctx.fillStyle = palette.snakeBody;
      ctx.fillRect(
        Math.round(food.x * cell + cell * 0.45),
        Math.round(fy - pixelUnit * 0.5),
        Math.max(2, Math.floor(pixelUnit * 0.9)),
        Math.max(2, Math.floor(pixelUnit * 0.8))
      );

      // Bonus Golden Berry (blinking pixel diamond)
      if (bonusFood) {
        const remaining = Math.max(0, bonusFood.expiresAt - Date.now());
        const blinkFast = remaining < 2200 ? Math.floor(now / 110) % 2 === 0 : true;
        if (blinkFast) {
          const bx = bonusFood.x * cell + cell / 2;
          const by = bonusFood.y * cell + cell / 2;
          const r = cell * 0.36;

          ctx.fillStyle = palette.bonus;
          ctx.beginPath();
          ctx.moveTo(bx, by - r);
          ctx.lineTo(bx + r, by);
          ctx.lineTo(bx, by + r);
          ctx.lineTo(bx - r, by);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = palette.bonusHighlight;
          ctx.fillRect(Math.round(bx - pixelUnit * 0.5), Math.round(by - pixelUnit * 0.5), pixelUnit, pixelUnit);
        }
      }

      // Snake segments (draw tail -> head)
      for (let i = snake.length - 1; i >= 0; i--) {
        const seg = snake[i];
        const isHead = i === 0;
        const isTail = i === snake.length - 1;
        const inset = isHead ? Math.max(1, cell * 0.06) : isTail ? Math.max(2, cell * 0.16) : Math.max(1.5, cell * 0.1);
        const sx = Math.round(seg.x * cell + inset);
        const sy = Math.round(seg.y * cell + inset);
        const sw = Math.round(cell - inset * 2);
        const sh = Math.round(cell - inset * 2);

        if (isHead) {
          ctx.fillStyle = palette.snakeHead;
        } else {
          ctx.fillStyle = i % 2 === 0 ? palette.snakeBody : palette.snakeBodyAlt;
        }
        ctx.fillRect(sx, sy, sw, sh);

        // Retro segmented inner pixel bevel
        if (!isHead && sw > 8) {
          ctx.fillStyle = palette.bg;
          ctx.globalAlpha = 0.18;
          ctx.fillRect(sx + 2, sy + 2, Math.max(2, Math.floor(sw * 0.25)), Math.max(2, Math.floor(sh * 0.25)));
          ctx.globalAlpha = 1;
        }

        // Snake eyes + animated pixel tongue on head
        if (isHead) {
          const eyeSize = Math.max(2, Math.floor(cell * 0.17));
          ctx.fillStyle = palette.snakeEye;

          let e1x = sx + sw * 0.22;
          let e1y = sy + sh * 0.22;
          let e2x = sx + sw * 0.62;
          let e2y = sy + sh * 0.22;

          if (direction === 'DOWN') {
            e1y = sy + sh * 0.62;
            e2y = sy + sh * 0.62;
          } else if (direction === 'LEFT') {
            e1x = sx + sw * 0.2;
            e1y = sy + sh * 0.22;
            e2x = sx + sw * 0.2;
            e2y = sy + sh * 0.62;
          } else if (direction === 'RIGHT') {
            e1x = sx + sw * 0.62;
            e1y = sy + sh * 0.22;
            e2x = sx + sw * 0.62;
            e2y = sy + sh * 0.62;
          }

          ctx.fillRect(Math.round(e1x), Math.round(e1y), eyeSize, eyeSize);
          ctx.fillRect(Math.round(e2x), Math.round(e2y), eyeSize, eyeSize);

          // Tiny flickering pixel tongue when actively playing
          if (gameState === 'PLAYING' && Math.floor(now / 260) % 3 === 0) {
            ctx.fillStyle = palette.food;
            const tLen = Math.max(2, Math.floor(cell * 0.18));
            const tThick = Math.max(2, Math.floor(cell * 0.12));
            if (direction === 'UP') {
              ctx.fillRect(Math.round(sx + sw / 2 - tThick / 2), sy - tLen, tThick, tLen);
            } else if (direction === 'DOWN') {
              ctx.fillRect(Math.round(sx + sw / 2 - tThick / 2), sy + sh, tThick, tLen);
            } else if (direction === 'LEFT') {
              ctx.fillRect(sx - tLen, Math.round(sy + sh / 2 - tThick / 2), tLen, tThick);
            } else {
              ctx.fillRect(sx + sw, Math.round(sy + sh / 2 - tThick / 2), tLen, tThick);
            }
          }
        }
      }

      // Pixel burst particles when eating
      for (const p of particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        const px = Math.round(p.x * cell);
        const py = Math.round(p.y * cell);
        const pSize = Math.max(2, Math.floor(cell * 0.18 * alpha + 1));
        ctx.fillRect(px, py, pSize, pSize);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      if (gameState === 'PLAYING' || particles.length > 0) {
        animFrameId = requestAnimationFrame(renderFrame);
      }
    };

    animFrameId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(animFrameId);
  }, [gridSize, snake, direction, food, bonusFood, particles, theme, gameState]);

  // Continuous low-threshold swipe controller (supports chained turns in one thumb glide)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    swipeOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      active: true,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeOriginRef.current.active) return;

    const dx = e.clientX - swipeOriginRef.current.x;
    const dy = e.clientY - swipeOriginRef.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (absX < SWIPE_THRESHOLD_PX && absY < SWIPE_THRESHOLD_PX) return;

    if (gameState === 'TITLE_MENU' && onSwipeStartGame) {
      onSwipeStartGame();
    }

    const nextDir: Direction =
      absX > absY ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP';

    onDirectionInput(nextDir);

    // Reset anchor to current point so continuous glides can chain multiple turns smoothly
    swipeOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      active: true,
    };
  };

  const handlePointerEnd = () => {
    swipeOriginRef.current.active = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="relative aspect-square w-full touch-none select-none overflow-hidden rounded-lg"
      aria-label="Snake game board. Swipe to steer."
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="retro-scanlines pointer-events-none absolute inset-0 opacity-45" />
    </div>
  );
};
