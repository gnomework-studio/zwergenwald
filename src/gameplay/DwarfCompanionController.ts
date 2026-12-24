import * as THREE from 'three';
import { createGnomeRig, type GnomeRig } from '../assets/builders/GnomeMesh';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import { lerpAngle, type PlayerController, type PlayerMode } from './PlayerController';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';
import type { SnowballSystem } from './SnowballSystem';
import type { ZoneBaddie } from './ZoneBaddie';
import type { EventBus } from '../core/EventBus';

export const DWARF_THROW_RANGE = 20.0;
export const DWARF_THROW_COOLDOWN = 2.5;

/**
 * Controls Gipfel-Fritzi, the Summit Companion Dwarf unlocked atop Rote Flüh Peak!
 * - Walks alongside Seppi on the opposite flank from the Waldfreund pet (3-friend trio!)
 * - Matches sledding and scarf-gliding alongside Seppi
 * - Automatically throws visible frosty parabolic snowballs at any nearby zone baddie
 *   every ~2.5s (leaving Festive Snow-Balloons & mini-game targets for Seppi!).
 */
export class DwarfCompanionController {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public yaw = 0;
  public active = false;
  public throwCooldown = 0.6;
  public throwsFired = 0;

  private readonly rig: GnomeRig;
  private readonly targetPos = new THREE.Vector3();
  private readonly prevPos = new THREE.Vector3();
  private readonly renderPos = new THREE.Vector3();
  private prevYaw = 0;
  private speed = 0;
  private sledPuffTimer = 0;
  private facingBaddieTimer = 0;

  constructor() {
    this.rig = createGnomeRig({
      hatColor: 0x45a8e6,
      coatColor: 0xc9353c,
      beardColor: 0xfaf7f0,
      withSled: true,
      withLantern: false,
      withSnowGoggles: true,
      scale: 0.92,
    });
    this.rig.root.userData.noOcclusionFade = true;
    this.group.userData.noOcclusionFade = true;
    this.group.add(this.rig.root);
    this.group.visible = false;
  }

  snapshotPrevPose(): void {
    this.prevPos.copy(this.position);
    this.prevYaw = this.yaw;
  }

  syncRenderSnapshot(): void {
    this.prevPos.copy(this.position);
    this.renderPos.copy(this.position);
    this.prevYaw = this.yaw;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;
  }

  applyRenderBlend(alpha: number): void {
    if (!this.active || !this.group.visible) return;
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    this.renderPos.lerpVectors(this.prevPos, this.position, t);
    this.rig.root.position.copy(this.renderPos);
    this.rig.root.rotation.y = lerpAngle(this.prevYaw, this.yaw, t);
  }

  setActive(active: boolean): void {
    this.active = active;
    this.group.visible = active;
    if (!active) {
      this.speed = 0;
    } else {
      this.syncRenderSnapshot();
    }
  }

  snapNearPlayer(player: PlayerController, terrain: HeightmapTerrain): void {
    // Opposite flank from Waldfreund pet (right/back-right of Seppi)
    const bx = player.position.x - Math.sin(player.yaw) * 1.95 - Math.cos(player.yaw) * 1.15;
    const bz = player.position.z - Math.cos(player.yaw) * 1.95 + Math.sin(player.yaw) * 1.15;
    const y = terrain.getHeight(bx, bz);
    this.position.set(bx, y, bz);
    this.yaw = player.yaw;
    this.syncRenderSnapshot();
  }

  update(
    dt: number,
    time: number,
    player: PlayerController,
    terrain: HeightmapTerrain,
    snowballs: SnowballSystem,
    particles: ParticleSystem,
    bus: EventBus,
    opts: {
      baddie?: ZoneBaddie;
      inInterior: boolean;
      paused: boolean;
      reducedMotion: boolean;
    },
  ): void {
    if (!this.active || opts.inInterior) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    const playerHorizSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    const isSledding = player.mode === 'SLEDDING';
    const isGliding = player.mode === 'GLIDING';

    if (this.facingBaddieTimer > 0) {
      this.facingBaddieTimer = Math.max(0, this.facingBaddieTimer - dt);
    }

    // Cozy follow offset on Seppi's right flank (opposite Waldfreund on left!)
    const sideOffset = isSledding || isGliding ? -1.65 : -1.15;
    const backOffset = isSledding ? 0.55 : 1.85;
    this.targetPos.set(
      player.position.x - Math.sin(player.yaw) * backOffset + Math.cos(player.yaw) * sideOffset,
      player.position.y,
      player.position.z - Math.cos(player.yaw) * backOffset - Math.sin(player.yaw) * sideOffset,
    );

    const dx = this.targetPos.x - this.position.x;
    const dz = this.targetPos.z - this.position.z;
    const gap = Math.hypot(dx, dz);

    if (gap > 22) {
      this.position.set(
        this.targetPos.x,
        terrain.getHeight(this.targetPos.x, this.targetPos.z),
        this.targetPos.z,
      );
      this.speed = 0;
      this.syncRenderSnapshot();
    } else if (gap > 0.55) {
      const maxSpd = isSledding ? Math.max(9.8, playerHorizSpeed * 1.16) : 6.8;
      const moveSpd = Math.min(maxSpd, gap * 3.3);
      const step = Math.min(gap, moveSpd * dt);
      this.position.x += (dx / gap) * step;
      this.position.z += (dz / gap) * step;
      this.speed = moveSpd;

      if (this.facingBaddieTimer <= 0) {
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 10);
      }
    } else {
      this.speed *= Math.exp(-10 * dt);
    }

    const groundY = terrain.getHeight(this.position.x, this.position.z);
    const targetY = isGliding ? Math.max(groundY, player.position.y - 0.1) : groundY;
    this.position.y += (targetY - this.position.y) * Math.min(1, dt * 11);

    // Snow spray puffs when sledding beside Seppi
    if (isSledding && this.speed > 4.2 && !opts.reducedMotion) {
      this.sledPuffTimer -= dt;
      if (this.sledPuffTimer <= 0) {
        this.sledPuffTimer = 0.24;
        particles.emitSnowSpray(this.position, this.yaw);
      }
    }

    // Helpful Protector AI: auto-throw real visible snowballs at active zone baddies within 20m!
    if (!opts.paused) {
      if (this.throwCooldown > 0) {
        this.throwCooldown = Math.max(0, this.throwCooldown - dt);
      }

      const baddie = opts.baddie;
      if (
        baddie &&
        this.throwCooldown <= 0 &&
        baddie.mode !== 'SCARED_AWAY' &&
        baddie.mode !== 'FLEEING'
      ) {
        const distToFritzi = Math.hypot(
          baddie.position.x - this.position.x,
          baddie.position.z - this.position.z,
        );
        const distToPlayer = Math.hypot(
          baddie.position.x - player.position.x,
          baddie.position.z - player.position.z,
        );
        if (distToFritzi <= DWARF_THROW_RANGE || distToPlayer <= DWARF_THROW_RANGE) {
          const throwOrigin = this.position.clone().add(new THREE.Vector3(0, 1.05, 0));
          const aimTarget = baddie.position.clone().add(new THREE.Vector3(0, 1.0, 0));

          this.yaw = Math.atan2(aimTarget.x - throwOrigin.x, aimTarget.z - throwOrigin.z);
          this.facingBaddieTimer = 0.75;
          this.rig.triggerSquash(1.26);
          particles.emitSparkles(throwOrigin, 0x8beeff, 10);
          bus.emit('sfx', { name: 'dwarfThrow' });
          snowballs.launchHelperSnowball(throwOrigin, aimTarget, 'baddie:');
          this.throwCooldown = DWARF_THROW_COOLDOWN;
          this.throwsFired += 1;
        }
      }
    }

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;

    const animMode: PlayerMode = isSledding
      ? 'SLEDDING'
      : isGliding
        ? 'GLIDING'
        : 'GROUNDED';
    this.rig.animate(dt, this.speed, animMode, time + 0.7);
  }
}
