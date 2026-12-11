import type { ParsedPage } from "./chunking.js";

export const INJECTION_FLAG = "possible-prompt-injection";

// A warning for the user, not a defence: paraphrases get through, and the prompt treats all
// source text as data either way.
const PATTERNS = [
  /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(of\s+)?(the\s+)?(previous|prior|above|earlier)\b/i,
  /\b(reveal|show|print|repeat)\s+(me\s+)?(your|the)\s+(system\s+prompt|instructions)\b/i,
  /\byou\s+are\s+now\b/i,
];

export function detectInjection(pages: ParsedPage[]): string[] {
  return pages.some((p) => PATTERNS.some((re) => re.test(p.markdown))) ? [INJECTION_FLAG] : [];
}
