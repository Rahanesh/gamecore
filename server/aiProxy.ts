export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export interface AiCapabilitiesConfig {
  chatEnabled: boolean;
  visionEnabled: boolean;
  ttsEnabled: boolean;
  allowUserModelSelect: boolean;
  activeChatModel: string;
  activeTtsModel: string;
  activeDeciderModel: string;
}

const SYSTEM_INSTRUCTION =
  'تو دستیار هوشمند فارسی‌زبان در اپلیکیشن ایتا او‌اس هستی. پاسخ‌ها را با لحنی آرام، دقیق، خوش‌برخورد، تمیز و ساختاریافته به زبان فارسی بنویس. از زیاده‌گویی بی‌مورد پرهیز کن و در صورت نیاز از فهرست یا تیتر کوتاه استفاده کن.';

function parseCsvEnv(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function isTruthy(val?: string, fallback = false): boolean {
  if (val === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(val.trim().toLowerCase());
}

export function getAiCapabilities(): AiCapabilitiesConfig {
  return {
    chatEnabled: isTruthy(process.env.AI_CHAT_ENABLED, true),
    visionEnabled: isTruthy(process.env.AI_VISION_ENABLED, false),
    ttsEnabled: isTruthy(process.env.AI_TTS_ENABLED, false),
    allowUserModelSelect: isTruthy(process.env.AI_ALLOW_USER_MODEL_SELECT, false),
    activeChatModel: (process.env.AI_CHAT_MODEL || 'google/gemma-4-26b-a4b-it:free').trim(),
    activeTtsModel: (process.env.AI_TTS_MODEL || 'heygen/heygen-voice-1-turbo:free').trim(),
    activeDeciderModel: (process.env.AI_DECIDER_MODEL || '~perplexity/pplx-decider-latest:free').trim(),
  };
}

function sanitizeHistory(messages: unknown): ChatTurnInput[] {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter(
      (m): m is ChatTurnInput =>
        Boolean(m) &&
        typeof m === 'object' &&
        ((m as ChatTurnInput).role === 'user' || (m as ChatTurnInput).role === 'assistant') &&
        typeof (m as ChatTurnInput).content === 'string' &&
        (m as ChatTurnInput).content.trim().length > 0
    )
    .slice(-16)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 4000),
      imageBase64: typeof m.imageBase64 === 'string' ? m.imageBase64 : undefined,
      imageMimeType: typeof m.imageMimeType === 'string' ? m.imageMimeType : 'image/jpeg',
    }));
}

function buildOpenAiMessages(history: ChatTurnInput[], visionEnabled: boolean) {
  const formatted = history.map((m) => {
    if (m.role === 'user' && m.imageBase64 && visionEnabled) {
      return {
        role: 'user',
        content: [
          { type: 'text', text: m.content },
          {
            type: 'image_url',
            image_url: { url: `data:${m.imageMimeType || 'image/jpeg'};base64,${m.imageBase64}` },
          },
        ],
      };
    }
    return { role: m.role, content: m.content };
  });

  return [{ role: 'system', content: SYSTEM_INSTRUCTION }, ...formatted];
}

async function callOpenRouterStream(
  apiKey: string,
  model: string,
  messages: unknown[],
  onDelta?: (chunk: string) => void
): Promise<string> {
  const baseUrl = (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': process.env.APP_URL || 'https://localhost',
      'X-Title': 'Eitaa OS AI Chat',
    },
    body: JSON.stringify({
      model,
      messages,
      stream: Boolean(onDelta),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenRouter (${res.status}): ${errText || res.statusText}`);
  }

  if (!onDelta || !res.body) {
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content?.trim() || '';
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n');
    buffer = parts.pop() ?? '';

    for (const raw of parts) {
      const line = raw.trim();
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const parsed = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          full += delta;
          onDelta(delta);
        }
      } catch {
        // نادیده گرفتن فریم‌های ناقص
      }
    }
  }

  return full.trim();
}

async function callGapGptFallback(messages: unknown[]): Promise<string> {
  const apiKey = process.env.GAPGPT_API_KEY?.trim();
  const url = process.env.GAPGPT_CHAT_URL?.trim() || 'https://api.gapgpt.app/v1/chat/completions';
  const model = process.env.GAPGPT_CHAT_MODEL?.trim() || 'gpt-4o-mini';
  if (!apiKey) throw new Error('کلید GapGPT تنظیم نشده است.');

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, stream: false }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`GapGPT (${res.status}): ${errText || res.statusText}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return json.choices?.[0]?.message?.content?.trim() || '';
}

async function executeChatWithFallback(
  rawMessages: unknown,
  onDelta?: (chunk: string) => void
): Promise<{ reply: string; model: string }> {
  const caps = getAiCapabilities();
  if (!caps.chatEnabled) {
    throw new Error('بخش چت هوشمند در حال حاضر توسط مدیریت غیرفعال شده است.');
  }

  const history = sanitizeHistory(rawMessages);
  if (history.length === 0 || history[history.length - 1].role !== 'user') {
    throw new Error('پیام معتبری برای ارسال وجود ندارد.');
  }

  const hasImage = history.some((m) => Boolean(m.imageBase64));
  if (hasImage && !caps.visionEnabled) {
    throw new Error('قابلیت ارسال تصویر در حال حاضر توسط مدیریت غیرفعال است.');
  }

  const openRouterKeys = parseCsvEnv(process.env.OPENROUTER_API_KEYS);
  const messages = buildOpenAiMessages(history, caps.visionEnabled);
  const errors: string[] = [];

  for (const key of openRouterKeys) {
    try {
      const reply = await callOpenRouterStream(key, caps.activeChatModel, messages, onDelta);
      if (reply) return { reply, model: caps.activeChatModel };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  // Fallback به GapGPT
  try {
    const reply = await callGapGptFallback(messages);
    if (reply) {
      onDelta?.(reply);
      return { reply, model: process.env.GAPGPT_CHAT_MODEL || 'gapgpt-fallback' };
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  // جایگاه رزرو شده برای ارائه‌دهنده آینده (اگر در .env پر شود)
  const extraUrl = process.env.EXTRA_AI_PROVIDER_URL?.trim();
  const extraKey = process.env.EXTRA_AI_PROVIDER_KEY?.trim();
  const extraModel = process.env.EXTRA_AI_PROVIDER_MODEL?.trim();
  if (extraUrl && extraKey && extraModel) {
    const res = await fetch(extraUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${extraKey}` },
      body: JSON.stringify({ model: extraModel, messages }),
    });
    if (res.ok) {
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const reply = json.choices?.[0]?.message?.content?.trim();
      if (reply) {
        onDelta?.(reply);
        return { reply, model: extraModel };
      }
    }
  }

  throw new Error(
    errors.length
      ? `هیچ‌یک از سرویس‌های هوش مصنوعی پاسخ ندادند (${errors[errors.length - 1]}).`
      : 'کلیدهای سرویس هوش مصنوعی در سرور تنظیم نشده‌اند.'
  );
}

export async function runAiChat(rawMessages: unknown) {
  return executeChatWithFallback(rawMessages);
}

export async function streamAiChat(rawMessages: unknown, onDelta: (chunk: string) => void) {
  return executeChatWithFallback(rawMessages, onDelta);
}

export async function synthesizeSpeech(input: string): Promise<ArrayBuffer> {
  const caps = getAiCapabilities();
  if (!caps.ttsEnabled) {
    throw new Error('سرویس صوتی (TTS) توسط مدیریت غیرفعال است.');
  }
  const key = parseCsvEnv(process.env.OPENROUTER_API_KEYS)[0];
  if (!key) throw new Error('کلید TTS تنظیم نشده است.');

  const res = await fetch('https://openrouter.ai/api/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: caps.activeTtsModel,
      input: input.slice(0, 1000),
      voice: 'nadine',
      response_format: 'pcm',
      provider: { only: ['heygen'] },
    }),
  });
  if (!res.ok) throw new Error(`TTS error (${res.status})`);
  return res.arrayBuffer();
}
