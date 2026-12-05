import type { ProviderId } from '../config.js';
import type { ChatRequest, ChatResult, LlmProvider } from './types.js';

export interface RouterOptions {
  providers: LlmProvider[];
  primary: ProviderId;
  allowFailover: boolean;
}

export class NoProviderError extends Error {
  constructor() {
    super('No AI provider is configured');
  }
}

export class AllProvidersFailedError extends Error {
  constructor(public attempts: { provider: string; error?: string }[]) {
    super(`All AI providers failed: ${attempts.map((a) => `${a.provider}: ${a.error}`).join(' | ')}`);
  }
}

/**
 * Picks the provider order for a request and fails over when one errors.
 * Debate state lives on the client in a provider-neutral shape ({role, content}),
 * so switching providers mid-debate never loses history.
 */
export class LlmRouter {
  constructor(private opts: RouterOptions) {}

  configuredProviders(): ProviderId[] {
    return this.opts.providers.filter((p) => p.configured()).map((p) => p.id);
  }

  hasAnyProvider(): boolean {
    return this.configuredProviders().length > 0;
  }

  /** The provider the caller wants to answer first. */
  preferred(preference: ChatRequest['preference'] = 'auto'): ProviderId {
    return preference === 'auto' || !preference ? this.opts.primary : preference;
  }

  /** Providers to try, in order: the preferred one first, then the rest (if failover is on). */
  order(preference: ChatRequest['preference'] = 'auto'): LlmProvider[] {
    const first = this.preferred(preference);
    const configured = this.opts.providers.filter((p) => p.configured());
    const sorted = [...configured].sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : 0));
    return this.opts.allowFailover ? sorted : sorted.slice(0, 1);
  }

  async complete(req: ChatRequest): Promise<ChatResult> {
    const order = this.order(req.preference);
    if (order.length === 0) throw new NoProviderError();
    const preferred = this.preferred(req.preference);
    const attempts: ChatResult['attempts'] = [];
    for (const provider of order) {
      const model =
        req.model && (!req.modelProvider || req.modelProvider === provider.id)
          ? req.model
          : provider.defaultModel(req.purpose);
      try {
        const text = await provider.complete(req, model);
        attempts.push({ provider: provider.id });
        return { text, provider: provider.id, model, failover: provider.id !== preferred, attempts };
      } catch (err) {
        const message = (err as Error).message ?? String(err);
        console.warn(`[llm] ${provider.id} (${model}) failed: ${message}`);
        attempts.push({ provider: provider.id, error: message.slice(0, 300) });
      }
    }
    throw new AllProvidersFailedError(attempts);
  }
}
