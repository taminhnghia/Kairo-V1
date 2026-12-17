import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileDown,
  Globe,
  Highlighter,
  Languages,
  Layers,
  Moon,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  HighlightColor,
  PageContent,
  PipVideoState,
  ReaderTheme,
  RenderMode,
  SyncedDeviceItem,
  WebHighlight,
} from '../types/browser';
import { ACCENT_THEMES } from '../lib/browserData';
import { downloadArticleMarkdown, exportArticleToPdf } from '../lib/exportArticle';
import { NewTabPage } from './NewTabPage';
import { ElectronWebView } from './ElectronWebView';
import { MusicViewport } from './MusicViewport';
import { ProtectedAppHub } from './ProtectedAppHub';
import { YouTubeViewport } from './YouTubeViewport';
import { isElectronDesktop } from '../lib/desktopBridge';
import { smartConvertSelection } from '../lib/powerTools';

interface WebViewportProps {
  tab: BrowserTab;
  isPrimary: boolean;
  zoomPercent: number;
  darkWeb: boolean;
  findOpen: boolean;
  onCloseFind: () => void;
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  devices: SyncedDeviceItem[];
  currentDeviceId: string;
  totalAdsBlocked: number;
  sleepingTabCount: number;
  highlights: WebHighlight[];
  onAddHighlight: (url: string, text: string, color: HighlightColor) => void;
  onDeleteHighlight: (id: string) => void;
  onSaveSelectionToNote: (title: string, content: string, sourceUrl: string) => void;
  onNavigate: (tabId: string, input: string, preferReader?: boolean) => void;
  onPrefetch: (url: string) => void;
  onReload: (tabId: string) => void;
  onWakeTab: (tabId: string) => void;
  onToggleRenderMode: (tabId: string, mode: RenderMode) => void;
  onOpenPip: (video: PipVideoState) => void;
  onSaveReadLater: (page: PageContent) => void;
  isSavedReadLater: boolean;
  onAddBookmark: (input: { title: string; url: string; folder?: string; isPinned?: boolean }) => void;
  onRemoveBookmark: (id: string) => void;
  onOpenCustomize: () => void;
  onOpenPasswords: () => void;
  onOpenNotes: () => void;
  activePartition?: string;
  renderSettingsView?: () => React.ReactNode;
  onLittlePreview?: (url: string) => void;
  onOpenQr?: (value: string, title?: string) => void;
  onPinToDropShelf?: (text: string, sourceUrl?: string) => void;
  onFormDraft?: (draft: { url: string; pageTitle: string; fieldLabel: string; text: string }) => void;
  onPageDigest?: (tabId: string, digest: string) => void;
  onSyncDesktopTab?: (
    tabId: string,
    patch: {
      url?: string;
      title?: string;
      faviconUrl?: string;
      isLoading?: boolean;
    }
  ) => void;
}

const HIGHLIGHT_CLASSES: Record<HighlightColor, string> = {
  yellow: 'bg-amber-200/90 dark:bg-amber-400/35 text-slate-950 dark:text-amber-50 rounded-xs px-0.5',
  green: 'bg-emerald-200/90 dark:bg-emerald-400/35 text-slate-950 dark:text-emerald-50 rounded-xs px-0.5',
  pink: 'bg-rose-200/90 dark:bg-rose-400/35 text-slate-950 dark:text-rose-50 rounded-xs px-0.5',
  blue: 'bg-sky-200/90 dark:bg-sky-400/35 text-slate-950 dark:text-sky-50 rounded-xs px-0.5',
};

const HIGHLIGHT_DOTS: Array<{ color: HighlightColor; label: string; dot: string }> = [
  { color: 'yellow', label: 'Vàng', dot: 'bg-amber-400' },
  { color: 'green', label: 'Xanh lá', dot: 'bg-emerald-400' },
  { color: 'pink', label: 'Hồng', dot: 'bg-rose-400' },
  { color: 'blue', label: 'Xanh dương', dot: 'bg-sky-400' },
];

function renderBionicSegment(text: string, keyPrefix: string): React.ReactNode {
  const tokens = text.split(/(\s+)/);
  return tokens.map((tok, idx) => {
    if (!tok || /^\s+$/.test(tok) || tok.length <= 1) return tok;
    const splitAt = tok.length <= 3 ? 1 : Math.ceil(tok.length * 0.45);
    return (
      <React.Fragment key={`${keyPrefix}-${idx}`}>
        <strong className="font-semibold">{tok.slice(0, splitAt)}</strong>
        {tok.slice(splitAt)}
      </React.Fragment>
    );
  });
}

function renderHighlightedText(
  text: string,
  query: string,
  savedHighlights: WebHighlight[] = [],
  bionic = false
): React.ReactNode {
  const q = query.trim();
  const activeSnippets = savedHighlights
    .map((h) => h.text.trim())
    .filter((t) => t.length >= 3 && text.toLowerCase().includes(t.toLowerCase()));

  if (!q && activeSnippets.length === 0) {
    return bionic ? renderBionicSegment(text, 'bio') : text;
  }

  const patterns: Array<{ text: string; className: string }> = [];
  if (q) {
    patterns.push({ text: q, className: 'bg-amber-300 text-slate-950 px-0.5 rounded-xs ring-1 ring-amber-500' });
  }
  for (const h of savedHighlights) {
    const t = h.text.trim();
    if (t.length >= 3 && text.toLowerCase().includes(t.toLowerCase())) {
      patterns.push({ text: t, className: HIGHLIGHT_CLASSES[h.color] });
    }
  }
  if (patterns.length === 0) {
    return bionic ? renderBionicSegment(text, 'bio') : text;
  }

  // Sort longer matches first so overlapping highlights don't break
  patterns.sort((a, b) => b.text.length - a.text.length);
  const regex = new RegExp(
    `(${patterns.map((p) => p.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  );
  const parts = text.split(regex);
  return parts.map((part, i) => {
    const matched = patterns.find((p) => p.text.toLowerCase() === part.toLowerCase());
    if (matched) {
      return (
        <mark key={i} className={matched.className}>
          {part}
        </mark>
      );
    }
    return bionic ? renderBionicSegment(part, `p-${i}`) : part;
  });
}

export const WebViewport: React.FC<WebViewportProps> = ({
  tab,
  isPrimary,
  zoomPercent,
  darkWeb,
  findOpen,
  onCloseFind,
  settings,
  bookmarks,
  devices,
  currentDeviceId,
  totalAdsBlocked,
  sleepingTabCount,
  highlights,
  onAddHighlight,
  onDeleteHighlight,
  onSaveSelectionToNote,
  onNavigate,
  onPrefetch,
  onReload,
  onWakeTab,
  onToggleRenderMode,
  onOpenPip,
  onSaveReadLater,
  isSavedReadLater,
  onAddBookmark,
  onRemoveBookmark,
  onOpenCustomize,
  onOpenPasswords,
  onOpenNotes,
  activePartition,
  renderSettingsView,
  onLittlePreview,
  onOpenQr,
  onPinToDropShelf,
  onFormDraft,
  onPageDigest,
  onSyncDesktopTab,
}) => {
  const accent = ACCENT_THEMES[settings.accentColor];
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('light');
  const [bionicReading, setBionicReading] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findStats, setFindStats] = useState<{ active: number; total: number }>({
    active: 0,
    total: 0,
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);

  // Inline Instant Translate, Smart Converter & Web Highlighter selection popover state
  const [selectedText, setSelectedText] = useState('');
  const [selectionRect, setSelectionRect] = useState<{ top: number; left: number } | null>(null);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [showHighlightsPanel, setShowHighlightsPanel] = useState(false);
  const smartConversion = useMemo(() => smartConvertSelection(selectedText), [selectedText]);

  const cleanIframeRef = useRef<HTMLIFrameElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const readerContainerRef = useRef<HTMLDivElement>(null);

  // Stop speech when tab/page changes or component unmounts
  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    stopSpeaking();
    setSelectedText('');
    setSelectionRect(null);
    setTranslatedText(null);
    return () => stopSpeaking();
  }, [tab.id, tab.url, stopSpeaking]);

  // Listen for safe link-click, hover prefetch & find-result messages from Clean Web sandboxed iframe
  useEffect(() => {
    if (!isPrimary) return;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'KAIRO_NAV' || data.type === 'VELOCE_NAV') {
        if (typeof data.url !== 'string') return;
        try {
          const parsed = new URL(data.url);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            onNavigate(tab.id, parsed.toString());
          }
        } catch {
          // ignore invalid URLs
        }
      } else if (data.type === 'KAIRO_PREFETCH') {
        if (typeof data.url !== 'string') return;
        try {
          const parsed = new URL(data.url);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            onPrefetch(parsed.toString());
          }
        } catch {
          // ignore
        }
      } else if (data.type === 'KAIRO_FIND_RESULT') {
        setFindStats({
          active: typeof data.active === 'number' ? data.active : 0,
          total: typeof data.total === 'number' ? data.total : 0,
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isPrimary, tab.id, onNavigate, onPrefetch]);

  // Sync Force Dark Web mode to Clean Web iframe
  const syncDarkWebToIframe = useCallback(() => {
    cleanIframeRef.current?.contentWindow?.postMessage(
      { type: 'KAIRO_DARK_WEB', enabled: darkWeb },
      '*'
    );
  }, [darkWeb]);

  useEffect(() => {
    syncDarkWebToIframe();
  }, [syncDarkWebToIframe]);

  // Focus Find input when opened & clear highlights when closed
  useEffect(() => {
    if (!isPrimary) return;
    if (findOpen) {
      window.setTimeout(() => findInputRef.current?.focus(), 25);
    } else {
      setFindQuery('');
      setFindStats({ active: 0, total: 0 });
      cleanIframeRef.current?.contentWindow?.postMessage({ type: 'KAIRO_FIND_CLEAR' }, '*');
    }
  }, [findOpen, isPrimary]);

  // Trigger search in Clean Web iframe on query change
  useEffect(() => {
    if (!isPrimary || !findOpen) return;
    if (tab.renderMode === 'clean') {
      cleanIframeRef.current?.contentWindow?.postMessage(
        { type: 'KAIRO_FIND', query: findQuery },
        '*'
      );
    }
  }, [findQuery, findOpen, isPrimary, tab.renderMode]);

  // Count matches in Reader mode
  const readerMatchCount = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q || !tab.pageContent) return 0;
    let count = 0;
    const countIn = (s?: string) => {
      if (!s) return;
      const lower = s.toLowerCase();
      let idx = 0;
      while ((idx = lower.indexOf(q, idx)) !== -1) {
        count += 1;
        idx += q.length;
      }
    };
    countIn(tab.pageContent.title);
    countIn(tab.pageContent.description);
    for (const b of tab.pageContent.readerBlocks) {
      countIn(b.text);
      if (b.items) b.items.forEach(countIn);
    }
    return count;
  }, [findQuery, tab.pageContent]);

  const toggleAudioReader = () => {
    if (!tab.pageContent || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    const textParts: string[] = [tab.pageContent.title];
    if (tab.pageContent.description) textParts.push(tab.pageContent.description);
    for (const b of tab.pageContent.readerBlocks) {
      if (b.text) textParts.push(b.text);
      if (b.items) textParts.push(b.items.join('. '));
    }
    const fullText = textParts.join('. ').slice(0, 12000);
    if (!fullText.trim()) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(fullText);
    const hasVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      fullText
    );
    utterance.lang = hasVietnamese ? 'vi-VN' : 'en-US';
    utterance.rate = speechRate;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // 1. Sleeping Tab Hibernation Screen
  if (tab.isSleeping) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] p-6">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl mx-auto bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Moon className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Tab đang ngủ đông để tiết kiệm pin
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {tab.title} đã được tạm giải phóng bộ nhớ RAM và CPU nền. Nhấn để tiếp tục ngay lập tức.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onWakeTab(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors ${accent.bgSolid} ${accent.bgSolidHover}`}
          >
            <Zap className="w-4 h-4" />
            Đánh thức tab
          </button>
        </div>
      </div>
    );
  }

  // 2. New Tab Page
  if (tab.url === 'kairo://newtab' || tab.url === 'veloce://newtab') {
    return (
      <NewTabPage
        isIncognito={tab.isIncognito}
        settings={settings}
        bookmarks={bookmarks}
        devices={devices}
        currentDeviceId={currentDeviceId}
        totalAdsBlocked={totalAdsBlocked}
        sleepingTabCount={sleepingTabCount}
        onNavigate={(input, preferReader) => onNavigate(tab.id, input, preferReader)}
        onPrefetch={onPrefetch}
        onAddBookmark={onAddBookmark}
        onRemoveBookmark={onRemoveBookmark}
        onOpenCustomize={onOpenCustomize}
        onOpenPasswords={onOpenPasswords}
        onOpenNotes={onOpenNotes}
      />
    );
  }

  // 2a. Full Chrome-Style Browser Settings Page (kairo://settings)
  if (tab.url === 'kairo://settings' && renderSettingsView) {
    return <>{renderSettingsView()}</>;
  }

  // 2b. Native Electron Desktop Chromium <webview> (MUST mount BEFORE loading skeleton so <webview> actually loads!)
  if (
    isElectronDesktop() &&
    tab.renderMode === 'live' &&
    /^https?:\/\//i.test(tab.url) &&
    !tab.pageContent?.music &&
    !tab.pageContent?.youtube
  ) {
    return (
      <ElectronWebView
        key={`desktop-wv-${tab.id}-${activePartition || tab.workspaceId}`}
        tabId={tab.id}
        url={tab.url}
        workspaceId={tab.workspaceId}
        partitionOverride={activePartition}
        isIncognito={tab.isIncognito}
        isPrimary={isPrimary}
        zoomPercent={zoomPercent}
        darkWeb={darkWeb}
        adBlockLevel={settings.adBlockLevel}
        findOpen={findOpen}
        onCloseFind={onCloseFind}
        onSyncMeta={onSyncDesktopTab}
        onLittlePreview={onLittlePreview}
        onFormDraft={onFormDraft}
        onPageDigest={onPageDigest}
      />
    );
  }

  // 3. Loading Skeleton State
  if (tab.isLoading && !tab.pageContent) {
    return (
      <div className="h-full w-full bg-white dark:bg-[#0B1120] p-8 overflow-hidden">
        <div className="max-w-3xl mx-auto space-y-5 animate-pulse">
          <div className="h-3 w-44 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-8 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-4 w-5/6 rounded bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-56 w-full rounded-2xl bg-slate-100 dark:bg-slate-900" />
          <div className="space-y-3 pt-2">
            <div className="h-4 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-4 w-11/12 rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-4 w-4/5 rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
        </div>
      </div>
    );
  }

  // 4. Error State
  if (tab.error) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Không thể tải trang web này
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{tab.error}</p>
          <p className="text-xs font-mono text-slate-500 break-all">{tab.url}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onReload(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-white ${accent.bgSolid} ${accent.bgSolidHover}`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => onNavigate(tab.id, 'kairo://newtab')}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Về trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5. Ad-Free Kairo Search Results View
  if (
    (tab.url.startsWith('kairo://search?q=') || tab.url.startsWith('veloce://search?q=')) &&
    tab.searchResults
  ) {
    return (
      <div className="h-full w-full overflow-y-auto bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
        <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <Search className="w-3.5 h-3.5" />
                <span>Tìm kiếm không quảng cáo</span>
                <span aria-hidden="true">·</span>
                <span>{tab.searchResults.length} kết quả</span>
                {tab.searchLoadTimeMs !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{tab.searchLoadTimeMs} ms</span>
                  </>
                )}
              </div>
              <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Kết quả cho “{tab.searchQuery}”
              </h1>
            </div>
            <div className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5 font-medium tabular-nums">
              <ShieldCheck className="w-4 h-4" />
              Đã lọc sạch {tab.adsBlockedCount} liên kết tài trợ
            </div>
          </div>

          {tab.searchResults.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Không tìm thấy kết quả phù hợp cho từ khóa này.
              </p>
              <p className="text-xs text-slate-500">
                Thử diễn đạt ngắn gọn hơn hoặc nhập trực tiếp tên miền trang web (ví dụ: roarcoffee.vn, vinaoffice.asia, nexoerp.asia).
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {tab.searchResults.map((res, idx) => (
                <article
                  key={`${res.url}-${idx}`}
                  onMouseEnter={() => onPrefetch(res.url)}
                  className="py-4 first:pt-0 space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{res.source}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(tab.id, res.url)}
                    className={`text-left text-base font-display font-semibold hover:underline block ${accent.text}`}
                  >
                    {res.title}
                  </button>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {res.snippet}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6a. Native Real MP3 Music Portal (Zing MP3 & NhacCuaTui — pure MP3 audio streaming, NEVER YouTube)
  if (tab.pageContent?.music) {
    return (
      <MusicViewport
        key={`${tab.id}-music-${tab.pageContent.music.portalName}-${tab.pageContent.music.activeCategory}-${tab.pageContent.music.query}`}
        data={tab.pageContent.music}
      />
    );
  }

  // 6b. Native Kairo YouTube Cinema (YouTube Watch, Channels & Search)
  if (tab.pageContent?.youtube) {
    return (
      <YouTubeViewport
        key={`${tab.id}-${tab.pageContent.siteName || 'yt'}-${tab.pageContent.youtube.mode}-${tab.pageContent.youtube.videoId || tab.pageContent.youtube.channel?.url || tab.pageContent.youtube.query}`}
        data={tab.pageContent.youtube}
        siteName={tab.pageContent.siteName}
        onNavigateUrl={(url) => onNavigate(tab.id, url)}
        onOpenPip={onOpenPip}
      />
    );
  }

  // 7. Edge-to-Edge Live / Clean / Reader Webpage View
  if (!tab.pageContent) {
    return null;
  }

  const page = tab.pageContent;
  const zoomScale = zoomPercent / 100;
  const isProtectedBlocked =
    Boolean(page.blockReason) || (!page.canEmbedDirect && page.isSpa && page.readerBlocks.length === 0);
  const effectiveReaderTheme: ReaderTheme = darkWeb ? 'dark' : readerTheme;

  const readerCanvasClass =
    effectiveReaderTheme === 'sepia'
      ? 'bg-[#F8F3E6] text-[#2C241B]'
      : effectiveReaderTheme === 'dark'
      ? 'bg-[#0B1120] text-slate-100'
      : 'bg-white text-slate-900 dark:bg-[#0B1120] dark:text-slate-100';

  const findBarOverlay =
    isPrimary && findOpen ? (
      <div className="absolute top-3 right-4 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-xl text-xs">
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          ref={findInputRef}
          type="text"
          value={findQuery}
          onChange={(e) => setFindQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && tab.renderMode === 'clean') {
              e.preventDefault();
              cleanIframeRef.current?.contentWindow?.postMessage(
                { type: 'KAIRO_FIND_STEP', dir: e.shiftKey ? -1 : 1 },
                '*'
              );
            } else if (e.key === 'Escape') {
              onCloseFind();
            }
          }}
          placeholder="Tìm trên trang..."
          className="w-44 bg-transparent text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400"
        />
        <span className="text-[11px] font-mono text-slate-500 tabular-nums px-1">
          {tab.renderMode === 'clean'
            ? findStats.total > 0
              ? `${findStats.active}/${findStats.total}`
              : findQuery.trim()
              ? '0/0'
              : ''
            : tab.renderMode === 'reader' && findQuery.trim()
            ? `${readerMatchCount} mục`
            : ''}
        </span>
        {tab.renderMode === 'clean' && (
          <>
            <button
              type="button"
              onClick={() =>
                cleanIframeRef.current?.contentWindow?.postMessage(
                  { type: 'KAIRO_FIND_STEP', dir: -1 },
                  '*'
                )
              }
              title="Kết quả trước"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                cleanIframeRef.current?.contentWindow?.postMessage(
                  { type: 'KAIRO_FIND_STEP', dir: 1 },
                  '*'
                )
              }
              title="Kết quả tiếp theo"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onCloseFind}
          title="Đóng tìm kiếm (ESC)"
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    ) : null;

  if (tab.renderMode === 'live' && page.canEmbedDirect && !isProtectedBlocked) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-white">
        {findBarOverlay}
        <iframe
          key={`live-${tab.id}-${page.finalUrl}`}
          title={page.title}
          src={page.finalUrl}
          allow="autoplay; encrypted-media; picture-in-picture; clipboard-read; clipboard-write; fullscreen; microphone"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="border-0 bg-white origin-top-left block"
          style={{
            width: `${100 / zoomScale}%`,
            height: `${100 / zoomScale}%`,
            transform: `scale(${zoomScale})`,
            filter: darkWeb ? 'invert(0.92) hue-rotate(180deg)' : undefined,
          }}
        />
      </div>
    );
  }

  if (tab.renderMode === 'clean' && !isProtectedBlocked && page.sanitizedHtml) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-white">
        {findBarOverlay}
        <iframe
          ref={cleanIframeRef}
          key={`clean-${tab.id}-${page.finalUrl}-${page.adsBlockedCount}`}
          title={page.title}
          srcDoc={page.sanitizedHtml}
          onLoad={syncDarkWebToIframe}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          className="border-0 bg-white origin-top-left block"
          style={{
            width: `${100 / zoomScale}%`,
            height: `${100 / zoomScale}%`,
            transform: `scale(${zoomScale})`,
          }}
        />
      </div>
    );
  }

  if (isProtectedBlocked && tab.renderMode !== 'reader') {
    return (
      <ProtectedAppHub
        page={page}
        accentColor={settings.accentColor}
        onNavigate={(input, preferReader) => onNavigate(tab.id, input, preferReader)}
        onSwitchReader={() => onToggleRenderMode(tab.id, 'reader')}
      />
    );
  }

  const pageHighlights = highlights.filter((h) => h.url === page.finalUrl);

  const handleReaderMouseUp = () => {
    const sel = window.getSelection();
    const raw = sel ? sel.toString().replace(/\s+/g, ' ').trim() : '';
    if (!raw || raw.length < 3 || raw.length > 500 || !readerContainerRef.current) {
      return;
    }
    try {
      const range = sel!.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const containerRect = readerContainerRef.current.getBoundingClientRect();
      const top = Math.max(
        16,
        rect.top - containerRect.top + readerContainerRef.current.scrollTop - 52
      );
      const left = Math.min(
        Math.max(16, rect.left - containerRect.left + rect.width / 2 - 150),
        Math.max(16, containerRect.width - 330)
      );
      setSelectedText(raw);
      setSelectionRect({ top, left });
      setTranslatedText(null);
    } catch {
      // ignore range errors
    }
  };

  const handleTranslateSelection = async () => {
    if (!selectedText || translating) return;
    setTranslating(true);
    setTranslatedText(null);
    try {
      const isVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
        selectedText
      );
      const targetLang = isVietnamese ? 'en' : 'vi';
      const resp = await fetch(
        `/api/translate?text=${encodeURIComponent(selectedText)}&to=${targetLang}`
      );
      if (resp.ok) {
        const json = (await resp.json()) as { translated?: string };
        setTranslatedText(json.translated || 'Không có kết quả dịch.');
      } else {
        setTranslatedText('Không thể dịch đoạn văn bản này lúc này.');
      }
    } catch {
      setTranslatedText('Lỗi kết nối dịch vụ dịch.');
    } finally {
      setTranslating(false);
    }
  };

  const speakSelection = () => {
    if (!selectedText || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(selectedText);
    const isVi = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      selectedText
    );
    u.lang = isVi ? 'vi-VN' : 'en-US';
    window.speechSynthesis.speak(u);
  };

  return (
    <div
      ref={readerContainerRef}
      onMouseUp={handleReaderMouseUp}
      className={`relative h-full w-full overflow-y-auto transition-colors ${readerCanvasClass}`}
    >
      {findBarOverlay}

      {/* Floating Inline Smart Selection Bar (Convert Currency/Units + Translate + QR + Drop Shelf + Highlighter) */}
      {selectedText && selectionRect && (
        <div
          style={{ top: selectionRect.top, left: selectionRect.left }}
          className="absolute z-40 w-[340px] rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700/80 p-2.5 space-y-2"
          onMouseUp={(e) => e.stopPropagation()}
        >
          {smartConversion && (
            <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-300 truncate">
                  {smartConversion.sourceLabel} → {smartConversion.convertedText}
                </p>
                <p className="text-[10px] text-emerald-200/80 truncate">{smartConversion.note}</p>
              </div>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(smartConversion.convertedText).catch(() => {})}
                className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-[10px] font-semibold shrink-0"
              >
                Chép
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {HIGHLIGHT_DOTS.map((d) => (
                <button
                  key={d.color}
                  type="button"
                  onClick={() => {
                    onAddHighlight(page.finalUrl, selectedText, d.color);
                    window.getSelection()?.removeAllRanges();
                    setSelectedText('');
                    setSelectionRect(null);
                  }}
                  title={`Bôi màu ${d.label}`}
                  className={`w-4 h-4 rounded-full ${d.dot} hover:scale-110 transition-transform ring-1 ring-white/30`}
                />
              ))}
              <span className="h-4 w-px bg-slate-700 mx-0.5" />
              <button
                type="button"
                onClick={() => void handleTranslateSelection()}
                disabled={translating}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-blue-600 hover:bg-blue-500 transition-colors"
              >
                <Languages className="w-3 h-3" />
                {translating ? 'Dịch...' : 'Dịch'}
              </button>
              <button
                type="button"
                onClick={speakSelection}
                title="Đọc phát âm"
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-300"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
              {onOpenQr && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenQr(selectedText, 'Mã QR đoạn văn bản đã chọn');
                    setSelectedText('');
                    setSelectionRect(null);
                  }}
                  title="Tạo mã QR quét sang điện thoại"
                  className="p-1 rounded-lg hover:bg-slate-800 text-sky-300"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
              )}
              {onPinToDropShelf && (
                <button
                  type="button"
                  onClick={() => {
                    onPinToDropShelf(selectedText, page.finalUrl);
                    setSelectedText('');
                    setSelectionRect(null);
                  }}
                  title="Ghim vào Kệ Kéo-Thả Tạm"
                  className="p-1 rounded-lg hover:bg-slate-800 text-amber-300"
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const body = translatedText
                    ? `${selectedText}\n\nDịch: ${translatedText}`
                    : selectedText;
                  onSaveSelectionToNote(`Trích dẫn · ${page.siteName}`, body, page.finalUrl);
                  setSelectedText('');
                  setSelectionRect(null);
                }}
                title="Lưu vào Ghi chú"
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-300"
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedText('');
                setSelectionRect(null);
                setTranslatedText(null);
              }}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {translatedText && (
            <div className="pt-2 border-t border-slate-700/80 text-xs text-slate-100 leading-relaxed max-h-36 overflow-y-auto">
              {translatedText}
            </div>
          )}
        </div>
      )}

      <article className="max-w-3xl mx-auto px-6 py-10 space-y-6">
        <header className="space-y-3 pb-6 border-b border-current/10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 opacity-70 tabular-nums">
              <span>{page.siteName}</span>
              <span aria-hidden="true">·</span>
              <span>{page.domain}</span>
              <span aria-hidden="true">·</span>
              <span>~{page.readingMinutes} phút đọc</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Highlights counter toggle */}
              {pageHighlights.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHighlightsPanel((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-amber-400/20 text-amber-700 dark:text-amber-300 hover:bg-amber-400/30 transition-colors"
                >
                  <Highlighter className="w-3.5 h-3.5" />
                  {pageHighlights.length} đánh dấu
                </button>
              )}

              {/* Save Read Later + Export MD / PDF */}
              <div className="inline-flex items-center gap-1 pr-2 border-r border-current/15">
                <button
                  type="button"
                  onClick={() => onSaveReadLater(page)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    isSavedReadLater
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-current/10 hover:bg-current/15'
                  }`}
                  title="Lưu vào danh sách Đọc sau"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {isSavedReadLater ? 'Đã lưu' : 'Đọc sau'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadArticleMarkdown(page, pageHighlights)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-current/10 hover:bg-current/15 transition-colors"
                  title="Tải bài viết (+ đoạn đánh dấu) dạng tệp Markdown (.md)"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  .MD
                </button>
                <button
                  type="button"
                  onClick={() => exportArticleToPdf(page, pageHighlights)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-current/10 hover:bg-current/15 transition-colors"
                  title="Xuất / In bài viết (+ đoạn đánh dấu) thành PDF sạch"
                >
                  <Printer className="w-3.5 h-3.5" />
                  PDF
                </button>
              </div>

              {/* Built-in Audio Reader (Text-to-Speech) */}
              {page.readerBlocks.length > 0 && (
                <div className="inline-flex items-center gap-1 pr-2 border-r border-current/15">
                  <button
                    type="button"
                    onClick={toggleAudioReader}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      isSpeaking
                        ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                        : 'bg-current/10 hover:bg-current/15'
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        Dừng nghe
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        Nghe bài
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSpeechRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : r === 1.5 ? 2 : 0.85))
                    }
                    title="Tốc độ đọc giọng nói (0.85x – 2.0x)"
                    className="px-1.5 py-1 rounded-lg text-[11px] font-mono opacity-75 hover:opacity-100"
                  >
                    {speechRate}x
                  </button>
                  <button
                    type="button"
                    onClick={() => setBionicReading((v) => !v)}
                    title="Đọc nhanh Bionic: tô đậm đầu mỗi từ giúp mắt bám chữ nhanh gấp đôi"
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      bionicReading
                        ? 'bg-sky-600 text-white'
                        : 'bg-current/10 hover:bg-current/15'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    Bionic
                  </button>
                </div>
              )}

              {/* Reader Paper Tone */}
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'light', label: 'Sáng' },
                    { id: 'sepia', label: 'Giấy ấm' },
                    { id: 'dark', label: 'Tối' },
                  ] as Array<{ id: ReaderTheme; label: string }>
                ).map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setReaderTheme(rt.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                      effectiveReaderTheme === rt.id
                        ? 'border-current opacity-100'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    {rt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="text-[11px] opacity-60">
            Mẹo: Bôi đen bất kỳ đoạn chữ nào để <strong>Dịch nhanh Anh ⇄ Việt</strong>, nghe phát âm hoặc <strong>Bôi màu đánh dấu</strong>.
          </p>

          {showHighlightsPanel && pageHighlights.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/60 dark:border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300">
                <span>Đoạn đã đánh dấu trên trang này ({pageHighlights.length})</span>
                <button
                  type="button"
                  onClick={() => setShowHighlightsPanel(false)}
                  className="opacity-70 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5">
                {pageHighlights.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-start justify-between gap-2 text-xs bg-white/80 dark:bg-slate-900/60 p-2 rounded-lg"
                  >
                    <span className={HIGHLIGHT_CLASSES[h.color]}>{h.text}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteHighlight(h.id)}
                      title="Xóa đánh dấu"
                      className="p-1 rounded text-slate-400 hover:text-red-500 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight leading-snug">
            {renderHighlightedText(page.title, findQuery, pageHighlights)}
          </h1>
          {page.description && (
            <p className="text-base opacity-80 leading-relaxed">
              {renderHighlightedText(page.description, findQuery, pageHighlights)}
            </p>
          )}
        </header>

        {page.heroImage && (
          <figure className="rounded-2xl overflow-hidden border border-current/10">
            <img
              src={page.heroImage}
              alt={page.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-96 object-cover"
            />
          </figure>
        )}

        <div
          className="space-y-4 leading-relaxed"
          style={{ fontSize: `${Math.round(settings.readerFontSize * zoomScale)}px` }}
        >
          {page.readerBlocks.length === 0 ? (
            <div className="space-y-3 py-4">
              <p className="text-sm opacity-75">
                Trang này là ứng dụng tương tác web hoặc có ít văn bản bài viết thuần.
              </p>
              {page.canEmbedDirect && (
                <button
                  type="button"
                  onClick={() => onToggleRenderMode(tab.id, 'live')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-white ${accent.bgSolid} ${accent.bgSolidHover}`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  Chuyển sang chế độ Trực tiếp đầy đủ
                </button>
              )}
            </div>
          ) : (
            page.readerBlocks.map((block, index) => {
              if (block.type === 'h1' || block.type === 'h2') {
                return (
                  <h2 key={index} className="font-display text-xl font-semibold pt-4">
                    {renderHighlightedText(block.text || '', findQuery, pageHighlights)}
                  </h2>
                );
              }
              if (block.type === 'h3') {
                return (
                  <h3 key={index} className="font-display text-lg font-semibold pt-2">
                    {renderHighlightedText(block.text || '', findQuery, pageHighlights)}
                  </h3>
                );
              }
              if (block.type === 'blockquote') {
                return (
                  <blockquote
                    key={index}
                    className="p-4 rounded-xl bg-current/5 border border-current/10 italic"
                  >
                    {renderHighlightedText(block.text || '', findQuery, pageHighlights, bionicReading)}
                  </blockquote>
                );
              }
              if (block.type === 'ul' && block.items) {
                return (
                  <ul key={index} className="list-disc pl-6 space-y-1.5">
                    {block.items.map((li, i) => (
                      <li key={i}>
                        {renderHighlightedText(li, findQuery, pageHighlights, bionicReading)}
                      </li>
                    ))}
                  </ul>
                );
              }
              if (block.type === 'code') {
                return (
                  <pre
                    key={index}
                    className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto"
                  >
                    <code>{block.text}</code>
                  </pre>
                );
              }
              if (block.type === 'img' && block.src) {
                return (
                  <img
                    key={index}
                    src={block.src}
                    alt={block.alt || page.title}
                    referrerPolicy="no-referrer"
                    className="rounded-xl max-h-96 mx-auto border border-current/10"
                  />
                );
              }
              return (
                <p key={index}>
                  {renderHighlightedText(block.text || '', findQuery, pageHighlights, bionicReading)}
                </p>
              );
            })
          )}
        </div>

        {page.quickLinks.length > 0 && (
          <section className="pt-8 border-t border-current/10 space-y-3">
            <h3 className="font-display text-sm font-semibold">Liên kết nổi bật trên trang</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {page.quickLinks.map((lnk, i) => (
                <button
                  key={`${lnk.href}-${i}`}
                  type="button"
                  onMouseEnter={() => onPrefetch(lnk.href)}
                  onClick={() => onNavigate(tab.id, lnk.href)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs bg-current/5 hover:bg-current/10 border border-current/10 transition-colors"
                >
                  <span className="truncate">{lnk.text}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </button>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
