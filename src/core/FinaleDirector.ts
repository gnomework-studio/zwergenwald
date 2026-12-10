import * as THREE from 'three';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';
import type { CameraRig } from '../rendering/CameraRig';
import type { EventBus } from './EventBus';

const FIREWORK_COLORS = [0xffe066, 0xff6b6b, 0x72f2c8, 0x9bdcff, 0xffb347];

/**
 * Directs the 10-second Grand Christmas Eve Finale cinematic:
 * sweeping camera orbit around the Great Valley Tree, alpine fireworks, and aurora bloom.
 */
export class FinaleDirector {
  public active = false;
  private elapsed = 0;
  private readonly duration = 9.5;
  private fireworkTimer = 0.3;
  private onComplete: (() => void) | null = null;
  private readonly treeCenter = new THREE.Vector3(0, 6.2, -6);

  start(onComplete: () => void): void {
    this.active = true;
    this.elapsed = 0;
    this.fireworkTimer = 0.25;
    this.onComplete = onComplete;
  }

  update(
    dt: number,
    cameraRig: CameraRig,
    particles: ParticleSystem,
    bus: EventBus,
  ): void {
    if (!this.active) return;
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / this.duration);

    // Graceful 360-degree ascending camera orbit showcasing the lit Great Valley Tree, 14 cheering gnomes & aurora!
    const angle = t * Math.PI * 1.85;
    const radius = 16.5 + Math.sin(t * Math.PI) * 5.0;
    const height = 7.5 + t * 6.0;
    const camPos = new THREE.Vector3(
      this.treeCenter.x + Math.sin(angle) * radius,
      height,
      this.treeCenter.z + Math.cos(angle) * radius,
    );
    cameraRig.setCustomPose(camPos, this.treeCenter, 52);

    // Burst colorful Alpine Christmas Eve fireworks above the peaks!
    this.fireworkTimer -= dt;
    if (this.fireworkTimer <= 0) {
      this.fireworkTimer = 0.85;
      const fx = (Math.random() - 0.5) * 26;
      const fy = 14 + Math.random() * 7;
      const fz = -18 + (Math.random() - 0.5) * 16;
      const col = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
      particles.emitSparkles(new THREE.Vector3(fx, fy, fz), col, 26);
      bus.emit('sfx', { name: 'bellNote', note: Math.floor(Math.random() * 4) });
    }

    if (this.elapsed >= this.duration) {
      this.active = false;
      this.onComplete?.();
      this.onComplete = null;
    }
  }
}
