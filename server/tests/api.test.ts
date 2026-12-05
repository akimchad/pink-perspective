import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { LlmRouter } from '../src/llm/router.js';
import { baseTurn, fakeEvidence, fakeProvider, makeApp, post, SOURCES } from './helpers.js';

const conversation = [
  { role: 'opponent' as const, content: 'Opening from the professor.' },
  { role: 'user' as const, content: 'Remote work saves two hours of commuting every day.' },
];

describe('demo mode (no AI keys)', () => {
  const app = makeApp([fakeProvider('openai', () => 'x', false)]);

  it('reports demo mode in /health', async () => {
    const res = await app.request('/health');
    expect(((await res.json()) as any).demoMode).toBe(true);
  });

  it('returns labelled demo topics, turns and scores', async () => {
    expect((await post(app, '/api/topics', {})).json.meta.provider).toBe('demo');
    const turn = await post(app, '/api/debate/turn', baseTurn);
    expect(turn.status).toBe(200);
    expect(turn.json.meta.provider).toBe('demo');
    expect(turn.json.reply).toContain(baseTurn.topic);
    const score = await post(app, '/api/debate/score', { ...baseTurn, messages: conversation });
    expect(score.json.score.overall).toBeGreaterThan(0);
    expect(score.json.meta.provider).toBe('demo');
  });
});

describe('POST /api/debate/turn', () => {
  it('validates input', async () => {
    const app = makeApp([fakeProvider('openai', () => 'x')]);
    const r = await post(app, '/api/debate/turn', { ...baseTurn, opponentId: 'villain' });
    expect(r.status).toBe(400);
    expect(r.json.error.code).toBe('invalid_request');
  });

  it('sends a provider-neutral history that ends on a user turn for the opening', async () => {
    const oa = fakeProvider('openai', () => 'My opening.');
    const app = makeApp([oa]);
    const r = await post(app, '/api/debate/turn', baseTurn);
    expect(r.json.reply).toBe('My opening.');
    const sent = oa.calls[0]!.req;
    expect(sent.messages.at(-1)!.role).toBe('user');
    expect(sent.system).toContain('OPENING');
    expect(sent.system).toContain('AGAINST');
  });

  it('Evidence Mode: passes retrieved sources and drops citations to sources that do not exist', async () => {
    const oa = fakeProvider('openai', () => 'Commutes matter less than you think [2]. Also [5] says so.');
    const ev = fakeEvidence(SOURCES);
    const app = makeApp([oa], ev);
    const r = await post(app, '/api/debate/turn', { ...baseTurn, evidenceMode: true, messages: conversation });
    expect(r.status).toBe(200);
    expect(r.json.reply).toBe('Commutes matter less than you think [2]. Also says so.');
    expect(r.json.sources).toEqual([SOURCES[1]]);
    expect(r.json.evidence).toMatchObject({ status: 'used', retrieved: 2 });
    expect(ev.queries[0]).toContain('commuting');
    expect(oa.calls[0]!.req.system).toContain('[1] Study A');
  });

  it('Evidence Mode: keeps debating when research fails', async () => {
    const oa = fakeProvider('openai', () => 'Reasoned reply without numbers [1].');
    const app = makeApp([oa], fakeEvidence(new Error('Context.dev 503')));
    const r = await post(app, '/api/debate/turn', { ...baseTurn, evidenceMode: true, messages: conversation });
    expect(r.status).toBe(200);
    expect(r.json.evidence.status).toBe('unavailable');
    expect(r.json.sources).toEqual([]);
    expect(r.json.reply).toBe('Reasoned reply without numbers.');
    expect(oa.calls[0]!.req.system).toContain('No research sources');
  });

  it('switching providers mid-debate keeps the same history', async () => {
    const oa = fakeProvider('openai', () => 'openai reply');
    const tr = fakeProvider('trustedrouter', () => 'tr reply');
    const app = makeApp([oa, tr]);
    const a = await post(app, '/api/debate/turn', { ...baseTurn, messages: conversation });
    const b = await post(app, '/api/debate/turn', { ...baseTurn, messages: conversation, provider: 'trustedrouter', model: 'trustedrouter/fast' });
    expect(a.json.meta.provider).toBe('openai');
    expect(b.json.meta).toMatchObject({ provider: 'trustedrouter', model: 'trustedrouter/fast', failover: false });
    expect(tr.calls[0]!.req.messages).toEqual(oa.calls[0]!.req.messages);
  });

  it('fails over transparently and returns 502 only when every provider fails', async () => {
    const down = () => {
      throw Object.assign(new Error('503'), { status: 503 });
    };
    const ok = makeApp([fakeProvider('openai', down), fakeProvider('trustedrouter', () => 'backup')]);
    const r = await post(ok, '/api/debate/turn', { ...baseTurn, messages: conversation });
    expect(r.json.meta).toMatchObject({ provider: 'trustedrouter', failover: true });

    const bad = makeApp([fakeProvider('openai', down), fakeProvider('trustedrouter', down)]);
    const r2 = await post(bad, '/api/debate/turn', { ...baseTurn, messages: conversation });
    expect(r2.status).toBe(502);
    expect(r2.json.error.code).toBe('ai_unavailable');
  });

  it('never echoes upstream error text (e.g. a masked key) to the client', async () => {
    const leaky = () => {
      throw Object.assign(new Error('401 Incorrect API key provided: sk-proj-ab******yz'), { status: 401 });
    };
    const app = makeApp([fakeProvider('openai', leaky), fakeProvider('trustedrouter', leaky)]);
    const r = await post(app, '/api/debate/turn', { ...baseTurn, messages: conversation });
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.json)).not.toContain('sk-proj');
    expect(r.json.error.attempts).toEqual([
      { provider: 'openai', status: 401 },
      { provider: 'trustedrouter', status: 401 },
    ]);
  });

  it('marks the closing turn', async () => {
    const app = makeApp([fakeProvider('openai', (req) => (req.system.includes('CLOSING') ? 'closing' : 'round'))]);
    const msgs = [...conversation, { role: 'opponent' as const, content: 'r' }, { role: 'user' as const, content: 'u2' }];
    const r = await post(app, '/api/debate/turn', { ...baseTurn, totalRounds: 2, messages: msgs });
    expect(r.json).toMatchObject({ reply: 'closing', isClosing: true });
  });
});

describe('POST /api/debate/score', () => {
  it('parses fenced JSON from the judge and clamps it', async () => {
    const judge = JSON.stringify({
      overall: 120,
      verdict: 'win',
      categories: { logic: 8, evidence: 6, rhetoric: 7, rebuttal: 9, clarity: 8 },
      summary: 'Nice.',
      strengths: ['a', 'b', 'c'],
      improvements: ['x', 'y', 'z'],
      bestMoment: { quote: 'saves two hours', why: 'concrete' },
      nextDrill: 'drill',
    });
    const oa = fakeProvider('openai', () => '```json\n' + judge + '\n```');
    const app = makeApp([oa]);
    const r = await post(app, '/api/debate/score', { ...baseTurn, messages: conversation });
    expect(r.status).toBe(200);
    expect(r.json.score.overall).toBe(100);
    expect(oa.calls[0]!.req.json?.name).toBe('debate_score');
    expect(oa.calls[0]!.req.messages[0]!.content).toContain('USER: Remote work saves');
  });

  it('rejects scoring with no user arguments', async () => {
    const app = makeApp([fakeProvider('openai', () => '{}')]);
    const r = await post(app, '/api/debate/score', { ...baseTurn, messages: [conversation[0]] });
    expect(r.status).toBe(400);
  });

  it('returns 502 on unusable judge output', async () => {
    const app = makeApp([fakeProvider('openai', () => 'I think you did great!')]);
    const r = await post(app, '/api/debate/score', { ...baseTurn, messages: conversation });
    expect(r.status).toBe(502);
    expect(r.json.error.code).toBe('bad_ai_output');
  });
});

describe('POST /api/topics', () => {
  it('generates and caches topics', async () => {
    const oa = fakeProvider('openai', () => JSON.stringify({ topics: [{ title: 'Robots should pay taxes', blurb: 'b', category: 'Tech', heat: 5 }] }));
    const app = makeApp([oa]);
    const a = await post(app, '/api/topics', { category: 'Tech' });
    const b = await post(app, '/api/topics', { category: 'Tech' });
    expect(a.json.topics[0]).toMatchObject({ title: 'Robots should pay taxes', heat: 3 });
    expect(b.json).toEqual(a.json);
    expect(oa.calls).toHaveLength(1);
    await post(app, '/api/topics', { category: 'Tech', refresh: true });
    expect(oa.calls).toHaveLength(2);
  });
});

describe('voice routes', () => {
  it('report 503 when voice is not configured', async () => {
    const app = makeApp([fakeProvider('openai', () => 'x')]);
    const r = await post(app, '/api/voice/speak', { text: 'hi', opponentId: 'devil' });
    expect(r.status).toBe(503);
  });
});

describe('voice transcription upload formats', () => {
  const received: { name: string; type: string; size: number }[] = [];
  const voice = {
    available: () => true,
    transcribe: async (f: File) => {
      received.push({ name: f.name, type: f.type, size: f.size });
      return 'hello judges';
    },
    speak: async () => 'id',
    getAudio: () => undefined,
  };
  const app = createApp({ llm: new LlmRouter({ providers: [fakeProvider('openai', () => 'x')], primary: 'openai', allowFailover: true }), evidence: fakeEvidence([]), voice });

  it('accepts base64 JSON (what the iPhone app sends)', async () => {
    const audio = Buffer.from('fake m4a bytes for the test').toString('base64');
    const r = await post(app, '/api/voice/transcribe', { audio, filename: 'speech.m4a', mimeType: 'audio/mp4' });
    expect(r.status).toBe(200);
    expect(r.json.text).toBe('hello judges');
    expect(received.at(-1)).toMatchObject({ name: 'speech.m4a', type: 'audio/mp4', size: 27 });
  });

  it('still accepts multipart uploads', async () => {
    const form = new FormData();
    form.append('file', new File([new Uint8Array([1, 2, 3])], 'speech.mp3', { type: 'audio/mpeg' }));
    const res = await app.request('/api/voice/transcribe', { method: 'POST', body: form });
    expect(res.status).toBe(200);
    expect(received.at(-1)).toMatchObject({ name: 'speech.mp3', size: 3 });
  });

  it('rejects an empty or malformed body', async () => {
    const r = await post(app, '/api/voice/transcribe', { audio: '' });
    expect(r.status).toBe(400);
  });
});
