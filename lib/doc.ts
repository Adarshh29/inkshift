export type BlockKind = "heading" | "paragraph" | "list";

export type Block = {
  id: number;
  kind: BlockKind;
  text: string;
};

// Group blocks into request-sized chunks so a 20-page document costs a handful
// of API calls instead of one per paragraph (free tiers cap requests per day).
export function chunkBlocks(blocks: Block[], maxWords = 900): Block[][] {
  const chunks: Block[][] = [];
  let cur: Block[] = [];
  let words = 0;
  for (const b of blocks) {
    const w = b.text.split(/\s+/).length;
    if (cur.length && words + w > maxWords) {
      chunks.push(cur);
      cur = [];
      words = 0;
    }
    cur.push(b);
    words += w;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

// Split plain text (txt / pdf output) into blocks by blank lines,
// guessing headings from short lines without terminal punctuation.
export function textToBlocks(raw: string): Block[] {
  const parts = raw
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[ \t]*\n[ \t]*/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return parts.map((text, i) => ({
    id: i + 1,
    kind:
      /^[-*•]\s/.test(text)
        ? "list"
        : text.length < 80 && !/[.!?:;,]$/.test(text) && text.split(" ").length <= 10
          ? "heading"
          : "paragraph",
    text: text.replace(/^[-*•]\s+/, ""),
  }));
}

// Turn mammoth's HTML into blocks, keeping heading / list structure.
export function htmlToBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const re = /<(h[1-6]|p|li)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    const text = decode(m[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (!text) continue;
    blocks.push({
      id: blocks.length + 1,
      kind: tag.startsWith("h") ? "heading" : tag === "li" ? "list" : "paragraph",
      text,
    });
  }
  return blocks;
}

function decode(s: string) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}
