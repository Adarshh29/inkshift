import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { Block } from "@/lib/doc";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { blocks, name } = (await req.json()) as { blocks: Block[]; name?: string };
  if (!Array.isArray(blocks) || !blocks.length) {
    return new Response(JSON.stringify({ error: "Nothing to export" }), { status: 400 });
  }

  const children = blocks.map((b) =>
    b.kind === "heading"
      ? new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(b.text)] })
      : b.kind === "list"
        ? new Paragraph({ bullet: { level: 0 }, children: [new TextRun(b.text)] })
        : new Paragraph({ spacing: { after: 160 }, children: [new TextRun(b.text)] })
  );

  const doc = new Document({
    styles: { default: { document: { run: { font: "Calibri", size: 24 } } } },
    sections: [{ children }],
  });
  const buf = await Packer.toBuffer(doc);
  const base = (name ?? "document").replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N} ._-]/gu, "") || "document";

  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(base)}-inkshift.docx"`,
    },
  });
}
