import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, Sparkles, X } from 'lucide-react';
import { cleanTrackingUrl } from '../lib/powerTools';

interface QuickQrModalProps {
  value: string | null;
  title?: string;
  onClose: () => void;
}

export const QuickQrModal: React.FC<QuickQrModalProps> = ({ value, title, onClose }) => {
  const [stripTrackers, setStripTrackers] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const isHttpUrl = Boolean(value && /^https?:\/\//i.test(value));
  const cleaned = value && isHttpUrl ? cleanTrackingUrl(value) : { cleanUrl: value || '', removedCount: 0 };
  const effectiveValue = value ? (stripTrackers && isHttpUrl ? cleaned.cleanUrl : value) : '';

  useEffect(() => {
    if (!effectiveValue) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(effectiveValue, {
      width: 260,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [effectiveValue]);

  if (!value) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(effectiveValue).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `kairo-qr-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-4 h-4 text-sky-500 shrink-0" />
            <span className="font-display text-sm font-semibold truncate">
              {title || 'Mã QR mở nhanh trên điện thoại'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center space-y-4">
          <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Mã QR" className="w-56 h-56 rounded-lg" />
            ) : (
              <div className="w-56 h-56 flex items-center justify-center text-xs text-slate-400">
                Đang tạo mã QR...
              </div>
            )}
          </div>

          {isHttpUrl && cleaned.removedCount > 0 && (
            <label className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs cursor-pointer">
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Đã cắt {cleaned.removedCount} mã theo dõi rác
              </span>
              <input
                type="checkbox"
                checked={stripTrackers}
                onChange={(e) => setStripTrackers(e.target.checked)}
                className="accent-emerald-600"
              />
            </label>
          )}

          <p className="w-full text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 rounded-xl px-3 py-2 break-all line-clamp-3">
            {effectiveValue}
          </p>

          <div className="w-full grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Đã sao chép' : isHttpUrl ? 'Chép link sạch' : 'Sao chép'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Lưu ảnh QR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
