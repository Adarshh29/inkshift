import { NextResponse } from "next/server";
import { findOverlap } from "@/lib/overlap";

export const runtime = "nodejs";

// Compares the user's text with a source they pasted (an article, a paper they
// read) and returns passages that match word for word, so they can quote and cite them.
export async function POST(req: Request) {
  const { draft, source } = await req.json();
  if (typeof draft !== "string" || typeof source !== "string" || !draft.trim() || !source.trim()) {
    return NextResponse.json({ error: "Provide both your text and the source text" }, { status: 400 });
  }
  return NextResponse.json(findOverlap(draft, source));
}
