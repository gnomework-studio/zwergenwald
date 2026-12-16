import type { ActiveWishRecord, SaveDataV1, ZoneId } from '../types';
import { ZONES } from '../data/zones';
import { getWishDefinition, WISH_CATALOG, type WishDefinition } from '../data/wishes';
import type { EventBus } from '../core/EventBus';

export interface ActiveGoalView {
  text: string;
  icon: string;
  targetZone: ZoneId | null;
  targetGnomeId?: string;
  isWish: boolean;
  isCarryingParcel: boolean;
  progress?: number;
  targetCount?: number;
}

export interface WishHost {
  getState(): SaveDataV1;
  earnSnowflakes(amount: number, reason: string, silentToast?: boolean): number;
  persistDiscrete(reason: string): void;
  addCompanionJoy?(growthBonus: number): void;
}

/**
 * Manages the rotating Gnome Wishes loop, non-repeating deck selection,
 * delivery parcel state, Lost Ornament progress, and the active Goal Pill summary.
 */
export class WishManager {
  private readonly host: WishHost;
  private readonly bus: EventBus;

  constructor(host: WishHost, bus: EventBus) {
    this.host = host;
    this.bus = bus;
  }

  getActiveWishDef(): WishDefinition | null {
    const aw = this.host.getState().activeWish;
    if (!aw) return null;
    return getWishDefinition(aw.id) ?? null;
  }

  /** Ensures an active wish exists once Berti's Trail Sign is thawed. */
  ensureActiveWish(): WishDefinition | null {
    const s = this.host.getState();
    if (!s.trailSignThawed) return null;
    const existing = this.getActiveWishDef();
    if (existing) return existing;
    return this.rollNextWish(false);
  }

  /** Picks a fresh eligible wish that avoids recent repeats and prefers variety of kinds. */
  rollNextWish(announce = true): WishDefinition | null {
    const s = this.host.getState();
    if (!s.trailSignThawed) return null;

    const currentId = s.activeWish?.id ?? null;
    const eligible = WISH_CATALOG.filter((w) => !w.isEligible || w.isEligible(s));
    if (eligible.length === 0) return null;

    // Avoid repeating any of the last 4 wishes or the current wish
    const recent = new Set(s.recentWishIds.slice(-4));
    if (currentId) recent.add(currentId);
    let pool = eligible.filter((w) => !recent.has(w.id));
    if (pool.length === 0) {
      pool = eligible.filter((w) => w.id !== currentId);
    }
    if (pool.length === 0) pool = eligible;

    // Deterministic-friendly variety rotation mixed with playtime
    const seed = Math.abs(
      Math.floor(s.wishesCompleted * 7 + s.recentWishIds.length * 3 + s.playtimeSeconds * 0.13),
    );
    const chosen = pool[seed % pool.length];

    const record: ActiveWishRecord = {
      id: chosen.id,
      progress: 0,
      pickedUp: false,
    };
    s.activeWish = record;
    this.host.persistDiscrete('wish_assigned');

    if (announce) {
      this.bus.emit('toast', {
        message: `${chosen.icon} New Wish: ${chosen.title} (+${chosen.rewardSnowflakes} ❄️)`,
        duration: 3200,
      });
    }
    return chosen;
  }

  skipActiveWish(): WishDefinition | null {
    const s = this.host.getState();
    if (s.activeWish) {
      s.recentWishIds = [...s.recentWishIds.filter((id) => id !== s.activeWish!.id), s.activeWish.id].slice(-8);
    }
    return this.rollNextWish(true);
  }

  /** Called whenever Seppi talks to a gnome — handles Special Delivery pick-ups & drop-offs! */
  onGnomeTalked(gnomeId: string): { handled: boolean; completed: boolean } {
    const s = this.host.getState();
    const aw = s.activeWish;
    const def = this.getActiveWishDef();
    if (!aw || !def || def.kind !== 'delivery') {
      return { handled: false, completed: false };
    }

    if (!aw.pickedUp && def.fromGnomeId === gnomeId) {
      aw.pickedUp = true;
      this.bus.emit('sfx', { name: 'collect' });
      const destZoneName = def.toZone ? ZONES[def.toZone].name : 'the valley';
      this.bus.emit('toast', {
        message: `${def.icon} Picked up ${def.parcelLabel}! Deliver it to ${def.toGnomeName} in ${destZoneName}!`,
        duration: 3400,
      });
      this.host.persistDiscrete('wish_parcel_pickup');
      return { handled: true, completed: false };
    }

    if (aw.pickedUp && def.toGnomeId === gnomeId) {
      this.completeActiveWish();
      return { handled: true, completed: true };
    }

    return { handled: false, completed: false };
  }

  /** Called when collecting a Lost Ornament in the active wish's zone. */
  onOrnamentCollected(zoneId: ZoneId): boolean {
    const s = this.host.getState();
    const aw = s.activeWish;
    const def = this.getActiveWishDef();
    if (!aw || !def || def.kind !== 'ornaments' || def.zone !== zoneId) return false;
    return this.advanceProgress(1);
  }

  /** Called on gameplay triggers (balloons, sled jumps, baddie jig, pet care/games, encore horn, etc.). */
  onTrigger(
    key: NonNullable<WishDefinition['triggerKey']>,
    zoneId?: ZoneId,
    amount = 1,
  ): boolean {
    const s = this.host.getState();
    const aw = s.activeWish;
    const def = this.getActiveWishDef();
    if (!aw || !def || def.triggerKey !== key) return false;
    if (def.zone !== 'any' && zoneId && def.zone !== zoneId) return false;
    return this.advanceProgress(amount);
  }

  private advanceProgress(delta: number): boolean {
    const s = this.host.getState();
    const aw = s.activeWish;
    const def = this.getActiveWishDef();
    if (!aw || !def) return false;

    aw.progress = Math.min(def.targetCount, aw.progress + delta);
    if (aw.progress >= def.targetCount) {
      this.completeActiveWish();
      return true;
    }
    this.bus.emit('sfx', { name: 'collect' });
    this.host.persistDiscrete('wish_progress');
    return true;
  }

  private completeActiveWish(): void {
    const s = this.host.getState();
    const def = this.getActiveWishDef();
    if (!def) return;

    s.wishesCompleted += 1;
    s.recentWishIds = [...s.recentWishIds.filter((id) => id !== def.id), def.id].slice(-8);
    s.activeWish = null;

    this.host.earnSnowflakes(def.rewardSnowflakes, `wish:${def.id}`, true);
    this.host.addCompanionJoy?.(def.kind === 'ornaments' ? 14 : 10);
    this.bus.emit('sfx', { name: 'beaconFanfare' });
    this.bus.emit('wishCompleted', {
      wishId: def.id,
      title: def.title,
      reward: def.rewardSnowflakes,
    });
    this.bus.emit('toast', {
      message: `✨ Wish Complete: ${def.title}! +${def.rewardSnowflakes} ❄️ Snowflakes!`,
      duration: 3600,
    });

    // Queue up the next cozy wish immediately so there is always a gentle breadcrumb ready!
    this.rollNextWish(false);
  }

  isCarryingParcel(): boolean {
    const aw = this.host.getState().activeWish;
    const def = this.getActiveWishDef();
    return Boolean(aw && def && def.kind === 'delivery' && aw.pickedUp);
  }

  /** Returns the concise 1-line goal shown in the tappable Goal Pill below the compass. */
  getGoalView(): ActiveGoalView {
    const s = this.host.getState();

    // Gentle Act I onboarding before Wishes unlock
    if (!s.unlockedItems.lantern) {
      return {
        icon: '🏮',
        text: 'Talk to Opa Wastl for your Lantern',
        targetZone: 'zwergenwald',
        targetGnomeId: 'opa_wastl',
        isWish: false,
        isCarryingParcel: false,
      };
    }
    if (!s.trailSignThawed) {
      return {
        icon: '🔥',
        text: 'Thaw Berti’s Trail Sign with your Lantern',
        targetZone: 'zwergenwald',
        targetGnomeId: 'berti',
        isWish: false,
        isCarryingParcel: false,
      };
    }

    const def = this.ensureActiveWish();
    const aw = s.activeWish;
    if (def && aw) {
      if (def.kind === 'delivery') {
        if (!aw.pickedUp) {
          const zName = def.fromZone ? ZONES[def.fromZone].name.split(' ')[0] : '';
          return {
            icon: def.icon,
            text: `Pick up ${def.parcelLabel} from ${def.fromGnomeName} (${zName})`,
            targetZone: def.fromZone ?? null,
            targetGnomeId: def.fromGnomeId,
            isWish: true,
            isCarryingParcel: false,
          };
        }
        const zName = def.toZone ? ZONES[def.toZone].name.split(' ')[0] : '';
        return {
          icon: def.icon,
          text: `Deliver ${def.parcelLabel} → ${def.toGnomeName} (${zName})`,
          targetZone: def.toZone ?? null,
          targetGnomeId: def.toGnomeId,
          isWish: true,
          isCarryingParcel: true,
        };
      }

      if (def.kind === 'ornaments') {
        const zName = def.zone !== 'any' ? ZONES[def.zone].name.split(' ')[0] : '';
        return {
          icon: def.icon,
          text: `Find Lost Ornaments in ${zName} (${aw.progress}/${def.targetCount})`,
          targetZone: def.zone === 'any' ? null : def.zone,
          isWish: true,
          isCarryingParcel: false,
          progress: aw.progress,
          targetCount: def.targetCount,
        };
      }

      const suffix = def.targetCount > 1 ? ` (${aw.progress}/${def.targetCount})` : '';
      return {
        icon: def.icon,
        text: `${def.title}${suffix}`,
        targetZone: def.zone === 'any' ? null : def.zone,
        isWish: true,
        isCarryingParcel: false,
        progress: aw.progress,
        targetCount: def.targetCount,
      };
    }

    return {
      icon: '✨',
      text: 'Explore Tannheimer Tal & collect Snowflakes!',
      targetZone: null,
      isWish: false,
      isCarryingParcel: false,
    };
  }
}
