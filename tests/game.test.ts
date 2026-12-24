import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HeightmapTerrain } from '../src/world/HeightmapTerrain';
import { CollisionWorld } from '../src/world/CollisionWorld';
import {
  createFreshSave,
  hasSaveProgress,
  migrateSave,
  parseBackupSaveJson,
  SaveManager,
} from '../src/core/SaveManager';
import {
  blurButtonOnGameplayResume,
  resolveNewGameRequest,
  stepResetConfirmChoice,
  updateConfirmReleaseGate,
} from '../src/ui/GameUI';
import { isUiControlFocused, shouldPreventDefaultForKey } from '../src/core/InputManager';
import { EventBus } from '../src/core/EventBus';
import { QuestManager } from '../src/gameplay/QuestManager';
import {
  EGG_HATCH_SECONDS,
  getActivePassivePerk,
  getCompanionLeaning,
  getCompanionMood,
  GROWTH_BABY_TO_YOUNG,
  GROWTH_YOUNG_TO_GROWN,
  MAX_COMPANIONS,
  resolveCareStyle,
  resolveEvolutionElement,
  sanitizeCompanionName,
} from '../src/gameplay/CompanionManager';
import { COMPANION_FORMS } from '../src/data/companions';
import { createCompanionRig } from '../src/assets/builders/CompanionMesh';
import { AlpenhornSystem } from '../src/gameplay/AlpenhornSystem';
import { FetchLogic } from '../src/gameplay/minigames/FetchLogic';
import { BerryHuntLogic } from '../src/gameplay/minigames/BerryHuntLogic';
import { ECHO_SONG_ROUNDS, EchoSongLogic } from '../src/gameplay/minigames/EchoSongLogic';
import { HideAndSeekLogic } from '../src/gameplay/minigames/HideAndSeekLogic';
import { BELL_ROUNDS, BellChimesLogic } from '../src/gameplay/minigames/BellChimesLogic';
import { buildGnomeDialogue } from '../src/data/dialogues';
import { GNOMES } from '../src/data/gnomes';
import {
  computeSnowballVelocity,
  sampleBallisticPoint,
  SNOWBALL_GRAVITY,
  SnowballSystem,
  solveBallisticThrow,
} from '../src/gameplay/SnowballSystem';
import { ZoneBaddie } from '../src/gameplay/ZoneBaddie';
import { PlayerController } from '../src/gameplay/PlayerController';
import { ParticleSystem, SnowTrailSystem } from '../src/rendering/SnowTrailSystem';
import { FinaleDirector } from '../src/core/FinaleDirector';
import { CameraRig } from '../src/rendering/CameraRig';
import { GuidingFirefly } from '../src/rendering/GuidingFirefly';
import {
  computeOcclusionVisibility,
  OcclusionFadeSystem,
} from '../src/rendering/OcclusionFadeSystem';
import {
  BADDIE_REGISTRY,
  COMPANION_ACCESSORY_CATALOG,
  HAT_CATALOG,
  SCARF_CATALOG,
  TRAIL_STAMPS,
} from '../src/data/wardrobe';
import { ZONE_ORDER } from '../src/data/zones';
import { AssetRegistry, createAlpineMountainRing, createInstancedSpruceForest } from '../src/assets/builders/WorldMeshes';
import { createGnomeRig } from '../src/assets/builders/GnomeMesh';
import { buildFuessenerJoechleZone } from '../src/world/zones/FuessenerJoechleZone';
import { buildGimpelhausZone } from '../src/world/zones/GimpelhausZone';
import { buildRoteFluehZone } from '../src/world/zones/RoteFluehZone';
import { animateZoneGnomes, disposeObjectTree, type SpawnedGnome } from '../src/world/ZoneBase';
import { ZONE_PHRASES } from '../src/audio/AudioEngine';
import {
  DWARF_THROW_COOLDOWN,
  DwarfCompanionController,
} from '../src/gameplay/DwarfCompanionController';
import { CottageCompanions } from '../src/gameplay/CottageCompanions';
import { ClearingDecorations } from '../src/assets/builders/ClearingDecorations';
import { ValleyEventsSystem } from '../src/gameplay/ValleyEventsSystem';
import { CLEARING_DECORATIONS, SHOP_EXCLUSIVES } from '../src/data/decorations';
import { WISH_CATALOG } from '../src/data/wishes';
import { renderCompanionFormSvg } from '../src/ui/CompanionPortraits';
import type { CompanionAccessoryId, Interactable, ScarfStyle } from '../src/types';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

describe('HeightmapTerrain & CollisionWorld', () => {
  it('computes clamped heights and upward slope normals', () => {
    const terrain = new HeightmapTerrain(
      100,
      (x, z) => x * 0.25 + z * 0.1,
      (x) => (x < 0 ? 'ice' : 'snow'),
    );
    expect(terrain.getHeight(10, 0)).toBeCloseTo(2.5, 4);
    expect(terrain.getHeight(999, 0)).toBeCloseTo(12.5, 4);
    expect(terrain.getSurface(-5, 0)).toBe('ice');
    expect(terrain.getSurface(5, 0)).toBe('snow');

    const normal = terrain.getNormal(0, 0);
    expect(normal.y).toBeGreaterThan(0.9);
    expect(normal.x).toBeLessThan(0); // Uphill is +X so normal tilts -X
  });

  it('pushes player out of cylinders, detects climbable cliffs, and supports standing on tops', () => {
    const world = new CollisionWorld(100);
    world.add({ type: 'cylinder', x: 0, z: 0, radius: 2, minY: 0, maxY: 4, climbable: true });
    world.add({
      type: 'box',
      minX: 8,
      maxX: 12,
      minY: 0,
      maxY: 3,
      minZ: -2,
      maxZ: 2,
      climbable: true,
      standableTop: true,
    });

    const hitCyl = world.resolve(new THREE.Vector3(1.5, 0.5, 0), 0.5, 1.2, 0);
    expect(hitCyl.position.x).toBeGreaterThanOrEqual(2.49);
    expect(hitCyl.touchingClimbable).toBe(true);

    const onBoxTop = world.resolve(new THREE.Vector3(10, 3.0, 0), 0.5, 1.2, 0);
    expect(onBoxTop.groundedOnCollider).toBe(true);
    expect(onBoxTop.supportY).toBe(3);

    const clamped = world.resolve(new THREE.Vector3(80, 0, -80), 0.5, 1.2, 0);
    expect(clamped.position.x).toBeLessThan(50);
    expect(clamped.position.z).toBeGreaterThan(-50);
  });
});

describe('SaveManager & QuestManager Progression', () => {
  it('migrates partial/corrupt save safely and persists snapshots', () => {
    const migrated = migrateSave({ currentZone: 'invalid', litBeacons: ['haldensee', 'bogus'] });
    expect(migrated.currentZone).toBe('zwergenwald');
    expect(migrated.litBeacons).toEqual(['haldensee']);

    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    expect(sm.hasSave()).toBe(false);
    const fresh = createFreshSave();
    fresh.litBeacons.push('tannheim');
    sm.save(fresh);
    expect(sm.hasSave()).toBe(true);
    expect(sm.load().litBeacons).toEqual(['tannheim']);
  });

  it('advances 4-Act lighting, warmth stamina pips, and Great Tree finale cleanly', () => {
    const bus = new EventBus();
    const sm = new SaveManager(new MemoryStorage());
    const qm = new QuestManager(sm, bus);

    const acts: number[] = [];
    bus.on('actChanged', ({ act }) => acts.push(act));

    expect(qm.getCurrentAct()).toBe(0);
    expect(qm.getMaxStaminaPips()).toBe(3);

    qm.collectWarmth('p1', 'Pinecone');
    qm.collectWarmth('p1', 'Pinecone'); // Deduped
    expect(qm.getMaxStaminaPips()).toBe(4);

    qm.thawTrailSign(); // Lights zwergenwald -> Act 1
    qm.lightBeacon('haldensee'); // Act 2
    qm.lightBeacon('tannheim'); // Act 3
    qm.lightBeacon('vilsalpsee'); // Stays Act 3

    expect(qm.getState().litBeacons.length).toBe(4);
    expect(acts).toEqual([1, 2, 3]);

    qm.completeFinale();
    expect(qm.getState().finaleCompleted).toBe(true);
  });
});

describe('BellChimesLogic & Dialogues', () => {
  it('completes all 3 rounds including Round 2 transition and recovers cleanly from mistakes', () => {
    const logic = new BellChimesLogic();
    logic.start();

    // Complete Round 1 ([0, 2, 3])
    expect(logic.submit(0)).toEqual({ status: 'continue', progress: 1, total: 3 });
    expect(logic.submit(2)).toEqual({ status: 'continue', progress: 2, total: 3 });
    expect(logic.submit(3)).toEqual({ status: 'round_complete', nextRound: 1 });
    expect(logic.round).toBe(1);

    // Mistake mid-Round 2 resets only Round 2 inputIndex, not the round itself
    expect(logic.submit(2)).toEqual({ status: 'continue', progress: 1, total: 4 });
    expect(logic.submit(0)).toEqual({ status: 'mistake', round: 1 });
    expect(logic.round).toBe(1);
    expect(logic.inputIndex).toBe(0);

    // Complete Round 2 ([2, 3, 2, 0]) -> advances cleanly to Round 3
    expect(logic.submit(2)).toEqual({ status: 'continue', progress: 1, total: 4 });
    expect(logic.submit(3)).toEqual({ status: 'continue', progress: 2, total: 4 });
    expect(logic.submit(2)).toEqual({ status: 'continue', progress: 3, total: 4 });
    expect(logic.submit(0)).toEqual({ status: 'round_complete', nextRound: 2 });
    expect(logic.round).toBe(2);

    // Complete Round 3 ([0, 1, 2, 3, 2])
    let lastStatus = '';
    for (const note of BELL_ROUNDS[2]) {
      lastStatus = logic.submit(note).status;
    }
    expect(lastStatus).toBe('all_complete');
    expect(logic.active).toBe(false);
  });

  it('defines all 24 gnomes across all 10 zones with contextual dialogues & SVG portraits', () => {
    expect(GNOMES.length).toBe(24);
    const state = createFreshSave();
    const wastlStart = buildGnomeDialogue('opa_wastl', state);
    expect(wastlStart.some((l) => l.onEnterAction === 'unlock_lantern')).toBe(true);

    state.unlockedItems.lebkuchenGift = true;
    const kramperlSweet = buildGnomeDialogue('kramperl', state);
    expect(kramperlSweet.some((l) => l.text.includes('Lebkuchen'))).toBe(true);

    const anniSummit = buildGnomeDialogue('anni_cloud', state);
    expect(anniSummit[0].text).toContain('Gipfelbuch');

    state.finaleCompleted = true;
    const finaleLine = buildGnomeDialogue('kramperl', state);
    expect(finaleLine[0].text).toContain('ribbon');
  });
});

describe('v2.0 Migration, Scrapbook, Wardrobe & Neunerköpfle Gipfelbuch', () => {
  it('migrates legacy v1 saves cleanly to latest v4 without losing progress', () => {
    const legacyV1 = {
      version: 1,
      currentZone: 'tannheim',
      litBeacons: ['zwergenwald', 'haldensee'],
      foundGnomes: ['opa_wastl', 'fritzi'],
      unlockedItems: { lantern: true, sled: true },
      trailSignThawed: true,
    };
    const migrated = migrateSave(legacyV1);
    expect(migrated.version).toBe(6);
    expect(migrated.currentZone).toBe('tannheim');
    expect(migrated.litBeacons).toEqual(['zwergenwald', 'haldensee']);
    expect(migrated.unlockedItems.sled).toBe(true);
    expect(migrated.unlockedItems.alpenhorn).toBe(false);
    expect(migrated.equippedHat).toBe('classic');
    expect(migrated.equippedScarf).toBe('gold');
    expect(migrated.stamps).toEqual([]);
    expect(migrated.gipfelbuchSigned).toBe(false);
  });

  it('tracks Trail Stamps, scared baddies, Gipfelbuch bonus summit beacon, and Wardrobe cosmetics', () => {
    const bus = new EventBus();
    const sm = new SaveManager(new MemoryStorage());
    const qm = new QuestManager(sm, bus);

    qm.markBaddieScared('zw_krampus', 'Wild Krampus');
    expect(qm.getState().scaredBaddies).toContain('zw_krampus');

    qm.signGipfelbuch();
    expect(qm.getState().gipfelbuchSigned).toBe(true);
    expect(qm.getState().stamps).toContain('stamp_neunerkoepfle');
    expect(qm.getState().litBeacons).toContain('neunerkoepfle');
    // Bonus Summit Beacon does not artificially inflate the 4-beacon core valley count
    expect(qm.getValleyBeaconCount()).toBe(0);

    qm.equipHat('golden_star');
    qm.equipScarf('holly_red');
    expect(qm.getState().equippedHat).toBe('golden_star');
    expect(qm.getState().equippedScarf).toBe('holly_red');
  });
});

describe('Snowball Aiming & Alpine Folklore Baddies', () => {
  it('computes accurate parabolic snowball launch velocity and trajectory points', () => {
    const vel = computeSnowballVelocity(0, Math.PI / 6, 20);
    expect(vel.x).toBeCloseTo(0, 4);
    expect(vel.y).toBeCloseTo(10, 4);
    expect(vel.z).toBeCloseTo(Math.cos(Math.PI / 6) * 20, 4);

    const origin = new THREE.Vector3(0, 1, 0);
    const pt = sampleBallisticPoint(origin, vel, 1.0);
    expect(pt.y).toBeCloseTo(1 + 10 - 0.5 * SNOWBALL_GRAVITY, 4);
    expect(pt.z).toBeCloseTo(vel.z, 4);
  });

  it('slowly chases the player within aggro range and flees after 3 snowball hits', () => {
    const terrain = new HeightmapTerrain(
      120,
      () => 0,
      () => 'snow',
    );
    const bus = new EventBus();
    const particles = new ParticleSystem();
    const player = new PlayerController();
    player.resetTo(0, 0, terrain, 0);

    const baddie = new ZoneBaddie(
      {
        id: 'test_krampus',
        kind: 'krampus',
        name: 'Wild Krampus',
        home: [0, -10],
        patrolRadius: 3,
        aggroRadius: 20,
        chaseSpeed: 2.8,
        hitsToScare: 3,
        scareCry: 'Huiuiui!',
      },
      terrain,
    );

    const toasts: string[] = [];
    bus.on('toast', ({ message }) => toasts.push(message));

    expect(baddie.mode).toBe('PATROL');
    const startZ = baddie.position.z;
    baddie.update(0.5, 1.0, player, terrain, bus, particles, false);
    expect(baddie.mode).toBe('CHASE');
    expect(baddie.position.z).toBeGreaterThan(startZ);
    expect(toasts.length).toBe(0);

    baddie.onSnowballHit(bus, particles);
    expect(baddie.hits).toBe(1);
    expect(baddie.mode).toBe('STUNNED');
    expect(toasts.length).toBe(0);

    baddie.onSnowballHit(bus, particles);
    expect(baddie.hits).toBe(2);
    expect(baddie.mode).toBe('STUNNED');
    expect(toasts.length).toBe(0);

    baddie.onSnowballHit(bus, particles);
    expect(baddie.hits).toBe(3);
    expect(baddie.mode).toBe('FLEEING');
    expect(toasts.length).toBe(1);

    for (let i = 0; i < 6; i++) {
      baddie.update(0.5, 2 + i * 0.5, player, terrain, bus, particles, false);
    }
    expect(baddie.mode).toBe('SCARED_AWAY');
    expect(baddie.rig.root.visible).toBe(false);
  });

  it('runs FinaleDirector cinematic orbit and GuidingFirefly wisp cleanly to completion', () => {
    const bus = new EventBus();
    const particles = new ParticleSystem();
    const cam = new CameraRig(16 / 9);
    const finale = new FinaleDirector();

    let finished = false;
    finale.start(() => {
      finished = true;
    });
    expect(finale.active).toBe(true);
    for (let i = 0; i < 22; i++) {
      finale.update(0.5, cam, particles, bus);
    }
    expect(finale.active).toBe(false);
    expect(finished).toBe(true);

    const fly = new GuidingFirefly();
    fly.launch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, -10));
    expect(fly.group.visible).toBe(true);
    for (let i = 0; i < 8; i++) {
      fly.update(0.4, i * 0.4);
    }
    expect(fly.group.visible).toBe(false);
  });
});

describe('Waldfreund Phase 1: Save v3, Migration, Evolution, Care & CompanionMesh', () => {
  it('migrates a realistic, fully progressed v2 save fixture to v3 without losing any field and supports backup/restore', () => {
    const realisticV2Fixture = {
      version: 2,
      currentZone: 'neunerkoepfle',
      litBeacons: ['zwergenwald', 'haldensee', 'tannheim', 'vilsalpsee', 'neunerkoepfle'],
      foundGnomes: GNOMES.map((g) => g.id),
      helpedGnomes: ['hansi', 'klara', 'pip', 'gretl', 'kramperl'],
      collectedWarmthIds: ['zw_p1', 'hs_hansi_cocoa', 'th_klara_cocoa', 'th_pip_pinecone', 'vs_gretl_cocoa'],
      completedMiniGames: ['snowball_toss', 'ice_slide', 'bell_chimes', 'sled_slalom'],
      thawedIds: ['trail_sign', 'ice_gate'],
      lebkuchenFoundIds: ['lb_1', 'lb_2', 'lb_3'],
      stamps: [
        'stamp_zwergenwald',
        'stamp_haldensee',
        'stamp_tannheim',
        'stamp_vilsalpsee',
        'stamp_neunerkoepfle',
      ],
      scaredBaddies: ['zw_krampus', 'hs_frost_percht', 'th_snow_goblin', 'vs_eis_riese', 'nk_schneesturm'],
      equippedHat: 'golden_star',
      equippedScarf: 'frost_ice',
      gipfelbuchSigned: true,
      unlockedItems: {
        lantern: true,
        sled: true,
        lebkuchenGift: true,
        starFlame: true,
      },
      trailSignThawed: true,
      finaleCompleted: true,
      playtimeSeconds: 2480.5,
      updatedAt: 1765400000000,
    };

    const migrated = migrateSave(realisticV2Fixture);
    expect(migrated.version).toBe(6);
    expect(migrated.currentZone).toBe('neunerkoepfle');
    expect(migrated.litBeacons).toEqual(realisticV2Fixture.litBeacons);
    expect(migrated.foundGnomes).toEqual(realisticV2Fixture.foundGnomes);
    expect(migrated.helpedGnomes).toEqual(realisticV2Fixture.helpedGnomes);
    expect(migrated.collectedWarmthIds).toEqual(realisticV2Fixture.collectedWarmthIds);
    expect(migrated.completedMiniGames).toEqual(realisticV2Fixture.completedMiniGames);
    expect(migrated.thawedIds).toEqual(realisticV2Fixture.thawedIds);
    expect(migrated.lebkuchenFoundIds).toEqual(realisticV2Fixture.lebkuchenFoundIds);
    expect(migrated.stamps).toEqual(realisticV2Fixture.stamps);
    expect(migrated.scaredBaddies).toEqual(realisticV2Fixture.scaredBaddies);
    expect(migrated.equippedHat).toBe('golden_star');
    expect(migrated.equippedScarf).toBe('frost_ice');
    expect(migrated.gipfelbuchSigned).toBe(true);
    expect(migrated.unlockedItems).toEqual({
      ...realisticV2Fixture.unlockedItems,
      alpenhorn: false,
      climbingAxe: false,
    });
    expect(migrated.trailSignThawed).toBe(true);
    expect(migrated.finaleCompleted).toBe(true);
    expect(migrated.playtimeSeconds).toBe(2480.5);
    expect(migrated.companions.activeId).toBeNull();
    expect(migrated.companions.owned).toEqual([]);
    expect(migrated.companions.unlockedAccessories).toEqual(['none']);

    // Backup/Restore JSON validation
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    const json = sm.exportJson(migrated);
    const restored = parseBackupSaveJson(json);
    expect(restored).not.toBeNull();
    expect(restored!.litBeacons.length).toBe(5);
    expect(restored!.equippedHat).toBe('golden_star');
    expect(parseBackupSaveJson('not valid json')).toBeNull();
    expect(parseBackupSaveJson('{"unrelated": true}')).toBeNull();
  });

  it('resolves deterministic Baby->Young element and Young->Grown care style including Aurora and tie-breaks', () => {
    // Deterministic tie-break order: forest > frost > water > sky > cozy
    expect(
      resolveEvolutionElement({ forest: 0, frost: 0, water: 0, sky: 0, cozy: 0 }),
    ).toBe('forest');
    expect(
      resolveEvolutionElement({ forest: 15, frost: 15, water: 0, sky: 0, cozy: 0 }),
    ).toBe('forest');
    expect(
      resolveEvolutionElement({ forest: 5, frost: 20, water: 20, sky: 0, cozy: 0 }),
    ).toBe('frost');
    expect(
      resolveEvolutionElement({ forest: 0, frost: 0, water: 18, sky: 18, cozy: 0 }),
    ).toBe('water');
    expect(
      resolveEvolutionElement({ forest: 0, frost: 0, water: 0, sky: 22, cozy: 22 }),
    ).toBe('sky');
    expect(
      resolveEvolutionElement({ forest: 2, frost: 2, water: 2, sky: 2, cozy: 30 }),
    ).toBe('cozy');

    // Rare Aurora when at least 4 of 5 elements are >= 10 and balanced
    expect(
      resolveEvolutionElement({ forest: 16, frost: 14, water: 15, sky: 13, cozy: 2 }),
    ).toBe('aurora');
    expect(
      resolveEvolutionElement({ forest: 30, frost: 28, water: 26, sky: 25, cozy: 27 }),
    ).toBe('aurora');

    // Care style tie-break favors fluffy deterministically
    expect(resolveCareStyle({ fluffy: 10, sleek: 10 })).toBe('fluffy');
    expect(resolveCareStyle({ fluffy: 12, sleek: 8 })).toBe('fluffy');
    expect(resolveCareStyle({ fluffy: 8, sleek: 14 })).toBe('sleek');
  });

  it('handles egg gift, playtime-only meters, throttled persistence, hatching, naming, and two-stage evolution', () => {
    class CountingStorage extends MemoryStorage {
      writes = 0;
      override setItem(key: string, value: string): void {
        this.writes++;
        super.setItem(key, value);
      }
    }
    const storage = new CountingStorage();
    const sm = new SaveManager(storage);
    const bus = new EventBus();
    const qm = new QuestManager(sm, bus);

    // Before first beacon, Opa Wastl does not offer an egg
    expect(qm.companions.canReceiveEggFromOpa()).toBe(false);
    qm.thawTrailSign(); // Lights zwergenwald beacon
    expect(qm.companions.canReceiveEggFromOpa()).toBe(true);

    const opaLines = buildGnomeDialogue('opa_wastl', qm.getState());
    expect(opaLines.some((l) => l.onEnterAction === 'give_companion_egg')).toBe(true);

    // Receive speckled egg (discrete persist)
    const writesBeforeEgg = storage.writes;
    const egg = qm.companions.giveEgg();
    expect(egg).not.toBeNull();
    expect(egg!.stage).toBe('egg');
    expect(storage.writes).toBe(writesBeforeEgg + 1);

    // Carrying egg for 60s in memory does NOT write to localStorage every tick!
    const writesAfterEgg = storage.writes;
    for (let i = 0; i < 60; i++) {
      qm.companions.tickActivePlay(1, 'haldensee', { isMoving: true });
    }
    expect(storage.writes).toBe(writesAfterEgg);
    qm.flushSave(); // Periodic 10s flush writes once
    expect(storage.writes).toBe(writesAfterEgg + 1);

    // Hatch egg via carry time
    let hatchedEvent = false;
    bus.on('companionHatched', () => {
      hatchedEvent = true;
    });
    qm.companions.tickActivePlay(EGG_HATCH_SECONDS, 'haldensee', { nearWarmth: true });
    expect(hatchedEvent).toBe(true);
    expect(qm.companions.getActive()!.stage).toBe('baby');

    // Naming enforces max 14 chars and falls back to preset on blank
    expect(sanitizeCompanionName('   ')).toBe('Wuschel');
    expect(sanitizeCompanionName('SuperLongNameExceeding14Chars')).toHaveLength(14);
    qm.companions.renameActive('Schneeflocke');
    expect(qm.companions.getActive()!.name).toBe('Schneeflocke');

    // Playtime-only meter decay never fails/kills; low meters only make companion sleepy/slower
    for (let i = 0; i < 3000; i++) {
      qm.companions.tickActivePlay(1, 'haldensee', { isMoving: false });
    }
    const activeAfterLongPlay = qm.companions.getActive()!;
    expect(activeAfterLongPlay.meters.hunger).toBe(0);
    expect(getCompanionMood(activeAfterLongPlay).droopy).toBe(true);
    expect(getCompanionMood(activeAfterLongPlay).followSpeedMultiplier).toBeLessThan(1);

    // Feeding restores meters and adds growth/affinity
    qm.companions.feed('bergkaese');
    expect(activeAfterLongPlay.meters.hunger).toBeGreaterThan(20);

    // Check evolution stages & leaning hints on a fresh companion
    const qm2 = new QuestManager(new SaveManager(new MemoryStorage()), new EventBus());
    qm2.thawTrailSign();
    qm2.companions.giveEgg();
    qm2.companions.hatchActiveEgg();
    const baby = qm2.companions.getActive()!;
    baby.affinities.frost = 35;
    expect(getCompanionLeaning(baby).targetElement).toBe('frost');
    expect(getCompanionLeaning(baby).hintText).toContain('frozen lake');

    // Baby -> Young locks element to frost
    qm2.companions.addGrowthPoints(GROWTH_BABY_TO_YOUNG);
    expect(baby.stage).toBe('young');
    expect(baby.element).toBe('frost');
    expect(baby.formId).toBe('young_frost');

    // Even if another affinity rises later, Young -> Grown keeps frost and decides Fluffy/Sleek
    baby.affinities.forest = 99;
    baby.carePoints.sleek = 40;
    baby.carePoints.fluffy = 5;
    expect(getCompanionLeaning(baby).targetStyle).toBe('sleek');

    qm2.companions.addGrowthPoints(GROWTH_YOUNG_TO_GROWN - baby.growthPoints);
    expect(baby.stage).toBe('grown');
    expect(baby.element).toBe('frost');
    expect(baby.careStyle).toBe('sleek');
    expect(baby.formId).toBe('grown_frost_sleek');
  });

  it('builds procedural low-poly CompanionMesh rigs for all 28 forms cleanly in headless Node', () => {
    expect(COMPANION_FORMS.length).toBe(28);
    for (const form of COMPANION_FORMS) {
      const rig = createCompanionRig(form);
      expect(rig.formId).toBe(form.id);
      rig.animate({
        dt: 1 / 60,
        time: 1.5,
        speed: 2.0,
        sitting: false,
        napping: false,
        droopy: false,
        gliding: false,
        sledding: false,
        crackLevel: 1,
        auraColor: 0x8be4ff,
        reducedMotion: false,
        onScreen: true,
      });
      rig.dispose();
    }
  });
});

describe('Waldfreund Phase 2: 4 Companion Mini-Games & Stamps', () => {
  it('runs FetchLogic through 3 snowball throws and completions without fail states', () => {
    const fetch = new FetchLogic(3);
    fetch.start();
    expect(fetch.active).toBe(true);
    expect(fetch.phase).toBe('waiting_throw');

    for (let i = 1; i <= 3; i++) {
      expect(fetch.onSnowballLanded(i * 4, -5)).toBe(true);
      expect(fetch.phase).toBe('chasing');
      // Extra throw while already chasing is ignored gracefully
      expect(fetch.onSnowballLanded(99, 99)).toBe(false);
      expect(fetch.onCompanionReachedBall()).toBe(true);
      expect(fetch.phase).toBe('returning');
      const res = fetch.onCompanionReturnedToPlayer();
      expect(res).toEqual({
        status: i === 3 ? 'complete' : 'continue',
        catches: i,
        total: 3,
      });
    }
    expect(fetch.active).toBe(false);
    expect(fetch.phase).toBe('complete');
  });

  it('tracks BerryHuntLogic warmth proximity gradient and 5-berry completion', () => {
    const hunt = new BerryHuntLogic();
    hunt.start([
      { x: 10, z: 0 },
      { x: 20, z: 0 },
      { x: -10, z: 0 },
      { x: 0, z: 12 },
      { x: 0, z: -12 },
    ]);
    expect(hunt.active).toBe(true);

    const far = hunt.getWarmthSignal(0, 0);
    const warm = hunt.getWarmthSignal(5, 0);
    const hot = hunt.getWarmthSignal(8.5, 0);
    expect(hot.warmth).toBeGreaterThan(warm.warmth);
    expect(warm.warmth).toBeGreaterThan(far.warmth);
    expect(hot.level).toBe('hot');

    // Collect all 5 berries
    const coords = [
      [10, 0],
      [20, 0],
      [-10, 0],
      [0, 12],
      [0, -12],
    ];
    let lastComplete = false;
    for (const [x, z] of coords) {
      const r = hunt.collectNearby(x, z, 2.6);
      expect(r.collectedIds.length).toBe(1);
      lastComplete = r.complete;
    }
    expect(lastComplete).toBe(true);
    expect(hunt.active).toBe(false);
    expect(hunt.getFoundCount()).toBe(5);
  });

  it('runs EchoSongLogic across all 3 rounds with gentle retry on mistakes', () => {
    const echo = new EchoSongLogic();
    echo.start();

    // Wrong note never loses—just returns retry and resets current round inputIndex
    const wrongNote = (ECHO_SONG_ROUNDS[0][0] + 1) % 4;
    expect(echo.submit(wrongNote)).toEqual({ status: 'retry', round: 0, retriesInRound: 1 });
    expect(echo.active).toBe(true);
    expect(echo.round).toBe(0);

    // Complete all 3 rounds cleanly
    let lastStatus = '';
    for (let r = 0; r < ECHO_SONG_ROUNDS.length; r++) {
      for (const note of ECHO_SONG_ROUNDS[r]) {
        lastStatus = echo.submit(note).status;
      }
    }
    expect(lastStatus).toBe('all_complete');
    expect(echo.active).toBe(false);
  });

  it('runs HideAndSeekLogic proximity giggles, 3 finds, Liesl dialogue, and companion growth + stamp rewards', () => {
    const hide = new HideAndSeekLogic();
    hide.start([
      { x: 15, z: 0, label: 'by the snowy spruces' },
      { x: -12, z: 4, label: 'behind the frosty rock' },
      { x: 0, z: -14, label: 'near the pine clearing' },
    ]);

    const farCue = hide.getProximityCue(0, 0);
    const closeCue = hide.getProximityCue(12, 0);
    expect(closeCue.giggleIntervalSeconds).toBeLessThan(farCue.giggleIntervalSeconds);
    expect(closeCue.level).toBe('very_close');

    expect(hide.checkFound(0, 0).found).toBe(false);
    expect(hide.checkFound(14, 0)).toEqual({ found: true, round: 1, totalRounds: 3, complete: false });
    expect(hide.checkFound(-12, 3.5)).toEqual({ found: true, round: 2, totalRounds: 3, complete: false });
    expect(hide.checkFound(0, -13)).toEqual({ found: true, round: 3, totalRounds: 3, complete: true });
    expect(hide.active).toBe(false);

    // CompanionManager mini-game rewards & Liesl dialogue choice
    const bus = new EventBus();
    const qm = new QuestManager(new SaveManager(new MemoryStorage()), bus);
    qm.thawTrailSign();
    qm.companions.giveEgg();
    qm.companions.hatchActiveEgg();
    qm.companions.renameActive('Wuschel');

    const lieslLines = buildGnomeDialogue('liesl', qm.getState());
    const hasHideChoice = lieslLines.some((l) =>
      l.choices?.some((c) => c.action === 'start_companion_hide_and_seek'),
    );
    expect(hasHideChoice).toBe(true);

    const beforeGrowth = qm.companions.getActive()!.growthPoints;
    expect(
      qm.companions.completeMiniGame('hide_and_seek', 'stamp_wf_hide', 'Liesl’s Hide & Seek Stamp'),
    ).toBe(true);
    expect(qm.companions.getActive()!.growthPoints).toBeGreaterThan(beforeGrowth);
    expect(qm.getState().stamps).toContain('stamp_wf_hide');
    expect(qm.getState().companions.miniGameCounts.hide_and_seek).toBe(1);
  });
});

describe('Waldfreund Phase 3: Accessories, Field Guide, Cottage Companions & Grown Meshes', () => {
  it('unlocks and equips all 4 companion accessories and renders them live on all Grown forms', () => {
    const bus = new EventBus();
    const qm = new QuestManager(new SaveManager(new MemoryStorage()), bus);
    qm.thawTrailSign();
    qm.companions.giveEgg();

    // Hatch unlocks tyrolean_hat
    qm.companions.hatchActiveEgg();
    const hatItem = COMPANION_ACCESSORY_CATALOG.find((a) => a.id === 'tyrolean_hat')!;
    expect(hatItem.isUnlocked(qm.getState())).toBe(true);
    expect(qm.companions.equipAccessory('tyrolean_hat')).toBe(true);
    expect(qm.companions.getActive()!.accessory).toBe('tyrolean_hat');

    // Mini-game unlocks bell_collar
    qm.companions.completeMiniGame('fetch', 'stamp_wf_fetch', 'Snowball Fetch Paw Stamp');
    const bellItem = COMPANION_ACCESSORY_CATALOG.find((a) => a.id === 'bell_collar')!;
    expect(bellItem.isUnlocked(qm.getState())).toBe(true);

    // Young unlocks matching_scarf; Grown unlocks edelweiss_crown
    qm.companions.forceEvolveActive();
    expect(qm.companions.getActive()!.stage).toBe('young');
    const scarfItem = COMPANION_ACCESSORY_CATALOG.find((a) => a.id === 'matching_scarf')!;
    expect(scarfItem.isUnlocked(qm.getState())).toBe(true);

    qm.companions.forceEvolveActive();
    expect(qm.companions.getActive()!.stage).toBe('grown');
    const crownItem = COMPANION_ACCESSORY_CATALOG.find((a) => a.id === 'edelweiss_crown')!;
    expect(crownItem.isUnlocked(qm.getState())).toBe(true);

    // Build every Grown form (12 Tatzelwurm + 6 Wolpertinger = 18) and cycle all accessories cleanly
    const grownForms = COMPANION_FORMS.filter((f) => f.stage === 'grown');
    expect(grownForms.length).toBe(18);
    const accessories: CompanionAccessoryId[] = [
      'none',
      'tyrolean_hat',
      'bell_collar',
      'matching_scarf',
      'edelweiss_crown',
      'starlight_collar',
    ];
    const scarves: ScarfStyle[] = ['gold', 'frost_ice', 'holly_red', 'toymaker_stripe'];

    for (const form of grownForms) {
      const rig = createCompanionRig(form);
      for (const acc of accessories) {
        for (const sc of scarves) {
          rig.setAccessory(acc, sc);
        }
        rig.animate({
          dt: 1 / 60,
          time: 2.2,
          speed: 3.0,
          sitting: false,
          napping: false,
          droopy: false,
          gliding: form.element === 'sky',
          sledding: false,
          crackLevel: 0,
          auraColor: 0xffe49e,
          reducedMotion: false,
          onScreen: true,
        });
      }
      rig.dispose();
    }
  });

  it('allows raising up to 6 companions, displays up to 5 resting friends at the cottage, and swaps active follower', () => {
    expect(MAX_COMPANIONS).toBe(6);
    const bus = new EventBus();
    const qm = new QuestManager(new SaveManager(new MemoryStorage()), bus);
    qm.thawTrailSign();

    // Raise 5 Grown companions + receive a 6th egg (max 6)
    const elements = ['forest', 'frost', 'sky', 'water', 'cozy'] as const;
    for (let i = 0; i < 5; i++) {
      expect(qm.companions.canReceiveEggFromOpa()).toBe(true);
      const opaLines = buildGnomeDialogue('opa_wastl', qm.getState());
      expect(opaLines.some((l) => l.onEnterAction === 'give_companion_egg')).toBe(true);

      qm.companions.giveEgg();
      expect(qm.companions.canReceiveEggFromOpa()).toBe(false);
      qm.companions.hatchActiveEgg();
      qm.companions.renameActive(`Friend${i + 1}`);
      qm.companions.debugSetElementAffinity(elements[i]);
      qm.companions.forceEvolveActive(); // Young
      qm.companions.forceEvolveActive(); // Grown
    }

    // 6th egg allowed, then capped at 6
    expect(qm.companions.canReceiveEggFromOpa()).toBe(true);
    const sixth = qm.companions.giveEgg();
    expect(sixth).not.toBeNull();
    qm.companions.hatchActiveEgg();
    qm.companions.renameActive('Friend6');
    qm.companions.forceEvolveActive();
    qm.companions.forceEvolveActive();
    expect(qm.getState().companions.owned.length).toBe(6);
    expect(qm.companions.canReceiveEggFromOpa()).toBe(false);
    expect(qm.companions.giveEgg()).toBeNull();

    // CottageCompanions displays the 5 non-active friends and swaps when interacted
    const terrain = new HeightmapTerrain(
      120,
      () => 0,
      () => 'snow',
    );
    const interactables: Interactable[] = [];
    const cottage = new CottageCompanions(terrain, qm, interactables);
    expect(cottage.group.children.length).toBe(5);
    expect(interactables.length).toBe(5);

    cottage.update(0.1, 1.5, new THREE.Vector3(-7, 0, 1));
    const firstRestingId = qm.companions.getCottageCompanions()[0].id;
    const swapInteractable = interactables.find((it) => it.id === `cottage_companion:${firstRestingId}`)!;
    expect(swapInteractable).toBeDefined();
    swapInteractable.onInteract();

    expect(qm.companions.getActive()!.id).toBe(firstRestingId);
    cottage.refresh();
    expect(cottage.group.children.length).toBe(5);
    cottage.dispose();
    expect(interactables.length).toBe(0);
  });

  it('renders offline SVG portraits and silhouettes for all 28 Waldfreund Field Guide forms', () => {
    expect(COMPANION_FORMS.length).toBe(28);
    for (const form of COMPANION_FORMS) {
      const discoveredSvg = renderCompanionFormSvg(form, true);
      const silhouetteSvg = renderCompanionFormSvg(form, false);
      expect(discoveredSvg).toContain('<svg');
      expect(silhouetteSvg).toContain('<svg');
      expect(silhouetteSvg).toContain('?');
    }
  });
});

describe('Expansion v4 Phase A: Save v4, Wolpertinger, Cozy Perks, Brass Alpenhorn & New Zones', () => {
  it('migrates a v3 Waldfreund save cleanly to v4, defaulting legacy companions to tatzelwurm and alpenhorn to false', () => {
    const legacyV3 = {
      version: 3,
      currentZone: 'zwergenwald',
      litBeacons: ['zwergenwald', 'haldensee'],
      foundGnomes: ['opa_wastl', 'berti'],
      unlockedItems: { lantern: true, sled: true, lebkuchenGift: false, starFlame: false },
      trailSignThawed: true,
      companions: {
        activeId: 'wf_1',
        owned: [
          {
            id: 'wf_1',
            name: 'Wuschel',
            stage: 'young',
            formId: 'young_frost',
            element: 'frost',
            careStyle: null,
            growthPoints: 140,
            carrySeconds: 200,
            meters: { hunger: 85, energy: 90, fun: 80, cozy: 88 },
            affinities: { forest: 10, frost: 35, water: 0, sky: 0, cozy: 5 },
            carePoints: { fluffy: 12, sleek: 8 },
            accessory: 'tyrolean_hat',
            hatchedAtPlaytime: 210,
          },
        ],
        discoveredForms: ['egg', 'baby_tatzelwurm', 'young_frost'],
        unlockedAccessories: ['none', 'tyrolean_hat'],
        miniGameCounts: { fetch: 1, berry_hunt: 0, echo_song: 0, hide_and_seek: 0 },
      },
    };

    const migrated = migrateSave(legacyV3);
    expect(migrated.version).toBe(6);
    expect(migrated.unlockedItems.alpenhorn).toBe(false);
    expect(migrated.companions.owned.length).toBe(1);
    expect(migrated.companions.owned[0].species).toBe('tatzelwurm');
    expect(migrated.companions.owned[0].formId).toBe('young_frost');
    expect(migrated.companions.owned[0].accessory).toBe('tyrolean_hat');
    expect(migrated.companions.discoveredForms).toEqual(['egg', 'baby_tatzelwurm', 'young_frost']);
  });

  it('supports Wolpertinger adoption, hatching, elemental evolution, and cozy passive perks in PlayerController', () => {
    const bus = new EventBus();
    const qm = new QuestManager(new SaveManager(new MemoryStorage()), bus);
    qm.thawTrailSign();

    // No companion -> no perk
    expect(getActivePassivePerk(qm.companions.getActive())).toBe('none');

    // Adopt Silver-Feathered Wolpertinger Egg from Grän Sennerei
    expect(qm.companions.canClaimWolpertingerEgg()).toBe(true);
    const wolp = qm.companions.giveEgg('wolpertinger');
    expect(wolp).not.toBeNull();
    expect(wolp!.species).toBe('wolpertinger');
    expect(wolp!.formId).toBe('wolp_egg');
    expect(getActivePassivePerk(qm.companions.getActive())).toBe('none'); // Egg doesn't grant perk yet

    // Hatch Wolpertinger -> grants flutter_jump perk
    qm.companions.hatchActiveEgg();
    expect(wolp!.stage).toBe('baby');
    expect(wolp!.formId).toBe('wolp_baby');
    expect(getActivePassivePerk(qm.companions.getActive())).toBe('flutter_jump');
    expect(qm.companions.canClaimWolpertingerEgg()).toBe(false); // One Wolpertinger egg at a time while growing

    // Evolve Wolpertinger to frost elemental form
    qm.companions.debugSetElementAffinity('frost');
    qm.companions.addGrowthPoints(GROWTH_BABY_TO_YOUNG);
    expect(wolp!.stage).toBe('grown');
    expect(wolp!.element).toBe('frost');
    expect(wolp!.formId).toBe('wolp_frost');

    // Hatch a Tatzelwurm too -> grants pocket_warmer perk
    const tatz = qm.companions.giveEgg('tatzelwurm');
    expect(tatz).not.toBeNull();
    qm.companions.hatchActiveEgg();
    expect(getActivePassivePerk(qm.companions.getActive())).toBe('pocket_warmer');

    // Compare PlayerController jump velocity with flutter_jump vs none
    const terrain = new HeightmapTerrain(80, () => 0, () => 'snow');
    const world = new CollisionWorld(40);
    const zeroInput = {
      moveX: 0,
      moveZ: 0,
      jumpHeld: true,
      jumpPressed: true,
      interactPressed: false,
      sledPressed: false,
      lanternPressed: false,
      alpenhornPressed: false,
      snowballPressed: false,
      aimHeld: false,
      aimReleased: false,
      aimMouseDeltaX: 0,
      aimMouseDeltaY: 0,
      mouseNdcX: 0,
      mouseNdcY: 0,
      mouseAimMoved: false,
      pausePressed: false,
      cameraYawDelta: 0,
      bellKey: 0,
    };

    const normalPlayer = new PlayerController();
    normalPlayer.resetTo(0, 0, terrain, 0);
    normalPlayer.companionPerk = 'none';
    normalPlayer.update(1 / 60, zeroInput, 0, terrain, world, false);
    const normalJumpVy = normalPlayer.velocity.y;
    expect(normalJumpVy).toBeGreaterThan(0);

    const flutterPlayer = new PlayerController();
    flutterPlayer.resetTo(0, 0, terrain, 0);
    flutterPlayer.companionPerk = 'flutter_jump';
    flutterPlayer.update(1 / 60, zeroInput, 0, terrain, world, false);
    expect(flutterPlayer.velocity.y).toBeGreaterThan(normalJumpVy);

    // Compare Tatzelwurm pocket_warmer glide stamina drain vs none
    const glideInput = { ...zeroInput, jumpPressed: false, jumpHeld: true };
    const normalGlider = new PlayerController();
    normalGlider.resetTo(0, 0, terrain, 0);
    normalGlider.position.y = 10;
    normalGlider.grounded = false;
    normalGlider.velocity.y = -2;
    normalGlider.companionPerk = 'none';
    normalGlider.update(0.5, glideInput, 0, terrain, world, false);

    const warmGlider = new PlayerController();
    warmGlider.resetTo(0, 0, terrain, 0);
    warmGlider.position.y = 10;
    warmGlider.grounded = false;
    warmGlider.velocity.y = -2;
    warmGlider.companionPerk = 'pocket_warmer';
    warmGlider.update(0.5, glideInput, 0, terrain, world, false);
    expect(warmGlider.stamina).toBeGreaterThan(normalGlider.stamina);
  });

  it('plays Brass Alpenhorn sound rings with cooldown, makes Spielzeug-Kobold dance, and wires Kaspar/Frieda dialogues', () => {
    const bus = new EventBus();
    const particles = new ParticleSystem();
    const horn = new AlpenhornSystem();

    let blownEvents = 0;
    bus.on('alpenhornBlown', () => {
      blownEvents++;
    });

    expect(horn.blow(new THREE.Vector3(0, 0, 0), bus, particles)).toBe(true);
    expect(blownEvents).toBe(1);
    expect(horn.canBlow()).toBe(false);
    // Cooldown prevents instant spam
    expect(horn.blow(new THREE.Vector3(0, 0, 0), bus, particles)).toBe(false);
    horn.update(1.6);
    expect(horn.canBlow()).toBe(true);

    // Spielzeug-Kobold enters DANCING mode when Alpenhorn sounds nearby
    const terrain = new HeightmapTerrain(80, () => 0, () => 'snow');
    const gremlin = new ZoneBaddie(
      {
        id: 'sw_toy_gremlin',
        kind: 'toy_gremlin',
        name: 'Spielzeug-Kobold',
        home: [0, -6],
        patrolRadius: 3,
        aggroRadius: 15,
        chaseSpeed: 2.5,
        hitsToScare: 3,
        scareCry: 'Kling-klang!',
      },
      terrain,
    );
    expect(gremlin.onAlpenhornDance(new THREE.Vector3(0, 0, 0), bus, particles)).toBe(true);
    expect(gremlin.mode).toBe('DANCING');

    // Kaspar grants unlock_alpenhorn both before and after finale; Frieda, Bubi & Mina have dialogues
    const state = createFreshSave();
    const kasparBefore = buildGnomeDialogue('kaspar', state);
    expect(kasparBefore.some((l) => l.onEnterAction === 'unlock_alpenhorn')).toBe(true);

    state.finaleCompleted = true;
    const kasparAfterFinale = buildGnomeDialogue('kaspar', state);
    expect(kasparAfterFinale.some((l) => l.onEnterAction === 'unlock_alpenhorn')).toBe(true);

    expect(buildGnomeDialogue('frieda', state).length).toBeGreaterThan(0);
    expect(buildGnomeDialogue('bubi', state).length).toBeGreaterThan(0);
    expect(buildGnomeDialogue('mina', state).length).toBeGreaterThan(0);
  });
});

describe('Expansion v4 Phase B & C: Füssener Jöchle Ice Cave, Gimpelhaus Observatory & Cosmetics', () => {
  it('registers all 10 Tannheimer Tal zones, 10 Trail Stamps, 7 Folklore Baddies, and 24 Gnomes', () => {
    expect(ZONE_ORDER.length).toBe(10);
    expect(ZONE_ORDER).toContain('fuessener_joechle');
    expect(ZONE_ORDER).toContain('gimpelhaus');
    expect(ZONE_ORDER).toContain('rote_flueh');
    expect(TRAIL_STAMPS.length).toBe(10);
    expect(BADDIE_REGISTRY.length).toBe(7);
    expect(GNOMES.length).toBe(24);

    const state = createFreshSave();
    expect(buildGnomeDialogue('vroni', state).length).toBeGreaterThan(0);
    expect(buildGnomeDialogue('seppl', state).length).toBeGreaterThan(0);
    expect(buildGnomeDialogue('lukas', state).length).toBeGreaterThan(0);
    expect(buildGnomeDialogue('rosi', state).length).toBeGreaterThan(0);
  });

  const withMockCanvas = (fn: () => void) => {
    const prevDoc = (globalThis as { document?: unknown }).document;
    const noop = () => {};
    const mockCtx = new Proxy(
      {
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
        measureText: () => ({ width: 50 }),
      },
      {
        get(target, prop) {
          if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
          return noop;
        },
        set() {
          return true;
        },
      },
    );
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 128,
        height: 128,
        getContext: () => mockCtx,
      }),
    };
    try {
      fn();
    } finally {
      if (prevDoc === undefined) {
        delete (globalThis as { document?: unknown }).document;
      } else {
        (globalThis as { document?: unknown }).document = prevDoc;
      }
    }
  };

  it('builds Füssener Jöchle Ice Cave and harmonizes all 3 crystal arches via Brass Alpenhorn to light the ridge beacon', () => {
    withMockCanvas(() => {
      const bus = new EventBus();
      const sm = new SaveManager(new MemoryStorage());
      const qm = new QuestManager(sm, bus);
      const particles = new ParticleSystem();
      const snowTrails = new SnowTrailSystem(144);
      const snowballs = new SnowballSystem(bus, particles);
      const registry = new AssetRegistry();

      const zone = buildFuessenerJoechleZone({
        registry,
        quests: qm,
        bus,
        particles,
        snowTrails,
        snowballs,
      });
      expect(zone.id).toBe('fuessener_joechle');
      expect(zone.baddie?.config.id).toBe('fj_ice_sprite');
      expect(qm.getState().litBeacons.includes('fuessener_joechle')).toBe(false);

      // Verify Eis-Wichtel is registered as an auto-aimable snowball target & flees after 3 hits
      const baddieTarget = snowballs.findBestTarget(new THREE.Vector3(6, 0, 14), 0, 26);
      expect(baddieTarget?.id).toBe('baddie:fj_ice_sprite');
      baddieTarget!.onHit();
      baddieTarget!.onHit();
      baddieTarget!.onHit();
      expect(zone.baddie?.mode).toBe('FLEEING');

      // Blow Alpenhorn near all 3 crystal arches inside the Ice Cave
      zone.onAlpenhornBlow?.(new THREE.Vector3(-7.5, 0, -13.0));
      zone.onAlpenhornBlow?.(new THREE.Vector3(0, 0, -22.5));
      zone.onAlpenhornBlow?.(new THREE.Vector3(7.5, 0, -13.0));
      expect(qm.getState().litBeacons.includes('fuessener_joechle')).toBe(true);
      zone.dispose();
    });
  });

  it('builds Gimpelhaus Observatory as a baddie-free sanctuary, awakens 3 constellations, and boosts Aurora shimmer', () => {
    withMockCanvas(() => {
      const bus = new EventBus();
      const sm = new SaveManager(new MemoryStorage());
      const qm = new QuestManager(sm, bus);
      qm.thawTrailSign();
      qm.companions.giveEgg('wolpertinger');
      qm.companions.hatchActiveEgg();
      const pet = qm.companions.getActive()!;
      const beforeSky = pet.affinities.sky;

      const particles = new ParticleSystem();
      const snowTrails = new SnowTrailSystem(138);
      const snowballs = new SnowballSystem(bus, particles);
      const registry = new AssetRegistry();

      const zone = buildGimpelhausZone({
        registry,
        quests: qm,
        bus,
        particles,
        snowTrails,
        snowballs,
      });
      expect(zone.id).toBe('gimpelhaus');
      expect(zone.baddie).toBeUndefined(); // Peaceful sanctuary!
      expect(qm.getState().litBeacons.includes('gimpelhaus')).toBe(false);

      // Blow Alpenhorn at all 3 stargazing pedestals
      zone.onAlpenhornBlow?.(new THREE.Vector3(-10.0, 0, 1.5));
      zone.onAlpenhornBlow?.(new THREE.Vector3(0, 0, -18.5));
      zone.onAlpenhornBlow?.(new THREE.Vector3(10.0, 0, -5.5));
      expect(qm.getState().litBeacons.includes('gimpelhaus')).toBe(true);
      expect(pet.affinities.sky).toBeGreaterThan(beforeSky);
      expect(pet.affinities.forest).toBeGreaterThan(0);
      zone.dispose();
    });
  });

  it('unlocks, equips, renders, and persists Phase C cosmetics (stargazer hat, toymaker scarf, starlight collar)', () => {
    const bus = new EventBus();
    const sm = new SaveManager(new MemoryStorage());
    const qm = new QuestManager(sm, bus);

    const stargazer = HAT_CATALOG.find((h) => h.id === 'stargazer')!;
    const toymakerScarf = SCARF_CATALOG.find((s) => s.id === 'toymaker_stripe')!;
    const starlightCollar = COMPANION_ACCESSORY_CATALOG.find((a) => a.id === 'starlight_collar')!;

    expect(stargazer.isUnlocked(qm.getState())).toBe(false);
    expect(toymakerScarf.isUnlocked(qm.getState())).toBe(false);
    expect(starlightCollar.isUnlocked(qm.getState())).toBe(false);

    qm.lightBeacon('gimpelhaus');
    qm.lightBeacon('schattwald');
    expect(stargazer.isUnlocked(qm.getState())).toBe(true);
    expect(toymakerScarf.isUnlocked(qm.getState())).toBe(true);
    expect(starlightCollar.isUnlocked(qm.getState())).toBe(true);

    qm.equipHat('stargazer');
    qm.equipScarf('toymaker_stripe');
    qm.thawTrailSign();
    qm.companions.giveEgg('wolpertinger');
    qm.companions.hatchActiveEgg();
    expect(qm.companions.equipAccessory('starlight_collar')).toBe(true);

    // Verify 3D GnomeRig renders stargazer + toymaker_stripe cleanly
    const gnomeRig = createGnomeRig({ withLantern: true });
    gnomeRig.setCosmetics('stargazer', 'toymaker_stripe');
    gnomeRig.animate(1 / 60, 2.0, 'GROUNDED', 1.2);

    // Verify SaveManager round-trip preserves all Phase C cosmetics
    const roundTripped = migrateSave(JSON.parse(sm.exportJson(qm.getState())));
    expect(roundTripped.equippedHat).toBe('stargazer');
    expect(roundTripped.equippedScarf).toBe('toymaker_stripe');
    expect(roundTripped.companions.owned[0].accessory).toBe('starlight_collar');
  });
});

describe('Smart Follow-Behind Camera & One-Tap Auto-Aim Snowballs', () => {
  it('supports 2-axis manual orbit, low covered-bridge ceiling cap, recenter, and non-magnifying follow-behind', () => {
    const cam = new CameraRig(16 / 9);
    const playerPos = new THREE.Vector3(0, 0, 0);
    cam.snapBehind(playerPos, Math.PI); // Camera facing North (-Z), yaw = 0
    expect(cam.yaw).toBeCloseTo(0, 4);

    // 1) Stopped: manual yaw & vertical pitch drag work smoothly and stay put without drifting
    cam.update(0.1, playerPos, 0.4, [], false, 0, {
      mode: 'follow',
      playerYaw: Math.PI,
      moveSpeed: 0,
      pitchDelta: -0.22,
    });
    const manualYaw = cam.yaw;
    const manualPitch = cam.pitch;
    expect(manualYaw).toBeCloseTo(0.4, 3);
    expect(manualPitch).toBeLessThan(0.2); // Lowered angle!
    for (let i = 0; i < 20; i++) {
      cam.update(0.1, playerPos, 0, [], false, 0, {
        mode: 'follow',
        playerYaw: Math.PI,
        moveSpeed: 0,
      });
    }
    expect(cam.yaw).toBeCloseTo(manualYaw, 3);
    expect(cam.pitch).toBeCloseTo(manualPitch, 3);

    // 2) Small steering nudge (~10° off straight forward): ZERO camera magnification!
    cam.snapBehind(playerPos, Math.PI); // yaw = 0
    for (let i = 0; i < 20; i++) {
      playerPos.x += 0.09;
      playerPos.z -= 0.51;
      cam.update(0.1, playerPos, 0, [], false, 0, {
        mode: 'follow',
        playerYaw: Math.PI - 0.17,
        moveSpeed: 5.2,
      });
    }
    expect(cam.yaw).toBeCloseTo(0, 4);

    // 3) Brief step toward camera (0.5s): stays calm with ZERO flip
    for (let i = 0; i < 5; i++) {
      playerPos.z += 0.5;
      cam.update(0.1, playerPos, 0, [], false, 0, {
        mode: 'follow',
        playerYaw: 0,
        moveSpeed: 5.0,
      });
    }
    expect(cam.yaw).toBeCloseTo(0, 4);

    // 4) Sustained 90° rightward turn (+X): smoothly swings behind Seppi within ~1.2s!
    cam.snapBehind(playerPos, Math.PI); // yaw = 0
    for (let i = 0; i < 15; i++) {
      playerPos.x += 0.55;
      cam.update(0.1, playerPos, 0, [], false, 0, {
        mode: 'follow',
        playerYaw: Math.PI / 2,
        moveSpeed: 5.5,
      });
    }
    // Ideal behind yaw for playerYaw = +PI/2 is -PI/2 (-1.57)
    expect(cam.yaw).toBeLessThan(-1.05);
    expect(cam.yaw).toBeGreaterThan(-Math.PI / 2 - 0.05);

    // 5) Quick-Recenter (double-tap / V): smoothly aligns directly behind Seppi!
    cam.yaw = 0.2;
    cam.update(0.05, playerPos, 0, [], false, 0, {
      mode: 'follow',
      playerYaw: Math.PI / 2,
      moveSpeed: 0,
      recenterPressed: true,
    });
    for (let i = 0; i < 20; i++) {
      cam.update(0.05, playerPos, 0, [], false, 0, {
        mode: 'follow',
        playerYaw: Math.PI / 2,
        moveSpeed: 0,
      });
    }
    expect(cam.yaw).toBeCloseTo(-Math.PI / 2, 1);

    // 6) Low-ceiling VistaZone (Covered Bridge) caps camera height under the roof + terrain floor clamp!
    cam.pitch = 0.72; // Player tilted high
    const bridgeVista = [
      {
        id: 'schattwald_bridge_vista',
        center: new THREE.Vector3(0, 0, 0),
        radius: 10.5,
        cameraOffset: new THREE.Vector3(0, 2.2, 8.8),
        fov: 52,
        maxPitch: 0.2,
      },
    ];
    const bridgePos = new THREE.Vector3(0, 0, 0);
    cam.snapBehind(bridgePos, Math.PI);
    for (let i = 0; i < 30; i++) {
      cam.update(0.05, bridgePos, 0, bridgeVista, false, 0, {
        mode: 'follow',
        playerYaw: Math.PI,
        moveSpeed: 0,
        getTerrainHeight: () => 0,
      });
    }
    // Camera sits comfortably below the covered bridge roof (y = 4.1)!
    expect(cam.camera.position.y).toBeLessThan(3.6);
    expect(cam.camera.position.y).toBeGreaterThan(0.9);

    // 7) Classic Manual Orbit ('free') mode: never auto-rotates yaw even on sustained turns
    cam.snapBehind(playerPos, Math.PI);
    cam.yaw = 0.25;
    for (let i = 0; i < 20; i++) {
      playerPos.x += 0.55;
      cam.update(0.1, playerPos, 0, [], false, 0, {
        mode: 'free',
        playerYaw: Math.PI / 2,
        moveSpeed: 5.5,
      });
    }
    expect(cam.yaw).toBeCloseTo(0.25, 3);
  });

  it('auto-aims and hits an active target on a single quick snowball tap', () => {
    const bus = new EventBus();
    const particles = new ParticleSystem();
    const sb = new SnowballSystem(bus, particles);
    const terrain = new HeightmapTerrain(100, () => 0, () => 'snow');

    const targetPos = new THREE.Vector3(10, 1.4, -8);
    let hits = 0;
    sb.registerTarget({
      id: 'krampus_test',
      getPosition: () => targetPos,
      radius: 1.0,
      active: () => true,
      onHit: () => {
        hits++;
      },
    });

    // Pure ballistic solver sanity check
    const origin = new THREE.Vector3(0, 1.05, 0);
    const sol = solveBallisticThrow(origin, targetPos);
    expect(sol.yaw).toBeCloseTo(Math.atan2(10, -8), 3);

    // Quick-tap snowballPressed turns Seppi toward target and hits it cleanly!
    let playerYaw = 0; // Facing away from target initially
    const tapInput = {
      moveX: 0,
      moveZ: 0,
      jumpHeld: false,
      jumpPressed: false,
      interactPressed: false,
      sledPressed: false,
      lanternPressed: false,
      alpenhornPressed: false,
      snowballPressed: true,
      aimHeld: false,
      aimReleased: false,
      aimMouseDeltaX: 0,
      aimMouseDeltaY: 0,
      mouseNdcX: 0,
      mouseNdcY: 0,
      mouseAimMoved: false,
      pausePressed: false,
      cameraYawDelta: 0,
      bellKey: 0,
    };

    sb.update(
      1 / 60,
      new THREE.Vector3(0, 0, 0),
      playerYaw,
      (y) => {
        playerYaw = y;
      },
      tapInput,
      terrain,
      false,
    );
    expect(playerYaw).toBeCloseTo(Math.atan2(10, -8), 2);

    const idleInput = { ...tapInput, snowballPressed: false };
    for (let i = 0; i < 120 && hits === 0; i++) {
      sb.update(
        1 / 60,
        new THREE.Vector3(0, 0, 0),
        playerYaw,
        (y) => {
          playerYaw = y;
        },
        idleInput,
        terrain,
        false,
      );
    }
    expect(hits).toBe(1);
  });
});

describe('v5 Living Christmas Valley: Wishes, Snowflakes, Decor Shop & Valley Events', () => {
  it('migrates a v4 save cleanly to v5 and sanitizes invalid decorations and shop items', () => {
    const legacyV4 = {
      ...createFreshSave(),
      version: 4,
      currentZone: 'gimpelhaus',
      litBeacons: ['zwergenwald', 'haldensee', 'gimpelhaus'],
      goldenSnowflakes: undefined,
      ownedDecorations: ['candy_arch', 'bogus_decor'],
      enabledDecorations: ['candy_arch', 'not_owned_decor'],
      shopUnlockedCosmetics: ['frost_tiara', 'invalid_item'],
      miniGameMedals: { snowball_toss: 3, bogus_score: 99 },
    };

    const migrated = migrateSave(legacyV4);
    expect(migrated.version).toBe(6);
    expect(migrated.currentZone).toBe('gimpelhaus');
    expect(migrated.litBeacons).toEqual(['zwergenwald', 'haldensee', 'gimpelhaus']);
    expect(migrated.goldenSnowflakes).toBe(0);
    expect(migrated.ownedDecorations).toEqual(['candy_arch']);
    expect(migrated.enabledDecorations).toEqual(['candy_arch']);
    expect(migrated.shopUnlockedCosmetics).toEqual(['frost_tiara']);
    expect(migrated.miniGameMedals.snowball_toss).toBe(3);
    expect(migrated.miniGameMedals.bogus_score).toBe(3);
  });

  it('runs WishManager deliveries, lost ornaments, challenges, non-repeating skips, and Goal Pill views', () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    const bus = new EventBus();
    const qm = new QuestManager(sm, bus);

    // Before thawing trail sign: Goal Pill gently guides early story steps
    expect(qm.wishes.getGoalView().isWish).toBe(false);
    qm.unlockLantern();
    expect(qm.wishes.getGoalView().text).toContain('Trail Sign');

    // Thawing Trail Sign automatically rolls an Active Gnome Wish!
    qm.thawTrailSign();
    expect(qm.getState().activeWish).not.toBeNull();
    expect(qm.wishes.getGoalView().isWish).toBe(true);
    expect(WISH_CATALOG.length).toBeGreaterThanOrEqual(16);

    // Force a Special Delivery wish and complete pickup -> delivery
    const mutableState = qm.getState() as ReturnType<typeof createFreshSave>;
    mutableState.activeWish = {
      id: 'deliv_klara_frieda',
      progress: 0,
      pickedUp: false,
    };
    expect(qm.wishes.isCarryingParcel()).toBe(false);
    expect(qm.wishes.onGnomeTalked('klara')).toEqual({ handled: true, completed: false });
    expect(qm.wishes.isCarryingParcel()).toBe(true);
    expect(qm.wishes.getGoalView().targetZone).toBe('graen_alm');

    const beforeSnowflakes = qm.getState().goldenSnowflakes;
    expect(qm.wishes.onGnomeTalked('frieda')).toEqual({ handled: true, completed: true });
    expect(qm.getState().wishesCompleted).toBe(1);
    expect(qm.getState().goldenSnowflakes).toBe(beforeSnowflakes + 35);
    expect(qm.getState().activeWish?.id).not.toBe('deliv_klara_frieda');

    // Lost Ornament wish: 3 ornaments complete the wish
    mutableState.activeWish = {
      id: 'orn_zwergenwald',
      progress: 0,
      pickedUp: false,
    };
    expect(qm.wishes.onOrnamentCollected('haldensee')).toBe(false);
    expect(qm.wishes.onOrnamentCollected('zwergenwald')).toBe(true);
    expect(qm.wishes.onOrnamentCollected('zwergenwald')).toBe(true);
    expect(qm.wishes.onOrnamentCollected('zwergenwald')).toBe(true);
    expect(qm.getState().wishesCompleted).toBe(2);

    // Challenge trigger (Pop 5 Snow-Balloons)
    mutableState.activeWish = {
      id: 'chal_balloons',
      progress: 0,
      pickedUp: false,
    };
    for (let i = 0; i < 5; i++) {
      expect(qm.wishes.onTrigger('balloon_pop')).toBe(true);
    }
    expect(qm.getState().wishesCompleted).toBe(3);

    // Skip rolls a fresh wish with zero penalty
    const currentId = qm.getState().activeWish?.id;
    const skipped = qm.wishes.skipActiveWish();
    expect(skipped).not.toBeNull();
    expect(skipped!.id).not.toBe(currentId);
  });

  it('tracks Golden Snowflakes economy, mini-game replays + 1-3 star medals, Shop cosmetics, and 3D ClearingDecorations', () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    const bus = new EventBus();
    const qm = new QuestManager(sm, bus);

    // First mini-game completion awards +20 ❄️ & 3★ medal; replay awards +15 ❄️!
    expect(qm.completeMiniGame('snowball_toss', 2)).toBe(true);
    expect(qm.getState().goldenSnowflakes).toBe(20);
    expect(qm.getState().miniGameMedals.snowball_toss).toBe(2);
    expect(qm.completeMiniGame('snowball_toss', 3)).toBe(false);
    expect(qm.getState().goldenSnowflakes).toBe(35);
    expect(qm.getState().miniGameMedals.snowball_toss).toBe(3);

    // Give enough snowflakes to test purchasing decorations & shop exclusives
    qm.earnSnowflakes(300, 'Test Grant', true);
    expect(CLEARING_DECORATIONS.length).toBe(8);
    expect(SHOP_EXCLUSIVES.length).toBe(4);

    // Buy & toggle a Zwergenwald Clearing Decoration
    expect(qm.buyDecoration('candy_arch')).toBe(true);
    expect(qm.getState().ownedDecorations).toContain('candy_arch');
    expect(qm.getState().enabledDecorations).toContain('candy_arch');
    expect(qm.toggleDecoration('candy_arch')).toBe(true);
    expect(qm.getState().enabledDecorations).not.toContain('candy_arch');
    expect(qm.toggleDecoration('candy_arch')).toBe(true);
    expect(qm.getState().enabledDecorations).toContain('candy_arch');

    // Buy all 3 Shop-Exclusive cosmetics + repeatable Star-Berry Treat
    qm.companions.giveEgg('tatzelwurm');
    qm.companions.hatchActiveEgg();
    qm.companions.debugSetMeters(40);
    expect(qm.buyShopExclusive('shop_star_berry_treat')).toBe(true);
    expect(qm.companions.getActive()!.meters.hunger).toBe(100);
    expect(qm.companions.getActive()!.growthPoints).toBeGreaterThanOrEqual(30);

    expect(qm.buyShopExclusive('shop_frost_tiara')).toBe(true);
    expect(qm.buyShopExclusive('shop_aurora_rainbow')).toBe(true);
    expect(qm.buyShopExclusive('shop_mini_santa_cap')).toBe(true);
    expect(qm.getState().equippedHat).toBe('frost_tiara');
    expect(qm.getState().equippedScarf).toBe('aurora_rainbow');
    expect(qm.companions.getActive()!.accessory).toBe('mini_santa_cap');

    // Verify new cosmetics appear unlocked in Wardrobe catalogs & render cleanly in 3D
    expect(HAT_CATALOG.find((h) => h.id === 'frost_tiara')!.isUnlocked(qm.getState())).toBe(true);
    expect(SCARF_CATALOG.find((s) => s.id === 'aurora_rainbow')!.isUnlocked(qm.getState())).toBe(true);
    expect(
      COMPANION_ACCESSORY_CATALOG.find((a) => a.id === 'mini_santa_cap')!.isUnlocked(qm.getState()),
    ).toBe(true);

    const rig = createGnomeRig({ withLantern: true });
    rig.setCosmetics('frost_tiara', 'aurora_rainbow');
    rig.animate(1 / 60, 2.0, 'GROUNDED', 1.5);

    const babyForm = COMPANION_FORMS.find((f) => f.id === 'baby_wurmchen')!;
    const compRig = createCompanionRig(babyForm);
    compRig.setAccessory('mini_santa_cap', 'aurora_rainbow');
    compRig.setAccessory('matching_scarf', 'aurora_rainbow');
    compRig.animate({
      dt: 1 / 60,
      time: 1.5,
      speed: 1.5,
      sitting: false,
      napping: false,
      droopy: false,
      gliding: false,
      sledding: false,
      reducedMotion: false,
      onScreen: true,
      auraColor: 0xffe484,
      crackLevel: 0,
    });
    compRig.dispose();

    // Verify all 8 3D ClearingDecorations build, toggle, animate, and dispose cleanly
    const terrain = new HeightmapTerrain(132, () => 0, () => 'snow');
    const particles = new ParticleSystem();
    const interactables: Interactable[] = [];
    const decor = new ClearingDecorations(terrain, qm, bus, particles, interactables);
    expect(decor.getVisibleCount()).toBe(0);
    decor.refresh(CLEARING_DECORATIONS.map((d) => d.id));
    expect(decor.getVisibleCount()).toBe(8);
    decor.update(1 / 60, 2.0);
    // Cocoa cart interactable should be enabled & clickable
    const cocoaInteract = interactables.find((i) => i.id === 'decor:cocoa_cart');
    expect(cocoaInteract?.enabled).toBe(true);
    cocoaInteract!.onInteract();
    decor.dispose();
  });

  it('spawns Snow-Balloons, Shooting-Star Gift Drops, and Lost Ornaments in ValleyEventsSystem', () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    const bus = new EventBus();
    const qm = new QuestManager(sm, bus);
    const particles = new ParticleSystem();
    const snowballs = new SnowballSystem(bus, particles);
    const terrain = new HeightmapTerrain(120, () => 0, () => 'snow');

    const events = new ValleyEventsSystem(bus, qm, particles, snowballs);
    qm.thawTrailSign();
    (qm.getState() as ReturnType<typeof createFreshSave>).activeWish = {
      id: 'orn_zwergenwald',
      progress: 0,
      pickedUp: false,
    };

    events.onZoneLoaded('zwergenwald', terrain);
    expect(events.getAliveBalloonCount()).toBe(4);
    expect(events.getActiveOrnamentCount()).toBe(3);

    // Spawn a Shooting-Star Gift, let it land, and open it for +20 ❄️
    const beforeGift = qm.getState().goldenSnowflakes;
    expect(events.spawnShootingStarGift(new THREE.Vector3(0, 0, 0))).toBe(true);
    for (let i = 0; i < 120; i++) {
      events.update(1 / 60, i / 60, new THREE.Vector3(0, 0, 0), false);
    }
    expect(events.hasLandedGift()).toBe(true);
    const giftInteract = events.getInteractables().find((it) => it.id === 'valley_gift_drop');
    expect(giftInteract).toBeDefined();
    giftInteract!.onInteract();
    expect(events.hasLandedGift()).toBe(false);
    expect(qm.getState().goldenSnowflakes).toBe(beforeGift + 20);

    // Collect all 3 Lost Ornaments via interactables -> completes the ornaments wish!
    const ornamentInteractables = events
      .getInteractables()
      .filter((it) => it.id.startsWith('wish_ornament_'));
    expect(ornamentInteractables.length).toBe(3);
    for (const oi of ornamentInteractables) {
      oi.onInteract();
    }
    expect(qm.getState().wishesCompleted).toBe(1);

    events.clear();
  });

  it('fades trees and obstacles between camera and Seppi while skipping terrain, skyline, and characters', () => {
    const camPos = new THREE.Vector3(0, 4.5, 13);
    const playerChest = new THREE.Vector3(0, 1.15, 0);

    // Tree directly between camera and Seppi -> smoothly transparent!
    expect(computeOcclusionVisibility(new THREE.Vector3(0, 2.7, 6.5), camPos, playerChest)).toBeLessThan(0.2);
    // Branch right in front of the camera lens -> nearly completely cleared!
    expect(computeOcclusionVisibility(new THREE.Vector3(0, 4.0, 11.2), camPos, playerChest)).toBeLessThan(0.08);
    // Tree behind Seppi -> 100% solid
    expect(computeOcclusionVisibility(new THREE.Vector3(0, 2.5, -5), camPos, playerChest)).toBe(1.0);
    // Tree off to the side -> 100% solid
    expect(computeOcclusionVisibility(new THREE.Vector3(5.5, 2.5, 6), camPos, playerChest)).toBe(1.0);
    // Ground / bridge deck under Seppi's feet -> 100% solid
    expect(computeOcclusionVisibility(new THREE.Vector3(0, 0.2, 5), camPos, playerChest)).toBe(1.0);

    // Scene graph attachment patches instanced spruce trees & props, skips terrain & skyline
    const root = new THREE.Group();
    const terrain = new HeightmapTerrain(60, () => 0, () => 'snow');
    const terrainMesh = terrain.createMesh(12);
    const mountains = createAlpineMountainRing(100);
    const forest = createInstancedSpruceForest([
      { x: 0, y: 0, z: 6, scale: 1.0, rot: 0 },
    ]);
    const prop = new THREE.Mesh(
      new THREE.BoxGeometry(2, 4, 2),
      new THREE.MeshStandardMaterial({ color: 0x8a5230 }),
    );
    root.add(terrainMesh, mountains, forest, prop);

    const occ = new OcclusionFadeSystem();
    const patched = occ.attachToZone(root);
    // 3 forest materials (trunk, foliage, snow cap) + 1 prop material = 4
    expect(patched).toBe(4);
    expect((terrainMesh.material as THREE.Material).userData?.__occFadeApplied).toBeUndefined();
    expect((prop.material as THREE.Material).userData?.__occFadeApplied).toBe(true);

    occ.update(camPos, new THREE.Vector3(0, 0, 0));
    expect(occ.uniforms.uOccCamPos.value.z).toBe(13);
    expect(occ.uniforms.uOccPlayerPos.value.y).toBeCloseTo(1.15, 4);
    occ.setEnabled(false);
    expect(occ.uniforms.uOccEnabled.value).toBe(0);
  });
});

describe('v6 Rote Flüh Peak Climbing Challenge & Companion Dwarf Gipfel-Fritzi', () => {
  const withMockCanvas = (fn: () => void) => {
    const prevDoc = (globalThis as { document?: unknown }).document;
    const noop = () => {};
    const mockCtx = new Proxy(
      {
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
        measureText: () => ({ width: 50 }),
      },
      {
        get(target, prop) {
          if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
          return noop;
        },
        set() {
          return true;
        },
      },
    );
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 256,
        height: 256,
        getContext: () => mockCtx,
      }),
    };
    try {
      fn();
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  };

  it('migrates a v5 save cleanly to v6 with Climbing Axe, pitons, and Gipfel-Fritzi defaults', () => {
    const legacyV5 = {
      ...createFreshSave(),
      version: 5,
      currentZone: 'gimpelhaus',
      goldenSnowflakes: 85,
      wishesCompleted: 4,
      litBeacons: ['zwergenwald', 'gimpelhaus'],
    };
    const migrated = migrateSave(legacyV5);
    expect(migrated.version).toBe(6);
    expect(migrated.currentZone).toBe('gimpelhaus');
    expect(migrated.goldenSnowflakes).toBe(85);
    expect(migrated.wishesCompleted).toBe(4);
    expect(migrated.pitonsFoundIds).toEqual([]);
    expect(migrated.unlockedItems.climbingAxe).toBe(false);
    expect(migrated.roteFluehUnlocked).toBe(false);
    expect(migrated.dwarfCompanionUnlocked).toBe(false);
    expect(migrated.dwarfCompanionActive).toBe(false);
  });

  it('runs the 3-Piton Alpine Quest for Bergführer Alois and enforces Climbing Axe physics on Icy Cliff Walls', () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    const bus = new EventBus();
    const qm = new QuestManager(sm, bus);

    // Before finding 3 pitons, Alois asks Seppi to hunt for the 3 lost Brass Pitons
    const aloisStart = buildGnomeDialogue('alois', qm.getState());
    expect(aloisStart.some((l) => l.onEnterAction === 'unlock_climbing_axe')).toBe(false);

    expect(qm.collectPiton('piton_rf_basecamp')).toBe(true);
    expect(qm.collectPiton('piton_rf_basecamp')).toBe(false); // Idempotent
    expect(qm.collectPiton('piton_rf_switchback')).toBe(true);
    expect(qm.collectPiton('piton_gh_trailhead')).toBe(true);
    expect(qm.getState().pitonsFoundIds.length).toBe(3);

    // Once all 3 Brass Pitons are found, Alois gifts the Climbing Axe!
    const aloisReady = buildGnomeDialogue('alois', qm.getState());
    expect(aloisReady.some((l) => l.onEnterAction === 'unlock_climbing_axe')).toBe(true);
    expect(qm.unlockClimbingAxe()).toBe(true);
    expect(qm.getState().unlockedItems.climbingAxe).toBe(true);

    // Verify Icy Cliff Wall physics: slips gently without axe, climbs quickly at half stamina drain with axe!
    const terrain = new HeightmapTerrain(80, () => 0, () => 'snow');
    const collisions = new CollisionWorld(80);
    collisions.add({
      type: 'box',
      id: 'test_ice_wall',
      minX: -4,
      maxX: 4,
      minZ: -3,
      maxZ: -1,
      minY: 0,
      maxY: 7,
      iceClimbable: true,
      standableTop: true,
    });

    const player = new PlayerController();
    player.resetTo(0, -0.4, terrain, Math.PI);
    player.climbingAxeUnlocked = false;

    const pushForwardInput = {
      moveX: 0,
      moveZ: -1,
      jumpPressed: false,
      jumpHeld: true,
      interactPressed: false,
      sledPressed: false,
      lanternPressed: false,
      alpenhornPressed: false,
      snowballPressed: false,
      aimHeld: false,
      aimReleased: false,
      pausePressed: false,
      cameraYawDelta: 0,
      cameraPitchDelta: 0,
      cameraRecenterPressed: false,
      bellKey: 0,
      mouseNdcX: 0,
      mouseNdcY: 0,
      mouseAimMoved: false,
      aimMouseDeltaX: 0,
      aimMouseDeltaY: 0,
    };

    const fbSlip = player.update(1 / 60, pushForwardInput, 0, terrain, collisions, false);
    expect(fbSlip.iceSlipped).toBe(true);
    expect(player.mode).not.toBe('CLIMBING');

    // Now equip the Climbing Axe -> climbs smoothly upward and triggers axeClinked!
    player.resetTo(0, -0.45, terrain, Math.PI);
    player.climbingAxeUnlocked = true;
    let clinked = false;
    for (let i = 0; i < 45; i++) {
      const fb = player.update(1 / 60, pushForwardInput, 0, terrain, collisions, false);
      if (fb.axeClinked) clinked = true;
    }
    expect(player.position.y).toBeGreaterThan(2.5);
    expect(clinked).toBe(true);

    // Verify 3D GnomeRig Climbing Axe visibility + climbing swing animation
    const rig = createGnomeRig({ withLantern: true, withClimbingAxe: false });
    rig.setClimbingAxeVisible(true);
    rig.animate(1 / 60, 0, 'CLIMBING', 1.2);
    rig.animate(1 / 60, 2.0, 'GROUNDED', 1.5);
  });

  it('builds Gimpelhaus trail gate & Rote Flüh Peak with 3 Icy Walls, summit beacon, and hides summit Fritzi when walking', () => {
    withMockCanvas(() => {
      const storage = new MemoryStorage();
      const sm = new SaveManager(storage);
      const bus = new EventBus();
      const qm = new QuestManager(sm, bus);
      const particles = new ParticleSystem();
      const snowTrails = new SnowTrailSystem(64);
      const snowballs = new SnowballSystem(bus, particles);
      const registry = new AssetRegistry();
      const ctx = { registry, quests: qm, bus, particles, snowTrails, snowballs };

      // Gimpelhaus has the Rote Flüh trailhead gate + Brass Piton #3
      const gh = buildGimpelhausZone(ctx);
      expect(gh.interactables.some((it) => it.id === 'gh_rote_flueh_gate')).toBe(true);
      expect(gh.interactables.some((it) => it.id === 'piton:piton_gh_trailhead')).toBe(true);
      let travelTarget: string | null = null;
      bus.on('travelToZone', ({ zone }) => {
        travelTarget = zone;
      });
      gh.interactables.find((it) => it.id === 'gh_rote_flueh_gate')!.onInteract();
      expect(qm.getState().roteFluehUnlocked).toBe(true);
      expect(travelTarget).toBe('rote_flueh');
      gh.dispose();

      // Rote Flüh Peak has 3 iceClimbable walls, 2 Brass Pitons, Summit Beacon, and Gipfel-Fritzi
      const rf = buildRoteFluehZone(ctx);
      expect(rf.baddie).toBeUndefined(); // Peaceful climbing sanctuary!
      const iceWalls = rf.collisions.getAll().filter((c) => c.iceClimbable);
      expect(iceWalls.length).toBe(3);
      expect(rf.interactables.some((it) => it.id === 'piton:piton_rf_basecamp')).toBe(true);
      expect(rf.interactables.some((it) => it.id === 'piton:piton_rf_switchback')).toBe(true);
      expect(rf.interactables.some((it) => it.id === 'rf_summit_beacon')).toBe(true);

      const fritziNpcIt = rf.interactables.find((it) => it.id === 'gnome:gipfel_fritzi')!;
      expect(fritziNpcIt.enabled).toBe(true);

      // Recruiting Gipfel-Fritzi hides the static summit NPC while Fritzi walks beside Seppi
      expect(qm.recruitDwarfCompanion()).toBe(true);
      rf.refreshState();
      expect(fritziNpcIt.enabled).toBe(false);

      // Setting Fritzi to Resting brings the summit NPC back
      expect(qm.toggleDwarfCompanion()).toBe(true);
      expect(qm.getState().dwarfCompanionActive).toBe(false);
      rf.refreshState();
      expect(fritziNpcIt.enabled).toBe(true);

      rf.dispose();
    });
  });

  it('Gipfel-Fritzi follows Seppi and automatically throws snowballs to scare away Wild Krampus without popping balloons', () => {
    const bus = new EventBus();
    const particles = new ParticleSystem();
    const snowballs = new SnowballSystem(bus, particles);
    const terrain = new HeightmapTerrain(100, () => 0, () => 'snow');
    const player = new PlayerController();
    player.resetTo(0, 0, terrain, 0);

    const baddie = new ZoneBaddie(
      {
        id: 'krampus_zwergenwald',
        name: 'Wild Krampus',
        kind: 'krampus',
        home: [0, 8],
        patrolRadius: 6,
        aggroRadius: 18,
        chaseSpeed: 2.2,
        hitsToScare: 3,
        scareCry: 'Whoaa! Too frosty!',
      },
      terrain,
    );
    baddie.position.set(0, 0, 8);
    snowballs.registerTarget(baddie.asSnowballTarget(bus, particles));

    let balloonPopped = false;
    snowballs.registerTarget({
      id: 'balloon:test',
      getPosition: () => new THREE.Vector3(0, 1.0, 4),
      radius: 1.4,
      active: () => !balloonPopped,
      onHit: () => {
        balloonPopped = true;
      },
    });

    const dwarf = new DwarfCompanionController();
    dwarf.setActive(true);
    dwarf.snapNearPlayer(player, terrain);
    dwarf.throwCooldown = 0;

    let scared = false;
    bus.on('baddieScared', () => {
      scared = true;
    });

    const idleInput = {
      moveX: 0,
      moveZ: 0,
      jumpPressed: false,
      jumpHeld: false,
      interactPressed: false,
      sledPressed: false,
      lanternPressed: false,
      alpenhornPressed: false,
      snowballPressed: false,
      aimHeld: false,
      aimReleased: false,
      pausePressed: false,
      cameraYawDelta: 0,
      cameraPitchDelta: 0,
      cameraRecenterPressed: false,
      bellKey: 0,
      mouseNdcX: 0,
      mouseNdcY: 0,
      mouseAimMoved: false,
      aimMouseDeltaX: 0,
      aimMouseDeltaY: 0,
    };

    // Simulate ~8 seconds so Gipfel-Fritzi fires 3 automatic snowballs (cooldown 2.5s) and scares Wild Krampus!
    for (let step = 0; step < Math.ceil((DWARF_THROW_COOLDOWN * 3.4) * 60); step++) {
      const t = step / 60;
      dwarf.update(1 / 60, t, player, terrain, snowballs, particles, bus, {
        baddie,
        inInterior: false,
        paused: false,
        reducedMotion: false,
      });
      snowballs.update(1 / 60, player.position, player.yaw, () => {}, idleInput, terrain, false);
      baddie.update(1 / 60, t, player, terrain, bus, particles, false);
    }

    expect(dwarf.throwsFired).toBeGreaterThanOrEqual(3);
    expect(scared).toBe(true);
    expect(balloonPopped).toBe(false); // Fritzi leaves Festive Snow-Balloons for Seppi!

    // Hiding indoors or toggling inactive hides Fritzi cleanly
    dwarf.update(1 / 60, 10, player, terrain, snowballs, particles, bus, {
      baddie,
      inInterior: true,
      paused: false,
      reducedMotion: false,
    });
    expect(dwarf.group.visible).toBe(false);
  });
});

describe('Bug Fix Regressions', () => {
  it('Bug 1: frozen player in mid-air falls and lands cleanly without sledding downhill or losing climb stamina', () => {
    const flatTerrain = new HeightmapTerrain(80, () => 0.35, () => 'snow');
    const collisions = new CollisionWorld(80);
    const input = {
      moveX: 1,
      moveZ: -1,
      jumpPressed: true,
      jumpHeld: true,
      interactPressed: false,
      sledPressed: false,
      lanternPressed: false,
      alpenhornPressed: false,
      snowballPressed: false,
      aimHeld: true,
      aimReleased: false,
      pausePressed: false,
      cameraYawDelta: 0,
      cameraPitchDelta: 0,
      cameraRecenterPressed: false,
      bellKey: 0,
      mouseNdcX: 0,
      mouseNdcY: 0,
      mouseAimMoved: false,
      aimMouseDeltaX: 0,
      aimMouseDeltaY: 0,
    };

    // 1. Start in mid-air at y = 1.70 above ground at 0.35, update with frozenInput = true for 2 seconds
    const player = new PlayerController();
    player.resetTo(0, 0, flatTerrain, 0);
    player.position.y = 1.7;
    player.velocity.set(3.0, 0, 0);
    player.grounded = false;
    player.mode = 'AIRBORNE';

    for (let i = 0; i < 120; i++) {
      player.update(1 / 60, input, 0, flatTerrain, collisions, true);
    }
    expect(player.grounded).toBe(true);
    expect(player.mode).toBe('GROUNDED');
    expect(player.position.y).toBeCloseTo(0.35, 3);
    expect(Math.abs(player.velocity.x)).toBeLessThan(0.05);

    // 2. Frozen player on a sled on a steep hill must not slide away downhill
    const slopeTerrain = new HeightmapTerrain(80, (x) => x * 0.45, () => 'snow');
    const sledPlayer = new PlayerController();
    sledPlayer.resetTo(0, 0, slopeTerrain, 0);
    sledPlayer.sledUnlocked = true;
    sledPlayer.mode = 'SLEDDING';
    sledPlayer.velocity.set(0, 0, 0);

    for (let i = 0; i < 120; i++) {
      sledPlayer.update(1 / 60, input, 0, slopeTerrain, collisions, true);
    }
    expect(sledPlayer.mode).toBe('SLEDDING');
    expect(Math.abs(sledPlayer.position.x)).toBeLessThan(0.05);

    // 3. Frozen climber must not lose stamina or slip down the wall
    const climbPlayer = new PlayerController();
    climbPlayer.resetTo(0, 0, flatTerrain, 0);
    climbPlayer.position.y = 3.0;
    climbPlayer.grounded = false;
    climbPlayer.mode = 'CLIMBING';
    climbPlayer.stamina = 2.0;

    for (let i = 0; i < 120; i++) {
      climbPlayer.update(1 / 60, input, 0, flatTerrain, collisions, true);
    }
    expect(climbPlayer.mode).toBe('CLIMBING');
    expect(climbPlayer.stamina).toBe(2.0);
    expect(climbPlayer.position.y).toBeCloseTo(3.0, 3);
  });

  it('Bug 2: disposeObjectTree disposes zone-owned textures while skipping shared cached textures', () => {
    const ownedTex = new THREE.Texture();
    const sharedTex = new THREE.Texture();
    sharedTex.userData.shared = true;

    let ownedDisposed = 0;
    let sharedDisposed = 0;
    ownedTex.addEventListener('dispose', () => {
      ownedDisposed += 1;
    });
    sharedTex.addEventListener('dispose', () => {
      sharedDisposed += 1;
    });

    const root = new THREE.Group();
    const m1 = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ map: ownedTex, bumpMap: sharedTex }),
    );
    const m2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: ownedTex }));
    root.add(m1, m2);

    disposeObjectTree(root);
    expect(ownedDisposed).toBe(1); // Disposed exactly once even when referenced twice
    expect(sharedDisposed).toBe(0); // Shared cached texture untouched
  });

  it('Bug 3: requires confirmation before erasing a save with progress and supports safe cancel / confirm navigation', () => {
    const fresh = createFreshSave();
    expect(hasSaveProgress(null)).toBe(false);
    expect(hasSaveProgress(fresh)).toBe(false);
    expect(resolveNewGameRequest(hasSaveProgress(fresh))).toBe('start_immediately');

    const withBeacon = { ...createFreshSave(), litBeacons: ['zwergenwald' as const] };
    expect(hasSaveProgress(withBeacon)).toBe(true);
    expect(resolveNewGameRequest(hasSaveProgress(withBeacon))).toBe('ask_confirm');

    const withPlaytime = { ...createFreshSave(), playtimeSeconds: 12 };
    expect(hasSaveProgress(withPlaytime)).toBe(true);

    const withPiton = { ...createFreshSave(), pitonsFoundIds: ['piton_rf_basecamp'] };
    expect(hasSaveProgress(withPiton)).toBe(true);

    // Safe default is 'cancel': pressing Accept immediately cancels safely
    expect(stepResetConfirmChoice('cancel', { acceptPressed: true })).toEqual({
      choice: 'cancel',
      outcome: 'cancelled',
    });

    // Pressing Cancel (Escape / Gamepad B) always cancels even if 'confirm' was highlighted
    expect(stepResetConfirmChoice('confirm', { cancelPressed: true })).toEqual({
      choice: 'cancel',
      outcome: 'cancelled',
    });

    // Moving right/down highlights 'confirm', then pressing Accept confirms
    const moved = stepResetConfirmChoice('cancel', { moveAxis: 1 });
    expect(moved).toEqual({ choice: 'confirm', outcome: 'open' });
    expect(stepResetConfirmChoice(moved.choice, { acceptPressed: true })).toEqual({
      choice: 'confirm',
      outcome: 'confirmed',
    });

    // Moving left/up returns safely to 'cancel'
    expect(stepResetConfirmChoice('confirm', { moveAxis: -1 })).toEqual({
      choice: 'cancel',
      outcome: 'open',
    });
  });

  it('Bug 4: animateZoneGnomes rotates via shortest arc across +-PI when facing player and returning to baseYaw', () => {
    const rig = createGnomeRig();
    const emote = new THREE.Sprite(new THREE.SpriteMaterial());
    const gnome: SpawnedGnome = {
      id: 'test_gnome',
      name: 'Test Gnome',
      rig,
      position: new THREE.Vector3(0, 0, 0),
      baseYaw: -(Math.PI - 0.1), // -174.3 deg
      emote,
    };

    // Start at +174.3 deg; player is at (-0.2, 0, -2) -> targetYaw ≈ -3.04 rad (-174.3 deg), only ~0.2 rad away across +PI!
    rig.root.rotation.y = Math.PI - 0.1;
    const playerNear = new THREE.Vector3(-0.2, 0, -2.0);
    const startYaw = rig.root.rotation.y;
    animateZoneGnomes([gnome], 0.1, 1.0, playerNear);
    // Should step slightly PAST +PI (positive direction, small step < 0.25 rad), NOT spin ~-3 rad backward toward 0!
    expect(rig.root.rotation.y - startYaw).toBeGreaterThan(0);
    expect(rig.root.rotation.y - startYaw).toBeLessThan(0.25);

    // Same check for the far branch (>= 7m) returning to baseYaw across the +-PI seam
    rig.root.rotation.y = Math.PI - 0.1;
    const playerFar = new THREE.Vector3(0, 0, 20);
    animateZoneGnomes([gnome], 0.1, 1.1, playerFar);
    expect(rig.root.rotation.y - startYaw).toBeGreaterThan(0);
    expect(rig.root.rotation.y - startYaw).toBeLessThan(0.15);
  });

  it('Improvement 6: every zone has at least 3 distinct music phrases including rests while preserving main themes', () => {
    for (const zone of ZONE_ORDER) {
      const phrases = ZONE_PHRASES[zone];
      expect(phrases.length).toBeGreaterThanOrEqual(3);
      const uniqueMelodies = new Set(phrases.map((p) => JSON.stringify(p.melody)));
      expect(uniqueMelodies.size).toBeGreaterThanOrEqual(3);
      let hasRest = false;
      for (const p of phrases) {
        expect(p.melody.length).toBe(8);
        expect(p.harmony.length).toBe(8);
        expect(p.bass.length).toBe(8);
        if (p.melody.includes(null)) hasRest = true;
      }
      expect(hasRest).toBe(true);
    }
  });

  it('Follow-up 1: CameraRig, player, companion, and dwarf blend in lockstep at 120 Hz without feedback drift', () => {
    const terrain = new HeightmapTerrain(200, () => 0, () => 'snow');
    const collisions = new CollisionWorld(200);
    const player = new PlayerController();
    player.resetTo(0, 0, terrain, Math.PI);

    // Reference camera that never blends vs camera that blends every 120 Hz frame
    const camRef = new CameraRig(16 / 9);
    const camBlend = new CameraRig(16 / 9);
    camRef.snapBehind(player.position, player.yaw);
    camBlend.snapBehind(player.position, player.yaw);

    const dwarf = new DwarfCompanionController();
    dwarf.setActive(true);
    dwarf.snapNearPlayer(player, terrain);
    const bus = new EventBus();
    const particles = new ParticleSystem();
    const snowballs = new SnowballSystem(bus, particles);

    const walkInput = {
      moveX: 0,
      moveZ: -1,
      jumpPressed: false,
      jumpHeld: false,
      interactPressed: false,
      sledPressed: false,
      lanternPressed: false,
      alpenhornPressed: false,
      snowballPressed: false,
      aimHeld: false,
      aimReleased: false,
      pausePressed: false,
      cameraYawDelta: 0,
      cameraPitchDelta: 0,
      cameraRecenterPressed: false,
      bellKey: 0,
      mouseNdcX: 0,
      mouseNdcY: 0,
      mouseAimMoved: false,
      aimMouseDeltaX: 0,
      aimMouseDeltaY: 0,
    };

    const fixedDt = 1 / 60;
    let accum = 0;
    const prevPlayerPos = player.position.clone();
    const renderPlayerPos = player.position.clone();
    const dists: number[] = [];

    // Run 3 seconds at 120 Hz (360 frames)
    for (let f = 0; f < 360; f++) {
      accum += 1 / 120;
      while (accum >= fixedDt) {
        accum -= fixedDt;
        prevPlayerPos.copy(player.position);
        camBlend.snapshotPrevPose();
        dwarf.snapshotPrevPose();

        const fb = player.update(fixedDt, walkInput, camBlend.yaw, terrain, collisions, false);
        dwarf.update(fixedDt, f / 120, player, terrain, snowballs, particles, bus, {
          inInterior: false,
          paused: false,
          reducedMotion: false,
        });
        camRef.update(fixedDt, player.position, 0, [], false, 0, {
          mode: 'follow',
          playerYaw: player.yaw,
          moveSpeed: fb.speed,
          isAiming: false,
        });
        camBlend.update(fixedDt, player.position, 0, [], false, 0, {
          mode: 'follow',
          playerYaw: player.yaw,
          moveSpeed: fb.speed,
          isAiming: false,
        });
      }

      const alpha = Math.max(0, Math.min(1, accum / fixedDt));
      renderPlayerPos.lerpVectors(prevPlayerPos, player.position, alpha);
      camBlend.applyRenderBlend(alpha);
      dwarf.applyRenderBlend(alpha);
      if (f >= 120) {
        dists.push(camBlend.camera.position.distanceTo(renderPlayerPos));
      }
    }

    // 1. Steady-state average per-frame player-to-camera gap change at 120 Hz must stay tiny (< 0.1 cm!)
    let sumDelta = 0;
    for (let i = 1; i < dists.length; i++) {
      sumDelta += Math.abs(dists[i] - dists[i - 1]);
    }
    const avgDeltaCm = (sumDelta / (dists.length - 1)) * 100;
    expect(avgDeltaCm).toBeLessThan(0.1);

    // 2. Restoring before fixed step guarantees blended camera never drifts away from unblended reference
    camBlend.applyRenderBlend(1);
    expect(camBlend.camera.position.distanceTo(camRef.camera.position)).toBeLessThan(1e-5);

    // 3. setCustomPose resets previous snapshot so applyRenderBlend(0) stays on custom pose (no photo-mode shake)
    const customPos = new THREE.Vector3(10, 8, 12);
    const customLook = new THREE.Vector3(0, 1, 0);
    camBlend.setCustomPose(customPos, customLook, 46);
    camBlend.applyRenderBlend(0);
    expect(camBlend.camera.position.distanceTo(customPos)).toBeLessThan(1e-5);
  });

  it('Follow-up 2: grounded player at full speed stops immediately (< 0.1 m drift) over 2 frozen seconds', () => {
    const terrain = new HeightmapTerrain(100, () => 0.35, () => 'snow');
    const collisions = new CollisionWorld(100);
    const input = {
      moveX: 0,
      moveZ: -1,
      jumpPressed: false,
      jumpHeld: false,
      interactPressed: false,
      sledPressed: false,
      lanternPressed: false,
      alpenhornPressed: false,
      snowballPressed: false,
      aimHeld: true,
      aimReleased: false,
      pausePressed: false,
      cameraYawDelta: 0,
      cameraPitchDelta: 0,
      cameraRecenterPressed: false,
      bellKey: 0,
      mouseNdcX: 0,
      mouseNdcY: 0,
      mouseAimMoved: false,
      aimMouseDeltaX: 0,
      aimMouseDeltaY: 0,
    };

    // Walking at full speed (6.6 m/s) -> freezes in place
    const walker = new PlayerController();
    walker.resetTo(0, 0, terrain, 0);
    walker.velocity.set(6.6, 0, 0);
    const startWalkPos = walker.position.clone();
    for (let i = 0; i < 120; i++) {
      walker.update(1 / 60, input, 0, terrain, collisions, true);
    }
    expect(walker.position.distanceTo(startWalkPos)).toBeLessThan(0.1);
    expect(walker.grounded).toBe(true);

    // Sledding at full speed on snow -> also freezes in place without sliding
    const sledder = new PlayerController();
    sledder.resetTo(0, 0, terrain, 0);
    sledder.sledUnlocked = true;
    sledder.mode = 'SLEDDING';
    sledder.velocity.set(10.0, 0, 0);
    const startSledPos = sledder.position.clone();
    for (let i = 0; i < 120; i++) {
      sledder.update(1 / 60, input, 0, terrain, collisions, true);
    }
    expect(sledder.position.distanceTo(startSledPos)).toBeLessThan(0.1);
    expect(sledder.mode).toBe('SLEDDING');
  });

  it('Follow-up 3: skips preventDefault for Space on focused buttons/inputs and gates confirm dialog until release', () => {
    // Space preventDefault is active on canvas/body, skipped on buttons & text fields
    expect(shouldPreventDefaultForKey('Space', null)).toBe(true);
    expect(shouldPreventDefaultForKey('Space', { tagName: 'CANVAS' })).toBe(true);
    expect(shouldPreventDefaultForKey('Space', { tagName: 'BUTTON' })).toBe(false);
    expect(shouldPreventDefaultForKey('Space', { tagName: 'INPUT' })).toBe(false);
    expect(shouldPreventDefaultForKey('Space', { tagName: 'TEXTAREA' })).toBe(false);
    expect(shouldPreventDefaultForKey('Space', { tagName: 'DIV', getAttribute: () => 'button' })).toBe(false);
    expect(shouldPreventDefaultForKey('ArrowRight', { tagName: 'INPUT' })).toBe(false);
    expect(shouldPreventDefaultForKey('ArrowRight', { tagName: 'BUTTON' })).toBe(true);
    expect(isUiControlFocused({ tagName: 'BUTTON' })).toBe(true);
    expect(isUiControlFocused({ tagName: 'CANVAS' })).toBe(false);

    // Release gate stays latched while opening Enter/Space/gamepad button is still held or queued
    expect(updateConfirmReleaseGate(true, true, false)).toBe(true);
    expect(updateConfirmReleaseGate(true, false, true)).toBe(true);
    // Unlocks only once all accept/cancel keys & buttons are released
    expect(updateConfirmReleaseGate(true, false, false)).toBe(false);
    expect(updateConfirmReleaseGate(false, true, true)).toBe(false);
  });

  it('Follow-up 3b: blurs focused buttons when modals close to gameplay while preserving focus inside open menus', () => {
    let blurred = 0;
    const hudBtn = {
      tagName: 'BUTTON',
      blur: () => {
        blurred += 1;
      },
    };
    const roleBtn = {
      tagName: 'DIV',
      getAttribute: (name: string) => (name === 'role' ? 'button' : null),
      blur: () => {
        blurred += 1;
      },
    };
    const inputField = {
      tagName: 'INPUT',
      blur: () => {
        blurred += 1;
      },
    };

    // While a modal is still open (e.g. cancelling save warning back to Pause/Title), focus stays untouched!
    expect(blurButtonOnGameplayResume(true, hudBtn)).toBe(false);
    expect(blurred).toBe(0);

    // When the last modal closes and play resumes, focused buttons are blurred cleanly
    expect(blurButtonOnGameplayResume(false, hudBtn)).toBe(true);
    expect(blurred).toBe(1);
    expect(blurButtonOnGameplayResume(false, roleBtn)).toBe(true);
    expect(blurred).toBe(2);

    // Non-button elements are left untouched
    expect(blurButtonOnGameplayResume(false, inputField)).toBe(false);
    expect(blurButtonOnGameplayResume(false, null)).toBe(false);
    expect(blurred).toBe(2);
  });
});







