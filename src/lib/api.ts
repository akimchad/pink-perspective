import { File } from 'expo-file-system';
import Constants from 'expo-constants';
import type { Health, Message, Meta, OpponentId, ProviderPreference, Score, Side, Source, Topic } from './types';

/**
 * Where the backend lives. The app NEVER holds provider API keys — it only talks to our backend.
 *
 * 1. EXPO_PUBLIC_API_URL (set in .env for dev, or in eas.json for installed builds) wins.
 * 2. In development, fall back to the Mac running Metro: Expo knows its LAN address
 *    (hostUri, e.g. 192.168.1.20:8081), so a phone on the same Wi-Fi reaches the backend on :8787.
 */
function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const host = hostUri.split(':')[0];
  if (host && !host.includes('exp.direct')) return `http://${host}:8787`;
  return 'http://localhost:8787';
}

export const API_BASE_URL = resolveBaseUrl();
const APP_KEY = process.env.EXPO_PUBLIC_APP_KEY?.trim();

export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status?: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 60_000);
  const headers: Record<string, string> = { Accept: 'application/json', ...(init.headers as Record<string, string>) };
  if (APP_KEY) headers['x-app-key'] = APP_KEY;
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, signal: controller.signal });
  } catch (err) {
    const aborted = (err as Error).name === 'AbortError';
    if (__DEV__) console.warn(`[api] ${init.method ?? 'GET'} ${path} failed:`, (err as Error).message);
    throw new ApiError(
      aborted ? 'The server took too long to respond.' : `Can't reach the Pink Perspective server at ${API_BASE_URL}.`,
      aborted ? 'timeout' : 'offline',
    );
  } finally {
    clearTimeout(timer);
  }
  const data = (await res.json().catch(() => null)) as any;
  if (!res.ok) {
    throw new ApiError(data?.error?.message ?? `Server error (${res.status})`, data?.error?.code ?? 'http_error', res.status);
  }
  return data as T;
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

interface ProviderOpts {
  provider: ProviderPreference;
  model?: string;
}

type WireMessage = Pick<Message, 'role' | 'content'>;
const wire = (messages: Message[]): WireMessage[] => messages.map(({ role, content }) => ({ role, content }));

export const api = {
  // Long timeout: a free-tier host sleeps when idle and takes up to ~1 min to wake.
  health: () => request<Health>('/health', { timeoutMs: 75_000 }),

  models: () => request<{ trustedrouter: { id: string; label: string; available: boolean | null }[]; verified: boolean }>('/api/models', { timeoutMs: 10_000 }),

  topics: (opts: ProviderOpts & { category?: string; exclude?: string[]; refresh?: boolean }) =>
    request<{ topics: Topic[]; meta: Meta }>('/api/topics', { ...json(opts), timeoutMs: 45_000 }),

  turn: (body: ProviderOpts & { topic: string; userSide: Side; opponentId: OpponentId; totalRounds: number; evidenceMode: boolean; messages: Message[] }) =>
    request<{
      reply: string;
      sources: Source[];
      evidence: { status: 'off' | 'used' | 'none' | 'unavailable'; error?: string; retrieved?: number };
      isClosing: boolean;
      meta: Meta;
    }>('/api/debate/turn', { ...json({ ...body, messages: wire(body.messages) }), timeoutMs: 75_000 }),

  score: (body: ProviderOpts & { topic: string; userSide: Side; opponentId: OpponentId; messages: Message[] }) =>
    request<{ score: Score; meta: Meta }>('/api/debate/score', { ...json({ ...body, messages: wire(body.messages) }), timeoutMs: 90_000 }),

  transcribe: async (uri: string) => {
    // Sent as base64 inside plain JSON: the same transport every other call uses, which is more
    // reliable on device than a multipart file upload. A 30 s m4a is only ~0.5 MB.
    const ext = uri.split('.').pop()?.toLowerCase() || 'm4a';
    const audio = await new File(uri.startsWith('file://') ? uri : `file://${uri}`).base64();
    return request<{ text: string }>('/api/voice/transcribe', {
      ...json({ audio, filename: `speech.${ext}`, mimeType: ext === 'wav' ? 'audio/wav' : 'audio/mp4' }),
      timeoutMs: 60_000,
    });
  },

  speak: async (text: string, opponentId: OpponentId) => {
    const r = await request<{ audioPath: string }>('/api/voice/speak', { ...json({ text, opponentId }), timeoutMs: 60_000 });
    return `${API_BASE_URL}${r.audioPath}`;
  },
};
