import * as THREE from 'three';
import type { CameraMode, VistaZone } from '../types';

export interface CameraFollowOptions {
  mode: CameraMode;
  playerYaw: number;
  moveSpeed: number;
  isAiming?: boolean;
}

export function normalizeAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0; // Radians around Y (0 = looking north / -Z)
  private targetOffset = new THREE.Vector3(0, 8.8, 14.2);
  private currentOffset = new THREE.Vector3(0, 8.8, 14.2);
  private currentLookAt = new THREE.Vector3();
  private prevTarget = new THREE.Vector3();
  private baseFov = 48;
  private initialized = false;
  private shakeIntensity = 0;
  private shakeTimer = 0;
  private manualHoldTimer = 0;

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

  snapTo(target: THREE.Vector3): void {
    this.currentLookAt.copy(target).add(new THREE.Vector3(0, 1.4, 0));
    this.prevTarget.copy(target);
    this.initialized = true;
    this.manualHoldTimer = 0;
    const rotated = this.currentOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    this.camera.position.copy(target).add(rotated);
    this.camera.lookAt(this.currentLookAt);
  }

  snapBehind(target: THREE.Vector3, playerYaw: number): void {
    this.yaw = normalizeAngle(playerYaw + Math.PI);
    this.snapTo(target);
  }

  setCustomPose(pos: THREE.Vector3, lookAt: THREE.Vector3, fov = 48): void {
    this.camera.position.copy(pos);
    this.camera.lookAt(lookAt);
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
    if (Math.abs(yawDelta) > 0.0005) {
      this.yaw = normalizeAngle(this.yaw + yawDelta);
      // Pause gentle trailing briefly whenever the player manually orbits the view
      this.manualHoldTimer = 1.0;
    } else if (this.manualHoldTimer > 0) {
      this.manualHoldTimer = Math.max(0, this.manualHoldTimer - dt);
    }

    // Calm Position-Tether Follow Camera (Mario/Zelda style, zero feedback-loop spin!):
    // - Uses Seppi's actual lateral world movement with a generous deadzone (~15° off straight)
    //   so small thumbstick/steering nudges produce ZERO camera rotation.
    // - Gently curves behind Seppi only during sustained turns or downhill sled carving.
    // - Never rotates when stopped or when walking straight toward the camera.
    if (
      this.initialized &&
      dt > 0.0001 &&
      followOpts &&
      followOpts.mode === 'follow' &&
      !followOpts.isAiming &&
      this.manualHoldTimer <= 0 &&
      followOpts.moveSpeed > 0.45
    ) {
      const dx = target.x - this.prevTarget.x;
      const dz = target.z - this.prevTarget.z;
      // Camera forward (-Z rotated by yaw) and screen-right (+X rotated by yaw)
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const forwardSpeed = (dx * -sinY + dz * -cosY) / dt;
      const lateralSpeed = (dx * cosY + dz * -sinY) / dt;

      // Only trail when moving forward or sideways (never spin when backing toward camera)
      const deadzone = sledSpeed > 1.2 ? 0.9 : 1.55;
      const absLat = Math.abs(lateralSpeed);
      if (forwardSpeed > -0.6 && absLat > deadzone) {
        const excessLat = Math.sign(lateralSpeed) * (absLat - deadzone);
        const horizDist = Math.max(8, Math.hypot(this.currentOffset.x, this.currentOffset.z));
        const weight = sledSpeed > 1.2 ? 1.45 : reducedMotion ? 0.65 : 1.15;
        const maxRate = sledSpeed > 1.2 ? 1.25 : 0.72; // rad/s cap keeps turns silky & calm
        const turnRate = THREE.MathUtils.clamp(-(excessLat / horizDist) * weight, -maxRate, maxRate);
        this.yaw = normalizeAngle(this.yaw + turnRate * dt);
      }
    }
    this.prevTarget.copy(target);

    let desiredOffset = new THREE.Vector3(0, 8.8, 14.2);
    let desiredFov = this.baseFov;

    for (const v of vistaZones) {
      if (target.distanceTo(v.center) <= v.radius) {
        desiredOffset = v.cameraOffset;
        desiredFov = v.fov;
        break;
      }
    }

    // Joyful dynamic FOV kick when sledding fast downhill!
    if (!reducedMotion && sledSpeed > 5.5) {
      desiredFov += Math.min(7.5, (sledSpeed - 5.5) * 0.9);
    }

    const smooth = reducedMotion ? 1 : 1 - Math.exp(-3.4 * dt);
    this.targetOffset.lerp(desiredOffset, smooth);
    this.currentOffset.lerp(this.targetOffset, smooth);

    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov += (desiredFov - this.camera.fov) * smooth;
      this.camera.updateProjectionMatrix();
    }

    const rotatedOffset = this.currentOffset
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const desiredPos = target.clone().add(rotatedOffset);
    const desiredLook = target.clone().add(new THREE.Vector3(0, 1.05, 0));

    if (!this.initialized) {
      this.camera.position.copy(desiredPos);
      this.currentLookAt.copy(desiredLook);
      this.initialized = true;
    } else {
      const follow = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(desiredPos, follow);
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

    this.camera.lookAt(this.currentLookAt);
  }
}
