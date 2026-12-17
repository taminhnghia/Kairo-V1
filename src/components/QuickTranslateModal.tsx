import React, { useEffect, useState } from 'react';
import { Check, Copy, Languages, Loader2, StickyNote, Volume2, X } from 'lucide-react';

interface QuickTranslateModalProps {
  sourceText: string | null;
  pageUrl: string;
  onClose: () => void;
  onSaveToNote: (title: string, content: string, sourceUrl: string) => void;
}

const VI_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export const QuickTranslateModal: React.FC<QuickTranslateModalProps> = ({
  sourceText,
  pageUrl,
  onClose,
  onSaveToNote,
}) => {
  const [targetLang, setTargetLang] = useState<'vi' | 'en'>('vi');
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!sourceText) return;
    const isVi = VI_RE.test(sourceText);
    const nextTarget: 'vi' | 'en' = isVi ? 'en' : 'vi';
    setTargetLang(nextTarget);
  }, [sourceText]);

  useEffect(() => {
    if (!sourceText) return;
    let cancelled = false;
    setLoading(true);
    setTranslated('');

    fetch(`/api/translate?text=${encodeURIComponent(sourceText)}&to=${targetLang}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { translated?: string } | null) => {
        if (!cancelled) {
          setTranslated(data?.translated || 'Không thể dịch đoạn văn bản này lúc này.');
        }
      })
      .catch(() => {
        if (!cancelled) setTranslated('Lỗi kết nối dịch vụ dịch.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sourceText, targetLang]);

  if (!sourceText) return null;

  const speak = (text: string, lang: 'vi' | 'en') => {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    window.speechSynthesis.speak(u);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Languages className="w-4 h-4" />
            </div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Dịch nhanh Việt ⇄ Anh
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTargetLang((t) => (t === 'vi' ? 'en' : 'vi'))}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              {targetLang === 'vi' ? 'Sang Tiếng Việt' : 'Sang Tiếng Anh'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-medium mb-1">
              Văn bản gốc
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-h-28 overflow-y-auto">
              {sourceText}
            </p>
          </div>

          <div className="rounded-xl bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/25 p-3">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[11px] uppercase tracking-wider text-sky-600 dark:text-sky-400 font-medium">
                Bản dịch ({targetLang === 'vi' ? 'Tiếng Việt' : 'English'})
              </p>
              {!loading && translated && (
                <button
                  type="button"
                  onClick={() => speak(translated, targetLang)}
                  title="Đọc phát âm"
                  className="p-1 rounded-md text-sky-600 dark:text-sky-400 hover:bg-sky-500/15"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {loading ? (
              <div className="flex items-center gap-2 py-3 text-xs text-sky-600 dark:text-sky-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang dịch tức thì...
              </div>
            ) : (
              <p className="text-sm text-slate-900 dark:text-white leading-relaxed max-h-40 overflow-y-auto">
                {translated}
              </p>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={loading || !translated}
            onClick={() => {
              onSaveToNote(
                'Bản dịch nhanh',
                `${sourceText}\n\n→ ${translated}`,
                pageUrl
              );
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <StickyNote className="w-3.5 h-3.5" />
            Lưu ghi chú
          </button>
          <button
            type="button"
            disabled={loading || !translated}
            onClick={() => {
              navigator.clipboard?.writeText(translated).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Đã sao chép' : 'Sao chép bản dịch'}
          </button>
        </div>
      </div>
    </div>
  );
};
