import type { DialogueLine, SaveDataV1 } from '../types';
import { VALLEY_BEACON_ZONES } from './zones';

/**
 * Generates contextual, cozy Tyrolean-flavored English dialogue for all 14 gnomes.
 */
export function buildGnomeDialogue(gnomeId: string, state: SaveDataV1): DialogueLine[] {
  const valleyLit = VALLEY_BEACON_ZONES.filter((z) => state.litBeacons.includes(z)).length;
  const canGetFirstEgg = valleyLit >= 1 && state.companions.owned.length === 0;
  const canGetNextEgg =
    valleyLit >= 1 &&
    state.companions.owned.length > 0 &&
    state.companions.owned.length < 6 &&
    state.companions.owned.every((c) => c.stage === 'grown');

  if (gnomeId === 'opa_wastl' && (canGetFirstEgg || canGetNextEgg)) {
    return [
      {
        id: 'start',
        speaker: 'Opa Wastl',
        text: canGetFirstEgg
          ? 'Griaß di, Seppi! Look what I found tucked under the old spruce right after you lit your first beacon—a warm speckled egg!'
          : 'Servus, Seppi! Your grown Waldfreund looks so proud—and would you believe I found another speckled egg nestled under the old spruce?',
        nextId: 'give_egg',
      },
      {
        id: 'give_egg',
        speaker: 'Opa Wastl',
        text: 'Carry it with you on your snowy adventures for a few minutes and keep it cozy by your lantern—tap the 🐾 paw button anytime to care for your new forest friend!',
        onEnterAction: 'give_companion_egg',
      },
    ];
  }

  if (gnomeId === 'kaspar' && !state.unlockedItems.alpenhorn) {
    return [
      {
        id: 'start',
        speaker: 'Meister Kaspar',
        text: 'Griaß di at Schattwald Covered Bridge, Seppi! A cheeky wind-up Spielzeug-Kobold scattered 3 of my glowing Wind-Up Stars across the creek!',
        nextId: 'gift_horn',
      },
      {
        id: 'gift_horn',
        speaker: 'Meister Kaspar',
        text: 'Here—take my handcrafted golden Brass Alpenhorn! Tap 🎺 Horn (or press [H]) to send musical echoes that make pets & snow-goats dance, pause baddies in a goofy jig, and call runaway stars!',
        onEnterAction: 'unlock_alpenhorn',
      },
    ];
  }

  if (state.finaleCompleted) {
    return buildPostFinaleDialogue(gnomeId);
  }

  switch (gnomeId) {
    case 'opa_wastl': {
      if (valleyLit >= 4) {
        return [
          {
            id: 'start',
            speaker: 'Opa Wastl',
            text: 'Griaß di, Seppi! All 4 valley beacons across Tannheimer Tal are glowing—are you ready to light the Great Valley Tree?',
            choices: [
              { label: 'Light the Great Valley Tree!', action: 'trigger_finale' },
              { label: 'Just a moment, I want to explore more.' },
            ],
          },
        ];
      }
      if (!state.unlockedItems.lantern) {
        return [
          {
            id: 'start',
            speaker: 'Opa Wastl',
            text: 'Griaß di, little Seppi! Did you feel that cheeky Alpine wind? It blew out our Christmas lanterns across Tannheimer Tal—from Haldensee all the way to Vilsalpsee!',
            nextId: 'give_lantern',
          },
          {
            id: 'give_lantern',
            speaker: 'Opa Wastl',
            text: 'Take my brass Christmas Lantern! Press [R] (or tap Lantern) to glow warmly. It can melt frost off frozen signs, warm chilly friends, and light our 4 valley beacons.',
            onEnterAction: 'unlock_lantern',
            nextId: 'hint',
          },
          {
            id: 'hint',
            speaker: 'Opa Wastl',
            text: 'First, help Berti thaw the wooden trail sign by the clearing edge so you can travel across the valley—and watch for red gnome hats peeking from behind the spruces!',
          },
        ];
      }
      const left = Math.max(0, 4 - valleyLit);
      return [
        {
          id: 'start',
          speaker: 'Opa Wastl',
          text: `Servus, Seppi! You've lit ${valleyLit} of 4 valley beacons and found ${state.foundGnomes.length} of 14 gnomes. Only ${left} beacon${left === 1 ? '' : 's'} left before Christmas Eve night!`,
          nextId: 'tip',
        },
        {
          id: 'tip',
          speaker: 'Opa Wastl',
          text: 'Tip: Collect golden Enchanted Pinecones and steaming Kinderpunsch mugs to boost your Warmth Stamina—and tap the 🐾 paw button anytime to pet or feed your Waldfreund!',
        },
      ];
    }

    case 'liesl': {
      const done = state.completedMiniGames.includes('snowball_toss');
      const activeComp = state.companions.owned.find((c) => c.id === state.companions.activeId);
      const canHideSeek = Boolean(activeComp && activeComp.stage !== 'egg');
      const hideChoice = canHideSeek
        ? [
            {
              label: `🙈 Play Hide & Seek with ${activeComp!.name}!`,
              action: 'start_companion_hide_and_seek',
            },
          ]
        : [];

      if (done) {
        return [
          {
            id: 'start',
            speaker: 'Liesl',
            text: canHideSeek
              ? `Heehee, what a snowy throw—and look how cute ${activeComp!.name} is! Want to play Hide & Seek together or toss snowballs again?`
              : 'Heehee, what a snowy throw! Those pine-bells rang all the way to Nesselwängle! Want to play Snowball Pinecone Toss again for fun?',
            choices: [
              ...hideChoice,
              { label: 'Sure, let’s toss snowballs!', action: 'start_snowball_toss' },
              { label: 'Maybe later, Servus!' },
            ],
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Liesl',
          text: 'Psst! You spotted my pointy red hat peeking out just like on the Zwergenwald welcome sign! Good eyes, Seppi!',
          nextId: 'invite',
        },
        {
          id: 'invite',
          speaker: 'Liesl',
          text: 'I hung 3 golden pine-bells up in the clearing! Hold [F] (or Right-Click) to aim your snowball arc and release to ring all 3 bells—I’ll give you an Enchanted Pinecone!',
          choices: [
            { label: 'Let’s play Snowball Toss!', action: 'start_snowball_toss' },
            ...hideChoice,
            { label: 'I’ll come right back!' },
          ],
        },
      ];
    }

    case 'berti': {
      if (state.trailSignThawed && state.litBeacons.includes('zwergenwald')) {
        return [
          {
            id: 'start',
            speaker: 'Berti the Carver',
            text: 'Wunderbar! The trail sign is crisp and readable again, and the Zwergenwald Beacon shines bright! Walk up to the wooden signpost anytime to visit Haldensee, Tannheim, or Vilsalpsee.',
          },
        ];
      }
      if (!state.unlockedItems.lantern) {
        return [
          {
            id: 'start',
            speaker: 'Berti the Carver',
            text: 'Servus, Seppi! The wind froze my carved wooden crossroads sign solid! Go ask Opa Wastl by the Great Valley Tree for his warm Christmas Lantern.',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Berti the Carver',
          text: 'Aha, you’ve got the warm lantern! Stand right beside the frosted wooden trail sign with your lantern lit to melt the ice—that’ll reopen the trails AND light our Zwergenwald Beacon!',
        },
      ];
    }

    case 'fritzi': {
      if (!state.unlockedItems.sled) {
        return [
          {
            id: 'start',
            speaker: 'Fritzi',
            text: 'Griaß di at Haldensee! Look at that sweeping hill leading straight onto the frozen lake—walking down it would be a crime!',
            nextId: 'gift',
          },
          {
            id: 'gift',
            speaker: 'Fritzi',
            text: 'Here—take my finest handcrafted Tyrolean Wooden Sled! Press [Shift] (or tap Sled) to hop on, carve down snowy hills, and glide smoothly across frozen ice!',
            onEnterAction: 'unlock_sled',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Fritzi',
          text: 'Woohoo! That wooden sled flies like a winter robin! Try sliding onto frozen Haldensee and chatting with Resi over by the boathouse pier.',
        },
      ];
    }

    case 'resi': {
      if (state.litBeacons.includes('haldensee')) {
        return [
          {
            id: 'start',
            speaker: 'Resi',
            text: 'The Haldensee Beacon reflects across the ice like liquid gold! Thank you, Seppi—you can still glide around the frozen lake anytime.',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Resi',
          text: 'Servus, Seppi! The gale scattered 4 frosted lake lanterns across frozen Haldensee. Glide out onto the ice with your sled and touch all 4 glowing rings with your lantern lit!',
          choices: [
            { label: 'Start the Haldensee Ice-Slide!', action: 'start_ice_slide' },
            { label: 'I’ll warm up first.' },
          ],
        },
      ];
    }

    case 'hansi': {
      if (state.helpedGnomes.includes('hansi')) {
        return [
          {
            id: 'start',
            speaker: 'Hansi',
            text: 'Brrr—well, not brrr anymore! That lantern warmth and spiced Kinderpunsch saved my toes. Frohe Weihnachten, Seppi!',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Hansi',
          text: 'B-b-brrr! My fishing hole froze solid and my mittens turned into icicles! Could you share a little glow from your Christmas Lantern?',
          choices: [
            { label: 'Hold the warm lantern close!', action: 'help_hansi' },
            { label: 'Hold on, I’ll grab my lantern!' },
          ],
        },
      ];
    }

    case 'klara': {
      if (state.unlockedItems.lebkuchenGift) {
        return [
          {
            id: 'start',
            speaker: 'Klara the Baker',
            text: 'Danke schön, Seppi! Hold onto that extra gingerbread Lebkuchen Star—word is a shy fuzzy gnome over at Vilsalpsee has a massive sweet tooth!',
          },
        ];
      }
      const found = state.lebkuchenFoundIds.length;
      if (found >= 3) {
        return [
          {
            id: 'start',
            speaker: 'Klara the Baker',
            text: 'All 3 of my gingerbread Lebkuchen Stars—rescued from the snowy eaves! Take this warm mug of Kinderpunsch AND a freshly frosted Lebkuchen gift for your travels!',
            onEnterAction: 'complete_klara',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Klara the Baker',
          text: `Griaß di! Welcome to Tannheim’s Christkindlmarkt! That naughty mountain gust blew 3 of my golden Lebkuchen Stars onto the snowy chalet porches and stalls (${found}/3 found).`,
          nextId: 'hint',
        },
        {
          id: 'hint',
          speaker: 'Klara the Baker',
          text: 'Bring all 3 back and I’ll share spiced Kinderpunsch and a special Lebkuchen treat!',
        },
      ];
    }

    case 'toni': {
      if (state.litBeacons.includes('tannheim')) {
        return [
          {
            id: 'start',
            speaker: 'Kapellmeister Toni',
            text: 'Bravo! Stille Nacht echoed across every chalet roof in Tannheim! Want to ring the chapel Christmas bells again?',
            choices: [
              { label: 'Ring the Christmas Bells!', action: 'start_bell_chimes' },
              { label: 'Maybe later, Servus!' },
            ],
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Kapellmeister Toni',
          text: 'Griaß di, young musician! Our onion-dome chapel bells need to chime the Christmas Eve harmony to light the Tannheim Beacon—listen closely and repeat the 4-bell melody!',
          choices: [
            { label: 'Let’s ring the Chapel Bells!', action: 'start_bell_chimes' },
            { label: 'Give me a second to listen around.' },
          ],
        },
      ];
    }

    case 'pip': {
      if (state.helpedGnomes.includes('pip')) {
        return [
          {
            id: 'start',
            speaker: 'Pip',
            text: 'Hehe, being cozy inside a cinnamon-scented market crate is the best seat in Tannheim! Go ring Toni’s chapel bells!',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Pip',
          text: 'Eep! You found me! I was just guarding the cinnamon apples—and maybe napping a tiny bit. Here, take this shiny Enchanted Pinecone I found under the stall!',
          onEnterAction: 'help_pip',
        },
      ];
    }

    case 'kramperl': {
      if (state.unlockedItems.starFlame) {
        return [
          {
            id: 'start',
            speaker: 'Kramperl',
            text: 'Heh… nobody’s ever given me a Lebkuchen Star before. Thank you, Seppi! I’ll polish my wooden horns and put on a red bow for the Great Valley Tree tonight!',
          },
        ];
      }
      if (state.unlockedItems.lebkuchenGift) {
        return [
          {
            id: 'start',
            speaker: 'Kramperl',
            text: 'O-oh! Please don’t run away—I know my wooden horns look spooky, I only brought the Summit Star-Flame into my cave to keep the snow from putting it out!',
            nextId: 'gift',
          },
          {
            id: 'gift',
            speaker: 'Kramperl',
            text: 'Wait… is that a fresh Tannheim Lebkuchen Star? For ME?!',
            choices: [
              { label: 'Share Klara’s Lebkuchen Star with Kramperl!', action: 'befriend_kramperl' },
            ],
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Kramperl',
          text: 'Eep—don’t be scared! I’m Kramperl! I rescued the golden Star-Flame from the snowstorm so it wouldn’t go out…',
          nextId: 'shy',
        },
        {
          id: 'shy',
          speaker: 'Kramperl',
          text: 'You’re welcome to take it to the Great Valley Tree! (And if you ever pass Klara’s bakery in Tannheim, I hear her Lebkuchen is heavenly…)',
          choices: [
            { label: 'Reassure Kramperl & accept the Star-Flame!', action: 'befriend_kramperl' },
            { label: 'I’ll bring you Lebkuchen from Tannheim first!' },
          ],
        },
      ];
    }

    case 'gretl': {
      if (state.helpedGnomes.includes('gretl')) {
        return [
          {
            id: 'start',
            speaker: 'Gretl the Mountaineer',
            text: 'Look at that view of Vilsalpsee framed by snow-capped North Tyrol peaks! Nothing beats an Alpine Christmas Eve.',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Gretl the Mountaineer',
          text: 'Berg Heil & Griaß di, Seppi! You climbed all the way up to the Vilsalpsee overlook! Warm your mittens with my summit thermos of spiced Kinderpunsch!',
          onEnterAction: 'help_gretl',
        },
      ];
    }

    case 'niko': {
      if (state.litBeacons.includes('vilsalpsee')) {
        return [
          {
            id: 'start',
            speaker: 'Niko',
            text: 'That twilight sled slalom lit up the whole glacial canyon! Want to carve down the Vilsalpsee lantern gates one more time?',
            choices: [
              { label: 'Ride the Sled Slalom again!', action: 'start_sled_slalom' },
              { label: 'Back to the valley, Servus!' },
            ],
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Niko',
          text: 'Servus, sledder! Hop on your wooden sled and carve downhill through all 6 golden lantern gates down to the Vilsalpsee shore to light the final mountain beacon!',
          choices: [
            { label: 'Start the Twilight Sled Slalom!', action: 'start_sled_slalom' },
            { label: 'Let me get my sled ready!' },
          ],
        },
      ];
    }

    case 'sepp_gondolier': {
      return [
        {
          id: 'start',
          speaker: 'Sepp the Gondolier',
          text: 'Griaß di at the Neunerköpfle Valley Station! Step up to our red-and-gold alpine gondola cabin and press [E] to glide straight up to the snowy summit!',
          nextId: 'tip',
        },
        {
          id: 'tip',
          speaker: 'Sepp the Gondolier',
          text: 'Watch out for the swirling Schneesturm-Geist near the peak—3 well-aimed snowballs [Hold F] will blow it right back into the clouds! And try sledding down the summit ramps!',
        },
      ];
    }

    case 'anni_cloud': {
      if (state.gipfelbuchSigned) {
        return [
          {
            id: 'start',
            speaker: 'Anni the Cloud-Watcher',
            text: 'Your signature gleams inside the Giant Wooden Gipfelbuch, Seppi! Try putting on your new Golden Summit Star Hat in your 📖 Scrapbook & Wardrobe—then ride the wooden jump ramps back down!',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Anni the Cloud-Watcher',
          text: 'Berg Heil, Seppi! Welcome to the top of Neunerköpfle—the roof of Tannheimer Tal! Walk right up to our famous Giant Wooden Gipfelbuch behind me to sign your name!',
          nextId: 'reward',
        },
        {
          id: 'reward',
          speaker: 'Anni the Cloud-Watcher',
          text: 'Signing the summit register lights our Bonus Summit Beacon, stamps your Wanderpass, and unlocks the shimmering Golden Summit Star Hat!',
        },
      ];
    }

    case 'frieda': {
      const hasWolp = state.companions.owned.some((c) => c.species === 'wolpertinger');
      return [
        {
          id: 'start',
          speaker: 'Sennerin Frieda',
          text: hasWolp
            ? 'Griaß di, Seppi! Your little Wolpertinger looks so happy fluttering around Grän Fairy-Tale Alm! Step inside my Sennerei anytime for warm cocoa!'
            : 'Griaß di at Grän Fairy-Tale Alm, Seppi! Look right inside my cozy wooden Sennerei dairy behind me—I found a shimmering Silver-Feathered Wolpertinger Egg nestled in the warm hay!',
          nextId: 'bells',
        },
        {
          id: 'bells',
          speaker: 'Sennerin Frieda',
          text: 'And if you ring all 3 golden pasture cowbells (or blow a Brass Alpenhorn near them!), our giant Advent Wreath Beacon will shine across the snowy pasture!',
        },
      ];
    }

    case 'bubi': {
      return [
        {
          id: 'start',
          speaker: 'Bubi the Herder',
          text: 'Servus, Seppi! My snow-goats love peaceful Grän Alm—no cheeky Krampus or Kobolds up here! If you have Meister Kaspar’s Brass Alpenhorn, give it a toot and watch the goats dance!',
        },
      ];
    }

    case 'kaspar': {
      if (state.litBeacons.includes('schattwald')) {
        return [
          {
            id: 'start',
            speaker: 'Meister Kaspar',
            text: 'Wunderbar! All 3 Wind-Up Stars are safely twinkling again and the Schattwald Beacon glows over our covered bridge! Step inside my Workshop anytime for hot cocoa.',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Meister Kaspar',
          text: 'Try your new Brass Alpenhorn [H] (or 🎺 Horn) near that cheeky Spielzeug-Kobold to make it dance, and round up my 3 glowing Wind-Up Stars across the covered bridge!',
        },
      ];
    }

    case 'mina': {
      return [
        {
          id: 'start',
          speaker: 'Mina',
          text: 'Griaß di, Seppi! Isn’t Schattwald’s snow-roofed covered bridge magical with all the Christmas lanterns? Check beside the bridge for our carved Trail Stamp post too!',
        },
      ];
    }

    case 'vroni': {
      if (state.litBeacons.includes('fuessener_joechle')) {
        return [
          {
            id: 'start',
            speaker: 'Kristall-Vroni',
            text: 'Listen to the turquoise Crystal Ice Cave sing! Every icicle arch is humming in golden harmony thanks to you, Seppi!',
          },
        ];
      }
      const hornTip = state.unlockedItems.alpenhorn
        ? 'Walk beneath the 3 turquoise Crystal Arches inside the Ice Cave and blow your Brass Alpenhorn [H] (or tap 🎺 Horn) to harmonize them!'
        : 'Walk beneath the 3 turquoise Crystal Arches inside the Ice Cave and chime them (or bring Meister Kaspar’s Brass Alpenhorn from Schattwald to make them echo!)';
      return [
        {
          id: 'start',
          speaker: 'Kristall-Vroni',
          text: 'Berg Heil, Seppi! Welcome to the Füssener Jöchle Crystal Ice Cave—our hollow glacier icicles sing like Christmas bells!',
          nextId: 'puzzle',
        },
        {
          id: 'puzzle',
          speaker: 'Kristall-Vroni',
          text: hornTip,
        },
      ];
    }

    case 'seppl': {
      return [
        {
          id: 'start',
          speaker: 'Seppl the Ridge Skier',
          text: 'Servus from the sunny ridge of Füssener Jöchle! Hop on your wooden sled [Shift / 🛷] and launch off our panoramic snow jumps!',
          nextId: 'sprite',
        },
        {
          id: 'sprite',
          speaker: 'Seppl the Ridge Skier',
          text: 'A playful Eis-Wichtel skates along the upper ridge—give it a Brass Alpenhorn toot to watch it jig, or bonk it with 3 snowballs to send it giggling off!',
        },
      ];
    }

    case 'lukas': {
      if (state.litBeacons.includes('gimpelhaus')) {
        return [
          {
            id: 'start',
            speaker: 'Sternen-Lukas',
            text: 'Look up above the jagged Gimpel peaks! The Alpine Star, the Sledding Bear, and the Golden Tatzelwurm constellations are shining over all of North Tyrol! Try on your new Alpine Star-Gazer Hat in the Wardrobe!',
          },
        ];
      }
      const hornTip = state.unlockedItems.alpenhorn
        ? 'Stand beside each of the 3 Starlight Pedestals across the Aurora Sky-Bridge and blow your Brass Alpenhorn [H] (or tap 🎺 Horn) to wake the Christmas constellations!'
        : 'Step up to each of the 3 Starlight Pedestals across the Aurora Sky-Bridge to tune them—or blow Meister Kaspar’s Brass Alpenhorn to light them up with golden music!';
      return [
        {
          id: 'start',
          speaker: 'Sternen-Lukas',
          text: 'Guten Abend, Seppi! Welcome to peaceful Gimpelhaus Observatory—no cheeky baddies up here beneath the stars, only warm firelight and aurora skies!',
          nextId: 'stars',
        },
        {
          id: 'stars',
          speaker: 'Sternen-Lukas',
          text: hornTip,
        },
      ];
    }

    case 'rosi': {
      return [
        {
          id: 'start',
          speaker: 'Rosi the Hut Host',
          text: 'Griaß di, Seppi! Warm your mittens by our crackling Gimpelhaus fireplace deck—and if you’re feeling adventurous, follow the wooden trail arch behind the hut up to Rote Flüh Peak!',
        },
      ];
    }

    case 'alois': {
      const pitons = state.pitonsFoundIds.length;
      if (state.unlockedItems.climbingAxe) {
        return [
          {
            id: 'start',
            speaker: 'Bergführer Alois',
            text: 'Berg Heil, Seppi! Your Alpine Climbing Axe bites right into the turquoise ice walls—hold Jump against any ice or cliff wall to scale up! Each glowing brazier ledge saves your rope checkpoint, and Gipfel-Fritzi is waiting at the summit cross!',
          },
        ];
      }
      if (pitons >= 3) {
        return [
          {
            id: 'start',
            speaker: 'Bergführer Alois',
            text: 'Wunderbar! You found all 3 lost Brass Pitons! In return, take my trusty Tyrolean Climbing Axe (Eispickel)—with this you can climb straight up the icy Rote Flüh cliffs!',
            onEnterAction: 'unlock_climbing_axe',
            choices: [
              {
                label: '⛏️ Thank you, Alois! To the summit!',
                nextId: 'tips',
              },
            ],
          },
          {
            id: 'tips',
            speaker: 'Bergführer Alois',
            text: 'Warm up at every glowing brazier ledge on your way up! If you ever slip, your scarf will gently glide you right back onto your last warm checkpoint ledge. Say hello to Gipfel-Fritzi at the top!',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Bergführer Alois',
          text: `Berg Heil, Seppi! Welcome to Rote Flüh Basecamp! Those shimmering turquoise ice walls ahead are way too slick for mittens—you’ll need my Alpine Climbing Axe to reach the Gipfelkreuz summit!`,
          nextId: 'quest',
        },
        {
          id: 'quest',
          speaker: 'Bergführer Alois',
          text: `I dropped 3 shiny Brass Pitons (${pitons}/3 found so far)—2 right around basecamp & the lower switchback here, and 1 near the Gimpelhaus Trailhead! Bring me all 3 and the Climbing Axe is yours!`,
        },
      ];
    }

    case 'gipfel_fritzi': {
      if (state.dwarfCompanionUnlocked) {
        return [
          {
            id: 'start',
            speaker: 'Gipfel-Fritzi',
            text: state.dwarfCompanionActive
              ? 'Juhu, climbing partner! I’ve got my snowballs packed and I’m walking right beside you across Tannheimer Tal! Any prowling Krampus or Eis-Wichtel won’t stand a chance!'
              : 'Taking a cozy breather up here by the Gipfelkreuz! Toggle me back on anytime in your 📖 Wanderpass (🐾 Pets) or Pause menu whenever you want snowball backup!',
          },
        ];
      }
      return [
        {
          id: 'start',
          speaker: 'Gipfel-Fritzi',
          text: 'Juhu!! You actually climbed all the way to the Rote Flüh Gipfelkreuz! What a view over Tannheimer Tal!',
          onEnterAction: 'recruit_fritzi',
          choices: [
            {
              label: '❄️ Come explore Tannheimer Tal with me, Fritzi!',
              nextId: 'joined',
            },
          ],
        },
        {
          id: 'joined',
          speaker: 'Gipfel-Fritzi',
          text: 'Count me in! I’m the valley’s fastest snowball thrower—I’ll walk right beside you AND your Waldfreund, and whenever a cheeky baddie gets close, I’ll pelt them with snowballs automatically! Try scarf-gliding off the peak for a thrilling ride down!',
        },
      ];
    }

    default:
      return [
        {
          id: 'start',
          speaker: 'Forest Gnome',
          text: 'Griaß di! Frohe Weihnachten in Tannheimer Tal!',
        },
      ];
  }
}

function buildPostFinaleDialogue(gnomeId: string): DialogueLine[] {
  const quips: Record<string, [string, string]> = {
    opa_wastl: [
      'Opa Wastl',
      'Look at our Great Valley Tree shining beneath the Tyrolean stars! Frohe Weihnachten, Seppi—you brought the whole valley together!',
    ],
    kramperl: [
      'Kramperl',
      'Everyone cheered when I showed up with my festive ribbon! Best Christmas Eve in Tannheimer Tal ever!',
    ],
    klara: [
      'Klara the Baker',
      'Unlimited Kinderpunsch and Lebkuchen stars for every gnome in the Zwergenwald tonight!',
    ],
    fritzi: [
      'Fritzi',
      'Whenever you fancy another moonlight sled run down Haldensee or Neunerköpfle, the snow is fresh and crisp!',
    ],
    sepp_gondolier: [
      'Sepp the Gondolier',
      'The Neunerköpfle gondola is running all Christmas night—hop aboard anytime for a starry alpine view!',
    ],
    anni_cloud: [
      'Anni the Cloud-Watcher',
      'From up here on Neunerköpfle you can see the Great Valley Tree twinkling all the way across North Tyrol!',
    ],
    frieda: [
      'Sennerin Frieda',
      'Frohe Weihnachten from Grän Fairy-Tale Alm! Don’t forget to peek inside my Sennerei for warm cocoa and the Silver-Feathered Wolpertinger Egg!',
    ],
    bubi: [
      'Bubi the Herder',
      'My snow-goats are humming along to the Christmas chimes—give your Brass Alpenhorn a toot for them!',
    ],
    kaspar: [
      'Meister Kaspar',
      'Frohe Weihnachten from Schattwald’s Toymaker Workshop! Keep playing that golden Brass Alpenhorn across the valley!',
    ],
    mina: [
      'Mina',
      'Every lantern along Schattwald Covered Bridge is glowing extra bright tonight!',
    ],
    vroni: [
      'Kristall-Vroni',
      'The Füssener Jöchle Crystal Ice Cave echoes with Christmas cheer tonight—blow your Brass Alpenhorn inside anytime!',
    ],
    seppl: [
      'Seppl the Ridge Skier',
      'Powder snow under starlight on Füssener Jöchle—what a grand Tyrolean Christmas Eve!',
    ],
    lukas: [
      'Sternen-Lukas',
      'Through my brass telescope at Gimpelhaus, the constellations and the Great Valley Tree shine like twin galaxies!',
    ],
    rosi: [
      'Rosi the Hut Host',
      'The hearth at Gimpelhaus stays crackling all Christmas night for you and your Waldfreund, Seppi!',
    ],
    alois: [
      'Bergführer Alois',
      'Berg Heil & Frohe Weihnachten! From Rote Flüh Basecamp, the Great Valley Tree shines like a star in the snow!',
    ],
    gipfel_fritzi: [
      'Gipfel-Fritzi',
      'Best climbing partner in all of North Tyrol! My snowballs are always ready whenever we explore the valley together!',
    ],
  };
  const [speaker, text] = quips[gnomeId] ?? [
    'Zwergenwald Gnome',
    'Frohe Weihnachten, Seppi! The whole valley is twinkling thanks to you!',
  ];
  return [{ id: 'start', speaker, text }];
}
