import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Calculator, Pause, Play, RotateCcw, Timer } from 'lucide-react';

type MiniToolTab = 'pomodoro' | 'calculator' | 'converter';

const POMODORO_PRESETS = [
  { id: 'focus', label: 'Tập trung 25p', seconds: 25 * 60 },
  { id: 'short', label: 'Nghỉ ngắn 5p', seconds: 5 * 60 },
  { id: 'long', label: 'Nghỉ dài 15p', seconds: 15 * 60 },
] as const;

const CURRENCY_RATES_TO_VND: Record<string, { label: string; rate: number }> = {
  VND: { label: 'VND (₫)', rate: 1 },
  USD: { label: 'USD ($)', rate: 25450 },
  EUR: { label: 'EUR (€)', rate: 27400 },
  JPY: { label: 'JPY (¥)', rate: 168 },
  KRW: { label: 'KRW (₩)', rate: 18.2 },
  GBP: { label: 'GBP (£)', rate: 32100 },
};

function safeEvalSimple(expr: string): string {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!/^[0-9+\-*/.()]+$/.test(cleaned)) return 'Lỗi';
  try {
    // Parse strictly arithmetic tokens without eval/Function injection risks
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/()])/g);
    if (!tokens) return 'Lỗi';
    let idx = 0;
    const parseExpr = (): number => {
      let left = parseTerm();
      while (tokens[idx] === '+' || tokens[idx] === '-') {
        const op = tokens[idx++];
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };
    const parseTerm = (): number => {
      let left = parseFactor();
      while (tokens[idx] === '*' || tokens[idx] === '/') {
        const op = tokens[idx++];
        const right = parseFactor();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };
    const parseFactor = (): number => {
      if (tokens[idx] === '-') {
        idx++;
        return -parseFactor();
      }
      if (tokens[idx] === '+') {
        idx++;
        return parseFactor();
      }
      if (tokens[idx] === '(') {
        idx++;
        const v = parseExpr();
        if (tokens[idx] === ')') idx++;
        return v;
      }
      const num = Number(tokens[idx++]);
      return Number.isFinite(num) ? num : NaN;
    };
    const result = parseExpr();
    if (!Number.isFinite(result)) return 'Lỗi';
    return String(Math.round(result * 1e8) / 1e8);
  } catch {
    return 'Lỗi';
  }
}

export const MiniToolsPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MiniToolTab>('pomodoro');

  // Pomodoro state
  const [presetId, setPresetId] = useState<'focus' | 'short' | 'long'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  // Calculator state
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('0');
  const [calcHistory, setCalcHistory] = useState<Array<{ expr: string; res: string }>>([]);

  // Converter state
  const [convAmount, setConvAmount] = useState('100');
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [toCurrency, setToCurrency] = useState('VND');
  const [unitType, setUnitType] = useState<'currency' | 'temp' | 'length'>('currency');
  const [tempC, setTempC] = useState('30');
  const [meters, setMeters] = useState('1000');

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (presetId === 'focus') setCompletedCount((c) => c + 1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, presetId]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const selectPreset = (id: 'focus' | 'short' | 'long', secsTotal: number) => {
    setPresetId(id);
    setSecondsLeft(secsTotal);
    setIsRunning(false);
  };

  const handleCalcPress = (key: string) => {
    if (key === 'C') {
      setCalcExpr('');
      setCalcResult('0');
      return;
    }
    if (key === '⌫') {
      setCalcExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '=') {
      if (!calcExpr.trim()) return;
      const res = safeEvalSimple(calcExpr);
      setCalcResult(res);
      if (res !== 'Lỗi') {
        setCalcHistory((prev) => [{ expr: calcExpr, res }, ...prev.slice(0, 5)]);
        setCalcExpr(res);
      }
      return;
    }
    setCalcExpr((prev) => prev + key);
  };

  const parsedAmount = Number(convAmount) || 0;
  const convertedCurrency =
    (parsedAmount * CURRENCY_RATES_TO_VND[fromCurrency].rate) /
    CURRENCY_RATES_TO_VND[toCurrency].rate;

  const parsedC = Number(tempC) || 0;
  const parsedMeters = Number(meters) || 0;

  return (
    <div className="space-y-4">
      {/* Tool Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
        {(
          [
            { id: 'pomodoro', label: 'Pomodoro', icon: Timer },
            { id: 'calculator', label: 'Máy tính', icon: Calculator },
            { id: 'converter', label: 'Đổi đơn vị', icon: ArrowLeftRight },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. POMODORO FOCUS TIMER */}
      {activeTab === 'pomodoro' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5">
            {POMODORO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p.id, p.seconds)}
                className={`px-2 py-1.5 rounded-xl text-[11px] font-medium border transition-colors ${
                  presetId === p.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="py-7 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center space-y-4">
            <div className="font-mono text-5xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {mins}:{secs}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setIsRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors"
              >
                {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isRunning ? 'Tạm dừng' : 'Bắt đầu'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = POMODORO_PRESETS.find((x) => x.id === presetId)!;
                  setSecondsLeft(p.seconds);
                  setIsRunning(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:opacity-90"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Đặt lại
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Phiên tập trung đã hoàn thành hôm nay: <strong className="text-slate-900 dark:text-white">{completedCount}</strong>
            </p>
          </div>
        </div>
      )}

      {/* 2. QUICK CALCULATOR */}
      {activeTab === 'calculator' && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-slate-900 text-right space-y-1">
            <div className="text-xs font-mono text-slate-400 min-h-[16px] truncate">
              {calcExpr || '0'}
            </div>
            <div className="text-2xl font-mono font-bold text-white truncate tabular-nums">
              {calcResult}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '⌫', '='].map(
              (k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleCalcPress(k)}
                  className={`h-10 rounded-xl font-mono text-sm font-semibold transition-colors ${
                    k === '='
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : ['÷', '×', '-', '+'].includes(k)
                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-500/25'
                      : k === 'C'
                      ? 'bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {k}
                </button>
              )
            )}
          </div>

          {calcHistory.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-medium text-slate-500">Lịch sử phép tính</p>
              {calcHistory.map((h, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setCalcExpr(h.res);
                    setCalcResult(h.res);
                  }}
                  className="w-full flex items-center justify-between text-xs font-mono px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  <span className="truncate">{h.expr}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">= {h.res}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. CURRENCY & UNIT CONVERTER */}
      {activeTab === 'converter' && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'currency', label: 'Tiền tệ' },
                { id: 'temp', label: 'Nhiệt độ' },
                { id: 'length', label: 'Độ dài' },
              ] as const
            ).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setUnitType(u.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                  unitType === u.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {u.label}
              </button>
            ))}
          </div>

          {unitType === 'currency' && (
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <input
                type="number"
                value={convAmount}
                onChange={(e) => setConvAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono focus:outline-none"
                placeholder="Nhập số tiền..."
              />
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <select
                  value={fromCurrency}
                  onChange={(e) => setFromCurrency(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  {Object.entries(CURRENCY_RATES_TO_VND).map(([code, meta]) => (
                    <option key={code} value={code}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setFromCurrency(toCurrency);
                    setToCurrency(fromCurrency);
                  }}
                  className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                  title="Đảo chiều"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </button>
                <select
                  value={toCurrency}
                  onChange={(e) => setToCurrency(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  {Object.entries(CURRENCY_RATES_TO_VND).map(([code, meta]) => (
                    <option key={code} value={code}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center">
                <p className="text-[11px] text-slate-500">Kết quả tham khảo</p>
                <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  {convertedCurrency.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}{' '}
                  {toCurrency}
                </p>
              </div>
            </div>
          )}

          {unitType === 'temp' && (
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <label className="text-xs text-slate-500 block">Nhập độ C (°C)</label>
              <input
                type="number"
                value={tempC}
                onChange={(e) => setTempC(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
              <div className="grid grid-cols-2 gap-2 text-center pt-1">
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <p className="text-[10px] text-slate-500">Độ F (°F)</p>
                  <p className="font-mono font-bold text-sm">
                    {((parsedC * 9) / 5 + 32).toFixed(1)}°F
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <p className="text-[10px] text-slate-500">Kelvin (K)</p>
                  <p className="font-mono font-bold text-sm">{(parsedC + 273.15).toFixed(2)} K</p>
                </div>
              </div>
            </div>
          )}

          {unitType === 'length' && (
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <label className="text-xs text-slate-500 block">Nhập mét (m)</label>
              <input
                type="number"
                value={meters}
                onChange={(e) => setMeters(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <p className="text-[10px] text-slate-500">km</p>
                  <p className="font-mono font-bold text-xs">{(parsedMeters / 1000).toFixed(3)}</p>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <p className="text-[10px] text-slate-500">feet</p>
                  <p className="font-mono font-bold text-xs">{(parsedMeters * 3.28084).toFixed(1)}</p>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <p className="text-[10px] text-slate-500">inch</p>
                  <p className="font-mono font-bold text-xs">{(parsedMeters * 39.3701).toFixed(1)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
