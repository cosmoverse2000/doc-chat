const CITATION_MARKER = /\s*\[(\d+(?:\s*,\s*\d+)*)\]/g;

// Drops citation ids outside 1..sourceCount; returns the cleaned text and the ids used, in order
export function validateCitations(text: string, sourceCount: number) {
  const used: number[] = [];
  const cleaned = text.replace(CITATION_MARKER, (match, ids: string) => {
    const valid = ids
      .split(",")
      .map(Number)
      .filter((n) => n >= 1 && n <= sourceCount);
    if (valid.length === 0) return "";
    for (const n of valid) if (!used.includes(n)) used.push(n);
    const lead = match.slice(0, match.indexOf("["));
    return `${lead}[${valid.join(", ")}]`;
  });
  return { text: cleaned.trim(), used };
}
