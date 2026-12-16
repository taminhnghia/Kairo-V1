import type { AdBlockLevel } from '../types/browser';

export interface KairoDesktopBridge {
  isDesktop: boolean;
  platform: string;
  chromeVersion?: string;
  electronVersion?: string;
  getInfo: () => Promise<{
    isDesktop: boolean;
    platform: string;
    electronVersion: string;
    chromeVersion: string;
    adBlockLevel: AdBlockLevel;
    blockedCount: number;
    updateMode?: string;
    liveUiUrl?: string;
  }>;
  setAdBlockLevel: (level: AdBlockLevel) => Promise<{ adBlockLevel: AdBlockLevel }>;
  clearBrowsingData: () => Promise<{ ok: boolean }>;
  openExternal: (url: string) => Promise<{ ok: boolean }>;
  preconnect?: (url: string) => Promise<{ ok: boolean }>;
  reloadLiveUI?: () => Promise<{ ok: boolean; mode?: string }>;
  openGoogleSignIn?: (url: string, isIncognito?: boolean) => Promise<{ signedIn: boolean }>;
  onOpenTab: (callback: (url: string) => void) => () => void;
  onAdBlocked: (callback: (payload: { count: number; url: string }) => void) => () => void;
}

export interface ElectronWebViewElement extends HTMLElement {
  src: string;
  partition: string;
  getURL: () => string;
  getTitle: () => string;
  isLoading: () => boolean;
  canGoBack: () => boolean;
  canGoForward: () => boolean;
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  stop: () => void;
  loadURL: (url: string) => Promise<void>;
  setZoomFactor: (factor: number) => void;
  insertCSS: (css: string) => Promise<string>;
  removeInsertedCSS: (key: string) => Promise<void>;
  executeJavaScript: (code: string, userGesture?: boolean) => Promise<unknown>;
  findInPage: (text: string, options?: { forward?: boolean; findNext?: boolean }) => number;
  stopFindInPage: (action: 'clearSelection' | 'keepSelection' | 'activateSelection') => void;
}

declare global {
  interface Window {
    kairoDesktop?: KairoDesktopBridge;
  }
}

export function getDesktopBridge(): KairoDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return window.kairoDesktop?.isDesktop ? window.kairoDesktop : null;
}

export function isElectronDesktop(): boolean {
  return Boolean(getDesktopBridge());
}

export type WebViewCommand = 'back' | 'forward' | 'reload';

export function dispatchWebViewCommand(tabId: string, command: WebViewCommand) {
  window.dispatchEvent(
    new CustomEvent('kairo-webview-command', {
      detail: { tabId, command },
    })
  );
}
