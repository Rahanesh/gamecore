export interface MarketItem {
  id: string;
  symbol: string;
  name: string;
  category: 'forex' | 'gold' | 'crypto';
  price: number;
  unit: 'تومان' | 'دلار';
  change24h: number;
  spark: number[];
}

export interface MarketsResponse {
  source: 'live-all' | 'live-crypto' | 'live-tgju' | 'cache';
  updatedAt: number;
  items: MarketItem[];
}

const CACHE_TTL_MS = 3 * 60 * 1000; // 3 دقیقه کش در سرور
const FETCH_TIMEOUT_MS = 8000;

let cachedResponse: MarketsResponse | null = null;
let lastFetchAt = 0;
let inFlight: Promise<MarketsResponse> | null = null;

const TGJU_URLS: Array<{
  id: string;
  symbol: string;
  name: string;
  category: 'forex' | 'gold';
  url: string;
  fallback: number;
}> = [
  // ارزها
  { id: 'usd', symbol: 'USD', name: 'دلار آمریکا', category: 'forex', url: 'https://www.tgju.org/profile/price_dollar_rl', fallback: 82450 },
  { id: 'eur', symbol: 'EUR', name: 'یورو اروپا', category: 'forex', url: 'https://www.tgju.org/profile/price_eur', fallback: 89200 },
  { id: 'try', symbol: 'TRY', name: 'لیر ترکیه', category: 'forex', url: 'https://www.tgju.org/profile/price_try', fallback: 2300 },
  { id: 'iqd', symbol: 'IQD', name: 'دینار عراق', category: 'forex', url: 'https://www.tgju.org/profile/price_iqd', fallback: 63 },
  { id: 'rub', symbol: 'RUB', name: 'روبل روسیه', category: 'forex', url: 'https://www.tgju.org/profile/price_rub', fallback: 850 },
  { id: 'afn', symbol: 'AFN', name: 'افغانی', category: 'forex', url: 'https://www.tgju.org/profile/price_afn', fallback: 1120 },

  // طلا و سکه
  { id: 'geram18', symbol: 'GOLD18', name: 'طلای ۱۸ عیار', category: 'gold', url: 'https://www.tgju.org/profile/geram18', fallback: 6450000 },
  { id: 'geram24', symbol: 'GOLD24', name: 'طلای ۲۴ عیار', category: 'gold', url: 'https://www.tgju.org/profile/geram24', fallback: 8600000 },
  { id: 'mesghal', symbol: 'MESGHAL', name: 'مثقال طلا', category: 'gold', url: 'https://www.tgju.org/profile/mesghal', fallback: 27900000 },
  { id: 'sekee', symbol: 'SEKE-E', name: 'سکه امامی', category: 'gold', url: 'https://www.tgju.org/profile/sekee', fallback: 74500000 },
  { id: 'sekeb', symbol: 'SEKE-B', name: 'سکه بهار آزادی', category: 'gold', url: 'https://www.tgju.org/profile/sekeb', fallback: 71000000 },
  { id: 'rob', symbol: 'ROB', name: 'ربع سکه', category: 'gold', url: 'https://www.tgju.org/profile/rob', fallback: 22500000 },
  { id: 'gerami', symbol: 'GERAMI', name: 'سکه گرمی', category: 'gold', url: 'https://www.tgju.org/profile/gerami', fallback: 11500000 },
];

const CRYPTO_LIST: Array<{ id: string; symbol: string; name: string; fallbackUsd: number }> = [
  { id: 'btc', symbol: 'BTC', name: 'بیت‌کوین', fallbackUsd: 95000 },
  { id: 'eth', symbol: 'ETH', name: 'اتریوم', fallbackUsd: 3300 },
  { id: 'sol', symbol: 'SOL', name: 'سولانا', fallbackUsd: 195 },
  { id: 'ton', symbol: 'TON', name: 'تون‌کوین', fallbackUsd: 5.2 },
  { id: 'trx', symbol: 'TRX', name: 'ترون', fallbackUsd: 0.24 },
  { id: 'doge', symbol: 'DOGE', name: 'دوج‌کوین', fallbackUsd: 0.32 },
  { id: 'xrp', symbol: 'XRP', name: 'ریپل', fallbackUsd: 2.4 },
  { id: 'bnb', symbol: 'BNB', name: 'بایننس‌کوین', fallbackUsd: 680 },
];

async function fetchWithTimeout(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json, text/html',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildSpark(basePrice: number, change24h: number): number[] {
  const points = 12;
  const start = basePrice / (1 + change24h / 100);
  const arr: number[] = [];
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    const wave = Math.sin(t * Math.PI * 2.4) * (basePrice * 0.004);
    const val = start + (basePrice - start) * t + (i === points - 1 ? 0 : wave);
    arr.push(Number(val.toFixed(basePrice < 10 ? 4 : 0)));
  }
  return arr;
}

function parseTgjuToman(html: string): number | null {
  const match = html.match(/<td class="text-left">([\s\S]*?)<\/td>/i);
  if (!match?.[1]) return null;
  const digits = match[1].replace(/[^\d]/g, '');
  if (!digits) return null;
  const rials = Number(digits);
  if (!Number.isFinite(rials) || rials <= 0) return null;
  return Math.round(rials / 10);
}

async function fetchTgjuItems(): Promise<{ items: MarketItem[]; liveCount: number }> {
  let liveCount = 0;
  const results = await Promise.all(
    TGJU_URLS.map(async (entry) => {
      let price = entry.fallback;
      let isLive = false;
      try {
        const res = await fetchWithTimeout(entry.url);
        if (res.ok) {
          const html = await res.text();
          const parsed = parseTgjuToman(html);
          if (parsed && parsed > 0) {
            price = parsed;
            isLive = true;
          }
        }
      } catch {
        // در صورت خطا از مقدار قبلی/مرجع استفاده می‌شود
      }
      if (isLive) liveCount += 1;

      const prevPrice = cachedResponse?.items.find((i) => i.id === entry.id)?.price;
      const change24h =
        prevPrice && prevPrice > 0 ? Number((((price - prevPrice) / prevPrice) * 100).toFixed(2)) : 0;

      return {
        id: entry.id,
        symbol: entry.symbol,
        name: entry.name,
        category: entry.category,
        price,
        unit: 'تومان' as const,
        change24h,
        spark: buildSpark(price, change24h),
      };
    })
  );
  return { items: results, liveCount };
}

async function fetchCryptoPriceUsd(symbol: string): Promise<{ usd: number; change24h: number } | null> {
  // 1) Binance
  try {
    const res = await fetchWithTimeout(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}USDT`);
    if (res.ok) {
      const json = (await res.json()) as { lastPrice?: string; priceChangePercent?: string };
      const usd = Number(json.lastPrice);
      const change = Number(json.priceChangePercent) || 0;
      if (usd > 0) return { usd, change24h: Number(change.toFixed(2)) };
    }
  } catch {}

  // 2) Bybit Fallback
  try {
    const res = await fetchWithTimeout(
      `https://api.bybit.com/v5/market/tickers?category=spot&symbol=${symbol}USDT`
    );
    if (res.ok) {
      const json = (await res.json()) as {
        result?: { list?: Array<{ lastPrice?: string; price24hPcnt?: string }> };
      };
      const row = json.result?.list?.[0];
      const usd = Number(row?.lastPrice);
      const change = (Number(row?.price24hPcnt) || 0) * 100;
      if (usd > 0) return { usd, change24h: Number(change.toFixed(2)) };
    }
  } catch {}

  return null;
}

async function fetchCryptoItems(): Promise<{ items: MarketItem[]; liveCount: number }> {
  let liveCount = 0;

  // 3) KuCoin fallback یکجا (برای زمانی که Binance و Bybit در دسترس نباشند)
  let kucoinMap: Map<string, { usd: number; change24h: number }> | null = null;
  const loadKucoin = async () => {
    if (kucoinMap) return kucoinMap;
    kucoinMap = new Map();
    try {
      const res = await fetchWithTimeout('https://api.kucoin.com/api/v1/market/allTickers');
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { ticker?: Array<{ symbol?: string; last?: string; changeRate?: string }> };
        };
        for (const t of json.data?.ticker ?? []) {
          if (t.symbol && t.last) {
            kucoinMap.set(t.symbol, {
              usd: Number(t.last) || 0,
              change24h: Number(((Number(t.changeRate) || 0) * 100).toFixed(2)),
            });
          }
        }
      }
    } catch {}
    return kucoinMap;
  };

  const items = await Promise.all(
    CRYPTO_LIST.map(async (coin) => {
      let result = await fetchCryptoPriceUsd(coin.symbol);
      if (!result) {
        const map = await loadKucoin();
        const k = map.get(`${coin.symbol}-USDT`);
        if (k && k.usd > 0) result = k;
      }

      const price = result?.usd ?? coin.fallbackUsd;
      const change24h = result?.change24h ?? 0;
      if (result) liveCount += 1;

      return {
        id: coin.id,
        symbol: coin.symbol,
        name: coin.name,
        category: 'crypto' as const,
        price,
        unit: 'دلار' as const,
        change24h,
        spark: buildSpark(price, change24h),
      };
    })
  );

  return { items, liveCount };
}

export async function getMarketsData(forceRefresh = false): Promise<MarketsResponse> {
  if (!forceRefresh && cachedResponse && Date.now() - lastFetchAt < CACHE_TTL_MS) {
    return cachedResponse;
  }
  if (inFlight) return inFlight;

  inFlight = (async () => {
    try {
      const [tgju, crypto] = await Promise.all([fetchTgjuItems(), fetchCryptoItems()]);
      let source: MarketsResponse['source'] = 'cache';
      if (tgju.liveCount > 0 && crypto.liveCount > 0) source = 'live-all';
      else if (crypto.liveCount > 0) source = 'live-crypto';
      else if (tgju.liveCount > 0) source = 'live-tgju';

      const payload: MarketsResponse = {
        source,
        updatedAt: Date.now(),
        items: [...tgju.items, ...crypto.items],
      };

      cachedResponse = payload;
      lastFetchAt = Date.now();
      return payload;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}
