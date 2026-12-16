import * as THREE from 'three';
import type { DecorationId, Interactable } from '../../types';
import type { HeightmapTerrain } from '../../world/HeightmapTerrain';
import type { EventBus } from '../../core/EventBus';
import type { QuestManager } from '../../gameplay/QuestManager';
import type { ParticleSystem } from '../../rendering/SnowTrailSystem';
import { disposeObjectTree } from '../../world/ZoneBase';

interface DecorEntry {
  id: DecorationId;
  group: THREE.Group;
  update?: (dt: number, time: number) => void;
  interactable?: Interactable;
}

function flatMat(color: number, roughness = 0.72, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    flatShading: true,
    emissive,
    emissiveIntensity,
  });
}

function buildCandyArch(terrain: HeightmapTerrain): DecorEntry {
  const g = new THREE.Group();
  const x = 0;
  const z = 14.5;
  const y = terrain.getHeight(x, z);
  g.position.set(x, y, z);

  const redMat = flatMat(0xd9383a, 0.5, 0x5c1112, 0.2);
  const whiteMat = flatMat(0xf8fbff, 0.55);
  const goldMat = flatMat(0xffd24c, 0.35, 0xffaa22, 0.75);

  for (const side of [-1, 1]) {
    const px = side * 2.55;
    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.19, 0.65, 8),
        s % 2 === 0 ? redMat : whiteMat,
      );
      seg.position.set(px, 0.32 + s * 0.65, 0);
      seg.castShadow = true;
      g.add(seg);
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.25, 8), goldMat);
    base.position.set(px, 0.12, 0);
    g.add(base);
  }

  // Curved candy-cane arch segments
  const archSegments = 11;
  for (let i = 0; i <= archSegments; i++) {
    const t = i / archSegments;
    const ang = Math.PI * (1 - t);
    const ax = Math.cos(ang) * 2.55;
    const ay = 3.9 + Math.sin(ang) * 1.45;
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 6),
      i % 2 === 0 ? redMat : whiteMat,
    );
    node.position.set(ax, ay, 0);
    g.add(node);
  }

  // Hanging central golden star
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
  star.position.set(0, 4.55, 0);
  g.add(star);

  return {
    id: 'candy_arch',
    group: g,
    update: (_dt, time) => {
      star.rotation.y = time * 1.8;
      star.position.y = 4.55 + Math.sin(time * 2.5) * 0.1;
    },
  };
}

function buildCocoaCart(
  terrain: HeightmapTerrain,
  quests: QuestManager,
  bus: EventBus,
  particles: ParticleSystem,
): DecorEntry {
  const g = new THREE.Group();
  const x = -5.8;
  const z = 5.0;
  const y = terrain.getHeight(x, z);
  g.position.set(x, y, z);
  g.rotation.y = 0.55;

  const woodMat = flatMat(0x7c4a26, 0.82);
  const redMat = flatMat(0xd63638, 0.65);
  const creamMat = flatMat(0xfff6e5, 0.72);
  const copperMat = flatMat(0xd98643, 0.38, 0x703914, 0.25);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 1.15), woodMat);
  counter.position.y = 0.72;
  counter.castShadow = true;
  g.add(counter);

  // Cute cart wheels
  for (const wx of [-0.75, 0.75]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 10), woodMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.32, 0.62);
    g.add(wheel);
  }

  // Posts + striped festive awning
  for (const px of [-0.95, 0.95]) {
    for (const pz of [-0.48, 0.48]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), woodMat);
      post.position.set(px, 1.8, pz);
      g.add(post);
    }
  }
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 1.45),
      i % 2 === 0 ? redMat : creamMat,
    );
    stripe.position.set(-0.92 + i * 0.46, 2.58, 0);
    stripe.rotation.x = 0.12;
    g.add(stripe);
  }

  // Steaming copper cocoa kettle + mugs
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.48, 8), copperMat);
  kettle.position.set(-0.42, 1.48, 0);
  g.add(kettle);

  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12 + i * 0.03, 6, 6), steamMat);
    puff.position.set(-0.42, 1.85 + i * 0.25, 0);
    g.add(puff);
    steamPuffs.push(puff);
  }

  for (const mx of [0.22, 0.56]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.18, 7), redMat);
    mug.position.set(mx, 1.34, 0.14);
    g.add(mug);
  }

  const interactable: Interactable = {
    id: 'decor:cocoa_cart',
    label: '☕ Sip Hot Cocoa & Treat Pet',
    position: new THREE.Vector3(x, y + 1.2, z),
    radius: 3.1,
    enabled: false,
    priority: 11,
    onInteract: () => {
      bus.emit('sfx', { name: 'companionMunch' });
      particles.emitSparkles(new THREE.Vector3(x, y + 1.8, z), 0xffe484, 18);
      const active = quests.companions.getActive();
      if (active && active.stage !== 'egg') {
        quests.companions.feed('hot_cocoa');
        bus.emit('toast', {
          message: `☕ Shared steaming Hot Cocoa with ${active.name}! So warm and cozy!`,
          duration: 3000,
        });
      } else {
        bus.emit('toast', {
          message: '☕ Sip! Warm Tyrolean Hot Cocoa fills you with holiday cheer!',
          duration: 2800,
        });
      }
    },
  };

  return {
    id: 'cocoa_cart',
    group: g,
    interactable,
    update: (_dt, time) => {
      for (let i = 0; i < steamPuffs.length; i++) {
        const phase = (time * 0.75 + i * 0.33) % 1;
        steamPuffs[i].position.y = 1.82 + phase * 0.75;
        steamPuffs[i].position.x = -0.42 + Math.sin(time * 2.4 + i) * 0.08;
        steamPuffs[i].scale.setScalar(0.75 + phase * 0.65);
      }
    },
  };
}

function buildSnowmanBand(terrain: HeightmapTerrain): DecorEntry {
  const g = new THREE.Group();
  const x = 7.6;
  const z = -1.6;
  const y = terrain.getHeight(x, z);
  g.position.set(x, y, z);
  g.rotation.y = -0.7;

  const snowMat = flatMat(0xf4f9ff, 0.85);
  const hatMat = flatMat(0x222633, 0.7);
  const brassMat = flatMat(0xf4c842, 0.32, 0xd99616, 0.35);
  const scarfColors = [0xd9383a, 0x2a8f6a, 0x4ca6e8];

  const bandMembers: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const sm = new THREE.Group();
    sm.position.set((i - 1) * 1.35, 0, i === 1 ? -0.35 : 0.15);
    const scale = i === 1 ? 1.05 : 0.88;
    sm.scale.setScalar(scale);

    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 7), snowMat);
    b1.position.y = 0.42;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 7), snowMat);
    b2.position.y = 0.98;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 7), snowMat);
    head.position.y = 1.42;
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.06, 5, 10),
      flatMat(scarfColors[i], 0.7),
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.22;

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 8), hatMat);
    brim.position.y = 1.62;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.28, 8), hatMat);
    top.position.y = 1.78;

    // Miniature golden Alpenhorn!
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 7), brassMat);
    horn.position.set(0.12, 1.32, 0.44);
    horn.rotation.x = Math.PI * 0.42;
    sm.add(b1, b2, head, scarf, brim, top, horn);
    g.add(sm);
    bandMembers.push(sm);
  }

  return {
    id: 'snowman_band',
    group: g,
    update: (_dt, time) => {
      for (let i = 0; i < bandMembers.length; i++) {
        bandMembers[i].rotation.z = Math.sin(time * 3.4 + i * 1.1) * 0.09;
        bandMembers[i].position.y = Math.abs(Math.sin(time * 3.4 + i * 1.1)) * 0.08;
      }
    },
  };
}

function buildFairyCanopy(terrain: HeightmapTerrain): DecorEntry {
  const g = new THREE.Group();
  const poles: [number, number][] = [
    [-7.5, -1.5],
    [7.5, -1.5],
    [7.5, -11.5],
    [-7.5, -11.5],
  ];
  const woodMat = flatMat(0x6b4428, 0.85);
  const bulbColors = [0xffd24c, 0xff6b7a, 0x7ce8ff, 0x6ff5a8];
  const bulbs: THREE.Mesh[] = [];

  const tops: THREE.Vector3[] = [];
  for (const [px, pz] of poles) {
    const py = terrain.getHeight(px, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 5.4, 7), woodMat);
    pole.position.set(px, py + 2.7, pz);
    g.add(pole);
    tops.push(new THREE.Vector3(px, py + 5.2, pz));
  }

  // Crisscrossing overhead fairy-light strands
  const pairs: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [0, 2],
    [1, 3],
  ];
  let idx = 0;
  for (const [a, b] of pairs) {
    const start = tops[a];
    const end = tops[b];
    const count = 9;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      p.y -= Math.sin(t * Math.PI) * 1.1;
      const col = bulbColors[idx++ % bulbColors.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 6, 6),
        new THREE.MeshBasicMaterial({ color: col }),
      );
      bulb.position.copy(p);
      g.add(bulb);
      bulbs.push(bulb);
    }
  }

  return {
    id: 'fairy_canopy',
    group: g,
    update: (_dt, time) => {
      for (let i = 0; i < bulbs.length; i++) {
        const s = 0.85 + Math.sin(time * 4.0 + i * 0.7) * 0.22;
        bulbs[i].scale.setScalar(s);
      }
    },
  };
}

function buildNutcrackers(terrain: HeightmapTerrain): DecorEntry {
  const g = new THREE.Group();
  const redMat = flatMat(0xc92a32, 0.65);
  const blueMat = flatMat(0x1f3a6d, 0.65);
  const goldMat = flatMat(0xf4c842, 0.32, 0xc98f18, 0.3);
  const blackMat = flatMat(0x1d1f26, 0.7);
  const peachMat = flatMat(0xf7cdb0, 0.72);
  const whiteMat = flatMat(0xfafcff, 0.82);

  const guards: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const gx = side * 3.6;
    const gz = -2.2;
    const gy = terrain.getHeight(gx, gz);
    const guard = new THREE.Group();
    guard.position.set(gx, gy, gz);
    guard.rotation.y = side * -0.18;

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.95), goldMat);
    base.position.y = 0.12;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.78, 0.36), blueMat);
    legs.position.y = 0.62;
    const coat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.88, 0.44), redMat);
    coat.position.y = 1.42;
    coat.castShadow = true;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.48), blackMat);
    belt.position.y = 1.1;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.52), goldMat);
    buckle.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.42), peachMat);
    head.position.y = 2.08;
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 6), whiteMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 1.84, 0.2);
    const shako = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.56, 8), blackMat);
    shako.position.y = 2.58;
    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
    badge.position.set(0, 2.6, 0.28);

    guard.add(base, legs, coat, belt, buckle, head, beard, shako, badge);
    g.add(guard);
    guards.push(guard);
  }

  return {
    id: 'nutcrackers',
    group: g,
    update: (_dt, time) => {
      for (let i = 0; i < guards.length; i++) {
        guards[i].rotation.z = Math.sin(time * 1.8 + i * Math.PI) * 0.025;
      }
    },
  };
}

function buildIceCarousel(terrain: HeightmapTerrain): DecorEntry {
  const g = new THREE.Group();
  const x = 8.4;
  const z = -13.6;
  const y = terrain.getHeight(x, z);
  g.position.set(x, y, z);

  const iceMat = flatMat(0x88e8ff, 0.25, 0x35a8d6, 0.45);
  const goldMat = flatMat(0xffe066, 0.3, 0xffb830, 0.65);

  const platform = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.32, 12), iceMat);
  platform.position.y = 0.16;
  g.add(platform);

  const spinner = new THREE.Group();
  spinner.position.y = 0.32;
  g.add(spinner);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.8, 8), iceMat);
  pillar.position.y = 1.4;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.05, 10), iceMat);
  roof.position.y = 3.25;
  const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
  topStar.position.y = 4.02;
  spinner.add(pillar, roof, topStar);

  const deerNodes: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const deer = new THREE.Group();
    deer.position.set(Math.cos(ang) * 1.45, 0.95, Math.sin(ang) * 1.45);
    deer.rotation.y = -ang;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 5), goldMat);
    pole.position.y = 0.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.82), iceMat);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.32), iceMat);
    head.position.set(0, 0.34, 0.42);
    const antlerL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.26, 4), goldMat);
    antlerL.position.set(-0.1, 0.54, 0.42);
    antlerL.rotation.z = 0.35;
    const antlerR = antlerL.clone();
    antlerR.position.x = 0.1;
    antlerR.rotation.z = -0.35;

    deer.add(pole, body, head, antlerL, antlerR);
    spinner.add(deer);
    deerNodes.push(deer);
  }

  return {
    id: 'ice_carousel',
    group: g,
    update: (dt, time) => {
      spinner.rotation.y += dt * 0.55;
      for (let i = 0; i < deerNodes.length; i++) {
        deerNodes[i].position.y = 0.95 + Math.sin(time * 2.6 + i * 2.1) * 0.22;
      }
    },
  };
}

function buildPetPlayground(terrain: HeightmapTerrain): DecorEntry {
  const g = new THREE.Group();
  const x = -9.6;
  const z = -3.8;
  const y = terrain.getHeight(x, z);
  g.position.set(x, y, z);

  const woodMat = flatMat(0x9a6539, 0.82);
  const pillowRed = flatMat(0xd94854, 0.78);
  const pillowGold = flatMat(0xf4c842, 0.75);
  const ballMat = flatMat(0xffe066, 0.3, 0xffaa22, 0.65);

  // Mini wooden agility ramp
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 2.2), woodMat);
  ramp.position.set(-0.8, 0.42, 0);
  ramp.rotation.x = -0.28;
  const rampEnd = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.3), woodMat);
  rampEnd.position.set(-0.8, 0.74, -1.55);
  g.add(ramp, rampEnd);

  // Plush cozy cushions for napping Waldfreunde
  const cushion1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.22, 10), pillowRed);
  cushion1.position.set(0.95, 0.11, 0.45);
  const cushion2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.2, 10), pillowGold);
  cushion2.position.set(1.25, 0.1, -0.75);
  g.add(cushion1, cushion2);

  // Bouncy glowing star-ball
  const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), ballMat);
  ball.position.set(0.2, 0.34, 0.95);
  g.add(ball);

  return {
    id: 'pet_playground',
    group: g,
    update: (_dt, time) => {
      ball.position.y = 0.34 + Math.abs(Math.sin(time * 3.1)) * 0.42;
      ball.rotation.y = time * 2.2;
      ball.rotation.x = time * 1.4;
    },
  };
}

function buildAuroraFountain(terrain: HeightmapTerrain): DecorEntry {
  const g = new THREE.Group();
  const x = -5.8;
  const z = -11.5;
  const y = terrain.getHeight(x, z);
  g.position.set(x, y, z);

  const iceMat = flatMat(0x9eeeff, 0.22, 0x3b8fb8, 0.35);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.6, 0.55, 12), iceMat);
  basin.position.y = 0.28;
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.8, 0.9, 10), iceMat);
  tier2.position.y = 1.05;
  g.add(basin, tier2);

  const jetMat = new THREE.MeshBasicMaterial({
    color: 0x7ce8ff,
    transparent: true,
    opacity: 0.72,
  });
  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 8, 1, true), jetMat);
  jet.position.y = 2.6;
  jet.rotation.x = Math.PI;
  g.add(jet);

  const orbs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe484 }),
    );
    g.add(orb);
    orbs.push(orb);
  }

  const tmpColor = new THREE.Color();
  return {
    id: 'aurora_fountain',
    group: g,
    update: (_dt, time) => {
      const hue = (time * 0.14) % 1;
      tmpColor.setHSL(hue, 0.78, 0.65);
      jetMat.color.copy(tmpColor);
      jet.rotation.y = time * 1.5;
      for (let i = 0; i < orbs.length; i++) {
        const ang = time * 1.9 + (i / orbs.length) * Math.PI * 2;
        const h = 1.4 + ((time * 0.8 + i / orbs.length) % 1) * 2.6;
        const r = 0.45 + (h - 1.4) * 0.36;
        orbs[i].position.set(Math.cos(ang) * r, h, Math.sin(ang) * r);
        (orbs[i].material as THREE.MeshBasicMaterial).color.setHSL(
          (hue + i * 0.14) % 1,
          0.85,
          0.7,
        );
      }
    },
  };
}

/** Cute festive noticeboard in Zwergenwald that opens the 🎁 Shop & Decor tab directly. */
export function createDecorShopBoard(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = flatMat(0x7c4c29, 0.82);
  const goldMat = flatMat(0xffd24c, 0.35, 0xffaa22, 0.55);
  const redMat = flatMat(0xd9383a, 0.6);

  for (const sx of [-0.55, 0.55]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.0, 6), woodMat);
    post.position.set(sx, 1.0, 0);
    g.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 0.14), woodMat);
  board.position.set(0, 1.45, 0);
  board.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 0.22), redMat);
  trim.position.set(0, 1.98, 0);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), goldMat);
  star.position.set(0, 2.28, 0);
  const giftIcon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.18), redMat);
  giftIcon.position.set(0, 1.45, 0.05);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.2), goldMat);
  ribbon.position.set(0, 1.45, 0.05);
  g.add(board, trim, star, giftIcon, ribbon);
  return g;
}

/**
 * Manages the 8 customizable animated Christmas decorations in the Zwergenwald Clearing.
 */
export class ClearingDecorations {
  public readonly group = new THREE.Group();
  private readonly entries = new Map<DecorationId, DecorEntry>();

  constructor(
    terrain: HeightmapTerrain,
    quests: QuestManager,
    bus: EventBus,
    particles: ParticleSystem,
    interactables: Interactable[],
  ) {
    const list: DecorEntry[] = [
      buildCandyArch(terrain),
      buildCocoaCart(terrain, quests, bus, particles),
      buildSnowmanBand(terrain),
      buildFairyCanopy(terrain),
      buildNutcrackers(terrain),
      buildIceCarousel(terrain),
      buildPetPlayground(terrain),
      buildAuroraFountain(terrain),
    ];

    for (const entry of list) {
      entry.group.visible = false;
      this.group.add(entry.group);
      this.entries.set(entry.id, entry);
      if (entry.interactable) {
        interactables.push(entry.interactable);
      }
    }
  }

  refresh(enabledIds: readonly DecorationId[]): void {
    const set = new Set<DecorationId>(enabledIds);
    for (const [id, entry] of this.entries.entries()) {
      const active = set.has(id);
      entry.group.visible = active;
      if (entry.interactable) {
        entry.interactable.enabled = active;
      }
    }
  }

  getVisibleCount(): number {
    let n = 0;
    for (const entry of this.entries.values()) {
      if (entry.group.visible) n++;
    }
    return n;
  }

  update(dt: number, time: number): void {
    for (const entry of this.entries.values()) {
      if (entry.group.visible && entry.update) {
        entry.update(dt, time);
      }
    }
  }

  dispose(): void {
    disposeObjectTree(this.group);
  }
}
