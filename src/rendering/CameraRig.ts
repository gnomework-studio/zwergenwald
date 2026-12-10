import * as THREE from 'three';
import type { VistaZone } from '../types';

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0; // Radians around Y (0 = looking north / -Z)
  private targetOffset = new THREE.Vector3(0, 8.8, 14.2);
  private currentOffset = new THREE.Vector3(0, 8.8, 14.2);
  private currentLookAt = new THREE.Vector3();
  private baseFov = 48;
  private initialized = false;
  private shakeIntensity = 0;
  private shakeTimer = 0;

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
    this.initialized = true;
    const rotated = this.currentOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    this.camera.position.copy(target).add(rotated);
    this.camera.lookAt(this.currentLookAt);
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
  ): void {
    this.yaw += yawDelta;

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
