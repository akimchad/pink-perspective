import { config } from '../config.js';

export interface EvidenceSource {
  n: number;
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

export interface EvidenceClient {
  enabled(): boolean;
  keyed(): boolean;
  search(query: string): Promise<EvidenceSource[]>;
}

interface ContextDevResult {
  url?: string;
  title?: string;
  description?: string;
  relevance?: 'high' | 'medium' | 'low';
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Context.dev web search (POST /v1/web/search). Results are only ever URLs that
 * Context.dev actually returned: we never synthesize a source.
 * Responses are cached in memory for 30 minutes to avoid repeat calls during a debate.
 */
export function createContextDevClient(fetchImpl: typeof fetch = fetch): EvidenceClient {
  const cache = new Map<string, { at: number; results: EvidenceSource[] }>();
  const TTL = 30 * 60_000;

  return {
    enabled: () => Boolean(config.contextdev.apiKey) || config.contextdev.allowKeyless,
    keyed: () => Boolean(config.contextdev.apiKey),
    async search(query: string) {
      const q = query.trim().slice(0, 480);
      const hit = cache.get(q);
      if (hit && Date.now() - hit.at < TTL) return hit.results;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (config.contextdev.apiKey) headers.Authorization = `Bearer ${config.contextdev.apiKey}`;

      const res = await fetchImpl(`${config.contextdev.baseURL}/web/search`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          query: q,
          numResults: config.contextdev.numResults,
          descriptionMaxCharacters: 320,
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Context.dev ${res.status}: ${body.slice(0, 200)}`);
      }
      const data = (await res.json()) as { results?: ContextDevResult[] };
      const seen = new Set<string>();
      const results: EvidenceSource[] = [];
      for (const r of data.results ?? []) {
        if (!r.url || !/^https?:\/\//.test(r.url) || seen.has(r.url)) continue;
        if (r.relevance === 'low') continue;
        seen.add(r.url);
        results.push({
          n: results.length + 1,
          title: (r.title || domainOf(r.url)).trim().slice(0, 160),
          url: r.url,
          domain: domainOf(r.url),
          snippet: (r.description || '').replace(/\s+/g, ' ').trim().slice(0, 320),
        });
      }
      cache.set(q, { at: Date.now(), results });
      return results;
    },
  };
}

/** Build a search query from the debate state. Cheap: no extra LLM call. */
export function buildEvidenceQuery(topic: string, lastUserMessage?: string): string {
  if (!lastUserMessage) return `${topic} evidence statistics research`;
  const words = lastUserMessage
    .replace(/[^\p{L}\p{N}\s%-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 14)
    .join(' ');
  return `${topic} ${words} data study`;
}
