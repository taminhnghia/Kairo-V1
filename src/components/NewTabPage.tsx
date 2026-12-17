import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  EyeOff,
  Globe,
  Laptop,
  Lock,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  BookmarkItem,
  BrowserSettings,
  NewsstandArticle,
  SyncedDeviceItem,
} from '../types/browser';
import {
  ACCENT_THEMES,
  BRAND_NAME,
  extractDomain,
  loadCustomWallpaper,
  WALLPAPERS,
} from '../lib/browserData';
import { SiteFavicon } from './SiteFavicon';
import { KairoLogo } from './KairoLogo';

interface NewTabPageProps {
  isIncognito: boolean;
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  devices: SyncedDeviceItem[];
  currentDeviceId: string;
  totalAdsBlocked: number;
  sleepingTabCount: number;
  onNavigate: (input: string, preferReader?: boolean) => void;
  onPrefetch?: (url: string) => void;
  onAddBookmark: (input: { title: string; url: string; folder?: string; isPinned?: boolean }) => void;
  onRemoveBookmark: (id: string) => void;
  onOpenCustomize: () => void;
  onOpenPasswords: () => void;
  onOpenNotes: () => void;
}

type SearchTarget = 'kairo' | 'wiki' | 'github';
type NewsCategory = 'tonghop' | 'congnghe' | 'kinhdoanh' | 'thegioi';

const NEWS_CATEGORIES: Array<{ id: NewsCategory; label: string }> = [
  { id: 'tonghop', label: 'Tổng hợp' },
  { id: 'congnghe', label: 'Công nghệ' },
  { id: 'kinhdoanh', label: 'Kinh doanh' },
  { id: 'thegioi', label: 'Thế giới' },
];

export const NewTabPage: React.FC<NewTabPageProps> = ({
  isIncognito,
  settings,
  bookmarks,
  devices,
  currentDeviceId,
  totalAdsBlocked,
  sleepingTabCount,
  onNavigate,
  onPrefetch,
  onAddBookmark,
  onRemoveBookmark,
  onOpenCustomize,
  onOpenPasswords,
  onOpenNotes,
}) => {
  const [query, setQuery] = useState('');
  const [searchTarget, setSearchTarget] = useState<SearchTarget>('kairo');
  const [showAddQuickDial, setShowAddQuickDial] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('tonghop');
  const [newsItems, setNewsItems] = useState<NewsstandArticle[]>([]);
  const [loadingNews, setLoadingNews] = useState(false);

  const loadNewsstand = useCallback(async (cat: NewsCategory) => {
    setLoadingNews(true);
    try {
      const resp = await fetch(`/api/newsstand?category=${cat}`);
      if (resp.ok) {
        const json = (await resp.json()) as { items?: NewsstandArticle[] };
        if (Array.isArray(json.items)) setNewsItems(json.items);
      }
    } catch {
      // keep existing items
    } finally {
      setLoadingNews(false);
    }
  }, []);

  useEffect(() => {
    if (!isIncognito) {
      void loadNewsstand(newsCategory);
    }
  }, [isIncognito, newsCategory, loadNewsstand]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(() =>
    loadCustomWallpaper()
  );

  useEffect(() => {
    setImgFailed(false);
  }, [settings.wallpaper, customWallpaperUrl]);

  useEffect(() => {
    const syncCustom = () => setCustomWallpaperUrl(loadCustomWallpaper());
    window.addEventListener('kairo-custom-wallpaper-changed', syncCustom);
    return () => window.removeEventListener('kairo-custom-wallpaper-changed', syncCustom);
  }, []);

  const accent = ACCENT_THEMES[settings.accentColor];
  const wallpaper = WALLPAPERS[settings.wallpaper] || WALLPAPERS.alpine;
  const activeWallpaperImage =
    settings.wallpaper === 'custom' ? customWallpaperUrl : wallpaper.image;
  const hasWallpaper = !isIncognito && Boolean(activeWallpaperImage) && !imgFailed;

  const pinnedBookmarks = useMemo(
    () => bookmarks.filter((b) => b.isPinned).slice(0, 8),
    [bookmarks]
  );

  const otherDevices = useMemo(
    () =>
      devices.filter(
        (d) =>
          d.id !== currentDeviceId &&
          d.lastActiveTabUrl !== 'kairo://newtab' &&
          d.lastActiveTabUrl !== 'veloce://newtab'
      ),
    [devices, currentDeviceId]
  );

  const timeString = useMemo(
    () =>
      now.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    [now]
  );

  const dateString = useMemo(
    () =>
      now.toLocaleDateString('vi-VN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    [now]
  );

  const greeting = useMemo(() => {
    const hour = now.getHours();
    if (hour < 12) return 'Chào buổi sáng';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  }, [now]);

  const savedDataMb = useMemo(() => (totalAdsBlocked * 0.18).toFixed(1), [totalAdsBlocked]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    // If user typed a URL directly, always navigate directly
    if (/^https?:\/\//i.test(trimmed) || (!trimmed.includes(' ') && trimmed.includes('.'))) {
      onNavigate(trimmed);
      return;
    }

    if (searchTarget === 'wiki') {
      onNavigate(`https://vi.wikipedia.org/w/index.php?search=${encodeURIComponent(trimmed)}`);
    } else if (searchTarget === 'github') {
      onNavigate(`https://github.com/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      onNavigate(trimmed);
    }
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    const formattedUrl = /^https?:\/\//i.test(newUrl.trim())
      ? newUrl.trim()
      : `https://${newUrl.trim()}`;
    onAddBookmark({ title: newTitle.trim(), url: formattedUrl, folder: 'Lối tắt', isPinned: true });
    setNewTitle('');
    setNewUrl('');
    setShowAddQuickDial(false);
  };

  if (isIncognito) {
    return (
      <div className="h-full w-full overflow-y-auto bg-[#13111C] text-slate-100 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-2xl space-y-8">
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300">
              <EyeOff className="w-6 h-6" />
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
              Phiên duyệt Ẩn danh {BRAND_NAME}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              Mọi trang bạn truy cập trong tab này sẽ không bao giờ được lưu vào lịch sử duyệt web, bộ nhớ đệm đồng bộ đám mây hoặc dữ liệu biểu mẫu.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm kiếm riêng tư không lưu dấu vết hoặc nhập địa chỉ web..."
              className="w-full h-12 pl-11 pr-28 rounded-2xl bg-[#1C1829] border border-violet-400/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400 transition-colors"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-2 rounded-xl text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white transition-colors"
            >
              Truy cập
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-white/10 text-sm">
            <div className="space-y-2">
              <h2 className="font-medium text-white">{BRAND_NAME} không lưu lại</h2>
              <ul className="space-y-1.5 text-slate-400 text-xs leading-relaxed">
                <li>• Lịch sử duyệt web cục bộ và đồng bộ tài khoản</li>
                <li>• Cookie phiên và bộ nhớ tạm sau khi đóng tab</li>
                <li>• Dấu vân tay trình duyệt và trình theo dõi quảng cáo</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h2 className="font-medium text-white">Bảo vệ chủ động đang bật</h2>
              <ul className="space-y-1.5 text-slate-400 text-xs leading-relaxed">
                <li>• Chặn quảng cáo & trình theo dõi tự động</li>
                <li>• Tự động nâng cấp kết nối HTTPS-Only</li>
                <li>• Cách ly hoàn toàn khỏi kho mật khẩu phiên thường</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden text-slate-900 dark:text-slate-100 ${
        hasWallpaper ? 'bg-slate-950' : 'bg-slate-50 dark:bg-[#0B1120]'
      }`}
    >
      {hasWallpaper && activeWallpaperImage && (
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          <img
            src={activeWallpaperImage}
            alt={wallpaper.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.01]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/45 to-slate-950/85" />
        </div>
      )}

      <div className="relative z-10 h-full w-full overflow-y-auto">
        <div className="min-h-full max-w-4xl mx-auto px-6 py-8 md:py-12 flex flex-col justify-between gap-8">
        {/* Top quiet metrics & action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            className={`flex items-center gap-2.5 text-xs tabular-nums ${
              hasWallpaper ? 'text-slate-200' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="font-medium">
              {totalAdsBlocked.toLocaleString('vi-VN')} quảng cáo đã chặn
            </span>
            <span aria-hidden="true">·</span>
            <span>Tiết kiệm ~{savedDataMb} MB</span>
            {sleepingTabCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{sleepingTabCount} tab ngủ đông</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNotes}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                hasWallpaper
                  ? 'bg-white/12 hover:bg-white/22 text-white backdrop-blur-md border border-white/10'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              Ghi chú
            </button>
            <button
              type="button"
              onClick={onOpenPasswords}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                hasWallpaper
                  ? 'bg-white/12 hover:bg-white/22 text-white backdrop-blur-md border border-white/10'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Mật khẩu
            </button>
            <button
              type="button"
              onClick={onOpenCustomize}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                hasWallpaper
                  ? 'bg-white/12 hover:bg-white/22 text-white backdrop-blur-md border border-white/10'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Tùy biến
            </button>
          </div>
        </div>

        {/* Center Focal Anchor: Live Clock + Kairo Brand + Omnibox */}
        <div className="w-full max-w-2xl mx-auto space-y-7 my-auto">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center gap-2.5">
              <KairoLogo className="w-7 h-7" />
              <span
                className={`font-display text-lg font-semibold tracking-tight ${
                  hasWallpaper ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                {BRAND_NAME}
              </span>
            </div>
            <p
              className={`font-display text-5xl md:text-6xl font-semibold tracking-tight tabular-nums leading-none pt-1 ${
                hasWallpaper ? 'text-white' : 'text-slate-900 dark:text-white'
              }`}
            >
              {timeString}
            </p>
            <p
              className={`text-xs sm:text-sm ${
                hasWallpaper ? 'text-slate-200/90' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {greeting} · {dateString}
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="space-y-2.5">
            <div
              className={`flex items-center h-13 rounded-2xl px-4 transition-all ring-2 ring-transparent ${accent.ring} ${
                hasWallpaper
                  ? 'bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white shadow-xl'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white shadow-sm'
              }`}
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0 mr-3" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nhập địa chỉ web (vd: roarcoffee.vn, vinaoffice.asia, nexoerp.asia) hoặc từ khóa tìm kiếm..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className={`ml-2 px-4 py-2 rounded-xl text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 ${accent.bgSolid} ${accent.bgSolidHover}`}
              >
                Đi tới
              </button>
            </div>

            {/* Clean Search Target Switcher */}
            <div className="flex items-center justify-center gap-1.5">
              {(
                [
                  { id: 'kairo', label: 'Tìm không quảng cáo' },
                  { id: 'wiki', label: 'Wikipedia' },
                  { id: 'github', label: 'GitHub' },
                ] as Array<{ id: SearchTarget; label: string }>
              ).map((engine) => (
                <button
                  key={engine.id}
                  type="button"
                  onClick={() => setSearchTarget(engine.id)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                    searchTarget === engine.id
                      ? hasWallpaper
                        ? 'bg-white/20 text-white backdrop-blur-sm'
                        : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : hasWallpaper
                      ? 'text-slate-200/80 hover:text-white hover:bg-white/10'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {engine.label}
                </button>
              ))}
            </div>
          </form>

          {/* Quick Dial Bookmarks Grid */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span
                className={`text-xs font-medium ${
                  hasWallpaper ? 'text-slate-200' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Truy cập nhanh
              </span>
              <button
                type="button"
                onClick={() => setShowAddQuickDial((v) => !v)}
                className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                  hasWallpaper
                    ? 'text-slate-200 hover:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm lối tắt
              </button>
            </div>

            {showAddQuickDial && (
              <form
                onSubmit={handleQuickAddSubmit}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 shadow-sm"
              >
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Tên trang (vd: Roar Coffee)"
                  className="flex-1 h-9 px-3 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  required
                />
                <input
                  type="text"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="Địa chỉ (vd: roarcoffee.vn)"
                  className="flex-1 h-9 px-3 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  required
                />
                <button
                  type="submit"
                  className={`h-9 px-4 rounded-xl text-xs font-medium text-white whitespace-nowrap shrink-0 ${accent.bgSolid} ${accent.bgSolidHover}`}
                >
                  Lưu lối tắt
                </button>
              </form>
            )}

            <div
              className={`grid gap-3 ${
                pinnedBookmarks.length <= 3
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
              }`}
            >
              {pinnedBookmarks.map((bm) => {
                const domain = extractDomain(bm.url);
                return (
                  <div
                    key={bm.id}
                    className={`group relative rounded-2xl p-3.5 transition-all duration-150 cursor-pointer hover:-translate-y-0.5 ${
                      hasWallpaper
                        ? 'bg-slate-950/45 hover:bg-slate-950/65 text-white backdrop-blur-md border border-white/15'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-2xs'
                    }`}
                    onMouseEnter={() => onPrefetch?.(bm.url)}
                    onClick={() => onNavigate(bm.url)}
                  >
                    <button
                      type="button"
                      aria-label={`Xóa lối tắt ${bm.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveBookmark(bm.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 p-1 rounded-md text-slate-400 hover:text-rose-500 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center gap-3">
                      <SiteFavicon
                        url={bm.url}
                        title={bm.title}
                        size="md"
                        inverted={hasWallpaper}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{bm.title}</p>
                        <p
                          className={`text-[11px] truncate ${
                            hasWallpaper ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {domain}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {otherDevices.length > 0 && (
            <div
              className={`rounded-2xl p-4 space-y-2.5 ${
                hasWallpaper
                  ? 'bg-slate-950/50 text-white backdrop-blur-md border border-white/15'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-medium">
                <Laptop className="w-3.5 h-3.5" />
                <span>Tiếp tục từ thiết bị khác của bạn</span>
              </div>
              <div className="divide-y divide-slate-200/20">
                {otherDevices.slice(0, 3).map((dev) => (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => onNavigate(dev.lastActiveTabUrl)}
                    className="w-full py-2 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{dev.lastActiveTabTitle}</p>
                      <p
                        className={`text-[11px] truncate ${
                          hasWallpaper ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {dev.deviceName} · {dev.openTabCount} tab đang mở
                      </p>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Kairo Daily Newsstand (Ad-Free Aggregated News Feed) */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className={`flex items-center gap-2 text-xs font-semibold ${
                  hasWallpaper ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5 text-blue-500" />
                <span>Bảng tin nhanh không quảng cáo</span>
              </div>
              <div className="flex items-center gap-1">
                {NEWS_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setNewsCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      newsCategory === cat.id
                        ? hasWallpaper
                          ? 'bg-white text-slate-900'
                          : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : hasWallpaper
                        ? 'bg-white/10 text-slate-200 hover:bg-white/20'
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadNewsstand(newsCategory)}
                  title="Làm mới tin tức"
                  className={`p-1.5 rounded-lg transition-colors ${
                    hasWallpaper
                      ? 'text-slate-200 hover:bg-white/15'
                      : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingNews ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {loadingNews && newsItems.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {newsItems.slice(0, 8).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => onPrefetch?.(item.url)}
                    onClick={() => onNavigate(item.url, true)}
                    className={`group flex items-start gap-3 p-3 rounded-2xl text-left transition-all hover:-translate-y-0.5 ${
                      hasWallpaper
                        ? 'bg-slate-950/55 hover:bg-slate-950/75 text-white backdrop-blur-md border border-white/15'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-2xs'
                    }`}
                    title="Bấm để mở ngay ở chế độ Đọc nhanh không quảng cáo"
                  >
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-20 h-16 rounded-xl object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wide ${
                          hasWallpaper ? 'text-blue-300' : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {item.source} · Đọc nhanh
                      </span>
                      <p
                        className={`text-xs font-semibold leading-snug line-clamp-2 transition-colors ${
                          hasWallpaper
                            ? 'group-hover:text-sky-300'
                            : 'group-hover:text-blue-600 dark:group-hover:text-blue-400'
                        }`}
                      >
                        {item.title}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quiet bottom privacy strip */}
        <div
          className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs ${
            hasWallpaper ? 'text-slate-200/90' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Chặn quảng cáo:{' '}
            {settings.adBlockLevel === 'strict'
              ? 'Nghiêm ngặt'
              : settings.adBlockLevel === 'standard'
              ? 'Thông minh'
              : 'Đang tắt'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            HTTPS-Only {settings.httpsOnly ? 'Bật' : 'Tắt'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Nhấn Ctrl+K để mở bảng lệnh nhanh</span>
        </div>
        </div>
      </div>
    </div>
  );
};
