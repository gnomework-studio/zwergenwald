import * as THREE from 'three';
import {
  createChaletWindowTexture,
  createDirectionalSignTexture,
  createZwergenwaldSignTexture,
  getPlasterTimberTexture,
  getStoneMasonryTexture,
  getTimberPlankTexture,
} from '../CanvasTextures';
import { createGlowHalo } from './CozyDetails';

/**
 * Modular procedural mesh registry with clean swap-in hooks for external glTF models later.
 */
export class AssetRegistry {
  private gltfOverrides = new Map<string, THREE.Object3D>();
  private windowTex = createChaletWindowTexture();
  private zwergenwaldSignTex = createZwergenwaldSignTexture();

  constructor() {
    this.windowTex.userData.shared = true;
    this.zwergenwaldSignTex.userData.shared = true;
  }

  registerGltfOverride(id: string, template: THREE.Object3D): void {
    this.gltfOverrides.set(id, template);
  }

  getOrBuild(id: string, fallbackBuilder: () => THREE.Group): THREE.Group {
    const override = this.gltfOverrides.get(id);
    if (override) {
      const wrapper = new THREE.Group();
      wrapper.add(override.clone(true));
      return wrapper;
    }
    return fallbackBuilder();
  }

  getWindowTexture(): THREE.CanvasTexture {
    return this.windowTex;
  }

  getZwergenwaldSignTexture(): THREE.CanvasTexture {
    return this.zwergenwaldSignTex;
  }
}

const matFlat = (color: number, roughness = 0.85, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });

/**
 * Creates a high-performance InstancedMesh Alpine Spruce forest echoing the
 * dark teal-green pine silhouettes on the Nesselwängler Zwergenwald sign,
 * complete with snow-draped bough caps and painterly evergreen variation.
 */
export function createInstancedSpruceForest(
  trees: Array<{ x: number; y: number; z: number; scale: number; rot: number; tint?: number }>,
): THREE.Group {
  const group = new THREE.Group();
  const count = trees.length;
  if (count === 0) return group;

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.6, 7);
  trunkGeo.translate(0, 1.3, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x7a5436,
    map: getTimberPlankTexture(),
    roughness: 0.92,
  });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const tier1Geo = new THREE.ConeGeometry(2.12, 3.35, 8);
  tier1Geo.translate(0, 3.2, 0);
  const tier2Geo = new THREE.ConeGeometry(1.62, 2.95, 8);
  tier2Geo.translate(0, 5.1, 0);
  const tier3Geo = new THREE.ConeGeometry(1.02, 2.25, 8);
  tier3Geo.translate(0, 6.72, 0);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    flatShading: true,
  });

  // Pillowy snow-draped bough caps across all 3 spruce tiers
  const snowCap1Geo = new THREE.ConeGeometry(1.76, 1.15, 8);
  snowCap1Geo.translate(0, 4.38, 0);
  const snowCap2Geo = new THREE.ConeGeometry(1.36, 1.08, 8);
  snowCap2Geo.translate(0, 6.12, 0);
  const snowCap3Geo = new THREE.ConeGeometry(1.04, 1.32, 8);
  snowCap3Geo.translate(0, 7.26, 0);
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    roughness: 0.78,
    flatShading: false,
  });

  const tier1 = new THREE.InstancedMesh(tier1Geo, foliageMat, count);
  const tier2 = new THREE.InstancedMesh(tier2Geo, foliageMat, count);
  const tier3 = new THREE.InstancedMesh(tier3Geo, foliageMat, count);
  const cap1 = new THREE.InstancedMesh(snowCap1Geo, snowMat, count);
  const cap2 = new THREE.InstancedMesh(snowCap2Geo, snowMat, count);
  const cap3 = new THREE.InstancedMesh(snowCap3Geo, snowMat, count);
  tier1.castShadow = true;
  tier2.castShadow = true;
  tier3.castShadow = true;
  tier1.receiveShadow = true;
  tier2.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0x1b6659, 0x15574b, 0x247d67, 0x1f6b64, 0x2a7a5c, 0x1e5c62];

  trees.forEach((t, i) => {
    dummy.position.set(t.x, t.y - 0.15, t.z);
    // Subtle organic wind-lean so the forest feels handcrafted, not grid-rigid
    const tiltX = Math.sin(i * 1.9) * 0.032;
    const tiltZ = Math.cos(i * 2.3) * 0.032;
    dummy.rotation.set(tiltX, t.rot, tiltZ);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    tier1.setMatrixAt(i, dummy.matrix);
    tier2.setMatrixAt(i, dummy.matrix);
    tier3.setMatrixAt(i, dummy.matrix);
    cap1.setMatrixAt(i, dummy.matrix);
    cap2.setMatrixAt(i, dummy.matrix);
    cap3.setMatrixAt(i, dummy.matrix);

    color.setHex(t.tint ?? palette[i % palette.length]);
    tier1.setColorAt(i, color);
    tier2.setColorAt(i, color.clone().offsetHSL(0, 0.02, 0.035));
    tier3.setColorAt(i, color.clone().offsetHSL(0, 0.03, 0.07));
  });

  group.add(trunks, tier1, tier2, tier3, cap1, cap2, cap3);
  return group;
}

/**
 * Surrounding Tannheimer Tal Multi-Ridge Alpine Mountain Skyline (Krinnenspitze, Rote Flüh, Gimpel)
 * with secondary jagged shoulders and twinkling distant valley village lights!
 */
export function createAlpineMountainRing(radius = 128): THREE.Group {
  const group = new THREE.Group();
  group.userData.noOcclusionFade = true;
  const peaks = 20;
  const rockMat = matFlat(0x4c6078, 0.92);
  const ridgeMat = matFlat(0x3e5168, 0.94);
  const snowMat = matFlat(0xeef5fc, 0.85);

  for (let i = 0; i < peaks; i++) {
    const angle = (i / peaks) * Math.PI * 2;
    const h = 36 + ((i * 19) % 28);
    const w = 22 + ((i * 13) % 15);
    const peakGroup = new THREE.Group();
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    peakGroup.position.set(x, -4, z);
    peakGroup.rotation.y = -angle + i * 0.4;

    const base = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), rockMat);
    base.position.y = h * 0.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.54, h * 0.48, 5), snowMat);
    cap.position.y = h * 0.77;

    // Jagged alpine shoulder crag beside each main summit
    const shoulder = new THREE.Mesh(new THREE.ConeGeometry(w * 0.65, h * 0.68, 4), ridgeMat);
    shoulder.position.set(w * 0.45, h * 0.34, -3);
    const shoulderSnow = new THREE.Mesh(new THREE.ConeGeometry(w * 0.35, h * 0.32, 4), snowMat);
    shoulderSnow.position.set(w * 0.45, h * 0.54, -3);

    peakGroup.add(base, cap, shoulder, shoulderSnow);
    group.add(peakGroup);
  }

  // Twinkling distant golden Tyrolean valley village lights nestled along the mountain foothills!
  const lightCount = 44;
  const lightPos = new Float32Array(lightCount * 3);
  for (let i = 0; i < lightCount; i++) {
    const a = (i / lightCount) * Math.PI * 2 + (i % 3) * 0.04;
    const r = radius - 26 + ((i * 7) % 12);
    lightPos[i * 3] = Math.cos(a) * r;
    lightPos[i * 3 + 1] = 1.5 + (i % 4) * 1.4;
    lightPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.BufferAttribute(lightPos, 3));
  const valleyLights = new THREE.Points(
    lightGeo,
    new THREE.PointsMaterial({
      color: 0xffcf6b,
      size: 1.45,
      transparent: true,
      opacity: 0.82,
    }),
  );
  group.add(valleyLights);

  return group;
}

/**
 * Builds the iconic wooden "Nesselwängler Zwergenwald" trail sign mounted on a tall spruce trunk!
 */
export function createWelcomeSignTree(registry: AssetRegistry): THREE.Group {
  const group = new THREE.Group();

  // Hero tall textured spruce trunk directly referencing image.png
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 11, 9), matFlat(0x694a30, 0.95));
  trunk.position.y = 5.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Snowy canopy high overhead
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.2, 8), matFlat(0x1b695b));
  canopy.position.y = 9.5;
  canopy.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.4, 8), matFlat(0xf2f7fc));
  cap.position.y = 11.4;
  group.add(canopy, cap);

  // Carved wooden sign backing with roof eaves
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.38, 0.16), matFlat(0x7c5736, 0.88));
  frame.position.set(0, 2.35, 0.68);
  frame.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.14, 0.34), matFlat(0x634227, 0.9));
  roof.position.set(0, 3.06, 0.74);
  const snowStrip = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.1, 0.28), matFlat(0xf4f8fc, 0.8));
  snowStrip.position.set(0, 3.16, 0.74);

  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 1.14),
    new THREE.MeshStandardMaterial({
      map: registry.getZwergenwaldSignTexture(),
      roughness: 0.48,
      metalness: 0.08,
    }),
  );
  plaque.position.set(0, 2.35, 0.77);

  group.add(frame, roof, snowStrip, plaque);
  return group;
}

/**
 * Interactive carved wooden Trail Signpost for fast-travel between Tannheimer Tal zones.
 */
export function createTrailSignpost(title: string, subtitle: string): {
  group: THREE.Group;
  frostShell: THREE.Mesh;
} {
  const group = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.1, 6), matFlat(0x6b472b));
  post.position.y = 1.55;
  post.castShadow = true;

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 0.12), matFlat(0x7d5837));
  board.position.set(0, 2.45, 0);
  board.castShadow = true;

  const tex = createDirectionalSignTexture(title, subtitle);
  const faceFront = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.64),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }),
  );
  faceFront.position.set(0, 2.45, 0.068);

  const faceBack = faceFront.clone();
  faceBack.rotation.y = Math.PI;
  faceBack.position.z = -0.068;

  const snowCap = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 0.22), matFlat(0xf3f7fc));
  snowCap.position.set(0, 2.86, 0);

  // Translucent ice shell (used when Berti's crossroads sign starts frozen!)
  const frostShell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.45, 1),
    new THREE.MeshStandardMaterial({
      color: 0xaee6ff,
      transparent: true,
      opacity: 0.65,
      roughness: 0.15,
      metalness: 0.1,
      flatShading: true,
    }),
  );
  frostShell.position.set(0, 2.1, 0);
  frostShell.visible = false;

  group.add(post, board, faceFront, faceBack, snowCap, frostShell);
  return { group, frostShell };
}

/**
 * The Great Valley Tree centerpiece in Nesselwängler Zwergenwald.
 * Illuminates progressively as beacons are lit, culminating in the Christmas Eve finale!
 */
export function createGreatValleyTree(): {
  group: THREE.Group;
  starMesh: THREE.Mesh;
  orbs: THREE.Mesh[];
  treeLight: THREE.PointLight;
  setLitLevel: (beaconsLit: number, finaleActive: boolean) => void;
} {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 3.6, 8), matFlat(0x5b3b23));
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  group.add(trunk);

  const tiers: Array<[number, number, number]> = [
    [4.6, 5.2, 4.4],
    [3.6, 4.6, 7.2],
    [2.6, 4.0, 9.7],
    [1.6, 3.2, 11.9],
  ];
  for (const [r, h, y] of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), matFlat(0x165e4f, 0.85));
    cone.position.y = y;
    cone.castShadow = true;
    group.add(cone);

    const snow = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, h * 0.35, 9), matFlat(0xf4f8fc));
    snow.position.y = y + h * 0.34;
    group.add(snow);
  }

  // Spiraling Christmas light ornaments
  const orbs: THREE.Mesh[] = [];
  const orbColors = [0xffd25a, 0xff6b5a, 0xffe896, 0xffae42];
  for (let i = 0; i < 36; i++) {
    const t = i / 35;
    const angle = t * Math.PI * 7.5;
    const y = 2.6 + t * 9.8;
    const radius = (1 - t * 0.76) * 4.3;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 7, 7),
      new THREE.MeshStandardMaterial({
        color: orbColors[i % orbColors.length],
        emissive: orbColors[i % orbColors.length],
        emissiveIntensity: 0.05,
        roughness: 0.35,
      }),
    );
    orb.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    orbs.push(orb);
    group.add(orb);
  }

  // Golden Christmas Star topper
  const starMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffc833,
      emissiveIntensity: 0.15,
      roughness: 0.25,
    }),
  );
  starMesh.position.y = 14.1;
  group.add(starMesh);

  const treeLight = new THREE.PointLight(0xffcb66, 0, 28, 1.5);
  treeLight.position.set(0, 7.5, 0);
  group.add(treeLight);

  return {
    group,
    starMesh,
    orbs,
    treeLight,
    setLitLevel(beaconsLit: number, finaleActive: boolean) {
      const litCount = finaleActive ? orbs.length : Math.floor((beaconsLit / 4) * orbs.length);
      orbs.forEach((orb, idx) => {
        const mat = orb.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = idx < litCount ? (finaleActive ? 3.2 : 2.0) : 0.05;
      });
      const starMat = starMesh.material as THREE.MeshStandardMaterial;
      starMat.emissiveIntensity = finaleActive ? 4.0 : beaconsLit >= 4 ? 1.8 : 0.15;
      treeLight.intensity = finaleActive ? 14 : beaconsLit * 2.1;
    },
  };
}

/**
 * Cozy Alpine Lantern Shrine / Zone Beacon.
 */
export function createLanternShrine(isMajorBeacon = false): {
  group: THREE.Group;
  flameMesh: THREE.Mesh;
  frostMesh: THREE.Mesh;
  setLit: (lit: boolean) => void;
  setFrost: (amount: number) => void;
} {
  const group = new THREE.Group();
  const s = isMajorBeacon ? 1.45 : 1.0;
  group.scale.setScalar(s);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.35, 6), matFlat(0x6d5239));
  pedestal.position.y = 0.675;
  pedestal.castShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.55, 6), matFlat(0x4b331e));
  roof.position.y = 2.25;
  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.28, 6), matFlat(0xf4f8fc));
  roofSnow.position.y = 2.4;

  const flameMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffd56b,
      emissive: 0xffa022,
      emissiveIntensity: 0.08,
      roughness: 0.3,
    }),
  );
  flameMesh.position.y = 1.65;

  const frostMesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.72, 0),
    new THREE.MeshStandardMaterial({
      color: 0xaee6ff,
      transparent: true,
      opacity: 0.68,
      roughness: 0.15,
      flatShading: true,
    }),
  );
  frostMesh.position.y = 1.65;
  frostMesh.visible = false;

  const glowHalo = createGlowHalo(0xffbd4a, isMajorBeacon ? 3.8 : 2.3, 0.72);
  glowHalo.position.y = 1.68;
  glowHalo.visible = false;

  group.add(pedestal, roof, roofSnow, flameMesh, frostMesh, glowHalo);

  return {
    group,
    flameMesh,
    frostMesh,
    setLit(lit: boolean) {
      const mat = flameMesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = lit ? 3.4 : 0.08;
      mat.color.setHex(lit ? 0xffe694 : 0x6f7f8c);
      glowHalo.visible = lit;
    },
    setFrost(amount: number) {
      frostMesh.visible = amount > 0.04;
      frostMesh.scale.setScalar(Math.max(0.05, amount));
    },
  };
}

/**
 * Tyrolean Half-Timbered Chalet with steep snowy eaves & warm glowing windows.
 */
export function createTyroleanChalet(registry: AssetRegistry, width = 7, depth = 6): THREE.Group {
  const group = new THREE.Group();
  const plaster = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: getPlasterTimberTexture(),
    roughness: 0.86,
  });
  const timber = new THREE.MeshStandardMaterial({
    color: 0x9c6b40,
    map: getTimberPlankTexture(),
    roughness: 0.88,
  });
  const stoneChimney = new THREE.MeshStandardMaterial({
    color: 0x9ca4ad,
    map: getStoneMasonryTexture(),
    roughness: 0.92,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    roughness: 0.78,
    flatShading: false,
  });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 2.6, depth), plaster);
  lower.position.y = 1.3;
  lower.castShadow = true;
  lower.receiveShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 2.0, depth + 0.35), timber);
  upper.position.y = 3.5;
  upper.castShadow = true;

  // Steep alpine pitched roof with thick snow blanket
  const roofH = 2.6;
  const roofGeo = new THREE.ConeGeometry(Math.max(width, depth) * 0.82, roofH, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, matFlat(0x52341e));
  roof.position.y = 4.5 + roofH * 0.42;
  roof.castShadow = true;

  const snowRoof = new THREE.Mesh(roofGeo, snowMat);
  snowRoof.scale.set(1.03, 0.92, 1.03);
  snowRoof.position.y = 4.5 + roofH * 0.5;

  // Glowing mullioned windows
  const winMat = new THREE.MeshStandardMaterial({
    map: registry.getWindowTexture(),
    emissive: 0xffa638,
    emissiveMap: registry.getWindowTexture(),
    emissiveIntensity: 1.05,
    roughness: 0.38,
  });

  for (const wx of [-width * 0.26, width * 0.26]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), winMat);
    win.position.set(wx, 1.5, depth * 0.5 + 0.04);
    const winUp = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), winMat);
    winUp.position.set(wx, 3.4, (depth + 0.35) * 0.5 + 0.04);
    group.add(win, winUp);
  }

  // Warm cozy window light pool cast onto the snow outside the chalet front
  const snowPool = createGlowHalo(0xffbe5c, Math.max(width, 6) * 0.9, 0.32);
  snowPool.position.set(0, 0.25, depth * 0.5 + 1.45);

  // Festive red door with Christmas pine wreath
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.14), matFlat(0x9b2c2e));
  door.position.set(0, 0.95, depth * 0.5 + 0.04);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 5, 10), matFlat(0x1b6e58));
  wreath.position.set(0, 1.35, depth * 0.5 + 0.14);

  // Carved Tyrolean wooden balcony + snowy rail + stone chimney
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.2, 1.05), timber);
  balcony.position.set(0, 2.55, depth * 0.5 + 0.42);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.55, 0.12), timber);
  rail.position.set(0, 2.9, depth * 0.5 + 0.88);
  const flowerBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.34), matFlat(0x9b2c2e));
  flowerBox.position.set(0, 3.16, depth * 0.5 + 0.94);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.95), stoneChimney);
  chimney.position.set(width * 0.22, 6.2, -depth * 0.15);

  group.add(lower, upper, roof, snowRoof, snowPool, door, wreath, balcony, rail, flowerBox, chimney);
  return group;
}

/**
 * Iconic Whitewashed Tyrolean Onion-Dome Chapel (Tannheim Village centerpiece).
 */
export function createTyroleanChapel(registry: AssetRegistry): {
  group: THREE.Group;
  bells: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const plaster = matFlat(0xfbf5e8, 0.86);
  const copper = matFlat(0x2d8a72, 0.65, 0.25);

  const nave = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.4, 9), plaster);
  nave.position.y = 2.2;
  nave.castShadow = true;
  nave.receiveShadow = true;

  const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.0, 4), matFlat(0xf4f8fc));
  naveRoof.rotation.y = Math.PI / 4;
  naveRoof.position.y = 5.8;

  // Bell tower + onion dome
  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.8, 9.2, 2.8), plaster);
  tower.position.set(0, 4.6, 3.2);
  tower.castShadow = true;

  const onion = new THREE.Mesh(new THREE.SphereGeometry(1.65, 10, 8), copper);
  onion.scale.set(1, 1.25, 1);
  onion.position.set(0, 10.2, 3.2);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 7), copper);
  spire.position.set(0, 12.6, 3.2);

  // 4 visible golden Christmas bells mounted in front archway for the Bell Chimes puzzle!
  const bells: THREE.Mesh[] = [];
  const bellGeo = new THREE.ConeGeometry(0.32, 0.55, 8);
  for (let i = 0; i < 4; i++) {
    const bell = new THREE.Mesh(
      bellGeo,
      new THREE.MeshStandardMaterial({
        color: 0xf4cd58,
        emissive: 0xffb326,
        emissiveIntensity: 0.25,
        metalness: 0.45,
        roughness: 0.35,
        flatShading: true,
      }),
    );
    bell.position.set(-1.35 + i * 0.9, 3.6, 4.7);
    bells.push(bell);
    group.add(bell);
  }

  const winMat = new THREE.MeshStandardMaterial({
    map: registry.getWindowTexture(),
    emissive: 0xffb342,
    emissiveIntensity: 1.0,
  });
  const archWin = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), winMat);
  archWin.position.set(0, 6.8, 4.64);

  group.add(nave, naveRoof, tower, onion, spire, archWin);
  return { group, bells };
}

/**
 * Festive Christkindlmarkt wooden market stall.
 */
export function createMarketStall(awningColor = 0xd9383a): THREE.Group {
  const group = new THREE.Group();
  const wood = matFlat(0x7c5433);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 1.8), wood);
  counter.position.y = 0.55;
  counter.castShadow = true;

  for (const px of [-1.55, 1.55]) {
    for (const pz of [-0.75, 0.75]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 5), wood);
      post.position.set(px, 1.3, pz);
      group.add(post);
    }
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.22, 2.4), matFlat(awningColor, 0.75));
  roof.position.set(0, 2.65, 0);
  roof.rotation.x = 0.14;
  roof.castShadow = true;

  const snow = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 2.2), matFlat(0xf4f8fc));
  snow.position.set(0, 2.8, 0);
  snow.rotation.x = 0.14;

  // Warm garland orbs
  for (let i = -2; i <= 2; i++) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 6, 6),
      new THREE.MeshStandardMaterial({
        color: 0xffe484,
        emissive: 0xffae34,
        emissiveIntensity: 2.2,
      }),
    );
    bulb.position.set(i * 0.72, 2.38, 1.05);
    group.add(bulb);
  }

  group.add(counter, roof, snow);
  return group;
}

/**
 * Collectible Enchanted Pinecone or Spiced Kinderpunsch Mug (Warmth Stamina upgrade).
 */
export function createWarmthCollectible(kind: 'pinecone' | 'cocoa'): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'pinecone') {
    const cone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf4c542,
        emissive: 0xd98a18,
        emissiveIntensity: 0.9,
        roughness: 0.4,
        flatShading: true,
      }),
    );
    cone.scale.set(0.85, 1.25, 0.85);
    cone.position.y = 0.7;
    group.add(cone);
  } else {
    // Steaming spiced Kinderpunsch mug
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.42, 8),
      new THREE.MeshStandardMaterial({
        color: 0xd9383a,
        emissive: 0x5c1010,
        emissiveIntensity: 0.4,
        roughness: 0.4,
        flatShading: true,
      }),
    );
    mug.position.y = 0.7;
    const drink = new THREE.Mesh(
      new THREE.CircleGeometry(0.21, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff8811,
        emissiveIntensity: 1.5,
      }),
    );
    drink.rotation.x = -Math.PI / 2;
    drink.position.y = 0.92;
    group.add(mug, drink);
  }

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.52, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffe484,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.08;
  group.add(halo);
  return group;
}

/**
 * Gingerbread Lebkuchen Star collectible in Tannheim Village.
 */
export function createLebkuchenStar(): THREE.Group {
  const group = new THREE.Group();
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38, 0),
    new THREE.MeshStandardMaterial({
      color: 0xc97b36,
      emissive: 0x9e5218,
      emissiveIntensity: 0.75,
      flatShading: true,
    }),
  );
  star.scale.set(1.1, 1.1, 0.35);
  star.position.y = 0.75;
  group.add(star);
  return group;
}

/**
 * Cozy Gnome Tree-Stump Burrow.
 */
export function createGnomeBurrow(): THREE.Group {
  const group = new THREE.Group();
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 1.8, 8), matFlat(0x69472c));
  stump.position.y = 0.9;
  stump.castShadow = true;

  const snowTop = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.58, 0.28, 8), matFlat(0xf4f8fc));
  snowTop.position.y = 1.85;

  const door = new THREE.Mesh(new THREE.CircleGeometry(0.65, 8), matFlat(0xd9383a));
  door.position.set(0, 0.68, 1.68);

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0xf4d158, emissive: 0xffb326, emissiveIntensity: 0.7 }),
  );
  knob.position.set(0.28, 0.65, 1.74);

  group.add(stump, snowTop, door, knob);
  return group;
}
