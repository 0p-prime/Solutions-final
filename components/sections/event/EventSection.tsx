import type { ReactNode } from "react";

/** One content block of the event page: a plain headline and its content. */
export function EventSection({
  id,
  title,
  icon,
  children,
}: {
  id: string;
  title: string;
  /** Optional decorative mark before the title (e.g. the suit pip). */
  icon?: ReactNode;
  children: ReactNode;
}) {
  const headingId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={headingId} className="scroll-mt-28">
      <h2
        id={headingId}
        className="flex items-center gap-2.5 headline text-h3 text-paper-100"
      >
        {icon}
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}
