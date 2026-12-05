import 'dotenv/config';

/**
 * All secrets live here, on the server. The mobile app never sees any of these values.
 * Every value is optional: missing keys switch the matching feature off (or into demo mode)
 * instead of crashing the server.
 */
function str(name: string, fallback = ''): string {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : fallback;
}

function bool(name: string, fallback: boolean): boolean {
  const v = process.env[name];
  if (v == null || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

export type ProviderId = 'openai' | 'trustedrouter';

export const config = {
  port: Number(str('PORT', '8787')),
  host: str('HOST', '0.0.0.0'),

  /** Optional light gate: if set, requests must send header `x-app-key` with this value. Not a secret (it ships in the app). */
  appClientKey: str('APP_CLIENT_KEY'),

  primaryProvider: (str('PRIMARY_PROVIDER', 'openai') as ProviderId),
  allowFailover: bool('ALLOW_PROVIDER_FAILOVER', true),

  openai: {
    apiKey: str('OPENAI_API_KEY'),
    baseURL: str('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
    modelDebate: str('OPENAI_MODEL_DEBATE', 'gpt-6.2-sol'),
    modelFast: str('OPENAI_MODEL_FAST', 'gpt-6-luna'),
    modelScore: str('OPENAI_MODEL_SCORE', 'gpt-6.2-sol'),
    reasoningEffort: str('OPENAI_REASONING_EFFORT', 'low'),
    transcribeModel: str('OPENAI_TRANSCRIBE_MODEL', 'gpt-transcribe'),
    transcribeFallbackModel: str('OPENAI_TRANSCRIBE_FALLBACK_MODEL', 'gpt-4o-mini-transcribe'),
    ttsModel: str('OPENAI_TTS_MODEL', 'gpt-4o-mini-tts'),
  },

  trustedrouter: {
    apiKey: str('TRUSTEDROUTER_API_KEY'),
    baseURL: str('TRUSTEDROUTER_BASE_URL', 'https://api.trustedrouter.com/v1'),
    /** `trustedrouter/auto` lets TrustedRouter pick a provider and fail over on its side. */
    model: str('TRUSTEDROUTER_MODEL', 'trustedrouter/auto'),
  },

  contextdev: {
    // CONTEXT_API_KEY is the documented name; CONTEXT_DEV_API_KEY still works for older setups.
    apiKey: str('CONTEXT_API_KEY') || str('CONTEXT_DEV_API_KEY'),
    baseURL: str('CONTEXT_DEV_BASE_URL', 'https://api.context.dev/v1'),
    /** Basic search works without a key per Context.dev docs; set false to require a key. */
    allowKeyless: bool('CONTEXT_DEV_ALLOW_KEYLESS', true),
    numResults: Number(str('CONTEXT_DEV_NUM_RESULTS', '5')),
  },

  rateLimitPerMinute: Number(str('RATE_LIMIT_PER_MINUTE', '60')),
};

export function providerConfigured(id: ProviderId): boolean {
  return Boolean(config[id].apiKey);
}
