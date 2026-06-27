import { CATALOG_BY_ID } from "@cartograph/catalog";
import { PALETTE_COLORS, type MapSpec, type Palette } from "@cartograph/mapspec";
import { H3HexagonLayer } from "@deck.gl/geo-layers";
import { HeatmapLayer } from "@deck.gl/aggregation-layers";
import { ScatterplotLayer } from "@deck.gl/layers";
import type { Layer } from "@deck.gl/core";
import type { LayerSpecification, SourceSpecification } from "maplibre-gl";
import type { FeatureCollection, GeoJSONFeature, ResolvedPayload } from "./types.js";

// No external basemap provider (no Mapbox dependency) — these are a flat
// background tint behind our own physical layers, not a full raster/vector
// basemap style.
const BASEMAP_BACKGROUND: Record<MapSpec["basemap"], string> = {
  light: "#f4f1ea",
  dark: "#0b1d3a",
  terrain: "#e7e2c9",
  blank: "#ffffff",
};

export type LegendEntry = {
  datasetId: string;
  label: string;
  render: string;
  color: string;
};

export type RenderResult = {
  sources: Record<string, SourceSpecification>;
  maplibreLayers: LayerSpecification[];
  deckLayers: Layer[];
  legend: LegendEntry[];
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const value = Number.parseInt(clean, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function paletteColor(palette: string | undefined, fallback: string, index = 0): string {
  const colors = palette ? PALETTE_COLORS[palette as Palette] : undefined;
  return colors ? colors[index % colors.length] : fallback;
}

function getCoordinates(feature: GeoJSONFeature): [number, number] {
  const [x, y] = feature.geometry.coordinates;
  return [x, y];
}

/**
 * Pure: MapSpec + resolved data in, MapLibre style fragments + deck.gl layers
 * out. No map instance touched here — the caller owns the actual
 * maplibregl.Map and deck.gl overlay lifecycle.
 */
export function renderMapSpec(spec: MapSpec, resolved: ResolvedPayload): RenderResult {
  const maplibreLayers: LayerSpecification[] = [
    { id: "background", type: "background", paint: { "background-color": BASEMAP_BACKGROUND[spec.basemap] } },
  ];
  const sources: Record<string, SourceSpecification> = {};
  const deckLayers: Layer[] = [];
  const legend: LegendEntry[] = [];

  spec.layers.forEach((layer, i) => {
    const dataset = CATALOG_BY_ID[layer.datasetId];
    const tileRef = resolved.tileRefs.find((t) => t.datasetId === layer.datasetId);
    const inline: FeatureCollection | undefined = resolved.inlineGeoJSON[layer.datasetId];
    const sourceId = `${layer.datasetId}-${i}`;
    const baseColor = layer.style?.color ?? paletteColor(layer.style?.palette, "#4fb6e8", i);

    switch (layer.render) {
      case "fill":
      case "choropleth":
      case "line": {
        if (tileRef) {
          sources[sourceId] = { type: "vector", url: `pmtiles://${tileRef.url}` };
        } else if (inline) {
          sources[sourceId] = { type: "geojson", data: inline as unknown as GeoJSON.FeatureCollection };
        } else {
          return; // nothing resolved for this layer — skip rather than render broken
        }

        const sourceLayerProp = tileRef ? { "source-layer": tileRef.sourceLayer } : {};

        if (layer.render === "line") {
          maplibreLayers.push({
            id: `${sourceId}-line`,
            type: "line",
            source: sourceId,
            ...sourceLayerProp,
            paint: {
              "line-color": baseColor,
              "line-width": 1,
              "line-opacity": layer.style?.opacity ?? 1,
            },
          } as LayerSpecification);
        } else {
          const palette = layer.style?.palette ?? "sequential";
          const ramp = PALETTE_COLORS[palette];
          const fillColor = layer.style?.sizeBy
            ? ([
                "interpolate",
                ["linear"],
                ["coalesce", ["to-number", ["get", layer.style.sizeBy]], 0],
                0,
                ramp[0],
                1_000_000,
                ramp[ramp.length - 1],
              ] as unknown as string)
            : baseColor;

          maplibreLayers.push({
            id: `${sourceId}-fill`,
            type: "fill",
            source: sourceId,
            ...sourceLayerProp,
            paint: {
              "fill-color": fillColor,
              "fill-opacity": layer.style?.opacity ?? 0.85,
              "fill-outline-color": "#1b2a41",
            },
          } as LayerSpecification);
        }
        break;
      }

      case "points": {
        if (!inline) return;
        const sizeBy = layer.style?.sizeBy;
        deckLayers.push(
          new ScatterplotLayer({
            id: sourceId,
            data: inline.features,
            getPosition: getCoordinates,
            getRadius: sizeBy
              ? (f: GeoJSONFeature) => Math.sqrt(Math.max(Number(f.properties[sizeBy]) || 1, 1)) * 300
              : 5000,
            radiusUnits: "meters",
            getFillColor: hexToRgb(baseColor),
            opacity: layer.style?.opacity ?? 0.7,
            pickable: true,
          }),
        );
        break;
      }

      case "heatmap": {
        if (!inline) return;
        const sizeBy = layer.style?.sizeBy;
        deckLayers.push(
          new HeatmapLayer({
            id: sourceId,
            data: inline.features,
            getPosition: getCoordinates,
            getWeight: sizeBy ? (f: GeoJSONFeature) => Number(f.properties[sizeBy]) || 1 : 1,
            radiusPixels: 40,
            opacity: layer.style?.opacity ?? 0.8,
          }),
        );
        break;
      }

      case "hexbin": {
        // No hexes-shaped dataset is ingested yet (Kontur population lands
        // in a later phase) — wired up so it lights up the moment one is.
        const hexRows = resolved.hexData?.[layer.datasetId];
        if (!hexRows || hexRows.length === 0) return;
        const color = hexToRgb(paletteColor(layer.style?.palette, baseColor));
        deckLayers.push(
          new H3HexagonLayer({
            id: sourceId,
            data: hexRows,
            getHexagon: (d) => d.h3,
            getFillColor: () => color,
            getElevation: (d) => d.value,
            opacity: layer.style?.opacity ?? 0.7,
            pickable: true,
          }),
        );
        break;
      }
    }

    legend.push({
      datasetId: layer.datasetId,
      label: dataset?.label ?? layer.datasetId,
      render: layer.render,
      color: baseColor,
    });
  });

  return { sources, maplibreLayers, deckLayers, legend };
}
