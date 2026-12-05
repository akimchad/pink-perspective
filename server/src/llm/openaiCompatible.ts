import OpenAI from 'openai';
import { config, type ProviderId } from '../config.js';
import type { ChatRequest, LlmProvider, Purpose } from './types.js';

interface Options {
  id: ProviderId;
  apiKey: string;
  baseURL: string;
  models: Record<Purpose, string>;
  /** OpenAI reasoning models want max_completion_tokens; generic routers accept max_tokens. */
  tokenParam: 'max_completion_tokens' | 'max_tokens';
  reasoningEffort?: string;
  timeoutMs?: number;
}

/**
 * One implementation for both OpenAI and TrustedRouter: TrustedRouter exposes an
 * OpenAI-compatible /v1/chat/completions, so only baseURL, key and model ids differ.
 *
 * Optional parameters (json_schema, reasoning_effort, token limit) are not supported
 * by every model. On a 400 that names one of them we drop it and retry, so a model
 * switch never breaks the debate.
 */
export function createOpenAICompatibleProvider(opts: Options): LlmProvider {
  let client: OpenAI | null = null;
  const getClient = () =>
    (client ??= new OpenAI({
      apiKey: opts.apiKey,
      baseURL: opts.baseURL,
      timeout: opts.timeoutMs ?? 45_000,
      maxRetries: 1,
    }));

  return {
    id: opts.id,
    configured: () => Boolean(opts.apiKey),
    defaultModel: (purpose) => opts.models[purpose],
    async complete(req: ChatRequest, model: string) {
      const messages = [
        { role: 'system' as const, content: req.system },
        ...req.messages.map((m) => ({ role: m.role, content: m.content })),
      ];

      // Ordered list of optional features; we peel these off on "unsupported parameter" errors.
      const optional = {
        responseFormat: req.json ? ('json_schema' as 'json_schema' | 'json_object' | null) : null,
        reasoning: opts.reasoningEffort || null,
        tokens: req.maxTokens ?? null,
      };

      for (let attempt = 0; attempt < 5; attempt++) {
        const body: Record<string, unknown> = { model, messages };
        if (optional.responseFormat === 'json_schema' && req.json) {
          body.response_format = {
            type: 'json_schema',
            json_schema: { name: req.json.name, schema: req.json.schema, strict: true },
          };
        } else if (optional.responseFormat === 'json_object') {
          body.response_format = { type: 'json_object' };
        }
        if (optional.reasoning) body.reasoning_effort = optional.reasoning;
        if (optional.tokens) body[opts.tokenParam] = optional.tokens;

        try {
          const res = (await getClient().chat.completions.create(body as never)) as OpenAI.Chat.ChatCompletion;
          const choice = res.choices?.[0];
          const text = choice?.message?.content ?? '';
          if (!text.trim()) {
            const refusal = (choice?.message as { refusal?: string } | undefined)?.refusal;
            throw new Error(refusal ? `Model refused: ${refusal}` : 'Empty completion');
          }
          return text;
        } catch (err) {
          const status = (err as { status?: number }).status;
          const msg = String((err as Error).message ?? '').toLowerCase();
          if (status !== 400) throw err;
          if (optional.reasoning && msg.includes('reasoning')) {
            optional.reasoning = null;
          } else if (optional.responseFormat === 'json_schema' && (msg.includes('response_format') || msg.includes('json_schema') || msg.includes('schema'))) {
            optional.responseFormat = 'json_object';
          } else if (optional.responseFormat === 'json_object' && (msg.includes('response_format') || msg.includes('json'))) {
            optional.responseFormat = null;
          } else if (optional.tokens && (msg.includes('max_tokens') || msg.includes('max_completion_tokens'))) {
            optional.tokens = null;
          } else {
            throw err;
          }
        }
      }
      throw new Error(`${opts.id}: exhausted parameter fallbacks`);
    },
  };
}

export function createDefaultProviders(): LlmProvider[] {
  return [
    createOpenAICompatibleProvider({
      id: 'openai',
      apiKey: config.openai.apiKey,
      baseURL: config.openai.baseURL,
      models: {
        debate: config.openai.modelDebate,
        topics: config.openai.modelFast,
        score: config.openai.modelScore,
      },
      tokenParam: 'max_completion_tokens',
      reasoningEffort: config.openai.reasoningEffort,
    }),
    createOpenAICompatibleProvider({
      id: 'trustedrouter',
      apiKey: config.trustedrouter.apiKey,
      baseURL: config.trustedrouter.baseURL,
      models: {
        debate: config.trustedrouter.model,
        topics: config.trustedrouter.model,
        score: config.trustedrouter.model,
      },
      tokenParam: 'max_tokens',
    }),
  ];
}
