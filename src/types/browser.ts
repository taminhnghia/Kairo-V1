export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor = 'blue' | 'emerald' | 'slate' | 'amber' | 'rose';
export type WallpaperId = 'minimal' | 'alpine' | 'zen' | 'nordic' | 'custom';
export type TabLayout = 'horizontal' | 'vertical';
export type DensityMode = 'comfortable' | 'compact';
export type AdBlockLevel = 'off' | 'standard' | 'strict';
export type WorkspaceId = 'personal' | 'work' | 'research';
export type PasswordCategory = 'work' | 'social' | 'finance' | 'shopping' | 'other';
export type RenderMode = 'live' | 'clean' | 'reader';
export type ReaderTheme = 'light' | 'sepia' | 'dark';
export type TabGroupColor = 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'cyan';
export type HighlightColor = 'yellow' | 'green' | 'pink' | 'blue';
export type SidePanelMode =
  | null
  | 'shield'
  | 'passwords'
  | 'reading'
  | 'sessions'
  | 'tools'
  | 'notes'
  | 'bookmarks'
  | 'history'
  | 'performance'
  | 'customize'
  | 'sync';

export interface WebHighlight {
  id: string;
  url: string;
  text: string;
  color: HighlightColor;
  createdAtMs: number;
}

export interface SessionSnapshot {
  id: string;
  name: string;
  workspaceId: WorkspaceId;
  tabs: Array<{ title: string; url: string; renderMode: RenderMode }>;
  createdAtMs: number;
}

export interface NewsstandArticle {
  id: string;
  title: string;
  url: string;
  source: string;
  category: 'tonghop' | 'congnghe' | 'kinhdoanh' | 'thegioi';
  image: string | null;
  summary: string;
  publishedAt: string;
}

export interface TabGroup {
  id: string;
  label: string;
  color: TabGroupColor;
  collapsed: boolean;
}

export interface PipVideoState {
  videoId: string;
  title: string;
  channelName?: string;
  sourceUrl: string;
}

export interface ReadLaterItem {
  id: string;
  title: string;
  url: string;
  domain: string;
  description?: string;
  readingMinutes: number;
  isRead: boolean;
  savedAtMs: number;
}

export interface SiteRule {
  domain: string;
  adBlockLevel?: AdBlockLevel;
  darkWeb?: boolean;
  zoomPercent?: number;
}

export interface BrowserSettings {
  theme: ThemeMode;
  accentColor: AccentColor;
  wallpaper: WallpaperId;
  tabLayout: TabLayout;
  density: DensityMode;
  adBlockLevel: AdBlockLevel;
  httpsOnly: boolean;
  antiFingerprint: boolean;
  batterySaver: boolean;
  liteMode?: boolean;
  sleepAfterMinutes: number;
  showBookmarkBar: boolean;
  readerFontSize: number;
}

export interface ReaderBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'blockquote' | 'ul' | 'img' | 'code';
  text?: string;
  items?: string[];
  src?: string;
  alt?: string;
}

export interface BlockedSummaryItem {
  category: string;
  target: string;
  count: number;
}

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  channel: string;
  channelUrl?: string;
  duration: string;
  views: string;
  publishedText: string;
  thumbnail: string;
}

export interface YouTubeChannelInfo {
  title: string;
  handle: string;
  url: string;
  avatar: string;
  banner: string;
  subscribers: string;
  videoCount: string;
  description: string;
}

export interface YouTubePageData {
  mode: 'hub' | 'watch' | 'channel';
  videoId?: string;
  videoTitle?: string;
  channelName?: string;
  channelUrl?: string;
  channelAvatar?: string;
  subscriberCount?: string;
  views?: string;
  publishedDate?: string;
  likes?: string;
  description?: string;
  channel?: YouTubeChannelInfo;
  query: string;
  videos: YouTubeVideoItem[];
}

export type MusicCategoryKey = 'zingchart' | 'vpop' | 'bolero' | 'rap' | 'usuk' | 'kpop' | 'edm';

export interface MusicLyricLine {
  timeSec: number;
  text: string;
}

export interface MusicTrack {
  id: string;
  code?: string;
  title: string;
  artists: string;
  album?: string;
  duration: number;
  thumbnail: string;
  rank?: number;
  source: 'zingmp3' | 'itunes' | 'deezer';
  previewUrl?: string;
  lyricUrl?: string;
  isFullMp3: boolean;
}

export interface MusicPageData {
  portalName: 'Zing MP3' | 'NhacCuaTui';
  activeCategory: MusicCategoryKey;
  query: string;
  tracks: MusicTrack[];
}

export interface PageContent {
  title: string;
  description: string;
  siteName: string;
  heroImage: string | null;
  faviconUrl: string | null;
  finalUrl: string;
  domain: string;
  isHttps: boolean;
  canEmbedDirect: boolean;
  isSpa: boolean;
  blockReason?: 'frame-blocked' | 'bot-protection' | null;
  readingMinutes: number;
  adsBlockedCount: number;
  blockedSummary: BlockedSummaryItem[];
  readerBlocks: ReaderBlock[];
  quickLinks: Array<{ text: string; href: string }>;
  sanitizedHtml: string;
  youtube?: YouTubePageData;
  music?: MusicPageData;
  fromCache: boolean;
  loadTimeMs: number;
}

export interface BrowserTab {
  id: string;
  workspaceId: WorkspaceId;
  groupId?: string | null;
  title: string;
  url: string;
  faviconUrl?: string | null;
  isIncognito: boolean;
  isPinned: boolean;
  isSleeping: boolean;
  renderMode: RenderMode;
  isLoading: boolean;
  error: string | null;
  historyStack: string[];
  historyIndex: number;
  pageContent: PageContent | null;
  searchResults: SearchResultItem[] | null;
  searchQuery: string | null;
  searchLoadTimeMs: number | null;
  adsBlockedCount: number;
  lastActiveAt: number;
}

export interface ClosedTabRecord {
  title: string;
  url: string;
  workspaceId: WorkspaceId;
  closedAt: number;
}

export interface QuickNoteItem {
  id: string;
  title: string;
  content: string;
  sourceUrl?: string;
  sourceTitle?: string;
  updatedAtMs: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  folder: string;
  isPinned: boolean;
  createdAtMs: number;
}

export interface HistoryItem {
  id: string;
  title: string;
  url: string;
  domain: string;
  adsBlockedCount: number;
  loadTimeMs: number;
  visitedAtMs: number;
}

export interface PasswordVaultItem {
  id: string;
  siteName: string;
  domain: string;
  username: string;
  encryptedPassword: string;
  iv: string;
  category: PasswordCategory;
  strengthScore: number;
  notes?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SyncedDeviceItem {
  id: string;
  deviceName: string;
  platform: string;
  openTabCount: number;
  lastActiveTabTitle: string;
  lastActiveTabUrl: string;
  lastSyncAtMs: number;
}

export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MAX: 120,
  PHOTO_URL_MAX: 512,
  BOOKMARK_TITLE_MAX: 140,
  BOOKMARK_URL_MAX: 2048,
  BOOKMARK_FOLDER_MAX: 60,
  HISTORY_TITLE_MAX: 200,
  HISTORY_DOMAIN_MAX: 255,
  PASSWORD_SITE_MAX: 120,
  PASSWORD_USERNAME_MAX: 200,
  PASSWORD_NOTES_MAX: 500,
  DEVICE_NAME_MAX: 100,
  DEVICE_PLATFORM_MAX: 60,
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
} as const;
