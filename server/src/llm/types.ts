import type { ProviderId } from '../config.js';

export type ProviderPreference = 'auto' | ProviderId;
export type Purpose = 'debate' | 'topics' | 'score';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface JsonSpec {
  name: string;
  schema: Record<string, unknown>;
}

export interface ChatRequest {
  system: string;
  messages: ChatMessage[];
  purpose: Purpose;
  /** Requested max output tokens (providers may also count reasoning tokens). */
  maxTokens?: number;
  json?: JsonSpec;
  preference?: ProviderPreference;
  /** Optional model override; only applied to the provider it was chosen for. */
  model?: string;
  modelProvider?: ProviderId;
}

export interface ChatResult {
  text: string;
  provider: ProviderId | 'demo';
  model: string;
  /** True if the preferred provider failed and another one answered. */
  failover: boolean;
  attempts: { provider: string; error?: string }[];
}

/** A single upstream provider: OpenAI, TrustedRouter, or a test fake. */
export interface LlmProvider {
  id: ProviderId;
  configured(): boolean;
  defaultModel(purpose: Purpose): string;
  complete(req: ChatRequest, model: string): Promise<string>;
}
