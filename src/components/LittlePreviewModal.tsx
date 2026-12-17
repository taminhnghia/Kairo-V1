import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Maximize2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { isElectronDesktop } from '../lib/desktopBridge';
import { extractDomain } from '../lib/browserData';
import { SiteFavicon } from './SiteFavicon';

interface LittlePreviewModalProps {
  url: string | null;
  activePartition: string;
  onClose: () => void;
  onOpenInNewTab: (url: string) => void;
}

interface WebPreviewData {
  title: string;
  description?: string;
  finalUrl: string;
  domain: string;
  canEmbedDirect?: boolean;
  sanitizedHtml?: string;
  readerBlocks?: Array<{ type: string; text?: string; items?: string[]; src?: string; alt?: string }>;
}

export const LittlePreviewModal: React.FC<LittlePreviewModalProps> = ({
  url,
  activePartition,
  onClose,
  onOpenInNewTab,
}) => {
  const isDesktop = isElectronDesktop();
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [webData, setWebData] = useState<WebPreviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url || isDesktop) {
      setWebData(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/browse?url=${encodeURIComponent(url)}&adblock=standard&httpsOnly=1&antiFingerprint=1`)
      .then(async (resp) => {
        if (!resp.ok) throw new Error('Không thể tải xem trước trang này.');
        return (await resp.json()) as WebPreviewData;
      })
      .then((data) => {
        if (!cancelled) setWebData(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Lỗi tải xem trước.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [url, isDesktop]);

  if (!url) return null;

  const domain = extractDomain(url) || url;

  const handleCopy = () => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-[82vh] rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700/80 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Sleek Arc-style Preview Header */}
        <div className="h-11 px-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-semibold uppercase tracking-wide shrink-0">
              Little Preview
            </span>
            <SiteFavicon url={url} size="sm" />
            <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
              {webData?.title || domain}
            </span>
            <span className="text-[11px] font-mono text-slate-400 truncate hidden md:inline">
              {domain}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              title="Sao chép liên kết"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Đã chép' : 'Chép link'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenInNewTab(url);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Mở thành tab mới
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Đóng xem trước (ESC)"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Body */}
        <div className="flex-1 min-h-0 relative bg-white dark:bg-[#0B1120]">
          {isDesktop ? (
            React.createElement('webview', {
              key: url,
              src: url,
              partition: activePartition,
              allowpopups: 'true',
              webpreferences: 'nativeWindowOpen=yes',
              className: 'flex w-full h-full border-0',
            })
          ) : loading ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
              <p className="text-xs">Đang tải xem trước nhanh {domain}...</p>
            </div>
          ) : error ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{error}</p>
              <button
                type="button"
                onClick={() => {
                  onOpenInNewTab(url);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Mở trang này trong tab mới
              </button>
            </div>
          ) : webData?.canEmbedDirect ? (
            <iframe
              src={webData.finalUrl}
              title={webData.title}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              className="w-full h-full border-0 bg-white"
            />
          ) : webData?.readerBlocks && webData.readerBlocks.length > 0 ? (
            <article className="h-full overflow-y-auto px-6 sm:px-12 py-8 max-w-3xl mx-auto space-y-4">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                Chế độ xem trước sạch quảng cáo
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                {webData.title}
              </h1>
              {webData.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {webData.description}
                </p>
              )}
              <div className="space-y-3 pt-2 text-sm text-slate-800 dark:text-slate-200 leading-7">
                {webData.readerBlocks.slice(0, 24).map((b, idx) => {
                  if (b.type === 'h2' || b.type === 'h3') {
                    return (
                      <h2 key={idx} className="font-display text-lg font-semibold pt-2">
                        {b.text}
                      </h2>
                    );
                  }
                  if (b.type === 'img' && b.src) {
                    return (
                      <img
                        key={idx}
                        src={b.src}
                        alt={b.alt || ''}
                        referrerPolicy="no-referrer"
                        className="rounded-xl max-h-80 w-auto object-cover"
                      />
                    );
                  }
                  if (b.type === 'ul' && b.items) {
                    return (
                      <ul key={idx} className="list-disc pl-5 space-y-1">
                        {b.items.map((it, j) => (
                          <li key={j}>{it}</li>
                        ))}
                      </ul>
                    );
                  }
                  return b.text ? <p key={idx}>{b.text}</p> : null;
                })}
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
};
