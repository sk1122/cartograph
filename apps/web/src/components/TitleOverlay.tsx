export function TitleOverlay({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="absolute left-4 top-4 max-w-lg rounded-md bg-white/90 px-4 py-3 shadow-md backdrop-blur">
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      {subtitle ? <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p> : null}
    </div>
  );
}
