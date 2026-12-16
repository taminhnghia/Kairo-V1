import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BatteryCharging,
  Bookmark,
  BookMarked,
  BookOpen,
  Clock,
  Cloud,
  Columns2,
  Contrast,
  Copy,
  ExternalLink,
  EyeOff,
  FolderArchive,
  FolderKanban,
  Home,
  KeyRound,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Palette,
  Pin,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  StickyNote,
  Wrench,
  X,
  Zap,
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
import {
  dispatchWebViewCommand,
  getDesktopBridge,
  isElectronDesktop,
} from './lib/desktopBridge';

const NOTES_LOCAL_KEY = 'kairo_quick_notes_v1';
const READ_LATER_LOCAL_KEY = 'kairo_read_later_v1';
const SITE_RULES_LOCAL_KEY = 'kairo_site_rules_v1';
const HIGHLIGHTS_LOCAL_KEY = 'kairo_highlights_v1';
const SESSIONS_LOCAL_KEY = 'kairo_sessions_v1';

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

export default function App() {
  const cloud = useCloudSync();
  const { settings } = cloud;
  const accent = ACCENT_THEMES[settings.accentColor];

  const [workspaceId, setWorkspaceId] = useState<WorkspaceId>('personal');
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createInitialTab('personal', false)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const [splitTabId, setSplitTabId] = useState<string | null>(null);
  const [closedTabs, setClosedTabs] = useState<ClosedTabRecord[]>([]);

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

  // Keep omnibox synced with active tab URL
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
        void desktop.preconnect?.(rawUrl);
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
    [siteRules, settings.adBlockLevel, settings.httpsOnly, settings.antiFingerprint, settings.liteMode]
  );

  // Core Fast Navigation Engine (Stale-While-Revalidate instant cache + Lite Mode + Per-Site Rules)
  const navigateTab = useCallback(
    async (
      tabId: string,
      rawInput: string,
      options?: { pushHistory?: boolean; bypassCache?: boolean; preferredRenderMode?: RenderMode }
    ) => {
      const pushHistory = options?.pushHistory ?? true;
      const normalized = normalizeOmniboxInput(rawInput);

      const targetDomain = normalized.type === 'url' ? extractDomain(normalized.target) : '';

      // Native Electron Desktop Fast-Path: open 100% of websites & Google Search directly in real Chromium <webview>!
      if (
        isElectronDesktop() &&
        (normalized.type === 'url' || normalized.type === 'search') &&
        options?.preferredRenderMode !== 'reader' &&
        options?.preferredRenderMode !== 'clean'
      ) {
        const desktopUrl =
          normalized.type === 'search'
            ? `https://www.google.com/search?q=${encodeURIComponent(normalized.target)}`
            : normalized.target;
        const desktopDomain = extractDomain(desktopUrl);
        const desktopTitle =
          normalized.type === 'search'
            ? `${normalized.target} - Google`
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
      settings.adBlockLevel,
      settings.httpsOnly,
      settings.antiFingerprint,
      cloud.incrementAdsBlocked,
      cloud.recordHistory,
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
      const delta = typeof (payload as { delta?: number })?.delta === 'number' ? (payload as { delta?: number }).delta! : 1;
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabId ? { ...t, adsBlockedCount: (t.adsBlockedCount || 0) + delta } : t
        )
      );
    });
    return () => {
      unsubOpen();
      unsubAd();
    };
  }, [workspaceId, activeTabId, navigateTab]);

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

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        if (activeTab.pageContent && !activeTab.pageContent.youtube) {
          e.preventDefault();
          setFindOpen(true);
        }
      } else if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleTriggerLock();
      } else if (e.altKey && e.key.toLowerCase() === 't' && !e.shiftKey) {
        e.preventDefault();
        createNewTab(false);
      } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        reopenClosedTab();
      } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNewTab(true);
      } else if (e.key === 'Escape') {
        if (findOpen) setFindOpen(false);
        else if (paletteOpen) setPaletteOpen(false);
        else if (focusMode) setFocusMode(false);
        else if (tabContextMenu) setTabContextMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    createNewTab,
    reopenClosedTab,
    handleTriggerLock,
    paletteOpen,
    focusMode,
    findOpen,
    tabContextMenu,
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

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50 dark:bg-[#0B1120] select-none">
      {/* 1. SLEEK HORIZONTAL TAB BAR (hidden in Focus Mode or Vertical layout) */}
      {!focusMode && settings.tabLayout === 'horizontal' && (
        <header className={`h-10 px-2.5 flex items-center gap-2 border-b ${chromeTopClass}`}>
          {/* Kairo Brand & Workspace Switcher */}
          <div className="flex items-center gap-2 shrink-0 pr-2 border-r border-slate-300/60 dark:border-slate-800">
            <div className="flex items-center gap-1.5 pl-0.5">
              <KairoLogo className="w-5 h-5" />
              <span className="font-display text-xs font-bold tracking-tight whitespace-nowrap">
                {BRAND_NAME}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/75 dark:bg-slate-900">
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => switchWorkspace(ws.id)}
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
                        className={`group h-8.5 px-2.5 rounded-t-xl flex items-center gap-2 text-xs cursor-pointer transition-colors shrink-0 ${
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
              title="Mở tab mới (Alt+T)"
              className="p-1.5 mb-0.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>

            {workspaceTabs.filter((t) => t.url.startsWith('http')).length >= 2 && (
              <button
                type="button"
                onClick={autoGroupTabsByDomain}
                title="Tự động gom các tab theo tên miền"
                className="p-1.5 mb-0.5 rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <FolderKanban className="w-3.5 h-3.5" />
              </button>
            )}

            {closedTabs.length > 0 && (
              <button
                type="button"
                onClick={reopenClosedTab}
                title={`Mở lại tab vừa đóng: ${closedTabs[0].title} (Alt+Shift+T)`}
                className="p-1.5 mb-0.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Incognito Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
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
          </div>
        </header>
      )}

      {/* 2. NAVIGATION & SMART OMNIBOX TOOLBAR */}
      {!focusMode && (
        <div
          className={`relative px-3 ${
            settings.density === 'compact' ? 'py-1.5' : 'py-2'
          } border-b flex items-center gap-2 ${toolbarClass}`}
        >
          {/* Navigation Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={goBack}
              disabled={!canGoBack}
              title="Quay lại"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goForward}
              disabled={!canGoForward}
              title="Tiến tới"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => reloadTab(activeTab.id)}
              title="Tải lại trang"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${activeTab.isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => void navigateTab(activeTab.id, 'kairo://newtab')}
              title="Trang chủ Tab mới"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors hidden sm:inline-flex"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          {/* Unified Smart Omnibox with Inline Mode Switcher & Live Autocomplete */}
          <div className="relative flex-1 min-w-0">
            <form onSubmit={handleAddressSubmit}>
              <div
                className={`h-9 rounded-xl px-3 flex items-center gap-2 border transition-all ring-2 ring-transparent ${accent.ring} ${
                  isIncognitoActive
                    ? 'bg-[#13111C] border-violet-400/25 text-white'
                    : 'bg-slate-100/90 dark:bg-slate-950 border-slate-200/90 dark:border-slate-800 text-slate-900 dark:text-white'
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

          {/* Zoom + Power Actions */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            {/* Compact Zoom + Force Dark Web + Find-in-Page Controls */}
            {activePage && !activePage.youtube && (
              <>
                <button
                  type="button"
                  onClick={() => setDarkWeb((v) => !v)}
                  title={
                    darkWeb
                      ? 'Tắt Nền tối cho trang web này'
                      : 'Bật Nền tối tự động cho mọi trang web (bảo vệ mắt)'
                  }
                  className={`p-1.5 rounded-lg transition-colors ${
                    darkWeb
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Contrast className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFindOpen((v) => !v)}
                  title="Tìm chữ trên trang (Ctrl+F)"
                  className={`p-1.5 rounded-lg transition-colors hidden sm:inline-flex ${
                    findOpen
                      ? accent.softBg
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
                <div className="hidden xl:flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/80 px-1 py-0.5 mr-0.5 text-[11px] tabular-nums">
                  <button
                    type="button"
                    onClick={() => setZoomPercent((z) => Math.max(75, z - 10))}
                    title="Thu nhỏ"
                    className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomPercent(100)}
                    title="Đặt lại 100%"
                    className="px-1 font-mono text-slate-700 dark:text-slate-300"
                  >
                    {zoomPercent}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomPercent((z) => Math.min(150, z + 10))}
                    title="Phóng to"
                    className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={handleToggleSplitView}
              title="Chia đôi màn hình (Split View)"
              className={`p-1.5 rounded-lg transition-colors hidden md:inline-flex ${
                splitTab
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Columns2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setFocusMode(true)}
              title="Chế độ Tập trung toàn màn hình (ESC để thoát)"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors hidden lg:inline-flex"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'reading' ? null : 'reading')}
              title="Danh sách Đọc sau & Xuất Markdown / PDF"
              className={`relative p-1.5 rounded-lg transition-colors ${
                sidePanel === 'reading'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BookMarked className="w-4 h-4" />
              {readLater.some((r) => !r.isRead) && (
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 absolute top-1 right-1" />
              )}
            </button>

            <button
              type="button"
              onClick={handleTriggerLock}
              title={
                storedPin
                  ? 'Khóa nhanh trình duyệt bằng mã PIN (Alt+L)'
                  : 'Thiết lập mã PIN khóa nhanh trình duyệt'
              }
              className={`p-1.5 rounded-lg transition-colors ${
                storedPin
                  ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/10'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Lock className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'notes' ? null : 'notes')}
              title="Ghi chú nhanh & Trích dẫn trang"
              className={`p-1.5 rounded-lg transition-colors ${
                sidePanel === 'notes'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <StickyNote className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'passwords' ? null : 'passwords')}
              title="Trình quản lý mật khẩu mã hóa"
              className={`p-1.5 rounded-lg transition-colors ${
                sidePanel === 'passwords'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <KeyRound className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'sessions' ? null : 'sessions')}
              title="Lưu & Khôi phục Phiên làm việc (Tab Snapshots)"
              className={`p-1.5 rounded-lg transition-colors hidden md:inline-flex ${
                sidePanel === 'sessions'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FolderArchive className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'tools' ? null : 'tools')}
              title="Tiện ích nhanh (Pomodoro, Máy tính, Đổi đơn vị)"
              className={`p-1.5 rounded-lg transition-colors hidden md:inline-flex ${
                sidePanel === 'tools'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Wrench className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => cloud.updateSettings({ liteMode: !settings.liteMode })}
              title={
                settings.liteMode
                  ? 'Chế độ Siêu Nhẹ (Lite Mode) đang BẬT — bấm để tắt'
                  : 'Bật Chế độ Siêu Nhẹ (Lite Mode) tăng tốc tải trang'
              }
              className={`p-1.5 rounded-lg transition-colors ${
                settings.liteMode
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Zap className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'performance' ? null : 'performance')}
              title="Hiệu suất & Tốc độ tải"
              className={`p-1.5 rounded-lg transition-colors ${
                sidePanel === 'performance' || settings.batterySaver
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BatteryCharging className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'bookmarks' ? null : 'bookmarks')}
              title="Dấu trang"
              className={`p-1.5 rounded-lg transition-colors hidden sm:inline-flex ${
                sidePanel === 'bookmarks'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'history' ? null : 'history')}
              title="Lịch sử duyệt web"
              className={`p-1.5 rounded-lg transition-colors hidden sm:inline-flex ${
                sidePanel === 'history'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Clock className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'customize' ? null : 'customize')}
              title="Tùy biến giao diện"
              className={`p-1.5 rounded-lg transition-colors ${
                sidePanel === 'customize'
                  ? accent.softBg
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Palette className="w-4 h-4" />
            </button>

            <InstallAppButton />

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'sync' ? null : 'sync')}
              title={cloud.user ? `Đã đồng bộ: ${cloud.user.email}` : 'Đăng nhập đồng bộ đa thiết bị'}
              className={`ml-0.5 inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                sidePanel === 'sync'
                  ? accent.softBg
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
              }`}
            >
              {cloud.user?.photoURL ? (
                <img
                  src={cloud.user.photoURL}
                  alt={cloud.user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">
                {cloud.user ? 'Đã đồng bộ' : 'Đồng bộ'}
              </span>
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
      <OfflineIndicator />
    </div>
  );
}
