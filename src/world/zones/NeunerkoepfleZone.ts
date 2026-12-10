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
  AlpineWildlifeSystem,
  createFestiveGarland,
  createGlowHalo,
  createWoodenSledRamp,
} from '../../assets/builders/CozyDetails';
import {
  createAlpineClutter,
  createFireBrazier,
  createWoodenFenceRun,
  SnowSparkleField,
} from '../../assets/builders/AlpineProps';
import { ZoneBaddie } from '../../gameplay/ZoneBaddie';
import {
  animateZoneGnomes,
  buildZoneCompassPoints,
  disposeObjectTree,
  spawnZoneGnomes,
  type ZoneBuildContext,
  type ZoneInstance,
} from '../ZoneBase';
import type { Interactable, SurfaceType, VistaZone } from '../../types';

/**
 * Zone 5 (Bonus Summit Peak): Neunerköpfle Summit & Alpine Gondola!
 * Features an animated red-and-gold Tannheimer Tal gondola ride, the iconic Giant Wooden Gipfelbuch,
 * Sepp the Gondolier & Anni the Cloud-Watcher, Schneesturm-Geist, wooden sled jump ramps, and alpine updrafts.
 */
export function buildNeunerkoepfleZone(ctx: ZoneBuildContext): ZoneInstance {
  const size = 148;
  const root = new THREE.Group();

  // South Valley Station plateau (z > 24, y ≈ 0) rising smoothly up to the high Neunerköpfle Summit (z < -14, y ≈ 15.5)
  const terrain = new HeightmapTerrain(
    size,
    (x, z) => {
      // Smooth S-curve mountain slope from valley (z = 26 -> y = 0) up to summit plateau (z = -18 -> y = 15.5)
      const t = THREE.MathUtils.clamp((26 - z) / 44, 0, 1);
      const smoothSlope = t * t * (3 - 2 * t) * 15.5;
      // Gentle natural ridge contours on sides
      const flank = Math.max(0, (Math.abs(x) - 24) / 20);
      const undulation = Math.sin(x * 0.09) * Math.cos(z * 0.08) * 0.65 * (1 - Math.abs(t - 0.5));
      return smoothSlope + flank * flank * 4.5 + undulation;
    },
    (x, z): SurfaceType => {
      if (Math.abs(x + 2) < 3.6 && z > 24 && z < 44) return 'path';
      if (Math.hypot(x, z + 26) < 11) return 'snow';
      if (Math.abs(x) > 26 && z < 15 && z > -20) return 'rock';
      return 'snow';
    },
  );

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: 'neunerkoepfle_summit_vista',
      center: new THREE.Vector3(0, 15.5, -26),
      radius: 16,
      cameraOffset: new THREE.Vector3(0, 12.5, 20.5),
      fov: 56,
    },
  ];

  root.add(terrain.createMesh(90, ctx.snowTrails.texture));
  root.add(createAlpineMountainRing(136));

  // Return Trail Signpost at Valley Station
  const signPos = new THREE.Vector3(5.5, terrain.getHeight(5.5, 37), 37);
  const sign = createTrailSignpost('Tannheimer Tal', 'Back to Valley Crossroads');
  sign.group.position.copy(signPos);
  root.add(sign.group);
  interactables.push({
    id: 'nk:trail_sign',
    label: 'Travel via Trail Signpost',
    position: signPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    priority: 12,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Valley & Summit Gondola Stations + Steel Cable + Animated Red-and-Gold Gondola Cabin!
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x734d2d, flatShading: true });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4b5866, flatShading: true, metalness: 0.4 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd9383a, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c94c, flatShading: true });

  const stationBottomPos = new THREE.Vector3(-12, terrain.getHeight(-12, 32), 32);
  const stationTopPos = new THREE.Vector3(-12, terrain.getHeight(-12, -22), -22);

  for (const stPos of [stationBottomPos, stationTopPos]) {
    const station = new THREE.Group();
    station.position.copy(stPos);
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 5.6), woodMat);
    base.position.y = 0.25;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 6.2), redMat);
    roof.position.y = 4.6;
    for (const px of [-2.4, 2.4]) {
      for (const pz of [-2.4, 2.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.5, 6), woodMat);
        post.position.set(px, 2.25, pz);
        station.add(post);
      }
    }
    const halo = createGlowHalo(0xffc966, 3.2, 0.6);
    halo.position.set(0, 3.8, 0);
    station.add(base, roof, halo);
    root.add(station);
  }

  // Two steel support pylons & twin haul cables running up Neunerköpfle
  const cableStart = stationBottomPos.clone().add(new THREE.Vector3(0, 4.2, 0));
  const cableEnd = stationTopPos.clone().add(new THREE.Vector3(0, 4.2, 0));
  const cableCurve = new THREE.LineCurve3(cableStart, cableEnd);
  const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.08, 5, false), steelMat);
  root.add(cableMesh);

  for (const t of [0.35, 0.7]) {
    const pt = cableStart.clone().lerp(cableEnd, t);
    const groundY = terrain.getHeight(pt.x, pt.z);
    const h = pt.y - groundY + 0.8;
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, h, 6), steelMat);
    pylon.position.set(pt.x, groundY + h * 0.5, pt.z);
    pylon.castShadow = true;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.35), steelMat);
    cross.position.set(pt.x, pt.y, pt.z);
    root.add(pylon, cross);
  }

  // Red-and-Gold Gondola Cabin!
  const gondolaCabin = new THREE.Group();
  const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 5), steelMat);
  hanger.position.y = 2.6;
  const cabinLower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 2.2), redMat);
  cabinLower.position.y = 0.8;
  cabinLower.castShadow = true;
  const cabinBand = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.2, 2.26), goldMat);
  cabinBand.position.y = 1.38;
  const cabinGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.9, 2.05),
    new THREE.MeshStandardMaterial({
      color: 0xb6e8ff,
      transparent: true,
      opacity: 0.55,
      roughness: 0.15,
    }),
  );
  cabinGlass.position.y = 1.88;
  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 2.3), redMat);
  cabinRoof.position.y = 2.4;
  gondolaCabin.add(hanger, cabinLower, cabinBand, cabinGlass, cabinRoof);
  gondolaCabin.position.copy(stationBottomPos).add(new THREE.Vector3(0, 0.5, 0));
  root.add(gondolaCabin);

  // Gondola ride animation state
  let gondolaRiding = false;
  let gondolaT = 0;
  let gondolaDir = 1; // 1 = going up, -1 = going down

  const startGondolaRide = (goingUp: boolean) => {
    if (gondolaRiding) return;
    gondolaRiding = true;
    gondolaDir = goingUp ? 1 : -1;
    gondolaT = goingUp ? 0 : 1;
    ctx.bus.emit('sfx', { name: 'bellNote', note: goingUp ? 3 : 0 });
    ctx.bus.emit('toast', {
      message: goingUp
        ? 'All aboard the Neunerköpfle Alpine Gondola! Enjoy the summit view!'
        : 'Gliding back down to the Valley Station…',
      duration: 3600,
    });
  };

  interactables.push({
    id: 'nk:gondola_up',
    label: 'Board Neunerköpfle Gondola (To Summit)',
    position: stationBottomPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 4.0,
    enabled: true,
    priority: 14,
    onInteract: () => startGondolaRide(true),
  });

  interactables.push({
    id: 'nk:gondola_down',
    label: 'Board Gondola (Back to Valley)',
    position: stationTopPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 4.0,
    enabled: true,
    priority: 12,
    onInteract: () => startGondolaRide(false),
  });

  // Iconic Giant Wooden Gipfelbuch (World's Largest Summit Register Book atop Neunerköpfle!)
  const bookPos = new THREE.Vector3(0, terrain.getHeight(0, -28), -28);
  const gipfelbuch = new THREE.Group();
  gipfelbuch.position.copy(bookPos);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 2.8), woodMat);
  plinth.position.y = 0.55;
  plinth.castShadow = true;
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xfff5db,
    emissive: 0xffd266,
    emissiveIntensity: 0.25,
    flatShading: true,
  });
  const leftPage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 2.5), pageMat);
  leftPage.position.set(-1.05, 1.45, 0);
  leftPage.rotation.z = -0.22;
  leftPage.rotation.x = 0.25;
  const rightPage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 2.5), pageMat);
  rightPage.position.set(1.05, 1.45, 0);
  rightPage.rotation.z = 0.22;
  rightPage.rotation.x = 0.25;
  const cover = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 2.65), woodMat);
  cover.position.set(0, 1.28, 0);
  cover.rotation.x = 0.25;
  const bookHalo = createGlowHalo(0xffe066, 4.2, 0.72);
  bookHalo.position.set(0, 2.2, 0);
  gipfelbuch.add(plinth, cover, leftPage, rightPage, bookHalo);
  root.add(gipfelbuch);
  collisions.add({
    type: 'box',
    minX: -2.2,
    maxX: 2.2,
    minY: bookPos.y,
    maxY: bookPos.y + 1.8,
    minZ: -29.5,
    maxZ: -26.5,
  });

  const gipfelbuchInteractable: Interactable = {
    id: 'nk:gipfelbuch',
    label: ctx.quests.getState().gipfelbuchSigned
      ? 'Admire Your Signature in the Gipfelbuch'
      : 'Sign the Giant Wooden Gipfelbuch!',
    position: bookPos.clone().add(new THREE.Vector3(0, 1.5, 1.5)),
    radius: 3.8,
    enabled: true,
    priority: 15,
    onInteract: () => {
      if (ctx.quests.signGipfelbuch()) {
        ctx.particles.emitSparkles(bookPos.clone().add(new THREE.Vector3(0, 2.4, 0)), 0xffe47a, 34);
        ctx.bus.emit('screenShake', { intensity: 0.22, duration: 0.2 });
        refreshState();
      } else {
        ctx.bus.emit('toast', {
          message: '“Seppi of Nesselwängler Zwergenwald — Frohe Weihnachten!” shines in golden ink.',
        });
      }
    },
  };
  interactables.push(gipfelbuchInteractable);

  // Bonus 5th Summit Beacon beside the Gipfelbuch
  const beaconShrine = createLanternShrine(true);
  beaconShrine.group.position.set(-5.8, terrain.getHeight(-5.8, -26), -26);
  root.add(beaconShrine.group);

  // Festive summit garlands flanking the Gipfelbuch
  root.add(
    createFestiveGarland(
      new THREE.Vector3(-6, bookPos.y + 3.2, -26),
      new THREE.Vector3(6, bookPos.y + 3.2, -26),
      1.1,
    ),
  );

  // 2 Wooden Sled Jump Ramps + 2 Warm Alpine Updrafts along the Panoramic Descent!
  const rampCoords: Array<[number, number]> = [
    [6, -6],
    [10, 12],
  ];
  const ramps = rampCoords.map(([rx, rz]) => {
    const ry = terrain.getHeight(rx, rz);
    const mesh = createWoodenSledRamp();
    mesh.position.set(rx, ry, rz);
    mesh.rotation.y = Math.PI; // Faces downhill (+Z)
    root.add(mesh);
    return new THREE.Vector3(rx, ry + 0.5, rz);
  });

  const updraftCoords: Array<[number, number]> = [
    [12, 2],
    [4, 20],
  ];
  const updrafts = updraftCoords.map(([ux, uz]) => {
    const uy = terrain.getHeight(ux, uz);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.12, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xb6ecff, transparent: true, opacity: 0.72 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(ux, uy + 0.8, uz);
    root.add(ring);
    return { mesh: ring, pos: new THREE.Vector3(ux, uy + 1.0, uz) };
  });

  // 2 Bonus Warmth Collectibles (Summit Star Pinecone & Gondola Cocoa Mug)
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
      radius: 2.4,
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

  addCollectible('nk_summit_pinecone', 'pinecone', 'Summit Star Pinecone', 11, -24);
  addCollectible('nk_valley_cocoa', 'cocoa', 'Gondolier’s Kinderpunsch', 14, 32);

  // Spruce forest on lower mountain flanks (treeline thins cleanly near the snowy peak!)
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 95; i++) {
    const angle = i * 2.39996;
    const r = 18 + Math.sqrt(i / 95) * 44;
    const x = Math.cos(angle) * r;
    const z = 8 + Math.sin(angle) * r;
    if (z < -12) continue; // Above snowy alpine treeline!
    if (Math.abs(x + 12) < 6.5) continue; // Keep gondola corridor clear!
    if (Math.abs(x - 7) < 8 && z > -14 && z < 28) continue; // Keep sled descent clear!
    if (Math.hypot(x, z - 36) < 10) continue;
    trees.push({
      x,
      y: terrain.getHeight(x, z),
      z,
      scale: 0.85 + ((i * 23) % 8) * 0.06,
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

  // Cozy alpine wildlife near valley station & summit rocks
  const wildlife = new AlpineWildlifeSystem(terrain, [
    { kind: 'hare', x: 10, z: 28 },
    { kind: 'hare', x: -8, z: -18 },
    { kind: 'robin', x: 4, z: -20 },
  ]);
  root.add(wildlife.group);

  const gnomes = spawnZoneGnomes('neunerkoepfle', terrain, root, interactables, ctx.bus, ctx.quests);

  // 5th Folklore Baddie: Schneesturm-Geist swirling across the snowy Neunerköpfle ridge!
  const baddie = new ZoneBaddie(
    {
      id: 'nk_schneesturm',
      kind: 'schneesturm',
      name: 'Schneesturm-Geist',
      home: [6, -18],
      patrolRadius: 6,
      aggroRadius: 22,
      chaseSpeed: 2.85,
      hitsToScare: 3,
      scareCry: 'Whoooosh! Too warm up here!',
    },
    terrain,
  );
  root.add(baddie.rig.root, baddie.effectsGroup);
  ctx.snowballs.registerTarget(baddie.asSnowballTarget(ctx.bus, ctx.particles));

  // v3.0 Summit & Valley Station set-dressing: sparkles, summit fence, boulders & warming brazier!
  const sparkles = new SnowSparkleField(terrain, 240, 50);
  const brazierPos = new THREE.Vector3(-4.5, terrain.getHeight(-4.5, 30), 30);
  const brazier = createFireBrazier(brazierPos, true);
  root.add(
    sparkles.points,
    brazier.group,
    createAlpineClutter(
      terrain,
      [
        [-14, -29, 1.5],
        [14, -28, 1.6],
        [16, 26, 1.3],
        [-20, 14, 1.4],
      ],
      [
        [-6, 36],
        [9, 36],
        [10, -26],
      ],
    ),
    createWoodenFenceRun(terrain, [
      [-9, -31],
      [-3, -32],
      [3, -32],
      [9, -31],
    ]),
  );

  const refreshState = () => {
    const s = ctx.quests.getState();
    beaconShrine.setLit(s.litBeacons.includes('neunerkoepfle'));
    gipfelbuchInteractable.label = s.gipfelbuchSigned
      ? 'Admire Your Signature in the Gipfelbuch'
      : 'Sign the Giant Wooden Gipfelbuch!';
    for (const c of collectibles) {
      const owned = s.collectedWarmthIds.includes(c.id);
      c.mesh.visible = !owned;
      c.interactable.enabled = !owned;
    }
  };
  refreshState();

  let rampCooldown = 0;

  return {
    id: 'neunerkoepfle',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    baddie,
    firePositions: [brazierPos],
    getCompassPoints: () =>
      buildZoneCompassPoints(
        'neunerkoepfle',
        gnomes,
        bookPos,
        'stamp_neunerkoepfle',
        bookPos,
        ctx.quests,
      ),
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      wildlife.update(dt, time, player.position, terrain);
      sparkles.update(time);
      brazier.update(time);
      if (rampCooldown > 0) rampCooldown -= dt;

      for (const c of collectibles) {
        if (c.mesh.visible) c.mesh.rotation.y = time * 1.8;
      }

      // Animate gondola cabin gently swaying (or carrying Seppi smoothly between valley & summit!)
      if (gondolaRiding) {
        gondolaT += gondolaDir * dt * 0.28;
        if (gondolaT >= 1) {
          gondolaT = 1;
          gondolaRiding = false;
          player.position.set(stationTopPos.x + 4.2, stationTopPos.y + 0.1, stationTopPos.z);
          player.velocity.set(0, 0, 0);
          ctx.bus.emit('toast', {
            message: 'Welcome to Neunerköpfle Summit! Sign the Giant Wooden Gipfelbuch ahead!',
          });
        } else if (gondolaT <= 0) {
          gondolaT = 0;
          gondolaRiding = false;
          player.position.set(stationBottomPos.x + 4.2, stationBottomPos.y + 0.1, stationBottomPos.z);
          player.velocity.set(0, 0, 0);
        } else {
          const ridePos = stationBottomPos
            .clone()
            .lerp(stationTopPos, gondolaT)
            .add(new THREE.Vector3(0, 1.5, 0));
          gondolaCabin.position.copy(ridePos);
          player.position.copy(ridePos).add(new THREE.Vector3(0, 0.35, 0));
          player.velocity.set(0, 0, 0);
          player.grounded = true;
        }
      } else {
        const restPos = gondolaT > 0.5 ? stationTopPos : stationBottomPos;
        gondolaCabin.position.copy(restPos).add(new THREE.Vector3(0, 0.65, 0));
      }
      gondolaCabin.rotation.z = Math.sin(time * 1.6) * 0.05;

      // Wooden sled jump ramp boost!
      if (rampCooldown <= 0) {
        for (const rPos of ramps) {
          if (player.position.distanceTo(rPos) < 2.6 && Math.hypot(player.velocity.x, player.velocity.z) > 3.5) {
            player.velocity.y = 10.2;
            player.grounded = false;
            rampCooldown = 0.9;
            ctx.bus.emit('sfx', { name: 'jump' });
            ctx.particles.emitSparkles(player.position.clone(), 0xe8f7ff, 14);
          }
        }
      }

      // Warm alpine updraft rings lift gliding Seppi smoothly!
      for (const u of updrafts) {
        u.mesh.position.y = u.pos.y + Math.sin(time * 3.5 + u.pos.x) * 0.25;
        if (player.position.distanceTo(u.pos) < 2.7) {
          player.velocity.y = Math.max(player.velocity.y, 7.6);
          player.grounded = false;
          player.stamina = Math.min(player.maxStamina, player.stamina + dt * 3);
        }
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
