import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { z } from 'zod';
import { config } from './config.js';
import { demoReply, demoScore, DEMO_TOPICS } from './demo.js';
import { buildEvidenceQuery, type EvidenceClient, type EvidenceSource } from './evidence/contextdev.js';
import { sanitizeCitations } from './evidence/citations.js';
import { parseModelJson } from './llm/json.js';
import { AllProvidersFailedError, LlmRouter } from './llm/router.js';
import type { ChatMessage, ProviderPreference } from './llm/types.js';
import { PERSONAS } from './personas.js';
import {
  debateSystemPrompt,
  SCORE_SCHEMA,
  scoreSystemPrompt,
  TOPICS_SCHEMA,
  topicsSystemPrompt,
} from './prompts.js';
import {
  ScoreRequestSchema,
  ScoreResultSchema,
  SpeakRequestSchema,
  TranscribeJsonSchema,
  TopicsRequestSchema,
  TopicsResultSchema,
  TurnRequestSchema,
} from './schemas.js';
import type { VoiceClient } from './voice/openaiVoice.js';

export interface AppDeps {
  llm: LlmRouter;
  evidence: EvidenceClient;
  voice: VoiceClient;
  fetchImpl?: typeof fetch;
}

/** Curated TrustedRouter models for the in-app picker (validated against the live /v1/models list). */
export const CURATED_TR_MODELS = [
  { id: 'trustedrouter/auto', label: 'Auto (failover)' },
  { id: 'trustedrouter/fast', label: 'Fastest' },
  { id: 'trustedrouter/cheap', label: 'Cheapest' },
  { id: 'anthropic/claude-sonnet-4.6', label: 'Claude Sonnet 4.6' },
  { id: 'openai/gpt-5.2', label: 'GPT-5.2' },
  { id: 'google/gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
  { id: 'deepseek/deepseek-v4-flash', label: 'DeepSeek V4 Flash' },
  { id: 'x-ai/grok-4.5', label: 'Grok 4.5' },
];

class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function toChatMessages(messages: { role: 'user' | 'opponent'; content: string }[]): ChatMessage[] {
  // The AI is always the "assistant"; the user is "user". Provider-neutral, so any provider can continue.
  return messages.map((m) => ({ role: m.role === 'opponent' ? 'assistant' : 'user', content: m.content }));
}

async function readJson<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new HttpError(400, 'bad_json', 'Request body must be JSON');
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpError(400, 'invalid_request', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  }
  return parsed.data;
}

function modelJson(text: string): unknown {
  try {
    return parseModelJson(text);
  } catch {
    return null;
  }
}

function modelFor(_provider: ProviderPreference, model?: string) {
  // A model chosen in the app applies to TrustedRouter only; OpenAI uses server defaults.
  return model ? { model, modelProvider: 'trustedrouter' as const } : {};
}

export function createApp(deps: AppDeps) {
  const app = new Hono();
  const fetchImpl = deps.fetchImpl ?? fetch;

  // Native apps ignore CORS; this only matters for browser-based QA tools. No cookies are used.
  app.use('*', cors({ origin: '*', allowHeaders: ['Content-Type', 'x-app-key'], allowMethods: ['GET', 'POST', 'OPTIONS'] }));

  // --- simple per-IP rate limit to protect API credits ---
  const hits = new Map<string, { windowStart: number; count: number }>();
  app.use('/api/*', async (c, next) => {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip') || 'local';
    const now = Date.now();
    const h = hits.get(ip);
    if (!h || now - h.windowStart > 60_000) hits.set(ip, { windowStart: now, count: 1 });
    else if (++h.count > config.rateLimitPerMinute) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many requests, slow down a little.' } }, 429);
    }
    if (config.appClientKey && c.req.header('x-app-key') !== config.appClientKey && !c.req.path.startsWith('/api/voice/audio/')) {
      return c.json({ error: { code: 'unauthorized', message: 'Missing app key' } }, 401);
    }
    await next();
  });

  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: { code: err.code, message: err.message } }, err.status as 400);
    if (err instanceof AllProvidersFailedError) {
      // Full provider errors go to the server log only; clients get provider + status code, never
      // the upstream message (it can echo a masked key or account details).
      console.error('[llm] all providers failed:', err.message);
      const attempts = err.attempts.map((a) => ({ provider: a.provider, status: Number(/^\s*(\d{3})/.exec(a.error ?? '')?.[1]) || undefined }));
      return c.json({ error: { code: 'ai_unavailable', message: 'The AI providers are unreachable right now. Please try again.', attempts } }, 502);
    }
    // Upstream API errors (e.g. OpenAI voice endpoints) carry a numeric status.
    const upstream = (err as { status?: unknown }).status;
    if (typeof upstream === 'number') {
      console.error('[upstream]', upstream, err.message);
      return c.json({ error: { code: 'upstream_unavailable', message: 'An AI service is unavailable right now. Please try again.', status: upstream } }, 502);
    }
    console.error('[server] unhandled', err);
    return c.json({ error: { code: 'internal', message: 'Something went wrong on the server.' } }, 500);
  });

  app.get('/', (c) => c.json({ name: 'Pink Perspective API', ok: true }));

  app.get('/health', (c) =>
    c.json({
      ok: true,
      version: '1.0.0',
      demoMode: !deps.llm.hasAnyProvider(),
      primary: config.primaryProvider,
      providers: {
        openai: { configured: deps.llm.configuredProviders().includes('openai') },
        trustedrouter: { configured: deps.llm.configuredProviders().includes('trustedrouter') },
      },
      evidence: { provider: 'context.dev', enabled: deps.evidence.enabled(), keyed: deps.evidence.keyed() },
      voice: { available: deps.voice.available() },
    }),
  );

  // --- TrustedRouter model picker (public model list, cached 1h) ---
  let modelsCache: { at: number; ids: Set<string> } | null = null;
  app.get('/api/models', async (c) => {
    if (!modelsCache || Date.now() - modelsCache.at > 3_600_000) {
      try {
        const res = await fetchImpl(`${config.trustedrouter.baseURL}/models`, { signal: AbortSignal.timeout(8000) });
        const data = (await res.json()) as { data?: { id: string }[] };
        modelsCache = { at: Date.now(), ids: new Set((data.data ?? []).map((m) => m.id)) };
      } catch {
        modelsCache = null;
      }
    }
    const models = CURATED_TR_MODELS.map((m) => ({ ...m, available: modelsCache ? modelsCache.ids.has(m.id) : null })).filter(
      (m) => m.available !== false,
    );
    return c.json({ trustedrouter: models, verified: Boolean(modelsCache) });
  });

  // --- Topic generation ---
  const topicCache = new Map<string, { at: number; topics: unknown }>();
  app.post('/api/topics', async (c) => {
    const body = await readJson(c, TopicsRequestSchema);
    if (!deps.llm.hasAnyProvider()) {
      return c.json({ topics: DEMO_TOPICS, meta: { provider: 'demo', model: 'demo', failover: false } });
    }
    const key = `${body.category ?? 'mix'}:${body.provider}:${body.model ?? ''}`;
    const hit = topicCache.get(key);
    if (!body.refresh && hit && Date.now() - hit.at < 10 * 60_000) return c.json(hit.topics);

    const result = await deps.llm.complete({
      purpose: 'topics',
      system: topicsSystemPrompt(body.category, body.exclude),
      messages: [{ role: 'user', content: 'Generate the motions now.' }],
      json: { name: 'topics', schema: TOPICS_SCHEMA as unknown as Record<string, unknown> },
      maxTokens: 1400,
      preference: body.provider,
      ...modelFor(body.provider, body.model),
    });
    const parsed = TopicsResultSchema.safeParse(modelJson(result.text));
    if (!parsed.success) throw new HttpError(502, 'bad_ai_output', 'The AI returned topics in an unexpected format. Try again.');
    const payload = {
      topics: parsed.data.topics.slice(0, 8),
      meta: { provider: result.provider, model: result.model, failover: result.failover },
    };
    topicCache.set(key, { at: Date.now(), topics: payload });
    return c.json(payload);
  });

  // --- One opponent turn ---
  app.post('/api/debate/turn', async (c) => {
    const body = await readJson(c, TurnRequestSchema);
    const persona = PERSONAS[body.opponentId];
    const userMessages = body.messages.filter((m) => m.role === 'user');
    const userTurns = userMessages.length;
    const lastUser = userMessages.at(-1)?.content;

    // Evidence Mode: research first, but never let a research failure block the debate.
    let sources: EvidenceSource[] = [];
    let evidence: { status: 'off' | 'used' | 'none' | 'unavailable'; query?: string; retrieved?: number; error?: string } = {
      status: 'off',
    };
    if (body.evidenceMode && deps.evidence.enabled()) {
      const query = buildEvidenceQuery(body.topic, lastUser);
      try {
        sources = await deps.evidence.search(query);
        evidence = { status: sources.length ? 'used' : 'none', query, retrieved: sources.length };
      } catch (err) {
        console.warn('[evidence] search failed:', (err as Error).message);
        evidence = { status: 'unavailable', query, error: 'Research is temporarily unavailable; continuing without sources.' };
      }
    } else if (body.evidenceMode) {
      evidence = { status: 'unavailable', error: 'Evidence Mode is not configured on the server.' };
    }

    if (!deps.llm.hasAnyProvider()) {
      const reply = demoReply(body.opponentId, body.topic, body.userSide, userTurns, body.totalRounds, lastUser);
      return c.json({
        reply,
        sources: [],
        evidence: sources.length ? { ...evidence, status: 'none' as const } : evidence,
        isClosing: userTurns >= body.totalRounds,
        meta: { provider: 'demo', model: 'demo', failover: false },
      });
    }

    const system = debateSystemPrompt({ persona, topic: body.topic, userSide: body.userSide, userTurns, totalRounds: body.totalRounds, sources });
    const history = toChatMessages(body.messages);
    // Chat APIs expect the conversation to end on a user turn; the opening has no user message yet.
    if (history.length === 0 || history.at(-1)!.role === 'assistant') {
      history.push({ role: 'user', content: history.length === 0 ? 'Please begin the debate with your opening statement.' : 'Please continue.' });
    }
    const result = await deps.llm.complete({
      purpose: 'debate',
      system,
      messages: history,
      maxTokens: 900,
      preference: body.provider,
      ...modelFor(body.provider, body.model),
    });

    const { text, cited } = sanitizeCitations(result.text, sources);
    return c.json({
      reply: text,
      sources: cited,
      evidence,
      isClosing: userTurns >= body.totalRounds,
      meta: { provider: result.provider, model: result.model, failover: result.failover },
    });
  });

  // --- Evaluation & feedback ---
  app.post('/api/debate/score', async (c) => {
    const body = await readJson(c, ScoreRequestSchema);
    const userMessages = body.messages.filter((m) => m.role === 'user').map((m) => m.content);
    if (userMessages.length === 0) throw new HttpError(400, 'no_user_turns', 'Make at least one argument before scoring.');

    if (!deps.llm.hasAnyProvider()) {
      return c.json({ score: demoScore(userMessages), meta: { provider: 'demo', model: 'demo', failover: false } });
    }
    const persona = PERSONAS[body.opponentId];
    const transcript = body.messages
      .map((m) => `${m.role === 'user' ? 'USER' : persona.name.toUpperCase()}: ${m.content}`)
      .join('\n\n');
    const result = await deps.llm.complete({
      purpose: 'score',
      system: scoreSystemPrompt(body.topic, body.userSide, persona.name),
      messages: [{ role: 'user', content: `TRANSCRIPT:\n\n${transcript}` }],
      json: { name: 'debate_score', schema: SCORE_SCHEMA as unknown as Record<string, unknown> },
      maxTokens: 2000,
      preference: body.provider,
      ...modelFor(body.provider, body.model),
    });
    const parsed = ScoreResultSchema.safeParse(modelJson(result.text));
    if (!parsed.success) throw new HttpError(502, 'bad_ai_output', 'The judge returned an unexpected format. Try again.');
    return c.json({ score: parsed.data, meta: { provider: result.provider, model: result.model, failover: result.failover } });
  });

  // --- Voice ---
  app.post('/api/voice/transcribe', bodyLimit({ maxSize: 15 * 1024 * 1024 }), async (c) => {
    if (!deps.voice.available()) throw new HttpError(503, 'voice_unavailable', 'Voice needs OPENAI_API_KEY on the server.');
    let file: unknown;
    if ((c.req.header('content-type') ?? '').includes('application/json')) {
      // Mobile clients send { audio: <base64>, filename, mimeType }.
      const body = await readJson(c, TranscribeJsonSchema);
      const bytes = Buffer.from(body.audio, 'base64');
      file = new File([bytes], body.filename, { type: body.mimeType });
    } else {
      file = (await c.req.parseBody())['file'];
    }
    if (!(file instanceof File) || file.size === 0) throw new HttpError(400, 'no_audio', 'Send the recording as JSON { audio: base64 } or multipart field "file".');
    const text = await deps.voice.transcribe(file);
    return c.json({ text });
  });

  app.post('/api/voice/speak', async (c) => {
    if (!deps.voice.available()) throw new HttpError(503, 'voice_unavailable', 'Voice needs OPENAI_API_KEY on the server.');
    const body = await readJson(c, SpeakRequestSchema);
    const id = await deps.voice.speak(body.text, body.opponentId);
    return c.json({ audioPath: `/api/voice/audio/${id}` });
  });

  app.get('/api/voice/audio/:id', (c) => {
    const bytes = deps.voice.getAudio(c.req.param('id'));
    if (!bytes) return c.json({ error: { code: 'not_found', message: 'Audio expired' } }, 404);
    return c.body(bytes as unknown as ArrayBuffer, 200, {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(bytes.byteLength),
      'Cache-Control': 'private, max-age=900',
    });
  });

  return app;
}
