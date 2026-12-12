export interface BerrySpot {
  id: number;
  x: number;
  z: number;
  found: boolean;
}

export type BerryWarmthLevel = 'cool' | 'warm' | 'hot';

export interface BerryWarmthSignal {
  nearestDist: number;
  warmth: number; // 0 (far/cool) .. 1 (very close/hot)
  level: BerryWarmthLevel;
  nearestSpot: BerrySpot | null;
}

export interface BerryCollectResult {
  collectedIds: number[];
  foundCount: number;
  total: number;
  complete: boolean;
}

/**
 * Pure logic for the Waldfreund Berry Hunt mini-game.
 * Companion sniffs out 5 hidden berries in the current zone, glowing warmer
 * as the player gets close. Impossible to lose.
 */
export class BerryHuntLogic {
  public spots: BerrySpot[] = [];
  public active = false;

  start(positions: ReadonlyArray<{ x: number; z: number }>): void {
    this.spots = positions.slice(0, 5).map((p, idx) => ({
      id: idx,
      x: p.x,
      z: p.z,
      found: false,
    }));
    this.active = this.spots.length > 0;
  }

  stop(): void {
    this.active = false;
  }

  getFoundCount(): number {
    return this.spots.filter((s) => s.found).length;
  }

  getWarmthSignal(playerX: number, playerZ: number): BerryWarmthSignal {
    let nearest: BerrySpot | null = null;
    let bestDist = Infinity;

    for (const s of this.spots) {
      if (s.found) continue;
      const d = Math.hypot(s.x - playerX, s.z - playerZ);
      if (d < bestDist) {
        bestDist = d;
        nearest = s;
      }
    }

    if (!nearest) {
      return { nearestDist: Infinity, warmth: 0, level: 'cool', nearestSpot: null };
    }

    // 22m+ => 0 (cool), <= 3m => 1 (hot)
    const warmth = Math.max(0, Math.min(1, 1 - (bestDist - 3) / 19));
    const level: BerryWarmthLevel = warmth >= 0.72 ? 'hot' : warmth >= 0.36 ? 'warm' : 'cool';
    return { nearestDist: bestDist, warmth, level, nearestSpot: nearest };
  }

  collectNearby(playerX: number, playerZ: number, radius = 2.6): BerryCollectResult {
    const collectedIds: number[] = [];
    if (this.active) {
      for (const s of this.spots) {
        if (s.found) continue;
        if (Math.hypot(s.x - playerX, s.z - playerZ) <= radius) {
          s.found = true;
          collectedIds.push(s.id);
        }
      }
    }
    const foundCount = this.getFoundCount();
    const total = this.spots.length;
    const complete = this.active && total > 0 && foundCount >= total;
    if (complete) {
      this.active = false;
    }
    return { collectedIds, foundCount, total, complete };
  }
}
