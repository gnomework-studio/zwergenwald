import type { CompanionSaveState, HatStyle, SaveDataV1, ScarfStyle, ZoneId } from '../types';
import { createFreshSave, SaveManager } from '../core/SaveManager';
import { VALLEY_BEACON_ZONES } from '../data/zones';
import { GNOMES } from '../data/gnomes';
import { COMPANION_STAMPS, TRAIL_STAMPS } from '../data/wardrobe';
import type { EventBus } from '../core/EventBus';
import { CompanionManager } from './CompanionManager';

export class QuestManager {
  private state: SaveDataV1;
  private readonly saveManager: SaveManager;
  private readonly bus: EventBus;
  public readonly companions: CompanionManager;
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
    if (this.state.scaredBaddies.includes(baddieId)) return false;
    this.state.scaredBaddies.push(baddieId);
    this.persist('baddie_scared');
    return true;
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

  thawTrailSign(): boolean {
    if (this.state.trailSignThawed) return false;
    this.state.trailSignThawed = true;
    this.bus.emit('toast', {
      message: 'Thawed the Wooden Trail Sign! Trails across Tannheimer Tal are open!',
      duration: 3600,
    });
    this.lightBeacon('zwergenwald');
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

  completeMiniGame(id: string): boolean {
    if (this.state.completedMiniGames.includes(id)) return false;
    this.state.completedMiniGames.push(id);
    this.persist('minigame_complete');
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
