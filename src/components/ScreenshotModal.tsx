import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Check,
  Copy,
  Download,
  Eraser,
  Pencil,
  RotateCcw,
  Square,
  StickyNote,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { getDesktopBridge } from '../lib/desktopBridge';

interface ScreenshotModalProps {
  dataUrl: string | null;
  pageTitle: string;
  pageUrl: string;
  onClose: () => void;
  onSaveToNote: (title: string, content: string, sourceUrl: string) => void;
}

type DrawTool = 'arrow' | 'rect' | 'pen' | 'blur' | 'text';

interface StrokeOp {
  tool: DrawTool;
  color: string;
  lineWidth: number;
  points: Array<{ x: number; y: number }>;
  text?: string;
}

const COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#0ea5e9', '#ffffff', '#0f172a'];

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth: number
) {
  const headLen = Math.max(14, lineWidth * 4);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function pixelateRegion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const rx = Math.max(0, Math.floor(Math.min(x, x + w)));
  const ry = Math.max(0, Math.floor(Math.min(y, y + h)));
  const rw = Math.min(ctx.canvas.width - rx, Math.ceil(Math.abs(w)));
  const rh = Math.min(ctx.canvas.height - ry, Math.ceil(Math.abs(h)));
  if (rw < 4 || rh < 4) return;
  const blockSize = Math.max(10, Math.round(Math.min(ctx.canvas.width, ctx.canvas.height) / 70));
  try {
    const imgData = ctx.getImageData(rx, ry, rw, rh);
    const data = imgData.data;
    for (let py = 0; py < rh; py += blockSize) {
      for (let px = 0; px < rw; px += blockSize) {
        const idx = (py * rw + px) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        for (let by = 0; by < blockSize && py + by < rh; by++) {
          for (let bx = 0; bx < blockSize && px + bx < rw; bx++) {
            const bIdx = ((py + by) * rw + (px + bx)) * 4;
            data[bIdx] = r;
            data[bIdx + 1] = g;
            data[bIdx + 2] = b;
            data[bIdx + 3] = a;
          }
        }
      }
    }
    ctx.putImageData(imgData, rx, ry);
  } catch {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.restore();
  }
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
  const [tool, setTool] = useState<DrawTool>('arrow');
  const [color, setColor] = useState<string>('#ef4444');
  const [ops, setOps] = useState<StrokeOp[]>([]);
  const [activeOp, setActiveOp] = useState<StrokeOp | null>(null);
  const [pendingText, setPendingText] = useState<{ x: number; y: number } | null>(null);
  const [textDraft, setTextDraft] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);

  const renderCanvas = useCallback(
    (allOps: StrokeOp[], previewOp: StrokeOp | null) => {
      const canvas = canvasRef.current;
      const img = baseImageRef.current;
      if (!canvas || !img) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const list = previewOp ? [...allOps, previewOp] : allOps;
      for (const op of list) {
        if (op.points.length === 0) continue;
        const p0 = op.points[0];
        const pLast = op.points[op.points.length - 1];

        if (op.tool === 'blur') {
          pixelateRegion(ctx, p0.x, p0.y, pLast.x - p0.x, pLast.y - p0.y);
          if (previewOp === op) {
            ctx.save();
            ctx.strokeStyle = '#38bdf8';
            ctx.setLineDash([6, 4]);
            ctx.lineWidth = 2;
            ctx.strokeRect(p0.x, p0.y, pLast.x - p0.x, pLast.y - p0.y);
            ctx.restore();
          }
        } else if (op.tool === 'rect') {
          ctx.save();
          ctx.strokeStyle = op.color;
          ctx.lineWidth = op.lineWidth;
          ctx.lineJoin = 'round';
          ctx.strokeRect(p0.x, p0.y, pLast.x - p0.x, pLast.y - p0.y);
          ctx.restore();
        } else if (op.tool === 'arrow') {
          drawArrow(ctx, p0.x, p0.y, pLast.x, pLast.y, op.color, op.lineWidth);
        } else if (op.tool === 'pen') {
          ctx.save();
          ctx.strokeStyle = op.color;
          ctx.lineWidth = op.lineWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < op.points.length; i++) {
            ctx.lineTo(op.points[i].x, op.points[i].y);
          }
          ctx.stroke();
          ctx.restore();
        } else if (op.tool === 'text' && op.text) {
          ctx.save();
          const fontSize = Math.max(18, Math.round(canvas.width / 42));
          ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
          const metrics = ctx.measureText(op.text);
          const padX = 10;
          const padY = 6;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.fillRect(p0.x - padX, p0.y - fontSize - padY / 2, metrics.width + padX * 2, fontSize + padY * 2);
          ctx.fillStyle = op.color;
          ctx.fillText(op.text, p0.x, p0.y);
          ctx.restore();
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!dataUrl) return;
    setOps([]);
    setActiveOp(null);
    setPendingText(null);
    setSavedNotice(null);

    const img = new Image();
    img.onload = () => {
      baseImageRef.current = img;
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = img.naturalWidth || 1280;
        canvas.height = img.naturalHeight || 720;
        renderCanvas([], null);
      }
    };
    img.src = dataUrl;
  }, [dataUrl, renderCanvas]);

  useEffect(() => {
    renderCanvas(ops, activeOp);
  }, [ops, activeOp, renderCanvas]);

  if (!dataUrl) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (tool === 'text') {
      setPendingText(pt);
      setTextDraft('');
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvas = canvasRef.current;
    const baseWidth = Math.max(3, Math.round((canvas?.width || 1200) / 300));
    setActiveOp({
      tool,
      color,
      lineWidth: baseWidth,
      points: [pt],
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeOp) return;
    const pt = getCanvasPoint(e);
    setActiveOp((prev) => {
      if (!prev) return null;
      if (prev.tool === 'pen') {
        return { ...prev, points: [...prev.points, pt] };
      }
      return { ...prev, points: [prev.points[0], pt] };
    });
  };

  const handlePointerUp = () => {
    if (!activeOp) return;
    if (activeOp.points.length >= 2) {
      setOps((prev) => [...prev, activeOp]);
    }
    setActiveOp(null);
  };

  const commitText = () => {
    if (pendingText && textDraft.trim()) {
      setOps((prev) => [
        ...prev,
        {
          tool: 'text',
          color,
          lineWidth: 4,
          points: [pendingText],
          text: textDraft.trim(),
        },
      ]);
    }
    setPendingText(null);
    setTextDraft('');
  };

  const getExportDataUrl = () => {
    const canvas = canvasRef.current;
    if (canvas && baseImageRef.current) {
      try {
        return canvas.toDataURL('image/png');
      } catch {
        return dataUrl;
      }
    }
    return dataUrl;
  };

  const handleCopy = async () => {
    const finalUrl = getExportDataUrl();
    const bridge = getDesktopBridge();
    if (bridge?.copyImageDataUrl) {
      const res = await bridge.copyImageDataUrl(finalUrl);
      if (res.ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
        return;
      }
    }
    try {
      const resp = await fetch(finalUrl);
      const blob = await resp.blob();
      if (navigator.clipboard && 'write' in navigator.clipboard) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      setSavedNotice('Trình duyệt web không hỗ trợ sao chép ảnh trực tiếp — hãy bấm Lưu ảnh PNG.');
    }
  };

  const handleDownload = async () => {
    const finalUrl = getExportDataUrl();
    const safeName = (pageTitle || 'kairo-capture')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    const filename = `${safeName || 'kairo'}-${Date.now()}.png`;

    const bridge = getDesktopBridge();
    if (bridge?.saveImageDataUrl) {
      const res = await bridge.saveImageDataUrl(finalUrl, filename);
      if (res.ok) {
        setSavedNotice('Đã lưu ảnh chụp có chú thích về máy thành công!');
      }
      return;
    }
    const a = document.createElement('a');
    a.href = finalUrl;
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
      `Đã chụp & chú thích trang ${pageTitle || pageUrl} lúc ${stamp}.\nNguồn: ${pageUrl}`,
      pageUrl
    );
    setSavedNotice('Đã lưu ghi chú kèm đường dẫn trang web!');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                Chụp màn hình & Chú thích Pro
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Kéo chuột trực tiếp lên ảnh để vẽ mũi tên, khoanh vùng hoặc làm mờ thông tin nhạy cảm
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

        {/* Annotation Toolbar */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'arrow', label: 'Mũi tên', icon: ArrowUpRight },
                { id: 'rect', label: 'Khoanh vùng', icon: Square },
                { id: 'pen', label: 'Bút vẽ', icon: Pencil },
                { id: 'blur', label: 'Làm mờ che', icon: Eraser },
                { id: 'text', label: 'Chữ', icon: Type },
              ] as Array<{ id: DrawTool; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((t) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTool(t.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                    active
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-800">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  title={`Chọn màu ${c}`}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    color === c
                      ? 'scale-115 ring-2 ring-sky-500 border-white'
                      : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={ops.length === 0}
              onClick={() => setOps((prev) => prev.slice(0, -1))}
              title="Hoàn tác nét vừa vẽ"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Hoàn tác
            </button>
            <button
              type="button"
              disabled={ops.length === 0}
              onClick={() => setOps([])}
              title="Xóa toàn bộ nét vẽ"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Gốc
            </button>
          </div>
        </div>

        {/* Inline Text Input Bar when placing Text annotation */}
        {pendingText && (
          <div className="px-4 py-2 bg-sky-50 dark:bg-sky-950/40 border-b border-sky-200 dark:border-sky-800 flex items-center gap-2">
            <Type className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <input
              type="text"
              autoFocus
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitText();
                if (e.key === 'Escape') setPendingText(null);
              }}
              placeholder="Nhập chữ chú thích rồi nhấn Enter..."
              className="flex-1 bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={commitText}
              className="px-3 py-1 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700"
            >
              Đặt chữ
            </button>
            <button
              type="button"
              onClick={() => setPendingText(null)}
              className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:text-slate-800"
            >
              Hủy
            </button>
          </div>
        )}

        {/* Interactive Canvas Area */}
        <div className="p-4 bg-slate-100 dark:bg-slate-950 overflow-auto flex-1 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="max-w-full max-h-[56vh] rounded-xl border border-slate-200 dark:border-slate-800 shadow-lg cursor-crosshair touch-none"
          />
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 min-h-4">
            {savedNotice || (ops.length > 0 ? `Đã thêm ${ops.length} chú thích lên ảnh` : '')}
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
              {copied ? 'Đã sao chép ảnh' : 'Sao chép gửi ngay'}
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
