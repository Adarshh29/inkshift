# Inkshift

Open-source document paraphraser for students and writers. Upload a whole document, pick how you want it rephrased, review every change side by side, and download a clean .docx. It runs on free LLM tiers, or fully offline with Ollama.

## Features

- **Upload** .docx, .pdf, .txt or .md (10 MB), or paste text. Headings and bullet lists keep their structure.
- **Nine modes:** Standard, Fluency, Formal, Academic, Simple, Casual, Creative, Shorten, Expand.
- **Five Englishes:** US, UK, Indian, Australian, Canadian (spelling, vocabulary, date and number style).
- **Strength slider:** Light (fix phrasing only) → Strong (rewrite each paragraph from its points).
- **Frozen words** that are never changed (names, course terms, brand names), plus an optional extra instruction.
- **Fact lock:** numbers, dates, names, quotes, citations and URLs are copied exactly.
- **Review:** word-level diff for every paragraph; keep original or use the rewrite, retry one paragraph, or edit it by hand.
- **Summarise** the current version into a paragraph and key points.
- **Source check:** paste an article or paper you used, and Inkshift highlights passages in your text that match it word for word (6+ word shingle matching, the same core technique plagiarism checkers use), so you can quote and cite them.
- **Export** to .docx or copy the text.

## Free engines

Inkshift speaks the OpenAI chat format to every provider and fails over automatically when one hits its rate limit.

| Provider | Default model | Get a key |
|---|---|---|
| Groq | `llama-3.3-70b-versatile` | https://console.groq.com/keys |
| Google Gemini | `gemini-flash-latest` | https://aistudio.google.com/apikey |
| OpenRouter (free models) | `meta-llama/llama-3.3-70b-instruct:free` | https://openrouter.ai/keys |
| Ollama (local, unlimited) | `qwen3:8b` | https://ollama.com |

Free-tier limits change often (Groq and Gemini have both cut theirs), so add two keys if you can, and use Ollama for heavy use. Long documents are sent in ~900-word chunks to keep request counts low.

## Run it

```bash
git clone https://github.com/Adarshh29/inkshift
cd inkshift
npm install
cp .env.example .env.local   # add at least one key, or run Ollama
npm run dev                  # http://localhost:3000
```

Ollama only:

```bash
ollama pull qwen3:8b
npm run dev
```

## Deploy

Works on Vercel as-is: import the repo and add the keys as environment variables. Rephrase requests run one chunk per call, so they stay inside serverless time limits.

## How it works

```
app/
  page.tsx              UI: upload, controls, diff review, summary, source check
  api/parse             docx (mammoth) / pdf (unpdf) / txt → blocks
  api/rephrase          one chunk → LLM → blocks, with markers to keep alignment
  api/summarize         summary + key points
  api/overlap           k-word shingle matching against a pasted source
  api/export            blocks → .docx (docx)
  api/providers         which engines are configured
lib/
  llm.ts                provider chain with retry and failover
  prompts.ts            modes, dialects, strength, fact-lock rules
  doc.ts                block model, chunking, docx/text parsing helpers
  overlap.ts            shingle hashing and span merging
components/DiffView.tsx word-level diff
```

## Roadmap

- Keep inline formatting (bold, italics) and tables through docx round-trip
- Synonym picker: click a word to see alternatives
- Grammar check mode with inline suggestions
- Citation generator (APA / MLA / Harvard) from a URL or DOI
- Voice profile: paste a sample of your writing and match its style
- Browser extension

## Using it responsibly

Inkshift helps you say things more clearly. It does not do your thinking for you, and rephrasing someone else's ideas still requires a citation. If your course allows AI assistance, disclose it the way your institution asks.

## License

MIT
