import type { GameSettings, ZoneId } from '../types';

export interface ZonePhrase {
  melody: Array<number | null>;
  harmony: Array<number | null>;
  bass: Array<number | null>;
}

// Multi-voice Alpine Christmas themes across all 10 Tannheimer Tal zones.
// Phrase 0 preserves each zone's signature main theme; phrases 1–3 add answering motifs & breathing rests.
export const ZONE_PHRASES: Record<ZoneId, ZonePhrase[]> = {
  zwergenwald: [
    // Main Theme (C major)
    {
      melody: [60, 64, 67, 72, 71, 67, 64, 62],
      harmony: [64, 67, 72, 76, 74, 71, 67, 65],
      bass: [48, 48, 55, 55, 53, 53, 55, 50],
    },
    // Variation B: Gentle spruce echo with breathing rests
    {
      melody: [64, 67, 69, null, 67, 64, 62, null],
      harmony: [67, 72, 72, null, 71, 67, 65, null],
      bass: [48, 48, 53, 53, 55, 55, 50, 55],
    },
    // Variation C: Starlight lift
    {
      melody: [67, 72, 74, 76, null, 74, 72, 71],
      harmony: [72, 76, 77, 79, null, 77, 76, 74],
      bass: [53, 53, 55, 55, 57, 57, 55, 55],
    },
    // Variation D: Warm hearth cadence back to home
    {
      melody: [69, 67, 64, 62, 64, null, 60, null],
      harmony: [72, 71, 67, 65, 67, null, 64, null],
      bass: [53, 53, 55, 55, 48, 48, 48, 55],
    },
  ],
  haldensee: [
    // Main Theme (D major)
    {
      melody: [62, 66, 69, 74, 73, 69, 66, 64],
      harmony: [66, 69, 74, 78, 76, 73, 69, 66],
      bass: [50, 50, 57, 57, 55, 55, 57, 52],
    },
    // Variation B: Shimmering frozen-lake waltz with rests
    {
      melody: [66, 69, 71, null, 69, 66, 64, null],
      harmony: [69, 74, 74, null, 73, 69, 67, null],
      bass: [50, 50, 55, 55, 57, 57, 52, 57],
    },
    // Variation C: Crisp skate glide
    {
      melody: [69, 74, 76, 78, null, 76, 74, 73],
      harmony: [74, 78, 79, 81, null, 79, 78, 76],
      bass: [55, 55, 57, 57, 59, 59, 57, 57],
    },
    // Variation D: Quiet ice-bell cadence
    {
      melody: [71, 69, 66, 64, 66, null, 62, null],
      harmony: [74, 73, 69, 67, 69, null, 66, null],
      bass: [55, 55, 57, 57, 50, 50, 50, 57],
    },
  ],
  tannheim: [
    // Main Theme (C major village carol)
    {
      melody: [67, 69, 67, 64, 67, 69, 67, 64],
      harmony: [71, 72, 71, 67, 71, 72, 71, 67],
      bass: [48, 48, 52, 48, 55, 55, 53, 48],
    },
    // Variation B: Bakery bell refrain with rests
    {
      melody: [72, 71, 69, null, 67, 64, 62, null],
      harmony: [76, 74, 72, null, 71, 67, 65, null],
      bass: [48, 48, 53, 53, 55, 55, 50, 55],
    },
    // Variation C: Chapel steeple chime
    {
      melody: [64, 67, 72, 74, null, 72, 69, 67],
      harmony: [67, 72, 76, 77, null, 76, 72, 71],
      bass: [48, 48, 53, 53, 55, 55, 52, 48],
    },
    // Variation D: Cozy lantern close
    {
      melody: [69, 67, 65, 64, 62, null, 60, null],
      harmony: [72, 71, 69, 67, 65, null, 64, null],
      bass: [53, 53, 55, 55, 48, 48, 48, 55],
    },
  ],
  vilsalpsee: [
    // Main Theme (A minor serene lake)
    {
      melody: [57, 60, 64, 69, 67, 64, 60, 59],
      harmony: [60, 64, 69, 72, 71, 67, 64, 62],
      bass: [45, 45, 48, 48, 50, 50, 52, 45],
    },
    // Variation B: Still pine reflection with rests
    {
      melody: [60, 64, 67, null, 64, 62, 60, null],
      harmony: [64, 67, 71, null, 67, 65, 64, null],
      bass: [48, 48, 52, 52, 50, 50, 45, 48],
    },
    // Variation C: Starry water ripple
    {
      melody: [64, 69, 71, 72, null, 71, 69, 67],
      harmony: [69, 72, 74, 76, null, 74, 72, 71],
      bass: [50, 50, 52, 52, 48, 48, 52, 52],
    },
    // Variation D: Gentle twilight resolve
    {
      melody: [64, 62, 60, 59, 60, null, 57, null],
      harmony: [67, 65, 64, 62, 64, null, 60, null],
      bass: [50, 50, 52, 52, 45, 45, 45, 52],
    },
  ],
  neunerkoepfle: [
    // Main Theme (F major panoramic peak)
    {
      melody: [65, 69, 72, 77, 76, 72, 69, 67],
      harmony: [69, 72, 77, 81, 79, 76, 72, 70],
      bass: [53, 53, 48, 48, 50, 50, 55, 48],
    },
    // Variation B: Gondola breeze with rests
    {
      melody: [69, 72, 74, null, 72, 69, 67, null],
      harmony: [72, 77, 77, null, 76, 72, 70, null],
      bass: [53, 53, 58, 58, 55, 55, 48, 55],
    },
    // Variation C: Above-the-clouds soar
    {
      melody: [72, 77, 79, 81, null, 79, 77, 76],
      harmony: [77, 81, 82, 84, null, 82, 81, 79],
      bass: [58, 58, 53, 53, 55, 55, 48, 48],
    },
    // Variation D: Summit sunset rest
    {
      melody: [74, 72, 69, 67, 69, null, 65, null],
      harmony: [77, 76, 72, 70, 72, null, 69, null],
      bass: [58, 58, 48, 48, 53, 53, 53, 48],
    },
  ],
  graen_alm: [
    // Main Theme (G major alpine meadow)
    {
      melody: [62, 67, 71, 74, 71, 69, 67, 64],
      harmony: [67, 71, 74, 79, 74, 72, 71, 67],
      bass: [55, 55, 50, 50, 52, 52, 55, 50],
    },
    // Variation B: Pastoral cowbell sway with rests
    {
      melody: [67, 69, 71, null, 69, 67, 64, null],
      harmony: [71, 72, 74, null, 72, 71, 67, null],
      bass: [55, 55, 48, 48, 50, 50, 55, 50],
    },
    // Variation C: Sunny hayloft dance
    {
      melody: [71, 74, 76, 79, null, 76, 74, 71],
      harmony: [74, 79, 79, 83, null, 79, 78, 74],
      bass: [48, 48, 50, 50, 52, 52, 50, 50],
    },
    // Variation D: Sennerei hearth resolve
    {
      melody: [69, 67, 66, 64, 67, null, 62, null],
      harmony: [72, 71, 69, 67, 71, null, 67, null],
      bass: [48, 48, 50, 50, 55, 55, 55, 50],
    },
  ],
  schattwald: [
    // Main Theme (C major toymaker music-box)
    {
      melody: [64, 67, 72, 76, 74, 72, 69, 67],
      harmony: [67, 72, 76, 79, 77, 76, 72, 71],
      bass: [48, 48, 55, 55, 53, 53, 52, 48],
    },
    // Variation B: Wooden bridge clockwork with rests
    {
      melody: [67, 72, 74, null, 72, 69, 67, null],
      harmony: [72, 76, 77, null, 76, 72, 71, null],
      bass: [48, 48, 53, 53, 55, 55, 48, 55],
    },
    // Variation C: Toyshop celesta sparkle
    {
      melody: [72, 76, 79, 76, null, 74, 72, 71],
      harmony: [76, 79, 84, 79, null, 77, 76, 74],
      bass: [53, 53, 48, 48, 50, 50, 55, 55],
    },
    // Variation D: Winding-down music-box close
    {
      melody: [69, 67, 64, 62, 64, null, 60, null],
      harmony: [72, 71, 67, 65, 67, null, 64, null],
      bass: [53, 53, 55, 55, 48, 48, 48, 55],
    },
  ],
  fuessener_joechle: [
    // Main Theme (D major / B minor crystal cavern)
    {
      melody: [66, 69, 73, 78, 76, 73, 71, 69],
      harmony: [69, 73, 78, 81, 78, 76, 73, 71],
      bass: [50, 50, 57, 57, 54, 54, 57, 50],
    },
    // Variation B: Icicle echo with spacious rests
    {
      melody: [69, 73, 74, null, 73, 71, 69, null],
      harmony: [73, 76, 78, null, 76, 74, 73, null],
      bass: [50, 50, 55, 55, 57, 57, 54, 57],
    },
    // Variation C: Crystal arch resonance
    {
      melody: [73, 78, 81, 78, null, 76, 74, 73],
      harmony: [78, 81, 85, 81, null, 79, 78, 76],
      bass: [54, 54, 50, 50, 55, 55, 57, 57],
    },
    // Variation D: Quiet ridge shimmer
    {
      melody: [71, 69, 66, 64, 66, null, 62, null],
      harmony: [74, 73, 69, 67, 69, null, 66, null],
      bass: [55, 55, 57, 57, 50, 50, 50, 57],
    },
  ],
  gimpelhaus: [
    // Main Theme (C major starlight observatory)
    {
      melody: [60, 67, 71, 76, 74, 71, 67, 64],
      harmony: [64, 71, 76, 79, 78, 74, 71, 67],
      bass: [48, 48, 52, 52, 55, 55, 50, 48],
    },
    // Variation B: Constellation twinkle with rests
    {
      melody: [67, 71, 74, null, 71, 67, 64, null],
      harmony: [71, 76, 79, null, 74, 71, 67, null],
      bass: [48, 48, 55, 55, 52, 52, 50, 55],
    },
    // Variation C: Aurora sky-bridge swell
    {
      melody: [71, 76, 79, 83, null, 79, 76, 74],
      harmony: [76, 79, 83, 86, null, 83, 79, 78],
      bass: [52, 52, 55, 55, 57, 57, 55, 55],
    },
    // Variation D: Peaceful hut firelight close
    {
      melody: [71, 67, 64, 62, 64, null, 60, null],
      harmony: [74, 71, 67, 65, 67, null, 64, null],
      bass: [55, 55, 50, 50, 48, 48, 48, 55],
    },
  ],
  rote_flueh: [
    // Main Theme (D major noble alpine summit)
    {
      melody: [62, 69, 74, 76, 74, 71, 69, 66],
      harmony: [66, 74, 78, 81, 78, 74, 71, 69],
      bass: [50, 50, 55, 55, 57, 57, 50, 45],
    },
    // Variation B: Mountain horn call with crisp rests
    {
      melody: [69, 74, 78, null, 76, 74, 71, null],
      harmony: [74, 78, 81, null, 79, 78, 74, null],
      bass: [50, 50, 55, 55, 57, 57, 50, 57],
    },
    // Variation C: Summit cross triumph
    {
      melody: [74, 78, 81, 83, null, 81, 78, 76],
      harmony: [78, 81, 86, 86, null, 85, 81, 79],
      bass: [55, 55, 50, 50, 57, 57, 57, 45],
    },
    // Variation D: Alpenglow descent cadence
    {
      melody: [74, 71, 69, 66, 69, null, 62, null],
      harmony: [78, 74, 73, 69, 73, null, 66, null],
      bass: [55, 55, 57, 57, 50, 50, 50, 45],
    },
  ],
};

// Distinct character dialogue voice pitch profiles (Hz)
const GNOME_VOICE_HZ: Record<string, number> = {
  opa_wastl: 250,
  liesl: 560,
  berti: 340,
  fritzi: 430,
  resi: 500,
  hansi: 310,
  klara: 480,
  toni: 390,
  pip: 620,
  kramperl: 295,
  gretl: 470,
  niko: 420,
  sepp_gondolier: 330,
  anni_cloud: 540,
  frieda: 495,
  bubi: 445,
  kaspar: 280,
  mina: 575,
  vroni: 610,
  seppl: 375,
  lukas: 315,
  rosi: 525,
  alois: 270,
  gipfel_fritzi: 465,
};

// Chapel Bell Chime frequencies (C5, D5, E5, G5)
export const BELL_FREQUENCIES = [523.25, 587.33, 659.25, 783.99];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Multi-voice procedural Web Audio API Alpine Christmas soundtrack, winter wind ambience,
 * per-gnome voice timbres, and spatial folklore SFX (including Krampus cowbell!).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private windGain: GainNode | null = null;

  private currentZone: ZoneId = 'zwergenwald';
  private litLayerCount = 0;
  private phraseIdx = 0;
  private stepIdx = 0;
  private nextNoteTime = 0;
  private musicTimer: number | null = null;
  private externalBuffers = new Map<string, AudioBuffer>();
  private settings: GameSettings;
  private musicDucked = false;

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.windGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.windGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applySettings(this.settings);
      this.startWinterWindAmbience();
      this.startSequencer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  registerBuffer(name: string, buffer: AudioBuffer): void {
    this.externalBuffers.set(name, buffer);
  }

  setMusicDucked(ducked: boolean): void {
    this.musicDucked = ducked;
    this.applySettings(this.settings);
  }

  applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.windGain) return;
    const now = this.ctx.currentTime;
    const duckFactor = this.musicDucked ? 0.12 : 1.0;
    this.masterGain.gain.setTargetAtTime(settings.masterVolume, now, 0.05);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume * 0.28 * duckFactor, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume * 0.45, now, 0.05);
    this.windGain.gain.setTargetAtTime(settings.musicVolume * 0.045 * duckFactor, now, 0.1);
  }

  setZoneAndProgress(zone: ZoneId, litBeacons: number): void {
    if (zone !== this.currentZone) {
      this.currentZone = zone;
      this.phraseIdx = 0;
      this.stepIdx = 0;
    }
    this.litLayerCount = litBeacons;
  }

  private startWinterWindAmbience(): void {
    if (!this.ctx || !this.windGain) return;
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Soft pink-ish winter breeze noise
      const w = Math.random() * 2 - 1;
      last = last * 0.96 + w * 0.04;
      data[i] = last * 2.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 380;
    filter.Q.value = 1.6;

    src.connect(filter);
    filter.connect(this.windGain);
    src.start();
  }

  private startSequencer(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    const stepDurationSec = 0.64;
    const lookaheadSec = 0.18;
    const pollIntervalMs = 50;

    this.nextNoteTime = this.ctx ? this.ctx.currentTime + 0.05 : 0;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      // Recover cleanly without a note burst if the tab was paused/backgrounded
      if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
      }
      while (this.nextNoteTime < this.ctx.currentTime + lookaheadSec) {
        this.scheduleMusicStep(this.nextNoteTime);
        this.nextNoteTime += stepDurationSec;
      }
    }, pollIntervalMs);
  }

  private scheduleMusicStep(startTime: number): void {
    const phrases = ZONE_PHRASES[this.currentZone];
    const phrase = phrases[this.phraseIdx % phrases.length];
    const i = this.stepIdx % phrase.melody.length;

    const melNote = phrase.melody[i];
    const harmNote = phrase.harmony[i];
    const bassNote = phrase.bass[i];

    // Voice 1: Warm plucked Alpine harp melody (honors rests when null)
    if (melNote !== null) {
      this.playMusicTone(midiToHz(melNote), 0.22, 1.45, 'triangle', startTime);
    }

    // Voice 2 (always gently present, richer with beacons): Shimmering celesta harmony
    if (harmNote !== null && (i % 2 === 0 || this.litLayerCount >= 1)) {
      this.playMusicTone(midiToHz(harmNote), 0.095, 1.05, 'sine', startTime + 0.05);
    }

    // Voice 3 (swells warmly as beacons light): Cozy bass choir/organ pad on beats 0 & 4
    if (bassNote !== null && i % 4 === 0) {
      const padVol = 0.1 + Math.min(0.1, this.litLayerCount * 0.025);
      this.playMusicTone(midiToHz(bassNote), padVol, 2.5, 'sine', startTime);
    }

    // Advance step & cycle smoothly across the zone's multi-phrase variations
    this.stepIdx += 1;
    if (this.stepIdx >= phrase.melody.length) {
      this.stepIdx = 0;
      this.phraseIdx = (this.phraseIdx + 1) % phrases.length;
    }
  }

  private playMusicTone(
    freq: number,
    vol: number,
    dur: number,
    type: OscillatorType,
    startTime: number,
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const now = Math.max(this.ctx.currentTime, startTime);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(vol, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(env);
    env.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  playGnomeVoice(gnomeId: string): void {
    if (!this.ctx || !this.sfxGain) return;
    const baseHz = GNOME_VOICE_HZ[gnomeId] ?? 420;
    this.playSfxTone(baseHz, 0.14, 0.07, 'triangle', 0);
    this.playSfxTone(baseHz * 1.18, 0.12, 0.08, 'sine', 0.065);
  }

  playSfx(name: string, pitch = 1, noteIndex = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const custom = this.externalBuffers.get(name);
    if (custom) {
      const src = this.ctx.createBufferSource();
      src.buffer = custom;
      src.playbackRate.value = pitch;
      src.connect(this.sfxGain);
      src.start();
      return;
    }

    switch (name) {
      case 'snowStep':
        this.playNoiseBurst(0.07, 900 * pitch, 0.22);
        break;
      case 'iceStep':
        this.playSfxTone(1450 * pitch, 0.1, 0.06, 'sine');
        break;
      case 'jump':
        this.playSweep(240, 480, 0.16, 0.22, 'triangle');
        break;
      case 'sledWhoosh':
        this.playNoiseBurst(0.22, 620, 0.28);
        break;
      case 'lanternIgnite':
        this.playSfxTone(587.33, 0.22, 0.35, 'sine');
        this.playSfxTone(880, 0.18, 0.5, 'triangle', 0.06);
        break;
      case 'alpenhorn':
        // Resonant Tyrolean Brass Alpenhorn natural harmonic fanfare (F3 -> C4 -> F4 -> A4)
        this.playSfxTone(174.61 * pitch, 0.22, 0.95, 'sawtooth', 0);
        this.playSfxTone(174.61 * pitch, 0.26, 1.05, 'triangle', 0);
        this.playSfxTone(261.63 * pitch, 0.22, 0.85, 'triangle', 0.09);
        this.playSfxTone(349.23 * pitch, 0.24, 0.95, 'triangle', 0.19);
        this.playSfxTone(440.0 * pitch, 0.16, 1.0, 'sine', 0.3);
        break;
      case 'collect':
        this.playSfxTone(659.25, 0.22, 0.18, 'triangle', 0);
        this.playSfxTone(783.99, 0.22, 0.2, 'triangle', 0.08);
        this.playSfxTone(1046.5, 0.24, 0.38, 'sine', 0.16);
        break;
      case 'bellNote': {
        const hz = BELL_FREQUENCIES[noteIndex % BELL_FREQUENCIES.length];
        this.playSfxTone(hz, 0.3, 1.1, 'sine');
        this.playSfxTone(hz * 2, 0.12, 0.55, 'triangle');
        break;
      }
      case 'snowballThrow':
        this.playSweep(420, 180, 0.12, 0.18, 'sine');
        break;
      case 'snowballHit':
        this.playSfxTone(880 * pitch, 0.26, 0.45, 'triangle');
        break;
      case 'krampusCowbell':
        // Warm metallic two-tone Tyrolean bronze cowbell clang!
        this.playSfxTone(540 * pitch, 0.18, 0.22, 'square');
        this.playSfxTone(812 * pitch, 0.14, 0.26, 'triangle');
        break;
      case 'baddieThump':
        this.playSweep(130, 52, 0.28, 0.34, 'triangle');
        break;
      case 'baddieSpook':
        this.playSweep(290, 120, 0.28, 0.28, 'sawtooth');
        break;
      case 'baddieScared':
        this.playSweep(260, 740, 0.26, 0.24, 'triangle');
        this.playSfxTone(880, 0.2, 0.35, 'sine', 0.14);
        this.playSfxTone(1046.5, 0.22, 0.45, 'sine', 0.24);
        break;
      case 'dialogueBlip':
        this.playSfxTone(420 + Math.random() * 140, 0.12, 0.055, 'triangle');
        break;
      case 'beaconFanfare':
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          this.playSfxTone(hz, 0.22, 0.65, 'triangle', i * 0.1);
        });
        break;
      case 'sledBells':
        this.playSfxTone(2150 * pitch, 0.09, 0.12, 'sine', 0);
        this.playSfxTone(2780 * pitch, 0.07, 0.14, 'triangle', 0.03);
        this.playSfxTone(3220 * pitch, 0.06, 0.1, 'sine', 0.06);
        break;
      case 'hearthCrackle':
        this.playNoiseBurst(0.045, 2200 + Math.random() * 1200, 0.07);
        break;
      case 'eggCrack':
        this.playSfxTone(420, 0.14, 0.07, 'triangle', 0);
        this.playSfxTone(660, 0.16, 0.14, 'sine', 0.06);
        break;
      case 'companionPurr':
        this.playSfxTone(145, 0.14, 0.22, 'triangle', 0);
        this.playSfxTone(165, 0.12, 0.26, 'sine', 0.14);
        this.playSfxTone(587.33, 0.08, 0.16, 'sine', 0.2);
        break;
      case 'companionMunch':
        this.playNoiseBurst(0.055, 1600, 0.14);
        this.playSfxTone(523.25, 0.14, 0.12, 'triangle', 0.07);
        this.playSfxTone(659.25, 0.16, 0.18, 'sine', 0.15);
        break;
      case 'companionEvolve':
        [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((hz, i) => {
          this.playSfxTone(hz, 0.2, 0.55, 'triangle', i * 0.09);
          this.playSfxTone(hz * 2, 0.07, 0.35, 'sine', i * 0.09 + 0.02);
        });
        break;
      case 'companionChirp': {
        // Playful pentatonic Tatzelwurm chirps (E5, F#5, G#5, B5) for Echo Song!
        const chirpFreqs = [659.25, 739.99, 830.61, 987.77];
        const hz = chirpFreqs[noteIndex % chirpFreqs.length];
        this.playSfxTone(hz, 0.24, 0.28, 'sine', 0);
        this.playSfxTone(hz * 1.5, 0.08, 0.16, 'triangle', 0.03);
        break;
      }
      case 'companionGiggle':
        // Cute bubbling 3-pip giggle (pitch scales louder/higher when player gets closer!)
        this.playSfxTone(620 * pitch, 0.14, 0.09, 'sine', 0);
        this.playSfxTone(780 * pitch, 0.16, 0.1, 'triangle', 0.08);
        this.playSfxTone(920 * pitch, 0.13, 0.11, 'sine', 0.16);
        break;
      case 'icePickClink':
        // Crisp metallic ice-axe bite + crunchy snow chip!
        this.playSfxTone(1480 * pitch, 0.13, 0.06, 'triangle', 0);
        this.playSfxTone(2220 * pitch, 0.08, 0.05, 'sine', 0.015);
        this.playNoiseBurst(0.055, 2200 * pitch, 0.16);
        break;
      case 'dwarfThrow':
        // Cheerful alpine helper whistle + snowball whoosh!
        this.playSweep(520 * pitch, 860 * pitch, 0.11, 0.13, 'triangle');
        this.playNoiseBurst(0.08, 1200, 0.14);
        break;
      case 'finaleChord':
        this.playStilleNachtFinale();
        break;
      default:
        break;
    }
  }

  /**
   * Plays a heartfelt 3-voice procedural "Stille Nacht" (Silent Night) opening arrangement
   * on alpine harp, celesta, and warm choir pad during the Grand Great Valley Tree Finale!
   */
  playStilleNachtFinale(): void {
    if (!this.ctx || !this.sfxGain) return;
    // Opening phrases of Stille Nacht in C major: G-A-G-E | G-A-G-E | D5-D5-B | C5-C5-G
    const notes: Array<[number, number, number]> = [
      [67, 0.0, 0.75],
      [69, 0.72, 0.3],
      [67, 1.0, 0.55],
      [64, 1.52, 1.25],
      [67, 2.85, 0.75],
      [69, 3.58, 0.3],
      [67, 3.86, 0.55],
      [64, 4.38, 1.25],
      [74, 5.7, 0.95],
      [74, 6.65, 0.5],
      [71, 7.15, 1.15],
      [72, 8.35, 0.95],
      [72, 9.3, 0.5],
      [67, 9.8, 1.5],
    ];
    for (const [midi, delay, dur] of notes) {
      const hz = midiToHz(midi);
      this.playSfxTone(hz, 0.22, dur, 'triangle', delay);
      this.playSfxTone(hz * 2, 0.07, dur * 0.75, 'sine', delay + 0.02);
      // Warm harmonic bass pad on downbeats
      if (delay === 0 || delay === 2.85 || delay === 5.7 || delay === 8.35) {
        const bassMidi = delay === 5.7 ? 55 : 48;
        this.playSfxTone(midiToHz(bassMidi), 0.18, 2.4, 'sine', delay);
      }
    }
  }

  private playSfxTone(
    freq: number,
    vol: number,
    dur: number,
    type: OscillatorType,
    delay = 0,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private playSweep(f0: number, f1: number, dur: number, vol: number, type: OscillatorType): void {
    if (!this.ctx || !this.sfxGain) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    env.gain.setValueAtTime(vol, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private playNoiseBurst(dur: number, cutoffHz: number, vol: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const sampleCount = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
