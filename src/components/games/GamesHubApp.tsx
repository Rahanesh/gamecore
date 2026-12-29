import {
  Blocks,
  Grid3X3,
  Hash,
  Hexagon,
  Layers,
  Mic,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../../data/assets';
import type { AppId } from '../../types/os';

interface GamesHubProps {
  onLaunch: (id: AppId) => void;
  disabledApps?: AppId[];
}

const ARCADE_GAMES: Array<{
  id: AppId;
  title: string;
  subtitle: string;
  tag: string;
  gradient: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'hextris',
    title: 'هگستریس (Hextris)',
    subtitle: 'بازسازی بازی محبوب شش‌ضلعی از مجموعه GitHub Web Games با کمبوهای انفجاری',
    tag: 'GitHub Web Games',
    gradient: 'from-sky-500 to-indigo-600',
    icon: <Hexagon className="w-6 h-6 text-white" />,
  },
  {
    id: 'tetris',
    title: 'تتریس پرو',
    subtitle: 'قطعه سایه، ذخیره (Hold)، صف ۳ قطعه بعدی، سقوط فوری و انیمیشن خط',
    tag: 'GitHub Web Games',
    gradient: 'from-purple-600 to-cyan-600',
    icon: <Blocks className="w-6 h-6 text-white" />,
  },
  {
    id: 'tower',
    title: 'برج تعادل سه‌بعدی',
    subtitle: 'برج‌سازی ایزومتریک با برش فیزیکی قطعات، آسمان پویا و موج طلایی',
    tag: 'GitHub Web Games',
    gradient: 'from-amber-500 to-violet-600',
    icon: <Layers className="w-6 h-6 text-white" />,
  },
  {
    id: 'puzzle2048',
    title: 'پازل ۲۰۴۸',
    subtitle: 'کاشی‌های گرادیانی هم‌عدد، بازگشت حرکت و جشن رسیدن به ۲۰۴۸',
    tag: 'GitHub Web Games',
    gradient: 'from-amber-500 to-rose-600',
    icon: <Grid3X3 className="w-6 h-6 text-white" />,
  },
  {
    id: 'xo',
    title: 'دوز آنلاین (XO)',
    subtitle: 'دو نفره آنلاین با کد اتاق یا تک‌نفره با ربات در دو سطح آسان و حرفه‌ای',
    tag: 'آنلاین چندنفره',
    gradient: 'from-blue-600 to-cyan-600',
    icon: <Hash className="w-6 h-6 text-white" />,
  },
  {
    id: 'breakout',
    title: 'آجرشکن کلاسیک',
    subtitle: '۳ مرحله دست‌ساز با آجرهای زرهی، ضربه‌گیر متالیک و آیتم‌های ویژه',
    tag: 'آرکید کلاسیک',
    gradient: 'from-emerald-600 to-teal-700',
    icon: <Sparkles className="w-6 h-6 text-white" />,
  },
];

export function GamesHubApp({ onLaunch, disabledApps = [] }: GamesHubProps) {
  const visibleGames = ARCADE_GAMES.filter((g) => !disabledApps.includes(g.id));

  return (
    <div className="min-h-full bg-slate-950/90 text-white p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold">مرکز بازی‌های منتخب</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            بازی‌های آنلاین چندنفره و برترین بازی‌های الهام‌گرفته از مجموعه متن‌باز GitHub Web Games
          </p>
        </div>

        {/* Flagship Hero: Spyfall Online */}
        {!disabledApps.includes('spy') && (
          <button
            onClick={() => onLaunch('spy')}
            className="group relative w-full text-right rounded-3xl overflow-hidden border border-amber-400/35 min-h-[220px] sm:min-h-[260px] flex items-end shadow-2xl"
          >
            <img
              src={GENERATED_ASSETS.spyKeyArt}
              alt="بازی جاسوس آنلاین"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-slate-950/95 via-slate-950/70 to-transparent" />
            <div className="relative p-5 sm:p-7 max-w-lg space-y-2.5">
              <div className="inline-flex items-center gap-2 text-xs text-amber-300 font-medium">
                <ShieldAlert className="w-4 h-4" />
                <span>آنلاین چندنفره</span>
                <span aria-hidden="true">·</span>
                <Mic className="w-3.5 h-3.5" />
                <span>چت و ویس زنده</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold">بازی جاسوس آنلاین</h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                اتاق اختصاصی بسازید، با دوستانتان به‌صورت صوتی و متنی گفت‌وگو کنید، نقش‌ها را حدس بزنید و جاسوس را پیش از پایان زمان پیدا کنید.
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm group-hover:bg-amber-300 transition-colors">
                  <Play className="w-4 h-4 fill-current" />
                  <span>ورود به لابی جاسوس</span>
                </span>
              </div>
            </div>
          </button>
        )}

        {/* Upgraded Arcade Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleGames.map((game) => (
            <button
              key={game.id}
              onClick={() => onLaunch(game.id)}
              className="group rounded-2xl liquid-card bg-slate-900 border border-white/10 hover:border-white/30 p-5 text-right flex flex-col gap-4 transition-all hover:-translate-y-1 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${game.gradient} flex items-center justify-center shadow-lg ring-1 ring-white/25`}>
                  {game.icon}
                </div>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/10 text-slate-200">
                  {game.tag}
                </span>
              </div>
              <div className="space-y-1 flex-1">
                <h4 className="font-bold text-base">{game.title}</h4>
                <p className="text-xs text-slate-300/85 leading-relaxed">{game.subtitle}</p>
              </div>
              <div className="text-xs font-semibold text-sky-300 group-hover:text-sky-200 inline-flex items-center gap-1">
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>اجرا</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
