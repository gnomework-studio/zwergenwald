import type { CompanionAccessoryId, DecorationId, HatStyle, ScarfStyle } from '../types';

export interface ClearingDecorationDef {
  id: DecorationId;
  name: string;
  icon: string;
  cost: number;
  description: string;
}

export const CLEARING_DECORATIONS: readonly ClearingDecorationDef[] = [
  {
    id: 'candy_arch',
    name: 'Candy-Cane Archway',
    icon: '🍬',
    cost: 40,
    description: 'Festive red-and-white glowing welcome arch framing the path into Zwergenwald.',
  },
  {
    id: 'cocoa_cart',
    name: 'Hot Cocoa & Lebkuchen Cart',
    icon: '☕',
    cost: 55,
    description: 'Steaming holiday cart beside the clearing—tap anytime for full Warmth & free pet snacks!',
  },
  {
    id: 'snowman_band',
    name: 'Snowman Brass Band',
    icon: '⛄',
    cost: 60,
    description: 'Three cheerful bobbing snowmen with cozy top hats and tiny golden Alpenhorns!',
  },
  {
    id: 'fairy_canopy',
    name: 'Fairy-Light Canopy',
    icon: '✨',
    cost: 70,
    description: 'Warm crisscrossing garlands of twinkling Christmas lights draped overhead.',
  },
  {
    id: 'nutcrackers',
    name: 'Twin Tyrolean Nutcrackers',
    icon: '💂',
    cost: 75,
    description: 'Painted wooden Nutcracker guards proudly flanking the Great Valley Tree!',
  },
  {
    id: 'ice_carousel',
    name: 'Glowing Ice-Sculpture Carousel',
    icon: '🦌',
    cost: 80,
    description: 'Gently spinning turquoise crystal reindeer & golden stars in the snow.',
  },
  {
    id: 'pet_playground',
    name: 'Waldfreund Cozy Playground',
    icon: '🐾',
    cost: 90,
    description: 'Wooden mini-ramp, glowing star-ball & plush pillows around Opa Wastl’s cottage.',
  },
  {
    id: 'aurora_fountain',
    name: 'Aurora Wishing Fountain',
    icon: '🌈',
    cost: 120,
    description: 'Shimmering glacial fountain sending swirling rainbow starlight into the night sky!',
  },
];

export interface ShopCosmeticDef {
  id: string;
  kind: 'hat' | 'scarf' | 'companion_accessory' | 'treat';
  itemId: HatStyle | ScarfStyle | CompanionAccessoryId | 'star_berry_treat';
  name: string;
  icon: string;
  cost: number;
  description: string;
  repeatable?: boolean;
}

export const SHOP_EXCLUSIVES: readonly ShopCosmeticDef[] = [
  {
    id: 'shop_star_berry_treat',
    kind: 'treat',
    itemId: 'star_berry_treat',
    name: 'Golden Star-Berry Treat',
    icon: '⭐',
    cost: 25,
    description: 'Instant +30 Waldfreund growth & refills all 4 care meters to 100%!',
    repeatable: true,
  },
  {
    id: 'shop_mini_santa_cap',
    kind: 'companion_accessory',
    itemId: 'mini_santa_cap',
    name: 'Mini Santa Cap (Pet)',
    icon: '🎅',
    cost: 55,
    description: 'Adorable fuzzy red Santa cap with a fluffy white pom-pom for your Waldfreund!',
  },
  {
    id: 'shop_frost_tiara',
    kind: 'hat',
    itemId: 'frost_tiara',
    name: 'Frost-Queen Tiara Hat',
    icon: '👑',
    cost: 65,
    description: 'Sparkling glacier-crystal winter crown worn proudly by Seppi.',
  },
  {
    id: 'shop_aurora_rainbow',
    kind: 'scarf',
    itemId: 'aurora_rainbow',
    name: 'Aurora Rainbow Scarf',
    icon: '🌈',
    cost: 65,
    description: 'Color-shifting northern-lights knitted scarf that shimmers as you walk!',
  },
];

export const MINI_GAME_MEDAL_CATALOG: readonly {
  id: string;
  name: string;
  icon: string;
  zoneLabel: string;
}[] = [
  { id: 'snowball_toss', name: 'Zwergenwald Snowball Toss', icon: '❄️', zoneLabel: 'Zwergenwald' },
  { id: 'ice_slide', name: 'Haldensee Ice Slide', icon: '⛸️', zoneLabel: 'Haldensee' },
  { id: 'bell_chimes', name: 'Tannheim Chapel Bells', icon: '🔔', zoneLabel: 'Tannheim' },
  { id: 'sled_slalom', name: 'Vilsalpsee Sled Slalom', icon: '🛷', zoneLabel: 'Vilsalpsee' },
  { id: 'fetch', name: 'Waldfreund Snowball Fetch', icon: '🐾', zoneLabel: 'Companion Game' },
  { id: 'berry_hunt', name: 'Waldfreund Berry Hunt', icon: '🫐', zoneLabel: 'Companion Game' },
  { id: 'echo_song', name: 'Waldfreund Echo Song', icon: '🎵', zoneLabel: 'Companion Game' },
  { id: 'hide_and_seek', name: 'Liesl’s Hide & Seek', icon: '🫣', zoneLabel: 'Companion Game' },
];
