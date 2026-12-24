import * as THREE from 'three';
import type { CameraMode, VistaZone } from '../types';

export interface CameraFollowOptions {
  mode: CameraMode;
  playerYaw: number;
  moveSpeed: number;
  isAiming?: boolean;
  pitchDelta?: number;
  recenterPressed?: boolean;
  getTerrainHeight?: (x: number, z: number) => number;
}

export const CAMERA_MIN_PITCH = 0.1; // ~6° super-low angle (covered bridge / hero view)
export const CAMERA_MAX_PITCH = 0.78; // ~45° high alpine overview
export const CAMERA_DEFAULT_PITCH = 0.36; // ~21° cozy storybook third-person angle
export const CAMERA_DEFAULT_DIST = 13.6;

export function normalizeAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0; // Radians around Y (0 = looking north / -Z)
  public pitch = CAMERA_DEFAULT_PITCH; // Vertical elevation angle in radians
  private effectivePitch = CAMERA_DEFAULT_PITCH;
  private currentDistance = CAMERA_DEFAULT_DIST;
  private currentLookAt = new THREE.Vector3();
  private readonly simPosition = new THREE.Vector3();
  private readonly prevPosition = new THREE.Vector3();
  private readonly prevLookAt = new THREE.Vector3();
  private readonly renderPosition = new THREE.Vector3();
  private readonly renderLookAt = new THREE.Vector3();
  private baseFov = 48;
  private initialized = false;
  private shakeIntensity = 0;
  private shakeTimer = 0;
  private manualHoldTimer = 0;
  private turnPersistTimer = 0;
  private backWalkTimer = 0;
  private recenterTargetYaw: number | null = null;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.2, 320);
  }

  addShake(intensity: number, duration = 0.2): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  private computeSphericalPos(target: THREE.Vector3, dist: number, pitch: number): THREE.Vector3 {
    const horiz = Math.cos(pitch) * dist;
    const vert = Math.sin(pitch) * dist + 1.1;
    return new THREE.Vector3(
      target.x + Math.sin(this.yaw) * horiz,
      target.y + vert,
      target.z + Math.cos(this.yaw) * horiz,
    );
  }

  /** Restores real camera pose before a fixed step and snapshots it as the previous pose. */
  snapshotPrevPose(): void {
    if (this.initialized) {
      this.camera.position.copy(this.simPosition);
    }
    this.prevPosition.copy(this.simPosition);
    this.prevLookAt.copy(this.currentLookAt);
  }

  /** Resets previous & current render snapshots to the camera's current pose (for snaps/teleports/photo mode). */
  syncRenderSnapshot(): void {
    this.simPosition.copy(this.camera.position);
    this.prevPosition.copy(this.camera.position);
    this.renderPosition.copy(this.camera.position);
    this.prevLookAt.copy(this.currentLookAt);
    this.renderLookAt.copy(this.currentLookAt);
  }

  /** Blends visual camera position & look-at target for high-refresh rendering without altering real camera state. */
  applyRenderBlend(alpha: number): void {
    if (!this.initialized) return;
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    this.renderPosition.lerpVectors(this.prevPosition, this.simPosition, t);
    this.renderLookAt.lerpVectors(this.prevLookAt, this.currentLookAt, t);
    this.camera.position.copy(this.renderPosition);
    this.camera.lookAt(this.renderLookAt);
  }

  snapTo(target: THREE.Vector3): void {
    this.currentLookAt.copy(target).add(new THREE.Vector3(0, 1.3, 0));
    this.effectivePitch = this.pitch;
    this.currentDistance = CAMERA_DEFAULT_DIST;
    this.initialized = true;
    this.manualHoldTimer = 0;
    this.turnPersistTimer = 0;
    this.backWalkTimer = 0;
    this.recenterTargetYaw = null;
    this.camera.position.copy(
      this.computeSphericalPos(target, this.currentDistance, this.effectivePitch),
    );
    this.camera.lookAt(this.currentLookAt);
    this.syncRenderSnapshot();
  }

  snapBehind(target: THREE.Vector3, playerYaw: number): void {
    this.yaw = normalizeAngle(playerYaw + Math.PI);
    this.snapTo(target);
  }

  /** Smoothly swings the camera directly behind Seppi (triggered by double-tap or [V]). */
  requestRecenterBehind(playerYaw: number): void {
    this.recenterTargetYaw = normalizeAngle(playerYaw + Math.PI);
    this.manualHoldTimer = 0;
    this.turnPersistTimer = 0;
    this.backWalkTimer = 0;
  }

  setCustomPose(pos: THREE.Vector3, lookAt: THREE.Vector3, fov = 48): void {
    this.currentLookAt.copy(lookAt);
    this.camera.position.copy(pos);
    this.camera.lookAt(lookAt);
    this.syncRenderSnapshot();
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  update(
    dt: number,
    target: THREE.Vector3,
    yawDelta: number,
    vistaZones: readonly VistaZone[],
    reducedMotion: boolean,
    sledSpeed = 0,
    followOpts?: CameraFollowOptions,
  ): void {
    const pitchDelta = followOpts?.pitchDelta ?? 0;

    // 1. Instant, responsive 2-axis manual orbit (horizontal yaw + vertical pitch)
    const manualMoved = Math.abs(yawDelta) > 0.0005 || Math.abs(pitchDelta) > 0.0005;
    if (Math.abs(yawDelta) > 0.0005) {
      this.yaw = normalizeAngle(this.yaw + yawDelta);
    }
    if (Math.abs(pitchDelta) > 0.0005) {
      this.pitch = THREE.MathUtils.clamp(
        this.pitch + pitchDelta,
        CAMERA_MIN_PITCH,
        CAMERA_MAX_PITCH,
      );
    }
    if (manualMoved) {
      // Respect the player's manual adjustment — pause auto-follow cleanly and cancel recenter
      this.manualHoldTimer = 2.2;
      this.turnPersistTimer = 0;
      this.backWalkTimer = 0;
      this.recenterTargetYaw = null;
    } else if (this.manualHoldTimer > 0) {
      this.manualHoldTimer = Math.max(0, this.manualHoldTimer - dt);
    }

    // 2. Smooth Quick-Recenter behind Seppi (double-tap open screen or [V] key)
    if (followOpts?.recenterPressed && !followOpts.isAiming) {
      this.requestRecenterBehind(followOpts.playerYaw);
    }
    if (this.recenterTargetYaw !== null && dt > 0.0001) {
      const diff = normalizeAngle(this.recenterTargetYaw - this.yaw);
      if (Math.abs(diff) < 0.025) {
        this.yaw = this.recenterTargetYaw;
        this.recenterTargetYaw = null;
      } else {
        const step = diff * (1 - Math.exp(-9.5 * dt));
        this.yaw = normalizeAngle(this.yaw + step);
      }
    }

    // 3. Responsive, Non-Magnifying Follow-Behind Camera (when mode === 'follow'):
    //    - 20° calm forward cone: small steering nudges NEVER magnify or wiggle the camera.
    //    - Sustained turns (>20°) ramp in cleanly and swing behind Seppi in ~1s (faster on sled).
    //    - Brief steps toward the camera stay steady; sustained walking toward camera gently swings around.
    if (
      this.initialized &&
      dt > 0.0001 &&
      this.recenterTargetYaw === null &&
      followOpts &&
      followOpts.mode === 'follow' &&
      !followOpts.isAiming &&
      this.manualHoldTimer <= 0 &&
      followOpts.moveSpeed > 0.45
    ) {
      const idealYaw = normalizeAngle(followOpts.playerYaw + Math.PI);
      const angleDiff = normalizeAngle(idealYaw - this.yaw);
      const absDiff = Math.abs(angleDiff);
      const isSled = sledSpeed > 1.2;
      const forwardDeadzone = isSled ? 0.2 : 0.35; // ~11° on sled, ~20° on foot

      if (absDiff <= forwardDeadzone) {
        // Inside the calm forward cone — zero camera rotation!
        this.turnPersistTimer = Math.max(0, this.turnPersistTimer - dt * 3.0);
        this.backWalkTimer = Math.max(0, this.backWalkTimer - dt * 3.0);
      } else if (absDiff >= 2.45) {
        // Walking straight toward the camera: hold calm briefly, then gently swing behind if sustained
        this.turnPersistTimer = Math.max(0, this.turnPersistTimer - dt * 2.0);
        this.backWalkTimer = Math.min(2.0, this.backWalkTimer + dt);
        if (this.backWalkTimer >= 0.85) {
          const backRate = reducedMotion ? 0.8 : 1.35;
          const step = Math.sign(angleDiff) * Math.min(absDiff, backRate * dt);
          this.yaw = normalizeAngle(this.yaw + step);
        }
      } else {
        // Deliberate turn (20°..140°): short grace window prevents twitching, then smoothly follows behind!
        this.backWalkTimer = Math.max(0, this.backWalkTimer - dt * 3.0);
        this.turnPersistTimer = Math.min(1.0, this.turnPersistTimer + dt);
        const grace = isSled ? 0.04 : 0.16;
        if (this.turnPersistTimer > grace) {
          const ramp = Math.min(1, (this.turnPersistTimer - grace) / 0.25);
          const excess = absDiff - forwardDeadzone;
          const gain = isSled ? 2.5 : reducedMotion ? 1.15 : 1.85;
          const maxRate = isSled ? 2.2 : reducedMotion ? 0.95 : 1.55;
          const turnRate = Math.min(maxRate, excess * gain) * ramp;
          const step = Math.sign(angleDiff) * Math.min(excess, turnRate * dt);
          this.yaw = normalizeAngle(this.yaw + step);
        }
      }
    } else if (!followOpts || followOpts.moveSpeed <= 0.45) {
      this.turnPersistTimer = Math.max(0, this.turnPersistTimer - dt * 3.0);
      this.backWalkTimer = Math.max(0, this.backWalkTimer - dt * 3.0);
    }

    // 4. Vista Zones: blend distance, FOV, and automatic low-ceiling pitch cap (e.g. Covered Bridge!)
    let desiredDistance = CAMERA_DEFAULT_DIST;
    let desiredFov = this.baseFov;
    let pitchCap = CAMERA_MAX_PITCH;

    for (const v of vistaZones) {
      if (target.distanceTo(v.center) <= v.radius) {
        const horizLen = Math.hypot(v.cameraOffset.x, v.cameraOffset.z);
        desiredDistance = THREE.MathUtils.clamp(
          Math.hypot(horizLen, v.cameraOffset.y),
          8.0,
          23.0,
        );
        desiredFov = v.fov;
        if (typeof v.maxPitch === 'number') {
          pitchCap = Math.min(pitchCap, v.maxPitch);
        }
        break;
      }
    }

    // Joyful dynamic FOV kick when sledding fast downhill!
    if (!reducedMotion && sledSpeed > 5.5) {
      desiredFov += Math.min(7.5, (sledSpeed - 5.5) * 0.9);
    }

    const smooth = reducedMotion ? 1 : 1 - Math.exp(-4.5 * dt);
    const desiredPitch = Math.min(this.pitch, pitchCap);
    this.effectivePitch += (desiredPitch - this.effectivePitch) * smooth;
    this.currentDistance += (desiredDistance - this.currentDistance) * smooth;

    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov += (desiredFov - this.camera.fov) * smooth;
      this.camera.updateProjectionMatrix();
    }

    const desiredPos = this.computeSphericalPos(target, this.currentDistance, this.effectivePitch);

    // Prevent the camera from clipping into snowbanks/hills when tilted to a low angle!
    if (followOpts?.getTerrainHeight) {
      const groundAtCam = followOpts.getTerrainHeight(desiredPos.x, desiredPos.z);
      if (desiredPos.y < groundAtCam + 0.95) {
        desiredPos.y = groundAtCam + 0.95;
      }
    }

    // Raise look target slightly at low angles so you see further down bridges & alpine valleys
    const lookHeight = 1.05 + (1 - (this.effectivePitch - CAMERA_MIN_PITCH) / (CAMERA_MAX_PITCH - CAMERA_MIN_PITCH)) * 0.5;
    const desiredLook = target.clone().add(new THREE.Vector3(0, lookHeight, 0));

    if (!this.initialized) {
      this.camera.position.copy(desiredPos);
      this.currentLookAt.copy(desiredLook);
      this.initialized = true;
      this.syncRenderSnapshot();
    } else {
      const follow = 1 - Math.exp(-8.5 * dt);
      this.camera.position.copy(this.simPosition).lerp(desiredPos, follow);
      this.currentLookAt.lerp(desiredLook, follow);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (!reducedMotion) {
        const amp = this.shakeIntensity * (this.shakeTimer / 0.25);
        this.camera.position.x += (Math.random() - 0.5) * amp;
        this.camera.position.y += (Math.random() - 0.5) * amp;
      }
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    this.simPosition.copy(this.camera.position);
    this.camera.lookAt(this.currentLookAt);
  }
}
