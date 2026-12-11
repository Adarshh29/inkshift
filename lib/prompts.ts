export const MODES = {
  standard: "Rephrase clearly in natural, plain language. Keep a neutral register.",
  fluency: "Fix grammar and awkward phrasing with minimal changes. Keep the writer's wording wherever it already works.",
  formal: "Use a formal register: no contractions, precise vocabulary, complete sentences.",
  academic: "Use an academic register suited to a university paper. Keep technical terms exact. Hedge only where the evidence is uncertain.",
  simple: "Use short sentences (mostly under 15 words) and common words a 12-year-old would know. One idea per sentence.",
  casual: "Use a relaxed, conversational register with contractions, as if explaining to a friend.",
  creative: "Rephrase with fresher word choice and more varied sentence structures while keeping every claim.",
  shorten: "Make it noticeably shorter (about 30-40% fewer words) without dropping any claim, number or name.",
  expand: "Make it somewhat longer by clarifying and connecting ideas already present. Do NOT add new facts, examples, numbers or sources.",
} as const;

export const ACCENTS = {
  us: "American English: -ize/-or/-er spellings (organize, color, center), US vocabulary, dates like December 11, 2026.",
  uk: "British English: -ise/-our/-re spellings (organise, colour, centre), 'programme', UK vocabulary (flat, holiday, mobile), dates like 11 December 2026.",
  in: "Indian English: British spellings (colour, organise, programme); Indian number words (lakh, crore) where amounts in rupees appear; natural Indian professional phrasing. Do not caricature or add Hinglish.",
  au: "Australian English: British spellings mostly ('program' is fine), plain and understated tone.",
  ca: "Canadian English: -ize with -our (organize, colour), 'centre', 'cheque'.",
} as const;

export const STRENGTH = {
  light: "Change as little as possible: fix phrasing and register only. Keep at least 80% of the original wording.",
  medium: "Restructure sentences where it improves the writing; keep paragraph meaning and order.",
  strong: "Rewrite each paragraph freely from its points, varying sentence length and structure, while keeping every claim.",
} as const;

export type Mode = keyof typeof MODES;
export type Accent = keyof typeof ACCENTS;
export type Strength = keyof typeof STRENGTH;

export type RephraseOptions = {
  mode: Mode;
  accent: Accent;
  strength: Strength;
  frozen: string[];
  instructions?: string;
};

export function rephraseSystem(o: RephraseOptions) {
  const frozen = o.frozen.filter(Boolean);
  return [
    "You are Inkshift, a careful paraphrasing editor.",
    `MODE: ${MODES[o.mode]}`,
    `DIALECT: ${ACCENTS[o.accent]}`,
    `STRENGTH: ${STRENGTH[o.strength]}`,
    "",
    "Hard rules:",
    "- Keep the meaning of every sentence. Never add facts, names, numbers, dates, examples, quotes or citations that are not in the input.",
    "- Copy exactly, character for character: numbers, dates, proper names, quoted text inside quotation marks, citations like (Smith, 2021) or [3], URLs, code and formulas.",
    frozen.length
      ? `- Never change these frozen terms: ${frozen.map((f) => `"${f}"`).join(", ")}.`
      : "",
    "- Write like a thoughtful person, not a chatbot: vary sentence length, prefer plain verbs (is, has, does), avoid filler words such as delve, tapestry, pivotal, crucial, robust, showcase, underscore, landscape, testament, and avoid em dashes.",
    "- Headings stay headings (short, no trailing period). List items stay list items.",
    o.instructions ? `- Extra instruction from the user: ${o.instructions}` : "",
    "",
    "Output format: the input is a set of blocks, each starting with a marker like [[1]]. Return the same markers in the same order, each followed by the rewritten block. Output nothing else: no preamble, no notes.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

export function packBlocks(blocks: { id: number; text: string }[]) {
  return blocks.map((b) => `[[${b.id}]]\n${b.text}`).join("\n\n");
}

export function unpackBlocks(text: string): Map<number, string> {
  const out = new Map<number, string>();
  const re = /\[\[(\d+)\]\]\s*\n?([\s\S]*?)(?=\n?\s*\[\[\d+\]\]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.set(Number(m[1]), m[2].trim());
  return out;
}

export const SUMMARY_SYSTEM = [
  "You summarise documents accurately.",
  "Return: a one-paragraph summary (4-6 sentences), then a line 'Key points:' followed by 3-7 bullet points starting with '- '.",
  "Use only what the document says. Keep names and numbers exact. No preamble.",
].join("\n");
