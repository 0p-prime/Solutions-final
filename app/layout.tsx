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
import { getSite } from "@/lib/data";
import "./globals.css";

// Display / headings
const shippori = Shippori_Mincho_B1({
  variable: "--font-shippori",
  // Two weights only: every weight adds ~100 unicode-range slices of Japanese glyphs.
  weight: ["500", "700"],
  subsets: ["latin"],
  display: "swap",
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
      <body className="min-h-dvh">
        <QualityProvider>
          <SoundProvider>
            <SmoothScroll>{children}</SmoothScroll>
          </SoundProvider>
          <QualityOverlay />
        </QualityProvider>
        <div className="paper-grain" aria-hidden="true" />
      </body>
    </html>
  );
}
