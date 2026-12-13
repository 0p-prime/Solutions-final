import type { MetadataRoute } from "next";
import { getEvents } from "@/lib/data";
import { siteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

const PAGES = ["", "/events", "/sponsors", "/team", "/gallery", "/faq", "/credits"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const at = (path: string) => new URL(path || "/", base).toString();
  return [
    ...PAGES.map((p) => ({
      url: at(p),
      changeFrequency: "weekly" as const,
      priority: p === "" ? 1 : p === "/events" ? 0.9 : 0.6,
    })),
    ...getEvents().map((e) => ({
      url: at(`/events/${e.slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
