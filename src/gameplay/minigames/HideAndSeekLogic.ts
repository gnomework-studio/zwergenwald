export interface HidingSpot {
  x: number;
  z: number;
  label: string;
}

export type HideCueLevel = 'far' | 'near' | 'very_close';

export interface HideProximityCue {
  distance: number;
  level: HideCueLevel;
  giggleIntervalSeconds: number;
  lieslHint: string;
}

export interface HideCheckResult {
  found: boolean;
  round: number;
  totalRounds: number;
  complete: boolean;
}

/**
 * Pure logic for Hide and Seek with Liesl's help.
 * Companion hides at 3 cozy spots; giggles get faster and louder as the player gets close.
 * Short, cheerful, impossible to lose.
 */
export class HideAndSeekLogic {
  public spots: HidingSpot[] = [];
  public round = 0;
  public active = false;

  start(spots: ReadonlyArray<HidingSpot>): void {
    this.spots = spots.slice(0, 3);
    this.round = 0;
    this.active = this.spots.length > 0;
  }

  stop(): void {
    this.active = false;
  }

  getCurrentSpot(): HidingSpot | null {
    if (!this.active) return null;
    return this.spots[this.round] ?? null;
  }

  getProximityCue(playerX: number, playerZ: number): HideProximityCue {
    const spot = this.getCurrentSpot();
    if (!spot) {
      return {
        distance: Infinity,
        level: 'far',
        giggleIntervalSeconds: 3.0,
        lieslHint: 'All found!',
      };
    }
    const distance = Math.hypot(spot.x - playerX, spot.z - playerZ);
    if (distance <= 6.5) {
      return {
        distance,
        level: 'very_close',
        giggleIntervalSeconds: 1.05,
        lieslHint: `Liesl: "Heehee! Right nearby ${spot.label}!"`,
      };
    }
    if (distance <= 14.5) {
      return {
        distance,
        level: 'near',
        giggleIntervalSeconds: 1.85,
        lieslHint: `Liesl: "Ooh, I hear giggles closer to ${spot.label}!"`,
      };
    }
    return {
      distance,
      level: 'far',
      giggleIntervalSeconds: 2.9,
      lieslHint: 'Liesl: "Listen for the giggles and sparkles!"',
    };
  }

  checkFound(playerX: number, playerZ: number, radius = 3.2): HideCheckResult {
    const spot = this.getCurrentSpot();
    const totalRounds = this.spots.length;
    if (!spot) {
      return { found: false, round: this.round, totalRounds, complete: false };
    }
    const dist = Math.hypot(spot.x - playerX, spot.z - playerZ);
    if (dist > radius) {
      return { found: false, round: this.round, totalRounds, complete: false };
    }
    this.round += 1;
    const complete = this.round >= totalRounds;
    if (complete) {
      this.active = false;
    }
    return { found: true, round: this.round, totalRounds, complete };
  }
}
