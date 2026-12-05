/**
 * Parse JSON from a model reply. Strict providers return pure JSON, but fallback
 * paths (json_object / plain text) sometimes wrap it in prose or ``` fences.
 */
export function parseModelJson<T = unknown>(text: string): T {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // fall through
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1]!.trim()) as T;
    } catch {
      // fall through
    }
  }
  const start = trimmed.search(/[[{]/);
  if (start >= 0) {
    const open = trimmed[start]!;
    const close = open === '{' ? '}' : ']';
    const end = trimmed.lastIndexOf(close);
    if (end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    }
  }
  throw new Error('Model reply was not valid JSON');
}
