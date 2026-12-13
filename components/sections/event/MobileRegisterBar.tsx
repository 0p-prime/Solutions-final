"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Fixed bottom bar for small screens (hidden from lg up, where the panel is sticky).
 * It steps aside while the inline panel's Register button is on screen and once the
 * end of the page content is reached, so it never doubles up or covers the footer.
 * Without JS it simply stays visible.
 */
export function MobileRegisterBar({
  children,
  registerId,
  endId,
}: {
  children: ReactNode;
  /** id of the inline panel's Register block. */
  registerId: string;
  /** id of an element marking the end of the page content. */
  endId: string;
}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const register = document.getElementById(registerId);
    const end = document.getElementById(endId);
    if (!register || !end || typeof IntersectionObserver === "undefined") return;
    let registerVisible = false;
    let pastEnd = false;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === register) registerVisible = e.isIntersecting;
        // The end marker is visible or already scrolled above the viewport.
        if (e.target === end) pastEnd = e.isIntersecting || e.boundingClientRect.top < 0;
      }
      setHidden(registerVisible || pastEnd);
    });
    io.observe(register);
    io.observe(end);
    return () => io.disconnect();
  }, [registerId, endId]);

  return (
    <div
      inert={hidden}
      aria-hidden={hidden || undefined}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-ink-700 bg-ink-950/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm transition-transform duration-300 ease-(--ease-settle) motion-reduce:transition-none lg:hidden ${
        hidden ? "translate-y-full" : "translate-y-0"
      }`}
    >
      {children}
    </div>
  );
}
