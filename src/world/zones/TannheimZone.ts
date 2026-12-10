import * as THREE from 'three';
import { HeightmapTerrain } from '../HeightmapTerrain';
import { CollisionWorld } from '../CollisionWorld';
import {
  createAlpineMountainRing,
  createInstancedSpruceForest,
  createLanternShrine,
  createLebkuchenStar,
  createMarketStall,
  createTrailSignpost,
  createTyroleanChalet,
  createTyroleanChapel,
  createWarmthCollectible,
} from '../../assets/builders/WorldMeshes';
import { BellChimesLogic } from '../../gameplay/minigames/BellChimesLogic';
import { ZoneBaddie } from '../../gameplay/ZoneBaddie';
import {
  AlpineWildlifeSystem,
  ChimneySmokeSystem,
  createFestiveGarland,
} from '../../assets/builders/CozyDetails';
import {
  createAlpineClutter,
  createCozySnowman,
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

export function buildTannheimZone(ctx: ZoneBuildContext): ZoneInstance {
  const size = 128;
  const root = new THREE.Group();

  const terrain = new HeightmapTerrain(
    size,
    (x, z) => {
      // Flat snowy Christmas square in the center, rising into snowy hills outside
      const r = Math.hypot(x, z);
      const edge = Math.max(0, (r - 30) / 18);
      return edge * edge * 5.2 + Math.sin(x * 0.09) * Math.cos(z * 0.09) * 0.35 * Math.min(1, edge);
    },
    (x, z): SurfaceType => {
      if (Math.hypot(x, z - 2) < 18) return 'path';
      if (Math.abs(x) < 3.5 && z >= 15 && z <= 36) return 'path';
      return 'snow';
    },
  );

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: 'tannheim_square_vista',
      center: new THREE.Vector3(0, 0, -2),
      radius: 16,
      cameraOffset: new THREE.Vector3(0, 12.2, 16.5),
      fov: 50,
    },
  ];

  root.add(terrain.createMesh(76, ctx.snowTrails.texture));
  root.add(createAlpineMountainRing(126));

  // Trail Signpost at village entrance
  const signPos = new THREE.Vector3(5, terrain.getHeight(5, 29), 29);
  const sign = createTrailSignpost('Zwergenwald', 'Tannheimer Tal Crossroads');
  sign.group.position.copy(signPos);
  root.add(sign.group);
  interactables.push({
    id: 'tannheim:trail_sign',
    label: 'Travel via Trail Signpost',
    position: signPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    priority: 12,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Whitewashed Tyrolean Onion-Dome Chapel at north end (0, -21)
  const chapel = createTyroleanChapel(ctx.registry);
  const chapY = terrain.getHeight(0, -21);
  chapel.group.position.set(0, chapY, -21);
  root.add(chapel.group);
  collisions.add({
    type: 'box',
    minX: -3.5,
    maxX: 3.5,
    minY: chapY,
    maxY: chapY + 6,
    minZ: -25.8,
    maxZ: -16.2,
  });

  // Tannheim Beacon Shrine right in front of the chapel square
  const beaconShrine = createLanternShrine(true);
  beaconShrine.group.position.set(-4.8, terrain.getHeight(-4.8, -13), -13);
  root.add(beaconShrine.group);

  // Cozy Tyrolean Chalets framing the square (climbable snowbanks/porches for Lebkuchen Stars!)
  const chalets: Array<[number, number, number, number, number]> = [
    [-19, 2, 0.45, 7.5, 6.2],
    [19, 1, -0.45, 7.2, 6.0],
    [-17, -14, 0.75, 6.8, 5.8],
    [18, -13, -0.7, 6.8, 5.8],
  ];
  for (const [cx, cz, rot, w, d] of chalets) {
    const cy = terrain.getHeight(cx, cz);
    const chalet = createTyroleanChalet(ctx.registry, w, d);
    chalet.position.set(cx, cy, cz);
    chalet.rotation.y = rot;
    root.add(chalet);
    collisions.add({
      type: 'box',
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: cy,
      maxY: cy + 4.4,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      climbable: true,
      standableTop: true,
    });
  }

  // Christkindlmarkt Stalls (Klara's bakery stall + Pip's hideout crate!)
  const stalls: Array<[number, number, number, number]> = [
    [-10, 12, 0.25, 0xd9383a],
    [11, 12, -0.25, 0x1d6b5e],
    [-11, -3, 1.2, 0xd9383a],
    [11, -3, -1.2, 0x267563],
  ];
  for (const [sx, sz, rot, col] of stalls) {
    const sy = terrain.getHeight(sx, sz);
    const stall = createMarketStall(col);
    stall.position.set(sx, sy, sz);
    stall.rotation.y = rot;
    root.add(stall);
    collisions.add({
      type: 'box',
      minX: sx - 1.8,
      maxX: sx + 1.8,
      minY: sy,
      maxY: sy + 2.7,
      minZ: sz - 1.1,
      maxZ: sz + 1.1,
      climbable: true,
      standableTop: true,
    });
  }

  // Klara's 3 Lost Lebkuchen Gingerbread Stars (tucked on stalls & chalet porch!)
  const lebkuchenSpecs: Array<[string, number, number, number]> = [
    ['lb_stall_west', -11, 2.75, -3],
    ['lb_stall_east', 11, 2.75, -3],
    ['lb_chalet_porch', -14.8, 0.2, 5.2],
  ];
  const lebkuchens = lebkuchenSpecs.map(([id, x, yOff, z]) => {
    const y = terrain.getHeight(x, z) + yOff;
    const mesh = createLebkuchenStar();
    mesh.position.set(x, y, z);
    root.add(mesh);
    const item: Interactable = {
      id: `lebkuchen:${id}`,
      label: 'Collect Lebkuchen Star',
      position: new THREE.Vector3(x, y + 0.6, z),
      radius: 2.5,
      enabled: !ctx.quests.getState().lebkuchenFoundIds.includes(id),
      priority: 11,
      onInteract: () => {
        if (ctx.quests.collectLebkuchen(id)) {
          ctx.particles.emitSparkles(mesh.position.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xffcf6b, 16);
          refreshState();
        }
      },
    };
    interactables.push(item);
    return { id, mesh, interactable: item };
  });

  // Warmth Collectible behind the chapel
  const cocoaY = terrain.getHeight(0, -32);
  const chapelCocoa = createWarmthCollectible('cocoa');
  chapelCocoa.position.set(0, cocoaY, -32);
  root.add(chapelCocoa);
  const cocoaInteractable: Interactable = {
    id: 'warmth:th_chapel_cocoa',
    label: 'Collect Choir’s Kinderpunsch Mug',
    position: new THREE.Vector3(0, cocoaY + 0.7, -32),
    radius: 2.4,
    enabled: !ctx.quests.getState().collectedWarmthIds.includes('th_chapel_cocoa'),
    priority: 11,
    onInteract: () => {
      if (ctx.quests.collectWarmth('th_chapel_cocoa', 'Choir’s Kinderpunsch Mug')) {
        ctx.particles.emitSparkles(chapelCocoa.position.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xffe47a, 18);
        refreshState();
      }
    },
  };
  interactables.push(cocoaInteractable);

  // Outer snowy spruces framing Tannheim Village
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 95; i++) {
    const angle = (i / 95) * Math.PI * 2;
    const r = 32 + (i % 4) * 6;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (Math.abs(x) < 7 && z > 20) continue;
    trees.push({
      x,
      y: terrain.getHeight(x, z),
      z,
      scale: 0.9 + ((i * 17) % 8) * 0.06,
      rot: i * 0.7,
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

  const gnomes = spawnZoneGnomes('tannheim', terrain, root, interactables, ctx.bus, ctx.quests);

  // Mini-Game 3: Alpine Christmas Bell Chimes!
  const bellLogic = new BellChimesLogic();
  let demoPlaying = false;
  let demoFinishing = false;
  let demoTimer = 0;
  let demoIdx = -1;
  let mistakesThisRound = 0;
  const bellFlash = [0, 0, 0, 0];
  const NOTE_LABELS = ['1 (C)', '2 (D)', '3 (E)', '4 (G)'];

  const getHintForRound = (): string | null => {
    if (mistakesThisRound < 1) return null;
    const seq = bellLogic.getCurrentSequence();
    return `Sheet Music: ${seq.map((n) => NOTE_LABELS[n]).join(' → ')}`;
  };

  const emitBellUi = (flashBell: number | null = null) => {
    const seq = bellLogic.getCurrentSequence();
    ctx.bus.emit('bellUi', {
      open: bellLogic.active,
      phase: demoPlaying ? 'listening' : 'input',
      round: bellLogic.round + 1,
      totalRounds: 3,
      progress: bellLogic.inputIndex,
      totalNotes: seq.length,
      flashBell,
      hintText: getHintForRound(),
    });
  };

  const triggerBellVisual = (idx: number, flashUi = true) => {
    bellFlash[idx] = 0.55;
    ctx.bus.emit('sfx', { name: 'bellNote', note: idx });
    const bMesh = chapel.bells[idx];
    if (bMesh) {
      const worldPos = new THREE.Vector3();
      bMesh.getWorldPosition(worldPos);
      ctx.particles.emitSparkles(worldPos, 0xffe484, 8);
    }
    if (flashUi && bellLogic.active) {
      emitBellUi(idx);
    }
  };

  const playDemoSequence = (leadInSeconds = 0.65) => {
    demoPlaying = true;
    demoFinishing = false;
    demoIdx = 0;
    demoTimer = leadInSeconds;
    ctx.bus.emit('minigameBanner', {
      text: `Chapel Bells (Round ${bellLogic.round + 1}/3): Listen & watch the bells…`,
    });
    emitBellUi(null);
  };

  const startBellChimes = () => {
    bellLogic.start();
    mistakesThisRound = 0;
    playDemoSequence(0.6);
  };

  const stopBellChimes = () => {
    bellLogic.stop();
    demoPlaying = false;
    demoFinishing = false;
    demoIdx = -1;
    ctx.bus.emit('minigameBanner', { text: null });
    ctx.bus.emit('bellUi', {
      open: false,
      phase: 'input',
      round: 1,
      totalRounds: 3,
      progress: 0,
      totalNotes: 3,
      flashBell: null,
      hintText: null,
    });
  };

  const handleBellInput = (bellIndex: number) => {
    if (!bellLogic.active || demoPlaying) return;
    triggerBellVisual(bellIndex, false);
    const res = bellLogic.submit(bellIndex);
    if (res.status === 'mistake') {
      mistakesThisRound++;
      ctx.bus.emit('toast', { message: 'Oops, off-key! Watch & listen to Toni’s melody again…' });
      playDemoSequence(0.95);
    } else if (res.status === 'round_complete') {
      mistakesThisRound = 0;
      ctx.bus.emit('toast', { message: `Lovely harmony! Round ${res.nextRound + 1} of 3…` });
      playDemoSequence(1.0);
    } else if (res.status === 'all_complete') {
      stopBellChimes();
      ctx.quests.completeMiniGame('bell_chimes');
      ctx.quests.lightBeacon('tannheim');
      ctx.bus.emit('toast', {
        message: 'Stille Nacht echoes across Tannheim! The Village Beacon shines!',
        duration: 5000,
      });
      refreshState();
    } else {
      ctx.bus.emit('minigameBanner', {
        text: `Chapel Bells (Round ${bellLogic.round + 1}/3): ${res.progress}/${res.total} notes matched`,
      });
      emitBellUi(bellIndex);
    }
  };

  const handleBellControl = (cmd: 'replay' | 'close') => {
    if (!bellLogic.active) return;
    if (cmd === 'close') {
      stopBellChimes();
    } else if (cmd === 'replay' && !demoPlaying) {
      bellLogic.inputIndex = 0;
      playDemoSequence(0.35);
    }
  };

  // Zone 3 Folklore Baddie: Schnee-Kobold prowling the Tannheim Christmas market!
  const baddie = new ZoneBaddie(
    {
      id: 'th_snow_goblin',
      kind: 'snow_goblin',
      name: 'Schnee-Kobold',
      home: [-13, -8],
      patrolRadius: 5.5,
      aggroRadius: 22,
      chaseSpeed: 2.9,
      hitsToScare: 3,
      scareCry: 'Eek! Keep your Lebkuchen!',
    },
    terrain,
  );
  root.add(baddie.rig.root, baddie.effectsGroup);
  ctx.snowballs.registerTarget(baddie.asSnowballTarget(ctx.bus, ctx.particles));

  // Curling chimney smoke from all 4 Tyrolean chalets + overhead Christkindlmarkt garlands!
  const smoke = new ChimneySmokeSystem(
    chalets.map(([cx, cz]) => new THREE.Vector3(cx, terrain.getHeight(cx, cz) + 7.1, cz)),
  );
  root.add(smoke.group);

  root.add(
    createFestiveGarland(new THREE.Vector3(-10, 3.0, 12), new THREE.Vector3(11, 3.0, 12), 1.25),
    createFestiveGarland(new THREE.Vector3(-11, 3.0, -3), new THREE.Vector3(11, 3.0, -3), 1.35),
  );

  const wildlife = new AlpineWildlifeSystem(terrain, [
    { kind: 'robin', x: -5, z: 6 },
    { kind: 'robin', x: 7, z: 5 },
  ]);
  root.add(wildlife.group);

  const stampPost = attachTrailStampPost(
    'stamp_tannheim',
    'Tannheim Chapel Bell Stamp',
    15.5,
    5.5,
    terrain,
    root,
    interactables,
    ctx,
  );

  // Enterable Door to Klara's Warm Lebkuchen Bakery (west chalet at -19, 2)!
  interactables.push({
    id: 'tannheim:enter_bakery',
    label: 'Enter Klara’s Lebkuchen Bakery',
    position: new THREE.Vector3(-15.2, terrain.getHeight(-15.2, 4.2) + 0.9, 4.2),
    radius: 3.1,
    enabled: true,
    priority: 12,
    onInteract: () => {
      ctx.bus.emit('enterInterior', {
        id: 'klara_bakery',
        returnZone: 'tannheim',
        returnPos: [-13.5, 5.2],
      });
    },
  });

  // v3.0 Village Set-Dressing: central Christkindlmarkt fire brazier, cheerful snowman, sparkles & shrubs!
  const sparkles = new SnowSparkleField(terrain, 180, 42);
  root.add(sparkles.points);
  root.add(
    createAlpineClutter(
      terrain,
      [
        [-22, 14, 1.2],
        [22, 13, 1.15],
        [-18, -22, 1.3],
        [18, -22, 1.2],
      ],
      [
        [-7, 22],
        [8, 22],
        [-14, -7],
        [14, -7],
      ],
    ),
  );
  const snowman = createCozySnowman();
  snowman.position.set(5.5, terrain.getHeight(5.5, 16), 16);
  snowman.rotation.y = -0.35;
  root.add(snowman);

  const brazierPos = new THREE.Vector3(0, terrain.getHeight(0, 4.5), 4.5);
  const brazier = createFireBrazier(brazierPos, true);
  root.add(brazier.group);

  const refreshState = () => {
    const s = ctx.quests.getState();
    beaconShrine.setLit(s.litBeacons.includes('tannheim'));
    stampPost.refresh();
    for (const lb of lebkuchens) {
      const owned = s.lebkuchenFoundIds.includes(lb.id);
      lb.mesh.visible = !owned;
      lb.interactable.enabled = !owned;
    }
    const hasCocoa = s.collectedWarmthIds.includes('th_chapel_cocoa');
    chapelCocoa.visible = !hasCocoa;
    cocoaInteractable.enabled = !hasCocoa;
  };
  refreshState();

  return {
    id: 'tannheim',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    baddie,
    firePositions: [brazierPos],
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'tannheim',
        gnomes,
        new THREE.Vector3(-4.8, terrain.getHeight(-4.8, -13), -13),
        'stamp_tannheim',
        new THREE.Vector3(15.5, terrain.getHeight(15.5, 5.5), 5.5),
        ctx.quests,
      ),
    startMiniGame: (id) => {
      if (id === 'bell_chimes') startBellChimes();
    },
    onBellInput: handleBellInput,
    onBellControl: handleBellControl,
    refreshState,
    update(dt, time, player, input) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      smoke.update(dt, time);
      wildlife.update(dt, time, player.position, terrain);
      sparkles.update(time);
      brazier.update(time);
      stampPost.orb.rotation.y = time * 1.8;
      for (const lb of lebkuchens) {
        if (lb.mesh.visible) lb.mesh.rotation.y = time * 2.1;
      }
      if (chapelCocoa.visible) chapelCocoa.rotation.y = time * 1.8;

      // Bell demo playback with crisp unlock right after the final note
      if (bellLogic.active && demoPlaying) {
        demoTimer -= dt;
        if (demoTimer <= 0) {
          const seq = bellLogic.getCurrentSequence();
          if (!demoFinishing && demoIdx >= 0 && demoIdx < seq.length) {
            triggerBellVisual(seq[demoIdx], true);
            demoIdx++;
            if (demoIdx < seq.length) {
              demoTimer = 0.62;
            } else {
              // Brief tail after final note so the flash is readable, then immediately unlock input
              demoFinishing = true;
              demoTimer = 0.22;
            }
          } else {
            demoPlaying = false;
            demoFinishing = false;
            demoIdx = -1;
            ctx.bus.emit('minigameBanner', {
              text: `Chapel Bells (Round ${bellLogic.round + 1}/3): Your turn! Press 1–4 or tap the bells`,
            });
            emitBellUi(null);
          }
        }
      }

      if (input.bellKey > 0 && bellLogic.active && !demoPlaying) {
        handleBellInput(input.bellKey - 1);
      }

      // Animate bell swing & glow
      for (let i = 0; i < chapel.bells.length; i++) {
        if (bellFlash[i] > 0) {
          bellFlash[i] = Math.max(0, bellFlash[i] - dt);
          chapel.bells[i].rotation.z = Math.sin(bellFlash[i] * 26) * 0.42;
          (chapel.bells[i].material as THREE.MeshStandardMaterial).emissiveIntensity =
            0.3 + bellFlash[i] * 5.0;
        } else {
          chapel.bells[i].rotation.z = 0;
          (chapel.bells[i].material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25;
        }
      }
    },
    dispose() {
      bellLogic.stop();
      disposeObjectTree(root);
    },
  };
}
