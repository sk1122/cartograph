import { CATALOG_BY_ID } from "@cartograph/catalog";
import type { MapSpec } from "@cartograph/mapspec";
import { pool } from "./db.js";
import { geocodeNamed, WORLD_BBOX, type Bbox } from "./geocode.js";
import { hashMapSpec } from "./util.js";

// Datasets already baked into PMTiles (Phase 0) vs. queried live from PostGIS.
const STATIC_TILED_DATASETS = new Set(["natural_earth_admin0", "natural_earth_rivers", "natural_earth_coastline"]);

const MAX_EVENTS = 5000;

export type TileRef = { datasetId: string; url: string; sourceLayer: string };
export type AttributionEntry = { datasetId: string; attribution: string; license: string };
type FeatureCollection = {
  type: "FeatureCollection";
  features: Array<{ type: "Feature"; geometry: unknown; properties: Record<string, unknown> }>;
};

export type ResolvedPayload = {
  bbox: Bbox;
  tileRefs: TileRef[];
  inlineGeoJSON: Record<string, FeatureCollection>;
  attribution: AttributionEntry[];
  worldviewNotice?: string;
};

async function resolveBbox(spec: MapSpec): Promise<Bbox> {
  if (spec.scope.type === "bbox" && spec.scope.bbox) return spec.scope.bbox as Bbox;
  if (spec.scope.type === "named" && spec.scope.named) {
    return (await geocodeNamed(pool, spec.scope.named)).bbox;
  }
  return WORLD_BBOX;
}

async function queryEvents(
  datasetId: string,
  bbox: Bbox,
  filter: MapSpec["layers"][number]["filter"],
): Promise<FeatureCollection> {
  const conditions = ["dataset_id = $1", "geom && ST_MakeEnvelope($2, $3, $4, $5, 4326)"];
  const params: unknown[] = [datasetId, ...bbox];

  if (filter?.year !== undefined) {
    params.push(filter.year);
    conditions.push(`year = $${params.length}`);
  }
  if (filter?.yearRange) {
    params.push(filter.yearRange[0], filter.yearRange[1]);
    conditions.push(`year BETWEEN $${params.length - 1} AND $${params.length}`);
  }
  // filter.theme has no per-row equivalent on this dataset (themes are
  // catalog-level metadata, not a UCDP column) — intentionally not filtered.

  const { rows } = await pool.query(
    `SELECT id, name, date, year, fatalities, actors, props, ST_AsGeoJSON(geom) AS geom_json
     FROM events
     WHERE ${conditions.join(" AND ")}
     ORDER BY fatalities DESC NULLS LAST
     LIMIT ${MAX_EVENTS}`,
    params,
  );

  return {
    type: "FeatureCollection",
    features: rows.map((r) => ({
      type: "Feature" as const,
      geometry: JSON.parse(r.geom_json),
      properties: { id: r.id, name: r.name, date: r.date, year: r.year, fatalities: r.fatalities, actors: r.actors, ...r.props },
    })),
  };
}

const resolveCache = new Map<string, ResolvedPayload>();

export async function resolveMapSpec(spec: MapSpec): Promise<ResolvedPayload> {
  const cacheKey = hashMapSpec(spec);
  const cached = resolveCache.get(cacheKey);
  if (cached) return cached;

  const bbox = await resolveBbox(spec);
  const tileRefs: TileRef[] = [];
  const inlineGeoJSON: Record<string, FeatureCollection> = {};
  const attributionByDataset = new Map<string, AttributionEntry>();

  for (const layer of spec.layers) {
    const dataset = CATALOG_BY_ID[layer.datasetId];
    if (!dataset) continue; // zod already guarantees this; stay defensive anyway

    if (!attributionByDataset.has(dataset.id)) {
      attributionByDataset.set(dataset.id, {
        datasetId: dataset.id,
        attribution: dataset.license.attribution,
        license: dataset.license.spdx,
      });
    }

    if (STATIC_TILED_DATASETS.has(dataset.id)) {
      tileRefs.push({ datasetId: dataset.id, url: `/tiles/${dataset.id}.pmtiles`, sourceLayer: dataset.id });
    } else {
      inlineGeoJSON[dataset.id] = await queryEvents(dataset.id, bbox, layer.filter);
    }
  }

  const worldviewNotice =
    spec.worldview === "india"
      ? "India worldview requested, but corrected boundary geometry (Kashmir, Arunachal Pradesh) has not been ingested yet — showing default boundaries."
      : undefined;

  const payload: ResolvedPayload = {
    bbox,
    tileRefs,
    inlineGeoJSON,
    attribution: [...attributionByDataset.values()],
    worldviewNotice,
  };
  resolveCache.set(cacheKey, payload);
  return payload;
}
