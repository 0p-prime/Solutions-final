import Link from "next/link";
import type { ReactNode } from "react";
import { getSite } from "@/lib/data";
import { SoundToggle } from "@/components/ui";
import { NAV_LINKS } from "./nav-links";

const linkCls =
  "inline-flex min-h-11 items-center text-ash-400 transition-colors duration-200 hover:text-paper-100 motion-reduce:transition-none md:min-h-8";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-medium text-paper-100">{title}</h2>
      <ul className="mt-2">{children}</ul>
    </div>
  );
}

/**
 * Quiet Apple-style footer: one line about the fest, link columns in small grey text,
 * then the copyright, the map-data attribution (ODbL) and the sound toggle.
 */
export function Footer() {
  const site = getSite();
  const socials = site.socials.filter((s) => s.url);

  return (
    <footer className="bg-ink-950 text-small text-ash-400">
      <div className="mx-auto w-full max-w-content px-5 pb-8 md:px-10">
        <div className="border-t border-ink-700 pt-8 md:pt-10">
          <p className="max-w-[48rem] text-pretty">
            {site.name} {site.edition} is the annual tech fest of the {site.organiser}.{" "}
            {site.dates.label}.
          </p>
        </div>

        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-6 gap-y-8 py-8 sm:grid-cols-3 md:py-10 lg:grid-cols-5"
        >
          <Column title="Explore">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={linkCls}>
                  {l.label}
                </Link>
              </li>
            ))}
          </Column>
          <Column title="Follow">
            {socials.length > 0 ? (
              socials.map((s) => (
                <li key={s.platform}>
                  <a
                    href={s.url ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkCls}
                  >
                    {s.label}
                  </a>
                </li>
              ))
            ) : (
              <li className="py-2 md:py-1.5">Social links coming soon</li>
            )}
          </Column>
          <Column title={`${site.name} ${site.edition}`}>
            <li>
              <a
                href={site.unstopFestUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={linkCls}
              >
                Register on Unstop
              </a>
            </li>
            <li>
              <Link href="/credits" className={linkCls}>
                Credits
              </Link>
            </li>
          </Column>
        </nav>

        <div className="flex items-start justify-between gap-6 border-t border-ink-700 pt-5">
          <div className="space-y-1">
            <p>
              © {site.name} {site.edition}. {site.theme}.
            </p>
            {/* ODbL attribution for the intro's city (built from OpenStreetMap data) */}
            <p>
              City map data ©{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-ash-600 underline-offset-2 transition-colors duration-200 hover:text-paper-100 motion-reduce:transition-none"
              >
                OpenStreetMap contributors
              </a>{" "}
              (ODbL). Elevation: NASA SRTM.
            </p>
          </div>
          <SoundToggle className="-mt-2.5 -mr-2.5 shrink-0" />
        </div>
      </div>
    </footer>
  );
}
