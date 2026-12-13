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
];

