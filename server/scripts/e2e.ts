/**
 * End-to-end check of the full debate flow against a running backend, using the same
 * endpoints the app calls. Spends a few cents of real API credit.
 *
 *   npm --prefix server run e2e                        # local server (http://localhost:8787)
 *   npm --prefix server run e2e -- https://your-api    # deployed server
 */
import { computeProgress } from '../../src/lib/progress.ts';
import type { Debate, Message, Score } from '../../src/lib/types.ts';

const BASE = (process.argv[2] || process.env.E2E_BASE_URL || 'http://localhost:8787').replace(/\/$/, '');
const APP_KEY = process.env.EXPO_PUBLIC_APP_KEY || process.env.APP_CLIENT_KEY || '';
let failures = 0;

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(APP_KEY ? { 'x-app-key': APP_KEY } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
  return JSON.parse(text) as T;
}

async function step<T>(n: string, label: string, fn: () => Promise<T>, check: (r: T) => string): Promise<T | undefined> {
  const t = Date.now();
  try {
    const r = await fn();
    console.log(`✅ ${n.padEnd(3)} ${label.padEnd(34)} ${check(r)} (${Date.now() - t}ms)`);
    return r;
  } catch (e) {
    failures++;
    console.log(`❌ ${n.padEnd(3)} ${label.padEnd(34)} ${(e as Error).message}`);
    return undefined;
  }
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

type Meta = { provider: string; model: string; failover: boolean };
type TurnRes = { reply: string; isClosing: boolean; sources: { n: number; url: string; title: string }[]; evidence: { status: string }; meta: Meta };

console.log(`\nPink Perspective end-to-end test → ${BASE}\n`);

const health = await step('1', 'Launch: backend health', () => call<{ ok: boolean; demoMode: boolean; providers: { openai: { configured: boolean } }; evidence: { enabled: boolean; keyed: boolean }; voice: { available: boolean } }>('/health'), (h) => {
  assert(h.ok, 'not ok');
  assert(!h.demoMode, 'server is in DEMO mode (no OpenAI key)');
  return `openai=${h.providers.openai.configured} evidence=${h.evidence.enabled}${h.evidence.keyed ? '(keyed)' : ''} voice=${h.voice.available}`;
});
if (!health) process.exit(1);

const ROUNDS = 2; // "Quick debate · 2 rounds"
console.log(`   2   Debate duration: ${ROUNDS} rounds (Quick debate)`);

const topics = await step('3a', 'Generate topics (Technology)', () => call<{ topics: { title: string }[]; meta: Meta }>('/api/topics', { category: 'Technology', refresh: true }), (r) => {
  assert(r.topics.length >= 3, 'too few topics');
  assert(r.meta.provider !== 'demo', 'demo topics');
  return `${r.topics.length} via ${r.meta.model}: "${r.topics[0]!.title}"`;
});
await step('3b', 'Refresh topics (exclude seen)', () => call<{ topics: { title: string }[] }>('/api/topics', { category: 'Technology', refresh: true, exclude: topics?.topics.map((t) => t.title) ?? [] }), (r) => {
  const seen = new Set(topics?.topics.map((t) => t.title));
  const fresh = r.topics.filter((t) => !seen.has(t.title)).length;
  assert(fresh >= 1, 'refresh returned only repeats');
  return `${fresh}/${r.topics.length} new`;
});

// Debate the Technology category's built-in motion so the scripted arguments below are on-topic.
const topic = 'AI will create more jobs than it destroys';
const opponentId = 'challenger' as const;
console.log(`   4   Opponent: The Challenger · You argue FOR: "${topic}"`);

const messages: Message[] = [];
const push = (role: Message['role'], content: string, extra: Partial<Message> = {}) =>
  messages.push({ id: String(messages.length), role, content, createdAt: Date.now(), ...extra });
const turnReq = () => ({ topic, userSide: 'pro', opponentId, totalRounds: ROUNDS, evidenceMode: true, messages: messages.map(({ role, content }) => ({ role, content })) });
const checkTurn = (r: TurnRes) => {
  assert(r.reply.length > 40, 'reply too short');
  const words = r.reply.trim().split(/\s+/).length;
  assert(words <= 60, `reply too long for a phone: ${words} words`);
  assert(r.meta.provider !== 'demo', 'demo reply');
  // Every [n] in the reply must point at a real returned source.
  const cited = [...r.reply.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
  const known = new Set(r.sources.map((s) => s.n));
  assert(cited.every((n) => known.has(n)), `citation without source: ${cited}`);
  return `${r.reply.trim().split(/\s+/).length} words, evidence=${r.evidence.status}, ${r.sources.length} sources${r.sources[0] ? ` (${new URL(r.sources[0].url).hostname})` : ''}, ${r.meta.model}`;
};

const opening = await step('5', 'Start debate: opponent opens', () => call<TurnRes>('/api/debate/turn', turnReq()), checkTurn);
if (opening) push('opponent', opening.reply, { sources: opening.sources as never });

push('user', 'Automation removes tasks, not whole jobs. When ATMs spread, US bank-teller jobs actually grew because branches got cheaper to open. AI tools are following the same pattern: they lower costs, which expands demand and creates roles like prompt engineers and AI auditors.');
const r1 = await step('6a', 'Exchange: rebuttal 1 (Evidence on)', () => call<TurnRes>('/api/debate/turn', turnReq()), checkTurn);
if (r1) push('opponent', r1.reply, { sources: r1.sources as never });

push('user', 'Your point about displacement speed matters, but history shows retraining plus new demand absorbs workers. The real risk is policy failure, not the technology. So the evidence favors net job creation if we invest in transition support.');
const r2 = await step('6b', 'Exchange: closing statement', () => call<TurnRes>('/api/debate/turn', turnReq()), (r) => `${checkTurn(r)}, closing=${r.isClosing}`);
if (r2) push('opponent', r2.reply);

const sourcesSeen = [opening, r1, r2].reduce((a, r) => a + (r?.sources.length ?? 0), 0);
console.log(`${sourcesSeen > 0 ? '✅' : '⚠️ '} 7   Evidence Mode                       ${sourcesSeen} live sources cited across the debate`);
if (!sourcesSeen) failures++;

console.log(`   8   Finish debate (${messages.filter((m) => m.role === 'user').length} user turns)`);
const scored = await step('9', 'Score + detailed feedback', () => call<{ score: Score; meta: Meta }>('/api/debate/score', { topic, userSide: 'pro', opponentId, messages: messages.map(({ role, content }) => ({ role, content })) }), (r) => {
  const s = r.score;
  assert(s.overall >= 0 && s.overall <= 100, 'score out of range');
  assert(s.summary && s.improvements.length && s.strengths.length && s.nextDrill, 'feedback missing');
  const c = s.categories;
  return `${s.overall}/100 ${s.verdict} · logic ${c.logic * 10} evidence ${c.evidence * 10} persuasion ${c.rhetoric * 10} counter ${c.rebuttal * 10} · tip: "${s.improvements[0]!.slice(0, 50)}…"`;
});

if (scored) {
  const now = Date.now();
  const debate: Debate = { id: 'e2e', topic, userSide: 'pro', opponentId, totalRounds: ROUNDS, evidenceMode: true, voiceMode: false, messages, status: 'finished', score: scored.score, createdAt: now, updatedAt: now };
  const p = computeProgress({ e2e: debate });
  const ok = p.played === 1 && p.xp > 0 && p.latest === scored.score.overall && p.strengths.length === 2;
  console.log(`${ok ? '✅' : '❌'} 10  XP, stats, progress (app logic)       +${p.xp} XP · level ${p.level} · streak ${p.streak} · strengths ${p.strengths.map((s) => s.label).join(', ')} · ${p.unlockedCount} badges`);
  if (!ok) failures++;
}

const speak = await step('V1', 'Voice: opponent speaks (TTS)', () => call<{ audioPath: string }>('/api/voice/speak', { text: 'You raise a fair point, but the data says otherwise.', opponentId }), (r) => r.audioPath);
if (speak) {
  await step('V2', 'Voice: audio served + transcribed', async () => {
    const audio = await fetch(BASE + speak.audioPath).then((r) => r.arrayBuffer());
    // Same format the iPhone app sends: base64 audio inside JSON.
    const res = await fetch(BASE + '/api/voice/transcribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(APP_KEY ? { 'x-app-key': APP_KEY } : {}) },
      body: JSON.stringify({ audio: Buffer.from(audio).toString('base64'), filename: 'speech.mp3', mimeType: 'audio/mpeg' }),
    });
    assert(res.ok, `${res.status}`);
    return { bytes: audio.byteLength, ...((await res.json()) as { text: string }) };
  }, (r) => `${r.bytes} bytes → "${r.text}"`);
}

console.log(failures ? `\n${failures} check(s) failed.\n` : '\nAll checks passed.\n');
process.exit(failures ? 1 : 0);
