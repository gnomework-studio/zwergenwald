import type { ZoneId, ZoneMeta } from '../types';

export const VALLEY_BEACON_ZONES: ZoneId[] = ['zwergenwald', 'haldensee', 'tannheim', 'vilsalpsee'];

export const ZONE_ORDER: ZoneId[] = [
  'zwergenwald',
  'haldensee',
  'tannheim',
  'vilsalpsee',
  'neunerkoepfle',
  'graen_alm',
  'schattwald',
  'fuessener_joechle',
  'gimpelhaus',
  'rote_flueh',
];

export const ZONES: Record<ZoneId, ZoneMeta> = {
  zwergenwald: {
    id: 'zwergenwald',
    name: 'Nesselwängler Zwergenwald',
    subtitle: 'Enchanted Spruce Forest • Home Hub',
    description:
      'Snowy spruce trunks, cozy tree-stump burrows, the carved welcome sign, and the Great Valley Tree clearing.',
    spawn: [0, 14],
    size: 132,
    beaconGnomeHint: 'Talk to Opa Wastl & thaw the frozen crossroads sign',
  },
  haldensee: {
    id: 'haldensee',
    name: 'Haldensee',
    subtitle: 'Frozen Alpine Lake • East Trail',
    description:
      'A gleaming frozen lake ringed by snowbanks, wooden boathouses, sled jump ramps, and a sweeping downhill slope.',
    spawn: [0, 34],
    size: 140,
    beaconGnomeHint: 'Sled down to the ice and light the 4 frozen lake lanterns',
  },
  tannheim: {
    id: 'tannheim',
    name: 'Tannheim Village',
    subtitle: 'Tyrolean Christmas Square • West Trail',
    description:
      'Half-timbered snowy chalets with curling chimney smoke, festive Christkindlmarkt stalls, and the onion-dome chapel.',
    spawn: [0, 30],
    size: 128,
    beaconGnomeHint: 'Help Klara & ring the chapel Christmas bell melody',
  },
  vilsalpsee: {
    id: 'vilsalpsee',
    name: 'Vilsalpsee',
    subtitle: 'Glacial Mountain Reserve • South Trail',
    description:
      'Snow-draped alpine cliffs, frozen waterfalls, a tranquil glacial lake, and Kramperl’s cozy glowing mountain cave.',
    spawn: [0, 36],
    size: 144,
    beaconGnomeHint: 'Visit Kramperl’s cave & glide the twilight sled slalom',
  },
  neunerkoepfle: {
    id: 'neunerkoepfle',
    name: 'Neunerköpfle Summit',
    subtitle: 'Alpine Gondola & Giant Gipfelbuch • Bonus Peak',
    description:
      'Board the red-and-gold Tannheimer Tal gondola up to the snowy summit, sign the giant wooden Gipfelbuch, and glide back down!',
    spawn: [0, 38],
    size: 148,
    beaconGnomeHint: 'Bonus Summit: Ride the gondola & sign the giant Gipfelbuch',
  },
  graen_alm: {
    id: 'graen_alm',
    name: 'Grän Fairy-Tale Alm',
    subtitle: 'Peaceful Pasture & Tyrolean Sennerei • Explorer Wing',
    description:
      'Snow-blanketed Alpine pastures, friendly snow-goats, a giant glowing Advent wreath, and Sennerin Frieda’s warm Sennerei dairy.',
    spawn: [0, 30],
    size: 132,
    beaconGnomeHint: 'Ring 3 pasture cowbells & peek inside the Sennerei for a Silver-Feathered Egg!',
  },
  schattwald: {
    id: 'schattwald',
    name: 'Schattwald Covered Bridge',
    subtitle: 'Historic Timber Bridge & Toymaker’s Workshop • Explorer Wing',
    description:
      'A snow-roofed wooden Alpine bridge over a twinkling frozen creek, glowing snow-globes, and Meister Kaspar’s Toymaker Workshop.',
    spawn: [0, 30],
    size: 134,
    beaconGnomeHint: 'Visit Meister Kaspar’s Workshop for the 🎺 Brass Alpenhorn & gather 3 wind-up stars!',
  },
  fuessener_joechle: {
    id: 'fuessener_joechle',
    name: 'Füssener Jöchle Ice Cave',
    subtitle: 'High Panoramic Ridge & Crystal Cavern • Explorer Wing',
    description:
      'High-altitude snowy slopes, sweeping sled lines, and a shimmering turquoise crystal cave that echoes with Alpenhorn music.',
    spawn: [0, 34],
    size: 144,
    beaconGnomeHint: 'Harmonize the 3 glowing crystal arches inside the Ice Cave with your Alpenhorn!',
  },
  gimpelhaus: {
    id: 'gimpelhaus',
    name: 'Gimpelhaus Observatory',
    subtitle: 'Starlight Mountain Hut & Aurora Sky-Bridge • Explorer Wing',
    description:
      'A serene alpine refuge beneath the dramatic Gimpel spires with a spinning brass telescope and starry Christmas constellations.',
    spawn: [0, 32],
    size: 138,
    beaconGnomeHint: 'Illuminate 3 Christmas constellations across the sky with your Alpenhorn!',
  },
  rote_flueh: {
    id: 'rote_flueh',
    name: 'Rote Flüh Peak',
    subtitle: 'Rosy Alpine Cliff Ascent & Gipfelkreuz • Climbing Challenge',
    description:
      'Towering rosy-red limestone cliffs above Gimpelhaus! Earn the Climbing Axe from Bergführer Alois, scale 4 warm-checkpoint ledges, and recruit Snowball Ace Gipfel-Fritzi at the summit!',
    spawn: [0, 34],
    size: 136,
    beaconGnomeHint: 'Find 3 Brass Pitons for the ⛏️ Climbing Axe & climb to the Rote Flüh summit!',
  },
};
