import * as THREE from 'three';
import { createBaddieRig, type BaddieKind, type BaddieRig } from '../assets/builders/BaddieMesh';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import type { PlayerController } from './PlayerController';
import type { EventBus } from '../core/EventBus';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';
import type { SnowballTarget } from './SnowballSystem';
import { lerpAngle } from './PlayerController';

export type BaddieMode = 'PATROL' | 'CHASE' | 'STUNNED' | 'DANCING' | 'FLEEING' | 'SCARED_AWAY';

export interface ZoneBaddieConfig {
  id: string;
  kind: BaddieKind;
  name: string;
  home: [number, number];
  patrolRadius: number;
  aggroRadius: number;
  chaseSpeed: number;
  hitsToScare?: number;
  scareCry: string;
}

export interface BaddieHudState {
  active: boolean;
  name: string;
  hits: number;
  hitsToScare: number;
  mode: BaddieMode;
}

/**
 * Playful Alpine folklore baddie with zone-specific signature quirks:
 * - krampus: approaching bronze alpine cowbell jingles
 * - frost_percht: leaves temporary slick frost patches on the snow
 * - snow_goblin: playful zig-zagging chase weave
 * - berggeist: periodic snow-shaking ground thump
 * - schneesturm: gentle crosswind snow gusts atop Neunerköpfle
 * - toy_gremlin: bouncy wind-up zig-zag dash at Schattwald
 * - ice_sprite: shimmering frosty hops at Füssener Jöchle
 */
export class ZoneBaddie {
  public readonly config: ZoneBaddieConfig;
  public readonly rig: BaddieRig;
  public readonly position = new THREE.Vector3();
  public readonly effectsGroup = new THREE.Group();
  public yaw = 0;
  public mode: BaddieMode = 'PATROL';
  public hits = 0;
  public readonly hitsToScare: number;

  private readonly home: THREE.Vector3;
  private patrolAngle = 0;
  private stunTimer = 0;
  private danceTimer = 0;
  private flashTimer = 0;
  private fleeTimer = 0;
  private respawnTimer = 0;
  private spookCooldown = 0;
  private quirkTimer = 1.2;
  private readonly fleeDir = new THREE.Vector3(1, 0, 0);

  // Frost-Percht temporary icy patches
  private readonly frostPatches: Array<{ mesh: THREE.Mesh; pos: THREE.Vector3; life: number }> = [];

  constructor(config: ZoneBaddieConfig, terrain: HeightmapTerrain) {
    this.config = config;
    this.hitsToScare = config.hitsToScare ?? 3;
    this.home = new THREE.Vector3(
      config.home[0],
      terrain.getHeight(config.home[0], config.home[1]),
      config.home[1],
    );
    this.position.copy(this.home);
    this.rig = createBaddieRig(config.kind);
    this.rig.root.position.copy(this.position);
    this.rig.root.userData.noOcclusionFade = true;
  }

  asSnowballTarget(bus: EventBus, particles: ParticleSystem): SnowballTarget {
    return {
      id: `baddie:${this.config.id}`,
      getPosition: () => this.position.clone().add(new THREE.Vector3(0, 1.35, 0)),
      radius: 1.15,
      active: () => this.mode !== 'SCARED_AWAY' && this.mode !== 'FLEEING',
      onHit: () => this.onSnowballHit(bus, particles),
    };
  }

  onAlpenhornDance(origin: THREE.Vector3, bus: EventBus, particles: ParticleSystem): boolean {
    if (this.mode === 'SCARED_AWAY' || this.mode === 'FLEEING') return false;
    if (origin.distanceTo(this.position) > 16.5) return false;
    this.mode = 'DANCING';
    this.danceTimer = 3.5;
    particles.emitSparkles(this.position.clone().add(new THREE.Vector3(0, 1.8, 0)), 0xffe066, 18);
    bus.emit('baddieDanced', { baddieId: this.config.id, name: this.config.name });
    bus.emit('toast', {
      message: `🎺 ${this.config.name} stopped to do an Alpine jig!`,
      duration: 2200,
    });
    return true;
  }

  onSnowballHit(bus: EventBus, particles: ParticleSystem): void {
    if (this.mode === 'SCARED_AWAY' || this.mode === 'FLEEING') return;

    this.hits++;
    this.flashTimer = 0.3;
    // Juicy snow-splat burst & subtle camera micro-shake!
    particles.emitSparkles(this.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xe8f7ff, 22);
    bus.emit('screenShake', { intensity: 0.28, duration: 0.16 });

    if (this.hits >= this.hitsToScare) {
      this.mode = 'FLEEING';
      this.fleeTimer = 2.4;
      bus.emit('sfx', { name: 'baddieScared' });
      bus.emit('baddieScared', { baddieId: this.config.id, name: this.config.name });
      bus.emit('toast', {
        message: `❄️ ${this.config.name} ran away! "${this.config.scareCry}"`,
        duration: 2600,
      });
    } else {
      this.mode = 'STUNNED';
      this.stunTimer = 0.65;
      bus.emit('sfx', { name: 'snowballHit', pitch: 0.85 + this.hits * 0.14 });
    }
  }

  getHudState(): BaddieHudState {
    return {
      active: this.mode === 'CHASE' || this.mode === 'STUNNED' || this.mode === 'DANCING',
      name: this.config.name,
      hits: this.hits,
      hitsToScare: this.hitsToScare,
      mode: this.mode,
    };
  }

  update(
    dt: number,
    time: number,
    player: PlayerController,
    terrain: HeightmapTerrain,
    bus: EventBus,
    particles: ParticleSystem,
    paused: boolean,
  ): void {
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
    if (this.spookCooldown > 0) this.spookCooldown = Math.max(0, this.spookCooldown - dt);

    // Update any temporary Frost-Percht ice patches
    for (let i = this.frostPatches.length - 1; i >= 0; i--) {
      const fp = this.frostPatches[i];
      fp.life -= dt;
      if (!paused && player.grounded && player.position.distanceTo(fp.pos) < 2.2) {
        // Playful slippery frost nudge!
        player.velocity.x += Math.sin(player.yaw) * 4.2 * dt;
        player.velocity.z += Math.cos(player.yaw) * 4.2 * dt;
      }
      const mat = fp.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.6, fp.life * 0.25);
      if (fp.life <= 0) {
        this.effectsGroup.remove(fp.mesh);
        fp.mesh.geometry.dispose();
        mat.dispose();
        this.frostPatches.splice(i, 1);
      }
    }

    if (this.mode === 'SCARED_AWAY') {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.hits = 0;
        this.mode = 'PATROL';
        this.position.copy(this.home);
        this.rig.root.position.copy(this.position);
      }
      this.rig.animate(dt, time, this.mode, 0);
      return;
    }

    if (paused) {
      this.rig.animate(dt, time, 'PATROL', this.flashTimer);
      return;
    }

    const toPlayerX = player.position.x - this.position.x;
    const toPlayerZ = player.position.z - this.position.z;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);

    if (this.mode === 'FLEEING') {
      this.fleeTimer -= dt;
      const fx = -toPlayerX / Math.max(0.01, distToPlayer);
      const fz = -toPlayerZ / Math.max(0.01, distToPlayer);
      this.fleeDir.set(fx, 0, fz);
      const fleeSpeed = 8.4;
      this.position.x += this.fleeDir.x * fleeSpeed * dt;
      this.position.z += this.fleeDir.z * fleeSpeed * dt;
      this.yaw = lerpAngle(this.yaw, Math.atan2(this.fleeDir.x, this.fleeDir.z), Math.min(1, dt * 10));

      if (this.fleeTimer <= 0) {
        particles.emitSparkles(this.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xffe484, 24);
        this.mode = 'SCARED_AWAY';
        this.respawnTimer = 45;
      }
    } else if (this.mode === 'DANCING') {
      this.danceTimer -= dt;
      if (this.danceTimer <= 0) {
        this.mode = 'CHASE';
      }
    } else if (this.mode === 'STUNNED') {
      this.stunTimer -= dt;
      if (this.stunTimer <= 0) {
        this.mode = 'CHASE';
      }
    } else {
      if (this.mode === 'PATROL' && distToPlayer < this.config.aggroRadius) {
        this.mode = 'CHASE';
        this.quirkTimer = 0.8;
      } else if (this.mode === 'CHASE' && distToPlayer > this.config.aggroRadius + 11) {
        this.mode = 'PATROL';
      }

      if (this.mode === 'CHASE') {
        if (distToPlayer > 1.25 && this.spookCooldown <= 0) {
          let nx = toPlayerX / distToPlayer;
          let nz = toPlayerZ / distToPlayer;

          // Schnee-Kobold & Spielzeug-Kobold playful zig-zag weave while chasing!
          if (
            (this.config.kind === 'snow_goblin' || this.config.kind === 'toy_gremlin') &&
            distToPlayer > 3.5
          ) {
            const weave = Math.sin(time * 4.2) * 0.58;
            const perpX = -nz;
            const perpZ = nx;
            nx = nx + perpX * weave;
            nz = nz + perpZ * weave;
            const len = Math.hypot(nx, nz) || 1;
            nx /= len;
            nz /= len;
          }

          this.position.x += nx * this.config.chaseSpeed * dt;
          this.position.z += nz * this.config.chaseSpeed * dt;
          this.yaw = lerpAngle(this.yaw, Math.atan2(nx, nz), Math.min(1, dt * 6));
        }

        // Signature folklore quirks while chasing!
        this.quirkTimer -= dt;
        if (this.quirkTimer <= 0) {
          if (this.config.kind === 'krampus') {
            // Spatial bronze alpine cowbell jingles louder as Wild Krampus approaches!
            const prox = Math.max(0.25, 1 - distToPlayer / 24);
            bus.emit('sfx', { name: 'krampusCowbell', pitch: 0.9 + prox * 0.25 });
            this.quirkTimer = Math.max(0.55, 1.15 - prox * 0.45);
          } else if (this.config.kind === 'frost_percht') {
            // Leaves behind shimmering slick frost patches
            const patch = new THREE.Mesh(
              new THREE.CircleGeometry(1.9, 14),
              new THREE.MeshBasicMaterial({
                color: 0x9ce8ff,
                transparent: true,
                opacity: 0.55,
                side: THREE.DoubleSide,
                depthWrite: false,
              }),
            );
            patch.rotation.x = -Math.PI / 2;
            patch.position.set(this.position.x, this.position.y + 0.06, this.position.z);
            this.effectsGroup.add(patch);
            this.frostPatches.push({ mesh: patch, pos: this.position.clone(), life: 6.5 });
            this.quirkTimer = 2.1;
          } else if (this.config.kind === 'berggeist') {
            // Eis-Riese periodic snow-thump shake!
            if (distToPlayer < 18) {
              bus.emit('screenShake', { intensity: 0.32, duration: 0.24 });
              bus.emit('sfx', { name: 'baddieThump' });
              particles.emitSparkles(this.position.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xdcf4ff, 14);
            }
            this.quirkTimer = 3.2;
          } else if (this.config.kind === 'schneesturm') {
            // Schneesturm-Geist playful swirling summit wind puff!
            if (distToPlayer < 16) {
              const side = Math.sin(time * 2.5) >= 0 ? 1 : -1;
              player.velocity.x += (-toPlayerZ / Math.max(1, distToPlayer)) * side * 3.8;
              player.velocity.z += (toPlayerX / Math.max(1, distToPlayer)) * side * 3.8;
              particles.emitSparkles(player.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xdaf4ff, 10);
              bus.emit('sfx', { name: 'sledWhoosh' });
            }
            this.quirkTimer = 2.8;
          } else {
            this.quirkTimer = 2.0;
          }
        }

        // Playful cozy spook bounce if baddie catches up to Seppi!
        if (distToPlayer <= 1.45 && this.spookCooldown <= 0) {
          this.spookCooldown = 2.8;
          const pushX = toPlayerX / Math.max(0.01, distToPlayer);
          const pushZ = toPlayerZ / Math.max(0.01, distToPlayer);
          player.velocity.x = pushX * 8.5;
          player.velocity.z = pushZ * 8.5;
          player.velocity.y = 5.4;
          player.grounded = false;
          bus.emit('sfx', { name: 'baddieSpook' });
          bus.emit('screenShake', { intensity: 0.38, duration: 0.22 });
          particles.emitSparkles(player.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xffffff, 16);
          bus.emit('toast', {
            message: `Boo! ${this.config.name} startled you!`,
            duration: 1800,
          });
        }
      } else {
        this.patrolAngle += dt * 0.42;
        const targetX = this.home.x + Math.cos(this.patrolAngle) * this.config.patrolRadius;
        const targetZ = this.home.z + Math.sin(this.patrolAngle) * this.config.patrolRadius;
        const dx = targetX - this.position.x;
        const dz = targetZ - this.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.2) {
          const spd = 1.65;
          this.position.x += (dx / d) * spd * dt;
          this.position.z += (dz / d) * spd * dt;
          this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 4));
        }
      }
    }

    const bound = terrain.halfSize - 5;
    this.position.x = Math.max(-bound, Math.min(bound, this.position.x));
    this.position.z = Math.max(-bound, Math.min(bound, this.position.z));
    this.position.y = terrain.getHeight(this.position.x, this.position.z);

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;
    this.rig.animate(dt, time, this.mode, this.flashTimer);
  }
}
