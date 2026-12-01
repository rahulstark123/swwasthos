import "server-only";

/**
 * Calls the Groq chat API. Tries the main key first and the fallback key if the first attempt fails
 * (rate limit, outage, or an expired key). Keys and the model come from the server environment only.
 * Nothing here logs the prompt or the keys.
 */

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 20000;
const DEFAULT_MODEL = "openai/gpt-oss-20b";

export type ModelMessage = { role: "system" | "user"; content: string };
export type ModelReply = { ok: true; text: string; tokens: number } | { ok: false };

async function ask(key: string, messages: ModelMessage[], model: string): Promise<ModelReply> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    // gpt-oss models think before they answer. Low effort keeps that short; the budget leaves room for the reply.
    body: JSON.stringify({ model, messages, temperature: 0.2, max_tokens: 1200, reasoning_effort: "low" }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) return { ok: false };
  const body = (await res.json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[]; usage?: { total_tokens?: number } } | null;
  const text = body?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || text.trim() === "") return { ok: false };
  return { ok: true, text: text.trim(), tokens: Number(body?.usage?.total_tokens ?? 0) };
}

export async function askModel(messages: ModelMessage[]): Promise<ModelReply> {
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL;
  const keys = [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_FALLBACK].filter((k): k is string => Boolean(k && k.trim()));
  for (const key of keys) {
    try {
      const reply = await ask(key, messages, model);
      if (reply.ok) return reply;
    } catch {
      // Network error or timeout: try the next key.
    }
  }
  return { ok: false };
}
