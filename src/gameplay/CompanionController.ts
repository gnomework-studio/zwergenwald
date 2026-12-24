import * as THREE from 'three';
import { createCompanionRig, type CompanionRig } from '../assets/builders/CompanionMesh';
import { getCompanionForm } from '../data/companions';
import {
  getCompanionLeaning,
  getCompanionMood,
  getEggCrackLevel,
  type CompanionManager,
} from './CompanionManager';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import { lerpAngle, type PlayerController } from './PlayerController';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';
import type { ScarfStyle, ZoneId } from '../types';

/**
 * Controls the active Waldfreund companion in the 3D world:
 * smooth leash-follow AI, hop/sit/sled/glide/nap behaviors, gnome heart reactions,
 * evolution sparkle celebration, off-screen animation pausing, and tap hit-testing.
 */
export class CompanionController {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public yaw = 0;

  private rig: CompanionRig | null = null;
  private currentFormId: string | null = null;
  private idleTimer = 0;
  private evolutionSwirlTimer = 0;
  private gnomeHeartCooldown = 0;
  private sledPuffTimer = 0;
  private speed = 0;

  private readonly targetPos = new THREE.Vector3();
  private readonly prevPos = new THREE.Vector3();
  private readonly renderPos = new THREE.Vector3();
  private prevYaw = 0;
  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly hitSphere = new THREE.Sphere();
  private readonly tmpVec = new THREE.Vector3();

  snapshotPrevPose(): void {
    this.prevPos.copy(this.position);
    this.prevYaw = this.yaw;
  }

  syncRenderSnapshot(): void {
    this.prevPos.copy(this.position);
    this.renderPos.copy(this.position);
    this.prevYaw = this.yaw;
    if (this.rig) {
      this.rig.root.position.copy(this.position);
      this.rig.root.rotation.y = this.yaw;
    }
  }

  applyRenderBlend(alpha: number): void {
    if (!this.rig) return;
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    this.renderPos.lerpVectors(this.prevPos, this.position, t);
    this.rig.root.position.copy(this.renderPos);
    this.rig.root.rotation.y = lerpAngle(this.prevYaw, this.yaw, t);
  }

  syncRig(manager: CompanionManager, playerScarf: ScarfStyle = 'gold'): void {
    const active = manager.getActive();
    if (!active) {
      if (this.rig) {
        this.group.remove(this.rig.root);
        this.rig.dispose();
        this.rig = null;
        this.currentFormId = null;
      }
      return;
    }

    if (this.currentFormId !== active.formId) {
      if (this.rig) {
        this.group.remove(this.rig.root);
        this.rig.dispose();
      }
      const form = getCompanionForm(active.formId);
      this.rig = createCompanionRig(form);
      this.currentFormId = active.formId;
      this.group.add(this.rig.root);
      this.rig.triggerSquash(1.3);
      this.syncRenderSnapshot();
    }

    if (this.rig) {
      if (active.stage === 'egg') {
        this.rig.setCrackLevel(getEggCrackLevel(active.eggCarrySeconds));
      } else {
        this.rig.setAccessory(active.accessory, playerScarf);
      }
    }
  }

  snapNearPlayer(player: PlayerController, terrain: HeightmapTerrain): void {
    const backX = player.position.x - Math.sin(player.yaw) * 1.9 + Math.cos(player.yaw) * 0.9;
    const backZ = player.position.z - Math.cos(player.yaw) * 1.9 - Math.sin(player.yaw) * 0.9;
    const y = terrain.getHeight(backX, backZ);
    this.position.set(backX, y, backZ);
    this.yaw = player.yaw;
    this.syncRenderSnapshot();
  }

  triggerCareVisual(
    kind: 'hearts' | 'warm' | 'nap' | 'eat' | 'sparkle',
    particles: ParticleSystem,
  ): void {
    if (!this.rig) return;
    const fxPos = this.position.clone().add(new THREE.Vector3(0, 0.7, 0));
    if (kind === 'hearts') {
      this.rig.showEmote('heart', 2.4);
      this.rig.triggerSquash(1.22);
      particles.emitSparkles(fxPos, 0xff8fab, 10);
    } else if (kind === 'warm') {
      this.rig.showEmote('heart', 2.0);
      this.rig.triggerSquash(1.16);
      particles.emitSparkles(fxPos, 0xffb84d, 16);
    } else if (kind === 'nap') {
      this.rig.showEmote('zzz', 4.0);
    } else if (kind === 'eat') {
      this.rig.showEmote('heart', 2.0);
      this.rig.triggerSquash(0.8);
      particles.emitSparkles(fxPos, 0xffe484, 14);
    } else if (kind === 'sparkle') {
      this.evolutionSwirlTimer = 2.6;
      this.rig.showEmote('heart', 3.0);
      this.rig.triggerSquash(1.35);
      particles.emitSparkles(fxPos, 0xffe066, 32);
      particles.emitSparkles(fxPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x9ef0ff, 22);
    }
  }

  /**
   * Secondary tap-to-care raycast test against a generous sphere around the companion.
   */
  hitTestRay(raycaster: THREE.Raycaster): boolean {
    if (!this.rig || !this.group.visible) return false;
    this.hitSphere.center.set(this.position.x, this.position.y + 0.52, this.position.z);
    this.hitSphere.radius = 0.85;
    return raycaster.ray.intersectsSphere(this.hitSphere);
  }

  update(
    dt: number,
    time: number,
    manager: CompanionManager,
    player: PlayerController,
    terrain: HeightmapTerrain,
    zoneId: ZoneId,
    camera: THREE.Camera,
    particles: ParticleSystem,
    opts: {
      inInterior: boolean;
      inBakery: boolean;
      nearFire: boolean;
      gnomePositions: THREE.Vector3[];
      reducedMotion: boolean;
      paused: boolean;
      playerScarf?: ScarfStyle;
      overrideTarget?: {
        x: number;
        z: number;
        speedMult?: number;
        teleport?: boolean;
        crouched?: boolean;
      } | null;
      overrideAuraColor?: number | null;
    },
  ): void {
    const scarf = opts.playerScarf ?? 'gold';
    this.syncRig(manager, scarf);
    const active = manager.getActive();
    if (!active || !this.rig) return;

    const nearWarmth = opts.nearFire || opts.inInterior || (player.lanternUnlocked && player.lanternLit);
    const playerHorizSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    const isSledding = player.mode === 'SLEDDING';
    const isGliding = player.mode === 'GLIDING';

    if (!opts.paused) {
      manager.tickActivePlay(dt, zoneId, {
        inBakery: opts.inBakery,
        nearWarmth,
        isMoving: playerHorizSpeed > 0.45,
        isSleddingOrGliding: isSledding || isGliding,
      });
      // Re-sync in case egg hatched or companion evolved on this tick
      this.syncRig(manager, scarf);
    }

    const latest = manager.getActive();
    if (!latest || !this.rig) return;

    const mood = getCompanionMood(latest);
    const leaning = getCompanionLeaning(latest);
    const auraColor = opts.overrideAuraColor ?? leaning.auraColor;

    // Off-screen frustum culling for mobile CPU/battery efficiency
    this.projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);
    this.hitSphere.center.set(this.position.x, this.position.y + 0.5, this.position.z);
    this.hitSphere.radius = 1.4;
    const onScreen = this.frustum.intersectsSphere(this.hitSphere);

    // Follow / Leash positioning (or active companion mini-game override)
    if (latest.stage === 'egg') {
      // Gently hover behind Seppi's left shoulder
      this.targetPos.set(
        player.position.x - Math.sin(player.yaw) * 0.95 - Math.cos(player.yaw) * 0.65,
        player.position.y + 0.72,
        player.position.z - Math.cos(player.yaw) * 0.95 + Math.sin(player.yaw) * 0.65,
      );
      this.position.lerp(this.targetPos, Math.min(1, dt * 7));
      this.yaw = player.yaw;
      this.speed = playerHorizSpeed;
    } else if (opts.overrideTarget) {
      const ov = opts.overrideTarget;
      manager.wakeUp();
      if (ov.teleport) {
        this.position.set(ov.x, terrain.getHeight(ov.x, ov.z), ov.z);
        this.speed = 0;
        this.idleTimer = 3;
        this.syncRenderSnapshot();
      } else {
        const dx = ov.x - this.position.x;
        const dz = ov.z - this.position.z;
        const gap = Math.hypot(dx, dz);
        if (gap > 0.35) {
          const maxSpd = 7.4 * (ov.speedMult ?? 1.25);
          const moveSpd = Math.min(maxSpd, Math.max(3.6, gap * 3.4));
          const step = Math.min(gap, moveSpd * dt);
          this.position.x += (dx / gap) * step;
          this.position.z += (dz / gap) * step;
          this.speed = moveSpd;
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - this.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.yaw += diff * Math.min(1, dt * 12);
          this.idleTimer = 0;
        } else {
          this.speed = 0;
          this.idleTimer = 2.5;
        }
        const groundY = terrain.getHeight(this.position.x, this.position.z);
        this.position.y += (groundY - this.position.y) * Math.min(1, dt * 12);
      }
    } else {
      const distToPlayer = Math.hypot(
        player.position.x - this.position.x,
        player.position.z - this.position.z,
      );

      // Wake up cheerfully if player walks away while napping
      if (manager.isNapping() && distToPlayer > 7.0) {
        manager.wakeUp();
      }

      if (manager.isNapping()) {
        this.speed = 0;
        const groundY = terrain.getHeight(this.position.x, this.position.z);
        this.position.y += (groundY - this.position.y) * Math.min(1, dt * 8);
      } else {
        // Desired cozy offset beside/behind Seppi (closer beside when sledding or gliding)
        const sideOffset = isSledding || isGliding ? 1.55 : 0.85;
        const backOffset = isSledding ? 0.45 : 1.75;
        this.targetPos.set(
          player.position.x - Math.sin(player.yaw) * backOffset + Math.cos(player.yaw) * sideOffset,
          player.position.y,
          player.position.z - Math.cos(player.yaw) * backOffset - Math.sin(player.yaw) * sideOffset,
        );

        const dx = this.targetPos.x - this.position.x;
        const dz = this.targetPos.z - this.position.z;
        const gap = Math.hypot(dx, dz);

        if (gap > 22) {
          // Teleport gently if player took the gondola or zipped far ahead
          this.position.x = this.targetPos.x;
          this.position.z = this.targetPos.z;
          this.position.y = terrain.getHeight(this.position.x, this.position.z);
          this.speed = 0;
          this.syncRenderSnapshot();
        } else if (gap > 0.55) {
          const baseMax = isSledding ? Math.max(9.5, playerHorizSpeed * 1.15) : 6.4;
          const maxSpd = baseMax * mood.followSpeedMultiplier;
          const moveSpd = Math.min(maxSpd, gap * 3.1);
          const step = Math.min(gap, moveSpd * dt);
          this.position.x += (dx / gap) * step;
          this.position.z += (dz / gap) * step;
          this.speed = moveSpd;

          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - this.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.yaw += diff * Math.min(1, dt * 10);
        } else {
          this.speed *= Math.exp(-10 * dt);
        }

        const groundY = terrain.getHeight(this.position.x, this.position.z);
        const skyLift =
          isGliding && (latest.element === 'sky' || latest.element === 'aurora')
            ? Math.max(groundY, player.position.y + 0.15)
            : isGliding
              ? Math.max(groundY, player.position.y - 0.1)
              : groundY;
        this.position.y += (skyLift - this.position.y) * Math.min(1, dt * 11);

        // Idle sit timer
        if (playerHorizSpeed < 0.25 && this.speed < 0.35) {
          this.idleTimer += dt;
        } else {
          this.idleTimer = 0;
        }

        // Tiny snow puffs when sledding alongside Seppi
        if (isSledding && this.speed > 4.2 && !opts.reducedMotion && onScreen) {
          this.sledPuffTimer -= dt;
          if (this.sledPuffTimer <= 0) {
            this.sledPuffTimer = 0.22;
            particles.emitSnowSpray(this.position, this.yaw);
          }
        }
      }

      // Friendly heart reaction when gnomes are nearby!
      if (this.gnomeHeartCooldown > 0) {
        this.gnomeHeartCooldown -= dt;
      } else if (opts.gnomePositions.length > 0 && !manager.isNapping()) {
        for (const gp of opts.gnomePositions) {
          if (gp.distanceToSquared(this.position) < 4.5 * 4.5) {
            this.rig.showEmote('heart', 2.2);
            this.gnomeHeartCooldown = 14;
            break;
          }
        }
      }
    }

    // Evolution golden firefly swirl VFX
    if (this.evolutionSwirlTimer > 0) {
      this.evolutionSwirlTimer -= dt;
      if (!opts.reducedMotion && Math.random() < 0.55) {
        const ang = time * 6.5;
        this.tmpVec.set(
          this.position.x + Math.cos(ang) * 0.95,
          this.position.y + 0.4 + (2.6 - this.evolutionSwirlTimer) * 0.45,
          this.position.z + Math.sin(ang) * 0.95,
        );
        particles.emitSparkles(this.tmpVec, auraColor, 2);
      }
    }

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;

    this.rig.animate({
      dt,
      time,
      speed: this.speed,
      sitting: Boolean(opts.overrideTarget?.crouched) || (this.idleTimer > 1.8 && !manager.isNapping()),
      napping: manager.isNapping(),
      droopy: mood.droopy,
      gliding: isGliding && latest.stage !== 'egg' && !opts.overrideTarget,
      sledding: isSledding && latest.stage !== 'egg' && !opts.overrideTarget,
      crackLevel: getEggCrackLevel(latest.eggCarrySeconds),
      auraColor,
      reducedMotion: opts.reducedMotion,
      onScreen,
    });
  }
}
