import type { ReactNode } from "react";

/** Standard content wrapper for inner pages: clears the fixed nav, max width, gutters. */
export function PageMain({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <main
      className={`mx-auto w-full max-w-content px-5 pt-28 pb-section-sm md:px-10 md:pt-40 md:pb-section-md ${className}`}
    >
      {children}
    </main>
  );
}
