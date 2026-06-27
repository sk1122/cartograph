import type { MapSpec } from "@cartograph/mapspec";
import { MapboxOverlay } from "@deck.gl/mapbox";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Protocol } from "pmtiles";
import { useEffect, useRef } from "react";
import { renderMapSpec, type LegendEntry } from "../renderMapSpec.js";
import type { ResolvedPayload } from "../types.js";

let protocolRegistered = false;
function ensurePmtilesProtocol() {
  if (protocolRegistered) return;
  const protocol = new Protocol();
  maplibregl.addProtocol("pmtiles", protocol.tile);
  protocolRegistered = true;
}

type Props = {
  spec: MapSpec;
  resolved: ResolvedPayload;
  onLegend: (legend: LegendEntry[]) => void;
};

export function MapCanvas({ spec, resolved, onLegend }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ensurePmtilesProtocol();
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      bounds: resolved.bbox,
      fitBoundsOptions: { padding: 24 },
      attributionControl: false,
    });

    const overlay = new MapboxOverlay({ layers: [] });
    map.addControl(overlay as unknown as maplibregl.IControl);

    const applyRender = () => {
      const { sources, maplibreLayers, deckLayers, legend } = renderMapSpec(spec, resolved);
      for (const [id, source] of Object.entries(sources)) {
        if (!map.getSource(id)) map.addSource(id, source);
      }
      for (const layer of maplibreLayers) {
        if (!map.getLayer(layer.id)) map.addLayer(layer);
      }
      overlay.setProps({ layers: deckLayers });
      onLegend(legend);
    };

    // Some embedded preview surfaces lay out the container after MapLibre
    // reads its initial size. That leaves the canvas blank until something
    // forces a resize (seen first in the Phase 0 PMTiles test page) — but it
    // also means the constructor's `bounds` option fit against a 0x0 box, so
    // resize() alone isn't enough; the bounds fit has to be redone too.
    const refit = () => {
      map.resize();
      map.fitBounds(resolved.bbox, { padding: 24, animate: false });
      map.triggerRepaint();
    };
    map.on("load", () => {
      applyRender();
      refit();
      requestAnimationFrame(refit);
    });
    const fallback = setTimeout(refit, 300);

    return () => {
      clearTimeout(fallback);
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, resolved]);

  return <div ref={containerRef} className="absolute inset-0" />;
}
