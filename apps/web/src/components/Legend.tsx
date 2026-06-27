import type { LegendEntry } from "../renderMapSpec.js";

export function Legend({ entries }: { entries: LegendEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="absolute bottom-6 left-4 rounded-md bg-white/90 px-3 py-2 text-xs text-slate-800 shadow-md backdrop-blur">
      <ul className="space-y-1">
        {entries.map((entry) => (
          <li key={entry.datasetId} className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: entry.color }} />
            <span>{entry.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
