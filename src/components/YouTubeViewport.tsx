import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Film,
  Maximize2,
  Minimize2,
  Music2,
  PictureInPicture2,
  Play,
  Search,
  ShieldCheck,
  ThumbsUp,
  Tv,
  UserRound,
} from 'lucide-react';
import { PipVideoState, YouTubePageData, YouTubeVideoItem } from '../types/browser';

interface YouTubeViewportProps {
  data: YouTubePageData;
  siteName?: string;
  onNavigateUrl: (url: string) => void;
  onOpenPip: (video: PipVideoState) => void;
}

const YT_TOPICS = [
  { label: 'Thịnh hành', query: 'thịnh hành việt nam hôm nay' },
  { label: 'Âm nhạc', query: 'nhạc trẻ việt nam mới nhất' },
  { label: 'Công nghệ', query: 'review công nghệ mới nhất việt nam' },
  { label: 'Tin tức', query: 'tin tức thời sự việt nam hôm nay' },
  { label: 'Lập trình', query: 'lập trình web javascript react tiếng việt' },
  { label: 'Podcast', query: 'podcast phát triển bản thân tiếng việt' },
  { label: 'Lo-fi', query: 'lofi hip hop beats to study relax' },
];

const MUSIC_TOPICS = [
  { label: '#zingchart', query: 'zing mp3 top nhạc trẻ việt nam hot nhất hiện nay' },
  { label: 'V-Pop Mới', query: 'nhạc vpop mới phát hành official mv' },
  { label: 'Ballad Việt', query: 'nhạc ballad việt nam hay nhất' },
  { label: 'Rap Việt', query: 'rap việt mới nhất official' },
  { label: 'US-UK Hot', query: 'top us uk pop songs billboard official' },
  { label: 'Lo-fi Chill', query: 'nhạc lofi chill việt nam không lời' },
  { label: 'Bolero', query: 'nhạc bolero trữ tình chọn lọc' },
];

function parseTimestampToSeconds(ts: string): number {
  const parts = ts.split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

const TOKEN_RE = /(https?:\/\/[^\s<>()]+|\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b)/g;

function renderRichDescription(
  text: string,
  onJumpTimestamp: (sec: number) => void,
  onNavigateUrl: (url: string) => void
): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(TOKEN_RE);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, idx) => {
          if (/^https?:\/\//.test(part)) {
            const cleanUrl = part.replace(/[.,);!?]+$/, '');
            const trailing = part.slice(cleanUrl.length);
            return (
              <React.Fragment key={idx}>
                <button
                  type="button"
                  onClick={() => onNavigateUrl(cleanUrl)}
                  className="text-blue-600 dark:text-blue-400 hover:underline break-all text-left"
                >
                  {cleanUrl}
                </button>
                {trailing}
              </React.Fragment>
            );
          }
          if (/^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(part)) {
            const sec = parseTimestampToSeconds(part);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onJumpTimestamp(sec)}
                className="font-mono text-xs px-1 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors"
                title={`Chuyển tới ${part}`}
              >
                {part}
              </button>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const YouTubeViewport: React.FC<YouTubeViewportProps> = ({
  data,
  siteName,
  onNavigateUrl,
  onOpenPip,
}) => {
  const isMusicPortal =
    siteName === 'Zing MP3' || siteName === 'NhacCuaTui' || siteName === 'YouTube Music';
  const topics = isMusicPortal ? MUSIC_TOPICS : YT_TOPICS;
  const homeUrl =
    siteName === 'Zing MP3'
      ? 'https://zingmp3.vn/'
      : siteName === 'NhacCuaTui'
      ? 'https://www.nhaccuatui.com/'
      : 'https://www.youtube.com/';

  const [searchText, setSearchText] = useState(data.query || '');
  const [videos, setVideos] = useState<YouTubeVideoItem[]>(data.videos);
  const [isSearching, setIsSearching] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [activeTopic, setActiveTopic] = useState<string>(data.query ? '' : topics[0].label);

  // Watch mode interactive state
  const [startSeconds, setStartSeconds] = useState<number>(0);
  const [descExpanded, setDescExpanded] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'related' | 'channel'>('related');
  const [channelVideos, setChannelVideos] = useState<YouTubeVideoItem[] | null>(null);
  const [loadingChannelVideos, setLoadingChannelVideos] = useState(false);

  // Channel mode interactive state
  const [channelFilter, setChannelFilter] = useState('');
  const [bioExpanded, setBioExpanded] = useState(false);

  const activeVideoId = data.mode === 'watch' ? data.videoId : null;
  const channelInfo = data.mode === 'channel' ? data.channel : null;

  const runYouTubeSearch = async (query: string, topicLabel = '') => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setActiveTopic(topicLabel);
    setSearchText(topicLabel ? '' : trimmed);
    setIsSearching(true);
    try {
      const resp = await fetch(`/api/youtube?q=${encodeURIComponent(trimmed)}`);
      if (resp.ok) {
        const json = (await resp.json()) as { videos?: YouTubeVideoItem[] };
        if (Array.isArray(json.videos)) {
          setVideos(json.videos);
        }
      }
    } catch {
      // keep existing results
    } finally {
      setIsSearching(false);
    }
  };

  const loadSameChannelVideos = async () => {
    setSidebarTab('channel');
    if (channelVideos !== null || !data.channelUrl || loadingChannelVideos) return;
    setLoadingChannelVideos(true);
    try {
      const resp = await fetch(
        `/api/youtube/channel?url=${encodeURIComponent(data.channelUrl)}`
      );
      if (resp.ok) {
        const json = (await resp.json()) as { videos?: YouTubeVideoItem[] };
        const filtered = (json.videos || []).filter((v) => v.id !== activeVideoId);
        setChannelVideos(filtered);
      } else {
        setChannelVideos([]);
      }
    } catch {
      setChannelVideos([]);
    } finally {
      setLoadingChannelVideos(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchText.trim()) return;
    if (activeVideoId || channelInfo) {
      onNavigateUrl(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(searchText.trim())}`
      );
    } else {
      void runYouTubeSearch(searchText);
    }
  };

  const filteredChannelGridVideos = useMemo(() => {
    if (!channelInfo) return videos;
    const q = channelFilter.trim().toLowerCase();
    if (!q) return videos;
    return videos.filter((v) => v.title.toLowerCase().includes(q));
  }, [channelInfo, channelFilter, videos]);

  const activeSidebarVideos =
    sidebarTab === 'channel' ? channelVideos || [] : videos;

  return (
    <div className="h-full w-full overflow-y-auto bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Top YouTube / Music Bar */}
      <div className="sticky top-0 z-20 px-4 sm:px-6 py-3 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {(activeVideoId || channelInfo) && (
              <button
                type="button"
                onClick={() => onNavigateUrl(homeUrl)}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Quay lại trang chủ"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateUrl(homeUrl)}
              className="flex items-center gap-2 shrink-0"
            >
              {isMusicPortal ? (
                <span className="w-7 h-6 rounded-md bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center">
                  <Music2 className="w-3.5 h-3.5" />
                </span>
              ) : (
                <span className="w-7 h-5 rounded-md bg-red-600 text-white flex items-center justify-center">
                  <Play className="w-3 h-3 fill-white ml-0.5" />
                </span>
              )}
              <span className="font-display font-bold text-sm tracking-tight">
                {isMusicPortal ? siteName : 'YouTube'}{' '}
                <span className="text-slate-400 font-normal">
                  · {isMusicPortal ? 'Kairo Music' : 'Kairo Cinema'}
                </span>
              </span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 max-w-xl min-w-[220px]">
            <div className="flex items-center h-9 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 gap-2 focus-within:border-red-500/60 transition-colors">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={
                  isMusicPortal
                    ? 'Tìm bài hát, ca sĩ, MV trên Kairo Music...'
                    : 'Tìm kiếm video, kênh YouTube, bài hát...'
                }
                className="flex-1 bg-transparent text-xs sm:text-sm focus:outline-none placeholder:text-slate-400"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
              >
                Tìm
              </button>
            </div>
          </form>

          <div className="hidden md:flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4" />
            <span>{isMusicPortal ? 'Nghe nhạc không quảng cáo' : 'No-Cookie Privacy'}</span>
          </div>
        </div>

        {/* Category Filters (in Hub view) */}
        {!activeVideoId && !channelInfo && (
          <div className="max-w-7xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2.5">
            {topics.map((topic) => (
              <button
                key={topic.label}
                type="button"
                onClick={() => void runYouTubeSearch(topic.query, topic.label)}
                className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTopic === topic.label
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {topic.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* MODE 1: WATCH PAGE (Player + Rich Creator Card + Interactive Description + Dual Sidebar) */}
      {activeVideoId ? (
        <div
          className={`mx-auto px-4 sm:px-6 py-5 ${
            theaterMode ? 'max-w-none' : 'max-w-7xl'
          }`}
        >
          <div
            className={`grid gap-6 ${
              theaterMode ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
            }`}
          >
            {/* Video Player & Creator Details Column */}
            <div className={theaterMode ? 'w-full' : 'lg:col-span-8'}>
              <div
                className={`w-full rounded-2xl overflow-hidden bg-black shadow-lg border border-slate-200 dark:border-slate-800 ${
                  theaterMode ? 'aspect-[21/9] max-h-[76vh]' : 'aspect-video'
                }`}
              >
                <iframe
                  key={`${activeVideoId}-${startSeconds}`}
                  title={data.videoTitle || 'YouTube Video'}
                  src={`https://www.youtube-nocookie.com/embed/${activeVideoId}?autoplay=1&rel=0&modestbranding=1${
                    startSeconds > 0 ? `&start=${startSeconds}` : ''
                  }`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full h-full border-0"
                />
              </div>

              {/* Title + Stats Row */}
              <div className="mt-4 space-y-3">
                <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                  {data.videoTitle || 'Video YouTube'}
                </h1>

                {/* Creator Bar + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={!data.channelUrl}
                      onClick={() => data.channelUrl && onNavigateUrl(data.channelUrl)}
                      className="flex items-center gap-3 text-left group min-w-0 disabled:cursor-default"
                      title={data.channelUrl ? `Mở trang kênh ${data.channelName}` : undefined}
                    >
                      {data.channelAvatar ? (
                        <img
                          src={data.channelAvatar}
                          alt={data.channelName || 'Channel'}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0 group-hover:ring-2 group-hover:ring-red-500/60 transition-all"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                          <UserRound className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                          {data.channelName || 'YouTube'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {data.subscriberCount || 'Kênh YouTube'}
                        </p>
                      </div>
                    </button>

                    {data.channelUrl && (
                      <button
                        type="button"
                        onClick={() => onNavigateUrl(data.channelUrl!)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity shrink-0"
                      >
                        Xem kênh
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {data.likes && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        {data.likes}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPip({
                          videoId: activeVideoId,
                          title: data.videoTitle || 'Video YouTube',
                          channelName: data.channelName,
                          sourceUrl: `https://www.youtube.com/watch?v=${activeVideoId}`,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-red-600/10 text-red-600 dark:text-red-400 hover:bg-red-600/20 transition-colors"
                      title="Thu nhỏ video nổi góc màn hình để vừa xem vừa lướt tab khác"
                    >
                      <PictureInPicture2 className="w-3.5 h-3.5" />
                      Video nổi (PiP)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheaterMode((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      {theaterMode ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5" />
                          Thu gọn
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5" />
                          Rạp phim
                        </>
                      )}
                    </button>
                    <a
                      href={`https://www.youtube.com/watch?v=${activeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Mở gốc
                    </a>
                  </div>
                </div>

                {/* Video Stats + Expandable Full Description Box */}
                <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {data.views && <span>{data.views}</span>}
                    {data.views && data.publishedDate && <span aria-hidden="true">·</span>}
                    {data.publishedDate && <span>{data.publishedDate}</span>}
                    {!data.views && !data.publishedDate && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Phát bảo vệ quyền riêng tư qua youtube-nocookie.com
                      </span>
                    )}
                  </div>

                  {data.description ? (
                    <div className="space-y-2">
                      <div
                        className={`text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words ${
                          descExpanded ? '' : 'line-clamp-3'
                        }`}
                      >
                        {renderRichDescription(
                          data.description,
                          (sec) => setStartSeconds(sec),
                          onNavigateUrl
                        )}
                      </div>
                      {data.description.length > 160 && (
                        <button
                          type="button"
                          onClick={() => setDescExpanded((v) => !v)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          {descExpanded ? (
                            <>
                              Thu gọn <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              Xem thêm mô tả <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Video này chưa có phần mô tả chi tiết.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Dual-Tab Sidebar: Đề xuất (Real Related) & Cùng kênh (Same Creator Videos) */}
            <div className={theaterMode ? 'space-y-3' : 'lg:col-span-4 space-y-3'}>
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSidebarTab('related')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    sidebarTab === 'related'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Tv className="w-3.5 h-3.5 text-red-500" />
                  Đề xuất
                </button>
                {data.channelUrl && (
                  <button
                    type="button"
                    onClick={() => void loadSameChannelVideos()}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      sidebarTab === 'channel'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5 text-blue-500" />
                    Cùng kênh
                  </button>
                )}
              </div>

              {sidebarTab === 'channel' && loadingChannelVideos ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex gap-2.5 animate-pulse">
                      <div className="w-36 aspect-video rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-3.5 w-full rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-900" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activeSidebarVideos.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 space-y-2">
                  <p>Chưa có video nào trong danh sách này.</p>
                  {sidebarTab === 'channel' && data.channelUrl && (
                    <button
                      type="button"
                      onClick={() => onNavigateUrl(data.channelUrl!)}
                      className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                    >
                      Mở trang kênh đầy đủ →
                    </button>
                  )}
                </div>
              ) : (
                <div
                  className={
                    theaterMode
                      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
                      : 'space-y-2.5'
                  }
                >
                  {activeSidebarVideos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onNavigateUrl(`https://www.youtube.com/watch?v=${v.id}`)}
                      className={`group text-left rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors ${
                        theaterMode ? 'flex flex-col gap-2' : 'flex items-start gap-2.5 w-full'
                      }`}
                    >
                      <div
                        className={`relative rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 ${
                          theaterMode ? 'w-full aspect-video' : 'w-36 aspect-video'
                        }`}
                      >
                        <img
                          src={v.thumbnail}
                          alt={v.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                        />
                        {v.duration && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono">
                            {v.duration}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                          {v.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {v.channel}
                        </p>
                        {(v.views || v.publishedText) && (
                          <p className="text-[10px] text-slate-400 truncate">
                            {[v.views, v.publishedText].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                  {sidebarTab === 'channel' && data.channelUrl && (
                    <button
                      type="button"
                      onClick={() => onNavigateUrl(data.channelUrl!)}
                      className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      Xem tất cả video trên kênh {data.channelName} →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : channelInfo ? (
        /* MODE 2: NATIVE CREATOR CHANNEL PAGE */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-6">
          {/* Channel Banner */}
          {channelInfo.banner && (
            <div className="w-full h-32 sm:h-48 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800">
              <img
                src={channelInfo.banner}
                alt={channelInfo.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Channel Header Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-start gap-4 min-w-0">
              {channelInfo.avatar ? (
                <img
                  src={channelInfo.avatar}
                  alt={channelInfo.title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                  <UserRound className="w-8 h-8" />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white truncate">
                  {channelInfo.title}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {channelInfo.handle && (
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                      {channelInfo.handle}
                    </span>
                  )}
                  {channelInfo.subscribers && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{channelInfo.subscribers}</span>
                    </>
                  )}
                  {channelInfo.videoCount && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{channelInfo.videoCount}</span>
                    </>
                  )}
                </div>
                {channelInfo.description && (
                  <div className="pt-1">
                    <p
                      className={`text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl ${
                        bioExpanded ? 'whitespace-pre-wrap' : 'line-clamp-2'
                      }`}
                    >
                      {channelInfo.description}
                    </p>
                    {channelInfo.description.length > 120 && (
                      <button
                        type="button"
                        onClick={() => setBioExpanded((v) => !v)}
                        className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:underline"
                      >
                        {bioExpanded ? 'Thu gọn giới thiệu' : 'Xem thêm giới thiệu'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <a
              href={channelInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 self-start sm:self-center"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Mở kênh gốc
            </a>
          </div>

          {/* Channel Videos Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-red-500" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Video của kênh ({filteredChannelGridVideos.length})
              </h2>
            </div>
            <div className="flex items-center h-8 w-full sm:w-64 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                placeholder="Lọc video trong kênh này..."
                className="flex-1 bg-transparent text-xs focus:outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Channel Videos Grid */}
          {filteredChannelGridVideos.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-500">
              Không tìm thấy video phù hợp trong kênh này.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredChannelGridVideos.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onNavigateUrl(`https://www.youtube.com/watch?v=${v.id}`)}
                  className="group text-left space-y-2.5 rounded-2xl p-2 -m-2 hover:bg-slate-100/80 dark:hover:bg-slate-900 transition-colors"
                >
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                    <img
                      src={v.thumbnail}
                      alt={v.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                      <span className="w-10 h-10 rounded-full bg-red-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all shadow-lg">
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      </span>
                    </div>
                    {v.duration && (
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono">
                        {v.duration}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 px-0.5">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                      {v.title}
                    </h3>
                    {(v.views || v.publishedText) && (
                      <p className="text-[11px] text-slate-400 truncate">
                        {[v.views, v.publishedText].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* MODE 3: HUB & SEARCH GRID (with clickable channel names) */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          {isSearching ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-2.5 animate-pulse">
                  <div className="aspect-video rounded-xl bg-slate-200 dark:bg-slate-800" />
                  <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-900" />
                </div>
              ))}
            </div>
          ) : videos.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Chưa tìm thấy video nào cho từ khóa này.
              </p>
              <p className="text-xs text-slate-500">
                Thử nhập từ khóa khác hoặc chọn một chủ đề ở thanh trên.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {videos.map((v) => (
                <div
                  key={v.id}
                  className="group space-y-2.5 rounded-2xl p-2 -m-2 hover:bg-slate-100/80 dark:hover:bg-slate-900 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onNavigateUrl(`https://www.youtube.com/watch?v=${v.id}`)}
                    className="block w-full text-left space-y-2"
                  >
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                      <img
                        src={v.thumbnail}
                        alt={v.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                        <span className="w-10 h-10 rounded-full bg-red-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all shadow-lg">
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        </span>
                      </div>
                      {v.duration && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono">
                          {v.duration}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors px-0.5">
                      {v.title}
                    </h3>
                  </button>
                  <div className="space-y-0.5 px-0.5">
                    {v.channelUrl ? (
                      <button
                        type="button"
                        onClick={() => onNavigateUrl(v.channelUrl!)}
                        className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline truncate block max-w-full text-left"
                        title={`Mở trang kênh ${v.channel}`}
                      >
                        {v.channel}
                      </button>
                    ) : (
                      <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                        {v.channel}
                      </p>
                    )}
                    {(v.views || v.publishedText) && (
                      <p className="text-[11px] text-slate-400 truncate">
                        {[v.views, v.publishedText].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
