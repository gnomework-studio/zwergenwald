import type { SaveDataV1, WishKind, ZoneId } from '../types';

export interface WishDefinition {
  id: string;
  kind: WishKind;
  title: string;
  icon: string;
  rewardSnowflakes: number;
  targetCount: number;
  /** Primary zone where the wish takes place (or destination zone for delivery) */
  zone: ZoneId | 'any';
  /** Delivery-only fields */
  fromZone?: ZoneId;
  fromGnomeId?: string;
  fromGnomeName?: string;
  toZone?: ZoneId;
  toGnomeId?: string;
  toGnomeName?: string;
  parcelLabel?: string;
  /** Challenge / Encore event trigger key */
  triggerKey?:
    | 'balloon_pop'
    | 'sled_jump'
    | 'baddie_jig'
    | 'pet_minigame'
    | 'pet_care'
    | 'zone_minigame'
    | 'horn_ice_cave'
    | 'horn_gimpelhaus';
  /** Optional prerequisite check so players never roll an impossible wish */
  isEligible?: (state: Readonly<SaveDataV1>) => boolean;
}

export const WISH_CATALOG: readonly WishDefinition[] = [
  // --- 1. Special Deliveries ---
  {
    id: 'deliv_klara_frieda',
    kind: 'delivery',
    title: 'Warm Lebkuchen Delivery',
    icon: '🎁',
    rewardSnowflakes: 35,
    targetCount: 1,
    zone: 'graen_alm',
    fromZone: 'tannheim',
    fromGnomeId: 'klara',
    fromGnomeName: 'Klara',
    toZone: 'graen_alm',
    toGnomeId: 'frieda',
    toGnomeName: 'Frieda',
    parcelLabel: 'Warm Lebkuchen',
  },
  {
    id: 'deliv_frieda_opa',
    kind: 'delivery',
    title: 'Alpine Bergkäse Parcel',
    icon: '🧀',
    rewardSnowflakes: 35,
    targetCount: 1,
    zone: 'zwergenwald',
    fromZone: 'graen_alm',
    fromGnomeId: 'frieda',
    fromGnomeName: 'Frieda',
    toZone: 'zwergenwald',
    toGnomeId: 'opa_wastl',
    toGnomeName: 'Opa Wastl',
    parcelLabel: 'Alpine Bergkäse',
  },
  {
    id: 'deliv_kaspar_lukas',
    kind: 'delivery',
    title: 'Wind-Up Star Delivery',
    icon: '⭐',
    rewardSnowflakes: 40,
    targetCount: 1,
    zone: 'gimpelhaus',
    fromZone: 'schattwald',
    fromGnomeId: 'kaspar',
    fromGnomeName: 'Kaspar',
    toZone: 'gimpelhaus',
    toGnomeId: 'lukas',
    toGnomeName: 'Lukas',
    parcelLabel: 'Wind-Up Star',
  },
  {
    id: 'deliv_rosi_anni',
    kind: 'delivery',
    title: 'Summit Cocoa Express',
    icon: '☕',
    rewardSnowflakes: 40,
    targetCount: 1,
    zone: 'neunerkoepfle',
    fromZone: 'gimpelhaus',
    fromGnomeId: 'rosi',
    fromGnomeName: 'Rosi',
    toZone: 'neunerkoepfle',
    toGnomeId: 'anni_cloud',
    toGnomeName: 'Anni',
    parcelLabel: 'Starlight Cocoa',
  },

  // --- 2. Lost Ornament Hide-and-Seek ---
  {
    id: 'orn_zwergenwald',
    kind: 'ornaments',
    title: 'Lost Forest Ornaments',
    icon: '🔮',
    rewardSnowflakes: 35,
    targetCount: 3,
    zone: 'zwergenwald',
  },
  {
    id: 'orn_haldensee',
    kind: 'ornaments',
    title: 'Lost Frosted Ornaments',
    icon: '🔮',
    rewardSnowflakes: 35,
    targetCount: 3,
    zone: 'haldensee',
  },
  {
    id: 'orn_schattwald',
    kind: 'ornaments',
    title: 'Lost Bridge Ornaments',
    icon: '🔮',
    rewardSnowflakes: 40,
    targetCount: 3,
    zone: 'schattwald',
  },
  {
    id: 'orn_graen_alm',
    kind: 'ornaments',
    title: 'Lost Pasture Ornaments',
    icon: '🔮',
    rewardSnowflakes: 40,
    targetCount: 3,
    zone: 'graen_alm',
  },

  // --- 3. Playful Mini-Challenges ---
  {
    id: 'chal_balloons',
    kind: 'challenge',
    title: 'Pop 5 Snow-Balloons',
    icon: '🎈',
    rewardSnowflakes: 30,
    targetCount: 5,
    zone: 'any',
    triggerKey: 'balloon_pop',
  },
  {
    id: 'chal_sled_jumps',
    kind: 'challenge',
    title: 'Land 3 Sled Big-Air Jumps',
    icon: '🛷',
    rewardSnowflakes: 30,
    targetCount: 3,
    zone: 'any',
    triggerKey: 'sled_jump',
    isEligible: (s) => s.unlockedItems.sled,
  },
  {
    id: 'chal_horn_jig',
    kind: 'challenge',
    title: 'Make a Baddie Jig (🎺 Horn)',
    icon: '🎺',
    rewardSnowflakes: 35,
    targetCount: 1,
    zone: 'any',
    triggerKey: 'baddie_jig',
    isEligible: (s) => s.unlockedItems.alpenhorn,
  },
  {
    id: 'chal_pet_game',
    kind: 'challenge',
    title: 'Play a Waldfreund Game',
    icon: '🐾',
    rewardSnowflakes: 35,
    targetCount: 1,
    zone: 'any',
    triggerKey: 'pet_minigame',
    isEligible: (s) => s.companions.owned.some((c) => c.stage !== 'egg'),
  },
  {
    id: 'chal_pet_care',
    kind: 'challenge',
    title: 'Pamper Your Waldfreund',
    icon: '💖',
    rewardSnowflakes: 25,
    targetCount: 3,
    zone: 'any',
    triggerKey: 'pet_care',
    isEligible: (s) => s.companions.owned.some((c) => c.stage !== 'egg'),
  },

  // --- 4. Valley Encore Tours ---
  {
    id: 'enc_minigame',
    kind: 'encore',
    title: 'Replay Any Valley Mini-Game',
    icon: '⭐',
    rewardSnowflakes: 35,
    targetCount: 1,
    zone: 'any',
    triggerKey: 'zone_minigame',
  },
  {
    id: 'enc_ice_cave',
    kind: 'encore',
    title: 'Echo Horn in Crystal Cave',
    icon: '💎',
    rewardSnowflakes: 35,
    targetCount: 1,
    zone: 'fuessener_joechle',
    triggerKey: 'horn_ice_cave',
    isEligible: (s) => s.unlockedItems.alpenhorn,
  },
  {
    id: 'enc_gimpelhaus',
    kind: 'encore',
    title: 'Starlight Horn at Gimpelhaus',
    icon: '✨',
    rewardSnowflakes: 35,
    targetCount: 1,
    zone: 'gimpelhaus',
    triggerKey: 'horn_gimpelhaus',
    isEligible: (s) => s.unlockedItems.alpenhorn,
  },
];

export function getWishDefinition(id: string): WishDefinition | undefined {
  return WISH_CATALOG.find((w) => w.id === id);
}
