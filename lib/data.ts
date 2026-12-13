/**
 * Typed, validated loaders for data/*.json (docs/06).
 * Every file is parsed with zod at import time. Import this module from server code
 * (server components, generateStaticParams, sitemap) so invalid data fails the build.
 */
import { z } from "zod";
import eventsJson from "@/data/events.json";
import siteJson from "@/data/site.json";
import sponsorsJson from "@/data/sponsors.json";
import teamJson from "@/data/team.json";
import galleryJson from "@/data/gallery.json";
import faqJson from "@/data/faq.json";

/* ---------- shared ---------- */

const SUITS = ["spades", "hearts", "diamonds", "clubs"] as const;
export const suitSchema = z.enum(SUITS);
export type Suit = z.infer<typeof suitSchema>;

export const rankSchema = z.enum([
  "A",
  "K",
  "Q",
  "J",
  "10",
  "9",
  "8",
  "7",
  "6",
  "5",
  "4",
  "3",
  "2",
]);
export type Rank = z.infer<typeof rankSchema>;

const url = z.string().url();
const placeholderFlag = z.boolean().default(false);

/* ---------- events.json ---------- */

/** Event fields the club still has to confirm (see events.json needsReview). */
const needsReviewField = z.enum([
  "suit",
  "rank",
  "prizeINR",
  "registerUrl",
  "mode",
  "location",
  "name",
  "tagline",
  "description",
  "teamSize",
  "dates",
]);

// rounds / rules / coordinators are empty in the seed; these shapes are PROPOSED for
// Stage 2 and should be revisited when the club supplies real content (docs/09 Q4).
const roundSchema = z.object({ name: z.string(), description: z.string().nullable() });
const coordinatorSchema = z.object({
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
});

export const eventSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(1),
  suit: suitSchema,
  rank: rankSchema,
  prizeINR: z.number().int().nonnegative().nullable(),
  mode: z.enum(["online", "offline", "hybrid"]),
  location: z.string().nullable(),
  registerUrl: url.nullable(),
  tagline: z.string().nullable(),
  description: z.string().nullable(),
  teamSize: z.string().nullable(),
  dates: z.string().nullable(),
  rounds: z.array(roundSchema),
  rules: z.array(z.string()),
  coordinators: z.array(coordinatorSchema),
  /** Event-specific questions (shown as the event page's FAQ section when non-empty). */
  faq: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
  needsReview: z.array(needsReviewField),
});
export type EventItem = z.infer<typeof eventSchema>;

/**
 * The Borderland suit rules: `meaning` is "<kind of game>: <our events>", `rule` says what
 * that kind of game tests (in our words). The card's rank is its difficulty.
 */
const suitInfoSchema = z.object({
  meaning: z.string(),
  kanji: z.string().min(1),
  rule: z.string().min(1),
});

export const eventsFileSchema = z
  .object({
    _note: z.string(),
    fest: z.object({
      name: z.string(),
      edition: z.string(),
      organiser: z.string(),
      previousEdition: z.object({
        name: z.string(),
        dates: z.string(),
        events: z.string(),
        prizePool: z.string(),
        registrations: z.number().int(),
      }),
      dates: z.string().nullable(),
      unstopFestUrl: url,
    }),
    suits: z.object({
      spades: suitInfoSchema,
      hearts: suitInfoSchema,
      diamonds: suitInfoSchema,
      clubs: suitInfoSchema,
    }),
    events: z.array(eventSchema).min(1),
  })
  .superRefine((file, ctx) => {
    const seen = new Set<string>();
    file.events.forEach((e, i) => {
      if (seen.has(e.slug)) {
        ctx.addIssue({
          code: "custom",
          path: ["events", i, "slug"],
          message: `duplicate slug ${e.slug}`,
        });
      }
      seen.add(e.slug);
    });
  });

/* ---------- site.json ---------- */

const statSchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.union([z.string(), z.number()]),
  placeholder: placeholderFlag,
});

export const siteSchema = z.object({
  _note: z.string(),
  name: z.string(),
  edition: z.string(),
  theme: z.string(),
  tagline: z.string(),
  organiser: z.string(),
  dates: z.object({
    start: z.string().nullable(),
    end: z.string().nullable(),
    label: z.string(),
    registrationDeadline: z.string().nullable(),
    placeholder: placeholderFlag,
  }),
  unstopFestUrl: url,
  socials: z.array(
    z.object({
      platform: z.enum(["instagram", "linkedin", "youtube", "x", "facebook", "discord"]),
      label: z.string(),
      url: url.nullable(),
      placeholder: placeholderFlag,
    }),
  ),
  contact: z.object({
    email: z.string().email().nullable(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
    placeholder: placeholderFlag,
  }),
  /** Venue block on /faq: a static map image (no embedded map) linking to Google Maps. */
  venue: z
    .object({
      name: z.string(),
      address: z.string(),
      mapsUrl: url.nullable(),
      mapImage: z.string().nullable(),
      placeholder: placeholderFlag,
    })
    .nullable()
    .default(null),
  stats: z.object({ source: z.string(), items: z.array(statSchema) }),
  /** Samurai showcase on the home page: three short beats beside the studio-lit figure.
   *  `{games}` in a body is replaced with the number of events in events.json. */
  showcase: z
    .object({
      label: z.string(),
      beats: z.array(z.object({ title: z.string(), body: z.string() })).length(3),
    })
    .nullable()
    .default(null),
  /** "About" block on the home page: who runs the fest. Plain paragraphs. */
  about: z
    .object({
      title: z.string(),
      paragraphs: z.array(z.string()).min(1),
      placeholder: placeholderFlag,
    })
    .nullable()
    .default(null),
});
export type SiteData = z.infer<typeof siteSchema>;

/* ---------- sponsors / team / gallery / faq ---------- */

const sponsorTier = z.enum(["title", "gold", "silver", "partner"]);
export const sponsorsSchema = z.object({
  _note: z.string(),
  tiers: z.array(sponsorTier),
  sponsors: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      tier: sponsorTier,
      logo: z.string().nullable(),
      url: url.nullable(),
      placeholder: placeholderFlag,
    }),
  ),
  /** "Become a sponsor" block: contact email and a downloadable deck (null until provided). */
  becomeSponsor: z
    .object({
      email: z.string().email().nullable(),
      deckUrl: z.string().nullable(),
      placeholder: placeholderFlag,
    })
    .default({ email: null, deckUrl: null, placeholder: true }),
});
export type Sponsor = z.infer<typeof sponsorsSchema>["sponsors"][number];

/** Order on the page: faculty coordinators, core team, heads by domain, then coordinators. */
const teamGroup = z.enum(["faculty", "core", "head", "coordinator"]);
export const teamSchema = z.object({
  _note: z.string(),
  groups: z.array(teamGroup),
  members: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      role: z.string(),
      group: teamGroup,
      /** Domain for heads (e.g. "Design", "Web"); groups heads on the page. */
      domain: z.string().nullable().default(null),
      /** Card identity chosen by the club (docs/03 "fun touch"); null until chosen. */
      suit: suitSchema.nullable().default(null),
      rank: rankSchema.nullable().default(null),
      photo: z.string().nullable(),
      links: z.object({
        instagram: url.optional(),
        linkedin: url.optional(),
        github: url.optional(),
      }),
      placeholder: placeholderFlag,
    }),
  ),
});
export type TeamMember = z.infer<typeof teamSchema>["members"][number];

export const gallerySchema = z.object({
  _note: z.string(),
  /** The scroll-driven 3D stage at the top of /gallery (docs/03, reference video 1). */
  stage: z.object({
    /** Accessible name of the stage section. */
    label: z.string(),
    /** How many frames the ring shows: real photos first, interim renders fill the rest. */
    ringSize: z.number().int().min(6).max(16).default(14),
    /** Captions that crossfade as the camera moves (first one is the page's h1). */
    chapters: z
      .array(
        z.object({
          title: z.string().min(1),
          body: z.string().min(1),
          placeholder: placeholderFlag,
        }),
      )
      .min(2)
      .max(4),
  }),
  items: z.array(
    z
      .object({
        id: z.string(),
        src: z.string().nullable(),
        alt: z.string().min(1),
        /** Edition the photo is from; renders have none. */
        edition: z.string().nullable().default(null),
        /**
         * "photo": a real photo from a past edition. "render": an interim image rendered
         * from the site's own 3D world, used only to fill the ring until photos arrive.
         * Renders are never presented as photos of the fest.
         */
        kind: z.enum(["photo", "render"]).default("photo"),
        /** Intrinsic size for layout without shift (required once src is set). */
        width: z.number().int().positive().nullable().default(null),
        height: z.number().int().positive().nullable().default(null),
        caption: z.string().nullable().default(null),
        placeholder: placeholderFlag,
      })
      .refine((it) => !it.src || (it.width !== null && it.height !== null), {
        message: "gallery item with src needs width and height",
      })
      .refine((it) => it.kind === "render" || it.edition !== null, {
        message: "a photo needs its edition",
      })
      .refine((it) => it.kind === "photo" || it.placeholder, {
        message: "renders are interim content: mark them placeholder: true",
      }),
  ),
});
export type GalleryItem = z.infer<typeof gallerySchema>["items"][number];
export type GalleryStageData = z.infer<typeof gallerySchema>["stage"];

export const faqSchema = z.object({
  _note: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      answer: z.string(),
      placeholder: placeholderFlag,
    }),
  ),
});
export type FaqItem = z.infer<typeof faqSchema>["items"][number];

/* ---------- parsed at import time: invalid data fails the build ---------- */

const eventsFile = eventsFileSchema.parse(eventsJson);
const site = siteSchema.parse(siteJson);
const sponsorsFile = sponsorsSchema.parse(sponsorsJson);
const teamFile = teamSchema.parse(teamJson);
const galleryFile = gallerySchema.parse(galleryJson);
const faqFile = faqSchema.parse(faqJson);

/* ---------- loaders ---------- */

export const getFest = () => eventsFile.fest;
export const getSuits = () => eventsFile.suits;
export const getEvents = (): EventItem[] => eventsFile.events;
export const getEventBySlug = (slug: string): EventItem | undefined =>
  eventsFile.events.find((e) => e.slug === slug);
export const getEventsBySuit = (suit: Suit): EventItem[] =>
  eventsFile.events.filter((e) => e.suit === suit);

export const getSite = (): SiteData => site;
export const getSponsors = () => sponsorsFile;
export const getTeam = () => teamFile;
export const getGallery = () => galleryFile.items;
export const getGalleryStage = (): GalleryStageData => galleryFile.stage;
export const getFaq = () => faqFile.items;

/* ---------- helpers ---------- */

/** "15,000" style (Indian digit grouping) prefixed with the rupee sign. */
export const formatPrizeINR = (amount: number): string =>
  `₹${new Intl.NumberFormat("en-IN").format(amount)}`;

/** Events sorted by rank within a suit (A high, 2 low), for grouped lists. */
const RANK_ORDER: readonly Rank[] = [
  "A",
  "K",
  "Q",
  "J",
  "10",
  "9",
  "8",
  "7",
  "6",
  "5",
  "4",
  "3",
  "2",
];
export const getEventsBySuitSorted = (suit: Suit): EventItem[] =>
  getEventsBySuit(suit)
    .slice()
    .sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));
