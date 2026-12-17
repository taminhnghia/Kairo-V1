import React, { useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AccentColor } from '../types/browser';
import {
  type BrowserProfile,
  getInitials,
  getProfileColorClass,
  PROFILE_COLORS,
} from '../lib/profiles';

interface ProfileHubPopoverProps {
  open: boolean;
  profiles: BrowserProfile[];
  activeProfile: BrowserProfile;
  user: User | null;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  authError: string | null;
  hasPin: boolean;
  onClose: () => void;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (input: { name: string; subtitle: string; color: AccentColor }) => void;
  onUpdateProfile: (profileId: string, patch: Partial<Pick<BrowserProfile, 'name' | 'subtitle' | 'color'>>) => void;
  onDeleteProfile: (profileId: string) => void;
  onSignInGoogle: () => Promise<void>;
  onSwitchGoogleAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenSettings: () => void;
  onOpenPasswords: () => void;
  onOpenIncognito: () => void;
  onTriggerLock: () => void;
}

export const ProfileHubPopover: React.FC<ProfileHubPopoverProps> = ({
  open,
  profiles,
  activeProfile,
  user,
  syncStatus,
  authError,
  hasPin,
  onClose,
  onSelectProfile,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onSignInGoogle,
  onSwitchGoogleAccount,
  onSignOut,
  onOpenSettings,
  onOpenPasswords,
  onOpenIncognito,
  onTriggerLock,
}) => {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [subtitleInput, setSubtitleInput] = useState('');
  const [colorInput, setColorInput] = useState<AccentColor>('blue');
  const [busyAuth, setBusyAuth] = useState(false);

  if (!open) return null;

  const otherProfiles = profiles.filter((p) => p.id !== activeProfile.id);

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nameInput.trim();
    if (!clean) return;
    onCreateProfile({
      name: clean,
      subtitle: subtitleInput.trim() || 'Hồ sơ độc lập (tách riêng cookie)',
      color: colorInput,
    });
    setNameInput('');
    setSubtitleInput('');
    setColorInput('blue');
    setCreating(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    const clean = nameInput.trim();
    if (!clean) return;
    onUpdateProfile(editingId, {
      name: clean,
      subtitle: subtitleInput.trim(),
      color: colorInput,
    });
    setEditingId(null);
  };

  const startEditing = (prof: BrowserProfile) => {
    setCreating(false);
    setEditingId(prof.id);
    setNameInput(prof.name);
    setSubtitleInput(prof.subtitle);
    setColorInput(prof.color);
  };

  const runAuth = async (fn: () => Promise<void>) => {
    setBusyAuth(true);
    try {
      await fn();
    } finally {
      setBusyAuth(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed top-22 right-3 w-[340px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
        {/* Active Profile Hero Header */}
        <div className="p-4 bg-slate-50/90 dark:bg-slate-950/70 border-b border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={activeProfile.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover ring-2 ring-sky-500/40 shrink-0"
                />
              ) : (
                <div
                  className={`w-11 h-11 rounded-full ${getProfileColorClass(
                    activeProfile.color
                  )} text-white font-display font-bold text-sm flex items-center justify-center shrink-0`}
                >
                  {activeProfile.avatarText || getInitials(activeProfile.name)}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {activeProfile.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => startEditing(activeProfile)}
                    title="Đổi tên & màu hồ sơ"
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {user?.email || activeProfile.subtitle}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {user ? (
                    <>
                      <Cloud className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        {syncStatus === 'syncing' ? 'Đang đồng bộ...' : 'Đã đồng bộ đám mây'}
                      </span>
                    </>
                  ) : (
                    <>
                      <CloudOff className="w-3 h-3 shrink-0" />
                      <span>Hồ sơ cục bộ · Tách riêng cookie</span>
                    </>
                  )}
                  {activeProfile.proxy?.enabled && activeProfile.proxy.host && (
                    <span className="px-1.5 py-0.2 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono font-semibold">
                      Proxy
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Auth Error Notice */}
          {authError && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 bg-rose-500/10 rounded-lg px-2.5 py-1.5">
              {authError}
            </p>
          )}

          {/* Google Account Primary Controls */}
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => void runAuth(onSwitchGoogleAccount)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busyAuth ? 'animate-spin' : ''}`} />
                  Đổi tài khoản Google
                </button>
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => void runAuth(onSignOut)}
                  title="Đăng xuất tài khoản Google"
                  className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busyAuth}
                onClick={() => void runAuth(onSignInGoogle)}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white transition-colors disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                {busyAuth ? 'Đang mở chọn tài khoản...' : 'Đăng nhập & Chọn tài khoản Google'}
              </button>
            )}
          </div>

          {/* Quick 3-Action Row (Passwords, PIN Lock, Settings) */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                onOpenPasswords();
                onClose();
              }}
              className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              Mật khẩu
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerLock();
                onClose();
              }}
              className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Lock className={`w-3.5 h-3.5 ${hasPin ? 'text-amber-500' : 'text-slate-500'}`} />
              {hasPin ? 'Khóa PIN' : 'Tạo PIN'}
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onClose();
              }}
              className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              Cài đặt
            </button>
          </div>
        </div>

        {/* Create or Edit Profile Inline Form */}
        {(creating || editingId) && (
          <form
            onSubmit={creating ? handleSaveNew : handleSaveEdit}
            className="p-3.5 bg-sky-50/50 dark:bg-sky-500/5 border-b border-slate-200 dark:border-slate-800 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                {creating ? 'Tạo hồ sơ duyệt web mới' : 'Chỉnh sửa hồ sơ'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditingId(null);
                }}
                className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Hủy
              </button>
            </div>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Tên hồ sơ (VD: Shopee Shop 2, Marketing...)"
              maxLength={32}
              autoFocus
              className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
            <input
              type="text"
              value={subtitleInput}
              onChange={(e) => setSubtitleInput(e.target.value)}
              placeholder="Ghi chú ngắn (tùy chọn)"
              maxLength={60}
              className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-1.5">
                {PROFILE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColorInput(c.id)}
                    title={c.label}
                    className={`w-5 h-5 rounded-full ${c.bg} flex items-center justify-center transition-transform ${
                      colorInput === c.id ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {colorInput === c.id && <Check className="w-3 h-3 text-white" />}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={!nameInput.trim()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
              >
                Lưu hồ sơ
              </button>
            </div>
          </form>
        )}

        {/* Other Profiles List (1-Click Instant Switch — Separate Cookie Container!) */}
        <div className="p-2 overflow-y-auto space-y-1">
          <div className="px-2.5 py-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Chuyển hồ sơ khác
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-3 h-3" />
              Cookie độc lập
            </span>
          </div>

          {otherProfiles.map((prof) => (
            <div
              key={prof.id}
              className="group flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
            >
              <button
                type="button"
                onClick={() => {
                  onSelectProfile(prof.id);
                  onClose();
                }}
                className="flex-1 flex items-center gap-2.5 min-w-0 text-left"
              >
                <div
                  className={`w-8 h-8 rounded-full ${getProfileColorClass(
                    prof.color
                  )} text-white font-display font-bold text-[11px] flex items-center justify-center shrink-0`}
                >
                  {prof.avatarText || getInitials(prof.name)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {prof.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {prof.linkedEmail || prof.subtitle}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  onClick={() => startEditing(prof)}
                  title="Sửa hồ sơ"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                {!prof.id.startsWith('profile-personal') &&
                  !prof.id.startsWith('profile-work') &&
                  !prof.id.startsWith('profile-research') && (
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(prof.id)}
                      title="Xóa hồ sơ"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
              </div>
            </div>
          ))}
        </div>

        {/* Footer Actions: Add Profile & Incognito */}
        <div className="p-2 border-t border-slate-200/80 dark:border-slate-800 space-y-0.5 bg-slate-50/50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setNameInput('');
              setSubtitleInput('');
              setColorInput('emerald');
              setCreating(true);
            }}
            className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            <UserPlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Thêm hồ sơ mới</span>
            <Plus className="w-3.5 h-3.5 ml-auto text-slate-400" />
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenIncognito();
              onClose();
            }}
            className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            <EyeOff className="w-4 h-4 text-violet-500" />
            <span>Mở tab Ẩn danh (Khách)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
