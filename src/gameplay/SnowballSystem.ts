import * as THREE from 'three';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import type { InputSnapshot } from '../types';
import type { EventBus } from '../core/EventBus';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';

export interface SnowballTarget {
  id: string;
  getPosition: () => THREE.Vector3;
  radius: number;
  active: () => boolean;
  onHit: () => void;
}

export const SNOWBALL_GRAVITY = 12.5;
export const SNOWBALL_MIN_SPEED = 12.0;
export const SNOWBALL_MAX_SPEED = 24.0;

/**
 * Pure ballistic helper used by both the live 3D aim arc preview and actual thrown snowballs.
 */
export function computeSnowballVelocity(
  yaw: number,
  pitch: number,
  speed = 19.5,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const cosP = Math.cos(pitch);
  out.set(Math.sin(yaw) * cosP * speed, Math.sin(pitch) * speed, Math.cos(yaw) * cosP * speed);
  return out;
}

export function sampleBallisticPoint(
  origin: THREE.Vector3,
  velocity: THREE.Vector3,
  t: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  out.set(
    origin.x + velocity.x * t,
    origin.y + velocity.y * t - 0.5 * SNOWBALL_GRAVITY * t * t,
    origin.z + velocity.z * t,
  );
  return out;
}

/**
 * Global snowball aiming arc visualizer + projectile simulation shared across all 4 Tannheimer Tal zones.
 * Hold [F] (or Right-Click / mobile Aim button) to show the 3D trajectory arc, steer with A/D/W/S or mouse,
 * and release [F] (or press Left-Click / T) to throw!
 */
export class SnowballSystem {
  public readonly group = new THREE.Group();
  public isAiming = false;
  public aimYaw = 0;
  public aimPitch = 0.32; // Radians upward (0.12 .. 0.78)
  public aimSpeed = 19.5;

  private readonly arcDots: THREE.Mesh[] = [];
  private readonly reticle: THREE.Mesh;
  private readonly snowballs: Array<{
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
  }> = [];
  private readonly targets: SnowballTarget[] = [];
  private readonly bus: EventBus;
  private readonly particles: ParticleSystem;
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmpNdc = new THREE.Vector2();
  private readonly aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly tmpHit = new THREE.Vector3();
  private throwCooldown = 0;
  private onSnowballLandedCb: ((pos: THREE.Vector3) => void) | null = null;

  constructor(bus: EventBus, particles: ParticleSystem) {
    this.bus = bus;
    this.particles = particles;

    // 14 glowing snow-white/gold dots tracing the exact parabolic flight path
    const dotGeo = new THREE.SphereGeometry(0.11, 6, 6);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffffff : 0xffe484,
        transparent: true,
        opacity: 0.9 - i * 0.04,
      });
      const dot = new THREE.Mesh(dotGeo, mat);
      dot.visible = false;
      this.group.add(dot);
      this.arcDots.push(dot);
    }

    // Landing target reticle ring
    this.reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.reticle.rotation.x = -Math.PI / 2;
    this.reticle.visible = false;
    this.group.add(this.reticle);
  }

  setOnSnowballLanded(cb: ((pos: THREE.Vector3) => void) | null): void {
    this.onSnowballLandedCb = cb;
  }

  clearTargetsAndProjectiles(): void {
    this.targets.length = 0;
    this.isAiming = false;
    this.hideAimArc();
    for (const sb of this.snowballs) {
      this.group.remove(sb.mesh);
      sb.mesh.geometry.dispose();
      (sb.mesh.material as THREE.Material).dispose();
    }
    this.snowballs.length = 0;
  }

  registerTarget(target: SnowballTarget): void {
    this.targets.push(target);
  }

  private hideAimArc(): void {
    for (const d of this.arcDots) d.visible = false;
    this.reticle.visible = false;
  }

  private spawnSnowball(origin: THREE.Vector3, vel: THREE.Vector3): void {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xd9f2ff,
        emissiveIntensity: 0.28,
        roughness: 0.65,
      }),
    );
    mesh.position.copy(origin);
    mesh.castShadow = true;
    this.group.add(mesh);
    this.snowballs.push({ mesh, vel: vel.clone(), life: 0 });
    this.bus.emit('sfx', { name: 'snowballThrow' });
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    setPlayerYaw: (yaw: number) => void,
    input: InputSnapshot,
    terrain: HeightmapTerrain,
    frozen: boolean,
    camera?: THREE.Camera,
  ): void {
    if (this.throwCooldown > 0) this.throwCooldown -= dt;

    const launchOrigin = playerPos.clone().add(new THREE.Vector3(0, 1.05, 0));

    if (frozen) {
      if (this.isAiming) {
        this.isAiming = false;
        this.hideAimArc();
      }
    } else {
      // Entering Aim Mode when holding [F] / Right-Click / Mobile Aim button
      if (input.aimHeld) {
        if (!this.isAiming) {
          this.isAiming = true;
          this.aimYaw = playerYaw;
          this.aimPitch = 0.34;
          this.aimSpeed = 19.5;
        }

        // Mouse-cursor raycast aiming: point directly at snow or any baddie/bell while holding F/RMB!
        if (camera && input.mouseAimMoved) {
          this.tmpNdc.set(input.mouseNdcX, input.mouseNdcY);
          this.raycaster.setFromCamera(this.tmpNdc, camera);
          this.aimPlane.constant = -(playerPos.y + 0.5);
          if (this.raycaster.ray.intersectPlane(this.aimPlane, this.tmpHit)) {
            // Refine height against terrain & snap softly toward an active target near the cursor!
            const targetPoint = new THREE.Vector3(
              this.tmpHit.x,
              terrain.getHeight(this.tmpHit.x, this.tmpHit.z) + 0.6,
              this.tmpHit.z,
            );
            for (const t of this.targets) {
              if (!t.active()) continue;
              const tp = t.getPosition();
              if (Math.hypot(tp.x - targetPoint.x, tp.z - targetPoint.z) < 2.6) {
                targetPoint.copy(tp);
                break;
              }
            }
            const dx = targetPoint.x - launchOrigin.x;
            const dz = targetPoint.z - launchOrigin.z;
            const horiz = Math.max(1.5, Math.min(26, Math.hypot(dx, dz)));
            this.aimYaw = Math.atan2(dx, dz);
            const dy = targetPoint.y - launchOrigin.y;
            const desiredSpeed = THREE.MathUtils.clamp(9.5 + horiz * 0.65, SNOWBALL_MIN_SPEED, SNOWBALL_MAX_SPEED);
            this.aimSpeed = desiredSpeed;
            const flightT = horiz / (desiredSpeed * 0.92);
            const vy = (dy + 0.5 * SNOWBALL_GRAVITY * flightT * flightT) / Math.max(0.2, flightT);
            this.aimPitch = THREE.MathUtils.clamp(Math.atan2(vy, desiredSpeed * 0.92), 0.1, 0.74);
          }
        } else {
          // Keyboard / Gamepad / Mobile stick steering
          const yawTurnSpeed = 2.4;
          this.aimYaw -= input.moveX * yawTurnSpeed * dt;
          this.aimPitch = THREE.MathUtils.clamp(this.aimPitch - input.moveZ * 1.15 * dt, 0.1, 0.74);
          this.aimSpeed = THREE.MathUtils.clamp(
            this.aimSpeed - input.moveZ * 7.5 * dt,
            SNOWBALL_MIN_SPEED,
            SNOWBALL_MAX_SPEED,
          );
        }

        setPlayerYaw(this.aimYaw);

        // Render glowing parabolic trajectory arc & landing reticle
        const previewVel = computeSnowballVelocity(this.aimYaw, this.aimPitch, this.aimSpeed);
        let landed = false;
        const pt = new THREE.Vector3();
        for (let i = 0; i < this.arcDots.length; i++) {
          const t = (i + 1) * 0.11;
          sampleBallisticPoint(launchOrigin, previewVel, t, pt);
          const groundY = terrain.getHeight(pt.x, pt.z);
          if (landed) {
            this.arcDots[i].visible = false;
          } else if (pt.y <= groundY + 0.12) {
            landed = true;
            this.arcDots[i].visible = false;
            this.reticle.position.set(pt.x, groundY + 0.1, pt.z);
            this.reticle.visible = true;
          } else {
            this.arcDots[i].position.copy(pt);
            this.arcDots[i].visible = true;
          }
        }
        if (!landed) {
          // Place reticle at end of sampled arc projected to terrain
          this.reticle.position.set(pt.x, terrain.getHeight(pt.x, pt.z) + 0.1, pt.z);
          this.reticle.visible = true;
        }

        // Left-click or T while aiming throws immediately without leaving aim mode!
        if (input.snowballPressed && this.throwCooldown <= 0) {
          this.spawnSnowball(launchOrigin, previewVel);
          this.throwCooldown = 0.28;
        }
      } else {
        // Releasing [F] launches the aimed snowball!
        if (this.isAiming && input.aimReleased && this.throwCooldown <= 0) {
          const vel = computeSnowballVelocity(this.aimYaw, this.aimPitch, this.aimSpeed);
          this.spawnSnowball(launchOrigin, vel);
          this.throwCooldown = 0.28;
        }
        if (this.isAiming) {
          this.isAiming = false;
          this.hideAimArc();
        }

        // Quick-toss [T] when not manually aiming: gentle assist toward nearest active target in front
        if (input.snowballPressed && this.throwCooldown <= 0) {
          let vel = computeSnowballVelocity(playerYaw, 0.28, 18.5);
          let bestDist = 18;
          for (const target of this.targets) {
            if (!target.active()) continue;
            const tp = target.getPosition();
            const d = tp.distanceTo(launchOrigin);
            if (d < bestDist) {
              bestDist = d;
              const toTarget = tp.clone().sub(launchOrigin);
              const flightT = Math.max(0.25, d / 18.5);
              vel.set(
                toTarget.x / flightT,
                (toTarget.y + 0.5 * SNOWBALL_GRAVITY * flightT * flightT) / flightT,
                toTarget.z / flightT,
              );
            }
          }
          this.spawnSnowball(launchOrigin, vel);
          this.throwCooldown = 0.3;
        }
      }
    }

    // Step active snowballs & check collisions
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const sb = this.snowballs[i];
      sb.life += dt;
      sb.vel.y -= SNOWBALL_GRAVITY * dt;
      sb.mesh.position.addScaledVector(sb.vel, dt);

      let hit = false;
      for (const target of this.targets) {
        if (!target.active()) continue;
        if (sb.mesh.position.distanceTo(target.getPosition()) <= target.radius + 0.35) {
          hit = true;
          target.onHit();
          break;
        }
      }

      const groundY = terrain.getHeight(sb.mesh.position.x, sb.mesh.position.z);
      if (hit || sb.life > 2.6 || sb.mesh.position.y <= groundY + 0.12) {
        if (!hit) {
          const landPos = sb.mesh.position.clone();
          landPos.y = groundY;
          this.particles.emitSparkles(landPos.clone(), 0xe6f4ff, 6);
          if (sb.mesh.position.y <= groundY + 0.12) {
            this.onSnowballLandedCb?.(landPos);
          }
        }
        this.group.remove(sb.mesh);
        sb.mesh.geometry.dispose();
        (sb.mesh.material as THREE.Material).dispose();
        this.snowballs.splice(i, 1);
      }
    }
  }
}
