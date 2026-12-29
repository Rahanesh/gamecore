import { Check, Moon, Smartphone, Sparkles, Sun, Volume2, VolumeX } from 'lucide-react';
import { GENERATED_ASSETS } from '../../data/assets';
import type { ThemeMode, WallpaperId } from '../../types/os';
import type { EitaaUser } from '../../utils/eitaa';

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
}: SettingsAppProps) {
  return (
    <div className="min-h-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold">تنظیمات</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            انتخاب تم شیشه‌ای (Liquid Glass)، تصویر پس‌زمینه، صدا و نام نمایشی
          </p>
        </div>

        {/* Profile & Eitaa Info */}
        <section className="rounded-2xl liquid-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-lg">
              {(eitaaInfo.user?.first_name || playerName || 'ک').slice(0, 1)}
            </div>
            <div>
              <div className="font-semibold">
                {eitaaInfo.user
                  ? `${eitaaInfo.user.first_name} ${eitaaInfo.user.last_name || ''}`.trim()
                  : playerName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                <span>
                  {eitaaInfo.inEitaa
                    ? `متصل به ایتا · پلتفرم ${eitaaInfo.platform}`
                    : 'اجرا در حالت پیش‌نمایش وب'}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              نام نمایشی در بازی‌های آنلاین
            </label>
            <input
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              maxLength={24}
              placeholder="نام خود را وارد کنید..."
              className="w-full sm:w-72 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
        </section>

        {/* Appearance & Theme */}
        <section className="rounded-2xl liquid-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-medium text-sm">پوسته سیستم‌عامل</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                روشن، تیره یا تم شیشه‌ای شفاف (Liquid Glass)
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                onClick={() => onChangeTheme('glass')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                  themeMode === 'glass'
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-sm font-bold'
                    : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>شیشه‌ای</span>
              </button>
              <button
                onClick={() => onChangeTheme('light')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  themeMode === 'light' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>روشن</span>
              </button>
              <button
                onClick={() => onChangeTheme('dark')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  themeMode === 'dark' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>تیره</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-sm">روشنایی صفحه</span>
              <span className="font-num text-slate-500">{brightness}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              value={brightness}
              onChange={(e) => onChangeBrightness(Number(e.target.value))}
              aria-label="روشنایی صفحه"
              className="w-full accent-sky-500"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="font-medium text-sm">افکت‌های صوتی</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                صدای دکمه‌ها و جلوه‌های صوتی بازی‌ها
              </div>
            </div>
            <button
              onClick={() => onToggleSound(!soundEnabled)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                soundEnabled
                  ? 'bg-sky-500 text-slate-950 font-bold'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{soundEnabled ? 'فعال' : 'بی‌صدا'}</span>
            </button>
          </div>
        </section>

        {/* Wallpaper Picker */}
        <section className="rounded-2xl liquid-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="font-medium text-sm">تصویر پس‌زمینه</div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {WALLPAPERS.map((wp) => {
              const active = wp.id === wallpaper;
              return (
                <button
                  key={wp.id}
                  onClick={() => onChangeWallpaper(wp.id)}
                  className={`relative rounded-2xl overflow-hidden aspect-[4/3] border-2 transition-all ${
                    active ? 'border-sky-400 scale-[1.03]' : 'border-transparent hover:border-white/40'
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
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2 text-right">
                    <span className="text-[11px] font-medium text-white">{wp.label}</span>
                  </div>
                  {active && (
                    <span className="absolute top-2 left-2 w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
