import { validateMapSpec, type MapSpec } from "@cartograph/mapspec";
import { getCached, setCached } from "./cache.js";
import { buildMapSpecJsonSchema } from "./jsonSchema.js";
import { callModel } from "./llm.js";
import { buildSystemPrompt } from "./systemPrompt.js";
import { hashPrompt, stripNulls } from "./util.js";

const schema = buildMapSpecJsonSchema();
const systemPrompt = buildSystemPrompt();

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type GenerateResult =
  | { ok: true; mapSpec: MapSpec; cached: boolean }
  | { ok: false; error: string; details?: unknown };

/**
 * Prompt -> validated MapSpec, with one retry: if the model's structured
 * output fails zod validation (e.g. a render/shape mismatch the JSON schema
 * itself can't express), the error is fed back to the model once. A second
 * failure is returned as a graceful error, never silently patched.
 */
export async function generateMapSpec(prompt: string): Promise<GenerateResult> {
  const cacheKey = hashPrompt(prompt);
  const cached = getCached(cacheKey);
  if (cached) return { ok: true, mapSpec: cached, cached: true };

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: prompt },
  ];

  for (let attempt = 0; attempt < 2; attempt++) {
    let raw: unknown;
    try {
      raw = await callModel(messages, schema);
    } catch (err) {
      return { ok: false, error: "LLM call failed", details: err instanceof Error ? err.message : String(err) };
    }

    const result = validateMapSpec(stripNulls(raw));
    if (result.success) {
      setCached(cacheKey, result.data);
      return { ok: true, mapSpec: result.data, cached: false };
    }

    if (attempt === 0) {
      messages.push({ role: "assistant", content: JSON.stringify(raw) });
      messages.push({
        role: "user",
        content: `That MapSpec failed validation:\n${JSON.stringify(result.error.issues, null, 2)}\nReturn a corrected MapSpec that fixes every issue above.`,
      });
    } else {
      return { ok: false, error: "MapSpec failed validation after retry", details: result.error.issues };
    }
  }

  // unreachable: the loop above always returns within its 2 iterations
  throw new Error("generateMapSpec: exhausted retries without returning");
}
