import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardList,
  ClipboardPaste,
  Copy,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ClipboardEntry, SnippetItem } from '../lib/powerTools';
import { isElectronDesktop } from '../lib/desktopBridge';

interface SnippetsVaultModalProps {
  open: boolean;
  snippets: SnippetItem[];
  clipboardHistory: ClipboardEntry[];
  onClose: () => void;
  onAddSnippet: (input: {
    shortcut: string;
    title: string;
    content: string;
    category: SnippetItem['category'];
  }) => void;
  onDeleteSnippet: (id: string) => void;
  onClearClipboardHistory: () => void;
  onCaptureClipboardNow: () => Promise<void>;
  onInsertIntoPage: (text: string) => void;
}

const CATEGORY_LABELS: Record<SnippetItem['category'], string> = {
  reply: 'Trả lời nhanh',
  work: 'Công việc',
  contact: 'Liên hệ / TK',
  code: 'Mã / Lệnh',
};

export const SnippetsVaultModal: React.FC<SnippetsVaultModalProps> = ({
  open,
  snippets,
  clipboardHistory,
  onClose,
  onAddSnippet,
  onDeleteSnippet,
  onClearClipboardHistory,
  onCaptureClipboardNow,
  onInsertIntoPage,
}) => {
  const isDesktop = isElectronDesktop();
  const [tab, setTab] = useState<'snippets' | 'clipboard'>('snippets');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [shortcut, setShortcut] = useState('/');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<SnippetItem['category']>('reply');
  const [feedbackId, setFeedbackId] = useState<string | null>(null);

  const filteredSnippets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter(
      (s) =>
        s.shortcut.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q)
    );
  }, [snippets, query]);

  const filteredClipboard = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clipboardHistory;
    return clipboardHistory.filter((c) => c.text.toLowerCase().includes(q));
  }, [clipboardHistory, query]);

  if (!open) return null;

  const triggerCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setFeedbackId(`copy-${id}`);
    window.setTimeout(() => setFeedbackId(null), 1500);
  };

  const triggerInsert = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    onInsertIntoPage(text);
    setFeedbackId(`ins-${id}`);
    window.setTimeout(() => {
      setFeedbackId(null);
      onClose();
    }, 350);
  };

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const cleanShort = shortcut.trim().startsWith('/')
      ? shortcut.trim()
      : `/${shortcut.trim() || 'mau'}`;
    onAddSnippet({
      shortcut: cleanShort,
      title: title.trim(),
      content: content.trim(),
      category,
    });
    setShortcut('/');
    setTitle('');
    setContent('');
    setAdding(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold">
                Kho Clipboard & Mẫu văn bản nhanh
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Phím tắt <span className="font-mono">Alt + V</span> — Dán nhanh mẫu tin nhắn, MST, STK ngân hàng vào mọi web
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs + Search */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab('snippets')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                tab === 'snippets'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Mẫu nhanh ({snippets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('clipboard')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                tab === 'clipboard'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Lịch sử Clipboard ({clipboardHistory.length})
            </button>
          </div>

          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm /chao, /mst, /bank hoặc nội dung..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          {tab === 'snippets' ? (
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm mẫu
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onCaptureClipboardNow()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Lưu mục đang copy
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'snippets' && adding && (
            <form
              onSubmit={handleSaveNew}
              className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/50 dark:bg-sky-500/10 p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={shortcut}
                  onChange={(e) => setShortcut(e.target.value)}
                  placeholder="/phimtat"
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tên mẫu (VD: STK Vietcombank)"
                  required
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SnippetItem['category'])}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="reply">Trả lời nhanh</option>
                  <option value="work">Công việc</option>
                  <option value="contact">Liên hệ / TK</option>
                  <option value="code">Mã / Lệnh</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nội dung văn bản muốn dán nhanh..."
                required
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white"
                >
                  Lưu mẫu văn bản
                </button>
              </div>
            </form>
          )}

          {tab === 'snippets' &&
            (filteredSnippets.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredSnippets.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 font-mono text-[11px] font-semibold">
                            {item.shortcut}
                          </span>
                          <span className="text-xs font-semibold truncate">{item.title}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {CATEGORY_LABELS[item.category]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-3 leading-relaxed">
                        {item.content}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => onDeleteSnippet(item.id)}
                        title="Xóa mẫu"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => triggerCopy(item.id, item.content)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          {feedbackId === `copy-${item.id}` ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {feedbackId === `copy-${item.id}` ? 'Đã chép' : 'Chép'}
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerInsert(item.id, item.content)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-sky-600 hover:bg-sky-500 text-white"
                        >
                          {feedbackId === `ins-${item.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          {isDesktop ? 'Dán vào web' : 'Chép & Đóng'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">
                Không tìm thấy mẫu văn bản phù hợp.
              </div>
            ))}

          {tab === 'clipboard' && (
            <div className="space-y-2">
              {clipboardHistory.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">
                    Tự động lưu những đoạn bạn sao chép trong Kairo
                  </span>
                  <button
                    type="button"
                    onClick={onClearClipboardHistory}
                    className="text-[11px] text-rose-500 hover:underline"
                  >
                    Xóa toàn bộ lịch sử
                  </button>
                </div>
              )}

              {filteredClipboard.length > 0 ? (
                filteredClipboard.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap line-clamp-3">
                        {entry.text}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(entry.copiedAtMs).toLocaleTimeString('vi-VN')}
                        {entry.sourceDomain ? ` · ${entry.sourceDomain}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => triggerCopy(entry.id, entry.text)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700"
                        title="Sao chép lại"
                      >
                        {feedbackId === `copy-${entry.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerInsert(entry.id, entry.text)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-sky-600 hover:bg-sky-500 text-white"
                      >
                        <Sparkles className="w-3 h-3" />
                        Dán
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center space-y-1.5">
                  <ClipboardList className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Chưa có lịch sử Clipboard
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Sao chép văn bản bất kỳ hoặc bấm "Lưu mục đang copy" ở góc trên để ghim vào kho.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
