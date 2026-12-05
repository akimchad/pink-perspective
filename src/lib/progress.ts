import type { Debate, Score } from './types';

/**
 * Gamification derived purely from on-device debate history (no server, no extra API calls).
 * XP: 50 per finished debate + the score + 50 for a win. Levels every 500 XP.
 */
export const XP_PER_LEVEL = 500;

export type CategoryKey = keyof Score['categories'];
export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  logic: 'Logic',
  evidence: 'Evidence',
  rhetoric: 'Persuasion',
  rebuttal: 'Counterarguments',
  clarity: 'Clarity',
};

export interface Achievement {
  id: string;
  title: string;
  icon: string; // MaterialCommunityIcons name
  description: string;
  current: number;
  target: number;
  unlocked: boolean;
}

export function xpForDebate(d: Debate): number {
  if (!d.score) return 0;
  return 50 + d.score.overall + (d.score.verdict === 'win' ? 50 : 0);
}

const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/** Consecutive days (ending today or yesterday) with at least one finished debate. */
export function computeStreak(finished: Debate[], now = Date.now()): number {
  const days = new Set(finished.map((d) => dayKey(d.updatedAt)));
  const DAY = 86_400_000;
  let cursor = now;
  if (!days.has(dayKey(cursor))) cursor -= DAY; // streak still alive if you debated yesterday
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor -= DAY;
  }
  return streak;
}

export function computeProgress(debates: Record<string, Debate>) {
  const all = Object.values(debates);
  const finished = all.filter((d) => d.score).sort((a, b) => a.updatedAt - b.updatedAt);
  const xp = finished.reduce((a, d) => a + xpForDebate(d), 0);
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const levelXp = xp % XP_PER_LEVEL;
  const wins = finished.filter((d) => d.score!.verdict === 'win').length;
  const scores = finished.map((d) => d.score!.overall);
  const latest = scores.at(-1) ?? 0;
  const prev = scores.at(-2);
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const best = scores.length ? Math.max(...scores) : 0;
  const streak = computeStreak(finished);
  const lastXp = finished.length ? xpForDebate(finished.at(-1)!) : 0;

  // Category averages → strengths and focus areas.
  const keys = Object.keys(CATEGORY_LABELS) as CategoryKey[];
  const catAvg = keys
    .map((k) => ({ key: k, label: CATEGORY_LABELS[k], avg: finished.length ? finished.reduce((a, d) => a + d.score!.categories[k], 0) / finished.length : 0 }))
    .sort((a, b) => b.avg - a.avg);
  const strengths = finished.length ? catAvg.slice(0, 2) : [];
  const focus = finished.length ? catAvg.slice(-2).reverse() : [];

  const usedEvidence = finished.some((d) => d.evidenceMode && d.messages.some((m) => (m.sources?.length ?? 0) > 0));
  const usedVoice = all.some((d) => d.messages.some((m) => m.viaVoice));
  const beatDevil = finished.some((d) => d.opponentId === 'devil' && d.score!.verdict === 'win');

  const achievements: Achievement[] = [
    { id: 'first', title: 'First Debate', icon: 'chat-processing', description: 'Finish your first debate', current: Math.min(finished.length, 1), target: 1, unlocked: finished.length >= 1 },
    { id: 'win', title: 'First Win', icon: 'trophy', description: 'Win a debate', current: Math.min(wins, 1), target: 1, unlocked: wins >= 1 },
    { id: 'streak3', title: '3-Day Streak', icon: 'fire', description: 'Debate 3 days in a row', current: Math.min(streak, 3), target: 3, unlocked: streak >= 3 },
    { id: 'evidence', title: 'Researcher', icon: 'book-open-variant', description: 'Face cited evidence in Evidence Mode', current: usedEvidence ? 1 : 0, target: 1, unlocked: usedEvidence },
    { id: 'voice', title: 'Silver Tongue', icon: 'microphone', description: 'Argue a turn by voice', current: usedVoice ? 1 : 0, target: 1, unlocked: usedVoice },
    { id: 'score90', title: 'Masterclass', icon: 'star-four-points', description: 'Score 90 or higher', current: Math.min(best, 90), target: 90, unlocked: best >= 90 },
    { id: 'devil', title: 'Devil Tamer', icon: 'emoticon-devil', description: "Beat the Devil's Advocate", current: beatDevil ? 1 : 0, target: 1, unlocked: beatDevil },
    { id: 'master', title: 'Debate Master', icon: 'chart-bar', description: 'Finish 10 debates', current: Math.min(finished.length, 10), target: 10, unlocked: finished.length >= 10 },
  ];
  const nextGoal = achievements.filter((a) => !a.unlocked).sort((a, b) => b.current / b.target - a.current / a.target)[0];

  return {
    played: finished.length,
    wins,
    xp,
    level,
    levelXp,
    streak,
    lastXp,
    avg,
    best,
    latest,
    delta: prev != null ? latest - prev : null,
    history: scores.slice(-12),
    strengths,
    focus,
    achievements,
    unlockedCount: achievements.filter((a) => a.unlocked).length,
    nextGoal,
    recent: [...all].sort((a, b) => b.updatedAt - a.updatedAt),
  };
}
