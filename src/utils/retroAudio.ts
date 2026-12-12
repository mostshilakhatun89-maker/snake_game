class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
    slideToFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  public playTurn(): void {
    this.playTone(320, 0.025, 'triangle', 0.03, 0, 380);
  }

  public playEat(): void {
    this.playTone(440, 0.055, 'square', 0.06, 0);
    this.playTone(660, 0.075, 'square', 0.06, 0.045);
  }

  public playBonus(): void {
    this.playTone(523.25, 0.06, 'square', 0.065, 0);
    this.playTone(659.25, 0.06, 'square', 0.065, 0.055);
    this.playTone(783.99, 0.09, 'square', 0.07, 0.11);
    this.playTone(1046.5, 0.12, 'triangle', 0.07, 0.165);
  }

  public playStart(): void {
    this.playTone(330, 0.05, 'square', 0.05, 0);
    this.playTone(440, 0.05, 'square', 0.05, 0.05);
    this.playTone(587.33, 0.09, 'square', 0.06, 0.1);
  }

  public playGameOver(): void {
    this.playTone(349.23, 0.09, 'sawtooth', 0.06, 0);
    this.playTone(293.66, 0.09, 'sawtooth', 0.06, 0.09);
    this.playTone(246.94, 0.1, 'sawtooth', 0.06, 0.18);
    this.playTone(164.81, 0.22, 'sawtooth', 0.07, 0.28, 98);
  }

  public playRecord(): void {
    this.playTone(523.25, 0.07, 'square', 0.06, 0);
    this.playTone(659.25, 0.07, 'square', 0.06, 0.075);
    this.playTone(783.99, 0.07, 'square', 0.06, 0.15);
    this.playTone(1046.5, 0.16, 'square', 0.07, 0.225);
  }
}

export const retroAudio = new RetroAudioEngine();

export function triggerHaptic(durationMs = 8): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignore haptic errors on unsupported browsers
    }
  }
}
