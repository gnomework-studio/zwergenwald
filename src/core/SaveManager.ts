import type { HatStyle, SaveDataV1, ScarfStyle, ZoneId } from '../types';

export const SAVE_STORAGE_KEY = 'zwergenwald_save_v1';

const VALID_ZONES: ZoneId[] = [
  'zwergenwald',
  'haldensee',
  'tannheim',
  'vilsalpsee',
  'neunerkoepfle',
];
const VALID_HATS: HatStyle[] = ['classic', 'krampus_horns', 'edelweiss_baker', 'golden_star'];
const VALID_SCARVES: ScarfStyle[] = ['gold', 'frost_ice', 'holly_red'];

export function createFreshSave(): SaveDataV1 {
  return {
    version: 2,
    currentZone: 'zwergenwald',
    litBeacons: [],
    foundGnomes: [],
    helpedGnomes: [],
    collectedWarmthIds: [],
    completedMiniGames: [],
    thawedIds: [],
    lebkuchenFoundIds: [],
    stamps: [],
    scaredBaddies: [],
    equippedHat: 'classic',
    equippedScarf: 'gold',
    gipfelbuchSigned: false,
    unlockedItems: {
      lantern: false,
      sled: false,
      lebkuchenGift: false,
      starFlame: false,
    },
    trailSignThawed: false,
    finaleCompleted: false,
    playtimeSeconds: 0,
    updatedAt: Date.now(),
  };
}

/**
 * Gracefully migrates any v1 (or partial/corrupt) save snapshot into the v2 schema
 * without losing any beacons, gnomes, collectibles, or unlocked items.
 */
export function migrateSave(raw: unknown): SaveDataV1 {
  const base = createFreshSave();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const obj = raw as Record<string, unknown>;
  const zone =
    typeof obj.currentZone === 'string' && VALID_ZONES.includes(obj.currentZone as ZoneId)
      ? (obj.currentZone as ZoneId)
      : 'zwergenwald';

  const strArray = (v: unknown): string[] =>
    Array.isArray(v) ? Array.from(new Set(v.filter((x): x is string => typeof x === 'string'))) : [];

  const zoneArray = (v: unknown): ZoneId[] =>
    strArray(v).filter((z): z is ZoneId => VALID_ZONES.includes(z as ZoneId));

  const itemsObj =
    obj.unlockedItems && typeof obj.unlockedItems === 'object'
      ? (obj.unlockedItems as Record<string, unknown>)
      : {};

  const hat =
    typeof obj.equippedHat === 'string' && VALID_HATS.includes(obj.equippedHat as HatStyle)
      ? (obj.equippedHat as HatStyle)
      : 'classic';
  const scarf =
    typeof obj.equippedScarf === 'string' && VALID_SCARVES.includes(obj.equippedScarf as ScarfStyle)
      ? (obj.equippedScarf as ScarfStyle)
      : 'gold';

  return {
    version: 2,
    currentZone: zone,
    litBeacons: zoneArray(obj.litBeacons),
    foundGnomes: strArray(obj.foundGnomes),
    helpedGnomes: strArray(obj.helpedGnomes),
    collectedWarmthIds: strArray(obj.collectedWarmthIds),
    completedMiniGames: strArray(obj.completedMiniGames),
    thawedIds: strArray(obj.thawedIds),
    lebkuchenFoundIds: strArray(obj.lebkuchenFoundIds),
    stamps: strArray(obj.stamps),
    scaredBaddies: strArray(obj.scaredBaddies),
    equippedHat: hat,
    equippedScarf: scarf,
    gipfelbuchSigned: Boolean(obj.gipfelbuchSigned),
    unlockedItems: {
      lantern: Boolean(itemsObj.lantern),
      sled: Boolean(itemsObj.sled),
      lebkuchenGift: Boolean(itemsObj.lebkuchenGift),
      starFlame: Boolean(itemsObj.starFlame),
    },
    trailSignThawed: Boolean(obj.trailSignThawed),
    finaleCompleted: Boolean(obj.finaleCompleted),
    playtimeSeconds:
      typeof obj.playtimeSeconds === 'number' && Number.isFinite(obj.playtimeSeconds)
        ? Math.max(0, obj.playtimeSeconds)
        : 0,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
  };
}

export class SaveManager {
  private storage: Storage | undefined;

  constructor(storage?: Storage) {
    this.storage = storage ?? globalThis.localStorage;
  }

  hasSave(): boolean {
    try {
      return Boolean(this.storage?.getItem(SAVE_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  load(): SaveDataV1 {
    try {
      const raw = this.storage?.getItem(SAVE_STORAGE_KEY);
      if (!raw) return createFreshSave();
      return migrateSave(JSON.parse(raw));
    } catch {
      return createFreshSave();
    }
  }

  save(data: SaveDataV1): void {
    try {
      const payload: SaveDataV1 = { ...data, updatedAt: Date.now() };
      this.storage?.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Gracefully ignore storage restrictions
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
