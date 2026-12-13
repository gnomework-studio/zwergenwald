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
  ChimneySmokeSystem,
  createFestiveGarland,
  createGlowHalo,
} from '../../assets/builders/CozyDetails';
import {
  createAlpineClutter,
  createCozySnowman,
  createFireBrazier,
  createWoodenFenceRun,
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

const flat = (color: number, roughness = 0.85, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });

function createAlpineBarn(accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 4.4), flat(0x7c5333, 0.88));
  base.position.y = 1.6;
  base.castShadow = true;
  base.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.3, 4), flat(0xf4f9fc, 0.72));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.25;
  roof.castShadow = true;

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.1, 0.2), flat(accentColor, 0.8));
  door.position.set(0, 1.05, 2.22);

  const windowMat = flat(0xffd97d, 0.35, 0xffae33, 1.4);
  for (const wx of [-1.6, 1.6]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.16), windowMat);
    win.position.set(wx, 1.9, 2.22);
    g.add(win);
  }

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), flat(0x5c4b43));
  chimney.position.set(1.4, 4.5, -0.6);

  g.add(base, roof, door, chimney);
  return g;
}

function createSnowGoat(): THREE.Group {
  const g = new THREE.Group();
  const fur = flat(0xf6f3ea, 0.82);
  const horn = flat(0x7d5d3f, 0.75);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 6), fur);
  body.scale.set(0.85, 0.82, 1.32);
  body.position.set(0, 0.52, 0);
  body.castShadow = true;

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), fur);
  head.position.set(0, 0.86, 0.48);

  const legGeo = new THREE.CylinderGeometry(0.05, 0.045, 0.42, 5);
  for (const [lx, lz] of [
    [-0.18, 0.25],
    [0.18, 0.25],
    [-0.18, -0.25],
    [0.18, -0.25],
  ]) {
    const leg = new THREE.Mesh(legGeo, flat(0x4b382a));
    leg.position.set(lx, 0.21, lz);
    g.add(leg);
  }

  for (const side of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 5), horn);
    h.position.set(side * 0.11, 1.07, 0.44);
    h.rotation.z = -side * 0.28;
    h.rotation.x = -0.35;
    g.add(h);
  }

  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, 0.1, 6),
    flat(0xf2c94c, 0.35, 0xd4961a, 0.3),
  );
  bell.position.set(0, 0.64, 0.56);

  g.add(body, head, bell);
  return g;
}

/**
 * Zone 6: Grän Fairy-Tale Alm — Peaceful Alpine Pasture Sanctuary & Enterable Tyrolean Sennerei.
 * Ring all 3 golden pasture cowbells to light the Grän Alm Bonus Beacon, and step inside
 * Sennerin Frieda's Sennerei for the Silver-Feathered Wolpertinger Egg!
 */
export function buildGraenAlmZone(ctx: ZoneBuildContext): ZoneInstance {
  const size = 132;
  const root = new THREE.Group();

  const terrain = new HeightmapTerrain(
    size,
    (x, z) => {
      const distCenter = Math.hypot(x, z + 2);
      const meadow = Math.max(0, Math.min(1, (distCenter - 18) / 16));
      const gentleSlope = Math.max(0, (-z - 14) * 0.14);
      const rolls = (Math.sin(x * 0.07) * Math.cos(z * 0.07) + 0.4) * 1.15 * meadow;
      const rim = Math.max(0, (Math.hypot(x, z) - 46) / 16);
      return gentleSlope + rolls + rim * rim * 5.2;
    },
    (x, z): SurfaceType => {
      if (Math.abs(x) < 2.3 && z > -6 && z < 34) return 'path';
      if (Math.abs(z - 4) < 2.2 && x > -12 && x < 14) return 'path';
      return 'snow';
    },
  );

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: 'graen_alm_wreath_vista',
      center: new THREE.Vector3(0, 0, -4),
      radius: 11,
      cameraOffset: new THREE.Vector3(0, 11.5, 16.5),
      fov: 50,
    },
  ];

  root.add(terrain.createMesh(82, ctx.snowTrails.texture));
  root.add(createAlpineMountainRing(126));

  // Carved Trail Signpost near the pasture entrance
  const signPos = new THREE.Vector3(7.5, terrain.getHeight(7.5, 22), 22);
  const trailSign = createTrailSignpost('Grän Fairy-Tale Alm', 'Zwergenwald • Schattwald • Valley');
  trailSign.group.position.copy(signPos);
  trailSign.group.rotation.y = -0.35;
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
    id: 'graen_alm:trail_sign',
    label: 'Travel via Trail Signpost',
    position: signPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.3,
    enabled: true,
    priority: 11,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Giant glowing Christmas Advent Wreath centerpiece at (0, -4)
  const wreathY = terrain.getHeight(0, -4);
  const wreathGroup = new THREE.Group();
  wreathGroup.position.set(0, wreathY, -4);
  const wreathRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.55, 7, 18),
    flat(0x1f6b47, 0.88),
  );
  wreathRing.rotation.x = Math.PI / 2;
  wreathRing.position.y = 0.55;
  wreathGroup.add(wreathRing);

  const candleFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const cx = Math.cos(ang) * 3.15;
    const cz = Math.sin(ang) * 3.15;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.7, 7), flat(0xd9383a, 0.65));
    candle.position.set(cx, 1.45, cz);
    candle.castShadow = true;
    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      flat(0xffe066, 0.2, 0xffaa22, 2.4),
    );
    flame.position.set(cx, 2.55, cz);
    candleFlames.push(flame);
    wreathGroup.add(candle, flame);
  }
  root.add(wreathGroup);

  // Grän Alm Bonus Beacon right behind the Advent Wreath
  const beaconShrine = createLanternShrine(true);
  const bPos = new THREE.Vector3(0, terrain.getHeight(0, -4), -4);
  beaconShrine.group.position.copy(bPos);
  root.add(beaconShrine.group);

  // Sennerin Frieda's Enterable Tyrolean Sennerei (Cheese & Cocoa Dairy) at (-12, 2)
  const sennereiY = terrain.getHeight(-12, 2);
  const sennerei = createAlpineBarn(0x1e7558);
  sennerei.position.set(-12, sennereiY, 2);
  sennerei.rotation.y = 0.55;
  root.add(sennerei);
  collisions.add({
    type: 'box',
    minX: -15.2,
    maxX: -8.8,
    minY: sennereiY,
    maxY: sennereiY + 4.5,
    minZ: -1.0,
    maxZ: 5.0,
  });

  interactables.push({
    id: 'graen_alm:enter_sennerei',
    label: 'Enter Frieda’s Tyrolean Sennerei (Cheese & Egg!)',
    position: new THREE.Vector3(-9.5, terrain.getHeight(-9.5, 4.8) + 1.0, 4.8),
    radius: 3.1,
    enabled: true,
    priority: 13,
    onInteract: () => {
      ctx.bus.emit('enterInterior', {
        id: 'graen_sennerei',
        returnZone: 'graen_alm',
        returnPos: [-8.6, 7.2],
      });
    },
  });

  // Cozy Pasture Hay Barn at (14, -12)
  const barnY = terrain.getHeight(14, -12);
  const hayBarn = createAlpineBarn(0x9e322f);
  hayBarn.position.set(14, barnY, -12);
  hayBarn.rotation.y = -0.65;
  root.add(hayBarn);
  collisions.add({
    type: 'box',
    minX: 10.8,
    maxX: 17.2,
    minY: barnY,
    maxY: barnY + 4.5,
    minZ: -15.0,
    maxZ: -9.0,
  });

  // 3 Golden Pasture Cowbell Posts (ring all 3 via interact or Brass Alpenhorn to light Grän Beacon!)
  const cowbellCoords: Array<[number, number, string]> = [
    [-14, -10, 'West Pasture Cowbell'],
    [14, 6, 'East Meadow Cowbell'],
    [2, -20, 'High Alm Cowbell'],
  ];
  const cowbells: Array<{
    pos: THREE.Vector3;
    bell: THREE.Mesh;
    halo: THREE.Sprite;
    rung: boolean;
    interactable: Interactable;
  }> = [];

  const ringCowbell = (idx: number) => {
    const cb = cowbells[idx];
    if (!cb) return;
    ctx.bus.emit('sfx', { name: 'krampusCowbell', pitch: 1.05 + idx * 0.16 });
    ctx.particles.emitSparkles(cb.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), 0xffe066, 20);
    if (cb.rung) return;
    cb.rung = true;
    (cb.bell.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2;
    cb.halo.visible = true;
    cb.interactable.label = '🔔 Cowbell Chimed!';

    const rungCount = cowbells.filter((c) => c.rung).length;
    if (rungCount >= cowbells.length) {
      ctx.quests.lightBeacon('graen_alm');
      ctx.quests.completeMiniGame('graen_cowbells');
      refreshState();
    } else {
      ctx.bus.emit('toast', {
        message: `🔔 Pasture Cowbell rung (${rungCount}/3)! Ring all 3 to light Grän Alm’s Beacon!`,
        duration: 2800,
      });
    }
  };

  cowbellCoords.forEach(([cx, cz, label], idx) => {
    const cy = terrain.getHeight(cx, cz);
    const post = new THREE.Group();
    post.position.set(cx, cy, cz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.3, 6), flat(0x6e472b));
    pole.position.y = 1.15;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.12), flat(0x6e472b));
    arm.position.set(0.32, 2.18, 0);
    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.26, 0.42, 7),
      flat(0xf2c94c, 0.35, 0xd99616, 0.35),
    );
    bell.position.set(0.62, 1.85, 0);
    const halo = createGlowHalo(0xffe066, 1.6, 0.65);
    halo.position.set(0.62, 1.85, 0);
    halo.visible = false;
    post.add(pole, arm, bell, halo);
    root.add(post);

    const pos = new THREE.Vector3(cx, cy, cz);
    const interactable: Interactable = {
      id: `graen_cowbell:${idx}`,
      label: `🔔 Ring ${label}`,
      position: pos.clone().add(new THREE.Vector3(0, 1.4, 0)),
      radius: 3.1,
      enabled: true,
      priority: 12,
      onInteract: () => ringCowbell(idx),
    };
    interactables.push(interactable);
    cowbells.push({ pos, bell, halo, rung: false, interactable });
  });

  // 3 Friendly Grazing Alpine Snow-Goats (dance happily when Seppi blows the Brass Alpenhorn!)
  const goats: Array<{ mesh: THREE.Group; basePos: THREE.Vector3; danceTimer: number; phase: number }> = [];
  const goatSpots: Array<[number, number, number]> = [
    [8.5, -2.5, -1.2],
    [12.5, -7.5, -2.1],
    [-6.5, -14.0, 0.8],
  ];
  goatSpots.forEach(([gx, gz, rot], i) => {
    const gy = terrain.getHeight(gx, gz);
    const mesh = createSnowGoat();
    mesh.position.set(gx, gy, gz);
    mesh.rotation.y = rot;
    root.add(mesh);
    goats.push({ mesh, basePos: new THREE.Vector3(gx, gy, gz), danceTimer: 0, phase: i * 1.7 });
  });

  // Trail Stamp Post & Warmth Collectible
  const stampPost = attachTrailStampPost(
    'stamp_graen_alm',
    'Grän Alm Cowbell Stamp',
    -18,
    -14,
    terrain,
    root,
    interactables,
    ctx,
  );

  const cocoaPos = new THREE.Vector3(18, terrain.getHeight(18, -18), -18);
  const cocoaMesh = createWarmthCollectible('cocoa');
  cocoaMesh.position.copy(cocoaPos);
  root.add(cocoaMesh);
  const cocoaInteractable: Interactable = {
    id: 'warmth:graen_hayloft_cocoa',
    label: 'Collect Frieda’s Alpine Milk Cocoa',
    position: cocoaPos.clone().add(new THREE.Vector3(0, 0.7, 0)),
    radius: 2.4,
    enabled: !ctx.quests.getState().collectedWarmthIds.includes('graen_hayloft_cocoa'),
    priority: 11,
    onInteract: () => {
      if (ctx.quests.collectWarmth('graen_hayloft_cocoa', 'Frieda’s Alpine Milk Cocoa')) {
        ctx.particles.emitSparkles(cocoaPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xffe47a, 18);
        refreshState();
      }
    },
  };
  interactables.push(cocoaInteractable);

  // Ring of snowy Alpine Spruces around the pasture
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 130; i++) {
    const ang = i * 2.39996;
    const r = 24 + Math.sqrt(i / 130) * 32;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    if (Math.abs(x) < 5 && z > 10) continue;
    if (Math.hypot(x + 12, z - 2) < 8) continue;
    if (Math.hypot(x - 14, z + 12) < 8) continue;
    trees.push({
      x,
      y: terrain.getHeight(x, z),
      z,
      scale: 0.9 + ((i * 29) % 10) * 0.055,
      rot: i * 1.2,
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

  // Set-dressing: smoke, garland, brazier, snowman, wooden fence & snow sparkles
  const smoke = new ChimneySmokeSystem([
    new THREE.Vector3(-10.8, sennereiY + 5.2, 1.5),
    new THREE.Vector3(15.0, barnY + 5.2, -12.4),
  ]);
  root.add(smoke.group);
  root.add(
    createFestiveGarland(
      new THREE.Vector3(-9.5, sennereiY + 3.2, 4.4),
      new THREE.Vector3(0, wreathY + 3.2, -4),
      1.1,
    ),
  );
  const brazierPos = new THREE.Vector3(-5.2, terrain.getHeight(-5.2, 8.5), 8.5);
  const brazier = createFireBrazier(brazierPos, true);
  root.add(brazier.group);
  const snowman = createCozySnowman();
  snowman.position.set(-4.5, terrain.getHeight(-4.5, 22), 22);
  snowman.rotation.y = 0.5;
  root.add(snowman);
  const sparkles = new SnowSparkleField(terrain, 170, 44);
  root.add(sparkles.points);
  root.add(
    createAlpineClutter(
      terrain,
      [
        [-19, 10, 1.15],
        [18, 12, 1.2],
        [20, -4, 1.1],
      ],
      [
        [-8, 16],
        [9, 14],
        [6, -15],
      ],
    ),
    createWoodenFenceRun(terrain, [
      [5, 16],
      [11, 14],
      [16, 10],
    ]),
  );

  // Spawn Grän Alm Gnomes (Sennerin Frieda & Bubi)
  const gnomes = spawnZoneGnomes('graen_alm', terrain, root, interactables, ctx.bus, ctx.quests);

  const refreshState = () => {
    const s = ctx.quests.getState();
    const lit = s.litBeacons.includes('graen_alm');
    beaconShrine.setLit(lit);
    beaconShrine.setFrost(0);
    if (lit) {
      cowbells.forEach((cb) => {
        cb.rung = true;
        (cb.bell.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2;
        cb.halo.visible = true;
        cb.interactable.label = '🔔 Cowbell Chimed!';
      });
    }
    const hasCocoa = s.collectedWarmthIds.includes('graen_hayloft_cocoa');
    cocoaMesh.visible = !hasCocoa;
    cocoaInteractable.enabled = !hasCocoa;
    stampPost.refresh();
  };
  refreshState();

  return {
    id: 'graen_alm',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    firePositions: [brazierPos],
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'graen_alm',
        gnomes,
        bPos,
        'stamp_graen_alm',
        new THREE.Vector3(-18, terrain.getHeight(-18, -14), -14),
        ctx.quests,
      ),
    onAlpenhornBlow(origin) {
      // Echo wakes nearby pasture cowbells & makes snow-goats dance with joy!
      cowbells.forEach((cb, idx) => {
        if (origin.distanceTo(cb.pos) <= 15) {
          ringCowbell(idx);
        }
      });
      for (const goat of goats) {
        if (origin.distanceTo(goat.basePos) <= 18) {
          goat.danceTimer = 3.2;
          ctx.particles.emitSparkles(goat.basePos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xff94b2, 10);
        }
      }
    },
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      smoke.update(dt, time);
      sparkles.update(time);
      brazier.update(time);
      stampPost.orb.rotation.y = time * 1.8;
      if (cocoaMesh.visible) cocoaMesh.rotation.y = time * 1.8;

      candleFlames.forEach((fl, i) => {
        fl.scale.setScalar(0.9 + Math.sin(time * 7 + i * 1.4) * 0.14);
        fl.rotation.y = time * 2 + i;
      });
      cowbells.forEach((cb, i) => {
        cb.bell.rotation.z = Math.sin(time * (cb.rung ? 5.5 : 1.8) + i) * (cb.rung ? 0.25 : 0.06);
      });
      for (const goat of goats) {
        if (goat.danceTimer > 0) {
          goat.danceTimer = Math.max(0, goat.danceTimer - dt);
          goat.mesh.position.y = goat.basePos.y + Math.abs(Math.sin(time * 10 + goat.phase)) * 0.32;
          goat.mesh.rotation.y += dt * 4.5;
        } else {
          goat.mesh.position.y = goat.basePos.y + Math.sin(time * 2.2 + goat.phase) * 0.03;
        }
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
