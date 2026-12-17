import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Link2,
  Plus,
  ShoppingBag,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  cleanTrackingUrl,
  type DropShelfCategory,
  type DropShelfItem,
} from '../lib/powerTools';

interface DropShelfModalProps {
  open: boolean;
  items: DropShelfItem[];
  currentPageUrl: string;
  currentPageTitle: string;
  onClose: () => void;
  onAddItem: (item: Omit<DropShelfItem, 'id' | 'createdAtMs'>) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onOpenUrl: (url: string) => void;
}

const CATEGORY_TABS: Array<{ id: DropShelfCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'work', label: 'Công việc' },
  { id: 'shopping', label: 'Mua sắm' },
  { id: 'media', label: 'Ảnh & Media' },
];

export const DropShelfModal: React.FC<DropShelfModalProps> = ({
  open,
  items,
  currentPageUrl,
  currentPageTitle,
  onClose,
  onAddItem,
  onRemoveItem,
  onClearAll,
  onOpenUrl,
}) => {
  const [category, setCategory] = useState<DropShelfCategory>('all');
  const [dragOver, setDragOver] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [draftCat, setDraftCat] = useState<Exclude<DropShelfCategory, 'all'>>('work');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(
    () => (category === 'all' ? items : items.filter((i) => i.category === category)),
    [items, category]
  );

  if (!open) return null;

  const isWebPage = /^https?:\/\//i.test(currentPageUrl);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2200);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleAddImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const ratio = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/webp', 0.8);
          onAddItem({
            kind: 'image',
            title: file.name || 'Ảnh đã ghim',
            content: dataUrl,
            category: 'media',
          });
          flashNotice('Đã ghim ảnh vào kệ tạm!');
        }
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      Array.from(e.dataTransfer.files).slice(0, 5).forEach((f) => {
        if (f.type.startsWith('image/')) handleAddImageFile(f);
      });
      return;
    }

    const droppedUrl = e.dataTransfer.getData('text/uri-list').trim();
    const droppedText = e.dataTransfer.getData('text/plain').trim();
    if (droppedUrl && /^https?:\/\//i.test(droppedUrl)) {
      const { cleanUrl } = cleanTrackingUrl(droppedUrl);
      onAddItem({
        kind: 'link',
        title: droppedText && droppedText !== droppedUrl ? droppedText : cleanUrl,
        content: cleanUrl,
        category: draftCat,
      });
      flashNotice('Đã ghim liên kết sạch vào kệ!');
    } else if (droppedText) {
      const isUrl = /^https?:\/\//i.test(droppedText);
      onAddItem({
        kind: isUrl ? 'link' : 'text',
        title: isUrl ? droppedText : droppedText.slice(0, 48),
        content: isUrl ? cleanTrackingUrl(droppedText).cleanUrl : droppedText,
        category: draftCat,
      });
      flashNotice('Đã thả nội dung vào kệ tạm!');
    }
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const val = draftText.trim();
    if (!val) return;
    const isUrl = /^https?:\/\//i.test(val);
    const content = isUrl ? cleanTrackingUrl(val).cleanUrl : val;
    onAddItem({
      kind: isUrl ? 'link' : 'text',
      title: isUrl ? content.replace(/^https?:\/\//, '').slice(0, 48) : content.slice(0, 48),
      content,
      category: draftCat,
    });
    setDraftText('');
    flashNotice('Đã thêm vào kệ ghim tạm!');
  };

  const handlePinCurrentPage = () => {
    if (!isWebPage) return;
    const { cleanUrl } = cleanTrackingUrl(currentPageUrl);
    onAddItem({
      kind: 'link',
      title: currentPageTitle || cleanUrl,
      content: cleanUrl,
      sourceUrl: cleanUrl,
      category: draftCat,
    });
    flashNotice('Đã ghim trang hiện tại vào kệ!');
  };

  const handleOpenAllLinks = () => {
    const links = filtered.filter((i) => i.kind === 'link').slice(0, 8);
    links.forEach((l) => onOpenUrl(l.content));
    if (links.length > 0) onClose();
  };

  const linkCount = filtered.filter((i) => i.kind === 'link').length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`w-full max-w-md h-full bg-white dark:bg-slate-900 border-l shadow-2xl flex flex-col text-slate-900 dark:text-slate-100 transition-colors ${
          dragOver
            ? 'border-sky-500 ring-2 ring-inset ring-sky-500/40'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold truncate">
                Kệ Kéo-Thả Tạm (Drop Shelf)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Gom tạm ảnh, link, đoạn chữ từ nhiều tab mà không làm rác máy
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

        {/* Dropzone & Quick Pin */}
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
          <div
            className={`rounded-xl border-2 border-dashed p-3 text-center transition-colors ${
              dragOver
                ? 'border-sky-500 bg-sky-500/10'
                : 'border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60'
            }`}
          >
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Kéo thả ảnh, link hoặc đoạn chữ vào đây
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
              {isWebPage && (
                <button
                  type="button"
                  onClick={handlePinCurrentPage}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-sky-600 hover:bg-sky-700 text-white"
                >
                  <Plus className="w-3 h-3" />
                  Ghim trang đang mở
                </button>
              )}
              <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200">
                <Upload className="w-3 h-3" />
                Thêm ảnh từ máy
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) handleAddImageFile(f);
                  }}
                />
              </label>
            </div>
          </div>

          <form onSubmit={handleQuickAdd} className="flex items-center gap-1.5">
            <select
              value={draftCat}
              onChange={(e) => setDraftCat(e.target.value as Exclude<DropShelfCategory, 'all'>)}
              className="h-8 px-2 rounded-lg text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >
              <option value="work">Công việc</option>
              <option value="shopping">Mua sắm</option>
              <option value="media">Media</option>
            </select>
            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Dán link hoặc ghi chú nhanh..."
              className="flex-1 h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              className="h-8 px-3 rounded-lg text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90"
            >
              Ghim
            </button>
          </form>

          {notice && (
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{notice}</p>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto">
            {CATEGORY_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  category === t.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {linkCount > 1 && (
            <button
              type="button"
              onClick={handleOpenAllLinks}
              className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              Mở {linkCount} link
            </button>
          )}
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kệ tạm đang trống. Kéo thả ảnh, link sản phẩm hoặc đoạn chữ vào đây để gom gọn theo nhóm!
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {item.kind === 'image' ? (
                      <ImageIcon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    ) : item.kind === 'link' ? (
                      <Link2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    ) : (
                      <Type className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                    <span className="text-xs font-medium truncate">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.kind === 'link' && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenUrl(item.content);
                          onClose();
                        }}
                        title="Mở trong tab mới"
                        className="p-1 rounded-md text-slate-500 hover:text-sky-600 hover:bg-sky-500/10"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {item.kind !== 'image' && (
                      <button
                        type="button"
                        onClick={() => handleCopy(item.id, item.content)}
                        title="Sao chép"
                        className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      title="Xóa khỏi kệ"
                      className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {item.kind === 'image' ? (
                  <div className="space-y-1.5">
                    <img
                      src={item.content}
                      alt={item.title}
                      className="w-full max-h-40 object-contain rounded-lg bg-slate-200/60 dark:bg-slate-900"
                    />
                    <a
                      href={item.content}
                      download={item.title.endsWith('.png') ? item.title : `${item.title}.webp`}
                      className="inline-block text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      Tải ảnh này về máy
                    </a>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 break-all line-clamp-3">
                    {item.content}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs shrink-0">
            <span className="text-slate-500">{items.length} mục đang ghim</span>
            <button
              type="button"
              onClick={onClearAll}
              className="text-rose-600 dark:text-rose-400 hover:underline font-medium"
            >
              Dọn sạch kệ
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
