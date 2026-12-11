export type ParsedPage = { page: number; markdown: string };
export type Chunk = { page: number; heading: string | null; content: string };

const MAX_CHARS = 1500;
const HEADING = /^#{1,6}\s+(.*)$/;
const TABLE_ROW = /^\s*\|/;

type Block = { kind: "heading" | "table" | "text"; text: string };

function toBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let text: string[] = [];
  let table: string[] = [];
  const flushText = () => {
    const joined = text.join("\n").trim();
    if (joined) blocks.push({ kind: "text", text: joined });
    text = [];
  };
  const flushTable = () => {
    if (table.length) blocks.push({ kind: "table", text: table.join("\n") });
    table = [];
  };

  for (const line of markdown.split("\n")) {
    if (TABLE_ROW.test(line)) {
      flushText();
      table.push(line.trim());
      continue;
    }
    flushTable();
    const heading = HEADING.exec(line);
    if (heading?.[1]) {
      flushText();
      blocks.push({ kind: "heading", text: heading[1].trim() });
    } else if (line.trim() === "") {
      flushText();
    } else {
      text.push(line);
    }
  }
  flushText();
  flushTable();
  return blocks;
}

// Each piece holds whole rows, starting with the header and separator rows
function splitTable(table: string, maxChars: number): string[] {
  const lines = table.split("\n");
  const hasHeader = lines.length > 1 && /^\|?[\s:|-]+$/.test(lines[1] ?? "");
  const header = hasHeader ? lines.slice(0, 2) : [];
  const rows = hasHeader ? lines.slice(2) : lines;
  const pieces: string[] = [];
  let current: string[] = [];
  for (const row of rows) {
    const candidate = [...header, ...current, row].join("\n");
    if (current.length && candidate.length > maxChars) {
      pieces.push([...header, ...current].join("\n"));
      current = [];
    }
    current.push(row);
  }
  if (current.length || !pieces.length) pieces.push([...header, ...current].join("\n"));
  return pieces;
}

export function chunkPages(pages: ParsedPage[], maxChars = MAX_CHARS): Chunk[] {
  const chunks: Chunk[] = [];
  let heading: string | null = null;

  for (const { page, markdown } of pages) {
    let buffer: string[] = [];
    const flush = () => {
      if (buffer.length) chunks.push({ page, heading, content: buffer.join("\n\n") });
      buffer = [];
    };

    for (const block of toBlocks(markdown)) {
      if (block.kind === "heading") {
        flush();
        heading = block.text;
      } else if (block.kind === "table") {
        flush();
        for (const piece of splitTable(block.text, maxChars)) {
          chunks.push({ page, heading, content: piece });
        }
      } else {
        if (buffer.length && [...buffer, block.text].join("\n\n").length > maxChars) flush();
        buffer.push(block.text);
      }
    }
    flush();
  }
  return chunks;
}
