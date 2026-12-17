import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Camera,
  Clapperboard,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FolderKanban,
  Home,
  KeyRound,
  Lock,
  Minimize2,
  Minus,
  Moon,
  MoreVertical,
  Pin,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Tag,
  X,
} from 'lucide-react';
import {
  BrowserTab,
  ClosedTabRecord,
  HighlightColor,
  PageContent,
  PipVideoState,
  QuickNoteItem,
  ReadLaterItem,
  RenderMode,
  SearchResultItem,
  SessionSnapshot,
  SidePanelMode,
  SiteRule,
  TabGroup,
  TabGroupColor,
  WebHighlight,
  WorkspaceId,
} from './types/browser';
import {
  ACCENT_THEMES,
  BRAND_NAME,
  createSafeId,
  DEFAULT_SETTINGS,
  extractDomain,
  normalizeOmniboxInput,
  WORKSPACES,
} from './lib/browserData';
import {
  fetchPageDeduplicated,
  getCachedPage,
  scheduleHoverPrefetch,
} from './lib/pageCache';
import {
  clearBrowserPin,
  getStoredPinLock,
  saveBrowserPin,
  StoredPinLock,
} from './lib/pinLock';
import { useCloudSync } from './hooks/useCloudSync';
import { WebViewport } from './components/WebViewport';
import { SidePanels } from './components/SidePanels';
import { CommandPalette } from './components/CommandPalette';
import { SiteFavicon } from './components/SiteFavicon';
import { KairoLogo } from './components/KairoLogo';
import { PipPlayerOverlay } from './components/PipPlayerOverlay';
import { PinLockOverlay } from './components/PinLockOverlay';
import { InstallAppButton, OfflineIndicator } from './components/InstallAppModal';
import { DownloadTray } from './components/DownloadTray';
import { ScreenshotModal } from './components/ScreenshotModal';
import { QuickTranslateModal } from './components/QuickTranslateModal';
import { MiniAppSidebar, type MiniAppId } from './components/MiniAppSidebar';
import { ProfileHubPopover } from './components/ProfileHubPopover';
import { BrowserMenuPopover } from './components/BrowserMenuPopover';
import {
  BrowserSettingsView,
  type SearchEngineId,
  type SettingsSectionId,
  type StartupBehavior,
} from './components/BrowserSettingsView';
import {
  buildTaskbarBadgeDataUrl,
  WindowLabelPopover,
} from './components/WindowLabelPopover';
import { MediaDownloaderPopover } from './components/MediaDownloaderPopover';
import { LittlePreviewModal } from './components/LittlePreviewModal';
import { SnippetsVaultModal } from './components/SnippetsVaultModal';
import { DropShelfModal } from './components/DropShelfModal';
import { QuickQrModal } from './components/QuickQrModal';
import { BossKeyOverlay } from './components/BossKeyOverlay';
import { PageToolsPopover, type AutoRefreshConfig } from './components/PageToolsPopover';
import {
  type BrowserProfile,
  type ProfileProxyConfig,
  getInitials,
  getProfileColorClass,
  loadActiveProfileId,
  loadProfiles,
  saveActiveProfileId,
  saveProfiles,
} from './lib/profiles';
import {
  type ClipboardEntry,
  type DetectedMediaItem,
  type DropShelfItem,
  type FormDraftItem,
  loadClipboardHistory,
  loadDropShelf,
  loadFormDrafts,
  loadRoutingRules,
  loadSnippets,
  matchUrlRoutingRule,
  playAlertChime,
  saveClipboardHistory,
  saveDropShelf,
  saveFormDrafts,
  saveRoutingRules,
  saveSnippets,
  type SnippetItem,
  upsertFormDraft,
  type UrlRoutingRule,
} from './lib/powerTools';
import {
  type DesktopDownloadItem,
  type DesktopUpdateStatus,
  dispatchWebViewCommand,
  getDesktopBridge,
  isElectronDesktop,
} from './lib/desktopBridge';

const NOTES_LOCAL_KEY = 'kairo_quick_notes_v1';
const READ_LATER_LOCAL_KEY = 'kairo_read_later_v1';
const SITE_RULES_LOCAL_KEY = 'kairo_site_rules_v1';
const HIGHLIGHTS_LOCAL_KEY = 'kairo_highlights_v1';
const SESSIONS_LOCAL_KEY = 'kairo_sessions_v1';
const LAST_SESSION_LOCAL_KEY = 'kairo_last_session_v1';
const SEARCH_ENGINE_LOCAL_KEY = 'kairo_search_engine_v1';
const STARTUP_BEHAVIOR_LOCAL_KEY = 'kairo_startup_behavior_v1';
const STARTUP_URLS_LOCAL_KEY = 'kairo_startup_urls_v1';
const WINDOW_LABEL_LOCAL_KEY = 'kairo_window_label_v1';

const TAB_GROUP_STYLES: Record<
  TabGroupColor,
  { name: string; dot: string; badge: string; border: string }
> = {
  blue: {
    name: 'Xanh dương',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    border: 'border-t-2 border-t-blue-500',
  },
  emerald: {
    name: 'Xanh lục',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    border: 'border-t-2 border-t-emerald-500',
  },
  amber: {
    name: 'Hổ phách',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    border: 'border-t-2 border-t-amber-500',
  },
  rose: {
    name: 'Hồng đỏ',
    dot: 'bg-rose-500',
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    border: 'border-t-2 border-t-rose-500',
  },
  violet: {
    name: 'Tím',
    dot: 'bg-violet-500',
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
    border: 'border-t-2 border-t-violet-500',
  },
  cyan: {
    name: 'Xanh ngọc',
    dot: 'bg-cyan-500',
    badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    border: 'border-t-2 border-t-cyan-500',
  },
};

const GROUP_COLOR_LIST: TabGroupColor[] = ['blue', 'emerald', 'amber', 'rose', 'violet', 'cyan'];

function createInitialTab(workspaceId: WorkspaceId, isIncognito = false): BrowserTab {
  return {
    id: createSafeId('tab'),
    workspaceId,
    title: isIncognito ? 'Tab Ẩn danh mới' : 'Tab mới',
    url: 'kairo://newtab',
    faviconUrl: null,
    isIncognito,
    isPinned: false,
    isSleeping: false,
    renderMode: 'live',
    isLoading: false,
    error: null,
    historyStack: ['kairo://newtab'],
    historyIndex: 0,
    pageContent: null,
    searchResults: null,
    searchQuery: null,
    searchLoadTimeMs: null,
    adsBlockedCount: 0,
    lastActiveAt: Date.now(),
  };
}

interface PersistedTabSnapshot {
  id: string;
  workspaceId: WorkspaceId;
  title: string;
  url: string;
  faviconUrl?: string | null;
  isPinned: boolean;
  groupId?: string | null;
}

function loadRestoredSession(): {
  workspaceId: WorkspaceId;
  tabs: BrowserTab[];
  activeTabId: string;
} {
  try {
    const startupPref = localStorage.getItem(STARTUP_BEHAVIOR_LOCAL_KEY);
    if (startupPref === 'newtab') {
      const freshTab = createInitialTab('personal', false);
      return { workspaceId: 'personal', tabs: [freshTab], activeTabId: freshTab.id };
    }
    const raw = localStorage.getItem(LAST_SESSION_LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        workspaceId?: WorkspaceId;
        activeTabId?: string;
        tabs?: PersistedTabSnapshot[];
      };
      const validWs: WorkspaceId =
        parsed.workspaceId === 'work' || parsed.workspaceId === 'research'
          ? parsed.workspaceId
          : 'personal';
      if (Array.isArray(parsed.tabs) && parsed.tabs.length > 0) {
        const restoredTabs: BrowserTab[] = parsed.tabs
          .filter(
            (t) =>
              t &&
              typeof t.url === 'string' &&
              (t.url === 'kairo://newtab' ||
                t.url === 'kairo://settings' ||
                /^https?:\/\//i.test(t.url))
          )
          .slice(0, 20)
          .map((t) => ({
            ...createInitialTab(
              t.workspaceId === 'work' || t.workspaceId === 'research' ? t.workspaceId : 'personal',
              false
            ),
            id: typeof t.id === 'string' && t.id ? t.id : createSafeId('tab'),
            title:
              t.url === 'kairo://settings'
                ? 'Cài đặt — Kairo'
                : typeof t.title === 'string' && t.title
                ? t.title
                : extractDomain(t.url) || 'Tab mới',
            url: t.url,
            faviconUrl: t.faviconUrl || null,
            isPinned: Boolean(t.isPinned),
            groupId: t.groupId ?? undefined,
            historyStack: [t.url],
            historyIndex: 0,
          }));
        if (restoredTabs.length > 0) {
          const matchedActive =
            restoredTabs.find((t) => t.id === parsed.activeTabId)?.id || restoredTabs[0].id;
          return { workspaceId: validWs, tabs: restoredTabs, activeTabId: matchedActive };
        }
      }
    }
  } catch {
    // ignore corrupt session storage
  }
  const initialTab = createInitialTab('personal', false);
  return { workspaceId: 'personal', tabs: [initialTab], activeTabId: initialTab.id };
}

export default function App() {
  const cloud = useCloudSync();
  const { settings } = cloud;
  const accent = ACCENT_THEMES[settings.accentColor];
  const initialSessionRef = useRef<ReturnType<typeof loadRestoredSession> | null>(null);
  if (!initialSessionRef.current) {
    initialSessionRef.current = loadRestoredSession();
  }

  const [workspaceId, setWorkspaceId] = useState<WorkspaceId>(initialSessionRef.current.workspaceId);
  const [tabs, setTabs] = useState<BrowserTab[]>(initialSessionRef.current.tabs);
  const [activeTabId, setActiveTabId] = useState<string>(initialSessionRef.current.activeTabId);
  const [splitTabId, setSplitTabId] = useState<string | null>(null);
  const [closedTabs, setClosedTabs] = useState<ClosedTabRecord[]>([]);

  // Desktop & Pro Tools State (Download Manager, Screenshot, Quick Translate, Mini-App Sidebar, Frameless & Auto-Update)
  const [downloads, setDownloads] = useState<DesktopDownloadItem[]>([]);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [quickTranslateText, setQuickTranslateText] = useState<string | null>(null);
  const [miniAppRailVisible, setMiniAppRailVisible] = useState(true);
  const [activeMiniApp, setActiveMiniApp] = useState<MiniAppId | null>(null);
  const [isWindowMaximized, setIsWindowMaximized] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<DesktopUpdateStatus | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);

  // Profiles, Compact Menu, Chrome-Style Settings & Taskbar Window Annotation State
  const [profiles, setProfiles] = useState<BrowserProfile[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    loadActiveProfileId(loadProfiles())
  );
  const [profileHubOpen, setProfileHubOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [windowLabelOpen, setWindowLabelOpen] = useState(false);
  const [windowLabel, setWindowLabel] = useState<string>(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('winLabel');
      if (fromUrl && fromUrl.trim()) return fromUrl.trim().slice(0, 48);
      return localStorage.getItem(WINDOW_LABEL_LOCAL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [windowLabelColor, setWindowLabelColor] = useState<BrowserProfile['color']>('blue');
  const [searchEngine, setSearchEngine] = useState<SearchEngineId>(() => {
    try {
      const saved = localStorage.getItem(SEARCH_ENGINE_LOCAL_KEY) as SearchEngineId | null;
      if (saved === 'google' || saved === 'duckduckgo' || saved === 'bing' || saved === 'kairo') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'google';
  });
  const [startupBehavior, setStartupBehavior] = useState<StartupBehavior>(() => {
    try {
      const saved = localStorage.getItem(STARTUP_BEHAVIOR_LOCAL_KEY);
      if (saved === 'newtab' || saved === 'specific' || saved === 'restore') return saved;
    } catch {
      // ignore
    }
    return 'restore';
  });
  const [startupUrls, setStartupUrls] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STARTUP_URLS_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((u): u is string => typeof u === 'string' && /^https?:\/\//i.test(u));
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[0],
    [profiles, activeProfileId]
  );

  // Breakthrough Power Features State (Media Downloader, Little Preview, URL Auto-Routing, Snippets/Clipboard, Extensions, Drop Shelf, QR, Auto-Refresh, Form Recovery, Boss Key)
  const [settingsInitialSection, setSettingsInitialSection] = useState<SettingsSectionId | undefined>(
    undefined
  );
  const [routingRules, setRoutingRules] = useState<UrlRoutingRule[]>(() => loadRoutingRules());
  const [snippets, setSnippets] = useState<SnippetItem[]>(() => loadSnippets());
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardEntry[]>(() =>
    loadClipboardHistory()
  );
  const [detectedMedia, setDetectedMedia] = useState<DetectedMediaItem[]>([]);
  const [mediaPopoverOpen, setMediaPopoverOpen] = useState(false);
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [littlePreviewUrl, setLittlePreviewUrl] = useState<string | null>(null);
  const [routingToast, setRoutingToast] = useState<string | null>(null);
  const [dropShelfItems, setDropShelfItems] = useState<DropShelfItem[]>(() => loadDropShelf());
  const [dropShelfOpen, setDropShelfOpen] = useState(false);
  const [formDrafts, setFormDrafts] = useState<FormDraftItem[]>(() => loadFormDrafts());
  const [pageToolsOpen, setPageToolsOpen] = useState(false);
  const [quickQr, setQuickQr] = useState<{ value: string; title?: string } | null>(null);
  const [bossKeyOpen, setBossKeyOpen] = useState(false);
  const [autoRefreshMap, setAutoRefreshMap] = useState<Record<string, AutoRefreshConfig>>({});
  const [autoRefreshNowMs, setAutoRefreshNowMs] = useState(() => Date.now());

  const [addressInput, setAddressInput] = useState('');
  const [omniboxFocused, setOmniboxFocused] = useState(false);
  const [sidePanel, setSidePanel] = useState<SidePanelMode>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [darkWeb, setDarkWeb] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [splitRatio, setSplitRatio] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [tabContextMenu, setTabContextMenu] = useState<{
    tabId: string;
    x: number;
    y: number;
  } | null>(null);
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);

  const [tabGroups, setTabGroups] = useState<TabGroup[]>([]);
  const [pipVideo, setPipVideo] = useState<PipVideoState | null>(null);
  const [storedPin, setStoredPin] = useState<StoredPinLock | null>(() => getStoredPinLock());
  const [isBrowserLocked, setIsBrowserLocked] = useState(false);

  const [readLater, setReadLater] = useState<ReadLaterItem[]>(() => {
    try {
      const raw = localStorage.getItem(READ_LATER_LOCAL_KEY);
      return raw ? (JSON.parse(raw) as ReadLaterItem[]) : [];
    } catch {
      return [];
    }
  });

  const [siteRules, setSiteRules] = useState<Record<string, SiteRule>>(() => {
    try {
      const raw = localStorage.getItem(SITE_RULES_LOCAL_KEY);
      return raw ? (JSON.parse(raw) as Record<string, SiteRule>) : {};
    } catch {
      return {};
    }
  });

  const [notes, setNotes] = useState<QuickNoteItem[]>(() => {
    try {
      const raw = localStorage.getItem(NOTES_LOCAL_KEY);
      return raw ? (JSON.parse(raw) as QuickNoteItem[]) : [];
    } catch {
      return [];
    }
  });

  const [highlights, setHighlights] = useState<WebHighlight[]>(() => {
    try {
      const raw = localStorage.getItem(HIGHLIGHTS_LOCAL_KEY);
      return raw ? (JSON.parse(raw) as WebHighlight[]) : [];
    } catch {
      return [];
    }
  });

  const [sessions, setSessions] = useState<SessionSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(SESSIONS_LOCAL_KEY);
      return raw ? (JSON.parse(raw) as SessionSnapshot[]) : [];
    } catch {
      return [];
    }
  });

  const omniboxRef = useRef<HTMLInputElement>(null);
  const mainViewportRef = useRef<HTMLElement>(null);

  useEffect(() => {
    localStorage.setItem(NOTES_LOCAL_KEY, JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem(READ_LATER_LOCAL_KEY, JSON.stringify(readLater));
  }, [readLater]);

  useEffect(() => {
    localStorage.setItem(SITE_RULES_LOCAL_KEY, JSON.stringify(siteRules));
  }, [siteRules]);

  useEffect(() => {
    localStorage.setItem(HIGHLIGHTS_LOCAL_KEY, JSON.stringify(highlights));
  }, [highlights]);

  useEffect(() => {
    localStorage.setItem(SESSIONS_LOCAL_KEY, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    saveActiveProfileId(activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    localStorage.setItem(SEARCH_ENGINE_LOCAL_KEY, searchEngine);
  }, [searchEngine]);

  useEffect(() => {
    localStorage.setItem(STARTUP_BEHAVIOR_LOCAL_KEY, startupBehavior);
  }, [startupBehavior]);

  useEffect(() => {
    saveRoutingRules(routingRules);
  }, [routingRules]);

  useEffect(() => {
    saveSnippets(snippets);
  }, [snippets]);

  useEffect(() => {
    saveClipboardHistory(clipboardHistory);
  }, [clipboardHistory]);

  // Auto-apply saved Per-Profile Proxy configs to Electron sessions on startup
  useEffect(() => {
    const desktop = getDesktopBridge();
    if (!desktop?.setProfileProxy) return;
    for (const prof of profiles) {
      if (prof.proxy?.enabled && prof.proxy.host && prof.proxy.port) {
        void desktop.setProfileProxy(prof.partition, prof.proxy);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Capture copied text into Clipboard Vault & support Shift+Click Little Preview in Web mode
  useEffect(() => {
    const onCopy = () => {
      const text = window.getSelection()?.toString().trim();
      if (!text || text.length < 2) return;
      setClipboardHistory((prev) => {
        const deduped = prev.filter((item) => item.text !== text);
        return [
          {
            id: createSafeId('clip'),
            text: text.slice(0, 2000),
            copiedAtMs: Date.now(),
          },
          ...deduped,
        ].slice(0, 30);
      });
    };
    const onShiftLinkClick = (e: MouseEvent) => {
      if (!e.shiftKey || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (anchor?.href && /^https?:\/\//i.test(anchor.href)) {
        e.preventDefault();
        e.stopPropagation();
        setLittlePreviewUrl(anchor.href);
      }
    };
    document.addEventListener('copy', onCopy);
    document.addEventListener('click', onShiftLinkClick, true);
    return () => {
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('click', onShiftLinkClick, true);
    };
  }, []);

  // Link signed-in Google account metadata to active browser profile
  useEffect(() => {
    if (!cloud.user?.email) return;
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === activeProfileId
          ? {
              ...p,
              linkedEmail: cloud.user!.email,
              photoURL: cloud.user!.photoURL || p.photoURL || null,
            }
          : p
      )
    );
  }, [cloud.user?.email, cloud.user?.photoURL, activeProfileId]);

  // Automatic Session Persistence: restore open non-incognito tabs next time Kairo opens
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const persistable: PersistedTabSnapshot[] = tabs
          .filter(
            (t) =>
              !t.isIncognito &&
              (t.url === 'kairo://newtab' ||
                t.url === 'kairo://settings' ||
                /^https?:\/\//i.test(t.url))
          )
          .slice(0, 20)
          .map((t) => ({
            id: t.id,
            workspaceId: t.workspaceId,
            title: t.title,
            url: t.url,
            faviconUrl: t.faviconUrl,
            isPinned: t.isPinned,
            groupId: t.groupId,
          }));
        localStorage.setItem(
          LAST_SESSION_LOCAL_KEY,
          JSON.stringify({ workspaceId, activeTabId, tabs: persistable })
        );
      } catch {
        // ignore quota errors
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [tabs, activeTabId, workspaceId]);

  // Sync theme class (.dark) and battery-saver class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('battery-saver', settings.batterySaver);
  }, [settings.batterySaver]);

  const workspaceTabs = useMemo(
    () => tabs.filter((t) => t.workspaceId === workspaceId),
    [tabs, workspaceId]
  );

  const activeTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) || workspaceTabs[0] || tabs[0];
  }, [tabs, activeTabId, workspaceTabs]);

  const splitTab = useMemo(() => {
    if (!splitTabId || splitTabId === activeTab.id) return null;
    return tabs.find((t) => t.id === splitTabId) || null;
  }, [tabs, splitTabId, activeTab.id]);

  // Keep omnibox synced with active tab URL & sync Taskbar Window Title + Windows Overlay Badge!
  useEffect(() => {
    if (!activeTab) return;
    if (activeTab.url === 'kairo://newtab' || activeTab.url === 'veloce://newtab') {
      setAddressInput('');
    } else if (
      activeTab.url.startsWith('kairo://search?q=') ||
      activeTab.url.startsWith('veloce://search?q=')
    ) {
      setAddressInput(activeTab.searchQuery || '');
    } else {
      setAddressInput(activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url, activeTab?.searchQuery]);

  useEffect(() => {
    const cleanLabel = windowLabel.trim();
    const tabTitle = activeTab?.title || 'Tab mới';
    const fullTitle = cleanLabel
      ? `[${cleanLabel}] ${tabTitle} — ${BRAND_NAME}`
      : `${tabTitle} — ${BRAND_NAME} (${activeProfile.name})`;
    document.title = fullTitle;

    const desktop = getDesktopBridge();
    if (desktop?.setWindowMeta) {
      const badgeLabel = cleanLabel || (activeProfile.id !== 'profile-personal' ? activeProfile.name : '');
      const badgeColor = cleanLabel ? windowLabelColor : activeProfile.color;
      const badgeDataUrl = badgeLabel ? buildTaskbarBadgeDataUrl(badgeLabel, badgeColor) : null;
      void desktop.setWindowMeta({
        title: fullTitle,
        label: badgeLabel || BRAND_NAME,
        badgeDataUrl,
      });
    }
  }, [windowLabel, windowLabelColor, activeTab?.title, activeProfile.id, activeProfile.name, activeProfile.color]);

  // Auto-hibernation timer for inactive background tabs
  useEffect(() => {
    const interval = window.setInterval(() => {
      const thresholdMs =
        (settings.batterySaver
          ? Math.max(1, settings.sleepAfterMinutes / 2)
          : settings.sleepAfterMinutes) * 60_000;
      const now = Date.now();
      setTabs((prev) =>
        prev.map((tab) => {
          if (
            tab.id === activeTab.id ||
            tab.id === splitTabId ||
            tab.isSleeping ||
            tab.url === 'kairo://newtab'
          ) {
            return tab;
          }
          if (now - tab.lastActiveAt >= thresholdMs) {
            return { ...tab, isSleeping: true };
          }
          return tab;
        })
      );
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [activeTab.id, splitTabId, settings.batterySaver, settings.sleepAfterMinutes]);

  // Sync device session metadata when active tab changes (never incognito)
  useEffect(() => {
    if (!cloud.user || !cloud.accountReady || activeTab.isIncognito) return;
    const timer = window.setTimeout(() => {
      void cloud.syncDeviceState(
        tabs.filter((t) => !t.isIncognito).length,
        activeTab.title,
        activeTab.url
      );
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    cloud.user,
    cloud.accountReady,
    activeTab.title,
    activeTab.url,
    activeTab.isIncognito,
    tabs.length,
    cloud.syncDeviceState,
  ]);

  // Silent background prefetch on hover (120ms debounce + deduplication)
  const prefetchUrl = useCallback(
    (rawUrl: string) => {
      if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) return;
      const desktop = getDesktopBridge();
      if (desktop) {
        void desktop.preconnect?.(rawUrl, workspaceId);
        return;
      }
      const targetDomain = extractDomain(rawUrl);
      const effectiveAdBlock =
        (targetDomain && siteRules[targetDomain]?.adBlockLevel) || settings.adBlockLevel;
      scheduleHoverPrefetch(rawUrl, {
        adBlockLevel: effectiveAdBlock,
        httpsOnly: settings.httpsOnly,
        antiFingerprint: settings.antiFingerprint,
        liteMode: Boolean(settings.liteMode),
      });
    },
    [
      workspaceId,
      siteRules,
      settings.adBlockLevel,
      settings.httpsOnly,
      settings.antiFingerprint,
      settings.liteMode,
    ]
  );

  // Core Fast Navigation Engine (Stale-While-Revalidate instant cache + Lite Mode + Per-Site Rules)
  const navigateTab = useCallback(
    async (
      tabId: string,
      rawInput: string,
      options?: { pushHistory?: boolean; bypassCache?: boolean; preferredRenderMode?: RenderMode }
    ) => {
      const pushHistory = options?.pushHistory ?? true;
      const trimmedLower = rawInput.trim().toLowerCase();

      // Built-in Chrome-style Browser Settings page (kairo://settings)
      if (trimmedLower === 'kairo://settings' || trimmedLower === 'chrome://settings') {
        setTabs((prev) =>
          prev.map((tab) => {
            if (tab.id !== tabId) return tab;
            const nextStack = pushHistory
              ? [...tab.historyStack.slice(0, tab.historyIndex + 1), 'kairo://settings']
              : tab.historyStack;
            return {
              ...tab,
              title: 'Cài đặt — Kairo',
              url: 'kairo://settings',
              faviconUrl: null,
              isSleeping: false,
              isLoading: false,
              error: null,
              historyStack: nextStack,
              historyIndex: pushHistory ? nextStack.length - 1 : tab.historyIndex,
              pageContent: null,
              searchResults: null,
              searchQuery: null,
              lastActiveAt: Date.now(),
            };
          })
        );
        return;
      }

      const normalized = normalizeOmniboxInput(rawInput);

      const targetDomain = normalized.type === 'url' ? extractDomain(normalized.target) : '';

      const buildSearchUrl = (queryText: string) => {
        const q = encodeURIComponent(queryText);
        if (searchEngine === 'duckduckgo') return `https://duckduckgo.com/?q=${q}`;
        if (searchEngine === 'bing') return `https://www.bing.com/search?q=${q}`;
        return `https://www.google.com/search?q=${q}`;
      };

      const searchEngineTitle =
        searchEngine === 'duckduckgo'
          ? 'DuckDuckGo'
          : searchEngine === 'bing'
          ? 'Bing'
          : 'Google';

      // Auto-Routing Rules: automatically switch to the matching Browser Profile & cookie container!
      if (normalized.type === 'url') {
        const matchedRule = matchUrlRoutingRule(normalized.target, routingRules);
        if (matchedRule && matchedRule.profileId !== activeProfileId) {
          const targetProf = profiles.find((p) => p.id === matchedRule.profileId);
          if (targetProf) {
            setActiveProfileId(targetProf.id);
            setWorkspaceId(targetProf.workspaceId);
            cloud.updateSettings({ accentColor: targetProf.color });
            setTabs((prev) =>
              prev.map((t) =>
                t.id === tabId ? { ...t, workspaceId: targetProf.workspaceId } : t
              )
            );
            setRoutingToast(
              `Tự động chuyển sang hồ sơ “${targetProf.name}” (${matchedRule.pattern})`
            );
            window.setTimeout(() => setRoutingToast(null), 3500);
          }
        }
      }

      // Native Electron Desktop Fast-Path: open 100% of websites & selected Search Engine directly in real Chromium <webview>!
      if (
        isElectronDesktop() &&
        (normalized.type === 'url' || (normalized.type === 'search' && searchEngine !== 'kairo')) &&
        options?.preferredRenderMode !== 'reader' &&
        options?.preferredRenderMode !== 'clean'
      ) {
        const desktopUrl =
          normalized.type === 'search' ? buildSearchUrl(normalized.target) : normalized.target;
        const desktopDomain = extractDomain(desktopUrl);
        const desktopTitle =
          normalized.type === 'search'
            ? `${normalized.target} - ${searchEngineTitle}`
            : desktopDomain || desktopUrl;
        let isTabIncognito = false;
        setTabs((prev) =>
          prev.map((tab) => {
            if (tab.id !== tabId) return tab;
            isTabIncognito = tab.isIncognito;
            const nextStack = pushHistory
              ? [...tab.historyStack.slice(0, tab.historyIndex + 1), desktopUrl]
              : tab.historyStack;
            const nextIndex = pushHistory ? nextStack.length - 1 : tab.historyIndex;
            return {
              ...tab,
              title: desktopTitle,
              url: desktopUrl,
              faviconUrl: desktopDomain
                ? `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(desktopDomain)}`
                : null,
              renderMode: 'live',
              isSleeping: false,
              isLoading: true,
              error: null,
              historyStack: nextStack,
              historyIndex: nextIndex,
              pageContent: null,
              searchResults: null,
              searchQuery: null,
              lastActiveAt: Date.now(),
            };
          })
        );
        if (!isTabIncognito && desktopDomain) {
          void cloud.recordHistory({
            title: desktopTitle,
            url: desktopUrl,
            domain: desktopDomain,
            adsBlockedCount: 0,
            loadTimeMs: 1,
          });
        }
        return;
      }

      const effectiveAdBlock =
        (targetDomain && siteRules[targetDomain]?.adBlockLevel) || settings.adBlockLevel;
      const fetchOpts = {
        adBlockLevel: effectiveAdBlock,
        httpsOnly: settings.httpsOnly,
        antiFingerprint: settings.antiFingerprint,
        liteMode: Boolean(settings.liteMode),
      };

      // Instant Stale-While-Revalidate client cache hit (~0-4ms render!)
      const cachedHit =
        normalized.type === 'url' && !options?.bypassCache
          ? getCachedPage(normalized.target, fetchOpts)
          : null;

      if (cachedHit) {
        const data = cachedHit.data;
        const preferredMode: RenderMode =
          options?.preferredRenderMode || (data.canEmbedDirect ? 'live' : 'clean');
        let isTabIncognito = false;

        setTabs((prev) =>
          prev.map((tab) => {
            if (tab.id !== tabId) return tab;
            isTabIncognito = tab.isIncognito;
            const nextStack = pushHistory
              ? [...tab.historyStack.slice(0, tab.historyIndex + 1), data.finalUrl || normalized.target]
              : tab.historyStack;
            const nextIndex = pushHistory ? nextStack.length - 1 : tab.historyIndex;
            return {
              ...tab,
              title: data.title || data.domain,
              url: data.finalUrl || normalized.target,
              faviconUrl: data.faviconUrl,
              renderMode: preferredMode,
              isSleeping: false,
              isLoading: false,
              error: null,
              historyStack: nextStack,
              historyIndex: nextIndex,
              pageContent: data,
              searchResults: null,
              searchQuery: null,
              adsBlockedCount: data.adsBlockedCount || 0,
              lastActiveAt: Date.now(),
            };
          })
        );

        if (!isTabIncognito) {
          void cloud.recordHistory({
            title: data.title || data.domain,
            url: data.finalUrl || normalized.target,
            domain: data.domain,
            adsBlockedCount: data.adsBlockedCount || 0,
            loadTimeMs: data.loadTimeMs || 3,
          });
        }

        // If cached copy is stale (>45s), silently revalidate fresh content in background!
        if (cachedHit.isStale) {
          void fetchPageDeduplicated(normalized.target, fetchOpts, true)
            .then((fresh) => {
              setTabs((prev) =>
                prev.map((t) =>
                  t.id === tabId && t.url === (data.finalUrl || normalized.target)
                    ? {
                        ...t,
                        title: fresh.title || fresh.domain,
                        pageContent: fresh,
                        adsBlockedCount: fresh.adsBlockedCount || 0,
                      }
                    : t
                )
              );
            })
            .catch(() => {
              // ignore background refresh error
            });
        }
        return;
      }

      // Immediate loading & history update
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== tabId) return tab;
          const nextStack = pushHistory
            ? [...tab.historyStack.slice(0, tab.historyIndex + 1), normalized.target]
            : tab.historyStack;
          const nextIndex = pushHistory ? nextStack.length - 1 : tab.historyIndex;

          if (normalized.type === 'newtab') {
            return {
              ...tab,
              title: tab.isIncognito ? 'Tab Ẩn danh mới' : 'Tab mới',
              url: 'kairo://newtab',
              faviconUrl: null,
              isSleeping: false,
              isLoading: false,
              error: null,
              historyStack: nextStack,
              historyIndex: nextIndex,
              pageContent: null,
              searchResults: null,
              searchQuery: null,
              adsBlockedCount: 0,
              lastActiveAt: Date.now(),
            };
          }

          return {
            ...tab,
            url: normalized.target,
            title:
              normalized.type === 'search'
                ? `${normalized.query} — Tìm kiếm`
                : extractDomain(normalized.target),
            isSleeping: false,
            isLoading: true,
            error: null,
            historyStack: nextStack,
            historyIndex: nextIndex,
            searchQuery: normalized.query ?? null,
            lastActiveAt: Date.now(),
          };
        })
      );

      if (normalized.type === 'newtab') return;

      // Ad-Free Search
      if (normalized.type === 'search' && normalized.query) {
        try {
          const resp = await fetch(`/api/search?q=${encodeURIComponent(normalized.query)}`);
          const data = (await resp.json()) as {
            results?: SearchResultItem[];
            adsBlockedCount?: number;
            loadTimeMs?: number;
            error?: string;
          };
          if (!resp.ok) {
            throw new Error(data.error || 'Tìm kiếm thất bại.');
          }
          const blocked = data.adsBlockedCount || 0;
          cloud.incrementAdsBlocked(blocked);

          setTabs((prev) =>
            prev.map((tab) =>
              tab.id === tabId
                ? {
                    ...tab,
                    isLoading: false,
                    error: null,
                    pageContent: null,
                    searchResults: data.results || [],
                    searchQuery: normalized.query || '',
                    searchLoadTimeMs: data.loadTimeMs ?? 40,
                    adsBlockedCount: blocked,
                  }
                : tab
            )
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Không thể thực hiện tìm kiếm.';
          setTabs((prev) =>
            prev.map((tab) =>
              tab.id === tabId ? { ...tab, isLoading: false, error: message } : tab
            )
          );
        }
        return;
      }

      // Live Webpage Fetch via Deduplicated SSRF-Protected Ad-Blocking Engine + Gzip
      try {
        const data = await fetchPageDeduplicated(
          normalized.target,
          fetchOpts,
          Boolean(options?.bypassCache)
        );

        cloud.incrementAdsBlocked(data.adsBlockedCount || 0);

        // Automatically pick Live Native mode for embeddable apps or Clean Web for XFO-blocked sites
        const autoMode: RenderMode =
          options?.preferredRenderMode || (data.canEmbedDirect ? 'live' : 'clean');

        let isTabIncognito = false;
        setTabs((prev) =>
          prev.map((tab) => {
            if (tab.id !== tabId) return tab;
            isTabIncognito = tab.isIncognito;
            return {
              ...tab,
              title: data.title || data.domain,
              url: data.finalUrl || normalized.target,
              faviconUrl: data.faviconUrl,
              renderMode: autoMode,
              isLoading: false,
              error: null,
              pageContent: data,
              searchResults: null,
              searchQuery: null,
              adsBlockedCount: data.adsBlockedCount || 0,
              lastActiveAt: Date.now(),
            };
          })
        );

        if (!isTabIncognito) {
          void cloud.recordHistory({
            title: data.title || data.domain,
            url: data.finalUrl || normalized.target,
            domain: data.domain,
            adsBlockedCount: data.adsBlockedCount || 0,
            loadTimeMs: data.loadTimeMs || 0,
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Không thể kết nối đến trang web.';
        setTabs((prev) =>
          prev.map((tab) =>
            tab.id === tabId ? { ...tab, isLoading: false, error: message } : tab
          )
        );
      }
    },
    [
      siteRules,
      searchEngine,
      routingRules,
      profiles,
      activeProfileId,
      settings.adBlockLevel,
      settings.httpsOnly,
      settings.antiFingerprint,
      cloud.incrementAdsBlocked,
      cloud.recordHistory,
      cloud.updateSettings,
    ]
  );

  // Tab lifecycle helpers
  const createNewTab = useCallback(
    (isIncognito = false, initialUrl?: string) => {
      const next = createInitialTab(workspaceId, isIncognito);
      setTabs((prev) => [...prev, next]);
      setActiveTabId(next.id);
      if (initialUrl) {
        void navigateTab(next.id, initialUrl);
      } else {
        window.setTimeout(() => omniboxRef.current?.focus(), 30);
      }
    },
    [workspaceId, navigateTab]
  );

  const closeTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        const target = prev.find((t) => t.id === tabId);
        if (target && !target.isIncognito && target.url !== 'kairo://newtab') {
          setClosedTabs((old) => [
            {
              title: target.title,
              url: target.url,
              workspaceId: target.workspaceId,
              closedAt: Date.now(),
            },
            ...old.slice(0, 9),
          ]);
        }

        const remaining = prev.filter((t) => t.id !== tabId);
        if (remaining.length === 0) {
          const fresh = createInitialTab(workspaceId, false);
          setActiveTabId(fresh.id);
          setSplitTabId(null);
          return [fresh];
        }
        if (splitTabId === tabId) {
          setSplitTabId(null);
        }
        if (activeTabId === tabId) {
          const inWorkspace = remaining.filter((t) => t.workspaceId === workspaceId);
          const nextActive = inWorkspace[inWorkspace.length - 1] || remaining[remaining.length - 1];
          setActiveTabId(nextActive.id);
          setWorkspaceId(nextActive.workspaceId);
        }
        return remaining;
      });
    },
    [activeTabId, splitTabId, workspaceId]
  );

  const reopenClosedTab = useCallback(() => {
    setClosedTabs((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      const reopened = createInitialTab(latest.workspaceId, false);
      setTabs((cur) => [...cur, reopened]);
      setWorkspaceId(latest.workspaceId);
      setActiveTabId(reopened.id);
      void navigateTab(reopened.id, latest.url);
      return rest;
    });
  }, [navigateTab]);

  const selectTab = useCallback((tabId: string) => {
    setActiveTabId(tabId);
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId ? { ...t, isSleeping: false, lastActiveAt: Date.now() } : t
      )
    );
  }, []);

  const switchWorkspace = useCallback(
    (nextWorkspace: WorkspaceId) => {
      setWorkspaceId(nextWorkspace);
      const existing = tabs.filter((t) => t.workspaceId === nextWorkspace);
      if (existing.length > 0) {
        setActiveTabId(existing[0].id);
      } else {
        const created = createInitialTab(nextWorkspace, false);
        setTabs((prev) => [...prev, created]);
        setActiveTabId(created.id);
      }
    },
    [tabs]
  );

  // Open Chrome-style kairo://settings tab (reuses existing Settings tab if already open)
  const openSettingsTab = useCallback(
    (section?: string) => {
      if (section) {
        setSettingsInitialSection(section as SettingsSectionId);
      }
      const existing = tabs.find((t) => t.url === 'kairo://settings');
      if (existing) {
        setWorkspaceId(existing.workspaceId);
        setActiveTabId(existing.id);
        return;
      }
      const next = createInitialTab(workspaceId, false);
      setTabs((prev) => [...prev, next]);
      setActiveTabId(next.id);
      void navigateTab(next.id, 'kairo://settings');
    },
    [tabs, workspaceId, navigateTab]
  );

  // Per-Profile Proxy, URL Auto-Routing & Snippets Handlers
  const handleUpdateProfileProxy = useCallback(
    async (profileId: string, proxy: ProfileProxyConfig) => {
      let targetPartition = '';
      setProfiles((prev) =>
        prev.map((p) => {
          if (p.id !== profileId) return p;
          targetPartition = p.partition;
          return { ...p, proxy };
        })
      );
      const desktop = getDesktopBridge();
      const matched = targetPartition || profiles.find((p) => p.id === profileId)?.partition;
      if (desktop?.setProfileProxy && matched) {
        await desktop.setProfileProxy(matched, proxy);
      }
    },
    [profiles]
  );

  const handleAddRoutingRule = useCallback(
    (input: { pattern: string; profileId: string; note?: string }) => {
      setRoutingRules((prev) => [
        {
          id: createSafeId('rule'),
          pattern: input.pattern,
          profileId: input.profileId,
          enabled: true,
          note: input.note,
        },
        ...prev,
      ]);
    },
    []
  );

  const handleToggleRoutingRule = useCallback((id: string) => {
    setRoutingRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  }, []);

  const handleDeleteRoutingRule = useCallback((id: string) => {
    setRoutingRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleAddSnippet = useCallback(
    (input: {
      shortcut: string;
      title: string;
      content: string;
      category: SnippetItem['category'];
    }) => {
      setSnippets((prev) => [
        {
          id: createSafeId('snip'),
          shortcut: input.shortcut,
          title: input.title,
          content: input.content,
          category: input.category,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    },
    []
  );

  const handleDeleteSnippet = useCallback((id: string) => {
    setSnippets((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleCaptureClipboardNow = useCallback(async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) return;
      setClipboardHistory((prev) => {
        const deduped = prev.filter((c) => c.text !== text);
        return [
          {
            id: createSafeId('clip'),
            text: text.slice(0, 2000),
            copiedAtMs: Date.now(),
            sourceDomain: activeTab.url.startsWith('http') ? extractDomain(activeTab.url) : undefined,
          },
          ...deduped,
        ].slice(0, 30);
      });
    } catch {
      // clipboard permission denied
    }
  }, [activeTab.url]);

  const handleInsertSnippetIntoPage = useCallback(
    (text: string) => {
      if (isElectronDesktop() && activeTab.renderMode === 'live' && /^https?:\/\//i.test(activeTab.url)) {
        dispatchWebViewCommand(activeTab.id, 'insertText', text);
      }
    },
    [activeTab.id, activeTab.renderMode, activeTab.url]
  );

  // Multi-profile management (each profile has its own isolated Electron cookie partition)
  const handleSelectProfile = useCallback(
    (profileId: string) => {
      const target = profiles.find((p) => p.id === profileId);
      if (!target) return;
      setActiveProfileId(target.id);
      switchWorkspace(target.workspaceId);
      cloud.updateSettings({ accentColor: target.color });
    },
    [profiles, switchWorkspace, cloud.updateSettings]
  );

  const handleCreateProfile = useCallback(
    (input: { name: string; subtitle: string; color: BrowserProfile['color'] }) => {
      const id = `profile-${Date.now().toString(36)}`;
      const cleanName = input.name.trim() || 'Hồ sơ mới';
      const created: BrowserProfile = {
        id,
        name: cleanName,
        subtitle: input.subtitle.trim() || 'Không gian tách cookie riêng',
        color: input.color,
        avatarText: getInitials(cleanName),
        workspaceId: 'work',
        partition: `persist:kairo-${id}`,
        createdAtMs: Date.now(),
      };
      setProfiles((prev) => [...prev, created]);
      setActiveProfileId(created.id);
      cloud.updateSettings({ accentColor: created.color });
    },
    [cloud.updateSettings]
  );

  const handleUpdateProfile = useCallback(
    (
      profileId: string,
      patch: Partial<Pick<BrowserProfile, 'name' | 'subtitle' | 'color'>>
    ) => {
      setProfiles((prev) =>
        prev.map((p) => {
          if (p.id !== profileId) return p;
          const nextName = patch.name !== undefined ? patch.name.trim() || p.name : p.name;
          return {
            ...p,
            ...patch,
            name: nextName,
            avatarText: patch.name !== undefined ? getInitials(nextName) : p.avatarText,
          };
        })
      );
      if (profileId === activeProfileId && patch.color) {
        cloud.updateSettings({ accentColor: patch.color });
      }
    },
    [activeProfileId, cloud.updateSettings]
  );

  const handleDeleteProfile = useCallback(
    (profileId: string) => {
      setProfiles((prev) => {
        if (prev.length <= 1) return prev;
        const remaining = prev.filter((p) => p.id !== profileId);
        if (profileId === activeProfileId && remaining.length > 0) {
          setActiveProfileId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeProfileId]
  );

  const handleSaveWindowLabel = useCallback(
    (nextLabel: string, nextColor: BrowserProfile['color']) => {
      const cleaned = nextLabel.trim().slice(0, 48);
      setWindowLabel(cleaned);
      setWindowLabelColor(nextColor);
      try {
        if (cleaned) localStorage.setItem(WINDOW_LABEL_LOCAL_KEY, cleaned);
        else localStorage.removeItem(WINDOW_LABEL_LOCAL_KEY);
      } catch {
        // ignore storage quota
      }
    },
    []
  );

  const handleOpenNewWindow = useCallback((newWinLabel?: string) => {
    const desktop = getDesktopBridge();
    if (desktop?.openNewWindow) {
      void desktop.openNewWindow(newWinLabel || undefined);
      return;
    }
    if (newWinLabel) {
      setWindowLabel(newWinLabel.trim().slice(0, 48));
    }
  }, []);

  const wipeIncognitoTabs = useCallback(() => {
    setTabs((prev) => {
      const normalTabs = prev.filter((t) => !t.isIncognito);
      if (normalTabs.length === 0) {
        const fresh = createInitialTab(workspaceId, false);
        setActiveTabId(fresh.id);
        setSplitTabId(null);
        return [fresh];
      }
      if (activeTab.isIncognito) {
        setActiveTabId(normalTabs[normalTabs.length - 1].id);
      }
      return normalTabs;
    });
  }, [activeTab.isIncognito, workspaceId]);

  const handleToggleSplitView = useCallback(() => {
    if (splitTabId) {
      setSplitTabId(null);
      return;
    }
    const candidate = workspaceTabs.find((t) => t.id !== activeTab.id);
    if (candidate) {
      setSplitTabId(candidate.id);
    } else {
      const fresh = createInitialTab(workspaceId, activeTab.isIncognito);
      setTabs((prev) => [...prev, fresh]);
      setSplitTabId(fresh.id);
    }
  }, [splitTabId, workspaceTabs, activeTab.id, activeTab.isIncognito, workspaceId]);

  const swapSplitPanes = useCallback(() => {
    if (!splitTabId) return;
    const prevActive = activeTab.id;
    setActiveTabId(splitTabId);
    setSplitTabId(prevActive);
  }, [activeTab.id, splitTabId]);

  const sleepBackgroundTabs = useCallback(() => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id !== activeTab.id && t.id !== splitTabId && t.url !== 'kairo://newtab'
          ? { ...t, isSleeping: true }
          : t
      )
    );
  }, [activeTab.id, splitTabId]);

  const toggleTabSleep = useCallback((tabId: string) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId ? { ...t, isSleeping: !t.isSleeping, lastActiveAt: Date.now() } : t
      )
    );
  }, []);

  const toggleTabPin = useCallback((tabId: string) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === tabId ? { ...t, isPinned: !t.isPinned } : t))
    );
  }, []);

  const duplicateTab = useCallback(
    (tabId: string) => {
      const source = tabs.find((t) => t.id === tabId);
      if (!source) return;
      const cloned: BrowserTab = {
        ...source,
        id: createSafeId('tab'),
        isPinned: false,
        isSleeping: false,
        lastActiveAt: Date.now(),
      };
      setTabs((prev) => [...prev, cloned]);
      setActiveTabId(cloned.id);
    },
    [tabs]
  );

  const closeOtherTabs = useCallback(
    (keepTabId: string) => {
      setTabs((prev) => {
        const kept = prev.filter((t) => t.id === keepTabId || t.isPinned || t.workspaceId !== workspaceId);
        return kept.length > 0 ? kept : prev;
      });
      setActiveTabId(keepTabId);
      if (splitTabId && splitTabId !== keepTabId) {
        setSplitTabId(null);
      }
    },
    [workspaceId, splitTabId]
  );

  const syncDesktopTabMeta = useCallback(
    (
      tabId: string,
      patch: { url?: string; title?: string; faviconUrl?: string; isLoading?: boolean }
    ) => {
      setTabs((prev) => {
        const target = prev.find((t) => t.id === tabId);
        if (!target) return prev;
        const nextUrl = patch.url || target.url;
        const nextTitle = patch.title || target.title;
        const nextFavicon = patch.faviconUrl || target.faviconUrl;
        const nextLoading = patch.isLoading ?? target.isLoading;
        const historyChanged = Boolean(patch.url && patch.url !== target.historyStack[target.historyIndex]);
        if (
          nextUrl === target.url &&
          nextTitle === target.title &&
          nextFavicon === target.faviconUrl &&
          nextLoading === target.isLoading &&
          !historyChanged
        ) {
          return prev;
        }
        return prev.map((t) => {
          if (t.id !== tabId) return t;
          const nextStack = historyChanged
            ? [...t.historyStack.slice(0, t.historyIndex + 1), patch.url!]
            : t.historyStack;
          const nextIndex = historyChanged ? nextStack.length - 1 : t.historyIndex;
          return {
            ...t,
            url: nextUrl,
            title: nextTitle,
            faviconUrl: nextFavicon,
            isLoading: nextLoading,
            historyStack: nextStack,
            historyIndex: nextIndex,
          };
        });
      });
    },
    []
  );

  // Electron Desktop: sync AdBlock level, handle <webview> target="_blank" new tabs & live blocked counter
  useEffect(() => {
    const desktop = getDesktopBridge();
    if (!desktop) return;
    void desktop.setAdBlockLevel(settings.adBlockLevel);
  }, [settings.adBlockLevel]);

  useEffect(() => {
    const desktop = getDesktopBridge();
    if (!desktop) return;
    const unsubOpen = desktop.onOpenTab((url) => {
      const nextTab = createInitialTab(workspaceId, false);
      setTabs((prev) => [...prev, nextTab]);
      setActiveTabId(nextTab.id);
      void navigateTab(nextTab.id, url);
    });
    const unsubAd = desktop.onAdBlocked((payload) => {
      const delta = typeof payload?.delta === 'number' ? payload.delta : 1;
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabId ? { ...t, adsBlockedCount: (t.adsBlockedCount || 0) + delta } : t
        )
      );
    });
    const unsubDownload = desktop.onDownloadUpdated?.((item) => {
      setDownloads((prev) => {
        const exists = prev.some((d) => d.id === item.id);
        if (!exists) {
          setDownloadsOpen(true);
          return [item, ...prev].slice(0, 30);
        }
        return prev.map((d) => (d.id === item.id ? item : d));
      });
    });
    const unsubTranslate = desktop.onQuickTranslate?.((text) => {
      setQuickTranslateText(text);
    });
    const unsubMax = desktop.onWindowMaximized?.((isMax) => {
      setIsWindowMaximized(isMax);
    });
    const unsubUpdate = desktop.onUpdateStatus?.((status) => {
      setUpdateStatus(status);
      if (status.status === 'downloaded' || status.status === 'release-available') {
        setUpdateBannerDismissed(false);
      }
    });
    const unsubMedia = desktop.onMediaDetected?.((media) => {
      setDetectedMedia((prev) => {
        if (prev.some((m) => m.url === media.url)) return prev;
        return [
          {
            id: createSafeId('med'),
            url: media.url,
            title: media.title,
            type: media.type,
            mime: media.mime,
            sizeBytes: media.sizeBytes,
            pageUrl: media.pageUrl,
            detectedAtMs: Date.now(),
          },
          ...prev,
        ].slice(0, 20);
      });
    });
    const unsubPreview = desktop.onLittlePreview?.((previewUrl) => {
      setLittlePreviewUrl(previewUrl);
    });
    void desktop.windowControl?.('isMaximized').then((res) => {
      if (res && typeof res.isMaximized === 'boolean') setIsWindowMaximized(res.isMaximized);
    });

    return () => {
      unsubOpen();
      unsubAd();
      unsubDownload?.();
      unsubTranslate?.();
      unsubMax?.();
      unsubUpdate?.();
      unsubMedia?.();
      unsubPreview?.();
    };
  }, [workspaceId, activeTabId, navigateTab]);

  // Hydrate restored Web-mode active tab if loaded from previous session (Electron loads <webview> automatically)
  const hydratedInitialRef = useRef(false);
  useEffect(() => {
    if (hydratedInitialRef.current) return;
    hydratedInitialRef.current = true;
    if (!isElectronDesktop() && /^https?:\/\//i.test(activeTab.url) && !activeTab.pageContent) {
      void navigateTab(activeTab.id, activeTab.url, { pushHistory: false });
    }
  }, [activeTab.id, activeTab.url, activeTab.pageContent, navigateTab]);

  const handleCaptureScreenshot = useCallback(async () => {
    if (isCapturing) return;
    setIsCapturing(true);
    try {
      const desktop = getDesktopBridge();
      const rect = mainViewportRef.current?.getBoundingClientRect();
      if (desktop?.captureScreenshot) {
        const res = await desktop.captureScreenshot(
          rect
            ? {
                x: Math.round(rect.left),
                y: Math.round(rect.top),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              }
            : undefined
        );
        if (res.ok && res.dataUrl) {
          setScreenshotDataUrl(res.dataUrl);
        }
        return;
      }

      // Clean Web fallback: render an instant visual summary card PNG of the current page
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0B1120';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(48, 48, canvas.width - 96, canvas.height - 96);
        ctx.fillStyle = '#38BDF8';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('Kairo Browser — Quick Snapshot', 92, 128);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 38px sans-serif';
        ctx.fillText((activeTab.title || 'Trang hiện tại').slice(0, 56), 92, 210);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '22px monospace';
        ctx.fillText(activeTab.url.slice(0, 84), 92, 268);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '22px sans-serif';
        ctx.fillText(
          'Mẹo: Cài Kairo Desktop (.exe / .dmg) để chụp trực tiếp toàn bộ giao diện trang web gốc.',
          92,
          360
        );
        setScreenshotDataUrl(canvas.toDataURL('image/png'));
      }
    } finally {
      setIsCapturing(false);
    }
  }, [isCapturing, activeTab.title, activeTab.url]);

  const handleDownloadAction = useCallback(
    (action: 'open' | 'show-in-folder' | 'cancel', item: DesktopDownloadItem) => {
      const desktop = getDesktopBridge();
      if (!desktop?.downloadAction) return;
      void desktop.downloadAction({ action, id: item.id, savePath: item.savePath });
    },
    []
  );

  const toggleRenderMode = useCallback(
    (tabId: string, mode: RenderMode) => {
      const target = tabs.find((t) => t.id === tabId);
      setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, renderMode: mode } : t)));
      if (
        isElectronDesktop() &&
        target &&
        (mode === 'reader' || mode === 'clean') &&
        /^https?:\/\//i.test(target.url) &&
        target.pageContent?.finalUrl !== target.url
      ) {
        void navigateTab(tabId, target.url, { pushHistory: false, preferredRenderMode: mode });
      }
    },
    [tabs, navigateTab]
  );

  // Tab Group actions (Color groups + Auto-Group by Domain)
  const assignTabColorGroup = useCallback(
    (tabId: string, color: TabGroupColor | null) => {
      if (!color) {
        setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, groupId: null } : t)));
        return;
      }
      let group = tabGroups.find((g) => g.color === color);
      if (!group) {
        group = {
          id: createSafeId('grp'),
          label: TAB_GROUP_STYLES[color].name,
          color,
          collapsed: false,
        };
        setTabGroups((prev) => [...prev, group!]);
      }
      const targetGroupId = group.id;
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, groupId: targetGroupId } : t))
      );
    },
    [tabGroups]
  );

  const toggleTabGroupCollapsed = useCallback((groupId: string) => {
    setTabGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, collapsed: !g.collapsed } : g))
    );
  }, []);

  const autoGroupTabsByDomain = useCallback(() => {
    const byDomain = new Map<string, string[]>();
    for (const tab of workspaceTabs) {
      if (!tab.url.startsWith('http')) continue;
      const dom = extractDomain(tab.url);
      if (!dom) continue;
      const list = byDomain.get(dom) || [];
      list.push(tab.id);
      byDomain.set(dom, list);
    }

    const nextGroups: TabGroup[] = [...tabGroups];
    const tabGroupUpdates = new Map<string, string>();
    let colorIdx = nextGroups.length;

    byDomain.forEach((tabIds, domain) => {
      if (tabIds.length < 1) return;
      // Group any domain with >= 2 tabs, or if every domain has 1 tab group all web domains into clean chips
      const hasMulti = Array.from(byDomain.values()).some((ids) => ids.length >= 2);
      if (hasMulti && tabIds.length < 2) return;

      let existing = nextGroups.find(
        (g) => g.label.toLowerCase() === domain.split('.')[0].toLowerCase()
      );
      if (!existing) {
        const shortName = domain.split('.')[0];
        existing = {
          id: createSafeId('grp'),
          label: shortName.charAt(0).toUpperCase() + shortName.slice(1),
          color: GROUP_COLOR_LIST[colorIdx % GROUP_COLOR_LIST.length],
          collapsed: false,
        };
        colorIdx += 1;
        nextGroups.push(existing);
      }
      for (const id of tabIds) {
        tabGroupUpdates.set(id, existing.id);
      }
    });

    if (tabGroupUpdates.size === 0) return;
    setTabGroups(nextGroups);
    setTabs((prev) =>
      prev.map((t) =>
        tabGroupUpdates.has(t.id) ? { ...t, groupId: tabGroupUpdates.get(t.id)! } : t
      )
    );
  }, [workspaceTabs, tabGroups]);

  // Read Later actions
  const saveToReadLater = useCallback((page: PageContent) => {
    setReadLater((prev) => {
      if (prev.some((r) => r.url === page.finalUrl)) return prev;
      return [
        {
          id: createSafeId('rl'),
          title: page.title || page.domain,
          url: page.finalUrl,
          domain: page.domain,
          description: page.description,
          readingMinutes: page.readingMinutes || 1,
          isRead: false,
          savedAtMs: Date.now(),
        },
        ...prev,
      ];
    });
  }, []);

  const toggleReadLaterDone = useCallback((id: string) => {
    setReadLater((prev) => prev.map((r) => (r.id === id ? { ...r, isRead: !r.isRead } : r)));
  }, []);

  const deleteReadLater = useCallback((id: string) => {
    setReadLater((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const openReadLaterArticle = useCallback(
    (url: string) => {
      void navigateTab(activeTab.id, url, { preferredRenderMode: 'reader' });
    },
    [activeTab.id, navigateTab]
  );

  // Per-Site Rules actions
  const updateSiteRule = useCallback(
    (domain: string, patch: Partial<SiteRule>) => {
      setSiteRules((prev) => {
        const current = prev[domain] || { domain };
        const merged: SiteRule = { ...current, ...patch, domain };
        if (
          merged.adBlockLevel === undefined &&
          merged.darkWeb === undefined &&
          merged.zoomPercent === undefined
        ) {
          const copy = { ...prev };
          delete copy[domain];
          return copy;
        }
        return { ...prev, [domain]: merged };
      });

      if (patch.darkWeb !== undefined) {
        setDarkWeb(patch.darkWeb);
      }
      if (patch.zoomPercent !== undefined) {
        setZoomPercent(patch.zoomPercent);
      }
    },
    []
  );

  const clearSiteRule = useCallback((domain: string) => {
    setSiteRules((prev) => {
      const copy = { ...prev };
      delete copy[domain];
      return copy;
    });
    setDarkWeb(false);
    setZoomPercent(100);
  }, []);

  // Auto-apply saved Per-Site Rule (Dark Web & Zoom) whenever switching active tab / URL
  useEffect(() => {
    if (!activeTab.url.startsWith('http')) return;
    const domain = extractDomain(activeTab.url);
    const rule = siteRules[domain];
    if (rule) {
      if (typeof rule.darkWeb === 'boolean') setDarkWeb(rule.darkWeb);
      if (typeof rule.zoomPercent === 'number') setZoomPercent(rule.zoomPercent);
    } else {
      setDarkWeb(false);
      setZoomPercent(100);
    }
  }, [activeTab.id, activeTab.url, siteRules]);

  // Quick Browser PIN Lock actions
  const handleSetupPin = useCallback(async (pin: string) => {
    const saved = await saveBrowserPin(pin);
    setStoredPin(saved);
  }, []);

  const handleRemovePin = useCallback(() => {
    clearBrowserPin();
    setStoredPin(null);
    setIsBrowserLocked(false);
  }, []);

  const handleTriggerLock = useCallback(() => {
    if (storedPin) {
      setIsBrowserLocked(true);
    } else {
      setSidePanel('shield');
    }
  }, [storedPin]);

  useEffect(() => {
    try {
      localStorage.setItem(STARTUP_URLS_LOCAL_KEY, JSON.stringify(startupUrls));
    } catch {
      // ignore
    }
  }, [startupUrls]);

  useEffect(() => {
    saveDropShelf(dropShelfItems);
  }, [dropShelfItems]);

  // Open configured startup URLs once on initial launch when startupBehavior === 'specific'
  const startupAppliedRef = useRef(false);
  useEffect(() => {
    if (startupAppliedRef.current) return;
    startupAppliedRef.current = true;
    if (startupBehavior !== 'specific' || startupUrls.length === 0) return;
    const onlyFreshNewTab =
      tabs.length === 1 &&
      (tabs[0].url === 'kairo://newtab' || tabs[0].url === 'veloce://newtab');
    if (!onlyFreshNewTab) return;
    const firstTabId = tabs[0].id;
    void navigateTab(firstTabId, startupUrls[0]);
    startupUrls.slice(1, 6).forEach((u) => {
      createNewTab(false, u);
    });
  }, [startupBehavior, startupUrls, tabs, navigateTab, createNewTab]);

  const reloadTabRef = useRef<(tabId: string) => void>(() => {});

  // Auto-Refresh & Page Change Watcher 1s heartbeat (only active when at least 1 tab has a timer)
  const hasActiveAutoRefresh = useMemo(
    () => Object.values(autoRefreshMap).some((cfg) => cfg && cfg.intervalSec > 0),
    [autoRefreshMap]
  );

  useEffect(() => {
    if (!hasActiveAutoRefresh) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setAutoRefreshNowMs(now);
      const dueTabIds: string[] = [];
      setAutoRefreshMap((prev) => {
        let changed = false;
        const next: Record<string, AutoRefreshConfig> = { ...prev };
        for (const [tId, cfg] of Object.entries(prev)) {
          if (!cfg || cfg.intervalSec <= 0) continue;
          if (now >= cfg.nextTickAtMs) {
            changed = true;
            next[tId] = { ...cfg, nextTickAtMs: now + cfg.intervalSec * 1000 };
            dueTabIds.push(tId);
          }
        }
        return changed ? next : prev;
      });
      if (dueTabIds.length > 0) {
        queueMicrotask(() => {
          dueTabIds.forEach((tId) => reloadTabRef.current(tId));
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveAutoRefresh]);

  const handleSetAutoRefresh = useCallback(
    (intervalSec: number, watchChanges: boolean) => {
      setAutoRefreshMap((prev) => {
        if (intervalSec <= 0) {
          const copy = { ...prev };
          delete copy[activeTab.id];
          return copy;
        }
        return {
          ...prev,
          [activeTab.id]: {
            intervalSec,
            watchChanges,
            nextTickAtMs: Date.now() + intervalSec * 1000,
            lastHash: prev[activeTab.id]?.lastHash,
          },
        };
      });
    },
    [activeTab.id]
  );

  const handlePageDigest = useCallback((tabId: string, digest: string) => {
    setAutoRefreshMap((prev) => {
      const cfg = prev[tabId];
      if (!cfg || !cfg.watchChanges) return prev;
      if (cfg.lastHash && cfg.lastHash !== digest) {
        playAlertChime();
        setRoutingToast('Phát hiện thay đổi nội dung mới trên trang đang theo dõi!');
        setTimeout(() => setRoutingToast(null), 4500);
      }
      if (cfg.lastHash === digest) return prev;
      return { ...prev, [tabId]: { ...cfg, lastHash: digest } };
    });
  }, []);

  const handleFormDraft = useCallback(
    (draft: { url: string; pageTitle: string; fieldLabel: string; text: string }) => {
      const next = upsertFormDraft({
        domain: extractDomain(draft.url) || 'web',
        url: draft.url,
        pageTitle: draft.pageTitle,
        fieldLabel: draft.fieldLabel,
        text: draft.text,
      });
      setFormDrafts(next);
    },
    []
  );

  const handleBurnCurrentSite = useCallback(async () => {
    const url = activeTab.url;
    if (!/^https?:\/\//i.test(url)) return;
    const bridge = getDesktopBridge();
    if (bridge?.burnSite) {
      await bridge.burnSite(url, activeProfile.partition);
    }
    reloadTabRef.current(activeTab.id);
    setRoutingToast(`Đã đốt sạch cookie & bộ nhớ đệm của ${extractDomain(url)}`);
    setTimeout(() => setRoutingToast(null), 3000);
  }, [activeTab.id, activeTab.url, activeProfile.partition]);

  const handleAddDropShelfItem = useCallback(
    (item: Omit<DropShelfItem, 'id' | 'createdAtMs'>) => {
      setDropShelfItems((prev) => [
        { ...item, id: createSafeId('drop'), createdAtMs: Date.now() },
        ...prev,
      ]);
    },
    []
  );

  const handlePinTextToDropShelf = useCallback(
    (text: string, sourceUrl?: string) => {
      handleAddDropShelfItem({
        kind: /^https?:\/\//i.test(text.trim()) ? 'link' : 'text',
        title: text.trim().slice(0, 48),
        content: text.trim(),
        sourceUrl,
        category: 'work',
      });
      setRoutingToast('Đã ghim đoạn chọn vào Kệ Kéo-Thả Tạm!');
      setTimeout(() => setRoutingToast(null), 2200);
    },
    [handleAddDropShelfItem]
  );

  const handleUseCurrentTabsAsStartup = useCallback(() => {
    const urls = tabs
      .map((t) => t.url)
      .filter((u) => /^https?:\/\//i.test(u));
    const unique = Array.from(new Set(urls));
    if (unique.length > 0) {
      setStartupUrls(unique);
    }
  }, [tabs]);

  const handleImportBookmarks = useCallback(
    async (items: Array<{ title: string; url: string }>) => {
      const existingUrls = new Set(cloud.bookmarks.map((b) => b.url));
      let added = 0;
      for (const item of items) {
        if (existingUrls.has(item.url)) continue;
        existingUrls.add(item.url);
        await cloud.addBookmark({
          title: item.title,
          url: item.url,
          folder: 'Đã nhập',
          isPinned: false,
        });
        added += 1;
      }
      return added;
    },
    [cloud]
  );

  const handleResetSettings = useCallback(() => {
    cloud.updateSettings(DEFAULT_SETTINGS);
    setSearchEngine('google');
    setStartupBehavior('restore');
    setMiniAppRailVisible(true);
  }, [cloud]);

  const handlePrintActivePage = useCallback(() => {
    if (isElectronDesktop() && /^https?:\/\//i.test(activeTab.url)) {
      dispatchWebViewCommand(activeTab.id, 'print');
    } else {
      window.print();
    }
  }, [activeTab.id, activeTab.url]);

  const handleOpenDevTools = useCallback(() => {
    if (isElectronDesktop() && /^https?:\/\//i.test(activeTab.url)) {
      dispatchWebViewCommand(activeTab.id, 'devtools');
    }
  }, [activeTab.id, activeTab.url]);

  const renderSettingsView = useCallback(
    () => (
      <BrowserSettingsView
        settings={settings}
        user={cloud.user}
        syncStatus={cloud.syncStatus}
        devices={cloud.devices}
        profiles={profiles}
        activeProfile={activeProfile}
        totalAdsBlocked={cloud.totalAdsBlocked}
        hasPin={Boolean(storedPin)}
        miniAppRailVisible={miniAppRailVisible}
        searchEngine={searchEngine}
        startupBehavior={startupBehavior}
        startupUrls={startupUrls}
        initialSection={settingsInitialSection}
        routingRules={routingRules}
        onUpdateSettings={cloud.updateSettings}
        onSetMiniAppRailVisible={setMiniAppRailVisible}
        onSetSearchEngine={setSearchEngine}
        onSetStartupBehavior={setStartupBehavior}
        onSetStartupUrls={setStartupUrls}
        onUseCurrentTabsAsStartup={handleUseCurrentTabsAsStartup}
        onImportBookmarks={handleImportBookmarks}
        onResetSettings={handleResetSettings}
        onSelectProfile={handleSelectProfile}
        onCreateProfile={handleCreateProfile}
        onDeleteProfile={handleDeleteProfile}
        onUpdateProfileProxy={handleUpdateProfileProxy}
        onAddRoutingRule={handleAddRoutingRule}
        onToggleRoutingRule={handleToggleRoutingRule}
        onDeleteRoutingRule={handleDeleteRoutingRule}
        onSignInGoogle={cloud.signInWithGoogle}
        onSwitchGoogleAccount={cloud.switchGoogleAccount}
        onSignOut={cloud.signOutAccount}
        onClearHistory={cloud.clearHistory}
        onTriggerLock={handleTriggerLock}
        onOpenPasswords={() => setSidePanel('passwords')}
        onOpenDownloads={() => setDownloadsOpen(true)}
      />
    ),
    [
      settings,
      cloud.user,
      cloud.syncStatus,
      cloud.devices,
      cloud.totalAdsBlocked,
      cloud.updateSettings,
      cloud.signInWithGoogle,
      cloud.switchGoogleAccount,
      cloud.signOutAccount,
      cloud.clearHistory,
      profiles,
      activeProfile,
      storedPin,
      miniAppRailVisible,
      searchEngine,
      startupBehavior,
      startupUrls,
      settingsInitialSection,
      routingRules,
      handleUseCurrentTabsAsStartup,
      handleImportBookmarks,
      handleResetSettings,
      handleSelectProfile,
      handleCreateProfile,
      handleDeleteProfile,
      handleUpdateProfileProxy,
      handleAddRoutingRule,
      handleToggleRoutingRule,
      handleDeleteRoutingRule,
      handleTriggerLock,
    ]
  );

  const addQuickNote = useCallback(
    (input: { title: string; content: string; sourceUrl?: string; sourceTitle?: string }) => {
      setNotes((prev) => [
        {
          id: createSafeId('note'),
          title: input.title,
          content: input.content,
          sourceUrl: input.sourceUrl,
          sourceTitle: input.sourceTitle,
          updatedAtMs: Date.now(),
        },
        ...prev,
      ]);
    },
    []
  );

  const deleteQuickNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Back / Forward / Reload
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.historyStack.length - 1;

  const goBack = () => {
    if (isElectronDesktop() && activeTab.renderMode === 'live' && /^https?:\/\//i.test(activeTab.url)) {
      dispatchWebViewCommand(activeTab.id, 'back');
      return;
    }
    if (!canGoBack) return;
    const nextIdx = activeTab.historyIndex - 1;
    const targetUrl = activeTab.historyStack[nextIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, historyIndex: nextIdx } : t))
    );
    void navigateTab(activeTab.id, targetUrl, { pushHistory: false });
  };

  const goForward = () => {
    if (isElectronDesktop() && activeTab.renderMode === 'live' && /^https?:\/\//i.test(activeTab.url)) {
      dispatchWebViewCommand(activeTab.id, 'forward');
      return;
    }
    if (!canGoForward) return;
    const nextIdx = activeTab.historyIndex + 1;
    const targetUrl = activeTab.historyStack[nextIdx];
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, historyIndex: nextIdx } : t))
    );
    void navigateTab(activeTab.id, targetUrl, { pushHistory: false });
  };

  const reloadTab = (tabId: string) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target || target.url === 'kairo://newtab') return;
    if (isElectronDesktop() && target.renderMode === 'live' && /^https?:\/\//i.test(target.url)) {
      dispatchWebViewCommand(tabId, 'reload');
      return;
    }
    void navigateTab(tabId, target.url, { pushHistory: false, bypassCache: true });
  };
  reloadTabRef.current = reloadTab;

  // Close tab context menu on any outside click
  useEffect(() => {
    if (!tabContextMenu) return;
    const dismiss = () => setTabContextMenu(null);
    window.addEventListener('click', dismiss);
    return () => window.removeEventListener('click', dismiss);
  }, [tabContextMenu]);

  // Smooth draggable Split View divider
  useEffect(() => {
    if (!isDraggingSplit) return;
    const onPointerMove = (e: PointerEvent) => {
      const container = mainViewportRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const nextRatio = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.min(75, Math.max(25, Math.round(nextRatio))));
    };
    const onPointerUp = () => setIsDraggingSplit(false);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isDraggingSplit]);

  // Global keyboard shortcuts (including Ctrl+Shift+T & Desktop Ctrl+T / Ctrl+W / Ctrl+L / Ctrl+Shift+S)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const isDesktopApp = isElectronDesktop();

      if (mod && key === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (mod && key === ',') {
        e.preventDefault();
        openSettingsTab();
      } else if (mod && e.shiftKey && key === 't') {
        e.preventDefault();
        reopenClosedTab();
      } else if (mod && e.shiftKey && key === 's') {
        e.preventDefault();
        void handleCaptureScreenshot();
      } else if (isDesktopApp && mod && !e.shiftKey && key === 't') {
        e.preventDefault();
        createNewTab(false);
      } else if (isDesktopApp && mod && !e.shiftKey && key === 'w') {
        e.preventDefault();
        closeTab(activeTab.id);
      } else if (isDesktopApp && mod && !e.shiftKey && key === 'l') {
        e.preventDefault();
        omniboxRef.current?.focus();
        omniboxRef.current?.select();
      } else if (mod && key === 'f') {
        if (isDesktopApp || (activeTab.pageContent && !activeTab.pageContent.youtube)) {
          e.preventDefault();
          setFindOpen(true);
        }
      } else if (e.altKey && key === 'v') {
        e.preventDefault();
        setSnippetsOpen((v) => !v);
      } else if (e.altKey && key === 'b') {
        e.preventDefault();
        setBossKeyOpen((v) => !v);
      } else if (e.altKey && key === 'l') {
        e.preventDefault();
        handleTriggerLock();
      } else if (e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        setSidePanel('performance');
      } else if (mod && !e.shiftKey && key === 'p') {
        e.preventDefault();
        handlePrintActivePage();
      } else if (isDesktopApp && mod && e.shiftKey && key === 'i') {
        e.preventDefault();
        handleOpenDevTools();
      } else if (e.altKey && key === 't' && !e.shiftKey) {
        e.preventDefault();
        createNewTab(false);
      } else if (e.altKey && e.shiftKey && key === 't') {
        e.preventDefault();
        reopenClosedTab();
      } else if (e.altKey && e.shiftKey && key === 'n') {
        e.preventDefault();
        createNewTab(true);
      } else if (e.key === 'Escape') {
        if (quickQr) setQuickQr(null);
        else if (pageToolsOpen) setPageToolsOpen(false);
        else if (dropShelfOpen) setDropShelfOpen(false);
        else if (littlePreviewUrl) setLittlePreviewUrl(null);
        else if (mediaPopoverOpen) setMediaPopoverOpen(false);
        else if (snippetsOpen) setSnippetsOpen(false);
        else if (windowLabelOpen) setWindowLabelOpen(false);
        else if (profileHubOpen) setProfileHubOpen(false);
        else if (menuOpen) setMenuOpen(false);
        else if (quickTranslateText) setQuickTranslateText(null);
        else if (screenshotDataUrl) setScreenshotDataUrl(null);
        else if (downloadsOpen) setDownloadsOpen(false);
        else if (findOpen) setFindOpen(false);
        else if (paletteOpen) setPaletteOpen(false);
        else if (focusMode) setFocusMode(false);
        else if (tabContextMenu) setTabContextMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    createNewTab,
    closeTab,
    openSettingsTab,
    reopenClosedTab,
    handleTriggerLock,
    handleCaptureScreenshot,
    handlePrintActivePage,
    handleOpenDevTools,
    quickQr,
    pageToolsOpen,
    dropShelfOpen,
    littlePreviewUrl,
    mediaPopoverOpen,
    snippetsOpen,
    windowLabelOpen,
    profileHubOpen,
    menuOpen,
    paletteOpen,
    focusMode,
    findOpen,
    downloadsOpen,
    screenshotDataUrl,
    quickTranslateText,
    tabContextMenu,
    activeTab.id,
    activeTab.pageContent,
  ]);

  // Omnibox Live Autocomplete Suggestions
  const omniboxSuggestions = useMemo(() => {
    if (!omniboxFocused) return [];
    const q = addressInput.trim().toLowerCase();
    if (!q) return [];
    const matches: Array<{ kind: 'bookmark' | 'history'; title: string; url: string }> = [];
    const seen = new Set<string>();

    for (const bm of cloud.bookmarks) {
      if (bm.title.toLowerCase().includes(q) || bm.url.toLowerCase().includes(q)) {
        if (!seen.has(bm.url)) {
          seen.add(bm.url);
          matches.push({ kind: 'bookmark', title: bm.title, url: bm.url });
        }
      }
      if (matches.length >= 4) break;
    }
    for (const h of cloud.history) {
      if (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) {
        if (!seen.has(h.url)) {
          seen.add(h.url);
          matches.push({ kind: 'history', title: h.title, url: h.url });
        }
      }
      if (matches.length >= 6) break;
    }
    return matches;
  }, [omniboxFocused, addressInput, cloud.bookmarks, cloud.history]);

  const currentBookmark = useMemo(
    () => cloud.bookmarks.find((b) => b.url === activeTab.url),
    [cloud.bookmarks, activeTab.url]
  );

  const matchingVaultCount = useMemo(() => {
    if (!activeTab.url.startsWith('http') || activeTab.isIncognito) return 0;
    const domain = extractDomain(activeTab.url);
    return cloud.passwords.filter(
      (p) => domain === p.domain || domain.endsWith(`.${p.domain}`) || p.domain.endsWith(`.${domain}`)
    ).length;
  }, [cloud.passwords, activeTab.url, activeTab.isIncognito]);

  const incognitoCount = useMemo(() => tabs.filter((t) => t.isIncognito).length, [tabs]);
  const sleepingTabCount = useMemo(() => tabs.filter((t) => t.isSleeping).length, [tabs]);

  const addHighlight = useCallback((url: string, text: string, color: HighlightColor) => {
    const clean = text.trim();
    if (!clean) return;
    setHighlights((prev) => {
      if (prev.some((h) => h.url === url && h.text.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return [
        {
          id: createSafeId('hl'),
          url,
          text: clean,
          color,
          createdAtMs: Date.now(),
        },
        ...prev,
      ];
    });
  }, []);

  const deleteHighlight = useCallback((id: string) => {
    setHighlights((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const saveSelectionToNote = useCallback(
    (title: string, content: string, sourceUrl: string) => {
      setNotes((prev) => [
        {
          id: createSafeId('note'),
          title,
          content,
          sourceUrl,
          sourceTitle: extractDomain(sourceUrl),
          updatedAtMs: Date.now(),
        },
        ...prev,
      ]);
      setSidePanel('notes');
    },
    []
  );

  const saveSessionSnapshot = useCallback(
    (name: string, closeTabsAfter: boolean) => {
      const webTabs = tabs.filter(
        (t) => t.workspaceId === workspaceId && !t.isIncognito && t.url.startsWith('http')
      );
      if (webTabs.length === 0) return;

      const snapshot: SessionSnapshot = {
        id: createSafeId('sess'),
        name,
        workspaceId,
        tabs: webTabs.map((t) => ({
          title: t.title,
          url: t.url,
          renderMode: t.renderMode,
        })),
        createdAtMs: Date.now(),
      };
      setSessions((prev) => [snapshot, ...prev]);

      if (closeTabsAfter) {
        const freshTab = createInitialTab(workspaceId, false);
        setTabs((prev) => [
          ...prev.filter((t) => t.workspaceId !== workspaceId || t.isIncognito),
          freshTab,
        ]);
        setActiveTabId(freshTab.id);
        setSplitTabId(null);
      }
    },
    [tabs, workspaceId]
  );

  const restoreSessionSnapshot = useCallback(
    (snapshot: SessionSnapshot) => {
      if (snapshot.tabs.length === 0) return;
      const newTabs: BrowserTab[] = snapshot.tabs.map((item) => ({
        ...createInitialTab(workspaceId, false),
        title: item.title,
        url: item.url,
        renderMode: item.renderMode,
      }));
      setTabs((prev) => [...prev, ...newTabs]);
      setActiveTabId(newTabs[0].id);
      newTabs.forEach((nt, i) => {
        void navigateTab(nt.id, snapshot.tabs[i].url, {
          pushHistory: false,
          preferredRenderMode: snapshot.tabs[i].renderMode,
        });
      });
    },
    [workspaceId, navigateTab]
  );

  const deleteSessionSnapshot = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const toggleCurrentBookmark = () => {
    if (!activeTab.url.startsWith('http')) return;
    if (currentBookmark) {
      void cloud.removeBookmark(currentBookmark.id);
    } else {
      void cloud.addBookmark({
        title: activeTab.title || extractDomain(activeTab.url),
        url: activeTab.url,
        folder: 'Chung',
        isPinned: true,
      });
    }
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    setOmniboxFocused(false);
    void navigateTab(activeTab.id, addressInput);
    omniboxRef.current?.blur();
  };

  const isIncognitoActive = activeTab.isIncognito;
  const chromeTopClass = isIncognitoActive
    ? 'bg-[#151221] text-slate-100 border-violet-500/20'
    : 'bg-slate-100/95 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-slate-200/90 dark:border-slate-800';
  const toolbarClass = isIncognitoActive
    ? 'bg-[#1D182E] text-slate-100 border-violet-500/20'
    : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800';

  const sortedWorkspaceTabs = useMemo(() => {
    return [...workspaceTabs].sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
  }, [workspaceTabs]);

  const activePage = activeTab.pageContent;
  const desktopBridge = getDesktopBridge();
  const isDesktopApp = Boolean(desktopBridge);
  const isMacDesktop = desktopBridge?.platform === 'darwin';
  const activeDownloadCount = downloads.filter((d) => d.state === 'progressing').length;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50 dark:bg-[#0B1120] select-none">
      {/* 1. SLEEK FRAMELESS HORIZONTAL TAB BAR (hidden in Focus Mode or Vertical layout) */}
      {!focusMode && settings.tabLayout === 'horizontal' && (
        <header
          className={`h-10 ${isMacDesktop ? 'pl-20 pr-2.5' : isDesktopApp ? 'pl-2.5 pr-0' : 'px-2.5'} flex items-center gap-2 border-b ${
            isDesktopApp ? 'app-drag' : ''
          } ${chromeTopClass}`}
        >
          {/* Kairo Brand, Taskbar Window Label & Workspace Switcher */}
          <div className="flex items-center gap-2 shrink-0 pr-2 border-r border-slate-300/60 dark:border-slate-800 app-no-drag">
            <div className="flex items-center gap-1.5 pl-0.5">
              <KairoLogo className="w-5 h-5" />
              <span className="font-display text-xs font-bold tracking-tight whitespace-nowrap">
                {BRAND_NAME}
              </span>
            </div>

            {/* Clickable Taskbar Window Annotation Tag */}
            <button
              type="button"
              onClick={() => setWindowLabelOpen((v) => !v)}
              title={
                windowLabel
                  ? `Chú thích cửa sổ trên Taskbar: ${windowLabel} (Bấm để sửa)`
                  : 'Gắn chú thích cho cửa sổ này để dễ phân biệt trên thanh Taskbar'
              }
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap max-w-[140px] ${
                windowLabel
                  ? `${getProfileColorClass(windowLabelColor)} text-white`
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Tag className="w-3 h-3 shrink-0" />
              <span className="truncate">{windowLabel || 'Ghi chú'}</span>
            </button>

            <div
              title="Mỗi không gian tách riêng cookie & tài khoản đăng nhập (Multi-Account Container)"
              className="hidden lg:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/75 dark:bg-slate-900"
            >
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => switchWorkspace(ws.id)}
                  title={`${ws.label} — Tách riêng cookie & tài khoản đăng nhập`}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    workspaceId === ws.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {ws.label}
                </button>
              ))}
            </div>
          </div>

          {/* Horizontal Tab Strip with Color Tab Groups & Auto-Group */}
          <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 pt-1">
            {(() => {
              const renderedGroupHeaders = new Set<string>();
              const orderedTabs = [...sortedWorkspaceTabs].sort((a, b) => {
                if (a.isPinned !== b.isPinned) return Number(b.isPinned) - Number(a.isPinned);
                return (a.groupId || '').localeCompare(b.groupId || '');
              });

              return orderedTabs.map((tab) => {
                const isActive = tab.id === activeTab.id;
                const isSplit = tab.id === splitTabId;
                const group = tab.groupId ? tabGroups.find((g) => g.id === tab.groupId) : undefined;
                const groupStyle = group ? TAB_GROUP_STYLES[group.color] : null;
                const showGroupChip = Boolean(group && !renderedGroupHeaders.has(group.id));
                if (group) renderedGroupHeaders.add(group.id);

                const groupTabCount = group
                  ? orderedTabs.filter((t) => t.groupId === group.id).length
                  : 0;
                const hideTabDueToCollapse = Boolean(group?.collapsed && !isActive);

                return (
                  <React.Fragment key={tab.id}>
                    {showGroupChip && group && groupStyle && (
                      <button
                        type="button"
                        onClick={() => toggleTabGroupCollapsed(group.id)}
                        title={
                          group.collapsed
                            ? `Mở rộng nhóm ${group.label} (${groupTabCount} tab)`
                            : `Thu gọn nhóm ${group.label}`
                        }
                        className={`mb-0.5 px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${groupStyle.badge}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${groupStyle.dot}`} />
                        <span>{group.label}</span>
                        {group.collapsed && (
                          <span className="font-mono text-[10px] opacity-80">{groupTabCount}</span>
                        )}
                      </button>
                    )}

                    {!hideTabDueToCollapse && (
                      <div
                        onClick={() => selectTab(tab.id)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setTabContextMenu({
                            tabId: tab.id,
                            x: Math.min(e.clientX, window.innerWidth - 220),
                            y: Math.min(e.clientY, window.innerHeight - 280),
                          });
                        }}
                        title={
                          tab.pageContent
                            ? `${tab.title} — ${tab.pageContent.domain} (${tab.pageContent.loadTimeMs}ms · Chặn ${tab.adsBlockedCount} mục · Chuột phải để gom nhóm / tùy chọn)`
                            : `${tab.title} (Chuột phải để gom nhóm / tùy chọn)`
                        }
                        className={`group app-no-drag h-8.5 px-2.5 rounded-t-xl flex items-center gap-2 text-xs cursor-pointer transition-colors shrink-0 ${
                          tab.isPinned ? 'max-w-[125px]' : 'min-w-[135px] max-w-[220px]'
                        } ${groupStyle ? groupStyle.border : ''} ${
                          isActive
                            ? tab.isIncognito
                              ? 'bg-[#1D182E] text-white border-t border-x border-violet-400/30'
                              : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-t border-x border-slate-200/90 dark:border-slate-800'
                            : isSplit
                            ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        {tab.isIncognito ? (
                          <EyeOff className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                        ) : tab.isSleeping ? (
                          <Moon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <SiteFavicon
                            url={tab.url}
                            explicitSrc={tab.faviconUrl}
                            title={tab.title}
                            size="sm"
                          />
                        )}

                        <span className="truncate flex-1 font-medium">{tab.title}</span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleTabPin(tab.id);
                          }}
                          title={tab.isPinned ? 'Bỏ ghim tab' : 'Ghim tab'}
                          className={`p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 ${
                            tab.isPinned ? 'opacity-100 text-blue-500' : 'opacity-0 group-hover:opacity-70'
                          }`}
                        >
                          <Pin className="w-3 h-3" />
                        </button>

                        {!tab.isPinned && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              closeTab(tab.id);
                            }}
                            aria-label={`Đóng tab ${tab.title}`}
                            className="p-0.5 rounded opacity-60 hover:opacity-100 hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </React.Fragment>
                );
              });
            })()}

            <button
              type="button"
              onClick={() => createNewTab(false)}
              title="Mở tab mới (Ctrl+T / Alt+T)"
              className="app-no-drag p-1.5 mb-0.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>

            {workspaceTabs.filter((t) => t.url.startsWith('http')).length >= 2 && (
              <button
                type="button"
                onClick={autoGroupTabsByDomain}
                title="Tự động gom các tab theo tên miền"
                className="app-no-drag p-1.5 mb-0.5 rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <FolderKanban className="w-3.5 h-3.5" />
              </button>
            )}

            {closedTabs.length > 0 && (
              <button
                type="button"
                onClick={reopenClosedTab}
                title={`Mở lại tab vừa đóng: ${closedTabs[0].title} (Ctrl+Shift+T)`}
                className="app-no-drag p-1.5 mb-0.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Incognito & Native Frameless Window Controls */}
          <div className="flex items-center gap-1.5 shrink-0 app-no-drag h-full">
            {incognitoCount > 0 && (
              <button
                type="button"
                onClick={wipeIncognitoTabs}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-violet-600/20 text-violet-300 hover:bg-violet-600/30 transition-colors whitespace-nowrap"
              >
                Xóa {incognitoCount} ẩn danh
              </button>
            )}
            <button
              type="button"
              onClick={() => createNewTab(true)}
              title="Mở tab Ẩn danh mới (Alt+Shift+N)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                isIncognitoActive
                  ? 'bg-violet-600 text-white hover:bg-violet-500'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Ẩn danh</span>
            </button>

            {isDesktopApp && !isMacDesktop && (
              <div className="flex items-center h-full ml-1 border-l border-slate-300/60 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void desktopBridge?.windowControl?.('minimize')}
                  title="Thu nhỏ"
                  className="h-full w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void desktopBridge?.windowControl?.('maximize')}
                  title={isWindowMaximized ? 'Khôi phục cửa sổ' : 'Phóng to'}
                  className="h-full w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800 transition-colors"
                >
                  <Square className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => void desktopBridge?.windowControl?.('close')}
                  title="Đóng Kairo Browser"
                  className="h-full w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-rose-600 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </header>
      )}

      {/* 2. ULTRA-COMPACT MODERN NAVIGATION & SMART OMNIBOX TOOLBAR */}
      {!focusMode && (
        <div
          className={`relative px-2.5 ${
            settings.density === 'compact' ? 'py-1' : 'py-1.5'
          } border-b flex items-center gap-2 ${toolbarClass}`}
        >
          {/* Navigation Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={goBack}
              disabled={!canGoBack}
              title="Quay lại"
              className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goForward}
              disabled={!canGoForward}
              title="Tiến tới"
              className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => reloadTab(activeTab.id)}
              title="Tải lại trang"
              className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${activeTab.isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void navigateTab(activeTab.id, 'kairo://newtab')}
              title="Trang chủ Tab mới"
              className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors hidden sm:inline-flex"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Unified Floating Pill Smart Omnibox */}
          <div className="relative flex-1 min-w-0">
            <form onSubmit={handleAddressSubmit}>
              <div
                className={`h-8.5 rounded-full px-3.5 flex items-center gap-2 border transition-all ring-2 ring-transparent ${accent.ring} ${
                  isIncognitoActive
                    ? 'bg-[#13111C] border-violet-400/25 text-white'
                    : 'bg-slate-100/95 dark:bg-slate-950/90 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-900 dark:text-white'
                }`}
              >
                {isIncognitoActive ? (
                  <EyeOff className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                ) : activeTab.url.startsWith('https://') ? (
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}

                <input
                  ref={omniboxRef}
                  type="text"
                  value={addressInput}
                  onFocus={(e) => {
                    setOmniboxFocused(true);
                    e.currentTarget.select();
                  }}
                  onBlur={() => window.setTimeout(() => setOmniboxFocused(false), 160)}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder={
                    isIncognitoActive
                      ? 'Duyệt ẩn danh không lưu dấu vết...'
                      : 'Nhập địa chỉ web (roarcoffee.vn, vinaoffice.asia, nexoerp.asia...) hoặc tìm kiếm (Ctrl+K)...'
                  }
                  className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm focus:outline-none placeholder:text-slate-400"
                />

                {/* Inline Render Mode Switcher (replaces extra bar above webpages!) */}
                {((activePage && !activePage.youtube && !activePage.music) ||
                  (isElectronDesktop() && /^https?:\/\//i.test(activeTab.url))) &&
                  !omniboxFocused && (
                  <div className="hidden lg:flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 shrink-0">
                    {(activePage?.canEmbedDirect || isElectronDesktop()) && (
                      <button
                        type="button"
                        onClick={() => toggleRenderMode(activeTab.id, 'live')}
                        title="Hiển thị trang web trực tiếp đầy đủ tính năng"
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                          activeTab.renderMode === 'live'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Radio className="w-2.5 h-2.5 text-emerald-500" />
                        Trực tiếp
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleRenderMode(activeTab.id, 'clean')}
                      title="Lọc sạch quảng cáo & trình theo dõi"
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                        activeTab.renderMode === 'clean'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Web sạch
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleRenderMode(activeTab.id, 'reader')}
                      title="Chế độ Đọc tập trung siêu nhẹ"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                        activeTab.renderMode === 'reader'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <BookOpen className="w-2.5 h-2.5" />
                      Đọc
                    </button>
                  </div>
                )}

                {/* Inline Contextual Controls */}
                <div className="flex items-center gap-1 shrink-0">
                  {matchingVaultCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setSidePanel('passwords')}
                      title={`Có ${matchingVaultCount} mật khẩu đã lưu cho trang này`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-600/15 text-blue-600 dark:text-blue-400 hover:bg-blue-600/25"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span className="tabular-nums">{matchingVaultCount}</span>
                    </button>
                  )}

                  {activeTab.url.startsWith('http') && (
                    <>
                      <button
                        type="button"
                        onClick={() => setMediaPopoverOpen((v) => !v)}
                        title="Tải Video / MP3 trên trang này (tích hợp sẵn như Cốc Cốc)"
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                          detectedMedia.length > 0 || /youtube\.com|youtu\.be|tiktok\.com|facebook\.com/i.test(activeTab.url)
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25'
                            : 'text-slate-500 hover:text-emerald-600 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Clapperboard className="w-3.5 h-3.5" />
                        {detectedMedia.length > 0 && (
                          <span className="tabular-nums">{detectedMedia.length}</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={toggleCurrentBookmark}
                        title={currentBookmark ? 'Bỏ dấu trang' : 'Lưu dấu trang'}
                        className="p-1 rounded-md text-slate-500 hover:text-amber-500 transition-colors"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            currentBookmark ? 'fill-amber-400 text-amber-500' : ''
                          }`}
                        />
                      </button>
                      <a
                        href={activeTab.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Mở trang gốc ở cửa sổ ngoài"
                        className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors hidden sm:inline-flex"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setSidePanel(sidePanel === 'shield' ? null : 'shield')}
                    title="Lá chắn chặn quảng cáo thông minh"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors tabular-nums ${
                      settings.adBlockLevel === 'off'
                        ? 'text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                        : 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{activeTab.adsBlockedCount}</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Live Omnibox Autocomplete Dropdown */}
            {omniboxFocused && omniboxSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-10.5 z-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 overflow-hidden">
                {omniboxSuggestions.map((sug) => (
                  <button
                    key={sug.url}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setOmniboxFocused(false);
                      void navigateTab(activeTab.id, sug.url);
                    }}
                    className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SiteFavicon url={sug.url} title={sug.title} size="sm" />
                      <span className="font-medium text-slate-900 dark:text-white truncate">
                        {sug.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 truncate max-w-[200px]">
                      {extractDomain(sug.url)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Clean Minimalist Right Actions (5 crisp Chrome/Arc controls instead of 18+ cluttered icons!) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleSplitView}
              title="Chia đôi màn hình (Split View)"
              className={`p-1.5 rounded-full transition-colors hidden md:inline-flex ${
                splitTab
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Columns2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void handleCaptureScreenshot()}
              disabled={isCapturing}
              title="Chụp ảnh màn hình & Chú thích Pro (Ctrl+Shift+S)"
              className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors hidden sm:inline-flex"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setPageToolsOpen((v) => !v)}
              title="Công cụ Trang: Tự động F5 · Đốt sạch trang · Mã QR · Khôi phục nháp · Boss Key"
              className={`relative p-1.5 rounded-full transition-colors inline-flex items-center gap-1 ${
                pageToolsOpen || Boolean(autoRefreshMap[activeTab.id]?.intervalSec)
                  ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 px-2'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              {autoRefreshMap[activeTab.id]?.intervalSec ? (
                <span className="text-[10px] font-mono font-bold tabular-nums">
                  {Math.max(
                    1,
                    Math.ceil((autoRefreshMap[activeTab.id].nextTickAtMs - autoRefreshNowMs) / 1000)
                  )}
                  s
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setDownloadsOpen((v) => !v)}
              title="Tệp tải xuống"
              className={`relative p-1.5 rounded-full transition-colors ${
                downloadsOpen || activeDownloadCount > 0
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Download className={`w-4 h-4 ${activeDownloadCount > 0 ? 'animate-bounce' : ''}`} />
              {downloads.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-3.5 h-3.5 px-1 rounded-full bg-sky-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {activeDownloadCount > 0 ? activeDownloadCount : downloads.length}
                </span>
              )}
            </button>

            <InstallAppButton />

            {/* Profile Switcher & Google Account Button */}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setProfileHubOpen((v) => !v);
              }}
              title={`Hồ sơ: ${activeProfile.name}${cloud.user?.email ? ` (${cloud.user.email})` : ''} — Bấm để chọn hồ sơ hoặc đăng nhập Google`}
              className={`ml-0.5 inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                profileHubOpen
                  ? 'border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200/80 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
              }`}
            >
              {cloud.user?.photoURL ? (
                <img
                  src={cloud.user.photoURL}
                  alt={activeProfile.name}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <span
                  className={`w-6 h-6 rounded-full ${getProfileColorClass(
                    activeProfile.color
                  )} text-white text-[10px] font-display font-bold flex items-center justify-center`}
                >
                  {activeProfile.avatarText || getInitials(activeProfile.name)}
                </span>
              )}
              <span className="hidden lg:inline max-w-24 truncate">
                {activeProfile.name}
              </span>
            </button>

            {/* Chrome-style Unified Overflow Menu (⋮) */}
            <button
              type="button"
              onClick={() => {
                setProfileHubOpen(false);
                setMenuOpen((v) => !v);
              }}
              title="Tùy chỉnh và điều khiển Kairo Browser"
              className={`p-1.5 rounded-full transition-colors ${
                menuOpen
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>

          {/* 2px Sleek Loading Progress Bar */}
          {activeTab.isLoading && (
            <div className="absolute left-0 right-0 bottom-0 h-0.5 bg-slate-200/60 dark:bg-slate-800 overflow-hidden">
              <div className={`h-full w-2/3 ${accent.barBg} animate-pulse`} />
            </div>
          )}
        </div>
      )}

      {/* 3. OPTIONAL BOOKMARK BAR WITH REAL FAVICONS + HOVER PREFETCH */}
      {!focusMode && settings.showBookmarkBar && !isIncognitoActive && cloud.bookmarks.length > 0 && (
        <div className="px-3 py-1 bg-slate-50 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto text-xs">
          {cloud.bookmarks.slice(0, 10).map((bm) => (
            <button
              key={bm.id}
              type="button"
              onMouseEnter={() => prefetchUrl(bm.url)}
              onClick={() => void navigateTab(activeTab.id, bm.url)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 max-w-[175px]"
            >
              <SiteFavicon url={bm.url} title={bm.title} size="sm" />
              <span className="truncate">{bm.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* 3b. NON-INTRUSIVE NATIVE ENGINE AUTO-UPDATE BANNER */}
      {!focusMode &&
        !updateBannerDismissed &&
        updateStatus &&
        (updateStatus.status === 'downloaded' || updateStatus.status === 'release-available') && (
          <div className="px-4 py-1.5 bg-sky-600 text-white text-xs flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate font-medium">
                {updateStatus.status === 'downloaded'
                  ? `Phiên bản Kairo Desktop ${updateStatus.version || 'mới'} đã sẵn sàng cài đặt!`
                  : `Có bản cập nhật Kairo Desktop ${updateStatus.version || 'mới'} trên GitHub.`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void desktopBridge?.installUpdate?.()}
                className="px-2.5 py-1 rounded-lg bg-white text-sky-700 font-semibold hover:bg-sky-50 transition-colors"
              >
                {updateStatus.status === 'downloaded' ? 'Khởi động lại & Cập nhật' : 'Tải bản mới'}
              </button>
              <button
                type="button"
                onClick={() => setUpdateBannerDismissed(true)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* 4. MAIN WORKSPACE AREA */}
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {/* Subtle Floating Exit Focus Mode Control */}
        {focusMode && (
          <button
            type="button"
            onClick={() => setFocusMode(false)}
            className="fixed top-3 right-3 z-50 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900/85 hover:bg-slate-900 text-white shadow-lg backdrop-blur-md transition-colors"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Thoát Tập trung (ESC)
          </button>
        )}

        {/* Vertical Tab Sidebar (when tabLayout === 'vertical') */}
        {!focusMode && settings.tabLayout === 'vertical' && (
          <aside className={`w-60 shrink-0 border-r flex flex-col p-2.5 gap-3 ${chromeTopClass}`}>
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <KairoLogo className="w-5 h-5" />
                <span className="font-display text-sm font-bold tracking-tight">{BRAND_NAME}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => createNewTab(false)}
                  title="Tab mới"
                  className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => createNewTab(true)}
                  title="Tab Ẩn danh mới"
                  className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-violet-500"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900">
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => switchWorkspace(ws.id)}
                  className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
                    workspaceId === ws.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ws.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1">
              {sortedWorkspaceTabs.map((tab) => {
                const isActive = tab.id === activeTab.id;
                return (
                  <div
                    key={tab.id}
                    onClick={() => selectTab(tab.id)}
                    className={`group px-2.5 py-2 rounded-xl flex items-center gap-2 text-xs cursor-pointer transition-colors ${
                      isActive
                        ? tab.isIncognito
                          ? 'bg-violet-600/25 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {tab.isIncognito ? (
                      <EyeOff className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                    ) : tab.isSleeping ? (
                      <Moon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <SiteFavicon url={tab.url} explicitSrc={tab.faviconUrl} title={tab.title} size="sm" />
                    )}
                    <span className="truncate flex-1 font-medium">{tab.title}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(tab.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {incognitoCount > 0 && (
              <button
                type="button"
                onClick={wipeIncognitoTabs}
                className="w-full py-1.5 px-3 rounded-lg text-xs font-medium bg-violet-600/20 text-violet-400 hover:bg-violet-600/30 transition-colors"
              >
                Xóa {incognitoCount} tab ẩn danh
              </button>
            )}
          </aside>
        )}

        {/* Single or Draggable Resizable Split Web Viewports */}
        <main
          ref={mainViewportRef}
          className="relative flex-1 flex min-w-0 min-h-0 overflow-hidden select-text"
        >
          {/* Invisible drag shield so iframes don't steal pointer events while resizing split view */}
          {isDraggingSplit && <div className="absolute inset-0 z-40 cursor-col-resize" />}

          <div
            className="h-full min-w-0 relative"
            style={{ width: splitTab ? `${splitRatio}%` : '100%' }}
          >
            {isElectronDesktop() ? (
              (() => {
                // Keep up to 8 most-recently-active live tabs mounted warm for 0ms instant tab switching & background audio!
                const warmDesktopTabs = workspaceTabs
                  .filter(
                    (t) =>
                      t.id === activeTab.id ||
                      (!t.isSleeping &&
                        t.id !== splitTab?.id &&
                        t.renderMode === 'live' &&
                        /^https?:\/\//i.test(t.url))
                  )
                  .sort((a, b) =>
                    a.id === activeTab.id
                      ? -1
                      : b.id === activeTab.id
                      ? 1
                      : b.lastActiveAt - a.lastActiveAt
                  )
                  .slice(0, 8);

                return warmDesktopTabs.map((tabItem) => {
                  const isCurrent = tabItem.id === activeTab.id;
                  return (
                    <div
                      key={tabItem.id}
                      className={isCurrent ? 'h-full w-full' : 'hidden'}
                    >
                      <WebViewport
                        tab={tabItem}
                        isPrimary={isCurrent}
                        zoomPercent={zoomPercent}
                        darkWeb={darkWeb}
                        findOpen={isCurrent && findOpen}
                        onCloseFind={() => setFindOpen(false)}
                        settings={settings}
                        bookmarks={cloud.bookmarks}
                        devices={cloud.devices}
                        currentDeviceId={cloud.currentDeviceId}
                        totalAdsBlocked={cloud.totalAdsBlocked}
                        sleepingTabCount={sleepingTabCount}
                        highlights={highlights}
                        onAddHighlight={addHighlight}
                        onDeleteHighlight={deleteHighlight}
                        onSaveSelectionToNote={saveSelectionToNote}
                        onNavigate={(id, input, preferReader) =>
                          void navigateTab(
                            id,
                            input,
                            preferReader ? { preferredRenderMode: 'reader' } : undefined
                          )
                        }
                        onPrefetch={prefetchUrl}
                        onReload={reloadTab}
                        onWakeTab={(id) => toggleTabSleep(id)}
                        onToggleRenderMode={toggleRenderMode}
                        onOpenPip={setPipVideo}
                        onSaveReadLater={saveToReadLater}
                        isSavedReadLater={Boolean(
                          tabItem.pageContent &&
                            readLater.some((r) => r.url === tabItem.pageContent!.finalUrl)
                        )}
                        onAddBookmark={(item) => void cloud.addBookmark(item)}
                        onRemoveBookmark={(id) => void cloud.removeBookmark(id)}
                        onOpenCustomize={() => setSidePanel('customize')}
                        onOpenPasswords={() => setSidePanel('passwords')}
                        onOpenNotes={() => setSidePanel('notes')}
                        onSyncDesktopTab={syncDesktopTabMeta}
                        onLittlePreview={setLittlePreviewUrl}
                        onOpenQr={(value, title) => setQuickQr({ value, title })}
                        onPinToDropShelf={handlePinTextToDropShelf}
                        onFormDraft={handleFormDraft}
                        onPageDigest={handlePageDigest}
                        activePartition={activeProfile.partition}
                        renderSettingsView={renderSettingsView}
                      />
                    </div>
                  );
                });
              })()
            ) : (
              <WebViewport
                tab={activeTab}
                isPrimary={true}
                zoomPercent={zoomPercent}
                darkWeb={darkWeb}
                findOpen={findOpen}
                onCloseFind={() => setFindOpen(false)}
                settings={settings}
                bookmarks={cloud.bookmarks}
                devices={cloud.devices}
                currentDeviceId={cloud.currentDeviceId}
                totalAdsBlocked={cloud.totalAdsBlocked}
                sleepingTabCount={sleepingTabCount}
                highlights={highlights}
                onAddHighlight={addHighlight}
                onDeleteHighlight={deleteHighlight}
                onSaveSelectionToNote={saveSelectionToNote}
                onNavigate={(id, input, preferReader) =>
                  void navigateTab(
                    id,
                    input,
                    preferReader ? { preferredRenderMode: 'reader' } : undefined
                  )
                }
                onPrefetch={prefetchUrl}
                onReload={reloadTab}
                onWakeTab={(id) => toggleTabSleep(id)}
                onToggleRenderMode={toggleRenderMode}
                onOpenPip={setPipVideo}
                onSaveReadLater={saveToReadLater}
                isSavedReadLater={Boolean(
                  activeTab.pageContent &&
                    readLater.some((r) => r.url === activeTab.pageContent!.finalUrl)
                )}
                onAddBookmark={(item) => void cloud.addBookmark(item)}
                onRemoveBookmark={(id) => void cloud.removeBookmark(id)}
                onOpenCustomize={() => setSidePanel('customize')}
                onOpenPasswords={() => setSidePanel('passwords')}
                onOpenNotes={() => setSidePanel('notes')}
                onSyncDesktopTab={syncDesktopTabMeta}
                onLittlePreview={setLittlePreviewUrl}
                onOpenQr={(value, title) => setQuickQr({ value, title })}
                onPinToDropShelf={handlePinTextToDropShelf}
                onFormDraft={handleFormDraft}
                onPageDigest={handlePageDigest}
                activePartition={activeProfile.partition}
                renderSettingsView={renderSettingsView}
              />
            )}
          </div>

          {splitTab && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                title="Kéo để chỉnh tỉ lệ 2 màn hình (nhấp đúp để chia đều 50/50)"
                onPointerDown={() => setIsDraggingSplit(true)}
                onDoubleClick={() => setSplitRatio(50)}
                className={`w-1.5 shrink-0 cursor-col-resize transition-colors flex items-center justify-center ${
                  isDraggingSplit
                    ? accent.barBg
                    : 'bg-slate-200 dark:bg-slate-800 hover:bg-blue-500/50'
                }`}
              >
                <span className="w-0.5 h-8 rounded-full bg-slate-400/70" />
              </div>

              <div
                className="h-full min-w-0 flex flex-col"
                style={{ width: `${100 - splitRatio}%` }}
              >
                <div className="px-3 py-1 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => selectTab(splitTab.id)}
                    className="font-medium text-slate-700 dark:text-slate-300 truncate hover:underline text-left flex items-center gap-1.5"
                  >
                    <SiteFavicon url={splitTab.url} explicitSrc={splitTab.faviconUrl} size="sm" />
                    <span className="truncate">{splitTab.title}</span>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={swapSplitPanes}
                      className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      title="Đổi vị trí 2 màn hình"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitTabId(null)}
                      className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      title="Đóng chế độ chia đôi"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 min-h-0">
                  <WebViewport
                    tab={splitTab}
                    isPrimary={false}
                    zoomPercent={zoomPercent}
                    darkWeb={darkWeb}
                    findOpen={false}
                    onCloseFind={() => setFindOpen(false)}
                    settings={settings}
                    bookmarks={cloud.bookmarks}
                    devices={cloud.devices}
                    currentDeviceId={cloud.currentDeviceId}
                    totalAdsBlocked={cloud.totalAdsBlocked}
                    sleepingTabCount={sleepingTabCount}
                    highlights={highlights}
                    onAddHighlight={addHighlight}
                    onDeleteHighlight={deleteHighlight}
                    onSaveSelectionToNote={saveSelectionToNote}
                    onNavigate={(id, input, preferReader) =>
                      void navigateTab(
                        id,
                        input,
                        preferReader ? { preferredRenderMode: 'reader' } : undefined
                      )
                    }
                    onPrefetch={prefetchUrl}
                    onReload={reloadTab}
                    onWakeTab={(id) => toggleTabSleep(id)}
                    onToggleRenderMode={toggleRenderMode}
                    onOpenPip={setPipVideo}
                    onSaveReadLater={saveToReadLater}
                    isSavedReadLater={Boolean(
                      splitTab.pageContent &&
                        readLater.some((r) => r.url === splitTab.pageContent!.finalUrl)
                    )}
                    onAddBookmark={(item) => void cloud.addBookmark(item)}
                    onRemoveBookmark={(id) => void cloud.removeBookmark(id)}
                    onOpenCustomize={() => setSidePanel('customize')}
                    onOpenPasswords={() => setSidePanel('passwords')}
                    onOpenNotes={() => setSidePanel('notes')}
                    onSyncDesktopTab={syncDesktopTabMeta}
                    onLittlePreview={setLittlePreviewUrl}
                    onOpenQr={(value, title) => setQuickQr({ value, title })}
                    onPinToDropShelf={handlePinTextToDropShelf}
                    onFormDraft={handleFormDraft}
                    onPageDigest={handlePageDigest}
                    activePartition={activeProfile.partition}
                    renderSettingsView={renderSettingsView}
                  />
                </div>
              </div>
            </>
          )}
        </main>

        {/* Contextual Right Side Panel */}
        {!focusMode && (
          <SidePanels
            mode={sidePanel}
            onClose={() => setSidePanel(null)}
            onChangeMode={setSidePanel}
            settings={settings}
            onUpdateSettings={cloud.updateSettings}
            activeTab={activeTab}
            tabs={tabs}
            bookmarks={cloud.bookmarks}
            history={cloud.history}
            readLater={readLater}
            onSaveReadLater={saveToReadLater}
            onToggleReadLaterDone={toggleReadLaterDone}
            onDeleteReadLater={deleteReadLater}
            onOpenReadLaterArticle={openReadLaterArticle}
            sessions={sessions}
            onSaveSession={saveSessionSnapshot}
            onRestoreSession={restoreSessionSnapshot}
            onDeleteSession={deleteSessionSnapshot}
            siteRules={siteRules}
            onUpdateSiteRule={updateSiteRule}
            onClearSiteRule={clearSiteRule}
            storedPin={storedPin}
            onSetupPin={handleSetupPin}
            onRemovePin={handleRemovePin}
            onLockNow={() => setIsBrowserLocked(true)}
            notes={notes}
            onAddNote={addQuickNote}
            onDeleteNote={deleteQuickNote}
            passwords={cloud.passwords}
            vaultMeta={cloud.vaultMeta}
            vaultKey={vaultKey}
            onSetVaultKey={setVaultKey}
            onSaveVaultMeta={cloud.saveVaultMasterMeta}
            onSavePassword={cloud.savePasswordItem}
            onDeletePassword={cloud.deletePasswordItem}
            totalAdsBlocked={cloud.totalAdsBlocked}
            user={cloud.user}
            syncStatus={cloud.syncStatus}
            authError={cloud.authError}
            devices={cloud.devices}
            currentDeviceId={cloud.currentDeviceId}
            onSignIn={cloud.signInWithGoogle}
            onSignOut={cloud.signOutAccount}
            onNavigate={(url) => void navigateTab(activeTab.id, url)}
            onPrefetch={prefetchUrl}
            onRemoveBookmark={(id) => void cloud.removeBookmark(id)}
            onClearHistory={cloud.clearHistory}
            onSleepBackgroundTabs={sleepBackgroundTabs}
            onToggleTabSleep={toggleTabSleep}
          />
        )}

        {/* Right-Edge Mini-App Quick Sidebar (Zalo Web, Messenger, ChatGPT, Quick Translate, Notes) */}
        <MiniAppSidebar
          visible={!focusMode && miniAppRailVisible}
          activeApp={activeMiniApp}
          workspaceId={workspaceId}
          partitionOverride={activeProfile.partition}
          onSelectApp={setActiveMiniApp}
          onOpenNotes={() => setSidePanel(sidePanel === 'notes' ? null : 'notes')}
          onOpenSnippets={() => setSnippetsOpen(true)}
          onOpenDropShelf={() => setDropShelfOpen(true)}
          onOpenInTab={(url) => {
            const nextTab = createInitialTab(workspaceId, false);
            setTabs((prev) => [...prev, nextTab]);
            setActiveTabId(nextTab.id);
            void navigateTab(nextTab.id, url);
          }}
        />
      </div>

      {/* Right-Click Smart Tab Context Menu (with Color Tab Group Picker) */}
      {tabContextMenu &&
        (() => {
          const targetTab = tabs.find((t) => t.id === tabContextMenu.tabId);
          if (!targetTab) return null;
          return (
            <div
              style={{ left: tabContextMenu.x, top: tabContextMenu.y }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-50 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 text-xs text-slate-800 dark:text-slate-200"
            >
              <div className="px-3 py-1.5 space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500">Gán nhóm màu</p>
                <div className="flex items-center gap-1.5">
                  {GROUP_COLOR_LIST.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => {
                        assignTabColorGroup(targetTab.id, col);
                        setTabContextMenu(null);
                      }}
                      title={TAB_GROUP_STYLES[col].name}
                      className={`w-4.5 h-4.5 rounded-full ${TAB_GROUP_STYLES[col].dot} hover:scale-110 transition-transform`}
                    />
                  ))}
                  {targetTab.groupId && (
                    <button
                      type="button"
                      onClick={() => {
                        assignTabColorGroup(targetTab.id, null);
                        setTabContextMenu(null);
                      }}
                      title="Gỡ khỏi nhóm"
                      className="ml-auto text-[10px] text-slate-500 hover:text-rose-500"
                    >
                      Gỡ
                    </button>
                  )}
                </div>
              </div>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  duplicateTab(targetTab.id);
                  setTabContextMenu(null);
                }}
                className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                Nhân đôi tab
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleTabPin(targetTab.id);
                  setTabContextMenu(null);
                }}
                className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <Pin className="w-3.5 h-3.5 text-slate-500" />
                {targetTab.isPinned ? 'Bỏ ghim tab' : 'Ghim tab lên đầu'}
              </button>
              {targetTab.id !== activeTab.id && (
                <button
                  type="button"
                  onClick={() => {
                    setSplitTabId(targetTab.id);
                    setTabContextMenu(null);
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <Columns2 className="w-3.5 h-3.5 text-slate-500" />
                  Mở song song ở Split View
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  toggleTabSleep(targetTab.id);
                  setTabContextMenu(null);
                }}
                className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <Moon className="w-3.5 h-3.5 text-emerald-500" />
                {targetTab.isSleeping ? 'Đánh thức tab' : 'Ngủ đông tiết kiệm pin'}
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  closeOtherTabs(targetTab.id);
                  setTabContextMenu(null);
                }}
                className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left text-rose-600 dark:text-rose-400"
              >
                <X className="w-3.5 h-3.5" />
                Đóng tất cả tab khác
              </button>
            </div>
          );
        })()}

      {/* Floating Picture-in-Picture Mini Video Player */}
      <PipPlayerOverlay
        video={pipVideo}
        onExpandToTab={(url) => {
          setPipVideo(null);
          void navigateTab(activeTab.id, url);
        }}
        onClose={() => setPipVideo(null)}
      />

      {/* Quick Browser PIN Lock Screen */}
      <PinLockOverlay
        isLocked={isBrowserLocked}
        storedPin={storedPin}
        openTabCount={tabs.length}
        onUnlock={() => setIsBrowserLocked(false)}
      />

      {/* Ctrl+K Command Palette */}
      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        tabs={tabs}
        closedTabs={closedTabs}
        onSelectTab={selectTab}
        onNewTab={(incog) => createNewTab(incog)}
        onReopenClosedTab={reopenClosedTab}
        onAutoGroupTabs={autoGroupTabsByDomain}
        onLockBrowser={handleTriggerLock}
        onToggleSplitView={handleToggleSplitView}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        onSleepBackgroundTabs={sleepBackgroundTabs}
        onOpenPanel={setSidePanel}
        onNavigateActive={(input) => void navigateTab(activeTab.id, input)}
      />
      {/* Floating Download Manager Tray */}
      <DownloadTray
        open={downloadsOpen}
        downloads={downloads}
        onClose={() => setDownloadsOpen(false)}
        onAction={handleDownloadAction}
        onClearCompleted={() =>
          setDownloads((prev) => prev.filter((d) => d.state === 'progressing' || d.state === 'paused'))
        }
      />

      {/* Quick Screenshot Capture Preview Modal */}
      <ScreenshotModal
        dataUrl={screenshotDataUrl}
        pageTitle={activeTab.title}
        pageUrl={activeTab.url}
        onClose={() => setScreenshotDataUrl(null)}
        onSaveToNote={saveSelectionToNote}
      />

      {/* Right-Click Quick Translate Modal */}
      <QuickTranslateModal
        sourceText={quickTranslateText}
        pageUrl={activeTab.url}
        onClose={() => setQuickTranslateText(null)}
        onSaveToNote={saveSelectionToNote}
      />

      {/* Multi-Profile Switcher & Google Account Hub Popover */}
      <ProfileHubPopover
        open={profileHubOpen}
        profiles={profiles}
        activeProfile={activeProfile}
        user={cloud.user}
        syncStatus={cloud.syncStatus}
        authError={cloud.authError}
        hasPin={Boolean(storedPin)}
        onClose={() => setProfileHubOpen(false)}
        onSelectProfile={handleSelectProfile}
        onCreateProfile={handleCreateProfile}
        onUpdateProfile={handleUpdateProfile}
        onDeleteProfile={handleDeleteProfile}
        onSignInGoogle={cloud.signInWithGoogle}
        onSwitchGoogleAccount={cloud.switchGoogleAccount}
        onSignOut={cloud.signOutAccount}
        onOpenSettings={openSettingsTab}
        onOpenPasswords={() => setSidePanel('passwords')}
        onOpenIncognito={() => createNewTab(true)}
        onTriggerLock={handleTriggerLock}
      />

      {/* Chrome 2026 Grouped Card Browser Menu (⋮) with Nested "Công cụ khác" Submenu */}
      <BrowserMenuPopover
        open={menuOpen}
        zoomPercent={zoomPercent}
        darkWeb={darkWeb}
        liteMode={Boolean(settings.liteMode)}
        verticalTabs={settings.tabLayout === 'vertical'}
        miniAppRailVisible={miniAppRailVisible}
        hasUnreadReadLater={readLater.some((r) => !r.isRead)}
        hasPin={Boolean(storedPin)}
        detectedMediaCount={detectedMedia.length}
        dropShelfCount={dropShelfItems.length}
        activeProfileName={activeProfile.name}
        activeProfileSignedIn={Boolean(cloud.user)}
        activeProfilePhotoUrl={cloud.user?.photoURL}
        activeProfileInitials={activeProfile.avatarText || getInitials(activeProfile.name)}
        onClose={() => setMenuOpen(false)}
        onZoomChange={(next) => {
          const clamped = Math.min(150, Math.max(70, next));
          setZoomPercent(clamped);
          if (activeTab.url.startsWith('http')) {
            const dom = extractDomain(activeTab.url);
            if (dom) updateSiteRule(dom, { zoomPercent: clamped === 100 ? undefined : clamped });
          }
        }}
        onToggleDarkWeb={() => {
          const next = !darkWeb;
          setDarkWeb(next);
          if (activeTab.url.startsWith('http')) {
            const dom = extractDomain(activeTab.url);
            if (dom) updateSiteRule(dom, { darkWeb: next ? true : undefined });
          }
        }}
        onToggleFind={() => setFindOpen((v) => !v)}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        onToggleLiteMode={() => cloud.updateSettings({ liteMode: !settings.liteMode })}
        onToggleVerticalTabs={() =>
          cloud.updateSettings({
            tabLayout: settings.tabLayout === 'vertical' ? 'horizontal' : 'vertical',
          })
        }
        onToggleMiniAppRail={() => setMiniAppRailVisible((v) => !v)}
        onOpenPanel={(panel) => setSidePanel(sidePanel === panel ? null : panel)}
        onOpenDownloads={() => setDownloadsOpen(true)}
        onOpenSettings={openSettingsTab}
        onOpenNewTab={(incog) => createNewTab(incog)}
        onOpenWindowLabel={() => setWindowLabelOpen(true)}
        onOpenNewWindow={() => handleOpenNewWindow()}
        onOpenMediaDownloader={() => setMediaPopoverOpen(true)}
        onOpenSnippetsVault={() => setSnippetsOpen(true)}
        onOpenDropShelf={() => setDropShelfOpen(true)}
        onOpenPageTools={() => setPageToolsOpen(true)}
        onOpenProfileHub={() => setProfileHubOpen(true)}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onCaptureScreenshot={() => void handleCaptureScreenshot()}
        onPrintPage={handlePrintActivePage}
        onOpenDevTools={isElectronDesktop() ? handleOpenDevTools : undefined}
        onTriggerBossKey={() => setBossKeyOpen(true)}
        windowLabel={windowLabel}
        onTriggerLock={handleTriggerLock}
      />

      {/* Taskbar Window Annotation & Multi-Window Popover */}
      <WindowLabelPopover
        open={windowLabelOpen}
        label={windowLabel}
        color={windowLabelColor}
        isDesktop={isElectronDesktop()}
        onClose={() => setWindowLabelOpen(false)}
        onSave={handleSaveWindowLabel}
        onOpenNewWindow={handleOpenNewWindow}
      />

      {/* Built-in Media Sniffer & Downloader (Video / MP3) */}
      <MediaDownloaderPopover
        open={mediaPopoverOpen}
        activeUrl={activeTab.url}
        activeTitle={activeTab.title}
        activePartition={activeProfile.partition}
        detectedMedia={detectedMedia}
        onClose={() => setMediaPopoverOpen(false)}
        onOpenPip={setPipVideo}
        onClearDetected={() => setDetectedMedia([])}
      />

      {/* Page Tools Hub: Auto-Refresh & Watcher, 1-Click Site Burner, Clean Link, QR, Boss Key, Form Recovery */}
      <PageToolsPopover
        open={pageToolsOpen}
        pageUrl={activeTab.url}
        pageTitle={activeTab.title}
        autoRefresh={autoRefreshMap[activeTab.id]}
        formDrafts={formDrafts}
        onClose={() => setPageToolsOpen(false)}
        onSetAutoRefresh={handleSetAutoRefresh}
        onBurnCurrentSite={handleBurnCurrentSite}
        onOpenQr={(url) => setQuickQr({ value: url, title: activeTab.title || 'Mã QR trang hiện tại' })}
        onTriggerBossKey={() => setBossKeyOpen(true)}
        onPasteDraft={(text) => {
          handleInsertSnippetIntoPage(text);
          setPageToolsOpen(false);
        }}
        onDeleteDraft={(id) => {
          const next = formDrafts.filter((d) => d.id !== id);
          setFormDrafts(next);
          saveFormDrafts(next);
        }}
        onClearDrafts={() => {
          setFormDrafts([]);
          saveFormDrafts([]);
        }}
      />

      {/* Drop Shelf / Pinboard Drawer */}
      <DropShelfModal
        open={dropShelfOpen}
        items={dropShelfItems}
        currentPageUrl={activeTab.url}
        currentPageTitle={activeTab.title}
        onClose={() => setDropShelfOpen(false)}
        onAddItem={handleAddDropShelfItem}
        onRemoveItem={(id) => setDropShelfItems((prev) => prev.filter((i) => i.id !== id))}
        onClearAll={() => setDropShelfItems([])}
        onOpenUrl={(url) => createNewTab(false, url)}
      />

      {/* Offline Client-Side QR Code Generator & Clean URL Modal */}
      <QuickQrModal
        value={quickQr?.value || null}
        title={quickQr?.title}
        onClose={() => setQuickQr(null)}
      />

      {/* Boss Key Instant Neutral Decoy Screen (Alt+B) */}
      <BossKeyOverlay open={bossKeyOpen} onExit={() => setBossKeyOpen(false)} />

      {/* Arc-Style Shift+Click / Right-Click Little Preview */}
      <LittlePreviewModal
        url={littlePreviewUrl}
        activePartition={activeProfile.partition}
        onClose={() => setLittlePreviewUrl(null)}
        onOpenInNewTab={(url) => createNewTab(false, url)}
      />

      {/* Clipboard History & Reusable Snippets Vault (Alt+V) */}
      <SnippetsVaultModal
        open={snippetsOpen}
        snippets={snippets}
        clipboardHistory={clipboardHistory}
        onClose={() => setSnippetsOpen(false)}
        onAddSnippet={handleAddSnippet}
        onDeleteSnippet={handleDeleteSnippet}
        onClearClipboardHistory={() => setClipboardHistory([])}
        onCaptureClipboardNow={handleCaptureClipboardNow}
        onInsertIntoPage={handleInsertSnippetIntoPage}
      />

      {/* Subtle Auto-Routing / Watcher / Burner Toast */}
      {routingToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/95 text-white border border-slate-700 shadow-xl text-xs font-medium">
          <Route className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>{routingToast}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
