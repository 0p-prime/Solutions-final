"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/primitives/sheet";
import { Button, Seal, SoundToggle } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useLenis } from "@/lib/smooth-scroll";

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

/**
 * Slim translucent top bar (Apple-style): seal, centred links, sound, a small Register pill.
 * Phones: a shadcn Sheet (Radix Dialog: focus trap, Esc, scroll lock) slides in from the right.
 */
export function Nav({ links, registerUrl, homeLabel }: NavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const lenis = useLenis();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Lenis drives the scroll, so it has to stop while the sheet is open
  useEffect(() => {
    if (open) lenis?.stop();
    else lenis?.start();
  }, [open, lenis]);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <nav
        aria-label="Main"
        className="flex h-13 items-center justify-between gap-4 border-b border-paper-100/8 bg-ink-950/72 px-5 backdrop-blur-xl backdrop-saturate-150 md:px-8"
      >
        <Link
          href="/"
          aria-label={homeLabel}
          data-duel-seal
          className="inline-flex size-11 items-center justify-center"
        >
          <Seal size="1.75rem" />
        </Link>

        <ul className="hidden items-center lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className="inline-flex min-h-11 items-center px-4 text-[0.8125rem] text-paper-100/72 transition-colors duration-200 hover:text-paper-100 aria-[current=page]:text-paper-100"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1">
          <SoundToggle className="max-lg:hidden" />
          <Button
            href={registerUrl}
            className="min-h-8 px-3.5 text-[0.8125rem] max-sm:hidden"
            aria-label="Register on Unstop (opens in a new tab)"
          >
            Register
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              aria-label="Open menu"
              className="inline-flex size-11 items-center justify-center rounded-full text-paper-100 hover:bg-paper-100/10 lg:hidden"
            >
              <Menu className="size-5" strokeWidth={1.75} />
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full border-none bg-ink-950 px-6 pt-20 pb-8 sm:max-w-sm"
            >
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SheetDescription className="sr-only">
                Site pages and registration
              </SheetDescription>
              <ul className="flex flex-col">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive(l.href) ? "page" : undefined}
                      className={cn(
                        "flex min-h-14 items-center headline text-[1.75rem] text-paper-100/80",
                        "transition-colors hover:text-paper-100 aria-[current=page]:text-paper-100",
                      )}
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-center justify-between gap-4">
                <Button href={registerUrl} size="lg" className="flex-1">
                  Register on Unstop
                </Button>
                <SoundToggle />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
