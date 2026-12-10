import type * as THREE from 'three';

export type ZoneId = 'zwergenwald' | 'haldensee' | 'tannheim' | 'vilsalpsee' | 'neunerkoepfle';

export type SurfaceType = 'snow' | 'ice' | 'path' | 'wood' | 'rock';

export type QualityLevel = 'low' | 'medium' | 'high';

export type TouchMode = 'auto' | 'on' | 'off';

export type HatStyle = 'classic' | 'krampus_horns' | 'edelweiss_baker' | 'golden_star';

export type ScarfStyle = 'gold' | 'frost_ice' | 'holly_red';

export interface GameSettings {
  quality: QualityLevel;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  touchMode: TouchMode;
  reducedMotion: boolean;
  uiScale: number;
}

export interface SaveDataV1 {
  version: 2;
  currentZone: ZoneId;
  litBeacons: ZoneId[];
  foundGnomes: string[];
  helpedGnomes: string[];
  collectedWarmthIds: string[];
  completedMiniGames: string[];
  thawedIds: string[];
  lebkuchenFoundIds: string[];
  stamps: string[];
  scaredBaddies: string[];
  equippedHat: HatStyle;
  equippedScarf: ScarfStyle;
  gipfelbuchSigned: boolean;
  unlockedItems: {
    lantern: boolean;
    sled: boolean;
    lebkuchenGift: boolean;
    starFlame: boolean;
  };
  trailSignThawed: boolean;
  finaleCompleted: boolean;
  playtimeSeconds: number;
  updatedAt: number;
}

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  subtitle: string;
  description: string;
  spawn: [number, number];
  size: number;
  beaconGnomeHint: string;
}

export interface GnomeDefinition {
  id: string;
  name: string;
  role: string;
  zone: ZoneId;
  position: [number, number];
  hatColor: number;
  coatColor: number;
  beardColor: number;
  isKrampus?: boolean;
  isPeeking?: boolean;
  facingYaw?: number;
}

export interface DialogueChoice {
  label: string;
  nextId?: string;
  action?: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  text: string;
  choices?: DialogueChoice[];
  nextId?: string;
  onEnterAction?: string;
}

export interface Interactable {
  id: string;
  label: string;
  position: THREE.Vector3;
  radius: number;
  enabled: boolean;
  priority?: number;
  onInteract: () => void;
  onLanternProximity?: (dt: number) => void;
}

export interface VistaZone {
  id: string;
  center: THREE.Vector3;
  radius: number;
  cameraOffset: THREE.Vector3;
  fov: number;
}

export interface ColliderCylinder {
  type: 'cylinder';
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  climbable?: boolean;
  id?: string;
}

export interface ColliderBox {
  type: 'box';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  climbable?: boolean;
  standableTop?: boolean;
  id?: string;
}

export type StaticCollider = ColliderCylinder | ColliderBox;

export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  sledPressed: boolean;
  lanternPressed: boolean;
  snowballPressed: boolean;
  aimHeld: boolean;
  aimReleased: boolean;
  aimMouseDeltaX: number;
  aimMouseDeltaY: number;
  mouseNdcX: number;
  mouseNdcY: number;
  mouseAimMoved: boolean;
  pausePressed: boolean;
  cameraYawDelta: number;
  bellKey: number; // 0 = none, 1..4 = bell index
}
