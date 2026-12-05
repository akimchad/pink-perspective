import type { OpponentId } from './types';

export interface OpponentMeta {
  id: OpponentId;
  name: string;
  short: string;
  tagline: string;
  /** One plain sentence: how this opponent argues and how it differs from the others. */
  description: string;
  traits: string[];
  difficulty: 1 | 2 | 3;
  accent: string;
  /** Bundled asset module id from require(). */
  avatar: number;
}

/** Avatars are generated once with Runware (`npm run avatars`) and bundled — never generated at runtime. */
export const OPPONENTS: Record<OpponentId, OpponentMeta> = {
  professor: {
    id: 'professor',
    name: 'The Professor',
    short: 'Professor',
    tagline: 'Rigorous. Socratic. Will find your fallacy.',
    description: 'Calm and logical: asks careful questions and points out holes in your reasoning. Good for learning.',
    traits: ['Logic', 'Definitions', 'Calm'],
    difficulty: 2,
    accent: '#FFBAFF',
    avatar: require('@/assets/avatars/professor.jpg'),
  },
  challenger: {
    id: 'challenger',
    name: 'The Challenger',
    short: 'Challenger',
    tagline: 'Fast, relentless rebuttals. No dodging.',
    description: 'The toughest: hits your weakest point hard with real examples and won’t let you dodge.',
    traits: ['Pressure', 'Examples', 'Speed'],
    difficulty: 3,
    accent: '#8AF3FF',
    avatar: require('@/assets/avatars/challenger.jpg'),
  },
  devil: {
    id: 'devil',
    name: "The Devil's Advocate",
    short: "Devil's Advocate",
    tagline: 'Flips every assumption you hold dear.',
    description: 'Playful and contrary: flips what you take for granted and shows the hidden trade-offs.',
    traits: ['Contrarian', 'Trade-offs', 'Wit'],
    difficulty: 2,
    accent: '#FF8FC7',
    avatar: require('@/assets/avatars/devil.jpg'),
  },
};

export const OPPONENT_LIST = Object.values(OPPONENTS);
