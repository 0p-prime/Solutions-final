"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";
import { duration, ease } from "@/lib/motion";
import { useLenis } from "@/lib/smooth-scroll";
import { Button, Seal, SoundToggle } from "@/components/ui";

export interface NavLink {
  href: string;
  label: string;
}

interface NavProps {
  links: NavLink[];
  registerUrl: string;
  /** Accessible home-link label, e.g. "Solutions 2K27 home". */
  homeLabel: string;
}

const SCROLL_AT = 24;

function subscribeScroll(cb: () => void) {
  window.addEventListener("scroll", cb, { passive: true });
  return () => window.removeEventListener("scroll", cb);
}
const getScrolled = () => window.scrollY > SCROLL_AT;

/** Leading edge of the diagonal slash, p in 0..1. */
function slashPolygon(p: number) {
  const edge = p * 130;
  return `polygon(0 0, ${edge}% 0, ${edge - 30}% 100%, 0 100%)`;
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Top bar. Transparent over the hero, solid ink-900 with a hairline once scrolled.
 * Mobile: full-screen menu that opens with a diagonal red slash, traps focus, Esc closes.
 */
export function Nav({ links, registerUrl, homeLabel }: NavProps) {
  const pathname = usePathname();
  const scrolled = useSyncExternalStore(subscribeScroll, getScrolled, () => false);
  const [open, setOpen] = useState(false);
  const lenis = useLenis();

  const rootRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<HTMLDivElement>(null);
  const redRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const progress = useRef({ p: 0 });
  const first = useRef(true);

  // Menu open/close: one diagonal slash sweeps across (red edge leads the ink layer).
  useGSAP(
    () => {
      const menu = menuRef.current;
      const ink = inkRef.current;
      const red = redRef.current;
      if (!menu || !ink || !red) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const apply = () => {
        const p = progress.current.p;
        ink.style.clipPath = slashPolygon(Math.max(0, (p - 0.08) / 0.92));
        red.style.clipPath = slashPolygon(p);
      };
      if (first.current) {
        first.current = false;
        return;
      }
      gsap.killTweensOf(progress.current);
      if (open) {
        gsap.set(menu, { visibility: "visible" });
        if (reduce) {
          progress.current.p = 1;
          apply();
          red.style.clipPath = "polygon(0 0, 0 0, 0 0)";
          return;
        }
        gsap.to(progress.current, {
          p: 1,
          duration: duration.revealFast,
          ease: ease.blade,
          onUpdate: apply,
        });
      } else if (reduce) {
        progress.current.p = 0;
        apply();
        gsap.set(menu, { visibility: "hidden" });
      } else {
        gsap.to(progress.current, {
          p: 0,
          duration: duration.routeUncover,
          ease: ease.out,
          onUpdate: apply,
          onComplete: () => {
            gsap.set(menu, { visibility: "hidden" });
          },
        });
      }
    },
    { dependencies: [open], scope: rootRef },
  );

  // Scroll lock + focus handling + Esc + focus trap while open.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    lenis?.stop();
    const menu = menuRef.current;
    const toggle = toggleRef.current;
    menu?.querySelector<HTMLElement>("a[href]")?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle?.focus();
        return;
      }
      if (e.key !== "Tab" || !menu || !toggle) return;
      const items = [toggle, ...menu.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && active === lastEl) {
        e.preventDefault();
        firstEl.focus();
      } else if (!items.includes(active as HTMLElement)) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      lenis?.start();
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, lenis]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const solid = scrolled || open;

  return (
    <header ref={rootRef} className="fixed inset-x-0 top-0 z-50">
      <nav
        aria-label="Main"
        className={`relative flex h-16 items-center justify-between gap-4 px-5 transition-[background-color,border-color] duration-200 md:px-10 lg:h-20 ${
          solid && !open
            ? "border-b border-ink-700 bg-ink-900"
            : "border-b border-transparent bg-gradient-to-b from-ink-950/70 to-transparent"
        } motion-reduce:transition-none`}
      >
        <Link
          href="/"
          aria-label={homeLabel}
          data-duel-seal
          onClick={() => setOpen(false)}
          className="relative z-10 inline-flex size-11 items-center justify-center"
        >
          <Seal size="2.5rem" />
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className="group relative inline-flex min-h-11 items-center px-4 text-[0.9375rem] font-medium text-paper-100/80 transition-colors duration-200 hover:text-paper-100 aria-[current=page]:text-paper-100 motion-reduce:transition-none"
              >
                {l.label}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 bottom-1.5 h-px origin-left scale-x-0 bg-blood-500 transition-transform duration-300 ease-(--ease-blade) group-hover:scale-x-100 group-aria-[current=page]:scale-x-100 motion-reduce:transition-none"
                />
              </Link>
            </li>
          ))}
        </ul>

        <div className="relative z-10 flex items-center gap-1 sm:gap-2">
          <SoundToggle className="max-lg:hidden" />
          <Button
            href={registerUrl}
            size="md"
            arrow
            className="hidden sm:inline-flex"
            aria-label="Register on Unstop (opens in a new tab)"
          >
            Register
          </Button>
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex size-11 items-center justify-center rounded-xs text-paper-100 transition-colors hover:bg-paper-100/10 lg:hidden"
          >
            <span aria-hidden="true" className="relative block h-3.5 w-6">
              <span
                className={`absolute left-0 h-px w-full bg-current transition-transform duration-200 motion-reduce:transition-none ${
                  open ? "top-1/2 rotate-45" : "top-0"
                }`}
              />
              <span
                className={`absolute left-0 h-px w-full bg-current transition-transform duration-200 motion-reduce:transition-none ${
                  open ? "top-1/2 -rotate-45" : "bottom-0"
                }`}
              />
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile full-screen menu */}
      <div
        ref={menuRef}
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        style={{ visibility: "hidden" }}
        className="fixed inset-0 -z-10 lg:hidden"
      >
        <div
          ref={redRef}
          aria-hidden="true"
          className="absolute inset-0 bg-blood-500"
          style={{ clipPath: slashPolygon(0) }}
        />
        <div
          ref={inkRef}
          className="absolute inset-0 flex flex-col justify-between bg-ink-950 px-5 pt-24 pb-8 md:px-10"
          style={{ clipPath: slashPolygon(0) }}
        >
          <ul className="flex flex-col">
            {links.map((l, i) => (
              <li key={l.href} className="border-b border-ink-700">
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className="flex min-h-16 items-baseline gap-4 py-3 font-display text-h2 font-bold text-paper-100 aria-[current=page]:text-blood-500"
                >
                  <span className="label text-neon-cyan">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-4">
            <Button href={registerUrl} size="lg" arrow className="flex-1">
              Register on Unstop
            </Button>
            <SoundToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
