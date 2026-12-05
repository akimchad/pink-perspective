import { createApp } from '../src/app.js';
import type { EvidenceClient, EvidenceSource } from '../src/evidence/contextdev.js';
import { LlmRouter } from '../src/llm/router.js';
import type { ChatRequest, LlmProvider } from '../src/llm/types.js';
import type { VoiceClient } from '../src/voice/openaiVoice.js';

export function fakeProvider(
  id: 'openai' | 'trustedrouter',
  handler: (req: ChatRequest, model: string) => string | Promise<string>,
  configured = true,
): LlmProvider & { calls: { req: ChatRequest; model: string }[] } {
  const calls: { req: ChatRequest; model: string }[] = [];
  return {
    id,
    calls,
    configured: () => configured,
    defaultModel: (p) => `${id}-default-${p}`,
    async complete(req, model) {
      calls.push({ req, model });
      return handler(req, model);
    },
  };
}

export function fakeEvidence(results: EvidenceSource[] | Error, enabled = true): EvidenceClient & { queries: string[] } {
  const queries: string[] = [];
  return {
    queries,
    enabled: () => enabled,
    keyed: () => false,
    async search(q) {
      queries.push(q);
      if (results instanceof Error) throw results;
      return results;
    },
  };
}

export const noVoice: VoiceClient = {
  available: () => false,
  transcribe: async () => '',
  speak: async () => '',
  getAudio: () => undefined,
};

export function makeApp(providers: LlmProvider[], evidence: EvidenceClient = fakeEvidence([]), primary: 'openai' | 'trustedrouter' = 'openai') {
  const llm = new LlmRouter({ providers, primary, allowFailover: true });
  return createApp({ llm, evidence, voice: noVoice });
}

export async function post(app: ReturnType<typeof createApp>, path: string, body: unknown) {
  const res = await app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, json: (await res.json()) as any };
}

export const SOURCES: EvidenceSource[] = [
  { n: 1, title: 'Study A', url: 'https://example.org/a', domain: 'example.org', snippet: 'A found 12% gains.' },
  { n: 2, title: 'Report B', url: 'https://example.com/b', domain: 'example.com', snippet: 'B found costs rose.' },
];

export const baseTurn = {
  topic: 'Remote work is better than the office',
  userSide: 'pro',
  opponentId: 'professor',
  totalRounds: 3,
  evidenceMode: false,
  provider: 'auto',
  messages: [] as { role: 'user' | 'opponent'; content: string }[],
};
