import * as THREE from 'three';
import type { SurfaceType } from '../types';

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

    const cSnow = new THREE.Color(0xf3f7fc);
    const cSnowShadow = new THREE.Color(0xdde9f7);
    const cPath = new THREE.Color(0xd5c4a8);
    const cIce = new THREE.Color(0x88cde8);
    const cRock = new THREE.Color(0x7e8a97);
    const cWood = new THREE.Color(0x8c6342);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getHeight(x, z);
      pos.setY(i, y);

      const surf = this.getSurface(x, z);
      const noise = Math.sin(x * 0.37 + z * 0.29) * 0.5 + 0.5;
      if (surf === 'ice') {
        tmp.copy(cIce).offsetHSL(0, 0, (noise - 0.5) * 0.05);
      } else if (surf === 'path') {
        tmp.copy(cPath).offsetHSL(0, 0, (noise - 0.5) * 0.04);
      } else if (surf === 'rock') {
        tmp.copy(cRock).offsetHSL(0, 0, (noise - 0.5) * 0.06);
      } else if (surf === 'wood') {
        tmp.copy(cWood);
      } else {
        tmp.copy(cSnow).lerp(cSnowShadow, noise * 0.35);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
      map: snowTrailTex ?? null,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    return mesh;
  }
}
