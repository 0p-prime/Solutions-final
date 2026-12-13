import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Anton, Inter, Shippori_Mincho_B1 } from "next/font/google";
import { QualityProvider } from "@/lib/quality-provider";
import { SmoothScroll } from "@/lib/smooth-scroll";
import { SoundProvider } from "@/lib/sound";
import { QualityOverlay } from "@/components/layout/QualityOverlay";
import { SlashTransition } from "@/components/layout/SlashTransition";
import { CardMorph } from "@/components/layout/CardMorph";
import { DuelTrigger } from "@/components/easter-egg/DuelTrigger";
import { Footer } from "@/components/layout/Footer";
import { Nav } from "@/components/layout/Nav";
import { NAV_LINKS } from "@/components/layout/nav-links";
import { getSite } from "@/lib/data";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

// Display / headings
const shippori = Shippori_Mincho_B1({
  variable: "--font-shippori",
  // Two weights only: every weight adds ~120 unicode-range slices of Japanese glyphs.
  weight: ["500", "700"],
  subsets: ["latin"],
  display: "swap",
  // Not preloaded: next/font preloads every slice of this family (124 files, ~6 MB on
  // every page). Without preload the browser fetches only the slices whose unicode-range
  // the page actually uses (the Latin one for our headings).
  preload: false,
});

// Title face for the rust-and-blood display lettering (`display-rust`, docs/02): heavy,
// condensed caps. One static weight, Latin only (~12 KB woff2).
const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

// UI / body
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const site = getSite();

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: `${site.name} ${site.edition} | ${site.theme}`,
    template: `%s | ${site.name} ${site.edition}`,
  },
  description: `${site.tagline} ${site.name} ${site.edition}, the annual tech fest of the ${site.organiser}.`,
};

export const viewport: Viewport = {
  themeColor: "#07080B",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${shippori.variable} ${anton.variable} ${inter.variable}`}
    >
      <body className="min-h-dvh">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[10000] focus:bg-paper-50 focus:px-4 focus:py-3 focus:text-ink-950"
        >
          Skip to content
        </a>
        <QualityProvider>
          <SoundProvider>
            <SmoothScroll>
              <Nav
                links={NAV_LINKS}
                registerUrl={site.unstopFestUrl}
                homeLabel={`${site.name} ${site.edition} home`}
              />
              <div id="main-content" tabIndex={-1} className="outline-none">
                {children}
              </div>
              <Footer />
              <SlashTransition />
              <CardMorph />
            </SmoothScroll>
          </SoundProvider>
          <QualityOverlay />
          <DuelTrigger />
        </QualityProvider>
      </body>
    </html>
  );
}
