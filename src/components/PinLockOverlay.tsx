import React, { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck, Unlock } from 'lucide-react';
import { KairoLogo } from './KairoLogo';
import { BRAND_NAME } from '../lib/browserData';
import { StoredPinLock, verifyBrowserPin } from '../lib/pinLock';

interface PinLockOverlayProps {
  isLocked: boolean;
  storedPin: StoredPinLock | null;
  openTabCount: number;
  onUnlock: () => void;
}

export const PinLockOverlay: React.FC<PinLockOverlayProps> = ({
  isLocked,
  storedPin,
  openTabCount,
  onUnlock,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isLocked) {
      setPinInput('');
      setError(null);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isLocked]);

  if (!isLocked || !storedPin) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || checking) return;
    setChecking(true);
    setError(null);
    try {
      const ok = await verifyBrowserPin(pinInput.trim(), storedPin);
      if (ok) {
        setPinInput('');
        onUnlock();
      } else {
        setError('Mã PIN không chính xác. Vui lòng thử lại.');
        setPinInput('');
        inputRef.current?.focus();
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/92 backdrop-blur-2xl flex items-center justify-center p-6 select-none">
      <div className="w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-3xl p-7 shadow-2xl space-y-6 text-center">
        <div className="space-y-2.5">
          <div className="w-12 h-12 rounded-2xl mx-auto bg-slate-800 border border-slate-700 flex items-center justify-center">
            <KairoLogo className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-lg font-semibold text-white">
              {BRAND_NAME} đang được khóa
            </h1>
            <p className="text-xs text-slate-400">
              {openTabCount} tab đang mở và kho mật khẩu đã được ẩn an toàn.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ''));
                if (error) setError(null);
              }}
              placeholder="Nhập mã PIN để mở khóa"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-950 border border-slate-700 text-center text-base font-mono tracking-[0.35em] text-white placeholder:tracking-normal placeholder:text-xs placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={!pinInput.trim() || checking}
            className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Unlock className="w-4 h-4" />
            {checking ? 'Đang xác thực...' : 'Mở khóa trình duyệt'}
          </button>
        </form>

        <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400/90">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Xác thực cục bộ bằng SHA-256</span>
        </div>
      </div>
    </div>
  );
};
