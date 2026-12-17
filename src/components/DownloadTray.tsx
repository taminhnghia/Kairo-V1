import React from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderOpen,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { DesktopDownloadItem } from '../lib/desktopBridge';

interface DownloadTrayProps {
  open: boolean;
  downloads: DesktopDownloadItem[];
  onClose: () => void;
  onAction: (action: 'open' | 'show-in-folder' | 'cancel', item: DesktopDownloadItem) => void;
  onClearCompleted: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export const DownloadTray: React.FC<DownloadTrayProps> = ({
  open,
  downloads,
  onClose,
  onAction,
  onClearCompleted,
}) => {
  if (!open) return null;

  return (
    <div className="fixed top-24 right-4 z-50 w-88 max-w-[calc(100vw-2rem)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[68vh]">
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Download className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-tight">
              Tệp tải xuống
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {downloads.length} mục gần đây
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {downloads.length > 0 && (
            <button
              type="button"
              onClick={onClearCompleted}
              title="Xóa danh sách đã xong"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
        {downloads.length === 0 ? (
          <div className="px-5 py-10 text-center space-y-2">
            <Download className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Chưa có tệp tải xuống nào
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Mọi tài liệu, ảnh hoặc file bạn tải từ website trên Kairo Desktop sẽ hiển thị tiến trình tại đây.
            </p>
          </div>
        ) : (
          downloads.map((dl) => {
            const pct =
              dl.totalBytes > 0
                ? Math.min(100, Math.round((dl.receivedBytes / dl.totalBytes) * 100))
                : dl.state === 'completed'
                ? 100
                : 0;
            const isProgressing = dl.state === 'progressing' || dl.state === 'paused';
            const isCompleted = dl.state === 'completed';

            return (
              <div key={dl.id} className="px-4 py-3 space-y-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p
                      title={dl.filename}
                      className="text-xs font-medium text-slate-900 dark:text-white truncate"
                    >
                      {dl.filename}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {isProgressing ? (
                        <>
                          {formatBytes(dl.receivedBytes)}
                          {dl.totalBytes > 0 ? ` / ${formatBytes(dl.totalBytes)} (${pct}%)` : ''}
                        </>
                      ) : isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Hoàn tất · {formatBytes(dl.totalBytes || dl.receivedBytes)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-500">
                          <XCircle className="w-3 h-3" />
                          {dl.state === 'cancelled' ? 'Đã hủy' : 'Gián đoạn'}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isProgressing && (
                      <button
                        type="button"
                        onClick={() => onAction('cancel', dl)}
                        title="Hủy tải"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isCompleted && dl.savePath && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAction('open', dl)}
                          title="Mở tệp"
                          className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/10"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAction('show-in-folder', dl)}
                          title="Mở thư mục chứa tệp"
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isProgressing && (
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-500 transition-all duration-200"
                      style={{ width: `${Math.max(6, pct)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
