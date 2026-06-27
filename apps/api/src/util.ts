import { createHash } from "node:crypto";

/**
 * OpenAI strict mode has no "optional" — an omitted field is represented as
 * an explicit `null`. The shared zod schema uses plain `.optional()`
 * (undefined-only), so drop null-valued keys before validating, turning
 * "explicit null" back into "absent key".
 */
export function stripNulls<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(stripNulls) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === null) continue;
      out[k] = stripNulls(v);
    }
    return out as T;
  }
  return value;
}

export function normalizePrompt(prompt: string): string {
  return prompt.trim().toLowerCase().replace(/\s+/g, " ");
}

export function hashPrompt(prompt: string): string {
  return createHash("sha256").update(normalizePrompt(prompt)).digest("hex");
}

/** Deterministic stringify (sorted keys) so equal objects always hash the same. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function hashMapSpec(spec: unknown): string {
  return createHash("sha256").update(stableStringify(spec)).digest("hex");
}
