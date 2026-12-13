import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface SectionHeaderProps {
  /**
   * Kept for the data/pages that still pass it; not rendered. The redesign (docs/10,
   * 2026-12-13) dropped eyebrow labels above headings.
   */
  label?: string;
  title: string;
  /** Not rendered any more (the kanji watermark was retired with the redesign). */
  kanji?: string;
  /** "h1" for a page's main heading, "h2" for sections. */
  as?: "h1" | "h2";
  align?: "left" | "center";
  /** Intro paragraph(s) under the headline. */
  children?: ReactNode;
  className?: string;
}

/** Headline plus an optional intro paragraph, in the UI face, Apple-style: no decoration. */
export function SectionHeader({
  title,
  as: Heading = "h2",
  align = "left",
  children,
  className,
}: SectionHeaderProps) {
  const center = align === "center";
  return (
    <header className={cn(center && "mx-auto text-center", className)}>
      <Heading
        className={cn(
          "headline text-balance text-paper-100",
          Heading === "h2" ? "text-h2" : "text-h1",
          center && "mx-auto",
          "max-w-[18ch]",
        )}
      >
        {title}
      </Heading>
      {children && (
        <div
          className={cn(
            "mt-5 max-w-[38rem] text-lead text-pretty text-ash-400",
            center && "mx-auto",
          )}
        >
          {children}
        </div>
      )}
    </header>
  );
}
