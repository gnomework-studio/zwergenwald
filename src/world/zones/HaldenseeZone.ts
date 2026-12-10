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
import { AlpineWildlifeSystem, createWoodenSledRamp } from '../../assets/builders/CozyDetails';
import {
  createAlpineClutter,
  createWoodenFenceRun,
  SnowSparkleField,
} from '../../assets/builders/AlpineProps';
import { ZoneBaddie } from '../../gameplay/ZoneBaddie';
import type { Interactable, SurfaceType, VistaZone } from '../../types';

export function buildHaldenseeZone(ctx: ZoneBuildContext): ZoneInstance {
  const size = 140;
  const root = new THREE.Group();

  // Southern sledding hill (z > 16) sweeping smoothly onto the flat frozen Haldensee lake (center 0, -4)
  const terrain = new HeightmapTerrain(
    size,
    (x, z) => {
      const lakeDist = Math.hypot(x * 0.72, (z + 5) * 0.92);
      if (lakeDist < 20) return 0; // Flat frozen lake surface!
      // Sweeping sled slope on the south side
      const sledHill = z > 15 ? Math.min(8.5, (z - 15) * 0.36) : 0;
      const bank = Math.max(0, (lakeDist - 20) / 14);
      const hills = Math.pow(bank, 1.45) * 4.5;
      const gentle = Math.sin(x * 0.08) * Math.cos(z * 0.09) * 0.8 * Math.min(1, bank);
      return sledHill + hills + gentle;
    },
    (x, z): SurfaceType => {
      const lakeDist = Math.hypot(x * 0.72, (z + 5) * 0.92);
      if (lakeDist < 19.6) return 'ice';
      if (Math.abs(x) < 4.5 && z >= 14 && z <= 38) return 'path';
      return 'snow';
    },
  );

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: 'haldensee_lake_vista',
      center: new THREE.Vector3(0, 0, -5),
      radius: 20,
      cameraOffset: new THREE.Vector3(0, 14.5, 19.5),
      fov: 52,
    },
  ];

  root.add(terrain.createMesh(86, ctx.snowTrails.texture));
  root.add(createAlpineMountainRing(132));

  // Reflective crystalline ice overlay sheen on Haldensee
  const iceOverlay = new THREE.Mesh(
    new THREE.CircleGeometry(24, 32),
    new THREE.MeshStandardMaterial({
      color: 0x9cdcf5,
      roughness: 0.14,
      metalness: 0.28,
      transparent: true,
      opacity: 0.45,
    }),
  );
  iceOverlay.rotation.x = -Math.PI / 2;
  iceOverlay.scale.set(1.22, 0.92, 1);
  iceOverlay.position.set(0, 0.04, -5);
  root.add(iceOverlay);

  // Return Trail Signpost at top of sled slope
  const signPos = new THREE.Vector3(4.5, terrain.getHeight(4.5, 34), 34);
  const sign = createTrailSignpost('Zwergenwald', 'Back to Tannheimer Tal Map');
  sign.group.position.copy(signPos);
  root.add(sign.group);
  interactables.push({
    id: 'haldensee:trail_sign',
    label: 'Travel via Trail Signpost',
    position: signPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    priority: 12,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Wooden Boathouse & Pier on eastern shoreline (near Resi)
  const boatX = 25;
  const boatZ = 8;
  const boatY = terrain.getHeight(boatX, boatZ);
  const boathouse = new THREE.Group();
  boathouse.position.set(boatX, boatY, boatZ);
  const bhWalls = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 3.2, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x7c5434, flatShading: true }),
  );
  bhWalls.position.y = 1.6;
  bhWalls.castShadow = true;
  const bhRoof = new THREE.Mesh(
    new THREE.ConeGeometry(4.8, 2.5, 4),
    new THREE.MeshStandardMaterial({ color: 0xf4f8fc, flatShading: true }),
  );
  bhRoof.rotation.y = Math.PI / 4;
  bhRoof.position.y = 4.3;
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.3, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x694528, flatShading: true }),
  );
  pier.position.set(-5.0, 0.45, 0);
  boathouse.add(bhWalls, bhRoof, pier);
  root.add(boathouse);
  collisions.add({
    type: 'box',
    minX: boatX - 2.6,
    maxX: boatX + 2.6,
    minY: boatY,
    maxY: boatY + 3.4,
    minZ: boatZ - 3.1,
    maxZ: boatZ + 3.1,
    climbable: true,
  });

  // Haldensee Center Island Beacon Shrine
  const beaconShrine = createLanternShrine(true);
  beaconShrine.group.position.set(0, 0.05, -5);
  root.add(beaconShrine.group);

  // Mini-Game 2: Frozen Lake Ice-Slide Lantern Puzzle (4 glowing frosted ice lanterns around the lake!)
  const iceLanternCoords: Array<[number, number]> = [
    [-11, 2],
    [11, 2],
    [10, -14],
    [-11, -13],
  ];
  const iceLanterns = iceLanternCoords.map(([lx, lz]) => {
    const shrine = createLanternShrine(false);
    shrine.group.position.set(lx, 0.05, lz);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.1, 20),
      new THREE.MeshBasicMaterial({
        color: 0x7ce6ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lx, 0.08, lz);
    root.add(shrine.group, ring);
    return {
      pos: new THREE.Vector3(lx, 0.2, lz),
      shrine,
      ring,
      lit: ctx.quests.getState().litBeacons.includes('haldensee'),
    };
  });

  // Snow bumper posts on the ice for playful sled ricochets
  const bumpers: Array<[number, number]> = [
    [-5, -5],
    [5, -9],
    [0, 5],
  ];
  for (const [bx, bz] of bumpers) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 1.3, 7),
      new THREE.MeshStandardMaterial({ color: 0xd9383a, flatShading: true }),
    );
    post.position.set(bx, 0.65, bz);
    post.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 7, 6),
      new THREE.MeshStandardMaterial({ color: 0xf4f8fc, flatShading: true }),
    );
    cap.position.set(bx, 1.35, bz);
    root.add(post, cap);
    collisions.add({ type: 'cylinder', x: bx, z: bz, radius: 0.85, minY: 0, maxY: 1.8 });
  }

  // Warmth Collectibles in Haldensee (2 total)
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

  addCollectible('hs_north_pinecone', 'pinecone', 'Frozen Shore Pinecone', 0, -29);
  addCollectible('hs_hill_cocoa', 'cocoa', 'Sledder’s Kinderpunsch', -18, 25);

  // Spruce forest ringing the frozen lake shore
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 120; i++) {
    const angle = (i / 120) * Math.PI * 2 + (i % 3) * 0.08;
    const r = 32 + (i % 5) * 6.5;
    const x = Math.cos(angle) * r;
    const z = -4 + Math.sin(angle) * r;
    if (Math.abs(x) < 9 && z > 12) continue; // Keep sled hill open!
    if (Math.hypot(x - boatX, z - boatZ) < 8) continue;
    if (Math.hypot(x + 21, z + 7) < 6) continue;
    trees.push({
      x,
      y: terrain.getHeight(x, z),
      z,
      scale: 0.9 + ((i * 23) % 10) * 0.05,
      rot: i * 0.9,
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

  const gnomes = spawnZoneGnomes('haldensee', terrain, root, interactables, ctx.bus, ctx.quests);

  // Zone 2 Folklore Baddie: Frost-Percht gliding across frozen Haldensee!
  const baddie = new ZoneBaddie(
    {
      id: 'hs_frost_percht',
      kind: 'frost_percht',
      name: 'Frost-Percht',
      home: [14, -18],
      patrolRadius: 7,
      aggroRadius: 26,
      chaseSpeed: 2.95,
      hitsToScare: 3,
      scareCry: 'Brrr! Back to the glacier!',
    },
    terrain,
  );
  root.add(baddie.rig.root, baddie.effectsGroup);
  ctx.snowballs.registerTarget(baddie.asSnowballTarget(ctx.bus, ctx.particles));

  // Wooden sled jump ramp partway down Haldensee's sweeping sled hill!
  const rampPos = new THREE.Vector3(0, terrain.getHeight(0, 22), 22);
  const sledRamp = createWoodenSledRamp();
  sledRamp.position.copy(rampPos);
  root.add(sledRamp);
  let rampCooldown = 0;

  const wildlife = new AlpineWildlifeSystem(terrain, [
    { kind: 'hare', x: -16, z: 18 },
    { kind: 'robin', x: 20, z: 14 },
  ]);
  root.add(wildlife.group);

  const stampPost = attachTrailStampPost(
    'stamp_haldensee',
    'Haldensee Ice-Crystal Stamp',
    -7,
    -26,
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
        [-14, 28, 1.3],
        [15, 27, 1.2],
        [-24, -14, 1.4],
        [24, -16, 1.25],
      ],
      [
        [-9, 30],
        [9, 30],
        [-20, 6],
        [18, -22],
      ],
    ),
    createWoodenFenceRun(terrain, [
      [-8, 36],
      [-7, 26],
      [-6.5, 18],
    ]),
  );

  const startIceSlide = () => {
    ctx.bus.emit('minigameBanner', {
      text: 'Haldensee Ice-Slide: Glide across the ice to light all 4 lake lanterns!',
    });
    ctx.bus.emit('toast', {
      message: 'Slide onto the frozen lake and touch all 4 glowing lantern rings!',
    });
  };

  const refreshState = () => {
    const s = ctx.quests.getState();
    const isLit = s.litBeacons.includes('haldensee');
    beaconShrine.setLit(isLit);
    stampPost.refresh();
    for (const l of iceLanterns) {
      if (isLit) l.lit = true;
      l.shrine.setLit(l.lit);
      l.shrine.setFrost(l.lit ? 0 : 0.85);
      (l.ring.material as THREE.MeshBasicMaterial).color.setHex(l.lit ? 0xffd564 : 0x7ce6ff);
    }
    for (const c of collectibles) {
      const owned = s.collectedWarmthIds.includes(c.id);
      c.mesh.visible = !owned;
      c.interactable.enabled = !owned;
    }
  };
  refreshState();

  return {
    id: 'haldensee',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    baddie,
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'haldensee',
        gnomes,
        new THREE.Vector3(0, 0.2, -5),
        'stamp_haldensee',
        new THREE.Vector3(-7, terrain.getHeight(-7, -26), -26),
        ctx.quests,
      ),
    startMiniGame: (id) => {
      if (id === 'ice_slide') startIceSlide();
    },
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      wildlife.update(dt, time, player.position, terrain);
      sparkles.update(time);
      stampPost.orb.rotation.y = time * 1.8;
      if (rampCooldown > 0) rampCooldown -= dt;

      // Wooden sled ramp launch onto frozen Haldensee!
      if (
        rampCooldown <= 0 &&
        player.position.distanceTo(rampPos) < 2.6 &&
        Math.hypot(player.velocity.x, player.velocity.z) > 3.2
      ) {
        player.velocity.y = 9.5;
        player.grounded = false;
        rampCooldown = 1.0;
        ctx.bus.emit('sfx', { name: 'jump' });
        ctx.particles.emitSparkles(player.position.clone(), 0xe8f7ff, 14);
      }

      for (const c of collectibles) {
        if (c.mesh.visible) c.mesh.rotation.y = time * 1.8;
      }

      // Auto-light frosted ice lanterns whenever Seppi glides/walks near them!
      if (!ctx.quests.getState().litBeacons.includes('haldensee')) {
        let litCount = 0;
        for (const l of iceLanterns) {
          if (!l.lit && player.position.distanceTo(l.pos) < 2.8) {
            l.lit = true;
            l.shrine.setLit(true);
            l.shrine.setFrost(0);
            (l.ring.material as THREE.MeshBasicMaterial).color.setHex(0xffd564);
            ctx.bus.emit('sfx', { name: 'lanternIgnite' });
            ctx.particles.emitSparkles(l.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffd564, 16);
          }
          if (l.lit) litCount++;
        }

        if (litCount > 0 && litCount < iceLanterns.length) {
          ctx.bus.emit('minigameBanner', {
            text: `Haldensee Ice-Slide: ${litCount}/4 frozen lake lanterns lit!`,
          });
        } else if (litCount >= iceLanterns.length) {
          ctx.bus.emit('minigameBanner', { text: null });
          ctx.quests.completeMiniGame('ice_slide');
          ctx.quests.lightBeacon('haldensee');
          ctx.particles.emitSparkles(new THREE.Vector3(0, 2.2, -5), 0xffe47a, 30);
          refreshState();
        }
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
