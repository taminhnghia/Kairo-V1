import React, { useEffect, useState } from 'react';
import {
  AppWindow,
  BatteryCharging,
  Bookmark,
  Camera,
  ChevronRight,
  Clapperboard,
  ClipboardList,
  Clock,
  Code2,
  Contrast,
  Download,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  Maximize2,
  Minus,
  Palette,
  PanelLeft,
  PanelRight,
  Plus,
  Printer,
  Puzzle,
  Search,
  Settings,
  Sparkles,
  Tag,
  Trash2,
  Zap,
} from 'lucide-react';
import type { SidePanelMode } from '../types/browser';

interface BrowserMenuPopoverProps {
  open: boolean;
  zoomPercent: number;
  darkWeb: boolean;
  liteMode: boolean;
  verticalTabs?: boolean;
  miniAppRailVisible: boolean;
  hasUnreadReadLater: boolean;
  hasPin: boolean;
  detectedMediaCount?: number;
  dropShelfCount?: number;
  activeProfileName?: string;
  activeProfileSignedIn?: boolean;
  activeProfilePhotoUrl?: string | null;
  activeProfileInitials?: string;
  onClose: () => void;
  onZoomChange: (next: number) => void;
  onToggleDarkWeb: () => void;
  onToggleFind: () => void;
  onToggleFocusMode: () => void;
  onToggleLiteMode: () => void;
  onToggleVerticalTabs?: () => void;
  onToggleMiniAppRail: () => void;
  onOpenPanel: (panel: SidePanelMode) => void;
  onOpenDownloads: () => void;
  onOpenSettings: (section?: string) => void;
  onOpenNewTab: (incognito: boolean) => void;
  onOpenWindowLabel: () => void;
  onOpenNewWindow?: () => void;
  onOpenMediaDownloader: () => void;
  onOpenSnippetsVault: () => void;
  onOpenDropShelf?: () => void;
  onOpenPageTools?: () => void;
  onOpenProfileHub?: () => void;
  onOpenCommandPalette?: () => void;
  onCaptureScreenshot?: () => void;
  onPrintPage?: () => void;
  onOpenDevTools?: () => void;
  onTriggerBossKey?: () => void;
  windowLabel?: string;
  onTriggerLock: () => void;
}

export const BrowserMenuPopover: React.FC<BrowserMenuPopoverProps> = ({
  open,
  zoomPercent,
  darkWeb,
  liteMode,
  verticalTabs = false,
  miniAppRailVisible,
  hasUnreadReadLater,
  hasPin,
  detectedMediaCount = 0,
  dropShelfCount = 0,
  activeProfileName = 'Cá nhân',
  activeProfileSignedIn = false,
  activeProfilePhotoUrl,
  activeProfileInitials = 'K',
  onClose,
  onZoomChange,
  onToggleDarkWeb,
  onToggleFind,
  onToggleFocusMode,
  onToggleLiteMode,
  onToggleVerticalTabs,
  onToggleMiniAppRail,
  onOpenPanel,
  onOpenDownloads,
  onOpenSettings,
  onOpenNewTab,
  onOpenWindowLabel,
  onOpenNewWindow,
  onOpenMediaDownloader,
  onOpenSnippetsVault,
  onOpenDropShelf,
  onOpenPageTools,
  onOpenProfileHub,
  onOpenCommandPalette,
  onCaptureScreenshot,
  onPrintPage,
  onOpenDevTools,
  onTriggerBossKey,
  windowLabel,
  onTriggerLock,
}) => {
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);

  useEffect(() => {
    if (!open) setMoreToolsOpen(false);
  }, [open]);

  if (!open) return null;

  const run = (fn?: () => void) => {
    fn?.();
    onClose();
  };

  const rowBtn =
    'w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 transition-colors';

  const moreToolsContent = (
    <div className="py-1.5 divide-y divide-slate-200/70 dark:divide-slate-800">
      <div className="py-1">
        {onOpenCommandPalette && (
          <button type="button" onClick={() => run(onOpenCommandPalette)} className={rowBtn}>
            <span className="inline-flex items-center gap-2.5">
              <Search className="w-3.5 h-3.5 text-slate-500" />
              Tìm thẻ & Bảng lệnh
            </span>
            <span className="text-[10px] font-mono text-slate-400">Ctrl+K</span>
          </button>
        )}
        <button type="button" onClick={() => run(onOpenWindowLabel)} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <Tag className="w-3.5 h-3.5 text-sky-500" />
            Đặt tên cho cửa sổ{windowLabel ? ` (${windowLabel})` : ''}
          </span>
        </button>
        {onToggleVerticalTabs && (
          <button type="button" onClick={() => run(onToggleVerticalTabs)} className={rowBtn}>
            <span className="inline-flex items-center gap-2.5">
              <PanelLeft className="w-3.5 h-3.5 text-indigo-500" />
              {verticalTabs ? 'Chuyển thẻ sang chiều ngang' : 'Hiện các thẻ theo chiều dọc'}
            </span>
          </button>
        )}
        <button type="button" onClick={() => run(() => onOpenPanel('customize'))} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <Palette className="w-3.5 h-3.5 text-sky-500" />
            Tuỳ chỉnh giao diện & Hình nền
          </span>
        </button>
      </div>

      <div className="py-1">
        <button type="button" onClick={() => run(onToggleDarkWeb)} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <Contrast className="w-3.5 h-3.5 text-violet-500" />
            Nền tối cho mọi trang web
          </span>
          <span className="text-[10px] text-slate-400">{darkWeb ? 'Bật' : 'Tắt'}</span>
        </button>
        <button type="button" onClick={() => run(onToggleLiteMode)} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            Chế độ Siêu nhẹ (Lite)
          </span>
          <span className="text-[10px] text-slate-400">{liteMode ? 'Bật' : 'Tắt'}</span>
        </button>
        <button type="button" onClick={() => run(onToggleMiniAppRail)} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <PanelRight className="w-3.5 h-3.5 text-sky-500" />
            Thanh Mini-App cạnh phải
          </span>
          <span className="text-[10px] text-slate-400">{miniAppRailVisible ? 'Hiện' : 'Ẩn'}</span>
        </button>
        <button type="button" onClick={() => run(onToggleFind)} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <Search className="w-3.5 h-3.5 text-slate-500" />
            Tìm từ khóa trên trang
          </span>
          <span className="text-[10px] font-mono text-slate-400">Ctrl+F</span>
        </button>
      </div>

      <div className="py-1">
        <button type="button" onClick={() => run(() => onOpenPanel('performance'))} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-500" />
            Hiệu suất & Quản lý tác vụ
          </span>
          <span className="text-[10px] font-mono text-slate-400">Shift+Esc</span>
        </button>
        {onTriggerBossKey && (
          <button type="button" onClick={() => run(onTriggerBossKey)} className={rowBtn}>
            <span className="inline-flex items-center gap-2.5">
              <EyeOff className="w-3.5 h-3.5 text-amber-500" />
              Phím ẩn nhanh (Boss Key)
            </span>
            <span className="text-[10px] font-mono text-slate-400">Alt+B</span>
          </button>
        )}
        <button type="button" onClick={() => run(onTriggerLock)} className={rowBtn}>
          <span className="inline-flex items-center gap-2.5">
            <Lock className="w-3.5 h-3.5 text-amber-500" />
            {hasPin ? 'Khóa trình duyệt bằng PIN' : 'Thiết lập mã PIN khóa'}
          </span>
          <span className="text-[10px] font-mono text-slate-400">Alt+L</span>
        </button>
        {onOpenDevTools && (
          <button type="button" onClick={() => run(onOpenDevTools)} className={rowBtn}>
            <span className="inline-flex items-center gap-2.5">
              <Code2 className="w-3.5 h-3.5 text-slate-500" />
              Công cụ Nhà phát triển
            </span>
            <span className="text-[10px] font-mono text-slate-400">Ctrl+Shift+I</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50" onClick={onClose}>
      {/* Chrome-style Nested Flyout Submenu ("Công cụ khác") anchored cleanly to the left on md+ screens */}
      {moreToolsOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="hidden md:block fixed bottom-16 right-[358px] w-[268px] rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
        >
          {moreToolsContent}
        </div>
      )}

      {/* Main Chrome 2026 Grouped Card Menu */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed top-20 right-3 w-[340px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-5.5rem)] flex flex-col rounded-2xl bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* 1. TOP 3 QUICK TILES (Chrome 2026 style: Thẻ mới | Cửa sổ mới | Ẩn danh) */}
        <div className="p-2.5 grid grid-cols-3 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => run(() => onOpenNewTab(false))}
            className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-2xs"
          >
            <Plus className="w-4 h-4 text-slate-700 dark:text-slate-200" />
            <span className="text-[11px] font-medium">Thẻ mới</span>
          </button>

          <button
            type="button"
            onClick={() => run(() => (onOpenNewWindow ? onOpenNewWindow() : onOpenWindowLabel()))}
            className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-2xs"
          >
            <AppWindow className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span className="text-[11px] font-medium">Cửa sổ mới</span>
          </button>

          <button
            type="button"
            onClick={() => run(() => onOpenNewTab(true))}
            className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-violet-50 dark:hover:bg-violet-950/40 text-violet-700 dark:text-violet-300 transition-colors shadow-2xs"
          >
            <EyeOff className="w-4 h-4" />
            <span className="text-[11px] font-medium">Ẩn danh</span>
          </button>
        </div>

        {/* Scrollable Grouped Cards */}
        <div className="flex-1 overflow-y-auto px-2.5 pb-2.5 space-y-2.5">
          {/* GROUP 1: KAIRO CỦA BẠN */}
          <div className="space-y-1.5">
            <p className="px-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Kairo của bạn
            </p>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs divide-y divide-slate-100 dark:divide-slate-800/80">
              {/* Active Profile Pill Row */}
              <button
                type="button"
                onClick={() => run(onOpenProfileHub || (() => onOpenSettings('profiles')))}
                className="w-full px-3 py-2 flex items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {activeProfilePhotoUrl ? (
                    <img
                      src={activeProfilePhotoUrl}
                      alt={activeProfileName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {activeProfileInitials}
                    </span>
                  )}
                  <span className="text-xs font-semibold truncate">{activeProfileName}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      activeProfileSignedIn
                        ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {activeProfileSignedIn ? 'Đã đăng nhập' : 'Cục bộ'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </button>

              <div className="py-1">
                <button type="button" onClick={() => run(() => onOpenPanel('passwords'))} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
                    Mật khẩu & Tự động điền
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <button type="button" onClick={() => run(() => onOpenPanel('history'))} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    Nhật ký duyệt web
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <button type="button" onClick={() => run(onOpenDownloads)} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Download className="w-3.5 h-3.5 text-sky-500" />
                    Tệp đã tải xuống
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+J</span>
                </button>

                <button type="button" onClick={() => run(() => onOpenPanel('bookmarks'))} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                    Dấu trang & Đọc sau{hasUnreadReadLater ? ' •' : ''}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <button type="button" onClick={() => run(() => onOpenSettings('extensions'))} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Puzzle className="w-3.5 h-3.5 text-violet-500" />
                    Tiện ích mở rộng
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <button type="button" onClick={() => run(() => onOpenSettings('privacy'))} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    Xoá dữ liệu duyệt web
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+Shift+Del</span>
                </button>
              </div>
            </div>
          </div>

          {/* GROUP 2: CÔNG CỤ VÀ THAO TÁC */}
          <div className="space-y-1.5">
            <p className="px-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Công cụ và thao tác
            </p>

            {/* Chrome-style Zoom Bar Card */}
            <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                <Search className="w-3.5 h-3.5 text-slate-500" />
                Thu phóng
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onZoomChange(Math.max(70, zoomPercent - 10))}
                  className="p-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoomChange(100)}
                  title="Đặt lại 100%"
                  className="px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold tabular-nums hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {zoomPercent}%
                </button>
                <button
                  type="button"
                  onClick={() => onZoomChange(Math.min(150, zoomPercent + 10))}
                  className="p-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                <button
                  type="button"
                  onClick={() => run(onToggleFocusMode)}
                  title="Chế độ Tập trung toàn màn hình"
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Chrome-style Action List Card */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs py-1">
              {onPrintPage && (
                <button type="button" onClick={() => run(onPrintPage)} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    In trang
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+P</span>
                </button>
              )}

              <button type="button" onClick={() => run(onOpenMediaDownloader)} className={rowBtn}>
                <span className="inline-flex items-center gap-2.5">
                  <Clapperboard className="w-3.5 h-3.5 text-emerald-500" />
                  Tải Video / MP3 tích hợp
                </span>
                {detectedMediaCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                    {detectedMediaCount}
                  </span>
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              {onCaptureScreenshot && (
                <button type="button" onClick={() => run(onCaptureScreenshot)} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Camera className="w-3.5 h-3.5 text-sky-500" />
                    Chụp màn hình & Chú thích
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Ctrl+Shift+S</span>
                </button>
              )}

              {onOpenPageTools && (
                <button type="button" onClick={() => run(onOpenPageTools)} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                    F5 tự động · Đốt trang · QR · Nháp
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}

              <button type="button" onClick={() => run(onOpenSnippetsVault)} className={rowBtn}>
                <span className="inline-flex items-center gap-2.5">
                  <ClipboardList className="w-3.5 h-3.5 text-sky-500" />
                  Kho Clipboard & Mẫu nhanh
                </span>
                <span className="text-[10px] font-mono text-slate-400">Alt+V</span>
              </button>

              {onOpenDropShelf && (
                <button type="button" onClick={() => run(onOpenDropShelf)} className={rowBtn}>
                  <span className="inline-flex items-center gap-2.5">
                    <Layers className="w-3.5 h-3.5 text-amber-500" />
                    Kệ Kéo-Thả Tạm (Drop Shelf)
                  </span>
                  {dropShelfCount > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                      {dropShelfCount}
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
              )}

              {/* Nested "Công cụ khác ▸" Submenu Trigger (just like Chrome Screenshot 3!) */}
              <button
                type="button"
                onMouseEnter={() => setMoreToolsOpen(true)}
                onClick={() => setMoreToolsOpen((v) => !v)}
                className={`${rowBtn} ${
                  moreToolsOpen ? 'bg-slate-100 dark:bg-slate-800 font-semibold' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <PanelLeft className="w-3.5 h-3.5 text-slate-500" />
                  Công cụ khác
                </span>
                <ChevronRight
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    moreToolsOpen ? 'rotate-90 md:rotate-0' : ''
                  }`}
                />
              </button>

              {/* Mobile / Small Viewport Inline Submenu Accordion */}
              {moreToolsOpen && (
                <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  {moreToolsContent}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3. PINNED CHROME-STYLE FOOTER (Always 100% visible, never clipped!) */}
        <div className="px-3 py-2 border-t border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => run(() => onOpenSettings())}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            Cài đặt
          </button>

          <button
            type="button"
            onClick={() => run(() => onOpenPanel('tools'))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Tiện ích nhỏ
          </button>

          <button
            type="button"
            onClick={() => run(() => onOpenSettings('about'))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Giới thiệu
          </button>
        </div>
      </div>
    </div>
  );
};
