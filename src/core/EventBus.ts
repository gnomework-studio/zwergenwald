import type { ZoneId } from '../types';

export interface GameEvents {
  toast: { message: string; duration?: number };
  stateChanged: { reason: string };
  zoneChanged: { from: ZoneId | null; to: ZoneId };
  actChanged: { act: number };
  beaconLit: { zone: ZoneId };
  gnomeFound: { gnomeId: string; name: string };
  warmthCollected: { id: string; total: number };
  sfx: { name: string; pitch?: number; note?: number };
  openDialogue: { gnomeId: string; startNodeId?: string };
  openTrailSign: void;
  startMiniGame: { id: string };
  minigameBanner: { text: string | null };
  bellUi: {
    open: boolean;
    phase: 'listening' | 'input';
    round: number;
    totalRounds: number;
    progress: number;
    totalNotes: number;
    flashBell?: number | null;
    hintText?: string | null;
    mode?: 'bells' | 'echo';
    statusOverride?: string;
    buttonLabels?: readonly string[];
  };
  baddieScared: { baddieId: string; name: string };
  baddieDanced: { baddieId: string; name: string };
  screenShake: { intensity: number; duration: number };
  openScrapbook: { tab?: 'scrapbook' | 'wardrobe' | 'waldfreunde' | 'shop' };
  enterInterior: {
    id: 'opa_cottage' | 'klara_bakery' | 'graen_sennerei' | 'schattwald_workshop';
    returnZone: ZoneId;
    returnPos: [number, number];
  };
  exitInterior: void;
  refillWarmth: void;
  triggerFinale: void;
  alpenhornBlown: { x: number; y: number; z: number };
  companionEggReceived: { companionId: string };
  companionHatched: { companionId: string };
  companionEvolved: {
    companionId: string;
    name: string;
    fromStage: string;
    toStage: string;
    formId: string;
    germanName: string;
    englishSubtitle: string;
  };
  companionCareVisual: { kind: 'hearts' | 'warm' | 'nap' | 'eat' | 'sparkle' };
  openCompanionCare: void;
  snowflakesEarned: { amount: number; total: number; reason: string };
  wishCompleted: { wishId: string; title: string; reward: number };
  travelToZone: { zone: ZoneId };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof GameEvents, Set<Handler<unknown>>>();

  on<K extends keyof GameEvents>(event: K, handler: Handler<GameEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => {
      set?.delete(handler as Handler<unknown>);
    };
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Handler<GameEvents[K]>)(payload);
    }
  }
}
