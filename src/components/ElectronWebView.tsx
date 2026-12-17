import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, LogIn, RefreshCw, Search, X } from 'lucide-react';
import { getDesktopBridge, type ElectronWebViewElement, type WebViewCommand } from '../lib/desktopBridge';
import type { AdBlockLevel, WorkspaceId } from '../types/browser';

interface ElectronWebViewProps {
  tabId: string;
  url: string;
  workspaceId: WorkspaceId;
  isIncognito: boolean;
  isPrimary: boolean;
  zoomPercent: number;
  darkWeb: boolean;
  adBlockLevel?: AdBlockLevel;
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

// Pro-grade Zero-Gap Cosmetic Ad Filter CSS (VnExpress, Dân Trí, Tuổi Trẻ, Kenh14, CafeF, YouTube & Global)
const AD_COSMETIC_CSS = `
  ins.adsbygoogle,
  .adsbygoogle,
  .google-auto-placed,
  [id^="google_ads_iframe"],
  [id^="div-gpt-ad"],
  [data-ad-slot],
  [data-ad-client],
  [data-google-query-id],
  [data-admssprid],
  zone,
  [id^="zone-"],
  [id^="sis_"],
  [id^="vne_ad"],
  [id^="eclick"],
  [id^="admzone"],
  [id^="adnzone"],
  [id^="polyad"],
  [id^="ants_"],
  #supper_masthead,
  #_ads_bg_top,
  #LeaderBoardTop,
  #bannerMasthead,
  #desktop-home-top-page,
  .super-masthead,
  .ads-masthead,
  .section-ads-top,
  .section_top_banner,
  .section-top-banner,
  .section-ads,
  .top-banner-ads,
  .banner-top-home,
  .banner-ads,
  .banner_ads,
  .box-ads,
  .box_ads,
  .box-banner,
  .box_banner,
  .box-quang-cao,
  .quang-cao,
  .ads-top,
  .ads_top,
  .top-ads,
  .lazy-ads,
  .vne-ads,
  .item-ads,
  .ads-article,
  .box-banner-article,
  .ads-wrapper,
  .ads-container,
  .ad-container,
  .ad-wrapper,
  .ad-banner,
  .ad-slot,
  .ad-placeholder,
  .adm-banner,
  .admicro-banner,
  .eclick-banner,
  .eclick-ads,
  .sticky-ads,
  .floating-ads,
  .banner_980x90,
  .banner_300x250,
  .banner_300x600,
  .taboola-container,
  #taboola-below-article-thumbnails,
  .OUTBRAIN,
  .mgid-widget,
  ytd-ad-slot-renderer,
  ytd-banner-promo-renderer,
  ytd-display-ad-renderer,
  ytd-promoted-sparkles-web-renderer,
  ytd-in-feed-ad-layout-renderer,
  #masthead-ad,
  .ytp-ad-overlay-container,
  iframe[src*="doubleclick"],
  iframe[src*="googlesyndication"],
  iframe[src*="adnxs"],
  iframe[src*="eclick.vn"],
  iframe[src*="admicro.vn"],
  iframe[src*="ants.vn"],
  iframe[src*="taboola"],
  iframe[src*="outbrain"],
  iframe[src*="mgid"] {
    display: none !important;
    height: 0 !important;
    min-height: 0 !important;
    max-height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    overflow: hidden !important;
    visibility: hidden !important;
  }
`;

// Smart dynamic empty-ad-wrapper collapser (removes leftover blank billboard & sidebar whitespace on VnExpress, etc.)
const AD_COLLAPSE_SCRIPT = `
(function() {
  if (window.__kairoCosmeticActive) {
    if (typeof window.__kairoCollapseAds === 'function') window.__kairoCollapseAds();
    return;
  }
  window.__kairoCosmeticActive = true;

  var AD_SELECTOR = [
    'ins.adsbygoogle', '[id^="sis_"]', '[id^="vne_ad"]', '[id^="div-gpt-ad"]',
    '[id^="google_ads_iframe"]', '[id^="admzone"]', '[id^="adnzone"]', '[id^="eclick"]',
    '[id^="zone-"]', '[data-ad-slot]', '[data-admssprid]', '.banner-ads', '.banner_ads',
    '.section_top_banner', '.section-ads-top', '.box-ads', '.box_ads', '.box-quang-cao',
    '.ads-top', '.ads_top', '.top-banner-ads', '.vne-ads', '.lazy-ads', '.ads-wrapper',
    '.ad-container', '.ad-slot', '.adm-banner', '.eclick-banner', '#supper_masthead',
    '#_ads_bg_top', '#LeaderBoardTop', '#bannerMasthead', '#desktop-home-top-page'
  ].join(',');

  var AD_HINT_RE = /(^|[-_\\s])(ads?|banner-?ads|top-?banner|masthead|leaderboard|billboard|quang-?cao|admzone|adnzone|eclick|sis_|vne_ad|sponsor|gpt-ad)([-_\\s\\d]|$)/i;
  var LABEL_ONLY_RE = /^(quảng cáo|quang cao|advertisement|sponsored|tài trợ|ad|ads)?$/i;

  function hasRealContent(el) {
    var text = (el.innerText || '').trim();
    if (text.length > 26 && !LABEL_ONLY_RE.test(text)) return true;
    if (el.querySelector('article, h1, h2, h3, p, nav, form, input, video, audio, table')) return true;
    var imgs = el.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (img.offsetWidth >= 60 && img.offsetHeight >= 40 && !AD_HINT_RE.test(img.className + ' ' + img.id)) {
        return true;
      }
    }
    return false;
  }

  function collapseEl(el) {
    if (!el || el === document.body || el === document.documentElement) return;
    el.style.setProperty('display', 'none', 'important');
    el.style.setProperty('height', '0px', 'important');
    el.style.setProperty('min-height', '0px', 'important');
    el.style.setProperty('margin', '0px', 'important');
    el.style.setProperty('padding', '0px', 'important');
  }

  function collapseAds() {
    try {
      // Remove top-page reserved masthead spacing on body / root wrappers
      var roots = [document.body, document.getElementById('admWrapsite')];
      for (var r = 0; r < roots.length; r++) {
        var root = roots[r];
        if (!root) continue;
        var cs = window.getComputedStyle(root);
        if (parseFloat(cs.paddingTop) >= 80) root.style.setProperty('padding-top', '0px', 'important');
        if (parseFloat(cs.marginTop) >= 80) root.style.setProperty('margin-top', '0px', 'important');
      }

      var nodes = document.querySelectorAll(AD_SELECTOR);
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        collapseEl(node);
        // Walk up 2 wrapper levels and collapse empty billboard/sidebar containers left behind
        var parent = node.parentElement;
        for (var depth = 0; depth < 2 && parent && parent !== document.body; depth++) {
          var tag = parent.tagName;
          if ((tag === 'DIV' || tag === 'SECTION' || tag === 'ASIDE') && !hasRealContent(parent)) {
            collapseEl(parent);
            parent = parent.parentElement;
          } else {
            break;
          }
        }
      }

      // Collapse any remaining empty placeholder boxes with ad-like id/class and forced height
      var boxes = document.querySelectorAll('section, aside, div[class*="ad"], div[class*="banner"], div[id*="ad"], div[id*="banner"]');
      for (var j = 0; j < boxes.length; j++) {
        var box = boxes[j];
        if (box.offsetHeight < 45) continue;
        var sig = (box.id || '') + ' ' + (typeof box.className === 'string' ? box.className : '');
        if (!AD_HINT_RE.test(sig)) continue;
        if (!hasRealContent(box)) {
          collapseEl(box);
        }
      }
    } catch (e) {}
  }

  window.__kairoCollapseAds = collapseAds;
  collapseAds();
  setTimeout(collapseAds, 350);
  setTimeout(collapseAds, 1100);

  var timer = null;
  var mo = new MutationObserver(function() {
    if (timer) return;
    timer = setTimeout(function() {
      timer = null;
      collapseAds();
    }, 320);
  });
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
`;

// Zero-Ad YouTube Auto-Skipper (instantly mutes, fast-forwards 16x & clicks Skip Ad without breaking video playback)
const YT_AD_SKIP_SCRIPT = `
(function() {
  if (!/(^|\\.)youtube\\.com$/i.test(location.hostname)) return;
  if (window.__kairoYtAdSkipperActive) return;
  window.__kairoYtAdSkipperActive = true;

  var wasAdPlaying = false;
  var savedMuted = false;
  var savedRate = 1;

  function tick() {
    try {
      var player = document.getElementById('movie_player');
      var video = document.querySelector('video.html5-main-video');
      var isAd = Boolean(
        player &&
        (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))
      );

      if (isAd) {
        if (!wasAdPlaying && video) {
          savedMuted = Boolean(video.muted);
          savedRate = video.playbackRate > 0 && video.playbackRate <= 4 ? video.playbackRate : 1;
          wasAdPlaying = true;
        }
        if (video) {
          video.muted = true;
          try { video.playbackRate = 16; } catch (e) {}
          if (isFinite(video.duration) && video.duration > 0.4 && video.currentTime < video.duration - 0.15) {
            video.currentTime = Math.max(0, video.duration - 0.1);
          }
        }
        var skipBtns = document.querySelectorAll(
          '.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button-slot button, .ytp-ad-overlay-close-button'
        );
        for (var i = 0; i < skipBtns.length; i++) {
          try { skipBtns[i].click(); } catch (e) {}
        }
      } else if (wasAdPlaying) {
        wasAdPlaying = false;
        if (video) {
          video.muted = savedMuted;
          try { video.playbackRate = savedRate || 1; } catch (e) {}
        }
      }

      // Close YouTube ad-blocker enforcement overlay if it appears
      var enforcement = document.querySelector('ytd-enforcement-message-view-model');
      if (enforcement) {
        var dialog = enforcement.closest('tp-yt-paper-dialog');
        if (dialog) dialog.remove();
        var backdrop = document.querySelector('tp-yt-iron-overlay-backdrop');
        if (backdrop) backdrop.remove();
        if (video && video.paused) {
          video.play().catch(function() {});
        }
      }
    } catch (e) {}
  }

  tick();
  setInterval(tick, 300);
})();
`;

export const ElectronWebView: React.FC<ElectronWebViewProps> = ({
  tabId,
  url,
  workspaceId,
  isIncognito,
  isPrimary,
  zoomPercent,
  darkWeb,
  adBlockLevel = 'standard',
  findOpen,
  onCloseFind,
  onSyncMeta,
}) => {
  const webviewRef = useRef<ElectronWebViewElement | null>(null);
  const darkCssKeyRef = useRef<string | null>(null);
  const adCssKeyRef = useRef<string | null>(null);
  const initialUrlRef = useRef<string>(url);
  const lastLoadedUrlRef = useRef<string>(url);
  const onSyncMetaRef = useRef(onSyncMeta);
  const zoomPercentRef = useRef(zoomPercent);
  const adBlockLevelRef = useRef(adBlockLevel);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [isWebLoading, setIsWebLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [googleSignInBlocked, setGoogleSignInBlocked] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatches, setFindMatches] = useState({ active: 0, total: 0 });

  onSyncMetaRef.current = onSyncMeta;
  zoomPercentRef.current = zoomPercent;
  adBlockLevelRef.current = adBlockLevel;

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

    const applyCosmeticFilter = () => {
      if (adBlockLevelRef.current === 'off') return;
      try {
        const currentUrl = wv.getURL() || '';
        // Skip cosmetic script on Google Auth sign-in screens
        if (/accounts\.google\.com|myaccount\.google\.com/i.test(currentUrl)) return;
        wv.insertCSS(AD_COSMETIC_CSS)
          .then((key) => {
            adCssKeyRef.current = key;
          })
          .catch(() => {});
        wv.executeJavaScript(AD_COLLAPSE_SCRIPT, false).catch(() => {});
        if (/(^|\.)youtube\.com/i.test(currentUrl)) {
          wv.executeJavaScript(YT_AD_SKIP_SCRIPT, false).catch(() => {});
        }
      } catch {
        // ignore if webview detached
      }
    };

    const handleDomReady = () => {
      setIsReady(true);
      try {
        wv.setZoomFactor(zoomPercentRef.current / 100);
      } catch {
        // ignore
      }
      applyCosmeticFilter();
    };

    const handleStartLoading = () => {
      setIsWebLoading(true);
      setLoadError(null);
      onSyncMetaRef.current?.(tabId, { isLoading: true });
    };

    const handleStopLoading = () => {
      setIsWebLoading(false);
      applyCosmeticFilter();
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
        setGoogleSignInBlocked(
          /accounts\.google\.com\/.*(rejected|browser-not-supported|signin\/v2\/denied)/i.test(navUrl)
        );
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

  // Live toggle Cosmetic Ad Hiding if user changes AdBlock level
  useEffect(() => {
    const wv = webviewRef.current;
    if (!isReady || !wv) return;
    if (adBlockLevel === 'off') {
      if (adCssKeyRef.current) {
        wv.removeInsertedCSS(adCssKeyRef.current).catch(() => {});
        adCssKeyRef.current = null;
      }
    } else {
      wv.insertCSS(AD_COSMETIC_CSS)
        .then((key) => {
          adCssKeyRef.current = key;
        })
        .catch(() => {});
      wv.executeJavaScript(AD_COLLAPSE_SCRIPT, false).catch(() => {});
    }
  }, [adBlockLevel, isReady]);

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

      {googleSignInBlocked && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 max-w-lg w-[calc(100%-2rem)] bg-slate-900/95 text-white border border-slate-700 rounded-2xl p-4 shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-xs leading-relaxed">
            <p className="font-semibold text-sm">Google chặn đăng nhập trong tab nhúng?</p>
            <p className="text-slate-300 mt-0.5">
              Bấm nút bên cạnh để xóa cookie lỗi cũ và đăng nhập qua cửa sổ Chromium độc lập (tự đồng bộ lại YouTube).
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              const bridge = getDesktopBridge();
              if (!bridge?.openGoogleSignIn) return;
              const currentBlockedUrl = lastLoadedUrlRef.current;
              const targetAuthUrl =
                currentBlockedUrl && /accounts\.google\.com/i.test(currentBlockedUrl)
                  ? currentBlockedUrl
                  : 'https://accounts.google.com/ServiceLogin';
              const result = await bridge.openGoogleSignIn(targetAuthUrl, isIncognito, workspaceId);
              setGoogleSignInBlocked(false);
              if (result?.signedIn) {
                webviewRef.current?.reload();
              } else {
                webviewRef.current?.reload();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            Đăng nhập Google
          </button>
        </div>
      )}

      {React.createElement('webview', {
        ref: webviewRef,
        src: initialUrlRef.current,
        partition: isIncognito ? 'kairo-incognito' : `persist:kairo-${workspaceId || 'personal'}`,
        allowpopups: 'true',
        webpreferences: 'nativeWindowOpen=yes',
        className: 'flex w-full h-full border-0',
      })}
    </div>
  );
};
