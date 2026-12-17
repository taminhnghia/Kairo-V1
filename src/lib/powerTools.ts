export interface UrlRoutingRule {
  id: string;
  pattern: string;
  profileId: string;
  enabled: boolean;
  note?: string;
}

export interface SnippetItem {
  id: string;
  shortcut: string;
  title: string;
  content: string;
  category: 'work' | 'contact' | 'reply' | 'code';
  createdAtMs: number;
}

export interface ClipboardEntry {
  id: string;
  text: string;
  copiedAtMs: number;
  sourceDomain?: string;
}

export interface DetectedMediaItem {
  id: string;
  url: string;
  title: string;
  type: 'video' | 'audio' | 'stream';
  mime?: string;
  quality?: string;
  platform?: string;
  thumbnail?: string;
  sizeBytes?: number;
  pageUrl?: string;
  detectedAtMs: number;
}

const ROUTING_RULES_KEY = 'kairo_url_routing_rules_v1';
const SNIPPETS_KEY = 'kairo_snippets_vault_v1';
const CLIPBOARD_HISTORY_KEY = 'kairo_clipboard_history_v1';

export const DEFAULT_ROUTING_RULES: UrlRoutingRule[] = [
  {
    id: 'rule-nexoerp',
    pattern: 'nexoerp.asia',
    profileId: 'profile-work',
    enabled: true,
    note: 'Tự mở hệ thống ERP bằng hồ sơ Công việc',
  },
  {
    id: 'rule-vinaoffice',
    pattern: 'vinaoffice.asia',
    profileId: 'profile-work',
    enabled: true,
    note: 'Tự mở VinaOffice bằng hồ sơ Công việc',
  },
  {
    id: 'rule-roarcoffee',
    pattern: 'roarcoffee.vn',
    profileId: 'profile-work',
    enabled: true,
    note: 'Quản trị Roar Coffee trong hồ sơ Công việc',
  },
  {
    id: 'rule-youtube',
    pattern: 'youtube.com',
    profileId: 'profile-personal',
    enabled: false,
    note: 'Bật nếu muốn YouTube luôn tự chuyển về hồ sơ Cá nhân',
  },
];

export const DEFAULT_SNIPPETS: SnippetItem[] = [
  {
    id: 'snip-chao',
    shortcut: '/chao',
    title: 'Lời chào khách hàng nhanh',
    content: 'Chào anh/chị, cảm ơn anh/chị đã liên hệ! Em xin gửi thông tin chi tiết ngay dưới đây ạ.',
    category: 'reply',
    createdAtMs: 1,
  },
  {
    id: 'snip-camon',
    shortcut: '/camon',
    title: 'Xác nhận đã nhận thông tin',
    content: 'Em đã nhận được thông tin đầy đủ. Em sẽ xử lý và phản hồi lại anh/chị trong thời gian sớm nhất ạ.',
    category: 'reply',
    createdAtMs: 2,
  },
  {
    id: 'snip-mst',
    shortcut: '/mst',
    title: 'Thông tin xuất hóa đơn VAT',
    content: 'Công ty: [Tên công ty]\nMã số thuế: [Nhập MST]\nĐịa chỉ: [Nhập địa chỉ]\nEmail nhận hóa đơn: [Email]',
    category: 'work',
    createdAtMs: 3,
  },
  {
    id: 'snip-bank',
    shortcut: '/bank',
    title: 'Thông tin chuyển khoản nhanh',
    content: 'Ngân hàng: [Tên ngân hàng]\nSố tài khoản: [Số TK]\nChủ tài khoản: [Họ tên]\nNội dung CK: [Mã đơn / Tên KH]',
    category: 'contact',
    createdAtMs: 4,
  },
];

export function loadRoutingRules(): UrlRoutingRule[] {
  try {
    const raw = localStorage.getItem(ROUTING_RULES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UrlRoutingRule[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_ROUTING_RULES;
}

export function saveRoutingRules(rules: UrlRoutingRule[]) {
  try {
    localStorage.setItem(ROUTING_RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore
  }
}

export function matchUrlRoutingRule(
  rawUrl: string,
  rules: UrlRoutingRule[]
): UrlRoutingRule | null {
  if (!/^https?:\/\//i.test(rawUrl)) return null;
  let host = '';
  let fullLower = rawUrl.toLowerCase();
  try {
    host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const tokens = rule.pattern
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    for (const token of tokens) {
      const cleaned = token.replace(/^https?:\/\//, '').replace(/^\*\./, '').replace(/\/+$/, '');
      if (!cleaned) continue;
      if (cleaned.includes('/')) {
        if (fullLower.includes(cleaned)) return rule;
      } else if (host === cleaned || host.endsWith(`.${cleaned}`)) {
        return rule;
      }
    }
  }
  return null;
}

export function loadSnippets(): SnippetItem[] {
  try {
    const raw = localStorage.getItem(SNIPPETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SnippetItem[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_SNIPPETS;
}

export function saveSnippets(items: SnippetItem[]) {
  try {
    localStorage.setItem(SNIPPETS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadClipboardHistory(): ClipboardEntry[] {
  try {
    const raw = localStorage.getItem(CLIPBOARD_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ClipboardEntry[];
      if (Array.isArray(parsed)) return parsed.slice(0, 30);
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveClipboardHistory(entries: ClipboardEntry[]) {
  try {
    localStorage.setItem(CLIPBOARD_HISTORY_KEY, JSON.stringify(entries.slice(0, 30)));
  } catch {
    // ignore
  }
}

export function formatBytesCompact(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// ---------------------------------------------------------------------------
// 1. Clean Tracking URL (strips utm_*, fbclid, gclid, si, ref_src, etc.)
// ---------------------------------------------------------------------------
const TRACKING_PARAM_PREFIXES = ['utm_', 'hsa_', 'mc_', 'oly_', 'vero_', '_hs'];
const TRACKING_PARAM_EXACT = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'yclid',
  'igshid',
  'si',
  'spm',
  'ref_src',
  'ref_url',
  'share_id',
  'tracking_id',
  'trk',
  'scid',
  'mkt_tok',
  's_kwcid',
  'feature',
]);

export function cleanTrackingUrl(rawUrl: string): { cleanUrl: string; removedCount: number } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { cleanUrl: rawUrl, removedCount: 0 };
    }
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_val, key) => {
      const lower = key.toLowerCase();
      if (
        TRACKING_PARAM_EXACT.has(lower) ||
        TRACKING_PARAM_PREFIXES.some((prefix) => lower.startsWith(prefix))
      ) {
        keysToDelete.push(key);
      }
    });
    for (const k of keysToDelete) {
      parsed.searchParams.delete(k);
    }
    return { cleanUrl: parsed.toString(), removedCount: keysToDelete.length };
  } catch {
    return { cleanUrl: rawUrl, removedCount: 0 };
  }
}

// ---------------------------------------------------------------------------
// 2. Smart Selection Converter (Currency -> VND, Imperial Units -> Metric)
// ---------------------------------------------------------------------------
export interface SmartConversionResult {
  kind: 'currency' | 'unit';
  sourceLabel: string;
  convertedText: string;
  note: string;
}

const CURRENCY_RATES_VND: Record<string, { rate: number; name: string }> = {
  USD: { rate: 25450, name: 'USD' },
  EUR: { rate: 27400, name: 'EUR' },
  GBP: { rate: 32300, name: 'GBP' },
  JPY: { rate: 168, name: 'JPY' },
  KRW: { rate: 18.4, name: 'KRW' },
  CNY: { rate: 3520, name: 'CNY' },
  AUD: { rate: 16600, name: 'AUD' },
  SGD: { rate: 18950, name: 'SGD' },
  THB: { rate: 735, name: 'THB' },
};

function parseLooseNumber(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return null;
  // Handle European/Vietnamese thousand separators vs decimal
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '')
      : cleaned.includes(',') && /,\d{1,2}$/.test(cleaned)
      ? cleaned.replace(',', '.')
      : cleaned.replace(/,/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export function smartConvertSelection(rawText: string): SmartConversionResult | null {
  const text = rawText.trim();
  if (!text || text.length > 60) return null;

  // Symbol-prefixed currency: $49.99, €120, £30, ¥5000, ₩30000
  const symbolMatch = text.match(/^([\$€£¥₩])\s*([\d.,]+)\s*([kKmM])?$/);
  if (symbolMatch) {
    const symMap: Record<string, string> = {
      $: 'USD',
      '€': 'EUR',
      '£': 'GBP',
      '¥': 'JPY',
      '₩': 'KRW',
    };
    const code = symMap[symbolMatch[1]];
    const base = parseLooseNumber(symbolMatch[2]);
    if (code && base !== null && base > 0) {
      const mult =
        symbolMatch[3]?.toLowerCase() === 'k'
          ? 1000
          : symbolMatch[3]?.toLowerCase() === 'm'
          ? 1_000_000
          : 1;
      const amount = base * mult;
      const vnd = Math.round(amount * CURRENCY_RATES_VND[code].rate);
      return {
        kind: 'currency',
        sourceLabel: `${amount.toLocaleString('en-US')} ${code}`,
        convertedText: `≈ ${vnd.toLocaleString('vi-VN')} ₫`,
        note: `Tỷ giá tham khảo ~${CURRENCY_RATES_VND[code].rate.toLocaleString('vi-VN')}₫/${code}`,
      };
    }
  }

  // Code-suffixed or prefixed currency: 120 USD, USD 120, 5000 JPY, 200 EUR
  const codeMatch =
    text.match(/^([\d.,]+)\s*(USD|EUR|GBP|JPY|KRW|CNY|RMB|AUD|SGD|THB)$/i) ||
    text.match(/^(USD|EUR|GBP|JPY|KRW|CNY|RMB|AUD|SGD|THB)\s*([\d.,]+)$/i);
  if (codeMatch) {
    const isPrefix = /^[A-Z]/i.test(codeMatch[1]);
    const rawCode = (isPrefix ? codeMatch[1] : codeMatch[2]).toUpperCase();
    const code = rawCode === 'RMB' ? 'CNY' : rawCode;
    const amount = parseLooseNumber(isPrefix ? codeMatch[2] : codeMatch[1]);
    if (amount !== null && amount > 0 && CURRENCY_RATES_VND[code]) {
      const vnd = Math.round(amount * CURRENCY_RATES_VND[code].rate);
      return {
        kind: 'currency',
        sourceLabel: `${amount.toLocaleString('en-US')} ${code}`,
        convertedText: `≈ ${vnd.toLocaleString('vi-VN')} ₫`,
        note: `Tỷ giá tham khảo ~${CURRENCY_RATES_VND[code].rate.toLocaleString('vi-VN')}₫/${code}`,
      };
    }
  }

  // Temperature °F -> °C
  const tempF = text.match(/^(-?[\d.,]+)\s*°?\s*(f|fahrenheit)$/i);
  if (tempF) {
    const val = parseLooseNumber(tempF[1]);
    if (val !== null) {
      const c = ((val - 32) * 5) / 9;
      return {
        kind: 'unit',
        sourceLabel: `${val}°F`,
        convertedText: `${c.toFixed(1)}°C`,
        note: 'Quy đổi nhiệt độ (°F → °C)',
      };
    }
  }

  // Length / Weight imperial units -> Metric
  const unitMatch = text.match(
    /^([\d.,]+)\s*(in|inch|inches|"|ft|foot|feet|'|yd|yard|yards|mi|mile|miles|lb|lbs|pound|pounds|oz|ounce|ounces|gal|gallon|gallons)$/i
  );
  if (unitMatch) {
    const val = parseLooseNumber(unitMatch[1]);
    const u = unitMatch[2].toLowerCase();
    if (val !== null && val > 0) {
      if (u === 'in' || u === 'inch' || u === 'inches' || u === '"') {
        return {
          kind: 'unit',
          sourceLabel: `${val} inch`,
          convertedText: `${(val * 2.54).toFixed(2)} cm`,
          note: '1 inch = 2.54 cm',
        };
      }
      if (u === 'ft' || u === 'foot' || u === 'feet' || u === "'") {
        return {
          kind: 'unit',
          sourceLabel: `${val} ft`,
          convertedText: `${(val * 0.3048).toFixed(2)} m`,
          note: '1 foot = 30.48 cm',
        };
      }
      if (u === 'yd' || u === 'yard' || u === 'yards') {
        return {
          kind: 'unit',
          sourceLabel: `${val} yard`,
          convertedText: `${(val * 0.9144).toFixed(2)} m`,
          note: '1 yard = 0.9144 m',
        };
      }
      if (u === 'mi' || u === 'mile' || u === 'miles') {
        return {
          kind: 'unit',
          sourceLabel: `${val} dặm`,
          convertedText: `${(val * 1.60934).toFixed(2)} km`,
          note: '1 mile = 1.609 km',
        };
      }
      if (u === 'lb' || u === 'lbs' || u === 'pound' || u === 'pounds') {
        return {
          kind: 'unit',
          sourceLabel: `${val} lbs`,
          convertedText: `${(val * 0.453592).toFixed(2)} kg`,
          note: '1 pound = 0.4536 kg',
        };
      }
      if (u === 'oz' || u === 'ounce' || u === 'ounces') {
        return {
          kind: 'unit',
          sourceLabel: `${val} oz`,
          convertedText: `${(val * 28.3495).toFixed(1)} g`,
          note: '1 ounce = 28.35 g',
        };
      }
      if (u === 'gal' || u === 'gallon' || u === 'gallons') {
        return {
          kind: 'unit',
          sourceLabel: `${val} gallon`,
          convertedText: `${(val * 3.78541).toFixed(2)} lít`,
          note: '1 US gallon = 3.785 lít',
        };
      }
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// 3. Drop Shelf / Pinboard (Temporary Drag-and-Drop Stash)
// ---------------------------------------------------------------------------
export type DropShelfCategory = 'all' | 'shopping' | 'work' | 'media';

export interface DropShelfItem {
  id: string;
  kind: 'link' | 'text' | 'image';
  title: string;
  content: string; // URL, text snippet, or image data URL
  sourceUrl?: string;
  category: Exclude<DropShelfCategory, 'all'>;
  createdAtMs: number;
}

const DROP_SHELF_KEY = 'kairo_drop_shelf_v1';

export function loadDropShelf(): DropShelfItem[] {
  try {
    const raw = localStorage.getItem(DROP_SHELF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DropShelfItem[];
      if (Array.isArray(parsed)) return parsed.slice(0, 60);
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveDropShelf(items: DropShelfItem[]) {
  try {
    localStorage.setItem(DROP_SHELF_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore storage quota
  }
}

// ---------------------------------------------------------------------------
// 4. Auto Form Recovery Drafts (NEVER stores passwords or sensitive fields)
// ---------------------------------------------------------------------------
export interface FormDraftItem {
  id: string;
  domain: string;
  url: string;
  pageTitle: string;
  fieldLabel: string;
  text: string;
  updatedAtMs: number;
}

const FORM_DRAFTS_KEY = 'kairo_form_drafts_v1';

export function loadFormDrafts(): FormDraftItem[] {
  try {
    const raw = localStorage.getItem(FORM_DRAFTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FormDraftItem[];
      if (Array.isArray(parsed)) return parsed.slice(0, 25);
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveFormDrafts(items: FormDraftItem[]) {
  try {
    localStorage.setItem(FORM_DRAFTS_KEY, JSON.stringify(items.slice(0, 25)));
  } catch {
    // ignore
  }
}

export function upsertFormDraft(draft: Omit<FormDraftItem, 'id' | 'updatedAtMs'>): FormDraftItem[] {
  const existing = loadFormDrafts();
  const key = `${draft.domain}::${draft.fieldLabel}`;
  const filtered = existing.filter((d) => `${d.domain}::${d.fieldLabel}` !== key);
  const next: FormDraftItem[] = [
    {
      ...draft,
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAtMs: Date.now(),
    },
    ...filtered,
  ].slice(0, 25);
  saveFormDrafts(next);
  return next;
}

// ---------------------------------------------------------------------------
// 5. Gentle Notification Chime (Page Change Watcher alert)
// ---------------------------------------------------------------------------
export function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.26);
    });
  } catch {
    // ignore autoplay restriction
  }
}
