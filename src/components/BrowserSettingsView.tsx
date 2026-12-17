import React, { useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  Check,
  Cloud,
  Download,
  FolderOpen,
  Globe,
  Info,
  KeyRound,
  Keyboard,
  Lock,
  Network,
  Palette,
  Plus,
  Puzzle,
  RefreshCw,
  Route,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserPlus,
  Zap,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type {
  AccentColor,
  AdBlockLevel,
  BrowserSettings,
  SyncedDeviceItem,
  WallpaperId,
} from '../types/browser';
import {
  ACCENT_THEMES,
  compressWallpaperFile,
  loadCustomWallpaper,
  saveCustomWallpaper,
} from '../lib/browserData';
import {
  type BrowserProfile,
  type ProfileProxyConfig,
  getInitials,
  getProfileColorClass,
  PROFILE_COLORS,
} from '../lib/profiles';
import type { UrlRoutingRule } from '../lib/powerTools';
import { getDesktopBridge, type DesktopExtensionItem } from '../lib/desktopBridge';

export type SettingsSectionId =
  | 'profiles'
  | 'proxy'
  | 'routing'
  | 'extensions'
  | 'appearance'
  | 'startup'
  | 'privacy'
  | 'performance'
  | 'shortcuts'
  | 'about';

export type SearchEngineId = 'google' | 'duckduckgo' | 'bing' | 'kairo';
export type StartupBehavior = 'restore' | 'newtab' | 'specific';

interface BrowserSettingsViewProps {
  settings: BrowserSettings;
  user: FirebaseUser | null;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  devices: SyncedDeviceItem[];
  profiles: BrowserProfile[];
  activeProfile: BrowserProfile;
  totalAdsBlocked: number;
  hasPin: boolean;
  miniAppRailVisible: boolean;
  searchEngine: SearchEngineId;
  startupBehavior: StartupBehavior;
  startupUrls?: string[];
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onSetMiniAppRailVisible: (visible: boolean) => void;
  onSetSearchEngine: (engine: SearchEngineId) => void;
  onSetStartupBehavior: (behavior: StartupBehavior) => void;
  onSetStartupUrls?: (urls: string[]) => void;
  onUseCurrentTabsAsStartup?: () => void;
  onImportBookmarks?: (items: Array<{ title: string; url: string }>) => Promise<number>;
  onResetSettings?: () => void;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (input: { name: string; subtitle: string; color: AccentColor }) => void;
  onDeleteProfile: (profileId: string) => void;
  initialSection?: SettingsSectionId;
  routingRules: UrlRoutingRule[];
  onUpdateProfileProxy: (profileId: string, proxy: ProfileProxyConfig) => Promise<void>;
  onAddRoutingRule: (rule: { pattern: string; profileId: string; note?: string }) => void;
  onToggleRoutingRule: (id: string) => void;
  onDeleteRoutingRule: (id: string) => void;
  onSignInGoogle: () => Promise<void>;
  onSwitchGoogleAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClearHistory: () => Promise<void>;
  onTriggerLock: () => void;
  onOpenPasswords: () => void;
  onOpenDownloads: () => void;
}

const SECTIONS: Array<{
  id: SettingsSectionId;
  label: string;
  keywords: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'profiles',
    label: 'Hồ sơ & Đồng bộ',
    keywords: 'profile tai khoan google dang nhap sync dong bo thiet bi',
    icon: User,
  },
  {
    id: 'proxy',
    label: 'Proxy & IP riêng',
    keywords: 'proxy ip socks5 http mmo ads multi account mang fake ip',
    icon: Network,
  },
  {
    id: 'routing',
    label: 'Định tuyến URL',
    keywords: 'routing auto url domain tu dong chuyen ho so rule luat',
    icon: Route,
  },
  {
    id: 'extensions',
    label: 'Tiện ích mở rộng',
    keywords: 'extension chrome crx plugin tien ich mo rong unpacked',
    icon: Puzzle,
  },
  {
    id: 'appearance',
    label: 'Giao diện & Bố cục',
    keywords: 'theme toi sang mau nhan accent tab doc ngang thanh dau trang font wallpaper',
    icon: Palette,
  },
  {
    id: 'startup',
    label: 'Tìm kiếm & Khởi động',
    keywords: 'search engine google duckduckgo bing khoi dong khoi phuc phien tab',
    icon: Search,
  },
  {
    id: 'privacy',
    label: 'Quyền riêng tư & Lá chắn',
    keywords: 'adblock chan quang cao youtube https pin khoa xoa lich su cookie cache mat khau',
    icon: ShieldCheck,
  },
  {
    id: 'performance',
    label: 'Hiệu suất & Pin',
    keywords: 'lite mode sieu nhe tiet kiem pin ram ngu dong tab',
    icon: BatteryCharging,
  },
  {
    id: 'shortcuts',
    label: 'Tải xuống & Phím tắt',
    keywords: 'download tai xuong phim tat shortcut ctrl shift',
    icon: Keyboard,
  },
  {
    id: 'about',
    label: 'Giới thiệu Kairo',
    keywords: 'version phien ban cap nhat update ota chromium electron',
    icon: Info,
  },
];

const SHORTCUTS_LIST: Array<{ keys: string; desc: string }> = [
  { keys: 'Shift + Click', desc: 'Xem trước nhanh liên kết (Little Preview) không rời trang hiện tại' },
  { keys: 'Alt + V', desc: 'Mở Kho Clipboard & Mẫu văn bản nhanh (Snippets Vault)' },
  { keys: 'Alt + B', desc: 'Phím ẩn nhanh (Boss Key) chuyển sang màn hình công việc trung tính' },
  { keys: 'Ctrl + ,', desc: 'Mở nhanh trang Cài đặt trình duyệt (kairo://settings)' },
  { keys: 'Ctrl + K', desc: 'Mở Bảng Lệnh nhanh (tìm tab, mở web, chuyển nhanh)' },
  { keys: 'Ctrl + T / Alt + T', desc: 'Mở tab mới' },
  { keys: 'Ctrl + W', desc: 'Đóng tab hiện tại (trên bản Desktop)' },
  { keys: 'Ctrl + Shift + T', desc: 'Khôi phục ngay tab vừa lỡ tay đóng' },
  { keys: 'Ctrl + L', desc: 'Chọn nhanh thanh địa chỉ để gõ web / tìm kiếm' },
  { keys: 'Ctrl + F', desc: 'Tìm từ khóa trên trang web hiện tại' },
  { keys: 'Ctrl + Shift + S', desc: 'Chụp ảnh màn hình & Chú thích nhanh' },
  { keys: 'Alt + Shift + N', desc: 'Mở tab Ẩn danh riêng tư' },
  { keys: 'Alt + L', desc: 'Khóa nhanh trình duyệt bằng mã PIN' },
];

const WALLPAPER_OPTIONS: Array<{ id: WallpaperId; label: string }> = [
  { id: 'minimal', label: 'Tối giản' },
  { id: 'alpine', label: 'Núi tuyết' },
  { id: 'zen', label: 'Thiền tĩnh' },
  { id: 'nordic', label: 'Bắc Âu' },
  { id: 'custom', label: 'Ảnh tự tải' },
];

export const BrowserSettingsView: React.FC<BrowserSettingsViewProps> = ({
  settings,
  user,
  syncStatus,
  devices,
  profiles,
  activeProfile,
  totalAdsBlocked,
  hasPin,
  miniAppRailVisible,
  searchEngine,
  startupBehavior,
  startupUrls = [],
  onUpdateSettings,
  onSetMiniAppRailVisible,
  onSetSearchEngine,
  onSetStartupBehavior,
  onSetStartupUrls,
  onUseCurrentTabsAsStartup,
  onImportBookmarks,
  onResetSettings,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  initialSection,
  routingRules,
  onUpdateProfileProxy,
  onAddRoutingRule,
  onToggleRoutingRule,
  onDeleteRoutingRule,
  onSignInGoogle,
  onSwitchGoogleAccount,
  onSignOut,
  onClearHistory,
  onTriggerLock,
  onOpenPasswords,
  onOpenDownloads,
}) => {
  const accent = ACCENT_THEMES[settings.accentColor];
  const desktop = getDesktopBridge();

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(
    initialSection || 'profiles'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileColor, setNewProfileColor] = useState<AccentColor>('emerald');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [clearHistoryChecked, setClearHistoryChecked] = useState(true);
  const [clearCacheChecked, setClearCacheChecked] = useState(true);
  const [customWallpaper, setCustomWallpaper] = useState<string | null>(() =>
    loadCustomWallpaper()
  );
  const [uploadingWallpaper, setUploadingWallpaper] = useState(false);
  const [newStartupUrl, setNewStartupUrl] = useState('');
  const [launchAtLogin, setLaunchAtLogin] = useState(false);

  useEffect(() => {
    if (desktop?.getLaunchAtLogin) {
      desktop
        .getLaunchAtLogin()
        .then((res) => {
          if (res.ok) setLaunchAtLogin(Boolean(res.openAtLogin));
        })
        .catch(() => {});
    }
  }, [desktop]);

  const handleToggleLaunchAtLogin = async () => {
    const next = !launchAtLogin;
    if (desktop?.setLaunchAtLogin) {
      const res = await desktop.setLaunchAtLogin(next);
      if (res.ok) {
        setLaunchAtLogin(res.openAtLogin);
        setStatusNotice(
          res.openAtLogin
            ? 'Đã bật tự động khởi chạy Kairo khi mở máy tính!'
            : 'Đã tắt tự động khởi chạy khi mở máy.'
        );
      }
    } else {
      setLaunchAtLogin(next);
      setStatusNotice('Tùy chọn khởi chạy cùng hệ điều hành hoạt động trực tiếp trên bản Kairo Desktop.');
    }
  };

  const handleImportBookmarksFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportBookmarks) return;
    try {
      const text = await file.text();
      const imported: Array<{ title: string; url: string }> = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item === 'object' && 'url' in item) {
              const u = String((item as { url?: string }).url || '').trim();
              const t = String((item as { title?: string }).title || u).trim();
              if (/^https?:\/\//i.test(u)) imported.push({ title: t.slice(0, 80), url: u });
            }
          }
        }
      } else {
        // Parse standard Chrome / Edge / Firefox exported Netscape HTML bookmarks safely via DOMParser
        const doc = new DOMParser().parseFromString(text, 'text/html');
        const anchors = Array.from(doc.querySelectorAll('a[href]'));
        for (const a of anchors) {
          const href = (a.getAttribute('href') || '').trim();
          const label = (a.textContent || href).trim();
          if (/^https?:\/\//i.test(href)) {
            imported.push({ title: label.slice(0, 80), url: href });
          }
        }
      }
      if (imported.length === 0) {
        setStatusNotice('Không tìm thấy dấu trang hợp lệ trong tệp đã chọn.');
        return;
      }
      const added = await onImportBookmarks(imported.slice(0, 120));
      setStatusNotice(`Đã nhập thành công ${added} dấu trang từ tệp Chrome/trình duyệt!`);
    } catch {
      setStatusNotice('Không thể đọc tệp dấu trang. Vui lòng chọn tệp HTML xuất từ Chrome/Edge.');
    }
  };

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingWallpaper(true);
    try {
      const dataUrl = await compressWallpaperFile(file);
      const saved = saveCustomWallpaper(dataUrl);
      if (saved) {
        setCustomWallpaper(dataUrl);
        onUpdateSettings({ wallpaper: 'custom' });
        setStatusNotice('Đã cập nhật hình nền tự tải lên cho Trang Tab Mới!');
      } else {
        setStatusNotice('Ảnh quá lớn so với bộ nhớ cục bộ — hãy chọn ảnh nhẹ hơn.');
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Không thể tải ảnh nền.');
    } finally {
      setUploadingWallpaper(false);
    }
  };

  // Per-Profile Proxy Form State
  const [proxyProfileId, setProxyProfileId] = useState<string>(activeProfile.id);
  const selectedProxyProfile = useMemo(
    () => profiles.find((p) => p.id === proxyProfileId) || activeProfile,
    [profiles, proxyProfileId, activeProfile]
  );
  const [proxyEnabled, setProxyEnabled] = useState(Boolean(selectedProxyProfile.proxy?.enabled));
  const [proxyProtocol, setProxyProtocol] = useState<'http' | 'https' | 'socks5'>(
    selectedProxyProfile.proxy?.protocol || 'http'
  );
  const [proxyHost, setProxyHost] = useState(selectedProxyProfile.proxy?.host || '');
  const [proxyPort, setProxyPort] = useState(selectedProxyProfile.proxy?.port || '');
  const [proxyUser, setProxyUser] = useState(selectedProxyProfile.proxy?.username || '');
  const [proxyPass, setProxyPass] = useState(selectedProxyProfile.proxy?.password || '');
  const [proxyBypass, setProxyBypass] = useState(
    selectedProxyProfile.proxy?.bypassList || 'localhost,127.0.0.1,<local>'
  );
  const [checkingIp, setCheckingIp] = useState(false);
  const [ipResult, setIpResult] = useState<string | null>(null);

  // URL Auto-Routing Form State
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleProfileId, setNewRuleProfileId] = useState<string>(
    profiles[1]?.id || profiles[0]?.id || 'profile-work'
  );
  const [newRuleNote, setNewRuleNote] = useState('');

  // Chrome Unpacked Extensions State
  const [extensions, setExtensions] = useState<DesktopExtensionItem[]>([]);
  const [loadingExt, setLoadingExt] = useState(false);

  useEffect(() => {
    if (initialSection) setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const p = profiles.find((item) => item.id === proxyProfileId) || activeProfile;
    setProxyEnabled(Boolean(p.proxy?.enabled));
    setProxyProtocol(p.proxy?.protocol || 'http');
    setProxyHost(p.proxy?.host || '');
    setProxyPort(p.proxy?.port || '');
    setProxyUser(p.proxy?.username || '');
    setProxyPass(p.proxy?.password || '');
    setProxyBypass(p.proxy?.bypassList || 'localhost,127.0.0.1,<local>');
    setIpResult(null);
  }, [proxyProfileId, profiles, activeProfile]);

  useEffect(() => {
    if (activeSection !== 'extensions' || !desktop?.listExtensions) return;
    void desktop.listExtensions().then((res) => {
      if (res?.ok && Array.isArray(res.extensions)) {
        setExtensions(res.extensions);
      }
    });
  }, [activeSection, desktop]);

  const visibleSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter(
      (s) => s.label.toLowerCase().includes(q) || s.keywords.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const effectiveSection = visibleSections.some((s) => s.id === activeSection)
    ? activeSection
    : visibleSections[0]?.id || 'profiles';

  const notify = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 3200);
  };

  const handleClearData = async () => {
    if (clearHistoryChecked) {
      await onClearHistory();
    }
    if (clearCacheChecked && desktop?.clearBrowsingData) {
      await desktop.clearBrowsingData();
    }
    notify('Đã dọn dẹp dữ liệu duyệt web thành công!');
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      if (desktop?.checkForUpdate) {
        const res = await desktop.checkForUpdate();
        if (res.status === 'available' || res.status === 'release-available') {
          notify(`Có phiên bản mới ${res.version || ''} sẵn sàng cập nhật!`);
        } else {
          notify(`Kairo Desktop đang ở bản mới nhất (${res.version || '1.0.0'}).`);
        }
      } else {
        notify('Bạn đang dùng bản Web trực tuyến mới nhất của Kairo Browser.');
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const renderToggle = (checked: boolean, onChange: () => void, label: string, desc: string) => (
    <div className="flex items-center justify-between gap-4 py-3.5 border-b border-slate-200/70 dark:border-slate-800/80 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 dark:text-white">{label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onChange}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
          checked ? accent.bgSolid : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="h-full w-full overflow-hidden flex flex-col bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Chrome-Style Settings Top Search Bar */}
      <div className="h-14 px-6 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className={`w-8 h-8 rounded-xl ${accent.bgSolid} text-white flex items-center justify-center`}>
            <Settings className="w-4 h-4" />
          </div>
          <h1 className="font-display text-base font-semibold tracking-tight whitespace-nowrap">
            Cài đặt Kairo
          </h1>
        </div>

        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm cài đặt (chặn quảng cáo, giao diện, hồ sơ, mật khẩu...)"
            className="w-full h-9 pl-10 pr-4 rounded-full bg-slate-100 dark:bg-slate-800/90 border border-transparent focus:border-sky-500/50 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
          />
        </div>

        <div className="hidden lg:block text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
          {statusNotice ? (
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">{statusNotice}</span>
          ) : (
            <span>Hồ sơ: {activeProfile.name}</span>
          )}
        </div>
      </div>

      {/* Main Split: Left Category Rail + Right Content */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <nav className="w-56 lg:w-64 shrink-0 border-r border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40 p-3 space-y-1 overflow-y-auto">
          {visibleSections.map((sec) => {
            const Icon = sec.icon;
            const isSelected = effectiveSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors text-left ${
                  isSelected
                    ? `${accent.softBg} font-semibold`
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{sec.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex-1 overflow-y-auto p-6 lg:p-8">
          <div className="max-w-3xl mx-auto space-y-6">
            {statusNotice && (
              <div className="lg:hidden px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {statusNotice}
              </div>
            )}

            {/* 1. PROFILES & CLOUD SYNC */}
            {effectiveSection === 'profiles' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">Hồ sơ trình duyệt & Đồng bộ</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Mỗi hồ sơ Kairo tách riêng hoàn toàn cookie & phiên đăng nhập web (Facebook, Gmail, NexoERP, Shopee).
                  </p>
                </div>

                {/* Google Cloud Account Card */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {user?.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || 'User'}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                          <Cloud className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {user ? user.displayName || user.email : 'Chưa đăng nhập đồng bộ Google'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {user
                            ? `${user.email} · ${syncStatus === 'syncing' ? 'Đang đồng bộ' : 'Đang đồng bộ đa thiết bị'}`
                            : 'Đăng nhập để đồng bộ Dấu trang, Lịch sử, Mật khẩu mã hóa & Giao diện'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {user ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void onSwitchGoogleAccount()}
                            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                          >
                            Đổi tài khoản
                          </button>
                          <button
                            type="button"
                            onClick={() => void onSignOut()}
                            className="px-3.5 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            Đăng xuất
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onSignInGoogle()}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold text-white ${accent.bgSolid} ${accent.bgSolidHover} transition-colors`}
                        >
                          Đăng nhập & Chọn tài khoản Google
                        </button>
                      )}
                    </div>
                  </div>

                  {devices.length > 0 && (
                    <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                        Thiết bị đang đồng bộ ({devices.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {devices.slice(0, 5).map((dev) => (
                          <div
                            key={dev.id}
                            className="text-xs text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80"
                          >
                            {dev.deviceName} · {dev.openTabCount} tab
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* Profiles Directory + Quick Add */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                  <h3 className="font-display text-sm font-semibold">Danh sách hồ sơ ({profiles.length})</h3>
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {profiles.map((prof) => {
                      const isCurrent = prof.id === activeProfile.id;
                      const isBuiltIn =
                        prof.id === 'profile-personal' ||
                        prof.id === 'profile-work' ||
                        prof.id === 'profile-research';
                      return (
                        <div key={prof.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-full ${getProfileColorClass(
                                prof.color
                              )} text-white font-display font-bold text-xs flex items-center justify-center shrink-0`}
                            >
                              {prof.avatarText || getInitials(prof.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                                {prof.name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {prof.linkedEmail || prof.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {isCurrent ? (
                              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                Đang sử dụng
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectProfile(prof.id);
                                  notify(`Đã chuyển sang hồ sơ ${prof.name}`);
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                              >
                                Chuyển sang
                              </button>
                            )}
                            {!isBuiltIn && (
                              <button
                                type="button"
                                onClick={() => onDeleteProfile(prof.id)}
                                title="Xóa hồ sơ"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = newProfileName.trim();
                      if (!clean) return;
                      onCreateProfile({
                        name: clean,
                        subtitle: 'Hồ sơ độc lập (tách riêng cookie)',
                        color: newProfileColor,
                      });
                      setNewProfileName('');
                      notify(`Đã tạo hồ sơ mới: ${clean}`);
                    }}
                    className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center gap-2.5"
                  >
                    <input
                      type="text"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="Tên hồ sơ mới (VD: Cửa hàng 2, Chạy Ads...)"
                      className="flex-1 min-w-[200px] h-9 px-3 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                    />
                    <div className="flex items-center gap-1.5">
                      {PROFILE_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setNewProfileColor(c.id)}
                          title={c.label}
                          className={`w-5 h-5 rounded-full ${c.bg} flex items-center justify-center ${
                            newProfileColor === c.id ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : 'opacity-70'
                          }`}
                        >
                          {newProfileColor === c.id && <Check className="w-3 h-3 text-white" />}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={!newProfileName.trim()}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white ${accent.bgSolid} ${accent.bgSolidHover} disabled:opacity-50`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Tạo hồ sơ
                    </button>
                  </form>
                </section>
              </div>
            )}

            {/* 2. APPEARANCE & LAYOUT */}
            {effectiveSection === 'appearance' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">Giao diện & Bố cục</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tùy chỉnh phong cách trình duyệt tối giản, màu chủ đạo và cách hiển thị thanh công cụ.
                  </p>
                </div>

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Chế độ màu sắc</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Chọn nền sáng, nền tối hoặc tự động theo Windows / macOS.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                      {(
                        [
                          { id: 'light', label: 'Sáng' },
                          { id: 'dark', label: 'Tối' },
                          { id: 'system', label: 'Hệ thống' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onUpdateSettings({ theme: t.id })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            settings.theme === t.id
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Màu nhấn chủ đạo</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Áp dụng cho viền thanh địa chỉ, nút hành động và trạng thái đang chọn.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {PROFILE_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onUpdateSettings({ accentColor: c.id })}
                          title={c.label}
                          className={`w-6 h-6 rounded-full ${c.bg} flex items-center justify-center transition-transform ${
                            settings.accentColor === c.id
                              ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                        >
                          {settings.accentColor === c.id && <Check className="w-3.5 h-3.5 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Bố cục thanh Tab</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Tab ngang chuẩn Chrome hoặc Tab dọc kiểu Arc/Edge tối ưu màn hình rộng.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                      {(
                        [
                          { id: 'horizontal', label: 'Tab ngang' },
                          { id: 'vertical', label: 'Tab dọc' },
                        ] as const
                      ).map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => onUpdateSettings({ tabLayout: l.id })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            settings.tabLayout === l.id
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">Hình nền trang Tab mới</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Chọn nền có sẵn hoặc tải lên hình ảnh yêu thích từ máy tính của bạn.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                        {WALLPAPER_OPTIONS.map((wp) => (
                          <button
                            key={wp.id}
                            type="button"
                            onClick={() => onUpdateSettings({ wallpaper: wp.id })}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              settings.wallpaper === wp.id
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {wp.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                      <div className="flex items-center gap-3 min-w-0">
                        {customWallpaper ? (
                          <img
                            src={customWallpaper}
                            alt="Ảnh nền tự tải lên"
                            className="w-16 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-10 rounded-lg bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center text-[10px] text-slate-500 shrink-0">
                            Chưa có
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                            Ảnh nền tự tải lên (JPG, PNG, WebP, GIF)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Tự động tối ưu độ nét HD để mở tab mới mượt mà không giật lag.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingWallpaper ? 'Đang xử lý...' : customWallpaper ? 'Đổi ảnh nền' : 'Tải ảnh lên'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                            onChange={(e) => void handleUploadWallpaper(e)}
                            className="hidden"
                          />
                        </label>
                        {customWallpaper && (
                          <button
                            type="button"
                            onClick={() => {
                              saveCustomWallpaper(null);
                              setCustomWallpaper(null);
                              if (settings.wallpaper === 'custom') {
                                onUpdateSettings({ wallpaper: 'alpine' });
                              }
                            }}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                            title="Xóa ảnh nền tự tải lên"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    {renderToggle(
                      settings.showBookmarkBar,
                      () => onUpdateSettings({ showBookmarkBar: !settings.showBookmarkBar }),
                      'Hiển thị thanh Dấu trang',
                      'Hiện nhanh các trang web tham khảo (Roar Coffee, VinaOffice, NexoERP...) dưới thanh địa chỉ.'
                    )}
                    {renderToggle(
                      miniAppRailVisible,
                      () => onSetMiniAppRailVisible(!miniAppRailVisible),
                      'Hiển thị thanh Mini-App cạnh phải',
                      'Mở nhanh Zalo Web, Messenger, ChatGPT, Dịch nhanh và Ghi chú ngay cạnh trang web.'
                    )}
                    {renderToggle(
                      settings.density === 'compact',
                      () =>
                        onUpdateSettings({
                          density: settings.density === 'compact' ? 'comfortable' : 'compact',
                        }),
                      'Thanh công cụ siêu gọn (Compact)',
                      'Thu hẹp chiều cao thanh địa chỉ để nhường tối đa không gian đọc và làm việc.'
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* 3. SEARCH ENGINE & ON STARTUP */}
            {effectiveSection === 'startup' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">Tìm kiếm & Khi khởi động</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Chọn công cụ tìm kiếm mặc định từ thanh địa chỉ và hành vi khi mở lại Kairo Browser.
                  </p>
                </div>

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
                  <div className="space-y-2.5">
                    <p className="text-sm font-medium">Công cụ tìm kiếm mặc định</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(
                        [
                          { id: 'google', label: 'Google Search', desc: 'Nhanh, chuẩn xác nhất (khuyên dùng)' },
                          { id: 'duckduckgo', label: 'DuckDuckGo', desc: 'Riêng tư, không theo dõi người dùng' },
                          { id: 'bing', label: 'Microsoft Bing', desc: 'Tìm kiếm & gợi ý trực quan' },
                          { id: 'kairo', label: 'Kairo Ad-Free', desc: 'Lọc sạch 100% liên kết tài trợ' },
                        ] as const
                      ).map((eng) => (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() => {
                            onSetSearchEngine(eng.id);
                            notify(`Đã đặt công cụ tìm kiếm mặc định: ${eng.label}`);
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors ${
                            searchEngine === eng.id
                              ? 'border-sky-500 bg-sky-500/5'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {eng.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {eng.desc}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-3">
                    <p className="text-sm font-medium">Khi khởi động Kairo Browser</p>
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
                      {(
                        [
                          {
                            id: 'newtab',
                            label: 'Mở trang thẻ mới',
                            desc: 'Khởi động siêu nhẹ với trang chủ sạch sẽ.',
                          },
                          {
                            id: 'restore',
                            label: 'Tiếp tục từ nơi bạn đã dừng lại',
                            desc: 'Tự động khôi phục toàn bộ các tab đang mở từ phiên làm việc trước.',
                          },
                          {
                            id: 'specific',
                            label: 'Mở một trang hoặc một tập hợp các trang cụ thể',
                            desc: 'Tự động mở sẵn bộ trang web quen thuộc mỗi khi bật trình duyệt.',
                          },
                        ] as const
                      ).map((opt) => {
                        const active = startupBehavior === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onSetStartupBehavior(opt.id)}
                            className={`w-full px-4 py-3 text-left flex items-center gap-3 transition-colors ${
                              active
                                ? 'bg-sky-500/5'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                active
                                  ? 'border-sky-600'
                                  : 'border-slate-400 dark:border-slate-600'
                              }`}
                            >
                              {active && <span className="w-2 h-2 rounded-full bg-sky-600" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {opt.label}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {opt.desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {startupBehavior === 'specific' && onSetStartupUrls && (
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            Danh sách trang mở khi khởi động ({startupUrls.length})
                          </span>
                          {onUseCurrentTabsAsStartup && (
                            <button
                              type="button"
                              onClick={() => {
                                onUseCurrentTabsAsStartup();
                                notify('Đã lưu các tab đang mở làm trang khởi động!');
                              }}
                              className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
                            >
                              Sử dụng các trang hiện tại
                            </button>
                          )}
                        </div>

                        {startupUrls.length > 0 && (
                          <div className="space-y-1">
                            {startupUrls.map((u, idx) => (
                              <div
                                key={`${u}-${idx}`}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs"
                              >
                                <span className="truncate font-mono text-[11px] text-slate-700 dark:text-slate-300">
                                  {u}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetStartupUrls(startupUrls.filter((_, i) => i !== idx))
                                  }
                                  className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const raw = newStartupUrl.trim();
                            if (!raw) return;
                            const formatted = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                            if (!startupUrls.includes(formatted)) {
                              onSetStartupUrls([...startupUrls, formatted]);
                            }
                            setNewStartupUrl('');
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={newStartupUrl}
                            onChange={(e) => setNewStartupUrl(e.target.value)}
                            placeholder="Thêm trang mới (vd: nexoerp.asia, gmail.com)..."
                            className="flex-1 h-9 px-3 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                          />
                          <button
                            type="submit"
                            className="h-9 px-3.5 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white shrink-0"
                          >
                            Thêm trang
                          </button>
                        </form>
                      </div>
                    )}

                    {/* Launch Kairo at Windows/macOS startup toggle (just like Chrome!) */}
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      {renderToggle(
                        launchAtLogin,
                        () => void handleToggleLaunchAtLogin(),
                        'Khởi chạy Kairo khi Windows / macOS khởi động',
                        'Tự động mở sẵn Kairo để bạn bắt đầu duyệt web và làm việc ngay lập tức.'
                      )}
                    </div>
                  </div>
                </section>

                {/* Chrome-style Quick Import Bookmarks & Reset Settings Card */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Nhập dấu trang từ Chrome / Edge / Firefox</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Chọn tệp dấu trang `.html` xuất từ trình duyệt cũ để mang toàn bộ lối tắt sang Kairo trong 1 giây.
                      </p>
                    </div>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90">
                      <Upload className="w-3.5 h-3.5" />
                      Nhập tệp dấu trang
                      <input
                        type="file"
                        accept=".html,.htm,.json"
                        onChange={(e) => void handleImportBookmarksFile(e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {onResetSettings && (
                    <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">Đặt lại chế độ cài đặt về mặc định</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Khôi phục giao diện, công cụ tìm kiếm và các tùy chọn về mặc định (không xóa dấu trang hay mật khẩu).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onResetSettings();
                          notify('Đã khôi phục cài đặt trình duyệt về mặc định!');
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Đặt lại cài đặt
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* 4. PRIVACY, ADSHIELD & CLEAR DATA */}
            {effectiveSection === 'privacy' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">Quyền riêng tư & Lá chắn quảng cáo</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    Kairo đã chặn tổng cộng {totalAdsBlocked.toLocaleString('vi-VN')} quảng cáo & trình theo dõi.
                  </p>
                </div>

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">Mức độ Lá chắn AdShield + YouTube Zero-Ad</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Tự động xóa khoảng trống quảng cáo báo Việt & tua qua quảng cáo video YouTube.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                      {(
                        [
                          { id: 'off', label: 'Tắt' },
                          { id: 'standard', label: 'Tiêu chuẩn' },
                          { id: 'strict', label: 'Nghiêm ngặt' },
                        ] as Array<{ id: AdBlockLevel; label: string }>
                      ).map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => onUpdateSettings({ adBlockLevel: lvl.id })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            settings.adBlockLevel === lvl.id
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    {renderToggle(
                      settings.httpsOnly,
                      () => onUpdateSettings({ httpsOnly: !settings.httpsOnly }),
                      'Bắt buộc kết nối bảo mật HTTPS',
                      'Tự động nâng cấp mọi trang web lên kết nối mã hóa HTTPS an toàn.'
                    )}
                    {renderToggle(
                      settings.antiFingerprint,
                      () => onUpdateSettings({ antiFingerprint: !settings.antiFingerprint }),
                      'Chống thu thập dấu vân tay trình duyệt',
                      'Ngăn các mạng quảng cáo nhận diện thiết bị qua thông số hệ thống.'
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onTriggerLock}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-500" />
                      {hasPin ? 'Khóa ngay bằng mã PIN (Alt+L)' : 'Thiết lập mã PIN bảo vệ trình duyệt'}
                    </button>
                    <button
                      type="button"
                      onClick={onOpenPasswords}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      Mở Trình quản lý Mật khẩu mã hóa
                    </button>
                  </div>
                </section>

                {/* Clear Browsing Data */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <h3 className="font-display text-sm font-semibold">Xóa dữ liệu duyệt web</h3>
                  <div className="flex flex-wrap items-center gap-5 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clearHistoryChecked}
                        onChange={(e) => setClearHistoryChecked(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Lịch sử duyệt web
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clearCacheChecked}
                        onChange={(e) => setClearCacheChecked(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Cookie & Bộ nhớ đệm (Cache)
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={!clearHistoryChecked && !clearCacheChecked}
                    onClick={() => void handleClearData()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa dữ liệu đã chọn
                  </button>
                </section>
              </div>
            )}

            {/* 5. PERFORMANCE & BATTERY */}
            {effectiveSection === 'performance' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">Hiệu suất & Tiết kiệm RAM / Pin</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tối ưu tốc độ tải trang và tự động đưa các tab không dùng vào trạng thái ngủ đông.
                  </p>
                </div>

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                  {renderToggle(
                    Boolean(settings.liteMode),
                    () => onUpdateSettings({ liteMode: !settings.liteMode }),
                    'Chế độ Siêu Nhẹ (Lite Mode)',
                    'Giảm tài nguyên nặng khi mở trang ở chế độ Web sạch, phù hợp mạng yếu.'
                  )}
                  {renderToggle(
                    settings.batterySaver,
                    () => onUpdateSettings({ batterySaver: !settings.batterySaver }),
                    'Tiết kiệm Pin thông minh',
                    'Tắt hiệu ứng chuyển động thừa và rút ngắn thời gian ngủ đông tab nền.'
                  )}

                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-emerald-500" />
                        Tự động ngủ đông tab nền sau
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                        {settings.sleepAfterMinutes} phút
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={60}
                      step={5}
                      value={settings.sleepAfterMinutes}
                      onChange={(e) =>
                        onUpdateSettings({ sleepAfterMinutes: Number(e.target.value) })
                      }
                      className="w-full accent-sky-600"
                    />
                  </div>
                </section>
              </div>
            )}

            {/* 6. DOWNLOADS & KEYBOARD SHORTCUTS */}
            {effectiveSection === 'shortcuts' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold">Tải xuống & Phím tắt</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Làm chủ tốc độ thao tác với bộ phím tắt quen thuộc chuẩn Chrome & Kairo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenDownloads}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    Mở Tệp tải xuống
                  </button>
                </div>

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-200/70 dark:divide-slate-800">
                  {SHORTCUTS_LIST.map((sc) => (
                    <div
                      key={sc.keys}
                      className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <span className="text-slate-700 dark:text-slate-300">{sc.desc}</span>
                      <kbd className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
                        {sc.keys}
                      </kbd>
                    </div>
                  ))}
                </section>
              </div>
            )}

            {/* 7. ABOUT & UPDATES */}
            {effectiveSection === 'about' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">Giới thiệu Kairo Browser</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Trình duyệt web siêu tốc, chặn sạch quảng cáo và tự động cập nhật giao diện trực tuyến.
                  </p>
                </div>

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold">
                        Kairo Browser {desktop ? 'Desktop Edition' : 'Web Edition'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {desktop
                          ? `Chromium ${desktop.chromeVersion || 'Latest'} · Electron ${desktop.electronVersion || ''}`
                          : 'Bản Web trực tuyến (tự động đồng bộ mới nhất)'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={checkingUpdate}
                        onClick={() => void handleCheckUpdate()}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white ${accent.bgSolid} ${accent.bgSolidHover} disabled:opacity-60`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {checkingUpdate ? 'Đang kiểm tra...' : 'Kiểm tra bản cập nhật'}
                      </button>
                      {desktop?.reloadLiveUI && (
                        <button
                          type="button"
                          onClick={() => void desktop.reloadLiveUI?.()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Làm mới giao diện Live
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* 8. PER-PROFILE PROXY / IP MANAGER */}
            {effectiveSection === 'proxy' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">
                    Proxy & IP riêng cho từng Hồ sơ
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Gắn IP Proxy độc lập (HTTP, HTTPS, SOCKS5) cho từng hồ sơ — cực tiện khi chạy Ads, quản lý nhiều gian hàng hoặc tài khoản riêng biệt.
                  </p>
                </div>

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
                  {/* Profile Selector Chips */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Chọn hồ sơ cần cấu hình Proxy
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {profiles.map((prof) => (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => setProxyProfileId(prof.id)}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                            selectedProxyProfile.id === prof.id
                              ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full ${getProfileColorClass(
                              prof.color
                            )} text-white text-[9px] font-bold flex items-center justify-center`}
                          >
                            {prof.avatarText || getInitials(prof.name)}
                          </span>
                          <span>{prof.name}</span>
                          {prof.proxy?.enabled && prof.proxy.host && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono">
                              Proxy ON
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Enable Toggle */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    {renderToggle(
                      proxyEnabled,
                      () => setProxyEnabled((v) => !v),
                      `Bật Proxy riêng cho hồ sơ “${selectedProxyProfile.name}”`,
                      `Kho phiên độc lập: ${selectedProxyProfile.partition}`
                    )}
                  </div>

                  {/* Proxy Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] font-medium text-slate-500">Giao thức</label>
                      <select
                        value={proxyProtocol}
                        onChange={(e) =>
                          setProxyProtocol(e.target.value as 'http' | 'https' | 'socks5')
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        <option value="http">HTTP Proxy</option>
                        <option value="https">HTTPS Proxy</option>
                        <option value="socks5">SOCKS5 Proxy</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-[11px] font-medium text-slate-500">
                        Địa chỉ máy chủ (Host / IP)
                      </label>
                      <input
                        type="text"
                        value={proxyHost}
                        onChange={(e) => setProxyHost(e.target.value)}
                        placeholder="VD: 103.142.24.18 hoặc proxy.domain.com"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-1 space-y-1">
                      <label className="text-[11px] font-medium text-slate-500">Cổng (Port)</label>
                      <input
                        type="text"
                        value={proxyPort}
                        onChange={(e) => setProxyPort(e.target.value)}
                        placeholder="8080"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                      />
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-[11px] font-medium text-slate-500">
                        Tài khoản Proxy (nếu có)
                      </label>
                      <input
                        type="text"
                        value={proxyUser}
                        onChange={(e) => setProxyUser(e.target.value)}
                        placeholder="Để trống nếu Proxy không cần xác thực"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-[11px] font-medium text-slate-500">
                        Mật khẩu Proxy (nếu có)
                      </label>
                      <input
                        type="password"
                        value={proxyPass}
                        onChange={(e) => setProxyPass(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      />
                    </div>

                    <div className="sm:col-span-6 space-y-1">
                      <label className="text-[11px] font-medium text-slate-500">
                        Bỏ qua Proxy với các địa chỉ sau (Bypass List)
                      </label>
                      <input
                        type="text"
                        value={proxyBypass}
                        onChange={(e) => setProxyBypass(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateProfileProxy(selectedProxyProfile.id, {
                            enabled: proxyEnabled,
                            protocol: proxyProtocol,
                            host: proxyHost.trim(),
                            port: proxyPort.trim(),
                            username: proxyUser.trim() || undefined,
                            password: proxyPass || undefined,
                            bypassList: proxyBypass.trim() || 'localhost,127.0.0.1,<local>',
                          });
                          notify(
                            proxyEnabled && proxyHost.trim()
                              ? `Đã áp dụng Proxy ${proxyProtocol.toUpperCase()}://${proxyHost.trim()}:${proxyPort.trim()} cho hồ sơ ${selectedProxyProfile.name}!`
                              : `Đã đặt hồ sơ ${selectedProxyProfile.name} về kết nối trực tiếp (không Proxy).`
                          );
                        }}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white ${accent.bgSolid} ${accent.bgSolidHover}`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Lưu & Áp dụng Proxy
                      </button>

                      <button
                        type="button"
                        disabled={checkingIp}
                        onClick={async () => {
                          setCheckingIp(true);
                          setIpResult(null);
                          try {
                            if (desktop?.checkProfileIp) {
                              const res = await desktop.checkProfileIp(
                                selectedProxyProfile.partition
                              );
                              if (res.ok) {
                                setIpResult(`IP đầu ra: ${res.ip} (${res.latencyMs}ms)`);
                              } else {
                                setIpResult(res.error || 'Không thể kiểm tra IP.');
                              }
                            } else {
                              setIpResult(
                                'Tính năng định tuyến Proxy thật hoạt động trực tiếp trên Kairo Desktop (.exe / .dmg).'
                              );
                            }
                          } finally {
                            setCheckingIp(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <Globe className="w-3.5 h-3.5 text-sky-500" />
                        {checkingIp ? 'Đang kiểm tra...' : 'Kiểm tra IP hồ sơ'}
                      </button>
                    </div>

                    {ipResult && (
                      <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                        {ipResult}
                      </span>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* 9. URL AUTO-ROUTING RULES */}
            {effectiveSection === 'routing' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold">
                    Quy tắc tự động định tuyến URL theo Hồ sơ
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Khi bạn mở tên miền trùng khớp, Kairo sẽ tự động chuyển sang đúng hồ sơ & kho cookie tương ứng — không bao giờ đăng nhập nhầm tài khoản.
                  </p>
                </div>

                {/* Add Rule Form */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Thêm quy tắc định tuyến mới
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      value={newRulePattern}
                      onChange={(e) => setNewRulePattern(e.target.value)}
                      placeholder="Tên miền (VD: adsmanager.facebook.com, shopee.vn)"
                      className="sm:col-span-5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                    />
                    <select
                      value={newRuleProfileId}
                      onChange={(e) => setNewRuleProfileId(e.target.value)}
                      className="sm:col-span-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          → {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newRuleNote}
                      onChange={(e) => setNewRuleNote(e.target.value)}
                      placeholder="Ghi chú ngắn (tùy chọn)"
                      className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newRulePattern.trim()) return;
                        onAddRoutingRule({
                          pattern: newRulePattern.trim(),
                          profileId: newRuleProfileId,
                          note: newRuleNote.trim() || undefined,
                        });
                        setNewRulePattern('');
                        setNewRuleNote('');
                        notify('Đã thêm quy tắc tự động định tuyến URL!');
                      }}
                      className={`sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-white ${accent.bgSolid} ${accent.bgSolidHover}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm
                    </button>
                  </div>
                </section>

                {/* Active Rules List */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-200/70 dark:divide-slate-800">
                  {routingRules.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Chưa có quy tắc nào. Hãy thêm tên miền ở trên để tự động chuyển hồ sơ.
                    </div>
                  ) : (
                    routingRules.map((rule) => {
                      const targetProf = profiles.find((p) => p.id === rule.profileId);
                      return (
                        <div
                          key={rule.id}
                          className="px-5 py-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                {rule.pattern}
                              </span>
                              <span className="text-[11px] text-slate-400">→</span>
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium">
                                <span
                                  className={`w-2 h-2 rounded-full ${getProfileColorClass(
                                    targetProf?.color || 'blue'
                                  )}`}
                                />
                                {targetProf?.name || 'Hồ sơ'}
                              </span>
                            </div>
                            {rule.note && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {rule.note}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={rule.enabled}
                              onClick={() => onToggleRoutingRule(rule.id)}
                              className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                                rule.enabled ? accent.bgSolid : 'bg-slate-300 dark:bg-slate-700'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                                  rule.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRoutingRule(rule.id)}
                              title="Xóa quy tắc"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </section>
              </div>
            )}

            {/* 10. CHROME UNPACKED EXTENSIONS MANAGER */}
            {effectiveSection === 'extensions' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold">
                      Tiện ích mở rộng (Chrome Extensions)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Nạp thêm tiện ích Chrome (thư mục giải nén có <code className="font-mono">manifest.json</code>) song song với bộ công cụ siêu nhẹ tích hợp sẵn.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingExt}
                    onClick={async () => {
                      if (!desktop?.loadExtension) {
                        notify(
                          'Tính năng nạp Tiện ích Chrome (.crx / unpacked) hoạt động trên Kairo Desktop (.exe / .dmg).'
                        );
                        return;
                      }
                      setLoadingExt(true);
                      try {
                        const res = await desktop.loadExtension();
                        if (res.ok && res.extension) {
                          setExtensions((prev) => [
                            res.extension!,
                            ...prev.filter((e) => e.id !== res.extension!.id),
                          ]);
                          notify(`Đã cài đặt tiện ích “${res.extension.name}” thành công!`);
                        } else if (!res.canceled) {
                          notify(res.error || 'Không thể nạp tiện ích này.');
                        }
                      } finally {
                        setLoadingExt(false);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white ${accent.bgSolid} ${accent.bgSolidHover} disabled:opacity-60`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    {loadingExt ? 'Đang nạp...' : '+ Tải tiện ích Chrome (Unpacked)'}
                  </button>
                </div>

                {/* Built-in Kairo Native Modules */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Tiện ích nhân gốc tích hợp sẵn (Không tốn RAM)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      {
                        name: 'AdShield Zero-Gap + YouTube Auto-Skipper',
                        desc: 'Chặn quảng cáo cấp mạng + xóa khoảng trống + tự qua quảng cáo YouTube.',
                      },
                      {
                        name: 'Kairo Media Downloader (Video / MP3)',
                        desc: 'Tự động bắt luồng MP4, MP3, M3U8 và xem nổi PiP như Cốc Cốc.',
                      },
                      {
                        name: 'Little Preview (Shift + Click)',
                        desc: 'Xem trước nhanh liên kết ngay trên trang mà không mở rác tab.',
                      },
                      {
                        name: 'Kho Clipboard & Mẫu văn bản nhanh',
                        desc: 'Gõ Alt+V để dán ngay mẫu tin nhắn, MST, STK ngân hàng vào mọi web.',
                      },
                    ].map((mod) => (
                      <div
                        key={mod.name}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {mod.name}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                            Đang bật
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {mod.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Loaded Chrome Extensions List */}
                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Tiện ích Chrome đã nạp thêm ({extensions.length})
                    </p>
                  </div>

                  {extensions.length > 0 ? (
                    <div className="space-y-2">
                      {extensions.map((ext) => (
                        <div
                          key={ext.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Puzzle className="w-4 h-4 text-violet-500 shrink-0" />
                              <span className="text-xs font-semibold truncate">{ext.name}</span>
                              <span className="text-[10px] font-mono text-slate-400">
                                v{ext.version}
                              </span>
                            </div>
                            {ext.description && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {ext.description}
                              </p>
                            )}
                            <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                              {ext.path}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!desktop?.removeExtension) return;
                              await desktop.removeExtension(ext.id, ext.path);
                              setExtensions((prev) => prev.filter((e) => e.id !== ext.id));
                              notify(`Đã gỡ tiện ích “${ext.name}”.`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-500/10 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Gỡ
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-1.5">
                      <Puzzle className="w-6 h-6 text-slate-400 mx-auto" />
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Chưa cài thêm tiện ích Chrome ngoài
                      </p>
                      <p className="text-[11px] text-slate-500 max-w-md mx-auto leading-relaxed">
                        Trên Kairo Desktop, giải nén bất kỳ tiện ích Chrome (.crx / .zip như Meta Pixel Helper, React DevTools, Google Dịch) thành thư mục chứa <code className="font-mono">manifest.json</code> rồi bấm nút <strong>+ Tải tiện ích Chrome</strong> ở góc trên.
                      </p>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
