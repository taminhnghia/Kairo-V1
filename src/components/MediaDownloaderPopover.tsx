import React, { useEffect, useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  Film,
  Loader2,
  Music2,
  PictureInPicture2,
  Radio,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { formatBytesCompact, type DetectedMediaItem } from '../lib/powerTools';
import { getDesktopBridge, isElectronDesktop } from '../lib/desktopBridge';
import type { PipVideoState } from '../types/browser';

interface MediaDownloaderPopoverProps {
  open: boolean;
  activeUrl: string;
  activeTitle: string;
  activePartition: string;
  detectedMedia: DetectedMediaItem[];
  onClose: () => void;
  onOpenPip: (video: PipVideoState) => void;
  onClearDetected: () => void;
}

interface InspectedResult {
  pageUrl: string;
  title: string;
  platform?: string;
  youtubeId?: string;
  thumbnail?: string;
  items: Array<{
    url: string;
    title: string;
    type: 'video' | 'audio' | 'stream';
    mime?: string;
    quality?: string;
    platform?: string;
    thumbnail?: string;
  }>;
}

export const MediaDownloaderPopover: React.FC<MediaDownloaderPopoverProps> = ({
  open,
  activeUrl,
  activeTitle,
  activePartition,
  detectedMedia,
  onClose,
  onOpenPip,
  onClearDetected,
}) => {
  const isDesktop = isElectronDesktop();
  const [inspectUrl, setInspectUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [inspected, setInspected] = useState<InspectedResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [startedDownloadUrl, setStartedDownloadUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (/^https?:\/\//i.test(activeUrl)) {
      setInspectUrl(activeUrl);
      void runInspect(activeUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeUrl]);

  if (!open) return null;

  async function runInspect(targetUrl: string) {
    const clean = targetUrl.trim();
    if (!/^https?:\/\//i.test(clean)) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/media/inspect?url=${encodeURIComponent(clean)}`);
      const data = (await resp.json()) as InspectedResult & { ok?: boolean; error?: string };
      if (!resp.ok || data.ok === false) {
        setError(data.error || 'Không tìm thấy luồng video/âm thanh công khai trên đường dẫn này.');
        setInspected(null);
      } else {
        setInspected(data);
      }
    } catch {
      setError('Không thể quét media lúc này. Hãy thử lại sau.');
    } finally {
      setLoading(false);
    }
  }

  const handleDownload = async (url: string, title: string) => {
    const desktop = getDesktopBridge();
    if (desktop?.downloadUrl) {
      await desktop.downloadUrl(url, activePartition);
      setStartedDownloadUrl(url);
      window.setTimeout(() => setStartedDownloadUrl(null), 2000);
      return;
    }
    // Web mode safe anchor download trigger
    const a = document.createElement('a');
    a.href = url;
    a.download = title.replace(/[^a-z0-9._-]+/gi, '_').slice(0, 60) || 'kairo-media';
    a.rel = 'noopener noreferrer';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStartedDownloadUrl(url);
    window.setTimeout(() => setStartedDownloadUrl(null), 2000);
  };

  const handleCopy = (url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(url);
    window.setTimeout(() => setCopiedUrl(null), 1600);
  };

  // Merge sniffed Desktop network streams + server-inspected items without duplicates
  const combinedItems: Array<{
    url: string;
    title: string;
    type: 'video' | 'audio' | 'stream';
    quality?: string;
    sizeBytes?: number;
    platform?: string;
    source: 'sniffer' | 'inspector';
  }> = [];
  const seen = new Set<string>();

  for (const item of detectedMedia) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      combinedItems.push({
        url: item.url,
        title: item.title || activeTitle || 'Media Stream',
        type: item.type,
        quality: item.mime || item.quality,
        sizeBytes: item.sizeBytes,
        platform: item.platform,
        source: 'sniffer',
      });
    }
  }

  if (inspected?.items) {
    for (const item of inspected.items) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        combinedItems.push({
          url: item.url,
          title: item.title,
          type: item.type,
          quality: item.quality,
          platform: item.platform,
          source: 'inspector',
        });
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed top-20 right-4 sm:right-24 w-[390px] max-w-[calc(100vw-2rem)] max-h-[82vh] flex flex-col rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Clapperboard className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold">Tải Video / MP3 tích hợp</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tự động bắt luồng media trên trang hoặc dán link trực tiếp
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

        {/* Manual URL Inspector */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runInspect(inspectUrl);
          }}
          className="p-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={inspectUrl}
              onChange={(e) => setInspectUrl(e.target.value)}
              placeholder="Dán link YouTube, MP4, MP3 hoặc trang web..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-emerald-500/50 text-xs focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !inspectUrl.trim()}
            className="px-3 py-1.5 rounded-xl text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 inline-flex items-center gap-1 shrink-0"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Quét
          </button>
        </form>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* YouTube Quick PiP & Tools Card */}
          {inspected?.youtubeId && (
            <div className="rounded-xl border border-rose-200/80 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/10 p-3 flex items-center gap-3">
              {inspected.thumbnail && (
                <img
                  src={inspected.thumbnail}
                  alt={inspected.title}
                  referrerPolicy="no-referrer"
                  className="w-20 h-12 rounded-lg object-cover shrink-0 bg-slate-900"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-semibold truncate">{inspected.title}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenPip({
                        videoId: inspected.youtubeId!,
                        title: inspected.title,
                        sourceUrl: inspected.pageUrl,
                      });
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-rose-600 hover:bg-rose-500 text-white"
                  >
                    <PictureInPicture2 className="w-3 h-3" />
                    Xem nổi PiP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(inspected.pageUrl)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                  >
                    {copiedUrl === inspected.pageUrl ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Chép link
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              {error}
            </div>
          )}

          {/* Detected Streams List */}
          {combinedItems.length > 0 ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Tìm thấy {combinedItems.length} nguồn media
                </span>
                {detectedMedia.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearDetected}
                    className="text-[11px] text-slate-400 hover:text-rose-500"
                  >
                    Xóa danh sách bắt được
                  </button>
                )}
              </div>

              {combinedItems.map((item) => {
                const isDirectDownloadable =
                  item.type !== 'stream' && !/youtube\.com\/watch/i.test(item.url);
                return (
                  <div
                    key={item.url}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 flex items-center gap-2.5"
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        item.type === 'audio'
                          ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400'
                          : item.type === 'stream'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {item.type === 'audio' ? (
                        <Music2 className="w-4 h-4" />
                      ) : item.type === 'stream' ? (
                        <Radio className="w-4 h-4" />
                      ) : (
                        <Film className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {[
                          item.quality || (item.type === 'audio' ? 'MP3/Audio' : 'Video'),
                          formatBytesCompact(item.sizeBytes),
                          item.source === 'sniffer' ? 'Bắt trực tiếp' : item.platform,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(item.url)}
                        title="Sao chép link nguồn media"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700"
                      >
                        {copiedUrl === item.url ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isDirectDownloadable ? (
                        <button
                          type="button"
                          onClick={() => void handleDownload(item.url, item.title)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-emerald-600 hover:bg-emerald-500 text-white"
                        >
                          {startedDownloadUrl === item.url ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Download className="w-3 h-3" />
                          )}
                          {startedDownloadUrl === item.url ? 'Đang tải' : 'Tải'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCopy(item.url)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Chép M3U8
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            !loading && (
              <div className="py-6 text-center space-y-1.5">
                <Film className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Chưa phát hiện video/âm thanh trên trang này
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                  {isDesktop
                    ? 'Hãy bấm phát video/nhạc trên trang — Kairo sẽ tự động bắt luồng MP4, MP3, M3U8 ngay tại đây.'
                    : 'Dán link video trực tiếp (.mp4, .mp3, YouTube hoặc bài báo có video) vào ô trên để quét.'}
                </p>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
