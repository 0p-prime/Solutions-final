/**
 * Dev-only marker for content the club has not confirmed (`placeholder: true` in data/,
 * doc 06). Renders nothing in production builds, so placeholders never look "official".
 */
export function PlaceholderBadge({ className = "" }: { className?: string }) {
  if (process.env.NODE_ENV === "production") return null;
  return (
    <span
      className={`inline-flex items-center border border-dashed border-gold-400/60 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.12em] text-gold-400 uppercase ${className}`}
      title="Placeholder: not confirmed by the club (docs/09)"
    >
      placeholder
    </span>
  );
}
