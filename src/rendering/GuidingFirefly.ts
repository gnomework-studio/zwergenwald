import * as THREE from 'three';
import { createGlowHalo } from '../assets/builders/CozyDetails';

export interface CompassPoint {
  id: string;
  kind: 'beacon' | 'gnome' | 'stamp' | 'interior';
  label: string;
  position: THREE.Vector3;
}

/**
 * Shimmering golden Guiding Lantern Firefly wisp that launches from Seppi's Christmas Lantern
 * and dances gracefully through the air toward the nearest undiscovered gnome, stamp post, or beacon!
 */
export class GuidingFirefly {
  public readonly group = new THREE.Group();
  private readonly orb: THREE.Mesh;
  private readonly halo: THREE.Sprite;
  private readonly startPos = new THREE.Vector3();
  private readonly targetPos = new THREE.Vector3();
  private active = false;
  private age = 0;
  private duration = 2.6;

  constructor() {
    this.orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xfff5b0 }),
    );
    this.halo = createGlowHalo(0xffd25a, 1.8, 0.9);
    this.group.add(this.orb, this.halo);
    this.group.visible = false;
  }

  launch(from: THREE.Vector3, to: THREE.Vector3): void {
    this.startPos.copy(from).add(new THREE.Vector3(0, 1.2, 0));
    // Guide up to 24m in the direction of the target so it stays cleanly in view
    const delta = to.clone().sub(this.startPos);
    const dist = delta.length();
    if (dist > 24) {
      delta.multiplyScalar(24 / dist);
    }
    this.targetPos.copy(this.startPos).add(delta);
    this.targetPos.y = Math.max(this.targetPos.y + 1.4, this.startPos.y + 1.2);
    this.age = 0;
    this.active = true;
    this.group.position.copy(this.startPos);
    this.group.visible = true;
  }

  update(dt: number, time: number): void {
    if (!this.active) return;
    this.age += dt;
    const t = Math.min(1, this.age / this.duration);
    const ease = 1 - Math.pow(1 - t, 2.4);

    this.group.position.lerpVectors(this.startPos, this.targetPos, ease);
    this.group.position.y += Math.sin(t * Math.PI) * 2.2 + Math.sin(time * 9) * 0.25;
    this.group.position.x += Math.cos(time * 7) * 0.35 * (1 - t);
    this.orb.rotation.y = time * 5;

    const fade = t < 0.75 ? 1 : (1 - t) / 0.25;
    this.halo.material.opacity = 0.9 * fade;
    this.orb.scale.setScalar(Math.max(0.05, fade));

    if (t >= 1) {
      this.active = false;
      this.group.visible = false;
    }
  }
}
