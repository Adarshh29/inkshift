// Source-overlap checker. Same core idea plagiarism checkers use: normalise text,
// break it into overlapping k-word shingles, hash them, and find shared runs.
// Inkshift uses it to show which passages need quotation marks and a citation.

const K = 6; // a shared run of 6+ words is very unlikely by chance

function tokens(s: string) {
  const out: { w: string; start: number; end: number }[] = [];
  const re = /[\p{L}\p{N}']+/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out.push({ w: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length });
  return out;
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type OverlapSpan = { start: number; end: number; text: string; words: number };

export function findOverlap(draft: string, source: string, k = K) {
  const d = tokens(draft);
  const s = tokens(source);
  const srcSet = new Set<number>();
  for (let i = 0; i + k <= s.length; i++) srcSet.add(hash(s.slice(i, i + k).map((t) => t.w).join(" ")));

  const covered = new Array(d.length).fill(false);
  for (let i = 0; i + k <= d.length; i++) {
    if (srcSet.has(hash(d.slice(i, i + k).map((t) => t.w).join(" ")))) {
      for (let j = i; j < i + k; j++) covered[j] = true;
    }
  }

  const spans: OverlapSpan[] = [];
  let i = 0;
  while (i < d.length) {
    if (!covered[i]) { i++; continue; }
    let j = i;
    while (j + 1 < d.length && covered[j + 1]) j++;
    spans.push({
      start: d[i].start,
      end: d[j].end,
      text: draft.slice(d[i].start, d[j].end),
      words: j - i + 1,
    });
    i = j + 1;
  }
  const overlapWords = covered.filter(Boolean).length;
  return {
    spans,
    overlapWords,
    totalWords: d.length,
    percent: d.length ? Math.round((overlapWords / d.length) * 1000) / 10 : 0,
  };
}
