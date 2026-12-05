import { z } from 'zod';

export const ProviderPreferenceSchema = z.enum(['auto', 'openai', 'trustedrouter']).default('auto');

export const DebateMessageSchema = z.object({
  role: z.enum(['user', 'opponent']),
  content: z.string().max(4000),
});

const base = {
  topic: z.string().min(3).max(300),
  userSide: z.enum(['pro', 'con']),
  opponentId: z.enum(['professor', 'challenger', 'devil']),
  messages: z.array(DebateMessageSchema).max(40),
  provider: ProviderPreferenceSchema,
  model: z.string().max(120).optional(),
};

export const TurnRequestSchema = z.object({
  ...base,
  totalRounds: z.number().int().min(1).max(12).default(3),
  evidenceMode: z.boolean().default(false),
});

export const ScoreRequestSchema = z.object(base);

export const TopicsRequestSchema = z.object({
  category: z.string().max(40).optional(),
  exclude: z.array(z.string().max(200)).max(40).default([]),
  provider: ProviderPreferenceSchema,
  model: z.string().max(120).optional(),
  refresh: z.boolean().default(false),
});

export const TranscribeJsonSchema = z.object({
  audio: z.string().min(16).max(14_000_000), // base64, ≈10 MB of audio
  filename: z.string().max(60).regex(/^[\w.-]+$/).default('speech.m4a'),
  mimeType: z.string().max(40).default('audio/mp4'),
});

export const SpeakRequestSchema = z.object({
  text: z.string().min(1).max(1500),
  opponentId: z.enum(['professor', 'challenger', 'devil']),
});

const clampInt = (min: number, max: number) =>
  z.coerce.number().transform((n) => Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min))));

export const TopicsResultSchema = z.object({
  topics: z
    .array(
      z.object({
        title: z.string().min(3),
        blurb: z.string().default(''),
        category: z.string().default('General'),
        heat: clampInt(1, 3).default(2),
      }),
    )
    .min(1),
});

export const ScoreResultSchema = z.object({
  overall: clampInt(0, 100),
  verdict: z.enum(['win', 'loss', 'draw']).catch('draw'),
  categories: z.object({
    logic: clampInt(0, 10),
    evidence: clampInt(0, 10),
    rhetoric: clampInt(0, 10),
    rebuttal: clampInt(0, 10),
    clarity: clampInt(0, 10),
  }),
  summary: z.string(),
  strengths: z.array(z.string()).transform((a) => a.slice(0, 3)),
  improvements: z.array(z.string()).transform((a) => a.slice(0, 3)),
  bestMoment: z.object({ quote: z.string(), why: z.string() }),
  nextDrill: z.string(),
});

export type ScoreResult = z.infer<typeof ScoreResultSchema>;
export type TopicsResult = z.infer<typeof TopicsResultSchema>;
