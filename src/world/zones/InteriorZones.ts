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

export type InteriorId = 'opa_cottage' | 'klara_bakery';

/**
 * Builds Opa Wastl's warm Tree-Stump Cottage interior (Zwergenwald) OR Klara's Lebkuchen Bakery interior (Tannheim).
 */
export function buildInteriorScene(
  interiorId: InteriorId,
  returnZone: ZoneId,
  ctx: ZoneBuildContext,
): ZoneInstance {
  const isCottage = interiorId === 'opa_cottage';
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

  // Cozy crimson-and-gold Alpine woven rug in center
  const rug = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 0.04, 16),
    flat(isCottage ? 0x9e2b2e : 0x1e6b5c, 0.92),
  );
  rug.position.y = 0.02;
  const rugTrim = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.08, 5, 20), flat(0xf2c94c));
  rugTrim.rotation.x = Math.PI / 2;
  rugTrim.position.y = 0.04;
  root.add(rug, rugTrim);

  // Back & side warm chalet walls (open south side for clean camera view!)
  const wallMat = flat(isCottage ? 0x614027 : 0xf4e7cc, 0.88);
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

  // Crackling Stone Fireplace / Brick Gingerbread Oven along north wall!
  const hearthPos = new THREE.Vector3(0, 0, -4.6);
  const hearthMantel = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.6, 1.4),
    flat(isCottage ? 0x6b6f75 : 0x9c4836, 0.92),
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
    label: isCottage ? 'Sip Steaming Kinderpunsch (Full Warmth!)' : 'Enjoy Warm Kinderpunsch & Lebkuchen!',
    position: tablePos.clone().add(new THREE.Vector3(0, 1.1, 0)),
    radius: 2.6,
    enabled: true,
    priority: 12,
    onInteract: () => {
      ctx.bus.emit('refillWarmth', undefined);
      ctx.bus.emit('sfx', { name: 'collect' });
      ctx.particles.emitSparkles(tablePos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffcf6b, 16);
      ctx.bus.emit('toast', {
        message: 'Mmmm, spiced Tyrolean Kinderpunsch! Warmth Stamina completely refilled!',
      });
    },
  });

  // Interior-specific interactive features
  const trophyOrbs: Array<{ stampId: string; mesh: THREE.Mesh }> = [];
  const starProps: THREE.Group[] = [];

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
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 4.4), flat(0x52341c));
    board.position.set(6.1, 2.2, -1.8);
    root.add(board);
    TRAIL_STAMPS.forEach((st, idx) => {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        flat(0x5a6b68, 0.4, 0xffc83b, 0.05),
      );
      orb.position.set(5.85, 2.2, -3.4 + idx * 0.8);
      root.add(orb);
      trophyOrbs.push({ stampId: st.id, mesh: orb });
    });
  } else {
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
  }

  // Exit Mat & Glowing Return Door at South Edge (0, 4.4)
  const exitPos = new THREE.Vector3(0, 0, 4.3);
  const exitMat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.2), flat(0xd9383a));
  exitMat.position.set(0, 0.04, 4.3);
  const exitHalo = createGlowHalo(0xffe084, 2.2, 0.55);
  exitHalo.position.set(0, 0.7, 4.3);
  root.add(exitMat, exitHalo);

  interactables.push({
    id: `interior:${interiorId}:exit`,
    label: isCottage ? 'Step Back Outside to Zwergenwald' : 'Step Back Outside to Tannheim Village',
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
    },
    dispose() {
      disposeObjectTree(root);
    },
  };
}
