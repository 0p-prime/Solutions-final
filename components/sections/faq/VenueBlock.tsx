import type { SiteData } from "@/lib/data";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { MapCard } from "./MapCard";

type Venue = NonNullable<SiteData["venue"]>;

/** Venue: headline, name and address, then the map as one wide tile opening Google Maps. */
export function VenueBlock({ venue }: { venue: Venue }) {
  return (
    <section aria-labelledby="venue">
      <h2 id="venue" className="headline text-h2 text-paper-100">
        Venue
      </h2>
      <p className="mt-4 text-lead text-paper-100">{venue.name}</p>
      <address className="mt-1 max-w-[38rem] text-lead text-ash-400 not-italic">
        {venue.address}
      </address>
      {venue.placeholder && <PlaceholderBadge className="mt-4" />}
      <div className="mt-10 md:mt-14">
        {venue.mapsUrl ? (
          <MapCard href={venue.mapsUrl} venueName={venue.name} image={venue.mapImage} />
        ) : (
          <p className="text-ash-400">Map link coming soon.</p>
        )}
      </div>
    </section>
  );
}
