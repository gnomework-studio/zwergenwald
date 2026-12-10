import type { HatStyle, SaveDataV1, ScarfStyle, ZoneId } from '../types';

export interface CosmeticItem<T extends string> {
  id: T;
  name: string;
  description: string;
  unlockHint: string;
  isUnlocked: (state: Readonly<SaveDataV1>) => boolean;
}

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
];

export const BADDIE_REGISTRY: readonly { id: string; name: string; zone: ZoneId }[] = [
  { id: 'zw_krampus', name: 'Wild Krampus', zone: 'zwergenwald' },
  { id: 'hs_frost_percht', name: 'Frost-Percht', zone: 'haldensee' },
  { id: 'th_snow_goblin', name: 'Schnee-Kobold', zone: 'tannheim' },
  { id: 'vs_eis_riese', name: 'Eis-Riese', zone: 'vilsalpsee' },
  { id: 'nk_schneesturm', name: 'Schneesturm-Geist', zone: 'neunerkoepfle' },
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
