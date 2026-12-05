import { serve } from '@hono/node-server';
import { networkInterfaces } from 'node:os';
import { createApp } from './app.js';
import { config, providerConfigured } from './config.js';
import { createContextDevClient } from './evidence/contextdev.js';
import { createDefaultProviders } from './llm/openaiCompatible.js';
import { LlmRouter } from './llm/router.js';
import { createOpenAIVoiceClient } from './voice/openaiVoice.js';

const llm = new LlmRouter({
  providers: createDefaultProviders(),
  primary: config.primaryProvider,
  allowFailover: config.allowFailover,
});

const app = createApp({ llm, evidence: createContextDevClient(), voice: createOpenAIVoiceClient() });

serve({ fetch: app.fetch, port: config.port, hostname: config.host }, () => {
  const lan = Object.values(networkInterfaces())
    .flat()
    .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
  const yes = (b: boolean) => (b ? 'configured' : 'NOT configured');
  console.log(`\n  Pink Perspective API listening on http://localhost:${config.port}`);
  if (lan) console.log(`  On your Wi-Fi (for a phone):  http://${lan}:${config.port}`);
  console.log(`\n  OpenAI:         ${yes(providerConfigured('openai'))}${config.primaryProvider === 'openai' ? ' (primary)' : ''}`);
  console.log(`  TrustedRouter:  ${yes(providerConfigured('trustedrouter'))}${config.primaryProvider === 'trustedrouter' ? ' (primary)' : ''}`);
  console.log(`  Context.dev:    ${config.contextdev.apiKey ? 'configured (keyed)' : config.contextdev.allowKeyless ? 'keyless basic search' : 'off'}`);
  console.log(`  Voice:          ${providerConfigured('openai') ? 'on (OpenAI)' : 'off (needs OPENAI_API_KEY)'}`);
  if (!llm.hasAnyProvider()) console.log('\n  ⚠ No AI key set: running in DEMO MODE with canned replies.\n');
});
