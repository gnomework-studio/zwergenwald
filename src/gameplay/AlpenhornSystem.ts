import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';

interface SoundWave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxRadius: number;
}

/**
 * Manages the Brass Alpenhorn golden sound-wave ripple VFX, cooldown,
 * and broadcasts alpenhornBlown events to wake crystal caves, constellations,
 * pets, snow-goats, and dancing baddies!
 */
export class AlpenhornSystem {
  public readonly group = new THREE.Group();
  private readonly waves: SoundWave[] = [];
  private cooldown = 0;

  canBlow(): boolean {
    return this.cooldown <= 0;
  }

  blow(
    origin: THREE.Vector3,
    bus: EventBus,
    particles: ParticleSystem,
    reducedMotion = false,
  ): boolean {
    if (this.cooldown > 0) return false;
    this.cooldown = 1.45;

    bus.emit('sfx', { name: 'alpenhorn', pitch: 0.97 + Math.random() * 0.06 });
    bus.emit('alpenhornBlown', { x: origin.x, y: origin.y, z: origin.z });
    particles.emitSparkles(origin.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffe066, 20);

    // Spawn 2 staggered expanding golden sound-rings
    const count = reducedMotion ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffdf6b : 0xfff5c2,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(origin.x, origin.y + 0.55 + i * 0.28, origin.z);
      mesh.scale.setScalar(0.6);
      this.group.add(mesh);
      this.waves.push({
        mesh,
        mat,
        age: -i * 0.14,
        maxAge: 1.05,
        maxRadius: 15.5,
      });
    }
    return true;
  }

  update(dt: number): void {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.age += dt;
      if (w.age < 0) {
        w.mesh.visible = false;
        continue;
      }
      w.mesh.visible = true;
      const t = Math.min(1, w.age / w.maxAge);
      const radius = 0.8 + t * w.maxRadius;
      w.mesh.scale.setScalar(radius);
      w.mat.opacity = (1 - t) * 0.78;
      if (t >= 1) {
        this.group.remove(w.mesh);
        w.mesh.geometry.dispose();
        w.mat.dispose();
        this.waves.splice(i, 1);
      }
    }
  }
}
