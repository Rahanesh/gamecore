import {
  Blocks,
  Dices,
  Grid3X3,
  Hash,
  HelpCircle,
  Hexagon,
  Layers,
  Mic,
  Play,
  ShieldAlert,
  Sparkles,
  Swords,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../../data/assets';
import type { AppId } from '../../types/os';

interface GamesHubProps {
  onLaunch: (id: AppId) => void;
  disabledApps?: AppId[];
}

interface GameCardItem {
  id: AppId;
  title: string;
  subtitle: string;
  tag: string;
  gradient: string;
  icon: React.ReactNode;
}

const ONLINE_GAMES: GameCardItem[] = [
  {
    id: 'quiz',
    title: 'کوییز چالش آنلاین',
    subtitle: 'استودیوی زنده اطلاعات عمومی با تایمر سرعت، رقابت تصادفی و بانک سوالات سفارشی',
    tag: 'آنلاین · استودیو',
    gradient: 'from-indigo-500 to-pink-600',
    icon: <HelpCircle className="w-6 h-6 text-white" />,
  },
  {
    id: 'xo',
    title: 'دوئل دوز (XO)',
    subtitle: 'میدان رقابت دو نفره آنلاین با کد اختصاصی یا مبارزه با ربات حرفه‌ای',
    tag: 'آنلاین · دوئل',
    gradient: 'from-cyan-500 to-rose-500',
    icon: <Hash className="w-6 h-6 text-white" />,
  },
];

const PARTY_GAMES: GameCardItem[] = [
  {
    id: 'negareno',
    title: 'نگارنو گیمز (۸ بازی فارسی)',
    subtitle: 'وردل فارسی، پانتومیم، اسم فامیل، مین‌روب، سودوکو، نقطه بازی، فال حافظ و گردونه شانس',
    tag: 'دورهمی و کلمات',
    gradient: 'from-teal-500 to-amber-500',
    icon: <Dices className="w-6 h-6 text-white" />,
  },
];

const ARCADE_GAMES: GameCardItem[] = [
  {
    id: 'hextris',
    title: 'هگستریس (Hextris)',
    subtitle: 'بازسازی بازی شش‌ضلعی سریع با کمبوهای انفجاری',
    tag: 'آرکید',
    gradient: 'from-sky-500 to-indigo-600',
    icon: <Hexagon className="w-6 h-6 text-white" />,
  },
  {
    id: 'tetris',
    title: 'تتریس پرو',
    subtitle: 'سایه راهنما، ذخیره قطعه، صف ۳ بعدی و سقوط فوری',
    tag: 'پازل',
    gradient: 'from-purple-600 to-cyan-600',
    icon: <Blocks className="w-6 h-6 text-white" />,
  },
  {
    id: 'tower',
    title: 'برج تعادل سه‌بعدی',
    subtitle: 'برج‌سازی ایزومتریک با برش دقیق قطعات و آسمان پویا',
    tag: 'مهارتی',
    gradient: 'from-amber-500 to-violet-600',
    icon: <Layers className="w-6 h-6 text-white" />,
  },
  {
    id: 'puzzle2048',
    title: 'پازل ۲۰۴۸',
    subtitle: 'کاشی‌های هم‌عدد با قابلیت بازگشت حرکت',
    tag: 'فکری',
    gradient: 'from-amber-500 to-rose-600',
    icon: <Grid3X3 className="w-6 h-6 text-white" />,
  },
  {
    id: 'breakout',
    title: 'آجرشکن کلاسیک',
    subtitle: '۳ مرحله دست‌ساز با آجرهای زرهی و آیتم‌های ویژه',
    tag: 'کلاسیک',
    gradient: 'from-emerald-600 to-teal-700',
    icon: <Sparkles className="w-6 h-6 text-white" />,
  },
];

export function GamesHubApp({ onLaunch, disabledApps = [] }: GamesHubProps) {
  const visibleOnline = ONLINE_GAMES.filter((g) => !disabledApps.includes(g.id));
  const visibleParty = PARTY_GAMES.filter((g) => !disabledApps.includes(g.id));
  const visibleArcade = ARCADE_GAMES.filter((g) => !disabledApps.includes(g.id));

  return (
    <div className="min-h-full bg-[#060913] text-white p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-7 animate-calm-fade">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">مرکز بازی‌های ایتا او‌اس</h2>
          <p className="text-xs sm:text-sm text-white/55 mt-1">
            هر بازی آنلاین لابی و حال‌وهوای اختصاصی خودش را دارد.
          </p>
        </div>

        {/* Flagship Hero: Spyfall Online */}
        {!disabledApps.includes('spy') && (
          <button
            onClick={() => onLaunch('spy')}
            className="group relative w-full text-right rounded-[28px] overflow-hidden border border-amber-400/30 min-h-[210px] sm:min-h-[245px] flex items-end shadow-2xl transition-transform duration-300 active:scale-[0.99]"
          >
            <img
              src={GENERATED_ASSETS.spyKeyArt}
              alt="بازی جاسوس آنلاین"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-slate-950/95 via-slate-950/65 to-transparent" />
            <div className="relative p-5 sm:p-7 max-w-lg space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[11px] text-amber-300 font-semibold">
                <ShieldAlert className="w-4 h-4" />
                <span>اتاق پرونده محرمانه</span>
                <span aria-hidden="true">·</span>
                <Mic className="w-3.5 h-3.5" />
                <span>ویس زنده WebRTC</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold">بازی جاسوس آنلاین</h3>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                اتاق بسازید، صوتی و متنی گفت‌وگو کنید و جاسوس را پیش از پایان زمان کشف کنید.
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-xs group-hover:bg-amber-300 transition-colors">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>ورود به لابی جاسوس</span>
                </span>
              </div>
            </div>
          </button>
        )}

        {/* Section 1: Online Multiplayer with Distinct Lobbies */}
        {visibleOnline.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-white/60 flex items-center gap-1.5 px-1">
              <Swords className="w-3.5 h-3.5 text-cyan-300" />
              <span>بازی‌های آنلاین چندنفره</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleOnline.map((game) => (
                <button
                  key={game.id}
                  onClick={() => onLaunch(game.id)}
                  className="group rounded-[26px] bg-white/[0.045] hover:bg-white/[0.08] border border-white/10 hover:border-white/25 p-5 text-right flex items-center gap-4 transition-all duration-250 hover:-translate-y-0.5 active:scale-[0.985]"
                >
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${game.gradient} flex items-center justify-center shadow-lg ring-1 ring-white/25 shrink-0`}>
                    {game.icon}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-bold text-base truncate">{game.title}</h4>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/10 text-white/80 shrink-0">
                        {game.tag}
                      </span>
                    </div>
                    <p className="text-xs text-white/60 leading-relaxed line-clamp-2">{game.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Section 2: Persian Party Collection */}
        {visibleParty.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-white/60 px-1">دورهمی و کلمات فارسی</h3>
            {visibleParty.map((game) => (
              <button
                key={game.id}
                onClick={() => onLaunch(game.id)}
                className="group w-full rounded-[26px] bg-gradient-to-l from-teal-950/70 to-amber-950/35 hover:from-teal-900/70 border border-teal-400/20 hover:border-teal-300/35 p-5 text-right flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-250 active:scale-[0.99]"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${game.gradient} flex items-center justify-center shadow-lg ring-1 ring-white/25 shrink-0`}>
                    {game.icon}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-base">{game.title}</h4>
                    <p className="text-xs text-white/65 mt-0.5 leading-relaxed">{game.subtitle}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 group-hover:bg-white/20 text-xs font-semibold shrink-0 self-start sm:self-center">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>مشاهده ۸ بازی</span>
                </span>
              </button>
            ))}
          </section>
        )}

        {/* Section 3: Arcade Classics */}
        {visibleArcade.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-white/60 px-1">آرکید و پازل کلاسیک</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleArcade.map((game) => (
                <button
                  key={game.id}
                  onClick={() => onLaunch(game.id)}
                  className="group rounded-[22px] bg-white/[0.035] hover:bg-white/[0.075] border border-white/[0.08] hover:border-white/20 p-4 text-right flex items-center gap-3.5 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985]"
                >
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${game.gradient} flex items-center justify-center shadow-md ring-1 ring-white/20 shrink-0`}>
                    {game.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-sm truncate">{game.title}</h4>
                    <p className="text-[11px] text-white/55 mt-0.5 line-clamp-2 leading-relaxed">{game.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
