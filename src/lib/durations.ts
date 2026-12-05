/**
 * Timed debates. Each length maps to a number of rounds (your turns); the clock only runs
 * while it is your move, so slow AI replies never eat your time.
 */
export interface DurationOption {
  minutes: number;
  rounds: number;
  label: string;
}

export const DURATIONS: DurationOption[] = [
  { minutes: 2, rounds: 2, label: 'Quick' },
  { minutes: 5, rounds: 3, label: 'Standard' },
  { minutes: 10, rounds: 5, label: 'Deep' },
  { minutes: 30, rounds: 8, label: 'Marathon' },
];

/** "Extend" adds this much time and one more round. */
export const EXTEND_MINUTES = 2;
/** Show the extend prompt when this little time is left. */
export const EXTEND_PROMPT_SEC = 30;
/** Server-side cap on rounds (see TurnRequestSchema). */
export const MAX_ROUNDS = 12;

export const durationFor = (minutes?: number | string) =>
  DURATIONS.find((d) => d.minutes === Number(minutes)) ?? DURATIONS[1]!;

export function formatClock(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
