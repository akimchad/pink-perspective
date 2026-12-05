/**
 * Live integration smoke test. Hits the REAL sponsor APIs with whatever keys are in server/.env.
 * Each check prints PASS / FAIL / SKIP so you know exactly which integrations are verified.
 *
 *   npm run smoke
 */
import OpenAI from 'openai';
import { config } from '../src/config.js';
import { createContextDevClient } from '../src/evidence/contextdev.js';
import { createDefaultProviders } from '../src/llm/openaiCompatible.js';
import { TOPICS_SCHEMA } from '../src/prompts.js';
import { parseModelJson } from '../src/llm/json.js';

type Status = 'PASS' | 'FAIL' | 'SKIP';
const results: { name: string; status: Status; detail: string }[] = [];

async function check(name: string, run: () => Promise<string | { skip: string }>) {
  const t = Date.now();
  try {
    const out = await run();
    if (typeof out === 'object') results.push({ name, status: 'SKIP', detail: out.skip });
    else results.push({ name, status: 'PASS', detail: `${out} (${Date.now() - t}ms)` });
  } catch (err) {
    results.push({ name, status: 'FAIL', detail: String((err as Error).message).slice(0, 220) });
  }
}

const [openaiP, trP] = createDefaultProviders();

await check('Context.dev web search', async () => {
  const r = await createContextDevClient().search('four day work week productivity study');
  if (!r.length) throw new Error('0 results');
  return `${r.length} sources, e.g. ${r[0]!.domain} [${config.contextdev.apiKey ? 'keyed' : 'keyless'}]`;
});

await check('TrustedRouter model list (public)', async () => {
  const res = await fetch(`${config.trustedrouter.baseURL}/models`);
  const d = (await res.json()) as { data: { id: string }[] };
  return `${d.data.length} models; auto=${d.data.some((m) => m.id === 'trustedrouter/auto')}`;
});

for (const p of [openaiP!, trP!]) {
  await check(`${p.id} chat completion`, async () => {
    if (!p.configured()) return { skip: `no ${p.id.toUpperCase()} key` };
    const text = await p.complete(
      { purpose: 'debate', system: 'Reply with exactly: pink', messages: [{ role: 'user', content: 'go' }], maxTokens: 200 },
      p.defaultModel('debate'),
    );
    return `${p.defaultModel('debate')} → "${text.trim().slice(0, 40)}"`;
  });
  await check(`${p.id} structured JSON`, async () => {
    if (!p.configured()) return { skip: `no ${p.id.toUpperCase()} key` };
    const text = await p.complete(
      {
        purpose: 'topics',
        system: 'Generate 2 debate motions as JSON {topics:[{title,blurb,category,heat}]}.',
        messages: [{ role: 'user', content: 'go' }],
        json: { name: 'topics', schema: TOPICS_SCHEMA as unknown as Record<string, unknown> },
        maxTokens: 800,
      },
      p.defaultModel('topics'),
    );
    const parsed = parseModelJson<{ topics: unknown[] }>(text);
    return `${parsed.topics.length} topics`;
  });
}

await check('OpenAI text-to-speech + transcription round trip', async () => {
  if (!config.openai.apiKey) return { skip: 'no OPENAI key' };
  const client = new OpenAI({ apiKey: config.openai.apiKey, baseURL: config.openai.baseURL });
  const speech = await client.audio.speech.create({ model: config.openai.ttsModel, voice: 'cedar', input: 'Pink perspective wins the debate.' } as never);
  const bytes = new Uint8Array(await speech.arrayBuffer());
  const file = new File([bytes], 'speech.mp3', { type: 'audio/mpeg' });
  let text = '';
  for (const model of [config.openai.transcribeModel, config.openai.transcribeFallbackModel]) {
    try {
      text = ((await client.audio.transcriptions.create({ file, model })) as { text: string }).text;
      break;
    } catch (e) {
      if (model === config.openai.transcribeFallbackModel) throw e;
    }
  }
  return `${bytes.length} bytes of audio → "${text.trim()}"`;
});

await check('Runware API key', async () => {
  const key = process.env.RUNWARE_API_KEY;
  if (!key) return { skip: 'no RUNWARE key (avatars use committed placeholders)' };
  return 'present: run `npm run avatars` in the project root to generate';
});

console.log('\nPink Perspective — live integration smoke test\n');
for (const r of results) {
  const icon = r.status === 'PASS' ? '✅' : r.status === 'FAIL' ? '❌' : '⏭️ ';
  console.log(`${icon} ${r.status.padEnd(4)}  ${r.name.padEnd(48)} ${r.detail}`);
}
console.log('');
process.exit(results.some((r) => r.status === 'FAIL') ? 1 : 0);
