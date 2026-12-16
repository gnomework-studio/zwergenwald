import type {
  CompanionAccessoryId,
  CompanionAffinities,
  CompanionCareStyle,
  CompanionElement,
  CompanionFoodId,
  CompanionRecord,
  CompanionSaveState,
  CompanionSpecies,
  CompanionZoneAffinity,
  ZoneId,
} from '../types';
import {
  CARE_STYLE_LEANING_HINTS,
  ELEMENT_AURA_COLORS,
  ELEMENT_LEANING_HINTS,
  ELEMENT_TIE_ORDER,
  getCompanionFood,
  getCompanionForm,
  getFormIdForStage,
  PRESET_COMPANION_NAMES,
  ZONE_TO_AFFINITY,
} from '../data/companions';
import type { EventBus } from '../core/EventBus';

export const EGG_HATCH_SECONDS = 180; // ~3 minutes of active carry time
export const GROWTH_BABY_TO_YOUNG = 120; // ~20-25 min of active play + care
export const GROWTH_YOUNG_TO_GROWN = 240; // ~25-30 min more to Grown
export const MAX_COMPANIONS = 6;

export function getActivePassivePerk(
  rec: Readonly<CompanionRecord> | null,
): 'none' | 'pocket_warmer' | 'flutter_jump' {
  if (!rec || rec.stage === 'egg') return 'none';
  return rec.species === 'wolpertinger' ? 'flutter_jump' : 'pocket_warmer';
}

export interface CompanionLeaningInfo {
  targetElement: CompanionElement;
  targetStyle: CompanionCareStyle;
  auraColor: number;
  hintText: string;
}

export type CompanionMood = 'happy' | 'sleepy' | 'hungry' | 'chilly' | 'bored';

export interface CompanionMoodInfo {
  mood: CompanionMood;
  followSpeedMultiplier: number;
  droopy: boolean;
}

/**
 * Pure deterministic element resolver used at Baby -> Young evolution.
 * - Rare 'aurora' unlocks when at least 4 of 5 elements are >= 10 and well balanced.
 * - Otherwise picks highest affinity with deterministic tie-break order:
 *   forest > frost > water > sky > cozy.
 */
export function resolveEvolutionElement(affinities: CompanionAffinities): CompanionElement {
  const ranked = ELEMENT_TIE_ORDER.map((el) => ({
    el,
    val: Math.max(0, affinities[el] ?? 0),
  })).sort((a, b) => {
    if (b.val !== a.val) return b.val - a.val;
    return ELEMENT_TIE_ORDER.indexOf(a.el) - ELEMENT_TIE_ORDER.indexOf(b.el);
  });

  const highest = ranked[0].val;
  const fourth = ranked[3].val;
  if (fourth >= 10 && highest - fourth <= Math.max(8, highest * 0.25)) {
    return 'aurora';
  }

  return ranked[0].el;
}

/**
 * Pure deterministic care-style resolver used at Young -> Grown evolution.
 * Tie-break favors 'fluffy' (well-fed & cozy) deterministically.
 */
export function resolveCareStyle(carePoints: {
  fluffy: number;
  sleek: number;
}): CompanionCareStyle {
  return carePoints.fluffy >= carePoints.sleek ? 'fluffy' : 'sleek';
}

export function getEggCrackLevel(carrySeconds: number): 0 | 1 | 2 {
  const ratio = carrySeconds / EGG_HATCH_SECONDS;
  if (ratio >= 0.75) return 2;
  if (ratio >= 0.4) return 1;
  return 0;
}

export function getCompanionMood(c: Readonly<CompanionRecord>): CompanionMoodInfo {
  if (c.stage === 'egg') {
    return { mood: 'happy', followSpeedMultiplier: 1.0, droopy: false };
  }
  const { hunger, energy, fun, cozy } = c.meters;
  const lowest = Math.min(hunger, energy, fun, cozy);
  if (lowest >= 24) {
    return { mood: 'happy', followSpeedMultiplier: 1.0, droopy: false };
  }
  let mood: CompanionMood = 'sleepy';
  if (energy === lowest) mood = 'sleepy';
  else if (hunger === lowest) mood = 'hungry';
  else if (cozy === lowest) mood = 'chilly';
  else mood = 'bored';
  return { mood, followSpeedMultiplier: 0.7, droopy: true };
}

export function getCompanionLeaning(c: Readonly<CompanionRecord>): CompanionLeaningInfo {
  const targetElement: CompanionElement =
    c.element ?? resolveEvolutionElement(c.affinities);
  const targetStyle: CompanionCareStyle =
    c.careStyle ?? resolveCareStyle(c.carePoints);
  const auraColor = ELEMENT_AURA_COLORS[targetElement];

  if (c.stage === 'egg') {
    const pct = Math.min(99, Math.round((c.eggCarrySeconds / EGG_HATCH_SECONDS) * 100));
    const hintText =
      pct >= 75
        ? 'The speckled egg is wobbling with tiny cracks—almost ready to hatch!'
        : pct >= 40
          ? 'You can hear happy little chirps inside the warm speckled egg!'
          : 'Carry the speckled egg on your snowy walk—warmth and gentle pets help it hatch!';
    return { targetElement: 'forest', targetStyle: 'fluffy', auraColor: 0xffe49e, hintText };
  }

  if (c.stage === 'baby') {
    const totalAff =
      c.affinities.forest +
      c.affinities.frost +
      c.affinities.water +
      c.affinities.sky +
      c.affinities.cozy;
    const hintText =
      totalAff < 4
        ? `${c.name} is wide-eyed and curious about all of Tannheimer Tal!`
        : `${c.name} ${ELEMENT_LEANING_HINTS[targetElement]}`;
    return { targetElement, targetStyle, auraColor, hintText };
  }

  if (c.stage === 'young') {
    const hintText = `${c.name} ${CARE_STYLE_LEANING_HINTS[targetStyle]}`;
    return { targetElement, targetStyle, auraColor, hintText };
  }

  const form = getCompanionForm(c.formId);
  return {
    targetElement,
    targetStyle,
    auraColor,
    hintText: `${c.name} is a happy ${form.germanName} (${form.englishSubtitle})!`,
  };
}

export function sanitizeCompanionName(raw: string): string {
  const trimmed = raw.replace(/\s+/g, ' ').trim().slice(0, 14);
  return trimmed.length > 0 ? trimmed : PRESET_COMPANION_NAMES[0];
}

function clamp100(v: number): number {
  return Math.max(0, Math.min(100, v));
}

export interface CompanionHost {
  getCompanionState(): CompanionSaveState;
  getPlaytimeSeconds(): number;
  getValleyBeaconCount(): number;
  persistDiscrete(reason: string): void;
  markDirtyForPeriodicSave(): void;
  collectStamp?: (stampId: string, label: string) => boolean;
  onCompanionMiniGameComplete?: (gameId: 'fetch' | 'berry_hunt' | 'echo_song' | 'hide_and_seek') => void;
  onCompanionCareAction?: () => void;
}

/**
 * Manages Waldfreund lifecycle (egg -> baby -> young -> grown), cozy playtime-only
 * care meters, affinities, deterministic evolution, and parent debug helpers.
 */
export class CompanionManager {
  private readonly host: CompanionHost;
  private readonly bus: EventBus;
  private lastPetGrowthTime = -999;
  private lastWarmGrowthTime = -999;
  private lastNapGrowthTime = -999;
  private nappingTimer = 0;

  constructor(host: CompanionHost, bus: EventBus) {
    this.host = host;
    this.bus = bus;
  }

  getState(): Readonly<CompanionSaveState> {
    return this.host.getCompanionState();
  }

  getActive(): CompanionRecord | null {
    const st = this.host.getCompanionState();
    if (!st.activeId) return null;
    return st.owned.find((c) => c.id === st.activeId) ?? null;
  }

  getCottageCompanions(): CompanionRecord[] {
    const st = this.host.getCompanionState();
    return st.owned.filter((c) => c.id !== st.activeId);
  }

  setActiveCompanion(companionId: string): boolean {
    const st = this.host.getCompanionState();
    const target = st.owned.find((c) => c.id === companionId);
    if (!target || st.activeId === companionId) return false;
    st.activeId = companionId;
    this.nappingTimer = 0;
    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('companionCareVisual', { kind: 'hearts' });
    this.bus.emit('toast', {
      message: `🐾 ${target.name} hops up happily to walk with you!`,
      duration: 3400,
    });
    this.host.persistDiscrete('companion_swapped');
    return true;
  }

  equipAccessory(accessory: CompanionAccessoryId): boolean {
    const active = this.getActive();
    if (!active || active.stage === 'egg') return false;
    if (active.accessory === accessory) return false;
    const st = this.host.getCompanionState();
    if (!st.unlockedAccessories.includes(accessory)) {
      st.unlockedAccessories.push(accessory);
    }
    active.accessory = accessory;
    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('companionCareVisual', { kind: 'hearts' });
    this.host.persistDiscrete('companion_equip_accessory');
    return true;
  }

  private unlockAccessory(accessory: CompanionAccessoryId): void {
    const st = this.host.getCompanionState();
    if (!st.unlockedAccessories.includes(accessory)) {
      st.unlockedAccessories.push(accessory);
    }
  }

  isNapping(): boolean {
    return this.nappingTimer > 0;
  }

  canReceiveEggFromOpa(): boolean {
    const st = this.host.getCompanionState();
    if (this.host.getValleyBeaconCount() < 1) return false;
    if (st.owned.length >= MAX_COMPANIONS) return false;
    if (st.owned.length === 0) return true;
    // After raising a companion to Grown, Opa Wastl can offer another egg (if none is currently un-grown)
    return st.owned.every((c) => c.stage === 'grown');
  }

  canClaimWolpertingerEgg(): boolean {
    const st = this.host.getCompanionState();
    if (st.owned.length >= MAX_COMPANIONS) return false;
    if (!st.owned.some((c) => c.species === 'wolpertinger')) return true;
    return st.owned.every((c) => c.stage === 'grown');
  }

  giveEgg(species: CompanionSpecies = 'tatzelwurm'): CompanionRecord | null {
    const st = this.host.getCompanionState();
    if (st.owned.length >= MAX_COMPANIONS) return null;

    const index = st.eggsReceived + 1;
    const isWolp = species === 'wolpertinger';
    const eggFormId = isWolp ? 'wolp_egg' : 'egg';
    const rec: CompanionRecord = {
      id: `waldfreund_${index}_${Math.floor(this.host.getPlaytimeSeconds())}`,
      species,
      name: isWolp ? 'Feathered Egg' : 'Speckled Egg',
      stage: 'egg',
      formId: eggFormId,
      element: null,
      careStyle: null,
      eggCarrySeconds: 0,
      growthPoints: 0,
      meters: { hunger: 85, energy: 88, fun: 86, cozy: 88 },
      affinities: { forest: 0, frost: 0, water: 0, sky: 0, cozy: 0 },
      carePoints: { fluffy: 0, sleek: 0 },
      accessory: 'none',
      hatchedAtPlaytime: 0,
    };
    st.owned.push(rec);
    st.activeId = rec.id;
    st.eggsReceived = index;
    if (!st.discoveredForms.includes(eggFormId)) {
      st.discoveredForms.push(eggFormId);
    }

    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('companionEggReceived', { companionId: rec.id });
    this.bus.emit('toast', {
      message: isWolp
        ? '🪶 Found a Silver-Feathered Wolpertinger Egg! Carry it in the snow to hatch it!'
        : '🥚 Opa Wastl gave you a speckled egg! Carry it around in the snow to hatch it!',
      duration: 3600,
    });
    this.host.persistDiscrete('companion_egg_received');
    return rec;
  }

  onAlpenhornHeard(): void {
    const active = this.getActive();
    if (!active) return;
    if (active.stage === 'egg') {
      active.eggCarrySeconds += 8;
      if (active.eggCarrySeconds >= EGG_HATCH_SECONDS) {
        this.hatchActiveEgg();
        return;
      }
      this.bus.emit('companionCareVisual', { kind: 'hearts' });
      this.host.markDirtyForPeriodicSave();
      return;
    }
    this.nappingTimer = 0;
    active.meters.fun = clamp100(active.meters.fun + 8);
    this.bus.emit('companionCareVisual', { kind: 'hearts' });
    this.host.markDirtyForPeriodicSave();
  }

  /**
   * Called each active simulation step (only while unpaused).
   * Mutates meters & affinities in memory without writing to localStorage every frame;
   * calls persistDiscrete only if an egg hatches or companion evolves.
   */
  tickActivePlay(
    dt: number,
    zone: ZoneId,
    opts: {
      inBakery?: boolean;
      nearWarmth?: boolean;
      isMoving?: boolean;
      isSleddingOrGliding?: boolean;
    } = {},
  ): void {
    const active = this.getActive();
    if (!active || dt <= 0) return;

    if (this.nappingTimer > 0) {
      this.nappingTimer = Math.max(0, this.nappingTimer - dt);
      active.meters.energy = clamp100(active.meters.energy + dt * 5.0);
      active.meters.cozy = clamp100(active.meters.cozy + dt * 2.5);
    }

    if (active.stage === 'egg') {
      const rate = opts.nearWarmth ? 1.5 : 1.0;
      const prevCrack = getEggCrackLevel(active.eggCarrySeconds);
      active.eggCarrySeconds += dt * rate;
      const nextCrack = getEggCrackLevel(active.eggCarrySeconds);
      if (nextCrack > prevCrack) {
        this.bus.emit('sfx', { name: 'eggCrack' });
        this.bus.emit('toast', {
          message:
            nextCrack === 1
              ? '🥚 Wiggle! Your egg just gave a cozy little tap!'
              : '🥚 Crack! Your egg is almost ready to hatch!',
          duration: 3000,
        });
      }
      if (active.eggCarrySeconds >= EGG_HATCH_SECONDS) {
        this.hatchActiveEgg();
        return;
      }
      this.host.markDirtyForPeriodicSave();
      return;
    }

    // Gentle playtime-only meter decay (never while app is closed, never harmful)
    active.meters.hunger = clamp100(active.meters.hunger - dt * 0.055);
    if (this.nappingTimer <= 0) {
      active.meters.energy = clamp100(active.meters.energy - dt * 0.042);
    }
    active.meters.fun = clamp100(active.meters.fun - dt * 0.048);
    if (opts.nearWarmth) {
      active.meters.cozy = clamp100(active.meters.cozy + dt * 4.2);
    } else {
      active.meters.cozy = clamp100(active.meters.cozy - dt * 0.038);
    }

    // Gentle zone affinity & care-style accumulation while exploring
    const zoneAffinity: CompanionZoneAffinity = opts.inBakery
      ? 'cozy'
      : ZONE_TO_AFFINITY[zone];
    const moveBoost = opts.isMoving ? 1.25 : 0.45;
    active.affinities[zoneAffinity] += dt * 0.16 * moveBoost;

    if (opts.isSleddingOrGliding) {
      active.carePoints.sleek += dt * 0.35;
      active.meters.fun = clamp100(active.meters.fun + dt * 1.4);
    } else if (opts.nearWarmth) {
      active.carePoints.fluffy += dt * 0.12;
    }

    // Passive growth from exploring together (if not already grown)
    if (active.stage !== 'grown') {
      const happyBonus = getCompanionMood(active).droopy ? 0.65 : 1.0;
      active.growthPoints += dt * 0.05 * happyBonus;
      if (this.checkAndApplyEvolution(active)) {
        return;
      }
    }

    this.host.markDirtyForPeriodicSave();
  }

  hatchActiveEgg(): boolean {
    const active = this.getActive();
    if (!active || active.stage !== 'egg') return false;

    const isWolp = active.species === 'wolpertinger';
    const babyForm = isWolp ? 'wolp_baby' : 'baby_wurmchen';
    active.stage = 'baby';
    active.formId = babyForm;
    active.name = isWolp ? 'Wolpi' : PRESET_COMPANION_NAMES[0];
    active.eggCarrySeconds = EGG_HATCH_SECONDS;
    active.hatchedAtPlaytime = this.host.getPlaytimeSeconds();
    active.meters = { hunger: 85, energy: 90, fun: 90, cozy: 90 };

    const st = this.host.getCompanionState();
    if (!st.discoveredForms.includes(babyForm)) {
      st.discoveredForms.push(babyForm);
    }
    this.unlockAccessory('tyrolean_hat');

    this.bus.emit('sfx', { name: 'companionEvolve' });
    this.bus.emit('companionCareVisual', { kind: 'sparkle' });
    this.bus.emit('companionHatched', { companionId: active.id });
    this.host.persistDiscrete('companion_hatched');
    return true;
  }

  renameActive(newName: string): boolean {
    const active = this.getActive();
    if (!active) return false;
    active.name = sanitizeCompanionName(newName);
    this.host.persistDiscrete('companion_renamed');
    return true;
  }

  feed(foodId: CompanionFoodId): boolean {
    const active = this.getActive();
    if (!active || active.stage === 'egg') return false;
    const food = getCompanionFood(foodId);

    this.nappingTimer = 0;
    active.meters.hunger = clamp100(active.meters.hunger + food.hunger);
    active.meters.energy = clamp100(active.meters.energy + food.energy);
    active.meters.fun = clamp100(active.meters.fun + food.fun);
    active.meters.cozy = clamp100(active.meters.cozy + food.cozy);

    for (const [el, pts] of Object.entries(food.affinity)) {
      if (typeof pts === 'number') {
        active.affinities[el as CompanionZoneAffinity] += pts;
      }
    }
    active.carePoints[food.careStyle] += food.carePoints;
    active.growthPoints += food.growthPoints;

    this.bus.emit('sfx', { name: 'companionMunch' });
    this.bus.emit('companionCareVisual', { kind: 'eat' });
    this.host.onCompanionCareAction?.();
    if (!this.checkAndApplyEvolution(active)) {
      this.host.persistDiscrete('companion_feed');
    }
    return true;
  }

  pet(): boolean {
    const active = this.getActive();
    if (!active) return false;

    const now = this.host.getPlaytimeSeconds();
    if (active.stage === 'egg') {
      active.eggCarrySeconds += 12;
      this.bus.emit('sfx', { name: 'eggCrack' });
      this.bus.emit('companionCareVisual', { kind: 'hearts' });
      if (active.eggCarrySeconds >= EGG_HATCH_SECONDS) {
        this.hatchActiveEgg();
      } else {
        this.host.persistDiscrete('companion_pet_egg');
      }
      return true;
    }

    active.meters.fun = clamp100(active.meters.fun + 16);
    active.meters.cozy = clamp100(active.meters.cozy + 10);
    active.carePoints.fluffy += 3;
    if (now - this.lastPetGrowthTime >= 8) {
      active.growthPoints += 6;
      this.lastPetGrowthTime = now;
    }

    this.bus.emit('sfx', { name: 'companionPurr' });
    this.bus.emit('companionCareVisual', { kind: 'hearts' });
    this.host.onCompanionCareAction?.();
    if (!this.checkAndApplyEvolution(active)) {
      this.host.persistDiscrete('companion_pet');
    }
    return true;
  }

  warmUp(): boolean {
    const active = this.getActive();
    if (!active) return false;

    const now = this.host.getPlaytimeSeconds();
    if (active.stage === 'egg') {
      active.eggCarrySeconds += 18;
      this.bus.emit('sfx', { name: 'lanternIgnite' });
      this.bus.emit('companionCareVisual', { kind: 'warm' });
      if (active.eggCarrySeconds >= EGG_HATCH_SECONDS) {
        this.hatchActiveEgg();
      } else {
        this.host.persistDiscrete('companion_warm_egg');
      }
      return true;
    }

    active.meters.cozy = clamp100(active.meters.cozy + 32);
    active.meters.energy = clamp100(active.meters.energy + 8);
    active.affinities.cozy += 3;
    active.carePoints.fluffy += 4;
    if (now - this.lastWarmGrowthTime >= 10) {
      active.growthPoints += 5;
      this.lastWarmGrowthTime = now;
    }

    this.bus.emit('sfx', { name: 'companionPurr' });
    this.bus.emit('companionCareVisual', { kind: 'warm' });
    this.host.onCompanionCareAction?.();
    if (!this.checkAndApplyEvolution(active)) {
      this.host.persistDiscrete('companion_warm');
    }
    return true;
  }

  nap(): boolean {
    const active = this.getActive();
    if (!active || active.stage === 'egg') return false;

    const now = this.host.getPlaytimeSeconds();
    this.nappingTimer = 12; // Curled up with Zzz for 12s (cancels automatically if player walks far or feeds)
    active.meters.energy = clamp100(active.meters.energy + 36);
    active.meters.cozy = clamp100(active.meters.cozy + 14);
    active.carePoints.fluffy += 4;
    if (now - this.lastNapGrowthTime >= 12) {
      active.growthPoints += 6;
      this.lastNapGrowthTime = now;
    }

    this.bus.emit('sfx', { name: 'companionPurr' });
    this.bus.emit('companionCareVisual', { kind: 'nap' });
    this.host.onCompanionCareAction?.();
    if (!this.checkAndApplyEvolution(active)) {
      this.host.persistDiscrete('companion_nap');
    }
    return true;
  }

  wakeUp(): void {
    this.nappingTimer = 0;
  }

  addGrowthPoints(points: number, careStyleBonus?: CompanionCareStyle): boolean {
    const active = this.getActive();
    if (!active || active.stage === 'egg') return false;
    active.growthPoints = Math.max(0, active.growthPoints + points);
    if (careStyleBonus) {
      active.carePoints[careStyleBonus] += Math.max(1, Math.round(points * 0.25));
    }
    if (!this.checkAndApplyEvolution(active)) {
      this.host.persistDiscrete('companion_growth_added');
    }
    return true;
  }

  completeMiniGame(
    gameId: 'fetch' | 'berry_hunt' | 'echo_song' | 'hide_and_seek',
    stampId: string,
    stampLabel: string,
    growthBonus = 28,
  ): boolean {
    const active = this.getActive();
    if (!active || active.stage === 'egg') return false;

    const st = this.host.getCompanionState();
    st.miniGameCounts[gameId] = (st.miniGameCounts[gameId] ?? 0) + 1;
    this.unlockAccessory('bell_collar');

    active.meters.fun = clamp100(active.meters.fun + 32);
    active.meters.cozy = clamp100(active.meters.cozy + 12);
    active.carePoints.sleek += 10;
    active.growthPoints += growthBonus;

    this.bus.emit('companionCareVisual', { kind: 'hearts' });
    this.host.collectStamp?.(stampId, stampLabel);
    this.host.onCompanionMiniGameComplete?.(gameId);
    if (!this.checkAndApplyEvolution(active)) {
      this.host.persistDiscrete(`companion_minigame_${gameId}`);
    }
    return true;
  }

  checkAndApplyEvolution(rec: CompanionRecord): boolean {
    if (rec.stage === 'baby' && rec.growthPoints >= GROWTH_BABY_TO_YOUNG) {
      return this.applyEvolution(rec);
    }
    if (rec.stage === 'young' && rec.growthPoints >= GROWTH_YOUNG_TO_GROWN) {
      return this.applyEvolution(rec);
    }
    return false;
  }

  forceEvolveActive(): boolean {
    const active = this.getActive();
    if (!active) return false;
    if (active.stage === 'egg') {
      return this.hatchActiveEgg();
    }
    if (active.stage === 'grown') return false;
    if (active.stage === 'baby' && active.growthPoints < GROWTH_BABY_TO_YOUNG) {
      active.growthPoints = GROWTH_BABY_TO_YOUNG;
    } else if (active.stage === 'young' && active.growthPoints < GROWTH_YOUNG_TO_GROWN) {
      active.growthPoints = GROWTH_YOUNG_TO_GROWN;
    }
    return this.applyEvolution(active);
  }

  private applyEvolution(rec: CompanionRecord): boolean {
    const fromStage = rec.stage;
    if (rec.species === 'wolpertinger') {
      if (rec.stage === 'baby') {
        const element = resolveEvolutionElement(rec.affinities);
        rec.stage = 'grown';
        rec.element = element;
        rec.careStyle = null;
        rec.formId = getFormIdForStage('grown', element, null, 'wolpertinger');
        this.unlockAccessory('matching_scarf');
        this.unlockAccessory('edelweiss_crown');
      } else {
        return false;
      }
    } else if (rec.stage === 'baby') {
      const element = resolveEvolutionElement(rec.affinities);
      rec.stage = 'young';
      rec.element = element;
      rec.formId = getFormIdForStage('young', element, null, 'tatzelwurm');
      this.unlockAccessory('matching_scarf');
    } else if (rec.stage === 'young') {
      const element = rec.element ?? resolveEvolutionElement(rec.affinities);
      const style = resolveCareStyle(rec.carePoints);
      rec.stage = 'grown';
      rec.element = element;
      rec.careStyle = style;
      rec.formId = getFormIdForStage('grown', element, style, 'tatzelwurm');
      this.unlockAccessory('edelweiss_crown');
    } else {
      return false;
    }

    const st = this.host.getCompanionState();
    if (!st.discoveredForms.includes(rec.formId)) {
      st.discoveredForms.push(rec.formId);
    }

    const form = getCompanionForm(rec.formId);
    this.bus.emit('sfx', { name: 'companionEvolve' });
    this.bus.emit('companionCareVisual', { kind: 'sparkle' });
    this.bus.emit('companionEvolved', {
      companionId: rec.id,
      name: rec.name,
      fromStage,
      toStage: rec.stage,
      formId: rec.formId,
      germanName: form.germanName,
      englishSubtitle: form.englishSubtitle,
    });
    this.host.persistDiscrete('companion_evolved');
    return true;
  }

  // --- Hidden Parent Debug Panel Helpers ---
  debugSetElementAffinity(target: CompanionElement): boolean {
    const active = this.getActive();
    if (!active) return false;
    if (target === 'aurora') {
      active.affinities = { forest: 20, frost: 20, water: 20, sky: 20, cozy: 20 };
    } else {
      active.affinities = { forest: 0, frost: 0, water: 0, sky: 0, cozy: 0 };
      active.affinities[target] = 40;
    }
    if (active.species === 'wolpertinger' && active.stage === 'grown') {
      active.element = target;
      active.formId = getFormIdForStage('grown', target, null, 'wolpertinger');
      const st = this.host.getCompanionState();
      if (!st.discoveredForms.includes(active.formId)) st.discoveredForms.push(active.formId);
    } else if (active.stage === 'young') {
      // Allow re-previewing element while testing Young stage
      active.element = target;
      active.formId = getFormIdForStage('young', target, null, active.species);
      const st = this.host.getCompanionState();
      if (!st.discoveredForms.includes(active.formId)) st.discoveredForms.push(active.formId);
    }
    this.host.persistDiscrete('debug_affinity');
    return true;
  }

  debugSetCareStyle(style: CompanionCareStyle): boolean {
    const active = this.getActive();
    if (!active) return false;
    active.carePoints =
      style === 'fluffy' ? { fluffy: 50, sleek: 5 } : { fluffy: 5, sleek: 50 };
    if (active.stage === 'grown') {
      const el = active.element ?? resolveEvolutionElement(active.affinities);
      active.careStyle = style;
      active.formId = getFormIdForStage('grown', el, style);
      const st = this.host.getCompanionState();
      if (!st.discoveredForms.includes(active.formId)) st.discoveredForms.push(active.formId);
    }
    this.host.persistDiscrete('debug_care_style');
    return true;
  }

  debugSetMeters(level: number): boolean {
    const active = this.getActive();
    if (!active) return false;
    const v = clamp100(level);
    active.meters = { hunger: v, energy: v, fun: v, cozy: v };
    this.host.persistDiscrete('debug_meters');
    return true;
  }
}
