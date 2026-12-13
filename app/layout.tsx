import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import {
  Inter,
  JetBrains_Mono,
  Noto_Serif_JP,
  Shippori_Mincho_B1,
} from "next/font/google";
import { QualityProvider } from "@/lib/quality-provider";
import { SmoothScroll } from "@/lib/smooth-scroll";
import { SoundProvider } from "@/lib/sound";
import { QualityOverlay } from "@/components/layout/QualityOverlay";
import { Cursor } from "@/components/layout/Cursor";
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

// UI / body
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

// HUD / numbers / labels
const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

// Kanji accents only (力 心 智 和): not preloaded, loaded on demand via unicode-range
const notoSerifJp = Noto_Serif_JP({
  variable: "--font-noto-serif-jp",
  weight: "500",
  preload: false,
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
      className={`${shippori.variable} ${inter.variable} ${jetbrains.variable} ${notoSerifJp.variable}`}
    >
      <head>
        {/* No-JS: scroll-reveal states must never hide content. */}
        <noscript>
          <style>{`[data-ink]{-webkit-mask-image:none!important;mask-image:none!important;opacity:1!important}.rise{opacity:1!important;transform:none!important}.brush-path{stroke-dashoffset:0!important}.hud-corner::before,.hud-corner::after{transform:none!important}`}</style>
        </noscript>
      </head>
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
          <Cursor />
          <DuelTrigger />
        </QualityProvider>
        <div className="paper-grain" aria-hidden="true" />
      </body>
    </html>
  );
}
