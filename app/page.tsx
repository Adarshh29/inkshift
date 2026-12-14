"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { DiffView, changeRatio } from "@/components/DiffView";
import { chunkBlocks, textToBlocks, type Block } from "@/lib/doc";

type Row = Block & { out?: string; accepted: boolean; editing?: boolean };
type Tab = "rephrase" | "summary" | "source";

const MODES: [string, string][] = [
  ["standard", "Standard"], ["fluency", "Fluency"], ["formal", "Formal"], ["academic", "Academic"],
  ["simple", "Simple"], ["casual", "Casual"], ["creative", "Creative"], ["shorten", "Shorten"], ["expand", "Expand"],
];
const ACCENTS: [string, string][] = [
  ["us", "US English"], ["uk", "UK English"], ["in", "Indian English"], ["au", "Australian English"], ["ca", "Canadian English"],
];
const STRENGTHS: [string, string][] = [["light", "Light"], ["medium", "Medium"], ["strong", "Strong"]];

export default function Home() {
  const [tab, setTab] = useState<Tab>("rephrase");
  const [fileName, setFileName] = useState<string>("pasted-text");
  const [rows, setRows] = useState<Row[]>([]);
  const [paste, setPaste] = useState("");
  const [mode, setMode] = useState("standard");
  const [accent, setAccent] = useState("in");
  const [strength, setStrength] = useState("medium");
  const [frozen, setFrozen] = useState("");
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [providers, setProviders] = useState<{ name: string; model: string }[] | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [source, setSource] = useState("");
  const [overlap, setOverlap] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    fetch("/api/providers").then((r) => r.json()).then((d) => setProviders(d.providers)).catch(() => setProviders([]));
  }, []);

  const finalText = useMemo(
    () => rows.map((r) => (r.accepted && r.out ? r.out : r.text)),
    [rows]
  );
  const docText = finalText.join("\n\n");
  const words = docText.split(/\s+/).filter(Boolean).length;
  const done = rows.filter((r) => r.out).length;

  async function loadFile(f: File) {
    setError(null); setBusy("Reading document…"); setSummary(null); setOverlap(null);
    const fd = new FormData(); fd.append("file", f);
    try {
      const res = await fetch("/api/parse", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setFileName(d.name);
      setRows(d.blocks.map((b: Block) => ({ ...b, accepted: true })));
    } catch (e: any) { setError(e.message); }
    setBusy(null);
  }

  function loadPaste() {
    if (!paste.trim()) return;
    setFileName("pasted-text"); setSummary(null); setOverlap(null);
    setRows(textToBlocks(paste).map((b) => ({ ...b, accepted: true })));
  }

  async function rephrase(only?: number) {
    setError(null);
    const targets = only ? rows.filter((r) => r.id === only) : rows;
    const chunks = chunkBlocks(targets.map(({ id, kind, text }) => ({ id, kind, text })));
    for (let i = 0; i < chunks.length; i++) {
      setBusy(only ? "Rephrasing paragraph…" : `Rephrasing part ${i + 1} of ${chunks.length}…`);
      try {
        const res = await fetch("/api/rephrase", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            blocks: chunks[i],
            options: {
              mode, accent, strength, instructions,
              frozen: frozen.split(",").map((s) => s.trim()).filter(Boolean),
            },
          }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error);
        setProvider(d.provider);
        const map = new Map<number, string>(d.results.map((r: any) => [r.id, r.text]));
        setRows((prev) => prev.map((r) => (map.has(r.id) ? { ...r, out: map.get(r.id), accepted: true, editing: false } : r)));
      } catch (e: any) {
        setError(e.message); break;
      }
    }
    setBusy(null);
  }

  async function summarize() {
    setError(null); setBusy("Summarising…");
    try {
      const res = await fetch("/api/summarize", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: docText }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setSummary(d.summary); setProvider(d.provider);
    } catch (e: any) { setError(e.message); }
    setBusy(null);
  }

  async function checkSource() {
    setError(null);
    const res = await fetch("/api/overlap", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft: docText, source }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error); else setOverlap(d);
  }

  async function exportDocx() {
    const blocks = rows.map((r, i) => ({ id: r.id, kind: r.kind, text: finalText[i] }));
    const res = await fetch("/api/export", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blocks, name: fileName }),
    });
    if (!res.ok) { setError("Export failed"); return; }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName.replace(/\.[^.]+$/, "") + "-inkshift.docx";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const update = (id: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <main>
      <header className="top">
        <div className="brand">
          <span className="logo">Ink<em>shift</em></span>
          <span className="tag">open-source paraphraser</span>
        </div>
        <div className="engine">
          {providers === null ? "checking engines…"
            : providers.length === 0 ? <span className="warn">No LLM configured, see README</span>
            : <>Engines: {[...new Set(providers.map((p) => p.name))].join(" → ")}</>}
        </div>
      </header>

      {!rows.length ? (
        <section className="start">
          <div
            className={`drop ${drag ? "on" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) loadFile(f); }}
            onClick={() => fileRef.current?.click()}
          >
            <strong>Drop a document</strong>
            <span>.docx, .pdf, .txt or .md, up to 10 MB</span>
            <input ref={fileRef} type="file" accept=".docx,.pdf,.txt,.md" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); }} />
          </div>
          <div className="or">or paste text</div>
          <textarea className="paste" value={paste} onChange={(e) => setPaste(e.target.value)}
            placeholder="Paste a few paragraphs here…" />
          <button className="primary" onClick={loadPaste} disabled={!paste.trim()}>Load text</button>
        </section>
      ) : (
        <>
          <nav className="tabs">
            {(["rephrase", "summary", "source"] as Tab[]).map((t) => (
              <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
                {t === "rephrase" ? "Rephrase" : t === "summary" ? "Summarise" : "Source check"}
              </button>
            ))}
            <span className="meta">{fileName} · {words} words · {rows.length} blocks</span>
            <button className="ghost" onClick={() => { setRows([]); setSummary(null); setOverlap(null); setProvider(null); }}>New document</button>
          </nav>

          {tab === "rephrase" && (
            <section className="workspace">
              <aside className="controls">
                <label>Mode</label>
                <div className="chips">
                  {MODES.map(([v, l]) => (
                    <button key={v} className={mode === v ? "on" : ""} onClick={() => setMode(v)}>{l}</button>
                  ))}
                </div>
                <label>English</label>
                <select value={accent} onChange={(e) => setAccent(e.target.value)}>
                  {ACCENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <label>Strength</label>
                <div className="seg">
                  {STRENGTHS.map(([v, l]) => (
                    <button key={v} className={strength === v ? "on" : ""} onClick={() => setStrength(v)}>{l}</button>
                  ))}
                </div>
                <label>Frozen words <small>comma separated, never changed</small></label>
                <input value={frozen} onChange={(e) => setFrozen(e.target.value)} placeholder="e.g. SIMC, brand equity, Kotler" />
                <label>Extra instruction <small>optional</small></label>
                <input value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. write in first person" />
                <button className="primary" onClick={() => rephrase()} disabled={!!busy}>
                  {done ? "Rephrase again" : "Rephrase document"}
                </button>
                <div className="actions">
                  <button onClick={exportDocx} disabled={!!busy}>Download docx</button>
                  <button onClick={() => navigator.clipboard.writeText(docText)}>Copy text</button>
                </div>
                {done > 0 && (
                  <div className="actions">
                    <button onClick={() => setRows((p) => p.map((r) => ({ ...r, accepted: true })))}>Accept all</button>
                    <button onClick={() => setRows((p) => p.map((r) => ({ ...r, accepted: false })))}>Reject all</button>
                  </div>
                )}
                {provider && <p className="small">Last run: {provider}</p>}
              </aside>

              <div className="doc">
                <div className="cols head"><span>Original</span><span>Inkshift</span></div>
                {rows.map((r) => (
                  <div key={r.id} className={`row ${r.kind} ${r.out && !r.accepted ? "rejected" : ""}`}>
                    <div className="cell before">
                      {r.out ? <DiffView before={r.text} after={r.out} side="before" /> : r.text}
                    </div>
                    <div className="cell after">
                      {r.editing ? (
                        <textarea autoFocus defaultValue={r.out ?? r.text}
                          onBlur={(e) => update(r.id, { out: e.target.value, editing: false, accepted: true })} />
                      ) : r.out ? (
                        <DiffView before={r.text} after={r.out} side="after" />
                      ) : (
                        <span className="pending">waiting</span>
                      )}
                      <div className="rowbar">
                        {r.out && <span className="pct">{changeRatio(r.text, r.out)}% changed</span>}
                        {r.out && (
                          <button onClick={() => update(r.id, { accepted: !r.accepted })}>
                            {r.accepted ? "Keep original" : "Use rewrite"}
                          </button>
                        )}
                        <button onClick={() => rephrase(r.id)} disabled={!!busy}>Retry</button>
                        <button onClick={() => update(r.id, { editing: true })}>Edit</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === "summary" && (
            <section className="panel">
              <p>Summarise the current version of the document (your accepted rewrites included).</p>
              <button className="primary" onClick={summarize} disabled={!!busy}>Summarise</button>
              {summary && <pre className="summary">{summary}</pre>}
            </section>
          )}

          {tab === "source" && (
            <section className="panel">
              <p>
                Paste a source you used (an article, a paper, a website). Inkshift highlights passages in your
                document that match it word for word, so you can put them in quotation marks and cite them.
              </p>
              <textarea className="paste" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Paste the source text…" />
              <button className="primary" onClick={checkSource} disabled={!source.trim()}>Check against source</button>
              {overlap && (
                <div className="overlap">
                  <p><strong>{overlap.percent}%</strong> of your document ({overlap.overlapWords} of {overlap.totalWords} words) matches this source word for word.</p>
                  {overlap.spans.length === 0 ? <p>No shared passages of 6 or more words.</p> : (
                    <ol>
                      {overlap.spans.map((s: any, i: number) => (
                        <li key={i}><mark>{s.text}</mark> <small>({s.words} words): quote and cite, or write it in your own words and cite</small></li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {busy && <div className="toast">{busy}</div>}
      {error && <div className="toast err" onClick={() => setError(null)}>{error}</div>}
    </main>
  );
}
