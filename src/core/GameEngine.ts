import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { EventBus } from './EventBus';
import { InputManager } from './InputManager';
import { hasSaveProgress, parseBackupSaveJson, SaveManager } from './SaveManager';
import { SettingsManager } from './SettingsManager';
import { FinaleDirector } from './FinaleDirector';
import { PwaManager } from './PwaManager';
import { AtmosphereController } from '../rendering/AtmosphereController';
import { CameraRig } from '../rendering/CameraRig';
import { ParticleSystem, SnowTrailSystem } from '../rendering/SnowTrailSystem';
import { GuidingFirefly } from '../rendering/GuidingFirefly';
import { OcclusionFadeSystem } from '../rendering/OcclusionFadeSystem';
import { AssetRegistry } from '../assets/builders/WorldMeshes';
import { createGnomeRig, type GnomeRig } from '../assets/builders/GnomeMesh';
import { lerpAngle, PlayerController } from '../gameplay/PlayerController';
import { QuestManager } from '../gameplay/QuestManager';
import { SnowballSystem } from '../gameplay/SnowballSystem';
import { AlpenhornSystem } from '../gameplay/AlpenhornSystem';
import { ValleyEventsSystem } from '../gameplay/ValleyEventsSystem';
import { CompanionController } from '../gameplay/CompanionController';
import { DwarfCompanionController } from '../gameplay/DwarfCompanionController';
import { getActivePassivePerk } from '../gameplay/CompanionManager';
import {
  CompanionMiniGameRunner,
  type CompanionMiniGameId,
} from '../gameplay/CompanionMiniGameRunner';
import { AudioEngine } from '../audio/AudioEngine';
import { GameUI } from '../ui/GameUI';
import { exportHolidayPostcardPng, type PostcardFrame } from '../ui/PhotoMode';
import { ZONES } from '../data/zones';
import { getCompanionFood } from '../data/companions';
import { buildGnomeDialogue } from '../data/dialogues';
import { buildZwergenwaldZone } from '../world/zones/ZwergenwaldZone';
import { buildHaldenseeZone } from '../world/zones/HaldenseeZone';
import { buildTannheimZone } from '../world/zones/TannheimZone';
import { buildVilsalpseeZone } from '../world/zones/VilsalpseeZone';
import { buildNeunerkoepfleZone } from '../world/zones/NeunerkoepfleZone';
import { buildGraenAlmZone } from '../world/zones/GraenAlmZone';
import { buildSchattwaldZone } from '../world/zones/SchattwaldZone';
import { buildFuessenerJoechleZone } from '../world/zones/FuessenerJoechleZone';
import { buildGimpelhausZone } from '../world/zones/GimpelhausZone';
import { buildRoteFluehZone } from '../world/zones/RoteFluehZone';
import { buildInteriorScene, type InteriorId } from '../world/zones/InteriorZones';
import type { ZoneInstance } from '../world/ZoneBase';
import type { GameSettings, Interactable, ZoneId } from '../types';

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private bloomEnabled = true;
  private readonly scene: THREE.Scene;
  private readonly bus = new EventBus();
  private readonly settingsManager = new SettingsManager();
  private readonly saveManager = new SaveManager();
  private readonly input = new InputManager();
  private readonly registry = new AssetRegistry();
  private readonly quests: QuestManager;
  private readonly audio: AudioEngine;
  private readonly atmosphere: AtmosphereController;
  private readonly cameraRig: CameraRig;
  private readonly snowTrails = new SnowTrailSystem(140);
  private readonly particles = new ParticleSystem();
  private readonly firefly = new GuidingFirefly();
  private readonly occlusionFade = new OcclusionFadeSystem();
  private readonly finale = new FinaleDirector();
  private readonly snowballs: SnowballSystem;
  private readonly valleyEvents: ValleyEventsSystem;
  private readonly alpenhorn = new AlpenhornSystem();
  private readonly companionCtrl = new CompanionController();
  private readonly dwarfCtrl = new DwarfCompanionController();
  private readonly companionGames: CompanionMiniGameRunner;
  private readonly player = new PlayerController();
  private readonly playerRig: GnomeRig;
  private readonly ui: GameUI;
  private readonly pwa: PwaManager;

  private activeZone: ZoneInstance | null = null;
  private activeInterior: { id: InteriorId; returnZone: ZoneId; returnPos: [number, number] } | null = null;
  private currentInteractable: Interactable | null = null;

  private running = false;
  private lastTime = 0;
  private elapsed = 0;
  private accumulator = 0;
  private autosaveAccum = 0;
  private rafId = 0;
  private bellMiniGameActive = false;
  private wasGrounded = true;
  private sledAirTime = 0;
  private parcelSparkleTimer = 0;
  private lastBaddieJigSnowflakeTime = -99;
  private sledSprayTimer = 0;
  private sledBellTimer = 0;
  private hearthCrackleTimer = 0;
  private breathTimer = 2.4;

  // Holiday Postcard Photo Mode spherical orbit state
  private photoModeActive = false;
  private photoYaw = 0;
  private photoPitch = 0.32;
  private photoDist = 7.5;
  private readonly tmpNormal = new THREE.Vector3();
  private readonly prevPlayerPos = new THREE.Vector3();
  private readonly renderPlayerPos = new THREE.Vector3();
  private prevPlayerYaw = 0;
  private readonly tapRaycaster = new THREE.Raycaster();
  private readonly tapNdc = new THREE.Vector2();

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true, // Enables crisp Holiday Postcard PNG export
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.atmosphere = new AtmosphereController(this.scene);
    this.cameraRig = new CameraRig(window.innerWidth / Math.max(1, window.innerHeight));

    // Lightweight selective warm storybook bloom (active on Medium/High, skipped on Low)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.cameraRig.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight)),
      0.3,
      0.42,
      0.9,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.companionGames = new CompanionMiniGameRunner(this.bus, this.particles);
    this.scene.add(
      this.particles.group,
      this.firefly.group,
      this.alpenhorn.group,
      this.companionCtrl.group,
      this.dwarfCtrl.group,
      this.companionGames.group,
    );
    this.snowballs = new SnowballSystem(this.bus, this.particles);
    this.snowballs.setOnSnowballLanded((pos) => {
      this.companionGames.onSnowballLanded(pos, this.quests.companions);
    });
    this.scene.add(this.snowballs.group);

    this.quests = new QuestManager(this.saveManager, this.bus);
    this.valleyEvents = new ValleyEventsSystem(
      this.bus,
      this.quests,
      this.particles,
      this.snowballs,
    );
    this.scene.add(this.valleyEvents.group);
    this.audio = new AudioEngine(this.settingsManager.get());

    // Create Seppi (with live 3D Wardrobe cosmetics!)
    this.playerRig = createGnomeRig({
      hatColor: 0xd9383a,
      coatColor: 0x1d6b5e,
      beardColor: 0xf7f2e8,
      withSled: true,
      withLantern: true,
    });
    this.scene.add(this.playerRig.root);

    this.ui = new GameUI(uiRoot, this.input, {
      onStartNew: () => {
        this.audio.unlock();
        this.activeInterior = null;
        this.quests.resetNewGame();
        this.syncPlayerFromQuests();
        this.loadZone('zwergenwald', true);
        this.ui.showToast('Griaß di, Seppi! Chat with Opa Wastl by the Great Valley Tree!', 4600);
      },
      shouldConfirmStartNew: () =>
        this.saveManager.hasSave() && hasSaveProgress(this.quests.getState()),
      onContinue: () => {
        this.audio.unlock();
        this.activeInterior = null;
        this.syncPlayerFromQuests();
        this.loadZone(this.quests.getState().currentZone, true);
        this.ui.showToast('Welcome back to Tannheimer Tal!', 3200);
      },
      onTravelZone: (zone) => {
        this.audio.unlock();
        this.activeInterior = null;
        void this.travelToZone(zone);
      },
      onDialogueAction: (action) => this.handleDialogueAction(action),
      onDialogueClosed: () => {},
      onInteractClick: () => {
        this.audio.unlock();
        if (this.currentInteractable && !this.ui.isModalOpen) {
          this.currentInteractable.onInteract();
        }
      },
      onBellClick: (idx) => {
        this.audio.unlock();
        if (this.companionGames.isEchoSongActive()) {
          this.companionGames.onEchoInput(idx, this.quests.companions);
        } else {
          this.activeZone?.onBellInput?.(idx);
        }
      },
      onBellControl: (cmd) => {
        this.audio.unlock();
        if (this.companionGames.isEchoSongActive()) {
          this.companionGames.onEchoControl(cmd, this.quests.companions);
        } else {
          this.activeZone?.onBellControl?.(cmd);
        }
      },
      onEquipHat: (hat) => {
        this.audio.unlock();
        this.quests.equipHat(hat);
      },
      onEquipScarf: (scarf) => {
        this.audio.unlock();
        this.quests.equipScarf(scarf);
      },
      onEquipCompanionAccessory: (acc) => {
        this.audio.unlock();
        this.quests.companions.equipAccessory(acc);
      },
      onSwitchCompanion: (companionId) => {
        this.audio.unlock();
        if (this.quests.companions.setActiveCompanion(companionId)) {
          this.companionGames.stop();
          this.companionCtrl.syncRig(
            this.quests.companions,
            this.quests.getState().equippedScarf,
          );
          if (this.activeZone) {
            this.companionCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
          }
        }
      },
      onToggleDwarfCompanion: () => {
        this.audio.unlock();
        this.quests.toggleDwarfCompanion();
        this.syncPlayerFromQuests();
        if (this.quests.getState().dwarfCompanionActive && this.activeZone) {
          this.dwarfCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
        }
      },
      onOpenScrapbook: (tab) => {
        this.audio.unlock();
        this.ui.openScrapbook(this.quests.getState(), tab);
      },
      onGoalPillClick: () => {
        this.audio.unlock();
        this.handleGoalPillClick();
      },
      onSkipWish: () => {
        this.audio.unlock();
        this.quests.wishes.skipActiveWish();
        this.valleyEvents.syncOrnaments();
      },
      onBuyDecoration: (id) => {
        this.audio.unlock();
        this.quests.buyDecoration(id);
      },
      onToggleDecoration: (id) => {
        this.audio.unlock();
        this.quests.toggleDecoration(id);
      },
      onBuyShopExclusive: (shopId) => {
        this.audio.unlock();
        this.quests.buyShopExclusive(shopId);
      },
      onTogglePhotoMode: () => {
        this.togglePhotoMode();
      },
      onSavePostcard: (frame: PostcardFrame) => {
        this.audio.playSfx('collect');
        this.renderer.render(this.scene, this.cameraRig.camera);
        exportHolidayPostcardPng(this.canvas, frame);
        this.ui.showToast('Saved Holiday Postcard PNG! Frohe Weihnachten!', 3600);
      },
      onUpdateSettings: (patch) => {
        const next = this.settingsManager.update(patch);
        this.applySettings(next);
      },
      onResume: () => {
        this.audio.unlock();
      },
      onInstallApp: () => {
        void this.pwa.promptInstall().then((outcome) => {
          if (outcome === 'accepted') {
            this.ui.showToast('Installing Zwergenwald for offline play!', 3800);
          }
        });
      },
      onOpenCompanionCare: () => {
        this.audio.unlock();
        this.ui.openCompanionCare(this.quests.companions.getActive());
      },
      onCompanionFeed: (foodId) => {
        this.audio.unlock();
        if (this.quests.companions.feed(foodId)) {
          const food = getCompanionFood(foodId);
          this.ui.showToast(`${food.icon} Yum! ${food.flavorText}`, 2600);
        }
      },
      onCompanionPet: () => {
        this.audio.unlock();
        this.quests.companions.pet();
      },
      onCompanionWarm: () => {
        this.audio.unlock();
        if (this.player.lanternUnlocked) {
          this.player.lanternLit = true;
          this.playerRig.setLanternVisible(true, true);
        }
        if (this.quests.companions.warmUp()) {
          this.ui.showToast('🔥 Warm & toasty by the glowing lantern!', 2400);
        }
      },
      onCompanionNap: () => {
        this.audio.unlock();
        if (this.quests.companions.nap()) {
          this.ui.showToast('💤 Curled up for a cozy Alpine catnap…', 2600);
        }
      },
      onCompanionRename: (name) => {
        this.audio.unlock();
        if (this.quests.companions.renameActive(name)) {
          this.ui.showToast(`🐾 Say hello to ${this.quests.companions.getActive()?.name ?? name}!`, 3400);
        }
      },
      onStartCompanionMiniGame: (gameId) => {
        this.audio.unlock();
        this.startCompanionMiniGame(gameId);
      },
      onStopCompanionMiniGame: () => {
        this.companionGames.stop();
      },
      onExportSaveJson: () => {
        this.quests.flushSave(true);
        return this.quests.exportSaveJson();
      },
      onRestoreSaveJson: (jsonText) => {
        const parsed = parseBackupSaveJson(jsonText);
        if (!parsed) return false;
        this.activeInterior = null;
        this.quests.restoreSave(parsed);
        this.syncPlayerFromQuests();
        this.loadZone(parsed.currentZone, true);
        this.ui.showToast('📥 Save backup restored successfully!', 4000);
        return true;
      },
      onDebugAction: (act) => {
        this.audio.unlock();
        const cm = this.quests.companions;
        if (act.type === 'give_egg') {
          if (!cm.giveEgg('tatzelwurm')) {
            this.ui.showToast('Already at max 6 companions!', 2600);
          } else if (this.activeZone) {
            this.companionCtrl.syncRig(cm, this.quests.getState().equippedScarf);
            this.companionCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
          }
        } else if (act.type === 'give_wolp_egg') {
          if (!cm.giveEgg('wolpertinger')) {
            this.ui.showToast('Already at max 6 companions!', 2600);
          } else if (this.activeZone) {
            this.companionCtrl.syncRig(cm, this.quests.getState().equippedScarf);
            this.companionCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
          }
        } else if (act.type === 'unlock_horn') {
          this.quests.unlockAlpenhorn();
          this.syncPlayerFromQuests();
        } else if (act.type === 'give_climbing_axe') {
          this.quests.unlockRoteFlueh();
          this.quests.unlockClimbingAxe();
          this.syncPlayerFromQuests();
        } else if (act.type === 'unlock_fritzi') {
          this.quests.unlockRoteFlueh();
          this.quests.recruitDwarfCompanion();
          this.syncPlayerFromQuests();
          if (this.activeZone) {
            this.dwarfCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
          }
        } else if (act.type === 'add_snowflakes') {
          this.quests.earnSnowflakes(act.amount, 'Parent Debug');
        } else if (act.type === 'spawn_gift') {
          if (!this.valleyEvents.spawnShootingStarGift(this.player.position)) {
            this.ui.showToast('A Shooting-Star Gift is already active nearby!', 2400);
          }
        } else if (act.type === 'hatch_now') {
          if (!cm.hatchActiveEgg()) {
            this.ui.showToast('No egg active to hatch.', 2200);
          }
        } else if (act.type === 'add_growth') {
          cm.addGrowthPoints(act.amount);
        } else if (act.type === 'set_element') {
          cm.debugSetElementAffinity(act.element);
        } else if (act.type === 'set_style') {
          cm.debugSetCareStyle(act.style);
        } else if (act.type === 'force_evolve') {
          if (!cm.forceEvolveActive()) {
            this.ui.showToast('Companion is already Grown (or no egg yet).', 2400);
          }
        } else if (act.type === 'set_meters') {
          cm.debugSetMeters(act.level);
        }
        this.ui.updateCompanionHudButton(cm.getActive());
      },
    });

    this.pwa = new PwaManager({
      onInstallAvailabilityChange: (available) => {
        this.ui.setInstallAvailable(available);
      },
      onOfflineReady: () => {
        this.ui.showToast('📲 Offline play ready! You can play even without internet.', 4200);
      },
      onUpdateReady: () => {
        this.ui.showToast('✨ New update ready! Reopen the app for the latest Zwergenwald.', 4800);
      },
    });
    this.ui.setInstallAvailable(this.pwa.canInstall());
    this.pwa.registerServiceWorker();

    this.ui.setHasSave(this.saveManager.hasSave());
    this.applySettings(this.settingsManager.get());
    this.bindEvents();
    this.setupCanvasCameraDrag();
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.quests.flushSave(true);
      }
    });
    window.addEventListener('pagehide', () => {
      this.quests.flushSave(true);
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyJ' && !this.photoModeActive && !this.finale.active) {
        this.ui.openScrapbook(this.quests.getState());
      } else if (e.code === 'KeyP' && !this.finale.active) {
        this.togglePhotoMode();
      }
    });

    // Load initial backdrop zone right behind the title screen!
    this.syncPlayerFromQuests();
    this.loadZone(this.quests.getState().currentZone, true);
  }

  private bindEvents(): void {
    this.bus.on('toast', ({ message, duration }) => this.ui.showToast(message, duration));
    this.bus.on('sfx', ({ name, pitch, note }) => this.audio.playSfx(name, pitch, note));
    this.bus.on('screenShake', ({ intensity, duration }) =>
      this.cameraRig.addShake(intensity, duration),
    );
    this.bus.on('baddieScared', ({ baddieId, name }) => {
      this.quests.markBaddieScared(baddieId, name);
    });
    this.bus.on('baddieDanced', () => {
      this.quests.wishes.onTrigger('baddie_jig');
      if (this.elapsed - this.lastBaddieJigSnowflakeTime >= 8) {
        this.lastBaddieJigSnowflakeTime = this.elapsed;
        this.quests.earnSnowflakes(8, 'Alpine Jig!', true);
      }
    });
    this.bus.on('refillWarmth', () => {
      this.player.stamina = this.player.maxStamina;
    });
    this.bus.on('actChanged', ({ act }) => {
      this.atmosphere.setAct(act);
      this.ui.showToast(`Sky shifts to ${this.atmosphere.getActName()}`, 4000);
    });
    this.bus.on('stateChanged', ({ reason }) => {
      if (reason === 'companion_swapped') {
        this.companionGames.stop();
      }
      this.syncPlayerFromQuests();
      this.activeZone?.refreshState();
      this.ui.refreshScrapbookIfOpen(this.quests.getState());
      this.ui.refreshCompanionModalsIfOpen(this.quests.companions.getActive());
      this.audio.setZoneAndProgress(
        this.activeZone?.id ?? 'zwergenwald',
        this.quests.getState().litBeacons.length,
      );
    });
    this.bus.on('openDialogue', ({ gnomeId }) => {
      this.audio.unlock();
      this.audio.playGnomeVoice(gnomeId);
      const deliveryOutcome = this.quests.wishes.onGnomeTalked(gnomeId);
      if (deliveryOutcome.handled) {
        this.particles.emitSparkles(
          this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
          0xffe484,
          24,
        );
      }
      const lines = buildGnomeDialogue(gnomeId, this.quests.getState());
      this.ui.openDialogue(lines, gnomeId);
    });
    this.bus.on('openTrailSign', () => {
      this.ui.openTrailSign(this.activeZone?.id ?? 'zwergenwald', this.quests.getState());
    });
    this.bus.on('travelToZone', ({ zone }) => {
      this.audio.unlock();
      this.activeInterior = null;
      void this.travelToZone(zone);
    });
    this.bus.on('openScrapbook', ({ tab }) => {
      this.ui.openScrapbook(this.quests.getState(), tab);
    });
    this.bus.on('enterInterior', ({ id, returnZone, returnPos }) => {
      void this.enterInterior(id, returnZone, returnPos);
    });
    this.bus.on('exitInterior', () => {
      void this.exitInterior();
    });
    this.bus.on('minigameBanner', ({ text }) => {
      this.ui.setMiniGameBanner(text, Boolean(this.companionGames.activeGame));
    });
    this.bus.on('bellUi', (state) => {
      this.bellMiniGameActive = state.open;
      this.audio.setMusicDucked(state.open);
      this.ui.updateBellUi(state);
    });
    this.bus.on('companionEggReceived', () => {
      this.companionCtrl.syncRig(this.quests.companions, this.quests.getState().equippedScarf);
      if (this.activeZone) {
        this.companionCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
      }
      this.ui.updateCompanionHudButton(this.quests.companions.getActive());
    });
    this.bus.on('companionHatched', () => {
      this.companionCtrl.syncRig(this.quests.companions, this.quests.getState().equippedScarf);
      this.ui.updateCompanionHudButton(this.quests.companions.getActive());
      this.ui.openNamingModal();
    });
    this.bus.on('companionEvolved', ({ name, germanName, englishSubtitle }) => {
      this.companionCtrl.syncRig(this.quests.companions, this.quests.getState().equippedScarf);
      this.companionCtrl.triggerCareVisual('sparkle', this.particles);
      this.ui.updateCompanionHudButton(this.quests.companions.getActive());
      this.ui.showEvolutionBanner(name, germanName, englishSubtitle);
    });
    this.bus.on('companionCareVisual', ({ kind }) => {
      this.companionCtrl.triggerCareVisual(kind, this.particles);
    });
    this.bus.on('openCompanionCare', () => {
      this.ui.openCompanionCare(this.quests.companions.getActive());
    });
  }

  private setupCanvasCameraDrag(): void {
    let activePointerId: number | null = null;
    let dragging = false;
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let maxMoved = 0;
    let lastX = 0;
    let lastY = 0;
    let lastEmptyTapTime = 0;
    let lastEmptyTapX = 0;
    let lastEmptyTapY = 0;

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || activePointerId !== null) return;
      activePointerId = e.pointerId;
      dragging = this.photoModeActive;
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
      maxMoved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      const movedFromDown = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (movedFromDown > maxMoved) maxMoved = movedFromDown;

      // Touch buttons & joystick capture their own events above the canvas,
      // so ANY open-canvas drag orbits smoothly (even multi-touching with the joystick!)
      if (!dragging && movedFromDown >= 6) {
        dragging = true;
      }
      if (!dragging) return;

      if (this.photoModeActive) {
        this.photoYaw -= dx * 0.007;
        this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + dy * 0.005, 0.08, 1.15);
      } else if (!this.ui.isModalOpen && !this.snowballs.isAiming) {
        this.input.addCameraYawDrag(-dx * 0.0068);
        this.input.addCameraPitchDrag(dy * 0.0046);
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const duration = performance.now() - downTime;
      const wasShortTap = maxMoved < 10 && duration < 250 && !dragging;
      const wasRecenterTap = maxMoved < 14 && duration < 320 && !dragging;
      activePointerId = null;
      dragging = false;

      if (
        !this.ui.isModalOpen &&
        !this.photoModeActive &&
        !this.finale.active &&
        !this.bellMiniGameActive &&
        !this.snowballs.isAiming
      ) {
        // Secondary 3D tap-to-care on companion (strict <10px, <250ms tap)
        if (wasShortTap && this.quests.companions.getActive()) {
          const rect = this.canvas.getBoundingClientRect();
          this.tapNdc.set(
            ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
            -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
          );
          this.tapRaycaster.setFromCamera(this.tapNdc, this.cameraRig.camera);
          if (this.companionCtrl.hitTestRay(this.tapRaycaster)) {
            this.audio.unlock();
            this.ui.openCompanionCare(this.quests.companions.getActive());
            lastEmptyTapTime = 0;
            return;
          }
        }

        // Double-tap open snow/sky smoothly recenters camera behind Seppi!
        if (wasRecenterTap) {
          const now = performance.now();
          if (
            now - lastEmptyTapTime < 450 &&
            Math.hypot(e.clientX - lastEmptyTapX, e.clientY - lastEmptyTapY) < 56
          ) {
            this.input.triggerCameraRecenter();
            lastEmptyTapTime = 0;
          } else {
            lastEmptyTapTime = now;
            lastEmptyTapX = e.clientX;
            lastEmptyTapY = e.clientY;
          }
        }
      }
    });

    this.canvas.addEventListener('dblclick', () => {
      if (
        !this.ui.isModalOpen &&
        !this.photoModeActive &&
        !this.finale.active &&
        !this.bellMiniGameActive &&
        !this.snowballs.isAiming
      ) {
        this.input.triggerCameraRecenter();
      }
    });

    window.addEventListener('pointercancel', (e) => {
      if (activePointerId !== null && e.pointerId === activePointerId) {
        activePointerId = null;
        dragging = false;
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.ui.isModalOpen) return;
        e.preventDefault();
        if (this.photoModeActive) {
          this.photoDist = THREE.MathUtils.clamp(this.photoDist + e.deltaY * 0.006, 3.2, 18);
        } else {
          this.input.addCameraPitchDrag(e.deltaY * 0.00045);
        }
      },
      { passive: false },
    );
  }

  private togglePhotoMode(): void {
    if (this.finale.active) return;
    this.photoModeActive = !this.photoModeActive;
    if (this.photoModeActive) {
      this.photoYaw = this.player.yaw + Math.PI * 0.18;
      this.photoPitch = 0.28;
      this.photoDist = 7.2;
      this.ui.setPhotoMode(true);
    } else {
      this.ui.setPhotoMode(false);
    }
    this.resetPlayerRenderSnapshot(false);
  }

  private launchGuidingFirefly(): void {
    const pts = this.activeZone?.getCompassPoints?.() ?? [];
    if (pts.length === 0) return;
    let nearest = pts[0];
    let bestDist = Infinity;
    for (const p of pts) {
      const d = p.position.distanceTo(this.player.position);
      if (d < bestDist) {
        bestDist = d;
        nearest = p;
      }
    }
    this.firefly.launch(this.player.position, nearest.position);
    this.ui.showToast(`✨ Guiding Lantern Firefly drifts toward: ${nearest.label}`, 2600);
  }

  private handleGoalPillClick(): void {
    if (!this.activeZone) return;
    if (this.activeInterior) {
      this.ui.showToast('Step outside into the snow to follow your goal!', 2600);
      return;
    }
    const goal = this.quests.wishes.getGoalView();
    if (
      goal.targetZone &&
      goal.targetZone !== this.activeZone.id &&
      this.quests.getState().trailSignThawed
    ) {
      this.ui.openTrailSign(this.activeZone.id, this.quests.getState());
      return;
    }

    // Guide directly to active goal gnome or Lost Ornament / Gift Drop in this zone!
    if (goal.targetGnomeId) {
      const gnomeItem = this.activeZone.interactables.find(
        (it) => it.id === `gnome:${goal.targetGnomeId}`,
      );
      if (gnomeItem) {
        this.firefly.launch(this.player.position, gnomeItem.position);
        this.ui.showToast(`✨ Guiding Firefly drifts toward ${gnomeItem.label}!`, 2600);
        return;
      }
    }

    const eventPt = this.valleyEvents.getGuidancePoint(this.player.position);
    if (eventPt) {
      this.firefly.launch(this.player.position, eventPt);
      this.ui.showToast('✨ Guiding Firefly drifts toward a glowing valley surprise!', 2600);
      return;
    }

    this.launchGuidingFirefly();
  }

  private handleDialogueAction(action: string): void {
    switch (action) {
      case 'unlock_lantern':
        this.quests.unlockLantern();
        this.player.lanternLit = true;
        this.syncPlayerFromQuests();
        break;
      case 'unlock_sled':
        this.quests.unlockSled();
        this.syncPlayerFromQuests();
        break;
      case 'start_snowball_toss':
        this.activeZone?.startMiniGame?.('snowball_toss');
        break;
      case 'start_ice_slide':
        this.activeZone?.startMiniGame?.('ice_slide');
        break;
      case 'start_bell_chimes':
        this.bellMiniGameActive = true;
        this.activeZone?.startMiniGame?.('bell_chimes');
        break;
      case 'start_sled_slalom':
        this.activeZone?.startMiniGame?.('sled_slalom');
        break;
      case 'help_hansi':
        this.quests.markGnomeHelped('hansi');
        this.quests.collectWarmth('hs_hansi_cocoa', 'Hansi’s Spiced Kinderpunsch');
        this.particles.emitSparkles(
          this.player.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
          0xffae42,
          20,
        );
        break;
      case 'complete_klara':
        this.quests.markGnomeHelped('klara');
        this.quests.collectWarmth('th_klara_cocoa', 'Klara’s Spiced Kinderpunsch');
        this.quests.unlockLebkuchenGift();
        break;
      case 'help_pip':
        this.quests.markGnomeHelped('pip');
        this.quests.collectWarmth('th_pip_pinecone', 'Pip’s Enchanted Pinecone');
        break;
      case 'help_gretl':
        this.quests.markGnomeHelped('gretl');
        this.quests.collectWarmth('vs_gretl_cocoa', 'Gretl’s Summit Kinderpunsch');
        break;
      case 'befriend_kramperl':
        this.quests.markGnomeHelped('kramperl');
        this.quests.unlockStarFlame();
        this.particles.emitSparkles(
          this.player.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
          0xffe47a,
          28,
        );
        break;
      case 'trigger_finale':
        this.startGrandFinale();
        break;
      case 'give_companion_egg':
        this.quests.companions.giveEgg();
        break;
      case 'unlock_alpenhorn':
        this.quests.unlockAlpenhorn();
        this.syncPlayerFromQuests();
        break;
      case 'unlock_climbing_axe':
        this.quests.unlockClimbingAxe();
        this.syncPlayerFromQuests();
        this.particles.emitSparkles(
          this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
          0x8beeff,
          26,
        );
        break;
      case 'recruit_fritzi':
        this.quests.recruitDwarfCompanion();
        this.syncPlayerFromQuests();
        if (this.activeZone) {
          this.dwarfCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
        }
        this.particles.emitSparkles(
          this.player.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
          0xffe478,
          30,
        );
        break;
      case 'start_companion_hide_and_seek':
        this.startCompanionMiniGame('hide_and_seek');
        break;
      case 'request_open_map':
        if (this.activeInterior) {
          void this.exitInterior();
        } else if (this.quests.getState().trailSignThawed) {
          this.ui.openTrailSign(this.activeZone?.id ?? 'zwergenwald', this.quests.getState());
        } else {
          this.ui.showToast(
            'Thaw Berti’s wooden trail sign in Zwergenwald first to unlock valley travel!',
          );
        }
        break;
      default:
        break;
    }
  }

  private startCompanionMiniGame(gameId: CompanionMiniGameId): void {
    if (!this.activeZone) return;
    if (this.activeInterior && gameId !== 'echo_song') {
      this.ui.showToast('Step outside into the snow to play that game together!', 3400);
      return;
    }
    this.companionGames.start(
      gameId,
      this.quests.companions,
      this.player,
      this.activeZone.terrain,
      this.companionCtrl,
    );
  }

  private startGrandFinale(): void {
    this.companionGames.stop();
    this.quests.completeFinale();
    this.atmosphere.setAct(3);
    this.atmosphere.setFinaleAuroraBoost(true);
    this.audio.setMusicDucked(true);
    this.particles.emitSparkles(new THREE.Vector3(0, 6, -6), 0xffe47a, 45);
    this.particles.emitSparkles(new THREE.Vector3(0, 11, -6), 0xff8c5a, 35);
    this.activeZone?.refreshState();

    this.ui.setHudHidden(true);
    this.resetPlayerRenderSnapshot(false);
    this.finale.start(() => {
      this.resetPlayerRenderSnapshot(false);
      this.ui.setHudHidden(false);
      this.audio.setMusicDucked(false);
      this.ui.showFinaleSummary(this.quests.getState());
    });
  }

  private async enterInterior(
    id: InteriorId,
    returnZone: ZoneId,
    returnPos: [number, number],
  ): Promise<void> {
    const title =
      id === 'opa_cottage'
        ? 'Opa Wastl’s Tree-Stump Cottage'
        : id === 'klara_bakery'
          ? 'Klara’s Lebkuchen Bakery'
          : id === 'graen_sennerei'
            ? 'Sennerin Frieda’s Tyrolean Sennerei'
            : 'Meister Kaspar’s Toymaker Workshop';
    const sub =
      id === 'opa_cottage'
        ? 'Warm hearth, Wardrobe Mirror & Wanderpass Wall'
        : id === 'klara_bakery'
          ? 'Fresh gingerbread ovens & steaming Kinderpunsch'
          : id === 'graen_sennerei'
            ? 'Aging Bergkäse wheels & warm Wolpertinger hayloft'
            : 'Handcrafted Christmas toys & golden Brass Alpenhorns';

    await this.ui.playTransition(title, sub, () => {
      this.companionGames.stop();
      if (this.activeZone) {
        this.scene.remove(this.activeZone.root);
        this.activeZone.dispose();
        this.activeZone = null;
      }
      this.activeInterior = { id, returnZone, returnPos };
      this.valleyEvents.clear();
      this.snowballs.clearTargetsAndProjectiles();
      this.snowTrails.clear(24);
      const ctx = {
        registry: this.registry,
        quests: this.quests,
        bus: this.bus,
        particles: this.particles,
        snowTrails: this.snowTrails,
        snowballs: this.snowballs,
      };
      this.activeZone = buildInteriorScene(id, returnZone, ctx);
      this.occlusionFade.attachToZone(this.activeZone.root);
      this.scene.add(this.activeZone.root);
      this.player.resetTo(0, 2.8, this.activeZone.terrain, Math.PI);
      this.companionCtrl.syncRig(this.quests.companions, this.quests.getState().equippedScarf);
      this.companionCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
      this.dwarfCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
      this.cameraRig.snapBehind(this.player.position, this.player.yaw);
      this.resetPlayerRenderSnapshot(true);
    });
  }

  private resetPlayerRenderSnapshot(resetAccumulator = true): void {
    this.prevPlayerPos.copy(this.player.position);
    this.renderPlayerPos.copy(this.player.position);
    this.prevPlayerYaw = this.player.yaw;
    if (resetAccumulator) {
      this.accumulator = 0;
    }
    this.playerRig.root.position.copy(this.player.position);
    this.playerRig.root.rotation.y = this.player.yaw;
    this.cameraRig.syncRenderSnapshot();
    this.companionCtrl.syncRenderSnapshot();
    this.dwarfCtrl.syncRenderSnapshot();
  }

  private async exitInterior(): Promise<void> {
    if (!this.activeInterior) return;
    const { returnZone, returnPos } = this.activeInterior;
    const meta = ZONES[returnZone];
    this.activeInterior = null;
    await this.ui.playTransition(meta.name, 'Stepping back into the crisp snow…', () => {
      this.loadZone(returnZone, false, returnPos);
    });
  }

  private syncPlayerFromQuests(): void {
    const s = this.quests.getState();
    this.player.lanternUnlocked = s.unlockedItems.lantern;
    this.player.sledUnlocked = s.unlockedItems.sled;
    this.player.climbingAxeUnlocked = s.unlockedItems.climbingAxe;
    this.player.companionPerk = getActivePassivePerk(this.quests.companions.getActive());
    if (s.unlockedItems.lantern && !this.player.lanternLit) {
      this.player.lanternLit = true;
    }
    this.player.setMaxStamina(this.quests.getMaxStaminaPips());
    this.playerRig.setLanternVisible(this.player.lanternUnlocked, this.player.lanternLit);
    this.playerRig.setClimbingAxeVisible(s.unlockedItems.climbingAxe);
    this.playerRig.setCosmetics(s.equippedHat, s.equippedScarf);
    this.companionCtrl.syncRig(this.quests.companions, s.equippedScarf);
    this.dwarfCtrl.setActive(s.dwarfCompanionUnlocked && s.dwarfCompanionActive);
    this.ui.setDwarfCompanionStatus(s.dwarfCompanionUnlocked, s.dwarfCompanionActive);
    this.ui.updateCompanionHudButton(this.quests.companions.getActive());
    this.ui.setAlpenhornUnlocked(s.unlockedItems.alpenhorn);
  }

  private applySettings(settings: GameSettings): void {
    const dprMax = settings.quality === 'low' ? 1.25 : settings.quality === 'medium' ? 1.6 : 2.0;
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    this.renderer.setPixelRatio(dpr);
    this.composer.setPixelRatio(dpr);
    this.bloomEnabled = settings.quality !== 'low';
    this.bloomPass.strength = settings.quality === 'high' ? 0.32 : 0.24;
    this.atmosphere.setShadowQuality(settings.quality);
    this.audio.applySettings(settings);
    this.ui.applySettings(settings);
  }

  private handleResize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
    this.cameraRig.resize(w, h);
  }

  private async travelToZone(zoneId: ZoneId): Promise<void> {
    const meta = ZONES[zoneId];
    await this.ui.playTransition(meta.name, meta.subtitle, () => {
      this.loadZone(zoneId, false);
    });
  }

  private loadZone(zoneId: ZoneId, immediateAct: boolean, customSpawn?: [number, number]): void {
    this.companionGames.stop();
    if (this.activeZone) {
      this.scene.remove(this.activeZone.root);
      this.activeZone.dispose();
      this.activeZone = null;
    }
    this.bellMiniGameActive = false;
    this.audio.setMusicDucked(false);
    this.snowballs.clearTargetsAndProjectiles();
    this.ui.setBellPanelVisible(false);
    this.ui.setMiniGameBanner(null);

    const meta = ZONES[zoneId];
    this.snowTrails.clear(meta.size);

    const ctx = {
      registry: this.registry,
      quests: this.quests,
      bus: this.bus,
      particles: this.particles,
      snowTrails: this.snowTrails,
      snowballs: this.snowballs,
    };

    switch (zoneId) {
      case 'haldensee':
        this.activeZone = buildHaldenseeZone(ctx);
        break;
      case 'tannheim':
        this.activeZone = buildTannheimZone(ctx);
        break;
      case 'vilsalpsee':
        this.activeZone = buildVilsalpseeZone(ctx);
        break;
      case 'neunerkoepfle':
        this.activeZone = buildNeunerkoepfleZone(ctx);
        break;
      case 'graen_alm':
        this.activeZone = buildGraenAlmZone(ctx);
        break;
      case 'schattwald':
        this.activeZone = buildSchattwaldZone(ctx);
        break;
      case 'fuessener_joechle':
        this.activeZone = buildFuessenerJoechleZone(ctx);
        break;
      case 'gimpelhaus':
        this.activeZone = buildGimpelhausZone(ctx);
        break;
      case 'rote_flueh':
        this.quests.unlockRoteFlueh();
        this.activeZone = buildRoteFluehZone(ctx);
        break;
      case 'zwergenwald':
      default:
        this.activeZone = buildZwergenwaldZone(ctx);
        break;
    }

    this.occlusionFade.attachToZone(this.activeZone.root);
    this.scene.add(this.activeZone.root);
    const spawn = customSpawn ?? meta.spawn;
    this.player.resetTo(spawn[0], spawn[1], this.activeZone.terrain, Math.PI);
    this.wasGrounded = true;
    this.companionCtrl.syncRig(this.quests.companions, this.quests.getState().equippedScarf);
    this.companionCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
    this.dwarfCtrl.snapNearPlayer(this.player, this.activeZone.terrain);
    this.cameraRig.snapBehind(this.player.position, this.player.yaw);
    this.resetPlayerRenderSnapshot(true);

    this.quests.setCurrentZone(zoneId);
    this.quests.wishes.ensureActiveWish();
    this.valleyEvents.onZoneLoaded(zoneId, this.activeZone.terrain);
    this.sledAirTime = 0;
    this.atmosphere.setAct(this.quests.getCurrentAct(), immediateAct);
    this.audio.setZoneAndProgress(zoneId, this.quests.getState().litBeacons.length);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.step(dt);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private step(frameDt: number): void {
    const fixedDt = 1 / 60;
    this.accumulator += frameDt;
    this.elapsed += frameDt;

    const settings = this.settingsManager.get();

    while (this.accumulator >= fixedDt) {
      this.accumulator -= fixedDt;
      const input = this.input.sample();

      if (this.photoModeActive) {
        this.photoYaw -= input.moveX * 1.9 * fixedDt;
        this.photoPitch = THREE.MathUtils.clamp(this.photoPitch - input.moveZ * 1.1 * fixedDt, 0.08, 1.15);
        if (input.pausePressed) {
          this.togglePhotoMode();
        }
        const focus = this.player.position.clone().add(new THREE.Vector3(0, 1.1, 0));
        const camPos = new THREE.Vector3(
          focus.x + Math.sin(this.photoYaw) * Math.cos(this.photoPitch) * this.photoDist,
          focus.y + Math.sin(this.photoPitch) * this.photoDist,
          focus.z + Math.cos(this.photoYaw) * Math.cos(this.photoPitch) * this.photoDist,
        );
        this.cameraRig.setCustomPose(camPos, focus, 46);
        this.resetPlayerRenderSnapshot(false);
        continue;
      }

      if (this.finale.active) {
        this.finale.update(fixedDt, this.cameraRig, this.particles, this.bus);
        this.activeZone?.update(fixedDt, this.elapsed, this.player, input);
        this.resetPlayerRenderSnapshot(false);
        continue;
      }

      if (this.ui.isResetConfirmOpen()) {
        this.ui.handleConfirmModalInput(input);
      } else {
        if (input.pausePressed) {
          this.ui.togglePause();
        }
        if (this.ui.isModalOpen && input.interactPressed) {
          this.ui.advanceDialogueByKey();
        }
      }

      if (this.activeZone) {
        this.prevPlayerPos.copy(this.player.position);
        this.prevPlayerYaw = this.player.yaw;
        this.cameraRig.snapshotPrevPose();
        this.companionCtrl.snapshotPrevPose();
        this.dwarfCtrl.snapshotPrevPose();

        const aimingFreeze = !this.ui.isModalOpen && !this.bellMiniGameActive && input.aimHeld;
        const wasLitBefore = this.player.lanternLit;
        const fb = this.player.update(
          fixedDt,
          input,
          this.cameraRig.yaw,
          this.activeZone.terrain,
          this.activeZone.collisions,
          this.ui.isModalOpen || aimingFreeze,
        );

        if (this.player.mode === 'SLEDDING' && !this.player.grounded && !this.ui.isModalOpen) {
          this.sledAirTime += fixedDt;
        } else if (this.player.mode !== 'SLEDDING') {
          this.sledAirTime = 0;
        }

        if (fb.jumped) {
          this.playerRig.triggerSquash(1.24);
        } else if (!this.wasGrounded && this.player.grounded) {
          this.playerRig.triggerSquash(0.78);
          this.audio.playSfx('snowStep', 0.78);
          if (this.player.mode === 'SLEDDING' && this.sledAirTime >= 0.55) {
            this.particles.emitSparkles(
              this.player.position.clone().add(new THREE.Vector3(0, 0.7, 0)),
              0xffe484,
              18,
            );
            this.audio.playSfx('collect', 1.15);
            this.quests.earnSnowflakes(6, 'Sled Big Air!');
            this.quests.wishes.onTrigger('sled_jump');
          }
          this.sledAirTime = 0;
        }
        this.wasGrounded = this.player.grounded;

        if (!this.ui.isModalOpen) {
          this.quests.addPlaytime(fixedDt);
          this.autosaveAccum += fixedDt;
          if (this.autosaveAccum >= 10) {
            this.autosaveAccum = 0;
            this.quests.flushSave();
          }
          if (fb.stepped) {
            this.audio.playSfx(
              fb.surface === 'ice' ? 'iceStep' : 'snowStep',
              0.92 + Math.random() * 0.16,
            );
          }
          if (fb.jumped) this.audio.playSfx('jump');
          if (fb.sledStarted) this.audio.playSfx('sledWhoosh');
          if (fb.axeClinked) {
            this.audio.playSfx('icePickClink', 0.92 + Math.random() * 0.16);
            this.particles.emitSparkles(
              this.player.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
              0xbdf4ff,
              6,
            );
          }
          if (fb.iceSlipped) {
            this.audio.playSfx('iceStep', 1.3);
            this.ui.showToast(
              '🧊 Too slippery! Collect 3 Brass Pitons for Bergführer Alois to earn the ⛏️ Climbing Axe!',
              3400,
            );
          }
          if (fb.lanternToggled) {
            this.audio.playSfx('lanternIgnite');
            // Pulsing [R] while lantern was already lit keeps it lit and releases the Guiding Firefly!
            if (wasLitBefore && !this.activeInterior) {
              this.player.lanternLit = true;
              this.launchGuidingFirefly();
            }
            this.playerRig.setLanternVisible(this.player.lanternUnlocked, this.player.lanternLit);
          }
          if (
            input.alpenhornPressed &&
            !this.bellMiniGameActive &&
            this.quests.getState().unlockedItems.alpenhorn
          ) {
            if (
              this.alpenhorn.blow(
                this.player.position,
                this.bus,
                this.particles,
                settings.reducedMotion,
              )
            ) {
              this.playerRig.triggerSquash(1.22);
              this.activeZone.onAlpenhornBlow?.(this.player.position);
              this.activeZone.baddie?.onAlpenhornDance(
                this.player.position,
                this.bus,
                this.particles,
              );
              this.quests.companions.onAlpenhornHeard();
              if (this.activeZone.id === 'fuessener_joechle') {
                this.quests.wishes.onTrigger('horn_ice_cave');
              } else if (this.activeZone.id === 'gimpelhaus') {
                this.quests.wishes.onTrigger('horn_gimpelhaus');
              }
            }
          }
          if (fb.trailStamp && (fb.surface === 'snow' || fb.surface === 'path')) {
            this.snowTrails.stamp(
              this.player.position.x,
              this.player.position.z,
              this.player.yaw,
              this.player.mode === 'SLEDDING',
            );
          }

          // Golden sparkle trail behind Seppi while carrying a Special Delivery parcel!
          if (!this.activeInterior && this.quests.wishes.isCarryingParcel() && fb.speed > 0.6) {
            this.parcelSparkleTimer -= fixedDt;
            if (this.parcelSparkleTimer <= 0) {
              this.parcelSparkleTimer = 0.26;
              this.particles.emitSparkles(
                this.player.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
                0xffe484,
                3,
              );
            }
          }

          // Rooster-tail snow spray & festive sleigh bells while carving on the wooden sled!
          if (this.player.mode === 'SLEDDING' && this.player.grounded && fb.speed > 4.2) {
            this.sledSprayTimer -= fixedDt;
            if (this.sledSprayTimer <= 0) {
              this.sledSprayTimer = 0.09;
              this.particles.emitSnowSpray(this.player.position, this.player.yaw);
            }
            this.sledBellTimer -= fixedDt;
            if (this.sledBellTimer <= 0) {
              this.sledBellTimer = Math.max(0.24, 0.55 - fb.speed * 0.025);
              this.audio.playSfx('sledBells', 0.92 + Math.random() * 0.16);
            }
          }

          // Cozy crackling fireplace/brazier sound near hearths or indoors!
          if (this.activeZone.firePositions && this.activeZone.firePositions.length > 0) {
            this.hearthCrackleTimer -= fixedDt;
            if (this.hearthCrackleTimer <= 0) {
              const nearFire = this.activeZone.firePositions.some(
                (fp) => fp.distanceTo(this.player.position) < 8.5,
              );
              if (nearFire) {
                this.audio.playSfx('hearthCrackle');
              }
              this.hearthCrackleTimer = 0.25 + Math.random() * 0.45;
            }
          }

          // Cold-air breath puff outdoors when standing still
          if (!this.activeInterior && fb.speed < 0.35 && !settings.reducedMotion) {
            this.breathTimer -= fixedDt;
            if (this.breathTimer <= 0) {
              this.breathTimer = 2.8 + Math.random() * 1.6;
              this.particles.emitBreathPuff(
                this.player.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
                this.player.yaw,
              );
            }
          }

          this.updateInteractions(fixedDt, input.interactPressed);
          this.activeZone.update(fixedDt, this.elapsed, this.player, input);
        }

        if (!this.activeInterior) {
          this.valleyEvents.update(
            fixedDt,
            this.elapsed,
            this.player.position,
            this.ui.isModalOpen || this.bellMiniGameActive,
          );
        }

        // Update global snowball aiming (with mouse cursor raycast!) across outdoor zones
        this.snowballs.update(
          fixedDt,
          this.player.position,
          this.player.yaw,
          (yaw) => {
            this.player.yaw = yaw;
          },
          input,
          this.activeZone.terrain,
          this.ui.isModalOpen || this.bellMiniGameActive || Boolean(this.activeInterior),
          this.cameraRig.camera,
        );

        this.activeZone.baddie?.update(
          fixedDt,
          this.elapsed,
          this.player,
          this.activeZone.terrain,
          this.bus,
          this.particles,
          this.ui.isModalOpen || this.bellMiniGameActive,
        );

        // Update active Waldfreund companion mini-games & companion follow AI
        if (this.companionGames.isEchoSongActive() && !this.ui.isModalOpen && input.bellKey > 0) {
          this.companionGames.onEchoInput(input.bellKey - 1, this.quests.companions);
        }
        const gameOverride =
          !this.ui.isModalOpen
            ? this.companionGames.update(
                fixedDt,
                this.elapsed,
                this.quests.companions,
                this.player,
                this.activeZone.terrain,
                this.companionCtrl,
              )
            : { overrideTarget: null, overrideAuraColor: null };

        const nearFireNow =
          this.activeZone.firePositions?.some(
            (fp) => fp.distanceTo(this.player.position) < 7.5,
          ) ?? false;
        const gnomePositions = this.activeZone.interactables
          .filter((item) => item.id.startsWith('gnome:'))
          .map((item) => item.position);
        this.companionCtrl.update(
          fixedDt,
          this.elapsed,
          this.quests.companions,
          this.player,
          this.activeZone.terrain,
          this.activeZone.id,
          this.cameraRig.camera,
          this.particles,
          {
            inInterior: Boolean(this.activeInterior),
            inBakery:
              this.activeInterior?.id === 'klara_bakery' ||
              this.activeInterior?.id === 'graen_sennerei',
            nearFire: nearFireNow,
            gnomePositions,
            reducedMotion: settings.reducedMotion,
            paused: this.ui.isModalOpen || this.bellMiniGameActive,
            playerScarf: this.quests.getState().equippedScarf,
            overrideTarget: gameOverride.overrideTarget,
            overrideAuraColor: gameOverride.overrideAuraColor,
          },
        );

        this.dwarfCtrl.update(
          fixedDt,
          this.elapsed,
          this.player,
          this.activeZone.terrain,
          this.snowballs,
          this.particles,
          this.bus,
          {
            baddie: this.activeZone.baddie,
            inInterior: Boolean(this.activeInterior),
            paused: this.ui.isModalOpen || this.bellMiniGameActive,
            reducedMotion: settings.reducedMotion,
          },
        );

        // Snap previous pose on large teleports (e.g. Rote Flüh checkpoint scarf-glide rescue) so Seppi never streaks
        const didTeleport = this.prevPlayerPos.distanceToSquared(this.player.position) > 9.0;
        if (didTeleport) {
          this.prevPlayerPos.copy(this.player.position);
          this.prevPlayerYaw = this.player.yaw;
        }

        // Smooth terrain-slope sled tilt + rig animation (position & yaw interpolated below for high-Hz displays)
        if (this.player.mode === 'SLEDDING' && this.player.grounded) {
          this.activeZone.terrain.getNormal(
            this.player.position.x,
            this.player.position.z,
            this.tmpNormal,
          );
          const fwdPitch =
            -(Math.sin(this.player.yaw) * this.tmpNormal.x + Math.cos(this.player.yaw) * this.tmpNormal.z);
          const sideRoll =
            Math.cos(this.player.yaw) * this.tmpNormal.x - Math.sin(this.player.yaw) * this.tmpNormal.z;
          this.playerRig.root.rotation.x +=
            (fwdPitch * 0.8 - this.playerRig.root.rotation.x) * Math.min(1, fixedDt * 8);
          this.playerRig.root.rotation.z +=
            (sideRoll * 0.7 - this.playerRig.root.rotation.z) * Math.min(1, fixedDt * 8);
        } else {
          this.playerRig.root.rotation.x *= Math.exp(-10 * fixedDt);
          this.playerRig.root.rotation.z *= Math.exp(-10 * fixedDt);
        }
        this.playerRig.animate(fixedDt, fb.speed, this.player.mode, this.elapsed);

        const sledSpd = this.player.mode === 'SLEDDING' ? fb.speed : 0;
        this.cameraRig.update(
          fixedDt,
          this.player.position,
          this.ui.isModalOpen ? 0 : input.cameraYawDelta,
          this.activeZone.vistaZones,
          settings.reducedMotion,
          sledSpd,
          {
            mode: settings.cameraMode ?? 'follow',
            playerYaw: this.player.yaw,
            moveSpeed: fb.speed,
            isAiming: this.snowballs.isAiming,
            pitchDelta: this.ui.isModalOpen ? 0 : (input.cameraPitchDelta ?? 0),
            recenterPressed: !this.ui.isModalOpen && Boolean(input.cameraRecenterPressed),
            getTerrainHeight: (x, z) => this.activeZone!.terrain.getHeight(x, z),
          },
        );
        if (didTeleport) {
          this.cameraRig.syncRenderSnapshot();
        }
      }
    }

    // Smooth visual player, camera, companion & dwarf poses together using the same fixed-step fraction
    const renderAlpha = THREE.MathUtils.clamp(this.accumulator / fixedDt, 0, 1);
    this.renderPlayerPos.lerpVectors(this.prevPlayerPos, this.player.position, renderAlpha);
    this.playerRig.root.position.copy(this.renderPlayerPos);
    this.playerRig.root.rotation.y = lerpAngle(this.prevPlayerYaw, this.player.yaw, renderAlpha);
    this.cameraRig.applyRenderBlend(renderAlpha);
    this.companionCtrl.applyRenderBlend(renderAlpha);
    this.dwarfCtrl.applyRenderBlend(renderAlpha);

    this.atmosphere.update(frameDt, this.player.position, this.elapsed);
    this.firefly.update(frameDt, this.elapsed);
    this.alpenhorn.update(frameDt);
    this.particles.update(
      frameDt,
      this.player.position,
      this.elapsed,
      settings.reducedMotion || Boolean(this.activeInterior),
    );

    if (this.activeZone && !this.photoModeActive && !this.finale.active) {
      const interiorTitle =
        this.activeInterior?.id === 'opa_cottage'
          ? 'Opa Wastl’s Tree-Stump Cottage'
          : this.activeInterior?.id === 'klara_bakery'
            ? 'Klara’s Lebkuchen Bakery'
            : this.activeInterior?.id === 'graen_sennerei'
              ? 'Frieda’s Tyrolean Sennerei'
              : this.activeInterior?.id === 'schattwald_workshop'
                ? 'Kaspar’s Toymaker Workshop'
                : undefined;

      this.ui.updateHUD(
        this.activeZone.id,
        this.activeInterior ? 'Cozy Indoor Hearth' : this.atmosphere.getActName(),
        this.quests.getState(),
        this.player.stamina,
        this.player.maxStamina,
        interiorTitle,
      );
      this.ui.updateCompanionHudButton(this.quests.companions.getActive());
      this.ui.setAimIndicator(this.snowballs.isAiming, this.snowballs.isLockedOn);
      const baddieState = this.activeZone.baddie?.getHudState() ?? null;
      this.ui.setBaddieStatus(baddieState);

      const compassPts = this.activeZone.getCompassPoints?.() ?? [];
      this.ui.updateCompass(
        this.player.position,
        this.cameraRig.yaw,
        compassPts,
        Boolean(baddieState?.active) || Boolean(this.activeInterior),
      );
      this.ui.updateGoalPill(
        this.quests.wishes.getGoalView(),
        Boolean(baddieState?.active) ||
          Boolean(this.activeInterior) ||
          this.bellMiniGameActive ||
          Boolean(this.companionGames.activeGame),
      );
    }

    this.occlusionFade.setEnabled(!this.photoModeActive && !this.finale.active);
    this.occlusionFade.update(this.cameraRig.camera.position, this.renderPlayerPos);

    if (this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraRig.camera);
    }
  }

  private updateInteractions(dt: number, interactPressed: boolean): void {
    if (!this.activeZone) return;
    if (this.bellMiniGameActive) {
      this.currentInteractable = null;
      this.ui.setInteractPrompt(null);
      return;
    }
    let best: Interactable | null = null;
    let bestScore = -Infinity;

    const allInteractables = this.activeInterior
      ? this.activeZone.interactables
      : [...this.activeZone.interactables, ...this.valleyEvents.getInteractables()];

    for (const item of allInteractables) {
      if (!item.enabled) continue;
      const dist = this.player.position.distanceTo(item.position);
      if (dist <= item.radius) {
        if (this.player.lanternUnlocked && this.player.lanternLit && item.onLanternProximity) {
          item.onLanternProximity(dt);
        }
        const score = (item.priority ?? 0) * 10 - dist;
        if (score > bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }

    this.currentInteractable = best;
    this.ui.setInteractPrompt(best ? best.label : null);

    if (best && interactPressed) {
      this.audio.unlock();
      best.onInteract();
    }
  }

  getDebugStats(): {
    zone: ZoneId | null;
    geometries: number;
    textures: number;
    drawCalls: number;
    beacons: number;
    gnomes: number;
  } {
    return {
      zone: this.activeZone?.id ?? null,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      drawCalls: this.renderer.info.render.calls,
      beacons: this.quests.getState().litBeacons.length,
      gnomes: this.quests.getState().foundGnomes.length,
    };
  }
}
