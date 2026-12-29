import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ChevronRight,
  CloudSun,
  Megaphone,
  Moon,
  Pause,
  Play,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import { GENERATED_ASSETS } from './data/assets';
import { MUSIC_TRACKS, type AnimeSeries } from './data/content';
import type { AppId, SiteConfig, ThemeMode, WallpaperId } from './types/os';
import { initEitaaSDK, syncEitaaBackButton, triggerHaptic, type EitaaUser } from './utils/eitaa';
import { musicEngine, type MusicTrack } from './utils/musicEngine';
import { playWin, setSfxMuted } from './utils/soundFx';
import { AppIconButton, OS_APPS } from './components/os/AppIcon';
import { IosAppGlyph } from './components/os/IosGlyphs';
import { ControlCenter } from './components/os/ControlCenter';
import { DynamicIsland } from './components/os/DynamicIsland';

const APP_LOADERS = {
  weather: () => import('./components/apps/WeatherApp'),
  markets: () => import('./components/apps/MarketsApp'),
  clock: () => import('./components/apps/ClockApp'),
  calculator: () => import('./components/apps/CalculatorApp'),
  notes: () => import('./components/apps/NotesApp'),
  settings: () => import('./components/apps/SettingsApp'),
  music: () => import('./components/apps/MusicApp'),
  anime: () => import('./components/apps/AnimeApp'),
  games: () => import('./components/games/GamesHubApp'),
  spy: () => import('./components/games/SpyOnlineApp'),
  hextris: () => import('./components/games/GameHextris'),
  tetris: () => import('./components/games/GameTetris'),
  tower: () => import('./components/games/GameTower'),
  xo: () => import('./components/games/GameXO'),
  breakout: () => import('./components/games/GameBreakout'),
  puzzle2048: () => import('./components/games/Game2048'),
} as const;

const WeatherApp = lazy(() => APP_LOADERS.weather().then((m) => ({ default: m.WeatherApp })));
const MarketsApp = lazy(() => APP_LOADERS.markets().then((m) => ({ default: m.MarketsApp })));
const ClockApp = lazy(() => APP_LOADERS.clock().then((m) => ({ default: m.ClockApp })));
const CalculatorApp = lazy(() => APP_LOADERS.calculator().then((m) => ({ default: m.CalculatorApp })));
const NotesApp = lazy(() => APP_LOADERS.notes().then((m) => ({ default: m.NotesApp })));
const SettingsApp = lazy(() => APP_LOADERS.settings().then((m) => ({ default: m.SettingsApp })));
const MusicApp = lazy(() => APP_LOADERS.music().then((m) => ({ default: m.MusicApp })));
const AnimeApp = lazy(() => APP_LOADERS.anime().then((m) => ({ default: m.AnimeApp })));
const GamesHubApp = lazy(() => APP_LOADERS.games().then((m) => ({ default: m.GamesHubApp })));
const SpyOnlineApp = lazy(() => APP_LOADERS.spy().then((m) => ({ default: m.SpyOnlineApp })));
const GameHextris = lazy(() => APP_LOADERS.hextris().then((m) => ({ default: m.GameHextris })));
const GameTetris = lazy(() => APP_LOADERS.tetris().then((m) => ({ default: m.GameTetris })));
const GameTower = lazy(() => APP_LOADERS.tower().then((m) => ({ default: m.GameTower })));
const GameXO = lazy(() => APP_LOADERS.xo().then((m) => ({ default: m.GameXO })));
const GameBreakout = lazy(() => APP_LOADERS.breakout().then((m) => ({ default: m.GameBreakout })));
const Game2048 = lazy(() => APP_LOADERS.puzzle2048().then((m) => ({ default: m.Game2048 })));

const preloadedApps = new Set<AppId>();
function preloadAppChunk(id: AppId): void {
  if (preloadedApps.has(id)) return;
  preloadedApps.add(id);
  void APP_LOADERS[id]?.().catch(() => {
    preloadedApps.delete(id);
  });
}

const CLOCK_FMT = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
const DATE_FMT = new Intl.DateTimeFormat('fa-IR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const FA_NUM_FMT = new Intl.NumberFormat('fa-IR');

const DOCK_IDS: AppId[] = ['games', 'spy', 'music', 'anime', 'settings'];

const INITIAL_SITE_CONFIG: SiteConfig = {
  version: 1,
  updatedAt: Date.now(),
  siteName: 'ایتا او‌اس',
  greetingSubtitle: 'نسخه ویژه با تم شیشه‌ای و بازی‌های منتخب',
  announcementEnabled: false,
  announcementText: '',
  maintenanceMode: false,
  maintenanceMessage: 'سایت در حال به‌روزرسانی است. لطفاً دقایقی دیگر سر بزنید.',
  defaultTheme: 'glass',
  defaultWallpaper: 'glass',
  disabledApps: [],
  appLabelOverrides: {},
  customCss: '',
  featuredSpyBadge: 'آنلاین چندنفره · ویس و چت زنده',
  customMusic: [],
  customAnime: [],
};

export default function App() {
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(INITIAL_SITE_CONFIG);

  // Eitaa Mini App context
  const [eitaaInfo, setEitaaInfo] = useState<{
    inEitaa: boolean;
    user: EitaaUser | null;
    platform: string;
    version: string;
  }>({ inEitaa: false, user: null, platform: 'web', version: '—' });

  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const [deepRoomCode, setDeepRoomCode] = useState<string | undefined>(undefined);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('eitaaos_theme_mode') as ThemeMode | null;
      if (saved === 'dark' || saved === 'light' || saved === 'glass') return saved;
    } catch {}
    return 'glass';
  });

  const [wallpaper, setWallpaper] = useState<WallpaperId>(() => {
    try {
      const saved = localStorage.getItem('eitaaos_wallpaper') as WallpaperId | null;
      if (saved && ['dusk', 'glass', 'ocean', 'desert', 'graphite'].includes(saved)) return saved;
    } catch {}
    return 'glass';
  });

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [brightness, setBrightness] = useState(100);
  const [controlOpen, setControlOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState<'all' | 'games' | 'tools' | 'content'>('all');
  const [islandExpanded, setIslandExpanded] = useState(false);
  const [homeScrolled, setHomeScrolled] = useState(false);
  const [recentApps, setRecentApps] = useState<AppId[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('eitaaos_recent_apps') || '[]');
      if (Array.isArray(saved)) return saved.slice(0, 4) as AppId[];
    } catch {}
    return [];
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('eitaaos_player_name') || 'مهمان ایتا';
    } catch {
      return 'مهمان ایتا';
    }
  });

  // Live clock & tab visibility (pauses GPU aurora layers off-tab)
  const [now, setNow] = useState(() => new Date());
  const [tabHidden, setTabHidden] = useState(false);

  // Widget summaries
  const [weatherSnap, setWeatherSnap] = useState<{
    city: string;
    temp: number;
    label: string;
    high?: number;
    low?: number;
  }>({
    city: 'تهران',
    temp: 14,
    label: 'نیمه‌ابری',
  });
  const [marketSnap, setMarketSnap] = useState<Array<{ symbol: string; name: string; price: string; change: number }>>([
    { symbol: 'USD', name: 'دلار', price: '۸۲,۴۵۰', change: 1.15 },
    { symbol: 'G18', name: 'طلای ۱۸', price: '۵,۴۸۰,۰۰۰', change: 1.92 },
    { symbol: 'BTC', name: 'بیت‌کوین', price: '$۹۶,۴۲۰', change: 2.34 },
  ]);

  // Global Music Player state (synced with Dynamic Island)
  const extraMusicTracks: MusicTrack[] = useMemo(
    () =>
      siteConfig.customMusic.map((m) => ({
        ...m,
        rootMidi: 60,
        scale: [0, 2, 3, 7, 10],
      })),
    [siteConfig.customMusic]
  );

  const extraAnimeCatalog: AnimeSeries[] = useMemo(
    () =>
      siteConfig.customAnime.map((a) => ({
        ...a,
        characters: [{ name: 'شخصیت اصلی', role: 'نقش اول' }],
        episodes: [{ num: 1, title: 'قسمت اول', duration: '۲۴ دقیقه', subtitleLine: a.synopsis }],
      })),
    [siteConfig.customAnime]
  );

  const allMusicTracks = useMemo(() => [...extraMusicTracks, ...MUSIC_TRACKS], [extraMusicTracks]);

  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressSec, setProgressSec] = useState(0);
  const [musicVolume, setMusicVolume] = useState(0.65);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const currentTrack = allMusicTracks[trackIndex % allMusicTracks.length] || MUSIC_TRACKS[0];

  // Global Spy voice indicator in Dynamic Island
  const [spyVoice, setSpyVoice] = useState<{ active: boolean; code?: string }>({ active: false });

  // Global Countdown Timer (synced with ClockApp & Dynamic Island)
  const [timerRemaining, setTimerRemaining] = useState(0);
  const [timerTotal, setTimerTotal] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Track last opened app for Dock active dot
  const [lastApp, setLastApp] = useState<AppId | null>(null);

  // Load persisted server SiteConfig + subscribe to live config broadcasts
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/site/config', { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (json?.config) {
          setSiteConfig(json.config);
          try {
            if (!localStorage.getItem('eitaaos_theme_mode')) setThemeMode(json.config.defaultTheme);
            if (!localStorage.getItem('eitaaos_wallpaper')) setWallpaper(json.config.defaultWallpaper);
          } catch {}
        }
      })
      .catch(() => {});

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'site:config' && msg.config) {
            setSiteConfig(msg.config);
          } else if (msg.type === 'welcome' && msg.siteConfig) {
            setSiteConfig(msg.siteConfig);
          }
        } catch {}
      };
    } catch {}
    return () => {
      controller.abort();
      try {
        ws?.close();
      } catch {}
    };
  }, []);

  // Safely inject sanitized Custom CSS from Admin Panel
  useEffect(() => {
    const styleId = 'eitaaos-admin-custom-css';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = siteConfig.customCss || '';
  }, [siteConfig.customCss]);

  // Initialize Eitaa SDK on mount
  useEffect(() => {
    const info = initEitaaSDK();
    setEitaaInfo({
      inEitaa: info.inEitaa,
      user: info.user,
      platform: info.platform,
      version: info.version,
    });
    if (info.user?.first_name) {
      setPlayerName(info.user.first_name);
    }
    if (info.inEitaa && info.colorScheme) {
      setThemeMode(info.colorScheme === 'light' ? 'light' : 'glass');
    }
    if (info.startParam.app) {
      setActiveApp(info.startParam.app);
      if (info.startParam.roomCode) setDeepRoomCode(info.startParam.roomCode);
    }
  }, []);

  // Sync Tailwind dark & Liquid Glass theme classes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'theme-glass');
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else if (themeMode === 'glass') {
      root.classList.add('dark', 'theme-glass');
    }
    try {
      localStorage.setItem('eitaaos_theme_mode', themeMode);
    } catch {}
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem('eitaaos_wallpaper', wallpaper);
    } catch {}
  }, [wallpaper]);

  useEffect(() => {
    setSfxMuted(!soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    try {
      if (playerName.trim()) localStorage.setItem('eitaaos_player_name', playerName.trim());
    } catch {}
  }, [playerName]);

  // Eitaa BackButton integration
  useEffect(() => {
    return syncEitaaBackButton(activeApp !== null, () => {
      setActiveApp(null);
    });
  }, [activeApp]);

  // Live clock tick (only re-renders when the minute changes; pauses when hidden)
  useEffect(() => {
    const updateClock = () => {
      const next = new Date();
      setNow((prev) =>
        prev.getMinutes() === next.getMinutes() && prev.getHours() === next.getHours() ? prev : next
      );
    };
    const onVisibility = () => {
      setTabHidden(document.hidden);
      if (!document.hidden) updateClock();
    };
    const id = window.setInterval(() => {
      if (!document.hidden) updateClock();
    }, 10_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Fetch initial widget summaries with AbortController cleanup
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/weather?city=tehran', { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        const temp = Math.round(json?.data?.current?.temperature_2m ?? 14);
        const code = json?.data?.current?.weather_code ?? 2;
        const label = code === 0 ? 'آفتابی' : code >= 51 ? 'بارانی' : code === 3 ? 'ابری' : 'نیمه‌ابری';
        const rawHigh = json?.data?.daily?.temperature_2m_max?.[0];
        const rawLow = json?.data?.daily?.temperature_2m_min?.[0];
        setWeatherSnap({
          city: json?.cityName || 'تهران',
          temp,
          label,
          high: typeof rawHigh === 'number' ? Math.round(rawHigh) : undefined,
          low: typeof rawLow === 'number' ? Math.round(rawLow) : undefined,
        });
      })
      .catch(() => {});

    fetch('/api/markets', { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        const items = (json?.items || []) as Array<{ id: string; symbol: string; name: string; price: number; unit: string; change24h: number }>;
        const picked = ['usd', 'gold18', 'btc']
          .map((id) => items.find((x) => x.id === id))
          .filter(Boolean) as typeof items;
        if (picked.length > 0) {
          setMarketSnap(
            picked.map((x) => ({
              symbol: x.symbol,
              name: x.id === 'usd' ? 'دلار' : x.id === 'gold18' ? 'طلای ۱۸' : 'بیت‌کوین',
              price:
                x.unit === 'دلار'
                  ? `$${FA_NUM_FMT.format(Math.round(x.price))}`
                  : FA_NUM_FMT.format(Math.round(x.price)),
              change: x.change24h,
            }))
          );
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // Music progress ticker
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setProgressSec((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          if (repeat) {
            musicEngine.start(currentTrack, 0);
            return 0;
          }
          const nextIdx = shuffle
            ? Math.floor(Math.random() * allMusicTracks.length)
            : (trackIndex + 1) % allMusicTracks.length;
          setTrackIndex(nextIdx);
          musicEngine.start(allMusicTracks[nextIdx], 0);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [allMusicTracks, currentTrack, isPlaying, repeat, shuffle, trackIndex]);

  useEffect(() => {
    musicEngine.setVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    return () => musicEngine.stop();
  }, []);

  // Global timer countdown ticker
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playWin();
          triggerHaptic('success');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handleStartTimer = useCallback((totalSec: number) => {
    const safe = Math.max(1, Math.floor(totalSec));
    setTimerTotal(safe);
    setTimerRemaining(safe);
    setTimerRunning(true);
  }, []);

  const handleToggleTimer = useCallback(() => {
    setTimerRunning((r) => (timerRemaining > 0 ? !r : r));
  }, [timerRemaining]);

  const handleResetTimer = useCallback(() => {
    setTimerRunning(false);
    setTimerRemaining(0);
  }, []);

  const handleSelectTrack = useCallback(
    (track: MusicTrack, autoPlay = true) => {
      const idx = allMusicTracks.findIndex((t) => t.id === track.id);
      if (idx >= 0) setTrackIndex(idx);
      setProgressSec(0);
      if (autoPlay) {
        setIsPlaying(true);
        musicEngine.start(track, 0);
      }
    },
    [allMusicTracks]
  );

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((playing) => {
      if (playing) {
        musicEngine.stop();
        return false;
      }
      musicEngine.start(currentTrack, progressSec);
      return true;
    });
  }, [currentTrack, progressSec]);

  const handleNextTrack = useCallback(() => {
    const nextIdx = shuffle
      ? Math.floor(Math.random() * allMusicTracks.length)
      : (trackIndex + 1) % allMusicTracks.length;
    setTrackIndex(nextIdx);
    setProgressSec(0);
    if (isPlaying) musicEngine.start(allMusicTracks[nextIdx], 0);
  }, [allMusicTracks, isPlaying, shuffle, trackIndex]);

  const handlePrevTrack = useCallback(() => {
    const prevIdx = (trackIndex - 1 + allMusicTracks.length) % allMusicTracks.length;
    setTrackIndex(prevIdx);
    setProgressSec(0);
    if (isPlaying) musicEngine.start(allMusicTracks[prevIdx], 0);
  }, [allMusicTracks, isPlaying, trackIndex]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 1650);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const openApp = useCallback((id: AppId) => {
    preloadAppChunk(id);
    triggerHaptic('light');
    setSearchOpen(false);
    setControlOpen(false);
    setIslandExpanded(false);
    setLastApp(id);
    setActiveApp(id);
    setRecentApps((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 4);
      try {
        localStorage.setItem('eitaaos_recent_apps', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const handleOpenClock = useCallback(() => openApp('clock'), [openApp]);
  const handleOpenSpy = useCallback(() => openApp('spy'), [openApp]);
  const handleOpenSettings = useCallback(() => openApp('settings'), [openApp]);
  const handleToggleExpand = useCallback(() => setIslandExpanded((e) => !e), []);
  const handleCloseExpand = useCallback(() => setIslandExpanded(false), []);
  const handleOpenSearch = useCallback(() => {
    setControlOpen(false);
    setIslandExpanded(false);
    setSearchOpen(true);
  }, []);
  const handleOpenControl = useCallback(() => {
    setSearchOpen(false);
    setIslandExpanded(false);
    setControlOpen(true);
  }, []);
  const handleCloseControl = useCallback(() => setControlOpen(false), []);
  const handleToggleSound = useCallback(() => {
    setSoundEnabled((s) => {
      const next = !s;
      showToast(next ? 'صدای سیستم فعال شد' : 'صدای سیستم بی‌صدا شد');
      return next;
    });
  }, [showToast]);

  // Global keyboard shortcuts: Cmd/Ctrl+K or '/' opens Spotlight, Escape closes topmost layer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setControlOpen(false);
        setIslandExpanded(false);
        setSearchOpen((prev) => !prev);
        return;
      }

      if (e.key === '/' && !inEditable && !activeApp && !searchOpen && !controlOpen) {
        e.preventDefault();
        setIslandExpanded(false);
        setSearchOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        if (islandExpanded) {
          setIslandExpanded(false);
        } else if (searchOpen) {
          setSearchOpen(false);
        } else if (controlOpen) {
          setControlOpen(false);
        } else if (activeApp) {
          setActiveApp(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeApp, controlOpen, islandExpanded, searchOpen]);

  const clockStr = useMemo(() => {
    try {
      return CLOCK_FMT.format(now);
    } catch {
      return '۰۹:۳۰';
    }
  }, [now]);

  const dateStr = useMemo(() => {
    try {
      return DATE_FMT.format(now);
    } catch {
      return '';
    }
  }, [now]);

  const getLabel = useCallback(
    (id: AppId, fallback: string) => siteConfig.appLabelOverrides[id] || fallback,
    [siteConfig.appLabelOverrides]
  );

  const activeApps = useMemo(
    () => OS_APPS.filter((a) => !siteConfig.disabledApps.includes(a.id)),
    [siteConfig.disabledApps]
  );

  const activeMeta = OS_APPS.find((a) => a.id === activeApp);
  const homeApps = useMemo(
    () =>
      activeApps.filter((a) =>
        ['weather', 'markets', 'clock', 'games', 'spy', 'music', 'anime', 'hextris', 'tetris', 'tower', 'xo', 'breakout', 'puzzle2048', 'calculator', 'notes', 'settings'].includes(a.id)
      ),
    [activeApps]
  );
  const dockApps = useMemo(
    () => DOCK_IDS.map((id) => activeApps.find((a) => a.id === id)).filter(Boolean) as typeof OS_APPS,
    [activeApps]
  );

  const recentAppItems = useMemo(
    () =>
      recentApps
        .map((id) => activeApps.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [activeApps, recentApps]
  );

  const cycleTheme = useCallback(() => {
    triggerHaptic('light');
    setThemeMode((m) => {
      const next = m === 'glass' ? 'dark' : m === 'dark' ? 'light' : 'glass';
      showToast(
        next === 'glass' ? 'پوسته شیشه‌ای (Liquid Glass)' : next === 'dark' ? 'پوسته تیره فعال شد' : 'پوسته روشن فعال شد'
      );
      return next;
    });
  }, [showToast]);

  // rAF-throttled cached-rect specular pointer handler (zero layout thrashing)
  const rectCacheRef = useRef(new WeakMap<HTMLElement, DOMRect>());
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<{ el: HTMLElement; x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleGlassPointerEnter = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    rectCacheRef.current.set(e.currentTarget, e.currentTarget.getBoundingClientRect());
  }, []);

  const handleGlassPointerLeave = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    rectCacheRef.current.delete(e.currentTarget);
  }, []);

  const handleGlassPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    let rect = rectCacheRef.current.get(el);
    if (!rect) {
      rect = el.getBoundingClientRect();
      rectCacheRef.current.set(el, rect);
    }
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    pendingRef.current = { el, x, y };
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const p = pendingRef.current;
        if (!p) return;
        p.el.style.setProperty('--mx', `${p.x.toFixed(1)}%`);
        p.el.style.setProperty('--my', `${p.y.toFixed(1)}%`);
      });
    }
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeApps.filter((a) => {
      if (searchCategory !== 'all' && a.category !== searchCategory) return false;
      if (!q) return true;
      const label = getLabel(a.id, a.name).toLowerCase();
      return label.includes(q) || a.keywords.toLowerCase().includes(q);
    });
  }, [activeApps, getLabel, searchCategory, searchQuery]);

  const wallpaperStyle: React.CSSProperties =
    wallpaper === 'ocean'
      ? { background: 'radial-gradient(circle at 20% 20%, #0ea5e9 0%, #0f172a 55%, #020617 100%)' }
      : wallpaper === 'desert'
        ? { background: 'linear-gradient(155deg, #1e293b 0%, #475569 40%, #b45309 100%)' }
        : wallpaper === 'graphite'
          ? { background: 'linear-gradient(145deg, #334155 0%, #0f172a 60%, #020617 100%)' }
          : {};

  // Maintenance Screen (Admin panel is completely external at /admin)
  if (siteConfig.maintenanceMode) {
    return (
      <div className="h-full w-full bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center gap-5">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center">
          <Wrench className="w-8 h-8 text-amber-300" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h1 className="text-2xl font-extrabold">{siteConfig.siteName}</h1>
          <p className="text-sm text-slate-300 leading-relaxed">{siteConfig.maintenanceMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950 select-none">
      {/* Full-Bleed Adaptive Wallpaper + Live Optical Aurora Caustics (paused inside apps/hidden tab) */}
      <div
        className={`fixed inset-0 pointer-events-none overflow-hidden ${
          activeApp || tabHidden ? 'aurora-paused' : ''
        }`}
        style={wallpaperStyle}
      >
        {wallpaper === 'glass' && (
          <img
            src={GENERATED_ASSETS.wallpaperGlass}
            alt=""
            aria-hidden="true"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.03]"
          />
        )}
        {wallpaper === 'dusk' && (
          <img
            src={GENERATED_ASSETS.wallpaperDusk}
            alt=""
            aria-hidden="true"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
        {themeMode === 'glass' && (
          <>
            <div className="animate-aurora-a absolute -top-24 -right-16 w-[44vw] h-[44vw] max-w-[540px] max-h-[540px] rounded-full bg-cyan-400/22 blur-[90px]" />
            <div className="animate-aurora-b absolute -bottom-28 -left-16 w-[48vw] h-[48vw] max-w-[580px] max-h-[580px] rounded-full bg-indigo-400/22 blur-[100px]" />
          </>
        )}
        <div
          className={`absolute inset-0 ${
            themeMode === 'glass'
              ? 'bg-gradient-to-b from-slate-950/24 via-transparent to-slate-950/42'
              : 'bg-gradient-to-b from-slate-950/42 via-slate-950/12 to-slate-950/52'
          }`}
        />
      </div>

      {/* Brightness dimmer overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-[80] bg-black transition-opacity duration-150"
        style={{ opacity: Math.max(0, (100 - brightness) / 140) }}
      />

      {/* Permanent Floating Dynamic Island — Zero flat header strip behind it! */}
      <DynamicIsland
        expanded={islandExpanded}
        onToggleExpand={handleToggleExpand}
        onCloseExpand={handleCloseExpand}
        appOpen={activeApp !== null}
        clockStr={clockStr}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onNextTrack={handleNextTrack}
        timerRemaining={timerRemaining}
        timerTotal={timerTotal}
        timerRunning={timerRunning}
        onToggleTimer={handleToggleTimer}
        onResetTimer={handleResetTimer}
        onOpenClock={handleOpenClock}
        spyVoice={spyVoice}
        onOpenSpy={handleOpenSpy}
        themeMode={themeMode}
        onCycleTheme={cycleTheme}
        onOpenSearch={handleOpenSearch}
        onOpenControl={handleOpenControl}
      />

      {/* Subtle Floating Action Feedback Toast (right below Dynamic Island) */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-13 sm:top-14 z-[70] pointer-events-none px-4 py-1.5 rounded-full bg-slate-950/88 backdrop-blur-xl text-white text-xs font-medium border border-white/20 shadow-[0_12px_32px_rgba(0,0,0,0.45)] whitespace-nowrap animate-toast-in"
        >
          {toastMsg}
        </div>
      )}

      {/* Main Seamless Full-Bleed Home Screen Canvas (Floats directly under Dynamic Island with optical fades!) */}
      <main
        onScroll={(e) => {
          const next = e.currentTarget.scrollTop > 10;
          if (next !== homeScrolled) setHomeScrolled(next);
        }}
        className={`relative z-10 h-full overflow-y-auto no-scrollbar overscroll-y-contain px-4 sm:px-8 home-safe-pt pb-28 sm:pb-24 transition-opacity duration-200 ${
          homeScrolled ? 'scroll-mask-home-scrolled' : 'scroll-mask-home'
        } ${activeApp ? 'opacity-0 invisible pointer-events-none' : 'opacity-100 visible'}`}
      >
        <div className="max-w-5xl xl:max-w-6xl mx-auto space-y-4 sm:space-y-6">
          {/* Site Announcement Ribbon (controlled via standalone /admin) */}
          {siteConfig.announcementEnabled && siteConfig.announcementText && (
            <div className="rounded-2xl liquid-card liquid-specular px-4 py-2.5 text-white text-xs sm:text-sm flex items-center gap-2.5 glass-text">
              <Megaphone className="w-4 h-4 text-amber-300 shrink-0 relative z-10" />
              <span className="truncate font-medium relative z-10">{siteConfig.announcementText}</span>
            </div>
          )}

          {/* Clean Borderless Hero Greeting (Clears Dynamic Island cleanly on mobile; symmetrically flanked on desktop) */}
          <div className="flex items-end justify-between gap-3 sm:gap-4 px-0.5 pt-1">
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-white/85 font-medium glass-text">
                {dateStr}
              </div>
              <h1 className="text-2xl sm:text-[34px] font-extrabold text-white mt-0.5 leading-tight tracking-tight drop-shadow-[0_2px_18px_rgba(2,10,28,0.52)] text-balance">
                سلام{eitaaInfo.user?.first_name ? `، ${eitaaInfo.user.first_name}` : ''}
              </h1>
              <p className="text-[11px] sm:text-[13px] text-white/85 mt-0.5 truncate glass-text">
                {siteConfig.siteName}
                <span className="hidden sm:inline"> · {siteConfig.greetingSubtitle || 'تجربه شیشه‌ای نسل جدید'}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 pb-0.5">
              <button
                onClick={cycleTheme}
                aria-label="تغییر پوسته"
                className="h-9 sm:h-10 w-9 sm:w-auto sm:px-3.5 rounded-full glass-pill-btn glass-dock text-white text-xs inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                {themeMode === 'glass' ? (
                  <Sparkles className="w-3.5 h-3.5 text-sky-200" />
                ) : themeMode === 'dark' ? (
                  <Moon className="w-3.5 h-3.5" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-200" />
                )}
                <span className="hidden sm:inline font-medium">
                  {themeMode === 'glass' ? 'شیشه‌ای' : themeMode === 'dark' ? 'تیره' : 'روشن'}
                </span>
              </button>
              <button
                onClick={() => setSearchOpen(true)}
                aria-label="جستجو در برنامه‌ها"
                className="h-9 sm:h-10 w-9 sm:w-auto sm:px-3.5 rounded-full glass-pill-btn glass-dock text-white text-xs inline-flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <Search className="w-4 h-4" />
                <span className="hidden sm:inline font-medium">جستجو</span>
              </button>
              <button
                onClick={() => setControlOpen(true)}
                aria-label="باز کردن مرکز کنترل"
                className="h-9 sm:h-10 w-9 sm:w-10 rounded-full glass-pill-btn glass-dock text-white flex items-center justify-center transition-all active:scale-95"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Real Optical Liquid Glass Widgets Row */}
          <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch">
            {/* Weather Optical Glass Pane */}
            <button
              onClick={() => openApp('weather')}
              onPointerEnter={(e) => {
                handleGlassPointerEnter(e);
                preloadAppChunk('weather');
              }}
              onPointerLeave={handleGlassPointerLeave}
              onPointerMove={handleGlassPointerMove}
              className="lg:col-span-4 rounded-[26px] liquid-card liquid-card-sky liquid-specular glass-widget-contain bg-gradient-to-br from-sky-500/75 via-blue-600/75 to-indigo-800/80 border border-white/25 p-4 sm:p-5 text-white text-right flex flex-col justify-between min-h-[128px] sm:min-h-[146px] hover:scale-[1.015] active:scale-[0.985] transition-transform duration-200"
            >
              <div className="relative z-10 flex items-start justify-between glass-text">
                <div>
                  <div className="text-[11px] sm:text-xs text-white/85 font-medium">{weatherSnap.city}</div>
                  <div className="text-4xl sm:text-5xl font-bold font-num mt-0.5 tracking-tight">{weatherSnap.temp}°</div>
                </div>
                <CloudSun className="w-9 h-9 sm:w-11 sm:h-11 text-amber-200 drop-shadow-[0_4px_12px_rgba(251,191,36,0.45)]" />
              </div>
              <div className="relative z-10 text-[11px] sm:text-xs text-white/90 flex items-center justify-between pt-2 glass-text">
                <span className="font-medium">{weatherSnap.label}</span>
                {typeof weatherSnap.high === 'number' && typeof weatherSnap.low === 'number' ? (
                  <span dir="ltr" className="font-num text-white/90">
                    ↑{weatherSnap.high}° · ↓{weatherSnap.low}°
                  </span>
                ) : (
                  <span className="opacity-75 hidden sm:inline">پیش‌بینی ساعتی</span>
                )}
              </div>
            </button>

            {/* Markets Optical Glass Pane (Sheer translucent — zero ugly navy slab!) */}
            <button
              onClick={() => openApp('markets')}
              onPointerEnter={(e) => {
                handleGlassPointerEnter(e);
                preloadAppChunk('markets');
              }}
              onPointerLeave={handleGlassPointerLeave}
              onPointerMove={handleGlassPointerMove}
              className="lg:col-span-4 rounded-[26px] liquid-card liquid-specular glass-widget-contain bg-slate-900/70 border border-white/20 p-4 sm:p-5 text-white text-right flex flex-col justify-between min-h-[128px] sm:min-h-[146px] hover:scale-[1.015] active:scale-[0.985] transition-transform duration-200"
            >
              <div className="relative z-10 flex items-center justify-between text-[11px] sm:text-xs text-white/90 glass-text">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300" />
                  بازار لحظه‌ای
                </span>
                <span className="hidden sm:inline text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-950/38 text-white/95">مبدل ارز</span>
              </div>
              <div className="relative z-10 space-y-1.5 pt-2 font-num glass-text">
                {marketSnap.map((item) => (
                  <div key={item.symbol} className="flex items-center justify-between text-[11px] sm:text-[13px] gap-1.5">
                    <span className="text-white/85 truncate">{item.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-white">{item.price}</span>
                      <span
                        dir="ltr"
                        className={`text-[10px] sm:text-[11px] font-bold hidden sm:inline px-1.5 py-0.5 rounded-md bg-slate-950/38 ${
                          item.change >= 0 ? 'text-emerald-200' : 'text-rose-200'
                        }`}
                      >
                        {item.change >= 0 ? '+' : ''}
                        {item.change.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </button>

            {/* Flagship Spy Online Key-Art Pane */}
            <button
              onClick={() => openApp('spy')}
              onPointerEnter={(e) => {
                handleGlassPointerEnter(e);
                preloadAppChunk('spy');
              }}
              onPointerLeave={handleGlassPointerLeave}
              onPointerMove={handleGlassPointerMove}
              className="col-span-2 lg:col-span-4 relative rounded-[26px] overflow-hidden liquid-specular glass-widget-contain border border-white/35 p-4 sm:p-5 text-white text-right flex flex-col justify-end min-h-[112px] sm:min-h-[146px] hover:scale-[1.015] active:scale-[0.985] transition-transform duration-200 shadow-[0_18px_44px_rgba(2,10,28,0.42)]"
            >
              <img
                src={GENERATED_ASSETS.spyKeyArt}
                alt="بازی جاسوس آنلاین"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="relative z-10 space-y-0.5 sm:space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] text-amber-300 font-medium glass-text">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{siteConfig.featuredSpyBadge}</span>
                </div>
                <div className="text-base sm:text-lg font-extrabold glass-text">بازی جاسوس آنلاین</div>
              </div>
            </button>
          </div>

          {/* Symmetrical 16-App Grid (2×8 Desktop / 4×4 Mobile — Zero Orphans!) */}
          <section className="space-y-3 pt-1">
            <h2 className="text-xs font-medium text-white/80 px-1 glass-text">
              برنامه‌ها و بازی‌های منتخب
            </h2>
            <div className="grid grid-cols-4 md:grid-cols-8 gap-y-5 sm:gap-y-6 gap-x-2 sm:gap-x-3 justify-items-center">
              {homeApps.map((app, idx) => (
                <AppIconButton
                  key={app.id}
                  app={app}
                  displayName={getLabel(app.id, app.name)}
                  onOpen={openApp}
                  onPreload={preloadAppChunk}
                  staggerIndex={idx}
                  isActive={
                    (app.id === 'music' && isPlaying) ||
                    (app.id === 'spy' && spyVoice.active) ||
                    (app.id === 'clock' && timerRunning)
                  }
                />
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Active App Window (Full-bleed sculpted glass sheet — no top status bar offset!) */}
      {activeApp && (
        <div
          className="fixed inset-0 z-40 sm:p-4 md:p-5 flex items-center justify-center animate-os-window"
          role="dialog"
          aria-label={activeMeta ? getLabel(activeMeta.id, activeMeta.name) : 'برنامه'}
        >
          <div className="w-full h-full max-w-6xl bg-slate-950 liquid-window sm:rounded-[30px] overflow-hidden border-0 sm:border border-white/25 shadow-[0_28px_90px_rgba(0,0,0,0.68)] flex flex-col">
            {/* Minimal Floating Glass Window Chrome */}
            <div className="h-13 px-3 sm:px-5 bg-slate-900/90 liquid-window-header border-b border-white/10 flex items-center justify-between gap-3 shrink-0 text-white">
              <button
                onClick={() => setActiveApp(null)}
                className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
                <span>خانه</span>
              </button>
              <span className="text-sm font-bold truncate">
                {activeMeta ? getLabel(activeMeta.id, activeMeta.name) : ''}
              </span>
              <div className="flex items-center gap-2">
                {activeApp !== 'music' && isPlaying && (
                  <button
                    onClick={handleTogglePlay}
                    aria-label="توقف یا پخش موزیک"
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  onClick={() => setActiveApp(null)}
                  aria-label="بستن برنامه"
                  title="بازگشت (Esc)"
                  className="p-2 rounded-full hover:bg-white/12 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* App Body (Lazy-loaded chunks with instant sleek fallback) */}
            <div className="flex-1 overflow-y-auto os-scroll">
              <Suspense
                fallback={
                  <div className="h-full min-h-[260px] flex items-center justify-center bg-slate-950/60">
                    <div className="w-7 h-7 rounded-full border-2 border-white/15 border-t-sky-400 animate-spin" />
                  </div>
                }
              >
                {activeApp === 'weather' && <WeatherApp />}
                {activeApp === 'markets' && <MarketsApp />}
                {activeApp === 'clock' && (
                  <ClockApp
                    timerRemaining={timerRemaining}
                    timerTotal={timerTotal}
                    timerRunning={timerRunning}
                    onStartTimer={handleStartTimer}
                    onToggleTimer={handleToggleTimer}
                    onResetTimer={handleResetTimer}
                  />
                )}
                {activeApp === 'calculator' && <CalculatorApp />}
                {activeApp === 'notes' && <NotesApp />}
                {activeApp === 'settings' && (
                  <SettingsApp
                    themeMode={themeMode}
                    onChangeTheme={setThemeMode}
                    wallpaper={wallpaper}
                    onChangeWallpaper={setWallpaper}
                    soundEnabled={soundEnabled}
                    onToggleSound={setSoundEnabled}
                    brightness={brightness}
                    onChangeBrightness={setBrightness}
                    eitaaInfo={eitaaInfo}
                    playerName={playerName}
                    onChangePlayerName={setPlayerName}
                  />
                )}
                {activeApp === 'music' && (
                  <MusicApp
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    progressSec={progressSec}
                    volume={musicVolume}
                    shuffle={shuffle}
                    repeat={repeat}
                    extraTracks={extraMusicTracks}
                    onSelectTrack={handleSelectTrack}
                    onTogglePlay={handleTogglePlay}
                    onSeek={(sec) => {
                      setProgressSec(sec);
                      if (isPlaying) musicEngine.start(currentTrack, sec);
                    }}
                    onNext={handleNextTrack}
                    onPrev={handlePrevTrack}
                    onVolumeChange={setMusicVolume}
                    onToggleShuffle={() => setShuffle((s) => !s)}
                    onToggleRepeat={() => setRepeat((r) => !r)}
                  />
                )}
                {activeApp === 'anime' && <AnimeApp extraAnime={extraAnimeCatalog} />}
                {activeApp === 'games' && (
                  <GamesHubApp onLaunch={openApp} disabledApps={siteConfig.disabledApps} />
                )}
                {activeApp === 'spy' && (
                  <SpyOnlineApp
                    playerName={playerName}
                    onChangePlayerName={setPlayerName}
                    initialRoomCode={deepRoomCode}
                    onVoiceStatusChange={(active, code) => setSpyVoice({ active, code })}
                  />
                )}
                {activeApp === 'hextris' && <GameHextris />}
                {activeApp === 'tetris' && <GameTetris />}
                {activeApp === 'tower' && <GameTower />}
                {activeApp === 'xo' && <GameXO initialRoomCode={deepRoomCode} />}
                {activeApp === 'breakout' && <GameBreakout />}
                {activeApp === 'puzzle2048' && <Game2048 />}
              </Suspense>
            </div>

            {/* iOS Home Indicator Bar */}
            <button
              onClick={() => setActiveApp(null)}
              aria-label="بازگشت به صفحه اصلی"
              className="h-5 bg-slate-950/90 flex items-center justify-center shrink-0 safe-pb group focus:outline-none"
            >
              <span className="w-32 h-1 rounded-full bg-white/35 group-hover:bg-white/75 group-hover:w-36 transition-all duration-200" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Optical iOS 26 Liquid Glass Dock + Soft Ambient Bottom Scrim */}
      {!activeApp && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-0 h-28 z-20 bg-gradient-to-t from-slate-950/38 via-slate-950/10 to-transparent"
          />
          <nav
            aria-label="داک برنامه‌های اصلی"
            className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 safe-pb"
          >
            <div
              onPointerEnter={handleGlassPointerEnter}
              onPointerLeave={handleGlassPointerLeave}
              onPointerMove={handleGlassPointerMove}
              className="glass-dock liquid-specular dock-liquid-glass rounded-[32px] px-3.5 py-2.5 flex items-center gap-2 sm:gap-3"
            >
              {dockApps.map((app, idx) => (
                <AppIconButton
                  key={app.id}
                  app={app}
                  displayName={getLabel(app.id, app.name)}
                  onOpen={openApp}
                  onPreload={preloadAppChunk}
                  hideLabel
                  size="sm"
                  staggerIndex={idx}
                  isActive={
                    (app.id === 'music' && isPlaying) ||
                    (app.id === 'spy' && spyVoice.active) ||
                    app.id === lastApp
                  }
                />
              ))}
            </div>
          </nav>
        </>
      )}

      {/* Spotlight Search Overlay v2 (Category filters, recent apps, Enter launch, empty state) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/42 backdrop-blur-md flex items-start justify-center pt-14 sm:pt-20 p-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-label="جستجو در برنامه‌ها"
            className="w-full max-w-md rounded-[28px] glass-surface liquid-specular border border-white/30 p-4 space-y-3.5 shadow-2xl animate-os-sheet text-slate-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative z-10 flex items-center gap-2.5 border-b border-black/10 dark:border-white/15 pb-3">
              <Search className="w-5 h-5 opacity-60 shrink-0" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults.length > 0) {
                    openApp(searchResults[0].id);
                  }
                }}
                placeholder="جستجوی برنامه یا بازی..."
                className="flex-1 bg-transparent text-base focus:outline-none min-w-0"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="پاک کردن عبارت جستجو"
                  className="px-2 py-0.5 rounded-full bg-white/12 hover:bg-white/22 text-[10px] font-medium transition-colors"
                >
                  پاک
                </button>
              )}
              <button
                onClick={() => setSearchOpen(false)}
                aria-label="بستن جستجو"
                title="بستن (Esc)"
                className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category filter tabs */}
            <div className="relative z-10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {([
                { id: 'all', label: 'همه' },
                { id: 'games', label: 'بازی‌ها' },
                { id: 'tools', label: 'ابزارها' },
                { id: 'content', label: 'محتوا' },
              ] as const).map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSearchCategory(cat.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-all ${
                    searchCategory === cat.id
                      ? 'bg-white text-slate-950 font-bold shadow-sm'
                      : 'bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 opacity-85'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Quick Actions Row */}
            <div className="relative z-10 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                onClick={cycleTheme}
                className="px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                <span>تغییر تم ({themeMode === 'glass' ? 'شیشه‌ای' : themeMode === 'dark' ? 'تیره' : 'روشن'})</span>
              </button>
              <button
                onClick={() => {
                  triggerHaptic('light');
                  handleTogglePlay();
                }}
                className="px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 text-rose-400" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{isPlaying ? 'توقف موزیک' : 'پخش موزیک'}</span>
              </button>
              <button
                onClick={() => {
                  handleStartTimer(60);
                  showToast('تایمر ۱ دقیقه شروع شد');
                  openApp('clock');
                }}
                className="px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Timer className="w-3.5 h-3.5 text-amber-400" />
                <span>تایمر ۱ دقیقه</span>
              </button>
            </div>

            {/* Recent Apps Strip (when query is empty and user has opened apps) */}
            {!searchQuery.trim() && searchCategory === 'all' && recentAppItems.length > 0 && (
              <div className="relative z-10 space-y-2 border-t border-black/5 dark:border-white/10 pt-2.5">
                <div className="text-[11px] font-medium opacity-70 px-1">باز شده اخیر</div>
                <div className="grid grid-cols-4 gap-2">
                  {recentAppItems.map((app) => (
                    <button
                      key={`recent-${app.id}`}
                      onClick={() => openApp(app.id)}
                      onPointerEnter={() => preloadAppChunk(app.id)}
                      className="flex flex-col items-center gap-1 p-1 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    >
                      <div className="w-11 h-11 rounded-[13px] overflow-hidden shadow-md ring-1 ring-white/20">
                        <IosAppGlyph id={app.id} />
                      </div>
                      <span className="text-[10px] font-medium truncate w-full text-center">
                        {getLabel(app.id, app.name)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Filtered App Results or Friendly Empty State */}
            {searchResults.length > 0 ? (
              <div className="relative z-10 grid grid-cols-4 gap-3 max-h-[48vh] overflow-y-auto os-scroll py-1">
                {searchResults.map((app) => (
                  <button
                    key={app.id}
                    onClick={() => openApp(app.id)}
                    onPointerEnter={() => preloadAppChunk(app.id)}
                    className="flex flex-col items-center gap-1.5 p-1 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="w-12 h-12 rounded-[14px] overflow-hidden shadow-md ring-1 ring-white/20">
                      <IosAppGlyph id={app.id} />
                    </div>
                    <span className="text-[11px] font-medium truncate w-full text-center">
                      {getLabel(app.id, app.name)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="relative z-10 py-8 text-center space-y-2.5">
                <div className="text-sm font-semibold opacity-90">برنامه‌ای با این نام پیدا نشد</div>
                <p className="text-xs opacity-65">عبارت دیگری امتحان کنید یا فیلتر دسته‌بندی را تغییر دهید.</p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSearchCategory('all');
                  }}
                  className="px-4 py-1.5 rounded-full bg-white text-slate-950 text-xs font-bold hover:bg-slate-200 transition-colors"
                >
                  پاک کردن جستجو
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Control Center Drawer */}
      <ControlCenter
        open={controlOpen}
        onClose={handleCloseControl}
        themeMode={themeMode}
        onChangeTheme={(mode) => {
          setThemeMode(mode);
          showToast(
            mode === 'glass' ? 'پوسته شیشه‌ای (Liquid Glass)' : mode === 'dark' ? 'پوسته تیره فعال شد' : 'پوسته روشن فعال شد'
          );
        }}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        brightness={brightness}
        onChangeBrightness={setBrightness}
        musicVolume={musicVolume}
        onChangeMusicVolume={setMusicVolume}
        track={currentTrack}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onNextTrack={handleNextTrack}
        onOpenSettings={handleOpenSettings}
        inEitaa={eitaaInfo.inEitaa}
      />
    </div>
  );
}
