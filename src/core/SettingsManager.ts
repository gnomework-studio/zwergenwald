import type { GameSettings } from '../types';

const SETTINGS_KEY = 'zwergenwald_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  masterVolume: 0.75,
  musicVolume: 0.6,
  sfxVolume: 0.85,
  touchMode: 'auto',
  cameraMode: 'follow',
  reducedMotion: false,
  uiScale: 1,
};

export class SettingsManager {
  private settings: GameSettings;
  private listeners = new Set<(settings: GameSettings) => void>();

  constructor() {
    this.settings = this.load();
  }

  get(): GameSettings {
    return { ...this.settings };
  }

  update(patch: Partial<GameSettings>): GameSettings {
    this.settings = { ...this.settings, ...patch };
    this.save();
    for (const fn of this.listeners) {
      fn(this.get());
    }
    return this.get();
  }

  subscribe(fn: (settings: GameSettings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private load(): GameSettings {
    try {
      const raw = globalThis.localStorage?.getItem(SETTINGS_KEY);
      if (!raw) {
        const isMobile =
          typeof window !== 'undefined' &&
          (window.innerWidth < 820 || 'ontouchstart' in window);
        return {
          ...DEFAULT_SETTINGS,
          quality: isMobile ? 'medium' : 'high',
        };
      }
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private save(): void {
    try {
      globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }
}
