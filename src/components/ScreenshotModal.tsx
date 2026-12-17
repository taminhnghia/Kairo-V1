import React, { useState } from 'react';
import { Camera, Check, Copy, Download, StickyNote, X } from 'lucide-react';
import { getDesktopBridge } from '../lib/desktopBridge';

interface ScreenshotModalProps {
  dataUrl: string | null;
  pageTitle: string;
  pageUrl: string;
  onClose: () => void;
  onSaveToNote: (title: string, content: string, sourceUrl: string) => void;
}

export const ScreenshotModal: React.FC<ScreenshotModalProps> = ({
  dataUrl,
  pageTitle,
  pageUrl,
  onClose,
  onSaveToNote,
}) => {
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!dataUrl) return null;

  const handleCopy = async () => {
    const bridge = getDesktopBridge();
    if (bridge?.copyImageDataUrl) {
      const res = await bridge.copyImageDataUrl(dataUrl);
      if (res.ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
        return;
      }
    }
    try {
      const resp = await fetch(dataUrl);
      const blob = await resp.blob();
      if (navigator.clipboard && 'write' in navigator.clipboard) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      setSavedNotice('Trình duyệt web không hỗ trợ sao chép ảnh trực tiếp — hãy bấm Tải ảnh PNG.');
    }
  };

  const handleDownload = async () => {
    const safeName = (pageTitle || 'kairo-capture')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    const filename = `${safeName || 'kairo'}-${Date.now()}.png`;

    const bridge = getDesktopBridge();
    if (bridge?.saveImageDataUrl) {
      const res = await bridge.saveImageDataUrl(dataUrl, filename);
      if (res.ok) {
        setSavedNotice('Đã lưu ảnh chụp về máy thành công!');
      }
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setSavedNotice('Đã tải ảnh chụp PNG!');
  };

  const handleSaveNote = () => {
    const stamp = new Date().toLocaleString('vi-VN');
    onSaveToNote(
      `Ảnh chụp · ${pageTitle || 'Trang web'}`,
      `Đã chụp màn hình trang ${pageTitle || pageUrl} lúc ${stamp}.\nNguồn: ${pageUrl}`,
      pageUrl
    );
    setSavedNotice('Đã lưu ghi chú kèm đường dẫn trang web!');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                Ảnh chụp màn hình
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {pageTitle || pageUrl}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 dark:bg-slate-950 overflow-auto flex-1 flex items-center justify-center">
          <img
            src={dataUrl}
            alt="Ảnh chụp trang web"
            className="max-w-full max-h-[58vh] rounded-xl border border-slate-200 dark:border-slate-800 shadow-lg object-contain"
          />
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 min-h-4">
            {savedNotice || ''}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveNote}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <StickyNote className="w-3.5 h-3.5" />
              Lưu ghi chú
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Đã sao chép ảnh' : 'Sao chép Clipboard'}
            </button>
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Lưu ảnh PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
