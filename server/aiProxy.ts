import { GoogleGenAI } from '@google/genai';

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

const DEFAULT_MODEL = 'gemini-helium';
const SYSTEM_INSTRUCTION =
  'تو دستیار هوشمند فارسی‌زبان در اپلیکیشن ایتا او‌اس هستی. پاسخ‌ها را با لحنی آرام، دقیق، خوش‌برخورد، تمیز و ساختاریافته به زبان فارسی بنویس. از زیاده‌گویی بی‌مورد پرهیز کن و در صورت نیاز از فهرست یا تیتر کوتاه استفاده کن.';

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new Error('کلید سرویس هوش مصنوعی در سرور تنظیم نشده است.');
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function sanitizeHistory(messages: unknown): ChatTurnInput[] {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter(
      (m): m is { role: 'user' | 'assistant'; content: string } =>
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
    }));
}

function buildInputText(history: ChatTurnInput[]): string {
  if (history.length === 1) {
    return history[0].content;
  }
  const prior = history.slice(0, -1);
  const latest = history[history.length - 1];
  const contextLines = prior
    .map((m) => `${m.role === 'user' ? 'کاربر' : 'دستیار'}: ${m.content}`)
    .join('\n\n');
  return `گفت‌وگوی قبلی:\n${contextLines}\n\nپیام جدید کاربر:\n${latest.content}`;
}

export async function runAiChat(rawMessages: unknown): Promise<{ reply: string; model: string }> {
  const history = sanitizeHistory(rawMessages);
  if (history.length === 0 || history[history.length - 1].role !== 'user') {
    throw new Error('پیام معتبری برای ارسال وجود ندارد.');
  }

  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: buildInputText(history),
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('پاسخی از سرویس هوش مصنوعی دریافت نشد.');
  }
  return { reply: text, model: DEFAULT_MODEL };
}

export async function streamAiChat(
  rawMessages: unknown,
  onDelta: (chunk: string) => void
): Promise<{ reply: string; model: string }> {
  const history = sanitizeHistory(rawMessages);
  if (history.length === 0 || history[history.length - 1].role !== 'user') {
    throw new Error('پیام معتبری برای ارسال وجود ندارد.');
  }

  const ai = getGeminiClient();
  const stream = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: buildInputText(history),
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { thinking_level: 'low' },
    stream: true,
    store: false,
  });

  let full = '';
  for await (const event of stream) {
    if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
      full += event.delta.text;
      onDelta(event.delta.text);
    }
  }

  const trimmed = full.trim();
  if (!trimmed) {
    throw new Error('پاسخی از سرویس هوش مصنوعی دریافت نشد.');
  }
  return { reply: trimmed, model: DEFAULT_MODEL };
}
