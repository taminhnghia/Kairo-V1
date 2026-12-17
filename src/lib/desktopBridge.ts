import type { AdBlockLevel, WorkspaceId } from '../types/browser';

export interface DesktopDownloadItem {
  id: string;
  filename: string;
  url: string;
  savePath: string;
  receivedBytes: number;
  totalBytes: number;
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted' | 'paused';
  startTimeMs: number;
}

export interface DesktopUpdateStatus {
  status: 'available' | 'downloading' | 'downloaded' | 'release-available' | 'up-to-date';
  version?: string;
  percent?: number;
  releaseUrl?: string;
}

export interface KairoDesktopBridge {
  isDesktop: boolean;
  platform: string;
  chromeVersion?: string;
  electronVersion?: string;
  getInfo: () => Promise<{
    isDesktop: boolean;
    platform: string;
    appVersion?: string;
    electronVersion: string;
    chromeVersion: string;
    adBlockLevel: AdBlockLevel;
    blockedCount: number;
    updateMode?: string;
    liveUiUrl?: string;
    frameless?: boolean;
  }>;
  setAdBlockLevel: (level: AdBlockLevel) => Promise<{ adBlockLevel: AdBlockLevel }>;
  clearBrowsingData: () => Promise<{ ok: boolean }>;
  openExternal: (url: string) => Promise<{ ok: boolean }>;
  preconnect?: (url: string, workspaceId?: WorkspaceId) => Promise<{ ok: boolean }>;
  reloadLiveUI?: () => Promise<{ ok: boolean; mode?: string }>;
  openGoogleSignIn?: (
    url: string,
    isIncognito?: boolean,
    workspaceId?: WorkspaceId
  ) => Promise<{ signedIn: boolean }>;

  // Frameless window controls
  windowControl?: (
    action: 'minimize' | 'maximize' | 'close' | 'isMaximized'
  ) => Promise<{ ok: boolean; isMaximized: boolean }>;
  onWindowMaximized?: (callback: (isMaximized: boolean) => void) => () => void;

  // Download Manager
  downloadAction?: (payload: {
    action: 'open' | 'show-in-folder' | 'cancel';
    id?: string;
    savePath?: string;
  }) => Promise<{ ok: boolean }>;
  onDownloadUpdated?: (callback: (item: DesktopDownloadItem) => void) => () => void;

  // Quick Screenshot Capture
  captureScreenshot?: (rect?: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => Promise<{ ok: boolean; dataUrl?: string; width?: number; height?: number }>;
  copyImageDataUrl?: (dataUrl: string) => Promise<{ ok: boolean }>;
  saveImageDataUrl?: (
    dataUrl: string,
    suggestedName?: string
  ) => Promise<{ ok: boolean; filePath?: string; canceled?: boolean }>;

  // Native Auto-Updater
  checkForUpdate?: () => Promise<{
    ok: boolean;
    status: string;
    version?: string;
    releaseUrl?: string;
  }>;
  installUpdate?: () => Promise<{ ok: boolean }>;
  onUpdateStatus?: (callback: (payload: DesktopUpdateStatus) => void) => () => void;

  // Right-click Quick Translate
  onQuickTranslate?: (callback: (text: string) => void) => () => void;

  onOpenTab: (callback: (url: string) => void) => () => void;
  onAdBlocked: (callback: (payload: { count: number; url?: string; delta?: number }) => void) => () => void;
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
