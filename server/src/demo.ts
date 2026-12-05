import type { OpponentId } from './personas.js';
import type { Side } from './prompts.js';
import type { ScoreResult, TopicsResult } from './schemas.js';

/**
 * Demo mode: used ONLY when no AI provider key is configured, so the app can be
 * explored end to end. Every response from here is labelled provider "demo" and the
 * app shows a "Demo mode" badge — it is never presented as real AI output.
 */

export const DEMO_TOPICS: TopicsResult['topics'] = [
  { title: 'AI tutors should replace homework', blurb: 'Personalized feedback versus the value of independent struggle.', category: 'Education', heat: 2 },
  { title: 'Social media does more harm than good for teens', blurb: 'Connection and expression against anxiety and attention costs.', category: 'Society', heat: 3 },
  { title: 'Remote work is better than the office', blurb: 'Flexibility and focus versus culture, mentoring and serendipity.', category: 'Work', heat: 2 },
  { title: 'Cities should ban cars from downtown', blurb: 'Cleaner air and safer streets against access and local business.', category: 'Cities', heat: 2 },
  { title: 'Space exploration is worth the cost', blurb: 'Long-term survival and discovery versus urgent problems on Earth.', category: 'Science', heat: 1 },
  { title: 'A four-day work week should be standard', blurb: 'Productivity and wellbeing claims meet coverage and cost realities.', category: 'Economics', heat: 2 },
];

const OPENERS: Record<OpponentId, string[]> = {
  professor: [
    'Let us begin by defining our terms carefully. The motion "{topic}" assumes a benefit that has not been demonstrated. I will argue {side}, because the strongest case rests on second-order effects the motion ignores. So tell me: what precise outcome would convince you that you are wrong?',
  ],
  challenger: [
    'Let\'s go. "{topic}"? I\'m arguing {side}, and I\'ll make it simple: the costs are real, immediate and measurable, while the benefits are mostly promises. Give me your single best argument. Not three. One. Let\'s see if it survives.',
  ],
  devil: [
    'Ah, "{topic}". Everyone loves the comfortable answer, so naturally I\'ll argue {side}. Here\'s the twist nobody likes: the very thing you think makes this obvious is exactly what makes it fragile. Convince me I\'m wrong, if you dare.',
  ],
};

const REBUTTALS: Record<OpponentId, string[]> = {
  professor: [
    'You claim "{quote}". A fair point, but it conflates correlation with causation. Even granting your premise, it does not follow that the motion is the best remedy. Consider the counterfactual: what would happen without it? Until you address that, your argument remains incomplete.',
    'I appreciate the structure of your argument. However, "{quote}" relies on an assumption you have not defended. Which is more likely: that your mechanism holds universally, or that it holds only under ideal conditions?',
  ],
  challenger: [
    '"{quote}"? That sounds good on a poster, but it falls apart in practice. Real people respond to incentives, and your plan ignores them. Name one real-world case where this worked at scale. I\'ll wait.',
    'Nice try. But you dodged my point completely. "{quote}" doesn\'t answer the cost problem. It just moves it somewhere else. Who pays? Answer that, or concede the round.',
  ],
  devil: [
    'Delightful. "{quote}". But flip it around: if that were true, wouldn\'t we already see it everywhere? The fact that we don\'t suggests a hidden trade-off you are quietly ignoring. What are you giving up?',
    'You say "{quote}", and I almost agreed. Almost. Then I imagined the unintended consequences five years from now. Tell me, who benefits from your version of events, and who quietly loses?',
  ],
};

const CLOSERS: Record<OpponentId, string> = {
  professor: 'You argued with care, and you sharpened my thinking. But the burden of proof was yours, and key assumptions remain undefended. On balance, the motion fails: good intentions are not the same as good outcomes.',
  challenger: 'Good fight. You landed some hits, but you never answered who pays and what it costs. Promises versus reality, and reality wins. That\'s my case, and I\'m standing on it.',
  devil: 'What a pleasure. You defended the comfortable answer bravely, but comfort is not proof. Remember the trade-offs I raised. The best arguments always survive their own devil\'s advocate. Did yours?',
};

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length]!;
}

function shortQuote(text: string): string {
  const words = text.trim().split(/\s+/).slice(0, 9).join(' ');
  return words.replace(/[.,;:!?]+$/, '') + (text.trim().split(/\s+/).length > 9 ? '...' : '');
}

export function demoReply(opponentId: OpponentId, topic: string, userSide: Side, userTurns: number, totalRounds: number, lastUser?: string): string {
  const side = userSide === 'pro' ? 'against it' : 'for it';
  if (userTurns === 0) return pick(OPENERS[opponentId], topic.length).replace('{topic}', topic).replace('{side}', side);
  if (userTurns >= totalRounds) return CLOSERS[opponentId];
  return pick(REBUTTALS[opponentId], userTurns).replace('{quote}', shortQuote(lastUser ?? ''));
}

export function demoScore(userMessages: string[]): ScoreResult {
  const words = userMessages.join(' ').split(/\s+/).filter(Boolean).length;
  const evidenceHits = (userMessages.join(' ').match(/\b(study|data|percent|%|research|according|evidence|for example)\b/gi) ?? []).length;
  const base = Math.min(10, 3 + Math.floor(words / 40));
  const evidence = Math.min(10, 2 + evidenceHits * 2);
  const cats = { logic: base, evidence, rhetoric: Math.max(2, base - 1), rebuttal: Math.min(10, base + (userMessages.length > 1 ? 1 : -1)), clarity: Math.min(10, base + 1) };
  const overall = Math.round(((cats.logic + cats.evidence + cats.rhetoric + cats.rebuttal + cats.clarity) / 50) * 100);
  const best = userMessages.slice().sort((a, b) => b.length - a.length)[0] ?? '';
  return {
    overall,
    verdict: overall >= 65 ? 'win' : overall >= 50 ? 'draw' : 'loss',
    categories: cats,
    summary: 'Demo scoring estimates your performance from length and evidence words; connect an AI key on the server for a real evaluation.',
    strengths: ['You engaged with the motion directly', 'You kept a consistent position', 'You responded to the opponent'],
    improvements: ['Back key claims with specific evidence', 'Quote the opponent before rebutting', 'End each turn with a clear takeaway'],
    bestMoment: { quote: best.split(/\s+/).slice(0, 25).join(' '), why: 'Your most developed argument of the debate.' },
    nextDrill: 'Write a 3-sentence rebuttal: restate, refute with evidence, and explain why it matters.',
  };
}
