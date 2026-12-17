import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowUpRight,
  BatteryCharging,
  Bookmark,
  BookMarked,
  CheckCircle2,
  Circle,
  Clock,
  Cloud,
  FileDown,
  FolderArchive,
  KeyRound,
  Laptop,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  Upload,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  AccentColor,
  AdBlockLevel,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  HistoryItem,
  PageContent,
  PasswordCategory,
  PasswordVaultItem,
  QuickNoteItem,
  ReadLaterItem,
  SessionSnapshot,
  SidePanelMode,
  SiteRule,
  SyncedDeviceItem,
  ThemeMode,
  WallpaperId,
} from '../types/browser';
import {
  ACCENT_THEMES,
  BRAND_NAME,
  compressWallpaperFile,
  extractDomain,
  loadCustomWallpaper,
  saveCustomWallpaper,
  WALLPAPERS,
} from '../lib/browserData';
import { downloadArticleMarkdown, exportArticleToPdf } from '../lib/exportArticle';
import { getClientCacheStats } from '../lib/pageCache';
import { StoredPinLock } from '../lib/pinLock';
import { VaultMeta } from '../hooks/useCloudSync';
import { MiniToolsPanel } from './MiniToolsPanel';
import { PasswordVaultPanel } from './PasswordVaultPanel';
import { SiteFavicon } from './SiteFavicon';

interface SidePanelsProps {
  mode: SidePanelMode;
  onClose: () => void;
  onChangeMode: (mode: SidePanelMode) => void;
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  activeTab: BrowserTab;
  tabs: BrowserTab[];
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  readLater: ReadLaterItem[];
  onSaveReadLater: (page: PageContent) => void;
  onToggleReadLaterDone: (id: string) => void;
  onDeleteReadLater: (id: string) => void;
  onOpenReadLaterArticle: (url: string) => void;
  sessions: SessionSnapshot[];
  onSaveSession: (name: string, closeTabsAfter: boolean) => void;
  onRestoreSession: (snapshot: SessionSnapshot) => void;
  onDeleteSession: (id: string) => void;
  siteRules: Record<string, SiteRule>;
  onUpdateSiteRule: (domain: string, patch: Partial<SiteRule>) => void;
  onClearSiteRule: (domain: string) => void;
  storedPin: StoredPinLock | null;
  onSetupPin: (pin: string) => Promise<void>;
  onRemovePin: () => void;
  onLockNow: () => void;
  notes: QuickNoteItem[];
  onAddNote: (note: { title: string; content: string; sourceUrl?: string; sourceTitle?: string }) => void;
  onDeleteNote: (id: string) => void;
  passwords: PasswordVaultItem[];
  vaultMeta: VaultMeta;
  vaultKey: CryptoKey | null;
  onSetVaultKey: (key: CryptoKey | null) => void;
  onSaveVaultMeta: (salt: string, verifier: string) => Promise<void>;
  onSavePassword: (item: {
    id?: string;
    siteName: string;
    domain: string;
    username: string;
    encryptedPassword: string;
    iv: string;
    category: PasswordCategory;
    strengthScore: number;
    notes?: string;
  }) => Promise<void>;
  onDeletePassword: (id: string) => Promise<void>;
  totalAdsBlocked: number;
  user: User | null;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  authError: string | null;
  devices: SyncedDeviceItem[];
  currentDeviceId: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (url: string) => void;
  onPrefetch: (url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onClearHistory: () => Promise<void>;
  onSleepBackgroundTabs: () => void;
  onToggleTabSleep: (tabId: string) => void;
}

const PANEL_TITLES: Record<Exclude<SidePanelMode, null>, { title: string; icon: React.ReactNode }> = {
  shield: { title: 'Chặn quảng cáo & Bảo mật', icon: <ShieldCheck className="w-4 h-4" /> },
  passwords: { title: 'Trình quản lý mật khẩu', icon: <KeyRound className="w-4 h-4" /> },
  reading: { title: 'Danh sách Đọc sau', icon: <BookMarked className="w-4 h-4" /> },
  sessions: { title: 'Phiên làm việc (Tab Snapshots)', icon: <FolderArchive className="w-4 h-4" /> },
  tools: { title: 'Tiện ích nhanh (Mini-Tools)', icon: <Wrench className="w-4 h-4" /> },
  notes: { title: 'Ghi chú & Trích dẫn nhanh', icon: <StickyNote className="w-4 h-4" /> },
  bookmarks: { title: 'Dấu trang đã lưu', icon: <Bookmark className="w-4 h-4" /> },
  history: { title: 'Lịch sử duyệt web', icon: <Clock className="w-4 h-4" /> },
  performance: { title: 'Hiệu suất & Tốc độ tải', icon: <BatteryCharging className="w-4 h-4" /> },
  customize: { title: 'Tùy biến giao diện', icon: <Palette className="w-4 h-4" /> },
  sync: { title: 'Đồng bộ tài khoản', icon: <Cloud className="w-4 h-4" /> },
};

export const SidePanels: React.FC<SidePanelsProps> = ({
  mode,
  onClose,
  onChangeMode,
  settings,
  onUpdateSettings,
  activeTab,
  tabs,
  bookmarks,
  history,
  readLater,
  onSaveReadLater,
  onToggleReadLaterDone,
  onDeleteReadLater,
  onOpenReadLaterArticle,
  sessions,
  onSaveSession,
  onRestoreSession,
  onDeleteSession,
  siteRules,
  onUpdateSiteRule,
  onClearSiteRule,
  storedPin,
  onSetupPin,
  onRemovePin,
  onLockNow,
  notes,
  onAddNote,
  onDeleteNote,
  passwords,
  vaultMeta,
  vaultKey,
  onSetVaultKey,
  onSaveVaultMeta,
  onSavePassword,
  onDeletePassword,
  totalAdsBlocked,
  user,
  syncStatus,
  authError,
  devices,
  currentDeviceId,
  onSignIn,
  onSignOut,
  onNavigate,
  onPrefetch,
  onRemoveBookmark,
  onClearHistory,
  onSleepBackgroundTabs,
  onToggleTabSleep,
}) => {
  const [filterText, setFilterText] = useState('');
  const [readFilter, setReadFilter] = useState<'unread' | 'all'>('unread');
  const [sessionNameInput, setSessionNameInput] = useState('');
  const [closeAfterSave, setCloseAfterSave] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [attachCurrentPage, setAttachCurrentPage] = useState(true);
  const [customWallpaper, setCustomWallpaper] = useState<string | null>(() =>
    loadCustomWallpaper()
  );
  const [wallpaperNotice, setWallpaperNotice] = useState<string | null>(null);
  const accent = ACCENT_THEMES[settings.accentColor];

  const handleUploadCustomWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setWallpaperNotice('Đang tối ưu ảnh nền...');
    try {
      const dataUrl = await compressWallpaperFile(file);
      if (saveCustomWallpaper(dataUrl)) {
        setCustomWallpaper(dataUrl);
        onUpdateSettings({ wallpaper: 'custom' });
        setWallpaperNotice('Đã đặt làm hình nền Tab mới!');
        setTimeout(() => setWallpaperNotice(null), 2200);
      } else {
        setWallpaperNotice('Ảnh vượt quá bộ nhớ cục bộ — hãy chọn ảnh nhẹ hơn.');
      }
    } catch (err) {
      setWallpaperNotice(err instanceof Error ? err.message : 'Không thể tải ảnh nền.');
    }
  };

  const filteredBookmarks = useMemo(() => {
    if (!filterText.trim()) return bookmarks;
    const q = filterText.toLowerCase();
    return bookmarks.filter(
      (b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)
    );
  }, [bookmarks, filterText]);

  const filteredHistory = useMemo(() => {
    if (!filterText.trim()) return history;
    const q = filterText.toLowerCase();
    return history.filter(
      (h) => h.title.toLowerCase().includes(q) || h.domain.toLowerCase().includes(q)
    );
  }, [history, filterText]);

  if (!mode) return null;

  const meta = PANEL_TITLES[mode];
  const sleepingCount = tabs.filter((t) => t.isSleeping).length;
  const activeCount = tabs.length - sleepingCount;
  const estimatedRamSavedMb = sleepingCount * 68;

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    const isWebPage = activeTab.url.startsWith('http');
    onAddNote({
      title: noteTitle.trim() || (isWebPage ? activeTab.title : 'Ghi chú nhanh'),
      content: noteContent.trim(),
      sourceUrl: attachCurrentPage && isWebPage ? activeTab.url : undefined,
      sourceTitle: attachCurrentPage && isWebPage ? activeTab.title : undefined,
    });
    setNoteTitle('');
    setNoteContent('');
  };

  return (
    <aside className="w-80 sm:w-96 shrink-0 h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col">
      {/* Drawer Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 text-slate-900 dark:text-white">
          <span className={accent.text}>{meta.icon}</span>
          <h2 className="font-display text-sm font-semibold truncate">{meta.title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng bên"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Panel Switcher Strip */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto">
        {(Object.keys(PANEL_TITLES) as Array<Exclude<SidePanelMode, null>>).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setFilterText('');
              onChangeMode(key);
            }}
            title={PANEL_TITLES[key].title}
            className={`p-2 rounded-lg transition-colors shrink-0 ${
              mode === key
                ? accent.softBg
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {PANEL_TITLES[key].icon}
          </button>
        ))}
      </div>

      {/* Drawer Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* 1. SMART AD-BLOCKER & PRIVACY SHIELD */}
        {mode === 'shield' && (
          <>
            <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800 tabular-nums">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Trang hiện tại</p>
                <p className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                  {activeTab.adsBlockedCount}
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400">mục đã bị chặn</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Tổng đã chặn</p>
                <p className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                  {totalAdsBlocked.toLocaleString('vi-VN')}
                </p>
                <p className="text-[11px] text-slate-500">
                  ~{(totalAdsBlocked * 0.18).toFixed(1)} MB băng thông
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                Cấp độ chặn quảng cáo thông minh
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
                {(
                  [
                    { id: 'off', label: 'Tắt' },
                    { id: 'standard', label: 'Thông minh' },
                    { id: 'strict', label: 'Nghiêm ngặt' },
                  ] as Array<{ id: AdBlockLevel; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ adBlockLevel: opt.id })}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.adBlockLevel === opt.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs font-medium text-slate-900 dark:text-white">
                    Bắt buộc HTTPS-Only
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Tự động nâng cấp kết nối HTTP kém an toàn lên HTTPS mã hóa.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.httpsOnly}
                  onChange={(e) => onUpdateSettings({ httpsOnly: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs font-medium text-slate-900 dark:text-white">
                    Chống nhận diện dấu vân tay
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Bật tiêu đề Global Privacy Control (GPC) & DNT giảm theo dõi chéo trang.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.antiFingerprint}
                  onChange={(e) => onUpdateSettings({ antiFingerprint: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 shrink-0"
                />
              </label>
            </div>

            {/* PER-SITE RULES (Quy tắc riêng cho từng trang web) */}
            {activeTab.url.startsWith('http') && (
              (() => {
                const domain = extractDomain(activeTab.url);
                const rule = siteRules[domain];
                return (
                  <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white min-w-0">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        <span className="truncate">Quy tắc riêng: {domain}</span>
                      </div>
                      {rule && (
                        <button
                          type="button"
                          onClick={() => onClearSiteRule(domain)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500 shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Đặt lại
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
                      <div className="space-y-1">
                        <p className="text-[11px] text-slate-500">Chặn quảng cáo riêng trang này</p>
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              { id: undefined, label: 'Chung' },
                              { id: 'off', label: 'Tắt' },
                              { id: 'standard', label: 'Chuẩn' },
                              { id: 'strict', label: 'Chặt' },
                            ] as Array<{ id: AdBlockLevel | undefined; label: string }>
                          ).map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => onUpdateSiteRule(domain, { adBlockLevel: opt.id })}
                              className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
                                rule?.adBlockLevel === opt.id
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-600 dark:text-slate-400">
                          Tự bật Nền tối (Dark Web)
                        </span>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              { val: undefined, label: 'Chung' },
                              { val: true, label: 'Bật' },
                              { val: false, label: 'Tắt' },
                            ] as Array<{ val: boolean | undefined; label: string }>
                          ).map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => onUpdateSiteRule(domain, { darkWeb: opt.val })}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                                rule?.darkWeb === opt.val
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-600 dark:text-slate-400">
                          Thu phóng nhớ riêng
                        </span>
                        <div className="flex items-center gap-1">
                          {[90, 100, 110, 125].map((z) => (
                            <button
                              key={z}
                              type="button"
                              onClick={() =>
                                onUpdateSiteRule(domain, {
                                  zoomPercent: rule?.zoomPercent === z ? undefined : z,
                                })
                              }
                              className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono transition-colors ${
                                rule?.zoomPercent === z
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                              }`}
                            >
                              {z}%
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}

            {/* QUICK BROWSER PIN LOCK */}
            <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                  <span>Khóa trình duyệt bằng mã PIN</span>
                </div>
                {storedPin && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    Đang bật
                  </span>
                )}
              </div>

              {storedPin ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onLockNow}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 ${accent.bgSolid} ${accent.bgSolidHover}`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Khóa ngay (Alt+L)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRemovePin();
                      setPinFeedback('Đã gỡ mã PIN khóa trình duyệt.');
                    }}
                    className="py-2 px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  >
                    Gỡ PIN
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (newPinInput.length < 4) {
                      setPinFeedback('Mã PIN cần từ 4 đến 6 chữ số.');
                      return;
                    }
                    await onSetupPin(newPinInput);
                    setNewPinInput('');
                    setPinFeedback('Đã tạo mã PIN bảo vệ. Nhấn Alt+L bất cứ lúc nào để khóa nhanh.');
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPinInput}
                    onChange={(e) => {
                      setNewPinInput(e.target.value.replace(/\D/g, ''));
                      setPinFeedback(null);
                    }}
                    placeholder="Nhập PIN 4–6 số..."
                    className="flex-1 h-9 px-3 rounded-lg text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    className={`h-9 px-3 rounded-lg text-xs font-medium text-white shrink-0 ${accent.bgSolid} ${accent.bgSolidHover}`}
                  >
                    Đặt PIN
                  </button>
                </form>
              )}
              {pinFeedback && <p className="text-[11px] text-slate-500">{pinFeedback}</p>}
            </div>

            {activeTab.pageContent && activeTab.pageContent.blockedSummary.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Chi tiết đã lọc trên {activeTab.pageContent.domain}
                </h3>
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {activeTab.pageContent.blockedSummary.map((item, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">
                          {item.target}
                        </p>
                        <p className="text-[11px] text-slate-500">{item.category}</p>
                      </div>
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                        ×{item.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* 2.5 READ LATER & EXPORT MARKDOWN / PDF */}
        {mode === 'reading' && (
          <div className="space-y-4">
            {activeTab.pageContent && !activeTab.pageContent.youtube && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                  {activeTab.pageContent.title}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSaveReadLater(activeTab.pageContent!)}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 ${accent.bgSolid} ${accent.bgSolidHover}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Lưu Đọc sau
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadArticleMarkdown(activeTab.pageContent!)}
                    className="py-1.5 px-2.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                    title="Xuất bài viết ra tệp Markdown (.md)"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    .MD
                  </button>
                  <button
                    type="button"
                    onClick={() => exportArticleToPdf(activeTab.pageContent!)}
                    className="py-1.5 px-2.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                    title="Xuất / In bài viết thành PDF sạch"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setReadFilter('unread')}
                className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                  readFilter === 'unread'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Chưa đọc ({readLater.filter((r) => !r.isRead).length})
              </button>
              <button
                type="button"
                onClick={() => setReadFilter('all')}
                className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                  readFilter === 'all'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Tất cả ({readLater.length})
              </button>
            </div>

            {(() => {
              const items =
                readFilter === 'unread' ? readLater.filter((r) => !r.isRead) : readLater;
              if (items.length === 0) {
                return (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    {readFilter === 'unread'
                      ? 'Bạn đã đọc hết danh sách! Lưu thêm bài viết hay để đọc sau không quảng cáo.'
                      : 'Chưa có bài viết nào trong danh sách Đọc sau.'}
                  </p>
                );
              }
              return (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      onMouseEnter={() => onPrefetch(item.url)}
                      className="py-3 flex items-start justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleReadLaterDone(item.id)}
                        title={item.isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
                        className="mt-0.5 text-slate-400 hover:text-emerald-500 shrink-0"
                      >
                        {item.isRead ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReadLaterArticle(item.url)}
                        className="flex-1 min-w-0 text-left space-y-1 hover:opacity-80"
                      >
                        <p
                          className={`text-xs font-semibold leading-snug line-clamp-2 ${
                            item.isRead
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate tabular-nums">
                          {item.domain} · ~{item.readingMinutes} phút đọc
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReadLater(item.id)}
                        title="Xóa khỏi Đọc sau"
                        className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* 2. PASSWORD MANAGER */}
        {mode === 'passwords' && (
          <PasswordVaultPanel
            accentColor={settings.accentColor}
            isSignedIn={Boolean(user)}
            currentPageUrl={activeTab.url}
            passwords={passwords}
            vaultMeta={vaultMeta}
            vaultKey={vaultKey}
            onSetVaultKey={onSetVaultKey}
            onSaveVaultMeta={onSaveVaultMeta}
            onSavePassword={onSavePassword}
            onDeletePassword={onDeletePassword}
          />
        )}

        {/* 3. QUICK NOTES & WEB CLIPPER */}
        {mode === 'notes' && (
          <div className="space-y-4">
            <form onSubmit={handleSaveNote} className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Tiêu đề ghi chú (tùy chọn)"
                className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              />
              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Ghi lại ý tưởng, đoạn trích hoặc việc cần làm ngay khi đang duyệt web..."
                className="w-full p-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                required
              />
              {activeTab.url.startsWith('http') && (
                <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachCurrentPage}
                    onChange={(e) => setAttachCurrentPage(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span className="truncate">Đính kèm liên kết: {activeTab.title}</span>
                </label>
              )}
              <button
                type="submit"
                className={`w-full h-9 rounded-lg text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 ${accent.bgSolid} ${accent.bgSolidHover}`}
              >
                <Plus className="w-3.5 h-3.5" />
                Lưu ghi chú
              </button>
            </form>

            {notes.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Chưa có ghi chú nào. Bạn có thể ghi chép nhanh và gắn kèm nguồn trang web đang mở.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {notes.map((n) => (
                  <div key={n.id} className="py-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {n.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                        title="Xóa ghi chú"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {n.content}
                    </p>
                    {n.sourceUrl && (
                      <button
                        type="button"
                        onClick={() => onNavigate(n.sourceUrl!)}
                        className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline max-w-full"
                      >
                        <Link2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{n.sourceTitle || extractDomain(n.sourceUrl)}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. BOOKMARKS */}
        {mode === 'bookmarks' && (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Tìm dấu trang..."
                className="w-full h-9 pl-8 pr-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              />
            </div>

            {filteredBookmarks.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Chưa có dấu trang nào khớp với từ khóa.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {filteredBookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    onMouseEnter={() => onPrefetch(bm.url)}
                    className="py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(bm.url)}
                      className="min-w-0 text-left flex-1 flex items-center gap-2.5 hover:opacity-80"
                    >
                      <SiteFavicon url={bm.url} title={bm.title} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                          {bm.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {extractDomain(bm.url)} · {bm.folder}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(bm.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"
                      title="Xóa dấu trang"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. HISTORY */}
        {mode === 'history' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Tìm lịch sử..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onClearHistory()}
                  className="px-2.5 h-9 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 whitespace-nowrap shrink-0"
                >
                  Xóa hết
                </button>
              )}
            </div>

            {filteredHistory.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Lịch sử duyệt web trống. Các tab ẩn danh không bao giờ xuất hiện tại đây.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {filteredHistory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => onPrefetch(item.url)}
                    onClick={() => onNavigate(item.url)}
                    className="w-full py-2.5 flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-md px-1 transition-colors"
                  >
                    <SiteFavicon url={item.url} title={item.title} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate tabular-nums">
                        {item.domain} · {item.loadTimeMs} ms · chặn {item.adsBlockedCount}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6. PERFORMANCE & BATTERY SAVER */}
        {mode === 'performance' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800 tabular-nums">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Tab hoạt động / Ngủ</p>
                <p className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                  {activeCount} / {sleepingCount}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">RAM giải phóng</p>
                <p className="font-display text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                  ~{estimatedRamSavedMb} MB
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between text-xs">
              <span className="font-medium text-blue-700 dark:text-blue-300">
                Bộ nhớ đệm tức thì (Client Cache)
              </span>
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                {getClientCacheStats().count} trang sẵn sàng (0ms)
              </span>
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  Chế độ Siêu Nhẹ (Lite / Turbo Mode)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Bỏ qua font web nặng, video nhúng và script bên thứ ba để tải trang nhanh gấp nhiều lần.
                </p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(settings.liteMode)}
                onChange={(e) => onUpdateSettings({ liteMode: e.target.checked })}
                className="w-4 h-4 accent-amber-500 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Chế độ Tiết kiệm pin (Eco Mode)
                </p>
                <p className="text-[11px] text-slate-500">
                  Tắt hiệu ứng nền không cần thiết và tăng tốc độ ngủ đông tab không sử dụng.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.batterySaver}
                onChange={(e) => onUpdateSettings({ batterySaver: e.target.checked })}
                className="w-4 h-4 accent-emerald-600 shrink-0"
              />
            </label>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  Tự động ngủ đông tab nền sau
                </span>
                <span className="font-mono text-slate-900 dark:text-white tabular-nums">
                  {settings.sleepAfterMinutes} phút
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={60}
                value={settings.sleepAfterMinutes}
                onChange={(e) => onUpdateSettings({ sleepAfterMinutes: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <button
              type="button"
              onClick={onSleepBackgroundTabs}
              className={`w-full py-2 px-4 rounded-lg text-xs font-medium text-white inline-flex items-center justify-center gap-2 transition-colors ${accent.bgSolid} ${accent.bgSolidHover}`}
            >
              <Moon className="w-3.5 h-3.5" />
              Ngủ đông tất cả tab nền ngay
            </button>

            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Quản lý tài nguyên từng tab
              </h3>
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {tabs.map((t) => (
                  <div key={t.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {t.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {t.isSleeping ? 'Đang ngủ đông (0% CPU)' : 'Đang hoạt động'}
                      </p>
                    </div>
                    {t.id !== activeTab.id && (
                      <button
                        type="button"
                        onClick={() => onToggleTabSleep(t.id)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0 inline-flex items-center gap-1"
                      >
                        {t.isSleeping ? (
                          <>
                            <Zap className="w-3 h-3" /> Đánh thức
                          </>
                        ) : (
                          <>
                            <Moon className="w-3 h-3" /> Ngủ đông
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 7. CUSTOMIZE APPEARANCE */}
        {mode === 'customize' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-900 dark:text-white block">
                Chế độ màu
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
                {(
                  [
                    { id: 'light', label: 'Sáng' },
                    { id: 'dark', label: 'Tối' },
                    { id: 'system', label: 'Hệ thống' },
                  ] as Array<{ id: ThemeMode; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: item.id })}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      settings.theme === item.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-900 dark:text-white block">
                Màu nhấn chủ đạo
              </label>
              <div className="flex items-center gap-2.5">
                {(Object.keys(ACCENT_THEMES) as AccentColor[]).map((colorKey) => (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => onUpdateSettings({ accentColor: colorKey })}
                    title={ACCENT_THEMES[colorKey].name}
                    className={`w-7 h-7 rounded-full transition-transform ${
                      settings.accentColor === colorKey
                        ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: ACCENT_THEMES[colorKey].swatch }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-900 dark:text-white block">
                Bố cục thanh Tab
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ tabLayout: 'horizontal' })}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    settings.tabLayout === 'horizontal'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Ngang (kiểu Chrome)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ tabLayout: 'vertical' })}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    settings.tabLayout === 'vertical'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Dọc (tinh gọn)
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-900 dark:text-white block">
                Mật độ thanh công cụ
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ density: 'comfortable' })}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    settings.density === 'comfortable'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Thoải mái
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ density: 'compact' })}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    settings.density === 'compact'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Siêu gọn
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-900 dark:text-white block">
                  Hình nền Tab mới
                </label>
                <label className="cursor-pointer inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-sky-600 hover:bg-sky-700 text-white transition-colors">
                  <Upload className="w-3 h-3" />
                  Tải ảnh lên
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                    onChange={(e) => void handleUploadCustomWallpaper(e)}
                    className="hidden"
                  />
                </label>
              </div>
              {wallpaperNotice && (
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {wallpaperNotice}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(WALLPAPERS) as WallpaperId[]).map((wpId) => {
                  const wp = WALLPAPERS[wpId];
                  const active = settings.wallpaper === wpId;
                  const previewImg = wpId === 'custom' ? customWallpaper : wp.image;
                  if (wpId === 'custom' && !customWallpaper) return null;
                  return (
                    <div
                      key={wpId}
                      onClick={() => onUpdateSettings({ wallpaper: wpId })}
                      className={`group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-blue-600 ring-2 ring-blue-600/25'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                      }`}
                    >
                      <div className="h-16 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                        {previewImg ? (
                          <img
                            src={previewImg}
                            alt={wp.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-500">
                            Trơn tối giản
                          </div>
                        )}
                        {wpId === 'custom' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              saveCustomWallpaper(null);
                              setCustomWallpaper(null);
                              if (settings.wallpaper === 'custom') {
                                onUpdateSettings({ wallpaper: 'alpine' });
                              }
                            }}
                            title="Xóa ảnh nền tự tải lên"
                            className="absolute top-1 right-1 p-1 rounded-md bg-slate-950/70 text-white hover:bg-rose-600"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="px-2 py-1.5 text-[11px] font-medium text-slate-800 dark:text-slate-200 truncate">
                        {wp.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-slate-900 dark:text-white">
                  Hiển thị thanh dấu trang
                </span>
                <input
                  type="checkbox"
                  checked={settings.showBookmarkBar}
                  onChange={(e) => onUpdateSettings({ showBookmarkBar: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Cỡ chữ chế độ Đọc nhanh
                  </span>
                  <span className="font-mono tabular-nums">{settings.readerFontSize}px</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={24}
                  value={settings.readerFontSize}
                  onChange={(e) => onUpdateSettings({ readerFontSize: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>
            </div>
          </div>
        )}

        {/* 8. MULTI-DEVICE ACCOUNT SYNC */}
        {mode === 'sync' && (
          <div className="space-y-5">
            {!user ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Đồng bộ hóa đa thiết bị
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Đăng nhập bằng tài khoản Google cá nhân để đồng bộ tức thì dấu trang, giao diện tùy biến, lịch sử, kho mật khẩu đã mã hóa và phiên tab giữa các thiết bị.
                  </p>
                </div>

                {authError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{authError}</p>
                )}

                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className={`w-full h-10 rounded-xl text-xs font-medium text-white inline-flex items-center justify-center gap-2 transition-colors ${accent.bgSolid} ${accent.bgSolidHover}`}
                >
                  <LogIn className="w-4 h-4" />
                  Đăng nhập với Google để đồng bộ
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Avatar'}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-sm shrink-0">
                        {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {user.displayName || `Tài khoản ${BRAND_NAME}`}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    title="Đăng xuất"
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1 text-xs">
                  <p className="font-medium text-slate-900 dark:text-white">
                    Trạng thái đồng bộ:{' '}
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {syncStatus === 'syncing' ? 'Đang cập nhật...' : 'Đang đồng bộ thời gian thực'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Dấu trang, cài đặt giao diện, lịch sử và kho mật khẩu mã hóa được đồng bộ tự động.
                  </p>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Thiết bị đã kết nối ({devices.length})
                  </h3>
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {devices.map((dev) => {
                      const isCurrent = dev.id === currentDeviceId;
                      return (
                        <div key={dev.id} className="py-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Laptop className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                                {dev.deviceName}
                                {isCurrent ? ' (Thiết bị này)' : ''}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                              {dev.openTabCount} tab
                            </span>
                          </div>
                          {dev.lastActiveTabUrl &&
                            dev.lastActiveTabUrl !== 'kairo://newtab' &&
                            dev.lastActiveTabUrl !== 'veloce://newtab' && (
                              <button
                                type="button"
                                onClick={() => onNavigate(dev.lastActiveTabUrl)}
                                className="w-full flex items-center justify-between gap-2 text-left text-[11px] text-blue-600 dark:text-blue-400 hover:underline pl-5"
                              >
                                <span className="truncate">{dev.lastActiveTabTitle}</span>
                                <ArrowUpRight className="w-3 h-3 shrink-0" />
                              </button>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
        {/* 9. SESSION SNAPSHOTS (LƯU & KHÔI PHỤC PHIÊN LÀM VIỆC) */}
        {mode === 'sessions' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name =
                  sessionNameInput.trim() ||
                  `Phiên ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
                onSaveSession(name, closeAfterSave);
                setSessionNameInput('');
              }}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5"
            >
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Đóng gói các tab đang mở ({tabs.filter((t) => t.url.startsWith('http')).length} trang web)
              </p>
              <input
                type="text"
                value={sessionNameInput}
                onChange={(e) => setSessionNameInput(e.target.value)}
                placeholder="Đặt tên phiên (VD: Công việc sáng, Nghiên cứu...)"
                className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-blue-500"
              />
              <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={closeAfterSave}
                  onChange={(e) => setCloseAfterSave(e.target.checked)}
                  className="accent-blue-600"
                />
                Tự đóng các tab web sau khi lưu để giải phóng RAM
              </label>
              <button
                type="submit"
                disabled={tabs.filter((t) => t.url.startsWith('http')).length === 0}
                className={`w-full py-2 rounded-lg text-xs font-medium text-white disabled:opacity-40 transition-colors ${accent.bgSolid} ${accent.bgSolidHover}`}
              >
                Lưu bộ phiên hiện tại
              </button>
            </form>

            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                Chưa có bộ phiên nào được lưu. Lưu các tab đang mở để khôi phục lại bất cứ lúc nào.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sessions.map((snap) => (
                  <div
                    key={snap.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {snap.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {snap.tabs.length} tab ·{' '}
                          {new Date(snap.createdAtMs).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(snap.id)}
                        title="Xóa phiên"
                        className="p-1 rounded text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      {snap.tabs.slice(0, 4).map((t, idx) => (
                        <p
                          key={`${t.url}-${idx}`}
                          className="text-[11px] text-slate-600 dark:text-slate-400 truncate"
                        >
                          • {t.title}
                        </p>
                      ))}
                      {snap.tabs.length > 4 && (
                        <p className="text-[10px] text-slate-400">
                          +{snap.tabs.length - 4} tab khác...
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreSession(snap)}
                      className="w-full py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      Khôi phục trọn bộ ({snap.tabs.length} tab)
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 10. SIDEBAR MINI-TOOLS (POMODORO, CALCULATOR, CONVERTER) */}
        {mode === 'tools' && <MiniToolsPanel />}
      </div>
    </aside>
  );
};
