import type { MapSpec } from "@cartograph/mapspec";

/**
 * In-memory cache from normalized-prompt hash to the resulting MapSpec.
 * Good enough for local dev with a single process; swap for Redis/Postgres
 * before this needs to survive a restart or be shared across instances.
 */
const cache = new Map<string, MapSpec>();

export function getCached(key: string): MapSpec | undefined {
  return cache.get(key);
}

export function setCached(key: string, spec: MapSpec): void {
  cache.set(key, spec);
}
