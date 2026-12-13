import * as THREE from 'three';
import { HeightmapTerrain } from '../HeightmapTerrain';
import { CollisionWorld } from '../CollisionWorld';
import { createFireBrazier } from '../../assets/builders/AlpineProps';
import { createGlowHalo } from '../../assets/builders/CozyDetails';
import { createLebkuchenStar } from '../../assets/builders/WorldMeshes';
import { TRAIL_STAMPS } from '../../data/wardrobe';
import { disposeObjectTree, type ZoneBuildContext, type ZoneInstance } from '../ZoneBase';
import type { Interactable, VistaZone, ZoneId } from '../../types';

const flat = (color: number, roughness = 0.85, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });

export type InteriorId =
  | 'opa_cottage'
  | 'klara_bakery'
  | 'graen_sennerei'
  | 'schattwald_workshop';

/**
 * Builds enterable cozy Tyrolean interiors:
 * - opa_cottage: Opa Wastl's Tree-Stump Cottage (Zwergenwald)
 * - klara_bakery: Klara's Lebkuchen Bakery (Tannheim)
 * - graen_sennerei: Sennerin Frieda's Tyrolean Sennerei Dairy (Grän Alm)
 * - schattwald_workshop: Meister Kaspar's Gnome Toymaker Workshop (Schattwald)
 */
export function buildInteriorScene(
  interiorId: InteriorId,
  returnZone: ZoneId,
  ctx: ZoneBuildContext,
): ZoneInstance {
  const isCottage = interiorId === 'opa_cottage';
  const isBakery = interiorId === 'klara_bakery';
  const isSennerei = interiorId === 'graen_sennerei';
  const isWorkshop = interiorId === 'schattwald_workshop';
  const size = 24;
  const root = new THREE.Group();

  const terrain = new HeightmapTerrain(
    size,
    () => 0,
    () => 'wood',
  );

  const collisions = new CollisionWorld(16);
  const interactables: Interactable[] = [];
  const vistaZones: VistaZone[] = [
    {
      id: `interior_${interiorId}_cam`,
      center: new THREE.Vector3(0, 0, 0),
      radius: 16,
      cameraOffset: new THREE.Vector3(0, 7.6, 10.6),
      fov: 46,
    },
  ];

  // Warm plank floor + circular/rectangular timber walls
  const floor = new THREE.Mesh(
    isCottage ? new THREE.CylinderGeometry(7.2, 7.2, 0.3, 18) : new THREE.BoxGeometry(13.5, 0.3, 11.5),
    flat(0x7d5534, 0.88),
  );
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  root.add(floor);

  // Cozy woven Alpine rug in center
  const rugColor = isCottage
    ? 0x9e2b2e
    : isBakery
      ? 0x1e6b5c
      : isSennerei
        ? 0x2c7852
        : 0x6b325c;
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.04, 16), flat(rugColor, 0.92));
  rug.position.y = 0.02;
  const rugTrim = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.08, 5, 20), flat(0xf2c94c));
  rugTrim.rotation.x = Math.PI / 2;
  rugTrim.position.y = 0.04;
  root.add(rug, rugTrim);

  // Back & side warm chalet walls (open south side for clean camera view!)
  const wallColor = isCottage
    ? 0x614027
    : isBakery
      ? 0xf4e7cc
      : isSennerei
        ? 0x8f6642
        : 0x6e4736;
  const wallMat = flat(wallColor, 0.88);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(13.6, 5.2, 0.5), wallMat);
  backWall.position.set(0, 2.6, -5.6);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 11.4), wallMat);
  leftWall.position.set(-6.6, 2.6, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 11.4), wallMat);
  rightWall.position.set(6.6, 2.6, 0);
  root.add(backWall, leftWall, rightWall);

  // Warm indoor ambient fill light
  const indoorLight = new THREE.PointLight(0xffb866, 9, 22, 1.3);
  indoorLight.position.set(0, 4.4, 0);
  root.add(indoorLight);

  // Crackling Stone Fireplace / Brick Oven along north wall!
  const hearthPos = new THREE.Vector3(0, 0, -4.6);
  const hearthMantel = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.6, 1.4),
    flat(isBakery ? 0x9c4836 : 0x6b6f75, 0.92),
  );
  hearthMantel.position.set(0, 1.8, -4.8);
  const fire = createFireBrazier(hearthPos, true);
  fire.group.scale.setScalar(0.95);
  root.add(hearthMantel, fire.group);

  // Cozy wooden table with steaming Kinderpunsch kettle!
  const tablePos = new THREE.Vector3(3.4, 0, -1.6);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.0, 0.88, 10), flat(0x6d4728));
  table.position.set(tablePos.x, 0.44, tablePos.z);
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 7), flat(0xd9383a, 0.45));
  kettle.position.set(tablePos.x, 1.12, tablePos.z);
  const kettleHalo = createGlowHalo(0xffae42, 1.4, 0.55);
  kettleHalo.position.set(tablePos.x, 1.25, tablePos.z);
  root.add(table, kettle, kettleHalo);

  interactables.push({
    id: `interior:${interiorId}:punsch`,
    label: isSennerei
      ? 'Sip Warm Alpine Cocoa & Bergkäse (Full Warmth!)'
      : isWorkshop
        ? 'Sip Toymaker’s Spiced Cocoa (Full Warmth!)'
        : isCottage
          ? 'Sip Steaming Kinderpunsch (Full Warmth!)'
          : 'Enjoy Warm Kinderpunsch & Lebkuchen!',
    position: tablePos.clone().add(new THREE.Vector3(0, 1.1, 0)),
    radius: 2.6,
    enabled: true,
    priority: 12,
    onInteract: () => {
      ctx.bus.emit('refillWarmth', undefined);
      ctx.bus.emit('sfx', { name: 'collect' });
      ctx.particles.emitSparkles(tablePos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffcf6b, 16);
      ctx.bus.emit('toast', {
        message: 'Mmmm, spiced Tyrolean cocoa! Warmth Stamina completely refilled!',
      });
    },
  });

  // Interior-specific interactive features
  const trophyOrbs: Array<{ stampId: string; mesh: THREE.Mesh }> = [];
  const starProps: THREE.Group[] = [];
  let wolpNestGroup: THREE.Group | null = null;
  let wolpNestInteractable: Interactable | null = null;
  let hornPedestalGroup: THREE.Group | null = null;
  let hornInteractable: Interactable | null = null;

  if (isCottage) {
    // Glowing Wardrobe Mirror on the west wall — try on Seppi's Hats & Scarves live!
    const mirrorPos = new THREE.Vector3(-4.8, 0, -1.8);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.5, 1.65), flat(0x8c6239));
    frame.position.set(mirrorPos.x, 1.5, mirrorPos.z);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 2.15),
      new THREE.MeshStandardMaterial({
        color: 0xc2ecff,
        emissive: 0x7ad4ff,
        emissiveIntensity: 0.45,
        roughness: 0.12,
        metalness: 0.5,
      }),
    );
    glass.rotation.y = Math.PI / 2;
    glass.position.set(mirrorPos.x + 0.15, 1.5, mirrorPos.z);
    root.add(frame, glass);

    interactables.push({
      id: 'interior:cottage:mirror',
      label: 'Try On Hats & Scarves (Wardrobe Mirror)',
      position: mirrorPos.clone().add(new THREE.Vector3(0.8, 1.2, 0)),
      radius: 2.8,
      enabled: true,
      priority: 13,
      onInteract: () => {
        ctx.bus.emit('openScrapbook', { tab: 'wardrobe' });
      },
    });

    // Wanderpass Trail-Stamp Trophy Wall on east wall!
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 5.2), flat(0x52341c));
    board.position.set(6.1, 2.2, -1.4);
    root.add(board);
    TRAIL_STAMPS.forEach((st, idx) => {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        flat(0x5a6b68, 0.4, 0xffc83b, 0.05),
      );
      const spacing = Math.min(0.75, 4.4 / Math.max(1, TRAIL_STAMPS.length - 1));
      orb.position.set(5.85, 2.2, -3.4 + idx * spacing);
      root.add(orb);
      trophyOrbs.push({ stampId: st.id, mesh: orb });
    });
  } else if (isBakery) {
    // Klara's Lebkuchen Bakery: Cookie Display Shelves + Brass Service Bell!
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 1.2), flat(0x855834));
    counter.position.set(-3.2, 0.55, -2.2);
    root.add(counter);

    for (let i = 0; i < 4; i++) {
      const star = createLebkuchenStar();
      star.position.set(-4.6 + i * 0.95, 0.85, -2.2);
      star.scale.setScalar(0.75);
      root.add(star);
      starProps.push(star);
    }

    const bellPos = new THREE.Vector3(-1.6, 1.15, -2.2);
    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.16, 8),
      flat(0xf4cf58, 0.3, 0xffb324, 0.4),
    );
    bell.position.copy(bellPos);
    root.add(bell);

    interactables.push({
      id: 'interior:bakery:bell',
      label: 'Ding! Ring Klara’s Bakery Bell',
      position: bellPos.clone(),
      radius: 2.6,
      enabled: true,
      priority: 12,
      onInteract: () => {
        ctx.bus.emit('sfx', { name: 'bellNote', note: 3 });
        ctx.particles.emitSparkles(bellPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xffe484, 14);
        ctx.bus.emit('toast', {
          message: 'Ding! Klara calls from the oven: “Fresh cinnamon Lebkuchen coming right up!”',
        });
      },
    });
  } else if (isSennerei) {
    // Sennerin Frieda's Tyrolean Sennerei: Aging Bergkäse Cheese Wheels + Silver-Feathered Wolpertinger Egg Nest!
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 1.3), flat(0x7a502c));
    shelf.position.set(-3.6, 0.55, -2.4);
    root.add(shelf);

    for (let i = 0; i < 4; i++) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.28, 10),
        flat(0xf2cb5c, 0.65),
      );
      wheel.position.set(-5.0 + i * 0.95, 1.24, -2.4);
      root.add(wheel);
    }

    // Glowing Hay Basket holding the Silver-Feathered Wolpertinger Egg!
    const nestPos = new THREE.Vector3(-3.8, 0, 1.2);
    wolpNestGroup = new THREE.Group();
    wolpNestGroup.position.copy(nestPos);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.65, 0.55, 10), flat(0xb88642));
    basket.position.y = 0.28;
    const hay = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.16, 6, 12), flat(0xdcb45c));
    hay.rotation.x = Math.PI / 2;
    hay.position.y = 0.56;
    const egg = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 10, 8),
      flat(0xeef6ff, 0.3, 0xa8dcff, 0.6),
    );
    egg.scale.set(0.86, 1.18, 0.86);
    egg.position.y = 0.88;
    const eggHalo = createGlowHalo(0xbbe8ff, 2.0, 0.72);
    eggHalo.position.y = 0.92;
    wolpNestGroup.add(basket, hay, egg, eggHalo);
    root.add(wolpNestGroup);

    wolpNestInteractable = {
      id: 'interior:sennerei:wolp_egg',
      label: '🪶 Adopt Silver-Feathered Wolpertinger Egg!',
      position: nestPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
      radius: 2.8,
      enabled: ctx.quests.companions.canClaimWolpertingerEgg(),
      priority: 14,
      onInteract: () => {
        if (ctx.quests.companions.canClaimWolpertingerEgg()) {
          ctx.quests.companions.giveEgg('wolpertinger');
          ctx.particles.emitSparkles(nestPos.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xbbe8ff, 26);
          refreshState();
        }
      },
    };
    interactables.push(wolpNestInteractable);
  } else if (isWorkshop) {
    // Meister Kaspar's Toymaker Workshop: Festive Workbench + Velvet Pedestal with the Brass Alpenhorn!
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.05, 1.35), flat(0x704628));
    bench.position.set(-3.4, 0.52, -2.2);
    root.add(bench);

    // Decorative miniature wooden toys & glowing stars on the workbench
    for (let i = 0; i < 3; i++) {
      const star = new THREE.Group();
      const sMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        flat(0xffe066, 0.3, 0xffaa22, 1.2),
      );
      star.add(sMesh);
      star.position.set(-4.6 + i * 1.15, 1.38, -2.2);
      root.add(star);
      starProps.push(star);
    }

    // Golden Brass Alpenhorn Pedestal!
    const pedPos = new THREE.Vector3(-3.6, 0, 1.2);
    hornPedestalGroup = new THREE.Group();
    hornPedestalGroup.position.copy(pedPos);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.9, 8), flat(0x8e2428));
    stand.position.y = 0.45;
    const hornTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.16, 1.4, 8),
      flat(0xf2c94c, 0.25, 0xd4961a, 0.5),
    );
    hornTube.rotation.z = 1.1;
    hornTube.position.set(0, 1.18, 0);
    const hornBell = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.42, 8),
      flat(0xffe07d, 0.25, 0xffae22, 0.65),
    );
    hornBell.rotation.z = -0.45;
    hornBell.position.set(0.55, 1.42, 0);
    const hornHalo = createGlowHalo(0xffe066, 2.0, 0.75);
    hornHalo.position.y = 1.25;
    hornPedestalGroup.add(stand, hornTube, hornBell, hornHalo);
    root.add(hornPedestalGroup);

    hornInteractable = {
      id: 'interior:workshop:alpenhorn',
      label: '🎺 Pick Up Meister Kaspar’s Brass Alpenhorn!',
      position: pedPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      radius: 2.8,
      enabled: !ctx.quests.getState().unlockedItems.alpenhorn,
      priority: 14,
      onInteract: () => {
        if (ctx.quests.unlockAlpenhorn()) {
          ctx.particles.emitSparkles(pedPos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xffe066, 28);
          refreshState();
        }
      },
    };
    interactables.push(hornInteractable);
  }

  // Exit Mat & Glowing Return Door at South Edge (0, 4.4)
  const exitPos = new THREE.Vector3(0, 0, 4.3);
  const exitMat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.2), flat(0xd9383a));
  exitMat.position.set(0, 0.04, 4.3);
  const exitHalo = createGlowHalo(0xffe084, 2.2, 0.55);
  exitHalo.position.set(0, 0.7, 4.3);
  root.add(exitMat, exitHalo);

  const exitLabel = isCottage
    ? 'Step Back Outside to Zwergenwald'
    : isBakery
      ? 'Step Back Outside to Tannheim Village'
      : isSennerei
        ? 'Step Back Outside to Grän Fairy-Tale Alm'
        : 'Step Back Outside to Schattwald Bridge';

  interactables.push({
    id: `interior:${interiorId}:exit`,
    label: exitLabel,
    position: exitPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
    radius: 2.8,
    enabled: true,
    priority: 15,
    onInteract: () => {
      ctx.bus.emit('exitInterior', undefined);
    },
  });

  const refreshState = () => {
    const s = ctx.quests.getState();
    for (const t of trophyOrbs) {
      const owned = s.stamps.includes(t.stampId);
      const m = t.mesh.material as THREE.MeshStandardMaterial;
      m.color.setHex(owned ? 0xffe066 : 0x566461);
      m.emissiveIntensity = owned ? 2.2 : 0.05;
    }
    if (wolpNestGroup && wolpNestInteractable) {
      const canClaim = ctx.quests.companions.canClaimWolpertingerEgg();
      wolpNestGroup.visible = canClaim;
      wolpNestInteractable.enabled = canClaim;
    }
    if (hornPedestalGroup && hornInteractable) {
      const needsHorn = !s.unlockedItems.alpenhorn;
      hornPedestalGroup.visible = needsHorn;
      hornInteractable.enabled = needsHorn;
    }
  };
  refreshState();

  return {
    id: returnZone,
    root,
    terrain,
    collisions,
    interactables,
    vistaZones,
    firePositions: [hearthPos],
    refreshState,
    update(_dt, time) {
      fire.update(time);
      for (const s of starProps) s.rotation.y = time * 1.5;
      for (const t of trophyOrbs) t.mesh.rotation.y = time * 1.6;
      if (wolpNestGroup?.visible) {
        wolpNestGroup.rotation.y = Math.sin(time * 1.8) * 0.14;
      }
      if (hornPedestalGroup?.visible) {
        hornPedestalGroup.rotation.y = time * 0.9;
      }
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
