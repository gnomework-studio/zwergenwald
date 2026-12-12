export type FetchPhase = 'idle' | 'waiting_throw' | 'chasing' | 'returning' | 'complete';

export interface FetchProgressResult {
  status: 'continue' | 'complete';
  catches: number;
  total: number;
}

/**
 * Pure state machine for the Waldfreund Snowball Fetch mini-game.
 * Short (3 throws), impossible to lose, awards growth points + stamp.
 */
export class FetchLogic {
  public readonly totalCatches: number;
  public phase: FetchPhase = 'idle';
  public catches = 0;
  public ballX = 0;
  public ballZ = 0;

  constructor(totalCatches = 3) {
    this.totalCatches = Math.max(1, totalCatches);
  }

  get active(): boolean {
    return this.phase !== 'idle' && this.phase !== 'complete';
  }

  start(): void {
    this.catches = 0;
    this.phase = 'waiting_throw';
  }

  stop(): void {
    this.phase = 'idle';
  }

  onSnowballLanded(x: number, z: number): boolean {
    if (this.phase !== 'waiting_throw') return false;
    this.ballX = x;
    this.ballZ = z;
    this.phase = 'chasing';
    return true;
  }

  onCompanionReachedBall(): boolean {
    if (this.phase !== 'chasing') return false;
    this.phase = 'returning';
    return true;
  }

  onCompanionReturnedToPlayer(): FetchProgressResult | null {
    if (this.phase !== 'returning') return null;
    this.catches += 1;
    if (this.catches >= this.totalCatches) {
      this.phase = 'complete';
      return { status: 'complete', catches: this.catches, total: this.totalCatches };
    }
    this.phase = 'waiting_throw';
    return { status: 'continue', catches: this.catches, total: this.totalCatches };
  }
}
