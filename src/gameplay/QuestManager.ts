import type {
  CompanionSaveState,
  DecorationId,
  HatStyle,
  SaveDataV1,
  ScarfStyle,
  ZoneId,
} from '../types';
import { createFreshSave, SaveManager } from '../core/SaveManager';
import { VALLEY_BEACON_ZONES } from '../data/zones';
import { GNOMES } from '../data/gnomes';
import { COMPANION_STAMPS, TRAIL_STAMPS } from '../data/wardrobe';
import { CLEARING_DECORATIONS, SHOP_EXCLUSIVES } from '../data/decorations';
import type { EventBus } from '../core/EventBus';
import { CompanionManager } from './CompanionManager';
import { WishManager } from './WishManager';

export class QuestManager {
  private state: SaveDataV1;
  private readonly saveManager: SaveManager;
  private readonly bus: EventBus;
  public readonly companions: CompanionManager;
  public readonly wishes: WishManager;
  private dirty = false;

  constructor(saveManager: SaveManager, bus: EventBus, initial?: SaveDataV1) {
    this.saveManager = saveManager;
    this.bus = bus;
    this.state = initial ?? saveManager.load();
    this.companions = new CompanionManager(
      {
        getCompanionState: (): CompanionSaveState => this.state.companions,
        getPlaytimeSeconds: () => this.state.playtimeSeconds,
        getValleyBeaconCount: () => this.getValleyBeaconCount(),
        persistDiscrete: (reason) => this.persist(reason),
        markDirtyForPeriodicSave: () => {
          this.dirty = true;
        },
        collectStamp: (stampId, label) => this.collectStamp(stampId, label),
        onCompanionMiniGameComplete: (gameId) => {
          this.recordMiniGameMedal(gameId, 3);
          this.earnSnowflakes(15, 'Waldfreund Playtime', true);
          this.wishes.onTrigger('pet_minigame');
        },
        onCompanionCareAction: () => {
          this.wishes.onTrigger('pet_care');
        },
      },
      bus,
    );
    this.wishes = new WishManager(
      {
        getState: () => this.state,
        earnSnowflakes: (amt, reason, silent) => this.earnSnowflakes(amt, reason, silent),
        persistDiscrete: (reason) => this.persist(reason),
        addCompanionJoy: (growthBonus) => {
          const active = this.companions.getActive();
          if (active && active.stage !== 'egg') {
            active.meters.fun = Math.min(100, active.meters.fun + 16);
            this.companions.addGrowthPoints(growthBonus);
            this.bus.emit('companionCareVisual', { kind: 'hearts' });
          }
        },
      },
      bus,
    );
  }

  getState(): Readonly<SaveDataV1> {
    return this.state;
  }

  resetNewGame(): void {
    this.state = createFreshSave();
    this.dirty = false;
    this.saveManager.save(this.state);
    this.bus.emit('stateChanged', { reason: 'new_game' });
    this.bus.emit('actChanged', { act: this.getCurrentAct() });
  }

  exportSaveJson(): string {
    return this.saveManager.exportJson(this.state);
  }

  restoreSave(nextState: SaveDataV1): void {
    this.state = nextState;
    this.dirty = false;
    this.saveManager.save(this.state);
    this.bus.emit('stateChanged', { reason: 'save_restored' });
    this.bus.emit('actChanged', { act: this.getCurrentAct() });
  }

  /** Flushes in-memory playtime & companion meters to localStorage (called ~every 10s + on hide). */
  flushSave(force = false): void {
    if (!force && !this.dirty) return;
    this.dirty = false;
    this.saveManager.save(this.state);
  }

  /** Number of core valley beacons lit (0..4); Neunerköpfle is a bonus 5th summit beacon! */
  getValleyBeaconCount(): number {
    return VALLEY_BEACON_ZONES.filter((z) => this.state.litBeacons.includes(z)).length;
  }

  getCurrentAct(): number {
    return Math.min(3, this.getValleyBeaconCount());
  }

  getMaxStaminaPips(): number {
    return 3 + this.state.collectedWarmthIds.length;
  }

  setCurrentZone(zone: ZoneId): void {
    if (this.state.currentZone === zone) return;
    this.state.currentZone = zone;
    this.persist('zone_change');
  }

  addPlaytime(seconds: number): void {
    this.state.playtimeSeconds += seconds;
    this.dirty = true;
  }

  markGnomeFound(gnomeId: string, name: string): boolean {
    if (this.state.foundGnomes.includes(gnomeId)) return false;
    this.state.foundGnomes.push(gnomeId);
    this.bus.emit('gnomeFound', { gnomeId, name });
    this.bus.emit('toast', {
      message: `Met ${name}! (${this.state.foundGnomes.length}/${GNOMES.length} Gnomes)`,
    });
    this.persist('gnome_found');
    return true;
  }

  markGnomeHelped(gnomeId: string): boolean {
    if (this.state.helpedGnomes.includes(gnomeId)) return false;
    this.state.helpedGnomes.push(gnomeId);
    this.persist('gnome_helped');
    return true;
  }

  markBaddieScared(baddieId: string, _name: string): boolean {
    const firstTime = !this.state.scaredBaddies.includes(baddieId);
    if (firstTime) {
      this.state.scaredBaddies.push(baddieId);
    }
    this.earnSnowflakes(20, 'Scared away baddie', true);
    this.persist('baddie_scared');
    return firstTime;
  }

  collectStamp(stampId: string, label: string): boolean {
    if (this.state.stamps.includes(stampId)) return false;
    this.state.stamps.push(stampId);
    const totalStamps = TRAIL_STAMPS.length + COMPANION_STAMPS.length;
    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('toast', {
      message: `Wanderpass Stamped: ${label}! (${this.state.stamps.length}/${totalStamps} Stamps)`,
      duration: 4400,
    });
    this.persist('stamp_collected');
    return true;
  }

  signGipfelbuch(): boolean {
    const firstTime = !this.state.gipfelbuchSigned;
    this.state.gipfelbuchSigned = true;
    this.collectStamp('stamp_neunerkoepfle', 'Golden Gipfelbuch Summit Stamp');
    this.lightBeacon('neunerkoepfle');
    if (firstTime) {
      this.bus.emit('toast', {
        message: 'Signed the Giant Gipfelbuch! Unlocked the Golden Summit Star Hat in 📖 Wardrobe!',
        duration: 5400,
      });
      this.persist('gipfelbuch_signed');
    }
    return firstTime;
  }

  equipHat(hat: HatStyle): void {
    if (this.state.equippedHat === hat) return;
    this.state.equippedHat = hat;
    this.bus.emit('sfx', { name: 'collect' });
    this.persist('equip_hat');
  }

  equipScarf(scarf: ScarfStyle): void {
    if (this.state.equippedScarf === scarf) return;
    this.state.equippedScarf = scarf;
    this.bus.emit('sfx', { name: 'collect' });
    this.persist('equip_scarf');
  }

  unlockLantern(): boolean {
    if (this.state.unlockedItems.lantern) return false;
    this.state.unlockedItems.lantern = true;
    this.bus.emit('toast', {
      message: 'Received Christmas Lantern! Press [R] or tap Lantern to glow & melt frost.',
      duration: 4500,
    });
    this.bus.emit('sfx', { name: 'collect' });
    this.persist('unlock_lantern');
    return true;
  }

  unlockSled(): boolean {
    if (this.state.unlockedItems.sled) return false;
    this.state.unlockedItems.sled = true;
    this.bus.emit('toast', {
      message: 'Received Tyrolean Wooden Sled! Press [Shift] or tap Sled to ride!',
      duration: 4500,
    });
    this.bus.emit('sfx', { name: 'collect' });
    this.persist('unlock_sled');
    return true;
  }

  unlockLebkuchenGift(): boolean {
    if (this.state.unlockedItems.lebkuchenGift) return false;
    this.state.unlockedItems.lebkuchenGift = true;
    this.bus.emit('toast', {
      message: 'Received Klara’s Lebkuchen Star! Someone shy at Vilsalpsee might love this…',
      duration: 4500,
    });
    this.persist('unlock_lebkuchen');
    return true;
  }

  unlockStarFlame(): boolean {
    if (this.state.unlockedItems.starFlame) return false;
    this.state.unlockedItems.starFlame = true;
    this.bus.emit('toast', {
      message: 'Kramperl entrusted you with the golden Summit Star-Flame!',
      duration: 3600,
    });
    this.bus.emit('sfx', { name: 'beaconFanfare' });
    this.persist('unlock_star_flame');
    return true;
  }

  unlockAlpenhorn(): boolean {
    if (this.state.unlockedItems.alpenhorn) return false;
    this.state.unlockedItems.alpenhorn = true;
    this.bus.emit('toast', {
      message: '🎺 Received Brass Alpenhorn! Press [H] or tap 🎺 Horn to echo across the valley!',
      duration: 3600,
    });
    this.bus.emit('sfx', { name: 'alpenhorn' });
    this.persist('unlock_alpenhorn');
    return true;
  }

  unlockRoteFlueh(): boolean {
    if (this.state.roteFluehUnlocked) return false;
    this.state.roteFluehUnlocked = true;
    this.persist('unlock_rote_flueh');
    return true;
  }

  collectPiton(id: string): boolean {
    if (this.state.pitonsFoundIds.includes(id)) return false;
    this.state.pitonsFoundIds.push(id);
    const n = this.state.pitonsFoundIds.length;
    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('toast', {
      message:
        n >= 3
          ? '⛏️ Found all 3 Brass Pitons (3/3)! Return to Bergführer Alois for your Climbing Axe!'
          : `⛏️ Found Brass Piton (${n}/3)! Bring all 3 to Bergführer Alois at Rote Flüh Basecamp.`,
      duration: 3600,
    });
    this.persist('piton_collected');
    return true;
  }

  unlockClimbingAxe(): boolean {
    if (this.state.unlockedItems.climbingAxe) return false;
    this.state.unlockedItems.climbingAxe = true;
    this.state.roteFluehUnlocked = true;
    this.markGnomeHelped('alois');
    this.bus.emit('sfx', { name: 'beaconFanfare' });
    this.bus.emit('toast', {
      message: '⛏️ Received Alpine Climbing Axe! Hold Jump against icy cliffs to climb Rote Flüh!',
      duration: 4200,
    });
    this.persist('unlock_climbing_axe');
    return true;
  }

  recruitDwarfCompanion(): boolean {
    const firstTime = !this.state.dwarfCompanionUnlocked;
    this.state.dwarfCompanionUnlocked = true;
    this.state.dwarfCompanionActive = true;
    this.state.roteFluehUnlocked = true;
    this.markGnomeHelped('gipfel_fritzi');
    this.lightBeacon('rote_flueh');
    if (firstTime) {
      this.earnSnowflakes(50, 'Rote Flüh Summit!', true);
      this.bus.emit('sfx', { name: 'beaconFanfare' });
      this.bus.emit('toast', {
        message: '❄️ Gipfel-Fritzi joined your adventure! He’ll throw snowballs at baddies for you (+50 ❄️)!',
        duration: 4600,
      });
      this.persist('recruit_dwarf_companion');
    }
    return firstTime;
  }

  setDwarfCompanionActive(active: boolean): boolean {
    if (!this.state.dwarfCompanionUnlocked) return false;
    if (this.state.dwarfCompanionActive === active) return false;
    this.state.dwarfCompanionActive = active;
    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('toast', {
      message: active
        ? '❄️ Gipfel-Fritzi hopped up with a pocket full of snowballs!'
        : '🏡 Gipfel-Fritzi is taking a cozy cocoa break!',
      duration: 2800,
    });
    this.persist('toggle_dwarf_companion');
    return true;
  }

  toggleDwarfCompanion(): boolean {
    return this.setDwarfCompanionActive(!this.state.dwarfCompanionActive);
  }

  thawTrailSign(): boolean {
    if (this.state.trailSignThawed) return false;
    this.state.trailSignThawed = true;
    this.bus.emit('toast', {
      message: 'Thawed the Wooden Trail Sign! Trails across Tannheimer Tal are open!',
      duration: 3600,
    });
    this.lightBeacon('zwergenwald');
    this.wishes.ensureActiveWish();
    return true;
  }

  collectWarmth(id: string, label = 'Enchanted Pinecone'): boolean {
    if (this.state.collectedWarmthIds.includes(id)) return false;
    this.state.collectedWarmthIds.push(id);
    const total = this.state.collectedWarmthIds.length;
    this.bus.emit('warmthCollected', { id, total });
    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('toast', {
      message: `Found ${label}! Warmth Stamina increased (${this.getMaxStaminaPips()} pips)`,
    });
    this.persist('warmth_collected');
    return true;
  }

  collectLebkuchen(id: string): boolean {
    if (this.state.lebkuchenFoundIds.includes(id)) return false;
    this.state.lebkuchenFoundIds.push(id);
    this.bus.emit('sfx', { name: 'collect' });
    this.bus.emit('toast', {
      message: `Found Lebkuchen Star (${this.state.lebkuchenFoundIds.length}/3)! Return to Klara.`,
    });
    this.persist('lebkuchen_collected');
    return true;
  }

  completeMiniGame(id: string, stars: 1 | 2 | 3 = 3): boolean {
    const firstTime = !this.state.completedMiniGames.includes(id);
    if (firstTime) {
      this.state.completedMiniGames.push(id);
    }
    this.recordMiniGameMedal(id, stars);
    this.earnSnowflakes(firstTime ? 20 : 15, 'Mini-Game Complete', true);
    this.wishes.onTrigger('zone_minigame');
    this.persist('minigame_complete');
    return firstTime;
  }

  recordMiniGameMedal(id: string, stars: 1 | 2 | 3): void {
    const prev = this.state.miniGameMedals[id] ?? 0;
    const clamped = Math.max(1, Math.min(3, Math.round(stars))) as 1 | 2 | 3;
    if (clamped > prev) {
      this.state.miniGameMedals[id] = clamped;
    }
  }

  earnSnowflakes(amount: number, reason: string, silentToast = false): number {
    const add = Math.max(0, Math.round(amount));
    if (add <= 0) return this.state.goldenSnowflakes;
    this.state.goldenSnowflakes += add;
    this.bus.emit('snowflakesEarned', {
      amount: add,
      total: this.state.goldenSnowflakes,
      reason,
    });
    if (!silentToast) {
      this.bus.emit('toast', {
        message: `❄️ +${add} Golden Snowflakes — ${reason}!`,
        duration: 2400,
      });
    }
    this.dirty = true;
    this.bus.emit('stateChanged', { reason: 'snowflakes_earned' });
    return this.state.goldenSnowflakes;
  }

  spendSnowflakes(amount: number): boolean {
    const cost = Math.max(0, Math.round(amount));
    if (this.state.goldenSnowflakes < cost) return false;
    this.state.goldenSnowflakes -= cost;
    return true;
  }

  buyDecoration(id: DecorationId): boolean {
    const def = CLEARING_DECORATIONS.find((d) => d.id === id);
    if (!def) return false;
    if (this.state.ownedDecorations.includes(id)) return false;
    if (!this.spendSnowflakes(def.cost)) return false;

    this.state.ownedDecorations.push(id);
    if (!this.state.enabledDecorations.includes(id)) {
      this.state.enabledDecorations.push(id);
    }
    this.bus.emit('sfx', { name: 'beaconFanfare' });
    this.bus.emit('toast', {
      message: `${def.icon} Placed ${def.name} in the Zwergenwald Clearing!`,
      duration: 3600,
    });
    this.persist('decoration_bought');
    return true;
  }

  toggleDecoration(id: DecorationId): boolean {
    if (!this.state.ownedDecorations.includes(id)) return false;
    const idx = this.state.enabledDecorations.indexOf(id);
    if (idx >= 0) {
      this.state.enabledDecorations.splice(idx, 1);
    } else {
      this.state.enabledDecorations.push(id);
    }
    this.bus.emit('sfx', { name: 'collect' });
    this.persist('decoration_toggled');
    return true;
  }

  buyShopExclusive(shopId: string): boolean {
    const def = SHOP_EXCLUSIVES.find((s) => s.id === shopId);
    if (!def) return false;

    if (def.kind === 'treat') {
      const active = this.companions.getActive();
      if (!active || active.stage === 'egg') {
        this.bus.emit('toast', {
          message: 'Hatch a Waldfreund first to share a Golden Star-Berry Treat!',
          duration: 3000,
        });
        return false;
      }
      if (!this.spendSnowflakes(def.cost)) return false;
      active.meters.hunger = 100;
      active.meters.energy = 100;
      active.meters.fun = 100;
      active.meters.cozy = 100;
      this.bus.emit('sfx', { name: 'companionEvolve' });
      this.bus.emit('companionCareVisual', { kind: 'sparkle' });
      this.bus.emit('toast', {
        message: `⭐ ${active.name} loved the Golden Star-Berry Treat! (+30 growth & all meters 100%!)`,
        duration: 3600,
      });
      this.companions.addGrowthPoints(30, 'fluffy');
      this.persist('shop_treat_bought');
      return true;
    }

    const cosmeticId = def.itemId;
    if (this.state.shopUnlockedCosmetics.includes(cosmeticId)) return false;
    if (!this.spendSnowflakes(def.cost)) return false;

    this.state.shopUnlockedCosmetics.push(cosmeticId);
    if (def.kind === 'hat') {
      this.state.equippedHat = cosmeticId as HatStyle;
    } else if (def.kind === 'scarf') {
      this.state.equippedScarf = cosmeticId as ScarfStyle;
    } else if (def.kind === 'companion_accessory') {
      if (!this.state.companions.unlockedAccessories.includes(cosmeticId as 'mini_santa_cap')) {
        this.state.companions.unlockedAccessories.push(cosmeticId as 'mini_santa_cap');
      }
      const active = this.companions.getActive();
      if (active && active.stage !== 'egg') {
        active.accessory = cosmeticId as 'mini_santa_cap';
      }
    }

    this.bus.emit('sfx', { name: 'beaconFanfare' });
    this.bus.emit('toast', {
      message: `${def.icon} Unlocked & equipped ${def.name}!`,
      duration: 3600,
    });
    this.persist('shop_cosmetic_bought');
    return true;
  }

  lightBeacon(zone: ZoneId): boolean {
    if (this.state.litBeacons.includes(zone)) return false;
    const prevAct = this.getCurrentAct();
    this.state.litBeacons.push(zone);
    const nextAct = this.getCurrentAct();
    this.bus.emit('beaconLit', { zone });
    this.bus.emit('sfx', { name: 'beaconFanfare' });
    if (!VALLEY_BEACON_ZONES.includes(zone)) {
      this.bus.emit('toast', {
        message: '⭐ Bonus Explorer Beacon Lit! Warm starlight glows across Tannheimer Tal!',
        duration: 3600,
      });
    } else {
      this.bus.emit('toast', {
        message: `Christmas Beacon Lit! (${this.getValleyBeaconCount()}/4 Valley Beacons)`,
        duration: 3600,
      });
    }
    if (nextAct !== prevAct) {
      this.bus.emit('actChanged', { act: nextAct });
    }
    this.persist('beacon_lit');
    return true;
  }

  completeFinale(): boolean {
    if (this.state.finaleCompleted) return false;
    this.state.finaleCompleted = true;
    this.bus.emit('sfx', { name: 'finaleChord' });
    this.bus.emit('toast', {
      message: 'Frohe Weihnachten! The Great Valley Tree illuminates Tannheimer Tal!',
      duration: 6500,
    });
    this.persist('finale_completed');
    return true;
  }

  private persist(reason: string): void {
    this.dirty = false;
    this.saveManager.save(this.state);
    this.bus.emit('stateChanged', { reason });
  }
}
