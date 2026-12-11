import { NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { htmlToBlocks, textToBlocks } from "@/lib/doc";

export const runtime = "nodejs";
const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "File is larger than 10 MB" }, { status: 413 });

    const name = file.name.toLowerCase();
    const buf = Buffer.from(await file.arrayBuffer());
    let blocks;

    if (name.endsWith(".docx")) {
      const { value } = await mammoth.convertToHtml({ buffer: buf });
      blocks = htmlToBlocks(value);
    } else if (name.endsWith(".pdf")) {
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const { text } = await extractText(pdf, { mergePages: true });
      blocks = textToBlocks(Array.isArray(text) ? text.join("\n\n") : text);
    } else if (name.endsWith(".txt") || name.endsWith(".md")) {
      blocks = textToBlocks(buf.toString("utf8"));
    } else {
      return NextResponse.json({ error: "Supported formats: .docx, .pdf, .txt, .md" }, { status: 415 });
    }

    if (!blocks.length) return NextResponse.json({ error: "No text found in the file" }, { status: 422 });
    return NextResponse.json({ name: file.name, blocks });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Could not read file" }, { status: 500 });
  }
}
