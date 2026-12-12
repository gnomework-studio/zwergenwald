import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { ParticleSystem } from '../rendering/SnowTrailSystem';
import type { HeightmapTerrain } from '../world/HeightmapTerrain';
import type { PlayerController } from './PlayerController';
import type { CompanionController } from './CompanionController';
import type { CompanionManager } from './CompanionManager';
import { FetchLogic } from './minigames/FetchLogic';
import { BerryHuntLogic } from './minigames/BerryHuntLogic';
import { ECHO_SONG_ROUNDS, EchoSongLogic } from './minigames/EchoSongLogic';
import { HideAndSeekLogic, type HidingSpot } from './minigames/HideAndSeekLogic';
import { createGlowHalo } from '../assets/builders/CozyDetails';

export type CompanionMiniGameId = 'fetch' | 'berry_hunt' | 'echo_song' | 'hide_and_seek';

export interface CompanionMiniGameOverride {
  overrideTarget: {
    x: number;
    z: number;
    speedMult?: number;
    teleport?: boolean;
    crouched?: boolean;
  } | null;
  overrideAuraColor: number | null;
}

const ECHO_NOTE_LABELS = ['1 • 🎵 E', '2 • 🎵 F♯', '3 • 🎵 G♯', '4 • 🎵 B'] as const;

const HIDE_SPOT_LABELS = [
  'by the snowy spruces',
  'behind the frosty rock',
  'near the pine clearing',
  'by the snowdrift ridge',
  'near the lantern trail',
];

/**
 * Coordinates the 3D world props, companion target overrides, audio cues,
 * and UI banners for all 4 cozy Waldfreund companion mini-games:
 * 1. Fetch, 2. Berry Hunt, 3. Echo Song, 4. Hide and Seek with Liesl.
 */
export class CompanionMiniGameRunner {
  public readonly group = new THREE.Group();
  public activeGame: CompanionMiniGameId | null = null;

  private readonly bus: EventBus;
  private readonly particles: ParticleSystem;

  private readonly fetchLogic = new FetchLogic(3);
  private readonly berryLogic = new BerryHuntLogic();
  private readonly echoLogic = new EchoSongLogic();
  private readonly hideLogic = new HideAndSeekLogic();

  // Fetch visuals
  private fetchBallMesh: THREE.Mesh;

  // Berry Hunt visuals
  private berryMeshes: Array<{ id: number; group: THREE.Group; halo: THREE.Sprite }> = [];

  // Echo Song demo playback timer state
  private echoDemoIdx = -1;
  private echoDemoTimer = 0;
  private echoDemoUnlockDelay = 0;
  private echoHintText: string | null = null;

  // Hide and Seek giggle timer + one-shot teleport flag per round
  private hideGiggleTimer = 0;
  private hideTeleportedRound = -1;
  private lastBannerText: string | null = null;

  private emitBanner(text: string | null): void {
    if (text === this.lastBannerText) return;
    this.lastBannerText = text;
    this.bus.emit('minigameBanner', { text });
  }

  constructor(bus: EventBus, particles: ParticleSystem) {
    this.bus = bus;
    this.particles = particles;

    this.fetchBallMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffe484,
        emissiveIntensity: 0.45,
        roughness: 0.5,
        flatShading: true,
      }),
    );
    this.fetchBallMesh.visible = false;
    this.fetchBallMesh.castShadow = true;
    this.group.add(this.fetchBallMesh);
  }

  isEchoSongActive(): boolean {
    return this.activeGame === 'echo_song' && this.echoLogic.active;
  }

  start(
    gameId: CompanionMiniGameId,
    manager: CompanionManager,
    player: PlayerController,
    terrain: HeightmapTerrain,
    companionCtrl: CompanionController,
  ): boolean {
    const active = manager.getActive();
    if (!active || active.stage === 'egg') {
      this.bus.emit('toast', {
        message: 'Wait for your speckled egg to hatch before playing games together!',
        duration: 3400,
      });
      return false;
    }

    this.stop();
    manager.wakeUp();
    this.activeGame = gameId;

    if (gameId === 'fetch') {
      this.fetchLogic.start();
      this.fetchBallMesh.visible = false;
      this.emitBanner(`❄️ Fetch (0/3) — Throw a snowball for ${active.name}!`);
      this.bus.emit('toast', {
        message: `❄️ Hold ❄️ Aim (or F / RMB) and toss a snowball — ${active.name} will fetch it!`,
        duration: 4000,
      });
      return true;
    }

    if (gameId === 'berry_hunt') {
      const spots = this.generateRingPoints(player.position.x, player.position.z, 5, 11, 22, terrain);
      this.berryLogic.start(spots);
      this.spawnBerryMeshes(terrain);
      this.emitBanner(`🫐 Berry Hunt (0/5) — Watch ${active.name}’s glow get warmer!`);
      this.bus.emit('toast', {
        message: `🫐 ${active.name} is sniffing for 5 hidden berries—its glow turns gold when you’re close!`,
        duration: 4200,
      });
      return true;
    }

    if (gameId === 'echo_song') {
      this.echoLogic.start();
      this.echoHintText = null;
      this.startEchoDemo(active.name);
      return true;
    }

    if (gameId === 'hide_and_seek') {
      const pts = this.generateRingPoints(player.position.x, player.position.z, 3, 13, 24, terrain);
      const spots: HidingSpot[] = pts.map((p, idx) => ({
        x: p.x,
        z: p.z,
        label: HIDE_SPOT_LABELS[idx % HIDE_SPOT_LABELS.length],
      }));
      this.hideLogic.start(spots);
      this.hideGiggleTimer = 0.8;
      this.hideTeleportedRound = -1;
      companionCtrl.triggerCareVisual('sparkle', this.particles);
      this.emitBanner(`🙈 Hide & Seek (0/3) — Liesl: "Follow ${active.name}’s giggles!"`);
      this.bus.emit('toast', {
        message: `🙈 Liesl: "Heehee! ${active.name} hid in the snow—follow the giggles & sparkles!"`,
        duration: 4200,
      });
      return true;
    }

    return false;
  }

  stop(): void {
    const wasEcho = this.activeGame === 'echo_song';
    this.activeGame = null;
    this.fetchLogic.stop();
    this.berryLogic.stop();
    this.echoLogic.stop();
    this.hideLogic.stop();
    this.fetchBallMesh.visible = false;
    this.echoDemoIdx = -1;
    this.echoDemoUnlockDelay = 0;
    this.echoHintText = null;
    this.hideTeleportedRound = -1;
    this.clearBerryMeshes();
    this.lastBannerText = null;
    this.bus.emit('minigameBanner', { text: null });
    if (wasEcho) {
      this.bus.emit('bellUi', {
        open: false,
        phase: 'listening',
        round: 1,
        totalRounds: ECHO_SONG_ROUNDS.length,
        progress: 0,
        totalNotes: 3,
        mode: 'echo',
      });
    }
  }

  onSnowballLanded(pos: THREE.Vector3, manager: CompanionManager): void {
    if (this.activeGame !== 'fetch' || !this.fetchLogic.active) return;
    if (this.fetchLogic.onSnowballLanded(pos.x, pos.z)) {
      this.fetchBallMesh.position.set(pos.x, pos.y + 0.24, pos.z);
      this.fetchBallMesh.visible = true;
      const name = manager.getActive()?.name ?? 'Your friend';
      this.bus.emit('sfx', { name: 'companionChirp', note: 2 });
      this.emitBanner(
        `❄️ Fetch (${this.fetchLogic.catches}/${this.fetchLogic.totalCatches}) — ${name} is dashing after it!`,
      );
    }
  }

  onEchoInput(noteIndex: number, manager: CompanionManager): void {
    if (this.activeGame !== 'echo_song' || !this.echoLogic.active) return;
    if (this.echoDemoIdx >= 0 || this.echoDemoUnlockDelay > 0) return;

    const name = manager.getActive()?.name ?? 'Waldfreund';
    this.bus.emit('sfx', { name: 'companionChirp', note: noteIndex });

    const res = this.echoLogic.submit(noteIndex);
    if (res.status === 'retry') {
      const seq = this.echoLogic.getCurrentSequence();
      this.echoHintText = `Gentle hint: ${seq.map((n) => n + 1).join(' → ')}`;
      this.bus.emit('sfx', { name: 'companionGiggle', pitch: 1.0 });
      this.bus.emit('toast', {
        message: `🎵 ${name} giggles happily—listen one more time!`,
        duration: 2400,
      });
      this.startEchoDemo(name);
      return;
    }

    if (res.status === 'continue') {
      this.emitEchoUi(name, 'input', null);
      return;
    }

    if (res.status === 'round_complete') {
      this.echoHintText = null;
      this.bus.emit('sfx', { name: 'collect' });
      this.bus.emit('companionCareVisual', { kind: 'hearts' });
      this.startEchoDemo(name);
      return;
    }

    if (res.status === 'all_complete') {
      this.stop();
      manager.completeMiniGame('echo_song', 'stamp_wf_echo', 'Alpine Echo Song Stamp');
      this.bus.emit('sfx', { name: 'beaconFanfare' });
      this.bus.emit('toast', {
        message: `🎵 Bravo! ${name} loved singing Echo Song with you! (+28 Growth)`,
        duration: 4600,
      });
    }
  }

  onEchoControl(cmd: 'replay' | 'close', manager: CompanionManager): void {
    if (this.activeGame !== 'echo_song') return;
    if (cmd === 'close') {
      this.stop();
      return;
    }
    if (this.echoDemoIdx < 0 && this.echoDemoUnlockDelay <= 0) {
      const name = manager.getActive()?.name ?? 'Waldfreund';
      this.startEchoDemo(name);
    }
  }

  update(
    dt: number,
    time: number,
    manager: CompanionManager,
    player: PlayerController,
    terrain: HeightmapTerrain,
    companionCtrl: CompanionController,
  ): CompanionMiniGameOverride {
    const none: CompanionMiniGameOverride = { overrideTarget: null, overrideAuraColor: null };
    if (!this.activeGame) return none;

    const active = manager.getActive();
    if (!active || active.stage === 'egg') {
      this.stop();
      return none;
    }

    // 1. FETCH
    if (this.activeGame === 'fetch') {
      if (this.fetchLogic.phase === 'chasing') {
        const dist = Math.hypot(
          companionCtrl.position.x - this.fetchLogic.ballX,
          companionCtrl.position.z - this.fetchLogic.ballZ,
        );
        if (dist <= 1.25) {
          this.fetchLogic.onCompanionReachedBall();
          this.bus.emit('sfx', { name: 'companionChirp', note: 3 });
          this.particles.emitSparkles(this.fetchBallMesh.position.clone(), 0xffe484, 10);
          this.emitBanner(
            `❄️ Fetch (${this.fetchLogic.catches}/${this.fetchLogic.totalCatches}) — ${active.name} got it! Bringing it back!`,
          );
        }
        return {
          overrideTarget: {
            x: this.fetchLogic.ballX,
            z: this.fetchLogic.ballZ,
            speedMult: 1.55,
          },
          overrideAuraColor: 0xffe484,
        };
      }

      if (this.fetchLogic.phase === 'returning') {
        // Carry the snowy ball right in front of the companion's snout!
        this.fetchBallMesh.visible = true;
        this.fetchBallMesh.position.set(
          companionCtrl.position.x + Math.sin(companionCtrl.yaw) * 0.65,
          companionCtrl.position.y + 0.55,
          companionCtrl.position.z + Math.cos(companionCtrl.yaw) * 0.65,
        );

        const distPlayer = Math.hypot(
          companionCtrl.position.x - player.position.x,
          companionCtrl.position.z - player.position.z,
        );
        if (distPlayer <= 2.3) {
          const res = this.fetchLogic.onCompanionReturnedToPlayer();
          this.fetchBallMesh.visible = false;
          companionCtrl.triggerCareVisual('hearts', this.particles);
          this.bus.emit('sfx', { name: 'collect' });
          if (res?.status === 'complete') {
            this.stop();
            manager.completeMiniGame('fetch', 'stamp_wf_fetch', 'Snowball Fetch Paw Stamp');
            this.bus.emit('toast', {
              message: `❄️ Good catch, ${active.name}! 3/3 snowballs fetched! (+28 Growth)`,
              duration: 4600,
            });
          } else if (res) {
            this.emitBanner(`❄️ Fetch (${res.catches}/${res.total}) — Toss another snowball!`);
          }
          return none;
        }
        return {
          overrideTarget: {
            x: player.position.x,
            z: player.position.z,
            speedMult: 1.45,
          },
          overrideAuraColor: 0xffe484,
        };
      }
      return none;
    }

    // 2. BERRY HUNT
    if (this.activeGame === 'berry_hunt') {
      const signal = this.berryLogic.getWarmthSignal(player.position.x, player.position.z);

      // Animate hidden berry bushes (subtle until close, then sparkling!)
      for (const bm of this.berryMeshes) {
        const spot = this.berryLogic.spots.find((s) => s.id === bm.id);
        if (!spot || spot.found) {
          bm.group.visible = false;
          continue;
        }
        bm.group.visible = true;
        const d = Math.hypot(spot.x - player.position.x, spot.z - player.position.z);
        const reveal = d < 9.5;
        bm.halo.visible = reveal;
        bm.group.rotation.y = time * 1.4;
        const pulse = reveal ? 1.1 + Math.sin(time * 6) * 0.16 : 0.72;
        bm.group.scale.setScalar(pulse);
      }

      const collected = this.berryLogic.collectNearby(player.position.x, player.position.z, 2.7);
      if (collected.collectedIds.length > 0) {
        this.bus.emit('sfx', { name: 'companionMunch' });
        companionCtrl.triggerCareVisual('hearts', this.particles);
        this.particles.emitSparkles(
          player.position.clone().add(new THREE.Vector3(0, 0.8, 0)),
          0xffb84d,
          18,
        );
        if (collected.complete) {
          this.stop();
          manager.completeMiniGame('berry_hunt', 'stamp_wf_berries', 'Winter Berry Sniffer Stamp');
          this.bus.emit('toast', {
            message: `🫐 All 5 hidden berries found with ${active.name}! (+28 Growth)`,
            duration: 4600,
          });
          return none;
        }
      }

      const warmthLabel =
        signal.level === 'hot'
          ? '🔥 Super Warm — Right Here!'
          : signal.level === 'warm'
            ? '🌤️ Getting Warmer!'
            : '❄️ Cool — Keep Sniffing!';
      this.emitBanner(`🫐 Berries ${this.berryLogic.getFoundCount()}/5 • ${warmthLabel}`);

      const auraColor =
        signal.level === 'hot' ? 0xffe44d : signal.level === 'warm' ? 0xff9f43 : 0x6ecbff;
      return { overrideTarget: null, overrideAuraColor: auraColor };
    }

    // 3. ECHO SONG
    if (this.activeGame === 'echo_song') {
      if (this.echoDemoIdx >= 0) {
        this.echoDemoTimer -= dt;
        if (this.echoDemoTimer <= 0) {
          const seq = this.echoLogic.getCurrentSequence();
          if (this.echoDemoIdx < seq.length) {
            const note = seq[this.echoDemoIdx];
            this.bus.emit('sfx', { name: 'companionChirp', note });
            this.particles.emitSparkles(
              companionCtrl.position.clone().add(new THREE.Vector3(0, 0.9, 0)),
              0xffe484,
              6,
            );
            this.emitEchoUi(active.name, 'listening', note);
            this.echoDemoIdx += 1;
            this.echoDemoTimer = 0.62;
          } else {
            this.echoDemoIdx = -1;
            this.echoDemoUnlockDelay = 0.22;
          }
        }
      } else if (this.echoDemoUnlockDelay > 0) {
        this.echoDemoUnlockDelay -= dt;
        if (this.echoDemoUnlockDelay <= 0) {
          this.emitEchoUi(active.name, 'input', null);
        }
      }
      return { overrideTarget: null, overrideAuraColor: 0xffe27a };
    }

    // 4. HIDE AND SEEK WITH LIESL
    if (this.activeGame === 'hide_and_seek') {
      const spot = this.hideLogic.getCurrentSpot();
      if (!spot) {
        this.stop();
        return none;
      }

      const needTeleport = this.hideTeleportedRound !== this.hideLogic.round;
      if (needTeleport) {
        this.hideTeleportedRound = this.hideLogic.round;
      }

      const cue = this.hideLogic.getProximityCue(player.position.x, player.position.z);
      this.hideGiggleTimer -= dt;
      if (this.hideGiggleTimer <= 0) {
        this.hideGiggleTimer = cue.giggleIntervalSeconds;
        const pitch = cue.level === 'very_close' ? 1.18 : cue.level === 'near' ? 1.04 : 0.92;
        this.bus.emit('sfx', { name: 'companionGiggle', pitch });
        const sy = terrain.getHeight(spot.x, spot.z);
        this.particles.emitSparkles(new THREE.Vector3(spot.x, sy + 1.15, spot.z), 0xffc6df, 9);
      }

      const check = this.hideLogic.checkFound(player.position.x, player.position.z, 3.2);
      if (check.found) {
        companionCtrl.triggerCareVisual('hearts', this.particles);
        this.bus.emit('sfx', { name: 'collect' });
        if (check.complete) {
          this.stop();
          manager.completeMiniGame('hide_and_seek', 'stamp_wf_hide', 'Liesl’s Hide & Seek Stamp');
          this.bus.emit('toast', {
            message: `🙈 Liesl: "Wunderbar! You found ${active.name} all 3 times!" (+28 Growth)`,
            duration: 4600,
          });
          return none;
        }
        this.bus.emit('toast', {
          message: `🙈 Peek-a-boo! Found ${active.name} (${check.round}/${check.totalRounds})! Off to hide again!`,
          duration: 3000,
        });
        this.hideGiggleTimer = 0.9;
      }

      this.emitBanner(`🙈 Hide & Seek (${this.hideLogic.round}/3) • ${cue.lieslHint}`);

      return {
        overrideTarget: {
          x: spot.x,
          z: spot.z,
          teleport: needTeleport,
          crouched: true,
        },
        overrideAuraColor: 0xffb3d9,
      };
    }

    return none;
  }

  private startEchoDemo(companionName: string): void {
    this.echoDemoIdx = 0;
    this.echoDemoTimer = 0.45;
    this.echoDemoUnlockDelay = 0;
    this.emitEchoUi(companionName, 'listening', null);
  }

  private emitEchoUi(
    companionName: string,
    phase: 'listening' | 'input',
    flashBell: number | null,
  ): void {
    const seq = this.echoLogic.getCurrentSequence();
    const r = this.echoLogic.round + 1;
    const totalR = ECHO_SONG_ROUNDS.length;
    this.bus.emit('bellUi', {
      open: true,
      phase,
      round: r,
      totalRounds: totalR,
      progress: this.echoLogic.inputIndex,
      totalNotes: seq.length,
      flashBell,
      hintText: this.echoHintText,
      mode: 'echo',
      statusOverride:
        phase === 'listening'
          ? `🎵 Echo Song ${r}/${totalR} — Listen to ${companionName} chirp…`
          : `🎵 Echo Song ${r}/${totalR} — Chirp the melody back!`,
      buttonLabels: ECHO_NOTE_LABELS,
    });
  }

  private generateRingPoints(
    centerX: number,
    centerZ: number,
    count: number,
    minR: number,
    maxR: number,
    terrain: HeightmapTerrain,
  ): Array<{ x: number; z: number }> {
    const halfBound = terrain.size * 0.36;
    const baseAngle = Math.random() * Math.PI * 2;
    const out: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const dist = minR + Math.random() * (maxR - minR);
      const x = THREE.MathUtils.clamp(centerX + Math.cos(ang) * dist, -halfBound, halfBound);
      const z = THREE.MathUtils.clamp(centerZ + Math.sin(ang) * dist, -halfBound, halfBound);
      out.push({ x, z });
    }
    return out;
  }

  private spawnBerryMeshes(terrain: HeightmapTerrain): void {
    this.clearBerryMeshes();
    const berryMat = new THREE.MeshStandardMaterial({
      color: 0xd9385e,
      emissive: 0x8c193a,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      flatShading: true,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x267554,
      roughness: 0.8,
      flatShading: true,
    });
    const berryGeo = new THREE.SphereGeometry(0.16, 7, 6);
    const leafGeo = new THREE.ConeGeometry(0.28, 0.16, 5);

    for (const spot of this.berryLogic.spots) {
      const g = new THREE.Group();
      const y = terrain.getHeight(spot.x, spot.z);
      g.position.set(spot.x, y + 0.18, spot.z);

      const leaves = new THREE.Mesh(leafGeo, leafMat);
      leaves.position.y = -0.04;
      const b1 = new THREE.Mesh(berryGeo, berryMat);
      b1.position.set(-0.11, 0.12, 0.08);
      const b2 = new THREE.Mesh(berryGeo, berryMat);
      b2.position.set(0.12, 0.11, 0.05);
      const b3 = new THREE.Mesh(berryGeo, berryMat);
      b3.position.set(0, 0.18, -0.09);

      const halo = createGlowHalo(0xffe066, 1.35, 0.72);
      halo.position.y = 0.25;
      halo.visible = false;

      g.add(leaves, b1, b2, b3, halo);
      this.group.add(g);
      this.berryMeshes.push({ id: spot.id, group: g, halo });
    }
  }

  private clearBerryMeshes(): void {
    for (const bm of this.berryMeshes) {
      this.group.remove(bm.group);
      bm.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mm) => mm.dispose());
        }
      });
    }
    this.berryMeshes.length = 0;
  }
}
