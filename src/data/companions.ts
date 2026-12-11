import type {
  CompanionCareStyle,
  CompanionElement,
  CompanionFoodId,
  CompanionStage,
  CompanionZoneAffinity,
  ZoneId,
} from '../types';

export type CompanionFeatureKind =
  | 'none'
  | 'moss'
  | 'crystals'
  | 'fins'
  | 'wings'
  | 'gingerbread'
  | 'aurora';

export interface CompanionFormDef {
  id: string;
  germanName: string;
  englishSubtitle: string;
  stage: CompanionStage;
  element: CompanionElement | null;
  careStyle: CompanionCareStyle | null;
  bodyColor: number;
  bellyColor: number;
  accentColor: number;
  emissiveColor: number;
  emissiveIntensity: number;
  scale: number;
  chubbiness: number; // > 1 rounder/fluffier, < 1 sleeker/longer
  tailLength: number;
  feature: CompanionFeatureKind;
  description: string;
  unlockHint: string;
}

export interface CompanionFoodDef {
  id: CompanionFoodId;
  name: string;
  icon: string;
  hunger: number;
  energy: number;
  fun: number;
  cozy: number;
  affinity: Partial<Record<CompanionZoneAffinity, number>>;
  careStyle: CompanionCareStyle;
  carePoints: number;
  growthPoints: number;
  flavorText: string;
}

export const PRESET_COMPANION_NAMES: readonly string[] = [
  'Wuschel',
  'Schneeflocke',
  'Keks',
  'Fips',
  'Tannli',
  'Flöckchen',
  'Zirbel',
  'Sternli',
];

export const ELEMENT_TIE_ORDER: readonly CompanionZoneAffinity[] = [
  'forest',
  'frost',
  'water',
  'sky',
  'cozy',
];

export const ZONE_TO_AFFINITY: Record<ZoneId, CompanionZoneAffinity> = {
  zwergenwald: 'forest',
  haldensee: 'frost',
  vilsalpsee: 'water',
  neunerkoepfle: 'sky',
  tannheim: 'cozy',
};

export const ELEMENT_AURA_COLORS: Record<CompanionElement, number> = {
  forest: 0x4fd48b,
  frost: 0x8be4ff,
  water: 0x45b8e6,
  sky: 0xd9ecff,
  cozy: 0xffb357,
  aurora: 0xb98bff,
};

export const ELEMENT_LEANING_HINTS: Record<CompanionElement, string> = {
  forest: 'keeps sniffing the mossy spruce needles…',
  frost: 'keeps gazing toward the sparkling frozen lake…',
  water: 'loves listening to the rushing waterfall at Vilsalpsee…',
  sky: 'keeps hopping and looking up at the high snowy peaks…',
  cozy: 'keeps wiggling toward the warm gingerbread scent of Tannheim…',
  aurora: 'is shimmering with rare rainbow Alpine starlight!',
};

export const CARE_STYLE_LEANING_HINTS: Record<CompanionCareStyle, string> = {
  fluffy: 'is getting wonderfully round, snuggly, and fluffy!',
  sleek: 'is feeling bouncy, curious, and swift on its paws!',
};

export const COMPANION_FOODS: readonly CompanionFoodDef[] = [
  {
    id: 'lebkuchen',
    name: 'Lebkuchen',
    icon: '🍪',
    hunger: 24,
    energy: 4,
    fun: 6,
    cozy: 12,
    affinity: { cozy: 7 },
    careStyle: 'fluffy',
    carePoints: 5,
    growthPoints: 8,
    flavorText: 'Spiced gingerbread star straight from Tannheim!',
  },
  {
    id: 'bergkaese',
    name: 'Bergkäse',
    icon: '🧀',
    hunger: 28,
    energy: 8,
    fun: 4,
    cozy: 6,
    affinity: { frost: 7 },
    careStyle: 'fluffy',
    carePoints: 5,
    growthPoints: 8,
    flavorText: 'Savory North Tyrol mountain cheese!',
  },
  {
    id: 'apple',
    name: 'Alpine Apple',
    icon: '🍎',
    hunger: 20,
    energy: 6,
    fun: 10,
    cozy: 4,
    affinity: { water: 7 },
    careStyle: 'sleek',
    carePoints: 5,
    growthPoints: 8,
    flavorText: 'Crisp, juicy orchard apple from the valley!',
  },
  {
    id: 'kaspressknoedel',
    name: 'Kaspressknödel',
    icon: '🥟',
    hunger: 32,
    energy: 10,
    fun: 4,
    cozy: 14,
    affinity: { cozy: 5, forest: 3 },
    careStyle: 'fluffy',
    carePoints: 6,
    growthPoints: 9,
    flavorText: 'Warm, toasty Tyrolean cheese dumpling!',
  },
  {
    id: 'hot_cocoa',
    name: 'Hot Cocoa',
    icon: '☕',
    hunger: 12,
    energy: 12,
    fun: 6,
    cozy: 30,
    affinity: { cozy: 6, frost: 2 },
    careStyle: 'fluffy',
    carePoints: 5,
    growthPoints: 8,
    flavorText: 'Steaming mug of sweet Alpine Kinderpunsch cocoa!',
  },
  {
    id: 'forest_berries',
    name: 'Forest Berries',
    icon: '🫐',
    hunger: 18,
    energy: 8,
    fun: 14,
    cozy: 4,
    affinity: { forest: 5, sky: 5 },
    careStyle: 'sleek',
    carePoints: 6,
    growthPoints: 8,
    flavorText: 'Sweet winter berries picked under snowy spruces!',
  },
];

export const COMPANION_FORMS: readonly CompanionFormDef[] = [
  // Egg & Baby
  {
    id: 'egg',
    germanName: 'Waldei',
    englishSubtitle: 'Speckled Spruce Egg',
    stage: 'egg',
    element: null,
    careStyle: null,
    bodyColor: 0xf4ecd8,
    bellyColor: 0x3b8a76,
    accentColor: 0xe6b85c,
    emissiveColor: 0xffe49e,
    emissiveIntensity: 0.14,
    scale: 0.72,
    chubbiness: 1.0,
    tailLength: 0.2,
    feature: 'none',
    description: 'A cozy speckled egg Opa Wastl found nestled beneath the old spruce.',
    unlockHint: 'Light your first Christmas beacon and visit Opa Wastl.',
  },
  {
    id: 'baby_wurmchen',
    germanName: 'Wurmchen',
    englishSubtitle: 'Baby Tatzelwurm',
    stage: 'baby',
    element: null,
    careStyle: null,
    bodyColor: 0x5aa67e,
    bellyColor: 0xf5e8c8,
    accentColor: 0xd98a5f,
    emissiveColor: 0x000000,
    emissiveIntensity: 0,
    scale: 0.78,
    chubbiness: 1.08,
    tailLength: 0.9,
    feature: 'none',
    description: 'A tiny, curious Alpine Tatzelwurm with cat-like whiskers and stubby paws.',
    unlockHint: 'Carry Opa Wastl’s speckled egg on your snowy walk until it hatches.',
  },

  // 6 Young Forms (Element decided at Baby -> Young)
  {
    id: 'young_forest',
    germanName: 'Mooswurm',
    englishSubtitle: 'Young Moss Friend',
    stage: 'young',
    element: 'forest',
    careStyle: null,
    bodyColor: 0x3b8c62,
    bellyColor: 0xdfefd6,
    accentColor: 0x89d678,
    emissiveColor: 0x1c4a2e,
    emissiveIntensity: 0.15,
    scale: 0.96,
    chubbiness: 1.02,
    tailLength: 1.08,
    feature: 'moss',
    description: 'Soft forest moss and tiny pine sprouts grow along its cozy back.',
    unlockHint: 'Explore Nesselwängler Zwergenwald and share Forest Berries.',
  },
  {
    id: 'young_frost',
    germanName: 'Eiswurm',
    englishSubtitle: 'Young Frost Friend',
    stage: 'young',
    element: 'frost',
    careStyle: null,
    bodyColor: 0x6ec3e8,
    bellyColor: 0xeaf8ff,
    accentColor: 0xc2f2ff,
    emissiveColor: 0x3b99cc,
    emissiveIntensity: 0.25,
    scale: 0.96,
    chubbiness: 1.0,
    tailLength: 1.08,
    feature: 'crystals',
    description: 'Sparkling ice crystals chime softly along its spine when it hops.',
    unlockHint: 'Spend time gliding at Haldensee and snack on Bergkäse.',
  },
  {
    id: 'young_water',
    germanName: 'Seewurm',
    englishSubtitle: 'Young Lake Friend',
    stage: 'young',
    element: 'water',
    careStyle: null,
    bodyColor: 0x2f8fb0,
    bellyColor: 0xd9f4f7,
    accentColor: 0x6be0e8,
    emissiveColor: 0x1d6885,
    emissiveIntensity: 0.2,
    scale: 0.96,
    chubbiness: 0.96,
    tailLength: 1.18,
    feature: 'fins',
    description: 'Sleek glacial fins help it splash and skim over Vilsalpsee’s waters.',
    unlockHint: 'Explore snowy Vilsalpsee and share crisp Alpine Apples.',
  },
  {
    id: 'young_sky',
    germanName: 'Wolkenwurm',
    englishSubtitle: 'Young Sky Friend',
    stage: 'young',
    element: 'sky',
    careStyle: null,
    bodyColor: 0xa4c8f2,
    bellyColor: 0xf8fbff,
    accentColor: 0xffe294,
    emissiveColor: 0x6ea4e8,
    emissiveIntensity: 0.22,
    scale: 0.95,
    chubbiness: 0.94,
    tailLength: 1.12,
    feature: 'wings',
    description: 'Feathery mountain wings flutter excitedly whenever you jump or glide.',
    unlockHint: 'Visit high Neunerköpfle Summit and share Forest Berries.',
  },
  {
    id: 'young_cozy',
    germanName: 'Kekswurm',
    englishSubtitle: 'Young Gingerbread Friend',
    stage: 'young',
    element: 'cozy',
    careStyle: null,
    bodyColor: 0xb67242,
    bellyColor: 0xfff1dc,
    accentColor: 0xf7e9d2,
    emissiveColor: 0x703b14,
    emissiveIntensity: 0.16,
    scale: 0.98,
    chubbiness: 1.08,
    tailLength: 1.02,
    feature: 'gingerbread',
    description: 'Smells warmly of cinnamon, honey, and Klara’s fresh gingerbread icing!',
    unlockHint: 'Hang out in Tannheim & Klara’s Bakery and share Lebkuchen or Hot Cocoa.',
  },
  {
    id: 'young_aurora',
    germanName: 'Sternenwurm',
    englishSubtitle: 'Young Aurora Friend',
    stage: 'young',
    element: 'aurora',
    careStyle: null,
    bodyColor: 0x8a79e6,
    bellyColor: 0xe6fff7,
    accentColor: 0x6bf0d2,
    emissiveColor: 0x8d63ff,
    emissiveIntensity: 0.5,
    scale: 0.98,
    chubbiness: 1.0,
    tailLength: 1.16,
    feature: 'aurora',
    description: 'A rare, gently glowing friend touched by the Christmas Eve Aurora!',
    unlockHint: 'Explore many different zones and feed a balanced mix of Tyrolean treats.',
  },

  // 12 Grown Forms (6 Elements x 2 Care Styles: Fluffy vs Sleek)
  {
    id: 'grown_forest_fluffy',
    germanName: 'Tannenbär',
    englishSubtitle: 'Fluffy Spruce Guardian',
    stage: 'grown',
    element: 'forest',
    careStyle: 'fluffy',
    bodyColor: 0x2c7852,
    bellyColor: 0xebf5df,
    accentColor: 0x9ce079,
    emissiveColor: 0x205737,
    emissiveIntensity: 0.2,
    scale: 1.22,
    chubbiness: 1.24,
    tailLength: 1.12,
    feature: 'moss',
    description: 'Round, cuddly, and tufted with soft mossy spruce boughs—the coziest hug in the woods.',
    unlockHint: 'Raise a Moss Friend with extra treats, warmth, and cozy naps.',
  },
  {
    id: 'grown_forest_sleek',
    germanName: 'Waldsprinter',
    englishSubtitle: 'Swift Pine Runner',
    stage: 'grown',
    element: 'forest',
    careStyle: 'sleek',
    bodyColor: 0x2e8a5c,
    bellyColor: 0xdff5df,
    accentColor: 0xf2c94c,
    emissiveColor: 0x1b5e3c,
    emissiveIntensity: 0.22,
    scale: 1.18,
    chubbiness: 0.86,
    tailLength: 1.38,
    feature: 'moss',
    description: 'Nimble and graceful, leaping over snowy roots with golden pine needles on its tail.',
    unlockHint: 'Raise a Moss Friend with lots of exploring, gliding, and playtime.',
  },
  {
    id: 'grown_frost_fluffy',
    germanName: 'Schneewolke',
    englishSubtitle: 'Fluffy Snowdrift Friend',
    stage: 'grown',
    element: 'frost',
    careStyle: 'fluffy',
    bodyColor: 0x7fd2f2,
    bellyColor: 0xf4fcff,
    accentColor: 0xd4f7ff,
    emissiveColor: 0x4ba8d8,
    emissiveIntensity: 0.32,
    scale: 1.22,
    chubbiness: 1.25,
    tailLength: 1.1,
    feature: 'crystals',
    description: 'Plump like a fresh snowball dusted with glittering Haldensee frost crystals.',
    unlockHint: 'Raise a Frost Friend with plenty of Bergkäse, cocoa, and cozy care.',
  },
  {
    id: 'grown_frost_sleek',
    germanName: 'Kristallpfeil',
    englishSubtitle: 'Sleek Crystal Glider',
    stage: 'grown',
    element: 'frost',
    careStyle: 'sleek',
    bodyColor: 0x4ba8e0,
    bellyColor: 0xe6f8ff,
    accentColor: 0x9ef0ff,
    emissiveColor: 0x2d8fd4,
    emissiveIntensity: 0.36,
    scale: 1.18,
    chubbiness: 0.85,
    tailLength: 1.42,
    feature: 'crystals',
    description: 'Darts like a shimmering icicle comet beside your wooden sled across frozen ice!',
    unlockHint: 'Raise a Frost Friend with lots of sledding and playful games.',
  },
  {
    id: 'grown_water_fluffy',
    germanName: 'Wellenknuff',
    englishSubtitle: 'Fluffy Lake Otter-Wurm',
    stage: 'grown',
    element: 'water',
    careStyle: 'fluffy',
    bodyColor: 0x359ab8,
    bellyColor: 0xe6fafc,
    accentColor: 0x8ef0f0,
    emissiveColor: 0x1d708c,
    emissiveIntensity: 0.24,
    scale: 1.22,
    chubbiness: 1.22,
    tailLength: 1.22,
    feature: 'fins',
    description: 'Chubby and cheerful like a winter river otter, with pearl-tipped fins.',
    unlockHint: 'Raise a Lake Friend with warm cuddles and hearty Tyrolean treats.',
  },
  {
    id: 'grown_water_sleek',
    germanName: 'Bachflitzer',
    englishSubtitle: 'Swift Stream Swimmer',
    stage: 'grown',
    element: 'water',
    careStyle: 'sleek',
    bodyColor: 0x227fa6,
    bellyColor: 0xd4f6fa,
    accentColor: 0x5ff0eb,
    emissiveColor: 0x19698f,
    emissiveIntensity: 0.28,
    scale: 1.18,
    chubbiness: 0.84,
    tailLength: 1.46,
    feature: 'fins',
    description: 'Ribbons of turquoise fins let it glide effortlessly over mountain lakes and snow.',
    unlockHint: 'Raise a Lake Friend with lots of exploring and playful adventures.',
  },
  {
    id: 'grown_sky_fluffy',
    germanName: 'Gipfelflausch',
    englishSubtitle: 'Fluffy Cloud-Wing',
    stage: 'grown',
    element: 'sky',
    careStyle: 'fluffy',
    bodyColor: 0xb4d4fa,
    bellyColor: 0xffffff,
    accentColor: 0xffe48c,
    emissiveColor: 0x7cb0f2,
    emissiveIntensity: 0.28,
    scale: 1.22,
    chubbiness: 1.22,
    tailLength: 1.15,
    feature: 'wings',
    description: 'Soft as a sunlit Neunerköpfle cloud, floating happily beside you on snowy breezes.',
    unlockHint: 'Raise a Sky Friend with warm snuggles and yummy snacks.',
  },
  {
    id: 'grown_sky_sleek',
    germanName: 'Windsegler',
    englishSubtitle: 'Sleek Alpine Glider',
    stage: 'grown',
    element: 'sky',
    careStyle: 'sleek',
    bodyColor: 0x7eaef2,
    bellyColor: 0xf4f9ff,
    accentColor: 0xffd566,
    emissiveColor: 0x548de8,
    emissiveIntensity: 0.34,
    scale: 1.2,
    chubbiness: 0.84,
    tailLength: 1.44,
    feature: 'wings',
    description: 'Broad, graceful wings soar alongside Seppi’s scarf-glide high above the valley!',
    unlockHint: 'Raise a Sky Friend with lots of gliding, jumping, and playtime.',
  },
  {
    id: 'grown_cozy_fluffy',
    germanName: 'Lebkuchenbär',
    englishSubtitle: 'Plump Gingerbread Buddy',
    stage: 'grown',
    element: 'cozy',
    careStyle: 'fluffy',
    bodyColor: 0xa86436,
    bellyColor: 0xfff5e4,
    accentColor: 0xd9383a,
    emissiveColor: 0x6e3712,
    emissiveIntensity: 0.22,
    scale: 1.24,
    chubbiness: 1.28,
    tailLength: 1.06,
    feature: 'gingerbread',
    description: 'Swirled with sugar frosting and crimson berry buttons—warm as a Christmas oven!',
    unlockHint: 'Raise a Gingerbread Friend with extra Lebkuchen, cocoa, and cozy naps.',
  },
  {
    id: 'grown_cozy_sleek',
    germanName: 'Zimtstern',
    englishSubtitle: 'Sprightly Cinnamon Star',
    stage: 'grown',
    element: 'cozy',
    careStyle: 'sleek',
    bodyColor: 0xc27a46,
    bellyColor: 0xfff2d9,
    accentColor: 0xf4c842,
    emissiveColor: 0x8c4c19,
    emissiveIntensity: 0.26,
    scale: 1.18,
    chubbiness: 0.86,
    tailLength: 1.36,
    feature: 'gingerbread',
    description: 'Dashes around Tannheim square leaving tiny golden cinnamon-sugar sparkles!',
    unlockHint: 'Raise a Gingerbread Friend with lots of games and village exploring.',
  },
  {
    id: 'grown_aurora_fluffy',
    germanName: 'Polarlicht-Fluff',
    englishSubtitle: 'Rare Fluffy Aurora Friend',
    stage: 'grown',
    element: 'aurora',
    careStyle: 'fluffy',
    bodyColor: 0x7c6de6,
    bellyColor: 0xebfff9,
    accentColor: 0x6ef7d2,
    emissiveColor: 0x9966ff,
    emissiveIntensity: 0.65,
    scale: 1.25,
    chubbiness: 1.24,
    tailLength: 1.24,
    feature: 'aurora',
    description: 'A luminous, pillowy Christmas-Eve legend that shimmers in every color of the northern lights.',
    unlockHint: 'Raise a rare Aurora Friend with extra cozy care and treats.',
  },
  {
    id: 'grown_aurora_sleek',
    germanName: 'Polarlicht-Blitz',
    englishSubtitle: 'Rare Starlight Comet',
    stage: 'grown',
    element: 'aurora',
    careStyle: 'sleek',
    bodyColor: 0x5c8df2,
    bellyColor: 0xe6fffc,
    accentColor: 0xff94e2,
    emissiveColor: 0x5ce6d0,
    emissiveIntensity: 0.7,
    scale: 1.22,
    chubbiness: 0.84,
    tailLength: 1.5,
    feature: 'aurora',
    description: 'A dazzling, swift ribbon of Alpine starlight that dances across the snowy valley!',
    unlockHint: 'Raise a rare Aurora Friend with lots of exploring and playful games.',
  },
];

const FORM_MAP = new Map<string, CompanionFormDef>(COMPANION_FORMS.map((f) => [f.id, f]));
const FOOD_MAP = new Map<CompanionFoodId, CompanionFoodDef>(COMPANION_FOODS.map((f) => [f.id, f]));

export function getCompanionForm(formId: string): CompanionFormDef {
  return FORM_MAP.get(formId) ?? COMPANION_FORMS[1];
}

export function getCompanionFood(foodId: CompanionFoodId): CompanionFoodDef {
  return FOOD_MAP.get(foodId) ?? COMPANION_FOODS[0];
}

export function getFormIdForStage(
  stage: CompanionStage,
  element: CompanionElement | null,
  careStyle: CompanionCareStyle | null,
): string {
  if (stage === 'egg') return 'egg';
  if (stage === 'baby') return 'baby_wurmchen';
  const el = element ?? 'forest';
  if (stage === 'young') return `young_${el}`;
  const style = careStyle ?? 'fluffy';
  return `grown_${el}_${style}`;
}
