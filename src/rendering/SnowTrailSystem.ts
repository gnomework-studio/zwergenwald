import * as THREE from 'three';

/**
 * Dynamic snow footprints and twin wooden-sled tracks stamped onto a world-mapped
 * canvas texture overlaid directly onto the terrain mesh!
 */
export class SnowTrailSystem {
  public readonly texture: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private worldSize: number;

  constructor(worldSize = 150) {
    this.worldSize = worldSize;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.userData.shared = true;
    this.clear(worldSize);
  }

  clear(worldSize: number): void {
    this.worldSize = worldSize;
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.texture.needsUpdate = true;
  }

  stamp(x: number, z: number, yaw: number, isSledding: boolean): void {
    const u = (x + this.worldSize * 0.5) / this.worldSize;
    const v = (z + this.worldSize * 0.5) / this.worldSize;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;

    const px = u * this.canvas.width;
    const py = v * this.canvas.height;

    this.ctx.save();
    this.ctx.translate(px, py);
    this.ctx.rotate(yaw);
    this.ctx.fillStyle = isSledding ? 'rgba(155, 188, 222, 0.55)' : 'rgba(165, 195, 226, 0.45)';

    if (isSledding) {
      // Twin sled runners
      this.ctx.fillRect(-3.2, -3.5, 1.8, 7);
      this.ctx.fillRect(1.4, -3.5, 1.8, 7);
    } else {
      // Cozy gnome boots
      this.ctx.beginPath();
      this.ctx.arc(-1.8, 0, 1.6, 0, Math.PI * 2);
      this.ctx.arc(1.8, 1.6, 1.6, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.restore();
    this.texture.needsUpdate = true;
  }
}

/**
 * Gentle falling Alpine snowflakes + golden lantern/celebration sparkles.
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private snowPoints: THREE.Points;
  private snowPositions: Float32Array;
  private snowSpeeds: Float32Array;
  private readonly snowCount = 520;

  private bursts: Array<{
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
  }> = [];

  constructor() {
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowSpeeds = new Float32Array(this.snowCount);

    for (let i = 0; i < this.snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 65;
      this.snowPositions[i * 3 + 1] = Math.random() * 26;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 65;
      this.snowSpeeds[i] = 1.6 + Math.random() * 1.9;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.24,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.group.add(this.snowPoints);
  }

  emitSparkles(origin: THREE.Vector3, color = 0xffd564, count = 14): void {
    const geo = new THREE.OctahedronGeometry(0.12, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.position.copy(origin);
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.2;
      const vel = new THREE.Vector3(
        Math.cos(angle) * spd,
        2.5 + Math.random() * 3.8,
        Math.sin(angle) * spd,
      );
      this.group.add(mesh);
      this.bursts.push({ mesh, vel, life: 0, maxLife: 0.7 + Math.random() * 0.5 });
    }
  }

  emitSnowSpray(origin: THREE.Vector3, yaw: number): void {
    const geo = new THREE.IcosahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff, transparent: true, opacity: 0.9 });
    const backX = -Math.sin(yaw);
    const backZ = -Math.cos(yaw);
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.15, (Math.random() - 0.5) * 0.5));
      const vel = new THREE.Vector3(
        backX * (2.2 + Math.random() * 2) + (Math.random() - 0.5) * 2.2,
        1.6 + Math.random() * 1.8,
        backZ * (2.2 + Math.random() * 2) + (Math.random() - 0.5) * 2.2,
      );
      this.group.add(mesh);
      this.bursts.push({ mesh, vel, life: 0, maxLife: 0.42 + Math.random() * 0.25 });
    }
  }

  emitBreathPuff(origin: THREE.Vector3, yaw: number): void {
    const geo = new THREE.IcosahedronGeometry(0.09, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xeef6ff, transparent: true, opacity: 0.55 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    const vel = new THREE.Vector3(Math.sin(yaw) * 0.55, 0.75, Math.cos(yaw) * 0.55);
    this.group.add(mesh);
    this.bursts.push({ mesh, vel, life: 0, maxLife: 0.85 });
  }

  update(dt: number, center: THREE.Vector3, time: number, reducedMotion: boolean): void {
    this.snowPoints.visible = !reducedMotion;
    if (!reducedMotion) {
      const attr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.snowCount; i++) {
        let x = this.snowPositions[i * 3];
        let y = this.snowPositions[i * 3 + 1];
        let z = this.snowPositions[i * 3 + 2];

        y -= this.snowSpeeds[i] * dt;
        x += Math.sin(time * 0.9 + i) * 0.55 * dt;

        if (y < center.y - 4) {
          y = center.y + 22 + Math.random() * 6;
          x = center.x + (Math.random() - 0.5) * 64;
          z = center.z + (Math.random() - 0.5) * 64;
        }
        if (Math.abs(x - center.x) > 35) x = center.x + (Math.random() - 0.5) * 64;
        if (Math.abs(z - center.z) > 35) z = center.z + (Math.random() - 0.5) * 64;

        this.snowPositions[i * 3] = x;
        this.snowPositions[i * 3 + 1] = y;
        this.snowPositions[i * 3 + 2] = z;
      }
      attr.needsUpdate = true;
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.group.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      b.vel.y -= 6.5 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.y += 5 * dt;
      const alpha = 1 - b.life / b.maxLife;
      b.mesh.scale.setScalar(alpha);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
    }
  }
}
