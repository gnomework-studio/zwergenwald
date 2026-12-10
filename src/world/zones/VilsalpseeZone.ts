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
import {
  animateZoneGnomes,
  attachTrailStampPost,
  buildZoneCompassPoints,
  disposeObjectTree,
  spawnZoneGnomes,
  type ZoneBuildContext,
  type ZoneInstance,
} from '../ZoneBase';
import { AlpineWildlifeSystem, ChimneySmokeSystem } from '../../assets/builders/CozyDetails';
import { createAlpineClutter, SnowSparkleField } from '../../assets/builders/AlpineProps';
import { ZoneBaddie } from '../../gameplay/ZoneBaddie';
import type { Interactable, SurfaceType, VistaZone } from '../../types';

export function buildVilsalpseeZone(ctx: ZoneBuildContext): ZoneInstance {
  const size = 144;
  const root = new THREE.Group();

  // Glacial valley floor (lake at center-north), sweeping southern sled ridge (z > 14),
  // western cozy mountain cave ledge, and eastern climbable scenic overlook ridge!
  const terrain = new HeightmapTerrain(
    size,
    (x, z) => {
      const lakeDist = Math.hypot(x * 0.85, (z + 10) * 0.9);
      if (lakeDist < 16) return 0;

      // Sweeping sled slalom slope from south-east ridge down to glacial shore
      const slalomHill = z > 10 ? Math.min(9.5, (z - 10) * 0.34) : 0;

      // High climbable scenic overlook on the east side (Gretl at 22.5, -12)
      const eastRidge = Math.max(0, 1 - Math.hypot((x - 24) * 0.8, (z + 12) * 0.7) / 14) * 6.8;

      // Western rocky bluff housing Kramperl's cozy glowing cave (-19.5, -17)
      const westBluff = Math.max(0, 1 - Math.hypot((x + 22) * 0.75, (z + 18) * 0.75) / 15) * 3.2;

      const rim = Math.max(0, (Math.hypot(x, z) - 46) / 16);
      return slalomHill + eastRidge + westBluff + rim * rim * 6.5;
    },
    (x, z): SurfaceType => {
      const lakeDist = Math.hypot(x * 0.85, (z + 10) * 0.9);
      if (lakeDist < 15.6) return 'ice';
      if (Math.hypot((x - 24) * 0.8, (z + 12) * 0.7) < 12) return 'rock';
      if (Math.hypot((x + 22) * 0.75, (z + 18) * 0.75) < 12) return 'rock';
      return 'snow';
    },
  );

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: 'vilsalpsee_overlook_vista',
      center: new THREE.Vector3(22.5, 6.5, -12),
      radius: 10,
      cameraOffset: new THREE.Vector3(8, 13.5, 19),
      fov: 56,
    },
  ];

  root.add(terrain.createMesh(88, ctx.snowTrails.texture));
  root.add(createAlpineMountainRing(122));

  // Glacial lake ice sheen
  const glacialIce = new THREE.Mesh(
    new THREE.CircleGeometry(18.5, 28),
    new THREE.MeshStandardMaterial({
      color: 0x7bc2e0,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.5,
    }),
  );
  glacialIce.rotation.x = -Math.PI / 2;
  glacialIce.position.set(0, 0.04, -10);
  root.add(glacialIce);

  // Return Trail Signpost
  const signPos = new THREE.Vector3(-4.5, terrain.getHeight(-4.5, 36), 36);
  const sign = createTrailSignpost('Zwergenwald', 'Back to Tannheimer Tal');
  sign.group.position.copy(signPos);
  root.add(sign.group);
  interactables.push({
    id: 'vilsalpsee:trail_sign',
    label: 'Travel via Trail Signpost',
    position: signPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    priority: 12,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Kramperl's Cozy Glowing Mountain Cave in the West Bluff (-21, -18)
  const caveX = -21;
  const caveZ = -18;
  const caveY = terrain.getHeight(caveX, caveZ);
  const caveGroup = new THREE.Group();
  caveGroup.position.set(caveX, caveY, caveZ);
  caveGroup.rotation.y = 0.85;

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5d6774, flatShading: true, roughness: 0.92 });
  const leftPillar = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
  leftPillar.position.set(-2.2, 2.0, 0);
  const rightPillar = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
  rightPillar.position.set(2.2, 2.0, 0);
  const archTop = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0), rockMat);
  archTop.scale.set(1.4, 0.85, 1);
  archTop.position.set(0, 4.3, -0.4);
  const hearth = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 7, 7),
    new THREE.MeshStandardMaterial({
      color: 0xffd25a,
      emissive: 0xff9224,
      emissiveIntensity: 3.2,
    }),
  );
  hearth.position.set(0, 0.65, -1.6);
  const caveLight = new THREE.PointLight(0xffa942, 6, 15, 1.6);
  caveLight.position.set(0, 2.2, -0.5);
  caveGroup.add(leftPillar, rightPillar, archTop, hearth, caveLight);
  root.add(caveGroup);

  // Frozen Waterfall Columns on North Canyon Wall
  const wfMat = new THREE.MeshStandardMaterial({
    color: 0xb2e8ff,
    roughness: 0.2,
    metalness: 0.15,
    flatShading: true,
  });
  for (const wx of [-4, 0, 3.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 13, 6), wfMat);
    col.position.set(wx, 6.2, -39);
    root.add(col);
  }

  // Climbable limestone steps up to Gretl's high scenic ridge
  const cliffSteps: Array<[number, number, number]> = [
    [13.5, -10, 2.4],
    [16.8, -11, 4.6],
  ];
  for (const [cx, cz, ch] of cliffSteps) {
    const cy = terrain.getHeight(cx, cz);
    const block = new THREE.Mesh(new THREE.BoxGeometry(3.6, ch, 4.4), rockMat);
    block.position.set(cx, cy + ch * 0.35, cz);
    block.castShadow = true;
    root.add(block);
    collisions.add({
      type: 'box',
      minX: cx - 1.8,
      maxX: cx + 1.8,
      minY: cy - 0.5,
      maxY: cy + ch * 0.85,
      minZ: cz - 2.2,
      maxZ: cz + 2.2,
      climbable: true,
      standableTop: true,
    });
  }

  // Vilsalpsee Lake Beacon Shrine
  const beaconShrine = createLanternShrine(true);
  beaconShrine.group.position.set(0, 0.05, -10);
  root.add(beaconShrine.group);

  // Mini-Game 4: Twilight Sled Slalom (6 golden lantern gates winding downhill to the lake!)
  const gateCoords: Array<[number, number]> = [
    [8, 24],
    [2, 18],
    [-4, 12],
    [3, 5],
    [-3, -1],
    [0, -7],
  ];
  let slalomActive = false;
  let nextGateIdx = 0;

  const slalomGates = gateCoords.map(([gx, gz], idx) => {
    const gy = terrain.getHeight(gx, gz);
    const gateGroup = new THREE.Group();
    gateGroup.position.set(gx, gy, gz);

    const postMat = new THREE.MeshStandardMaterial({ color: 0x7a502f, flatShading: true });
    const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 6), postMat);
    leftPost.position.set(-2.6, 1.6, 0);
    const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 6), postMat);
    rightPost.position.set(2.6, 1.6, 0);

    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xffd564,
      emissive: 0xffa624,
      emissiveIntensity: 0.4,
    });
    const orbL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 7), orbMat);
    orbL.position.set(-2.6, 3.3, 0);
    const orbR = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 7), orbMat);
    orbR.position.set(2.6, 3.3, 0);

    gateGroup.add(leftPost, rightPost, orbL, orbR);
    root.add(gateGroup);
    return {
      index: idx,
      pos: new THREE.Vector3(gx, gy + 1, gz),
      orbMat,
      passed: false,
    };
  });

  const startSledSlalom = () => {
    slalomActive = true;
    nextGateIdx = 0;
    for (const g of slalomGates) {
      g.passed = false;
      g.orbMat.emissiveIntensity = g.index === 0 ? 3.5 : 0.4;
      g.orbMat.color.setHex(g.index === 0 ? 0xffe97d : 0xffaa44);
    }
    ctx.bus.emit('minigameBanner', {
      text: 'Twilight Sled Slalom: Glide through Gate 1/6 down to Vilsalpsee!',
    });
    ctx.bus.emit('toast', {
      message: 'Hop on your wooden sled [Shift/F] and glide through all 6 glowing gates!',
    });
  };

  // Warmth Collectibles in Vilsalpsee (2 total)
  const collectibles: Array<{ id: string; mesh: THREE.Group; interactable: Interactable }> = [];
  const addCollectible = (id: string, kind: 'pinecone' | 'cocoa', label: string, x: number, z: number) => {
    const y = terrain.getHeight(x, z);
    const mesh = createWarmthCollectible(kind);
    mesh.position.set(x, y, z);
    root.add(mesh);
    const item: Interactable = {
      id: `warmth:${id}`,
      label: `Collect ${label}`,
      position: new THREE.Vector3(x, y + 0.7, z),
      radius: 2.3,
      enabled: !ctx.quests.getState().collectedWarmthIds.includes(id),
      priority: 11,
      onInteract: () => {
        if (ctx.quests.collectWarmth(id, label)) {
          ctx.particles.emitSparkles(mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xffe47a, 18);
          refreshState();
        }
      },
    };
    interactables.push(item);
    collectibles.push({ id, mesh, interactable: item });
  };

  addCollectible('vs_waterfall_pinecone', 'pinecone', 'Glacial Waterfall Pinecone', 0, -32);
  addCollectible('vs_cave_pinecone', 'pinecone', 'Kramperl’s Cave Pinecone', -16, -12);

  // Alpine Spruces along canyon walls
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 110; i++) {
    const angle = (i / 110) * Math.PI * 2;
    const r = 30 + (i % 5) * 6;
    const x = Math.cos(angle) * r;
    const z = -6 + Math.sin(angle) * r;
    if (Math.abs(x) < 12 && z > -2 && z < 36) continue; // Keep slalom track clear!
    if (Math.hypot(x - caveX, z - caveZ) < 9) continue;
    if (Math.hypot(x - 22.5, z + 12) < 7) continue;
    trees.push({
      x,
      y: terrain.getHeight(x, z),
      z,
      scale: 0.9 + ((i * 29) % 10) * 0.06,
      rot: i * 1.3,
    });
    collisions.add({
      type: 'cylinder',
      x,
      z,
      radius: 0.65,
      minY: terrain.getHeight(x, z),
      maxY: terrain.getHeight(x, z) + 5,
    });
  }
  root.add(createInstancedSpruceForest(trees));

  const gnomes = spawnZoneGnomes('vilsalpsee', terrain, root, interactables, ctx.bus, ctx.quests);

  // Zone 4 Folklore Baddie: Eis-Riese (Glacial Yeti) stalking the Vilsalpsee shore!
  const baddie = new ZoneBaddie(
    {
      id: 'vs_eis_riese',
      kind: 'berggeist',
      name: 'Eis-Riese',
      home: [11, -18],
      patrolRadius: 6.5,
      aggroRadius: 25,
      chaseSpeed: 2.75,
      hitsToScare: 3,
      scareCry: 'Oooooh! Snowballs are freezing!',
    },
    terrain,
  );
  root.add(baddie.rig.root, baddie.effectsGroup);
  ctx.snowballs.registerTarget(baddie.asSnowballTarget(ctx.bus, ctx.particles));

  // Cozy curling hearth smoke rising from Kramperl's cave + snow hares + Waterfall Trail-Stamp Post!
  const smoke = new ChimneySmokeSystem([new THREE.Vector3(caveX, caveY + 4.8, caveZ)]);
  root.add(smoke.group);

  const wildlife = new AlpineWildlifeSystem(terrain, [
    { kind: 'hare', x: -12, z: -4 },
    { kind: 'hare', x: 16, z: 8 },
  ]);
  root.add(wildlife.group);

  const stampPost = attachTrailStampPost(
    'stamp_vilsalpsee',
    'Vilsalpsee Waterfall Stamp',
    -6.5,
    -28,
    terrain,
    root,
    interactables,
    ctx,
  );

  const sparkles = new SnowSparkleField(terrain, 220, 48);
  root.add(
    sparkles.points,
    createAlpineClutter(
      terrain,
      [
        [-14, 16, 1.5],
        [16, 14, 1.4],
        [-10, -24, 1.6],
        [13, -24, 1.4],
      ],
      [
        [-9, 26],
        [14, 24],
        [-15, 2],
        [17, -4],
      ],
    ),
  );

  const refreshState = () => {
    const s = ctx.quests.getState();
    const isLit = s.litBeacons.includes('vilsalpsee');
    beaconShrine.setLit(isLit);
    stampPost.refresh();
    for (const c of collectibles) {
      const owned = s.collectedWarmthIds.includes(c.id);
      c.mesh.visible = !owned;
      c.interactable.enabled = !owned;
    }
  };
  refreshState();

  return {
    id: 'vilsalpsee',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    baddie,
    firePositions: [new THREE.Vector3(caveX, caveY, caveZ)],
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'vilsalpsee',
        gnomes,
        new THREE.Vector3(0, 0.2, -10),
        'stamp_vilsalpsee',
        new THREE.Vector3(-6.5, terrain.getHeight(-6.5, -28), -28),
        ctx.quests,
      ),
    startMiniGame: (id) => {
      if (id === 'sled_slalom') startSledSlalom();
    },
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      smoke.update(dt, time);
      wildlife.update(dt, time, player.position, terrain);
      sparkles.update(time);
      stampPost.orb.rotation.y = time * 1.8;
      for (const c of collectibles) {
        if (c.mesh.visible) c.mesh.rotation.y = time * 1.8;
      }

      // Check slalom gate progression (auto-activates if player passes Gate 1!)
      if (!slalomActive && !ctx.quests.getState().litBeacons.includes('vilsalpsee')) {
        if (player.position.distanceTo(slalomGates[0].pos) < 3.4) {
          startSledSlalom();
        }
      }

      if (slalomActive && nextGateIdx < slalomGates.length) {
        const g = slalomGates[nextGateIdx];
        const dx = Math.abs(player.position.x - g.pos.x);
        const dz = Math.abs(player.position.z - g.pos.z);
        if (dx < 3.2 && dz < 2.2) {
          g.passed = true;
          g.orbMat.color.setHex(0x7effb2);
          g.orbMat.emissiveIntensity = 3.0;
          ctx.bus.emit('sfx', { name: 'bellNote', note: nextGateIdx % 4 });
          ctx.particles.emitSparkles(g.pos, 0xffe47a, 14);
          nextGateIdx++;

          if (nextGateIdx >= slalomGates.length) {
            slalomActive = false;
            ctx.bus.emit('minigameBanner', { text: null });
            ctx.quests.completeMiniGame('sled_slalom');
            ctx.quests.lightBeacon('vilsalpsee');
            ctx.particles.emitSparkles(new THREE.Vector3(0, 2.2, -10), 0xffe47a, 30);
            refreshState();
          } else {
            const nxt = slalomGates[nextGateIdx];
            nxt.orbMat.emissiveIntensity = 3.6;
            nxt.orbMat.color.setHex(0xffe97d);
            ctx.bus.emit('minigameBanner', {
              text: `Twilight Sled Slalom: Gate ${nextGateIdx}/${slalomGates.length} passed!`,
            });
          }
        }
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
