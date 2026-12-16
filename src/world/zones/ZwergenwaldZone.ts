import * as THREE from 'three';
import { HeightmapTerrain } from '../HeightmapTerrain';
import { CollisionWorld } from '../CollisionWorld';
import {
  createAlpineMountainRing,
  createGnomeBurrow,
  createGreatValleyTree,
  createInstancedSpruceForest,
  createLanternShrine,
  createTrailSignpost,
  createWarmthCollectible,
  createWelcomeSignTree,
} from '../../assets/builders/WorldMeshes';
import { createGnomeRig, type GnomeRig } from '../../assets/builders/GnomeMesh';
import {
  AlpineWildlifeSystem,
  ChimneySmokeSystem,
  createFestiveGarland,
} from '../../assets/builders/CozyDetails';
import {
  createAlpineClutter,
  createCozySnowman,
  createFireBrazier,
  createWoodenFenceRun,
  SnowSparkleField,
} from '../../assets/builders/AlpineProps';
import { ZoneBaddie } from '../../gameplay/ZoneBaddie';
import { CottageCompanions } from '../../gameplay/CottageCompanions';
import { ClearingDecorations, createDecorShopBoard } from '../../assets/builders/ClearingDecorations';
import { GNOMES } from '../../data/gnomes';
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

export function buildZwergenwaldZone(ctx: ZoneBuildContext): ZoneInstance {
  const size = 132;
  const root = new THREE.Group();

  // Gentle forest clearing + elevated western mossy ridge + outer forest bowl
  const terrain = new HeightmapTerrain(
    size,
    (x, z) => {
      const distCenter = Math.hypot(x, z + 6);
      // Flat central clearing around Great Valley Tree (0, -6)
      const clearing = Math.max(0, Math.min(1, (distCenter - 13) / 14));
      // Elevated cozy ridge on the west side (-24, -8) for climbing/gliding!
      const ridgeDist = Math.hypot((x + 25) * 0.9, (z + 8) * 0.7);
      const ridge = Math.max(0, 1 - ridgeDist / 16) * 5.2;
      // Gentle rolling alpine forest floor
      const rolls = (Math.sin(x * 0.08) * Math.cos(z * 0.08) + 0.5) * 1.4 * clearing;
      // Rim hills around perimeter
      const edge = Math.max(0, (Math.hypot(x, z) - 46) / 18);
      return rolls + ridge + edge * edge * 5.5;
    },
    (x, z): SurfaceType => {
      // Winding snow-packed footpath from welcome sign (0, 18) -> Great Tree (0, -6) -> Crossroads (9, 10)
      if (Math.abs(x) < 2.4 && z > -6 && z < 22) return 'path';
      if (Math.abs(z - 10) < 2.2 && x > 0 && x < 14) return 'path';
      const ridgeDist = Math.hypot((x + 25) * 0.9, (z + 8) * 0.7);
      if (ridgeDist > 8 && ridgeDist < 15.5) return 'rock';
      return 'snow';
    },
  );

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: 'zwergenwald_tree_vista',
      center: new THREE.Vector3(0, 0, -6),
      radius: 12,
      cameraOffset: new THREE.Vector3(0, 12.5, 17.5),
      fov: 50,
    },
  ];

  // Terrain & Alpine mountains
  root.add(terrain.createMesh(84, ctx.snowTrails.texture));
  root.add(createAlpineMountainRing(126));

  // Hero Welcome Spruce Tree with the authentic "Nesselwängler Zwergenwald" sign framed cleanly beside the entrance trail!
  const welcomeSignFront = createWelcomeSignTree(ctx.registry);
  const wfY = terrain.getHeight(-4.8, 9.5);
  welcomeSignFront.position.set(-4.8, wfY, 9.5);
  welcomeSignFront.rotation.y = 0.26;
  root.add(welcomeSignFront);
  collisions.add({ type: 'cylinder', x: -4.8, z: 9.5, radius: 0.9, minY: wfY, maxY: wfY + 8 });

  // Great Valley Tree centerpiece at (0, -6)
  const greatTree = createGreatValleyTree();
  const gtY = terrain.getHeight(0, -6);
  greatTree.group.position.set(0, gtY, -6);
  root.add(greatTree.group);
  collisions.add({ type: 'cylinder', x: 0, z: -6, radius: 1.1, minY: gtY, maxY: gtY + 12 });

  // Cozy Gnome Tree-Stump Burrows around the clearing
  const burrowCoords: Array<[number, number, number]> = [
    [-11, 2, 0.9],
    [12, -10, -1.1],
    [-8, -17, 0.3],
  ];
  for (const [bx, bz, rot] of burrowCoords) {
    const by = terrain.getHeight(bx, bz);
    const burrow = createGnomeBurrow();
    burrow.position.set(bx, by, bz);
    burrow.rotation.y = rot;
    root.add(burrow);
    collisions.add({
      type: 'cylinder',
      x: bx,
      z: bz,
      radius: 1.75,
      minY: by,
      maxY: by + 1.9,
      climbable: true,
    });
  }

  // Climbable mossy rock step leading up to the western ridge pinecone
  const stepY = terrain.getHeight(-16, -8);
  const rockStep = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.4, 5.0),
    new THREE.MeshStandardMaterial({ color: 0x6f7c88, flatShading: true, roughness: 0.9 }),
  );
  rockStep.position.set(-16, stepY + 1.0, -8);
  rockStep.castShadow = true;
  root.add(rockStep);
  collisions.add({
    type: 'box',
    minX: -18.1,
    maxX: -13.9,
    minY: stepY - 0.5,
    maxY: stepY + 2.2,
    minZ: -10.5,
    maxZ: -5.5,
    climbable: true,
    standableTop: true,
  });

  // Carved Wooden Crossroads Trail Signpost (starts frosted until thawed by Seppi's Lantern!)
  const signPos = new THREE.Vector3(10.5, terrain.getHeight(10.5, 10), 10);
  const trailSign = createTrailSignpost('Tannheimer Tal', 'Haldensee • Tannheim • Vilsalpsee');
  trailSign.group.position.copy(signPos);
  trailSign.group.rotation.y = -0.35;
  root.add(trailSign.group);
  collisions.add({
    type: 'cylinder',
    x: signPos.x,
    z: signPos.z,
    radius: 0.55,
    minY: signPos.y,
    maxY: signPos.y + 3.2,
  });

  // Zwergenwald Zone Beacon right beside the crossroads
  const beaconShrine = createLanternShrine(true);
  const bPos = new THREE.Vector3(6.5, terrain.getHeight(6.5, 6.5), 6.5);
  beaconShrine.group.position.copy(bPos);
  root.add(beaconShrine.group);

  let frostProgress = ctx.quests.getState().trailSignThawed ? 0 : 1;

  const trailSignInteractable: Interactable = {
    id: 'zwergenwald:trail_sign',
    label: ctx.quests.getState().trailSignThawed
      ? 'Travel via Trail Signpost'
      : 'Thaw Frozen Trail Sign (Hold Lit Lantern)',
    position: signPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    priority: 12,
    onInteract: () => {
      if (ctx.quests.getState().trailSignThawed) {
        ctx.bus.emit('openTrailSign', undefined);
      } else if (!ctx.quests.getState().unlockedItems.lantern) {
        ctx.bus.emit('toast', {
          message: 'The wooden trail sign is frozen! Ask Opa Wastl by the Great Tree for a warm lantern.',
        });
      } else {
        // Thaw immediately on interact with lantern unlocked, or smoothly via proximity!
        frostProgress = 0;
        ctx.quests.thawTrailSign();
        ctx.particles.emitSparkles(signPos.clone().add(new THREE.Vector3(0, 2, 0)), 0xffd564, 24);
        refreshState();
      }
    },
    onLanternProximity: (dt: number) => {
      if (frostProgress > 0 && !ctx.quests.getState().trailSignThawed) {
        frostProgress = Math.max(0, frostProgress - dt * 0.65);
        trailSign.frostShell.scale.setScalar(Math.max(0.05, frostProgress));
        if (frostProgress <= 0) {
          ctx.quests.thawTrailSign();
          ctx.particles.emitSparkles(signPos.clone().add(new THREE.Vector3(0, 2, 0)), 0xffd564, 24);
          refreshState();
        }
      }
    },
  };
  interactables.push(trailSignInteractable);

  // Collectible Warmth items in Zwergenwald (2 total: West Ridge Pinecone + Forest Nook Cocoa)
  const collectibles: Array<{
    id: string;
    label: string;
    mesh: THREE.Group;
    interactable: Interactable;
  }> = [];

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
    collectibles.push({ id, label, mesh, interactable: item });
  };

  addCollectible('zw_ridge_pinecone', 'pinecone', 'Enchanted Pinecone', -25, -8);
  addCollectible('zw_nook_cocoa', 'cocoa', 'Spiced Kinderpunsch Mug', 22, -16);

  // Instanced Dense Alpine Spruce Forest (avoiding clearings & footpaths)
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 160; i++) {
    const angle = i * 2.39996; // Golden angle distribution
    const r = 14 + Math.sqrt(i / 160) * 44;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    // Keep clear of central tree clearing, spawn, footpaths, and mini-game clearing
    if (Math.hypot(x, z + 6) < 13.5) continue;
    if (Math.abs(x) < 4.5 && z > -8 && z < 24) continue;
    if (Math.hypot(x - 10, z - 10) < 7) continue;
    if (Math.hypot(x - 17, z - 2) < 9.5) continue; // Liesl's Snowball Toss clearing
    if (Math.hypot(x + 25, z + 8) < 5) continue;
    trees.push({
      x,
      y: terrain.getHeight(x, z),
      z,
      scale: 0.85 + ((i * 37) % 10) * 0.06,
      rot: i * 1.1,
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

  // Spawn the 3 Zwergenwald Gnomes
  const gnomes = spawnZoneGnomes('zwergenwald', terrain, root, interactables, ctx.bus, ctx.quests);

  // Finale gathering gnomes (all other 9 gnomes appear around the Great Tree once Finale is active!)
  const finaleGnomes: GnomeRig[] = [];
  const otherGnomes = GNOMES.filter((g) => g.zone !== 'zwergenwald');
  otherGnomes.forEach((def, idx) => {
    const angle = (idx / otherGnomes.length) * Math.PI * 2 + 0.35;
    const gx = Math.cos(angle) * 6.8;
    const gz = -6 + Math.sin(angle) * 6.8;
    const rig = createGnomeRig({
      hatColor: def.hatColor,
      coatColor: def.coatColor,
      beardColor: def.beardColor,
      isKrampus: def.isKrampus,
      withSled: false,
      withLantern: true,
    });
    rig.root.position.set(gx, terrain.getHeight(gx, gz), gz);
    rig.root.rotation.y = Math.atan2(-gx, -6 - gz);
    rig.setLanternVisible(true, true);
    rig.root.visible = ctx.quests.getState().finaleCompleted;
    root.add(rig.root);
    finaleGnomes.push(rig);
  });

  // Mini-Game 1: Snowball Pinecone Toss (3 hanging golden pine-bells in Liesl's clearing!)
  let snowballActive = false;
  const bellTargets: Array<{ mesh: THREE.Mesh; pos: THREE.Vector3; hit: boolean }> = [];
  const targetCoords: Array<[number, number, number]> = [
    [18.5, 3.3, -2.5],
    [22.5, 3.8, 2.0],
    [19.5, 3.1, 7.0],
  ];
  for (const [tx, ty, tz] of targetCoords) {
    const baseY = terrain.getHeight(tx, tz);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, ty + 0.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x6b472b, flatShading: true }),
    );
    pole.position.set(tx, baseY + (ty + 0.8) * 0.5, tz);
    root.add(pole);

    const bell = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.85, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf4cd58,
        emissive: 0xffa824,
        emissiveIntensity: 0.4,
        flatShading: true,
      }),
    );
    bell.position.set(tx, baseY + ty, tz);
    root.add(bell);
    bellTargets.push({ mesh: bell, pos: bell.position.clone(), hit: false });
  }

  // Register Liesl's 3 pine-bells with the shared aimable SnowballSystem
  bellTargets.forEach((target, idx) => {
    ctx.snowballs.registerTarget({
      id: `zw_bell:${idx}`,
      getPosition: () => target.pos,
      radius: 1.05,
      active: () => true,
      onHit: () => {
        ctx.bus.emit('sfx', { name: 'snowballHit', pitch: 1 + idx * 0.15 });
        ctx.particles.emitSparkles(target.pos, 0xffe47a, 14);
        if (!target.hit) {
          target.hit = true;
          (target.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 3.2;
          target.mesh.scale.setScalar(1.22);
          const count = bellTargets.filter((t) => t.hit).length;
          if (snowballActive) {
            if (count >= bellTargets.length) {
              snowballActive = false;
              ctx.bus.emit('minigameBanner', { text: null });
              ctx.quests.completeMiniGame('snowball_toss');
              ctx.quests.collectWarmth('zw_snowball_pinecone', 'Liesl’s Enchanted Pinecone');
              ctx.bus.emit('toast', {
                message: 'Ding-dong! All 3 pine-bells rung! Liesl cheers!',
              });
            } else {
              ctx.bus.emit('minigameBanner', {
                text: `Snowball Toss: ${count}/3 pine-bells rung! Hold [F] to aim or press [T]`,
              });
            }
          }
        }
      },
    });
  });

  // Zone 1 Folklore Baddie: Wild Krampus prowling the snowy northern spruce edge!
  const baddie = new ZoneBaddie(
    {
      id: 'zw_krampus',
      kind: 'krampus',
      name: 'Wild Krampus',
      home: [-14, -15],
      patrolRadius: 6,
      aggroRadius: 24,
      chaseSpeed: 2.8,
      hitsToScare: 3,
      scareCry: 'Huiuiui! Too chilly!',
    },
    terrain,
  );
  root.add(baddie.rig.root, baddie.effectsGroup);
  ctx.snowballs.registerTarget(baddie.asSnowballTarget(ctx.bus, ctx.particles));

  // Living storybook details: burrow chimney smoke, festive garlands, snow hares/robins & Wanderpass stamp post!
  const smoke = new ChimneySmokeSystem(
    burrowCoords.map(([bx, bz]) => new THREE.Vector3(bx, terrain.getHeight(bx, bz) + 2.0, bz)),
  );
  root.add(smoke.group);

  root.add(
    createFestiveGarland(
      new THREE.Vector3(-4.8, wfY + 3.1, 9.5),
      new THREE.Vector3(6.5, bPos.y + 2.5, 6.5),
      1.0,
    ),
  );

  const wildlife = new AlpineWildlifeSystem(terrain, [
    { kind: 'hare', x: -9, z: 12 },
    { kind: 'hare', x: 14, z: -6 },
    { kind: 'robin', x: -3.5, z: 7.5 },
  ]);
  root.add(wildlife.group);

  const stampPost = attachTrailStampPost(
    'stamp_zwergenwald',
    'Zwergenwald Pine Stamp',
    -20.5,
    -5.5,
    terrain,
    root,
    interactables,
    ctx,
  );

  // Enterable Door for Opa Wastl's Cozy Tree-Stump Cottage (burrow at -11, 2)!
  interactables.push({
    id: 'zwergenwald:enter_cottage',
    label: 'Enter Opa Wastl’s Tree-Stump Cottage',
    position: new THREE.Vector3(-9.3, terrain.getHeight(-9.3, 3.2) + 0.9, 3.2),
    radius: 2.7,
    enabled: true,
    priority: 11,
    onInteract: () => {
      ctx.bus.emit('enterInterior', {
        id: 'opa_cottage',
        returnZone: 'zwergenwald',
        returnPos: [-8.5, 4.2],
      });
    },
  });

  // v3.0 Handcrafted Alpine Set-Dressing: snow-sparkle, snowman, wooden trail fence, boulders/shrubs & flickering brazier!
  const sparkles = new SnowSparkleField(terrain, 200, 44);
  root.add(sparkles.points);
  root.add(
    createAlpineClutter(
      terrain,
      [
        [-8, 12, 1.1],
        [15, 13, 1.3],
        [-18, 6, 1.25],
        [14, -14, 1.15],
        [-13, -12, 1.0],
      ],
      [
        [-6, 15],
        [7, 15],
        [13, 6],
        [-14, -2],
        [8, -14],
        [-4, -18],
      ],
    ),
    createWoodenFenceRun(terrain, [
      [-6.5, 17],
      [-6.5, 12],
      [-8.5, 8],
    ]),
  );

  const snowman = createCozySnowman();
  snowman.position.set(5.2, terrain.getHeight(5.2, 14.5), 14.5);
  snowman.rotation.y = -0.4;
  root.add(snowman);

  const brazierPos = new THREE.Vector3(-4.2, terrain.getHeight(-4.2, 1.5), 1.5);
  const brazier = createFireBrazier(brazierPos, true);
  root.add(brazier.group);

  // Resting Waldfreunde lounging peacefully around Opa Wastl's Tree-Stump Cottage
  const cottageCompanions = new CottageCompanions(terrain, ctx.quests, interactables);
  root.add(cottageCompanions.group);

  // Customizable animated Christmas Clearing Decorations + festive Gift Shop Noticeboard!
  const clearingDecorations = new ClearingDecorations(
    terrain,
    ctx.quests,
    ctx.bus,
    ctx.particles,
    interactables,
  );
  root.add(clearingDecorations.group);

  const decorBoardPos = new THREE.Vector3(4.2, terrain.getHeight(4.2, 8.8), 8.8);
  const decorBoard = createDecorShopBoard();
  decorBoard.position.copy(decorBoardPos);
  decorBoard.rotation.y = -0.3;
  root.add(decorBoard);
  interactables.push({
    id: 'zwergenwald:decor_board',
    label: '🎁 Clearing Decor & Gift Shop',
    position: decorBoardPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.1,
    enabled: true,
    priority: 12,
    onInteract: () => {
      ctx.bus.emit('openScrapbook', { tab: 'shop' });
    },
  });

  const startSnowballToss = () => {
    snowballActive = true;
    bellTargets.forEach((b) => {
      b.hit = false;
      (b.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.65;
      b.mesh.scale.setScalar(1);
    });
    ctx.bus.emit('minigameBanner', {
      text: 'Snowball Toss: Hold [F] to aim & release (or [T]) to ring 0/3 pine-bells!',
    });
    ctx.bus.emit('toast', {
      message: 'Hold [F] to aim your snowball arc at the 3 golden pine-bells, then release to throw!',
    });
  };

  const refreshState = () => {
    const s = ctx.quests.getState();
    trailSign.frostShell.visible = !s.trailSignThawed;
    trailSignInteractable.label = s.trailSignThawed
      ? 'Travel via Trail Signpost'
      : 'Thaw Frozen Trail Sign';
    beaconShrine.setLit(s.litBeacons.includes('zwergenwald'));
    beaconShrine.setFrost(s.trailSignThawed ? 0 : 1);
    greatTree.setLitLevel(s.litBeacons.length, s.finaleCompleted);
    stampPost.refresh();
    cottageCompanions.refresh();
    clearingDecorations.refresh(s.enabledDecorations);

    for (const c of collectibles) {
      const owned = s.collectedWarmthIds.includes(c.id);
      c.mesh.visible = !owned;
      c.interactable.enabled = !owned;
    }
    for (const fg of finaleGnomes) {
      fg.root.visible = s.finaleCompleted;
    }
    if (s.finaleCompleted) {
      baddie.mode = 'SCARED_AWAY';
      baddie.rig.root.visible = false;
    }
  };
  refreshState();

  return {
    id: 'zwergenwald',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    baddie,
    firePositions: [brazierPos],
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'zwergenwald',
        gnomes,
        bPos,
        'stamp_zwergenwald',
        new THREE.Vector3(-20.5, terrain.getHeight(-20.5, -5.5), -5.5),
        ctx.quests,
      ),
    startMiniGame: (id: string) => {
      if (id === 'snowball_toss') startSnowballToss();
    },
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      cottageCompanions.update(dt, time, player.position);
      clearingDecorations.update(dt, time);
      smoke.update(dt, time);
      wildlife.update(dt, time, player.position, terrain);
      sparkles.update(time);
      brazier.update(time);
      stampPost.orb.rotation.y = time * 1.8;
      for (let i = 0; i < finaleGnomes.length; i++) {
        if (finaleGnomes[i].root.visible) {
          finaleGnomes[i].animate(dt, 0.2, 'GROUNDED', time * 1.4 + i);
        }
      }

      // Spin Great Tree star gently & hover collectibles
      greatTree.starMesh.rotation.y = time * 0.9;
      for (const c of collectibles) {
        if (c.mesh.visible) {
          c.mesh.rotation.y = time * 1.8;
        }
      }
    },
    dispose() {
      cottageCompanions.dispose();
      clearingDecorations.dispose();
      disposeObjectTree(root);
    },
  };
}
