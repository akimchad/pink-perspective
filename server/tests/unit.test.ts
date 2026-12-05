import { describe, expect, it } from 'vitest';
import { buildEvidenceQuery } from '../src/evidence/contextdev.js';
import { sanitizeCitations } from '../src/evidence/citations.js';
import { parseModelJson } from '../src/llm/json.js';
import { AllProvidersFailedError, LlmRouter, NoProviderError } from '../src/llm/router.js';
import { ScoreResultSchema } from '../src/schemas.js';
import { fakeProvider, SOURCES } from './helpers.js';

describe('sanitizeCitations', () => {
  it('keeps valid citations and returns only the cited sources', () => {
    const r = sanitizeCitations('Productivity rose [1]. Costs too [2].', SOURCES);
    expect(r.text).toBe('Productivity rose [1]. Costs too [2].');
    expect(r.cited.map((s) => s.n)).toEqual([1, 2]);
  });

  it('removes citations that point at sources that do not exist (no fabricated citations)', () => {
    const r = sanitizeCitations('A claim [7]. Another [1, 9].', SOURCES);
    expect(r.text).toBe('A claim. Another [1].');
    expect(r.cited.map((s) => s.n)).toEqual([1]);
  });

  it('strips every bracket number when there are no sources', () => {
    const r = sanitizeCitations('Studies show 40% [1][2] gains.', []);
    expect(r.text).toBe('Studies show 40% gains.');
    expect(r.cited).toEqual([]);
  });
});

describe('parseModelJson', () => {
  it('parses plain, fenced and prose-wrapped JSON', () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseModelJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(parseModelJson('Here you go: {"a":3} hope that helps')).toEqual({ a: 3 });
    expect(() => parseModelJson('no json here')).toThrow();
  });
});

describe('ScoreResultSchema', () => {
  it('clamps out-of-range numbers and trims lists', () => {
    const s = ScoreResultSchema.parse({
      overall: 140,
      verdict: 'victory',
      categories: { logic: 11, evidence: -2, rhetoric: 7.6, rebuttal: '8', clarity: 5 },
      summary: 's',
      strengths: ['a', 'b', 'c', 'd'],
      improvements: ['x'],
      bestMoment: { quote: 'q', why: 'w' },
      nextDrill: 'd',
    });
    expect(s.overall).toBe(100);
    expect(s.verdict).toBe('draw');
    expect(s.categories).toEqual({ logic: 10, evidence: 0, rhetoric: 8, rebuttal: 8, clarity: 5 });
    expect(s.strengths).toHaveLength(3);
  });
});

describe('LlmRouter', () => {
  const req = { system: 's', messages: [{ role: 'user' as const, content: 'hi' }], purpose: 'debate' as const };

  it('uses the primary provider for "auto"', async () => {
    const oa = fakeProvider('openai', () => 'from openai');
    const tr = fakeProvider('trustedrouter', () => 'from tr');
    const r = await new LlmRouter({ providers: [tr, oa], primary: 'openai', allowFailover: true }).complete(req);
    expect(r).toMatchObject({ text: 'from openai', provider: 'openai', failover: false });
    expect(tr.calls).toHaveLength(0);
  });

  it('fails over to TrustedRouter when OpenAI errors, and flags it', async () => {
    const oa = fakeProvider('openai', () => {
      throw Object.assign(new Error('quota exceeded'), { status: 429 });
    });
    const tr = fakeProvider('trustedrouter', () => 'from tr');
    const r = await new LlmRouter({ providers: [oa, tr], primary: 'openai', allowFailover: true }).complete(req);
    expect(r).toMatchObject({ text: 'from tr', provider: 'trustedrouter', failover: true });
    expect(r.attempts[0]!.error).toContain('quota');
  });

  it('honours an explicit provider choice and applies the model override only to it', async () => {
    const oa = fakeProvider('openai', () => 'oa');
    const tr = fakeProvider('trustedrouter', () => 'tr');
    const router = new LlmRouter({ providers: [oa, tr], primary: 'openai', allowFailover: true });
    const r = await router.complete({ ...req, preference: 'trustedrouter', model: 'google/gemini-3.5-flash', modelProvider: 'trustedrouter' });
    expect(r).toMatchObject({ provider: 'trustedrouter', model: 'google/gemini-3.5-flash' });
  });

  it('does not fail over when failover is disabled', async () => {
    const oa = fakeProvider('openai', () => {
      throw new Error('down');
    });
    const tr = fakeProvider('trustedrouter', () => 'tr');
    await expect(new LlmRouter({ providers: [oa, tr], primary: 'openai', allowFailover: false }).complete(req)).rejects.toBeInstanceOf(
      AllProvidersFailedError,
    );
    expect(tr.calls).toHaveLength(0);
  });

  it('skips unconfigured providers and errors when none are configured', async () => {
    const oa = fakeProvider('openai', () => 'x', false);
    const tr = fakeProvider('trustedrouter', () => 'tr');
    const router = new LlmRouter({ providers: [oa, tr], primary: 'openai', allowFailover: true });
    expect((await router.complete(req)).provider).toBe('trustedrouter');
    await expect(new LlmRouter({ providers: [oa], primary: 'openai', allowFailover: true }).complete(req)).rejects.toBeInstanceOf(NoProviderError);
  });
});

describe('buildEvidenceQuery', () => {
  it('uses the topic for the opening and folds in the user argument later', () => {
    expect(buildEvidenceQuery('Cars downtown')).toContain('Cars downtown');
    const q = buildEvidenceQuery('Cars downtown', 'Pedestrian deaths fell sharply in Oslo after the ban!');
    expect(q).toContain('Pedestrian');
    expect(q).not.toContain('!');
  });
});
