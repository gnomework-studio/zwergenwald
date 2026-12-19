import type * as THREE from 'three';

export type ZoneId =
  | 'zwergenwald'
  | 'haldensee'
  | 'tannheim'
  | 'vilsalpsee'
  | 'neunerkoepfle'
  | 'graen_alm'
  | 'schattwald'
  | 'fuessener_joechle'
  | 'gimpelhaus'
  | 'rote_flueh';

export type SurfaceType = 'snow' | 'ice' | 'path' | 'wood' | 'rock';

export type QualityLevel = 'low' | 'medium' | 'high';

export type TouchMode = 'auto' | 'on' | 'off';

export type CameraMode = 'follow' | 'free';

export type HatStyle =
  | 'classic'
  | 'krampus_horns'
  | 'edelweiss_baker'
  | 'golden_star'
  | 'stargazer'
  | 'frost_tiara';

export type ScarfStyle = 'gold' | 'frost_ice' | 'holly_red' | 'toymaker_stripe' | 'aurora_rainbow';

export type CompanionSpecies = 'tatzelwurm' | 'wolpertinger';

export type CompanionStage = 'egg' | 'baby' | 'young' | 'grown';

export type CompanionElement = 'forest' | 'frost' | 'water' | 'sky' | 'cozy' | 'aurora';

export type CompanionZoneAffinity = 'forest' | 'frost' | 'water' | 'sky' | 'cozy';

export type CompanionCareStyle = 'fluffy' | 'sleek';

export type CompanionAccessoryId =
  | 'none'
  | 'tyrolean_hat'
  | 'bell_collar'
  | 'matching_scarf'
  | 'edelweiss_crown'
  | 'starlight_collar'
  | 'mini_santa_cap';

export type DecorationId =
  | 'candy_arch'
  | 'cocoa_cart'
  | 'snowman_band'
  | 'fairy_canopy'
  | 'nutcrackers'
  | 'ice_carousel'
  | 'pet_playground'
  | 'aurora_fountain';

export type WishKind = 'delivery' | 'ornaments' | 'challenge' | 'encore';

export interface ActiveWishRecord {
  id: string;
  progress: number;
  pickedUp: boolean;
}

export type CompanionFoodId =
  | 'lebkuchen'
  | 'bergkaese'
  | 'apple'
  | 'kaspressknoedel'
  | 'hot_cocoa'
  | 'forest_berries';

export interface CompanionMeters {
  hunger: number; // 0..100
  energy: number; // 0..100
  fun: number; // 0..100
  cozy: number; // 0..100
}

export interface CompanionAffinities {
  forest: number;
  frost: number;
  water: number;
  sky: number;
  cozy: number;
}

export interface CompanionRecord {
  id: string;
  species: CompanionSpecies;
  name: string;
  stage: CompanionStage;
  formId: string;
  element: CompanionElement | null;
  careStyle: CompanionCareStyle | null;
  eggCarrySeconds: number;
  growthPoints: number;
  meters: CompanionMeters;
  affinities: CompanionAffinities;
  carePoints: {
    fluffy: number;
    sleek: number;
  };
  accessory: CompanionAccessoryId;
  hatchedAtPlaytime: number;
}

export interface CompanionSaveState {
  activeId: string | null;
  owned: CompanionRecord[];
  discoveredForms: string[];
  unlockedAccessories: CompanionAccessoryId[];
  miniGameCounts: Record<string, number>;
  eggsReceived: number;
}

export interface GameSettings {
  quality: QualityLevel;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  touchMode: TouchMode;
  cameraMode: CameraMode;
  reducedMotion: boolean;
  uiScale: number;
}

export interface SaveDataV1 {
  version: 6;
  currentZone: ZoneId;
  litBeacons: ZoneId[];
  foundGnomes: string[];
  helpedGnomes: string[];
  collectedWarmthIds: string[];
  completedMiniGames: string[];
  thawedIds: string[];
  lebkuchenFoundIds: string[];
  pitonsFoundIds: string[];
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
    alpenhorn: boolean;
    climbingAxe: boolean;
  };
  trailSignThawed: boolean;
  roteFluehUnlocked: boolean;
  dwarfCompanionUnlocked: boolean;
  dwarfCompanionActive: boolean;
  finaleCompleted: boolean;
  playtimeSeconds: number;
  updatedAt: number;
  companions: CompanionSaveState;
  goldenSnowflakes: number;
  wishesCompleted: number;
  activeWish: ActiveWishRecord | null;
  recentWishIds: string[];
  ownedDecorations: DecorationId[];
  enabledDecorations: DecorationId[];
  shopUnlockedCosmetics: string[];
  miniGameMedals: Record<string, 1 | 2 | 3>;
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
  /** Optional ceiling pitch cap (radians) for low-roof landmarks like the Covered Bridge or Ice Cave */
  maxPitch?: number;
}

export interface ColliderCylinder {
  type: 'cylinder';
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  climbable?: boolean;
  iceClimbable?: boolean;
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
  iceClimbable?: boolean;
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
  alpenhornPressed: boolean;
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
  cameraPitchDelta?: number;
  cameraRecenterPressed?: boolean;
  bellKey: number; // 0 = none, 1..4 = bell index
}
