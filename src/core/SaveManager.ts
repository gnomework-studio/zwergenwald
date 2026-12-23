import type {
  ActiveWishRecord,
  CompanionAccessoryId,
  CompanionCareStyle,
  CompanionElement,
  CompanionRecord,
  CompanionSaveState,
  CompanionSpecies,
  CompanionStage,
  DecorationId,
  HatStyle,
  SaveDataV1,
  ScarfStyle,
  ZoneId,
} from '../types';
import { getFormIdForStage } from '../data/companions';

export const SAVE_STORAGE_KEY = 'zwergenwald_save_v1';

const VALID_ZONES: ZoneId[] = [
  'zwergenwald',
  'haldensee',
  'tannheim',
  'vilsalpsee',
  'neunerkoepfle',
  'graen_alm',
  'schattwald',
  'fuessener_joechle',
  'gimpelhaus',
  'rote_flueh',
];
const VALID_HATS: HatStyle[] = [
  'classic',
  'krampus_horns',
  'edelweiss_baker',
  'golden_star',
  'stargazer',
  'frost_tiara',
];
const VALID_SCARVES: ScarfStyle[] = [
  'gold',
  'frost_ice',
  'holly_red',
  'toymaker_stripe',
  'aurora_rainbow',
];
const VALID_SPECIES: CompanionSpecies[] = ['tatzelwurm', 'wolpertinger'];
const VALID_STAGES: CompanionStage[] = ['egg', 'baby', 'young', 'grown'];
const VALID_ELEMENTS: CompanionElement[] = ['forest', 'frost', 'water', 'sky', 'cozy', 'aurora'];
const VALID_CARE_STYLES: CompanionCareStyle[] = ['fluffy', 'sleek'];
const VALID_ACCESSORIES: CompanionAccessoryId[] = [
  'none',
  'tyrolean_hat',
  'bell_collar',
  'matching_scarf',
  'edelweiss_crown',
  'starlight_collar',
  'mini_santa_cap',
];
const VALID_DECORATIONS: DecorationId[] = [
  'candy_arch',
  'cocoa_cart',
  'snowman_band',
  'fairy_canopy',
  'nutcrackers',
  'ice_carousel',
  'pet_playground',
  'aurora_fountain',
];

export function createEmptyCompanionState(): CompanionSaveState {
  return {
    activeId: null,
    owned: [],
    discoveredForms: [],
    unlockedAccessories: ['none'],
    miniGameCounts: {},
    eggsReceived: 0,
  };
}

export function createFreshSave(): SaveDataV1 {
  return {
    version: 6,
    currentZone: 'zwergenwald',
    litBeacons: [],
    foundGnomes: [],
    helpedGnomes: [],
    collectedWarmthIds: [],
    completedMiniGames: [],
    thawedIds: [],
    lebkuchenFoundIds: [],
    pitonsFoundIds: [],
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
      alpenhorn: false,
      climbingAxe: false,
    },
    trailSignThawed: false,
    roteFluehUnlocked: false,
    dwarfCompanionUnlocked: false,
    dwarfCompanionActive: false,
    finaleCompleted: false,
    playtimeSeconds: 0,
    updatedAt: Date.now(),
    companions: createEmptyCompanionState(),
    goldenSnowflakes: 0,
    wishesCompleted: 0,
    activeWish: null,
    recentWishIds: [],
    ownedDecorations: [],
    enabledDecorations: [],
    shopUnlockedCosmetics: [],
    miniGameMedals: {},
  };
}

function clampMeter(v: unknown, fallback = 85): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(100, v));
}

function nonNegNum(v: unknown, fallback = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, v);
}

function sanitizeCompanionRecord(raw: unknown, idx: number): CompanionRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const inferredWolp = typeof o.formId === 'string' && o.formId.startsWith('wolp_');
  const species: CompanionSpecies =
    typeof o.species === 'string' && VALID_SPECIES.includes(o.species as CompanionSpecies)
      ? (o.species as CompanionSpecies)
      : inferredWolp
        ? 'wolpertinger'
        : 'tatzelwurm';
  const stage: CompanionStage =
    typeof o.stage === 'string' && VALID_STAGES.includes(o.stage as CompanionStage)
      ? (o.stage as CompanionStage)
      : 'egg';
  const element: CompanionElement | null =
    typeof o.element === 'string' && VALID_ELEMENTS.includes(o.element as CompanionElement)
      ? (o.element as CompanionElement)
      : null;
  const careStyle: CompanionCareStyle | null =
    typeof o.careStyle === 'string' && VALID_CARE_STYLES.includes(o.careStyle as CompanionCareStyle)
      ? (o.careStyle as CompanionCareStyle)
      : null;
  const accessory: CompanionAccessoryId =
    typeof o.accessory === 'string' &&
    VALID_ACCESSORIES.includes(o.accessory as CompanionAccessoryId)
      ? (o.accessory as CompanionAccessoryId)
      : 'none';

  const metersRaw =
    o.meters && typeof o.meters === 'object' ? (o.meters as Record<string, unknown>) : {};
  const affRaw =
    o.affinities && typeof o.affinities === 'object'
      ? (o.affinities as Record<string, unknown>)
      : {};
  const careRaw =
    o.carePoints && typeof o.carePoints === 'object'
      ? (o.carePoints as Record<string, unknown>)
      : {};

  const id = typeof o.id === 'string' && o.id.trim().length > 0 ? o.id : `waldfreund_${idx + 1}`;
  const rawName = typeof o.name === 'string' ? o.name.trim().slice(0, 14) : '';
  const name =
    rawName.length > 0
      ? rawName
      : stage === 'egg'
        ? species === 'wolpertinger'
          ? 'Feathered Egg'
          : 'Speckled Egg'
        : species === 'wolpertinger'
          ? 'Wolpi'
          : 'Wuschel';
  const formId =
    typeof o.formId === 'string' && o.formId.length > 0
      ? o.formId
      : getFormIdForStage(stage, element, careStyle, species);

  return {
    id,
    species,
    name,
    stage,
    formId,
    element,
    careStyle,
    eggCarrySeconds: nonNegNum(o.eggCarrySeconds, 0),
    growthPoints: nonNegNum(o.growthPoints, 0),
    meters: {
      hunger: clampMeter(metersRaw.hunger, 85),
      energy: clampMeter(metersRaw.energy, 85),
      fun: clampMeter(metersRaw.fun, 85),
      cozy: clampMeter(metersRaw.cozy, 85),
    },
    affinities: {
      forest: nonNegNum(affRaw.forest, 0),
      frost: nonNegNum(affRaw.frost, 0),
      water: nonNegNum(affRaw.water, 0),
      sky: nonNegNum(affRaw.sky, 0),
      cozy: nonNegNum(affRaw.cozy, 0),
    },
    carePoints: {
      fluffy: nonNegNum(careRaw.fluffy, 0),
      sleek: nonNegNum(careRaw.sleek, 0),
    },
    accessory,
    hatchedAtPlaytime: nonNegNum(o.hatchedAtPlaytime, 0),
  };
}

function sanitizeCompanionState(raw: unknown): CompanionSaveState {
  const base = createEmptyCompanionState();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;

  const owned: CompanionRecord[] = [];
  if (Array.isArray(o.owned)) {
    for (let i = 0; i < o.owned.length && owned.length < 6; i++) {
      const rec = sanitizeCompanionRecord(o.owned[i], i);
      if (rec) owned.push(rec);
    }
  }

  const activeId =
    typeof o.activeId === 'string' && owned.some((c) => c.id === o.activeId)
      ? o.activeId
      : owned[0]?.id ?? null;

  const discovered = new Set<string>(
    Array.isArray(o.discoveredForms)
      ? o.discoveredForms.filter((x): x is string => typeof x === 'string')
      : [],
  );
  for (const c of owned) {
    discovered.add(c.formId);
  }

  const unlockedAcc = new Set<CompanionAccessoryId>(['none']);
  if (Array.isArray(o.unlockedAccessories)) {
    for (const a of o.unlockedAccessories) {
      if (typeof a === 'string' && VALID_ACCESSORIES.includes(a as CompanionAccessoryId)) {
        unlockedAcc.add(a as CompanionAccessoryId);
      }
    }
  }

  const miniGameCounts: Record<string, number> = {};
  if (o.miniGameCounts && typeof o.miniGameCounts === 'object') {
    for (const [k, v] of Object.entries(o.miniGameCounts as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        miniGameCounts[k] = Math.floor(v);
      }
    }
  }

  return {
    activeId,
    owned,
    discoveredForms: Array.from(discovered),
    unlockedAccessories: Array.from(unlockedAcc),
    miniGameCounts,
    eggsReceived: Math.max(owned.length, Math.floor(nonNegNum(o.eggsReceived, owned.length))),
  };
}

/**
 * Gracefully migrates any v1, v2, v3, v4, or partial/corrupt save snapshot into the v5 schema
 * without losing any beacons, gnomes, collectibles, wardrobe, companion, or Living Valley progress.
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

  const decorArray = (v: unknown): DecorationId[] =>
    strArray(v).filter((d): d is DecorationId => VALID_DECORATIONS.includes(d as DecorationId));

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

  let activeWish: ActiveWishRecord | null = null;
  if (obj.activeWish && typeof obj.activeWish === 'object') {
    const aw = obj.activeWish as Record<string, unknown>;
    if (typeof aw.id === 'string' && aw.id.trim().length > 0) {
      activeWish = {
        id: aw.id,
        progress: Math.floor(nonNegNum(aw.progress, 0)),
        pickedUp: Boolean(aw.pickedUp),
      };
    }
  }

  const ownedDecorations = decorArray(obj.ownedDecorations);
  const enabledDecorations = decorArray(obj.enabledDecorations).filter((d) =>
    ownedDecorations.includes(d),
  );

  const miniGameMedals: Record<string, 1 | 2 | 3> = {};
  if (obj.miniGameMedals && typeof obj.miniGameMedals === 'object') {
    for (const [k, v] of Object.entries(obj.miniGameMedals as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1) {
        miniGameMedals[k] = Math.max(1, Math.min(3, Math.floor(v))) as 1 | 2 | 3;
      }
    }
  }

  const VALID_SHOP_COSMETICS = ['frost_tiara', 'aurora_rainbow', 'mini_santa_cap'];
  const shopUnlockedCosmetics = strArray(obj.shopUnlockedCosmetics).filter((c) =>
    VALID_SHOP_COSMETICS.includes(c),
  );

  const dwarfCompanionUnlocked = Boolean(obj.dwarfCompanionUnlocked);
  const dwarfCompanionActive =
    dwarfCompanionUnlocked &&
    (typeof obj.dwarfCompanionActive === 'boolean' ? obj.dwarfCompanionActive : true);

  return {
    version: 6,
    currentZone: zone,
    litBeacons: zoneArray(obj.litBeacons),
    foundGnomes: strArray(obj.foundGnomes),
    helpedGnomes: strArray(obj.helpedGnomes),
    collectedWarmthIds: strArray(obj.collectedWarmthIds),
    completedMiniGames: strArray(obj.completedMiniGames),
    thawedIds: strArray(obj.thawedIds),
    lebkuchenFoundIds: strArray(obj.lebkuchenFoundIds),
    pitonsFoundIds: strArray(obj.pitonsFoundIds),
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
      alpenhorn: Boolean(itemsObj.alpenhorn),
      climbingAxe: Boolean(itemsObj.climbingAxe),
    },
    trailSignThawed: Boolean(obj.trailSignThawed),
    roteFluehUnlocked:
      Boolean(obj.roteFluehUnlocked) ||
      zone === 'rote_flueh' ||
      zoneArray(obj.litBeacons).includes('rote_flueh'),
    dwarfCompanionUnlocked,
    dwarfCompanionActive,
    finaleCompleted: Boolean(obj.finaleCompleted),
    playtimeSeconds:
      typeof obj.playtimeSeconds === 'number' && Number.isFinite(obj.playtimeSeconds)
        ? Math.max(0, obj.playtimeSeconds)
        : 0,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
    companions: sanitizeCompanionState(obj.companions),
    goldenSnowflakes: Math.floor(nonNegNum(obj.goldenSnowflakes, 0)),
    wishesCompleted: Math.floor(nonNegNum(obj.wishesCompleted, 0)),
    activeWish,
    recentWishIds: strArray(obj.recentWishIds).slice(-8),
    ownedDecorations,
    enabledDecorations,
    shopUnlockedCosmetics,
    miniGameMedals,
  };
}

/**
 * Validates and parses a pasted JSON save backup string.
 * Returns null if the text is not valid JSON or not an object snapshot.
 */
export function parseBackupSaveJson(jsonText: string): SaveDataV1 | null {
  try {
    const parsed: unknown = JSON.parse(jsonText.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;
    // Require at least one recognized save field so random JSON objects don't wipe progress
    const hasKnownKey =
      'version' in obj ||
      'currentZone' in obj ||
      'litBeacons' in obj ||
      'foundGnomes' in obj ||
      'companions' in obj;
    if (!hasKnownKey) return null;
    return migrateSave(parsed);
  } catch {
    return null;
  }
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

  exportJson(data: Readonly<SaveDataV1>): string {
    return JSON.stringify(data, null, 2);
  }

  clear(): void {
    try {
      this.storage?.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}

/**
 * Returns true if a save contains any player progress worth confirming before erasing.
 */
export function hasSaveProgress(save: Readonly<SaveDataV1> | null | undefined): boolean {
  if (!save) return false;
  return (
    save.playtimeSeconds > 0 ||
    save.currentZone !== 'zwergenwald' ||
    save.litBeacons.length > 0 ||
    save.foundGnomes.length > 0 ||
    save.helpedGnomes.length > 0 ||
    save.collectedWarmthIds.length > 0 ||
    save.stamps.length > 0 ||
    save.scaredBaddies.length > 0 ||
    save.trailSignThawed ||
    save.finaleCompleted ||
    save.gipfelbuchSigned ||
    save.goldenSnowflakes > 0 ||
    save.wishesCompleted > 0 ||
    save.companions.owned.length > 0 ||
    save.ownedDecorations.length > 0 ||
    save.shopUnlockedCosmetics.length > 0 ||
    save.pitonsFoundIds.length > 0 ||
    save.roteFluehUnlocked ||
    save.dwarfCompanionUnlocked ||
    Object.values(save.unlockedItems).some(Boolean) ||
    Object.keys(save.miniGameMedals).length > 0
  );
}
