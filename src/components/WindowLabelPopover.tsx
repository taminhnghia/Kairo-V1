import React, { useState } from 'react';
import { AppWindow, Check, Plus, Tag, X } from 'lucide-react';
import type { AccentColor } from '../types/browser';
import { getInitials, PROFILE_COLORS } from '../lib/profiles';

const COLOR_HEX_MAP: Record<AccentColor, string> = {
  blue: '#2563EB',
  emerald: '#059669',
  amber: '#D97706',
  rose: '#E11D48',
  slate: '#334155',
};

const QUICK_PRESETS = [
  'Công việc chính',
  'Kế toán NexoERP',
  'Roar Coffee',
  'VinaOffice',
  'Chạy Ads / Marketing',
  'Giải trí & YouTube',
];

/**
 * Generates a crisp 32x32 PNG data URL badge with rounded circle + initials
 * for Windows Taskbar overlay icon (`BrowserWindow.setOverlayIcon`).
 */
export function buildTaskbarBadgeDataUrl(label: string, color: AccentColor): string | null {
  const clean = label.trim();
  if (!clean || typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const hex = COLOR_HEX_MAP[color] || '#2563EB';
    ctx.beginPath();
    ctx.arc(16, 16, 15, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    const initials = getInitials(clean).slice(0, 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, 16, 17);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

interface WindowLabelPopoverProps {
  open: boolean;
  label: string;
  color: AccentColor;
  isDesktop: boolean;
  onClose: () => void;
  onSave: (label: string, color: AccentColor) => void;
  onOpenNewWindow: (newWinLabel?: string) => void;
}

export const WindowLabelPopover: React.FC<WindowLabelPopoverProps> = ({
  open,
  label,
  color,
  isDesktop,
  onClose,
  onSave,
  onOpenNewWindow,
}) => {
  const [draftLabel, setDraftLabel] = useState(label);
  const [draftColor, setDraftColor] = useState<AccentColor>(color);

  React.useEffect(() => {
    if (open) {
      setDraftLabel(label);
      setDraftColor(color);
    }
  }, [open, label, color]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draftLabel.trim(), draftColor);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed top-11 left-3 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl p-4 space-y-3.5 text-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Tag className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                Chú thích cửa sổ (Taskbar)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hiển thị tên & huy hiệu màu trên thanh Taskbar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            placeholder="VD: Kế toán NexoERP, Shopee Shop 1..."
            maxLength={36}
            autoFocus
            className="w-full h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />

          <div className="flex flex-wrap gap-1.5">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDraftLabel(preset)}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Màu huy hiệu Taskbar
            </span>
            <div className="flex items-center gap-1.5">
              {PROFILE_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setDraftColor(c.id)}
                  title={c.label}
                  className={`w-5 h-5 rounded-full ${c.bg} flex items-center justify-center transition-transform ${
                    draftColor === c.id
                      ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {draftColor === c.id && <Check className="w-3 h-3 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {label ? (
              <button
                type="button"
                onClick={() => {
                  onSave('', draftColor);
                  onClose();
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
              >
                Xóa chú thích
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white transition-colors"
            >
              Áp dụng ngay
            </button>
          </div>
        </form>

        {isDesktop && (
          <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onOpenNewWindow(draftLabel.trim() || undefined);
                onClose();
              }}
              className="w-full px-3 py-2 rounded-xl flex items-center justify-between bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium transition-colors"
            >
              <span className="flex items-center gap-2">
                <AppWindow className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                Mở thêm cửa sổ Kairo mới
              </span>
              <Plus className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
