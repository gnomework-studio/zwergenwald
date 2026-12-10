import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HeightmapTerrain } from '../src/world/HeightmapTerrain';
import { CollisionWorld } from '../src/world/CollisionWorld';
import { createFreshSave, migrateSave, SaveManager } from '../src/core/SaveManager';
import { EventBus } from '../src/core/EventBus';
import { QuestManager } from '../src/gameplay/QuestManager';
import { BELL_ROUNDS, BellChimesLogic } from '../src/gameplay/minigames/BellChimesLogic';
import { buildGnomeDialogue } from '../src/data/dialogues';
import { GNOMES } from '../src/data/gnomes';
import {
  computeSnowballVelocity,
  sampleBallisticPoint,
  SNOWBALL_GRAVITY,
} from '../src/gameplay/SnowballSystem';
import { ZoneBaddie } from '../src/gameplay/ZoneBaddie';
import { PlayerController } from '../src/gameplay/PlayerController';
import { ParticleSystem } from '../src/rendering/SnowTrailSystem';
import { FinaleDirector } from '../src/core/FinaleDirector';
import { CameraRig } from '../src/rendering/CameraRig';
import { GuidingFirefly } from '../src/rendering/GuidingFirefly';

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

  it('defines all 14 gnomes across 5 zones with contextual dialogues & SVG portraits', () => {
    expect(GNOMES.length).toBe(14);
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
  it('migrates legacy v1 saves cleanly to v2 without losing progress', () => {
    const legacyV1 = {
      version: 1,
      currentZone: 'tannheim',
      litBeacons: ['zwergenwald', 'haldensee'],
      foundGnomes: ['opa_wastl', 'fritzi'],
      unlockedItems: { lantern: true, sled: true },
      trailSignThawed: true,
    };
    const migrated = migrateSave(legacyV1);
    expect(migrated.version).toBe(2);
    expect(migrated.currentZone).toBe('tannheim');
    expect(migrated.litBeacons).toEqual(['zwergenwald', 'haldensee']);
    expect(migrated.unlockedItems.sled).toBe(true);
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

    expect(baddie.mode).toBe('PATROL');
    const startZ = baddie.position.z;
    baddie.update(0.5, 1.0, player, terrain, bus, particles, false);
    expect(baddie.mode).toBe('CHASE');
    expect(baddie.position.z).toBeGreaterThan(startZ);

    baddie.onSnowballHit(bus, particles);
    expect(baddie.hits).toBe(1);
    expect(baddie.mode).toBe('STUNNED');

    baddie.onSnowballHit(bus, particles);
    expect(baddie.hits).toBe(2);
    expect(baddie.mode).toBe('STUNNED');

    baddie.onSnowballHit(bus, particles);
    expect(baddie.hits).toBe(3);
    expect(baddie.mode).toBe('FLEEING');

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

