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
export const SNOWBALL_AUTO_AIM_RANGE = 26.0;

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
 * Solves an accurate, kid-friendly parabolic throw from origin to targetPos under SNOWBALL_GRAVITY.
 */
export function solveBallisticThrow(
  origin: THREE.Vector3,
  targetPos: THREE.Vector3,
): { yaw: number; pitch: number; speed: number; velocity: THREE.Vector3 } {
  const dx = targetPos.x - origin.x;
  const dz = targetPos.z - origin.z;
  const dy = targetPos.y - origin.y;
  const horiz = Math.max(0.8, Math.hypot(dx, dz));
  const yaw = Math.atan2(dx, dz);

  const horizSpeed = THREE.MathUtils.clamp(
    11.5 + horiz * 0.52,
    SNOWBALL_MIN_SPEED * 0.85,
    SNOWBALL_MAX_SPEED * 0.92,
  );
  const flightT = Math.max(0.16, horiz / horizSpeed);
  const vx = dx / flightT;
  const vz = dz / flightT;
  const vy = (dy + 0.5 * SNOWBALL_GRAVITY * flightT * flightT) / flightT;

  const velocity = new THREE.Vector3(vx, vy, vz);
  const speed = THREE.MathUtils.clamp(velocity.length(), SNOWBALL_MIN_SPEED, SNOWBALL_MAX_SPEED);
  const pitch = THREE.MathUtils.clamp(Math.atan2(vy, Math.hypot(vx, vz)), 0.08, 0.78);
  return { yaw, pitch, speed, velocity };
}

/**
 * Global snowball aiming arc visualizer + kid-friendly auto-aim & projectile simulation.
 * - Quick Tap [F] / [T] / Mobile ❄️ Snow: instantly auto-aims toward the nearest active baddie or target!
 * - Hold [F] / Right-Click / Mobile ❄️ Snow: shows the 3D trajectory arc with gentle target magnetism
 *   and a glowing golden Lock-On Ring!
 */
export class SnowballSystem {
  public readonly group = new THREE.Group();
  public isAiming = false;
  public isLockedOn = false;
  public aimYaw = 0;
  public aimPitch = 0.32; // Radians upward (0.08 .. 0.78)
  public aimSpeed = 19.5;

  private readonly arcDots: THREE.Mesh[] = [];
  private readonly reticle: THREE.Mesh;
  private readonly lockRing: THREE.Group;
  private readonly snowballs: Array<{
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    onlyTargetPrefix?: string;
  }> = [];
  private readonly targets: SnowballTarget[] = [];
  private readonly bus: EventBus;
  private readonly particles: ParticleSystem;
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmpNdc = new THREE.Vector2();
  private readonly aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly tmpHit = new THREE.Vector3();
  private throwCooldown = 0;
  private aimHoldSeconds = 0;
  private lockFlashTimer = 0;
  private lockFlashPos = new THREE.Vector3();
  private elapsed = 0;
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

    // Glowing 3D Lock-On Ring hovering around an assisted target (baddie or Snowball Toss ring!)
    this.lockRing = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.16, 20),
      new THREE.MeshBasicMaterial({
        color: 0x8beeff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
      }),
    );
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.68, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffe67a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      }),
    );
    inner.rotation.x = -Math.PI / 2;
    this.lockRing.add(outer, inner);
    this.lockRing.visible = false;
    this.group.add(this.lockRing);
  }

  setOnSnowballLanded(cb: ((pos: THREE.Vector3) => void) | null): void {
    this.onSnowballLandedCb = cb;
  }

  clearTargetsAndProjectiles(): void {
    this.targets.length = 0;
    this.isAiming = false;
    this.isLockedOn = false;
    this.aimHoldSeconds = 0;
    this.lockFlashTimer = 0;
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

  findBestTarget(
    origin: THREE.Vector3,
    facingYaw: number,
    maxRange = SNOWBALL_AUTO_AIM_RANGE,
  ): SnowballTarget | null {
    const fwdX = Math.sin(facingYaw);
    const fwdZ = Math.cos(facingYaw);
    let best: SnowballTarget | null = null;
    let bestScore = Infinity;

    for (const t of this.targets) {
      if (!t.active()) continue;
      const tp = t.getPosition();
      const dx = tp.x - origin.x;
      const dz = tp.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > maxRange || d < 0.4) continue;

      // Prefer closer targets & targets roughly in front, while still catching nearby chasers!
      const dot = (dx * fwdX + dz * fwdZ) / d;
      const anglePenalty = (1 - dot) * 3.8;
      const score = d + anglePenalty;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  private hideAimArc(): void {
    for (const d of this.arcDots) d.visible = false;
    this.reticle.visible = false;
    if (this.lockFlashTimer <= 0) {
      this.lockRing.visible = false;
    }
  }

  private spawnSnowball(origin: THREE.Vector3, vel: THREE.Vector3): void {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.26, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xd9f2ff,
        emissiveIntensity: 0.34,
        roughness: 0.55,
      }),
    );
    mesh.position.copy(origin);
    mesh.castShadow = true;
    this.group.add(mesh);
    this.snowballs.push({ mesh, vel: vel.clone(), life: 0 });
    this.bus.emit('sfx', { name: 'snowballThrow' });
  }

  /**
   * Launches a visible frosty-blue parabolic snowball from a companion helper (Gipfel-Fritzi).
   * Optionally restricts hits to targets matching onlyTargetPrefix (e.g. 'baddie:') so Fritzi
   * helps protect Seppi without popping Seppi's Festive Snow-Balloons or Pine-Bells!
   */
  launchHelperSnowball(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    onlyTargetPrefix?: string,
  ): void {
    const sol = solveBallisticThrow(origin, targetPos);
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.27, 1),
      new THREE.MeshStandardMaterial({
        color: 0xe6f8ff,
        emissive: 0x62d4ff,
        emissiveIntensity: 0.72,
        roughness: 0.4,
      }),
    );
    mesh.position.copy(origin);
    mesh.castShadow = true;
    this.group.add(mesh);
    this.snowballs.push({
      mesh,
      vel: sol.velocity.clone(),
      life: 0,
      onlyTargetPrefix,
    });
  }

  private fireAutoAimThrow(
    launchOrigin: THREE.Vector3,
    playerYaw: number,
    setPlayerYaw: (yaw: number) => void,
  ): void {
    const best = this.findBestTarget(launchOrigin, playerYaw, SNOWBALL_AUTO_AIM_RANGE);
    if (best) {
      const tp = best.getPosition();
      const sol = solveBallisticThrow(launchOrigin, tp);
      setPlayerYaw(sol.yaw);
      this.lockFlashPos.copy(tp);
      this.lockFlashTimer = 0.35;
      this.spawnSnowball(launchOrigin, sol.velocity);
    } else {
      const vel = computeSnowballVelocity(playerYaw, 0.28, 18.5);
      this.spawnSnowball(launchOrigin, vel);
    }
    this.throwCooldown = 0.28;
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
    this.elapsed += dt;
    if (this.throwCooldown > 0) this.throwCooldown -= dt;
    if (this.lockFlashTimer > 0) {
      this.lockFlashTimer = Math.max(0, this.lockFlashTimer - dt);
      this.lockRing.visible = true;
      this.lockRing.position.set(this.lockFlashPos.x, this.lockFlashPos.y, this.lockFlashPos.z);
      this.lockRing.rotation.y = this.elapsed * 3.5;
      const pulse = 1 + Math.sin(this.elapsed * 16) * 0.1;
      this.lockRing.scale.setScalar(pulse);
    }

    const launchOrigin = playerPos.clone().add(new THREE.Vector3(0, 1.05, 0));

    if (frozen) {
      if (this.isAiming) {
        this.isAiming = false;
        this.isLockedOn = false;
        this.aimHoldSeconds = 0;
        this.hideAimArc();
      }
    } else {
      // Entering Aim Mode when holding [F] / Right-Click / Mobile Snow button
      if (input.aimHeld) {
        this.aimHoldSeconds += dt;
        let lockedTarget: SnowballTarget | null = null;

        if (!this.isAiming) {
          this.isAiming = true;
          this.aimHoldSeconds = 0;
          // Immediately pre-lock onto the best active target so aiming feels effortless!
          const best = this.findBestTarget(launchOrigin, playerYaw, SNOWBALL_AUTO_AIM_RANGE);
          if (best) {
            const sol = solveBallisticThrow(launchOrigin, best.getPosition());
            this.aimYaw = sol.yaw;
            this.aimPitch = sol.pitch;
            this.aimSpeed = sol.speed;
            lockedTarget = best;
          } else {
            this.aimYaw = playerYaw;
            this.aimPitch = 0.34;
            this.aimSpeed = 19.5;
          }
        }

        // Mouse-cursor raycast aiming with generous target snap
        if (camera && input.mouseAimMoved) {
          this.tmpNdc.set(input.mouseNdcX, input.mouseNdcY);
          this.raycaster.setFromCamera(this.tmpNdc, camera);
          this.aimPlane.constant = -(playerPos.y + 0.5);
          if (this.raycaster.ray.intersectPlane(this.aimPlane, this.tmpHit)) {
            const targetPoint = new THREE.Vector3(
              this.tmpHit.x,
              terrain.getHeight(this.tmpHit.x, this.tmpHit.z) + 0.6,
              this.tmpHit.z,
            );
            for (const t of this.targets) {
              if (!t.active()) continue;
              const tp = t.getPosition();
              if (Math.hypot(tp.x - targetPoint.x, tp.z - targetPoint.z) < 3.8) {
                targetPoint.copy(tp);
                lockedTarget = t;
                break;
              }
            }
            const sol = solveBallisticThrow(launchOrigin, targetPoint);
            this.aimYaw = sol.yaw;
            this.aimPitch = sol.pitch;
            this.aimSpeed = sol.speed;
          }
        } else {
          // Keyboard / Gamepad / Mobile stick steering
          const yawTurnSpeed = 2.4;
          this.aimYaw -= input.moveX * yawTurnSpeed * dt;
          this.aimPitch = THREE.MathUtils.clamp(this.aimPitch - input.moveZ * 1.15 * dt, 0.08, 0.78);
          this.aimSpeed = THREE.MathUtils.clamp(
            this.aimSpeed - input.moveZ * 7.5 * dt,
            SNOWBALL_MIN_SPEED,
            SNOWBALL_MAX_SPEED,
          );

          // Subtle aim-assist magnetism toward any active target near the current aim line!
          let bestAssist: SnowballTarget | null = null;
          let bestAngle = 0.36; // ~20° generous cozy cone
          for (const t of this.targets) {
            if (!t.active()) continue;
            const tp = t.getPosition();
            const d = Math.hypot(tp.x - launchOrigin.x, tp.z - launchOrigin.z);
            if (d > SNOWBALL_AUTO_AIM_RANGE || d < 0.6) continue;
            const targetYaw = Math.atan2(tp.x - launchOrigin.x, tp.z - launchOrigin.z);
            let diff = (targetYaw - this.aimYaw + Math.PI) % (Math.PI * 2);
            if (diff < 0) diff += Math.PI * 2;
            diff = Math.abs(diff - Math.PI);
            if (diff < bestAngle) {
              bestAngle = diff;
              bestAssist = t;
            }
          }
          if (bestAssist) {
            lockedTarget = bestAssist;
            // When not actively steering away, gently track moving targets (like Krampus!)
            if (Math.hypot(input.moveX, input.moveZ) < 0.15) {
              const sol = solveBallisticThrow(launchOrigin, bestAssist.getPosition());
              const pull = 1 - Math.exp(-8 * dt);
              this.aimYaw += Math.atan2(Math.sin(sol.yaw - this.aimYaw), Math.cos(sol.yaw - this.aimYaw)) * pull;
              this.aimPitch += (sol.pitch - this.aimPitch) * pull;
              this.aimSpeed += (sol.speed - this.aimSpeed) * pull;
            }
          }
        }

        setPlayerYaw(this.aimYaw);
        this.isLockedOn = Boolean(lockedTarget);

        // Update 3D Lock-On Ring when locked onto a target
        if (lockedTarget) {
          const lp = lockedTarget.getPosition();
          this.lockRing.visible = true;
          this.lockRing.position.set(lp.x, lp.y, lp.z);
          this.lockRing.rotation.y = this.elapsed * 3.0;
          this.lockRing.scale.setScalar(1 + Math.sin(this.elapsed * 7) * 0.08);
        } else if (this.lockFlashTimer <= 0) {
          this.lockRing.visible = false;
        }

        // Render glowing parabolic trajectory arc & landing reticle
        const previewVel = lockedTarget
          ? solveBallisticThrow(launchOrigin, lockedTarget.getPosition()).velocity
          : computeSnowballVelocity(this.aimYaw, this.aimPitch, this.aimSpeed);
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
          this.reticle.position.set(pt.x, terrain.getHeight(pt.x, pt.z) + 0.1, pt.z);
          this.reticle.visible = true;
        }

        // Left-click or T while aiming throws immediately without leaving aim mode!
        if (input.snowballPressed && this.throwCooldown <= 0) {
          this.spawnSnowball(launchOrigin, previewVel);
          this.throwCooldown = 0.28;
        }
      } else {
        // Releasing [F] / Mobile Snow: quick tap (< 0.24s) uses instant Auto-Aim!
        if (this.isAiming && input.aimReleased && this.throwCooldown <= 0) {
          if (this.aimHoldSeconds < 0.24) {
            this.fireAutoAimThrow(launchOrigin, playerYaw, setPlayerYaw);
          } else {
            const vel = computeSnowballVelocity(this.aimYaw, this.aimPitch, this.aimSpeed);
            this.spawnSnowball(launchOrigin, vel);
            this.throwCooldown = 0.28;
          }
        }
        if (this.isAiming) {
          this.isAiming = false;
          this.isLockedOn = false;
          this.aimHoldSeconds = 0;
          this.hideAimArc();
        }

        // Direct quick-toss [T] or Mobile tap on ❄️ Snow: instant Auto-Aim Throw!
        if (input.snowballPressed && this.throwCooldown <= 0) {
          this.fireAutoAimThrow(launchOrigin, playerYaw, setPlayerYaw);
        }
      }
    }

    // Step active snowballs & check collisions (generous cozy hit radius!)
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const sb = this.snowballs[i];
      sb.life += dt;
      sb.vel.y -= SNOWBALL_GRAVITY * dt;
      sb.mesh.position.addScaledVector(sb.vel, dt);

      let hit = false;
      for (const target of this.targets) {
        if (!target.active()) continue;
        if (sb.onlyTargetPrefix && !target.id.startsWith(sb.onlyTargetPrefix)) continue;
        if (sb.mesh.position.distanceTo(target.getPosition()) <= target.radius + 0.65) {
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
