import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Disc3,
  Download,
  Flame,
  Heart,
  Loader2,
  Mic2,
  Music,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react';
import { apiUrl } from '../../utils/api';
import { triggerHaptic } from '../../utils/eitaa';
import { MUSIC_TRACKS } from '../../data/content';
import type { MusicTrack } from '../../utils/musicEngine';

export interface LiveTrack {
  id: string;
  title: string;
  performer: string;
  album: string;
  cover: string | null;
  durationSec: number;
  sizeBytes: number;
  likeCount: number;
  listenCount: number;
  streamPath: string;
  downloadPath: string;
  isOfflineFallback?: boolean;
}

export interface LiveArtist {
  id: string;
  name: string;
  thumbnail: string | null;
  trackCount: number;
  listenCount: number;
  likeCount: number;
}

interface MusicAppProps {
  currentTrack: MusicTrack;
  isPlaying: boolean;
  progressSec: number;
  volume: number;
  shuffle: boolean;
  repeat: boolean;
  extraTracks?: MusicTrack[];
  activeLiveTrack?: LiveTrack | null;
  liveIsPlaying?: boolean;
  liveProgress?: number;
  liveDuration?: number;
  onPlayLiveTrack?: (track: LiveTrack, queue: LiveTrack[]) => void;
  onToggleLivePlay?: () => void;
  onSeekLive?: (sec: number) => void;
  onNextLive?: () => void;
  onPrevLive?: () => void;
  onSelectTrack: (track: MusicTrack, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
}

type MusicTab = 'new' | 'topweek' | 'topartist' | 'search' | 'favorites' | 'ambient';

const FAVORITES_KEY = 'eitaa_music_favorites_v1';

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatSizeFa(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(1)} ${units[idx]}`;
}

function formatCompact(n: number): string {
  if (!n || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function MusicApp({
  currentTrack,
  isPlaying,
  progressSec,
  volume,
  shuffle,
  repeat,
  extraTracks = [],
  activeLiveTrack = null,
  liveIsPlaying = false,
  liveProgress = 0,
  liveDuration = 0,
  onPlayLiveTrack,
  onToggleLivePlay,
  onSeekLive,
  onNextLive,
  onPrevLive,
  onSelectTrack,
  onTogglePlay,
  onSeek,
  onNext,
  onPrev,
  onVolumeChange,
  onToggleShuffle,
  onToggleRepeat,
}: MusicAppProps) {
  const [tab, setTab] = useState<MusicTab>('new');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);

  const [newTracks, setNewTracks] = useState<LiveTrack[]>([]);
  const [topTracks, setTopTracks] = useState<LiveTrack[]>([]);
  const [topTracksPrevWeek, setTopTracksPrevWeek] = useState<string | null>(null);
  const [topArtists, setTopArtists] = useState<LiveArtist[]>([]);
  const [topArtistsPrevWeek, setTopArtistsPrevWeek] = useState<string | null>(null);

  const [selectedArtist, setSelectedArtist] = useState<LiveArtist | null>(null);
  const [artistTracks, setArtistTracks] = useState<LiveTrack[]>([]);
  const [artistLoading, setArtistLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LiveTrack[]>([]);
  const [searching, setSearching] = useState(false);

  const [favorites, setFavorites] = useState<LiveTrack[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  const loadNewTracks = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(apiUrl('/api/music/new'));
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      if (!res.ok) {
        setErrorMsg(data.error || 'ارتباط با سرویس آهنگیفای برقرار نشد.');
        setNewTracks([]);
        return;
      }
      setNewTracks(Array.isArray(data.tracks) ? data.tracks : []);
    } catch {
      setErrorMsg('خطا در دریافت لیست آهنگ‌های جدید.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTopTracks = useCallback(async (week = '') => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = week ? `?week=${encodeURIComponent(week)}` : '';
      const res = await fetch(apiUrl(`/api/music/top-tracks${qs}`));
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      if (!res.ok) {
        setErrorMsg(data.error || 'دریافت داغ‌ترین‌های هفته ناموفق بود.');
        return;
      }
      const next = Array.isArray(data.tracks) ? data.tracks : [];
      setTopTracks((prev) => (week ? [...prev, ...next.filter((t: LiveTrack) => !prev.some((p) => p.id === t.id))] : next));
      setTopTracksPrevWeek(data.prevWeek || null);
    } catch {
      setErrorMsg('خطا در دریافت چارت هفتگی.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTopArtists = useCallback(async (week = '') => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = week ? `?week=${encodeURIComponent(week)}` : '';
      const res = await fetch(apiUrl(`/api/music/top-artists${qs}`));
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      if (!res.ok) {
        setErrorMsg(data.error || 'دریافت هنرمندان برتر ناموفق بود.');
        return;
      }
      const next = Array.isArray(data.artists) ? data.artists : [];
      setTopArtists((prev) => (week ? [...prev, ...next.filter((a: LiveArtist) => !prev.some((p) => p.id === a.id))] : next));
      setTopArtistsPrevWeek(data.prevWeek || null);
    } catch {
      setErrorMsg('خطا در دریافت لیست هنرمندان.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load on mount
  useEffect(() => {
    void loadNewTracks();
  }, [loadNewTracks]);

  const handleTabChange = (next: MusicTab) => {
    triggerHaptic('select');
    setTab(next);
    setSelectedArtist(null);
    setErrorMsg(null);
    if (next === 'new' && newTracks.length === 0) void loadNewTracks();
    if (next === 'topweek' && topTracks.length === 0) void loadTopTracks();
    if (next === 'topartist' && topArtists.length === 0) void loadTopArtists();
    if (next === 'search') {
      window.setTimeout(() => searchInputRef.current?.focus(), 80);
    }
  };

  const handleOpenArtist = async (artist: LiveArtist) => {
    setSelectedArtist(artist);
    setArtistLoading(true);
    setArtistTracks([]);
    try {
      const res = await fetch(apiUrl(`/api/music/artist/${encodeURIComponent(artist.id)}`));
      const data = await res.json();
      setArtistTracks(Array.isArray(data.tracks) ? data.tracks : []);
    } catch {
      setErrorMsg('دریافت آثار این هنرمند ناموفق بود.');
    } finally {
      setArtistLoading(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(apiUrl(`/api/music/search?q=${encodeURIComponent(q)}`));
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'خطا در جستجو');
        setSearchResults([]);
        return;
      }
      setSearchResults(Array.isArray(data.tracks) ? data.tracks : []);
    } catch {
      setErrorMsg('ارتباط برای جستجو برقرار نشد.');
    } finally {
      setSearching(false);
    }
  };

  const isFavorite = useCallback(
    (id: string) => favorites.some((t) => t.id === id),
    [favorites]
  );

  const toggleFavorite = (track: LiveTrack) => {
    triggerHaptic('light');
    setFavorites((prev) =>
      prev.some((t) => t.id === track.id)
        ? prev.filter((t) => t.id !== track.id)
        : [track, ...prev]
    );
  };

  const clearFavorites = () => {
    triggerHaptic('warning');
    setFavorites([]);
  };

  const ambientTracks = useMemo(() => [...extraTracks, ...MUSIC_TRACKS], [extraTracks]);

  const activeList: LiveTrack[] = useMemo(() => {
    if (selectedArtist) return artistTracks;
    if (tab === 'new') return newTracks;
    if (tab === 'topweek') return topTracks;
    if (tab === 'search') return searchResults;
    if (tab === 'favorites') return favorites;
    return [];
  }, [artistTracks, favorites, newTracks, searchResults, selectedArtist, tab, topTracks]);

  const useLiveBar = Boolean(activeLiveTrack);
  const displayTitle = useLiveBar ? activeLiveTrack!.title : currentTrack.title;
  const displayArtist = useLiveBar ? activeLiveTrack!.performer : currentTrack.artist;
  const displayCover = useLiveBar ? activeLiveTrack!.cover : currentTrack.cover || null;
  const displayPlaying = useLiveBar ? liveIsPlaying : isPlaying;
  const displayProgress = useLiveBar ? liveProgress : progressSec;
  const displayDuration = useLiveBar ? (liveDuration || activeLiveTrack!.durationSec || 180) : currentTrack.durationSec;

  const renderTrackRow = (track: LiveTrack, idx: number, list: LiveTrack[]) => {
    const active = activeLiveTrack?.id === track.id;
    const fav = isFavorite(track.id);
    return (
      <div
        key={track.id}
        className={`group flex items-center gap-3 p-3 sm:px-4 rounded-2xl transition-colors ${
          active
            ? 'bg-rose-500/15 border border-rose-400/30'
            : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06]'
        }`}
      >
        <button
          onClick={() => {
            triggerHaptic('light');
            onPlayLiveTrack?.(track, list);
          }}
          className="flex items-center gap-3 flex-1 min-w-0 text-right"
        >
          <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-rose-600/80 to-indigo-900 flex items-center justify-center">
            {track.cover ? (
              <img
                src={track.cover}
                alt={track.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Music className="w-5 h-5 text-white/80" />
            )}
            <div
              className={`absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity ${
                active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              {active && liveIsPlaying ? (
                <Pause className="w-4 h-4 text-white fill-current" />
              ) : (
                <Play className="w-4 h-4 text-white fill-current" />
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className={`text-sm font-bold truncate ${active ? 'text-rose-300' : 'text-white'}`}>
              {idx + 1}. {track.title}
            </div>
            <div className="text-xs text-slate-400 truncate mt-0.5">{track.performer}</div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 font-num">
              <span>{formatSec(track.durationSec)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatSizeFa(track.sizeBytes)}</span>
              {track.likeCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatCompact(track.likeCount)} لایک</span>
                </>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => toggleFavorite(track)}
            aria-label={fav ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
            className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <Heart className={`w-4 h-4 ${fav ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
          </button>
          <a
            href={apiUrl(track.downloadPath)}
            download={`${track.title}.mp3`}
            aria-label={`دانلود ${track.title}`}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-rose-500 text-white flex items-center justify-center transition-colors"
          >
            <Download className="w-4 h-4" />
          </a>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-full bg-gradient-to-b from-[#1a0b16] via-slate-950 to-black text-white pb-28">
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-700 flex items-center justify-center shadow-lg">
              <Disc3 className={`w-6 h-6 text-white ${displayPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '5s' }} />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold">ایتا موزیک</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                پخش آنلاین، جستجو و دانلود از سرویس آهنگیفای
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              if (tab === 'new') void loadNewTracks();
              else if (tab === 'topweek') void loadTopTracks();
              else if (tab === 'topartist') void loadTopArtists();
            }}
            aria-label="بروزرسانی لیست"
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium inline-flex items-center gap-1.5 min-h-[40px]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>بروزرسانی</span>
          </button>
        </div>

        {/* Navigation Tabs (matching PHP bot buttons) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {([
            { id: 'new', label: 'آهنگ جدید', icon: Music },
            { id: 'topweek', label: 'داغ‌ترین هفته', icon: Flame },
            { id: 'topartist', label: 'هنرمندان برتر', icon: Mic2 },
            { id: 'search', label: 'جستجو', icon: Search },
            { id: 'favorites', label: `مورد علاقه‌ها (${favorites.length})`, icon: Heart },
            { id: 'ambient', label: 'موزیک آرام آفلاین', icon: Sparkles },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabChange(item.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[42px] transition-all ${
                  active
                    ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white font-bold shadow-lg shadow-rose-900/35'
                    : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Configuration / Connection Notice */}
        {(configured === false || errorMsg) && tab !== 'favorites' && tab !== 'ambient' && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/25 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-100">
            <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <div className="font-bold">
                {errorMsg || 'اتصال خودکار آهنگیفای نیازمند تنظیم متغیرهای محیطی سرور است'}
              </div>
              <p className="text-xs text-amber-100/80 leading-relaxed">
                برای امنیت حساب شما، نام کاربری و رمز آهنگیفای در کد قرار نگرفته است. مقادیر{' '}
                <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono text-[11px]" dir="ltr">AHANGIFY_USERNAME</code> و{' '}
                <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono text-[11px]" dir="ltr">AHANGIFY_PASSWORD</code>{' '}
                را در بخش Secrets / محیط سرور ثبت کنید. همچنین می‌توانید از تب «موزیک آرام آفلاین» برای پخش فوری بدون نیاز به سرور خارجی استفاده کنید.
              </p>
            </div>
          </div>
        )}

        {/* Search Tab Bar */}
        {tab === 'search' && (
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="نام آهنگ یا خواننده را جستجو کنید..."
                className="w-full pr-10 pl-4 py-3 rounded-2xl bg-white/[0.08] border border-white/15 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400/50"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="px-6 py-3 min-h-[46px] rounded-2xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>جستجو</span>
            </button>
          </form>
        )}

        {/* Favorites Clear Bar */}
        {tab === 'favorites' && favorites.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">{favorites.length} قطعه در لیست علاقه‌مندی‌ها</span>
            <button
              onClick={clearFavorites}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>پاکسازی مورد علاقه‌ها</span>
            </button>
          </div>
        )}

        {/* Selected Artist Header */}
        {selectedArtist && (
          <div className="rounded-3xl bg-white/[0.06] border border-white/10 p-4 sm:p-5 flex items-center gap-4">
            <button
              onClick={() => setSelectedArtist(null)}
              aria-label="بازگشت به لیست هنرمندان"
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-rose-500 to-indigo-800 shrink-0 flex items-center justify-center">
              {selectedArtist.thumbnail ? (
                <img
                  src={selectedArtist.thumbnail}
                  alt={selectedArtist.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Mic2 className="w-7 h-7 text-white/80" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-extrabold truncate">{selectedArtist.name}</h3>
              <div className="text-xs text-slate-400 mt-1 flex items-center gap-2 font-num">
                <span>{selectedArtist.trackCount} اثر</span>
                <span aria-hidden="true">·</span>
                <span>{formatCompact(selectedArtist.listenCount)} شنیده شده</span>
                <span aria-hidden="true">·</span>
                <span>{formatCompact(selectedArtist.likeCount)} لایک</span>
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {(loading || artistLoading) && tab !== 'favorites' && tab !== 'ambient' && tab !== 'search' && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 className="w-8 h-8 animate-spin text-rose-400" />
            <div className="text-sm font-medium">در حال اتصال به آهنگیفای و دریافت لیست...</div>
          </div>
        )}

        {/* Top Artists Grid */}
        {tab === 'topartist' && !selectedArtist && !loading && (
          <div className="space-y-4">
            {topArtists.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                هنرمندی برای نمایش در دسترس نیست.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {topArtists.map((artist, idx) => (
                  <button
                    key={artist.id}
                    onClick={() => void handleOpenArtist(artist)}
                    className="rounded-3xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 p-4 text-center space-y-3 transition-all hover:-translate-y-0.5"
                  >
                    <div className="w-20 h-20 mx-auto rounded-full overflow-hidden bg-gradient-to-br from-rose-500 to-purple-700 ring-2 ring-white/15 flex items-center justify-center">
                      {artist.thumbnail ? (
                        <img
                          src={artist.thumbnail}
                          alt={artist.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Users className="w-8 h-8 text-white/80" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-bold truncate">
                        {idx + 1}. {artist.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 font-num">
                        {artist.trackCount} اثر · {formatCompact(artist.listenCount)} پخش
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {topArtistsPrevWeek && (
              <div className="text-center">
                <button
                  onClick={() => void loadTopArtists(topArtistsPrevWeek)}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
                >
                  بارگذاری هفته قبل
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tracks List (New / Top Week / Artist / Search / Favorites) */}
        {tab !== 'ambient' && (!loading || tab === 'favorites' || tab === 'search') && !(tab === 'topartist' && !selectedArtist) && (
          <div className="space-y-2.5">
            {activeList.length === 0 ? (
              <div className="py-12 rounded-3xl bg-white/[0.03] border border-white/[0.07] text-center space-y-3">
                <Music className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-sm text-slate-400">
                  {tab === 'favorites'
                    ? 'هنوز آهنگی به لیست علاقه‌مندی‌ها اضافه نکرده‌اید.'
                    : tab === 'search'
                      ? 'نام خواننده یا آهنگ مورد نظر خود را بالا وارد و جستجو کنید.'
                      : 'در حال حاضر آهنگی دریافت نشد.'}
                </div>
                {tab !== 'favorites' && (
                  <button
                    onClick={() => setTab('ambient')}
                    className="px-4 py-2 rounded-xl bg-white text-slate-950 text-xs font-bold"
                  >
                    پخش پلی‌لیست آرام آفلاین
                  </button>
                )}
              </div>
            ) : (
              activeList.map((track, idx) => renderTrackRow(track, idx, activeList))
            )}

            {tab === 'topweek' && topTracksPrevWeek && !loading && (
              <div className="pt-2 text-center">
                <button
                  onClick={() => void loadTopTracks(topTracksPrevWeek)}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
                >
                  بارگذاری هفته قبل
                </button>
              </div>
            )}
          </div>
        )}

        {/* Offline Ambient Synth Playlist (always works even without Ahangify env) */}
        {tab === 'ambient' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              این قطعات بی‌کلام به‌صورت زنده درون مرورگر تولید می‌شوند و همیشه بدون نیاز به اینترنت در دسترس هستند.
            </p>
            <div className="space-y-2">
              {ambientTracks.map((track, idx) => {
                const active = !activeLiveTrack && track.id === currentTrack.id;
                return (
                  <button
                    key={track.id}
                    onClick={() => {
                      triggerHaptic('light');
                      onSelectTrack(track, true);
                    }}
                    className={`w-full p-3.5 rounded-2xl flex items-center gap-3.5 text-right transition-colors ${
                      active
                        ? 'bg-amber-500/15 border border-amber-400/35'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06]'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-xl overflow-hidden shrink-0 flex items-center justify-center font-bold"
                      style={{ background: `linear-gradient(135deg, ${track.accent}, #1e293b)` }}
                    >
                      {track.cover ? (
                        <img
                          src={track.cover}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{track.title.slice(0, 1)}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-bold truncate ${active ? 'text-amber-300' : 'text-white'}`}>
                        {idx + 1}. {track.title}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {track.artist} · {track.genre}
                      </div>
                    </div>
                    <div className="text-xs text-slate-400 font-num shrink-0" dir="ltr">
                      {formatSec(track.durationSec)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sticky Glass Player Bar */}
      <div className="sticky bottom-0 inset-x-0 z-20 p-3 sm:p-4 bg-gradient-to-t from-black via-slate-950/95 to-transparent">
        <div className="max-w-5xl mx-auto rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 p-3 sm:px-4 space-y-2 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl overflow-hidden bg-gradient-to-br from-rose-500 to-indigo-800 shrink-0 flex items-center justify-center">
              {displayCover ? (
                <img
                  src={displayCover}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Music className="w-5 h-5 text-white" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold truncate">{displayTitle}</div>
              <div className="text-xs text-slate-400 truncate">{displayArtist}</div>
            </div>

            <div className="flex items-center gap-1.5" dir="ltr">
              <button
                onClick={onToggleShuffle}
                aria-label="پخش تصادفی"
                className={`hidden sm:flex p-2 rounded-full ${shuffle ? 'text-rose-400' : 'text-slate-400 hover:text-white'}`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                onClick={() => (useLiveBar ? onPrevLive?.() : onPrev())}
                aria-label="قطعه قبلی"
                className="p-2 rounded-full text-white hover:bg-white/10"
              >
                <SkipBack className="w-5 h-5" />
              </button>
              <button
                onClick={() => {
                  triggerHaptic('medium');
                  if (useLiveBar) onToggleLivePlay?.();
                  else onTogglePlay();
                }}
                aria-label={displayPlaying ? 'توقف' : 'پخش'}
                className="w-10 h-10 rounded-full bg-white text-slate-950 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
              >
                {displayPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
              </button>
              <button
                onClick={() => (useLiveBar ? onNextLive?.() : onNext())}
                aria-label="قطعه بعدی"
                className="p-2 rounded-full text-white hover:bg-white/10"
              >
                <SkipForward className="w-5 h-5" />
              </button>
              <button
                onClick={onToggleRepeat}
                aria-label="تکرار"
                className={`hidden sm:flex p-2 rounded-full ${repeat ? 'text-rose-400' : 'text-slate-400 hover:text-white'}`}
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden md:flex items-center gap-2 w-28" dir="ltr">
              <button
                onClick={() => onVolumeChange(volume > 0 ? 0 : 0.65)}
                aria-label="قطع یا وصل صدا"
                className="text-slate-300 hover:text-white"
              >
                {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="میزان صدا"
                className="w-full accent-rose-400"
              />
            </div>

            {activeLiveTrack && (
              <a
                href={apiUrl(activeLiveTrack.downloadPath)}
                download={`${activeLiveTrack.title}.mp3`}
                aria-label="دانلود قطعه در حال پخش"
                className="p-2 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"
              >
                <Download className="w-4 h-4" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-[10px] font-num text-slate-400" dir="ltr">
            <span>{formatSec(displayProgress)}</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, displayDuration)}
              value={Math.min(displayProgress, Math.max(1, displayDuration))}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (useLiveBar) onSeekLive?.(v);
                else onSeek(v);
              }}
              aria-label="زمان پخش"
              className="flex-1 accent-rose-500 h-1 cursor-pointer"
            />
            <span>{formatSec(displayDuration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
