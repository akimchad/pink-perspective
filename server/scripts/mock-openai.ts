/**
 * Dev tool: a tiny OpenAI-compatible mock (POST /v1/chat/completions) so the REAL provider
 * code path (OpenAI SDK, json_schema, parsing, citations) can be exercised end to end without
 * spending credits. Not used in production.
 *
 *   npx tsx scripts/mock-openai.ts   # listens on :8790
 *   OPENAI_API_KEY=mock OPENAI_BASE_URL=http://localhost:8790/v1 npm start
 */
import { serve } from '@hono/node-server';
import { Hono } from 'hono';

const app = new Hono();
const log: string[] = [];

app.post('/v1/chat/completions', async (c) => {
  const body = (await c.req.json()) as {
    model: string;
    messages: { role: string; content: string }[];
    response_format?: { type: string; json_schema?: { name: string } };
    reasoning_effort?: string;
    max_completion_tokens?: number;
  };
  const system = body.messages[0]?.content ?? '';
  const schema = body.response_format?.json_schema?.name;
  log.push(`${body.model} schema=${schema ?? '-'} effort=${body.reasoning_effort ?? '-'} max=${body.max_completion_tokens ?? '-'}`);
  console.log('[mock-openai]', log.at(-1));

  let content: string;
  if (schema === 'topics') {
    content = JSON.stringify({
      topics: [
        { title: 'Cities should ban cars from downtown', blurb: 'Cleaner streets versus access.', category: 'Cities', heat: 2 },
        { title: 'Homework should be abolished', blurb: 'Practice versus burnout.', category: 'Education', heat: 3 },
      ],
    });
  } else if (schema === 'debate_score') {
    content = JSON.stringify({
      overall: 78,
      verdict: 'win',
      categories: { logic: 8, evidence: 7, rhetoric: 8, rebuttal: 7, clarity: 9 },
      summary: 'You built a clear case and answered pressure well. Tighten your evidence to make it airtight.',
      strengths: ['Clear structure', 'Strong framing', 'Direct rebuttals'],
      improvements: ['Cite a specific study', 'Quantify the impact', 'Pre-empt the cost objection'],
      bestMoment: { quote: 'the burden shifts to its defenders', why: 'A sharp reframing of who must prove what.' },
      nextDrill: 'Rebut one argument in exactly three sentences: claim, evidence, impact.',
    });
  } else if (system.includes('RESEARCH')) {
    content =
      'Bold claim, but the evidence is more mixed than you suggest. A systematic review found results depend heavily on how policies are designed [1]. ' +
      'And a second study warns that outcomes vary across sectors [2]. Fabricated cite [9] should vanish. So which design are you actually defending?';
  } else {
    content = 'Interesting. But you have not shown your mechanism holds outside ideal conditions. What evidence would change your mind?';
  }

  return c.json({
    id: 'chatcmpl-mock',
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: body.model,
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  });
});

app.get('/log', (c) => c.json(log));

serve({ fetch: app.fetch, port: 8790 }, () => console.log('mock OpenAI on http://localhost:8790/v1'));
