import type { MetadataRoute } from "next";
import { getSite } from "@/lib/data";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const site = getSite();
  return {
    name: `${site.name} ${site.edition}: ${site.theme}`,
    short_name: `${site.name} ${site.edition}`,
    description: site.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#07080B",
    theme_color: "#07080B",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
