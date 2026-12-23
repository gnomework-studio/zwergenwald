import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { AssetRegistry } from '../assets/builders/WorldMeshes';
import type { QuestManager } from '../gameplay/QuestManager';
import { lerpAngle, type PlayerController } from '../gameplay/PlayerController';
import type { ParticleSystem, SnowTrailSystem } from '../rendering/SnowTrailSystem';
import type { SnowballSystem } from '../gameplay/SnowballSystem';
import type { ZoneBaddie } from '../gameplay/ZoneBaddie';
import type { InputSnapshot, Interactable, VistaZone, ZoneId } from '../types';
import type { HeightmapTerrain } from './HeightmapTerrain';
import type { CollisionWorld } from './CollisionWorld';
import { createGnomeRig, type GnomeRig } from '../assets/builders/GnomeMesh';
import { createEmoteSprite, createTrailStampPost } from '../assets/builders/CozyDetails';
import type { CompassPoint } from '../rendering/GuidingFirefly';
import { GNOMES } from '../data/gnomes';

export interface ZoneBuildContext {
  registry: AssetRegistry;
  quests: QuestManager;
  bus: EventBus;
  particles: ParticleSystem;
  snowTrails: SnowTrailSystem;
  snowballs: SnowballSystem;
}

export interface ZoneInstance {
  id: ZoneId;
  root: THREE.Group;
  terrain: HeightmapTerrain;
  collisions: CollisionWorld;
  interactables: Interactable[];
  vistaZones: VistaZone[];
  baddie?: ZoneBaddie;
  firePositions?: THREE.Vector3[];
  getCompassPoints?: () => CompassPoint[];
  startMiniGame?: (id: string) => void;
  onBellInput?: (bellIndex: number) => void;
  onBellControl?: (cmd: 'replay' | 'close') => void;
  onAlpenhornBlow?: (origin: THREE.Vector3) => void;
  refreshState: () => void;
  update: (dt: number, time: number, player: PlayerController, input: InputSnapshot) => void;
  dispose: () => void;
}

export interface SpawnedGnome {
  id: string;
  name: string;
  rig: GnomeRig;
  position: THREE.Vector3;
  baseYaw: number;
  emote: THREE.Sprite;
}

export function spawnZoneGnomes(
  zoneId: ZoneId,
  terrain: HeightmapTerrain,
  root: THREE.Group,
  interactables: Interactable[],
  bus: EventBus,
  quests: QuestManager,
): SpawnedGnome[] {
  const result: SpawnedGnome[] = [];
  const list = GNOMES.filter((g) => g.zone === zoneId);

  for (const def of list) {
    const rig = createGnomeRig({
      hatColor: def.hatColor,
      coatColor: def.coatColor,
      beardColor: def.beardColor,
      isKrampus: def.isKrampus,
      withSled: false,
      withLantern: false,
    });
    const y = terrain.getHeight(def.position[0], def.position[1]);
    rig.root.position.set(def.position[0], y, def.position[1]);
    rig.root.rotation.y = def.facingYaw ?? 0;
    rig.root.userData.noOcclusionFade = true;

    // Floating storybook emote bubble (! for new gnome, 🎵 for Toni)
    const symbol = def.id === 'toni' ? '♪' : def.isKrampus ? '♥' : '!';
    const emote = createEmoteSprite(symbol, def.isKrampus ? '#7a4236' : '#d9383a');
    emote.position.set(0, 2.35, 0);
    emote.visible = !quests.getState().foundGnomes.includes(def.id);
    rig.root.add(emote);

    root.add(rig.root);

    const pos = rig.root.position.clone();
    result.push({
      id: def.id,
      name: def.name,
      rig,
      position: pos,
      baseYaw: def.facingYaw ?? 0,
      emote,
    });

    interactables.push({
      id: `gnome:${def.id}`,
      label: `Talk to ${def.name}`,
      position: pos.clone().add(new THREE.Vector3(0, 0.9, 0)),
      radius: 3.1,
      enabled: true,
      priority: 10,
      onInteract: () => {
        quests.markGnomeFound(def.id, def.name);
        emote.visible = false;
        bus.emit('openDialogue', { gnomeId: def.id });
      },
    });
  }

  return result;
}

export function animateZoneGnomes(
  gnomes: readonly SpawnedGnome[],
  dt: number,
  time: number,
  playerPos: THREE.Vector3,
): void {
  for (let i = 0; i < gnomes.length; i++) {
    const g = gnomes[i];
    g.rig.animate(dt, 0, 'GROUNDED', time + i * 1.3);
    if (g.emote.visible) {
      g.emote.position.y = 2.35 + Math.sin(time * 3.4 + i) * 0.14;
    }
    const dist = g.position.distanceTo(playerPos);
    if (dist < 7) {
      const targetYaw = Math.atan2(playerPos.x - g.position.x, playerPos.z - g.position.z);
      g.rig.root.rotation.y = lerpAngle(g.rig.root.rotation.y, targetYaw, Math.min(1, dt * 5));
    } else {
      g.rig.root.rotation.y = lerpAngle(g.rig.root.rotation.y, g.baseYaw, Math.min(1, dt * 2));
    }
  }
}

export function attachTrailStampPost(
  stampId: string,
  label: string,
  x: number,
  z: number,
  terrain: HeightmapTerrain,
  root: THREE.Group,
  interactables: Interactable[],
  ctx: ZoneBuildContext,
): { orb: THREE.Mesh; refresh: () => void } {
  const y = terrain.getHeight(x, z);
  const post = createTrailStampPost();
  post.group.position.set(x, y, z);
  root.add(post.group);

  const item: Interactable = {
    id: `stamp:${stampId}`,
    label: ctx.quests.getState().stamps.includes(stampId)
      ? `${label} (Stamped!)`
      : `Stamp Wanderpass: ${label}`,
    position: new THREE.Vector3(x, y + 1.5, z),
    radius: 3.0,
    enabled: true,
    priority: 12,
    onInteract: () => {
      if (ctx.quests.collectStamp(stampId, label)) {
        ctx.particles.emitSparkles(new THREE.Vector3(x, y + 2.1, z), 0xffe47a, 22);
        refresh();
      } else {
        ctx.bus.emit('toast', { message: `Already stamped "${label}" in your 📖 Wanderpass!` });
      }
    },
  };
  interactables.push(item);

  const refresh = () => {
    const done = ctx.quests.getState().stamps.includes(stampId);
    post.setStamped(done);
    item.label = done ? `${label} (Stamped!)` : `Stamp Wanderpass: ${label}`;
  };
  refresh();

  return { orb: post.orb, refresh };
}

export function buildZoneCompassPoints(
  zoneId: ZoneId,
  gnomes: readonly SpawnedGnome[],
  beaconPos: THREE.Vector3,
  stampId: string,
  stampPos: THREE.Vector3,
  quests: QuestManager,
): CompassPoint[] {
  const s = quests.getState();
  const pts: CompassPoint[] = [];

  if (!s.litBeacons.includes(zoneId)) {
    pts.push({
      id: `beacon:${zoneId}`,
      kind: 'beacon',
      label: 'Zone Beacon',
      position: beaconPos,
    });
  }
  if (!s.stamps.includes(stampId)) {
    pts.push({
      id: `stamp:${stampId}`,
      kind: 'stamp',
      label: 'Trail Stamp',
      position: stampPos,
    });
  }
  for (const g of gnomes) {
    if (!s.foundGnomes.includes(g.id)) {
      pts.push({
        id: `gnome:${g.id}`,
        kind: 'gnome',
        label: g.name,
        position: g.position,
      });
    }
  }
  return pts;
}

export function disposeObjectTree(root: THREE.Object3D): void {
  const disposedTextures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        for (const val of Object.values(m)) {
          if (val instanceof THREE.Texture && !val.userData?.shared && !disposedTextures.has(val)) {
            disposedTextures.add(val);
            val.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}
