import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import type { QuestManager } from './QuestManager';
import type { SnowballSystem } from './SnowballSystem';
import type { Interactable, ZoneId } from '../types';
import { getWishDefinition } from '../data/wishes';
import { disposeObjectTree } from '../world/ZoneBase';

interface FestiveBalloon {
  id: string;
  mesh: THREE.Group;
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  phase: number;
  bobSpeed: number;
  orbitRadius: number;
  color: number;
  alive: boolean;
}

interface ShootingStarGift {
  state: 'falling' | 'landed';
  meteorMesh: THREE.Group;
  giftMesh: THREE.Group;
  beamMesh: THREE.Mesh;
  startPos: THREE.Vector3;
  landPos: THREE.Vector3;
  progress: number;
  interactable: Interactable;
}

interface LostOrnament {
  id: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  collected: boolean;
  chimeCooldown: number;
  interactable: Interactable;
}

const BALLOON_COLORS = [0xe8434a, 0xffd24c, 0x62d4ff, 0x5ee39a];

const BALLOON_ANGLES = [0.4, 1.95, 3.55, 5.1];

const ORNAMENT_SPOTS: Partial<Record<ZoneId, [number, number][]>> = {
  zwergenwald: [
    [-16, -8],
    [18, -14],
    [-4, 19],
  ],
  haldensee: [
    [-20, 6],
    [16, -12],
    [8, 22],
  ],
  schattwald: [
    [-18, -6],
    [14, -18],
    [18, 14],
  ],
  graen_alm: [
    [-17, 10],
    [19, -8],
    [-2, -22],
  ],
};

function createBalloonMesh(color: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0.15,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), bodyMat);
  body.scale.set(0.92, 1.12, 0.92);
  g.add(body);

  // Festive snow-stripe band around the balloon
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.63, 0.055, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff8e7 }),
  );
  band.rotation.x = Math.PI / 2;
  g.add(band);

  // Knot + dangling string
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.2, 6), bodyMat);
  knot.position.y = -0.82;
  g.add(knot);

  const stringMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 1.35, 5),
    new THREE.MeshBasicMaterial({ color: 0xfff2cc }),
  );
  stringMesh.position.y = -1.55;
  g.add(stringMesh);

  return g;
}

function createWrappedGiftMesh(): { group: THREE.Group; beam: THREE.Mesh } {
  const group = new THREE.Group();

  const boxMat = new THREE.MeshStandardMaterial({
    color: 0xd9383a,
    emissive: 0x6b1416,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), boxMat);
  box.position.y = 0.45;
  box.castShadow = true;
  group.add(box);

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xffb830,
    emissiveIntensity: 0.4,
    roughness: 0.3,
    metalness: 0.25,
  });
  const ribA = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.89, 0.2), ribbonMat);
  ribA.position.y = 0.45;
  const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.89, 1.0), ribbonMat);
  ribB.position.y = 0.45;
  const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 6, 12), ribbonMat);
  bowL.position.set(-0.16, 0.98, 0);
  bowL.rotation.z = 0.45;
  const bowR = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 6, 12), ribbonMat);
  bowR.position.set(0.16, 0.98, 0);
  bowR.rotation.z = -0.45;
  group.add(ribA, ribB, bowL, bowR);

  // Tall shimmering beacon pillar so players spot it easily across the snowy clearing!
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.72, 16, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 8;
  group.add(beam);

  return { group, beam };
}

function createMeteorMesh(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
  );
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 10, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffd24c,
      transparent: true,
      opacity: 0.45,
    }),
  );
  g.add(core, halo);
  return g;
}

function createOrnamentMesh(index: number): THREE.Group {
  const colors = [0xff6b8b, 0x7ce8ff, 0xffd24c];
  const color = colors[index % colors.length];
  const g = new THREE.Group();

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 12, 10),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.45,
    }),
  );
  orb.position.y = 0.75;
  g.add(orb);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.14, 0.16, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe066, metalness: 0.5, roughness: 0.3 }),
  );
  cap.position.y = 1.18;
  g.add(cap);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfff099,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.12;
  g.add(halo);

  return g;
}

/**
 * Manages lively, cozy outdoor surprises across Tannheimer Tal:
 *  1. Drifting Festive Snow-Balloons (pop with Snowballs for +5 ❄️)
 *  2. Shooting-Star Wrapped Gift Drops (periodic meteor -> glowing present for +20 ❄️)
 *  3. Lost Ornament Hide-and-Seek items when an 'ornaments' Gnome Wish is active
 */
export class ValleyEventsSystem {
  public readonly group = new THREE.Group();
  private readonly bus: EventBus;
  private readonly quests: QuestManager;
  private readonly particles: ParticleSystem;
  private readonly snowballs: SnowballSystem;

  private currentZone: ZoneId | null = null;
  private currentTerrain: HeightmapTerrain | null = null;
  private balloons: FestiveBalloon[] = [];
  private balloonRespawnTimer = 0;
  private balloonPopStreak = 0;

  private activeGift: ShootingStarGift | null = null;
  private nextGiftTimer = 28;
  private meteorTrailTimer = 0;

  private ornaments: LostOrnament[] = [];
  private activeOrnamentWishId: string | null = null;

  constructor(
    bus: EventBus,
    quests: QuestManager,
    particles: ParticleSystem,
    snowballs: SnowballSystem,
  ) {
    this.bus = bus;
    this.quests = quests;
    this.particles = particles;
    this.snowballs = snowballs;
  }

  onZoneLoaded(zoneId: ZoneId, terrain: HeightmapTerrain): void {
    this.clear();
    this.currentZone = zoneId;
    this.currentTerrain = terrain;
    this.nextGiftTimer = 26 + Math.random() * 14;
    this.balloonPopStreak = 0;
    this.spawnBalloons(zoneId, terrain);
    this.syncOrnaments();
  }

  clear(): void {
    disposeObjectTree(this.group);
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.balloons = [];
    this.activeGift = null;
    this.ornaments = [];
    this.activeOrnamentWishId = null;
    this.currentZone = null;
    this.currentTerrain = null;
  }

  getInteractables(): Interactable[] {
    const out: Interactable[] = [];
    if (this.activeGift && this.activeGift.state === 'landed') {
      out.push(this.activeGift.interactable);
    }
    for (const o of this.ornaments) {
      if (!o.collected) out.push(o.interactable);
    }
    return out;
  }

  /** Returns the nearest active Lost Ornament or Landed Gift Drop for the Guiding Firefly. */
  getGuidancePoint(fromPos: THREE.Vector3): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null;
    let bestDist = Infinity;

    for (const o of this.ornaments) {
      if (o.collected) continue;
      const d = fromPos.distanceTo(o.pos);
      if (d < bestDist) {
        bestDist = d;
        best = o.pos.clone();
      }
    }
    if (best) return best;

    if (this.activeGift && this.activeGift.state === 'landed') {
      return this.activeGift.landPos.clone();
    }
    return null;
  }

  /** Returns active balloon count (helpful for tests & debug). */
  getAliveBalloonCount(): number {
    return this.balloons.filter((b) => b.alive).length;
  }

  getActiveOrnamentCount(): number {
    return this.ornaments.filter((o) => !o.collected).length;
  }

  hasLandedGift(): boolean {
    return Boolean(this.activeGift && this.activeGift.state === 'landed');
  }

  private spawnBalloons(zoneId: ZoneId, terrain: HeightmapTerrain): void {
    const maxR = Math.max(14, Math.min(28, terrain.halfSize - 12));
    for (let i = 0; i < 4; i++) {
      const angle = BALLOON_ANGLES[i] + (zoneId.length % 3) * 0.35;
      const r = 13 + (i % 2) * (maxR - 13) * 0.65;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const groundY = terrain.getHeight(x, z);
      const basePos = new THREE.Vector3(x, groundY + 2.85 + (i % 2) * 0.65, z);
      const color = BALLOON_COLORS[i % BALLOON_COLORS.length];
      const mesh = createBalloonMesh(color);
      mesh.position.copy(basePos);
      this.group.add(mesh);

      const balloon: FestiveBalloon = {
        id: `balloon_${zoneId}_${i}_${Date.now()}`,
        mesh,
        basePos,
        pos: basePos.clone(),
        phase: i * 1.55,
        bobSpeed: 1.3 + (i % 3) * 0.25,
        orbitRadius: 1.45,
        color,
        alive: true,
      };
      this.balloons.push(balloon);

      this.snowballs.registerTarget({
        id: balloon.id,
        getPosition: () => balloon.pos,
        radius: 1.55,
        active: () => balloon.alive,
        onHit: () => this.popBalloon(balloon),
      });
    }
  }

  private popBalloon(balloon: FestiveBalloon): void {
    if (!balloon.alive) return;
    balloon.alive = false;
    balloon.mesh.visible = false;
    this.balloonPopStreak = (this.balloonPopStreak % 5) + 1;

    this.particles.emitSparkles(balloon.pos.clone(), balloon.color, 20);
    this.particles.emitSparkles(balloon.pos.clone(), 0xffe484, 10);
    this.bus.emit('sfx', {
      name: 'bellChime',
      pitch: 0.92 + this.balloonPopStreak * 0.11,
    });
    this.quests.earnSnowflakes(5, 'Snow-Balloon Popped');
    this.quests.wishes.onTrigger('balloon_pop');

    if (this.balloons.every((b) => !b.alive)) {
      this.balloonRespawnTimer = 20;
    }
  }

  /** Spawns a Shooting-Star Gift near the player (called automatically or manually in tests). */
  spawnShootingStarGift(playerPos: THREE.Vector3): boolean {
    if (!this.currentTerrain || !this.currentZone || this.activeGift) return false;
    const limit = Math.max(12, this.currentTerrain.halfSize - 10);
    const angle = Math.random() * Math.PI * 2;
    const dist = 14 + Math.random() * 10;
    const lx = THREE.MathUtils.clamp(playerPos.x + Math.cos(angle) * dist, -limit, limit);
    const lz = THREE.MathUtils.clamp(playerPos.z + Math.sin(angle) * dist, -limit, limit);
    const ly = this.currentTerrain.getHeight(lx, lz);

    const landPos = new THREE.Vector3(lx, ly, lz);
    const startPos = new THREE.Vector3(lx - 14, ly + 22, lz - 10);
    const meteorMesh = createMeteorMesh();
    meteorMesh.position.copy(startPos);
    this.group.add(meteorMesh);

    const { group: giftMesh, beam: beamMesh } = createWrappedGiftMesh();
    giftMesh.position.copy(landPos);
    giftMesh.visible = false;
    this.group.add(giftMesh);

    const interactable: Interactable = {
      id: 'valley_gift_drop',
      label: '🎁 Open Shooting-Star Gift (+20 ❄️)',
      position: landPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
      radius: 3.2,
      enabled: false,
      priority: 19,
      onInteract: () => this.openActiveGift(),
    };

    this.activeGift = {
      state: 'falling',
      meteorMesh,
      giftMesh,
      beamMesh,
      startPos,
      landPos,
      progress: 0,
      interactable,
    };
    this.bus.emit('sfx', { name: 'companionEvolve' });
    this.bus.emit('toast', {
      message: '🌠 A Shooting-Star Gift is falling nearby! Follow the golden light beam!',
      duration: 3600,
    });
    return true;
  }

  openActiveGift(): boolean {
    if (!this.activeGift || this.activeGift.state !== 'landed') return false;
    const pos = this.activeGift.landPos.clone().add(new THREE.Vector3(0, 0.9, 0));
    this.particles.emitSparkles(pos, 0xffe484, 30);
    this.particles.emitSparkles(pos, 0xff6b8b, 16);
    this.bus.emit('sfx', { name: 'beaconFanfare' });
    this.bus.emit('companionCareVisual', { kind: 'hearts' });
    this.quests.earnSnowflakes(20, 'Shooting-Star Gift');

    this.group.remove(this.activeGift.meteorMesh);
    this.group.remove(this.activeGift.giftMesh);
    disposeObjectTree(this.activeGift.meteorMesh);
    disposeObjectTree(this.activeGift.giftMesh);
    this.activeGift = null;
    this.nextGiftTimer = 58 + Math.random() * 24;
    return true;
  }

  /** Ensures Lost Ornaments are present whenever an 'ornaments' wish matches the active zone. */
  syncOrnaments(): void {
    if (!this.currentZone || !this.currentTerrain) return;
    const active = this.quests.getState().activeWish;
    const def = active ? getWishDefinition(active.id) : undefined;
    const shouldHaveOrnaments =
      Boolean(active && def && def.kind === 'ornaments' && def.zone === this.currentZone);

    if (!shouldHaveOrnaments) {
      if (this.ornaments.length > 0) {
        for (const o of this.ornaments) {
          this.group.remove(o.mesh);
          disposeObjectTree(o.mesh);
        }
        this.ornaments = [];
        this.activeOrnamentWishId = null;
      }
      return;
    }

    if (this.activeOrnamentWishId === active!.id && this.ornaments.length > 0) {
      return;
    }

    // Clear any previous ornaments
    for (const o of this.ornaments) {
      this.group.remove(o.mesh);
      disposeObjectTree(o.mesh);
    }
    this.ornaments = [];
    this.activeOrnamentWishId = active!.id;

    const remaining = Math.max(0, def!.targetCount - active!.progress);
    const spots = ORNAMENT_SPOTS[this.currentZone] ?? [
      [-14, -10],
      [15, -8],
      [0, 18],
    ];
    for (let i = 0; i < Math.min(remaining, spots.length); i++) {
      const [ox, oz] = spots[i];
      const oy = this.currentTerrain.getHeight(ox, oz);
      const pos = new THREE.Vector3(ox, oy, oz);
      const mesh = createOrnamentMesh(i);
      mesh.position.copy(pos);
      this.group.add(mesh);

      const ornament: LostOrnament = {
        id: `wish_ornament_${this.currentZone}_${i}`,
        mesh,
        pos,
        collected: false,
        chimeCooldown: 0.8 + i * 0.5,
        interactable: {
          id: `wish_ornament_${this.currentZone}_${i}`,
          label: '🔮 Collect Lost Ornament',
          position: pos.clone().add(new THREE.Vector3(0, 0.85, 0)),
          radius: 3.2,
          enabled: true,
          priority: 20,
          onInteract: () => this.collectOrnament(ornament),
        },
      };
      this.ornaments.push(ornament);
    }
  }

  private collectOrnament(ornament: LostOrnament): void {
    if (ornament.collected || !this.currentZone) return;
    ornament.collected = true;
    ornament.interactable.enabled = false;
    ornament.mesh.visible = false;
    this.particles.emitSparkles(ornament.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0x7ce8ff, 22);
    this.bus.emit('sfx', { name: 'collect' });
    this.quests.wishes.onOrnamentCollected(this.currentZone);
    this.syncOrnaments();
  }

  update(dt: number, time: number, playerPos: THREE.Vector3, paused: boolean): void {
    if (!this.currentZone || !this.currentTerrain) return;

    this.syncOrnaments();

    // 1. Animate & respawn Festive Snow-Balloons
    if (this.balloonRespawnTimer > 0 && !paused) {
      this.balloonRespawnTimer -= dt;
      if (this.balloonRespawnTimer <= 0) {
        for (const b of this.balloons) {
          b.alive = true;
          b.mesh.visible = true;
        }
      }
    }
    for (const b of this.balloons) {
      if (!b.alive) continue;
      const t = time * b.bobSpeed + b.phase;
      b.pos.set(
        b.basePos.x + Math.cos(t * 0.55) * b.orbitRadius,
        b.basePos.y + Math.sin(t) * 0.42,
        b.basePos.z + Math.sin(t * 0.55) * b.orbitRadius,
      );
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.y = time * 0.8 + b.phase;
    }

    // 2. Shooting-Star Gift Drops
    if (!this.activeGift && !paused) {
      this.nextGiftTimer -= dt;
      if (this.nextGiftTimer <= 0) {
        this.spawnShootingStarGift(playerPos);
      }
    } else if (this.activeGift) {
      if (this.activeGift.state === 'falling') {
        this.activeGift.progress = Math.min(1, this.activeGift.progress + dt / 1.55);
        const p = this.activeGift.progress;
        const ease = 1 - Math.pow(1 - p, 2);
        this.activeGift.meteorMesh.position.lerpVectors(
          this.activeGift.startPos,
          this.activeGift.landPos,
          ease,
        );
        this.activeGift.meteorMesh.position.y += Math.sin(p * Math.PI) * 3.5;
        this.activeGift.meteorMesh.rotation.y = time * 6;
        this.meteorTrailTimer -= dt;
        if (this.meteorTrailTimer <= 0) {
          this.meteorTrailTimer = 0.08;
          this.particles.emitSparkles(this.activeGift.meteorMesh.position.clone(), 0xffe484, 4);
        }
        if (p >= 1) {
          this.activeGift.state = 'landed';
          this.activeGift.meteorMesh.visible = false;
          this.activeGift.giftMesh.visible = true;
          this.activeGift.interactable.enabled = true;
          this.particles.emitSparkles(
            this.activeGift.landPos.clone().add(new THREE.Vector3(0, 0.8, 0)),
            0xffe484,
            24,
          );
        }
      } else {
        this.activeGift.giftMesh.rotation.y = time * 0.9;
        const pulse = 0.16 + Math.sin(time * 3.4) * 0.08;
        (this.activeGift.beamMesh.material as THREE.MeshBasicMaterial).opacity = pulse;
      }
    }

    // 3. Lost Ornament gentle spin & proximity shimmer chime
    for (let i = 0; i < this.ornaments.length; i++) {
      const o = this.ornaments[i];
      if (o.collected) continue;
      o.mesh.rotation.y = time * 1.4 + i;
      o.mesh.position.y = o.pos.y + Math.sin(time * 2.8 + i) * 0.16;

      if (!paused) {
        o.chimeCooldown -= dt;
        const d = playerPos.distanceTo(o.pos);
        if (d < 9.5 && o.chimeCooldown <= 0) {
          o.chimeCooldown = Math.max(1.4, 3.4 - (1 - d / 9.5) * 1.8);
          this.bus.emit('sfx', { name: 'bellChime', pitch: 1.15 + (1 - d / 9.5) * 0.35 });
          this.particles.emitSparkles(o.pos.clone().add(new THREE.Vector3(0, 0.85, 0)), 0xfff099, 6);
        }
      }
    }
  }
}
