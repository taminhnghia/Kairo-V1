import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, GripHorizontal, Maximize2, Minimize2, X } from 'lucide-react';
import { PipVideoState } from '../types/browser';

interface PipPlayerOverlayProps {
  video: PipVideoState | null;
  onExpandToTab: (url: string) => void;
  onClose: () => void;
}

export const PipPlayerOverlay: React.FC<PipPlayerOverlayProps> = ({
  video,
  onExpandToTab,
  onClose,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [pos, setPos] = useState<{ right: number; bottom: number }>({ right: 20, bottom: 20 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; right: number; bottom: number } | null>(null);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      setPos({
        right: Math.min(Math.max(12, start.right - dx), window.innerWidth - 340),
        bottom: Math.min(Math.max(12, start.bottom - dy), window.innerHeight - 220),
      });
    };
    const onUp = () => {
      setDragging(false);
      dragStartRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging]);

  if (!video) return null;

  return (
    <div
      style={{ right: pos.right, bottom: pos.bottom }}
      className={`fixed z-50 rounded-2xl overflow-hidden bg-slate-950 border border-slate-700/80 shadow-2xl transition-[width] duration-150 ${
        expanded ? 'w-[460px]' : 'w-[336px]'
      }`}
    >
      {/* Draggable Mini Header */}
      <div
        onPointerDown={(e) => {
          setDragging(true);
          dragStartRef.current = { x: e.clientX, y: e.clientY, right: pos.right, bottom: pos.bottom };
        }}
        className="px-2.5 py-1.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 cursor-move select-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-[11px] font-medium text-slate-100 truncate">
            {video.title}
          </span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Thu nhỏ khung' : 'Mở rộng khung'}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onExpandToTab(video.sourceUrl)}
            title="Mở lại trong tab chính"
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            title="Đóng trình phát nổi"
            className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Video Canvas */}
      <div className="relative aspect-video bg-black">
        {dragging && <div className="absolute inset-0 z-10 cursor-move" />}
        <iframe
          key={`pip-${video.videoId}`}
          title={video.title}
          src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0&modestbranding=1`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="w-full h-full border-0"
        />
      </div>
    </div>
  );
};
