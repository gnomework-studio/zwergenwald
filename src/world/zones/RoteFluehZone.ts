import * as THREE from 'three';
import { HeightmapTerrain } from '../HeightmapTerrain';
import { CollisionWorld } from '../CollisionWorld';
import {
  createAlpineMountainRing,
  createInstancedSpruceForest,
  createLanternShrine,
  createTrailSignpost,
  createWarmthCollectible,
} from '../../assets/builders/WorldMeshes';
import { getStoneMasonryTexture, getTimberPlankTexture } from '../../assets/CanvasTextures';
import {
  createFestiveGarland,
  createGlowHalo,
} from '../../assets/builders/CozyDetails';
import {
  createAlpineClutter,
  createFireBrazier,
  SnowSparkleField,
} from '../../assets/builders/AlpineProps';
import {
  animateZoneGnomes,
  attachTrailStampPost,
  buildZoneCompassPoints,
  disposeObjectTree,
  spawnZoneGnomes,
  type ZoneBuildContext,
  type ZoneInstance,
} from '../ZoneBase';
import type { Interactable, SurfaceType, VistaZone } from '../../types';
import type { CompassPoint } from '../../rendering/GuidingFirefly';

const flat = (
  color: number,
  roughness = 0.84,
  emissive = 0x000000,
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1,
) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive,
    emissiveIntensity,
    flatShading: true,
    transparent,
    opacity,
  });

/**
 * Shared gleaming Brass Climbing Piton collectible (2 in Rote Flüh, 1 at Gimpelhaus Trailhead).
 */
export function createBrassPitonMesh(): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    emissive: 0xd98f16,
    emissiveIntensity: 0.75,
    roughness: 0.28,
    metalness: 0.65,
    flatShading: true,
  });
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 6), brass);
  spike.rotation.x = Math.PI;
  spike.position.y = 0.52;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 12), brass);
  ring.position.y = 0.96;
  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.36, 0.04),
    flat(0xd9383a, 0.65, 0x701515, 0.25),
  );
  ribbon.position.set(0.22, 0.84, 0);
  ribbon.rotation.z = -0.35;
  const halo = createGlowHalo(0xffd86b, 1.9, 0.62);
  halo.position.y = 0.78;
  g.add(spike, ring, ribbon, halo);
  return g;
}

/**
 * Shared wooden Tyrolean mountain trailhead arch (links Gimpelhaus <-> Rote Flüh Peak).
 */
export function createMountainTrailArch(tintHex = 0xe87b65): THREE.Group {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({
    color: 0x7c4e2a,
    map: getTimberPlankTexture(),
    roughness: 0.85,
  });
  const snow = flat(0xf3f9ff, 0.72);
  const lanternMat = flat(0xffe180, 0.2, 0xffad2e, 2.0);

  for (const sx of [-1.75, 1.75]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 7), timber);
    post.position.set(sx, 1.8, 0);
    post.castShadow = true;
    g.add(post);

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), lanternMat);
    orb.position.set(sx, 3.25, 0.32);
    g.add(orb);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 0.44), timber);
  beam.position.set(0, 3.55, 0);
  beam.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.24, 0.72), snow);
  roof.position.set(0, 3.86, 0);
  const crest = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    flat(tintHex, 0.35, tintHex, 0.9),
  );
  crest.position.set(0, 4.3, 0);
  const halo = createGlowHalo(0xffcc70, 2.6, 0.55);
  halo.position.set(0, 3.6, 0);

  g.add(beam, roof, crest, halo);
  return g;
}

/**
 * Glowing turquoise Alpine Ice Wall that requires the Climbing Axe (Eispickel) to scale.
 */
function createIcyAxeWall(width: number, height: number, depth: number): THREE.Group {
  const g = new THREE.Group();
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0x8be9ff,
    emissive: 0x2299cc,
    emissiveIntensity: 0.52,
    roughness: 0.2,
    metalness: 0.25,
    flatShading: true,
  });
  const frostTrim = flat(0xe8f9ff, 0.55, 0x6dd6ff, 0.22);

  const mainSlab = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), iceMat);
  mainSlab.position.y = height * 0.5;
  mainSlab.castShadow = true;
  mainSlab.receiveShadow = true;
  g.add(mainSlab);

  // Sparkling crystalline handhold ribs & icicle ridges so kids immediately spot the climb path!
  const cols = Math.max(3, Math.floor(width / 1.8));
  const rows = Math.max(2, Math.floor(height / 1.8));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rx = -width * 0.38 + (c / Math.max(1, cols - 1)) * width * 0.76 + (r % 2) * 0.35;
      const ry = 0.85 + r * ((height - 1.4) / Math.max(1, rows - 1));
      const rib = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), frostTrim);
      rib.scale.set(1.5, 0.55, 0.65);
      rib.position.set(rx, ry, depth * 0.5 + 0.08);
      g.add(rib);
    }
  }

  // Snow cornice lip along the top edge
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.26, depth + 0.3), flat(0xf3faff, 0.7));
  cornice.position.y = height + 0.06;
  g.add(cornice);

  // Subtle turquoise glow beacons flanking the ice climb chute
  for (const sx of [-width * 0.5 - 0.15, width * 0.5 + 0.15]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.5, 6), flat(0x6d4222, 0.85));
    pole.position.set(sx, 0.75, depth * 0.5 + 0.45);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.26, 0.06),
      flat(0xff5252, 0.6, 0xaa1e1e, 0.3),
    );
    flag.position.set(sx + (sx > 0 ? 0.22 : -0.22), 1.32, depth * 0.5 + 0.45);
    g.add(pole, flag);
  }

  return g;
}

/**
 * Iconic Austrian Alpine Gipfelkreuz (Golden Summit Cross) crowning Rote Flüh!
 */
function createGipfelkreuz(): { group: THREE.Group; starHalo: THREE.Sprite; starMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({
    color: 0xa86f64,
    map: getStoneMasonryTexture(),
    roughness: 0.9,
  });
  const timber = flat(0x6c4223, 0.84);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf7cf4c,
    emissive: 0xd99616,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.6,
    flatShading: true,
  });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfff3ad,
    emissive: 0xffc833,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    flatShading: true,
  });

  // Stacked rosy-limestone summit cairn base
  const cairn1 = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.25, 1.0, 8), stone);
  cairn1.position.y = 0.5;
  cairn1.castShadow = true;
  const cairn2 = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.6, 0.75, 8), stone);
  cairn2.position.y = 1.35;
  group.add(cairn1, cairn2);

  // Tall alpine wooden cross with gilded trim
  const upright = new THREE.Mesh(new THREE.BoxGeometry(0.36, 5.4, 0.36), timber);
  upright.position.y = 4.2;
  upright.castShadow = true;
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.34, 0.34), timber);
  crossbar.position.y = 5.45;
  crossbar.castShadow = true;
  const goldInlayV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.1, 0.4), gold);
  goldInlayV.position.y = 4.2;
  const goldInlayH = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.4), gold);
  goldInlayH.position.y = 5.45;

  // Radiant Christmas Sunburst / Star at the center of the Gipfelkreuz
  const centerStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), starMat);
  centerStar.position.set(0, 5.45, 0.26);
  const starHalo = createGlowHalo(0xffd86b, 4.2, 0.72);
  starHalo.position.set(0, 5.45, 0.3);

  group.add(upright, crossbar, goldInlayV, goldInlayH, centerStar, starHalo);
  return { group, starHalo, starMat };
}

/**
 * Dramatic rosy-red dolomite spires framing the Rote Flüh ascent ("Red Cliff").
 */
function createRosyLimestoneFlanks(): THREE.Group {
  const g = new THREE.Group();
  const roseRock = flat(0xb86d63, 0.88);
  const deepRose = flat(0x8c4e49, 0.9);
  const snow = flat(0xf2f8ff, 0.72);

  const spires: [number, number, number, number, number, number][] = [
    [-26, 8, 12, 26, 0.2, 0],
    [27, 6, 13, 28, -0.3, 1],
    [-28, -14, 14, 34, 0.4, 1],
    [28, -15, 14, 35, -0.25, 0],
    [-18, -42, 16, 46, 0.15, 0],
    [19, -41, 15, 44, -0.2, 1],
    [0, -47, 19, 52, 0.05, 0],
  ];
  for (const [x, z, r, h, rot, variant] of spires) {
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 7),
      variant === 0 ? roseRock : deepRose,
    );
    spire.position.set(x, h * 0.45, z);
    spire.rotation.y = rot;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.4, h * 0.34, 7), snow);
    cap.position.set(x, h * 0.78, z);
    cap.rotation.y = rot;
    g.add(spire, cap);
  }
  return g;
}

export function buildRoteFluehZone(ctx: ZoneBuildContext): ZoneInstance {
  const root = new THREE.Group();
  const size = 136;

  // Smoothly stepped 4-tier alpine cliff terrain:
  // Basecamp (z >= 17.5): y = 0 (with a walkable rocky east switchback up to y = 3.2 at [14.5, 16])
  // Ledge 1 (z in [3.5, 14.5]): y = 6.5
  // Ledge 2 (z in [-10.5, 0.5]): y = 13.5
  // Summit (z <= -13.5): y = 21.0
  const smoothstep = (edge0: number, edge1: number, v: number) => {
    const t = THREE.MathUtils.clamp((v - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const heightFn = (x: number, z: number): number => {
    const step1 = 6.5 * smoothstep(17.4, 14.4, z);
    const step2 = 7.0 * smoothstep(3.4, 0.4, z);
    const step3 = 7.5 * smoothstep(-10.6, -13.6, z);
    let h = step1 + step2 + step3;

    // Gentle east-side rocky switchback ledge at Basecamp so kids can hike up for Piton #2 before owning the axe!
    if (z > 14.5 && z < 26 && x > 8.5 && x < 21) {
      const rampZ = smoothstep(25.5, 17.8, z);
      const rampX = smoothstep(8.5, 12.2, x) * smoothstep(21.0, 17.2, x);
      h = Math.max(h, rampZ * rampX * 3.1);
    }

    // Gentle natural mountain walls along far east/west edges
    const sideWall = Math.max(0, Math.abs(x) - 24) * 0.42;
    const southRim = Math.max(0, z - 38) * 0.35;
    const subtleWave = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.12;
    return h + sideWall + southRim + subtleWave;
  };

  const surfaceFn = (x: number, z: number): SurfaceType => {
    if (Math.abs(x) < 3.6 && z > 18 && z < 36) return 'path';
    if (Math.abs(x) > 19) return 'rock';
    return 'snow';
  };

  const terrain = new HeightmapTerrain(size, heightFn, surfaceFn);
  root.add(terrain.createMesh(96, ctx.snowTrails.texture));

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];

  root.add(createAlpineMountainRing(126));
  root.add(createRosyLimestoneFlanks());

  // 3 Climbing Stages: glowing turquoise Icy Axe Walls (iceClimbable: true) + rosy cliff flanks!
  const cliffStages: Array<{
    id: string;
    zMin: number;
    zMax: number;
    minY: number;
    maxY: number;
  }> = [
    { id: 'rf_ice_wall_1', zMin: 14.4, zMax: 17.3, minY: 0, maxY: 6.5 },
    { id: 'rf_ice_wall_2', zMin: 0.4, zMax: 3.3, minY: 6.5, maxY: 13.5 },
    { id: 'rf_ice_wall_3', zMin: -13.6, zMax: -10.7, minY: 13.5, maxY: 21.0 },
  ];

  const roseButtressMat = new THREE.MeshStandardMaterial({
    color: 0xb2665c,
    map: getStoneMasonryTexture(),
    roughness: 0.9,
  });

  for (const st of cliffStages) {
    const wallWidth = 10.6;
    const wallDepth = st.zMax - st.zMin;
    const wallHeight = st.maxY - st.minY;
    const centerZ = (st.zMin + st.zMax) * 0.5;

    const iceWall = createIcyAxeWall(wallWidth, wallHeight, wallDepth);
    iceWall.position.set(0, st.minY, centerZ);
    root.add(iceWall);

    collisions.add({
      type: 'box',
      id: st.id,
      minX: -wallWidth * 0.5,
      maxX: wallWidth * 0.5,
      minZ: st.zMin,
      maxZ: st.zMax,
      minY: st.minY,
      maxY: st.maxY,
      iceClimbable: true,
      standableTop: true,
    });

    // Flanking rosy limestone cliffs so the icy climbing lane is unmistakable & cozy-guided
    for (const side of [-1, 1]) {
      const flankW = 19.5;
      const flankH = wallHeight + 2.4;
      const fx = side * (wallWidth * 0.5 + flankW * 0.5);
      const flankMesh = new THREE.Mesh(
        new THREE.BoxGeometry(flankW, flankH, wallDepth + 0.6),
        roseButtressMat,
      );
      flankMesh.position.set(fx, st.minY + flankH * 0.5, centerZ);
      flankMesh.castShadow = true;
      flankMesh.receiveShadow = true;
      root.add(flankMesh);

      collisions.add({
        type: 'box',
        id: `${st.id}_flank_${side > 0 ? 'e' : 'w'}`,
        minX: fx - flankW * 0.5,
        maxX: fx + flankW * 0.5,
        minZ: st.zMin - 0.3,
        maxZ: st.zMax + 0.3,
        minY: st.minY,
        maxY: st.minY + flankH,
        standableTop: false,
      });
    }

    // Festive garland strung across the top of each climbing ledge!
    root.add(
      createFestiveGarland(
        new THREE.Vector3(-5.8, st.maxY + 2.0, st.zMin - 0.4),
        new THREE.Vector3(5.8, st.maxY + 2.0, st.zMin - 0.4),
        0.75,
      ),
    );
  }

  // Warm Brazier Rope Checkpoints (Basecamp + Ledge 1 + Ledge 2 + Summit)
  const checkpointDefs: Array<{
    name: string;
    brazierPos: [number, number];
    safePos: [number, number];
    y: number;
  }> = [
    { name: 'Basecamp Fire', brazierPos: [-2.4, 26.5], safePos: [0, 29.0], y: 0 },
    { name: 'Edelweiss Shelf Checkpoint', brazierPos: [-3.4, 10.5], safePos: [0, 10.5], y: 6.5 },
    { name: 'Glacier Traverse Checkpoint', brazierPos: [3.4, -4.5], safePos: [0, -4.5], y: 13.5 },
    { name: 'Rote Flüh Summit Fire', brazierPos: [-3.4, -16.5], safePos: [0, -16.5], y: 21.0 },
  ];

  const firePositions: THREE.Vector3[] = [];
  const braziers = checkpointDefs.map((cp) => {
    const pos = new THREE.Vector3(
      cp.brazierPos[0],
      terrain.getHeight(cp.brazierPos[0], cp.brazierPos[1]),
      cp.brazierPos[1],
    );
    firePositions.push(pos);
    const b = createFireBrazier(pos, true);
    root.add(b.group);
    collisions.add({
      type: 'cylinder',
      x: pos.x,
      z: pos.z,
      radius: 0.65,
      minY: pos.y,
      maxY: pos.y + 2.0,
    });
    return b;
  });

  // Track highest reached warm checkpoint for zero-frustration scarf-glide recovery
  let activeCheckpointIdx = 0;
  const safeCheckpoint = new THREE.Vector3(0, terrain.getHeight(0, 29.0), 29.0);
  let safetyRescueCooldown = 0;

  // Return Trail Arch to Gimpelhaus Observatory
  const archPos = new THREE.Vector3(7.5, terrain.getHeight(7.5, 33.5), 33.5);
  const returnArch = createMountainTrailArch(0x7fd8ff);
  returnArch.position.copy(archPos);
  returnArch.rotation.y = -0.35;
  root.add(returnArch);
  interactables.push({
    id: 'rf_return_gimpelhaus',
    label: '🏔️ Return to Gimpelhaus Trailhead',
    position: archPos.clone().add(new THREE.Vector3(0, 1.8, 0)),
    radius: 3.6,
    enabled: true,
    onInteract: () => ctx.bus.emit('travelToZone', { zone: 'gimpelhaus' }),
  });

  // Carved Trail Signpost at Basecamp
  const signY = terrain.getHeight(-8.5, 32.5);
  const signpost = createTrailSignpost('Rote Flüh Peak', 'Alpine Climbing Trail');
  signpost.frostShell.visible = false;
  signpost.group.position.set(-8.5, signY, 32.5);
  signpost.group.rotation.y = 0.28;
  root.add(signpost.group);
  collisions.add({
    type: 'cylinder',
    x: -8.5,
    z: 32.5,
    radius: 0.6,
    minY: signY,
    maxY: signY + 3.2,
  });
  interactables.push({
    id: 'rf_signpost',
    label: 'Open Carved Trail Signpost (Travel)',
    position: signpost.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // 2 Brass Pitons on Rote Flüh Basecamp & Lower Switchback (+ 3rd at Gimpelhaus Trailhead!)
  const pitonDefs: Array<{ id: string; label: string; pos: [number, number] }> = [
    { id: 'piton_rf_basecamp', label: 'Basecamp Brass Piton', pos: [8.8, 25.0] },
    { id: 'piton_rf_switchback', label: 'Switchback Brass Piton', pos: [14.5, 17.6] },
  ];

  const pitonRigs: Array<{
    id: string;
    mesh: THREE.Group;
    basePos: THREE.Vector3;
    interactable: Interactable;
  }> = [];

  for (const def of pitonDefs) {
    const pos = new THREE.Vector3(def.pos[0], terrain.getHeight(def.pos[0], def.pos[1]), def.pos[1]);
    const mesh = createBrassPitonMesh();
    mesh.position.copy(pos);
    root.add(mesh);
    const it: Interactable = {
      id: `piton:${def.id}`,
      label: `Pick up ${def.label} ⛏️`,
      position: pos.clone().add(new THREE.Vector3(0, 0.85, 0)),
      radius: 2.8,
      enabled: true,
      priority: 14,
      onInteract: () => {
        if (ctx.quests.collectPiton(def.id)) {
          mesh.visible = false;
          it.enabled = false;
          ctx.particles.emitSparkles(pos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xffdc66, 22);
        }
      },
    };
    interactables.push(it);
    pitonRigs.push({ id: def.id, mesh, basePos: pos, interactable: it });
  }

  // Enchanted Alpine Pinecone on Ledge 2 (+Warmth Stamina!)
  const pineconePos = new THREE.Vector3(-6.2, terrain.getHeight(-6.2, -5.2), -5.2);
  const pineconeMesh = createWarmthCollectible('pinecone');
  pineconeMesh.position.copy(pineconePos);
  root.add(pineconeMesh);
  const pineconeInteractable: Interactable = {
    id: 'rf_summit_pinecone',
    label: 'Collect Rote Flüh Pinecone (+Warmth)',
    position: pineconePos.clone().add(new THREE.Vector3(0, 0.9, 0)),
    radius: 2.6,
    enabled: true,
    onInteract: () => {
      if (ctx.quests.collectWarmth('rf_summit_pinecone', 'Rote Flüh Summit Pinecone')) {
        pineconeMesh.visible = false;
        pineconeInteractable.enabled = false;
        ctx.particles.emitSparkles(
          pineconePos.clone().add(new THREE.Vector3(0, 0.9, 0)),
          0xffd266,
          20,
        );
      }
    },
  };
  interactables.push(pineconeInteractable);

  // Summit Golden Gipfelkreuz + Rote Flüh Summit Beacon + Trail Stamp Post!
  const crossPos = new THREE.Vector3(0, terrain.getHeight(0, -25.8), -25.8);
  const gipfelkreuz = createGipfelkreuz();
  gipfelkreuz.group.position.copy(crossPos);
  root.add(gipfelkreuz.group);
  collisions.add({
    type: 'cylinder',
    x: crossPos.x,
    z: crossPos.z,
    radius: 1.9,
    minY: crossPos.y,
    maxY: crossPos.y + 6.5,
  });

  const beaconPos = new THREE.Vector3(0, terrain.getHeight(0, -20.5), -20.5);
  const shrine = createLanternShrine();
  shrine.group.position.copy(beaconPos);
  shrine.setFrost(0);
  root.add(shrine.group);
  collisions.add({
    type: 'cylinder',
    x: beaconPos.x,
    z: beaconPos.z,
    radius: 0.9,
    minY: beaconPos.y,
    maxY: beaconPos.y + 3.5,
  });

  const beaconInteractable: Interactable = {
    id: 'rf_summit_beacon',
    label: '✨ Light the Rote Flüh Summit Beacon!',
    position: beaconPos.clone().add(new THREE.Vector3(0, 1.5, 0)),
    radius: 3.4,
    enabled: true,
    priority: 15,
    onInteract: () => {
      if (ctx.quests.lightBeacon('rote_flueh')) {
        shrine.setLit(true);
        beaconInteractable.enabled = false;
        ctx.particles.emitSparkles(beaconPos.clone().add(new THREE.Vector3(0, 2.2, 0)), 0xffe478, 36);
        ctx.particles.emitSparkles(crossPos.clone().add(new THREE.Vector3(0, 5.4, 0)), 0xffcf40, 28);
        ctx.bus.emit('toast', {
          message: '🏔️ Rote Flüh Summit Beacon lit! Talk to Gipfel-Fritzi beside the cross!',
          duration: 4200,
        });
      }
    },
  };
  interactables.push(beaconInteractable);

  // Carved Trail Stamp Post at the Summit
  const stampPos = new THREE.Vector3(-5.5, terrain.getHeight(-5.5, -22.0), -22.0);
  const stampPost = attachTrailStampPost(
    'stamp_rote_flueh',
    'Rote Flüh Gipfelkreuz Stamp',
    -5.5,
    -22.0,
    terrain,
    root,
    interactables,
    ctx,
  );

  // Cozy Summit Quick-Return post so kids can easily hop back to Basecamp (or scarf-glide down!)
  const descPos = new THREE.Vector3(6.8, terrain.getHeight(6.8, -17.5), -17.5);
  const descPost = createTrailSignpost('Basecamp Descent', 'Quick Rope Slide');
  descPost.frostShell.visible = false;
  descPost.group.position.copy(descPos);
  descPost.group.rotation.y = -0.4;
  root.add(descPost.group);
  interactables.push({
    id: 'rf_descend_basecamp',
    label: '🛷 Slide Back to Rote Flüh Basecamp',
    position: descPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.2,
    enabled: true,
    onInteract: () => {
      activeCheckpointIdx = 0;
      safeCheckpoint.set(0, terrain.getHeight(0, 29.0), 29.0);
      ctx.bus.emit('travelToZone', { zone: 'rote_flueh' });
    },
  });

  // High-alpine spruce trees clustered along Basecamp edges
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 64; i++) {
    const ang = i * 2.39996;
    const x = Math.cos(ang) * (15 + (i % 7) * 2.6);
    const z = 23 + Math.sin(ang) * 14;
    if (Math.abs(x) < 11.5 && z > 18 && z < 38) continue;
    if (x > 8 && x < 20 && z > 14 && z < 26) continue;
    if (z < 18.5) continue;
    const y = terrain.getHeight(x, z);
    trees.push({ x, y, z, scale: 0.78 + ((i * 7) % 6) * 0.08, rot: i * 1.1 });
    collisions.add({
      type: 'cylinder',
      x,
      z,
      radius: 0.62,
      minY: y,
      maxY: y + 4.8,
    });
  }
  root.add(createInstancedSpruceForest(trees));

  root.add(
    createAlpineClutter(
      terrain,
      [
        [-13, 25, 1.25],
        [12, 29, 1.1],
        [-8, 9, 0.9],
        [8, -6, 0.95],
      ],
      [
        [-7, 22],
        [6, 22],
      ],
    ),
  );

  const sparkles = new SnowSparkleField(terrain, 190, 44);
  root.add(sparkles.points);

  // Spawn Bergführer Alois (Basecamp) & Gipfel-Fritzi (Summit) — Peaceful Climbing Sanctuary (no baddies!)
  const gnomes = spawnZoneGnomes('rote_flueh', terrain, root, interactables, ctx.bus, ctx.quests);
  const fritziNpc = gnomes.find((g) => g.id === 'gipfel_fritzi');
  const fritziInteractable = interactables.find((it) => it.id === 'gnome:gipfel_fritzi');

  const vistaZones: VistaZone[] = [
    {
      id: 'rf_summit_vista',
      center: new THREE.Vector3(0, terrain.getHeight(0, -22), -22),
      radius: 10,
      cameraOffset: new THREE.Vector3(0, 6.2, 13.8),
      fov: 64,
    },
  ];

  const refreshState = () => {
    const s = ctx.quests.getState();
    const lit = s.litBeacons.includes('rote_flueh');
    shrine.setLit(lit);
    beaconInteractable.enabled = !lit;
    gipfelkreuz.starMat.emissiveIntensity = lit ? 2.4 : 1.1;
    (gipfelkreuz.starHalo.material as THREE.SpriteMaterial).opacity = lit ? 0.95 : 0.45;

    for (const pr of pitonRigs) {
      const found = s.pitonsFoundIds.includes(pr.id);
      pr.mesh.visible = !found;
      pr.interactable.enabled = !found;
    }

    const hasCone = s.collectedWarmthIds.includes('rf_summit_pinecone');
    pineconeMesh.visible = !hasCone;
    pineconeInteractable.enabled = !hasCone;

    // Hide the static Summit NPC Gipfel-Fritzi while Fritzi is actively walking beside Seppi!
    const fritziWalking = s.dwarfCompanionUnlocked && s.dwarfCompanionActive;
    if (fritziNpc) fritziNpc.rig.root.visible = !fritziWalking;
    if (fritziInteractable) fritziInteractable.enabled = !fritziWalking;

    stampPost.refresh();
  };
  refreshState();

  return {
    id: 'rote_flueh',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    firePositions,
    getCompassPoints: (): CompassPoint[] => {
      const s = ctx.quests.getState();
      const pts = buildZoneCompassPoints(
        'rote_flueh',
        gnomes.filter((g) => g.rig.root.visible),
        beaconPos,
        'stamp_rote_flueh',
        stampPos,
        ctx.quests,
      );
      // Guide player to any uncollected Brass Pitons on Rote Flüh!
      for (const pr of pitonRigs) {
        if (!s.pitonsFoundIds.includes(pr.id)) {
          pts.push({
            id: `piton:${pr.id}`,
            kind: 'stamp',
            label: 'Brass Piton',
            position: pr.basePos,
          });
        }
      }
      return pts;
    },
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      sparkles.update(time);
      for (const b of braziers) b.update(time);
      stampPost.orb.rotation.y = time * 1.8;

      if (pineconeMesh.visible) {
        pineconeMesh.rotation.y = time * 1.6;
        pineconeMesh.position.y = pineconePos.y + Math.sin(time * 2.4) * 0.14;
      }
      for (const pr of pitonRigs) {
        if (pr.mesh.visible) {
          pr.mesh.rotation.y = time * 2.1;
          pr.mesh.position.y = pr.basePos.y + Math.sin(time * 2.8) * 0.12;
        }
      }

      // Check warm brazier ledge checkpoints (refill stamina + save highest safe ledge!)
      for (let i = 0; i < checkpointDefs.length; i++) {
        const cp = checkpointDefs[i];
        const dist = Math.hypot(
          player.position.x - cp.brazierPos[0],
          player.position.z - cp.brazierPos[1],
        );
        if (dist < 4.5 && Math.abs(player.position.y - cp.y) < 3.0) {
          player.stamina = Math.min(player.maxStamina, player.stamina + dt * 3.8);
          if (i > activeCheckpointIdx) {
            activeCheckpointIdx = i;
            safeCheckpoint.set(
              cp.safePos[0],
              terrain.getHeight(cp.safePos[0], cp.safePos[1]),
              cp.safePos[1],
            );
            ctx.particles.emitSparkles(
              player.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
              0xffcf5c,
              14,
            );
            ctx.bus.emit('toast', {
              message: `🔥 ${cp.name} reached! Warmth refilled & ledge saved.`,
              duration: 2600,
            });
          }
        }
      }

      // Gentle zero-frustration checkpoint safety net if Seppi slips while climbing!
      // (Intentionally gliding or sledding down bypasses rescue so players can soar down!)
      if (safetyRescueCooldown > 0) {
        safetyRescueCooldown -= dt;
      } else if (
        activeCheckpointIdx > 0 &&
        player.mode === 'AIRBORNE' &&
        player.velocity.y < -8.0 &&
        player.position.y < safeCheckpoint.y - 5.2
      ) {
        safetyRescueCooldown = 2.0;
        player.position.copy(safeCheckpoint).add(new THREE.Vector3(0, 0.25, 0));
        player.velocity.set(0, 0, 0);
        player.stamina = player.maxStamina;
        player.grounded = true;
        player.mode = 'GROUNDED';
        ctx.particles.emitSparkles(
          player.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
          0xffe680,
          18,
        );
        ctx.bus.emit('toast', {
          message: '🧣 Gentle scarf-glide back to your warm ledge checkpoint!',
          duration: 2400,
        });
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
