import type { AccentColor, WorkspaceId } from '../types/browser';

export interface ProfileProxyConfig {
  enabled: boolean;
  protocol: 'http' | 'https' | 'socks5';
  host: string;
  port: string;
  username?: string;
  password?: string;
  bypassList?: string;
}

export interface BrowserProfile {
  id: string;
  name: string;
  subtitle: string;
  color: AccentColor;
  avatarText: string;
  workspaceId: WorkspaceId;
  linkedEmail?: string | null;
  photoURL?: string | null;
  partition: string;
  proxy?: ProfileProxyConfig;
  createdAtMs: number;
}

const PROFILES_KEY = 'kairo_browser_profiles_v1';
const ACTIVE_PROFILE_KEY = 'kairo_active_profile_id_v1';

export const PROFILE_COLORS: Array<{
  id: AccentColor;
  label: string;
  bg: string;
  ring: string;
}> = [
  { id: 'blue', label: 'Xanh dương', bg: 'bg-blue-600', ring: 'ring-blue-500/40' },
  { id: 'emerald', label: 'Xanh ngọc', bg: 'bg-emerald-600', ring: 'ring-emerald-500/40' },
  { id: 'amber', label: 'Hổ phách', bg: 'bg-amber-600', ring: 'ring-amber-500/40' },
  { id: 'rose', label: 'Đỏ san hô', bg: 'bg-rose-600', ring: 'ring-rose-500/40' },
  { id: 'slate', label: 'Xám titan', bg: 'bg-slate-700', ring: 'ring-slate-500/40' },
];

export const DEFAULT_PROFILES: BrowserProfile[] = [
  {
    id: 'profile-personal',
    name: 'Cá nhân',
    subtitle: 'Duyệt web hằng ngày & giải trí',
    color: 'blue',
    avatarText: 'CN',
    workspaceId: 'personal',
    partition: 'persist:kairo-personal',
    createdAtMs: 1,
  },
  {
    id: 'profile-work',
    name: 'Công việc',
    subtitle: 'VinaOffice, NexoERP, Email công ty',
    color: 'emerald',
    avatarText: 'CV',
    workspaceId: 'work',
    partition: 'persist:kairo-work',
    createdAtMs: 2,
  },
  {
    id: 'profile-research',
    name: 'Nghiên cứu',
    subtitle: 'Tài khoản phụ, AI & dự án riêng',
    color: 'amber',
    avatarText: 'NC',
    workspaceId: 'research',
    partition: 'persist:kairo-research',
    createdAtMs: 3,
  },
];

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'K';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function loadProfiles(): BrowserProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BrowserProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PROFILES;
}

export function saveProfiles(profiles: BrowserProfile[]) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveProfileId(profiles: BrowserProfile[]): string {
  try {
    const saved = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (saved && profiles.some((p) => p.id === saved)) return saved;
  } catch {
    // ignore
  }
  return profiles[0]?.id || DEFAULT_PROFILES[0].id;
}

export function saveActiveProfileId(id: string) {
  try {
    localStorage.setItem(ACTIVE_PROFILE_KEY, id);
  } catch {
    // ignore
  }
}

export function getProfileColorClass(color: AccentColor): string {
  return PROFILE_COLORS.find((c) => c.id === color)?.bg || 'bg-blue-600';
}
