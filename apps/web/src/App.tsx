import type { MapSpec } from "@cartograph/mapspec";
import { useState } from "react";
import { Attribution } from "./components/Attribution.js";
import { Legend } from "./components/Legend.js";
import { MapCanvas } from "./components/MapCanvas.js";
import { TitleOverlay } from "./components/TitleOverlay.js";
import type { LegendEntry } from "./renderMapSpec.js";
import type { ResolvedPayload } from "./types.js";

const EXAMPLE_SPEC = {
  version: 1,
  title: "Rivers and Coastlines of the World",
  worldview: "default",
  scope: { type: "bbox", bbox: [-180, -85, 180, 85] },
  basemap: "dark",
  layers: [
    { datasetId: "natural_earth_rivers", render: "line", style: { color: "#4fb6e8" } },
    { datasetId: "natural_earth_coastline", render: "line", style: { color: "#98c1d9" } },
  ],
};

type Rendered = { spec: MapSpec; resolved: ResolvedPayload };

export default function App() {
  const [input, setInput] = useState(JSON.stringify(EXAMPLE_SPEC, null, 2));
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const [legend, setLegend] = useState<LegendEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRender() {
    setError(null);
    setLoading(true);
    try {
      const mapSpec = JSON.parse(input);
      const res = await fetch("/api/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mapSpec }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(`${body.error}\n${JSON.stringify(body.details, null, 2)}`);
        return;
      }
      setRendered({ spec: body.mapSpec, resolved: body });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full w-full">
      <aside className="flex w-96 flex-col gap-3 border-r border-slate-200 bg-slate-50 p-4">
        <h2 className="text-sm font-semibold text-slate-700">Paste a MapSpec</h2>
        <textarea
          className="flex-1 rounded-md border border-slate-300 bg-white p-2 font-mono text-xs"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
        />
        <button
          onClick={handleRender}
          disabled={loading}
          className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? "Rendering..." : "Render Map"}
        </button>
        {error ? <pre className="whitespace-pre-wrap text-xs text-red-600">{error}</pre> : null}
      </aside>

      <main className="relative flex-1">
        {rendered ? (
          <>
            <MapCanvas spec={rendered.spec} resolved={rendered.resolved} onLegend={setLegend} />
            <TitleOverlay title={rendered.spec.title} subtitle={rendered.spec.subtitle} />
            <Legend entries={legend} />
            <Attribution entries={rendered.resolved.attribution} worldviewNotice={rendered.resolved.worldviewNotice} />
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-slate-400">
            Paste a MapSpec and click Render Map
          </div>
        )}
      </main>
    </div>
  );
}
