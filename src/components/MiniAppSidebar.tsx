import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Bot,
  ClipboardList,
  ExternalLink,
  Languages,
  Layers,
  Loader2,
  MessageCircle,
  MessagesSquare,
  RefreshCw,
  StickyNote,
  Volume2,
  X,
} from 'lucide-react';
import { isElectronDesktop } from '../lib/desktopBridge';
import type { WorkspaceId } from '../types/browser';

export type MiniAppId = 'zalo' | 'messenger' | 'chatgpt' | 'translate';

interface MiniAppSidebarProps {
  visible: boolean;
  activeApp: MiniAppId | null;
  workspaceId: WorkspaceId;
  partitionOverride?: string;
  onSelectApp: (app: MiniAppId | null) => void;
  onOpenNotes: () => void;
  onOpenSnippets?: () => void;
  onOpenDropShelf?: () => void;
  onOpenInTab: (url: string) => void;
}

const WEB_MINI_APPS: Record<
  Exclude<MiniAppId, 'translate'>,
  { label: string; url: string; subtitle: string; badgeClass: string }
> = {
  zalo: {
    label: 'Zalo Web',
    url: 'https://chat.zalo.me/',
    subtitle: 'Nhắn tin công việc & gửi file ngay cạnh tab chính',
    badgeClass: 'bg-blue-600 text-white',
  },
  messenger: {
    label: 'Messenger',
    url: 'https://www.messenger.com/',
    subtitle: 'Trò chuyện Facebook Messenger không cần chuyển tab',
    badgeClass: 'bg-indigo-600 text-white',
  },
  chatgpt: {
    label: 'ChatGPT',
    url: 'https://chatgpt.com/',
    subtitle: 'Trợ lý hỏi đáp & soạn thảo song song bên cạnh',
    badgeClass: 'bg-emerald-600 text-white',
  },
};

export const MiniAppSidebar: React.FC<MiniAppSidebarProps> = ({
  visible,
  activeApp,
  workspaceId,
  partitionOverride,
  onSelectApp,
  onOpenNotes,
  onOpenSnippets,
  onOpenDropShelf,
  onOpenInTab,
}) => {
  const isDesktop = isElectronDesktop();
  const [mountedApps, setMountedApps] = useState<Array<Exclude<MiniAppId, 'translate'>>>([]);
  const [reloadNonce, setReloadNonce] = useState<Record<string, number>>({});

  // Inline Quick Translator state
  const [srcText, setSrcText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [toLang, setToLang] = useState<'vi' | 'en'>('vi');
  const [translating, setTranslating] = useState(false);

  if (!visible) return null;

  const handleToggleApp = (appId: MiniAppId) => {
    if (activeApp === appId) {
      onSelectApp(null);
      return;
    }
    if (appId !== 'translate' && !mountedApps.includes(appId)) {
      setMountedApps((prev) => [...prev, appId]);
    }
    onSelectApp(appId);
  };

  const handleTranslate = async () => {
    const text = srcText.trim();
    if (!text || translating) return;
    setTranslating(true);
    try {
      const resp = await fetch(`/api/translate?text=${encodeURIComponent(text)}&to=${toLang}`);
      if (resp.ok) {
        const json = (await resp.json()) as { translated?: string };
        setTranslatedText(json.translated || 'Không có kết quả.');
      } else {
        setTranslatedText('Không thể dịch lúc này.');
      }
    } catch {
      setTranslatedText('Lỗi kết nối dịch vụ dịch.');
    } finally {
      setTranslating(false);
    }
  };

  const speakTranslated = () => {
    if (!translatedText || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(translatedText);
    u.lang = toLang === 'vi' ? 'vi-VN' : 'en-US';
    window.speechSynthesis.speak(u);
  };

  const partition = partitionOverride || `persist:kairo-${workspaceId || 'personal'}`;

  return (
    <div className="flex shrink-0 h-full border-l border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950">
      {/* Slide-over Mini-App Drawer */}
      {activeApp && (
        <div className="w-[370px] max-w-[76vw] h-full flex flex-col border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950">
          <div className="h-10 px-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <span className="font-display text-xs font-semibold text-slate-900 dark:text-white truncate">
              {activeApp === 'translate' ? 'Dịch nhanh Việt ⇄ Anh' : WEB_MINI_APPS[activeApp].label}
            </span>
            <div className="flex items-center gap-1">
              {activeApp !== 'translate' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setReloadNonce((prev) => ({
                        ...prev,
                        [activeApp]: (prev[activeApp] || 0) + 1,
                      }))
                    }
                    title="Tải lại Mini-App"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenInTab(WEB_MINI_APPS[activeApp].url);
                      onSelectApp(null);
                    }}
                    title="Mở toàn màn hình trong tab mới"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onSelectApp(null)}
                title="Thu gọn"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden">
            {/* Inline Quick Translator */}
            {activeApp === 'translate' && (
              <div className="h-full overflow-y-auto p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {toLang === 'vi' ? 'Anh / Tự động → Tiếng Việt' : 'Tiếng Việt → English'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setToLang((l) => (l === 'vi' ? 'en' : 'vi'))}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    Đảo chiều
                  </button>
                </div>

                <textarea
                  value={srcText}
                  onChange={(e) => setSrcText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleTranslate();
                    }
                  }}
                  rows={5}
                  placeholder="Nhập hoặc dán đoạn chữ cần dịch... (Ctrl+Enter để dịch nhanh)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 resize-none"
                />

                <button
                  type="button"
                  disabled={!srcText.trim() || translating}
                  onClick={() => void handleTranslate()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 transition-colors"
                >
                  {translating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Languages className="w-3.5 h-3.5" />
                  )}
                  {translating ? 'Đang dịch...' : 'Dịch ngay'}
                </button>

                {translatedText && (
                  <div className="rounded-xl bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/25 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                        Kết quả dịch
                      </span>
                      <button
                        type="button"
                        onClick={speakTranslated}
                        title="Nghe phát âm"
                        className="p-1 rounded text-sky-600 dark:text-sky-400 hover:bg-sky-500/15"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-900 dark:text-white leading-relaxed whitespace-pre-wrap">
                      {translatedText}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Native Desktop <webview> Mini-Apps (kept warm once mounted, isolated per workspace container!) */}
            {mountedApps.map((appKey) => {
              const isShowing = activeApp === appKey;
              const info = WEB_MINI_APPS[appKey];
              return (
                <div
                  key={`${appKey}-${workspaceId}-${reloadNonce[appKey] || 0}`}
                  className={isShowing ? 'h-full w-full' : 'hidden'}
                >
                  {isDesktop ? (
                    React.createElement('webview', {
                      src: info.url,
                      partition,
                      allowpopups: 'true',
                      webpreferences: 'nativeWindowOpen=yes',
                      className: 'flex w-full h-full border-0',
                    })
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${info.badgeClass}`}>
                        {appKey === 'zalo' ? (
                          <MessageCircle className="w-6 h-6" />
                        ) : appKey === 'messenger' ? (
                          <MessagesSquare className="w-6 h-6" />
                        ) : (
                          <Bot className="w-6 h-6" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                          {info.label}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {info.subtitle}. Trên bản Kairo Desktop, ứng dụng này chạy trực tiếp trong thanh bên cạnh.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenInTab(info.url)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Mở {info.label} trong tab mới
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Slim 44px Right-Edge Quick Rail */}
      <aside className="w-11 shrink-0 py-2.5 flex flex-col items-center gap-2 bg-slate-50/90 dark:bg-slate-950/90">
        <button
          type="button"
          onClick={() => handleToggleApp('zalo')}
          title="Zalo Web — Nhắn tin nhanh"
          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
            activeApp === 'zalo'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-blue-600 dark:text-blue-400 hover:bg-blue-500/10'
          }`}
        >
          <MessageCircle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => handleToggleApp('messenger')}
          title="Messenger — Trò chuyện nhanh"
          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
            activeApp === 'messenger'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10'
          }`}
        >
          <MessagesSquare className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => handleToggleApp('chatgpt')}
          title="ChatGPT — Hỏi đáp song song"
          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
            activeApp === 'chatgpt'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
          }`}
        >
          <Bot className="w-4 h-4" />
        </button>

        <div className="w-5 h-px bg-slate-200 dark:bg-slate-800 my-0.5" />

        <button
          type="button"
          onClick={() => handleToggleApp('translate')}
          title="Dịch nhanh Việt ⇄ Anh"
          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
            activeApp === 'translate'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
        >
          <Languages className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenNotes}
          title="Ghi chú nhanh"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors"
        >
          <StickyNote className="w-4 h-4" />
        </button>

        {onOpenSnippets && (
          <button
            type="button"
            onClick={onOpenSnippets}
            title="Kho Clipboard & Mẫu văn bản nhanh (Alt+V)"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition-colors"
          >
            <ClipboardList className="w-4 h-4" />
          </button>
        )}

        {onOpenDropShelf && (
          <button
            type="button"
            onClick={onOpenDropShelf}
            title="Kệ Kéo-Thả Tạm (Drop Shelf / Pinboard)"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors"
          >
            <Layers className="w-4 h-4" />
          </button>
        )}
      </aside>
    </div>
  );
};
