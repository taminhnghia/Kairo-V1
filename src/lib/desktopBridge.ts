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

export interface DesktopExtensionItem {
  id: string;
  name: string;
  version: string;
  path: string;
  description?: string;
}

export interface DesktopDetectedMedia {
  url: string;
  title: string;
  type: 'video' | 'audio' | 'stream';
  mime?: string;
  sizeBytes?: number;
  pageUrl?: string;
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

  // Frameless window controls & Taskbar Window Annotation
  windowControl?: (
    action: 'minimize' | 'maximize' | 'close' | 'isMaximized'
  ) => Promise<{ ok: boolean; isMaximized: boolean }>;
  setWindowMeta?: (payload: {
    title: string;
    label?: string;
    badgeDataUrl?: string | null;
  }) => Promise<{ ok: boolean }>;
  openNewWindow?: (label?: string) => Promise<{ ok: boolean }>;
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

  // Built-in Media Downloader & Sniffer
  downloadUrl?: (url: string, partition?: string) => Promise<{ ok: boolean }>;
  onMediaDetected?: (callback: (payload: DesktopDetectedMedia) => void) => () => void;

  // Per-Profile Proxy / IP Manager
  setProfileProxy?: (
    partition: string,
    proxy?: {
      enabled: boolean;
      protocol: 'http' | 'https' | 'socks5';
      host: string;
      port: string;
      username?: string;
      password?: string;
      bypassList?: string;
    } | null
  ) => Promise<{ ok: boolean; mode?: string; proxyRules?: string; error?: string }>;
  checkProfileIp?: (
    partition: string
  ) => Promise<{ ok: boolean; ip?: string; latencyMs?: number; error?: string }>;

  // Chrome Unpacked Extension Manager
  listExtensions?: () => Promise<{ ok: boolean; extensions: DesktopExtensionItem[] }>;
  loadExtension?: () => Promise<{
    ok: boolean;
    canceled?: boolean;
    error?: string;
    extension?: DesktopExtensionItem;
  }>;
  removeExtension?: (id: string, path?: string) => Promise<{ ok: boolean }>;

  // 1-Click Site Burner & OS Startup Auto-Launch
  burnSite?: (
    url: string,
    partition?: string
  ) => Promise<{ ok: boolean; origin?: string; clearedCookies?: number; error?: string }>;
  getLaunchAtLogin?: () => Promise<{ ok: boolean; openAtLogin: boolean }>;
  setLaunchAtLogin?: (enabled: boolean) => Promise<{ ok: boolean; openAtLogin: boolean }>;

  // Little Preview quick link overlay
  onLittlePreview?: (callback: (url: string) => void) => () => void;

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
  print?: () => void;
  openDevTools?: () => void;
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

export type WebViewCommand = 'back' | 'forward' | 'reload' | 'insertText' | 'print' | 'devtools';

export function dispatchWebViewCommand(tabId: string, command: WebViewCommand, payload?: string) {
  window.dispatchEvent(
    new CustomEvent('kairo-webview-command', {
      detail: { tabId, command, payload },
    })
  );
}
