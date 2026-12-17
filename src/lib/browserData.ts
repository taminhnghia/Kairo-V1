import {
  AccentColor,
  BookmarkItem,
  BrowserSettings,
  WallpaperId,
  WorkspaceId,
} from '../types/browser';

export const BRAND_NAME = 'Kairo';

export const DEFAULT_SETTINGS: BrowserSettings = {
  theme: 'light',
  accentColor: 'blue',
  wallpaper: 'alpine',
  tabLayout: 'horizontal',
  density: 'comfortable',
  adBlockLevel: 'standard',
  httpsOnly: true,
  antiFingerprint: true,
  batterySaver: false,
  sleepAfterMinutes: 15,
  showBookmarkBar: true,
  readerFontSize: 17,
};

export const WORKSPACES: Array<{ id: WorkspaceId; label: string; shortLabel: string }> = [
  { id: 'personal', label: 'Cá nhân', shortLabel: 'CN' },
  { id: 'work', label: 'Công việc', shortLabel: 'CV' },
  { id: 'research', label: 'Nghiên cứu', shortLabel: 'NC' },
];

export const WALLPAPERS: Record<
  WallpaperId,
  { name: string; image: string | null; darkScrim: boolean }
> = {
  minimal: {
    name: 'Tối giản thuần khiết',
    image: null,
    darkScrim: false,
  },
  alpine: {
    name: 'Bình minh núi Alps',
    image: '/src/assets/images/wallpaper_alpine_dawn_1797344010769.jpg',
    darkScrim: true,
  },
  zen: {
    name: 'Kiến trúc Thiền',
    image: '/src/assets/images/wallpaper_zen_architecture_1797344010641.jpg',
    darkScrim: true,
  },
  nordic: {
    name: 'Biển Bắc Âu',
    image: '/src/assets/images/wallpaper_nordic_ocean_1797344013054.jpg',
    darkScrim: true,
  },
  custom: {
    name: 'Ảnh nền của bạn',
    image: null,
    darkScrim: true,
  },
};

const CUSTOM_WALLPAPER_KEY = 'kairo_custom_wallpaper_v1';

export function loadCustomWallpaper(): string | null {
  try {
    const val = localStorage.getItem(CUSTOM_WALLPAPER_KEY);
    if (val && /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,/i.test(val)) {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveCustomWallpaper(dataUrl: string | null): boolean {
  try {
    if (!dataUrl) {
      localStorage.removeItem(CUSTOM_WALLPAPER_KEY);
    } else {
      localStorage.setItem(CUSTOM_WALLPAPER_KEY, dataUrl);
    }
    window.dispatchEvent(new CustomEvent('kairo-custom-wallpaper-changed'));
    return true;
  } catch {
    return false;
  }
}

export function compressWallpaperFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type || !/^image\/(png|jpeg|jpg|webp|gif|avif)$/i.test(file.type)) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP, GIF).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Dữ liệu ảnh trống.'));
        return;
      }
      // Keep small GIFs as-is to preserve animation
      if (file.type === 'image/gif' && rawDataUrl.length < 2_500_000) {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp hình ảnh bị hỏng hoặc không được hỗ trợ.'));
      img.onload = () => {
        const maxW = 1920;
        const maxH = 1200;
        let { width, height } = img;
        const ratio = Math.min(1, maxW / width, maxH / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let compressed = canvas.toDataURL('image/webp', 0.85);
        if (!compressed.startsWith('data:image/webp') || compressed.length > 2_600_000) {
          compressed = canvas.toDataURL('image/jpeg', 0.82);
        }
        resolve(compressed);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const ACCENT_THEMES: Record<
  AccentColor,
  {
    name: string;
    swatch: string;
    bgSolid: string;
    bgSolidHover: string;
    text: string;
    ring: string;
    softBg: string;
    barBg: string;
  }
> = {
  blue: {
    name: 'Xanh Cobalt',
    swatch: '#2563EB',
    bgSolid: 'bg-blue-600',
    bgSolidHover: 'hover:bg-blue-700',
    text: 'text-blue-600 dark:text-blue-400',
    ring: 'focus-within:ring-blue-600/30 focus-within:border-blue-600',
    softBg: 'bg-blue-600/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
    barBg: 'bg-blue-600',
  },
  emerald: {
    name: 'Lục Bảo',
    swatch: '#059669',
    bgSolid: 'bg-emerald-600',
    bgSolidHover: 'hover:bg-emerald-700',
    text: 'text-emerald-600 dark:text-emerald-400',
    ring: 'focus-within:ring-emerald-600/30 focus-within:border-emerald-600',
    softBg: 'bg-emerald-600/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    barBg: 'bg-emerald-600',
  },
  slate: {
    name: 'Than Chì',
    swatch: '#334155',
    bgSolid: 'bg-slate-800 dark:bg-slate-200 dark:text-slate-900',
    bgSolidHover: 'hover:bg-slate-900 dark:hover:bg-white',
    text: 'text-slate-800 dark:text-slate-200',
    ring: 'focus-within:ring-slate-500/30 focus-within:border-slate-500',
    softBg: 'bg-slate-800/10 text-slate-800 dark:bg-slate-200/15 dark:text-slate-200',
    barBg: 'bg-slate-700 dark:bg-slate-300',
  },
  amber: {
    name: 'Hổ Phách',
    swatch: '#D97706',
    bgSolid: 'bg-amber-600',
    bgSolidHover: 'hover:bg-amber-700',
    text: 'text-amber-600 dark:text-amber-400',
    ring: 'focus-within:ring-amber-600/30 focus-within:border-amber-600',
    softBg: 'bg-amber-600/10 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    barBg: 'bg-amber-600',
  },
  rose: {
    name: 'Đỏ Ruby',
    swatch: '#E11D48',
    bgSolid: 'bg-rose-600',
    bgSolidHover: 'hover:bg-rose-700',
    text: 'text-rose-600 dark:text-rose-400',
    ring: 'focus-within:ring-rose-600/30 focus-within:border-rose-600',
    softBg: 'bg-rose-600/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    barBg: 'bg-rose-600',
  },
};

export const LEGACY_DEFAULT_BOOKMARK_IDS = new Set([
  'bm-vinaoffice',
  'bm-wiki-vi',
  'bm-vnexpress',
  'bm-hn',
  'bm-mdn',
  'bm-github',
  'bm-bbc',
]);

export const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'bm-roarcoffee',
    title: 'Roar Coffee',
    url: 'https://roarcoffee.vn',
    folder: 'Tham khảo',
    isPinned: true,
    createdAtMs: 1700000000100,
  },
  {
    id: 'bm-vinaoffice-v2',
    title: 'VinaOffice',
    url: 'https://vinaoffice.asia',
    folder: 'Tham khảo',
    isPinned: true,
    createdAtMs: 1700000000200,
  },
  {
    id: 'bm-nexoerp',
    title: 'NexoERP',
    url: 'https://nexoerp.asia',
    folder: 'Tham khảo',
    isPinned: true,
    createdAtMs: 1700000000300,
  },
];

export function normalizeOmniboxInput(rawInput: string): {
  type: 'newtab' | 'url' | 'search';
  target: string;
  query?: string;
} {
  const input = rawInput.trim();
  if (!input || input === 'kairo://newtab' || input === 'veloce://newtab') {
    return { type: 'newtab', target: 'kairo://newtab' };
  }

  if (input.startsWith('kairo://search?q=') || input.startsWith('veloce://search?q=')) {
    const q = decodeURIComponent(input.replace(/^(kairo|veloce):\/\/search\?q=/, ''));
    return { type: 'search', target: `kairo://search?q=${encodeURIComponent(q)}`, query: q };
  }

  if (/^https?:\/\//i.test(input)) {
    return { type: 'url', target: input };
  }

  const domainRegex = /^(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(?:[/?#][^\s]*)?$/;
  if (!input.includes(' ') && domainRegex.test(input)) {
    return { type: 'url', target: `https://${input}` };
  }

  return {
    type: 'search',
    target: `kairo://search?q=${encodeURIComponent(input)}`,
    query: input,
  };
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function getFaviconUrl(url: string): string | null {
  if (!url.startsWith('http://') && !url.startsWith('https://')) return null;
  try {
    const host = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
  } catch {
    return null;
  }
}

export function createSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function getOrCreateLocalDeviceId(): string {
  const key = 'kairo_device_id_v1';
  const existing = localStorage.getItem(key);
  if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
    return existing;
  }
  const created = createSafeId('dev');
  localStorage.setItem(key, created);
  return created;
}

export function detectDeviceInfo(): { deviceName: string; platform: string } {
  const ua = navigator.userAgent;
  let platform = 'Web Desktop';
  if (/Mac OS X/i.test(ua)) platform = 'macOS';
  else if (/Windows/i.test(ua)) platform = 'Windows';
  else if (/Linux/i.test(ua)) platform = 'Linux';
  else if (/iPhone|iPad/i.test(ua)) platform = 'iOS';
  else if (/Android/i.test(ua)) platform = 'Android';

  return {
    deviceName: `Kairo trên ${platform}`,
    platform,
  };
}
