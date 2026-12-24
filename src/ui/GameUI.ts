import type {
  CompanionAccessoryId,
  CompanionCareStyle,
  CompanionElement,
  CompanionFoodId,
  CompanionRecord,
  DecorationId,
  DialogueLine,
  GameSettings,
  HatStyle,
  InputSnapshot,
  SaveDataV1,
  ScarfStyle,
  ZoneId,
} from '../types';
import { VALLEY_BEACON_ZONES, ZONE_ORDER, ZONES } from '../data/zones';
import { GNOMES } from '../data/gnomes';
import {
  BADDIE_REGISTRY,
  COMPANION_ACCESSORY_CATALOG,
  COMPANION_STAMPS,
  HAT_CATALOG,
  SCARF_CATALOG,
  TRAIL_STAMPS,
} from '../data/wardrobe';
import {
  CLEARING_DECORATIONS,
  MINI_GAME_MEDAL_CATALOG,
  SHOP_EXCLUSIVES,
} from '../data/decorations';
import { getWishDefinition } from '../data/wishes';
import type { ActiveGoalView } from '../gameplay/WishManager';
import type { CompanionMiniGameId } from '../gameplay/CompanionMiniGameRunner';
import {
  COMPANION_FOODS,
  COMPANION_FORMS,
  getCompanionForm,
  PRESET_COMPANION_NAMES,
} from '../data/companions';
import {
  EGG_HATCH_SECONDS,
  getCompanionLeaning,
  GROWTH_BABY_TO_YOUNG,
  GROWTH_YOUNG_TO_GROWN,
  MAX_COMPANIONS,
} from '../gameplay/CompanionManager';
import { renderGnomePortraitSvg } from './GnomePortraits';
import { renderCompanionFormSvg } from './CompanionPortraits';
import type { InputManager } from '../core/InputManager';
import type { BaddieHudState } from '../gameplay/ZoneBaddie';
import type { CompassPoint } from '../rendering/GuidingFirefly';
import type { PostcardFrame } from './PhotoMode';

export type ResetConfirmChoice = 'cancel' | 'confirm';

/**
 * Decides whether starting a fresh save requires an in-game confirmation prompt.
 */
export function resolveNewGameRequest(
  hasExistingProgress: boolean,
): 'start_immediately' | 'ask_confirm' {
  return hasExistingProgress ? 'ask_confirm' : 'start_immediately';
}

/**
 * Pure navigation & confirmation reducer shared by keyboard and gamepad input
 * for the in-game fresh-save confirmation dialog.
 */
export function stepResetConfirmChoice(
  current: ResetConfirmChoice,
  action: {
    moveAxis?: number;
    cancelPressed?: boolean;
    acceptPressed?: boolean;
  },
): { choice: ResetConfirmChoice; outcome: 'open' | 'cancelled' | 'confirmed' } {
  if (action.cancelPressed) {
    return { choice: 'cancel', outcome: 'cancelled' };
  }
  let next = current;
  if (action.moveAxis !== undefined && Math.abs(action.moveAxis) > 0.5) {
    next = action.moveAxis > 0 ? 'confirm' : 'cancel';
  }
  if (action.acceptPressed) {
    return { choice: next, outcome: next === 'confirm' ? 'confirmed' : 'cancelled' };
  }
  return { choice: next, outcome: 'open' };
}

/**
 * Keeps accept/cancel inputs gated after opening a confirmation dialog until
 * every opening key/button has been released.
 */
export function updateConfirmReleaseGate(
  waitingRelease: boolean,
  anyActionHeld: boolean,
  anyActionPressed: boolean,
): boolean {
  if (!waitingRelease) return false;
  return anyActionHeld || anyActionPressed;
}

export interface BlurElementLike {
  tagName?: string;
  getAttribute?: (name: string) => string | null;
  blur?: () => void;
}

/**
 * Blurs a focused button once all modals/overlays close and gameplay resumes,
 * preventing Space/Enter from re-clicking a lingering HUD button instead of jumping/interacting.
 */
export function blurButtonOnGameplayResume(
  modalOrOverlayOpen: boolean,
  activeEl?: BlurElementLike | null,
): boolean {
  if (modalOrOverlayOpen || !activeEl) return false;
  const isButton =
    activeEl.tagName?.toUpperCase() === 'BUTTON' ||
    activeEl.getAttribute?.('role') === 'button';
  if (!isButton || typeof activeEl.blur !== 'function') return false;
  activeEl.blur();
  return true;
}

export interface UICallbacks {
  onStartNew: () => void;
  shouldConfirmStartNew?: () => boolean;
  onContinue: () => void;
  onTravelZone: (zone: ZoneId) => void;
  onDialogueAction: (action: string) => void;
  onDialogueClosed: () => void;
  onInteractClick: () => void;
  onBellClick: (index: number) => void;
  onBellControl: (cmd: 'replay' | 'close') => void;
  onEquipHat: (hat: HatStyle) => void;
  onEquipScarf: (scarf: ScarfStyle) => void;
  onEquipCompanionAccessory?: (accessory: CompanionAccessoryId) => void;
  onSwitchCompanion?: (companionId: string) => void;
  onToggleDwarfCompanion?: () => void;
  onOpenScrapbook: (tab?: 'scrapbook' | 'wardrobe' | 'waldfreunde' | 'shop') => void;
  onGoalPillClick?: () => void;
  onSkipWish?: () => void;
  onBuyDecoration?: (id: DecorationId) => void;
  onToggleDecoration?: (id: DecorationId) => void;
  onBuyShopExclusive?: (shopId: string) => void;
  onTogglePhotoMode: () => void;
  onSavePostcard: (frame: PostcardFrame) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResume: () => void;
  onInstallApp?: () => void;
  onOpenCompanionCare?: () => void;
  onCompanionFeed?: (foodId: CompanionFoodId) => void;
  onCompanionPet?: () => void;
  onCompanionWarm?: () => void;
  onCompanionNap?: () => void;
  onCompanionRename?: (name: string) => void;
  onStartCompanionMiniGame?: (gameId: CompanionMiniGameId) => void;
  onStopCompanionMiniGame?: () => void;
  onExportSaveJson?: () => string;
  onRestoreSaveJson?: (jsonText: string) => boolean;
  onDebugAction?: (
    action:
      | { type: 'give_egg' }
      | { type: 'give_wolp_egg' }
      | { type: 'unlock_horn' }
      | { type: 'give_climbing_axe' }
      | { type: 'unlock_fritzi' }
      | { type: 'add_snowflakes'; amount: number }
      | { type: 'spawn_gift' }
      | { type: 'hatch_now' }
      | { type: 'add_growth'; amount: number }
      | { type: 'set_element'; element: CompanionElement }
      | { type: 'set_style'; style: CompanionCareStyle }
      | { type: 'force_evolve' }
      | { type: 'set_meters'; level: number },
  ) => void;
}

export class GameUI {
  private readonly root: HTMLElement;
  private readonly cb: UICallbacks;
  private readonly input: InputManager;

  // Dynamic elements
  private zoneBadge!: HTMLElement;
  private actLabel!: HTMLElement;
  private statsPill!: HTMLElement;
  private warmthBar!: HTMLElement;
  private compassBar!: HTMLElement;
  private goalPill!: HTMLButtonElement;
  private companionHudBtn!: HTMLButtonElement;
  private interactPrompt!: HTMLButtonElement;
  private interactChip!: HTMLElement;
  private interactLabel!: HTMLElement;
  private toastStack!: HTMLElement;
  private evolutionBanner!: HTMLElement;
  private evolutionBannerSub!: HTMLElement;
  private minigameBanner!: HTMLElement;
  private minigameText!: HTMLElement;
  private minigameStopBtn!: HTMLButtonElement;
  private baddieBanner!: HTMLElement;
  private aimBanner!: HTMLElement;

  private titleModal!: HTMLElement;
  private continueBtn!: HTMLButtonElement;
  private installTitleBtn!: HTMLButtonElement;
  private installPauseBtn!: HTMLButtonElement;
  private pauseModal!: HTMLElement;
  private backupDrawer!: HTMLElement;
  private backupTextarea!: HTMLTextAreaElement;
  private backupStatus!: HTMLElement;
  private trailModal!: HTMLElement;
  private trailGrid!: HTMLElement;
  private scrapbookModal!: HTMLElement;
  private scrapbookBody!: HTMLElement;
  private tabScrapbookBtn!: HTMLButtonElement;
  private tabWardrobeBtn!: HTMLButtonElement;
  private tabWaldfreundeBtn!: HTMLButtonElement;
  private tabShopBtn!: HTMLButtonElement;
  private companionModal!: HTMLElement;
  private companionBody!: HTMLElement;
  private namingModal!: HTMLElement;
  private namingInput!: HTMLInputElement;
  private namingPresets!: HTMLElement;
  private parentDebugModal!: HTMLElement;
  private parentDebugInfo!: HTMLElement;
  private photoOverlay!: HTMLElement;
  private photoFramePreview!: HTMLElement;
  private photoFrameCaption!: HTMLElement;
  private finaleModal!: HTMLElement;
  private finaleStats!: HTMLElement;
  private dialogueOverlay!: HTMLElement;
  private dialogueSpeaker!: HTMLElement;
  private dialoguePortrait!: HTMLElement;
  private dialogueText!: HTMLElement;
  private dialogueChoices!: HTMLElement;
  private bellPanel!: HTMLElement;
  private bellStatus!: HTMLElement;
  private bellPips!: HTMLElement;
  private bellHint!: HTMLElement;
  private bellButtons: HTMLButtonElement[] = [];
  private bellReplayBtn!: HTMLButtonElement;
  private transitionCurtain!: HTMLElement;
  private transitionTitle!: HTMLElement;
  private transitionSub!: HTMLElement;
  private touchLayer!: HTMLElement;
  private hornTouchBtn!: HTMLButtonElement;
  private pauseDwarfRow!: HTMLElement;
  private pauseDwarfBtn!: HTMLButtonElement;
  private confirmResetModal!: HTMLElement;
  private confirmResetCancelBtn!: HTMLButtonElement;
  private confirmResetOkBtn!: HTMLButtonElement;
  private resetConfirmSource: 'title' | 'pause' | null = null;
  private resetConfirmChoice: ResetConfirmChoice = 'cancel';
  private resetConfirmAxisHeld = false;
  private resetConfirmWaitingRelease = false;

  private activeLines: DialogueLine[] = [];
  private activeLineIndex = 0;
  private activeScrapbookTab: 'scrapbook' | 'wardrobe' | 'waldfreunde' | 'shop' = 'scrapbook';
  private lastGoalPillText = '';
  private lastScrapbookState: Readonly<SaveDataV1> | null = null;
  private lastCompanionRecord: CompanionRecord | null = null;
  private feedDrawerOpen = false;
  private evolutionBannerTimer: number | null = null;
  private activePhotoFrame: PostcardFrame = 'tannheimer';
  private isTouchActive = false;
  private toastFadeTimer: number | null = null;
  private toastRemoveTimer: number | null = null;
  private lastBaddieHits = 0;
  public isModalOpen = true;

  constructor(root: HTMLElement, input: InputManager, cb: UICallbacks) {
    this.root = root;
    this.input = input;
    this.cb = cb;
    this.renderShell();
    this.setupTouchControls();
    this.setupHudFocusReset();
    this.setupVisualViewportSync();
    this.syncOverlayState();
  }

  private setupHudFocusReset(): void {
    const hudAndTouchIds = [
      '#btn-companion',
      '#btn-photo',
      '#btn-scrapbook',
      '#btn-map',
      '#btn-pause',
      '#goal-pill',
      '#interact-prompt',
      '#btn-minigame-stop',
      '#tb-horn',
      '#tb-lantern',
      '#tb-sled',
      '#tb-snow',
      '#tb-jump',
    ];
    for (const sel of hudAndTouchIds) {
      const btn = this.root.querySelector<HTMLButtonElement>(sel);
      if (!btn) continue;
      btn.addEventListener('click', (e) => {
        // Blur after mouse/touch clicks (or any click that left gameplay active) when no modal opened
        if (!this.isModalOpen && (e.detail > 0 || document.activeElement === btn)) {
          btn.blur();
        }
      });
      btn.addEventListener('pointerup', () => {
        if (!this.isModalOpen && document.activeElement === btn) {
          btn.blur();
        }
      });
    }
  }

  private setupVisualViewportSync(): void {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const sync = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      document.documentElement.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
    };
    sync();
    window.visualViewport.addEventListener('resize', sync);
    window.visualViewport.addEventListener('scroll', sync);
  }

  private syncOverlayState(): void {
    const suppressTouch = this.isModalOpen || this.bellPanel.classList.contains('open');
    this.root.classList.toggle('touch-suppressed', suppressTouch);
    if (!suppressTouch && typeof document !== 'undefined') {
      blurButtonOnGameplayResume(false, document.activeElement as BlurElementLike | null);
    }
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-cluster">
          <div class="hud-pill hud-zone-pill">
            <span class="hud-zone-badge" id="hud-zone">Nesselwängler Zwergenwald</span>
            <span class="hud-act-label" id="hud-act">Act I — Crisp Alpine Afternoon</span>
          </div>
          <div class="hud-subrow">
            <div class="hud-pill hud-stats-pill" id="hud-stats">🏮 0/4<span class="stat-label"> Beacons</span> • 🎅 0/14<span class="stat-label"> Gnomes</span> • 🔖 0/9<span class="stat-label"> Stamps</span></div>
            <div class="warmth-bar" id="warmth-bar" aria-label="Warmth Stamina"></div>
          </div>
        </div>
        <div class="hud-actions-top ui-interactive">
          <button class="icon-btn companion-hud-btn" id="btn-companion" title="Waldfreund Care" style="display:none;">🐾</button>
          <button class="icon-btn" id="btn-photo" title="Holiday Postcard Photo Mode (P)">📷</button>
          <button class="icon-btn" id="btn-scrapbook" title="Wanderpass Scrapbook & Wardrobe (J)">📖</button>
          <button class="icon-btn" id="btn-map" title="Tannheimer Tal Trail Map (M)">🗺️</button>
          <button class="icon-btn" id="btn-pause" title="Pause & Settings (Esc)">⚙️</button>
        </div>
      </div>

      <div class="compass-bar" id="compass-bar" aria-label="Alpine Compass"></div>
      <div class="top-banner-stack" id="top-banner-stack">
        <button class="goal-pill ui-interactive" id="goal-pill" type="button" title="Tap to guide Firefly or open Trail Map"></button>
        <div class="baddie-banner" id="baddie-banner"></div>
        <div class="minigame-banner" id="minigame-banner">
          <div class="minigame-banner-row">
            <span id="minigame-text"></span>
            <button class="minigame-stop-btn" id="btn-minigame-stop" type="button" title="Stop mini-game" style="display:none;">✕</button>
          </div>
        </div>
        <div class="toast-stack" id="toast-stack"></div>
      </div>
      <div class="evolution-banner ui-interactive" id="evolution-banner" role="status">
        <div class="evolution-banner-title">✨ Dein Waldfreund ist gewachsen! ✨</div>
        <div class="evolution-banner-sub" id="evolution-banner-sub">Your Forest Friend has grown!</div>
      </div>
      <div class="aim-banner" id="aim-banner">❄️ Aiming Snowball: Point mouse or A/D/W/S • Release [F] or Click to throw!</div>

      <button class="interact-prompt" id="interact-prompt" type="button">
        <span class="key-chip" id="interact-chip">E</span>
        <span id="interact-label">Interact</span>
      </button>

      <div class="controls-hint">
        WASD: Move • Space: Jump/Glide • E: Interact • R: Lantern • H: Horn • Shift: Sled • Drag/Q/C: Camera (V: Center) • F: Snowball • J: Scrapbook • P: Photo
      </div>

      <!-- Holiday Postcard Photo Mode Overlay -->
      <div class="photo-overlay" id="photo-overlay">
        <div class="photo-frame-preview" id="photo-frame-preview">
          <div class="photo-frame-caption" id="photo-frame-caption">Frohe Weihnachten aus dem Tannheimer Tal!</div>
        </div>
        <div class="wood-panel photo-toolbar">
          <button class="bell-mini-btn" id="btn-photo-frame" type="button">🖼️ Frame: Tannheimer Tal</button>
          <button class="btn-cozy gold" id="btn-photo-save" type="button" style="padding:6px 14px;font-size:0.86em;">📸 Save Postcard PNG</button>
          <button class="bell-mini-btn" id="btn-photo-exit" type="button">✕ Exit (P)</button>
        </div>
      </div>

      <!-- Grand Finale Journey Summary Card -->
      <div class="modal-backdrop ui-interactive" id="finale-modal">
        <div class="wood-panel title-card">
          <div class="sign-banner">
            <div class="sign-subtitle">Frohe Weihnachten!</div>
            <h1 class="sign-title" style="font-size:1.75rem;">Tannheimer Tal Shines!</h1>
          </div>
          <p class="title-desc" id="finale-stats"></p>
          <div class="title-buttons">
            <button class="btn-cozy gold" id="btn-finale-photo" type="button">📷 Snap a Christmas Postcard!</button>
            <button class="btn-cozy secondary" id="btn-finale-close" type="button">Continue Starry Free-Roam</button>
          </div>
        </div>
      </div>

      <!-- Bell Chimes Panel -->
      <div class="wood-panel bell-panel ui-interactive" id="bell-panel">
        <div class="bell-header">
          <div id="bell-status" class="bell-status">🔔 Round 1/3 — Listen to Toni…</div>
          <div class="bell-header-actions">
            <button class="bell-mini-btn" id="btn-bell-replay" type="button" title="Replay melody">↻ Replay</button>
            <button class="bell-mini-btn" id="btn-bell-close" type="button" title="Exit bells">✕</button>
          </div>
        </div>
        <div class="bell-pips" id="bell-pips"></div>
        <div class="bell-hint" id="bell-hint"></div>
        <div class="bell-row">
          <button class="bell-btn" data-bell="0" type="button">1 • C</button>
          <button class="bell-btn" data-bell="1" type="button">2 • D</button>
          <button class="bell-btn" data-bell="2" type="button">3 • E</button>
          <button class="bell-btn" data-bell="3" type="button">4 • G</button>
        </div>
      </div>

      <!-- Storybook Dialogue Box with Illustrated SVG Gnome Portrait -->
      <div class="dialogue-overlay ui-interactive" id="dialogue-overlay">
        <div class="parchment-panel dialogue-card">
          <div class="dialogue-speaker" id="dialogue-speaker">Opa Wastl</div>
          <div class="dialogue-body">
            <div class="dialogue-portrait" id="dialogue-portrait"></div>
            <p class="dialogue-text" id="dialogue-text"></p>
          </div>
          <div class="dialogue-choices" id="dialogue-choices"></div>
        </div>
      </div>

      <!-- Title Screen -->
      <div class="modal-backdrop ui-interactive open" id="title-modal">
        <div class="wood-panel title-card">
          <div class="sign-banner">
            <div class="sign-subtitle">Nesselwängler</div>
            <h1 class="sign-title">Zwergenwald</h1>
            <div class="sign-subtitle" style="margin-top:4px;font-style:normal;">A Tannheimer Tal Christmas</div>
          </div>
          <p class="title-desc">
            Step into snowy North Tyrol as young gnome Seppi! Explore 9 Tannheimer Tal landmarks—from Zwergenwald, Haldensee, and Tannheim to the Crystal Ice Cave and Gimpelhaus Observatory—raise cozy Waldfreunde, and befriend 22 Alpine gnomes!
          </p>
          <div class="title-buttons">
            <button class="btn-cozy gold" id="btn-continue" type="button" style="display:none;">Continue Christmas Journey</button>
            <button class="btn-cozy" id="btn-new-game" type="button">Begin Christmas Eve Journey</button>
            <button class="btn-cozy secondary" id="btn-install-title" type="button" style="display:none;">📲 Install Offline App</button>
          </div>
        </div>
      </div>

      <!-- Carved Wood Trail Sign Fast-Travel Modal -->
      <div class="modal-backdrop ui-interactive" id="trail-modal">
        <div class="wood-panel trail-modal">
          <h2>🪵 Tannheimer Tal Trail Signpost</h2>
          <div style="font-size:0.88em;color:#d6efe7;">Choose a snowy Alpine landmark to visit:</div>
          <div class="trail-grid" id="trail-grid"></div>
          <div style="display:flex;justify-content:flex-end;">
            <button class="btn-cozy secondary" id="btn-close-trail" type="button">Stay Here</button>
          </div>
        </div>
      </div>

      <!-- Tyrolean Wanderpass Scrapbook & Gnome Wardrobe Modal -->
      <div class="modal-backdrop ui-interactive" id="scrapbook-modal">
        <div class="wood-panel scrapbook-modal">
          <div class="scrapbook-header">
            <h2>📖 Tyrolean Wanderpass & Wardrobe</h2>
            <button class="bell-mini-btn" id="btn-close-scrapbook" type="button">✕ Close</button>
          </div>
          <div class="scrapbook-tabs">
            <button class="tab-btn active" id="tab-scrapbook" type="button">🔖 Guide</button>
            <button class="tab-btn" id="tab-wardrobe" type="button">🎩 Wardrobe</button>
            <button class="tab-btn" id="tab-waldfreunde" type="button">🐾 Pets</button>
            <button class="tab-btn" id="tab-shop" type="button">🎁 Shop</button>
          </div>
          <div class="scrapbook-scroll" id="scrapbook-body"></div>
        </div>
      </div>

      <!-- Waldfreund Companion Care Overlay Panel -->
      <div class="modal-backdrop ui-interactive" id="companion-modal">
        <div class="wood-panel companion-modal">
          <div class="scrapbook-header">
            <h2>🐾 Waldfreund Care</h2>
            <button class="bell-mini-btn" id="btn-close-companion" type="button">✕ Close</button>
          </div>
          <div class="companion-scroll" id="companion-body"></div>
        </div>
      </div>

      <!-- Cozy Companion Naming Sheet (Android standalone keyboard safe) -->
      <div class="modal-backdrop naming-backdrop ui-interactive" id="naming-modal">
        <div class="wood-panel naming-card">
          <div class="sign-banner" style="padding:10px 14px;margin-bottom:10px;">
            <div class="sign-subtitle">A New Forest Friend Hatched!</div>
            <h2 class="sign-title" style="font-size:1.45rem;">Name Your Tatzelwurm</h2>
          </div>
          <div class="naming-section-label">Tap a Tyrolean name (or type your own):</div>
          <div class="naming-presets" id="naming-presets"></div>
          <div class="naming-input-row">
            <input
              id="naming-input"
              class="naming-input"
              type="text"
              maxlength="14"
              autocomplete="off"
              autocapitalize="words"
              placeholder="Custom name (max 14)"
              aria-label="Companion Name"
            />
            <button class="btn-cozy gold" id="btn-naming-save" type="button">Save Name ✓</button>
          </div>
        </div>
      </div>

      <!-- Hidden Parent Debug Panel (2-sec hold on ⚙️ then 5 taps) -->
      <div class="modal-backdrop ui-interactive" id="parent-debug-modal">
        <div class="wood-panel title-card parent-debug-card">
          <div class="scrapbook-header">
            <h2>🛠️ Parent Debug Tools</h2>
            <button class="bell-mini-btn" id="btn-close-debug" type="button">✕ Close</button>
          </div>
          <div class="debug-info" id="parent-debug-info"></div>
          <div class="debug-grid">
            <button class="bell-mini-btn" data-dbg="give_egg" type="button">🥚 Tatzel Egg</button>
            <button class="bell-mini-btn" data-dbg="give_wolp_egg" type="button">🪶 Wolp Egg</button>
            <button class="bell-mini-btn" data-dbg="unlock_horn" type="button">🎺 Unlock Horn</button>
            <button class="bell-mini-btn" data-dbg="give_climbing_axe" type="button">⛏️ Climbing Axe</button>
            <button class="bell-mini-btn" data-dbg="unlock_fritzi" type="button">🧙 Unlock Fritzi</button>
            <button class="bell-mini-btn" data-dbg="add_snowflakes" type="button">❄️ +100 Snowflakes</button>
            <button class="bell-mini-btn" data-dbg="spawn_gift" type="button">🌠 Drop Gift</button>
            <button class="bell-mini-btn" data-dbg="hatch_now" type="button">🐣 Hatch Now</button>
            <button class="bell-mini-btn" data-dbg="add_growth" type="button">⬆️ +50 Growth</button>
            <button class="bell-mini-btn" data-dbg="force_evolve" type="button">✨ Force Evolve</button>
            <button class="bell-mini-btn" data-dbg="refill_meters" type="button">💚 Refill Meters</button>
            <button class="bell-mini-btn" data-dbg="drain_meters" type="button">😴 Sleepy (10%)</button>
          </div>
          <div class="debug-label">Set Element Affinity:</div>
          <div class="debug-grid">
            <button class="bell-mini-btn" data-dbg-el="forest" type="button">🌲 Forest</button>
            <button class="bell-mini-btn" data-dbg-el="frost" type="button">❄️ Frost</button>
            <button class="bell-mini-btn" data-dbg-el="water" type="button">💧 Water</button>
            <button class="bell-mini-btn" data-dbg-el="sky" type="button">☁️ Sky</button>
            <button class="bell-mini-btn" data-dbg-el="cozy" type="button">🍪 Cozy</button>
            <button class="bell-mini-btn" data-dbg-el="aurora" type="button">🌌 Aurora</button>
          </div>
          <div class="debug-label">Set Care Style:</div>
          <div class="debug-grid" style="grid-template-columns:repeat(2,1fr);">
            <button class="bell-mini-btn" data-dbg-style="fluffy" type="button">🧸 Fluffy & Round</button>
            <button class="bell-mini-btn" data-dbg-style="sleek" type="button">⚡ Sleek & Fast</button>
          </div>
        </div>
      </div>

      <!-- Pause & Settings Modal -->
      <div class="modal-backdrop ui-interactive" id="pause-modal">
        <div class="wood-panel title-card">
          <h2 style="margin:0 0 6px;font-family:var(--font-display);color:var(--script-gold);">Settings & Pause</h2>
          <div class="settings-grid">
            <label class="setting-row">
              <span>Graphics Quality</span>
              <select id="set-quality">
                <option value="high">High (Shadows + Crisp DPR)</option>
                <option value="medium">Medium (Balanced Mobile)</option>
                <option value="low">Low (Battery Saver)</option>
              </select>
            </label>
            <label class="setting-row">
              <span>Master Volume</span>
              <input id="set-master" type="range" min="0" max="1" step="0.05" value="0.75" />
            </label>
            <label class="setting-row">
              <span>Music Volume</span>
              <input id="set-music" type="range" min="0" max="1" step="0.05" value="0.6" />
            </label>
            <label class="setting-row">
              <span>SFX Volume</span>
              <input id="set-sfx" type="range" min="0" max="1" step="0.05" value="0.85" />
            </label>
            <label class="setting-row">
              <span>Touch Controls</span>
              <select id="set-touch">
                <option value="auto">Auto-Detect</option>
                <option value="on">Always Show</option>
                <option value="off">Hidden</option>
              </select>
            </label>
            <label class="setting-row">
              <span>Camera Viewpoint</span>
              <select id="set-camera">
                <option value="follow">Gentle Follow Behind</option>
                <option value="free">Classic Manual Orbit</option>
              </select>
            </label>
            <label class="setting-row">
              <span>Reduced Snow / Motion</span>
              <input id="set-reduced" type="checkbox" />
            </label>
            <label class="setting-row">
              <span>Text Size</span>
              <select id="set-scale">
                <option value="0.92">Compact</option>
                <option value="1">Standard</option>
                <option value="1.15">Large</option>
              </select>
            </label>
            <div class="setting-row" id="pause-dwarf-row" style="display:none;">
              <span>❄️ Gipfel-Fritzi Helper</span>
              <button class="bell-mini-btn" id="btn-pause-dwarf-toggle" type="button">Following Seppi</button>
            </div>
          </div>
          <div class="backup-row">
            <button class="bell-mini-btn" id="btn-backup-save" type="button">📋 Backup Save</button>
            <button class="bell-mini-btn" id="btn-restore-toggle" type="button">📥 Restore Save</button>
          </div>
          <div class="backup-drawer" id="backup-drawer" style="display:none;">
            <textarea
              id="backup-textarea"
              class="backup-textarea"
              rows="4"
              placeholder="Paste your saved Zwergenwald JSON backup here…"
            ></textarea>
            <div class="backup-drawer-actions">
              <span class="backup-status" id="backup-status"></span>
              <button class="bell-mini-btn" id="btn-backup-copy" type="button">Copy</button>
              <button class="bell-mini-btn" id="btn-restore-apply" type="button">Apply Restore</button>
            </div>
          </div>
          <div class="title-buttons" style="margin-top:10px;">
            <button class="btn-cozy gold" id="btn-resume" type="button">Resume Adventure</button>
            <button class="btn-cozy secondary" id="btn-install-pause" type="button" style="display:none;">📲 Install Offline App</button>
            <button class="btn-cozy secondary" id="btn-restart" type="button">Start Fresh Save</button>
          </div>
        </div>
      </div>

      <!-- In-Game Confirmation Modal before erasing a save with progress -->
      <div class="modal-backdrop ui-interactive" id="confirm-reset-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-reset-title">
        <div class="wood-panel title-card" style="max-width:440px;">
          <h2 id="confirm-reset-title" style="margin:0 0 8px;font-family:var(--font-display);color:var(--script-gold);">Start a Fresh Save?</h2>
          <p style="margin:0 0 14px;line-height:1.45;opacity:0.92;">
            This will erase your current Tannheimer Tal progress, beacons, stamps, and companions. Are you sure?
          </p>
          <div class="title-buttons">
            <button class="btn-cozy gold" id="btn-confirm-reset-cancel" type="button">Keep My Save (Cancel)</button>
            <button class="btn-cozy secondary" id="btn-confirm-reset-ok" type="button">Yes, Erase &amp; Start Fresh</button>
          </div>
        </div>
      </div>

      <!-- Mobile / Tablet Touch Controls -->
      <div class="touch-layer" id="touch-layer">
        <div class="joystick-zone" id="touch-stick">
          <div class="joystick-knob" id="touch-knob"></div>
        </div>
        <button class="touch-btn horn-btn" id="tb-horn" type="button" style="display:none;">🎺<span>Horn</span></button>
        <div class="touch-buttons">
          <button class="touch-btn" id="tb-lantern" type="button">🏮<span>Lantern</span></button>
          <button class="touch-btn" id="tb-sled" type="button">🛷<span>Sled</span></button>
          <button class="touch-btn" id="tb-snow" type="button">❄️<span>Snow</span></button>
          <button class="touch-btn primary" id="tb-jump" type="button">⬆️<span>Jump</span></button>
        </div>
      </div>

      <!-- Postcard Zone Transition Curtain -->
      <div class="transition-curtain" id="transition-curtain">
        <div class="transition-title" id="transition-title">Tannheimer Tal</div>
        <div class="transition-sub" id="transition-sub">Walking down the snowy trail…</div>
      </div>
    `;

    this.zoneBadge = this.root.querySelector('#hud-zone')!;
    this.actLabel = this.root.querySelector('#hud-act')!;
    this.statsPill = this.root.querySelector('#hud-stats')!;
    this.warmthBar = this.root.querySelector('#warmth-bar')!;
    this.compassBar = this.root.querySelector('#compass-bar')!;
    this.goalPill = this.root.querySelector('#goal-pill')!;
    this.companionHudBtn = this.root.querySelector('#btn-companion')!;
    this.interactPrompt = this.root.querySelector('#interact-prompt')!;
    this.interactChip = this.root.querySelector('#interact-chip')!;
    this.interactLabel = this.root.querySelector('#interact-label')!;
    this.toastStack = this.root.querySelector('#toast-stack')!;
    this.evolutionBanner = this.root.querySelector('#evolution-banner')!;
    this.evolutionBannerSub = this.root.querySelector('#evolution-banner-sub')!;
    this.minigameBanner = this.root.querySelector('#minigame-banner')!;
    this.minigameText = this.root.querySelector('#minigame-text')!;
    this.minigameStopBtn = this.root.querySelector('#btn-minigame-stop')!;
    this.baddieBanner = this.root.querySelector('#baddie-banner')!;
    this.aimBanner = this.root.querySelector('#aim-banner')!;
    this.minigameStopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cb.onStopCompanionMiniGame?.();
    });

    this.titleModal = this.root.querySelector('#title-modal')!;
    this.continueBtn = this.root.querySelector('#btn-continue')!;
    this.installTitleBtn = this.root.querySelector('#btn-install-title')!;
    this.installPauseBtn = this.root.querySelector('#btn-install-pause')!;
    this.pauseModal = this.root.querySelector('#pause-modal')!;
    this.pauseDwarfRow = this.root.querySelector('#pause-dwarf-row')!;
    this.pauseDwarfBtn = this.root.querySelector('#btn-pause-dwarf-toggle')!;
    this.pauseDwarfBtn.addEventListener('click', () => {
      this.cb.onToggleDwarfCompanion?.();
    });
    this.backupDrawer = this.root.querySelector('#backup-drawer')!;
    this.backupTextarea = this.root.querySelector('#backup-textarea')!;
    this.backupStatus = this.root.querySelector('#backup-status')!;
    this.trailModal = this.root.querySelector('#trail-modal')!;
    this.trailGrid = this.root.querySelector('#trail-grid')!;
    this.scrapbookModal = this.root.querySelector('#scrapbook-modal')!;
    this.scrapbookBody = this.root.querySelector('#scrapbook-body')!;
    this.tabScrapbookBtn = this.root.querySelector('#tab-scrapbook')!;
    this.tabWardrobeBtn = this.root.querySelector('#tab-wardrobe')!;
    this.tabWaldfreundeBtn = this.root.querySelector('#tab-waldfreunde')!;
    this.tabShopBtn = this.root.querySelector('#tab-shop')!;
    this.companionModal = this.root.querySelector('#companion-modal')!;
    this.companionBody = this.root.querySelector('#companion-body')!;
    this.namingModal = this.root.querySelector('#naming-modal')!;
    this.namingInput = this.root.querySelector('#naming-input')!;
    this.namingPresets = this.root.querySelector('#naming-presets')!;
    this.parentDebugModal = this.root.querySelector('#parent-debug-modal')!;
    this.parentDebugInfo = this.root.querySelector('#parent-debug-info')!;
    this.photoOverlay = this.root.querySelector('#photo-overlay')!;
    this.photoFramePreview = this.root.querySelector('#photo-frame-preview')!;
    this.photoFrameCaption = this.root.querySelector('#photo-frame-caption')!;
    this.finaleModal = this.root.querySelector('#finale-modal')!;
    this.finaleStats = this.root.querySelector('#finale-stats')!;
    this.dialogueOverlay = this.root.querySelector('#dialogue-overlay')!;
    this.dialogueSpeaker = this.root.querySelector('#dialogue-speaker')!;
    this.dialoguePortrait = this.root.querySelector('#dialogue-portrait')!;
    this.dialogueText = this.root.querySelector('#dialogue-text')!;
    this.dialogueChoices = this.root.querySelector('#dialogue-choices')!;
    this.bellPanel = this.root.querySelector('#bell-panel')!;
    this.bellStatus = this.root.querySelector('#bell-status')!;
    this.bellPips = this.root.querySelector('#bell-pips')!;
    this.bellHint = this.root.querySelector('#bell-hint')!;
    this.bellReplayBtn = this.root.querySelector('#btn-bell-replay')!;
    this.bellButtons = Array.from(this.root.querySelectorAll<HTMLButtonElement>('.bell-btn'));
    this.transitionCurtain = this.root.querySelector('#transition-curtain')!;
    this.transitionTitle = this.root.querySelector('#transition-title')!;
    this.transitionSub = this.root.querySelector('#transition-sub')!;
    this.touchLayer = this.root.querySelector('#touch-layer')!;
    this.hornTouchBtn = this.root.querySelector('#tb-horn')!;
    this.confirmResetModal = this.root.querySelector('#confirm-reset-modal')!;
    this.confirmResetCancelBtn = this.root.querySelector('#btn-confirm-reset-cancel')!;
    this.confirmResetOkBtn = this.root.querySelector('#btn-confirm-reset-ok')!;

    this.confirmResetCancelBtn.addEventListener('click', () => {
      this.closeResetConfirm(false);
    });
    this.confirmResetOkBtn.addEventListener('click', () => {
      this.closeResetConfirm(true);
    });
    this.confirmResetCancelBtn.addEventListener('focus', () => {
      this.resetConfirmChoice = 'cancel';
    });
    this.confirmResetOkBtn.addEventListener('focus', () => {
      this.resetConfirmChoice = 'confirm';
    });
    this.confirmResetModal.addEventListener('keydown', (e) => {
      if (!this.isResetConfirmOpen()) return;
      if (e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) {
        e.preventDefault();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.closeResetConfirm(false);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.resetConfirmChoice = 'cancel';
        this.syncResetConfirmFocus();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        this.resetConfirmChoice = 'confirm';
        this.syncResetConfirmFocus();
      }
    });

    this.root.querySelector('#btn-new-game')!.addEventListener('click', () => {
      this.requestStartNew('title');
    });

    this.continueBtn.addEventListener('click', () => {
      this.titleModal.classList.remove('open');
      this.isModalOpen = false;
      this.syncOverlayState();
      this.cb.onContinue();
    });

    this.installTitleBtn.addEventListener('click', () => {
      this.cb.onInstallApp?.();
    });
    this.installPauseBtn.addEventListener('click', () => {
      this.cb.onInstallApp?.();
    });

    this.companionHudBtn.addEventListener('click', () => {
      this.cb.onOpenCompanionCare?.();
    });

    this.goalPill.addEventListener('click', () => {
      this.cb.onGoalPillClick?.();
    });

    this.evolutionBanner.addEventListener('click', () => {
      this.evolutionBanner.classList.remove('open');
    });

    this.root.querySelector('#btn-close-companion')!.addEventListener('click', () => {
      this.closeCompanionCare();
    });

    // Naming sheet bindings (preset chips + custom input max 14)
    this.root.querySelector('#btn-naming-save')!.addEventListener('click', () => {
      const chosen = this.namingInput.value.trim() || PRESET_COMPANION_NAMES[0];
      this.closeNamingModal();
      this.cb.onCompanionRename?.(chosen);
    });
    this.namingInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        (this.root.querySelector('#btn-naming-save') as HTMLButtonElement).click();
      }
    });

    // Backup / Restore Save bindings
    this.backupTextarea.addEventListener('keydown', (e) => e.stopPropagation());
    this.root.querySelector('#btn-backup-save')!.addEventListener('click', () => {
      const json = this.cb.onExportSaveJson?.() ?? '';
      this.backupDrawer.style.display = 'block';
      this.backupTextarea.value = json;
      this.backupTextarea.select();
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(json)
          .then(() => {
            this.backupStatus.textContent = 'Copied to clipboard!';
            this.showToast('📋 Save backup copied to clipboard!', 3000);
          })
          .catch(() => {
            this.backupStatus.textContent = 'Ready — copy text above.';
          });
      } else {
        this.backupStatus.textContent = 'Ready — copy text above.';
      }
    });

    this.root.querySelector('#btn-backup-copy')!.addEventListener('click', () => {
      const json = this.backupTextarea.value || this.cb.onExportSaveJson?.() || '';
      this.backupTextarea.value = json;
      this.backupTextarea.select();
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(json).then(
          () => {
            this.backupStatus.textContent = 'Copied!';
          },
          () => {
            this.backupStatus.textContent = 'Select & copy text.';
          },
        );
      }
    });

    this.root.querySelector('#btn-restore-toggle')!.addEventListener('click', () => {
      this.backupDrawer.style.display = 'block';
      this.backupTextarea.value = '';
      this.backupStatus.textContent = 'Paste JSON backup & tap Apply.';
      this.backupTextarea.focus();
    });

    this.root.querySelector('#btn-restore-apply')!.addEventListener('click', () => {
      const raw = this.backupTextarea.value.trim();
      if (!raw) {
        this.backupStatus.textContent = 'Paste a save JSON first.';
        return;
      }
      const ok = this.cb.onRestoreSaveJson?.(raw) ?? false;
      if (ok) {
        this.backupStatus.textContent = 'Save restored!';
        this.backupDrawer.style.display = 'none';
        this.closePause();
      } else {
        this.backupStatus.textContent = 'Invalid save JSON — nothing changed.';
      }
    });

    // Parent Debug Panel bindings
    this.root.querySelector('#btn-close-debug')!.addEventListener('click', () => {
      this.closeParentDebug();
    });
    this.parentDebugModal.querySelectorAll<HTMLButtonElement>('[data-dbg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.dbg;
        if (cmd === 'give_egg') this.cb.onDebugAction?.({ type: 'give_egg' });
        else if (cmd === 'give_wolp_egg') this.cb.onDebugAction?.({ type: 'give_wolp_egg' });
        else if (cmd === 'unlock_horn') this.cb.onDebugAction?.({ type: 'unlock_horn' });
        else if (cmd === 'give_climbing_axe') this.cb.onDebugAction?.({ type: 'give_climbing_axe' });
        else if (cmd === 'unlock_fritzi') this.cb.onDebugAction?.({ type: 'unlock_fritzi' });
        else if (cmd === 'add_snowflakes') this.cb.onDebugAction?.({ type: 'add_snowflakes', amount: 100 });
        else if (cmd === 'spawn_gift') this.cb.onDebugAction?.({ type: 'spawn_gift' });
        else if (cmd === 'hatch_now') this.cb.onDebugAction?.({ type: 'hatch_now' });
        else if (cmd === 'add_growth') this.cb.onDebugAction?.({ type: 'add_growth', amount: 50 });
        else if (cmd === 'force_evolve') this.cb.onDebugAction?.({ type: 'force_evolve' });
        else if (cmd === 'refill_meters') this.cb.onDebugAction?.({ type: 'set_meters', level: 100 });
        else if (cmd === 'drain_meters') this.cb.onDebugAction?.({ type: 'set_meters', level: 10 });
      });
    });
    this.parentDebugModal.querySelectorAll<HTMLButtonElement>('[data-dbg-el]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = btn.dataset.dbgEl as CompanionElement;
        this.cb.onDebugAction?.({ type: 'set_element', element: el });
      });
    });
    this.parentDebugModal.querySelectorAll<HTMLButtonElement>('[data-dbg-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const style = btn.dataset.dbgStyle as CompanionCareStyle;
        this.cb.onDebugAction?.({ type: 'set_style', style });
      });
    });

    this.root.querySelector('#btn-photo')!.addEventListener('click', () => {
      this.cb.onTogglePhotoMode();
    });

    const frameBtn = this.root.querySelector<HTMLButtonElement>('#btn-photo-frame')!;
    const frameOrder: PostcardFrame[] = ['tannheimer', 'zwergenwald', 'clean'];
    const frameNames: Record<PostcardFrame, string> = {
      tannheimer: '🖼️ Frame: Tannheimer Tal',
      zwergenwald: '🖼️ Frame: Zwergenwald',
      clean: '🖼️ Frame: Borderless',
    };
    const frameCaptions: Record<PostcardFrame, string> = {
      tannheimer: 'Frohe Weihnachten aus dem Tannheimer Tal!',
      zwergenwald: 'Grüße aus dem Nesselwängler Zwergenwald!',
      clean: '',
    };
    frameBtn.addEventListener('click', () => {
      const next = frameOrder[(frameOrder.indexOf(this.activePhotoFrame) + 1) % frameOrder.length];
      this.activePhotoFrame = next;
      frameBtn.textContent = frameNames[next];
      this.photoFramePreview.className = `photo-frame-preview ${next}`;
      this.photoFrameCaption.textContent = frameCaptions[next];
    });

    this.root.querySelector('#btn-photo-save')!.addEventListener('click', () => {
      this.cb.onSavePostcard(this.activePhotoFrame);
    });

    this.root.querySelector('#btn-photo-exit')!.addEventListener('click', () => {
      this.cb.onTogglePhotoMode();
    });

    this.root.querySelector('#btn-finale-close')!.addEventListener('click', () => {
      this.finaleModal.classList.remove('open');
      this.isModalOpen = false;
      this.syncOverlayState();
    });

    this.root.querySelector('#btn-finale-photo')!.addEventListener('click', () => {
      this.finaleModal.classList.remove('open');
      this.isModalOpen = false;
      this.syncOverlayState();
      this.cb.onTogglePhotoMode();
    });

    this.root.querySelector('#btn-scrapbook')!.addEventListener('click', () => {
      this.cb.onOpenScrapbook();
    });

    this.root.querySelector('#btn-close-scrapbook')!.addEventListener('click', () => {
      this.closeScrapbook();
    });

    this.tabScrapbookBtn.addEventListener('click', () => {
      this.activeScrapbookTab = 'scrapbook';
      this.renderScrapbookContent();
    });

    this.tabWardrobeBtn.addEventListener('click', () => {
      this.activeScrapbookTab = 'wardrobe';
      this.renderScrapbookContent();
    });

    this.tabWaldfreundeBtn.addEventListener('click', () => {
      this.activeScrapbookTab = 'waldfreunde';
      this.renderScrapbookContent();
    });

    this.tabShopBtn.addEventListener('click', () => {
      this.activeScrapbookTab = 'shop';
      this.renderScrapbookContent();
    });

    this.root.querySelector('#btn-map')!.addEventListener('click', () => {
      this.cb.onDialogueAction('request_open_map');
    });

    // Settings Gear button: normal tap toggles Pause; 2-second press-and-hold then 5 taps opens Parent Debug!
    const pauseBtn = this.root.querySelector<HTMLButtonElement>('#btn-pause')!;
    let holdTimer: number | null = null;
    let holdTriggered = false;
    let debugArmedUntil = 0;
    let debugTapCount = 0;

    const clearHold = () => {
      if (holdTimer !== null) {
        window.clearTimeout(holdTimer);
        holdTimer = null;
      }
    };

    pauseBtn.addEventListener('pointerdown', () => {
      holdTriggered = false;
      clearHold();
      holdTimer = window.setTimeout(() => {
        holdTriggered = true;
        debugArmedUntil = Date.now() + 6000;
        debugTapCount = 0;
        pauseBtn.classList.add('debug-armed');
        window.setTimeout(() => pauseBtn.classList.remove('debug-armed'), 6000);
        this.showToast('🛠️ Parent debug armed — tap ⚙️ 5 times', 2600);
      }, 2000);
    });
    pauseBtn.addEventListener('pointerup', clearHold);
    pauseBtn.addEventListener('pointercancel', clearHold);
    pauseBtn.addEventListener('pointerleave', clearHold);

    pauseBtn.addEventListener('click', () => {
      if (holdTriggered) {
        holdTriggered = false;
        return;
      }
      if (Date.now() <= debugArmedUntil) {
        debugTapCount++;
        if (debugTapCount >= 5) {
          debugArmedUntil = 0;
          debugTapCount = 0;
          pauseBtn.classList.remove('debug-armed');
          this.openParentDebug(this.lastCompanionRecord);
        }
        return;
      }
      this.togglePause();
    });

    this.root.querySelector('#btn-resume')!.addEventListener('click', () => {
      this.closePause();
      this.cb.onResume();
    });

    this.root.querySelector('#btn-restart')!.addEventListener('click', () => {
      this.requestStartNew('pause');
    });

    this.root.querySelector('#btn-close-trail')!.addEventListener('click', () => {
      this.closeTrailSign();
    });

    this.interactPrompt.addEventListener('click', () => {
      this.cb.onInteractClick();
    });

    this.bellReplayBtn.addEventListener('click', () => {
      this.bellReplayBtn.blur();
      this.cb.onBellControl('replay');
    });

    this.root.querySelector<HTMLButtonElement>('#btn-bell-close')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.cb.onBellControl('close');
    });

    this.bellButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.blur();
        if (btn.classList.contains('listening')) return;
        const idx = Number(btn.dataset.bell);
        btn.classList.add('lit');
        setTimeout(() => btn.classList.remove('lit'), 220);
        this.cb.onBellClick(idx);
      });
    });

    // Settings bindings
    const qSel = this.root.querySelector<HTMLSelectElement>('#set-quality')!;
    const masterIn = this.root.querySelector<HTMLInputElement>('#set-master')!;
    const musicIn = this.root.querySelector<HTMLInputElement>('#set-music')!;
    const sfxIn = this.root.querySelector<HTMLInputElement>('#set-sfx')!;
    const touchSel = this.root.querySelector<HTMLSelectElement>('#set-touch')!;
    const camSel = this.root.querySelector<HTMLSelectElement>('#set-camera')!;
    const redChk = this.root.querySelector<HTMLInputElement>('#set-reduced')!;
    const scaleSel = this.root.querySelector<HTMLSelectElement>('#set-scale')!;

    qSel.addEventListener('change', () =>
      this.cb.onUpdateSettings({ quality: qSel.value as GameSettings['quality'] }),
    );
    masterIn.addEventListener('input', () =>
      this.cb.onUpdateSettings({ masterVolume: Number(masterIn.value) }),
    );
    musicIn.addEventListener('input', () =>
      this.cb.onUpdateSettings({ musicVolume: Number(musicIn.value) }),
    );
    sfxIn.addEventListener('input', () =>
      this.cb.onUpdateSettings({ sfxVolume: Number(sfxIn.value) }),
    );
    touchSel.addEventListener('change', () =>
      this.cb.onUpdateSettings({ touchMode: touchSel.value as GameSettings['touchMode'] }),
    );
    camSel.addEventListener('change', () =>
      this.cb.onUpdateSettings({ cameraMode: camSel.value as GameSettings['cameraMode'] }),
    );
    redChk.addEventListener('change', () =>
      this.cb.onUpdateSettings({ reducedMotion: redChk.checked }),
    );
    scaleSel.addEventListener('change', () =>
      this.cb.onUpdateSettings({ uiScale: Number(scaleSel.value) }),
    );
  }

  private setupTouchControls(): void {
    const stick = this.root.querySelector<HTMLElement>('#touch-stick')!;
    const knob = this.root.querySelector<HTMLElement>('#touch-knob')!;
    let stickPointerId: number | null = null;

    const updateStick = (clientX: number, clientY: number) => {
      const rect = stick.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.input.setTouchStick(dx / maxR, dy / maxR);
    };

    stick.addEventListener('pointerdown', (e) => {
      stickPointerId = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === stickPointerId) {
        updateStick(e.clientX, e.clientY);
      }
    });
    const resetStick = (e: PointerEvent) => {
      if (e.pointerId === stickPointerId) {
        stickPointerId = null;
        knob.style.transform = 'translate(0px, 0px)';
        this.input.setTouchStick(0, 0);
      }
    };
    stick.addEventListener('pointerup', resetStick);
    stick.addEventListener('pointercancel', resetStick);

    const bindHold = (id: string, onChange: (held: boolean) => void) => {
      const el = this.root.querySelector<HTMLElement>(id)!;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.classList.add('pressed');
        onChange(true);
      });
      const up = () => {
        el.classList.remove('pressed');
        onChange(false);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };

    bindHold('#tb-jump', (h) => this.input.setTouchJump(h));

    // Smart Snowball button: quick tap (< 230ms) = instant One-Tap Auto-Aim Throw;
    // press-and-hold (>= 230ms) = manual 3D aim arc with Lock-On magnetism!
    const snowBtn = this.root.querySelector<HTMLElement>('#tb-snow')!;
    let snowHoldTimer: number | null = null;
    let snowAiming = false;
    let snowDown = false;
    const clearSnowTimer = () => {
      if (snowHoldTimer !== null) {
        window.clearTimeout(snowHoldTimer);
        snowHoldTimer = null;
      }
    };
    snowBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      snowBtn.classList.add('pressed');
      snowDown = true;
      snowAiming = false;
      clearSnowTimer();
      snowHoldTimer = window.setTimeout(() => {
        if (!snowDown) return;
        snowAiming = true;
        this.input.setTouchAim(true);
      }, 230);
    });
    const releaseSnow = (fireTap: boolean) => {
      if (!snowDown) return;
      snowDown = false;
      snowBtn.classList.remove('pressed');
      clearSnowTimer();
      if (snowAiming) {
        snowAiming = false;
        this.input.setTouchAim(false);
      } else if (fireTap) {
        this.input.triggerAction('snowball');
      }
    };
    snowBtn.addEventListener('pointerup', () => releaseSnow(true));
    snowBtn.addEventListener('pointercancel', () => releaseSnow(false));
    snowBtn.addEventListener('pointerleave', () => releaseSnow(false));

    this.root.querySelector('#tb-sled')!.addEventListener('pointerdown', () => this.input.triggerAction('sled'));
    this.root.querySelector('#tb-lantern')!.addEventListener('pointerdown', () => this.input.triggerAction('lantern'));
    this.hornTouchBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.hornTouchBtn.classList.add('pressed');
      this.input.triggerAction('alpenhorn');
      window.setTimeout(() => this.hornTouchBtn.classList.remove('pressed'), 180);
    });
  }

  setAlpenhornUnlocked(unlocked: boolean): void {
    this.hornTouchBtn.style.display = unlocked ? 'flex' : 'none';
  }

  setHasSave(hasSave: boolean): void {
    this.continueBtn.style.display = hasSave ? 'block' : 'none';
  }

  isResetConfirmOpen(): boolean {
    return this.resetConfirmSource !== null;
  }

  private requestStartNew(source: 'title' | 'pause'): void {
    const hasProgress = this.cb.shouldConfirmStartNew?.() ?? false;
    if (resolveNewGameRequest(hasProgress) === 'ask_confirm') {
      this.openResetConfirm(source);
      return;
    }
    if (source === 'title') {
      this.titleModal.classList.remove('open');
      this.isModalOpen = false;
      this.syncOverlayState();
    } else {
      this.closePause();
    }
    this.cb.onStartNew();
  }

  private openResetConfirm(source: 'title' | 'pause'): void {
    this.resetConfirmSource = source;
    this.resetConfirmChoice = 'cancel';
    this.resetConfirmAxisHeld = false;
    this.resetConfirmWaitingRelease = true;
    this.input.clearQueuedPresses();
    this.confirmResetModal.classList.add('open');
    this.isModalOpen = true;
    this.syncOverlayState();
    this.syncResetConfirmFocus();
  }

  private syncResetConfirmFocus(): void {
    const target =
      this.resetConfirmChoice === 'confirm' ? this.confirmResetOkBtn : this.confirmResetCancelBtn;
    target.focus();
  }

  private closeResetConfirm(confirmed: boolean): void {
    const source = this.resetConfirmSource;
    if (!source) return;
    this.resetConfirmSource = null;
    this.resetConfirmWaitingRelease = false;
    this.input.clearQueuedPresses();
    this.confirmResetModal.classList.remove('open');

    if (confirmed) {
      this.titleModal.classList.remove('open');
      this.pauseModal.classList.remove('open');
      this.isModalOpen = false;
      this.syncOverlayState();
      this.cb.onStartNew();
    } else {
      this.isModalOpen = true;
      this.syncOverlayState();
      const returnBtn =
        source === 'title'
          ? this.root.querySelector<HTMLButtonElement>('#btn-new-game')
          : this.root.querySelector<HTMLButtonElement>('#btn-restart');
      returnBtn?.focus();
    }
  }

  handleConfirmModalInput(input: InputSnapshot): void {
    if (!this.isResetConfirmOpen()) return;
    const anyActionPressed =
      input.pausePressed || input.sledPressed || input.jumpPressed || input.interactPressed;
    if (this.resetConfirmWaitingRelease) {
      this.resetConfirmWaitingRelease = updateConfirmReleaseGate(
        true,
        this.input.isConfirmActionHeld(),
        anyActionPressed,
      );
      return;
    }

    const axis = Math.abs(input.moveX) >= Math.abs(input.moveZ) ? input.moveX : input.moveZ;
    let moveAxis: number | undefined;
    if (Math.abs(axis) > 0.5) {
      if (!this.resetConfirmAxisHeld) {
        moveAxis = axis;
        this.resetConfirmAxisHeld = true;
      }
    } else {
      this.resetConfirmAxisHeld = false;
    }

    const res = stepResetConfirmChoice(this.resetConfirmChoice, {
      moveAxis,
      cancelPressed: input.pausePressed || input.sledPressed,
      acceptPressed: input.jumpPressed || input.interactPressed,
    });
    if (res.choice !== this.resetConfirmChoice) {
      this.resetConfirmChoice = res.choice;
      this.syncResetConfirmFocus();
    }
    if (res.outcome === 'cancelled') {
      this.closeResetConfirm(false);
    } else if (res.outcome === 'confirmed') {
      this.closeResetConfirm(true);
    }
  }

  setInstallAvailable(available: boolean): void {
    const display = available ? 'block' : 'none';
    this.installTitleBtn.style.display = display;
    this.installPauseBtn.style.display = display;
  }

  applySettings(settings: GameSettings): void {
    document.documentElement.style.setProperty('--ui-scale', String(settings.uiScale));
    (this.root.querySelector('#set-quality') as HTMLSelectElement).value = settings.quality;
    (this.root.querySelector('#set-master') as HTMLInputElement).value = String(settings.masterVolume);
    (this.root.querySelector('#set-music') as HTMLInputElement).value = String(settings.musicVolume);
    (this.root.querySelector('#set-sfx') as HTMLInputElement).value = String(settings.sfxVolume);
    (this.root.querySelector('#set-touch') as HTMLSelectElement).value = settings.touchMode;
    (this.root.querySelector('#set-camera') as HTMLSelectElement).value = settings.cameraMode ?? 'follow';
    (this.root.querySelector('#set-reduced') as HTMLInputElement).checked = settings.reducedMotion;
    (this.root.querySelector('#set-scale') as HTMLSelectElement).value = String(settings.uiScale);

    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const showTouch =
      settings.touchMode === 'on' || (settings.touchMode === 'auto' && isTouchDevice);
    this.isTouchActive = showTouch;
    this.touchLayer.classList.toggle('enabled', showTouch);
    this.root.classList.toggle('touch-active', showTouch);
    this.interactChip.textContent = showTouch ? '👆' : 'E';
    this.aimBanner.textContent = showTouch
      ? '❄️ Move stick to aim • Release ❄️ to throw!'
      : '❄️ Aiming Snowball: Point mouse or A/D/W/S • Release [F] or Click to throw!';
  }

  updateHUD(
    zoneId: ZoneId,
    actName: string,
    state: Readonly<SaveDataV1>,
    stamina: number,
    maxStamina: number,
    overrideZoneName?: string,
  ): void {
    this.zoneBadge.textContent = overrideZoneName ?? ZONES[zoneId].name;
    this.actLabel.textContent = actName;
    const valleyLit = VALLEY_BEACON_ZONES.filter((z) => state.litBeacons.includes(z)).length;
    const summitStar = state.litBeacons.includes('neunerkoepfle') ? '+★' : '';
    const treeTag = state.finaleCompleted ? ' • ⭐<span class="stat-label"> Tree Lit!</span>' : '';
    const totalStamps = TRAIL_STAMPS.length + COMPANION_STAMPS.length;
    this.statsPill.innerHTML =
      `🏮 ${valleyLit}/4${summitStar}<span class="stat-label"> Beacons</span>` +
      ` • 🎅 ${state.foundGnomes.length}/${GNOMES.length}<span class="stat-label"> Gnomes</span>` +
      ` • 🔖 ${state.stamps.length}/${totalStamps}<span class="stat-label"> Stamps</span>` +
      ` • ❄️ ${state.goldenSnowflakes}${treeTag}`;

    const pipCount = Math.max(3, Math.round(maxStamina));
    if (this.warmthBar.childElementCount !== pipCount) {
      this.warmthBar.innerHTML = '';
      for (let i = 0; i < pipCount; i++) {
        const pip = document.createElement('div');
        pip.className = 'warmth-pip';
        this.warmthBar.appendChild(pip);
      }
    }
    const children = this.warmthBar.children;
    for (let i = 0; i < children.length; i++) {
      children[i].classList.toggle('filled', stamina >= i + 0.5);
    }
  }

  updateGoalPill(goal: ActiveGoalView, hideForAlert: boolean): void {
    const hasBanner =
      this.baddieBanner.classList.contains('open') ||
      this.minigameBanner.classList.contains('open') ||
      this.toastStack.childElementCount > 0;
    const shouldHide = hideForAlert || this.isModalOpen || hasBanner;
    this.goalPill.classList.toggle('visible', !shouldHide);
    if (shouldHide) return;

    const label = `${goal.icon} ${goal.text} ▸`;
    if (label !== this.lastGoalPillText) {
      this.lastGoalPillText = label;
      this.goalPill.textContent = label;
      this.goalPill.classList.toggle('is-wish', goal.isWish);
    }
  }

  updateCompass(
    playerPos: { x: number; z: number },
    cameraYaw: number,
    points: readonly CompassPoint[],
    hideForAlert: boolean,
  ): void {
    if (hideForAlert || this.isModalOpen) {
      this.compassBar.classList.add('hidden');
      return;
    }
    this.compassBar.classList.remove('hidden');

    // Camera forward vector is (-sin(cameraYaw), -cos(cameraYaw)); angle 0 = North (-Z)
    const wrapAngle = (a: number) => {
      let r = ((a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (r < -Math.PI) r += Math.PI * 2;
      return r;
    };

    const cardinals: Array<[string, number]> = [
      ['N', 0],
      ['E', Math.PI * 0.5],
      ['S', Math.PI],
      ['W', -Math.PI * 0.5],
    ];

    const parts: string[] = [];
    for (const [label, ang] of cardinals) {
      const rel = wrapAngle(ang + cameraYaw);
      if (Math.abs(rel) < Math.PI * 0.65) {
        const pct = 50 + (rel / (Math.PI * 0.65)) * 46;
        parts.push(`<span class="compass-tick" style="left:${pct.toFixed(1)}%">${label}</span>`);
      }
    }

    const iconFor = (kind: CompassPoint['kind']) =>
      kind === 'beacon' ? '🏮' : kind === 'stamp' ? '🔖' : '🎅';

    for (const pt of points) {
      const dx = pt.position.x - playerPos.x;
      const dz = pt.position.z - playerPos.z;
      // Bearing where 0 = North (-Z), +PI/2 = East (+X)
      const bearing = Math.atan2(dx, -dz);
      const rel = wrapAngle(bearing + cameraYaw);
      const clamped = Math.max(-Math.PI * 0.6, Math.min(Math.PI * 0.6, rel));
      const pct = 50 + (clamped / (Math.PI * 0.65)) * 46;
      parts.push(
        `<span class="compass-marker" title="${pt.label}" style="left:${pct.toFixed(1)}%">${iconFor(pt.kind)}</span>`,
      );
    }

    this.compassBar.innerHTML = parts.join('');
  }

  setHudHidden(hidden: boolean): void {
    this.root.classList.toggle('hud-hidden', hidden);
  }

  setPhotoMode(active: boolean): void {
    this.setHudHidden(active);
    this.photoOverlay.classList.toggle('open', active);
    this.isModalOpen = active;
    this.syncOverlayState();
  }

  showFinaleSummary(state: Readonly<SaveDataV1>): void {
    const mins = Math.max(1, Math.round(state.playtimeSeconds / 60));
    const valley = VALLEY_BEACON_ZONES.filter((z) => state.litBeacons.includes(z)).length;
    const bonusCount = state.litBeacons.filter((z) => !VALLEY_BEACON_ZONES.includes(z)).length;
    const bonus = bonusCount > 0 ? ` + ${bonusCount} Bonus Beacon${bonusCount > 1 ? 's' : ''}!` : '';
    const totalStamps = TRAIL_STAMPS.length + COMPANION_STAMPS.length;
    this.finaleStats.innerHTML = `
      The Great Valley Tree shines over Nesselwängler Zwergenwald under the starry Tyrolean Aurora!<br/><br/>
      🏮 <strong>${valley}/4 Valley Beacons</strong>${bonus}<br/>
      🎅 <strong>${state.foundGnomes.length}/${GNOMES.length} Gnomes Met</strong> • 🔖 <strong>${state.stamps.length}/${totalStamps} Stamps</strong><br/>
      👹 <strong>${state.scaredBaddies.length}/${BADDIE_REGISTRY.length} Baddies Scared</strong> • 🐾 <strong>${state.companions.discoveredForms.length}/${COMPANION_FORMS.length} Waldfreunde</strong> • ⏱️ <strong>~${mins} min</strong>
    `;
    this.isModalOpen = true;
    this.finaleModal.classList.add('open');
    this.syncOverlayState();
  }

  setInteractPrompt(label: string | null): void {
    if (label && !this.isModalOpen) {
      this.interactLabel.textContent = label;
      this.interactPrompt.classList.add('visible');
    } else {
      this.interactPrompt.classList.remove('visible');
    }
  }

  setMiniGameBanner(text: string | null, showStop = false): void {
    if (text) {
      if (this.minigameText.textContent !== text) {
        this.minigameText.textContent = text;
      }
      this.minigameStopBtn.style.display = showStop ? 'inline-block' : 'none';
      this.minigameBanner.classList.add('open');
    } else {
      this.minigameBanner.classList.remove('open');
      this.minigameStopBtn.style.display = 'none';
    }
  }

  setAimIndicator(aiming: boolean, lockedOn = false): void {
    const open = aiming && !this.isModalOpen;
    this.aimBanner.classList.toggle('open', open);
    if (open) {
      if (lockedOn) {
        this.aimBanner.textContent = this.isTouchActive
          ? '🎯 Auto-Aim Locked! Release ❄️ to throw!'
          : '🎯 Auto-Aim Locked! Release [F] or Click to throw!';
      } else {
        this.aimBanner.textContent = this.isTouchActive
          ? '❄️ Move stick to aim • Release ❄️ to throw!'
          : '❄️ Aiming Snowball: Point mouse or A/D/W/S • Release [F] or Click to throw!';
      }
    }
  }

  setBaddieStatus(status: BaddieHudState | null): void {
    if (status && status.active && !this.isModalOpen) {
      const pips = Array.from({ length: status.hitsToScare }, (_, i) =>
        i < status.hits ? '❄️' : '○',
      ).join(' ');
      this.baddieBanner.textContent = this.isTouchActive
        ? `👹 ${status.name}! ${pips} • Tap ❄️ Snow!`
        : `👹 ${status.name} • Hits: ${pips} • Tap [F] to throw!`;
      this.baddieBanner.classList.add('open');
      if (status.hits > this.lastBaddieHits) {
        this.baddieBanner.classList.remove('hit-pop');
        void this.baddieBanner.offsetWidth;
        this.baddieBanner.classList.add('hit-pop');
      }
      this.lastBaddieHits = status.hits;
    } else {
      this.baddieBanner.classList.remove('open', 'hit-pop');
      this.lastBaddieHits = 0;
    }
  }

  setBellPanelVisible(visible: boolean): void {
    this.bellPanel.classList.toggle('open', visible);
    this.syncOverlayState();
  }

  updateBellUi(state: {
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
  }): void {
    this.bellPanel.classList.toggle('open', state.open);
    this.syncOverlayState();
    if (!state.open) return;

    const listening = state.phase === 'listening';
    this.bellStatus.textContent =
      state.statusOverride ??
      (listening
        ? `🔔 Round ${state.round}/${state.totalRounds} — 🎵 Watch & listen…`
        : `🔔 Round ${state.round}/${state.totalRounds} — ✨ Your turn! Repeat the bells`);

    this.bellReplayBtn.disabled = listening;
    this.bellHint.textContent = state.hintText ?? '';

    this.bellPips.innerHTML = '';
    for (let i = 0; i < state.totalNotes; i++) {
      const pip = document.createElement('div');
      pip.className = `bell-pip${i < state.progress ? ' matched' : ''}`;
      this.bellPips.appendChild(pip);
    }

    const defaultLabels = ['1 • C', '2 • D', '3 • E', '4 • G'];
    const labels = state.buttonLabels ?? defaultLabels;
    this.bellButtons.forEach((btn, idx) => {
      btn.textContent = labels[idx] ?? defaultLabels[idx];
      btn.classList.toggle('listening', listening);
      if (state.flashBell === idx) {
        btn.classList.remove('demo-lit');
        void btn.offsetWidth;
        btn.classList.add('demo-lit');
        window.setTimeout(() => btn.classList.remove('demo-lit'), 420);
      }
    });
  }

  showToast(message: string, duration = 2600): void {
    if (this.toastFadeTimer !== null) {
      window.clearTimeout(this.toastFadeTimer);
      this.toastFadeTimer = null;
    }
    if (this.toastRemoveTimer !== null) {
      window.clearTimeout(this.toastRemoveTimer);
      this.toastRemoveTimer = null;
    }

    // Keep strictly 1 compact toast on screen so popups never pile up over gameplay
    const clampedDuration = Math.max(1400, Math.min(duration, 3600));
    let el = this.toastStack.firstElementChild as HTMLElement | null;
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast-item';
      this.toastStack.appendChild(el);
    } else {
      while (this.toastStack.childElementCount > 1) {
        this.toastStack.lastElementChild?.remove();
      }
      el.style.transition = '';
      el.style.opacity = '1';
      el.classList.remove('toast-item');
      void el.offsetWidth;
      el.classList.add('toast-item');
    }
    el.textContent = message;

    this.toastFadeTimer = window.setTimeout(() => {
      if (!el) return;
      el.style.transition = 'opacity 0.25s ease';
      el.style.opacity = '0';
      this.toastRemoveTimer = window.setTimeout(() => {
        el?.remove();
        this.toastRemoveTimer = null;
      }, 260);
      this.toastFadeTimer = null;
    }, clampedDuration);
  }

  openDialogue(lines: DialogueLine[], gnomeId = 'opa_wastl'): void {
    if (lines.length === 0) return;
    this.activeLines = lines;
    this.activeLineIndex = 0;
    this.dialoguePortrait.innerHTML = renderGnomePortraitSvg(gnomeId);
    this.isModalOpen = true;
    this.dialogueOverlay.classList.add('open');
    this.syncOverlayState();
    this.renderCurrentDialogue();
  }

  private renderCurrentDialogue(): void {
    const line = this.activeLines[this.activeLineIndex];
    if (!line) {
      this.closeDialogue();
      return;
    }
    if (line.onEnterAction) {
      this.cb.onDialogueAction(line.onEnterAction);
    }
    this.dialogueSpeaker.textContent = line.speaker;
    this.dialogueText.textContent = line.text;
    this.dialogueChoices.innerHTML = '';

    if (line.choices && line.choices.length > 0) {
      for (const ch of line.choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-cozy';
        btn.textContent = ch.label;
        btn.addEventListener('click', () => {
          if (ch.action) this.cb.onDialogueAction(ch.action);
          if (ch.nextId) {
            const idx = this.activeLines.findIndex((l) => l.id === ch.nextId);
            if (idx >= 0) {
              this.activeLineIndex = idx;
              this.renderCurrentDialogue();
              return;
            }
          }
          this.closeDialogue();
        });
        this.dialogueChoices.appendChild(btn);
      }
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-cozy secondary';
      btn.textContent = line.nextId ? 'Next ▸' : 'Close';
      btn.addEventListener('click', () => {
        if (line.nextId) {
          const idx = this.activeLines.findIndex((l) => l.id === line.nextId);
          if (idx >= 0) {
            this.activeLineIndex = idx;
            this.renderCurrentDialogue();
            return;
          }
        }
        this.closeDialogue();
      });
      this.dialogueChoices.appendChild(btn);
    }
  }

  advanceDialogueByKey(): void {
    if (!this.dialogueOverlay.classList.contains('open')) return;
    const firstBtn = this.dialogueChoices.querySelector<HTMLButtonElement>('button');
    firstBtn?.click();
  }

  closeDialogue(): void {
    this.dialogueOverlay.classList.remove('open');
    this.isModalOpen = false;
    this.syncOverlayState();
    this.cb.onDialogueClosed();
  }

  openScrapbook(
    state: Readonly<SaveDataV1>,
    initialTab?: 'scrapbook' | 'wardrobe' | 'waldfreunde' | 'shop',
  ): void {
    if (this.titleModal.classList.contains('open')) return;
    if (this.scrapbookModal.classList.contains('open') && !initialTab) {
      this.closeScrapbook();
      return;
    }
    this.lastScrapbookState = state;
    if (initialTab) this.activeScrapbookTab = initialTab;
    this.dialogueOverlay.classList.remove('open');
    this.trailModal.classList.remove('open');
    this.pauseModal.classList.remove('open');
    this.companionModal.classList.remove('open');
    this.isModalOpen = true;
    this.scrapbookModal.classList.add('open');
    this.syncOverlayState();
    this.renderScrapbookContent();
  }

  refreshScrapbookIfOpen(state: Readonly<SaveDataV1>): void {
    this.lastScrapbookState = state;
    if (this.scrapbookModal.classList.contains('open')) {
      this.renderScrapbookContent();
    }
  }

  closeScrapbook(): void {
    this.scrapbookModal.classList.remove('open');
    this.isModalOpen = false;
    this.syncOverlayState();
  }

  private renderScrapbookContent(): void {
    const s = this.lastScrapbookState;
    if (!s) return;

    this.tabScrapbookBtn.classList.toggle('active', this.activeScrapbookTab === 'scrapbook');
    this.tabWardrobeBtn.classList.toggle('active', this.activeScrapbookTab === 'wardrobe');
    this.tabWaldfreundeBtn.classList.toggle('active', this.activeScrapbookTab === 'waldfreunde');
    this.tabShopBtn.classList.toggle('active', this.activeScrapbookTab === 'shop');
    this.scrapbookBody.innerHTML = '';

    if (this.activeScrapbookTab === 'scrapbook') {
      // Active Rotating Gnome Wish Card + Skip / New Wish button
      const wishHead = document.createElement('div');
      wishHead.className = 'scrapbook-section-title';
      wishHead.textContent = `✨ Active Gnome Wish (${s.wishesCompleted} Completed • ❄️ ${s.goldenSnowflakes} Golden Snowflakes)`;
      const wishCard = document.createElement('div');
      wishCard.className = 'stamp-card wish-card';
      const activeWish = s.activeWish;
      const wishDef = activeWish ? getWishDefinition(activeWish.id) : undefined;
      if (activeWish && wishDef) {
        const progressBadge =
          wishDef.kind === 'delivery'
            ? activeWish.pickedUp
              ? `Deliver to ${wishDef.toGnomeName} (${ZONES[wishDef.toZone!].name})`
              : `Pick up from ${wishDef.fromGnomeName} (${ZONES[wishDef.fromZone!].name})`
            : wishDef.targetCount > 1
              ? `Progress: ${activeWish.progress}/${wishDef.targetCount}`
              : wishDef.zone !== 'any'
                ? `Location: ${ZONES[wishDef.zone].name}`
                : 'Anywhere in Tannheimer Tal';
        wishCard.innerHTML = `
          <div class="stamp-card-title">
            <span>${wishDef.icon} ${wishDef.title}</span>
            <span>+${wishDef.rewardSnowflakes} ❄️</span>
          </div>
          <div class="stamp-card-sub">${progressBadge}</div>
        `;
        const skipBtn = document.createElement('button');
        skipBtn.type = 'button';
        skipBtn.className = 'wardrobe-btn';
        skipBtn.textContent = '🎲 Skip / Roll New Wish';
        skipBtn.addEventListener('click', () => this.cb.onSkipWish?.());
        wishCard.appendChild(skipBtn);
      } else {
        wishCard.innerHTML = `
          <div class="stamp-card-title"><span>✨ Gnome Wishes Unlock Soon!</span><span>🪵</span></div>
          <div class="stamp-card-sub">Thaw the wooden Trail Signpost in Zwergenwald to begin cozy rotating Gnome Wishes across the valley!</div>
        `;
      }

      // 1–3★ Mini-Game Medals Grid
      const earnedStars = Object.values(s.miniGameMedals).reduce((a, b) => a + b, 0);
      const maxStars = MINI_GAME_MEDAL_CATALOG.length * 3;
      const mgHead = document.createElement('div');
      mgHead.className = 'scrapbook-section-title';
      mgHead.textContent = `⭐ Mini-Game Medals (${earnedStars}/${maxStars} ★ • Replay Anytime for +15 ❄️!)`;
      const mgGrid = document.createElement('div');
      mgGrid.className = 'scrapbook-grid';
      for (const mg of MINI_GAME_MEDAL_CATALOG) {
        const stars = s.miniGameMedals[mg.id] ?? 0;
        const starStr = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
        const card = document.createElement('div');
        card.className = `stamp-card${stars > 0 ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${mg.icon} ${mg.name}</span><span class="medal-stars">${starStr}</span></div>
          <div class="stamp-card-sub">${mg.zoneLabel}</div>
        `;
        mgGrid.appendChild(card);
      }

      // Trail Stamps
      const trailCollected = TRAIL_STAMPS.filter((st) => s.stamps.includes(st.id)).length;
      const stHead = document.createElement('div');
      stHead.className = 'scrapbook-section-title';
      stHead.textContent = `🔖 Carved Trail Stamps (${trailCollected}/${TRAIL_STAMPS.length})`;
      const stGrid = document.createElement('div');
      stGrid.className = 'scrapbook-grid';
      for (const st of TRAIL_STAMPS) {
        const done = s.stamps.includes(st.id);
        const card = document.createElement('div');
        card.className = `stamp-card${done ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${st.name}</span><span>${done ? '✅' : '○'}</span></div>
          <div class="stamp-card-sub">${st.subtitle}</div>
        `;
        stGrid.appendChild(card);
      }

      // Waldfreund Play Stamps
      const compCollected = COMPANION_STAMPS.filter((st) => s.stamps.includes(st.id)).length;
      const csHead = document.createElement('div');
      csHead.className = 'scrapbook-section-title';
      csHead.textContent = `🐾 Waldfreund Play Stamps (${compCollected}/${COMPANION_STAMPS.length})`;
      const csGrid = document.createElement('div');
      csGrid.className = 'scrapbook-grid';
      for (const st of COMPANION_STAMPS) {
        const done = s.stamps.includes(st.id);
        const card = document.createElement('div');
        card.className = `stamp-card${done ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${st.name}</span><span>${done ? '✅' : '○'}</span></div>
          <div class="stamp-card-sub">${st.subtitle}</div>
        `;
        csGrid.appendChild(card);
      }

      // Folklore Baddies Scared
      const bdHead = document.createElement('div');
      bdHead.className = 'scrapbook-section-title';
      bdHead.textContent = `👹 Folklore Baddies Scared (${s.scaredBaddies.length}/${BADDIE_REGISTRY.length})`;
      const bdGrid = document.createElement('div');
      bdGrid.className = 'scrapbook-grid';
      for (const b of BADDIE_REGISTRY) {
        const done = s.scaredBaddies.includes(b.id);
        const card = document.createElement('div');
        card.className = `stamp-card${done ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${b.name}</span><span>${done ? '❄️ Scared!' : 'Prowling'}</span></div>
          <div class="stamp-card-sub">${ZONES[b.zone].name}</div>
        `;
        bdGrid.appendChild(card);
      }

      // Gnomes Summary
      const gnHead = document.createElement('div');
      gnHead.className = 'scrapbook-section-title';
      gnHead.textContent = `🎅 Tannheimer Tal Gnomes Met (${s.foundGnomes.length}/${GNOMES.length}) • ☕ Warmth Mugs/Pinecones (${s.collectedWarmthIds.length}/14)`;
      const gnGrid = document.createElement('div');
      gnGrid.className = 'scrapbook-grid';
      for (const g of GNOMES) {
        const met = s.foundGnomes.includes(g.id);
        const card = document.createElement('div');
        card.className = `stamp-card${met ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${met ? g.name : '???'}</span><span>${met ? '🎅' : '○'}</span></div>
          <div class="stamp-card-sub">${ZONES[g.zone].name} • ${met ? g.role : 'Hidden in the snow'}</div>
        `;
        gnGrid.appendChild(card);
      }

      this.scrapbookBody.append(
        wishHead,
        wishCard,
        mgHead,
        mgGrid,
        stHead,
        stGrid,
        csHead,
        csGrid,
        bdHead,
        bdGrid,
        gnHead,
        gnGrid,
      );
    } else if (this.activeScrapbookTab === 'shop') {
      // 🎁 Gift Shop & Zwergenwald Clearing Decorating!
      const banner = document.createElement('div');
      banner.className = 'shop-balance-banner';
      banner.innerHTML = `
        <div class="shop-balance-count">❄️ ${s.goldenSnowflakes} Golden Snowflakes</div>
        <div class="shop-balance-sub">Earn ❄️ from Gnome Wishes, Snow-Balloons, Shooting-Star Gifts, Sled Big Air & Mini-Game Replays!</div>
      `;

      const decorHead = document.createElement('div');
      decorHead.className = 'scrapbook-section-title';
      decorHead.textContent = `🎄 Zwergenwald Clearing Decorations (${s.ownedDecorations.length}/${CLEARING_DECORATIONS.length} Owned • Live in 3D!)`;
      const decorGrid = document.createElement('div');
      decorGrid.className = 'scrapbook-grid';

      for (const dec of CLEARING_DECORATIONS) {
        const owned = s.ownedDecorations.includes(dec.id);
        const enabled = s.enabledDecorations.includes(dec.id);
        const canAfford = s.goldenSnowflakes >= dec.cost;
        const card = document.createElement('div');
        card.className = `stamp-card${owned && enabled ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${dec.icon} ${dec.name}</span><span>${owned ? (enabled ? '✨ Placed' : 'Stored') : `${dec.cost} ❄️`}</span></div>
          <div class="stamp-card-sub">${dec.description}</div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `wardrobe-btn${owned && enabled ? ' equipped' : ''}`;
        if (owned) {
          btn.textContent = enabled ? 'Placed ✓ (Tap to Hide)' : 'Place in Clearing ✨';
          btn.addEventListener('click', () => this.cb.onToggleDecoration?.(dec.id));
        } else {
          btn.disabled = !canAfford;
          btn.textContent = canAfford ? `Buy & Place (${dec.cost} ❄️)` : `Need ${dec.cost} ❄️`;
          btn.addEventListener('click', () => this.cb.onBuyDecoration?.(dec.id));
        }
        card.appendChild(btn);
        decorGrid.appendChild(card);
      }

      const exclHead = document.createElement('div');
      exclHead.className = 'scrapbook-section-title';
      exclHead.textContent = '✨ Gift Shop Exclusives & Pet Treats';
      const exclGrid = document.createElement('div');
      exclGrid.className = 'scrapbook-grid';

      for (const item of SHOP_EXCLUSIVES) {
        const owned = !item.repeatable && s.shopUnlockedCosmetics.includes(item.itemId);
        const canAfford = s.goldenSnowflakes >= item.cost;
        const card = document.createElement('div');
        card.className = `stamp-card${owned ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${item.icon} ${item.name}</span><span>${owned ? '✅ Owned' : `${item.cost} ❄️`}</span></div>
          <div class="stamp-card-sub">${item.description}</div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `wardrobe-btn${owned ? ' equipped' : ''}`;
        if (owned) {
          btn.disabled = true;
          btn.textContent = 'Owned (Wear in 🎩 Wardrobe)';
        } else {
          btn.disabled = !canAfford;
          btn.textContent = canAfford
            ? item.repeatable
              ? `Give Treat (${item.cost} ❄️)`
              : `Unlock & Wear (${item.cost} ❄️)`
            : `Need ${item.cost} ❄️`;
          btn.addEventListener('click', () => this.cb.onBuyShopExclusive?.(item.id));
        }
        card.appendChild(btn);
        exclGrid.appendChild(card);
      }

      this.scrapbookBody.append(banner, decorHead, decorGrid, exclHead, exclGrid);
    } else if (this.activeScrapbookTab === 'wardrobe') {
      // Cozy Gnome Wardrobe + Waldfreund Accessories!
      const hatTitle = document.createElement('div');
      hatTitle.className = 'scrapbook-section-title';
      hatTitle.textContent = '🎩 Seppi’s Hats (Live 3D Preview!)';
      const hatGrid = document.createElement('div');
      hatGrid.className = 'scrapbook-grid';

      for (const hat of HAT_CATALOG) {
        const unlocked = hat.isUnlocked(s);
        const equipped = s.equippedHat === hat.id;
        const card = document.createElement('div');
        card.className = `stamp-card${equipped ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${hat.name}</span><span>${equipped ? '✨ Worn' : unlocked ? 'Unlocked' : '🔒'}</span></div>
          <div class="stamp-card-sub">${unlocked ? hat.description : hat.unlockHint}</div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `wardrobe-btn${equipped ? ' equipped' : ''}`;
        btn.disabled = !unlocked || equipped;
        btn.textContent = equipped ? 'Equipped ✓' : unlocked ? 'Wear Hat' : 'Locked';
        btn.addEventListener('click', () => this.cb.onEquipHat(hat.id));
        card.appendChild(btn);
        hatGrid.appendChild(card);
      }

      const scarfTitle = document.createElement('div');
      scarfTitle.className = 'scrapbook-section-title';
      scarfTitle.textContent = '🧣 Seppi’s Winter Scarves';
      const scarfGrid = document.createElement('div');
      scarfGrid.className = 'scrapbook-grid';

      for (const scarf of SCARF_CATALOG) {
        const unlocked = scarf.isUnlocked(s);
        const equipped = s.equippedScarf === scarf.id;
        const card = document.createElement('div');
        card.className = `stamp-card${equipped ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${scarf.name}</span><span>${equipped ? '✨ Worn' : unlocked ? 'Unlocked' : '🔒'}</span></div>
          <div class="stamp-card-sub">${unlocked ? scarf.description : scarf.unlockHint}</div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `wardrobe-btn${equipped ? ' equipped' : ''}`;
        btn.disabled = !unlocked || equipped;
        btn.textContent = equipped ? 'Equipped ✓' : unlocked ? 'Wear Scarf' : 'Locked';
        btn.addEventListener('click', () => this.cb.onEquipScarf(scarf.id));
        card.appendChild(btn);
        scarfGrid.appendChild(card);
      }

      const activeComp =
        s.companions.owned.find((c) => c.id === s.companions.activeId) ?? null;
      const canDressComp = Boolean(activeComp && activeComp.stage !== 'egg');

      const accTitle = document.createElement('div');
      accTitle.className = 'scrapbook-section-title';
      accTitle.textContent = activeComp
        ? `🎀 ${activeComp.name}’s Waldfreund Accessories (Live 3D & Postcards!)`
        : '🎀 Waldfreund Accessories (Hatch a Friend First!)';
      const accGrid = document.createElement('div');
      accGrid.className = 'scrapbook-grid';

      for (const acc of COMPANION_ACCESSORY_CATALOG) {
        const unlocked = acc.isUnlocked(s);
        const equipped = Boolean(activeComp && activeComp.accessory === acc.id);
        const card = document.createElement('div');
        card.className = `stamp-card${equipped ? ' done' : ''}`;
        card.innerHTML = `
          <div class="stamp-card-title"><span>${acc.name}</span><span>${equipped ? '✨ Worn' : unlocked ? 'Unlocked' : '🔒'}</span></div>
          <div class="stamp-card-sub">${unlocked ? acc.description : acc.unlockHint}</div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `wardrobe-btn${equipped ? ' equipped' : ''}`;
        btn.disabled = !unlocked || !canDressComp || equipped;
        btn.textContent = equipped
          ? 'Equipped ✓'
          : !canDressComp
            ? 'Hatch Friend First'
            : unlocked
              ? 'Put On'
              : 'Locked';
        btn.addEventListener('click', () => this.cb.onEquipCompanionAccessory?.(acc.id));
        card.appendChild(btn);
        accGrid.appendChild(card);
      }

      this.scrapbookBody.append(hatTitle, hatGrid, scarfTitle, scarfGrid, accTitle, accGrid);
    } else {
      // 🏔️ Summit Companion Dwarf (Gipfel-Fritzi) card — walks alongside your Waldfreund!
      const dwarfHead = document.createElement('div');
      dwarfHead.className = 'scrapbook-section-title';
      dwarfHead.textContent = '🏔️ Summit Companion Dwarf (Snowball Protector)';

      const dwarfWrap = document.createElement('div');
      dwarfWrap.className = 'scrapbook-grid';

      const dwarfCard = document.createElement('div');
      dwarfCard.className = `stamp-card wf-card${s.dwarfCompanionUnlocked && s.dwarfCompanionActive ? ' done' : ''}`;
      if (s.dwarfCompanionUnlocked) {
        dwarfCard.innerHTML = `
          <div class="wf-card-row">
            <div class="wf-portrait">${renderGnomePortraitSvg('gipfel_fritzi')}</div>
            <div class="wf-card-info">
              <div class="stamp-card-title">
                <span>Gipfel-Fritzi</span>
                <span>${s.dwarfCompanionActive ? '❄️ Following' : '🏔️ Resting'}</span>
              </div>
              <div class="stamp-card-sub">Walks alongside your Waldfreund and throws frosty snowballs at nearby baddies every 2.5s!</div>
            </div>
          </div>
        `;
        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = `wardrobe-btn${s.dwarfCompanionActive ? ' equipped' : ''}`;
        toggleBtn.textContent = s.dwarfCompanionActive
          ? '🏔️ Let Fritzi Rest at Summit'
          : '❄️ Walk With Me, Fritzi!';
        toggleBtn.addEventListener('click', () => this.cb.onToggleDwarfCompanion?.());
        dwarfCard.appendChild(toggleBtn);
      } else {
        dwarfCard.innerHTML = `
          <div class="stamp-card-title"><span>Gipfel-Fritzi (Summit Hero)</span><span>🔒 Rote Flüh</span></div>
          <div class="stamp-card-sub">Hike behind Gimpelhaus Observatory to Rote Flüh Peak, earn the ⛏️ Climbing Axe from Bergführer Alois, and climb to the summit to recruit your snowball-throwing companion dwarf!</div>
        `;
      }
      dwarfWrap.appendChild(dwarfCard);
      this.scrapbookBody.append(dwarfHead, dwarfWrap);

      // 🐾 Waldfreunde Tab: Raised Friends (Cottage Roster) + 28-Form Field Guide!
      const owned = s.companions.owned;
      const discoveredSet = new Set(s.companions.discoveredForms);
      for (const c of owned) discoveredSet.add(c.formId);

      const rosterHead = document.createElement('div');
      rosterHead.className = 'scrapbook-section-title';
      rosterHead.textContent = `🏡 Your Waldfreunde (${owned.length}/${MAX_COMPANIONS} • Others Rest at Opa Wastl’s Cottage)`;

      const rosterWrap = document.createElement('div');
      rosterWrap.className = 'scrapbook-grid';

      if (owned.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'stamp-card';
        empty.innerHTML = `
          <div class="stamp-card-title"><span>No Forest Friends Yet</span><span>🥚</span></div>
          <div class="stamp-card-sub">Light your first Christmas Beacon and visit Opa Wastl by the Great Valley Tree—he found a warm speckled egg under the old spruce!</div>
        `;
        rosterWrap.appendChild(empty);
      } else {
        for (const c of owned) {
          const form = getCompanionForm(c.formId);
          const isActive = c.id === s.companions.activeId;
          const accDef = COMPANION_ACCESSORY_CATALOG.find((a) => a.id === c.accessory);
          const accText =
            c.accessory !== 'none' && accDef ? ` • 🎀 ${accDef.name}` : '';
          const card = document.createElement('div');
          card.className = `stamp-card wf-card${isActive ? ' done' : ''}`;
          card.innerHTML = `
            <div class="wf-card-row">
              <div class="wf-portrait">${renderCompanionFormSvg(form, true, 56)}</div>
              <div class="wf-card-info">
                <div class="stamp-card-title">
                  <span>${c.name}</span>
                  <span>${isActive ? '✨ Walking' : '🏡 Cottage'}</span>
                </div>
                <div class="stamp-card-sub">${form.germanName} (${form.englishSubtitle})${accText}</div>
              </div>
            </div>
          `;
          if (!isActive) {
            const swapBtn = document.createElement('button');
            swapBtn.type = 'button';
            swapBtn.className = 'wardrobe-btn';
            swapBtn.textContent = `🐾 Walk With ${c.name}`;
            swapBtn.addEventListener('click', () => this.cb.onSwitchCompanion?.(c.id));
            card.appendChild(swapBtn);
          }
          rosterWrap.appendChild(card);
        }

        if (owned.length < MAX_COMPANIONS && owned.every((c) => c.stage === 'grown')) {
          const nextEggCard = document.createElement('div');
          nextEggCard.className = 'stamp-card wf-hint-card';
          nextEggCard.innerHTML = `
            <div class="stamp-card-title"><span>🥚 Another Egg Awaits!</span><span>✨</span></div>
            <div class="stamp-card-sub">Visit Opa Wastl in Zwergenwald—he found another speckled egg so you can try a brand-new Waldfreund path!</div>
          `;
          rosterWrap.appendChild(nextEggCard);
        }
      }

      const guideHead = document.createElement('div');
      guideHead.className = 'scrapbook-section-title';
      guideHead.textContent = `📖 Waldfreund Field Guide (${discoveredSet.size}/${COMPANION_FORMS.length} Forms Discovered)`;

      this.scrapbookBody.append(rosterHead, rosterWrap, guideHead);

      const groups: Array<{ label: string; forms: typeof COMPANION_FORMS[number][] }> = [
        {
          label: '🥚 Tatzelwurm — Egg & Baby Stage',
          forms: COMPANION_FORMS.filter(
            (f) => f.species !== 'wolpertinger' && (f.stage === 'egg' || f.stage === 'baby'),
          ),
        },
        {
          label: '🌿 Tatzelwurm — Young Stage (6 Elements)',
          forms: COMPANION_FORMS.filter(
            (f) => f.species !== 'wolpertinger' && f.stage === 'young',
          ),
        },
        {
          label: '⭐ Tatzelwurm — Grown Stage (12 Paths)',
          forms: COMPANION_FORMS.filter(
            (f) => f.species !== 'wolpertinger' && f.stage === 'grown',
          ),
        },
        {
          label: '🐇 Wolpertinger — Alpine Snow-Hares (8 Forms)',
          forms: COMPANION_FORMS.filter((f) => f.species === 'wolpertinger'),
        },
      ];

      for (const grp of groups) {
        const sub = document.createElement('div');
        sub.className = 'wf-group-label';
        sub.textContent = grp.label;
        const grid = document.createElement('div');
        grid.className = 'scrapbook-grid';

        for (const form of grp.forms) {
          const discovered = discoveredSet.has(form.id);
          const card = document.createElement('div');
          card.className = `stamp-card wf-card${discovered ? ' done' : ' undiscovered'}`;
          const styleTag =
            form.careStyle === 'fluffy'
              ? '🧸 Fluffy'
              : form.careStyle === 'sleek'
                ? '⚡ Sleek'
                : form.stage === 'young'
                  ? '🌿 Young'
                  : form.stage === 'egg'
                    ? '🥚 Egg'
                    : '🐣 Baby';
          card.innerHTML = `
            <div class="wf-card-row">
              <div class="wf-portrait">${renderCompanionFormSvg(form, discovered, 54)}</div>
              <div class="wf-card-info">
                <div class="stamp-card-title">
                  <span>${discovered ? form.germanName : '???'}</span>
                  <span>${discovered ? '✅' : styleTag}</span>
                </div>
                <div class="wf-subtitle">${discovered ? form.englishSubtitle : 'Undiscovered Waldfreund'}</div>
                <div class="stamp-card-sub">${discovered ? form.description : `💡 Hint: ${form.unlockHint}`}</div>
              </div>
            </div>
          `;
          grid.appendChild(card);
        }

        this.scrapbookBody.append(sub, grid);
      }
    }
  }

  openTrailSign(currentZone: ZoneId, state: Readonly<SaveDataV1>): void {
    this.trailGrid.innerHTML = '';
    const activeWish = state.activeWish;
    const wishDef = activeWish ? getWishDefinition(activeWish.id) : undefined;
    const wishTargetZone: ZoneId | null =
      activeWish && wishDef
        ? wishDef.kind === 'delivery'
          ? (activeWish.pickedUp ? wishDef.toZone : wishDef.fromZone) ?? null
          : wishDef.zone !== 'any'
            ? wishDef.zone
            : null
        : null;

    for (const id of ZONE_ORDER) {
      const meta = ZONES[id];
      const lit = state.litBeacons.includes(id);
      const isCurrent = id === currentZone;
      const lockedByTrailSign = !state.trailSignThawed && id !== 'zwergenwald';
      const lockedByMountainGate = id === 'rote_flueh' && !state.roteFluehUnlocked;
      const locked = lockedByTrailSign || lockedByMountainGate;
      const isWishZone = wishTargetZone === id && !locked;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `trail-dest-btn${isCurrent ? ' current' : ''}${isWishZone ? ' wish-target' : ''}`;
      btn.disabled = locked || isCurrent;
      const isBonus = !VALLEY_BEACON_ZONES.includes(id);
      const badge = isWishZone
        ? '✨ Active Wish'
        : lit
          ? isBonus
            ? '⭐ Bonus Lit'
            : '🏮 Lit'
          : lockedByTrailSign
            ? '❄️ Frozen'
            : lockedByMountainGate
              ? '🥾 Via Gimpelhaus'
              : id === 'rote_flueh'
                ? '⛏️ Climbing Peak'
                : id === 'neunerkoepfle'
                  ? '🚡 Bonus Peak'
                  : isBonus
                    ? '🌲 Explorer Wing'
                    : '✨ Open';
      const hintText = lockedByMountainGate
        ? 'Hike through the wooden trailhead arch behind Gimpelhaus Observatory to unlock fast travel!'
        : meta.beaconGnomeHint;
      btn.innerHTML = `
        <div class="trail-dest-title">
          <span>${meta.name}</span>
          <span>${badge}</span>
        </div>
        <div class="trail-dest-meta">${meta.subtitle}</div>
        <div class="trail-dest-meta" style="margin-top:4px;opacity:0.85;">${hintText}</div>
      `;
      btn.addEventListener('click', () => {
        this.closeTrailSign();
        this.cb.onTravelZone(id);
      });
      this.trailGrid.appendChild(btn);
    }
    this.isModalOpen = true;
    this.trailModal.classList.add('open');
    this.syncOverlayState();
  }

  setDwarfCompanionStatus(unlocked: boolean, active: boolean): void {
    this.pauseDwarfRow.style.display = unlocked ? 'flex' : 'none';
    this.pauseDwarfBtn.textContent = active ? '❄️ Following Seppi' : '🏔️ Resting at Summit';
  }

  closeTrailSign(): void {
    this.trailModal.classList.remove('open');
    this.isModalOpen = false;
    this.syncOverlayState();
  }

  togglePause(): void {
    if (this.titleModal.classList.contains('open')) return;
    if (this.pauseModal.classList.contains('open')) {
      this.closePause();
    } else {
      this.dialogueOverlay.classList.remove('open');
      this.trailModal.classList.remove('open');
      this.scrapbookModal.classList.remove('open');
      this.companionModal.classList.remove('open');
      this.parentDebugModal.classList.remove('open');
      this.isModalOpen = true;
      this.pauseModal.classList.add('open');
      this.syncOverlayState();
    }
  }

  closePause(): void {
    this.pauseModal.classList.remove('open');
    this.isModalOpen = false;
    this.syncOverlayState();
  }

  updateCompanionHudButton(active: CompanionRecord | null): void {
    this.lastCompanionRecord = active;
    if (!active) {
      this.companionHudBtn.style.display = 'none';
      return;
    }
    this.companionHudBtn.style.display = 'grid';
    const icon = active.stage === 'egg' ? '🥚' : '🐾';
    if (this.companionHudBtn.textContent !== icon) {
      this.companionHudBtn.textContent = icon;
    }
    const needsLove =
      active.stage !== 'egg' &&
      Math.min(
        active.meters.hunger,
        active.meters.energy,
        active.meters.fun,
        active.meters.cozy,
      ) < 35;
    this.companionHudBtn.classList.toggle('needs-love', needsLove);
  }

  private isPetRubbing = false;

  refreshCompanionModalsIfOpen(active: CompanionRecord | null): void {
    this.updateCompanionHudButton(active);
    if (active && this.companionModal.classList.contains('open') && !this.isPetRubbing) {
      this.renderCompanionCareContent(active);
    }
    if (this.parentDebugModal.classList.contains('open')) {
      this.renderParentDebugInfo(active);
    }
  }

  openCompanionCare(active: CompanionRecord | null): void {
    if (this.titleModal.classList.contains('open')) return;
    if (!active) {
      this.showToast('Light a beacon and talk to Opa Wastl to find your speckled egg!', 3800);
      return;
    }
    this.lastCompanionRecord = active;
    this.dialogueOverlay.classList.remove('open');
    this.trailModal.classList.remove('open');
    this.scrapbookModal.classList.remove('open');
    this.pauseModal.classList.remove('open');
    this.parentDebugModal.classList.remove('open');
    this.isModalOpen = true;
    this.companionModal.classList.add('open');
    this.syncOverlayState();
    this.renderCompanionCareContent(active);
  }

  closeCompanionCare(): void {
    this.companionModal.classList.remove('open');
    this.feedDrawerOpen = false;
    this.isModalOpen = false;
    this.syncOverlayState();
  }

  private renderCompanionCareContent(c: CompanionRecord): void {
    const form = getCompanionForm(c.formId);
    const leaning = getCompanionLeaning(c);
    const auraHex = `#${leaning.auraColor.toString(16).padStart(6, '0')}`;

    const stageLabel =
      c.stage === 'egg'
        ? '🥚 Speckled Egg'
        : c.stage === 'baby'
          ? '🐣 Baby'
          : c.stage === 'young'
            ? '🌿 Young'
            : '⭐ Grown';

    const progressPct =
      c.stage === 'egg'
        ? Math.min(100, Math.round((c.eggCarrySeconds / EGG_HATCH_SECONDS) * 100))
        : c.stage === 'baby'
          ? Math.min(100, Math.round((c.growthPoints / GROWTH_BABY_TO_YOUNG) * 100))
          : c.stage === 'young'
            ? Math.min(
                100,
                Math.round(
                  ((c.growthPoints - GROWTH_BABY_TO_YOUNG) /
                    (GROWTH_YOUNG_TO_GROWN - GROWTH_BABY_TO_YOUNG)) *
                    100,
                ),
              )
            : 100;

    const progressLabel =
      c.stage === 'egg'
        ? `Hatch Progress • ${progressPct}%`
        : c.stage === 'baby'
          ? `Growing to Young • ${progressPct}%`
          : c.stage === 'young'
            ? `Growing to Grown • ${progressPct}%`
            : `Fully Grown ${form.germanName}!`;

    const meterRow = (icon: string, label: string, val: number, cls: string) => `
      <div class="care-meter">
        <div class="care-meter-head">
          <span>${icon} ${label}</span>
          <span>${Math.round(val)}%</span>
        </div>
        <div class="care-meter-track">
          <div class="care-meter-fill ${cls}" style="width:${Math.max(4, Math.round(val))}%"></div>
        </div>
      </div>
    `;

    const foodsHtml = COMPANION_FOODS.map(
      (f) => `
        <button class="care-food-btn" data-food="${f.id}" type="button">
          <span class="care-food-icon">${f.icon}</span>
          <span class="care-food-name">${f.name}</span>
        </button>
      `,
    ).join('');

    const perkHtml =
      c.stage === 'egg'
        ? ''
        : c.species === 'wolpertinger'
          ? '<div class="care-perk-pill">🪽 Active Perk: Flutter-Jump (Higher Jump &amp; Floatier Glide)</div>'
          : '<div class="care-perk-pill">🔥 Active Perk: Pocket Warmer (Gentler Warmth Stamina Drain)</div>';

    this.companionBody.innerHTML = `
      <div class="care-hero" style="border-color:${auraHex};">
        <div class="care-hero-top">
          <div class="care-hero-ident">
            <div class="wf-portrait">${renderCompanionFormSvg(form, true, 50)}</div>
            <div>
              <div class="care-name">${c.name}</div>
              <div class="care-form-sub">${form.germanName} — ${form.englishSubtitle}</div>
            </div>
          </div>
          <div class="care-hero-badges">
            <span class="care-stage-pill">${stageLabel}</span>
            ${
              c.stage !== 'egg'
                ? '<button class="bell-mini-btn" id="btn-care-rename" type="button">✏️ Name</button>'
                : ''
            }
          </div>
        </div>
        ${perkHtml}
        <div class="care-leaning-hint" style="border-left-color:${auraHex};">✨ ${leaning.hintText}</div>
        <div class="care-growth-wrap">
          <div class="care-meter-head"><span>🌱 ${progressLabel}</span></div>
          <div class="care-meter-track">
            <div class="care-meter-fill growth" style="width:${Math.max(4, progressPct)}%;background:${auraHex};"></div>
          </div>
        </div>
        <div class="care-quick-links">
          ${
            c.stage !== 'egg'
              ? '<button class="bell-mini-btn" id="btn-care-dressup" type="button">🎀 Dress Up</button>'
              : ''
          }
          <button class="bell-mini-btn" id="btn-care-guide" type="button">📖 Field Guide &amp; Friends</button>
        </div>
      </div>

      ${
        c.stage !== 'egg'
          ? `
        <div class="care-meters-grid">
          ${meterRow('🍪', 'Hunger', c.meters.hunger, 'hunger')}
          ${meterRow('⚡', 'Energy', c.meters.energy, 'energy')}
          ${meterRow('🎾', 'Fun', c.meters.fun, 'fun')}
          ${meterRow('🔥', 'Cozy', c.meters.cozy, 'cozy')}
        </div>
      `
          : ''
      }

      <div class="care-pet-pad" id="care-pet-pad">
        <span class="care-pet-label">✋ ${c.stage === 'egg' ? 'Rub or tap gently to warm the egg!' : `Rub with your finger to pet ${c.name}!`}</span>
      </div>

      <div class="care-actions-grid">
        ${
          c.stage !== 'egg'
            ? `<button class="btn-cozy gold care-action-btn" id="btn-care-feed-toggle" type="button">🍪 Feed Treat ${this.feedDrawerOpen ? '▴' : '▾'}</button>`
            : ''
        }
        <button class="btn-cozy secondary care-action-btn" id="btn-care-warm" type="button">🔥 Warm Up</button>
        ${
          c.stage !== 'egg'
            ? '<button class="btn-cozy secondary care-action-btn" id="btn-care-nap" type="button">💤 Cozy Nap</button>'
            : ''
        }
      </div>

      ${
        c.stage !== 'egg' && this.feedDrawerOpen
          ? `<div class="care-food-grid">${foodsHtml}</div>`
          : ''
      }

      ${
        c.stage !== 'egg'
          ? `
        <div class="care-games-title">🎮 Play Together (Earns Growth + Stamps!)</div>
        <div class="care-games-grid">
          <button class="care-game-btn" data-cgame="fetch" type="button">
            <span>❄️ Snowball Fetch</span>
            <span class="care-game-sub">Toss 3 snowballs</span>
          </button>
          <button class="care-game-btn" data-cgame="berry_hunt" type="button">
            <span>🫐 Berry Hunt</span>
            <span class="care-game-sub">Follow warm glow</span>
          </button>
          <button class="care-game-btn" data-cgame="echo_song" type="button">
            <span>🎵 Echo Song</span>
            <span class="care-game-sub">Repeat chirps</span>
          </button>
          <button class="care-game-btn" data-cgame="hide_and_seek" type="button">
            <span>🙈 Hide &amp; Seek</span>
            <span class="care-game-sub">Follow giggles</span>
          </button>
        </div>
      `
          : ''
      }
    `;

    // Bind rename, dress-up, and field-guide buttons
    this.companionBody
      .querySelector<HTMLButtonElement>('#btn-care-rename')
      ?.addEventListener('click', () => {
        this.openNamingModal(c.name);
      });
    this.companionBody
      .querySelector<HTMLButtonElement>('#btn-care-dressup')
      ?.addEventListener('click', () => {
        this.closeCompanionCare();
        this.cb.onOpenScrapbook('wardrobe');
      });
    this.companionBody
      .querySelector<HTMLButtonElement>('#btn-care-guide')
      ?.addEventListener('click', () => {
        this.closeCompanionCare();
        this.cb.onOpenScrapbook('waldfreunde');
      });

    // Bind interactive finger-rub pet pad
    const petPad = this.companionBody.querySelector<HTMLElement>('#care-pet-pad');
    if (petPad) {
      let rubbing = false;
      let lastX = 0;
      let lastY = 0;
      let rubAccum = 0;
      let rubbedTrigger = false;

      const spawnPadHeart = (clientX: number, clientY: number) => {
        const rect = petPad.getBoundingClientRect();
        const heart = document.createElement('span');
        heart.className = 'pet-heart-pop';
        heart.textContent = '💖';
        heart.style.left = `${Math.max(12, Math.min(rect.width - 24, clientX - rect.left))}px`;
        heart.style.top = `${Math.max(8, Math.min(rect.height - 20, clientY - rect.top))}px`;
        petPad.appendChild(heart);
        window.setTimeout(() => heart.remove(), 750);
      };

      petPad.addEventListener('pointerdown', (e) => {
        rubbing = true;
        this.isPetRubbing = true;
        rubAccum = 0;
        rubbedTrigger = false;
        lastX = e.clientX;
        lastY = e.clientY;
        petPad.classList.add('rubbing');
        spawnPadHeart(e.clientX, e.clientY);
      });
      petPad.addEventListener('pointermove', (e) => {
        if (!rubbing) return;
        const d = Math.hypot(e.clientX - lastX, e.clientY - lastY);
        lastX = e.clientX;
        lastY = e.clientY;
        rubAccum += d;
        if (rubAccum >= 58) {
          rubAccum = 0;
          rubbedTrigger = true;
          spawnPadHeart(e.clientX, e.clientY);
          this.cb.onCompanionPet?.();
        }
      });
      const finishRub = () => {
        if (!rubbing) return;
        rubbing = false;
        this.isPetRubbing = false;
        petPad.classList.remove('rubbing');
        if (!rubbedTrigger) {
          this.cb.onCompanionPet?.();
        } else if (this.lastCompanionRecord && this.companionModal.classList.contains('open')) {
          this.renderCompanionCareContent(this.lastCompanionRecord);
        }
      };
      petPad.addEventListener('pointerup', finishRub);
      petPad.addEventListener('pointercancel', finishRub);
      petPad.addEventListener('pointerleave', finishRub);
    }

    // Bind Feed toggle & food buttons
    this.companionBody
      .querySelector<HTMLButtonElement>('#btn-care-feed-toggle')
      ?.addEventListener('click', () => {
        this.feedDrawerOpen = !this.feedDrawerOpen;
        this.renderCompanionCareContent(c);
      });

    this.companionBody.querySelectorAll<HTMLButtonElement>('[data-food]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const foodId = btn.dataset.food as CompanionFoodId;
        this.cb.onCompanionFeed?.(foodId);
      });
    });

    this.companionBody.querySelectorAll<HTMLButtonElement>('[data-cgame]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gameId = btn.dataset.cgame as CompanionMiniGameId;
        this.closeCompanionCare();
        this.cb.onStartCompanionMiniGame?.(gameId);
      });
    });

    this.companionBody
      .querySelector<HTMLButtonElement>('#btn-care-warm')
      ?.addEventListener('click', () => {
        this.cb.onCompanionWarm?.();
      });

    this.companionBody
      .querySelector<HTMLButtonElement>('#btn-care-nap')
      ?.addEventListener('click', () => {
        this.cb.onCompanionNap?.();
      });
  }

  openNamingModal(currentName?: string): void {
    const defaultName =
      currentName && currentName !== 'Speckled Egg' ? currentName : PRESET_COMPANION_NAMES[0];
    this.namingInput.value = defaultName.slice(0, 14);
    this.namingPresets.innerHTML = '';

    for (const preset of PRESET_COMPANION_NAMES) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `naming-chip${preset === defaultName ? ' selected' : ''}`;
      chip.textContent = preset;
      chip.addEventListener('click', () => {
        this.namingInput.value = preset;
        this.namingPresets
          .querySelectorAll('.naming-chip')
          .forEach((el) => el.classList.remove('selected'));
        chip.classList.add('selected');
      });
      this.namingPresets.appendChild(chip);
    }

    this.dialogueOverlay.classList.remove('open');
    this.companionModal.classList.remove('open');
    this.pauseModal.classList.remove('open');
    this.parentDebugModal.classList.remove('open');
    this.isModalOpen = true;
    this.namingModal.classList.add('open');
    this.syncOverlayState();
  }

  closeNamingModal(): void {
    this.namingInput.blur();
    this.namingModal.classList.remove('open');
    this.isModalOpen = false;
    this.syncOverlayState();
  }

  showEvolutionBanner(name: string, germanName: string, englishSubtitle: string): void {
    this.evolutionBannerSub.textContent = `${name} grew into ${germanName} (${englishSubtitle})!`;
    this.evolutionBanner.classList.add('open');
    if (this.evolutionBannerTimer !== null) {
      window.clearTimeout(this.evolutionBannerTimer);
    }
    this.evolutionBannerTimer = window.setTimeout(() => {
      this.evolutionBanner.classList.remove('open');
      this.evolutionBannerTimer = null;
    }, 5500);
  }

  openParentDebug(active: CompanionRecord | null): void {
    this.lastCompanionRecord = active;
    this.pauseModal.classList.remove('open');
    this.companionModal.classList.remove('open');
    this.dialogueOverlay.classList.remove('open');
    this.isModalOpen = true;
    this.parentDebugModal.classList.add('open');
    this.syncOverlayState();
    this.renderParentDebugInfo(active);
  }

  closeParentDebug(): void {
    this.parentDebugModal.classList.remove('open');
    this.isModalOpen = false;
    this.syncOverlayState();
  }

  private renderParentDebugInfo(c: CompanionRecord | null): void {
    if (!c) {
      this.parentDebugInfo.textContent = 'No companion yet — tap 🥚 Give Egg to start testing!';
      return;
    }
    const form = getCompanionForm(c.formId);
    const aff = c.affinities;
    this.parentDebugInfo.innerHTML = `
      <strong>${c.name}</strong> • Stage: <strong>${c.stage}</strong> (${form.germanName}) • Growth: <strong>${Math.round(c.growthPoints)}</strong><br/>
      Affinities: 🌲${Math.round(aff.forest)} ❄️${Math.round(aff.frost)} 💧${Math.round(aff.water)} ☁️${Math.round(aff.sky)} 🍪${Math.round(aff.cozy)} • Style: 🧸${Math.round(c.carePoints.fluffy)} / ⚡${Math.round(c.carePoints.sleek)}
    `;
  }

  async playTransition(title: string, subtitle: string, work: () => void): Promise<void> {
    this.transitionTitle.textContent = title;
    this.transitionSub.textContent = subtitle;
    this.transitionCurtain.classList.add('active');
    await new Promise((r) => setTimeout(r, 340));
    work();
    await new Promise((r) => setTimeout(r, 260));
    this.transitionCurtain.classList.remove('active');
  }
}
