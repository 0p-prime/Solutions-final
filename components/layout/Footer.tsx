import Link from "next/link";
import { getSite } from "@/lib/data";
import { Seal, SoundToggle } from "@/components/ui";
import { NAV_LINKS } from "./nav-links";

/** Site footer: seal, links, socials from data/site.json, Unstop, credits, sound toggle. */
export function Footer() {
  const site = getSite();
  const socials = site.socials.filter((s) => s.url);
  const linkCls =
    "inline-flex min-h-11 items-center text-ash-400 transition-colors duration-200 hover:text-paper-100 motion-reduce:transition-none";

  return (
    <footer className="relative border-t border-ink-700 bg-ink-950">
      <div className="mx-auto grid w-full max-w-content gap-10 px-5 py-section-sm md:grid-cols-[1.4fr_1fr_1fr] md:px-10 md:py-section-md">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Seal size="3rem" />
            <p className="font-display text-h3 font-bold text-paper-100">
              {site.name} <span className="text-blood-500">{site.edition}</span>
            </p>
          </div>
          <p className="font-display text-paper-100/90">{site.tagline}</p>
          <p className="max-w-sm text-small text-ash-400">{site.organiser}</p>
          <p className="label text-neon-cyan">{site.dates.label}</p>
        </div>

        <nav aria-label="Footer" className="flex flex-col">
          <p className="mb-2 label text-ash-400">Explore</p>
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={linkCls}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-col">
          <p className="mb-2 label text-ash-400">Follow</p>
          {socials.length > 0 ? (
            socials.map((s) => (
              <a
                key={s.platform}
                href={s.url ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={linkCls}
              >
                {s.label}
              </a>
            ))
          ) : (
            <p className="min-h-11 py-2.5 text-small text-ash-400">
              Social links coming soon.
            </p>
          )}
          <a
            href={site.unstopFestUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkCls}
          >
            Register on Unstop
          </a>
          <Link href="/credits" className={linkCls}>
            Credits
          </Link>
        </div>
      </div>

      <div className="border-t border-ink-700">
        <div className="mx-auto flex w-full max-w-content items-center justify-between gap-4 px-5 py-3 md:px-10">
          <div className="flex flex-col gap-1">
            <p className="label text-ash-400">
              © {site.name} {site.edition} · {site.theme}
            </p>
            {/* ODbL attribution for the intro's city (built from OpenStreetMap data) */}
            <p className="text-[0.6875rem] text-ash-400">
              City map data ©{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-ash-400/50 underline-offset-2 hover:text-paper-100"
              >
                OpenStreetMap contributors
              </a>{" "}
              (ODbL) · Elevation: NASA SRTM
            </p>
          </div>
          <SoundToggle />
        </div>
      </div>
    </footer>
  );
}
