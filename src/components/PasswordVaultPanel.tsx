import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  AccentColor,
  PasswordCategory,
  PasswordVaultItem,
} from '../types/browser';
import {
  createKeyVerifier,
  decryptSecret,
  deriveVaultKey,
  encryptSecret,
  evaluatePasswordStrength,
  generateSalt,
  generateStrongPassword,
  verifyVaultKey,
} from '../lib/crypto';
import { ACCENT_THEMES, extractDomain } from '../lib/browserData';
import { VaultMeta } from '../hooks/useCloudSync';

interface PasswordVaultPanelProps {
  accentColor: AccentColor;
  isSignedIn: boolean;
  currentPageUrl: string;
  passwords: PasswordVaultItem[];
  vaultMeta: VaultMeta;
  vaultKey: CryptoKey | null;
  onSetVaultKey: (key: CryptoKey | null) => void;
  onSaveVaultMeta: (salt: string, verifier: string) => Promise<void>;
  onSavePassword: (item: {
    id?: string;
    siteName: string;
    domain: string;
    username: string;
    encryptedPassword: string;
    iv: string;
    category: PasswordCategory;
    strengthScore: number;
    notes?: string;
  }) => Promise<void>;
  onDeletePassword: (id: string) => Promise<void>;
}

const CATEGORY_LABELS: Record<PasswordCategory | 'all', string> = {
  all: 'Tất cả',
  work: 'Công việc',
  social: 'Mạng XH',
  finance: 'Tài chính',
  shopping: 'Mua sắm',
  other: 'Khác',
};

export const PasswordVaultPanel: React.FC<PasswordVaultPanelProps> = ({
  accentColor,
  isSignedIn,
  currentPageUrl,
  passwords,
  vaultMeta,
  vaultKey,
  onSetVaultKey,
  onSaveVaultMeta,
  onSavePassword,
  onDeletePassword,
}) => {
  const accent = ACCENT_THEMES[accentColor];
  const isInitialized = Boolean(vaultMeta.salt && vaultMeta.verifier);

  // Unlock / setup state
  const [masterInput, setMasterInput] = useState('');
  const [confirmMaster, setConfirmMaster] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Vault UI state
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PasswordCategory | 'all'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [revealedMap, setRevealedMap] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add credential form state
  const activeDomain = currentPageUrl.startsWith('http') ? extractDomain(currentPageUrl) : '';
  const [siteName, setSiteName] = useState('');
  const [domain, setDomain] = useState(activeDomain);
  const [username, setUsername] = useState('');
  const [plainPassword, setPlainPassword] = useState('');
  const [category, setCategory] = useState<PasswordCategory>('work');
  const [notes, setNotes] = useState('');
  const [genLength, setGenLength] = useState(18);
  const [genSymbols, setGenSymbols] = useState(true);

  const strength = useMemo(() => evaluatePasswordStrength(plainPassword), [plainPassword]);

  const healthStats = useMemo(() => {
    const weakCount = passwords.filter((p) => p.strengthScore < 55).length;
    const avgScore =
      passwords.length > 0
        ? Math.round(passwords.reduce((acc, p) => acc + p.strengthScore, 0) / passwords.length)
        : 100;
    return { weakCount, avgScore };
  }, [passwords]);

  const filteredPasswords = useMemo(() => {
    return passwords.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        item.siteName.toLowerCase().includes(q) ||
        item.domain.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q)
      );
    });
  }, [passwords, categoryFilter, searchTerm]);

  const handleSetupMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    if (masterInput.length < 6) {
      setUnlockError('Mật khẩu chính cần ít nhất 6 ký tự.');
      return;
    }
    if (masterInput !== confirmMaster) {
      setUnlockError('Mật khẩu xác nhận chưa trùng khớp.');
      return;
    }
    setBusy(true);
    try {
      const salt = generateSalt();
      const key = await deriveVaultKey(masterInput, salt);
      const verifier = await createKeyVerifier(key);
      await onSaveVaultMeta(salt, verifier);
      onSetVaultKey(key);
      setMasterInput('');
      setConfirmMaster('');
    } catch {
      setUnlockError('Không thể khởi tạo khóa mã hóa. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    if (!vaultMeta.salt || !vaultMeta.verifier) return;
    setBusy(true);
    try {
      const key = await deriveVaultKey(masterInput, vaultMeta.salt);
      const valid = await verifyVaultKey(key, vaultMeta.verifier);
      if (!valid) {
        setUnlockError('Mật khẩu chính không đúng.');
        return;
      }
      onSetVaultKey(key);
      setMasterInput('');
    } catch {
      setUnlockError('Không thể giải mã khóa bảo mật.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = () => {
    const generated = generateStrongPassword({
      length: genLength,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: genSymbols,
    });
    setPlainPassword(generated);
  };

  const handleAddCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultKey || !siteName.trim() || !username.trim() || !plainPassword) return;
    setBusy(true);
    try {
      const { cipherText, iv } = await encryptSecret(plainPassword, vaultKey);
      const cleanDomain = (domain.trim() || siteName.trim().toLowerCase().replace(/\s+/g, '') + '.com');
      await onSavePassword({
        siteName: siteName.trim(),
        domain: extractDomain(cleanDomain.includes('://') ? cleanDomain : `https://${cleanDomain}`),
        username: username.trim(),
        encryptedPassword: cipherText,
        iv,
        category,
        strengthScore: strength.score,
        notes: notes.trim(),
      });
      setSiteName('');
      setDomain(activeDomain);
      setUsername('');
      setPlainPassword('');
      setNotes('');
      setShowAddForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReveal = async (item: PasswordVaultItem) => {
    if (!vaultKey) return;
    if (revealedMap[item.id]) {
      setRevealedMap((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      return;
    }
    try {
      const plain = await decryptSecret(item.encryptedPassword, item.iv, vaultKey);
      setRevealedMap((prev) => ({ ...prev, [item.id]: plain }));
    } catch {
      setRevealedMap((prev) => ({ ...prev, [item.id]: '(Không thể giải mã)' }));
    }
  };

  const handleCopySecret = async (item: PasswordVaultItem, field: 'user' | 'pass') => {
    if (!vaultKey) return;
    let value = item.username;
    if (field === 'pass') {
      value =
        revealedMap[item.id] ||
        (await decryptSecret(item.encryptedPassword, item.iv, vaultKey));
    }
    await navigator.clipboard.writeText(value);
    const key = `${item.id}-${field}`;
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  // Locked or First-time Setup Screen
  if (!vaultKey) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {isInitialized ? 'Mở khóa Kho mật khẩu' : 'Thiết lập Kho mật khẩu mã hóa'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Mật khẩu được mã hóa trực tiếp trên thiết bị bằng chuẩn AES-256-GCM trước khi{' '}
            {isSignedIn ? 'đồng bộ lên tài khoản đám mây' : 'lưu trữ cục bộ'}. Khóa chính không bao giờ rời khỏi máy của bạn.
          </p>
        </div>

        <form
          onSubmit={isInitialized ? handleUnlockVault : handleSetupMaster}
          className="space-y-3"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {isInitialized ? 'Nhập mật khẩu chính' : 'Tạo mật khẩu chính (tối thiểu 6 ký tự)'}
            </label>
            <input
              type="password"
              value={masterInput}
              onChange={(e) => setMasterInput(e.target.value)}
              placeholder="••••••••••••"
              className="w-full h-10 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              required
            />
          </div>

          {!isInitialized && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Xác nhận mật khẩu chính
              </label>
              <input
                type="password"
                value={confirmMaster}
                onChange={(e) => setConfirmMaster(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-10 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          )}

          {unlockError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{unlockError}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className={`w-full h-10 rounded-lg text-xs font-medium text-white inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${accent.bgSolid} ${accent.bgSolidHover}`}
          >
            <Unlock className="w-4 h-4" />
            {busy
              ? 'Đang xử lý khóa AES-256...'
              : isInitialized
              ? 'Mở khóa kho'
              : 'Khởi tạo kho bảo mật'}
          </button>
        </form>
      </div>
    );
  }

  // Unlocked Vault View
  return (
    <div className="space-y-4">
      {/* Health summary & quick actions */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span className="font-semibold text-slate-900 dark:text-white">
            {passwords.length} tài khoản
          </span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className={healthStats.weakCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
            {healthStats.weakCount > 0
              ? `${healthStats.weakCount} mật khẩu yếu`
              : `Độ an toàn ${healthStats.avgScore}%`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setDomain(activeDomain);
              setShowAddForm((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white ${accent.bgSolid} ${accent.bgSolidHover}`}
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm
          </button>
          <button
            type="button"
            onClick={() => {
              setRevealedMap({});
              onSetVaultKey(null);
            }}
            title="Khóa ngay kho mật khẩu"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Add Credential Form + Strong Generator */}
      {showAddForm && (
        <form
          onSubmit={handleAddCredential}
          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="Tên dịch vụ (vd: GitHub)"
              className="h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              required
            />
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="Tên miền (vd: github.com)"
              className="h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
            />
          </div>

          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Email hoặc tên đăng nhập"
            className="w-full h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
            required
          />

          <div className="space-y-1.5">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={plainPassword}
                onChange={(e) => setPlainPassword(e.target.value)}
                placeholder="Mật khẩu (tự nhập hoặc tạo ngẫu nhiên)"
                className="flex-1 h-9 px-2.5 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                required
              />
              <button
                type="button"
                onClick={handleGenerate}
                title="Tạo mật khẩu mạnh ngẫu nhiên"
                className="px-2.5 h-9 rounded-lg text-xs font-medium bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300/70 dark:hover:bg-slate-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Tạo mạnh
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1">
                  Độ dài: <span className="font-mono">{genLength}</span>
                  <input
                    type="range"
                    min={12}
                    max={30}
                    value={genLength}
                    onChange={(e) => setGenLength(Number(e.target.value))}
                    className="w-16 accent-blue-600"
                  />
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={genSymbols}
                    onChange={(e) => setGenSymbols(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  Ký tự đặc biệt
                </label>
              </div>
              <span
                className={`font-medium ${
                  strength.level === 'strong'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : strength.level === 'fair'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {strength.label}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PasswordCategory)}
              className="h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            >
              <option value="work">Công việc</option>
              <option value="social">Mạng xã hội</option>
              <option value="finance">Tài chính</option>
              <option value="shopping">Mua sắm</option>
              <option value="other">Khác</option>
            </select>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ghi chú ngắn (tùy chọn)"
              className="h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium text-white ${accent.bgSolid} ${accent.bgSolidHover}`}
            >
              Mã hóa & Lưu
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo trang web hoặc tài khoản..."
            className="w-full h-9 pl-8 pr-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {(Object.keys(CATEGORY_LABELS) as Array<PasswordCategory | 'all'>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Password List */}
      {filteredPasswords.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          <ShieldCheck className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Chưa có mật khẩu nào phù hợp
          </p>
          <p className="text-[11px] text-slate-500">
            Nhấn “Thêm” để lưu tài khoản được mã hóa AES-256-GCM.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
          {filteredPasswords.map((item) => {
            const revealed = revealedMap[item.id];
            return (
              <div key={item.id} className="py-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {item.siteName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.domain} · {CATEGORY_LABELS[item.category]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePassword(item.id)}
                    title="Xóa tài khoản"
                    className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-950 rounded-lg px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-800">
                  <span className="truncate text-slate-700 dark:text-slate-300">
                    {item.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopySecret(item, 'user')}
                    className="text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0"
                    title="Sao chép tài khoản"
                  >
                    {copiedKey === `${item.id}-user` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-950 rounded-lg px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-800">
                  <span className="font-mono truncate text-slate-800 dark:text-slate-200">
                    {revealed || '••••••••••••••'}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleReveal(item)}
                      className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      title={revealed ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopySecret(item, 'pass')}
                      className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      title="Sao chép mật khẩu"
                    >
                      {copiedKey === `${item.id}-pass` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
