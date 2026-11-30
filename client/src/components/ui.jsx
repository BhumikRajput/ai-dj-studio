export function Shell({ children }) {
  return <div className="min-h-dvh">{children}</div>;
}

export function Panel({ children, className = "" }) {
  return <div className={`glass ${className}`}>{children}</div>;
}

export function BrandMark({ compact, subtitle, className = "" }) {
  return (
    <div className={className}>
      <div className="flex items-center justify-center gap-3">
        <span
          className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 font-bold text-white shadow-lg shadow-violet-900/50 ${
            compact ? "h-9 w-9 text-sm" : "h-12 w-12 text-lg"
          }`}
        >
          ♫
        </span>
        <div className={compact ? "" : "text-left"}>
          <h1 className={`font-bold tracking-tight text-white ${compact ? "text-lg" : "text-2xl"}`}>
            AI DJ Studio
          </h1>
          {!compact && subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
}

export function RoleBadge({ role }) {
  const label = typeof role === "string" ? role.replace(/_/g, " ") : role;
  return (
    <span className="inline-flex shrink-0 items-center rounded-md bg-violet-500/20 px-2 py-0.5 text-xs font-medium capitalize text-violet-200 ring-1 ring-violet-500/30">
      {label}
    </span>
  );
}

export function Tag({ children }) {
  return (
    <span className="rounded-lg bg-black/30 px-2.5 py-1 text-xs font-medium text-slate-300 ring-1 ring-white/10">
      {children}
    </span>
  );
}

export function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm text-slate-300">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      {children}
    </label>
  );
}

export function Alert({ tone, children }) {
  const isError = tone === "error";
  const styles = isError
    ? "border-rose-500/30 bg-rose-500/10 text-rose-100"
    : "border-white/10 bg-white/5 text-slate-300";
  return (
    <p
      className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${styles}`}
      role={isError ? "alert" : "status"}
    >
      {isError && (
        <span aria-hidden className="mt-px text-rose-300">
          ⚠
        </span>
      )}
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

export function SectionBlock({ title, children, className = "" }) {
  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      {title ? <h2 className="mb-3 shrink-0 text-base font-semibold text-white">{title}</h2> : null}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
