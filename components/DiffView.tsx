"use client";
import { diffWords } from "diff";

export function DiffView({ before, after, side }: { before: string; after: string; side: "before" | "after" }) {
  const parts = diffWords(before, after);
  return (
    <span>
      {parts.map((p, i) => {
        if (side === "before") {
          if (p.added) return null;
          return p.removed ? <del key={i}>{p.value}</del> : <span key={i}>{p.value}</span>;
        }
        if (p.removed) return null;
        return p.added ? <ins key={i}>{p.value}</ins> : <span key={i}>{p.value}</span>;
      })}
    </span>
  );
}

export function changeRatio(before: string, after: string) {
  const parts = diffWords(before, after);
  let changed = 0;
  let total = 0;
  for (const p of parts) {
    const n = p.value.split(/\s+/).filter(Boolean).length;
    if (!p.removed) total += n;
    if (p.added) changed += n;
  }
  return total ? Math.round((changed / total) * 100) : 0;
}
