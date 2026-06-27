import type { AttributionEntry } from "../types.js";

export function Attribution({ entries, worldviewNotice }: { entries: AttributionEntry[]; worldviewNotice?: string }) {
  if (entries.length === 0 && !worldviewNotice) return null;
  return (
    <div className="absolute bottom-0 right-0 max-w-md rounded-tl-md bg-white/85 px-3 py-1.5 text-[11px] leading-snug text-slate-700 backdrop-blur">
      {entries.map((e) => e.attribution).join(" · ")}
      {worldviewNotice ? <div className="mt-0.5 text-amber-700">{worldviewNotice}</div> : null}
    </div>
  );
}
