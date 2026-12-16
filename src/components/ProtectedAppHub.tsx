import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  Monitor,
  Search,
} from 'lucide-react';
import { AccentColor, PageContent, SearchResultItem } from '../types/browser';
import { ACCENT_THEMES } from '../lib/browserData';

interface ProtectedAppHubProps {
  page: PageContent;
  accentColor: AccentColor;
  onNavigate: (input: string, preferReader?: boolean) => void;
  onSwitchReader: () => void;
}

interface AppShortcut {
  label: string;
  desc: string;
  url: string;
}

interface PlatformProfile {
  name: string;
  searchUrlTemplate?: (q: string) => string;
  searchPlaceholder: string;
  shortcuts: AppShortcut[];
}

function getPlatformProfile(domain: string, finalUrl: string, siteName?: string): PlatformProfile {
  const clean = domain.toLowerCase().replace(/^www\./, '');

  if (clean === 'facebook.com' || clean.endsWith('.facebook.com') || clean === 'fb.com') {
    return {
      name: 'Facebook',
      searchUrlTemplate: (q) => `https://www.facebook.com/search/top/?q=${encodeURIComponent(q)}`,
      searchPlaceholder: 'Tìm bài viết, Fanpage, nhóm hoặc video trên Facebook...',
      shortcuts: [
        { label: 'Bảng tin (News Feed)', desc: 'Cập nhật mới từ bạn bè & trang theo dõi', url: 'https://www.facebook.com/' },
        { label: 'Facebook Watch', desc: 'Video ngắn Reels và chương trình giải trí', url: 'https://www.facebook.com/watch/' },
        { label: 'Marketplace', desc: 'Mua bán và rao vặt khu vực gần bạn', url: 'https://www.facebook.com/marketplace/' },
        { label: 'Messenger', desc: 'Nhắn tin và gọi video trực tiếp', url: 'https://www.messenger.com/' },
        { label: 'Nhóm (Groups)', desc: 'Cộng đồng và hội nhóm bạn tham gia', url: 'https://www.facebook.com/groups/feed/' },
        { label: 'Đã lưu (Saved)', desc: 'Bài viết và video bạn đã đánh dấu', url: 'https://www.facebook.com/saved/' },
      ],
    };
  }

  if (clean.includes('instagram.com')) {
    return {
      name: 'Instagram',
      searchUrlTemplate: (q) => `https://www.instagram.com/explore/tags/${encodeURIComponent(q.replace(/\s+/g, ''))}/`,
      searchPlaceholder: 'Tìm hashtag hoặc chủ đề trên Instagram...',
      shortcuts: [
        { label: 'Bảng tin', desc: 'Ảnh và Stories mới nhất', url: 'https://www.instagram.com/' },
        { label: 'Reels', desc: 'Video ngắn thịnh hành', url: 'https://www.instagram.com/reels/' },
        { label: 'Khám phá', desc: 'Nội dung gợi ý theo sở thích', url: 'https://www.instagram.com/explore/' },
        { label: 'Tin nhắn Direct', desc: 'Hộp thư trò chuyện trực tiếp', url: 'https://www.instagram.com/direct/inbox/' },
      ],
    };
  }

  if (clean.includes('tiktok.com')) {
    return {
      name: 'TikTok',
      searchUrlTemplate: (q) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`,
      searchPlaceholder: 'Tìm video, nhà sáng tạo hoặc nhạc trên TikTok...',
      shortcuts: [
        { label: 'Dành cho bạn', desc: 'Luồng video xu hướng cá nhân hóa', url: 'https://www.tiktok.com/foryou' },
        { label: 'Khám phá', desc: 'Chủ đề nổi bật đang thịnh hành', url: 'https://www.tiktok.com/explore' },
        { label: 'Đang phát LIVE', desc: 'Phiên phát trực tiếp nổi bật', url: 'https://www.tiktok.com/live' },
        { label: 'Đang Follow', desc: 'Video mới từ kênh bạn theo dõi', url: 'https://www.tiktok.com/following' },
      ],
    };
  }

  if (clean === 'x.com' || clean.endsWith('.x.com') || clean.includes('twitter.com')) {
    return {
      name: 'X (Twitter)',
      searchUrlTemplate: (q) => `https://x.com/search?q=${encodeURIComponent(q)}&src=typed_query`,
      searchPlaceholder: 'Tìm bài đăng, chủ đề nóng trên X...',
      shortcuts: [
        { label: 'Trang chủ', desc: 'Dòng thời gian trực tiếp', url: 'https://x.com/home' },
        { label: 'Khám phá & Xu hướng', desc: 'Tin nóng toàn cầu theo thời gian thực', url: 'https://x.com/explore' },
        { label: 'Dấu trang', desc: 'Bài viết đã lưu lại để đọc', url: 'https://x.com/i/bookmarks' },
        { label: 'Tin nhắn', desc: 'Hộp thư trực tiếp', url: 'https://x.com/messages' },
      ],
    };
  }

  if (clean.includes('shopee.vn')) {
    return {
      name: 'Shopee Việt Nam',
      searchUrlTemplate: (q) => `https://shopee.vn/search?keyword=${encodeURIComponent(q)}`,
      searchPlaceholder: 'Tìm sản phẩm, thương hiệu trên Shopee...',
      shortcuts: [
        { label: 'Trang chủ Shopee', desc: 'Gợi ý hôm nay & mã giảm giá', url: 'https://shopee.vn/' },
        { label: 'Flash Sale', desc: 'Săn ưu đãi theo khung giờ', url: 'https://shopee.vn/flash_sale' },
        { label: 'Shopee Mall', desc: 'Gian hàng chính hãng 100%', url: 'https://shopee.vn/mall' },
        { label: 'Đơn mua', desc: 'Theo dõi hành trình giao hàng', url: 'https://shopee.vn/user/purchase/' },
      ],
    };
  }

  if (clean.includes('reddit.com')) {
    return {
      name: 'Reddit',
      searchUrlTemplate: (q) => `https://www.reddit.com/search/?q=${encodeURIComponent(q)}`,
      searchPlaceholder: 'Tìm chủ đề, thảo luận hoặc subreddit...',
      shortcuts: [
        { label: 'Popular', desc: 'Chủ đề thảo luận nóng nhất toàn cầu', url: 'https://www.reddit.com/r/popular/' },
        { label: 'r/VietNam', desc: 'Cộng đồng Việt Nam trên Reddit', url: 'https://www.reddit.com/r/VietNam/' },
        { label: 'r/technology', desc: 'Tin tức và thảo luận công nghệ', url: 'https://www.reddit.com/r/technology/' },
        { label: 'r/programming', desc: 'Lập trình và kỹ thuật phần mềm', url: 'https://www.reddit.com/r/programming/' },
      ],
    };
  }

  if (clean.includes('zalo.me')) {
    return {
      name: 'Zalo Web',
      searchPlaceholder: 'Tìm tin tức liên quan đến Zalo...',
      shortcuts: [
        { label: 'Zalo Chat Web', desc: 'Đăng nhập QR và nhắn tin trên trình duyệt', url: 'https://chat.zalo.me/' },
        { label: 'Zalo PC', desc: 'Tải phiên bản máy tính', url: 'https://zalo.me/pc' },
      ],
    };
  }

  if (clean.includes('mail.google.com') || clean.includes('drive.google.com') || clean.includes('docs.google.com')) {
    return {
      name: 'Google Workspace',
      searchPlaceholder: 'Tìm tài liệu hoặc hướng dẫn Google Workspace...',
      shortcuts: [
        { label: 'Gmail', desc: 'Hộp thư đến Google', url: 'https://mail.google.com/' },
        { label: 'Google Drive', desc: 'Quản lý tệp tin đám mây', url: 'https://drive.google.com/' },
        { label: 'Google Docs', desc: 'Soạn thảo tài liệu', url: 'https://docs.google.com/' },
        { label: 'Google Calendar', desc: 'Lịch làm việc và cuộc họp', url: 'https://calendar.google.com/' },
      ],
    };
  }

  return {
    name: siteName || clean,
    searchPlaceholder: `Tìm thông tin liên quan đến ${clean}...`,
    shortcuts: [
      { label: `Trang chủ ${clean}`, desc: 'Mở trực tiếp phiên bản đầy đủ', url: finalUrl },
    ],
  };
}

export const ProtectedAppHub: React.FC<ProtectedAppHubProps> = ({
  page,
  accentColor,
  onNavigate,
  onSwitchReader,
}) => {
  const accent = ACCENT_THEMES[accentColor];
  const isBotWall = page.blockReason === 'bot-protection';
  const profile = useMemo(
    () => getPlatformProfile(page.domain, page.finalUrl, page.siteName),
    [page.domain, page.finalUrl, page.siteName]
  );

  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedDesktopCmd, setCopiedDesktopCmd] = useState(false);
  const [showDesktopGuide, setShowDesktopGuide] = useState(false);
  const [relatedNews, setRelatedNews] = useState<SearchResultItem[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(true);
  const [faviconBroken, setFaviconBroken] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingRelated(true);
    setRelatedNews([]);
    const topic = `site:${page.domain}`;
    fetch(`/api/search?q=${encodeURIComponent(topic)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { results?: SearchResultItem[] } | null) => {
        if (!active) return;
        setRelatedNews(Array.isArray(json?.results) ? json.results.slice(0, 6) : []);
      })
      .catch(() => {
        if (active) setRelatedNews([]);
      })
      .finally(() => {
        if (active) setLoadingRelated(false);
      });
    return () => {
      active = false;
    };
  }, [page.domain]);

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(page.finalUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const directSearchHref =
    query.trim() && profile.searchUrlTemplate
      ? profile.searchUrlTemplate(query.trim())
      : page.finalUrl;

  return (
    <div className="h-full w-full overflow-y-auto bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        {/* Primary Header & Honest Security Explanation */}
        <section className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-center shrink-0 overflow-hidden">
                {page.faviconUrl && !faviconBroken ? (
                  <img
                    src={page.faviconUrl}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    onError={() => setFaviconBroken(true)}
                    className="w-7 h-7 object-contain"
                  />
                ) : (
                  <Globe className="w-6 h-6 text-slate-500" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    {isBotWall ? 'Tường lửa bảo vệ WAF' : 'Bảo vệ chống nhúng (X-Frame-Options)'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{page.domain}</span>
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
                  {profile.name}
                </h1>
                {page.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {page.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={page.finalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap transition-colors ${accent.bgSolid} ${accent.bgSolidHover}`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Mở {profile.name} trực tiếp
              </a>
              <button
                type="button"
                onClick={handleCopyUrl}
                title="Sao chép đường dẫn"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã chép' : 'Chép link'}
              </button>
            </div>
          </div>

          <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed pt-4 border-t border-slate-200/80 dark:border-slate-800">
            {isBotWall
              ? `${profile.name} kích hoạt tường lửa chống truy cập trung gian nên không cho tải nội dung qua máy chủ proxy. Hãy mở trực tiếp trong tab trình duyệt gốc để sử dụng đầy đủ tính năng.`
              : `Các nền tảng yêu cầu đăng nhập bảo mật cao như ${profile.name} gửi chính sách X-Frame-Options / CSP để trình duyệt (Chrome, Safari, Edge) chặn nhúng trong khung web khác, nhằm bảo vệ mật khẩu và cookie đăng nhập của bạn. Kairo không bao giờ chặn hoặc trung chuyển phiên đăng nhập của bạn — hãy mở nhanh trực tiếp bằng các lối tắt bên dưới.`}
          </p>

          {/* Direct Search inside Platform or Kairo */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!query.trim()) return;
              onNavigate(`site:${page.domain} ${query.trim()}`);
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={profile.searchPlaceholder}
                className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {profile.searchUrlTemplate && (
                <a
                  href={directSearchHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 text-xs font-medium whitespace-nowrap transition-opacity"
                >
                  Tìm trên {profile.name}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors"
              >
                Tìm trong Kairo
              </button>
              {page.readerBlocks.length > 0 && (
                <button
                  type="button"
                  onClick={onSwitchReader}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Chế độ Đọc
                </button>
              )}
            </div>
          </form>

          {/* Kairo Desktop Edition Toggle */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              Muốn mở trực tiếp {profile.name} ngay trong khung Kairo? Dùng bản Desktop (Electron + Chromium) có sẵn trong dự án.
            </span>
            <button
              type="button"
              onClick={() => setShowDesktopGuide((v) => !v)}
              className="font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              {showDesktopGuide ? 'Ẩn hướng dẫn Desktop' : 'Xem cách chạy Kairo Desktop'}
            </button>
          </div>

          {showDesktopGuide && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Chạy Kairo Browser Desktop trên Windows / macOS (3 lệnh)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText('npm install && cd electron && npm install && npm start')
                      .catch(() => {});
                    setCopiedDesktopCmd(true);
                    setTimeout(() => setCopiedDesktopCmd(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  {copiedDesktopCmd ? (
                    <Check className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedDesktopCmd ? 'Đã chép' : 'Chép lệnh'}
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto leading-relaxed">
{`npm install
cd electron && npm install
npm start`}
              </pre>
              <p className="text-slate-500 dark:text-slate-400">
                Xuất file cài đặt .exe / .dmg: chạy <span className="font-mono text-slate-700 dark:text-slate-200">npm run build</span> rồi vào <span className="font-mono text-slate-700 dark:text-slate-200">electron/</span> chạy <span className="font-mono text-slate-700 dark:text-slate-200">npm run build:win</span> hoặc <span className="font-mono text-slate-700 dark:text-slate-200">npm run build:mac</span>.
              </p>
            </div>
          )}
        </section>

        {/* Quick Deep-Link Shortcuts */}
        {profile.shortcuts.length > 1 && (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Lối tắt mở nhanh {profile.name}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Mở tab gốc đầy đủ tính năng & giữ nguyên đăng nhập
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {profile.shortcuts.map((sc) => (
                <a
                  key={sc.url}
                  href={sc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 rounded-xl p-4 transition-colors flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                      {sc.label}
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 transition-colors" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {sc.desc}
                  </p>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Live Related Public Discussions & News inside Kairo */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Tin tức & nội dung công khai liên quan đến {profile.name}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate(`site:${page.domain}`)}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Xem thêm kết quả
            </button>
          </div>

          {loadingRelated ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : relatedNews.length === 0 ? (
            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 text-xs text-slate-500 dark:text-slate-400">
              Chưa có bài viết công khai liên quan lúc này. Bạn có thể nhập từ khóa ở ô tìm kiếm phía trên để tra cứu ngay.
            </div>
          ) : (
            <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200/80 dark:divide-slate-800">
              {relatedNews.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => onNavigate(item.url, true)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start justify-between gap-4 first:rounded-t-2xl last:rounded-b-2xl"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.source} · {item.snippet}
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
