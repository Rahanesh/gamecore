import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Info,
  LayoutGrid,
  Moon,
  Palette,
  Pin,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../../data/assets';
import type { AppId, ThemeMode, WallpaperId } from '../../types/os';
import type { EitaaUser } from '../../utils/eitaa';
import { OS_APPS } from '../os/AppIcon';
import { IosAppGlyph } from '../os/IosGlyphs';

type SettingsSection = 'profile' | 'appearance' | 'apps' | 'system';

interface SettingsAppProps {
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  wallpaper: WallpaperId;
  onChangeWallpaper: (id: WallpaperId) => void;
  soundEnabled: boolean;
  onToggleSound: (enabled: boolean) => void;
  brightness: number;
  onChangeBrightness: (v: number) => void;
  eitaaInfo: {
    inEitaa: boolean;
    user: EitaaUser | null;
    platform: string;
    version: string;
  };
  playerName: string;
  onChangePlayerName: (name: string) => void;
  homeOrder: AppId[];
  dockOrder: AppId[];
  disabledApps: AppId[];
  labelOverrides: Partial<Record<AppId, string>>;
  onToggleHomeApp: (id: AppId) => void;
  onToggleDockApp: (id: AppId) => void;
  onMoveHomeApp: (id: AppId, dir: -1 | 1) => void;
  onMoveDockApp: (id: AppId, dir: -1 | 1) => void;
  onResetLayout: () => void;
  onEnterEditMode: () => void;
  onOpenApp: (id: AppId) => void;
}

const WALLPAPERS: Array<{ id: WallpaperId; label: string; preview: string; style?: React.CSSProperties }> = [
  { id: 'glass', label: 'شیشه مایع', preview: GENERATED_ASSETS.wallpaperGlass },
  { id: 'dusk', label: 'شفق ابریشمی', preview: GENERATED_ASSETS.wallpaperDusk },
  {
    id: 'ocean',
    label: 'اقیانوس شب',
    preview: '',
    style: { background: 'radial-gradient(circle at 20% 20%, #0ea5e9 0%, #0f172a 55%, #020617 100%)' },
  },
  {
    id: 'desert',
    label: 'کویر طلایی',
    preview: '',
    style: { background: 'linear-gradient(155deg, #1e293b 0%, #475569 40%, #b45309 100%)' },
  },
  {
    id: 'graphite',
    label: 'گرافیت مینیمال',
    preview: '',
    style: { background: 'linear-gradient(145deg, #334155 0%, #0f172a 60%, #020617 100%)' },
  },
];

const NAV_ITEMS: Array<{ id: SettingsSection; label: string; desc: string; icon: typeof User; tint: string }> = [
  { id: 'profile', label: 'پروفایل', desc: 'حساب و نام کاربری', icon: User, tint: 'from-sky-500 to-blue-600' },
  { id: 'appearance', label: 'ظاهر و پوسته', desc: 'شیشه، رنگ و والپیپر', icon: Palette, tint: 'from-indigo-500 to-violet-600' },
  { id: 'apps', label: 'مدیریت برنامه‌ها', desc: 'صفحه اصلی و داک', icon: LayoutGrid, tint: 'from-emerald-500 to-teal-600' },
  { id: 'system', label: 'صدا و سیستم', desc: 'روشنایی، صدا و حافظه', icon: Info, tint: 'from-slate-500 to-zinc-700' },
];

const CATEGORY_LABEL: Record<string, string> = {
  games: 'بازی',
  tools: 'ابزار',
  content: 'محتوا',
  system: 'سیستم',
};

export function SettingsApp({
  themeMode,
  onChangeTheme,
  wallpaper,
  onChangeWallpaper,
  soundEnabled,
  onToggleSound,
  brightness,
  onChangeBrightness,
  eitaaInfo,
  playerName,
  onChangePlayerName,
  homeOrder,
  dockOrder,
  disabledApps,
  labelOverrides,
  onToggleHomeApp,
  onToggleDockApp,
  onMoveHomeApp,
  onMoveDockApp,
  onResetLayout,
  onEnterEditMode,
  onOpenApp,
}: SettingsAppProps) {
  const [section, setSection] = useState<SettingsSection>('apps');
  const [appQuery, setAppQuery] = useState('');
  const [confirmResetData, setConfirmResetData] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [savedNameTick, setSavedNameTick] = useState(false);

  const availableApps = useMemo(
    () => OS_APPS.filter((a) => !disabledApps.includes(a.id)),
    [disabledApps]
  );

  const orderedForManager = useMemo(() => {
    const q = appQuery.trim().toLowerCase();
    const inHome = homeOrder
      .map((id) => availableApps.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
    const rest = availableApps.filter((a) => !homeOrder.includes(a.id));
    const all = [...inHome, ...rest];
    if (!q) return all;
    return all.filter((a) => {
      const lbl = (labelOverrides[a.id] || a.name).toLowerCase();
      return lbl.includes(q) || a.keywords.toLowerCase().includes(q);
    });
  }, [appQuery, availableApps, homeOrder, labelOverrides]);

  const dockAppsList = useMemo(
    () =>
      dockOrder
        .map((id) => availableApps.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [availableApps, dockOrder]
  );

  const handleNameChange = (val: string) => {
    onChangePlayerName(val);
    setSavedNameTick(true);
    window.setTimeout(() => setSavedNameTick(false), 1200);
  };

  const handleClearLocalData = () => {
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith('eitaaos_'));
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {}
    onResetLayout();
    setConfirmResetData(false);
    setResetDone(true);
    window.setTimeout(() => setResetDone(false), 2000);
  };

  return (
    <div className="min-h-full h-full bg-slate-100 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row overflow-hidden">
      {/* Desktop iOS Sidebar */}
      <aside className="hidden lg:flex flex-col w-72 shrink-0 border-l border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-slate-950/60 p-4 gap-5 overflow-y-auto no-scrollbar">
        {/* Mini Profile Summary */}
        <button
          onClick={() => setSection('profile')}
          className="w-full flex items-center gap-3 p-3 rounded-2xl bg-slate-100/90 dark:bg-white/[0.06] hover:bg-slate-200/70 dark:hover:bg-white/[0.1] border border-slate-200/70 dark:border-white/10 transition-colors text-right"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center font-black text-lg shadow-lg shrink-0">
            {(eitaaInfo.user?.first_name || playerName || 'ک').slice(0, 1)}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate">
              {eitaaInfo.user
                ? `${eitaaInfo.user.first_name} ${eitaaInfo.user.last_name || ''}`.trim()
                : playerName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {eitaaInfo.inEitaa ? `ایتا · ${eitaaInfo.platform}` : 'ایتا او‌اس · وب'}
            </div>
          </div>
        </button>

        {/* Section Nav */}
        <nav aria-label="بخش‌های تنظیمات" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-right transition-all ${
                  active
                    ? 'bg-sky-500/15 dark:bg-sky-500/20 text-sky-900 dark:text-white border border-sky-500/35'
                    : 'hover:bg-slate-200/60 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-300 border border-transparent'
                }`}
              >
                <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${item.tint} text-white flex items-center justify-center shadow-sm shrink-0`}>
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-tight">{item.label}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Live Layout Action CTA */}
        <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2">
          <button
            onClick={onEnterEditMode}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white text-xs font-bold hover:brightness-110 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 shadow-lg"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>ویرایش زنده روی صفحه اصلی</span>
          </button>
        </div>
      </aside>

      {/* Mobile Segmented Section Strip */}
      <div className="lg:hidden px-3 pt-3 pb-2 shrink-0 bg-white/75 dark:bg-slate-950/85 border-b border-slate-200/70 dark:border-white/10">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/[0.07]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`py-2 px-1 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                  active
                    ? 'bg-white dark:bg-sky-500/25 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate max-w-full">{item.label.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Pane */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 sm:p-6 lg:p-7">
        <div className="max-w-3xl mx-auto space-y-5 pb-6">
          {/* Section Header */}
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {NAV_ITEMS.find((n) => n.id === section)?.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {section === 'profile' && 'مدیریت نام نمایشی و اطلاعات اتصال به ایتا'}
                {section === 'appearance' && 'انتخاب حالت شیشه‌ای (Liquid Glass)، پوسته و تصویر پس‌زمینه'}
                {section === 'apps' && 'نمایش، پنهان کردن و مرتب‌سازی برنامه‌های صفحه اصلی و داک پایین'}
                {section === 'system' && 'روشنایی نمایشگر، افکت‌های صوتی و مدیریت حافظه دستگاه'}
              </p>
            </div>
            {section === 'apps' && (
              <button
                onClick={onResetLayout}
                className="shrink-0 h-9 px-3 rounded-xl bg-slate-200/80 dark:bg-white/10 hover:bg-slate-300/80 dark:hover:bg-white/16 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بازنشانی چیدمان</span>
              </button>
            )}
          </div>

          {/* ================= PROFILE ================= */}
          {section === 'profile' && (
            <div className="space-y-4">
              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-5 flex items-center gap-4">
                <div className="w-16 h-16 rounded-[22px] bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-600 text-white flex items-center justify-center font-black text-2xl shadow-xl shrink-0">
                  {(eitaaInfo.user?.first_name || playerName || 'ک').slice(0, 1)}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-lg font-extrabold truncate">
                    {eitaaInfo.user
                      ? `${eitaaInfo.user.first_name} ${eitaaInfo.user.last_name || ''}`.trim()
                      : playerName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                    <span>
                      {eitaaInfo.inEitaa
                        ? `متصل به ایتا · پلتفرم ${eitaaInfo.platform}`
                        : 'اجرا در محیط وب'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="settings-player-name" className="text-xs font-bold">
                    نام نمایشی در بازی‌های آنلاین
                  </label>
                  {savedNameTick && (
                    <span className="text-[11px] text-emerald-500 font-semibold inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      ذخیره شد
                    </span>
                  )}
                </div>
                <input
                  id="settings-player-name"
                  value={playerName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  maxLength={24}
                  placeholder="نام خود را وارد کنید..."
                  className="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  این نام در لابی جاسوس آنلاین، کوییز چالش و بخش‌های چندنفره نمایش داده می‌شود.
                </p>
              </div>
            </div>
          )}

          {/* ================= APPEARANCE ================= */}
          {section === 'appearance' && (
            <div className="space-y-4">
              {/* Visual Theme Cards */}
              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-5 space-y-3.5">
                <div className="text-sm font-bold">پوسته سیستم‌عامل</div>
                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: 'glass' as ThemeMode,
                        label: 'شیشه‌ای',
                        sub: 'Liquid Glass',
                        icon: Sparkles,
                        preview: 'from-cyan-400/50 via-indigo-500/45 to-slate-950',
                      },
                      {
                        id: 'dark' as ThemeMode,
                        label: 'تیره',
                        sub: 'Dark Mode',
                        icon: Moon,
                        preview: 'from-slate-800 via-slate-900 to-black',
                      },
                      {
                        id: 'light' as ThemeMode,
                        label: 'روشن',
                        sub: 'Light Mode',
                        icon: Sun,
                        preview: 'from-sky-100 via-slate-100 to-white',
                      },
                    ]
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = themeMode === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => onChangeTheme(t.id)}
                        className={`relative rounded-2xl overflow-hidden border-2 text-right transition-all ${
                          active
                            ? 'border-sky-400 scale-[1.02] shadow-lg'
                            : 'border-slate-200/80 dark:border-white/10 hover:border-sky-400/40'
                        }`}
                      >
                        <div className={`h-20 bg-gradient-to-br ${t.preview} p-2.5 flex flex-col justify-between`}>
                          <div className="flex items-center justify-between">
                            <Icon className={`w-4 h-4 ${t.id === 'light' ? 'text-amber-500' : 'text-white'}`} />
                            {active && (
                              <span className="w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <div className={`h-2.5 w-14 rounded-full ${t.id === 'light' ? 'bg-slate-900/15' : 'bg-white/25'}`} />
                        </div>
                        <div className="p-2.5 bg-white dark:bg-slate-950/90">
                          <div className="text-xs font-bold leading-tight">{t.label}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{t.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wallpaper Picker */}
              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-5 space-y-3.5">
                <div className="text-sm font-bold">تصویر پس‌زمینه</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {WALLPAPERS.map((wp) => {
                    const active = wp.id === wallpaper;
                    return (
                      <button
                        key={wp.id}
                        onClick={() => onChangeWallpaper(wp.id)}
                        className={`relative rounded-2xl overflow-hidden aspect-[4/3] border-2 transition-all ${
                          active ? 'border-sky-400 scale-[1.02] shadow-lg' : 'border-transparent hover:border-white/40'
                        }`}
                        style={wp.style}
                      >
                        {wp.preview && (
                          <img
                            src={wp.preview}
                            alt={wp.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2.5 text-right">
                          <span className="text-[11px] font-semibold text-white">{wp.label}</span>
                        </div>
                        {active && (
                          <span className="absolute top-2 left-2 w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-md">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= APP MANAGER ================= */}
          {section === 'apps' && (
            <div className="space-y-4">
              {/* Live Hold-to-Reorder Callout */}
              <div className="rounded-3xl bg-gradient-to-l from-sky-500/18 via-indigo-500/14 to-transparent border border-sky-400/30 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-bold">چیدمان زنده با نگه داشتن آیکون</div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    روی هر برنامه در صفحه اصلی نگه دارید تا بلرزد و جای آن را با کشیدن عوض کنید، یا از لیست زیر مدیریت کنید.
                  </p>
                </div>
                <button
                  onClick={onEnterEditMode}
                  className="shrink-0 px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs hover:bg-sky-400 active:scale-95 transition-all"
                >
                  شروع جابه‌جایی زنده
                </button>
              </div>

              {/* Dock Manager Strip (Max 5) */}
              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">داک پایین صفحه</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-num">
                    {dockAppsList.length} از ۵ برنامه
                  </span>
                </div>
                <div className="space-y-2">
                  {dockAppsList.map((app, idx) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-3 p-2 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/8"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 shadow">
                          <IosAppGlyph id={app.id} />
                        </div>
                        <span className="text-xs font-bold truncate">{labelOverrides[app.id] || app.name}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => onMoveDockApp(app.id, -1)}
                          disabled={idx === 0}
                          aria-label="حرکت به بالا"
                          className="w-7 h-7 rounded-lg bg-white dark:bg-white/10 flex items-center justify-center disabled:opacity-30 hover:bg-sky-500/20"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onMoveDockApp(app.id, 1)}
                          disabled={idx === dockAppsList.length - 1}
                          aria-label="حرکت به پایین"
                          className="w-7 h-7 rounded-lg bg-white dark:bg-white/10 flex items-center justify-center disabled:opacity-30 hover:bg-sky-500/20"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onToggleDockApp(app.id)}
                          disabled={dockAppsList.length <= 1}
                          className="h-7 px-2.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-bold disabled:opacity-35 hover:bg-rose-500/25"
                        >
                          حذف از داک
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* All Apps List (Show/Hide on Home, Pin to Dock, Reorder) */}
              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">همه برنامه‌ها</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num mt-0.5">
                      {homeOrder.filter((id) => !disabledApps.includes(id)).length} برنامه در صفحه اصلی
                    </div>
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      value={appQuery}
                      onChange={(e) => setAppQuery(e.target.value)}
                      placeholder="جستجو در برنامه‌ها..."
                      className="w-full pr-8 pl-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-white/10 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                    />
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-white/8">
                  {orderedForManager.map((app) => {
                    const homeIdx = homeOrder.indexOf(app.id);
                    const inHome = homeIdx >= 0;
                    const inDock = dockOrder.includes(app.id);
                    const label = labelOverrides[app.id] || app.name;
                    return (
                      <div key={app.id} className="py-2.5 flex items-center justify-between gap-2">
                        <button
                          onClick={() => onOpenApp(app.id)}
                          className="flex items-center gap-3 min-w-0 text-right group"
                        >
                          <div className="w-10 h-10 rounded-[13px] overflow-hidden shrink-0 shadow group-hover:scale-105 transition-transform">
                            <IosAppGlyph id={app.id} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate group-hover:text-sky-400 transition-colors">
                              {label}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <span>{CATEGORY_LABEL[app.category] || 'برنامه'}</span>
                              {inDock && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-amber-500 dark:text-amber-300 font-semibold">در داک</span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {inHome && !appQuery.trim() && (
                            <>
                              <button
                                onClick={() => onMoveHomeApp(app.id, -1)}
                                disabled={homeIdx <= 0}
                                aria-label={`بالا بردن ${label}`}
                                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center disabled:opacity-25 hover:bg-sky-500/20"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onMoveHomeApp(app.id, 1)}
                                disabled={homeIdx === homeOrder.length - 1}
                                aria-label={`پایین آوردن ${label}`}
                                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center disabled:opacity-25 hover:bg-sky-500/20"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => onToggleDockApp(app.id)}
                            title={inDock ? 'حذف از داک' : 'افزودن به داک'}
                            className={`h-7 px-2 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
                              inDock
                                ? 'bg-amber-400/25 text-amber-700 dark:text-amber-200 border border-amber-400/35'
                                : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-white/15'
                            }`}
                          >
                            <Pin className="w-3 h-3" />
                            <span className="hidden sm:inline">{inDock ? 'داک' : 'پین'}</span>
                          </button>
                          <button
                            onClick={() => onToggleHomeApp(app.id)}
                            disabled={app.id === 'settings' && inHome}
                            title={inHome ? 'پنهان از صفحه اصلی' : 'نمایش در صفحه اصلی'}
                            className={`h-7 px-2.5 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-35 ${
                              inHome
                                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {inHome ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            <span>{inHome ? 'نمایش' : 'مخفی'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= SYSTEM ================= */}
          {section === 'system' && (
            <div className="space-y-4">
              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-5 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-sm inline-flex items-center gap-2">
                      <Sun className="w-4 h-4 text-amber-400" />
                      روشنایی صفحه
                    </span>
                    <span className="font-mono-num text-sky-400 font-bold">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    value={brightness}
                    onChange={(e) => onChangeBrightness(Number(e.target.value))}
                    aria-label="روشنایی صفحه"
                    className="ios-slider w-full"
                  />
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-sm">افکت‌های صوتی</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      صدای دکمه‌ها، تایمر و جلوه‌های صوتی بازی‌ها
                    </div>
                  </div>
                  <button
                    onClick={() => onToggleSound(!soundEnabled)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      soundEnabled
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    <span>{soundEnabled ? 'فعال' : 'بی‌صدا'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-5 space-y-3">
                <div className="font-bold text-sm">مدیریت حافظه و بازنشانی</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  تنظیمات پوسته، چیدمان برنامه‌ها و حافظه محلی را به حالت اولیه برگردانید.
                </p>
                {resetDone ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-500">
                    <Check className="w-4 h-4" />
                    تنظیمات و چیدمان بازنشانی شد
                  </div>
                ) : confirmResetData ? (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={handleClearLocalData}
                      className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      بله، بازنشانی شود
                    </button>
                    <button
                      onClick={() => setConfirmResetData(false)}
                      className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-white/10 text-xs font-semibold"
                    >
                      انصراف
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmResetData(true)}
                    className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>بازنشانی کامل تنظیمات محلی</span>
                  </button>
                )}
              </div>

              <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>نسخه سیستم‌عامل</span>
                <span className="font-mono-num font-bold text-slate-700 dark:text-slate-200">
                  Eitaa OS 2.6 · Liquid Glass
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
