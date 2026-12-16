import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw, Search, X } from 'lucide-react';
import type { ElectronWebViewElement, WebViewCommand } from '../lib/desktopBridge';

interface ElectronWebViewProps {
  tabId: string;
  url: string;
  isIncognito: boolean;
  isPrimary: boolean;
  zoomPercent: number;
  darkWeb: boolean;
  findOpen: boolean;
  onCloseFind: () => void;
  onSyncMeta?: (
    tabId: string,
    patch: {
      url?: string;
      title?: string;
      faviconUrl?: string;
      isLoading?: boolean;
      canGoBack?: boolean;
      canGoForward?: boolean;
    }
  ) => void;
}

const DARK_WEB_CSS = `
  html { filter: invert(0.92) hue-rotate(180deg) !important; background: #0B1120 !important; }
  img, video, picture, canvas, svg, iframe { filter: invert(1) hue-rotate(180deg) !important; }
`;

export const ElectronWebView: React.FC<ElectronWebViewProps> = ({
  tabId,
  url,
  isIncognito,
  isPrimary,
  zoomPercent,
  darkWeb,
  findOpen,
  onCloseFind,
  onSyncMeta,
}) => {
  const webviewRef = useRef<ElectronWebViewElement | null>(null);
  const darkCssKeyRef = useRef<string | null>(null);
  const initialUrlRef = useRef<string>(url);
  const lastLoadedUrlRef = useRef<string>(url);
  const onSyncMetaRef = useRef(onSyncMeta);
  const zoomPercentRef = useRef(zoomPercent);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [isWebLoading, setIsWebLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [findQuery, setFindQuery] = useState('');
  const [findMatches, setFindMatches] = useState({ active: 0, total: 0 });

  onSyncMetaRef.current = onSyncMeta;
  zoomPercentRef.current = zoomPercent;

  // Sync programmatic navigation from Kairo's omnibox into the mounted <webview>
  useEffect(() => {
    const wv = webviewRef.current;
    if (!wv || !isReady) return;
    if (url && url !== lastLoadedUrlRef.current && /^https?:\/\//i.test(url)) {
      lastLoadedUrlRef.current = url;
      setLoadError(null);
      setIsWebLoading(true);
      wv.loadURL(url).catch(() => {});
    }
  }, [url, isReady]);

  // Attach native Chromium <webview> lifecycle events ONCE per tabId (zero re-bind churn!)
  useEffect(() => {
    const wv = webviewRef.current;
    if (!wv) return;

    const handleDomReady = () => {
      setIsReady(true);
      try {
        wv.setZoomFactor(zoomPercentRef.current / 100);
      } catch {
        // ignore
      }
    };

    const handleStartLoading = () => {
      setIsWebLoading(true);
      setLoadError(null);
      onSyncMetaRef.current?.(tabId, { isLoading: true });
    };

    const handleStopLoading = () => {
      setIsWebLoading(false);
      try {
        const current = wv.getURL();
        if (current) lastLoadedUrlRef.current = current;
        onSyncMetaRef.current?.(tabId, {
          isLoading: false,
          url: current || undefined,
          title: wv.getTitle() || undefined,
          canGoBack: wv.canGoBack(),
          canGoForward: wv.canGoForward(),
        });
      } catch {
        onSyncMetaRef.current?.(tabId, { isLoading: false });
      }
    };

    const handleFailLoad = (event: Event) => {
      const e = event as Event & {
        errorCode?: number;
        errorDescription?: string;
        isMainFrame?: boolean;
      };
      // Ignore benign aborted loads (redirects, rapid link clicks) and sub-frame errors
      if (e.errorCode === -3 || e.isMainFrame === false) return;
      setIsWebLoading(false);
      setLoadError(e.errorDescription || 'Không thể kết nối đến trang web này');
      onSyncMetaRef.current?.(tabId, { isLoading: false });
    };

    const handleNavigate = (event: Event) => {
      const navUrl = (event as Event & { url?: string }).url;
      if (navUrl && /^https?:\/\//i.test(navUrl)) {
        lastLoadedUrlRef.current = navUrl;
        setLoadError(null);
        onSyncMetaRef.current?.(tabId, { url: navUrl });
      }
    };

    const handleTitle = (event: Event) => {
      const nextTitle = (event as Event & { title?: string }).title;
      if (nextTitle) {
        onSyncMetaRef.current?.(tabId, { title: nextTitle });
      }
    };

    const handleFavicon = (event: Event) => {
      const favicons = (event as Event & { favicons?: string[] }).favicons;
      if (Array.isArray(favicons) && favicons[0]) {
        onSyncMetaRef.current?.(tabId, { faviconUrl: favicons[0] });
      }
    };

    const handleFoundInPage = (event: Event) => {
      const result = (
        event as Event & { result?: { activeMatchOrdinal?: number; matches?: number } }
      ).result;
      if (result) {
        setFindMatches({
          active: result.activeMatchOrdinal || 0,
          total: result.matches || 0,
        });
      }
    };

    wv.addEventListener('dom-ready', handleDomReady);
    wv.addEventListener('did-start-loading', handleStartLoading);
    wv.addEventListener('did-stop-loading', handleStopLoading);
    wv.addEventListener('did-fail-load', handleFailLoad);
    wv.addEventListener('did-navigate', handleNavigate);
    wv.addEventListener('did-navigate-in-page', handleNavigate);
    wv.addEventListener('page-title-updated', handleTitle);
    wv.addEventListener('page-favicon-updated', handleFavicon);
    wv.addEventListener('found-in-page', handleFoundInPage);

    return () => {
      wv.removeEventListener('dom-ready', handleDomReady);
      wv.removeEventListener('did-start-loading', handleStartLoading);
      wv.removeEventListener('did-stop-loading', handleStopLoading);
      wv.removeEventListener('did-fail-load', handleFailLoad);
      wv.removeEventListener('did-navigate', handleNavigate);
      wv.removeEventListener('did-navigate-in-page', handleNavigate);
      wv.removeEventListener('page-title-updated', handleTitle);
      wv.removeEventListener('page-favicon-updated', handleFavicon);
      wv.removeEventListener('found-in-page', handleFoundInPage);
    };
  }, [tabId]);

  // Listen to Back / Forward / Reload commands from Kairo's top toolbar
  useEffect(() => {
    const onCommand = (event: Event) => {
      const detail = (event as CustomEvent<{ tabId: string; command: WebViewCommand }>).detail;
      if (!detail || detail.tabId !== tabId || !webviewRef.current) return;
      const wv = webviewRef.current;
      try {
        if (detail.command === 'back' && wv.canGoBack()) wv.goBack();
        else if (detail.command === 'forward' && wv.canGoForward()) wv.goForward();
        else if (detail.command === 'reload') {
          setLoadError(null);
          wv.reload();
        }
      } catch {
        // ignore if webview not yet attached
      }
    };
    window.addEventListener('kairo-webview-command', onCommand);
    return () => window.removeEventListener('kairo-webview-command', onCommand);
  }, [tabId]);

  // Live Zoom sync
  useEffect(() => {
    if (!isReady || !webviewRef.current) return;
    try {
      webviewRef.current.setZoomFactor(zoomPercent / 100);
    } catch {
      // ignore
    }
  }, [zoomPercent, isReady]);

  // Live Dark Web CSS toggle
  useEffect(() => {
    const wv = webviewRef.current;
    if (!isReady || !wv) return;
    if (darkWeb) {
      wv.insertCSS(DARK_WEB_CSS)
        .then((key) => {
          darkCssKeyRef.current = key;
        })
        .catch(() => {});
    } else if (darkCssKeyRef.current) {
      wv.removeInsertedCSS(darkCssKeyRef.current).catch(() => {});
      darkCssKeyRef.current = null;
    }
  }, [darkWeb, isReady]);

  // Native Chromium Find-in-Page (Ctrl+F)
  useEffect(() => {
    if (findOpen && isPrimary) {
      findInputRef.current?.focus();
    } else if (!findOpen && isReady && webviewRef.current) {
      try {
        webviewRef.current.stopFindInPage('clearSelection');
      } catch {
        // ignore
      }
      setFindQuery('');
      setFindMatches({ active: 0, total: 0 });
    }
  }, [findOpen, isPrimary, isReady]);

  useEffect(() => {
    if (!isReady || !webviewRef.current || !findOpen) return;
    const q = findQuery.trim();
    if (!q) {
      try {
        webviewRef.current.stopFindInPage('clearSelection');
      } catch {
        // ignore
      }
      setFindMatches({ active: 0, total: 0 });
      return;
    }
    try {
      webviewRef.current.findInPage(q);
    } catch {
      // ignore
    }
  }, [findQuery, findOpen, isReady]);

  const stepFind = (forward: boolean) => {
    const q = findQuery.trim();
    if (!q || !isReady || !webviewRef.current) return;
    try {
      webviewRef.current.findInPage(q, { forward, findNext: true });
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-white dark:bg-[#0B1120]">
      {isWebLoading && (
        <div className="absolute top-0 left-0 right-0 z-20 h-0.5 bg-sky-500/20 overflow-hidden pointer-events-none">
          <div className="h-full w-1/2 bg-sky-500 animate-pulse" />
        </div>
      )}

      {isPrimary && findOpen && (
        <div className="absolute top-3 right-4 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-xl text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                stepFind(!e.shiftKey);
              } else if (e.key === 'Escape') {
                onCloseFind();
              }
            }}
            placeholder="Tìm trên trang..."
            className="w-44 bg-transparent text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400"
          />
          <span className="text-[11px] font-mono text-slate-500 tabular-nums px-1">
            {findMatches.total > 0
              ? `${findMatches.active}/${findMatches.total}`
              : findQuery.trim()
              ? '0/0'
              : ''}
          </span>
          <button
            type="button"
            onClick={() => stepFind(false)}
            title="Kết quả trước"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepFind(true)}
            title="Kết quả tiếp theo"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCloseFind}
            title="Đóng tìm kiếm (ESC)"
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Không thể tải trang web này
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{loadError}</p>
            <p className="text-xs font-mono text-slate-500 break-all">{url}</p>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setIsWebLoading(true);
                webviewRef.current?.reload();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-white bg-sky-600 hover:bg-sky-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Thử lại
            </button>
          </div>
        </div>
      )}

      {React.createElement('webview', {
        ref: webviewRef,
        src: initialUrlRef.current,
        partition: isIncognito ? 'kairo-incognito' : 'persist:kairo',
        allowpopups: 'true',
        style: { display: 'flex', width: '100%', height: '100%', border: 'none' },
      })}
    </div>
  );
};
