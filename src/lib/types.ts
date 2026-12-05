export type OpponentId = 'professor' | 'challenger' | 'devil';
export type Side = 'pro' | 'con';
export type ProviderPreference = 'auto' | 'openai' | 'trustedrouter';

export interface Source {
  n: number;
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

export interface Message {
  id: string;
  role: 'user' | 'opponent';
  content: string;
  createdAt: number;
  sources?: Source[];
  evidenceStatus?: 'off' | 'used' | 'none' | 'unavailable';
  provider?: string;
  model?: string;
  failover?: boolean;
  viaVoice?: boolean;
}

export interface Topic {
  title: string;
  blurb: string;
  category: string;
  heat: number;
}

export interface Score {
  overall: number;
  verdict: 'win' | 'loss' | 'draw';
  categories: { logic: number; evidence: number; rhetoric: number; rebuttal: number; clarity: number };
  summary: string;
  strengths: string[];
  improvements: string[];
  bestMoment: { quote: string; why: string };
  nextDrill: string;
}

export interface Debate {
  id: string;
  topic: string;
  userSide: Side;
  opponentId: OpponentId;
  totalRounds: number;
  /** Time budget in seconds (timed debates). Older debates have none. */
  durationSec?: number;
  /** Seconds of the budget already used (only counts while it is the user's move). */
  usedSec?: number;
  evidenceMode: boolean;
  voiceMode: boolean;
  messages: Message[];
  status: 'active' | 'closing' | 'finished';
  score?: Score;
  scoreMeta?: { provider: string; model: string };
  createdAt: number;
  updatedAt: number;
}

export interface Meta {
  provider: string;
  model: string;
  failover: boolean;
}

export interface Health {
  ok: boolean;
  demoMode: boolean;
  primary: string;
  providers: { openai: { configured: boolean }; trustedrouter: { configured: boolean } };
  evidence: { provider: string; enabled: boolean; keyed: boolean };
  voice: { available: boolean };
}
