/// <reference types="vite/client" />

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaListeners {
  onInstallAvailabilityChange?: (available: boolean) => void;
  onOfflineReady?: () => void;
  onUpdateReady?: () => void;
}

export class PwaManager {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private listeners: PwaListeners;
  private installed = false;

  constructor(listeners: PwaListeners = {}) {
    this.listeners = listeners;
    if (typeof window === 'undefined') return;

    this.installed =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
      this.listeners.onInstallAvailabilityChange?.(true);
    });

    window.addEventListener('appinstalled', () => {
      this.installed = true;
      this.deferredPrompt = null;
      this.listeners.onInstallAvailabilityChange?.(false);
    });
  }

  canInstall(): boolean {
    return !this.installed && this.deferredPrompt !== null;
  }

  isStandalone(): boolean {
    return this.installed;
  }

  async promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!this.deferredPrompt) return 'unavailable';
    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    this.listeners.onInstallAvailabilityChange?.(false);
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    return outcome;
  }

  registerServiceWorker(): void {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    if (!import.meta.env.PROD) return;

    window.addEventListener('load', () => {
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then((reg) => {
          reg.addEventListener('updatefound', () => {
            const next = reg.installing;
            if (!next) return;
            next.addEventListener('statechange', () => {
              if (next.state === 'installed') {
                if (hadController) {
                  this.listeners.onUpdateReady?.();
                } else {
                  this.listeners.onOfflineReady?.();
                }
              }
            });
          });
        })
        .catch(() => {
          // Service worker registration unavailable (e.g. non-HTTPS context)
        });
    });
  }
}
