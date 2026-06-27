export type TileRef = { datasetId: string; url: string; sourceLayer: string };
export type AttributionEntry = { datasetId: string; attribution: string; license: string };

export type GeoJSONFeature = {
  type: "Feature";
  geometry: { type: string; coordinates: number[] };
  properties: Record<string, unknown>;
};

export type FeatureCollection = {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
};

export type HexRow = { h3: string; value: number };

export type ResolvedPayload = {
  bbox: [number, number, number, number];
  tileRefs: TileRef[];
  inlineGeoJSON: Record<string, FeatureCollection>;
  hexData?: Record<string, HexRow[]>;
  attribution: AttributionEntry[];
  worldviewNotice?: string;
};
