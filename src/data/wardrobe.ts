import type {
  CompanionAccessoryId,
  HatStyle,
  SaveDataV1,
  ScarfStyle,
  ZoneId,
} from '../types';

export interface CosmeticItem<T extends string> {
  id: T;
  name: string;
  description: string;
  unlockHint: string;
  isUnlocked: (state: Readonly<SaveDataV1>) => boolean;
}

export const SCARF_HEX_MAP: Record<ScarfStyle, number> = {
  gold: 0xf2c94c,
  frost_ice: 0x8de2ff,
  holly_red: 0xd9383a,
  toymaker_stripe: 0xe84a5f,
  aurora_rainbow: 0x6ff5d2,
};

export interface TrailStampDef {
  id: string;
  zone: ZoneId;
  name: string;
  subtitle: string;
}

export const TRAIL_STAMPS: readonly TrailStampDef[] = [
  {
    id: 'stamp_zwergenwald',
    zone: 'zwergenwald',
    name: 'Zwergenwald Pine Stamp',
    subtitle: 'Carved wooden post near the mossy ridge overlook',
  },
  {
    id: 'stamp_haldensee',
    zone: 'haldensee',
    name: 'Haldensee Ice-Crystal Stamp',
    subtitle: 'Carved wooden post on the frozen northern shore',
  },
  {
    id: 'stamp_tannheim',
    zone: 'tannheim',
    name: 'Tannheim Chapel Bell Stamp',
    subtitle: 'Carved wooden post beside the Christkindlmarkt',
  },
  {
    id: 'stamp_vilsalpsee',
    zone: 'vilsalpsee',
    name: 'Vilsalpsee Waterfall Stamp',
    subtitle: 'Carved wooden post near the glacial waterfall wall',
  },
  {
    id: 'stamp_neunerkoepfle',
    zone: 'neunerkoepfle',
    name: 'Golden Gipfelbuch Summit Stamp',
    subtitle: 'Signed inside the giant wooden summit book atop Neunerköpfle',
  },
  {
    id: 'stamp_graen_alm',
    zone: 'graen_alm',
    name: 'Grän Alm Cowbell Stamp',
    subtitle: 'Carved wooden post overlooking the snowy Grän pasture',
  },
  {
    id: 'stamp_schattwald',
    zone: 'schattwald',
    name: 'Schattwald Covered Bridge Stamp',
    subtitle: 'Carved wooden post beside the historic snow-roofed timber bridge',
  },
  {
    id: 'stamp_fuessener_joechle',
    zone: 'fuessener_joechle',
    name: 'Füssener Jöchle Crystal Stamp',
    subtitle: 'Carved wooden post outside the turquoise Crystal Ice Cave',
  },
  {
    id: 'stamp_gimpelhaus',
    zone: 'gimpelhaus',
    name: 'Gimpelhaus Starlight Stamp',
    subtitle: 'Carved wooden post on the starlight observatory deck',
  },
  {
    id: 'stamp_rote_flueh',
    zone: 'rote_flueh',
    name: 'Rote Flüh Gipfelkreuz Stamp',
    subtitle: 'Carved wooden post beside the golden summit cross atop Rote Flüh',
  },
];

export interface CompanionStampDef {
  id: string;
  gameId: 'fetch' | 'berry_hunt' | 'echo_song' | 'hide_and_seek';
  name: string;
  subtitle: string;
}

export const COMPANION_STAMPS: readonly CompanionStampDef[] = [
  {
    id: 'stamp_wf_fetch',
    gameId: 'fetch',
    name: 'Snowball Fetch Paw Stamp',
    subtitle: 'Played 3 rounds of snowy Fetch with your Waldfreund',
  },
  {
    id: 'stamp_wf_berries',
    gameId: 'berry_hunt',
    name: 'Winter Berry Sniffer Stamp',
    subtitle: 'Sniffed out all 5 hidden winter berries together',
  },
  {
    id: 'stamp_wf_echo',
    gameId: 'echo_song',
    name: 'Alpine Echo Song Stamp',
    subtitle: 'Sang all 3 cozy melodies back to your Waldfreund',
  },
  {
    id: 'stamp_wf_hide',
    gameId: 'hide_and_seek',
    name: 'Liesl’s Hide & Seek Stamp',
    subtitle: 'Followed the giggles to find your hiding Waldfreund',
  },
];

export const BADDIE_REGISTRY: readonly { id: string; name: string; zone: ZoneId }[] = [
  { id: 'zw_krampus', name: 'Wild Krampus', zone: 'zwergenwald' },
  { id: 'hs_frost_percht', name: 'Frost-Percht', zone: 'haldensee' },
  { id: 'th_snow_goblin', name: 'Schnee-Kobold', zone: 'tannheim' },
  { id: 'vs_eis_riese', name: 'Eis-Riese', zone: 'vilsalpsee' },
  { id: 'nk_schneesturm', name: 'Schneesturm-Geist', zone: 'neunerkoepfle' },
  { id: 'sw_toy_gremlin', name: 'Spielzeug-Kobold', zone: 'schattwald' },
  { id: 'fj_ice_sprite', name: 'Eis-Wichtel', zone: 'fuessener_joechle' },
];

export const HAT_CATALOG: readonly CosmeticItem<HatStyle>[] = [
  {
    id: 'classic',
    name: 'Classic Red Gnome Cap',
    description: 'The iconic pointed scarlet hat of the Nesselwängler Zwergenwald.',
    unlockHint: 'Always unlocked',
    isUnlocked: () => true,
  },
  {
    id: 'krampus_horns',
    name: 'Kramperl’s Wooden Horns',
    description: 'Cozy carved horns with a festive red holiday bow.',
    unlockHint: 'Scare Wild Krampus or befriend Kramperl',
    isUnlocked: (s) =>
      s.scaredBaddies.includes('zw_krampus') || s.helpedGnomes.includes('kramperl'),
  },
  {
    id: 'edelweiss_baker',
    name: 'Tannheim Edelweiss Cap',
    description: 'Forest-teal alpine hat tucked with a snowy Edelweiss blossom.',
    unlockHint: 'Help Klara or light the Tannheim Beacon',
    isUnlocked: (s) =>
      s.helpedGnomes.includes('klara') || s.litBeacons.includes('tannheim'),
  },
  {
    id: 'golden_star',
    name: 'Golden Summit Star Hat',
    description: 'Shimmering holiday cap crowned with a glowing Tyrolean star.',
    unlockHint: 'Sign the Giant Wooden Gipfelbuch atop Neunerköpfle',
    isUnlocked: (s) => s.gipfelbuchSigned || s.stamps.includes('stamp_neunerkoepfle'),
  },
  {
    id: 'stargazer',
    name: 'Alpine Star-Gazer Hat',
    description: 'Midnight-blue observatory cap twinkling with tiny golden constellations.',
    unlockHint: 'Light the Gimpelhaus Beacon or collect the Gimpelhaus / Füssener Jöchle Stamp',
    isUnlocked: (s) =>
      s.litBeacons.includes('gimpelhaus') ||
      s.stamps.includes('stamp_gimpelhaus') ||
      s.stamps.includes('stamp_fuessener_joechle'),
  },
  {
    id: 'frost_tiara',
    name: 'Frost-Queen Tiara Hat',
    description: 'Sparkling glacier-crystal winter crown glittering with starlight.',
    unlockHint: 'Unlock in the 🎁 Gift Shop (65 ❄️ Golden Snowflakes)',
    isUnlocked: (s) => s.shopUnlockedCosmetics.includes('frost_tiara'),
  },
];

export const SCARF_CATALOG: readonly CosmeticItem<ScarfStyle>[] = [
  {
    id: 'gold',
    name: 'Storybook Gold Scarf',
    description: 'Warm knitted golden wool woven in Nesselwängle.',
    unlockHint: 'Always unlocked',
    isUnlocked: () => true,
  },
  {
    id: 'frost_ice',
    name: 'Frost-Percht Ice Scarf',
    description: 'Glistening glacial-blue knitted scarf that shimmers in starlight.',
    unlockHint: 'Scare Frost-Percht or light the Haldensee Beacon',
    isUnlocked: (s) =>
      s.scaredBaddies.includes('hs_frost_percht') || s.litBeacons.includes('haldensee'),
  },
  {
    id: 'holly_red',
    name: 'Festive Holly-Red Scarf',
    description: 'Bright crimson Christmas scarf awarded to seasoned trail hikers.',
    unlockHint: 'Collect 3 or more Trail Stamps',
    isUnlocked: (s) => s.stamps.length >= 3,
  },
  {
    id: 'toymaker_stripe',
    name: 'Toymaker’s Striped Scarf',
    description: 'Festive ruby-and-gold striped scarf stitched in Meister Kaspar’s Workshop.',
    unlockHint: 'Light the Schattwald Beacon, scare Spielzeug-Kobold, or collect the Schattwald Stamp',
    isUnlocked: (s) =>
      s.litBeacons.includes('schattwald') ||
      s.scaredBaddies.includes('sw_toy_gremlin') ||
      s.stamps.includes('stamp_schattwald'),
  },
  {
    id: 'aurora_rainbow',
    name: 'Aurora Rainbow Scarf',
    description: 'Color-shifting northern-lights knitted scarf that shimmers as Seppi walks.',
    unlockHint: 'Unlock in the 🎁 Gift Shop (65 ❄️ Golden Snowflakes)',
    isUnlocked: (s) => s.shopUnlockedCosmetics.includes('aurora_rainbow'),
  },
];

export const COMPANION_ACCESSORY_CATALOG: readonly CosmeticItem<CompanionAccessoryId>[] = [
  {
    id: 'none',
    name: 'Natural Fur & Scales',
    description: 'Au naturel—showing off your Waldfreund’s cozy Alpine colors.',
    unlockHint: 'Always unlocked',
    isUnlocked: () => true,
  },
  {
    id: 'tyrolean_hat',
    name: 'Tiny Tyrolean Hat',
    description: 'Jaunty forest-green North Tyrol felt hat tucked with a snowy feather.',
    unlockHint: 'Hatch your first speckled egg from Opa Wastl',
    isUnlocked: (s) =>
      s.companions.unlockedAccessories.includes('tyrolean_hat') ||
      s.companions.discoveredForms.includes('baby_wurmchen') ||
      s.companions.owned.some((c) => c.stage !== 'egg'),
  },
  {
    id: 'bell_collar',
    name: 'Alpine Bell Collar',
    description: 'Festive crimson wool collar with a shiny golden Tyrolean cowbell.',
    unlockHint: 'Play any Waldfreund mini-game together (Fetch, Berries, Echo, or Hide & Seek)',
    isUnlocked: (s) =>
      s.companions.unlockedAccessories.includes('bell_collar') ||
      Object.values(s.companions.miniGameCounts).some((n) => n > 0) ||
      COMPANION_STAMPS.some((st) => s.stamps.includes(st.id)),
  },
  {
    id: 'matching_scarf',
    name: 'Matching Knitted Scarf',
    description: 'A snug mini winter scarf that automatically matches Seppi’s equipped scarf!',
    unlockHint: 'Raise a Waldfreund to Young stage or collect 2+ Stamps',
    isUnlocked: (s) =>
      s.companions.unlockedAccessories.includes('matching_scarf') ||
      s.companions.owned.some((c) => c.stage === 'young' || c.stage === 'grown') ||
      s.stamps.length >= 2,
  },
  {
    id: 'edelweiss_crown',
    name: 'Edelweiss Flower Crown',
    description: 'Delicate snowy Alpine Edelweiss star-blossoms woven into a royal wreath.',
    unlockHint: 'Raise a Waldfreund to Grown stage or light 2+ Christmas Beacons',
    isUnlocked: (s) =>
      s.companions.unlockedAccessories.includes('edelweiss_crown') ||
      s.companions.owned.some((c) => c.stage === 'grown') ||
      s.litBeacons.length >= 2,
  },
  {
    id: 'starlight_collar',
    name: 'Starlight Aurora Collar',
    description: 'Midnight-blue velvet collar twinkling with a miniature golden constellation star.',
    unlockHint: 'Light any Explorer Wing beacon, scare Eis-Wichtel, or collect 5+ Stamps',
    isUnlocked: (s) =>
      s.companions.unlockedAccessories.includes('starlight_collar') ||
      s.stamps.length >= 5 ||
      s.scaredBaddies.includes('fj_ice_sprite') ||
      s.litBeacons.includes('graen_alm') ||
      s.litBeacons.includes('schattwald') ||
      s.litBeacons.includes('fuessener_joechle') ||
      s.litBeacons.includes('gimpelhaus'),
  },
  {
    id: 'mini_santa_cap',
    name: 'Mini Santa Cap',
    description: 'Fuzzy festive crimson Santa cap with a fluffy white pom-pom!',
    unlockHint: 'Unlock in the 🎁 Gift Shop (55 ❄️ Golden Snowflakes)',
    isUnlocked: (s) =>
      s.companions.unlockedAccessories.includes('mini_santa_cap') ||
      s.shopUnlockedCosmetics.includes('mini_santa_cap'),
  },
];

