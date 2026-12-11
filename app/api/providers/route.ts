import { NextResponse } from "next/server";
import { configuredProviders } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    providers: configuredProviders().map((p) => ({ id: p.id, name: p.name, model: p.model })),
  });
}
