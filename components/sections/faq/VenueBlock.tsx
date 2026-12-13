import type { SiteData } from "@/lib/data";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { MapCard } from "./MapCard";

type Venue = NonNullable<SiteData["venue"]>;

/** Venue: name and address beside a static map card that opens Google Maps. */
export function VenueBlock({ venue }: { venue: Venue }) {
  return (
    <section
      aria-labelledby="venue"
      className="grid gap-8 border-t border-ink-700 pt-12 md:pt-16 lg:grid-cols-12 lg:gap-10"
    >
      <div className="lg:col-span-4">
        <h2 id="venue" className="font-display text-h2 font-bold text-paper-100">
          Venue
        </h2>
        <p className="mt-5 font-display text-h3 font-bold text-balance text-paper-100">
          {venue.name}
        </p>
        <address className="mt-3 max-w-xs text-ash-400 not-italic">
          {venue.address}
        </address>
        {venue.placeholder && <PlaceholderBadge className="mt-4" />}
      </div>
      <div className="lg:col-span-8">
        {venue.mapsUrl ? (
          <MapCard href={venue.mapsUrl} venueName={venue.name} image={venue.mapImage} />
        ) : (
          <p className="text-ash-400">Map link coming soon.</p>
        )}
      </div>
    </section>
  );
}
