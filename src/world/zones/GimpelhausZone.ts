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
  getStoneMasonryTexture,
  getTimberPlankTexture,
} from '../../assets/CanvasTextures';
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
import {
  animateZoneGnomes,
  attachTrailStampPost,
  buildZoneCompassPoints,
  disposeObjectTree,
  spawnZoneGnomes,
  type ZoneBuildContext,
  type ZoneInstance,
} from '../ZoneBase';
import { createBrassPitonMesh, createMountainTrailArch } from './RoteFluehZone';
import type { Interactable, SurfaceType, VistaZone } from '../../types';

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

function createGimpelhausHut(): THREE.Group {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({
    color: 0xa6b0bc,
    map: getStoneMasonryTexture(),
    roughness: 0.9,
  });
  const timber = new THREE.MeshStandardMaterial({
    color: 0xa67448,
    map: getTimberPlankTexture(),
    roughness: 0.84,
  });
  const snowRoof = flat(0xf3f9ff, 0.72);
  const winGlow = flat(0xffdf80, 0.2, 0xffaa2c, 1.9);

  const base = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.4, 6.2), stone);
  base.position.y = 1.2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.1, 5.8), timber);
  upper.position.y = 3.45;
  upper.castShadow = true;
  g.add(upper);

  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.34, 4.3), snowRoof);
    slope.position.set(0, 5.45, side * 1.65);
    slope.rotation.x = side * 0.56;
    slope.castShadow = true;
    g.add(slope);
  }

  for (const wx of [-2.4, 0, 2.4]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 0.14), winGlow);
    w.position.set(wx, 3.45, 2.94);
    g.add(w);
  }
  for (const wx of [-2.2, 2.2]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.14), winGlow);
    w.position.set(wx, 1.45, 3.12);
    g.add(w);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.95, 0.16), flat(0x4d2d18, 0.88));
  door.position.set(0, 0.98, 3.14);
  g.add(door);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.5, 0.95), stone);
  chimney.position.set(2.8, 6.3, -0.8);
  g.add(chimney);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.28, 3.6), timber);
  deck.position.set(0, 0.14, 4.7);
  deck.receiveShadow = true;
  g.add(deck);

  const hutLight = new THREE.PointLight(0xffb64c, 2.5, 16, 1.5);
  hutLight.position.set(0, 3.0, 5.2);
  g.add(hutLight);

  return g;
}

function createObservatoryDome(): { group: THREE.Group; turret: THREE.Group } {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({
    color: 0x7a8ca6,
    map: getStoneMasonryTexture(),
    roughness: 0.85,
  });
  const brass = flat(0xd9a938, 0.36, 0x6b4b08, 0.22);
  const domeMat = flat(0x28436e, 0.42, 0x162b4d, 0.35);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 3.6, 12), stone);
  tower.position.y = 1.8;
  tower.castShadow = true;
  group.add(tower);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.16, 6, 18), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 3.65;
  group.add(ring);

  const turret = new THREE.Group();
  turret.position.y = 3.65;

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    domeMat,
  );
  turret.add(dome);

  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 4.4, 10), brass);
  scope.position.set(0, 1.95, 2.1);
  scope.rotation.x = 0.85;
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.22, 10),
    flat(0x9ceeff, 0.15, 0x55d8ff, 1.4),
  );
  lens.position.set(0, 3.35, 3.72);
  lens.rotation.x = 0.85;
  turret.add(scope, lens);

  const starFinial = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.35, 0),
    flat(0xffe577, 0.2, 0xffc633, 2.0),
  );
  starFinial.position.y = 3.45;
  turret.add(starFinial);

  group.add(turret);
  return { group, turret };
}

function createAuroraSkyBridge(): THREE.Group {
  const g = new THREE.Group();
  const wood = flat(0x734a2b, 0.86);
  const rail = flat(0x4f321c, 0.88);
  const snow = flat(0xf2f9ff, 0.72);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.36, 14.5), wood);
  deck.position.set(0, 0.18, -2);
  deck.receiveShadow = true;
  g.add(deck);

  for (const sx of [-2.15, 2.15]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.92, 14.2), rail);
    beam.position.set(sx, 0.82, -2);
    g.add(beam);
    for (let pz = -8.5; pz <= 4.5; pz += 3.25) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 0.24), rail);
      post.position.set(sx, 1.0, pz);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        flat(0x9bf5df, 0.2, 0x52e0ba, 1.8),
      );
      orb.position.set(sx, 1.92, pz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), snow);
      cap.position.set(sx, 1.75, pz);
      g.add(post, cap, orb);
    }
  }
  return g;
}

function createGimpelSpires(): THREE.Group {
  const g = new THREE.Group();
  const rock = flat(0x4a5b75, 0.9);
  const snow = flat(0xedf6ff, 0.75);
  const peaks: [number, number, number, number, number][] = [
    [-16, -44, 14, 34, 0.2],
    [0, -49, 17, 42, -0.1],
    [18, -43, 13, 31, 0.3],
  ];
  for (const [x, z, r, h, rot] of peaks) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), rock);
    peak.position.set(x, h * 0.45, z);
    peak.rotation.y = rot;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.36, 6), snow);
    cap.position.set(x, h * 0.78, z);
    cap.rotation.y = rot;
    g.add(peak, cap);
  }
  return g;
}

interface ConstellationRig {
  pedestalPos: THREE.Vector3;
  pedestalGem: THREE.MeshStandardMaterial;
  skyGroup: THREE.Group;
  halo: THREE.Sprite;
  lit: boolean;
  name: string;
  interactable: Interactable;
}

function createStarlightPedestalAndConstellation(
  pos: THREE.Vector3,
  starOffsets: [number, number, number][],
): {
  pedestal: THREE.Group;
  pedestalGem: THREE.MeshStandardMaterial;
  skyGroup: THREE.Group;
  halo: THREE.Sprite;
} {
  const pedestal = new THREE.Group();
  pedestal.position.copy(pos);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.25, 8), flat(0x526178, 0.85));
  base.position.y = 0.62;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 6, 12), flat(0xe5b842, 0.35));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.28;
  const pedestalGem = flat(0x7090c8, 0.22, 0x385896, 0.7);
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), pedestalGem);
  orb.position.y = 1.7;
  const halo = createGlowHalo(0x7fb4ff, 2.4, 0.42);
  halo.position.y = 1.7;
  pedestal.add(base, ring, orb, halo);

  const skyGroup = new THREE.Group();
  skyGroup.position.set(pos.x, pos.y + 11.2, pos.z - 4.5);
  skyGroup.visible = false;

  const starMat = flat(0xfff4b8, 0.15, 0xffd24d, 2.3);
  const points: THREE.Vector3[] = [];
  for (const [sx, sy, sz] of starOffsets) {
    const v = new THREE.Vector3(sx, sy, sz);
    points.push(v);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starMat);
    star.position.copy(v);
    const sh = createGlowHalo(0xffe07d, 2.1, 0.75);
    sh.position.copy(v);
    skyGroup.add(star, sh);
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xffe88c,
    transparent: true,
    opacity: 0.88,
  });
  skyGroup.add(new THREE.Line(lineGeo, lineMat));

  return { pedestal, pedestalGem, skyGroup, halo };
}

export function buildGimpelhausZone(ctx: ZoneBuildContext): ZoneInstance {
  const root = new THREE.Group();
  const size = 138;

  const heightFn = (x: number, z: number): number => {
    const gentleSlope = z < -18 ? (-z - 18) * 0.24 : 0;
    const southRise = z > 24 ? (z - 24) * 0.1 : 0;
    const wave = Math.sin(x * 0.065) * Math.cos(z * 0.065) * 0.45;
    const plazaFlat = Math.hypot(x, z - 2) < 22 ? 0.25 : 1.0;
    const edgeWall = Math.max(0, Math.abs(x) - 42) * 0.45;
    return gentleSlope + southRise + wave * plazaFlat + edgeWall;
  };

  const surfaceFn = (x: number, z: number): SurfaceType => {
    if (Math.abs(x) < 2.6 && z > -10 && z < 6) return 'wood';
    if (Math.abs(x) < 3.4 && z >= 6 && z < 34) return 'path';
    if (Math.abs(x) > 38) return 'rock';
    return 'snow';
  };

  const terrain = new HeightmapTerrain(size, heightFn, surfaceFn);
  root.add(terrain.createMesh(84, ctx.snowTrails.texture));

  const collisions = new CollisionWorld(size);
  const interactables: Interactable[] = [];

  root.add(createAlpineMountainRing(126));
  root.add(createGimpelSpires());

  // Shimmering overhead Aurora Ribbons
  const auroraRibbons: THREE.Mesh[] = [];
  const ribbonColors = [0x46e8b8, 0x7ed4ff, 0xd496ff];
  for (let i = 0; i < 3; i++) {
    const ribbon = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 4.2, 12, 1),
      new THREE.MeshBasicMaterial({
        color: ribbonColors[i],
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ribbon.position.set((i - 1) * 10, 25 + i * 2.4, -22 - i * 4);
    ribbon.rotation.x = 0.22;
    root.add(ribbon);
    auroraRibbons.push(ribbon);
  }

  // Gimpelhaus Mountain Hut with chimney smoke
  const hutY = terrain.getHeight(13.5, 9.5);
  const hut = createGimpelhausHut();
  hut.position.set(13.5, hutY, 9.5);
  hut.rotation.y = -0.52;
  root.add(hut);
  collisions.add({
    type: 'cylinder',
    x: 13.5,
    z: 9.5,
    radius: 4.8,
    minY: hutY,
    maxY: hutY + 6.5,
    id: 'gimpelhaus_hut',
  });

  const smoke = new ChimneySmokeSystem([
    hut.position.clone().add(new THREE.Vector3(2.4, 7.6, -1.6)),
  ]);
  root.add(smoke.group);

  // Brass-Domed Observatory Tower
  const obsY = terrain.getHeight(-12.5, -11.5);
  const observatory = createObservatoryDome();
  observatory.group.position.set(-12.5, obsY, -11.5);
  root.add(observatory.group);
  collisions.add({
    type: 'cylinder',
    x: -12.5,
    z: -11.5,
    radius: 3.8,
    minY: obsY,
    maxY: obsY + 7.5,
    id: 'observatory_tower',
  });

  // Aurora Sky-Bridge
  const bridge = createAuroraSkyBridge();
  bridge.position.set(0, terrain.getHeight(0, -2), 0);
  root.add(bridge);

  root.add(
    createFestiveGarland(
      new THREE.Vector3(2.3, terrain.getHeight(2.3, 4.2) + 2.2, 4.2),
      new THREE.Vector3(9.2, terrain.getHeight(9.2, 7.2) + 3.6, 7.2),
      0.9,
    ),
  );

  // Carved Trail Signpost at southern entry
  const signY = terrain.getHeight(-4.0, 29.0);
  const signpost = createTrailSignpost('Gimpelhaus', 'Starlight Observatory');
  signpost.frostShell.visible = false;
  signpost.group.position.set(-4.0, signY, 29.0);
  signpost.group.rotation.y = 0.22;
  root.add(signpost.group);
  collisions.add({
    type: 'cylinder',
    x: -4.0,
    z: 29.0,
    radius: 0.6,
    minY: signY,
    maxY: signY + 3.2,
  });
  interactables.push({
    id: 'gh_signpost',
    label: 'Open Carved Trail Signpost (Travel)',
    position: signpost.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
    radius: 3.4,
    enabled: true,
    onInteract: () => ctx.bus.emit('openTrailSign', undefined),
  });

  // Bonus Observatory Beacon
  const beaconPos = new THREE.Vector3(0, terrain.getHeight(0, -11.5), -11.5);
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

  // 3 Stargazing Pedestals + Giant Christmas Constellations
  const constellationDefs: {
    name: string;
    pos: [number, number];
    stars: [number, number, number][];
  }[] = [
    {
      name: 'The Alpine Star',
      pos: [-10.0, 1.5],
      stars: [
        [0, 3.2, 0],
        [0.9, 1.0, 0],
        [2.8, 1.0, 0],
        [1.2, -0.4, 0],
        [1.8, -2.4, 0],
        [0, -1.2, 0],
        [-1.8, -2.4, 0],
        [-1.2, -0.4, 0],
        [-2.8, 1.0, 0],
        [-0.9, 1.0, 0],
        [0, 3.2, 0],
      ],
    },
    {
      name: 'The Sledding Bear',
      pos: [0.0, -18.5],
      stars: [
        [-3.4, 0.4, 0],
        [-2.0, 1.4, 0],
        [-0.6, 1.1, 0],
        [0.8, 0.2, 0],
        [1.2, -1.2, 0],
        [3.0, -1.0, 0],
        [3.3, 0.6, 0],
        [0.8, 0.2, 0],
      ],
    },
    {
      name: 'The Golden Tatzelwurm',
      pos: [10.0, -5.5],
      stars: [
        [-3.2, -0.8, 0],
        [-1.8, 0.8, 0],
        [-0.4, 0.1, 0],
        [1.0, 1.5, 0],
        [2.5, 1.2, 0],
        [3.3, 0.2, 0],
        [2.2, -0.8, 0],
      ],
    },
  ];

  const constellations: ConstellationRig[] = [];

  const setConstellationVisual = (c: ConstellationRig, lit: boolean) => {
    c.lit = lit;
    c.skyGroup.visible = lit;
    c.pedestalGem.color.setHex(lit ? 0xffe47a : 0x7090c8);
    c.pedestalGem.emissive.setHex(lit ? 0xffbf33 : 0x385896);
    c.pedestalGem.emissiveIntensity = lit ? 1.9 : 0.7;
    (c.halo.material as THREE.SpriteMaterial).color.setHex(lit ? 0xffdc6b : 0x7fb4ff);
    (c.halo.material as THREE.SpriteMaterial).opacity = lit ? 0.88 : 0.42;
    c.interactable.enabled = !lit;
  };

  const wakeConstellation = (idx: number, viaHorn: boolean) => {
    const c = constellations[idx];
    if (!c || c.lit) return;
    setConstellationVisual(c, true);

    ctx.bus.emit('sfx', { name: 'bellChime', note: idx % 4 });
    ctx.particles.emitSparkles(
      c.pedestalPos.clone().add(new THREE.Vector3(0, 1.9, 0)),
      0xffe885,
      26,
    );

    // Gentle balanced Aurora shimmer bonus across all 5 elemental affinities!
    const activePet = ctx.quests.companions.getActive();
    if (activePet && activePet.stage !== 'egg') {
      activePet.affinities.forest += 3;
      activePet.affinities.frost += 3;
      activePet.affinities.water += 3;
      activePet.affinities.sky += 4;
      activePet.affinities.cozy += 3;
      ctx.quests.companions.addGrowthPoints(8);
    }

    const doneCount = constellations.filter((item) => item.lit).length;
    if (doneCount >= constellations.length) {
      shrine.setLit(true);
      ctx.quests.lightBeacon('gimpelhaus');
      ctx.bus.emit('toast', {
        message: '✨ All 3 Christmas Constellations illuminated! Gimpelhaus Observatory shines!',
        duration: 4200,
      });
    } else {
      ctx.bus.emit('toast', {
        message: viaHorn
          ? `🎺 ${c.name} lit up in the sky! (${doneCount}/3 constellations)`
          : `✨ ${c.name} awakened! (${doneCount}/3 constellations)`,
        duration: 3000,
      });
    }
  };

  constellationDefs.forEach((def, idx) => {
    const pos = new THREE.Vector3(def.pos[0], terrain.getHeight(def.pos[0], def.pos[1]), def.pos[1]);
    const built = createStarlightPedestalAndConstellation(pos, def.stars);
    root.add(built.pedestal, built.skyGroup);
    collisions.add({
      type: 'cylinder',
      x: pos.x,
      z: pos.z,
      radius: 0.7,
      minY: pos.y,
      maxY: pos.y + 2.2,
    });

    const it: Interactable = {
      id: `gh_constellation_${idx}`,
      label: ctx.quests.getState().unlockedItems.alpenhorn
        ? `Awaken ${def.name} (or blow 🎺 Horn)`
        : `Awaken ${def.name} Constellation`,
      position: pos.clone().add(new THREE.Vector3(0, 1.5, 0)),
      radius: 3.6,
      enabled: true,
      onInteract: () => wakeConstellation(idx, false),
    };
    interactables.push(it);
    constellations.push({
      pedestalPos: pos,
      pedestalGem: built.pedestalGem,
      skyGroup: built.skyGroup,
      halo: built.halo,
      lit: false,
      name: def.name,
      interactable: it,
    });
  });

  // Trail Stamp Post on the starlight observatory terrace
  const stampPos = new THREE.Vector3(-8.0, terrain.getHeight(-8.0, 13.5), 13.5);
  const stampPost = attachTrailStampPost(
    'stamp_gimpelhaus',
    'Gimpelhaus Starlight Stamp',
    -8.0,
    13.5,
    terrain,
    root,
    interactables,
    ctx,
  );

  // Starlight Cinnamon Cocoa warmth collectible near Rosi's fireplace deck
  const cocoaPos = new THREE.Vector3(15.5, terrain.getHeight(15.5, 19.5), 19.5);
  const cocoaMesh = createWarmthCollectible('cocoa');
  cocoaMesh.position.copy(cocoaPos);
  root.add(cocoaMesh);
  const cocoaInteractable: Interactable = {
    id: 'gh_star_cocoa',
    label: 'Drink Starlight Cinnamon Cocoa (+Warmth)',
    position: cocoaPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
    radius: 2.6,
    enabled: true,
    onInteract: () => {
      if (ctx.quests.collectWarmth('gh_star_cocoa', 'Starlight Cinnamon Cocoa')) {
        cocoaMesh.visible = false;
        cocoaInteractable.enabled = false;
        ctx.particles.emitSparkles(
          cocoaPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
          0xffd266,
          20,
        );
      }
    },
  };
  interactables.push(cocoaInteractable);

  // Rote Flüh Trailhead Arch (behind the Observatory & north-east ridge!)
  const rfArchPos = new THREE.Vector3(13.5, terrain.getHeight(13.5, -22.0), -22.0);
  const rfTrailArch = createMountainTrailArch(0xe87b65);
  rfTrailArch.position.copy(rfArchPos);
  rfTrailArch.rotation.y = -0.32;
  root.add(rfTrailArch);
  interactables.push({
    id: 'gh_rote_flueh_gate',
    label: '🏔️ Hike Trail to Rote Flüh Peak',
    position: rfArchPos.clone().add(new THREE.Vector3(0, 1.8, 0)),
    radius: 3.8,
    enabled: true,
    priority: 12,
    onInteract: () => {
      ctx.quests.unlockRoteFlueh();
      ctx.bus.emit('travelToZone', { zone: 'rote_flueh' });
    },
  });

  // Brass Piton #3 sparkling beside the Rote Flüh Trailhead path!
  const ghPitonPos = new THREE.Vector3(11.0, terrain.getHeight(11.0, -16.8), -16.8);
  const ghPitonMesh = createBrassPitonMesh();
  ghPitonMesh.position.copy(ghPitonPos);
  root.add(ghPitonMesh);
  const ghPitonInteractable: Interactable = {
    id: 'piton:piton_gh_trailhead',
    label: 'Pick up Trailhead Brass Piton ⛏️',
    position: ghPitonPos.clone().add(new THREE.Vector3(0, 0.85, 0)),
    radius: 2.8,
    enabled: true,
    priority: 14,
    onInteract: () => {
      if (ctx.quests.collectPiton('piton_gh_trailhead')) {
        ghPitonMesh.visible = false;
        ghPitonInteractable.enabled = false;
        ctx.particles.emitSparkles(ghPitonPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xffdc66, 22);
      }
    },
  };
  interactables.push(ghPitonInteractable);

  // Cozy crackling fireplace deck braziers & festive snowman
  const brazierPositions = [
    new THREE.Vector3(9.8, terrain.getHeight(9.8, 14.5), 14.5),
    new THREE.Vector3(-5.5, terrain.getHeight(-5.5, 22.0), 22.0),
    new THREE.Vector3(4.5, terrain.getHeight(4.5, -10.5), -10.5),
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
  const snowY = terrain.getHeight(-11.5, 21.5);
  snowman.position.set(-11.5, snowY, 21.5);
  snowman.rotation.y = 0.6;
  root.add(snowman);
  collisions.add({
    type: 'cylinder',
    x: -11.5,
    z: 21.5,
    radius: 0.85,
    minY: snowY,
    maxY: snowY + 2.5,
  });

  // High-altitude snowy spruce ring framing the observatory
  const trees: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 110; i++) {
    const ang = i * 2.39996;
    const r = 24 + Math.sqrt(i / 110) * 30;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r + 4;
    if (Math.abs(x) < 19 && z > -24 && z < 34) continue;
    const y = terrain.getHeight(x, z);
    trees.push({
      x,
      y,
      z,
      scale: 0.8 + ((i * 11) % 7) * 0.08,
      rot: i * 1.3,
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
        [-20, 16, 1.2],
        [22, 18, 1.15],
        [-21, -2, 1.25],
      ],
      [
        [-9, 24],
        [10, 24],
        [14, -12],
      ],
    ),
  );

  const sparkles = new SnowSparkleField(terrain, 180, 44);
  root.add(sparkles.points);

  // Spawn Sternen-Lukas & Rosi (Peaceful Sanctuary: zero chasing baddies!)
  const gnomes = spawnZoneGnomes('gimpelhaus', terrain, root, interactables, ctx.bus, ctx.quests);

  const vistaZones: VistaZone[] = [
    {
      id: 'gh_bridge_vista',
      center: new THREE.Vector3(0, terrain.getHeight(0, -2), -2),
      radius: 9.5,
      cameraOffset: new THREE.Vector3(0, 6.2, 13.5),
      fov: 62,
    },
    {
      id: 'gh_hut_vista',
      center: new THREE.Vector3(10, terrain.getHeight(10, 14), 14),
      radius: 8,
      cameraOffset: new THREE.Vector3(-4, 5.2, 11.5),
      fov: 56,
    },
  ];

  const refreshState = () => {
    const s = ctx.quests.getState();
    const lit = s.litBeacons.includes('gimpelhaus');
    shrine.setLit(lit);
    constellations.forEach((c) => {
      if (lit) {
        setConstellationVisual(c, true);
      } else {
        setConstellationVisual(c, c.lit);
      }
    });
    const hasCocoa = s.collectedWarmthIds.includes('gh_star_cocoa');
    cocoaMesh.visible = !hasCocoa;
    cocoaInteractable.enabled = !hasCocoa;
    const hasGhPiton = s.pitonsFoundIds.includes('piton_gh_trailhead');
    ghPitonMesh.visible = !hasGhPiton;
    ghPitonInteractable.enabled = !hasGhPiton;
    stampPost.refresh();
  };
  refreshState();

  return {
    id: 'gimpelhaus',
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    firePositions: brazierPositions,
    getCompassPoints: () => {
      const pts = buildZoneCompassPoints(
        'gimpelhaus',
        gnomes,
        beaconPos,
        'stamp_gimpelhaus',
        stampPos,
        ctx.quests,
      );
      if (!ctx.quests.getState().pitonsFoundIds.includes('piton_gh_trailhead')) {
        pts.push({
          id: 'piton:piton_gh_trailhead',
          kind: 'stamp',
          label: 'Trailhead Brass Piton',
          position: ghPitonPos,
        });
      }
      return pts;
    },
    onAlpenhornBlow(origin: THREE.Vector3) {
      for (let i = 0; i < constellations.length; i++) {
        if (!constellations[i].lit && constellations[i].pedestalPos.distanceTo(origin) < 14.0) {
          wakeConstellation(i, true);
        }
      }
    },
    refreshState,
    update(dt, time, player) {
      animateZoneGnomes(gnomes, dt, time, player.position);
      smoke.update(dt, time);
      sparkles.update(time);
      for (const b of braziers) b.update(time);
      observatory.turret.rotation.y = Math.sin(time * 0.25) * 0.85;
      stampPost.orb.rotation.y = time * 1.8;
      if (cocoaMesh.visible) {
        cocoaMesh.rotation.y = time * 1.6;
        cocoaMesh.position.y = cocoaPos.y + Math.sin(time * 2.4) * 0.14;
      }
      if (ghPitonMesh.visible) {
        ghPitonMesh.rotation.y = time * 2.1;
        ghPitonMesh.position.y = ghPitonPos.y + Math.sin(time * 2.8) * 0.12;
      }
      for (let i = 0; i < auroraRibbons.length; i++) {
        auroraRibbons[i].position.y = 25 + i * 2.4 + Math.sin(time * 0.7 + i * 1.4) * 1.2;
        auroraRibbons[i].rotation.z = Math.sin(time * 0.35 + i) * 0.08;
      }
      for (let i = 0; i < constellations.length; i++) {
        const c = constellations[i];
        if (c.lit) {
          c.skyGroup.position.y = c.pedestalPos.y + 11.2 + Math.sin(time * 1.4 + i) * 0.35;
        }
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
