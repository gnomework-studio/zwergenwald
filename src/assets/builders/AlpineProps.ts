import * as THREE from 'three';
import type { HeightmapTerrain } from '../../world/HeightmapTerrain';
import { createGlowHalo } from './CozyDetails';

const flat = (color: number, roughness = 0.85, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });

/**
 * Lightweight animated snow-glint crystals scattered across open snowfields.
 */
export class SnowSparkleField {
  public readonly points: THREE.Points;
  private readonly mat: THREE.PointsMaterial;

  constructor(terrain: HeightmapTerrain, count = 220, radius = 48) {
    const positions = new Float32Array(count * 3);
    let idx = 0;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const r = Math.sqrt(i / count) * radius;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const surf = terrain.getSurface(x, z);
      if (surf !== 'snow' && surf !== 'ice') continue;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = terrain.getHeight(x, z) + 0.08;
      positions[idx * 3 + 2] = z;
      idx++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, idx * 3), 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.22,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
  }

  update(time: number): void {
    this.mat.opacity = 0.35 + Math.abs(Math.sin(time * 2.4)) * 0.45;
  }
}

/**
 * Instanced snow-draped Alpine boulders, fallen snow logs, and frosted shrubs.
 */
export function createAlpineClutter(
  terrain: HeightmapTerrain,
  boulders: Array<[number, number, number]>,
  shrubs: Array<[number, number]>,
): THREE.Group {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();

  if (boulders.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(0.9, 0);
    const snowCapGeo = new THREE.DodecahedronGeometry(0.75, 0);
    snowCapGeo.scale(1.05, 0.45, 1.05);
    snowCapGeo.translate(0, 0.55, 0);

    const rockInst = new THREE.InstancedMesh(rockGeo, flat(0x6d7987, 0.92), boulders.length);
    const capInst = new THREE.InstancedMesh(snowCapGeo, flat(0xf3f7fc, 0.84), boulders.length);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;

    boulders.forEach(([x, z, s], i) => {
      const y = terrain.getHeight(x, z);
      dummy.position.set(x, y + 0.25 * s, z);
      dummy.rotation.set(0, i * 1.3, 0);
      dummy.scale.set(s, s * 0.72, s * 0.9);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
      capInst.setMatrixAt(i, dummy.matrix);
    });
    group.add(rockInst, capInst);
  }

  if (shrubs.length > 0) {
    const bushGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const frostGeo = new THREE.SphereGeometry(0.42, 6, 5);
    frostGeo.scale(1.1, 0.5, 1.1);
    frostGeo.translate(0, 0.32, 0);

    const bushInst = new THREE.InstancedMesh(bushGeo, flat(0x1f6b5a, 0.88), shrubs.length);
    const frostInst = new THREE.InstancedMesh(frostGeo, flat(0xf4f8fc, 0.82), shrubs.length);

    shrubs.forEach(([x, z], i) => {
      const y = terrain.getHeight(x, z);
      dummy.position.set(x, y + 0.28, z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.setScalar(0.75 + (i % 4) * 0.14);
      dummy.updateMatrix();
      bushInst.setMatrixAt(i, dummy.matrix);
      frostInst.setMatrixAt(i, dummy.matrix);
    });
    group.add(bushInst, frostInst);
  }

  return group;
}

/** Rustic snow-topped Tyrolean split-rail wooden fence along a polyline. */
export function createWoodenFenceRun(
  terrain: HeightmapTerrain,
  points: Array<[number, number]>,
): THREE.Group {
  const group = new THREE.Group();
  const wood = flat(0x734e30, 0.92);
  const snow = flat(0xf3f7fc, 0.82);

  for (let i = 0; i < points.length; i++) {
    const [px, pz] = points[i];
    const py = terrain.getHeight(px, pz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 5), wood);
    post.position.set(px, py + 0.55, pz);
    post.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.22), snow);
    cap.position.set(px, py + 1.15, pz);
    group.add(post, cap);

    if (i < points.length - 1) {
      const [nx, nz] = points[i + 1];
      const ny = terrain.getHeight(nx, nz);
      const a = new THREE.Vector3(px, py, pz);
      const b = new THREE.Vector3(nx, ny, nz);
      const len = a.distanceTo(b);
      const mid = a.clone().lerp(b, 0.5);
      const yaw = Math.atan2(nx - px, nz - pz);

      for (const railY of [0.45, 0.85]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, len), wood);
        rail.position.set(mid.x, mid.y + railY, mid.z);
        rail.rotation.y = yaw;
        group.add(rail);
      }
    }
  }
  return group;
}

/** Charming 3-tier Alpine Snowman with carrot nose, red scarf & tilted hat! */
export function createCozySnowman(): THREE.Group {
  const group = new THREE.Group();
  const snow = flat(0xf7fbff, 0.82);
  const coal = flat(0x1f2428, 0.6);

  const b1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), snow);
  b1.position.y = 0.55;
  b1.castShadow = true;
  const b2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), snow);
  b2.position.y = 1.32;
  b2.castShadow = true;
  const b3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), snow);
  b3.position.y = 1.92;
  b3.castShadow = true;

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 5, 10), flat(0xd9383a));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.66;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 5), flat(0xf27d24));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.92, 0.36);

  for (const ex of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 5), coal);
    eye.position.set(ex, 1.99, 0.28);
    group.add(eye);
  }
  for (const by of [1.22, 1.42]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 5, 5), coal);
    btn.position.set(0, by, 0.43);
    group.add(btn);
  }

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 8), flat(0x1d6b5e));
  hatBrim.position.set(0, 2.2, 0);
  hatBrim.rotation.z = -0.14;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.34, 8), flat(0x1d6b5e));
  hatTop.position.set(0.04, 2.38, 0);
  hatTop.rotation.z = -0.14;

  group.add(b1, b2, b3, scarf, nose, hatBrim, hatTop);
  return group;
}

/** Flickering Tyrolean village fire-brazier with dancing flame & warm glow halo. */
export interface FireBrazierInstance {
  group: THREE.Group;
  position: THREE.Vector3;
  update: (time: number) => void;
}

export function createFireBrazier(pos: THREE.Vector3, withLight = true): FireBrazierInstance {
  const group = new THREE.Group();
  group.position.copy(pos);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.44, 0.65, 7), flat(0x4b4642, 0.85));
  bowl.position.y = 0.55;
  bowl.castShadow = true;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.55, 0.35, 7), flat(0x3a3634));
  base.position.y = 0.18;

  const ember = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.45, 0),
    flat(0xff7824, 0.4, 0xff5a14, 2.0),
  );
  ember.scale.set(1.1, 0.55, 1.1);
  ember.position.y = 0.92;

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.92, 6),
    flat(0xffd25a, 0.3, 0xff9a24, 3.0),
  );
  flame.position.y = 1.32;

  const halo = createGlowHalo(0xffa638, 3.4, 0.72);
  halo.position.y = 1.38;

  let light: THREE.PointLight | null = null;
  if (withLight) {
    light = new THREE.PointLight(0xff9f38, 5.0, 14, 1.7);
    light.position.y = 1.6;
    group.add(light);
  }

  group.add(base, bowl, ember, flame, halo);

  return {
    group,
    position: pos.clone(),
    update(time: number) {
      const f = Math.sin(time * 11 + pos.x) * 0.14 + Math.cos(time * 17 + pos.z) * 0.08;
      flame.scale.set(1 + f * 0.5, 1 + f, 1 - f * 0.4);
      flame.rotation.y = time * 2.4;
      halo.scale.setScalar(3.3 + f * 1.4);
      if (light) light.intensity = 4.8 + f * 2.2;
    },
  };
}

/** Shimmering Christmas Eve Northern-Alpine Aurora ribbon for Act IV & the Grand Finale! */
export function createAuroraRibbon(): {
  mesh: THREE.Mesh;
  update: (time: number, opacity: number) => void;
} {
  const geo = new THREE.CylinderGeometry(148, 156, 26, 48, 1, true, 0, Math.PI * 1.35);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(uv.x * 16.0 + uTime * 0.9) * 4.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      void main() {
        float wave = 0.5 + 0.5 * sin(vUv.x * 24.0 + uTime * 1.1);
        vec3 col = mix(vec3(0.25, 0.92, 0.72), vec3(0.98, 0.82, 0.35), wave * 0.55);
        float vFade = sin(vUv.y * 3.14159);
        float hFade = sin(vUv.x * 3.14159);
        float a = vFade * hFade * uOpacity * (0.55 + 0.45 * wave);
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 58;
  mesh.rotation.y = Math.PI * 0.65;

  return {
    mesh,
    update(time: number, opacity: number) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uOpacity.value = opacity;
      mesh.visible = opacity > 0.01;
    },
  };
}
