import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  Loader2,
  Mic2,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MusicCategoryKey, MusicLyricLine, MusicPageData, MusicTrack } from '../types/browser';

interface MusicViewportProps {
  data: MusicPageData;
}

const FAVORITES_KEY = 'kairo_music_favorites_v1';

const MUSIC_CATEGORIES: Array<{ key: MusicCategoryKey; label: string; subtitle: string }> = [
  { key: 'zingchart', label: '#zingchart', subtitle: 'Bảng xếp hạng thời gian thực Zing MP3' },
  { key: 'vpop', label: 'Nhạc Trẻ V-Pop', subtitle: 'Top 100 ca khúc V-Pop thịnh hành' },
  { key: 'bolero', label: 'Bolero · Trữ Tình', subtitle: 'Top 100 nhạc trữ tình và Bolero' },
  { key: 'rap', label: 'Rap Việt', subtitle: 'Top 100 Hip-Hop và Rap Việt Nam' },
  { key: 'usuk', label: 'Âu Mỹ US-UK', subtitle: 'Top 100 bảng xếp hạng Pop Âu Mỹ' },
  { key: 'kpop', label: 'Nhạc Hàn K-Pop', subtitle: 'Top 100 ca khúc K-Pop nổi bật' },
  { key: 'edm', label: 'Nhạc Điện Tử EDM', subtitle: 'Top 100 bản phối sôi động' },
];

const QUICK_ARTISTS = ['Sơn Tùng M-TP', 'Đen Vâu', 'Lệ Quyên', 'Mỹ Tâm', 'Vũ.', 'Hòa Minzy'];

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function loadSavedFavorites(): MusicTrack[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface ResolvedStream {
  streamUrl: string;
  isFullMp3: boolean;
  bitrateLabel: string;
  duration: number;
  lyrics: MusicLyricLine[];
}

export const MusicViewport: React.FC<MusicViewportProps> = ({ data }) => {
  const [activeNav, setActiveNav] = useState<MusicCategoryKey | 'favorites' | 'search'>(
    data.query ? 'search' : data.activeCategory
  );
  const [tracks, setTracks] = useState<MusicTrack[]>(data.tracks);
  const [searchInput, setSearchInput] = useState(data.query || '');
  const [activeSearchLabel, setActiveSearchLabel] = useState(data.query || '');
  const [loadingList, setLoadingList] = useState(false);

  const [favorites, setFavorites] = useState<MusicTrack[]>(() => loadSavedFavorites());
  const [queue, setQueue] = useState<MusicTrack[]>(data.tracks);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [resolvedStream, setResolvedStream] = useState<ResolvedStream | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');

  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState<'lyrics' | 'queue'>('lyrics');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamCacheRef = useRef<Map<string, ResolvedStream>>(new Map());
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setTracks(data.tracks);
    setQueue(data.tracks);
    setSearchInput(data.query || '');
    setActiveSearchLabel(data.query || '');
    setActiveNav(data.query ? 'search' : data.activeCategory);
  }, [data]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const toggleFavorite = useCallback((track: MusicTrack) => {
    setFavorites((prev) => {
      const exists = prev.some((item) => item.id === track.id);
      if (exists) return prev.filter((item) => item.id !== track.id);
      return [track, ...prev].slice(0, 100);
    });
  }, []);

  const displayedTracks = useMemo(
    () => (activeNav === 'favorites' ? favorites : tracks),
    [activeNav, favorites, tracks]
  );

  const loadCategory = useCallback(async (category: MusicCategoryKey) => {
    setActiveNav(category);
    setActiveSearchLabel('');
    setLoadingList(true);
    setPlaybackError(null);
    try {
      const resp = await fetch(`/api/music/chart?category=${encodeURIComponent(category)}`);
      if (resp.ok) {
        const json = (await resp.json()) as { tracks?: MusicTrack[] };
        if (Array.isArray(json.tracks)) {
          setTracks(json.tracks);
        }
      }
    } catch {
      setPlaybackError('Không thể tải bảng xếp hạng lúc này.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  const runSearch = useCallback(async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) {
      loadCategory('zingchart');
      return;
    }
    setSearchInput(q);
    setActiveSearchLabel(q);
    setActiveNav('search');
    setLoadingList(true);
    setPlaybackError(null);
    try {
      const resp = await fetch(`/api/music/search?q=${encodeURIComponent(q)}`);
      if (resp.ok) {
        const json = (await resp.json()) as { tracks?: MusicTrack[] };
        setTracks(Array.isArray(json.tracks) ? json.tracks : []);
      }
    } catch {
      setPlaybackError('Không thể tìm bài hát lúc này.');
    } finally {
      setLoadingList(false);
    }
  }, [loadCategory]);

  const playTrack = useCallback(
    async (track: MusicTrack, listContext?: MusicTrack[]) => {
      if (listContext && listContext.length > 0) {
        setQueue(listContext);
      }

      // Toggle pause/resume if clicking the already active track
      if (currentTrack?.id === track.id && audioRef.current && resolvedStream?.streamUrl) {
        if (isPlaying) {
          audioRef.current.pause();
        } else {
          audioRef.current.play().catch(() => {});
        }
        return;
      }

      setCurrentTrack(track);
      setLoadingTrackId(track.id);
      setPlaybackError(null);
      setCurrentTime(0);
      setAudioDuration(track.duration || 0);

      const cached = streamCacheRef.current.get(track.id);
      if (cached) {
        setResolvedStream(cached);
        setLoadingTrackId(null);
        const audio = audioRef.current;
        if (audio) {
          audio.src = cached.streamUrl;
          audio.load();
          audio.play().catch(() => {});
        }
        return;
      }

      try {
        const params = new URLSearchParams();
        if (track.code) params.set('code', track.code);
        params.set('title', track.title);
        params.set('artists', track.artists);
        if (track.previewUrl) params.set('previewUrl', track.previewUrl);

        const resp = await fetch(`/api/music/track?${params.toString()}`);
        const payload = (await resp.json()) as Partial<ResolvedStream> & { error?: string };
        if (!resp.ok || !payload.streamUrl) {
          setResolvedStream(null);
          setIsPlaying(false);
          setPlaybackError(payload.error || 'Không phát được bài hát này.');
          return;
        }

        const resolved: ResolvedStream = {
          streamUrl: payload.streamUrl,
          isFullMp3: Boolean(payload.isFullMp3),
          bitrateLabel: payload.bitrateLabel || 'MP3 128kbps',
          duration: payload.duration || track.duration || 0,
          lyrics: Array.isArray(payload.lyrics) ? payload.lyrics : [],
        };
        streamCacheRef.current.set(track.id, resolved);
        setResolvedStream(resolved);
        if (resolved.duration > 0) setAudioDuration(resolved.duration);

        const audio = audioRef.current;
        if (audio) {
          audio.src = resolved.streamUrl;
          audio.load();
          await audio.play().catch(() => {});
        }
      } catch {
        setPlaybackError('Lỗi kết nối khi lấy luồng âm thanh MP3.');
        setIsPlaying(false);
      } finally {
        setLoadingTrackId(null);
      }
    },
    [currentTrack?.id, isPlaying, resolvedStream?.streamUrl]
  );

  const playNext = useCallback(
    (autoAdvance = false) => {
      if (queue.length === 0) return;
      if (autoAdvance && repeatMode === 'one' && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
        return;
      }
      const idx = currentTrack ? queue.findIndex((t) => t.id === currentTrack.id) : -1;
      if (shuffle && queue.length > 1) {
        let nextIdx = idx;
        while (nextIdx === idx) {
          nextIdx = Math.floor(Math.random() * queue.length);
        }
        playTrack(queue[nextIdx]);
        return;
      }
      const nextIdx = idx + 1;
      if (nextIdx < queue.length) {
        playTrack(queue[nextIdx]);
      } else if (repeatMode === 'all') {
        playTrack(queue[0]);
      } else {
        setIsPlaying(false);
      }
    },
    [currentTrack, playTrack, queue, repeatMode, shuffle]
  );

  const playPrev = useCallback(() => {
    if (audioRef.current && audioRef.current.currentTime > 4) {
      audioRef.current.currentTime = 0;
      return;
    }
    if (queue.length === 0) return;
    const idx = currentTrack ? queue.findIndex((t) => t.id === currentTrack.id) : 0;
    const prevIdx = idx > 0 ? idx - 1 : queue.length - 1;
    playTrack(queue[prevIdx]);
  }, [currentTrack, playTrack, queue]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const activeLyricIndex = useMemo(() => {
    const lines = resolvedStream?.lyrics || [];
    if (lines.length === 0) return -1;
    let active = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (currentTime + 0.25 >= lines[i].timeSec) {
        active = i;
      } else {
        break;
      }
    }
    return active;
  }, [currentTime, resolvedStream?.lyrics]);

  useEffect(() => {
    if (drawerOpen && drawerTab === 'lyrics' && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIndex, drawerOpen, drawerTab]);

  const handleSeek = (nextSec: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(nextSec)) return;
    audio.currentTime = nextSec;
    setCurrentTime(nextSec);
  };

  const activeMeta = useMemo(() => {
    if (activeNav === 'favorites') {
      return {
        title: 'Bài hát yêu thích',
        subtitle: `${favorites.length} bài hát đã lưu trên Kairo`,
      };
    }
    if (activeNav === 'search') {
      return {
        title: `Kết quả cho "${activeSearchLabel}"`,
        subtitle: `${tracks.length} bài hát MP3 tìm thấy`,
      };
    }
    const found = MUSIC_CATEGORIES.find((c) => c.key === activeNav) || MUSIC_CATEGORIES[0];
    return { title: found.label, subtitle: found.subtitle };
  }, [activeNav, activeSearchLabel, favorites.length, tracks.length]);

  const featuredTrack = currentTrack || displayedTracks[0] || null;
  const effectiveDuration = audioDuration || currentTrack?.duration || 0;
  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div className="h-full w-full flex flex-col bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 overflow-hidden select-none">
      {/* Hidden native HTML5 Audio Engine */}
      <audio
        ref={audioRef}
        preload="auto"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setAudioDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => playNext(true)}
        onError={() => {
          setIsPlaying(false);
          setPlaybackError('Không thể phát luồng MP3 của bài này. Hãy chọn bài khác.');
        }}
      />

      {/* Main 3-Column Studio Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Navigation Rail */}
        <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-4 overflow-y-auto">
          <div className="px-2.5 pb-4 mb-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
              <Music2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                {data.portalName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Trình phát MP3
              </div>
            </div>
          </div>

          <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-2.5 mb-1.5">
            Bảng xếp hạng & Top 100
          </div>
          <nav className="space-y-0.5">
            {MUSIC_CATEGORIES.map((cat) => {
              const active = activeNav === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => loadCategory(cat.key)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-2.5 mb-1.5">
              Thư viện cá nhân
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('favorites')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                activeNav === 'favorites'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Heart className="w-3.5 h-3.5 shrink-0" />
                Yêu thích
              </span>
              <span className="text-[11px] tabular-nums opacity-80">{favorites.length}</span>
            </button>
          </div>
        </aside>

        {/* Center Main Content */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* Top Search Header */}
          <header className="shrink-0 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-wrap items-center justify-between gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch(searchInput);
              }}
              className="flex-1 min-w-[220px] max-w-xl relative flex items-center"
            >
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm bài hát, ca sĩ, album nhạc MP3..."
                className="w-full h-9 pl-10 pr-16 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    loadCategory('zingchart');
                  }}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-11 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1.5 px-2.5 py-1 rounded-md bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-medium transition-colors whitespace-nowrap"
              >
                Tìm
              </button>
            </form>

            {/* Mobile/Tablet Category Quick Switcher */}
            <div className="flex lg:hidden items-center gap-1 overflow-x-auto max-w-full">
              {MUSIC_CATEGORIES.slice(0, 5).map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => loadCategory(cat.key)}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    activeNav === cat.key
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="hidden sm:flex items-center gap-1.5">
              {QUICK_ARTISTS.slice(0, 4).map((artist) => (
                <button
                  key={artist}
                  type="button"
                  onClick={() => runSearch(artist)}
                  className="px-2.5 py-1.5 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {artist}
                </button>
              ))}
            </div>
          </header>

          {/* Scrollable Chart & Tracklist */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
            {/* Hero Spotlight Bar */}
            <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                  {featuredTrack?.thumbnail && !brokenImages[featuredTrack.id] ? (
                    <img
                      src={featuredTrack.thumbnail}
                      alt={featuredTrack.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [featuredTrack.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Disc3 className="w-8 h-8 text-violet-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    {activeMeta.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {activeMeta.subtitle}
                    {displayedTracks.length > 0 && ` · ${displayedTracks.length} bài hát`}
                  </p>
                  {currentTrack && (
                    <p className="text-xs text-violet-600 dark:text-violet-400 font-medium mt-1.5 truncate">
                      Đang chọn: {currentTrack.title} — {currentTrack.artists}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={displayedTracks.length === 0}
                  onClick={() => {
                    if (displayedTracks.length > 0) {
                      playTrack(displayedTracks[0], displayedTracks);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Phát tất cả
                </button>
                <button
                  type="button"
                  disabled={displayedTracks.length === 0}
                  onClick={() => {
                    if (displayedTracks.length === 0) return;
                    setShuffle(true);
                    const rand = Math.floor(Math.random() * displayedTracks.length);
                    playTrack(displayedTracks[rand], displayedTracks);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Ngẫu nhiên
                </button>
              </div>
            </section>

            {playbackError && (
              <div className="px-4 py-2.5 rounded-lg border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-2">
                <span>{playbackError}</span>
                <button
                  type="button"
                  onClick={() => setPlaybackError(null)}
                  className="text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap"
                >
                  Đóng
                </button>
              </div>
            )}

            {/* Tracklist Table */}
            {loadingList ? (
              <div className="space-y-2">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-14 rounded-lg bg-slate-200/70 dark:bg-slate-800/60 animate-pulse"
                  />
                ))}
              </div>
            ) : displayedTracks.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <Music2 className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {activeNav === 'favorites'
                    ? 'Bạn chưa lưu bài hát yêu thích nào.'
                    : 'Không tìm thấy bài hát phù hợp.'}
                </p>
                <button
                  type="button"
                  onClick={() => loadCategory('zingchart')}
                  className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-medium hover:bg-violet-500 transition-colors"
                >
                  Xem #zingchart
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 border-t border-b border-slate-200 dark:border-slate-800">
                {displayedTracks.map((track, index) => {
                  const isCurrent = currentTrack?.id === track.id;
                  const isLoadingThis = loadingTrackId === track.id;
                  const isFav = favoriteIds.has(track.id);
                  const rankNum = track.rank || index + 1;

                  return (
                    <div
                      key={track.id}
                      onClick={() => playTrack(track, displayedTracks)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          playTrack(track, displayedTracks);
                        }
                      }}
                      className={`group flex items-center gap-3 px-2.5 py-2.5 cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-violet-50 dark:bg-violet-950/35'
                          : 'hover:bg-slate-100/90 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {/* Rank */}
                      <div
                        className={`w-7 text-center text-xs font-bold tabular-nums shrink-0 ${
                          rankNum === 1
                            ? 'text-sky-600 dark:text-sky-400'
                            : rankNum === 2
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : rankNum === 3
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {String(rankNum).padStart(2, '0')}
                      </div>

                      {/* Cover Art + Play Affordance */}
                      <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                        {track.thumbnail && !brokenImages[track.id] ? (
                          <img
                            src={track.thumbnail}
                            alt={track.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({ ...prev, [track.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Music2 className="w-4 h-4 text-slate-400" />
                        )}
                        <div
                          className={`absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity ${
                            isCurrent || isLoadingThis
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {isLoadingThis ? (
                            <Loader2 className="w-4 h-4 text-white animate-spin" />
                          ) : isCurrent && isPlaying ? (
                            <Pause className="w-4 h-4 text-white fill-current" />
                          ) : (
                            <Play className="w-4 h-4 text-white fill-current" />
                          )}
                        </div>
                      </div>

                      {/* Title & Artist */}
                      <div className="flex-1 min-w-0">
                        <div
                          className={`text-xs sm:text-sm font-semibold truncate ${
                            isCurrent
                              ? 'text-violet-700 dark:text-violet-300'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {track.artists}
                          {track.album ? ` · ${track.album}` : ''}
                        </div>
                      </div>

                      {/* Audio Format Metadata (Clean unboxed text) */}
                      <div className="hidden md:block text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                        {track.isFullMp3 ? 'MP3 128kbps' : 'Nghe thử 30s'}
                      </div>

                      {/* Favorite */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(track);
                        }}
                        aria-label={isFav ? 'Bỏ yêu thích' : 'Lưu yêu thích'}
                        className={`p-2 rounded-lg transition-colors shrink-0 ${
                          isFav
                            ? 'text-rose-500'
                            : 'text-slate-400 hover:text-rose-500 opacity-70 group-hover:opacity-100'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>

                      {/* Duration */}
                      <div className="w-11 text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatDuration(track.duration)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>

        {/* Right Synced Lyrics & Queue Drawer */}
        {drawerOpen && (
          <aside className="hidden xl:flex w-80 shrink-0 flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
            <div className="px-3 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 flex-1">
                <button
                  type="button"
                  onClick={() => setDrawerTab('lyrics')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    drawerTab === 'lyrics'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Mic2 className="w-3.5 h-3.5" />
                  Lời bài hát
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('queue')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    drawerTab === 'queue'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  Danh sách ({queue.length})
                </button>
              </div>
            </div>

            {drawerTab === 'lyrics' ? (
              <div className="flex-1 overflow-y-auto px-4 py-5 space-y-2.5">
                {!currentTrack ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2 px-4">
                    <Mic2 className="w-7 h-7 opacity-60" />
                    <p>Chọn một bài hát bên trái để phát MP3 và xem lời đồng bộ Karaoke.</p>
                  </div>
                ) : resolvedStream && resolvedStream.lyrics.length > 0 ? (
                  <>
                    <div className="pb-3 mb-2 border-b border-slate-200 dark:border-slate-800">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {currentTrack.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {currentTrack.artists} · Bấm vào câu hát để tua
                      </div>
                    </div>
                    {resolvedStream.lyrics.map((line, idx) => {
                      const isActive = idx === activeLyricIndex;
                      return (
                        <button
                          key={`${line.timeSec}-${idx}`}
                          ref={isActive ? activeLyricRef : null}
                          type="button"
                          onClick={() => handleSeek(line.timeSec)}
                          className={`block w-full text-left py-1 text-sm leading-relaxed transition-colors ${
                            isActive
                              ? 'text-violet-600 dark:text-violet-400 font-semibold'
                              : idx < activeLyricIndex
                              ? 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                              : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {line.text}
                        </button>
                      );
                    })}
                  </>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-2 px-4">
                    <Mic2 className="w-7 h-7 opacity-60" />
                    <p>Chưa có lời đồng bộ cho bài hát này.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                {queue.map((item) => {
                  const isCurrent = currentTrack?.id === item.id;
                  return (
                    <button
                      key={`q-${item.id}`}
                      type="button"
                      onClick={() => playTrack(item)}
                      className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors ${
                        isCurrent
                          ? 'bg-violet-50 dark:bg-violet-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-md overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                        {item.thumbnail && !brokenImages[item.id] ? (
                          <img
                            src={item.thumbnail}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Music2 className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div
                          className={`text-xs font-medium truncate ${
                            isCurrent
                              ? 'text-violet-700 dark:text-violet-300'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.artists}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {formatDuration(item.duration)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Persistent Native MP3 Audio Player Dock */}
      <footer className="shrink-0 h-[76px] px-4 sm:px-5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-center justify-between gap-4">
        {/* Left: Now Playing Info */}
        <div className="flex items-center gap-3 w-52 sm:w-64 min-w-0 shrink-0">
          <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 flex items-center justify-center">
            {currentTrack?.thumbnail && !brokenImages[currentTrack.id] ? (
              <img
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Disc3 className="w-5 h-5 text-violet-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
              {currentTrack ? currentTrack.title : 'Chọn bài hát để phát MP3'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {currentTrack
                ? `${currentTrack.artists}${resolvedStream ? ` · ${resolvedStream.bitrateLabel}` : ''}`
                : `${data.portalName} · Audio trực tiếp`}
            </div>
          </div>
          {currentTrack && (
            <button
              type="button"
              onClick={() => toggleFavorite(currentTrack)}
              aria-label="Yêu thích"
              className={`p-1.5 rounded-md transition-colors shrink-0 ${
                favoriteIds.has(currentTrack.id)
                  ? 'text-rose-500'
                  : 'text-slate-400 hover:text-rose-500'
              }`}
            >
              <Heart
                className={`w-4 h-4 ${favoriteIds.has(currentTrack.id) ? 'fill-current' : ''}`}
              />
            </button>
          )}
        </div>

        {/* Center: Transport Controls + Interactive Seek Bar */}
        <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5 min-w-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShuffle((s) => !s)}
              title="Phát ngẫu nhiên"
              className={`p-1.5 rounded-md transition-colors ${
                shuffle
                  ? 'text-violet-600 dark:text-violet-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={playPrev}
              title="Bài trước"
              className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!currentTrack) {
                  if (displayedTracks[0]) playTrack(displayedTracks[0], displayedTracks);
                  return;
                }
                const audio = audioRef.current;
                if (!audio) return;
                if (isPlaying) audio.pause();
                else audio.play().catch(() => {});
              }}
              title={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
              className="w-9 h-9 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center transition-colors shrink-0"
            >
              {loadingTrackId ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => playNext(false)}
              title="Bài tiếp theo"
              className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={() =>
                setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
              }
              title={
                repeatMode === 'one'
                  ? 'Lặp lại 1 bài'
                  : repeatMode === 'all'
                  ? 'Lặp lại danh sách'
                  : 'Không lặp'
              }
              className={`p-1.5 rounded-md transition-colors ${
                repeatMode !== 'off'
                  ? 'text-violet-600 dark:text-violet-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-3.5 h-3.5" />
              ) : (
                <Repeat className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5">
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 w-10 text-right shrink-0">
              {formatDuration(currentTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-violet-600 dark:bg-violet-500 transition-[width] duration-100"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={effectiveDuration || 100}
                step={0.5}
                value={Math.min(currentTime, effectiveDuration || 100)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label="Tua nhạc"
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 w-10 shrink-0">
              {formatDuration(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Right: Volume & Lyrics/Queue Drawer Toggle */}
        <div className="hidden md:flex items-center justify-end gap-2.5 w-48 shrink-0">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            {muted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={muted ? 0 : volume}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVolume(v);
              if (v > 0 && muted) setMuted(false);
            }}
            aria-label="Âm lượng"
            className="w-20 accent-violet-600 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            title="Ẩn / Hiện lời bài hát & danh sách phát"
            className={`hidden xl:inline-flex p-1.5 rounded-md transition-colors ${
              drawerOpen
                ? 'bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Mic2 className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
