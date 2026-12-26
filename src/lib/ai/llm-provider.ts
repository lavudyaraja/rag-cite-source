import { ai, retryWithBackoff } from './gemini';

export type LlmProviderId = 'gemini' | 'nvidia';

/** Tried in order. The second covers the first being overloaded or retired. */
export const GEMINI_MODELS = [
  process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];
const NVIDIA_URL =
  process.env.NVIDIA_API_URL || 'https://integrate.api.nvidia.com/v1/chat/completions';
const NVIDIA_MODEL = process.env.NVIDIA_CHAT_MODEL || 'qwen/qwen4-35b-a3b';

function nvidiaKey(): string {
  return process.env.NVIDIA_API_KEY || '';
}

function geminiKey(): string {
  return process.env.GEMINI_API_KEY || '';
}

export interface ChatCompletionOptions {
  prompt: string;
  systemInstruction?: string;
  jsonMode?: boolean;
  maxTokens?: number;
}

function buildNvidiaMessages(prompt: string, systemInstruction?: string) {
  const messages: { role: string; content: string }[] = [];
  if (systemInstruction?.trim()) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  messages.push({ role: 'user', content: prompt });
  return messages;
}

async function generateNvidiaChat({
  prompt,
  systemInstruction,
  jsonMode,
  maxTokens = 8192,
}: ChatCompletionOptions): Promise<string> {
  const key = nvidiaKey();
  if (!key) throw new Error('NVIDIA_API_KEY is not configured');

  const res = await fetch(NVIDIA_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      model: NVIDIA_MODEL,
      messages: buildNvidiaMessages(
        jsonMode ? `${prompt}\n\nRespond with valid JSON only.` : prompt,
        systemInstruction
      ),
      max_tokens: maxTokens,
      temperature: 0.6,
      top_p: 0.95,
      stream: false,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`NVIDIA API error ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('NVIDIA API returned an empty response');
  }
  return text;
}

async function* streamNvidiaChat({
  prompt,
  systemInstruction,
  maxTokens = 8192,
}: ChatCompletionOptions): AsyncGenerator<string> {
  const key = nvidiaKey();
  if (!key) throw new Error('NVIDIA_API_KEY is not configured');

  const res = await fetch(NVIDIA_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      model: NVIDIA_MODEL,
      messages: buildNvidiaMessages(prompt, systemInstruction),
      max_tokens: maxTokens,
      temperature: 0.6,
      top_p: 0.95,
      stream: true,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`NVIDIA API error ${res.status}: ${body.slice(0, 300)}`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('NVIDIA stream unavailable');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;

      try {
        const parsed = JSON.parse(dataStr);
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta) yield delta;
      } catch {
        // skip malformed SSE chunk
      }
    }
  }
}

async function generateGeminiChat({
  prompt,
  systemInstruction,
  jsonMode,
}: ChatCompletionOptions, model: string): Promise<string> {
  if (!geminiKey()) throw new Error('GEMINI_API_KEY is not configured');

  const response = await retryWithBackoff(
    () =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    0
  );

  const text = response.text?.trim();
  if (!text) throw new Error('Gemini returned an empty response');
  return text;
}

async function* streamGeminiChat({
  prompt,
  systemInstruction,
}: ChatCompletionOptions, model: string): AsyncGenerator<string> {
  if (!geminiKey()) throw new Error('GEMINI_API_KEY is not configured');

  const stream = await retryWithBackoff(
    () =>
      ai.models.generateContentStream({
        model,
        contents: prompt,
        config: { systemInstruction },
      }),
    0
  );

  for await (const chunk of stream) {
    const text = chunk.text || '';
    if (text) yield text;
  }
}

/** Non-streaming chat: each Gemini model in turn, then NVIDIA if a key is set. */
export async function generateChatCompletion(
  options: ChatCompletionOptions
): Promise<{ text: string; provider: LlmProviderId }> {
  let firstError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return { text: await generateGeminiChat(options, model), provider: 'gemini' };
    } catch (err) {
      console.warn(`${model} failed:`, err instanceof Error ? err.message.slice(0, 200) : err);
      firstError ??= err;
    }
  }
  if (!nvidiaKey()) throw firstError;
  try {
    return { text: await generateNvidiaChat(options), provider: 'nvidia' };
  } catch (err) {
    console.warn('NVIDIA fallback failed:', err instanceof Error ? err.message.slice(0, 200) : err);
    throw firstError; // the primary failure is the one worth reporting
  }
}

/** Streaming chat with the same order of models. */
export async function* streamChatCompletion(
  options: ChatCompletionOptions
): AsyncGenerator<{ text: string; provider: LlmProviderId }> {
  const attempts: { provider: LlmProviderId; stream: () => AsyncGenerator<string> }[] = [
    ...GEMINI_MODELS.map((model) => ({
      provider: 'gemini' as const,
      stream: () => streamGeminiChat(options, model),
    })),
    ...(nvidiaKey() ? [{ provider: 'nvidia' as const, stream: () => streamNvidiaChat(options) }] : []),
  ];

  let firstError: unknown;
  for (const { provider, stream } of attempts) {
    let started = false;
    try {
      for await (const text of stream()) {
        started = true;
        yield { text, provider };
      }
      if (started) return;
    } catch (err) {
      // Switching models mid-answer would append a second answer to the first.
      if (started) throw err;
      console.warn(`${provider} stream failed:`, err instanceof Error ? err.message.slice(0, 200) : err);
      firstError ??= err;
    }
  }
  throw firstError ?? new Error('The model returned an empty answer');
}

export function isNvidiaFallbackAvailable(): boolean {
  return Boolean(nvidiaKey());
}

function extractJsonStringArray(text: string): string[] {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const tryParse = (raw: string): string[] | null => {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
      }
    } catch {
      // fall through
    }
    return null;
  };

  const direct = tryParse(cleaned);
  if (direct && direct.length > 0) return direct;

  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    const extracted = tryParse(arrayMatch[0]);
    if (extracted && extracted.length > 0) return extracted;
  }

  return [];
}

/** Expands a user query into search variations (Gemini first, NVIDIA fallback) */
export async function expandQuery(query: string): Promise<string[]> {
  if (process.env.ENABLE_QUERY_EXPANSION !== 'true') {
    return [query];
  }
  if (!geminiKey() && !nvidiaKey()) {
    return [query];
  }

  try {
    const prompt = `You are an AI Search Optimizer. Your job is to take a user query and generate 3 unique search query variations that capture the synonyms, alternative technical terms, or key concepts related to the user's intent.
Original Query: "${query}"

Return ONLY a JSON array of exactly 3 strings. No markdown, no explanation, no extra keys.
Example: ["variation 1", "variation 2", "variation 3"]`;

    const { text } = await generateChatCompletion({ prompt, jsonMode: true });
    const variations = extractJsonStringArray(text);
    if (variations.length > 0) {
      return [query, ...variations.slice(0, 3)];
    }
  } catch {
    // fall back to original query only
  }

  return [query];
}
