import type { DialogueLine, GameSettings, HatStyle, SaveDataV1, ScarfStyle, ZoneId } from '../types';
import { VALLEY_BEACON_ZONES, ZONE_ORDER, ZONES } from '../data/zones';
import { GNOMES } from '../data/gnomes';
import { BADDIE_REGISTRY, HAT_CATALOG, SCARF_CATALOG, TRAIL_STAMPS } from '../data/wardrobe';
import { renderGnomePortraitSvg } from './GnomePortraits';
import type { InputManager } from '../core/InputManager';
import type { BaddieHudState } from '../gameplay/ZoneBaddie';
import type { CompassPoint } from '../rendering/GuidingFirefly';
import type { PostcardFrame } from './PhotoMode';

export interface UICallbacks {
  onStartNew: () => void;
  onContinue: () => void;
  onTravelZone: (zone: ZoneId) => void;
  onDialogueAction: (action: string) => void;
  onDialogueClosed: () => void;
  onInteractClick: () => void;
  onBellClick: (index: number) => void;
  onBellControl: (cmd: 'replay' | 'close') => void;
  onEquipHat: (hat: HatStyle) => void;
  onEquipScarf: (scarf: ScarfStyle) => void;
  onOpenScrapbook: () => void;
  onTogglePhotoMode: () => void;
  onSavePostcard: (frame: PostcardFrame) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResume: () => void;
  onInstallApp?: () => void;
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
  private interactPrompt!: HTMLButtonElement;
  private interactChip!: HTMLElement;
  private interactLabel!: HTMLElement;
  private toastStack!: HTMLElement;
  private minigameBanner!: HTMLElement;
  private baddieBanner!: HTMLElement;
  private aimBanner!: HTMLElement;

  private titleModal!: HTMLElement;
  private continueBtn!: HTMLButtonElement;
  private installTitleBtn!: HTMLButtonElement;
  private installPauseBtn!: HTMLButtonElement;
  private pauseModal!: HTMLElement;
  private trailModal!: HTMLElement;
  private trailGrid!: HTMLElement;
  private scrapbookModal!: HTMLElement;
  private scrapbookBody!: HTMLElement;
  private tabScrapbookBtn!: HTMLButtonElement;
  private tabWardrobeBtn!: HTMLButtonElement;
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

  private activeLines: DialogueLine[] = [];
  private activeLineIndex = 0;
  private activeScrapbookTab: 'scrapbook' | 'wardrobe' = 'scrapbook';
  private lastScrapbookState: Readonly<SaveDataV1> | null = null;
  private activePhotoFrame: PostcardFrame = 'tannheimer';
  private isTouchActive = false;
  public isModalOpen = true;

  constructor(root: HTMLElement, input: InputManager, cb: UICallbacks) {
    this.root = root;
    this.input = input;
    this.cb = cb;
    this.renderShell();
    this.setupTouchControls();
    this.syncOverlayState();
  }

  private syncOverlayState(): void {
    const suppressTouch = this.isModalOpen || this.bellPanel.classList.contains('open');
    this.root.classList.toggle('touch-suppressed', suppressTouch);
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
            <div class="hud-pill hud-stats-pill" id="hud-stats">🏮 0/4<span class="stat-label"> Beacons</span> • 🎅 0/14<span class="stat-label"> Gnomes</span> • 🔖 0/5<span class="stat-label"> Stamps</span></div>
            <div class="warmth-bar" id="warmth-bar" aria-label="Warmth Stamina"></div>
          </div>
        </div>
        <div class="hud-actions-top ui-interactive">
          <button class="icon-btn" id="btn-photo" title="Holiday Postcard Photo Mode (P)">📷</button>
          <button class="icon-btn" id="btn-scrapbook" title="Wanderpass Scrapbook & Wardrobe (J)">📖</button>
          <button class="icon-btn" id="btn-map" title="Tannheimer Tal Trail Map (M)">🗺️</button>
          <button class="icon-btn" id="btn-pause" title="Pause & Settings (Esc)">⚙️</button>
        </div>
      </div>

      <div class="compass-bar" id="compass-bar" aria-label="Alpine Compass"></div>
      <div class="toast-stack" id="toast-stack"></div>
      <div class="minigame-banner" id="minigame-banner"></div>
      <div class="baddie-banner" id="baddie-banner"></div>
      <div class="aim-banner" id="aim-banner">❄️ Aiming Snowball: Point mouse or A/D/W/S • Release [F] or Click to throw!</div>

      <button class="interact-prompt" id="interact-prompt" type="button">
        <span class="key-chip" id="interact-chip">E</span>
        <span id="interact-label">Interact</span>
      </button>

      <div class="controls-hint">
        WASD: Move • Space: Jump/Glide/Climb • E: Interact • R: Lantern / Firefly • Shift: Sled • Hold F / RMB: Aim Snowball • J: Scrapbook • P: Photo Mode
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
            Step into snowy North Tyrol as young gnome Seppi! Explore Nesselwängler Zwergenwald, sled down Haldensee, chime Tannheim’s bells, ride the Neunerköpfle Gondola, and befriend 14 gnomes to light the Great Valley Tree.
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
            <button class="tab-btn active" id="tab-scrapbook" type="button">🔖 Trail-Stamp Scrapbook</button>
            <button class="tab-btn" id="tab-wardrobe" type="button">🎩 Gnome Wardrobe</button>
          </div>
          <div class="scrapbook-scroll" id="scrapbook-body"></div>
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
          </div>
          <div class="title-buttons">
            <button class="btn-cozy gold" id="btn-resume" type="button">Resume Adventure</button>
            <button class="btn-cozy secondary" id="btn-install-pause" type="button" style="display:none;">📲 Install Offline App</button>
            <button class="btn-cozy secondary" id="btn-restart" type="button">Start Fresh Save</button>
          </div>
        </div>
      </div>

      <!-- Mobile / Tablet Touch Controls -->
      <div class="touch-layer" id="touch-layer">
        <div class="joystick-zone" id="touch-stick">
          <div class="joystick-knob" id="touch-knob"></div>
        </div>
        <div class="touch-buttons">
          <button class="touch-btn" id="tb-lantern" type="button">🏮<span>Lantern</span></button>
          <button class="touch-btn" id="tb-sled" type="button">🛷<span>Sled</span></button>
          <button class="touch-btn" id="tb-snow" type="button">❄️<span>Aim</span></button>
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
    this.interactPrompt = this.root.querySelector('#interact-prompt')!;
    this.interactChip = this.root.querySelector('#interact-chip')!;
    this.interactLabel = this.root.querySelector('#interact-label')!;
    this.toastStack = this.root.querySelector('#toast-stack')!;
    this.minigameBanner = this.root.querySelector('#minigame-banner')!;
    this.baddieBanner = this.root.querySelector('#baddie-banner')!;
    this.aimBanner = this.root.querySelector('#aim-banner')!;

    this.titleModal = this.root.querySelector('#title-modal')!;
    this.continueBtn = this.root.querySelector('#btn-continue')!;
    this.installTitleBtn = this.root.querySelector('#btn-install-title')!;
    this.installPauseBtn = this.root.querySelector('#btn-install-pause')!;
    this.pauseModal = this.root.querySelector('#pause-modal')!;
    this.trailModal = this.root.querySelector('#trail-modal')!;
    this.trailGrid = this.root.querySelector('#trail-grid')!;
    this.scrapbookModal = this.root.querySelector('#scrapbook-modal')!;
    this.scrapbookBody = this.root.querySelector('#scrapbook-body')!;
    this.tabScrapbookBtn = this.root.querySelector('#tab-scrapbook')!;
    this.tabWardrobeBtn = this.root.querySelector('#tab-wardrobe')!;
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

    this.root.querySelector('#btn-new-game')!.addEventListener('click', () => {
      this.titleModal.classList.remove('open');
      this.isModalOpen = false;
      this.syncOverlayState();
      this.cb.onStartNew();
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

    this.root.querySelector('#btn-map')!.addEventListener('click', () => {
      this.cb.onDialogueAction('request_open_map');
    });

    this.root.querySelector('#btn-pause')!.addEventListener('click', () => {
      this.togglePause();
    });

    this.root.querySelector('#btn-resume')!.addEventListener('click', () => {
      this.closePause();
      this.cb.onResume();
    });

    this.root.querySelector('#btn-restart')!.addEventListener('click', () => {
      this.closePause();
      this.cb.onStartNew();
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
    bindHold('#tb-snow', (h) => this.input.setTouchAim(h));
    this.root.querySelector('#tb-sled')!.addEventListener('pointerdown', () => this.input.triggerAction('sled'));
    this.root.querySelector('#tb-lantern')!.addEventListener('pointerdown', () => this.input.triggerAction('lantern'));
  }

  setHasSave(hasSave: boolean): void {
    this.continueBtn.style.display = hasSave ? 'block' : 'none';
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
    this.statsPill.innerHTML =
      `🏮 ${valleyLit}/4${summitStar}<span class="stat-label"> Beacons</span>` +
      ` • 🎅 ${state.foundGnomes.length}/${GNOMES.length}<span class="stat-label"> Gnomes</span>` +
      ` • 🔖 ${state.stamps.length}/${TRAIL_STAMPS.length}<span class="stat-label"> Stamps</span>${treeTag}`;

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
    const bonus = state.litBeacons.includes('neunerkoepfle') ? ' + Bonus Summit Peak!' : '';
    this.finaleStats.innerHTML = `
      The Great Valley Tree shines over Nesselwängler Zwergenwald under the starry Tyrolean Aurora!<br/><br/>
      🏮 <strong>${valley}/4 Valley Beacons</strong>${bonus}<br/>
      🎅 <strong>${state.foundGnomes.length}/${GNOMES.length} Gnomes Met</strong> • 🔖 <strong>${state.stamps.length}/${TRAIL_STAMPS.length} Trail Stamps</strong><br/>
      👹 <strong>${state.scaredBaddies.length}/${BADDIE_REGISTRY.length} Folklore Baddies Scared</strong> • ⏱️ <strong>~${mins} min</strong>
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

  setMiniGameBanner(text: string | null): void {
    if (text) {
      this.minigameBanner.textContent = text;
      this.minigameBanner.classList.add('open');
    } else {
      this.minigameBanner.classList.remove('open');
    }
  }

  setAimIndicator(aiming: boolean): void {
    this.aimBanner.classList.toggle('open', aiming && !this.isModalOpen);
  }

  setBaddieStatus(status: BaddieHudState | null): void {
    if (status && status.active && !this.isModalOpen) {
      const pips = Array.from({ length: status.hitsToScare }, (_, i) =>
        i < status.hits ? '❄️' : '○',
      ).join(' ');
      this.baddieBanner.textContent = this.isTouchActive
        ? `👹 ${status.name}! ${pips} • Hold ❄️ to aim`
        : `👹 ${status.name} chasing! • Hits: ${pips} • Hold [F] to aim snowballs`;
      this.baddieBanner.classList.add('open');
    } else {
      this.baddieBanner.classList.remove('open');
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
  }): void {
    this.bellPanel.classList.toggle('open', state.open);
    this.syncOverlayState();
    if (!state.open) return;

    const listening = state.phase === 'listening';
    this.bellStatus.textContent = listening
      ? `🔔 Round ${state.round}/${state.totalRounds} — 🎵 Watch & listen…`
      : `🔔 Round ${state.round}/${state.totalRounds} — ✨ Your turn! Repeat the bells`;

    this.bellReplayBtn.disabled = listening;
    this.bellHint.textContent = state.hintText ?? '';

    this.bellPips.innerHTML = '';
    for (let i = 0; i < state.totalNotes; i++) {
      const pip = document.createElement('div');
      pip.className = `bell-pip${i < state.progress ? ' matched' : ''}`;
      this.bellPips.appendChild(pip);
    }

    this.bellButtons.forEach((btn, idx) => {
      btn.classList.toggle('listening', listening);
      if (state.flashBell === idx) {
        btn.classList.remove('demo-lit');
        void btn.offsetWidth;
        btn.classList.add('demo-lit');
        window.setTimeout(() => btn.classList.remove('demo-lit'), 420);
      }
    });
  }

  showToast(message: string, duration = 3600): void {
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = message;
    this.toastStack.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.28s ease';
      window.setTimeout(() => el.remove(), 300);
    }, duration);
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

  openScrapbook(state: Readonly<SaveDataV1>, initialTab?: 'scrapbook' | 'wardrobe'): void {
    if (this.titleModal.classList.contains('open')) return;
    if (this.scrapbookModal.classList.contains('open')) {
      this.closeScrapbook();
      return;
    }
    this.lastScrapbookState = state;
    if (initialTab) this.activeScrapbookTab = initialTab;
    this.dialogueOverlay.classList.remove('open');
    this.trailModal.classList.remove('open');
    this.pauseModal.classList.remove('open');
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
    this.scrapbookBody.innerHTML = '';

    if (this.activeScrapbookTab === 'scrapbook') {
      // Trail Stamps
      const stHead = document.createElement('div');
      stHead.className = 'scrapbook-section-title';
      stHead.textContent = `🔖 Carved Trail Stamps (${s.stamps.length}/${TRAIL_STAMPS.length})`;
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
      gnHead.textContent = `🎅 Tannheimer Tal Gnomes Met (${s.foundGnomes.length}/${GNOMES.length}) • ☕ Warmth Mugs/Pinecones (${s.collectedWarmthIds.length}/10)`;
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

      this.scrapbookBody.append(stHead, stGrid, bdHead, bdGrid, gnHead, gnGrid);
    } else {
      // Cozy Gnome Wardrobe!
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

      this.scrapbookBody.append(hatTitle, hatGrid, scarfTitle, scarfGrid);
    }
  }

  openTrailSign(currentZone: ZoneId, state: Readonly<SaveDataV1>): void {
    this.trailGrid.innerHTML = '';
    for (const id of ZONE_ORDER) {
      const meta = ZONES[id];
      const lit = state.litBeacons.includes(id);
      const isCurrent = id === currentZone;
      const locked = !state.trailSignThawed && id !== 'zwergenwald';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `trail-dest-btn${isCurrent ? ' current' : ''}`;
      btn.disabled = locked || isCurrent;
      btn.innerHTML = `
        <div class="trail-dest-title">
          <span>${meta.name}</span>
          <span>${lit ? (id === 'neunerkoepfle' ? '⭐ Summit Lit' : '🏮 Lit') : locked ? '❄️ Frozen' : id === 'neunerkoepfle' ? '🚡 Bonus Peak' : '✨ Open'}</span>
        </div>
        <div class="trail-dest-meta">${meta.subtitle}</div>
        <div class="trail-dest-meta" style="margin-top:4px;opacity:0.85;">${meta.beaconGnomeHint}</div>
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
