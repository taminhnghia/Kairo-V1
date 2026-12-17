import React, { useState } from 'react';
import {
  Check,
  Copy,
  Laptop,
  Monitor,
  MonitorDown,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { isElectronDesktop } from '../lib/desktopBridge';

type PlatformTab = 'ios' | 'windows' | 'macos';

export const InstallAppButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PlatformTab>(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent.toLowerCase();
      if (/iphone|ipad|ipod/.test(ua)) return 'ios';
      if (/mac os x/.test(ua)) return 'macos';
    }
    return 'windows';
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (isInstalled || isElectronDesktop()) {
    return null;
  }

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Cài đặt ứng dụng Kairo cho Windows, macOS & iOS"
        className="p-1.5 rounded-full text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition-colors shrink-0"
      >
        <MonitorDown className="w-4 h-4" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Cài đặt Kairo Browser
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chọn nền tảng của bạn — iOS (iPhone/iPad), Windows (.exe) hoặc macOS (.dmg)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Direct 1-Click PWA Install Banner (when Chromium supports beforeinstallprompt) */}
            {isInstallable && (
              <div className="px-5 py-3 bg-blue-50 dark:bg-blue-950/35 border-b border-blue-200/70 dark:border-blue-900/60 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-blue-900 dark:text-blue-200">
                  Cài nhanh bản ứng dụng PWA ngay trên thiết bị này
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await install();
                    if (ok) setOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  Cài đặt ngay
                </button>
              </div>
            )}

            {/* Platform Tabs */}
            <div className="px-5 pt-4">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setTab('ios')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg transition-colors whitespace-nowrap ${
                    tab === 'ios'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  iOS / iPad
                </button>
                <button
                  type="button"
                  onClick={() => setTab('windows')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg transition-colors whitespace-nowrap ${
                    tab === 'windows'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Windows (.exe)
                </button>
                <button
                  type="button"
                  onClick={() => setTab('macos')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg transition-colors whitespace-nowrap ${
                    tab === 'macos'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Laptop className="w-3.5 h-3.5" />
                  macOS (.dmg)
                </button>
              </div>
            </div>

            {/* Tab Content */}
            <div className="p-5 space-y-4 text-xs leading-relaxed">
              {tab === 'ios' && (
                <div className="space-y-3">
                  <p className="text-slate-600 dark:text-slate-300">
                    Kairo Browser đã được tối ưu chuẩn <strong>iOS App (PWA Standalone)</strong> với biểu tượng màn hình chính sắc nét, chạy toàn màn hình không cần App Store hay Xcode:
                  </p>
                  <ol className="space-y-2 text-slate-700 dark:text-slate-200 list-decimal pl-4">
                    <li>
                      Mở liên kết Kairo Browser bằng <strong>Safari</strong> trên iPhone hoặc iPad{isIOS ? ' (bạn đang ở đúng trên thiết bị iOS!)' : ''}.
                    </li>
                    <li>
                      Chạm biểu tượng <strong>Chia sẻ</strong>{' '}
                      <Share className="inline w-3.5 h-3.5 text-blue-500 -mt-0.5" /> ở thanh dưới cùng của Safari.
                    </li>
                    <li>
                      Chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong> → bấm <strong>Thêm</strong>.
                    </li>
                  </ol>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {typeof window !== 'undefined' ? window.location.origin : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('ios-url', window.location.origin)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      {copiedId === 'ios-url' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === 'ios-url' ? 'Đã chép link' : 'Chép link mở Safari'}
                    </button>
                  </div>
                </div>
              )}

              {tab === 'windows' && (
                <div className="space-y-3">
                  <p className="text-slate-600 dark:text-slate-300">
                    Bản <strong>Windows (.exe)</strong> chạy nhân Chromium thật (mở trực tiếp 100% Facebook, Shopee, Gmail, Zing MP3, ngân hàng). Có 2 cách xuất file <code className="font-mono">Kairo-Browser-Setup-1.0.0.exe</code>:
                  </p>
                  <div className="space-y-2">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Cách 1 — Nhấp đúp 1 chạm trên Windows
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">
                      Tải mã nguồn dự án về máy Windows (cần Node.js 20+), mở thư mục <code className="font-mono text-slate-800 dark:text-slate-200">electron/</code> và nhấp đúp file <code className="font-mono text-slate-800 dark:text-slate-200">build-windows.bat</code>. File cài đặt <code className="font-mono">.exe</code> sẽ tự xuất trong <code className="font-mono">electron/release/</code>.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Cách 2 — Tự đóng gói trên đám mây (GitHub Actions)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText('win-cmd', 'npm install && npm run build && cd electron && npm install && npm run build:win')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedId === 'win-cmd' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        {copiedId === 'win-cmd' ? 'Đã chép' : 'Chép lệnh'}
                      </button>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">
                      Đẩy dự án lên GitHub → vào tab <strong>Actions</strong> → chạy workflow <strong>Build Kairo Browser Installers</strong> để tải trực tiếp file <code className="font-mono">.exe</code> và <code className="font-mono">.dmg</code> mà không cần cài gì trên máy.
                    </p>
                  </div>
                </div>
              )}

              {tab === 'macos' && (
                <div className="space-y-3">
                  <p className="text-slate-600 dark:text-slate-300">
                    Bản <strong>macOS (.dmg)</strong> hỗ trợ cả <strong>Apple Silicon (M1/M2/M3/M4)</strong> và <strong>Intel</strong> với nhân Chromium đầy đủ:
                  </p>
                  <div className="space-y-2">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Cách 1 — Nhấp đúp 1 chạm trên Mac
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">
                      Tải mã nguồn về máy Mac, chạy <code className="font-mono text-slate-800 dark:text-slate-200">electron/build-macos.command</code> (hoặc chạy lệnh bên dưới) để xuất file cài đặt <code className="font-mono">Kairo-Browser-1.0.0-arm64.dmg</code> trong <code className="font-mono">electron/release/</code>.
                    </p>
                  </div>
                  <div className="relative">
                    <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`npm install && npm run build
cd electron && npm install && npm run build:mac`}
                    </pre>
                    <button
                      type="button"
                      onClick={() =>
                        copyText('mac-cmd', 'npm install && npm run build && cd electron && npm install && npm run build:mac')
                      }
                      className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 text-[11px]"
                    >
                      {copiedId === 'mac-cmd' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedId === 'mac-cmd' ? 'Đã chép' : 'Chép'}
                    </button>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">
                    Hoặc đẩy lên GitHub và chạy workflow <strong>Build Kairo Browser Installers</strong> để GitHub tự build file <code className="font-mono">.dmg</code> trên máy Mac đám mây miễn phí.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Đang ngoại tuyến — Hiển thị dữ liệu đã lưu trong bộ nhớ đệm.</span>
    </div>
  );
};
