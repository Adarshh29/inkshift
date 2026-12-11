import { NextResponse } from "next/server";
import { complete } from "@/lib/llm";
import { SUMMARY_SYSTEM } from "@/lib/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const { text } = await req.json();
    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ error: "Nothing to summarise" }, { status: 400 });
    }
    // Keep the request inside free-tier token limits.
    const words = text.split(/\s+/);
    const clipped = words.length > 6000 ? words.slice(0, 6000).join(" ") + "\n[truncated]" : text;
    const out = await complete(SUMMARY_SYSTEM, clipped, { temperature: 0.2 });
    return NextResponse.json({ summary: out.text, provider: out.provider, truncated: words.length > 6000 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Summary failed" }, { status: 502 });
  }
}
