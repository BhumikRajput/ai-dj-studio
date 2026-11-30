export function AiDjPreviewBar({ message }) {
  if (!message) return null;

  return (
    <aside className="ai-dj-preview-bar mb-4 flex shrink-0 items-start gap-3" aria-live="polite">
      <span
        aria-hidden
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/20 text-sm"
      >
        ✨
      </span>
      <div className="min-w-0">
        <p className="label-caps text-violet-300/90">AI segue preview</p>
        <p className="ai-dj-preview-text mt-1 text-sm leading-snug text-violet-100">{message}</p>
      </div>
    </aside>
  );
}
