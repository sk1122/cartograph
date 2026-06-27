import type { Pool } from "pg";

export type Bbox = [number, number, number, number];

export const WORLD_BBOX: Bbox = [-180, -85, 180, 85];

/**
 * Casual region names the LLM tends to produce, mapped onto Natural Earth's
 * actual CONTINENT/SUBREGION taxonomy. Not exhaustive — falls through to a
 * direct country-name match, then to the whole world.
 */
const REGION_ALIASES: Record<string, { continent?: string[]; subregion?: string[] }> = {
  africa: { continent: ["Africa"] },
  asia: { continent: ["Asia"] },
  europe: { continent: ["Europe"] },
  oceania: { continent: ["Oceania"] },
  "north america": { continent: ["North America"] },
  "south america": { continent: ["South America"] },
  "south asia": { subregion: ["Southern Asia"] },
  "southern asia": { subregion: ["Southern Asia"] },
  "middle east": { subregion: ["Western Asia"] },
  "southeast asia": { subregion: ["South-Eastern Asia"] },
  "south-east asia": { subregion: ["South-Eastern Asia"] },
  "east asia": { subregion: ["Eastern Asia"] },
  "eastern asia": { subregion: ["Eastern Asia"] },
  "central asia": { subregion: ["Central Asia"] },
  "sub-saharan africa": {
    subregion: ["Eastern Africa", "Middle Africa", "Southern Africa", "Western Africa"],
  },
  "north africa": { subregion: ["Northern Africa"] },
  "west africa": { subregion: ["Western Africa"] },
  "east africa": { subregion: ["Eastern Africa"] },
  "southern africa": { subregion: ["Southern Africa"] },
  caribbean: { subregion: ["Caribbean"] },
  "central america": { subregion: ["Central America"] },
};

const WORLD_NAMES = new Set(["world", "the world", "global", "earth", "globe"]);

// Small padding so a single small country isn't framed edge-to-edge.
function pad(bbox: Bbox, fraction = 0.08): Bbox {
  const [xmin, ymin, xmax, ymax] = bbox;
  const dx = (xmax - xmin) * fraction || 1;
  const dy = (ymax - ymin) * fraction || 1;
  return [
    Math.max(xmin - dx, -180),
    Math.max(ymin - dy, -85),
    Math.min(xmax + dx, 180),
    Math.min(ymax + dy, 85),
  ];
}

async function envelopeFor(pool: Pool, where: string, params: unknown[]): Promise<Bbox | null> {
  const { rows } = await pool.query(
    `SELECT ST_XMin(e) AS xmin, ST_YMin(e) AS ymin, ST_XMax(e) AS xmax, ST_YMax(e) AS ymax
     FROM (
       SELECT ST_Envelope(ST_Union(geom)) AS e
       FROM regions
       WHERE dataset_id = 'natural_earth_admin0' AND ${where}
     ) s`,
    params,
  );
  const row = rows[0];
  if (!row || row.xmin === null) return null;
  return [row.xmin, row.ymin, row.xmax, row.ymax];
}

/** Resolve a free-text place name (as the LLM produces in scope.named) to a bbox. */
export async function geocodeNamed(pool: Pool, named: string): Promise<{ bbox: Bbox; matched: string }> {
  const key = named.trim().toLowerCase();

  if (WORLD_NAMES.has(key)) {
    return { bbox: WORLD_BBOX, matched: "world" };
  }

  const alias = REGION_ALIASES[key];
  if (alias?.continent) {
    const bbox = await envelopeFor(pool, "props->>'CONTINENT' = ANY($1)", [alias.continent]);
    if (bbox) return { bbox: pad(bbox), matched: `continent:${alias.continent.join("/")}` };
  }
  if (alias?.subregion) {
    const bbox = await envelopeFor(pool, "props->>'SUBREGION' = ANY($1)", [alias.subregion]);
    if (bbox) return { bbox: pad(bbox), matched: `subregion:${alias.subregion.join("/")}` };
  }

  // Fall through: try a direct country-name match.
  const countryBbox = await envelopeFor(pool, "name ILIKE $1", [named.trim()]);
  if (countryBbox) return { bbox: pad(countryBbox), matched: `country:${named.trim()}` };

  // No match — better to show the whole world than to silently render nothing.
  return { bbox: WORLD_BBOX, matched: "fallback:world" };
}
