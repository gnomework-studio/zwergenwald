import * as THREE from 'three';
import type { SurfaceType } from '../types';
import { getSnowDriftBumpTexture } from '../assets/CanvasTextures';

export type HeightFn = (x: number, z: number) => number;
export type SurfaceFn = (x: number, z: number) => SurfaceType;

export class HeightmapTerrain {
  public readonly size: number;
  public readonly halfSize: number;
  private readonly heightFn: HeightFn;
  private readonly surfaceFn: SurfaceFn;

  constructor(size: number, heightFn: HeightFn, surfaceFn: SurfaceFn) {
    this.size = size;
    this.halfSize = size * 0.5;
    this.heightFn = heightFn;
    this.surfaceFn = surfaceFn;
  }

  getHeight(x: number, z: number): number {
    const cx = Math.max(-this.halfSize, Math.min(this.halfSize, x));
    const cz = Math.max(-this.halfSize, Math.min(this.halfSize, z));
    return this.heightFn(cx, cz);
  }

  getSurface(x: number, z: number): SurfaceType {
    return this.surfaceFn(x, z);
  }

  getNormal(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    const eps = 0.45;
    const hL = this.getHeight(x - eps, z);
    const hR = this.getHeight(x + eps, z);
    const hD = this.getHeight(x, z - eps);
    const hU = this.getHeight(x, z + eps);
    out.set(hL - hR, 2 * eps, hD - hU).normalize();
    return out;
  }

  createMesh(segments = 88, snowTrailTex?: THREE.Texture): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(this.size, this.size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const cSnow = new THREE.Color(0xf6f9fe);
    const cSnowShadow = new THREE.Color(0xd9e8f8);
    const cPath = new THREE.Color(0xd8c3a5);
    const cIce = new THREE.Color(0x82d0ef);
    const cRock = new THREE.Color(0x748292);
    const cWood = new THREE.Color(0x8c6342);
    const sample = new THREE.Color();
    const accum = new THREE.Color();

    const sampleColorAt = (sx: number, sz: number, out: THREE.Color) => {
      const surf = this.getSurface(sx, sz);
      const noise = Math.sin(sx * 0.37 + sz * 0.29) * 0.5 + 0.5;
      if (surf === 'ice') {
        out.copy(cIce).offsetHSL(0, 0.02, (noise - 0.5) * 0.05);
      } else if (surf === 'path') {
        out.copy(cPath).offsetHSL(0, 0, (noise - 0.5) * 0.04);
      } else if (surf === 'rock') {
        out.copy(cRock).offsetHSL(0, 0, (noise - 0.5) * 0.06);
      } else if (surf === 'wood') {
        out.copy(cWood);
      } else {
        out.copy(cSnow).lerp(cSnowShadow, noise * 0.32);
      }
    };

    // 5-tap soft feathering kernel removes jagged sawtooth transitions between paths, ice & snow!
    const tap = 1.15;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getHeight(x, z);
      pos.setY(i, y);

      sampleColorAt(x, z, accum);
      accum.multiplyScalar(0.44);

      for (const [ox, oz] of [
        [tap, 0],
        [-tap, 0],
        [0, tap],
        [0, -tap],
      ]) {
        sampleColorAt(x + ox, z + oz, sample);
        accum.r += sample.r * 0.14;
        accum.g += sample.g * 0.14;
        accum.b += sample.b * 0.14;
      }

      // Subtle sunlit elevation tint (warmer snowy hilltops, cool soft valleys)
      const elevTint = Math.max(-0.03, Math.min(0.04, y * 0.005));
      colors[i * 3] = Math.min(1, Math.max(0, accum.r + elevTint));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, accum.g + elevTint * 0.9));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, accum.b + elevTint * 0.6));
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const bumpTex = getSnowDriftBumpTexture();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.05,
      flatShading: false, // Smooth pillowy storybook snow!
      map: snowTrailTex ?? null,
      bumpMap: bumpTex,
      bumpScale: 0.08,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    mesh.userData.noOcclusionFade = true;
    return mesh;
  }
}
