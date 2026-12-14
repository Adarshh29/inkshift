// Free-first LLM layer. Every provider speaks the OpenAI chat-completions format,
// so one client covers all of them. Providers are tried in order; on a rate limit
// or server error we fall through to the next one.

export type Provider = {
  id: string;
  name: string;
  baseUrl: string;
  apiKey?: string;
  model: string;
};

function env(name: string) {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

export function configuredProviders(): Provider[] {
  const all: (Provider & { needsKey: boolean })[] = [
    {
      id: "groq",
      name: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: env("GROQ_API_KEY"),
      model: env("GROQ_MODEL") ?? "llama-3.3-70b-versatile",
      needsKey: true,
    },
    {
      id: "gemini",
      name: "Google Gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: env("GEMINI_API_KEY"),
      // Comma-separated models are tried in order (Flash-Lite has its own capacity
      // and often answers when Flash returns 503 "high demand").
      model: env("GEMINI_MODEL") ?? "gemini-flash-latest,gemini-flash-lite-latest",
      needsKey: true,
    },
    {
      id: "openrouter",
      name: "OpenRouter (free models)",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: env("OPENROUTER_API_KEY"),
      model: env("OPENROUTER_MODEL") ?? "meta-llama/llama-3.3-70b-instruct:free",
      needsKey: true,
    },
    {
      id: "ollama",
      name: "Ollama (local)",
      baseUrl: (env("OLLAMA_BASE_URL") ?? "http://localhost:11434") + "/v1",
      apiKey: "ollama",
      model: env("OLLAMA_MODEL") ?? "qwen3:8b",
      needsKey: false,
    },
  ];

  const order = (env("LLM_ORDER") ?? "groq,gemini,openrouter,ollama")
    .split(",")
    .map((s) => s.trim());
  // On a cloud host (Vercel etc.) there is no local Ollama unless a URL is given.
  const disableOllama =
    env("DISABLE_OLLAMA") === "1" || (!!process.env.VERCEL && !env("OLLAMA_BASE_URL"));

  return order
    .map((id) => all.find((p) => p.id === id))
    .filter((p): p is Provider & { needsKey: boolean } => !!p)
    .filter((p) => (p.needsKey ? !!p.apiKey : !(p.id === "ollama" && disableOllama)))
    .flatMap(({ needsKey: _n, ...p }) =>
      p.model
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean)
        .map((model) => ({ ...p, model }))
    );
}

export class LLMError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callOnce(p: Provider, system: string, user: string, temperature: number) {
  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${p.apiKey}`,
      ...(p.id === "openrouter"
        ? { "HTTP-Referer": "https://github.com/inkshift", "X-Title": "Inkshift" }
        : {}),
    },
    body: JSON.stringify({
      model: p.model,
      temperature,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new LLMError(`${p.name} ${res.status}: ${body.slice(0, 300)}`);
    (err as any).status = res.status;
    throw err;
  }
  const json = await res.json();
  let text: string = json?.choices?.[0]?.message?.content ?? "";
  // Reasoning models (qwen3, gpt-oss) may include a think block; drop it.
  text = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  if (!text) throw new LLMError(`${p.name} returned an empty response`);
  return text;
}

export async function complete(
  system: string,
  user: string,
  opts: { temperature?: number } = {}
): Promise<{ text: string; provider: string }> {
  const providers = configuredProviders();
  if (!providers.length) {
    throw new LLMError(
      "No LLM provider configured. Add a free GROQ_API_KEY, GEMINI_API_KEY or OPENROUTER_API_KEY to .env.local, or run Ollama locally."
    );
  }
  const errors: string[] = [];
  for (const p of providers) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const text = await callOnce(p, system, user, opts.temperature ?? 0.7);
        return { text, provider: `${p.name} · ${p.model}` };
      } catch (e: any) {
        const status = e?.status as number | undefined;
        errors.push(e?.message ?? String(e));
        // One quick retry on 429/5xx, then move to the next provider.
        if (attempt === 0 && status && (status === 429 || status >= 500)) {
          await sleep(1500);
          continue;
        }
        break;
      }
    }
  }
  throw new LLMError("All providers failed:\n" + errors.join("\n"));
}
