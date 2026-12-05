import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Debate, Message, ProviderPreference, Score } from '@/lib/types';

/**
 * All debate history lives on the device in a provider-neutral shape ({role, content}),
 * so switching between OpenAI and TrustedRouter never breaks past or ongoing debates.
 */
interface Settings {
  provider: ProviderPreference;
  trustedRouterModel: string;
  autoplayVoice: boolean;
  haptics: boolean;
  evidenceDefault: boolean;
  rounds: number;
  /** Default debate length in minutes (2, 5, 10 or 30). */
  minutes: number;
  profileName: string;
  inputMode: 'voice' | 'keyboard';
}

interface AppState {
  settings: Settings;
  debates: Record<string, Debate>;
  onboarded: boolean;
  updateSettings: (patch: Partial<Settings>) => void;
  createDebate: (d: Omit<Debate, 'id' | 'messages' | 'status' | 'createdAt' | 'updatedAt'>) => string;
  addMessage: (debateId: string, m: Omit<Message, 'id' | 'createdAt'>) => void;
  setStatus: (debateId: string, status: Debate['status']) => void;
  /** Adds time and rounds; reopens a debate that was closing. */
  extendDebate: (debateId: string, extraSec: number, extraRounds: number) => void;
  setUsedTime: (debateId: string, usedSec: number) => void;
  setScore: (debateId: string, score: Score, meta: { provider: string; model: string }) => void;
  deleteDebate: (debateId: string) => void;
  clearAll: () => void;
  setOnboarded: () => void;
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const DEFAULT_SETTINGS: Settings = {
  provider: 'auto',
  trustedRouterModel: 'trustedrouter/auto',
  autoplayVoice: true,
  haptics: true,
  evidenceDefault: true,
  rounds: 3,
  minutes: 5,
  profileName: 'Debater',
  inputMode: 'voice',
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      debates: {},
      onboarded: false,
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      createDebate: (d) => {
        const id = uid();
        const now = Date.now();
        set((s) => ({ debates: { ...s.debates, [id]: { ...d, id, messages: [], status: 'active', createdAt: now, updatedAt: now } } }));
        return id;
      },
      addMessage: (debateId, m) =>
        set((s) => {
          const d = s.debates[debateId];
          if (!d) return s;
          const msg: Message = { ...m, id: uid(), createdAt: Date.now() };
          return { debates: { ...s.debates, [debateId]: { ...d, messages: [...d.messages, msg], updatedAt: Date.now() } } };
        }),
      setStatus: (debateId, status) =>
        set((s) => {
          const d = s.debates[debateId];
          return d ? { debates: { ...s.debates, [debateId]: { ...d, status, updatedAt: Date.now() } } } : s;
        }),
      extendDebate: (debateId, extraSec, extraRounds) =>
        set((s) => {
          const d = s.debates[debateId];
          if (!d || d.status === 'finished') return s;
          return {
            debates: {
              ...s.debates,
              [debateId]: { ...d, durationSec: (d.durationSec ?? 0) + extraSec, totalRounds: Math.min(12, d.totalRounds + extraRounds), status: 'active', updatedAt: Date.now() },
            },
          };
        }),
      setUsedTime: (debateId, usedSec) =>
        set((s) => {
          const d = s.debates[debateId];
          return d ? { debates: { ...s.debates, [debateId]: { ...d, usedSec } } } : s;
        }),
      setScore: (debateId, score, meta) =>
        set((s) => {
          const d = s.debates[debateId];
          return d ? { debates: { ...s.debates, [debateId]: { ...d, score, scoreMeta: meta, status: 'finished', updatedAt: Date.now() } } } : s;
        }),
      deleteDebate: (debateId) =>
        set((s) => {
          const { [debateId]: _gone, ...rest } = s.debates;
          return { debates: rest };
        }),
      clearAll: () => set({ debates: {} }),
      setOnboarded: () => set({ onboarded: true }),
    }),
    {
      name: 'pink-perspective-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
    },
  ),
);

export function providerOpts(settings: Settings) {
  return {
    provider: settings.provider,
    model: settings.provider === 'trustedrouter' ? settings.trustedRouterModel : undefined,
  };
}
