import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Pause,
  Play,
  Search,
  Star,
  X,
} from 'lucide-react';
import { ANIME_CATALOG, type AnimeEpisode, type AnimeSeries } from '../../data/content';
import { triggerHaptic } from '../../utils/eitaa';

const WATCHED_KEY = 'eitaaos_anime_watched_v1';
const SAVED_KEY = 'eitaaos_anime_saved_v1';

function AnimeTheaterModal({
  anime,
  episode,
  onClose,
  onMarkWatched,
  onSelectEpisode,
}: {
  anime: AnimeSeries;
  episode: AnimeEpisode;
  onClose: () => void;
  onMarkWatched: (epNum: number) => void;
  onSelectEpisode: (ep: AnimeEpisode) => void;
}) {
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(12);
  const [quality, setQuality] = useState<'1080p' | '720p' | '480p'>('1080p');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (playing) setProgress((p) => (p >= 100 ? 0 : p + 0.5));
    }, 300);
    return () => window.clearInterval(id);
  }, [playing]);

  // Cinematic ambient particles canvas preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const motes = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 73) % canvas.width,
      y: (i * 41) % canvas.height,
      r: 1.5 + (i % 4),
      speed: 0.35 + (i % 3) * 0.25,
    }));
    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const m of motes) {
        if (playing) {
          m.x += m.speed * 0.6;
          m.y -= m.speed * 0.35;
          if (m.x > canvas.width) m.x = 0;
          if (m.y < 0) m.y = canvas.height;
        }
        ctx.fillStyle = 'rgba(255, 248, 220, 0.45)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-3xl bg-slate-950 border border-white/15 overflow-hidden animate-os-window"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-video bg-slate-900 overflow-hidden">
          {anime.cover ? (
            <img
              src={anime.cover}
              alt={anime.title}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover transition-transform duration-1000 ${playing ? 'scale-105' : 'scale-100'}`}
            />
          ) : (
            <div className={`w-full h-full bg-gradient-to-br ${anime.gradient}`} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/40" />
          <canvas ref={canvasRef} width={960} height={540} className="absolute inset-0 w-full h-full pointer-events-none" />

          {/* Top Bar */}
          <div className="absolute top-0 inset-x-0 p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-white/70">{anime.title} · قسمت {episode.num}</div>
              <h3 className="text-base sm:text-lg font-bold text-white">{episode.title}</h3>
            </div>
            <button
              onClick={onClose}
              aria-label="بستن پخش‌کننده"
              className="p-2.5 rounded-full bg-black/45 text-white hover:bg-black/70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Subtitle preview */}
          <div className="absolute bottom-16 inset-x-4 text-center">
            <span className="inline-block px-4 py-1.5 rounded-xl bg-black/65 text-amber-100 text-sm sm:text-base font-medium leading-relaxed">
              {episode.subtitleLine}
            </span>
          </div>

          {/* Bottom Controls */}
          <div className="absolute bottom-0 inset-x-0 px-4 pb-3 pt-2 flex flex-col gap-2">
            <input
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              aria-label="پیشرفت پخش قسمت"
              className="w-full accent-amber-400"
            />
            <div className="flex items-center justify-between text-xs text-white/85">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'توقف' : 'پخش'}
                  className="w-9 h-9 rounded-full bg-white text-slate-950 flex items-center justify-center"
                >
                  {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
                <span className="font-num">{episode.duration}</span>
              </div>
              <div className="flex items-center gap-2">
                {(['1080p', '720p', '480p'] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => setQuality(q)}
                    className={`px-2 py-1 rounded-md font-mono-num text-[11px] ${
                      quality === q ? 'bg-amber-400 text-slate-950 font-semibold' : 'bg-white/10 text-white/75'
                    }`}
                  >
                    {q}
                  </button>
                ))}
                <button
                  onClick={() => onMarkWatched(episode.num)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-medium inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>دیده‌شد</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Episode Switcher */}
        <div className="p-4 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-white/10">
          {anime.episodes.map((ep) => (
            <button
              key={ep.num}
              onClick={() => {
                setProgress(0);
                onSelectEpisode(ep);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs whitespace-nowrap shrink-0 transition-colors ${
                ep.num === episode.num
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              قسمت {ep.num}: {ep.title}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AnimeApp({ extraAnime = [] }: { extraAnime?: AnimeSeries[] } = {}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'airing' | 'done' | 'saved'>('all');
  const [selected, setSelected] = useState<AnimeSeries | null>(null);
  const [playingEp, setPlayingEp] = useState<{ anime: AnimeSeries; ep: AnimeEpisode } | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED_KEY) || '["coastal-express"]');
    } catch {
      return ['coastal-express'];
    }
  });
  const [watched, setWatched] = useState<Record<string, number[]>>(() => {
    try {
      return JSON.parse(localStorage.getItem(WATCHED_KEY) || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds));
      localStorage.setItem(WATCHED_KEY, JSON.stringify(watched));
    } catch {
      // ignore
    }
  }, [savedIds, watched]);

  const toggleSave = (id: string) => {
    triggerHaptic('light');
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleWatched = (animeId: string, epNum: number) => {
    triggerHaptic('success');
    setWatched((prev) => {
      const list = prev[animeId] || [];
      const next = list.includes(epNum) ? list.filter((x) => x !== epNum) : [...list, epNum];
      return { ...prev, [animeId]: next };
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...extraAnime, ...ANIME_CATALOG].filter((item) => {
      if (filter === 'airing' && item.status !== 'در حال پخش') return false;
      if (filter === 'done' && item.status !== 'پایان‌یافته') return false;
      if (filter === 'saved' && !savedIds.includes(item.id)) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.originalTitle.toLowerCase().includes(q) ||
          item.genre.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [extraAnime, filter, query, savedIds]);

  const featured = ANIME_CATALOG[2];

  return (
    <div className="min-h-full bg-slate-950 text-slate-50 p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Featured Banner */}
        <div className="relative rounded-3xl overflow-hidden min-h-[240px] sm:min-h-[280px] flex items-end border border-white/10">
          {featured.cover && (
            <img
              src={featured.cover}
              alt={featured.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
          <div className="relative p-5 sm:p-7 max-w-xl space-y-2.5">
            <div className="text-xs text-amber-300 font-medium">
              پیشنهاد ویژه هفته · {featured.studio} · {featured.year}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-balance">{featured.title}</h2>
            <p className="text-xs sm:text-sm text-slate-200 line-clamp-2 leading-relaxed">
              {featured.synopsis}
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={() => setPlayingEp({ anime: featured, ep: featured.episodes[0] })}
                className="px-4 py-2.5 rounded-xl bg-white text-slate-950 font-semibold text-sm inline-flex items-center gap-2 hover:bg-slate-100 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>شروع تماشا</span>
              </button>
              <button
                onClick={() => setSelected(featured)}
                className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-medium transition-colors"
              >
                جزئیات و قسمت‌ها
              </button>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-white/10 self-start">
            {[
              { id: 'all', label: 'همه' },
              { id: 'airing', label: 'در حال پخش' },
              { id: 'done', label: 'پایان‌یافته' },
              { id: 'saved', label: `نشان‌شده (${savedIds.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setFilter(t.id as typeof filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  filter === t.id ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی انیمه..."
              aria-label="جستجوی انیمه"
              className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>
        </div>

        {/* Anime Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {filtered.map((anime) => {
            const watchedCount = (watched[anime.id] || []).length;
            const isSaved = savedIds.includes(anime.id);
            return (
              <div
                key={anime.id}
                className="group rounded-2xl bg-slate-900 border border-white/10 overflow-hidden flex flex-col"
              >
                <button
                  onClick={() => setSelected(anime)}
                  className="relative aspect-[3/4] w-full overflow-hidden text-right"
                >
                  {anime.cover ? (
                    <img
                      src={anime.cover}
                      alt={anime.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${anime.gradient} p-4 flex flex-col justify-end`}
                    >
                      <div className="text-xl font-bold text-white/95">{anime.title}</div>
                      <div className="text-xs text-white/70 mt-1">{anime.originalTitle}</div>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                  <div className="absolute bottom-3 inset-x-3 flex items-center justify-between text-xs text-white/90 font-num">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      {anime.rating}
                    </span>
                    <span className="text-white/75">
                      {watchedCount}/{anime.episodes.length} قسمت
                    </span>
                  </div>
                </button>

                <div className="p-3.5 flex items-start justify-between gap-2">
                  <button onClick={() => setSelected(anime)} className="text-right min-w-0 flex-1">
                    <h3 className="font-semibold text-sm truncate">{anime.title}</h3>
                    <div className="text-xs text-slate-400 mt-0.5 truncate">
                      {anime.genre} · {anime.airDay}
                    </div>
                  </button>
                  <button
                    onClick={() => toggleSave(anime.id)}
                    aria-label={isSaved ? 'حذف نشان' : 'نشان کردن'}
                    className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
                  >
                    <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detail Modal */}
        {selected && (
          <div
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelected(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[88vh] overflow-y-auto os-scroll rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-white/10 p-5 sm:p-6 space-y-5 animate-os-sheet"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-amber-300 font-num">
                    {selected.status} · {selected.studio} · امتیاز {selected.rating}
                  </div>
                  <h3 className="text-2xl font-bold mt-1">{selected.title}</h3>
                  <div className="text-xs text-slate-400 mt-0.5">{selected.originalTitle}</div>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  aria-label="بستن جزئیات انیمه"
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-slate-300 leading-7">{selected.synopsis}</p>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-400">شخصیت‌های اصلی</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {selected.characters.map((ch) => (
                    <div key={ch.name} className="rounded-xl bg-white/5 p-3">
                      <div className="font-medium text-sm">{ch.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{ch.role}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-400">فهرست قسمت‌ها</h4>
                <div className="divide-y divide-white/10 rounded-2xl bg-white/5 overflow-hidden">
                  {selected.episodes.map((ep) => {
                    const done = (watched[selected.id] || []).includes(ep.num);
                    return (
                      <div key={ep.num} className="p-3.5 flex items-center justify-between gap-3">
                        <button
                          onClick={() => setPlayingEp({ anime: selected, ep })}
                          className="text-right flex-1 min-w-0 flex items-center gap-3"
                        >
                          <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-xs font-num shrink-0">
                            {ep.num}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{ep.title}</div>
                            <div className="text-xs text-slate-400">{ep.duration}</div>
                          </div>
                        </button>
                        <button
                          onClick={() => toggleWatched(selected.id, ep.num)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 inline-flex items-center gap-1 ${
                            done
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/10 text-slate-300 hover:bg-white/20'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{done ? 'دیده‌شده' : 'علامت'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {playingEp && (
          <AnimeTheaterModal
            anime={playingEp.anime}
            episode={playingEp.ep}
            onClose={() => setPlayingEp(null)}
            onMarkWatched={(epNum) => {
              if (!(watched[playingEp.anime.id] || []).includes(epNum)) {
                toggleWatched(playingEp.anime.id, epNum);
              }
            }}
            onSelectEpisode={(ep) => setPlayingEp({ anime: playingEp.anime, ep })}
          />
        )}
      </div>
    </div>
  );
}
