import type { ZoneId, ZoneMeta } from '../types';

export const VALLEY_BEACON_ZONES: ZoneId[] = ['zwergenwald', 'haldensee', 'tannheim', 'vilsalpsee'];

export const ZONE_ORDER: ZoneId[] = [
  'zwergenwald',
  'haldensee',
  'tannheim',
  'vilsalpsee',
  'neunerkoepfle',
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
};
