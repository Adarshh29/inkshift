import { NextResponse } from "next/server";
import { complete } from "@/lib/llm";
import {
  ACCENTS, MODES, STRENGTH, packBlocks, rephraseSystem, unpackBlocks,
  type RephraseOptions,
} from "@/lib/prompts";
import type { Block } from "@/lib/doc";

export const runtime = "nodejs";
export const maxDuration = 120;

const TEMP = { light: 0.3, medium: 0.6, strong: 0.85 } as const;

// Rephrases ONE chunk of blocks. The client sends chunks one by one so long
// documents show progress and never hit a request timeout.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const blocks: Block[] = (body.blocks ?? []).slice(0, 60);
    const o: RephraseOptions = {
      mode: body.options?.mode in MODES ? body.options.mode : "standard",
      accent: body.options?.accent in ACCENTS ? body.options.accent : "us",
      strength: body.options?.strength in STRENGTH ? body.options.strength : "medium",
      frozen: Array.isArray(body.options?.frozen) ? body.options.frozen.map(String).slice(0, 50) : [],
      instructions: typeof body.options?.instructions === "string" ? body.options.instructions.slice(0, 300) : undefined,
    };
    if (!blocks.length) return NextResponse.json({ error: "Nothing to rephrase" }, { status: 400 });

    const { text, provider } = await complete(rephraseSystem(o), packBlocks(blocks), {
      temperature: TEMP[o.strength],
    });
    const map = unpackBlocks(text);

    // If the model dropped or merged a block, keep the original for that block
    // rather than shifting everything out of alignment.
    const results = blocks.map((b) => ({
      id: b.id,
      text: map.get(b.id) || b.text,
      ok: map.has(b.id),
    }));
    return NextResponse.json({ results, provider });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Rephrase failed" }, { status: 502 });
  }
}
