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
import { getTimberPlankTexture } from '../../assets/CanvasTextures';
import {
  ChimneySmokeSystem,
  createFestiveGarland,
  createGlowHalo,
} from '../../assets/builders/CozyDetails';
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

const flat = (color: number, roughness = 0.85, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });

function createCoveredBridge(): THREE.Group {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({
    color: 0xa67448,
    map: getTimberPlankTexture(),
    roughness: 0.86,
  });
  const darkTimber = new THREE.MeshStandardMaterial({
    color: 0x7a502d,
    map: getTimberPlankTexture(),
    roughness: 0.9,
  });
  const snowRoof = flat(0xf3f9fd, 0.72);

  // Wide walkable wooden deck spanning Z = -8 .. +8
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 16.5), timber);
  deck.position.y = 0.22;
  deck.receiveShadow = true;
  g.add(deck);

  // Side support posts & low railings
  for (const sx of [-2.4, 2.4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 16.2), darkTimber);
    rail.position.set(sx, 0.85, 0);
    g.add(rail);
    for (let pz = -7.2; pz <= 7.2; pz += 3.6) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.2, 0.26), darkTimber);
      post.position.set(sx, 2.0, pz);
      post.castShadow = true;
      g.add(post);
    }
  }

  // Snow-dusted pitched timber roof
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.28, 17.2), snowRoof);
    slope.position.set(side * 1.45, 4.1, 0);
    slope.rotation.z = -side * 0.44;
    slope.castShadow = true;
    g.add(slope);
  }

  // Warm swinging Christmas lanterns hanging from the bridge beams
  for (const lz of [-5.2, 0, 5.2]) {
    const lantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      flat(0xffdf7a, 0.2, 0xffaa2b, 2.2),
    );
    lantern.position.set(0, 3.45, lz);
    const halo = createGlowHalo(0xffb84d, 1.8, 0.55);
    halo.position.set(0, 3.45, lz);
    g.add(lantern, halo);
  }

  return g;
}

function createHolidaySnowGlobe(): THREE.Group {
  const g = new THREE.Group();
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.85, 10), flat(0x8a282c, 0.72));
  pedestal.position.y = 0.42;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.08, 6, 14), flat(0xf2c94c, 0.4));
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.82;
  const miniTree = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.05, 6), flat(0x1f6e4a, 0.8));
  miniTree.position.y = 1.45;
  const miniStar = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    flat(0xffe066, 0.2, 0xffc133, 2.0),
  );
  miniStar.position.y = 2.05;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xd8f4ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.12,
      metalness: 0.15,
    }),
  );
  dome.position.y = 1.65;
  g.add(pedestal, trim, miniTree, miniStar, dome);
  return g;
}

function createWorkshopChalet(): THREE.Group {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 5.0), flat(0x8e4234, 0.85));
  walls.position.y = 1.8;
  walls.castShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.1, 2.6, 4), flat(0xf3f9fc, 0.72));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.85;
  roof.castShadow = true;

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.22), flat(0x236b52, 0.78));
  door.position.set(0, 1.1, 2.52);

  const winMat = flat(0xffe07d, 0.3, 0xffaa2b, 1.5);
  for (const wx of [-1.85, 1.85]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.18), winMat);
    win.position.set(wx, 2.05, 2.52);
    g.add(win);
  }

  // Giant decorative golden gear sign above the Toymaker's door!
  const signGear = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.14, 5, 8),
    flat(0xf2c94c, 0.35, 0xd4961a, 0.45),
  );
  signGear.position.set(0, 3.05, 2.62);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.7, 0.65), flat(0x5e4a42));
  chimney.position.set(-1.6, 5.1, -0.8);

  g.add(walls, roof, door, signGear, chimney);
  return g;
}

/**
 * Zone 7: Schattwald Covered Bridge & Toymaker's Workshop.
 * Cross the historic wooden bridge, visit Meister Kaspar's Workshop to unlock the
 * Brass Alpenhorn, gather 3 runaway wind-up Christmas stars to light the beacon,
 * and watch out for the playful Spielzeug-Kobold (Toy-Gremlin)!
 */
export function buildSchattwaldZone(ctx: ZoneBuildContext): ZoneInstance {
  const size = 134;
  const root = new THREE.Group();

  const terrain = new HeightmapTerrain(
    size,
    (x, z) => {
      // Gentle frozen creek channel running east-west near z = 0 (outside the bridge!)
      const creekDepth = Math.exp(-Math.pow(z / 5.2, 2)) * -1.1;
      const bridgeKeepFlat = Math.exp(-Math.pow(x / 4.2, 2)) * Math.exp(-Math.pow(z / 8.5, 2));
      const rolls = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.7;
      const rim = Math.max(0, (Math.hypot(x, z) - 46) / 16);
      return creekDepth * (1 - bridgeKeepFlat) + rolls * (1 - bridgeKeepFlat) + rim * rim * 5.0;
    },
    (x, z): SurfaceType => {
      if (Math.abs(x) < 2.6 && Math.abs(z) < 8.6) return 'wood';
      if (Math.abs(z) < 4.5 && Math.abs(x) >= 2.6) return 'ice';
      if (Math.abs(x) < 2.3 && z >= 8.6 && z < 34) return 'path';
      return 'snow';
    },
  );

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: 'schattwald_bridge_vista',
      center: new THREE.Vector3(0, 0, 0),
      radius: 10.5,
      cameraOffset: new THREE.Vector3(0, 2.2, 8.8),
      fov: 52,
      maxPitch: 0.2,
    },
  ];

  root.add(terrain.createMesh(84, ctx.snowTrails.texture));
  root.add(createAlpineMountainRing(126));

  // Sparkling frozen creek sheet along Z = 0
  const creekIce = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 9.2),
    new THREE.MeshStandardMaterial({
      color: 0x9ce2fa,
      emissive: 0x266c96,
      emissiveIntensity: 0.25,
      roughness: 0.16,
      metalness: 0.15,
    }),
  );
  creekIce.rotation.x = -Math.PI / 2;
  creekIce.position.set(0, -0.45, 0);
  root.add(creekIce);

  // Historic Snow-Roofed Covered Wooden Bridge at (0, 0)
  const bridge = createCoveredBridge();
  bridge.position.set(0, -0.1, 0);
  root.add(bridge);
  // Bridge side railing colliders (walk straight down the center!)
  collisions.add({
    type: 'box',
    minX: -2.75,
    maxX: -2.15,
    minY: -0.5,
    maxY: 4.0,
    minZ: -8.2,
    maxZ: 8.2,
  });
  collisions.add({
    type: 'box',
    minX: 2.15,
    maxX: 2.75,
    minY: -0.5,
    maxY: 4.0,
    minZ: -8.2,
    maxZ: 8.2,
  });

  // Carved Trail Signpost on the south bank
  const signPos = new THREE.Vector3(-7.5, terrain.getHeight(-7.5, 22), 22);
  const trailSign = createTrailSignpost('Schattwald Bridge', 'Zwergenwald • Grän Alm • Valley');
  trailSign.group.position.copy(signPos);
  trailSign.group.rotation.y = 0.32;
  trailSign.frostShell.visible = false;
  root.add(trailSign.group);
  collisions.add({
    type: 'cylinder',
    x: signPos.x,
    z: signPos.z,
    radius: 0.55,
    minY: signPos.y,
    maxY: signPos.y + 3.2,
  });
  interactables.push({
    id: 'schattwald:trail_sign',
    label: 'Travel via Trail Signpost',
    position: signPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.3,
    enabled: true,
    priority: 11,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Meister Kaspar's Enterable Toymaker Workshop on the north bank (-14, -14)
  const workshopY = terrain.getHeight(-14, -14);
  const workshop = createWorkshopChalet();
  workshop.position.set(-14, workshopY, -14);
  workshop.rotation.y = 0.42;
  root.add(workshop);
  collisions.add({
    type: 'box',
    minX: -17.5,
    maxX: -10.5,
    minY: workshopY,
    maxY: workshopY + 4.8,
    minZ: -17.2,
    maxZ: -10.8,
  });
  interactables.push({
    id: 'schattwald:enter_workshop',
    label: 'Enter Meister Kaspar’s Toymaker Workshop',
    position: new THREE.Vector3(-12.2, terrain.getHeight(-12.2, -10.4) + 1.0, -10.4),
    radius: 3.1,
    enabled: true,
    priority: 13,
    onInteract: () => {
      ctx.bus.emit('enterInterior', {
        id: 'schattwald_workshop',
        returnZone: 'schattwald',
        returnPos: [-11.0, -7.2],
      });
    },
  });

  // Giant Holiday Snow-Globes flanking the bridge entrances
  for (const [gx, gz] of [
    [-5.8, 9.5],
    [5.8, -9.5],
  ]) {
    const gy = terrain.getHeight(gx, gz);
    const globe = createHolidaySnowGlobe();
    globe.position.set(gx, gy, gz);
    root.add(globe);
    collisions.add({ type: 'cylinder', x: gx, z: gz, radius: 1.15, minY: gy, maxY: gy + 2.8 });
  }

  // Schattwald Bonus Beacon on the north square
  const beaconShrine = createLanternShrine(true);
  const bPos = new THREE.Vector3(2.5, terrain.getHeight(2.5, -13.5), -13.5);
  beaconShrine.group.position.copy(bPos);
  root.add(beaconShrine.group);

  // 3 Runaway Wind-Up Christmas Stars (collect all 3 to light the Schattwald Beacon!)
  const starCoords: Array<[number, number, string]> = [
    [0, 0, 'Covered Bridge Star'],
    [14.5, -6.5, 'Creekbank Wind-Up Star'],
    [-16.5, 6.5, 'Snow-Globe Wind-Up Star'],
  ];
  const windupStars: Array<{
    pos: THREE.Vector3;
    mesh: THREE.Group;
    found: boolean;
    interactable: Interactable;
  }> = [];

  const collectStar = (idx: number) => {
    const st = windupStars[idx];
    if (!st || st.found) return;
    st.found = true;
    st.mesh.visible = false;
    st.interactable.enabled = false;
    ctx.bus.emit('sfx', { name: 'collect', pitch: 1.0 + idx * 0.12 });
    ctx.particles.emitSparkles(st.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xffe066, 22);

    const foundCount = windupStars.filter((w) => w.found).length;
    if (foundCount >= windupStars.length) {
      ctx.quests.lightBeacon('schattwald');
      ctx.quests.completeMiniGame('schattwald_stars');
      refreshState();
    } else {
      ctx.bus.emit('toast', {
        message: `⭐ Caught runaway Wind-Up Star (${foundCount}/3)!`,
        duration: 2600,
      });
    }
  };

  starCoords.forEach(([sx, sz, label], idx) => {
    const sy = terrain.getHeight(sx, sz);
    const starGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      flat(0xffe066, 0.25, 0xffb326, 1.6),
    );
    const halo = createGlowHalo(0xffe066, 1.9, 0.72);
    starGroup.add(core, halo);
    starGroup.position.set(sx, sy + 1.15, sz);
    root.add(starGroup);

    const pos = new THREE.Vector3(sx, sy, sz);
    const interactable: Interactable = {
      id: `schattwald_star:${idx}`,
      label: `⭐ Catch ${label}`,
      position: pos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      radius: 2.8,
      enabled: true,
      priority: 12,
      onInteract: () => collectStar(idx),
    };
    interactables.push(interactable);
    windupStars.push({ pos, mesh: starGroup, found: false, interactable });
  });

  // Playful Folklore Baddie: Spielzeug-Kobold (Toy-Gremlin) prowling the north bank!
  const baddie = new ZoneBaddie(
    {
      id: 'sw_toy_gremlin',
      kind: 'toy_gremlin',
      name: 'Spielzeug-Kobold',
      home: [10, -17],
      patrolRadius: 6,
      aggroRadius: 21,
      chaseSpeed: 2.9,
      hitsToScare: 3,
      scareCry: 'Tick-tock! Unwound!',
    },
    terrain,
  );
  root.add(baddie.rig.root, baddie.effectsGroup);
  ctx.snowballs.registerTarget(baddie.asSnowballTarget(ctx.bus, ctx.particles));

  // Trail Stamp Post & Warmth Collectible
  const stampPost = attachTrailStampPost(
    'stamp_schattwald',
    'Schattwald Covered Bridge Stamp',
    16,
    12,
    terrain,
    root,
    interactables,
    ctx,
  );

  const pineconePos = new THREE.Vector3(18, terrain.getHeight(18, -15), -15);
  const pineconeMesh = createWarmthCollectible('pinecone');
  pineconeMesh.position.copy(pineconePos);
  root.add(pineconeMesh);
  const pineconeInteractable: Interactable = {
    id: 'warmth:schattwald_bridge_pinecone',
    label: 'Collect Kaspar’s Painted Pinecone',
    position: pineconePos.clone().add(new THREE.Vector3(0, 0.7, 0)),
    radius: 2.4,
    enabled: !ctx.quests.getState().collectedWarmthIds.includes('schattwald_bridge_pinecone'),
    priority: 11,
    onInteract: () => {
      if (ctx.quests.collectWarmth('schattwald_bridge_pinecone', 'Kaspar’s Painted Pinecone')) {
        ctx.particles.emitSparkles(pineconePos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xffe47a, 18);
        refreshState();
      }
    },
  };
  interactables.push(pineconeInteractable);

  // Outer snowy spruce forest ring (clear of creek, bridge & workshop)
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 135; i++) {
    const ang = i * 2.39996;
    const r = 23 + Math.sqrt(i / 135) * 33;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    if (Math.abs(z) < 7.5) continue;
    if (Math.abs(x) < 5.5 && z > 8) continue;
    if (Math.hypot(x + 14, z + 14) < 9) continue;
    trees.push({
      x,
      y: terrain.getHeight(x, z),
      z,
      scale: 0.88 + ((i * 31) % 10) * 0.055,
      rot: i * 1.15,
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

  const smoke = new ChimneySmokeSystem([new THREE.Vector3(-15.5, workshopY + 5.8, -14.8)]);
  root.add(smoke.group);
  root.add(
    createFestiveGarland(
      new THREE.Vector3(-11.5, workshopY + 3.2, -11.5),
      new THREE.Vector3(2.5, bPos.y + 2.6, -13.5),
      1.0,
    ),
  );
  const brazierPos = new THREE.Vector3(-4.5, terrain.getHeight(-4.5, 13.5), 13.5);
  const brazier = createFireBrazier(brazierPos, true);
  root.add(brazier.group);
  const snowman = createCozySnowman();
  snowman.position.set(7.5, terrain.getHeight(7.5, 19), 19);
  snowman.rotation.y = -0.5;
  root.add(snowman);
  const sparkles = new SnowSparkleField(terrain, 175, 44);
  root.add(sparkles.points);
  root.add(
    createAlpineClutter(
      terrain,
      [
        [-19, 14, 1.2],
        [20, 15, 1.15],
        [-21, -18, 1.25],
      ],
      [
        [-9, 17],
        [10, 16],
        [9, -11],
      ],
    ),
  );

  // Spawn Schattwald Gnomes (Meister Kaspar & Mina)
  const gnomes = spawnZoneGnomes('schattwald', terrain, root, interactables, ctx.bus, ctx.quests);

  const refreshState = () => {
    const s = ctx.quests.getState();
    const lit = s.litBeacons.includes('schattwald');
    beaconShrine.setLit(lit);
    beaconShrine.setFrost(0);
    if (lit) {
      windupStars.forEach((w) => {
        w.found = true;
        w.mesh.visible = false;
        w.interactable.enabled = false;
      });
    }
    const hasPine = s.collectedWarmthIds.includes('schattwald_bridge_pinecone');
    pineconeMesh.visible = !hasPine;
    pineconeInteractable.enabled = !hasPine;
    stampPost.refresh();
  };
  refreshState();

  return {
    id: 'schattwald',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    baddie,
    firePositions: [brazierPos],
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'schattwald',
        gnomes,
        bPos,
        'stamp_schattwald',
        new THREE.Vector3(16, terrain.getHeight(16, 12), 12),
        ctx.quests,
      ),
    onAlpenhornBlow(origin) {
      // Brass Alpenhorn can pull in nearby Wind-Up Stars too!
      windupStars.forEach((w, idx) => {
        if (!w.found && origin.distanceTo(w.pos) <= 13) {
          collectStar(idx);
        }
      });
    },
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      smoke.update(dt, time);
      sparkles.update(time);
      brazier.update(time);
      stampPost.orb.rotation.y = time * 1.8;
      if (pineconeMesh.visible) pineconeMesh.rotation.y = time * 1.8;
      windupStars.forEach((w, i) => {
        if (!w.found) {
          w.mesh.rotation.y = time * 2.6 + i;
          w.mesh.position.y = w.pos.y + 1.15 + Math.sin(time * 3.5 + i) * 0.22;
        }
      });
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
