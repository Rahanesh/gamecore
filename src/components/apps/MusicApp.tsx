import { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MUSIC_TRACKS } from '../../data/content';
import { musicEngine, type MusicTrack } from '../../utils/musicEngine';
import { triggerHaptic } from '../../utils/eitaa';

interface MusicAppProps {
  currentTrack: MusicTrack;
  isPlaying: boolean;
  progressSec: number;
  volume: number;
  shuffle: boolean;
  repeat: boolean;
  extraTracks?: MusicTrack[];
  onSelectTrack: (track: MusicTrack, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function MusicApp({
  currentTrack,
  isPlaying,
  progressSec,
  volume,
  shuffle,
  repeat,
  extraTracks = [],
  onSelectTrack,
  onTogglePlay,
  onSeek,
  onNext,
  onPrev,
  onVolumeChange,
  onToggleShuffle,
  onToggleRepeat,
}: MusicAppProps) {
  const allTracks = [...extraTracks, ...MUSIC_TRACKS];
  const [genre, setGenre] = useState('همه');
  const [liked, setLiked] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('eitaaos_liked_tracks') || '["midnight-tram"]');
    } catch {
      return ['midnight-tram'];
    }
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('eitaaos_liked_tracks', JSON.stringify(liked));
    } catch {
      // ignore
    }
  }, [liked]);

  // Real-time Canvas2D frequency visualizer connected to Web Audio AnalyserNode
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const data = musicEngine.getFrequencyData();
      const bars = 24;
      const gap = 4;
      const barW = (w - gap * (bars - 1)) / bars;

      for (let i = 0; i < bars; i++) {
        const idx = Math.floor((i / bars) * data.length);
        const raw = isPlaying ? data[idx] / 255 : 0.08;
        const val = isPlaying ? Math.max(0.12, raw + Math.sin(performance.now() / 320 + i * 0.5) * 0.06) : 0.08;
        const barH = Math.max(4, val * (h - 6));
        const x = i * (barW + gap);
        const y = h - barH;
        ctx.fillStyle = currentTrack.accent;
        ctx.globalAlpha = isPlaying ? 0.85 : 0.35;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, currentTrack.accent]);

  const genres = ['همه', 'لوفای آرام', 'ایرانی مدرن', 'امبینت', 'موسیقی متن'];
  const visibleTracks = allTracks.filter((t) => genre === 'همه' || t.genre === genre);
  const isLiked = liked.includes(currentTrack.id);

  const toggleLike = (id: string) => {
    triggerHaptic('light');
    setLiked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="min-h-full bg-gradient-to-b from-slate-900 via-slate-950 to-black text-white p-4 sm:p-6">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Now Playing Stage */}
        <section className="lg:col-span-5 rounded-3xl bg-white/[0.06] border border-white/10 p-5 sm:p-6 space-y-5">
          <div className="relative aspect-square rounded-2xl overflow-hidden shadow-2xl">
            {currentTrack.cover ? (
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
                style={{
                  background: `radial-gradient(circle at 25% 25%, ${currentTrack.accent}, #0f172a 72%)`,
                }}
              >
                <div className="text-4xl font-bold tracking-tight opacity-90">{currentTrack.title}</div>
                <div className="text-sm text-white/75 mt-2">{currentTrack.album}</div>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent flex items-end p-4">
              <canvas ref={canvasRef} width={320} height={44} className="w-full h-10" />
            </div>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-bold truncate">{currentTrack.title}</h2>
              <p className="text-sm text-slate-300 mt-0.5 truncate">
                {currentTrack.artist} · {currentTrack.album}
              </p>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{currentTrack.noteLine}</p>
            </div>
            <button
              onClick={() => toggleLike(currentTrack.id)}
              aria-label={isLiked ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
              className="p-2.5 rounded-full hover:bg-white/10 transition-colors shrink-0"
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-300'}`} />
            </button>
          </div>

          {/* Scrubber */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={currentTrack.durationSec}
              value={progressSec}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="زمان پخش قطعه"
              className="w-full accent-white cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-num" dir="ltr">
              <span>{formatSec(progressSec)}</span>
              <span>{formatSec(currentTrack.durationSec)}</span>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center justify-between gap-2" dir="ltr">
            <button
              onClick={onToggleShuffle}
              aria-label="پخش تصادفی"
              className={`p-2.5 rounded-full transition-colors ${shuffle ? 'text-amber-400 bg-white/10' : 'text-slate-400 hover:text-white'}`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              onClick={onPrev}
              aria-label="قطعه قبلی"
              className="p-2.5 rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <SkipBack className="w-6 h-6" />
            </button>
            <button
              onClick={() => {
                triggerHaptic('medium');
                onTogglePlay();
              }}
              aria-label={isPlaying ? 'توقف پخش' : 'شروع پخش'}
              className="w-14 h-14 rounded-full bg-white text-slate-950 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-lg"
            >
              {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
            </button>
            <button
              onClick={onNext}
              aria-label="قطعه بعدی"
              className="p-2.5 rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <SkipForward className="w-6 h-6" />
            </button>
            <button
              onClick={onToggleRepeat}
              aria-label="تکرار قطعه"
              className={`p-2.5 rounded-full transition-colors ${repeat ? 'text-amber-400 bg-white/10' : 'text-slate-400 hover:text-white'}`}
            >
              <Repeat className="w-4 h-4" />
            </button>
          </div>

          {/* Volume */}
          <div className="flex items-center gap-3 pt-1" dir="ltr">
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
              className="flex-1 accent-white"
            />
          </div>
        </section>

        {/* Playlist & Genres */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-lg font-bold">پلی‌لیست پیشنهادی</h3>
              <p className="text-xs text-slate-400 mt-0.5">موزیک بی‌کلام سنتز‌شده با پخش زنده درون برنامه</p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {genres.map((g) => (
              <button
                key={g}
                onClick={() => setGenre(g)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  genre === g ? 'bg-white text-slate-950' : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-white/[0.05] border border-white/10 divide-y divide-white/10 overflow-hidden">
            {visibleTracks.map((track, idx) => {
              const active = track.id === currentTrack.id;
              return (
                <button
                  key={track.id}
                  onClick={() => {
                    triggerHaptic('light');
                    onSelectTrack(track, true);
                  }}
                  className={`w-full px-4 py-3.5 flex items-center gap-3.5 text-right transition-colors ${
                    active ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="w-7 text-center text-xs font-num text-slate-400 shrink-0">
                    {active && isPlaying ? (
                      <div className="flex items-end justify-center gap-0.5 h-3.5">
                        <span className="w-0.5 h-full bg-amber-400 animate-eq-bar" />
                        <span className="w-0.5 h-full bg-amber-400 animate-eq-bar" style={{ animationDelay: '0.2s' }} />
                        <span className="w-0.5 h-full bg-amber-400 animate-eq-bar" style={{ animationDelay: '0.4s' }} />
                      </div>
                    ) : (
                      idx + 1
                    )}
                  </div>

                  <div
                    className="w-11 h-11 rounded-xl overflow-hidden shrink-0 flex items-center justify-center text-sm font-bold"
                    style={{
                      background: `linear-gradient(135deg, ${track.accent}, #1e293b)`,
                    }}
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
                    <div className={`font-semibold text-sm truncate ${active ? 'text-amber-300' : 'text-white'}`}>
                      {track.title}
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
        </section>
      </div>
    </div>
  );
}
