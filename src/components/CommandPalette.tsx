import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Columns2,
  EyeOff,
  FolderKanban,
  Globe,
  KeyRound,
  Lock,
  Maximize2,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  StickyNote,
} from 'lucide-react';
import { BrowserTab, ClosedTabRecord, SidePanelMode } from '../types/browser';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  tabs: BrowserTab[];
  closedTabs: ClosedTabRecord[];
  onSelectTab: (tabId: string) => void;
  onNewTab: (incognito: boolean) => void;
  onReopenClosedTab: () => void;
  onAutoGroupTabs: () => void;
  onLockBrowser: () => void;
  onToggleSplitView: () => void;
  onToggleFocusMode: () => void;
  onSleepBackgroundTabs: () => void;
  onOpenPanel: (panel: SidePanelMode) => void;
  onNavigateActive: (input: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  tabs,
  closedTabs,
  onSelectTab,
  onNewTab,
  onReopenClosedTab,
  onAutoGroupTabs,
  onLockBrowser,
  onToggleSplitView,
  onToggleFocusMode,
  onSleepBackgroundTabs,
  onOpenPanel,
  onNavigateActive,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const actions = useMemo(() => {
    const list = [
      {
        id: 'act-new-tab',
        label: 'Mở tab mới',
        hint: 'Alt+T',
        icon: <Plus className="w-4 h-4" />,
        run: () => onNewTab(false),
      },
      {
        id: 'act-incognito',
        label: 'Mở tab Ẩn danh mới',
        hint: 'Alt+Shift+N',
        icon: <EyeOff className="w-4 h-4" />,
        run: () => onNewTab(true),
      },
      ...(closedTabs.length > 0
        ? [
            {
              id: 'act-reopen',
              label: `Mở lại tab vừa đóng: ${closedTabs[0].title}`,
              hint: 'Alt+Shift+T',
              icon: <RotateCcw className="w-4 h-4" />,
              run: onReopenClosedTab,
            },
          ]
        : []),
      {
        id: 'act-split',
        label: 'Bật / Tắt Chia đôi màn hình (Split View)',
        hint: 'Xem 2 trang song song',
        icon: <Columns2 className="w-4 h-4" />,
        run: onToggleSplitView,
      },
      {
        id: 'act-focus',
        label: 'Bật / Tắt Chế độ Tập trung toàn màn hình',
        hint: 'Ẩn thanh công cụ',
        icon: <Maximize2 className="w-4 h-4" />,
        run: onToggleFocusMode,
      },
      {
        id: 'act-autogroup',
        label: 'Tự động gom nhóm các tab cùng tên miền',
        hint: 'Nhóm tab thông minh',
        icon: <FolderKanban className="w-4 h-4" />,
        run: onAutoGroupTabs,
      },
      {
        id: 'act-reading',
        label: 'Mở Danh sách Đọc sau & Xuất Markdown / PDF',
        hint: 'Read Later',
        icon: <BookMarked className="w-4 h-4" />,
        run: () => onOpenPanel('reading'),
      },
      {
        id: 'act-lock',
        label: 'Khóa nhanh trình duyệt bằng mã PIN',
        hint: 'Alt+L',
        icon: <Lock className="w-4 h-4" />,
        run: onLockBrowser,
      },
      {
        id: 'act-notes',
        label: 'Mở Ghi chú nhanh & Trích dẫn trang',
        hint: 'Web Clipper',
        icon: <StickyNote className="w-4 h-4" />,
        run: () => onOpenPanel('notes'),
      },
      {
        id: 'act-sleep',
        label: 'Ngủ đông toàn bộ tab nền tiết kiệm pin',
        hint: 'Giải phóng RAM',
        icon: <Moon className="w-4 h-4" />,
        run: onSleepBackgroundTabs,
      },
      {
        id: 'act-passwords',
        label: 'Mở Trình quản lý mật khẩu mã hóa',
        hint: 'AES-256-GCM',
        icon: <KeyRound className="w-4 h-4" />,
        run: () => onOpenPanel('passwords'),
      },
      {
        id: 'act-shield',
        label: 'Cài đặt Chặn quảng cáo, Quy tắc từng trang & PIN',
        hint: 'Lá chắn thông minh',
        icon: <ShieldCheck className="w-4 h-4" />,
        run: () => onOpenPanel('shield'),
      },
      {
        id: 'act-customize',
        label: 'Tùy biến giao diện & hình nền',
        hint: 'Sáng / Tối / Tab dọc',
        icon: <Palette className="w-4 h-4" />,
        run: () => onOpenPanel('customize'),
      },
    ];
    return list;
  }, [
    onNewTab,
    closedTabs,
    onReopenClosedTab,
    onAutoGroupTabs,
    onLockBrowser,
    onToggleSplitView,
    onToggleFocusMode,
    onSleepBackgroundTabs,
    onOpenPanel,
  ]);

  const filteredTabs = useMemo(() => {
    if (!query.trim()) return tabs.slice(0, 5);
    const q = query.toLowerCase();
    return tabs.filter(
      (t) => t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)
    );
  }, [tabs, query]);

  const filteredActions = useMemo(() => {
    if (!query.trim()) return actions;
    const q = query.toLowerCase();
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onNavigateActive(query.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={handleSubmit}
          className="flex items-center px-4 h-13 border-b border-slate-200 dark:border-slate-800"
        >
          <Search className="w-4 h-4 text-slate-400 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Chuyển nhanh tab, chạy lệnh hoặc nhập địa chỉ web / tìm kiếm..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-mono text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700"
          >
            ESC
          </button>
        </form>

        <div className="max-h-96 overflow-y-auto p-2 space-y-3">
          {query.trim() && (
            <button
              type="button"
              onClick={() => {
                onNavigateActive(query.trim());
                onClose();
              }}
              className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left bg-blue-600/10 text-blue-700 dark:text-blue-300 hover:bg-blue-600/15 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Globe className="w-4 h-4 shrink-0" />
                <span className="text-xs font-medium truncate">
                  Truy cập hoặc tìm kiếm “{query.trim()}”
                </span>
              </div>
              <span className="text-[11px] opacity-75 shrink-0">Enter</span>
            </button>
          )}

          {filteredTabs.length > 0 && (
            <div className="space-y-1">
              <p className="px-3 pt-1 text-[11px] font-medium text-slate-500">Tab đang mở</p>
              {filteredTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(t.id);
                    onClose();
                  }}
                  className="w-full px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-left text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="truncate font-medium">
                    {t.isIncognito ? '[Ẩn danh] ' : ''}
                    {t.title}
                  </span>
                  <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                    {t.url}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredActions.length > 0 && (
            <div className="space-y-1">
              <p className="px-3 pt-1 text-[11px] font-medium text-slate-500">Lệnh nhanh</p>
              {filteredActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    act.run();
                    onClose();
                  }}
                  className="w-full px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-left text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5 font-medium truncate">
                    <span className="text-slate-500 shrink-0">{act.icon}</span>
                    <span className="truncate">{act.label}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">{act.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
