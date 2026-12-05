import type { EvidenceSource } from './contextdev.js';

/**
 * Keep only citations that point at a source we actually retrieved.
 * - `[3]` where source 3 exists → kept, and source 3 is returned.
 * - `[7]` with only 5 sources → removed from the text (never shown as a fake citation).
 * Also handles grouped forms like `[1, 2]` and `[1][2]`.
 */
export function sanitizeCitations(
  text: string,
  sources: EvidenceSource[],
): { text: string; cited: EvidenceSource[] } {
  const valid = new Map(sources.map((s) => [s.n, s]));
  const used = new Set<number>();

  const cleaned = text.replace(/\[(\s*\d+\s*(?:[,;]\s*\d+\s*)*)\]/g, (_m, inner: string) => {
    const nums = inner
      .split(/[,;]/)
      .map((x) => Number(x.trim()))
      .filter((n) => valid.has(n));
    if (nums.length === 0) return '';
    nums.forEach((n) => used.add(n));
    return nums.map((n) => `[${n}]`).join('');
  });

  const tidy = cleaned.replace(/[ \t]+([.,;:!?])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
  const cited = [...used].sort((a, b) => a - b).map((n) => valid.get(n)!);
  return { text: tidy, cited };
}

export function formatSourcesForPrompt(sources: EvidenceSource[]): string {
  return sources.map((s) => `[${s.n}] ${s.title} (${s.domain})\n${s.snippet}`).join('\n\n');
}
