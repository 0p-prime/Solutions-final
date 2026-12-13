/**
 * Dev-only marker for content the club has not confirmed (`placeholder: true` in data/,
 * doc 06). Renders nothing in production builds, so placeholders never look "official".
 */
export function PlaceholderBadge({ className = "" }: { className?: string }) {
  if (process.env.NODE_ENV === "production") return null;
  return (
    <span
      className={`inline-flex items-center rounded-full bg-gold-400/12 px-2 py-0.5 text-[11px] font-medium text-gold-400 ${className}`}
      title="Placeholder: not confirmed by the club (docs/09)"
    >
      Placeholder
    </span>
  );
}
