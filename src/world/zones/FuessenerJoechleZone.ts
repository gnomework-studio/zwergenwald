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
import { createGlowHalo } from '../../assets/builders/CozyDetails';
import {
  createAlpineClutter,
  createCozySnowman,
  createFireBrazier,
  SnowSparkleField,
} from '../../assets/builders/AlpineProps';
import { ZoneBaddie } from '../../gameplay/ZoneBaddie';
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

const flat = (
  color: number,
  roughness = 0.82,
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

function createCrystalCluster(scale = 1, color = 0x5be3f5): THREE.Group {
  const g = new THREE.Group();
  const mat = flat(color, 0.18, 0x2299b8, 0.75, true, 0.86);
  const shards: [number, number, number, number, number, number][] = [
    [0, 1.15, 0, 0.34, 2.3, 0],
    [-0.36, 0.75, 0.18, 0.24, 1.5, 0.28],
    [0.34, 0.85, -0.15, 0.26, 1.7, -0.24],
    [0.08, 0.55, 0.34, 0.18, 1.1, 0.36],
  ];
  for (const [x, y, z, r, h, tilt] of shards) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat);
    m.position.set(x, y, z);
    m.rotation.z = tilt;
    m.rotation.x = tilt * 0.5;
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function createCrystalArch(noteIndex: number): {
  group: THREE.Group;
  halo: THREE.Sprite;
  icicles: THREE.Mesh[];
  setLit: (lit: boolean) => void;
} {
  const group = new THREE.Group();
  const baseMat = flat(0x52c7e0, 0.22, 0x1a7f9c, 0.65, true, 0.88);
  const iceMat = flat(0xb8f4ff, 0.18, 0x4bc3e6, 0.5, true, 0.84);

  for (const sx of [-1.85, 1.85]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 3.5, 6), baseMat);
    pillar.position.set(sx, 1.75, 0);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const archSpan = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.3, 5, 10, Math.PI), baseMat);
  archSpan.position.set(0, 3.35, 0);
  group.add(archSpan);

  const icicles: THREE.Mesh[] = [];
  for (let i = -2; i <= 2; i++) {
    const len = 0.65 + (2 - Math.abs(i)) * 0.22 + (noteIndex % 2) * 0.08;
    const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.11, len, 5), iceMat);
    icicle.rotation.x = Math.PI;
    icicle.position.set(i * 0.55, 3.4 - len * 0.45, 0);
    group.add(icicle);
    icicles.push(icicle);
  }

  const halo = createGlowHalo(0x69e8ff, 3.4, 0.55);
  halo.position.set(0, 3.2, 0);
  group.add(halo);

  return {
    group,
    halo,
    icicles,
    setLit(lit: boolean) {
      if (lit) {
        baseMat.color.setHex(0xffe47a);
        baseMat.emissive.setHex(0xffb536);
        baseMat.emissiveIntensity = 1.55;
        iceMat.color.setHex(0xfff6c7);
        iceMat.emissive.setHex(0xffd05c);
        iceMat.emissiveIntensity = 1.2;
        (halo.material as THREE.SpriteMaterial).color.setHex(0xffda6b);
        (halo.material as THREE.SpriteMaterial).opacity = 0.85;
      } else {
        baseMat.color.setHex(0x52c7e0);
        baseMat.emissive.setHex(0x1a7f9c);
        baseMat.emissiveIntensity = 0.65;
        iceMat.color.setHex(0xb8f4ff);
        iceMat.emissive.setHex(0x4bc3e6);
        iceMat.emissiveIntensity = 0.5;
        (halo.material as THREE.SpriteMaterial).color.setHex(0x69e8ff);
        (halo.material as THREE.SpriteMaterial).opacity = 0.5;
      }
    },
  };
}

function createCrystalCaveShell(): THREE.Group {
  const g = new THREE.Group();
  const glacierMat = flat(0x286782, 0.48, 0x0f3b52, 0.45);
  const snowCapMat = flat(0xeef8ff, 0.72);
  const innerIceMat = flat(0x49c9e8, 0.2, 0x1b8fb3, 0.85, true, 0.78);

  const ribAngles = [-2.2, -1.65, -1.1, -0.55, 0, 0.55, 1.1, 1.65, 2.2];
  for (const ang of ribAngles) {
    const rx = Math.sin(ang) * 14.5;
    const rz = -17.5 - Math.cos(ang) * 11.5;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(4.4 + (Math.abs(ang) < 0.8 ? 1.1 : 0), 0),
      glacierMat,
    );
    rock.position.set(rx, 2.6, rz);
    rock.scale.set(1.15, 1.45, 1.05);
    rock.rotation.y = ang;
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);

    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(3.1, 0), snowCapMat);
    cap.position.set(rx, 6.2, rz);
    cap.scale.set(1.2, 0.42, 1.1);
    g.add(cap);
  }

  const entrance = new THREE.Mesh(new THREE.TorusGeometry(9.2, 1.35, 5, 12, Math.PI), glacierMat);
  entrance.position.set(0, 1.0, -8.5);
  entrance.scale.set(1.15, 0.92, 1.25);
  g.add(entrance);

  const clusterSpots: [number, number, number][] = [
    [-10.5, -10.0, 1.3],
    [10.5, -10.0, 1.3],
    [-12.0, -17.0, 1.45],
    [12.0, -17.0, 1.45],
    [-8.5, -24.5, 1.5],
    [8.5, -24.5, 1.5],
    [0, -26.5, 1.7],
  ];
  for (const [cx, cz, s] of clusterSpots) {
    const cl = createCrystalCluster(s, 0x62ebff);
    cl.position.set(cx, 0, cz);
    g.add(cl);
  }

  const iceFloor = new THREE.Mesh(new THREE.CircleGeometry(13.2, 18), innerIceMat);
  iceFloor.rotation.x = -Math.PI / 2;
  iceFloor.position.set(0, 0.08, -17.5);
  g.add(iceFloor);

  const caveLight = new THREE.PointLight(0x63e8ff, 3.2, 28, 1.4);
  caveLight.position.set(0, 5.5, -17.5);
  g.add(caveLight);

  return g;
}

function createSledJumpRamp(): THREE.Group {
  const g = new THREE.Group();
  const wood = flat(0x8a5b32, 0.88);
  const snow = flat(0xf4faff, 0.72);
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 5.2), wood);
  base.position.set(0, 0.4, 0);
  base.rotation.x = 0.2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.16, 5.3), snow);
  top.position.set(0, 0.86, 0);
  top.rotation.x = 0.2;
  const flagL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), flat(0xd9383a, 0.7));
  flagL.position.set(-1.75, 1.5, -2.2);
  const flagR = flagL.clone();
  flagR.position.x = 1.75;
  g.add(base, top, flagL, flagR);
  return g;
}

export function buildFuessenerJoechleZone(ctx: ZoneBuildContext): ZoneInstance {
  const root = new THREE.Group();
  const size = 144;

  const heightFn = (x: number, z: number): number => {
    const ridgeSlope = z > -2 ? Math.min(7.2, Math.max(0, (z + 2) * 0.175)) : 0;
    const undulation = Math.sin(x * 0.075) * Math.cos(z * 0.065) * 0.55;
    const caveFlatMask =
      z < -5 && Math.abs(x) < 16 ? Math.min(1, Math.hypot(x / 16, (z + 17) / 14)) : 1;
    const ridgeWall = Math.max(0, Math.abs(x) - 42) * 0.42;
    const backPeak = Math.max(0, -z - 32) * 0.55;
    return ridgeSlope + undulation * caveFlatMask + ridgeWall + backPeak;
  };

  const surfaceFn = (x: number, z: number): SurfaceType => {
    if (Math.hypot(x, z + 17.5) < 13.0) return 'ice';
    if (Math.abs(x) < 3.6 && z > -8 && z < 35) return 'path';
    if (Math.abs(x) > 40) return 'rock';
    return 'snow';
  };

  const terrain = new HeightmapTerrain(size, heightFn, surfaceFn);
  root.add(terrain.createMesh(88, ctx.snowTrails.texture));

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];

  // Panoramic Tyrolean Mountain Ring
  root.add(createAlpineMountainRing(128));

  // Crystal Ice Cave shell at northern plaza
  const caveShell = createCrystalCaveShell();
  caveShell.position.set(0, terrain.getHeight(0, -17.5), 0);
  root.add(caveShell);

  for (const ang of [-1.9, -1.2, -0.5, 0.5, 1.2, 1.9]) {
    const rx = Math.sin(ang) * 14.2;
    const rz = -17.5 - Math.cos(ang) * 11.2;
    const ry = terrain.getHeight(rx, rz);
    collisions.add({
      type: 'cylinder',
      x: rx,
      z: rz,
      radius: 3.0,
      minY: ry,
      maxY: ry + 8,
      id: 'cave_wall',
    });
  }

  // Sweeping Sled Jump Ramps along the ridge
  const rampCoords: [number, number, number][] = [
    [-11.5, 16.0, 0.15],
    [13.5, 6.0, -0.18],
  ];
  for (const [rx, rz, rotY] of rampCoords) {
    const ramp = createSledJumpRamp();
    ramp.position.set(rx, terrain.getHeight(rx, rz), rz);
    ramp.rotation.y = rotY;
    root.add(ramp);
  }

  // Carved Trail Signpost at upper ridge trailhead
  const signY = terrain.getHeight(-4.2, 31.5);
  const signpost = createTrailSignpost('Füssener Jöchle', 'Crystal Ice Cave');
  signpost.frostShell.visible = false;
  signpost.group.position.set(-4.2, signY, 31.5);
  signpost.group.rotation.y = 0.25;
  root.add(signpost.group);
  collisions.add({
    type: 'cylinder',
    x: -4.2,
    z: 31.5,
    radius: 0.6,
    minY: signY,
    maxY: signY + 3.2,
  });
  interactables.push({
    id: 'fj_signpost',
    label: 'Open Carved Trail Signpost (Travel)',
    position: signpost.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Bonus Crystal Ridge Beacon at the heart of the Ice Cave
  const beaconPos = new THREE.Vector3(0, terrain.getHeight(0, -17.5), -17.5);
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

  // 3 Musical Crystal Icicle Arches harmonized by Brass Alpenhorn (or direct chime fallback!)
  const archCoords: [number, number, number][] = [
    [-7.5, -13.0, 0.45],
    [0.0, -22.5, 0],
    [7.5, -13.0, -0.45],
  ];
  const arches: {
    pos: THREE.Vector3;
    arch: ReturnType<typeof createCrystalArch>;
    harmonized: boolean;
    noteIndex: number;
    interactable: Interactable;
  }[] = [];

  const harmonizeArch = (idx: number, viaHorn: boolean) => {
    const entry = arches[idx];
    if (!entry || entry.harmonized) return;
    entry.harmonized = true;
    entry.arch.setLit(true);
    entry.interactable.enabled = false;
    ctx.bus.emit('sfx', { name: 'bellChime', note: entry.noteIndex });
    ctx.particles.emitSparkles(
      entry.pos.clone().add(new THREE.Vector3(0, 2.8, 0)),
      0x88f4ff,
      24,
    );
    const doneCount = arches.filter((a) => a.harmonized).length;
    if (doneCount >= arches.length) {
      shrine.setLit(true);
      ctx.quests.lightBeacon('fuessener_joechle');
      ctx.bus.emit('toast', {
        message: '💎 Crystal Ice Cave Harmony complete! Füssener Jöchle Beacon shines!',
        duration: 4200,
      });
    } else {
      ctx.bus.emit('toast', {
        message: viaHorn
          ? `🎺 Crystal Arch ${doneCount}/3 echoed in golden harmony!`
          : `💎 Crystal Arch ${doneCount}/3 chimed! (${arches.length - doneCount} left)`,
        duration: 2800,
      });
    }
  };

  archCoords.forEach(([ax, az, rotY], idx) => {
    const pos = new THREE.Vector3(ax, terrain.getHeight(ax, az), az);
    const arch = createCrystalArch(idx);
    arch.group.position.copy(pos);
    arch.group.rotation.y = rotY;
    root.add(arch.group);

    const it: Interactable = {
      id: `fj_crystal_arch_${idx}`,
      label: ctx.quests.getState().unlockedItems.alpenhorn
        ? 'Chime Crystal Arch (or blow 🎺 Horn)'
        : 'Chime Musical Crystal Arch',
      position: pos.clone().add(new THREE.Vector3(0, 1.5, 0)),
      radius: 3.6,
      enabled: true,
      onInteract: () => harmonizeArch(idx, false),
    };
    interactables.push(it);
    arches.push({ pos, arch, harmonized: false, noteIndex: idx, interactable: it });
  });

  // Trail Stamp Post outside the Crystal Ice Cave
  const stampPos = new THREE.Vector3(-11.5, terrain.getHeight(-11.5, -3.5), -3.5);
  const stampPost = attachTrailStampPost(
    'stamp_fuessener_joechle',
    'Füssener Jöchle Crystal Stamp',
    -11.5,
    -3.5,
    terrain,
    root,
    interactables,
    ctx,
  );

  // Glacial Crystal Pinecone warmth collectible
  const pineconePos = new THREE.Vector3(16.5, terrain.getHeight(16.5, -6.5), -6.5);
  const pineconeMesh = createWarmthCollectible('pinecone');
  pineconeMesh.position.copy(pineconePos);
  root.add(pineconeMesh);
  const pineconeInteractable: Interactable = {
    id: 'fj_crystal_pinecone',
    label: 'Collect Glacial Crystal Pinecone (+Warmth)',
    position: pineconePos.clone().add(new THREE.Vector3(0, 0.9, 0)),
    radius: 2.6,
    enabled: true,
    onInteract: () => {
      if (ctx.quests.collectWarmth('fj_crystal_pinecone', 'Glacial Crystal Pinecone')) {
        pineconeMesh.visible = false;
        pineconeInteractable.enabled = false;
        ctx.particles.emitSparkles(
          pineconePos.clone().add(new THREE.Vector3(0, 0.9, 0)),
          0x8beeff,
          20,
        );
      }
    },
  };
  interactables.push(pineconeInteractable);

  // Warm Fire Braziers & Cozy Snowman
  const brazierPositions = [
    new THREE.Vector3(-6.0, terrain.getHeight(-6.0, 26.0), 26.0),
    new THREE.Vector3(6.5, terrain.getHeight(6.5, -5.0), -5.0),
    new THREE.Vector3(-8.0, terrain.getHeight(-8.0, -17.5), -17.5),
  ];
  const braziers = brazierPositions.map((pos) => {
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

  const snowman = createCozySnowman();
  const snowY = terrain.getHeight(11.0, 24.5);
  snowman.position.set(11.0, snowY, 24.5);
  snowman.rotation.y = -0.5;
  root.add(snowman);
  collisions.add({
    type: 'cylinder',
    x: 11.0,
    z: 24.5,
    radius: 0.85,
    minY: snowY,
    maxY: snowY + 2.5,
  });

  // Spruce forest ringing the snow-blanketed alpine ridge
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 120; i++) {
    const ang = i * 2.39996;
    const r = 24 + Math.sqrt(i / 120) * 32;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r + 4;
    if (Math.abs(x) < 16 && z > -28 && z < 36) continue;
    const y = terrain.getHeight(x, z);
    trees.push({
      x,
      y,
      z,
      scale: 0.85 + ((i * 19) % 7) * 0.08,
      rot: i * 1.1,
    });
    collisions.add({
      type: 'cylinder',
      x,
      z,
      radius: 0.65,
      minY: y,
      maxY: y + 5,
    });
  }
  root.add(createInstancedSpruceForest(trees));

  root.add(
    createAlpineClutter(
      terrain,
      [
        [-20, 14, 1.3],
        [21, 16, 1.2],
        [-19, -8, 1.25],
        [20, -14, 1.3],
      ],
      [
        [-10, 24],
        [12, 18],
        [-15, 2],
      ],
    ),
  );

  const sparkles = new SnowSparkleField(terrain, 180, 44);
  root.add(sparkles.points);

  // Spawn Kristall-Vroni & Seppl
  const gnomes = spawnZoneGnomes(
    'fuessener_joechle',
    terrain,
    root,
    interactables,
    ctx.bus,
    ctx.quests,
  );

  // Playful Folklore Baddie: Eis-Wichtel (Ice-Sprite) skating the upper ridge!
  const baddie = new ZoneBaddie(
    {
      id: 'fj_ice_sprite',
      kind: 'ice_sprite',
      name: 'Eis-Wichtel',
      home: [10, 14],
      patrolRadius: 7.5,
      aggroRadius: 15.5,
      chaseSpeed: 2.75,
      hitsToScare: 3,
      scareCry: 'Brrr-kling-klang! Too snowy for this Ice-Sprite!',
    },
    terrain,
  );
  root.add(baddie.rig.root, baddie.effectsGroup);
  ctx.snowballs.registerTarget(baddie.asSnowballTarget(ctx.bus, ctx.particles));

  const vistaZones: VistaZone[] = [
    {
      id: 'fj_ridge_vista',
      center: new THREE.Vector3(0, terrain.getHeight(0, 26), 26),
      radius: 9,
      cameraOffset: new THREE.Vector3(0, 7.5, 13.5),
      fov: 62,
    },
    {
      id: 'fj_cave_vista',
      center: new THREE.Vector3(0, terrain.getHeight(0, -14), -14),
      radius: 10,
      cameraOffset: new THREE.Vector3(0, 3.0, 9.8),
      fov: 58,
      maxPitch: 0.26,
    },
  ];

  const refreshState = () => {
    const s = ctx.quests.getState();
    const lit = s.litBeacons.includes('fuessener_joechle');
    shrine.setLit(lit);
    arches.forEach((a) => {
      if (lit) {
        a.harmonized = true;
        a.arch.setLit(true);
        a.interactable.enabled = false;
      } else {
        a.arch.setLit(a.harmonized);
        a.interactable.enabled = !a.harmonized;
      }
    });
    const hasPine = s.collectedWarmthIds.includes('fj_crystal_pinecone');
    pineconeMesh.visible = !hasPine;
    pineconeInteractable.enabled = !hasPine;
    stampPost.refresh();
  };
  refreshState();

  return {
    id: 'fuessener_joechle',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    baddie,
    firePositions: brazierPositions,
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'fuessener_joechle',
        gnomes,
        beaconPos,
        'stamp_fuessener_joechle',
        stampPos,
        ctx.quests,
      ),
    onAlpenhornBlow(origin: THREE.Vector3) {
      for (let i = 0; i < arches.length; i++) {
        if (!arches[i].harmonized && arches[i].pos.distanceTo(origin) < 13.5) {
          harmonizeArch(i, true);
        }
      }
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
      for (let i = 0; i < arches.length; i++) {
        const entry = arches[i];
        const pulse = entry.harmonized ? 1 + Math.sin(time * 3.8 + i) * 0.08 : 1;
        entry.arch.halo.scale.setScalar(3.4 * pulse);
        for (let k = 0; k < entry.arch.icicles.length; k++) {
          entry.arch.icicles[k].rotation.z = entry.harmonized
            ? Math.sin(time * 5.5 + k + i) * 0.08
            : 0;
        }
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
